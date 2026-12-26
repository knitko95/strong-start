// Real app + media loader, synthetic local state only. No backend mutations.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const url=process.argv[2]||'http://127.0.0.1:8731/',root=path.resolve(__dirname,'..'),catalogue=JSON.parse(fs.readFileSync(path.join(root,'exercise-guides/poses/catalogue.v1.json')));
const evidence=path.join(root,'test-results/pose-demos');fs.mkdirSync(evidence,{recursive:true});
(async()=>{
 const {inventory}=await import('./lib/pose-inventory.mjs'),mapping=inventory().library;
 const libraryIds=Object.fromEntries([...mapping].map(([id,key])=>[key,id]));
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'}),results=[];
async function open(width,options={}){const context=await browser.newContext({viewport:{width,height:900},serviceWorkers:'block',...options}),page=await context.newPage(),requests=[],errors=[];page.on('request',r=>requests.push(r.url()));page.on('pageerror',e=>{console.error(e.message);errors.push(e.message);});await context.route('**/*',route=>new URL(route.request().url()).origin===new URL(url).origin?route.continue():route.fulfill({status:200,body:''}));await page.addInitScript(()=>localStorage.setItem('dev_strongstart_local_only','1'));await page.goto(url);await page.waitForFunction(()=>typeof state!=='undefined'&&state&&document.querySelector('#app h1')&&!PAGE.flight&&!DEVICE.pending,null,{timeout:12000});await page.evaluate(()=>{closeModal();sb=null;AUTH.ready=true;AUTH.user=null;CLOUD.ok=false;ui.qsLater=true;state=defaults();logs=[];state.setup=null;state.onboarded=true;state.settings.goals=['muscle'];state.settings.days=[1,4];state.settings.split='ul2';state.places=[{k:'gym',n:'Synthetic gym',eq:EQ_ALL}];state.curPlace='gym';newBlock();ui.tab='today';render();});return {context,page,requests,errors};}
async function ready(page,selector='#app .eg-demo'){await page.locator(selector+'[data-guide-status="ready"]').waitFor({timeout:60000});}
try{for(const width of [1280,390,320]){
 const {context,page,requests,errors}=await open(width);
 await page.evaluate(()=>{startWorkout(weekKeys()[0]);const slots=dSlots();state.draft.subs={...state.draft.subs,[slots[0].pk]:'dumbbell-bench-press',[slots[1].pk]:'leg-press'};state.draft.step={ph:'ex',pk:slots[0].pk};state.draft.rampDone=99;state.draft.pairSeen=Object.fromEntries(dSlots().map(s=>[fPair(state.draft,dSlots(),s.pk)?.key||'none',true]));ui.tab='workout';render();});
 await ready(page);assert.equal(await page.locator('#app .eg-demo').getAttribute('data-media-type'),'pose');assert.equal(await page.locator('#app .eg-demo button').count(),1,'Only expand, no play/pause');
 const stage=page.locator('#app .pose-stage');await page.waitForFunction(()=>document.querySelector('#app .pose-stage')?.dataset.playing==='true');let phase=await stage.getAttribute('data-pose');await page.waitForFunction(previous=>document.querySelector('#app .pose-stage')?.dataset.pose!==previous,phase,{timeout:5000});
 await page.waitForTimeout(200);assert.equal(requests.some(r=>/shared\/player\.js|three\.module/.test(r)),false,'Image exercise must not load 3D runtime');assert(requests.some(r=>r.includes('/leg-press-')),'Next exercise pair preloads');assert(new Set(requests.filter(r=>r.endsWith('.webp'))).size<=4,'Do not fetch the whole image collection');
 const height=(await stage.boundingBox()).height;await page.locator('#app .eg-expand').click();assert((await stage.boundingBox()).height>height);await page.locator('#app .eg-expand').click();
 await page.locator('#app .hero-how').click();await page.locator('#modal .workout-info-sheet').waitFor();assert.equal(await stage.getAttribute('data-playing'),'false','Sheet pauses underlying workout');assert.equal(await page.locator('#modal .eg-play').count(),0);
 await page.evaluate(()=>{closeModal();ui.tab='library';render();exInfo('dumbbell-bench-press');});await ready(page,'#modal .eg-demo');assert.equal(await page.locator('#modal .eg-demo select').count(),0,'No speed selector in pose demos');await page.evaluate(()=>{closeModal();ui.tab='workout';render();});await page.waitForFunction(()=>document.querySelector('#app .pose-stage')?.dataset.playing==='true');
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});assert.equal(await stage.getAttribute('data-playing'),'false');await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
 await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(100);assert.equal(await stage.getAttribute('data-pose'),'0');await page.waitForTimeout(1000);assert.equal(await stage.getAttribute('data-pose'),'0');assert.equal(await stage.getAttribute('data-playing'),'false');await page.emulateMedia({reducedMotion:'no-preference'});
 await page.evaluate(()=>document.querySelector('#app .exercise-hero').style.transform='translateY(-3000px)');await page.waitForFunction(()=>document.querySelector('#app .pose-stage')?.dataset.playing==='false');await page.evaluate(()=>document.querySelector('#app .exercise-hero').style.transform='');await page.waitForFunction(()=>document.querySelector('#app .pose-stage')?.dataset.playing==='true');
 await page.evaluate(()=>{ui.tab='library';render();exInfo('dumbbell-bench-press');});await ready(page,'#modal .eg-demo');await page.screenshot({path:path.join(evidence,`workout-howto-${width}.png`),fullPage:true});
 await page.evaluate(()=>closeModal());assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);results.push({width,workout:true,howTo:true,noPlayPause:true,expand:true,preload:true,reducedMotion:true,visibility:true,covered:true,offscreen:true,pageErrors:errors});await context.close();
 }
 const {context,page,requests,errors}=await open(390,{reducedMotion:'reduce'});
 const before=await page.evaluate(()=>JSON.stringify({state,logs}));
 for(const id of Object.keys({...catalogue.exercises,...catalogue.sequences})){await page.evaluate(async({id,row})=>{
  if(row&&EX[row])exInfo(row);
  else if(row)prepLibraryInfo(row);
  else{
   modal('<div class="exercise-guide-mount"></div>');
   await StrongStartExerciseGuides.attach({exerciseId:id,mount:document.querySelector('#modal .exercise-guide-mount'),environment:APP_ENV});
  }
 },{id,row:libraryIds[id]});await ready(page,'#modal .eg-demo');assert.equal(await page.locator('#modal .eg-demo').getAttribute('data-media-type'),'pose');assert.equal(await page.locator('#modal .pose-stage img').count(),(catalogue.exercises[id]||catalogue.sequences[id]).frames.length);assert.equal(await page.locator('#modal .eg-demo select').count(),0,'No speed controls in any pose demo');assert.equal(await page.locator('#modal .pose-stage').getAttribute('data-playing'),'false');await page.evaluate(()=>closeModal());}
 assert.equal(await page.evaluate(()=>JSON.stringify({state,logs})),before,'Viewing demonstrations must not change plan/logs');assert.equal(requests.some(r=>/shared\/player\.js/.test(r)),false);
 const missing=[...mapping].find(([id,key])=>!id.startsWith('prep-')&&!catalogue.exercises[key]&&!catalogue.sequences[key]);
 if(missing){
 await page.evaluate(id=>exInfo(id),missing[0]);await page.locator('#modal .howto').waitFor();
 assert.equal(await page.locator('#modal .eg-demo,#modal canvas').count(),0);await page.evaluate(()=>closeModal());
 }
 assert.deepEqual(errors,[]);await context.close();results.push({allDemos:true,unchangedPlanLogs:true,writtenFallback:!!missing});
 const failed=await open(390,{reducedMotion:'reduce'});
 await failed.context.route('**/poses/assets/dumbbell-bench-press-*.webp',route=>route.abort());
 await failed.page.evaluate(()=>exInfo('dumbbell-bench-press'));
 await failed.page.locator('#modal .exercise-guide-mount > p[role=status]').waitFor();
 assert.equal(await failed.page.locator('#modal .eg-demo').count(),0);
 assert(await failed.page.locator('#modal .howto').count());
 assert(!failed.requests.some(r=>r.includes('/shared/player.js')));assert.deepEqual(failed.errors,[]);
 await failed.context.unroute('**/poses/assets/dumbbell-bench-press-*.webp');
 await failed.page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await ready(failed.page,'#modal .eg-demo');await failed.context.close();results.push({failedImageRecovery:true});
 fs.writeFileSync(path.join(evidence,'results.json'),JSON.stringify({url,results},null,2));console.log(JSON.stringify(results));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
