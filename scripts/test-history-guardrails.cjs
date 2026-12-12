// node scripts/test-history-guardrails.cjs [https://dev.strongstart.app/]
// New browser profile, synthetic data and RPCs. Only the public dev runtime can load.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const hosted=process.argv[2],url=hosted||'http://127.0.0.1:8731/';
if(hosted)assert.equal(new URL(url).href,'https://dev.strongstart.app/');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
  const browser=await chromium.launch({headless:true,...(fs.existsSync(chrome)?{executablePath:chrome}:{})});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(r.request().method()!=='GET'||u.origin!==new URL(url).origin||
        !/^\/(?:index\.html|[\w-]+\.(?:js|css)|exercise-guides\/[\w./-]+|icons\/[\w.-]+)?$/.test(u.pathname))return r.fulfill({body:''});
      if(hosted)return r.continue();
      const file=path.join(__dirname,'..',u.pathname==='/'?'index.html':u.pathname);
      return fs.existsSync(file)?r.fulfill({path:file}):r.fulfill({status:404,body:''});
    });
    const ready=()=>page.waitForFunction(()=>PAGE.summary&&DEVICE.pending===0);
    const click=action=>page.locator('[data-action="'+action+'"]:visible').first().click({timeout:5000});
    await page.goto(url);await ready();
    assert.equal(await page.evaluate(()=>!IS_PRODUCTION&&!!document.querySelector('#environment-banner')),true);
    await page.evaluate(async()=>{
      state=defaults();state.onboarded=true;state.setup=null;
      Object.assign(state.settings,{name:'Fixture',goals:['muscle'],split:'fb3',rest:{kind:'none'},tstyle:'machines'});
      state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';newBlock();
      logs=Array.from({length:34},(_,i)=>({id:'old-'+i,date:new Date(1600000000000+i*86400000).toISOString(),name:'Earlier',entries:[]}));
      const user={id:'fixture'};SYNC.owner=user.id;lsSet(ACCT_KEY,JSON.stringify(user));
      await PAGE.store.replace({state,logs,sync:compactSync(SYNC)});await loadHistoryPage();await refreshHistory(false);
      AUTH.user=null;ui.tab='settings';ui.settingsGroup='account';ui.settingsPage='restore';render();
    });
    const snapshot=await page.evaluate(()=>({state:copySync(state),logs:[]}));
    const restore=async o=>{await page.fill('#restore',JSON.stringify(o));await click('restore');};
    for(const logs of [undefined,null,{},[null],[{date:'2026-01-02',entries:[{}]}]]){
      await restore({...snapshot,logs});
      assert.equal(await page.locator('[data-action=confirmok]').count(),0);
      assert.equal(await page.evaluate(()=>historyCount()),34);
    }
    await restore(snapshot);
    const warning=await page.locator('#modal .sheet').innerText();
    assert.match(warning,/34 workouts.*0 workouts.*your account.*other devices/s);
    const [download]=await Promise.all([page.waitForEvent('download'),click('backupbeforeload')]);
    const recovery=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
    assert.equal(recovery.logs.length,34,'recovery must include sessions beyond page one');
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    assert.equal(await page.evaluate(()=>historyCount()),34);
    // Abort the replacement transaction after its deletes, before committing.
    await restore({...snapshot,logs:[recovery.logs[0]]});
    await page.evaluate(()=>{PAGE.store.stageLocal=async()=>{throw Error('Synthetic quota failure');};});
    await click('confirmok');await page.waitForFunction(()=>!DEVICE.restoring);
    assert.equal(await page.evaluate(async()=>JSON.parse((await PAGE.store.exportParts(state)).join('')).logs.length),34);
    await page.evaluate(()=>{delete PAGE.store.stageLocal;});
    await restore(snapshot);await click('confirmok');await page.waitForFunction(()=>historyCount()===0);
    await page.evaluate(()=>{ui.tab='settings';ui.settingsGroup='account';ui.settingsPage='restore';render();});
    await restore(recovery);await click('confirmok');await page.waitForFunction(()=>historyCount()===34);
    assert.equal(await page.evaluate(()=>logs.some(l=>l.id.startsWith('old-'))),false);

    // Only this synthetic client writes to the mock account. Record accepted IDs
    // and deletion markers across reload so reuse cannot pass unnoticed.
    const connect=()=>page.evaluate(()=>{
      const remote=JSON.parse(sessionStorage.getItem('mock')||'{"revision":"0","state":null,"ids":[],"deleted":[]}');
      window.remoteFixture=remote;
      sb={rpc:async(name,p)=>{
        if(name==='read_account_changes')return {data:{state:copySync(remote.state),revision:remote.revision,changes:[],next:null}};
        if(name!=='commit_account_changes'||p.p_revision!==remote.revision)return {error:'unexpected request'};
        for(const id of p.p_deletes){remote.ids=remote.ids.filter(x=>x!==id);remote.deleted.push(id);}
        for(const l of p.p_upserts){
          if(remote.deleted.includes(l.id))return {error:'deleted ID reused'};
          if(!remote.ids.includes(l.id))remote.ids.push(l.id);
        }
        remote.state=copySync(p.p_state);remote.revision=String(+remote.revision+1);
        sessionStorage.setItem('mock',JSON.stringify(remote));
        return {data:{ok:true,state:copySync(remote.state),revision:remote.revision}};
      }};
      AUTH.user={id:'fixture'};AUTH.access='ok';CLOUD.ok=true;
    });
    await connect();
    const id=await page.evaluate(async()=>{
      await flushCloud();startWorkout(nextWorkoutKey());
      Object.assign(state.draft.sets[dSlots()[0].pk][0],{w:'10',r:'8',done:true});
      finishWorkout();closeModal();if(!await flushCloud())throw Error('Partial sync failed');
      ui.tab='history';ui.histView='sessions';ui.histOpen=state.draft.logId;render();return state.draft.logId;
    });
    await click('dellog');await click('confirmok');await page.waitForFunction(()=>!state.draft.logId&&historyCount()===34);
    assert.equal(await page.evaluate(async id=>await flushCloud()&&remoteFixture.deleted.includes(id),id),true);
    await page.reload();await ready();await connect();
    assert.equal(await page.evaluate(()=>Object.values(state.draft.sets).flat().filter(s=>s.done).length),1);
    await page.evaluate(()=>{
      resumePartial();
      for(const s of dSlots())for(const row of state.draft.sets[s.pk])Object.assign(row,{w:'10',r:'8',done:true});
      finishWorkout();
    });
    assert.equal(await page.evaluate(()=>flushCloud()),true);
    assert.equal(await page.locator('[data-workout-result]').innerText(),'Workout saved');
    assert.equal(await page.evaluate(id=>logs[0].id!==id&&logs[0].status==='complete'&&remoteFixture.ids.length===35,id),true);
    await page.evaluate(async()=>{
      closeModal();startWorkout(nextWorkoutKey());await flushDevice();
      Object.assign(state.draft.sets[dSlots()[0].pk][0],{w:'10',r:'8',done:true});
      PAGE.store.write=()=>new Promise((_,reject)=>{window.failWrite=()=>reject(Error('Synthetic failure'));});
      finishWorkout();
    });
    assert.match(await page.locator('[data-workout-result]').innerText(),/Saving/);
    await page.evaluate(()=>failWrite());await ready();
    assert.match(await page.locator('[data-workout-result]').innerText(),/not saved/i);
    assert.equal(await page.evaluate(()=>flushCloud()),false);
    assert.deepEqual(errors,[]);
    console.log('PASS backup validation, offline warning, full export, failed and empty restore, synced partial deletion, reload, finish and failed save');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
