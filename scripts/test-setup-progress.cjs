// Quick setup, legacy goal step, activity time, baseline score and indexed history Synthetic data only.
// node scripts/test-setup-progress.cjs [http://127.0.0.1:8731/ | https://dev.strongstart.app/]
const {chromium,webkit}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const root=path.resolve(__dirname,'..'), url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';

(async()=>{
  const browser=process.env.SETUP_WEBKIT==="1"?await webkit.launch():await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    const page=await browser.newPage({viewport:{width:320,height:568},serviceWorkers:'block',reducedMotion:'reduce'}), errors=[];
    page.setDefaultTimeout(16000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    await page.route('**/*',route=>{
      const req=route.request(), u=new URL(req.url());
      if(u.origin!==url.origin||req.method()!=='GET'||u.pathname.startsWith('/api/')) return route.fulfill({status:200,contentType:req.resourceType()==='stylesheet'?'text/css':'text/javascript',body:''});
      if(process.argv[2]) return route.continue();
      const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
      return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:''});
    });
    // Exercise the existing eight-step workflow that is still used on main.
    await page.addInitScript(()=>{window.LIVE_FLOW_TEST=true;});
    await page.goto(url.href);
    await page.waitForFunction(()=>typeof state==='object'&&state&&document.querySelector('#app h1'));
    assert.equal(await page.evaluate(()=>SB_URL),'https://gvyfgqhgqnfmtoytqpeo.supabase.co');
    assert.match(await page.locator('#environment-banner').innerText(),/TESTING/i);
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal page scrolling');
    const act=(k,v)=>page.locator('[data-action="'+k+'"]'+(v?'[data-v="'+v+'"]':'')).first();
    const tap=(...args)=>act(...args).click();
    await page.evaluate(()=>{closeModal();sb=null;AUTH.ready=true;AUTH.user=null;CLOUD.ok=false;ui.qsLater=true;lsSet(LOCAL_ONLY_KEY,'1');state=defaults();logs=[];render();});
    // Next checks paged history asynchronously. Wait for the expected screen before inspecting controls.
    const next=async step=>{
      await tap('sunext');
      await page.waitForFunction(expected=>state.setup?.step===expected,step);
    };
    assert.match(await page.locator('#app').innerText(),/Step 1 of 8/i);
    await next('goal');await tap('sugoal','muscle');await next('places');
    await tap('suplace','gym');await next('equip');
    assert(await page.locator('.setup-equipment summary').count()>1);
    assert(await act('sunext').isDisabled());
    await page.locator('.setup-equipment summary').first().click();
    assert(await page.locator('.setup-equipment details[open] p').isVisible());
    await tap('sueqconfirm');
    assert.equal(await page.evaluate(()=>document.activeElement.dataset.action),'sunext');
    await next('experience');
    await tap('sulevel','start');await tap('suquickcomfort','learning');await next('pain');
    assert.equal(await act('sunext').isDisabled(),true);
    await tap('supain','none');await next('schedule');
    assert.equal(await page.evaluate(()=>state.setup.step),'schedule');
    await next('week1');await fits();
    assert.match(await page.locator('#app').innerText(),/Step 8 of 8/i);
    assert.equal(await page.locator('.wday:visible').count(),0);
    await page.locator('.ob details summary').first().click();
    assert.ok(await page.locator('.wday:visible').count()>0);
    await tap('sufinish');await page.waitForTimeout(1300);
    assert.equal(await page.locator('#modal .sheet').count(),0);
    assert.equal(await page.evaluate(()=>pendingQs().length),0);
    await fits();await tap('rdnone');
    assert.equal(await page.evaluate(()=>state.settings.rest.kind),'none');
    await page.locator('[data-action="tab"][data-tab="library"]:visible').first().click();
    await page.locator('#libq').fill('leg press');
    assert(await page.locator('.lib-item').count()>0);
    assert.equal(await page.locator('[data-action="libshowall"]').count(),0,'No unrelated equipment count');
    await page.locator('#libq').fill('no-search-results-123');
    await tap('libclear');
    assert.equal(await page.locator('#libq').inputValue(),'');
    const count=await page.locator('.lib-item').count();
    const extra=Number((await act('libshowall').innerText()).match(/\d+/)[0]);
    await tap('libshowall');
    assert.equal(await page.locator('.lib-item').count(),count+extra);
    await page.locator('[data-action="tab"][data-tab="today"]:visible').first().click();
    assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.rings .r3')).color===getComputedStyle(document.body).color),true);
    await page.evaluate(async()=>{
      const sessions=(i,partial=false)=>({id:'recent-'+i,date:new Date(Date.now()-(4-i)*864e5).toISOString(),units:'lb',name:'Full body',status:partial?'partial':'complete',dur:40,activeTime:i===2,
        entries:[{name:'Leg Press',ex:'leg-press',sets:[{w:partial?999:40+5*i,r:10}]},{name:'Plank',ex:'plank',sets:[{r:20+5*i}],plan:'1 × 30 sec'}]});
      const rows=[sessions(3,true),sessions(2),sessions(1)];
      const store=createHistoryStore('phase4-sample');await store.open();
      await store.write({state,logs:rows,sync:{}});
      const summary=await store.summary(historyContext());
      const compact=summary.groups.map(g=>[g.id,g.ready,g.points.length]);
      await store.page(null,1,null,null,'lb');
      const view=store.view,cursor=store.pageCursor,gen=store.pageGeneration;
      const snapshot=await store.page(null,150,null,null,'lb',{snapshot:true});
      if(snapshot.length!==3||store.view!==view||store.pageCursor!==cursor||gen!==store.pageGeneration)throw Error('check-in displaced history page');
      store.db.close();indexedDB.deleteDatabase(store.name+'_indexed');
      if(PAGE.active)await flushDevice();
      PAGE.active=false;logs=rows;ui.tab='history';ui.histView='sessions';
      state.extra=Array.from({length:100},(_,i)=>({at:new Date().toISOString(),title:'Light '+i,done:1,of:3}));
      if(JSON.stringify(compact)!==JSON.stringify(historyData().map(g=>[g.id,g.ready,g.points.length])))throw Error('indexed and legacy progress differ');
      render();window.scrollTo(0,0);
    });
    assert.equal(await page.locator('.recent-changes').count(),0);
    assert.match(await page.locator('#app').innerText(),/Building your baseline/);
    assert.match(await page.locator('#app').innerText(),/40 min active/);
    assert.match(await page.locator('.history-extras').textContent(),/Light 99/);
    await fits();
    await page.evaluate(()=>{state.settings.units='kg';render();});
    assert.equal(await page.locator('.recent-changes').count(),0);
    await page.evaluate(()=>{
      const check=(test)=>{if(!test)throw Error('explicit pause or saved partial counted twice');};
      const d={startedAt:1000,pausedAt:41000,pausedMs:10000};
      check(workoutActiveMs(d,900000)===30000);
      Object.assign(d,{partialSaved:true,elapsedMs:30000});check(workoutActiveMs(d,950000)===30000);
      Object.assign(d,{partialSaved:false,startedAt:980000,pausedAt:null,pausedMs:0});check(workoutActiveMs(d,1000000)===50000);
      state=defaults();state.setup.step='moves';state.setup.a.places=[{k:'gym',eq:PLACE_TYPES.gym.eq.split(' ')}];render();
      check(document.querySelector('[data-action=sumv]'));
    });
    assert.deepEqual(errors,[]);
    console.log('PASS Quick setup, legacy goal step, activity time, baseline score and indexed history '+url.origin);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
