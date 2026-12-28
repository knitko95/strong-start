// Synthetic account and image responses only. Never send credentials to a server.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert(['localhost','127.0.0.1'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const demo=require('../exercise-guides/poses/catalogue.v1.json').exercises['hammer-curl'];
const id='45-degree-leg-press',entry={name:'Test preview',pending:true,version:'v-0000000000000001',playback:'hold',preview:{frame:1},
 frames:demo.frames.map(({width,height})=>({width,height,durationMs:300}))};
(async()=>{
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
 try{
  for(const width of [390,320]){
   const page=await browser.newPage({viewport:{width,height:720},serviceWorkers:'block'});
   const requests=[],errors=[];
   page.setDefaultTimeout(12000);
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.pathname==='/api/pose-review/previews'){
     assert.equal(u.origin,url.origin);
     assert.equal(req.headers().authorization,'Bearer synthetic');
     requests.push(u.search);
     if(!u.search)return route.fulfill({json:{[id]:entry,'hammer-curl':entry}});
     assert.equal(u.searchParams.get('id'),id);
     const frame=demo.frames[Number(u.searchParams.get('frame'))];
     return route.fulfill({path:path.join(__dirname,'../exercise-guides/poses',frame.asset),contentType:'image/webp'});
    }
    if(req.headers().authorization||req.method()!=='GET'||u.origin!==url.origin||u.pathname.startsWith('/api/'))return route.fulfill({body:''});
    return route.continue();
   });
   await page.addInitScript(()=>localStorage.setItem('dev_strongstart_local_only','1'));
   await page.goto(url.href);
   await page.waitForFunction(()=>typeof state==='object'&&state&&document.querySelector('#app h1')&&!PAGE.flight&&!DEVICE.pending);
   if(process.env.EXPECTED_COMMIT)assert.equal(await page.evaluate(()=>APP_BUILD.commit),process.env.EXPECTED_COMMIT);
   await page.evaluate(()=>{
    closeModal();AUTH.ready=true;CLOUD.ok=false;ui.qsLater=true;
    state=defaults();state.setup=null;state.onboarded=true;logs=[];
    Object.assign(state.settings,{goals:['muscle'],days:[1,3,5],split:'fb3',mins:45});
    state.places=[{k:'gym',n:'Synthetic',eq:EQ_ALL}];state.curPlace='gym';newBlock();
    Object.assign(ui,{tab:'library',libEasy:false,libShowAll:true,libBody:'',libMove:'',libEq:'',libQ:'45-degree'});
    render();
   });
   const row=page.locator('.lib-item [data-id="'+id+'"]');
   await row.locator('[data-preview-status=missing]').waitFor();
   assert.equal(requests.length,0);
   await page.evaluate(()=>{
    AUTH.user={id:'synthetic'};AUTH.access='ok';
    sb={auth:{getSession:async()=>({data:{session:{user:AUTH.user,access_token:'synthetic'}}})}};
    render();
   });
   await row.locator('[data-preview-status=ready] img').waitFor();
   assert.equal(requests.length,2);assert.match(requests[1],/frame=1/);
   await row.click();
   await page.locator('#modal .pose-stage[data-pose="1"] .pose-review-label').waitFor();
   assert.equal(requests.length,3);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert(await page.evaluate(async()=>!(await StrongStartPoseDemos.find('hammer-curl',APP_ENV)).previewOnly));
   assert.equal(await page.evaluate(id=>StrongStartPoseDemos.find(id,'production'),id),null);
   await page.evaluate(id=>{
    closeModal();startWorkout(weekKeys()[0]);const slot=dSlots()[0];
    state.draft.subs={...state.draft.subs,[slot.pk]:id};state.draft.step={ph:'ex',pk:slot.pk};
    state.draft.rampDone=99;ui.tab='workout';render();
   },id);
   await page.locator('#app .pose-review-label').waitFor();
   await page.locator('#app .eg-expand').click();
   await page.locator('#app .eg-inline.expanded .pose-stage').waitFor();
   await page.evaluate(()=>{AUTH.user=null;AUTH.access=null;sb=null;ui.tab='library';render();});
   assert.equal(await page.evaluate(id=>StrongStartPoseDemos.find(id,'development'),id),null);
   assert.deepEqual(errors,[]);
   console.log('PASS signed-in previews, hold tile, How to, workout, approved precedence, sign-out and production isolation',width);
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
