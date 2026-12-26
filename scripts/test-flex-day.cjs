// node scripts/test-flex-day.cjs [https://dev.strongstart.app/]
// Disposable Chrome profile and synthetic plans. No account, API or third-party requests.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const hosted=process.argv[2], url=hosted||'http://127.0.0.1:8731/';
if(hosted) assert.ok(['https://dev.strongstart.app/','http://127.0.0.1:8731/'].includes(url));
const root=path.resolve(__dirname,'..'), chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';

async function run(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    const page=await browser.newPage({viewport:{width:320,height:660},reducedMotion:'reduce',serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    page.setDefaultTimeout(6000);
    await page.route('**/*',route=>{
      const req=route.request(), u=new URL(req.url());
      if(req.method()!=='GET'||u.origin!==new URL(url).origin||u.pathname.startsWith('/api/'))return route.fulfill({body:''});
      if(hosted)return route.continue();
      const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
      return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:''});
    });
    const ready=async()=>{
      await page.waitForFunction(()=>typeof state==='object'&&state&&PAGE.summary&&!DEVICE.pending);
      assert.ok(await page.evaluate(()=>APP_ENV==='development'&&!sb&&!!document.querySelector('#environment-banner')));
      await page.evaluate(()=>{AUTH.ready=true;closeModal();ui.qsLater=true;ui.tab='today';render();});
    };
    const click=action=>page.locator('[data-action="'+action+'"]:visible').first().click();
    const plan=()=>page.evaluate(()=>[state.block,state.places,state.curPlace,state.settings,state.adj,state.prep,state.custom]);
    const exerciseRows=()=>page.evaluate(()=>dSlots().map(s=>[EX[s.id].n,s.cfg.sets,s.cfg.rest]));
    const checkWidth=()=>page.evaluate(()=>[document.documentElement,document.querySelector('#modal .sheet')].filter(Boolean).every(el=>el.scrollWidth<=el.clientWidth+1));
    const reload=async()=>{await page.evaluate(()=>flushDevice());await page.reload();await ready();};
    await page.goto(url);await ready();
    await page.evaluate(()=>{
      let seed=57239; Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
      state=defaults();state.setup=null;state.onboarded=true;logs=[];
      Object.assign(state.settings,{goals:['muscle'],level:'regular',rest:{kind:'none',days:[]},flex:true,nDays:3,split:'fb3',mins:45,sound:false,cardio:{after:12}});
      state.places=['gym','home'].map(k=>({k,n:PLACE_TYPES[k].n,eq:PLACE_TYPES[k].eq.split(' ')}));
      state.curPlace='gym';newBlock();
      state.block.plan['push.0']=state.block.orig['push.0']='machine-chest-press';
      state.custom={fullA:{list:['push.0','pull.1','legsA.0','legsA.2','push.4','pull.3'],pairs:[]}};
      state.skipNext={fullA:{ex:['pull.3']}};
      save();render();
    });
    const before=await plan();
    assert.ok(await checkWidth());
    await page.setViewportSize({width:320,height:568});
    assert.equal(await page.locator('[data-action=dayadjust],[data-action=weekoptions],.training-insight,.return-training').count(),0);
    await click('fbegin');
    await page.waitForFunction(()=>state.draft&&ui.tab==='workout');
    assert.deepEqual(await page.evaluate(()=>[state.draft.place,!!state.draft.dayAdjustment]),['gym',false]);
    await page.evaluate(()=>{
      // Simulate a paused draft written before the adjustment sheet was retired.
      const d=state.draft;
      Object.assign(d,{place:'home',placeName:'Home',dayAdjustment:{minutes:20},cmin:0});
      const pk=dSlots()[0].pk, first=d.startedSlots[pk];
      first.placeFrom=first.id;first.id='dumbbell-bench-press';
      first.cfg.dayPlannedSets=first.cfg.sets+1;
      save();render();
    });
    const rows=await exerciseRows();
    assert(rows.length>0);
    assert.deepEqual(await plan(),before);
    await click('flist');await page.locator('#modal .list-leave').click();await click('fpause');
    await reload();
    assert.match(await page.locator('.today-workout').innerText(),/Home/);
    assert.equal(await page.locator('[data-action=dayadjust]').count(),0);
    await click('todayexercises');
    assert.match(await page.locator('.today-workout').innerText(),/Instead of Machine Chest Press, for Home/);
    assert.equal(await page.locator('.today-workout [data-action=swap][data-pk="push.0"]').count(),0);
    await click('resume');await page.waitForFunction(()=>ui.tab==='workout');
    assert.deepEqual(await exerciseRows(),rows);
    const partial=await page.evaluate(async()=>{
      const d=state.draft, s=dSlots()[0];
      Object.assign(d.sets[s.pk][0],{w:'10',r:'8',done:true});
      finishWorkout();await flushDevice();closeModal();
      return [state.draft.partialSaved,logs[0].status,logs[0].id];
    });
    assert.deepEqual(partial.slice(0,2),[true,'partial']);
    await reload();await click('resume');await page.waitForFunction(()=>ui.tab==='workout');
    assert.deepEqual(await exerciseRows(),rows);
    const result=await page.evaluate(async()=>{
      const d=state.draft;
      for(const s of dSlots()) for(const row of d.sets[s.pk]) Object.assign(row,{w:'10',r:'8',done:true});
      finishWorkout();await flushDevice();await refreshHistory(false);closeModal();
      return [state.draft,logs[0].id,logs[0].status,logs[0].entries.map(e=>EX[e.ex].n),nextWorkoutKey()];
    });
    assert.deepEqual(result,[null,partial[2],'complete',rows.map(x=>x[0]),'fullB']);
    assert.deepEqual(await plan(),before);
    for(const width of [320,1280]){
      await page.setViewportSize({width,height:844});
      await page.evaluate(()=>{ui.tab='today';render();});
      assert.equal(await page.locator('[data-action=dayadjust],[data-action=weekoptions],.training-insight').count(),0);
      assert.ok(await checkWidth());
    }
    // Test saved workouts separately from the synthetic signed-in coach relationship.
    assert.ok(await page.evaluate(()=>NEW_FLOW&&APP_ENV==='development'&&!AUTH.user));
    await page.evaluate(async()=>{
      closeModal();ui.qsLater=true;state.setup=null;state.onboarded=true;ui.tab='today';
      Object.assign(state.settings,{level:'regular',goals:['muscle'],flex:true,nDays:3,split:'fb3',mins:45,sound:false,rest:{kind:'none',days:[]}});
      state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';newBlock();
      state.block.bal.fresh=0;save();await flushDevice();render();
    });
    await page.locator('.today-other:has([data-action=mynew]) summary').first().click();
    await click('mynew');await page.locator('#myname').fill('Synthetic workout');
    await click('mypick');await page.locator('#mypickq').fill('leg press');
    await click('myadd');await click('myback');await click('mysave');
    await page.evaluate(()=>flushDevice());
    await page.setViewportSize({width:320,height:680});
    await page.reload();
    await page.waitForFunction(()=>state&&PAGE.summary&&myW().some(w=>w.name==='Synthetic workout'&&w.items.length===1));
    await page.evaluate(()=>{
      closeModal();ui.qsLater=true;ui.tab='today';
      AUTH.ready=true;AUTH.access='ok';AUTH.user={id:'synthetic-member'};AUTH.coach=false;
      CM.summary={coach:{id:'synthetic-coach',name:'Taylor',unread:0},inbox:[]};
      CD.notes=[];CD.member=AUTH.user.id;render();
    });
    await click('cdtoggle');
    await page.locator('.cd-act[data-action=cdmsg]').waitFor();
    assert.match(await page.locator('body').innerText(),/Coaching notes/);
    await click('cdtoggle');
    await click('fbegin');await click('fmore');
    await page.locator('#modal .sheet').waitFor();
    assert.equal(await page.locator('#modal').getByText('Ask your coach',{exact:true}).count(),1);
    assert.deepEqual(errors,[]);
    console.log('PASS normal workout start, no adjustments and legacy draft recovery, saved workouts and client coaching');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
