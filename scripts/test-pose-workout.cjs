// Synthetic catalogue entries are local browser fixtures for routing, never technique evidence.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8731/').origin;
assert(['localhost','127.0.0.1'].includes(new URL(origin).hostname)||origin==='https://dev.strongstart.app');
const catalogue=JSON.parse(fs.readFileSync(path.join(__dirname,'../exercise-guides/poses/catalogue.v1.json')));
const base=catalogue.exercises['hammer-curl'];
for(const id of ['push-up','knee-push-up','prep-standing-quad-stretch','prep-seated-twist','easy-walk','jog','rowing-machine','towel-row-on-a-door']){
 delete catalogue.sequences[id];
 catalogue.exercises[id]={...base,name:'Synthetic '+id,playback:'still',frames:[base.frames[0]],preview:{frame:0}};
}
(async()=>{
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
 try{
  for(const width of [390,320]){
   const context=await browser.newContext({viewport:{width,height:width===390?845:675},serviceWorkers:'block',hasTouch:true});
   const page=await context.newPage(),errors=[],writes=[];
   page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
   await context.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(!['GET','HEAD'].includes(req.method())){writes.push(u.pathname);return route.abort();}
    if(u.origin!==origin||u.pathname.startsWith('/api/'))return route.fulfill({status:200,body:''});
    if(u.pathname.endsWith('/poses/catalogue.v1.json'))return route.fulfill({json:catalogue});
    return route.continue();
   });
   await page.addInitScript(()=>localStorage.setItem('dev_strongstart_local_only','1'));
   await page.goto(origin+'/');
   await page.waitForFunction(()=>typeof state!=='undefined'&&state&&!DEVICE.pending&&!PAGE.flight&&document.querySelector('#app h1'));
   const plan=()=>page.evaluate(()=>JSON.stringify([state.block.plan,logs]));
   const guide=()=>page.evaluate(()=>{const g=state.draft.guide;return [g.i,g.s,g.mode];});
   const ready=(id,surface='#app')=>page.locator(surface+' [data-exercise-guide="'+id+'"][data-guide-status="ready"]').waitFor();
   const click=action=>page.locator('#app [data-action="'+action+'"]:visible').first().click();
   const pk=await page.evaluate(()=>{
    closeModal();sb=null;AUTH.ready=true;AUTH.user=null;CLOUD.ok=false;ui.qsLater=true;state=defaults();logs=[];state.onboarded=true;state.setup=null;
    Object.assign(state.settings,{goals:['muscle'],days:[1,4],split:'ul2',sound:false});
    state.places=[{k:'gym',n:'Test',eq:EQ_ALL}];state.curPlace='gym';newBlock();ui.tab='today';render();startWorkout(weekKeys()[0]);
    const d=state.draft,slots=dSlots(),pk=slots[0].pk;
    d.step={ph:'ex',pk};d.rampDone=99;d.pairSeen=Object.fromEntries(slots.map(s=>[fPair(d,slots,s.pk)?.key||'none',true]));
    ui.tab='workout';render();return pk;
   });
   const original=await plan();
   for(const id of ['dumbbell-bench-press','leg-press','push-up']){
    await page.evaluate(({pk,id})=>applyExerciseSwap(pk,id,false),{pk,id});await ready(id);
    assert.equal(await page.evaluate(pk=>dSlots().find(s=>s.pk===pk).id,pk),id);
    assert.equal(await plan(),original);
   }
   await click('ffinon');
   const easier=page.locator('#app .fin-off [data-action=exinfo]');
   assert.equal(await easier.getAttribute('data-id'),'knee-push-up');
   await easier.click();await ready('knee-push-up','#modal');
   assert.equal(await page.locator('#app [data-exercise-guide=push-up]').count(),1);
   await page.locator('#modal [data-action=closemodal]').last().click();
   await ready('push-up');assert.equal(await plan(),original);
   await page.evaluate(()=>{
    // Only replace exercise selection. Keep rendering, events, timers, swap resolution and state management real.
    const provide=sessionExtras;
    sessionExtras=(d,slots)=>({...provide(d,slots),finisher:null,cool:[],warm:[
     {k:'m0',t:'Standing quad stretch',d:'45 s per side',alts:[{t:'Seated twist',d:'45 s per side'}]},
     {k:'w',t:'Walk-jog',d:'2 min',mode:'jog',phases:[{label:'Brisk walk',sec:60},{label:'Easy jog',sec:60}]},
     {k:'m2',t:'Towel row on a door',d:'8 reps'}
    ]});
    const d=state.draft;d.guide=null;d.warm={};d.wskip={};d.wsub={};d.listView=false;d.step={ph:'warm'};render();
   });
   await ready('prep-standing-quad-stretch');
   assert.deepEqual(await guide(),[0,0,'ready']);
   await click('gnow');assert.deepEqual(await guide(),[0,0,'run']);
   await click('ghowto');await ready('prep-standing-quad-stretch','#modal');
   assert.deepEqual(await guide(),[0,0,'paused']);
   const left=await page.evaluate(()=>state.draft.guide.left);
   assert(left>0&&left<=45000);
   await page.locator('#modal [data-action=gresume]').click();
   assert.deepEqual(await guide(),[0,0,'run']);
   await click('gdone');assert.deepEqual(await guide(),[0,1,'gap']);
   await click('gnow');assert.deepEqual(await guide(),[0,1,'run']);await ready('prep-standing-quad-stretch');
   await page.evaluate(()=>{gPauseMove();xSwapSheet('warm','m0');});
   await page.locator('#modal [data-action=xpick][data-i="0"]').click();
   await ready('prep-seated-twist');
   assert.equal(await page.locator('#app [data-exercise-guide=prep-standing-quad-stretch]').count(),0);
   await page.evaluate(()=>{gChooseMove(1);render();});
   await click('gnow');await click('ghowto');await ready('easy-walk','#modal');
   await page.locator('#modal [data-action=gresume]').click();await click('gdone');
   assert.deepEqual(await guide(),[1,1,'run']);
   await click('ghowto');await ready('jog','#modal');
   await page.locator('#modal [data-action=gresume]').click();
   await page.evaluate(()=>{gChooseMove(2);render();});
   await ready('towel-row-on-a-door');
   assert.equal(await page.locator('[data-exercise-guide=rowing-machine]').count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert.equal(await plan(),original);assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
   console.log('PASS workout routes',width,'strength swaps, easier finish, switch sides, guide pause/resume, alternate warm-up, cardio phases, towel row and unchanged plan/history');
   await context.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
