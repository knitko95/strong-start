// Public app only. Synthetic member, no saved account or API writes.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..'),url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert(['localhost','127.0.0.1'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const dest=path.join(root,'test-results/2d');
fs.mkdirSync(dest,{recursive:true});
const catalogue=JSON.parse(fs.readFileSync(path.join(root,'exercise-guides/poses/catalogue.v1.json')));
const publicEntries={...catalogue.exercises,...catalogue.sequences};
const retired=/exercise-guides\/(?:shared\/|registry\.v1|models\/|vendor\/|guides\.js)|\.glb\b|three\.module|model-viewer/;
(async()=>{
 const {inventory}=await import('./lib/pose-inventory.mjs'),mapping=inventory().library,total=mapping.size;
 const missing=[...mapping].find(([id,key])=>!id.startsWith('prep-')&&!publicEntries[key]);
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
 try{
  for(const width of [1280,390,320])for(const theme of ['light','dark']){
   const context=await browser.newContext({viewport:{width,height:width===320?640:900},hasTouch:width<400,serviceWorkers:'block',reducedMotion:'reduce'});
   const page=await context.newPage(),errors=[],requests=[],writes=[];
   page.setDefaultTimeout(12000);
   page.on('pageerror',e=>errors.push(e.message));
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   page.on('request',r=>requests.push(r.url()));
   await context.route('**/*',route=>{
    const r=route.request(),u=new URL(r.url());
    if(!['GET','HEAD'].includes(r.method())){writes.push(u.pathname);return route.abort();}
    return u.origin===url.origin&&!u.pathname.startsWith('/api/')?route.continue():route.fulfill({status:200,body:''});
   });
   await page.addInitScript(()=>localStorage.setItem('dev_strongstart_local_only','1'));
   await page.goto(url.href);
   await page.waitForFunction(()=>typeof state==='object'&&state&&document.querySelector('#app h1')&&!PAGE.flight&&!DEVICE.pending);
   const info=await page.evaluate(()=>({testing:document.body.innerText.includes('TESTING'),environment:APP_ENV,backend:SB_URL,commit:APP_BUILD.commit}));
   assert.equal(info.testing,true);assert.equal(info.environment,'development');
   assert.equal(info.backend,'https://gvyfgqhgqnfmtoytqpeo.supabase.co');
   if(process.env.EXPECTED_COMMIT)assert.equal(info.commit,process.env.EXPECTED_COMMIT);
   await page.evaluate(theme=>{
    closeModal();sb=null;AUTH.ready=true;AUTH.user=null;AUTH.coach=false;CLOUD.ok=false;ui.qsLater=true;
    state=defaults();state.setup=null;state.onboarded=true;logs=[];
    Object.assign(state.settings,{goals:['muscle'],days:[1,3,5],split:'fb3',mins:45,theme,sound:false});
    state.places=[{k:'gym',n:'Synthetic',eq:EQ_ALL}];state.curPlace='gym';newBlock();
    state.settings.pain=['shoulders'];
    state.hidden=[{kind:'ex',key:weekKeys()[0],exId:'barbell-bench-press',name:'Barbell Bench Press'},
     {kind:'warm',key:weekKeys()[0],name:'Dead bugs'}];
    Object.assign(ui,{tab:'today',libEasy:false,libShowAll:true,libBody:'',libMove:'',libEq:'',libQ:''});
    render();
   },theme);
   await page.locator('[data-action=tab][data-tab=library]').click();
   const rows=page.locator('.lib-item'),first=rows.locator('[data-id=barbell-bench-press]');
   await first.locator('.library-demo[data-preview-status=ready]').waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme);
   assert.equal(await rows.count(),total);assert.equal(await rows.locator('.lt button').count(),0);
   assert.equal(await rows.locator('.library-demo').count(),total);
   assert.equal(await first.locator('.pain-warning-badge').count(),1);assert.match(await first.getAttribute('aria-label'),/Caution/i);
   assert.equal(await first.locator('.hm-chip').innerText(),'Hidden');
   assert.equal(await first.locator('img').getAttribute('alt'),'');
   assert.equal((await first.locator('.library-demo').boundingBox()).width,46);
   const initial=requests.filter(r=>r.includes('/poses/tiles/'));
   assert(initial.length&&initial.length<Object.keys(publicEntries).length,'Load only tiles near the viewport');
   assert(!requests.some(r=>r.includes('/poses/assets/')),'Library never requests full frames');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const data=()=>page.evaluate(()=>JSON.stringify({state,logs}));
   const before=await data();
   await page.screenshot({path:path.join(dest,`library-${width}-${theme}.png`)});
   await first.locator('.library-demo img').click();
   await page.locator('#modal [data-exercise-guide=barbell-bench-press][data-guide-status=ready]').waitFor();
   assert.equal(await page.locator('#modal .howto').count(),1);
   assert.equal(await page.locator('#modal .sheet').count(),1);
   await page.evaluate(()=>closeModal());
   await page.locator('#libq').fill('Dead bug');
   const prep=rows.locator('[data-id=prep-dead-bugs]');
   await prep.locator('.library-demo[data-preview-status=ready]').waitFor();
   assert.equal(await rows.count(),2);
   const ref=await prep.locator('img').getAttribute('src');
   assert.equal(ref,await rows.locator('[data-id=dead-bug] img').getAttribute('src'));
   assert(ref.endsWith(publicEntries['dead-bug'].preview.tile.asset));
   assert.equal(await prep.locator('.hm-chip').innerText(),'Hidden');
   await page.locator('#libmove').selectOption('activation');
   assert.equal(await rows.count(),1);
   await prep.locator('.library-demo').click();
   await page.locator('#modal [data-exercise-guide=dead-bug][data-guide-status=ready]').waitFor();
   await page.evaluate(()=>closeModal());
   assert.equal(await page.locator('#libmove').inputValue(),'activation');
   assert.equal(await page.locator('#libq').inputValue(),'Dead bug');
   await page.locator('#libmove').selectOption('');
   await page.locator('#libq').fill('');
   if(missing){
    const row=rows.locator('[data-id="'+missing[0]+'"]');
    await row.scrollIntoViewIfNeeded();
    await row.locator('[data-preview-status=missing] .mthumb').waitFor();
    await row.click();await page.locator('#modal .howto').waitFor();
    assert.equal(await page.locator('#modal .eg-demo').count(),0);await page.evaluate(()=>closeModal());
   }
   await page.locator('#libeq').selectOption('db');
   assert((await rows.count())>0&&(await rows.count())<total);
   await page.locator('#libeq').selectOption('');
   assert.equal(await rows.count(),total);
   if(width===390&&theme==='light'){
    for(const [id,key] of mapping){
     const entry=publicEntries[key];
     if(!entry)continue;
     const thumb=rows.locator('[data-id="'+id+'"] .library-demo');
     await thumb.scrollIntoViewIfNeeded();await thumb.locator('img').waitFor();
     assert((await thumb.locator('img').getAttribute('src')).endsWith(entry.preview.tile.asset),id);
    }
   }
   assert.equal(await data(),before,'Browsing exercises preserves plans, settings and history');
   assert(!requests.some(r=>retired.test(r)),'No retired media');
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
   console.log('PASS library',width,theme,initial.length,'initial tile requests, no full poses before opening, search, filters, warnings, hidden labels and single-tap instructions');
   await context.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
