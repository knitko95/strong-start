// Synthetic, offline-capable program transitions. No authentication or backend calls.
// node scripts/test-program-transition.cjs [http://127.0.0.1:8731/ | https://dev.strongstart.app/]
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const root=path.resolve(__dirname,'..'), url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    const page=await browser.newPage({viewport:{width:320,height:568},timezoneId:'America/New_York',isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}), errors=[];
    page.setDefaultTimeout(18000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    await page.route('**/*',route=>{
      const req=route.request(), u=new URL(req.url());
      if(u.origin!==url.origin||req.method()!=='GET'||u.pathname.startsWith('/api/')) return route.fulfill({status:200,body:''});
      if(process.argv[2]) return route.continue();
      const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
      return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:''});
    });
    await page.goto(url.href);
    await page.waitForFunction(()=>typeof state==='object'&&state&&PAGE.summary!==null&&!PAGE.flight&&!DEVICE.pending&&document.querySelector('#app h1'));
    assert.equal(await page.evaluate(()=>SB_URL),'https://gvyfgqhgqnfmtoytqpeo.supabase.co');
    const ev=(fn,x)=>page.evaluate(fn,x);
    const day=i=>page.clock.setFixedTime(new Date(Date.UTC(2026,9,26+i,16)));
    const act=a=>page.locator('[data-action="'+a+'"]:visible').first().click();
    const ready=()=>page.waitForFunction(()=>state&&PAGE.summary&&!PAGE.flight&&!DEVICE.pending&&document.querySelector('#app h1'));
    const settle=()=>ev(async()=>{
      await flushDevice();await PAGE.reloadFlight;await refreshHistory(false);await PAGE.flight;
      if(!storageOk||PAGE.error)throw Error('Device save failed');
      render();
    });
    const reload=async()=>{await settle();await page.reload();await ready();};
    const snap=async name=>{
      if(!process.env.PROGRAM_SHOTS)return;
      const dir=process.env.PROGRAM_SHOTS;fs.mkdirSync(dir,{recursive:true});
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.screenshot({path:path.join(dir,name+'.png')});
    };
    assert.match(await page.locator('#environment-banner').innerText(),/TESTING/);
    assert.equal(await ev(()=>!!sb),false);
    assert.equal(await page.locator('#app h1').innerText(),'Sign-in unavailable');
    await snap('retry');
    await Promise.all([page.waitForEvent('load'),act('authreload')]);await ready();
    assert.equal(await page.locator('[data-action="sunext"],[data-action="authlocal"]').count(),0);
    assert.equal(await page.locator('#app h1').innerText(),'Sign-in unavailable');
    const seed=async count=>{
      await day(0);
      await ev(async count=>{
        closeModal();AUTH.ready=true;AUTH.user=null;CLOUD.ok=false;ui.qsLater=true;
        state=defaults();state.setup=null;state.onboarded=true;logs=[];ui.tab='today';
        Object.assign(state.settings,{level:'regular',goals:['muscle'],days:[1,3,5],split:'fb3',mins:45,sound:false,rest:{kind:'none',days:[]}});
        state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';
        newBlock();state.block.bal.fresh=0;state.tips={...state.tips,gapOff:gapSig()};
        const keys=weekKeys();
        for(let i=0;i<18;i++){
          // For 13 sessions, omit Friday in weeks 1–5. Finish the last week in full.
          if(!count||(count===13&&i<15&&i%3===2))continue;
          const w=Math.floor(i/3),date=new Date(Date.UTC(2026,9,26+7*w+2*(i%3),15)).toISOString();
          logs.unshift({id:'work-'+i,date,completedAt:date,week:w+1,block:1,key:keys[i%3],status:'complete',
            units:'lb',entries:[],dur:30,name:'Synthetic workout'});
        }
        await PAGE.store.replace({state,logs,sync:compactSync(SYNC)});
        PAGE.sig=null;await loadHistoryPage(null,null,false);await refreshHistory(false);save();render();
      },count);await settle();
    };
    const progress=()=>ev(()=>[document.querySelector('.today-progress .r3').nextElementSibling.textContent,
      programFill(6,weekKeys().length,PROGRAM.blockLen),historyCount()]);
    for(const n of [18,13,0]){
      await seed(n);await day(40);await reload();
      const weekSix=await progress();assert.match(weekSix[0],n?/6 \/ 6/:/5 \/ 6/);
      await day(42);await reload();const ended=await progress();
      assert.match(ended[0],/6 \/ 6weeks/);assert.ok(Math.abs(ended[1]-n/18)<1e-6);assert.equal(ended[2],n);
      assert.equal(weekSix[1],ended[1]);
      assert(await ev(()=>document.querySelector('.program-change [data-action="newblock"]').getBoundingClientRect().bottom<=innerHeight));
      assert(await ev(()=>document.documentElement.scrollWidth<=innerWidth));
      if(n===13)await snap('credit');
    }
    await ev(()=>{state.weekPlan={b:1,w:{1:2,6:4}};render();});
    assert.equal((await progress())[1],0);
    assert.equal(await ev(()=>state.weekPlan.w[6]),4,'week seven leaves the last schedule intact');
    // Finish one set on the last Friday. No sign-in SDK, active guest flag or network required.
    const first=()=>ev(()=>Object.values(state.draft.sets)[0][0]);
    const start=async partial=>{
      await seed(0);await day(39);await reload();
      await ev(partial=>{
        startWorkout(nextWorkoutKey());ui.tab='workout';
        Object.assign(Object.values(state.draft.sets)[0][0],{w:'20',r:'10',done:true});
        if(partial){finishWorkout();closeModal();}else fAction('fpause',{});
      },partial);
      await settle();const saved=await first();assert.equal(saved.done,true);
      await day(42);await reload();assert.deepEqual(await first(),saved);
      return saved;
    };
    const blocked=async()=>{
      assert.equal(await page.locator('[data-action="newblock"],[data-action="prevblock"],[data-action="restartblock"]').count(),0);
      assert.equal(await ev(()=>newBlock()),false);
      assert.equal(await ev(()=>goBackBlock()),false);
    };
    const paused=await start(false);
    await blocked();await snap('paused');
    await ev(()=>{ui.tab='settings';ui.settingsGroup='training';ui.settingsPage='block';render();});
    await blocked();await act('resume');await page.waitForFunction(()=>ui.tab==='workout');
    assert.deepEqual(await first(),paused);
    await ev(()=>fAction('fpause',{}));await reload();
    const finish=async()=>{
      await ev(()=>{
        for(const rows of Object.values(state.draft.sets))for(const x of rows)if(!x.done)Object.assign(x,{w:'25',r:'8',done:true});
        finishWorkout();closeModal();
      });await settle();assert.equal(await ev(()=>state.draft),null);
    };
    for(const partial of [false,true]){
      const saved=partial?await start(true):paused;
      await blocked();
      // Recreate an older saved account that has a hidden draft and a newer program.
      const oldId=await ev(()=>{
        const d=state.draft;state.draft=null;newBlock();state.prevBlock.draft=d;
        state.block.bal.fresh=0;save();render();return d.logId||null;
      });
      assert.equal(!!oldId,partial);await day(43);await reload();
      assert.equal(await ev(()=>newBlock()),false);
      await ev(()=>{startWorkout(nextWorkoutKey());ui.tab='workout';render();});await blocked();
      await finish();await reload();
      if(partial){
        // Page through enough newer workouts to put the saved partial outside the current page.
        await ev(async()=>{
          for(let i=0;i<31;i++)logs.unshift({...logs[0],id:'new-'+i});
          await PAGE.store.replace({state,logs,sync:compactSync(SYNC)});
          PAGE.sig=null;await loadHistoryPage(null,null,false);await refreshHistory(false);render();
        });await reload();
        assert.equal(await ev(id=>logs.some(l=>l.id===id),oldId),false);
      }else await snap('recover');
      const before=await ev(()=>[historyCount(),state.block.n,nextWorkoutKey()]);
      await act('prevblock');await act('confirmok');await page.waitForFunction(()=>!!state.draft);
      assert.deepEqual(await first(),saved);assert.equal(await ev(()=>state.draft.block),1);
      if(partial)assert(await ev(id=>logs.some(l=>l.id===id),oldId),'recovered partial is available immediately');
      await reload();assert.deepEqual(await first(),saved);
      await act('resume');await page.waitForFunction(()=>ui.tab==='workout');await finish();await reload();
      const after=await ev(()=>[historyCount(),state.block.n,nextWorkoutKey()]);
      assert.deepEqual(after,[before[0]+(partial?0:1),2,before[2]],'old work never changes the newer program order');
      if(partial)assert.equal(await ev(async id=>(await PAGE.store.page(null,30,null,id,state.settings.units)).find(l=>l.id===id)?.status,oldId),'complete');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS sign-in failure and retry, 18/13/0 workouts, last-week pause, partial beyond page one, recovery, reload and program order');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
