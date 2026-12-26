// Browser-only fixtures. Neither catalogue nor review requests leave this browser as writes.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8731/').origin;
assert(['localhost','127.0.0.1'].includes(new URL(origin).hostname)||origin==='https://dev.strongstart.app');
const root=path.resolve(__dirname,'..'),base=path.join(root,'exercise-guides/poses');
const demo=JSON.parse(fs.readFileSync(path.join(base,'catalogue.v1.json'))).exercises['hammer-curl'];
const cases=[
 ['still',[900],0],['loop',[430,580],1],['hold',[440,520,900],2],['loop',[320,410,300,460,390,400],3]
];
(async()=>{
 const {candidateVersion}=await import('./lib/pose-review-core.mjs');
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
 try{
  const exercises=[],catalogue={schemaVersion:1,exercises:{},sequences:{}};
  for(const [playback,timingMs,frame] of cases){
   const id='fixture-'+timingMs.length,frames=timingMs.map((_,i)=>demo.frames[i%2]);
   const presentation={playback,timingMs,preview:{frame}};
   const version=candidateVersion(frames.map(f=>({url:'/exercise-guides/poses/'+f.asset,sha256:f.sha256,width:f.width,height:f.height})),presentation);
   const name='Synthetic '+playback+' '+frames.length;
   catalogue.sequences[id]={...presentation,name,enabledEnvironments:['development'],review:'owner-approved',frames};
   exercises.push({id,name,revision:2,history:[],assignment:null,review:{versionId:version.id,status:'unreviewed',note:''},
    approvedVersionId:null,developmentVersionId:null,productionVersionId:null,
    versions:[{...version,createdAt:new Date().toISOString(),references:[],constraints:[],audit:{status:'not-recorded',findings:[],checks:[]}}]});
  }
  for(const width of [390,320]){
   const context=await browser.newContext({viewport:{width,height:820},serviceWorkers:'block'});
   const errors=[],writes=[],review=await context.newPage(),app=await context.newPage();
   for(const page of [app,review]){page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));}
   await context.route('**/*',route=>{
    const r=route.request(),u=new URL(r.url());
    if(r.method()!=='GET'){writes.push(u.pathname);return route.abort();}
    if(u.origin!==origin)return route.fulfill({status:200,body:''});
    if(u.pathname.endsWith('/poses/catalogue.v1.json'))return route.fulfill({json:catalogue});
    if(u.pathname==='/api/pose-review/config')return route.fulfill({json:{hosted:true}});
    if(u.pathname==='/api/pose-review/state')return route.fulfill({json:{schemaVersion:1,mode:'workspace',token:'synthetic',exercises}});
    if(u.pathname.startsWith('/api/'))return route.abort();
    return route.continue();
   });
   await app.addInitScript(()=>localStorage.setItem('dev_strongstart_local_only','1'));
   await app.goto(origin+'/');
   await app.waitForFunction(()=>typeof state==='object'&&state&&!DEVICE.pending&&document.querySelector('#app h1'));
   await review.goto(origin+'/exercise-guides/pose-review/');
   const motion=width===320?'reduce':'no-preference';
   for(const page of [app,review])await page.emulateMedia({reducedMotion:motion});
   for(const item of exercises){
    const v=item.versions[0];
    await review.locator('[data-exercise-id="'+item.id+'"]').click();
    await review.locator('.review-tile[data-frame="'+v.preview.frame+'"] canvas').waitFor();
    await review.locator('#pose-stage').scrollIntoViewIfNeeded();
    await app.evaluate(async id=>{
     closeModal();modal('<h2>Playback fixture</h2><div class="exercise-guide-mount"></div>');
     await StrongStartExerciseGuides.attach({exerciseId:id,mount:document.querySelector('#modal .exercise-guide-mount'),environment:APP_ENV});
    },item.id);
    for(const [page,selector] of [[app,'#modal .pose-stage'],[review,'#pose-stage']]){
     await page.bringToFront();const stage=page.locator(selector);await stage.waitFor();await stage.scrollIntoViewIfNeeded();
     assert.equal(await stage.getAttribute('data-playback'),v.playback);
     assert.deepEqual(await stage.locator('img').evaluateAll(imgs=>imgs.map(i=>new URL(i.src).pathname)),v.frames.map(f=>f.url));
     assert.equal(await stage.locator('img:visible').count(),1);
     if(v.playback==='hold')await page.waitForFunction(([selector,i])=>{const d=document.querySelector(selector)?.dataset;return d?.pose===String(i)&&d.playing==='false';},[selector,v.frames.length-1]);
     if(motion==='reduce'||v.playback!=='loop'){
      assert.equal(await stage.getAttribute('data-playing'),'false');
      assert.equal(await stage.getAttribute('data-pose'),String(v.playback==='hold'?v.frames.length-1:0));
     }else{
      await page.waitForFunction(s=>document.querySelector(s)?.dataset.playing==='true',selector);
      const previous=await stage.getAttribute('data-pose');
      await page.waitForFunction(([s,p])=>document.querySelector(s)?.dataset.pose!==p,[selector,previous]);
     }
    }
    assert.equal(await review.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.equal((await review.locator('.review-tile canvas').boundingBox()).width,46);
    if(v.frames.length>1)assert((await review.locator('#playback-note').textContent()).includes(v.frames.map(f=>f.durationMs).join(' / ')));
    if(v.playback==='hold'&&motion==='no-preference'){
     await review.getByRole('button',{name:'Replay setup'}).click();
     assert.equal(await review.locator('#pose-stage').getAttribute('data-pose'),'0');
    }
    await review.locator('[data-view=pose'+(v.frames.length-1)+']').click();
    await review.locator('#pose-stage[data-pose="'+(v.frames.length-1)+'"][data-playing=false]').waitFor();
   }
   assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
   console.log('PASS app/review playback parity',width,motion,'single still, pair, hold, six-frame sequence, timing, tile, pose inspection');
   await context.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
