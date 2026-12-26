// Optional browser suite: npm-provided Playwright, Chrome, synthetic accounts.
// RPCs are simulated; scripts/test-sync.sql separately exercises the dev database.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');
const clone=x=>JSON.parse(JSON.stringify(x));
const server=http.createServer((req,res)=>{const file=path.join(root,'dist',req.url.split('?')[0]==='/'?'index.html':req.url.split('?')[0]);try{res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.js')?'application/javascript':file.endsWith('.png')?'image/png':'application/octet-stream');res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url=process.argv[2]||`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const results=[];
 try{for(const width of [1280,390,320]){
  const backend={revision:'0',state:null,logs:[],deleted:[]},updates=[];let fail=false,lose=false;
  async function rpc(name,p){
   if(fail)return {error:{message:'Synthetic network failure'}};
   if(name==='read_account_changes'){
    const changes=p.p_since===backend.revision?[]:[
     ...backend.logs.map(data=>({id:data.id,data,deleted:false})),
     ...backend.deleted.map(id=>({id,deleted:true}))
    ];
    return {data:clone({revision:backend.revision,state:backend.state,changes,next:null})};
   }
   if(name!=='commit_account_changes')return {data:false};
   if(p.p_revision!==backend.revision)return {data:{ok:false}};
   const st=clone(p.p_state);let applied=0;
   if(p.p_apply_coach&&st.block&&!st.draft)for(const u of updates.filter(u=>!u.applied)){st.block.plan={...st.block.plan,...u.plan};st.coach={note:u.note};u.applied=true;applied++;}
   const byId=new Map(backend.logs.map(l=>[l.id,l]));
   for(const id of p.p_deletes){byId.delete(id);backend.deleted.push(id);}
   for(const l of p.p_upserts){assert(!backend.deleted.includes(l.id));byId.set(l.id,l);}
   const next=[...byId.values()];
   if(JSON.stringify(st)!==JSON.stringify(backend.state)||JSON.stringify(next)!==JSON.stringify(backend.logs)||applied){
    backend.revision=String(+backend.revision+1);backend.state=st;backend.logs=clone(next);
   }
   if(lose){lose=false;return {error:{message:'Synthetic response loss'}};}
   return {data:{ok:true,applied,revision:backend.revision,state:clone(backend.state)}};
  }
  const pages=[],errors=[];
  for(let i=0;i<2;i++){
   const page=await browser.newPage({viewport:{width,height:844}});pages.push(page);
   // Cover the localStorage fallback with the same delta API as IndexedDB.
   await page.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined}));
   page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.fulfill({status:200,body:''}));
   await page.exposeFunction('syntheticRpc',rpc);const response=await page.goto(url);
   assert.equal((await response.text()).replace(/\r\n/g,'\n'),html.replace(/\r\n/g,'\n'),'served source differs from tested build');
   await page.waitForFunction(()=>state&&document.querySelector('#app h1')&&!PAGE.flight&&!DEVICE.pending);
   await page.evaluate(initial=>{
    state=defaults();state.setup=null;state.onboarded=true;state.settings.name='Sync test';state.settings.goals=['muscle'];state.settings.days=[1,4];state.settings.split='ul2';state.settings.comfort='machines';state.settings.tstyle='machines';state.settings.cardio={style:'walk',jog:'none',after:0};state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';logs=[];newBlock();
    if(initial.state){state=copySync(initial.state);logs=copySync(initial.logs);}
    SYNC={owner:'synthetic',base:initial.state?copySync(initial):null,conflict:null,recovery:null};
    AUTH.user={id:'synthetic',email:'sync@example.invalid'};AUTH.access='ok';AUTH.ready=true;
    sb={rpc:(name,p)=>window.syntheticRpc(name,p),auth:{signOut:async()=>({error:null})}};
    CLOUD.ok=true;clearTimeout(CLOUD.t);ui.qsLater=true;ui.tab='settings';ui.open={profile:true};persistLocal();render();
   },clone(backend));
   await page.evaluate(()=>pushCloud());
  }
  const [a,b]=pages;
  // Routine queued, sending, checking and successful sync never show a warning.
  assert.equal(await b.locator('#sync').isVisible(),false);
  for(const flags of [{pending:true},{busy:true},{ok:false}]){
   await b.evaluate(flags=>{Object.assign(CLOUD,flags);setSync();},flags);
   assert.equal(await b.locator('#sync').isVisible(),false);
   await b.evaluate(()=>{CLOUD.pending=false;CLOUD.busy=false;CLOUD.ok=true;setSync();});
  }
  await b.evaluate(()=>{storageOk=false;setSync();});
  assert.match(await b.locator('#sync').innerText(),/Device save failed/);
  await b.locator('#sync').focus();await b.keyboard.press('Enter');
  await b.getByRole('heading',{name:'Device save failed'}).waitFor();
  await b.getByRole('dialog').locator('.sheet-close').click();
  await b.evaluate(()=>{storageOk=true;setSync();});
  assert.equal(await b.locator('#sync').isVisible(),false);
  await b.context().setOffline(true);
  await b.waitForFunction(()=>!document.getElementById('sync').hidden);
  assert.match(await b.locator('#sync').innerText(),/Sync pending/);
  await b.context().setOffline(false);
  await b.waitForFunction(()=>!CLOUD.busy&&document.getElementById('sync').hidden);

  await a.evaluate(()=>{state.settings.name='Phone version';save();});await a.evaluate(()=>pushCloud());
  await b.evaluate(()=>{state.settings.name='Tablet version';save();});assert.equal(await b.evaluate(()=>pushCloud()),false);
  assert.match(await b.locator('#sync').innerText(),/Review sync conflict/);
  await b.locator('#sync').click();await b.getByRole('heading',{name:'Review sync conflict'}).waitFor();
  assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
  await b.screenshot({path:path.join(root,`test-results/sync-conflict-${width}.png`),fullPage:true});
  await b.getByRole('button',{name:'Use account version',exact:true}).click();
  await b.waitForFunction(()=>!CLOUD.busy&&!SYNC.conflict&&state.settings.name==='Phone version');
  assert.equal(await b.evaluate(()=>SYNC.recovery.device.state.settings.name),'Tablet version');
  // A coach update stays pending during a paused workout.
  await b.evaluate(()=>{startWorkout(weekKeys()[0]);Object.assign(Object.values(state.draft.sets)[0][0],{w:'20',r:'8',done:true});state.draft.pausedAt=Date.now();save();});
  assert.equal(await b.evaluate(()=>pushCloud()),true);
  updates.push({plan:{},note:'Atomic coach note'});await b.evaluate(()=>pushCloud());assert.equal(updates[0].applied,undefined);
  assert.equal(await b.evaluate(()=>newBlock()),false,'a pending coach change cannot bypass program protection');
  assert.equal(Object.values(backend.state.draft.sets)[0][0].done,true,'paused set persisted on the server mock');
  assert.deepEqual(await b.evaluate(()=>state.draft.sets),backend.state.draft.sets);
  await b.evaluate(()=>{state.draft=null;save();});await b.evaluate(()=>pushCloud());assert.equal(updates[0].applied,true);
  assert.equal(await b.evaluate(()=>state.coach.note),'Atomic coach note');
  // Losing a response after a commit is safely recovered by Retry sync.
  updates.push({plan:{},note:'Recovered coach note'});lose=true;assert.equal(await b.evaluate(()=>pushCloud()),false);
  await b.locator('#sync').click();await b.getByRole('button',{name:'Retry sync',exact:true}).click();
  await b.waitForFunction(()=>!CLOUD.busy&&!CLOUD.failed&&state.coach.note==='Recovered coach note');
  fail=true;await b.evaluate(()=>{state.settings.name='Offline retained';save();});assert.equal(await b.evaluate(()=>pushCloud()),false);
  assert.equal(await b.evaluate(()=>JSON.parse(localStorage.getItem(LS)).state.settings.name),'Offline retained');
  // A failure arriving after workout render is still visible in the shared top banner.
  await b.evaluate(()=>{startWorkout(weekKeys()[0]);ui.tab='workout';render();clearTimeout(CLOUD.t);CLOUD.failed=true;setSync();});
  assert.equal(await b.locator('body').evaluate(el=>el.classList.contains('in-focus')),true);
  assert.equal(await b.locator('#sync').isVisible(),true);
  assert.equal(await b.locator('#workout-sync').count(),0);
  assert.equal(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await b.evaluate(()=>window.scrollTo(0,300));
  assert((await b.locator('#sync').boundingBox()).y>=0,'banner stays at the top when scrolling');
  await b.locator('#sync').click();await b.getByRole('heading',{name:'Sync failed'}).waitFor();
  await b.getByRole('dialog').locator('.sheet-close').click();
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
  await b.screenshot({path:path.join(root,`test-results/sync-banner-${width}.png`),fullPage:true});
  fail=false;assert.equal(await b.evaluate(()=>pushCloud()),true);
  assert.equal(await b.locator('#sync').isVisible(),false);
  await b.evaluate(()=>{coachMode={uid:'synthetic-preview'};setSync();});
  assert.equal(await b.locator('#sync').isVisible(),false,'coach preview is not a sync problem');
  await b.evaluate(()=>{coachMode=null;setSync();});
  assert.deepEqual(errors,[]);results.push({width,conflictChoice:true,recoveryCopy:true,draftDeferral:true,lostResponseRetry:true,offlineRecovery:true,errors});
  for(const page of pages)await page.close();
 }
 fs.writeFileSync(path.join(root,'test-results/sync-browser-results.json'),JSON.stringify({url,results},null,2));console.log(JSON.stringify({url,results}));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
