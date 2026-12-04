// Real app rendering with synthetic workout state; no accounts or backend writes.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'dist','.'+(req.url==='/'?'/index.html':req.url.split('?')[0]));
 if(!file.startsWith(path.join(root,'dist')+path.sep)){res.writeHead(403);res.end();return;}
 try{res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}
});
async function seed(page,screen,theme='light'){
 await page.evaluate(({screen,theme})=>{
  closeModal();sb=null;AUTH.ready=true;AUTH.user=null;ui.qsLater=true;ui.timer=null;clearInterval(timerInt);clearInterval(gInt);gInt=null;
  state=defaults();logs=[];state.setup=null;state.onboarded=true;
  state.settings.goals=['muscle'];state.settings.level='regular';state.settings.days=[1,3,5];state.settings.split='fb3';state.settings.mins=45;state.settings.theme=theme;state.settings.sound=false;
  state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';newBlock();
  let key=weekKeys()[0];
  if(screen.startsWith('pair-')){
   state.settings.mins=30;let found=false;
   for(let attempt=0;attempt<100&&!found;attempt++){newBlock();for(const k of weekKeys())if(fGroups(sessionSlots(k)).some(g=>g.length===2)){key=k;found=true;break;}}
   if(!found)throw Error('No paired synthetic workout found');
  }
  startWorkout(key);const d=state.draft,slots=dSlots(),s=slots.find(s=>usesLoad(EX[s.id]));
  d.rampDone=99;d.step={ph:'ex',pk:s.pk};ui.tab='workout';
  if(screen.startsWith('pair-')){
   const pair=fGroups(slots).find(g=>g.length===2).map(i=>slots[i]),[a,b]=pair;
   globalThis.layoutPair={a:a.pk,b:b.pk};d.step={ph:'ex',pk:a.pk};
   if(screen!=='pair-intro')d.pairSeen={[pair.map(x=>x.pk).join('|')]:true};
   if(screen==='pair-b'){d.sets[a.pk][0]={w:'20',r:'10',done:true};d.step.pk=b.pk;}
   if(screen==='pair-rest'){for(const move of pair)d.sets[move.pk][0]={w:'20',r:'10',done:true};d.step.ph='rest';ui.timer={end:Date.now()+75000,total:75,label:'Rest'};}
   if(screen==='pair-done'){for(const move of pair)d.sets[move.pk].forEach(x=>{x.w='20';x.r='10';x.done=true;});d.step={ph:'exdone',pk:b.pk};}
  }
  else if(screen==='preview'){ui.preview=key;ui.tab='preview';}
  else if(screen==='rest'){d.sets[s.pk][0]={w:'20',r:'10',done:true};d.step.ph='rest';ui.timer={end:Date.now()+75000,total:75,label:'Rest'};}
  else if(screen==='ramp'){d.rampDone=0;}
  else if(screen==='exdone'){d.sets[s.pk].forEach(x=>{x.w='20';x.r='10';x.done=true;});d.step.ph='exdone';}
  else if(['ready','warm','reps','cool','end','finq','cfeel','warm-list','cool-list'].includes(screen)){
   const cool=['cool','end','finq','cool-list'].includes(screen);d.step={ph:cool?'cool':'warm'};d._x=sessionExtras(d,slots);gStart(d.step.ph);
   if(screen.endsWith('-list'))d.listView=true;
   else{const G=d.guide;G.fin='no';
    if(screen==='end')G.mode='end';
    else if(screen==='cfeel')G.mode='cfeel';
    else if(screen==='finq'){
     // Exercise the existing optional cardio prompt using a synthetic finisher.
     const extras=sessionExtras;globalThis.restoreLayoutExtras=extras;
     sessionExtras=(draft,sl)=>({...extras(draft,sl),finisher:{t:'Easy bike',d:'10 min · steady',min:10,ctype:'steady',alts:[]}});G.mode='finq';
    }else if(screen==='reps'){G.i=gItems('warm').findIndex(it=>!segsFor(it).timer);if(G.i<0)G.i=1;G.mode='reps';}
    else if(screen!=='ready'){if(cool)G.i=gItems('cool').findIndex(it=>it.stretch);G.i=Math.max(0,G.i);const S=segsFor(gItems(G.ph)[G.i]);G.mode='run';G.s=0;G.tot=S.segs?.[0]?.sec||30;G.end=Date.now()+G.tot*1000;}
   }
  }
  render();clearInterval(gInt);gInt=null;clearInterval(timerInt);
  if(globalThis.restoreLayoutExtras){sessionExtras=globalThis.restoreLayoutExtras;delete globalThis.restoreLayoutExtras;}
  window.scrollTo(0,0);
 },{screen,theme});
}
async function waitForWorkoutMedia(page){
 await page.waitForFunction(()=>{
  const mount=document.querySelector('#app .workout-demo');
  return !mount||mount.hidden||mount.querySelector('[data-guide-status="ready"],[data-guide-status="error"]');
 });
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url=process.argv[2]||`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const results=[],errors=[];let offlineWindow=false;
 try{
  for(const [width,height] of [[390,844],[320,568],[844,390],[1280,800]]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',reducedMotion:'reduce'});
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!(offlineWindow&&/ERR_INTERNET_DISCONNECTED/.test(m.text())))errors.push(m.text());});
   await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.fulfill({status:200,body:''}));
   const response=await page.goto(url);assert.equal((await response.text()).replace(/\r\n/g,'\n'),html.replace(/\r\n/g,'\n'),'exact development build');
   assert.equal(await page.evaluate(()=>SB_URL),'https://gvyfgqhgqnfmtoytqpeo.supabase.co');
   for(const theme of ['light','dark'])for(const safe of [0,34]){
    await page.evaluate(safe=>{document.documentElement.style.setProperty('--safe-bottom',safe+'px');document.body.style.paddingTop=safe?'47px':'0px';},safe);
    for(const screen of ['exercise','rest','ramp','ready','warm','reps','cool','end','exdone','finq','cfeel','warm-list','cool-list','preview','pair-intro','pair-a','pair-b','pair-rest','pair-done']){
     await seed(page,screen,theme);
     await waitForWorkoutMedia(page);
     assert.equal(await page.evaluate(()=>navigator.onLine),true);
     assert.equal(await page.locator('#offline-notice').isVisible(),false,'online notice stays hidden on '+screen);
     assert.equal(await page.locator(screen==='preview'?'#app>.focus>section.workout-preview-card':'#app>.focus>section.card.acard').count(),1,'one main card on '+screen);
     const measure=await page.evaluate(()=>{
      const focus=document.querySelector('.focus'),footer=focus.querySelector('.ffoot'),main=document.getElementById('app'),wrap=main.parentElement;
      const r=focus.getBoundingClientRect(),foot=footer?.getBoundingClientRect();
      const content=[...focus.children].filter(el=>el!==footer).map(el=>el.getBoundingClientRect().height).reduce((a,b)=>a+b,0);
      const needed=content+(footer?.offsetHeight||0)+parseFloat(getComputedStyle(focus).rowGap)*(focus.children.length-1);
      const available=innerHeight-r.top-parseFloat(getComputedStyle(wrap).paddingBottom);
      return {width:innerWidth,height:innerHeight,bottom:r.bottom,footerBottom:foot?.bottom,footerTop:foot?.top,needed,available,pageWidth:document.documentElement.scrollWidth,scroll:document.documentElement.scrollHeight};
     });
     results.push({screen,safe,theme,...measure});
     assert(measure.pageWidth<=width,`horizontal fit: ${screen}/${width}/${safe}`);
     if(!process.env.WORKOUT_LAYOUT_AUDIT&&measure.needed<=measure.available+1&&measure.footerBottom){
      assert(measure.footerBottom<=height-safe-24+1,`footer within safe viewport: ${screen}/${width}/${safe}: ${JSON.stringify(measure)}`);
      assert(measure.scroll<=height+1,`fitting screen must not need scrolling: ${screen}/${width}/${safe}`);
     }
     if(measure.needed>measure.available){
      const b=await page.evaluate(()=>{
       window.scrollTo(0,document.documentElement.scrollHeight);
       return document.querySelector('.focus .ffoot')?.getBoundingClientRect().bottom;
      });
      if(!process.env.WORKOUT_LAYOUT_AUDIT&&measure.footerBottom) assert(b<=height-safe-24+1,`long-screen footer stays reachable on ${screen}/${width}/${safe}`);
     }
     if(process.env.WORKOUT_LAYOUT_SCREENSHOTS&&width===390&&safe===34&&theme==='light'){fs.mkdirSync(process.env.WORKOUT_LAYOUT_SCREENSHOTS,{recursive:true});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(process.env.WORKOUT_LAYOUT_SCREENSHOTS,screen+'.png'),fullPage:true});}
    }
   }
   // Banner can wrap, resize or disappear; the layout must use its real height.
   await seed(page,'rest');
   // The notice must appear only when offline, without inheriting the app shell's flex sizing.
   // Demo assets requested during this deliberate offline window may fail to load.
   offlineWindow=true;await page.context().setOffline(true);
   await page.waitForFunction(()=>document.getElementById('offline-notice').hidden===false);
   assert(await page.locator('#offline-notice').isVisible());
   assert.equal(await page.locator('#offline-notice').evaluate(el=>getComputedStyle(el).flexGrow),'0');
   await page.context().setOffline(false);
   await page.waitForFunction(()=>document.getElementById('offline-notice').hidden===true);
   assert.equal(await page.locator('#offline-notice').isVisible(),false);await page.waitForTimeout(250);offlineWindow=false;
   for(const banner of ['TESTING · Separate accounts and data · This banner wraps on a small phone','']){
    await page.evaluate(text=>{const b=document.getElementById('environment-banner');b.textContent=text;b.hidden=!text;},banner);
    if(!process.env.WORKOUT_LAYOUT_AUDIT){
     const geometry=await page.evaluate(()=>{
      const f=document.querySelector('.focus'),footer=f.querySelector('.ffoot'),gap=parseFloat(getComputedStyle(f).rowGap);
      const needed=[...f.children].reduce((n,el)=>n+el.offsetHeight,0)+gap*(f.children.length-1);
      const padding=parseFloat(getComputedStyle(document.getElementById('app').parentElement).paddingBottom);
      return {needed,available:innerHeight-f.getBoundingClientRect().top-padding,scroll:document.documentElement.scrollHeight};
     });
     if(geometry.needed<=geometry.available+1)assert(geometry.scroll<=height+1,'banner height accounted for: '+JSON.stringify(geometry));
     await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
     assert(await page.locator('.ffoot').evaluate(el=>el.getBoundingClientRect().bottom)<=height-58+1,'wrapped banner footer remains reachable');
     await page.evaluate(()=>window.scrollTo(0,0));
    }
   }
   // The layout must also work with the signed-in header's Feedback control,
   // and a More dialog must not strand the user or leave focus mode behind.
   await seed(page,'exercise');
   await page.evaluate(()=>{AUTH.user={id:'synthetic-layout-member',email:'layout@example.invalid'};AUTH.access='ok';render();});
   await page.locator('.ftop [data-action="fmore"]').click();assert.equal(await page.locator('.workout-menu-sheet [data-action="fmoredo"][data-do="msgopen"]').count(),1,'signed-in Feedback stays in the workout menu');
   await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),0);
   await page.locator('.ftop [data-action="fmore"]').click();assert.equal(await page.getByRole('dialog',{name:'Workout menu'}).count(),1);
   await page.keyboard.press('Escape');assert.equal(await page.getByRole('dialog').count(),0);
   await seed(page,'rest');
   const listButton=page.locator('.ftop [data-action="flist"]');
   const menuButton=page.locator('.ftop [data-action="fmore"]');
   const buttons=await page.waitForFunction(()=>{
    const boxes=[...document.querySelectorAll('.workout-top-actions button')].map(el=>el.getBoundingClientRect().toJSON());
    return boxes.length===2&&boxes.every(box=>box.height>=44)?boxes:false;
   });
   const [listButtonBox,menuButtonBox]=await buttons.jsonValue();
   assert.equal(listButtonBox.height,menuButtonBox.height,'header buttons use matching touch targets');
   assert.equal(listButtonBox.y,menuButtonBox.y,'header buttons are aligned');
   await listButton.click();
   const listPanel=page.getByRole('dialog',{name:'Workout list',exact:true});
   const listBox=await listPanel.boundingBox();
   await listPanel.getByRole('button',{name:'Close workout list',exact:true}).click();
   await page.waitForFunction(()=>document.activeElement?.dataset.action==='flist');
   await menuButton.click();
   const menu=page.locator('.workout-menu-sheet');
   const menuBox=await menu.boundingBox();
   assert(listBox.width>=menuBox.width,'the list has at least as much room as the menu');
   assert.equal(listBox.y,menuBox.y,'both panels start at the same height');
   assert(Math.abs(listBox.y-(menuButtonBox.y+menuButtonBox.height+8))<1,'the panels start directly below the header buttons');
   assert(Math.abs(listBox.x+listBox.width-menuBox.x-menuBox.width)<1,'the panels align on the right');
   assert(listBox.y+listBox.height<=height-11,'the list fits in the space below the buttons');
   await menu.getByRole('button',{name:'Close workout menu',exact:true}).click();
   await page.waitForFunction(()=>document.activeElement?.dataset.action==='fmore');
   await menuButton.click();
   const activeMenuElement=await menu.elementHandle();
   const restEnd=await page.evaluate(()=>ui.timer.end);
   const sound=menu.getByRole('switch',{name:'Timer sound',exact:true});
   assert.equal(await sound.getAttribute('aria-checked'),'false');
   await sound.click();
   assert.equal(await sound.getAttribute('aria-checked'),'true');
   assert.equal(await page.evaluate(()=>state.settings.sound),true);
   await sound.press('Space');
   assert.equal(await sound.getAttribute('aria-checked'),'false');
   assert.equal(await page.evaluate(()=>state.settings.sound),false);
   assert.equal(await sound.evaluate(el=>document.activeElement===el),true);
   assert.equal(await activeMenuElement.evaluate(el=>el.isConnected),true,'toggling sound keeps the menu open');
   assert.equal(await page.evaluate(()=>ui.timer.end),restEnd,'toggling sound preserves the rest deadline');
   const lastTime=menu.locator('[data-do="flast"]'), adjust=menu.locator('[data-do="adjust"]');
   await lastTime.click();
   assert.equal(await page.getByRole('dialog',{name:'Last time',exact:true}).count(),1);
   assert.equal(await activeMenuElement.evaluate(el=>el.isConnected),true,'submenu keeps the same dialog');
   await menu.getByRole('button',{name:'Back to workout menu'}).click();
   assert.equal(await lastTime.evaluate(el=>document.activeElement===el),true,'Back restores focus to Last time');
   await adjust.click();
   assert.equal(await page.getByRole('dialog',{name:'Adjust',exact:true}).count(),1);
   assert.equal(await activeMenuElement.evaluate(el=>el.isConnected),true,'Adjust keeps the same dialog');
   const plannedSets=await menu.locator('#adj-sets').inputValue();
   await menu.locator('#adj-sets').fill('9');
   await menu.getByRole('button',{name:'Cancel',exact:true}).click();
   await adjust.click();
   assert.equal(await menu.locator('#adj-sets').inputValue(),plannedSets,'Cancel drops unsaved target edits');
   await page.keyboard.press('Escape');
   assert.equal(await adjust.evaluate(el=>document.activeElement===el),true,'Escape returns to the menu');
   const skipExercise=menu.locator('[data-do="fskipex"]');
   const skipPrompt=page.getByRole('dialog',{name:/^Skip .+ today\?$/});
   const beforeSkip=await page.evaluate(()=>JSON.stringify([state.draft.step,state.draft.sets,state.draft.skipped]));
   for(const action of ['Back to workout menu','Cancel','Escape']){
    await skipExercise.click();
    assert.equal(await skipPrompt.count(),1);
    assert.equal(await activeMenuElement.evaluate(el=>el.isConnected),true,'Skip keeps the same dialog');
    if(action==='Escape') await page.keyboard.press('Escape');
    else await skipPrompt.getByRole('button',{name:action,exact:true}).click();
    assert.equal(await skipExercise.evaluate(el=>document.activeElement===el),true,'Back restores focus to Skip this exercise');
    assert.equal(await page.evaluate(()=>JSON.stringify([state.draft.step,state.draft.sets,state.draft.skipped])),beforeSkip);
    assert.equal(await page.evaluate(()=>ui.timer.end),restEnd,'backing out of Skip preserves the active rest');
   }
   const endWorkout=menu.locator('[data-do="fexit"]');
   await endWorkout.click();
   const leave=page.getByRole('dialog',{name:'Leave this workout?',exact:true});
   assert.equal(await leave.count(),1);
   assert.equal(await activeMenuElement.evaluate(el=>el.isConnected),true,'End workout keeps the same dialog');
   await leave.getByRole('button',{name:'Back to workout menu'}).click();
   assert.equal(await endWorkout.evaluate(el=>document.activeElement===el),true,'Back restores focus to End workout');
   await endWorkout.click();
   await page.keyboard.press('Escape');
   assert.equal(await endWorkout.evaluate(el=>document.activeElement===el),true,'Escape from End workout returns to the menu');
   await endWorkout.click();
   const discard=leave.locator('[data-action="discard"]');
   const discardPrompt=page.getByRole('dialog',{name:'Discard this workout?',exact:true});
   for(const action of ['Back to leave prompt','Cancel','Escape']){
    await discard.click();
    assert.equal(await discardPrompt.count(),1);
    assert.equal(await activeMenuElement.evaluate(el=>el.isConnected),true,'Discard keeps the same dialog');
    if(action==='Escape') await page.keyboard.press('Escape');
    else await discardPrompt.getByRole('button',{name:action,exact:true}).click();
    assert.equal(await discard.evaluate(el=>document.activeElement===el),true,'Returning from confirmation restores focus to Discard');
    assert.equal(await page.evaluate(()=>!!state.draft),true,'Returning does not discard the workout');
   }
   await leave.getByRole('button',{name:'Keep going',exact:true}).click();
   assert.equal(await page.getByRole('dialog').count(),0);
   assert.equal(await page.evaluate(()=>ui.timer.end),restEnd,'submenu navigation preserves the active rest');
   await seed(page,'warm');
   const warmEnd=await page.evaluate(()=>state.draft.guide.end);
   await page.locator('.ftop [data-action="fmore"]').click();
   const warmMenu=await menu.elementHandle();
   await endWorkout.click();
   const endWithoutSaving=page.getByRole('dialog',{name:'End without saving?',exact:true});
   const endChoice=leave.locator('[data-action="fend"]');
   for(const action of ['Back to leave prompt','Cancel','Escape']){
    await endChoice.click();
    assert.equal(await endWithoutSaving.count(),1);
    assert.equal(await warmMenu.evaluate(el=>el.isConnected),true,'empty-workout confirmation keeps the same dialog');
    if(action==='Escape') await page.keyboard.press('Escape');
    else await endWithoutSaving.getByRole('button',{name:action,exact:true}).click();
    assert.equal(await endChoice.evaluate(el=>document.activeElement===el),true,'Back restores focus to End workout in the leave prompt');
    assert.equal(await page.evaluate(()=>state.draft.guide.end),warmEnd,'backing out preserves the warm-up timer');
   }
   await endChoice.click();
   await endWithoutSaving.getByRole('button',{name:'End workout',exact:true}).click();
   assert.deepEqual(await page.evaluate(()=>[ui.tab,!!state.draft,logs.length]),['today',false,0]);
   // Edit the next set through the timer finishing, then log the edited values.
   await seed(page,'exercise');
   const singlePk=await page.evaluate(()=>{
    const d=state.draft,slots=dSlots(),s=slots.find((s,i)=>usesLoad(EX[s.id])&&!fPair(d,slots,s.pk)&&nextGroupStart(d,slots,i)>=0);
    d.sets[s.pk]=[{w:'20',r:'10',done:false},{w:'20',r:'10',done:false}];
    d.step={ph:'ex',pk:s.pk};state.settings.autoRest=true;state.settings.betweenTimer=true;render();return s.pk;
   });
   await waitForWorkoutMedia(page);
   const logSet=page.locator('[data-action="fdone"]');
   await logSet.scrollIntoViewIfNeeded();
   const setLayout=()=>page.evaluate(()=>{
    const selectors=['.focus .acard','.focus input[data-f="w"]','.focus input[data-f="r"]','.focus [data-action="fdone"]'];
    return selectors.map(selector=>{
     const {x,y,width}=document.querySelector(selector).getBoundingClientRect();
     return [x,y+scrollY,width];
    });
   });
   const beforeRest=await setLayout(), scrollBeforeRest=await page.evaluate(()=>scrollY);
   await logSet.click();
   const runningRest=page.locator('[data-running-rest]');
   const restPopover=runningRest.locator('.workout-rest-popover');
   const expandRest=runningRest.getByRole('button',{name:'Expand rest timer'});
   const minimizeRest=restPopover.getByRole('button',{name:'Minimize rest timer'});
   const nextWeight=page.getByRole('textbox',{name:'Weight',exact:true});
   assert.equal(await restPopover.isVisible(),true);
   assert.deepEqual(await setLayout(),beforeRest,'starting rest preserves the set controls and button positions');
   assert.equal(await page.evaluate(()=>scrollY),scrollBeforeRest,'starting rest preserves the current scroll position');
   assert.equal(await page.locator('.exercise-hero > [data-running-rest]').count(),1,'the pop-up overlays the diagram');
   assert.equal(await restPopover.locator('#fring').count(),1,'the original circular progress is shown');
   const popoverBox=await restPopover.boundingBox(), fieldsBox=await nextWeight.boundingBox();
   assert(popoverBox.y+popoverBox.height<=fieldsBox.y,'the timer sits above the editable fields');
   assert.equal(await page.locator('.path-break').count(),1);
   assert.equal(await page.locator('.workout-path [data-action="frest"]').count(),0);
   assert.equal(await nextWeight.getAttribute('data-i'),'1');
   await restPopover.getByRole('button',{name:'15 seconds more'}).click();
   const deadline=await page.evaluate(()=>ui.timer.end);
   await minimizeRest.click();
   assert.equal(await restPopover.isVisible(),false);
   assert.equal(await expandRest.isVisible(),true);
   assert.deepEqual(await setLayout(),beforeRest,'minimizing rest preserves the set layout');
   await page.evaluate(()=>{ui.timer.end-=5000;tick();});
   assert.equal(await page.evaluate(()=>ui.timer.end),deadline-5000);
   assert.equal(await runningRest.evaluate(el=>el.querySelector('#fclock-mini').textContent===el.querySelector('#fclock').textContent),true);
   await expandRest.click();
   assert.equal(await restPopover.isVisible(),true);
   assert.deepEqual(await setLayout(),beforeRest,'reopening rest preserves the set layout');
   assert.equal(await page.evaluate(()=>ui.timer.end),deadline-5000,'reopening preserves the running deadline');
   await minimizeRest.click();
   await nextWeight.fill('35');
   await page.getByRole('textbox',{name:'Reps',exact:true}).fill('9');
   await nextWeight.focus();
   await page.evaluate(()=>{ui.timer.end=Date.now()-1;tick();});
   assert.equal(await runningRest.count(),0,'even the minimized countdown removes itself at zero');
   assert.deepEqual(await setLayout(),beforeRest,'rest expiry preserves the set layout');
   assert.equal(await nextWeight.evaluate(el=>document.activeElement===el),true,'expiry preserves focus while editing');
   assert.equal(await nextWeight.inputValue(),'35');
   await page.locator('[data-action="fdone"]').click();
   assert.deepEqual(await page.evaluate(pk=>state.draft.sets[pk].map(({w,r,done})=>[w,r,done]),singlePk),[['20','10',true],['35','9',true]]);

   // Recovery also exposes the next set. Expiry leaves the editor open if a field is active.
   const upcoming=page.locator('.recovery-set input[data-f="r"]');
   await upcoming.fill('16');
   const upcomingPk=await upcoming.getAttribute('data-pk');
   await page.evaluate(()=>{ui.timer.end=Date.now()-1;tick();});
   assert.equal(await runningRest.count(),0);
   assert.equal(await upcoming.evaluate(el=>document.activeElement===el),true);
   await page.locator('[data-action="fnext"]').click();
   assert.equal(await page.locator(`#app input[data-pk="${upcomingPk}"][data-f="r"]`).inputValue(),'16');

   // Follow real buttons through the new pair introduction and A -> B -> rest.
   await seed(page,'pair-intro');
   const beforeSets=await page.evaluate(()=>JSON.stringify(Object.values(state.draft.sets).flat().map(row=>row.done)));
   assert.equal(await page.locator('[data-action="fpairbegin"]').count(),1);
   await page.locator('[data-action="fpairbegin"]').click();
   assert.equal(await page.evaluate(()=>JSON.stringify(Object.values(state.draft.sets).flat().map(row=>row.done))),beforeSets,'introduction does not log a set');
   await page.evaluate(()=>flushDevice());
   await page.reload();
   await page.waitForFunction(()=>ui.tab==='workout'&&!!state?.draft?.step?.pk);
   assert.equal(await page.locator('[data-action="fpairbegin"]').count(),0,'reload keeps introduction acknowledged');
   const pair=await page.evaluate(()=>{const p=fPair(state.draft,dSlots(),state.draft.step.pk);return {a:p.moves[0].pk,b:p.moves[1].pk};});
   await page.locator('[data-action="fdone"]').click();assert.equal(await page.evaluate(()=>state.draft.step.pk),pair.b);assert.equal(await page.evaluate(()=>state.draft.step.ph),'ex');
   await page.locator('[data-action="fdone"]').click();assert.equal(await page.evaluate(()=>state.draft.step.ph),'rest');
   assert.equal(await page.locator('.path-break').first().evaluate(el=>el.previousElementSibling.querySelector('button').dataset.pathId),'s0b','the break follows both sets');
   assert.equal(await page.locator('.path-set[aria-current="step"]').getAttribute('data-path-id'),'s1a','set 2A is current during rest');
   const pairReps=page.locator(`#app input[data-pk="${pair.a}"][data-i="1"][data-f="r"]`);
   await pairReps.fill('8');assert.equal(await runningRest.isVisible(),true);
   await page.locator('[data-action="fready"]').click();assert.equal(await page.evaluate(()=>state.draft.step.pk),pair.a);
   assert.equal(await runningRest.count(),0);assert.equal(await pairReps.inputValue(),'8');
   assert.equal(await page.locator('.path-set[aria-current="step"]').getAttribute('data-path-id'),await page.evaluate(a=>fPathSetId(fPair(state.draft,dSlots(),a).moves,a,1),pair.a),'set 2A is current');
   // Unequal targets after Adjust still retain both moves and logged sets.
   await page.locator('.ftop [data-action="fmore"]').click();await page.locator('[data-action="fmoredo"][data-do="adjust"]').click();
   await page.locator('#adj-sets').fill('4');await page.locator('[data-action="adjsave"]').click();
   assert(await page.evaluate(({a,b})=>dSlots().some(s=>s.pk===a)&&dSlots().some(s=>s.pk===b)&&state.draft.sets[a][0].done&&state.draft.sets[b][0].done,pair));
   for(const [action,count] of [['addset',5],['rmset',4]]){
    await page.locator('.ftop [data-action="fmore"]').click();await page.locator('[data-action="fmoredo"][data-do="adjust"]').click();
    await page.locator(`[data-action="fmoredo"][data-do="${action}"]`).click();
    assert.deepEqual(await page.evaluate(pk=>[state.draft.sets[pk].length,state.adj[pk].sets,state.draft.sets[pk][0].done],pair.a),[count,4,true]);
   }
   // Existing list navigation keeps the workout draft and returns to its screen.
   await page.locator('.ftop [data-action="flist"]').click();assert.equal(await page.locator('.workout-list-sheet .acard').count(),1);
   await page.locator('[data-action="fjump"][data-to="'+pair.b+'"]').click();assert.equal(await page.evaluate(()=>state.draft.step.pk),pair.b);
   // Check-in choices apply once, after the explicit bottom Continue action.
   await seed(page,'cfeel');const cardioBefore=await page.evaluate(()=>JSON.stringify(state.settings.cardio));
   assert(await page.locator('[data-action="gcfeelconfirm"]').isDisabled());
   await page.locator('[data-action="gcfeelpick"][data-v="good"]').click();
   assert.equal(await page.evaluate(()=>JSON.stringify(state.settings.cardio)),cardioBefore);
   await page.locator('[data-action="gcfeelconfirm"]').click();assert.equal(await page.evaluate(()=>state.settings.cardio.checks),1);
   // A checklist can still switch back to guided timers via More.
   await seed(page,'warm-list');await page.locator('.ftop [data-action="fmore"]').click();await page.locator('[data-action="fmoredo"][data-do="gguide"]').click();assert.equal(await page.evaluate(()=>!!state.draft.listView),false);
   // Both saved summaries retain the underlying completion/resume behavior.
   for(const partial of [true,false]){
    await seed(page,'exercise');
    await page.evaluate(partial=>{const slots=dSlots();if(partial)state.draft.sets[slots[0].pk][0]={w:'20',r:'10',done:true};else for(const rows of Object.values(state.draft.sets))for(const row of rows){row.w='20';row.r='10';row.done=true;}finishWorkout();},partial);
    assert.equal(await page.locator('.workout-sheet .acard').count(),1);
    assert.equal(await page.evaluate(()=>logs[0].status),partial?'partial':'complete');
    assert.equal(await page.evaluate(()=>!!state.draft),partial);
    const modalBox=await page.locator('.workout-sheet').boundingBox();assert(modalBox.x>=0&&modalBox.x+modalBox.width<=width+1&&modalBox.y>=0,'summary fits viewport');
    const summary=page.locator('.workout-sheet');
    const done=summary.getByRole('button',{name:'Done',exact:true});
    const targets=summary.locator('details').filter({hasText:'Next targets'});
    assert.equal(await targets.evaluate(el=>el.open),false,'targets start collapsed');
    const doneBox=await done.boundingBox(), toggleBox=await targets.locator('summary').boundingBox();
    assert(doneBox.y+doneBox.height<=toggleBox.y,'Done comes before the disclosure');
    if(height>=568) assert(doneBox.y+doneBox.height<=height,`Done is visible without scrolling at ${width}×${height}`);
    await targets.locator('summary').click();
    assert.equal(await targets.evaluate(el=>el.open),true,'targets can be expanded');
    assert((await targets.locator('.asection').count())>0,'targets keep the saved exercise results');
    if(process.env.WORKOUT_LAYOUT_SCREENSHOTS&&width===390)await page.screenshot({path:path.join(process.env.WORKOUT_LAYOUT_SCREENSHOTS,partial?'summary-partial.png':'summary-complete.png')});
    await done.click();
    if(partial)assert.equal(await page.locator('[data-action="resume"]').count(),1);
   }
   await page.evaluate(()=>{AUTH.user=null;ui.tab='today';render();});
   assert.equal(await page.evaluate(()=>document.body.classList.contains('in-focus')),false);
   assert.equal(await page.locator('nav.tabs').evaluate(el=>getComputedStyle(el).display==='none'),false);
   await page.close();
  }
  assert.deepEqual(errors,[],'no unexpected browser errors');
  console.log(JSON.stringify({layouts:results.length,overflowingFittingScreens:results.filter(x=>x.needed<=x.available+1&&x.scroll>x.height+1),errors},null,2));
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
