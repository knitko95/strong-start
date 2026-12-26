// node scripts/test-recovery-restart.cjs [https://dev.strongstart.app/]
// Disposable profiles, real browser storage, no accounts or backend requests.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const hosted=process.argv[2],url=hosted||'http://127.0.0.1:8731/';
if(hosted)assert.equal(new URL(hosted).href,'https://dev.strongstart.app/');
const root=path.resolve(__dirname,'..'),chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';

async function run(browser,indexed){
  const page=await browser.newPage({viewport:{width:indexed?320:390,height:760},serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  if(!indexed)await page.addInitScript(()=>Object.defineProperty(window,'indexedDB',{value:undefined}));
  await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(req.method()!=='GET'||u.origin!==new URL(url).origin||u.pathname.startsWith('/api/'))return route.fulfill({body:''});
    if(hosted)return route.continue();
    const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
    return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:''});
  });
  const ready=async()=>{
    await page.waitForFunction(useIDB=>typeof state==='object'&&state&&(!useIDB||PAGE.summary)&&!DEVICE.pending,indexed,{timeout:8000});
    assert.equal(await page.evaluate(()=>APP_ENV==='development'&&!sb&&!!document.querySelector('#environment-banner')),true);
    await page.evaluate(()=>{AUTH.ready=true;closeModal();ui.qsLater=true;ui.tab='today';render();});
  };
  const click=async action=>page.locator('[data-action="'+action+'"]:visible').first().click({timeout:5000});
  const reload=async()=>{await page.evaluate(()=>flushDevice());await page.reload();await ready();};
  await page.goto(url);await ready();
  await page.evaluate(()=>{
    state=defaults();state.setup=null;state.onboarded=true;logs=[];
    const day=new Date().getDay();
    Object.assign(state.settings,{goals:['muscle'],level:'regular',days:[1,2,3].map(i=>(day+i)%7),split:'fb3',mins:45,sound:false,rest:{kind:'recovery',days:[day]}});
    state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';newBlock();
    state.skipNext={fullA:{ex:['push.0']}};state.ex.keep={w:40};save();render();
  });
  assert.equal(await page.evaluate(()=>PAGE.active),indexed);
  if(indexed){
    const moves=()=>page.evaluate(()=>gItems('cool').map(it=>[it.t,it.d]));
    for(const kind of ['recovery','mobility','bw','foam','mix']){
      await page.evaluate(kind=>{
        state.settings.rest.kind=kind; ui.rdPick=null;ui.restOpen=null;
        if(kind==='foam')ui.rdPick={k:kind,d:ltYmd(new Date())};
        render();
      },kind);
      await click('rdtoggle');
      const preview=await page.locator('.rest-session .light-list li').evaluateAll(els=>els.map(el=>[el.firstElementChild.innerText,el.lastElementChild.innerText]));
      const selected=await page.locator('.rest-session [data-action=ltrun]').getAttribute('data-kind');
      if(kind!=='mix')assert.equal(selected,kind);
      if(selected==='recovery'){
        assert.equal(preview.length,6);assert.equal(preview[0][0],'Easy walk or bike');preview[0][0]='Easy walk';
      }
      if(selected==='foam')assert.equal(preview.length,5);
      await click('ltrun');
      assert.deepEqual(await moves(),preview);
      assert.deepEqual(await page.evaluate(()=>[dSlots().length,Object.keys(state.draft.sets).length,state.draft.step.ph,state.skipNext.fullA.ex]),[0,0,'cool',['push.0']]);
      await click('flist');
      assert.equal(await page.locator('#modal [data-action=fadd]').count(),0);
      assert.deepEqual(await page.locator('#modal .light-list li b').allInnerTexts(),preview.map(r=>r[0]));
      if(kind==='recovery'){
        await click('xswap'); await page.locator('[data-action=xpick][data-i="0"]').click({timeout:4000});
        assert.equal(await page.evaluate(()=>segsFor(gItems('cool')[0]).segs[0].sec),600);
        preview[0]=['Easy bike','10 min, no resistance'];
        await click('gnow');await click('gdone');
        assert.equal(await page.evaluate(()=>state.draft.cool.w),true);
        await click('flist');
      }
      await page.locator('#modal .list-leave').click({timeout:4000});await click('fpause');
      await reload();await click('resume');assert.deepEqual(await moves(),preview);
      await page.evaluate(()=>{const d=state.draft;for(const m of gItems('cool'))d.cool[m.k]=true;gFinishPhase();render();});
      await click('finish');await page.evaluate(()=>closeModal());
      assert.deepEqual(await page.evaluate(()=>[state.extra[0].done,state.extra[0].of,state.extra[0].rest,historyCount(),nextWorkoutKey(),state.ex.keep.w]),[preview.length,preview.length,true,0,'fullA',40]);
    }
    await page.evaluate(()=>{
      const day=ltYmd(new Date());state.light={kind:'recovery',start:day,end:day};ui.todayExercises=null;
      delete state.skipNext;render();
    });
    await click('todayexercises');
    const plan=await page.locator('.light-workout .light-list li').evaluateAll(els=>els.map(el=>[el.firstElementChild.innerText,parseInt(el.lastElementChild.innerText,10)]));
    const loads=()=>page.evaluate(()=>dSlots().map(s=>[EX[s.id].n,state.draft.sets[s.pk].length]));
    await click('ltrun');assert.ok(plan.length>0);assert.deepEqual(await loads(),plan);
    assert.equal(await page.evaluate(()=>dSlots().every(s=>!lightDrop(s)&&s.cfg.sets<=2)&&!LIGHT_GUIDED(state.draft)),true);
    await reload();assert.deepEqual(await loads(),plan);
    assert.deepEqual(await page.evaluate(()=>{
      // Old rest-day recovery incorrectly started the lifting session. Preserve
      // already logged work, but recover the guided plan when no sets were done.
      const legacy=copySync(state);legacy.draft.lightRest=true;
      const empty=migrate(copySync(legacy)).draft;
      const first=Object.keys(legacy.draft.sets)[0];
      Object.assign(legacy.draft.sets[first][0],{w:'10',r:'8',done:true});
      const started=migrate(legacy).draft;
      return [LIGHT_GUIDED(empty),lightExtras(empty).cool.length,LIGHT_RECOVERY(started),started.sets[first][0].r];
    }),[true,6,true,'8']);
    await page.evaluate(()=>{state.draft=null;delete state.light;ui.tab='today';});
  }
  await page.evaluate(async()=>{
    delete state.skipNext;
    const old={block:state.block.n,key:'fullA',date:new Date(Date.now()-60000).toISOString(),week:1,name:'Previous cycle',entries:[],status:'complete',id:'earlier'};
    logs=[old];save();await flushDevice();await refreshHistory(false);
    ui.tab='settings';ui.settingsGroup='training';ui.settingsPage='block';render();
  });
  assert.equal(await page.evaluate(()=>nextWorkoutKey()),'fullB');
  await click('restartblock');await click('confirmok');
  const check=async(key,count)=>{
    const result=await page.evaluate(async()=>{
      await flushDevice();await refreshHistory(false);
      return [weekNum(),nextWorkoutKey(),weekLogs(1).length,weekRaw(1),historyCount(),!!todayCompletedWorkout(),state.ex.keep.w];
    });
    assert.deepEqual(result,[1,key,count,count,count+1,count>0,40]);
  };
  await check('fullA',0);
  const sync=async()=>{
    const ok=await page.evaluate(async()=>{
      const remote=JSON.parse(sessionStorage.getItem('remote')||'{"revision":"0","state":null,"rows":{}}');
      sb={rpc:async(name,p)=>{
        if(name==='read_account_changes')return {data:{revision:remote.revision,state:copySync(remote.state),changes:[],next:null}};
        if(name!=='commit_account_changes'||p.p_revision!==remote.revision||p.p_deletes.length)throw Error('Unexpected sync');
        for(const l of p.p_upserts)remote.rows[l.id]=l;
        remote.revision=String(+remote.revision+1);remote.state=copySync(p.p_state);
        sessionStorage.setItem('remote',JSON.stringify(remote));
        return {data:{ok:true,state:copySync(remote.state),revision:remote.revision,applied:0}};
      }};
      AUTH.user={id:'fixture'};AUTH.access='ok';SYNC.owner='fixture';CLOUD.ok=true;
      const saved=await flushCloud();CLOUD.ok=false;sb=null;AUTH.user=null;
      return saved&&Object.keys(remote.rows).length===historyCount();
    });
    assert.equal(ok,true,'synthetic sync');
  };
  let count=0;
  for(const [key,next] of [['fullA','fullB'],['fullB','fullC'],['fullC','fullA']]){
    await page.evaluate(async key=>{
      startWorkout(key);
      for(const slot of dSlots())for(const row of state.draft.sets[slot.pk]) Object.assign(row,{w:'10',r:'8',done:true});
      finishWorkout();closeModal();await flushDevice();
    },key);
    count++;await check(next,count);await sync();await reload();await check(next,count);
    if(count===1){
      await page.evaluate(()=>{state.block.sequenceResetAt=new Date(state.block.sequenceResetAt).toISOString();save();});
      await reload();await check(next,count);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',indexed?'IndexedDB, all rest activities, lighter training,':'localStorage,','restart, A → B → C → A, mock sync and reload');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{for(const indexed of [true,false])await run(browser,indexed);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
