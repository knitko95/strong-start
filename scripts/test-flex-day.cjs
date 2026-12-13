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
    const previewRows=()=>page.locator('#day-result ol li').evaluateAll(rows=>rows.map(li=>[li.querySelector('b').innerText,+li.querySelector('span').innerText.match(/(\d+) ×/)[1]]));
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
    const reachable=action=>page.locator('[data-action="'+action+'"]').first().evaluate(b=>{
      const r=b.getBoundingClientRect();
      return r.top>=0&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    });
    assert(await reachable('fbegin'),'Start visible above the tabs');
    await click('dayadjust');
    assert(await reachable('daystart'),'Adjusted workout action in view');
    await page.locator('.day-scroll').evaluate(el=>el.scrollTop=el.scrollHeight);
    assert(await reachable('daystart'),'Action remains visible after scrolling');
    await page.setViewportSize({width:320,height:660});
    await page.selectOption('#day-time','10');
    assert.ok(await page.locator('[data-action="daystart"]').isDisabled());
    assert.match(await page.locator('#day-result').innerText(),/too short/);
    await page.selectOption('#day-time','20');
    await page.selectOption('#day-place','home');
    assert.match(await page.locator('#day-result').innerText(),/Instead of Machine Chest Press/);
    assert.match(await page.locator('#day-result').innerText(),/Left out today/);
    assert.ok(await checkWidth());
    await page.keyboard.press('Escape');
    assert.deepEqual(await plan(),before);
    assert.deepEqual(await page.evaluate(()=>[state.draft,state.skipNext.fullA.ex]),[null,['pull.3']]);
    await click('dayadjust');
    assert.equal(await page.inputValue('#day-place'),'gym');
    assert.equal(await page.inputValue('#day-time'),'0');
    await page.selectOption('#day-place','home');
    await page.selectOption('#day-time','20');
    const preview=await previewRows();
    await click('daystart');
    await page.waitForFunction(()=>state.draft&&ui.tab==='workout');
    const rows=await exerciseRows();
    assert.deepEqual(rows.map(x=>x.slice(0,2)),preview);
    assert.deepEqual(await page.evaluate(()=>{
      const d=state.draft, slots=dSlots(), X=sessionExtras(d,slots);
      return [d.place,d.dayAdjustment.minutes,d.sets['pull.3'],X.finisher,X.min+Math.round(liftSec(slots)/60)+X.coolMin<=20,
        slots.every(s=>hasEq(EX[s.id],placeEq('home'))&&!painExclusions(EX[s.id]).length),slots.some(s=>s.cfg.dayPlannedSets>s.cfg.sets),!!state.skipNext?.fullA];
    }),['home',20,undefined,null,true,true,true,false]);
    assert.deepEqual(await plan(),before);
    await click('flist');await page.locator('#modal .list-leave').click();await click('fpause');
    await reload();
    assert.match(await page.locator('.today-workout').innerText(),/Home/);
    assert.equal(await page.locator('[data-action=dayadjust]').count(),0);
    await click('todayexercises');
    assert.equal(await page.locator('.today-workout [data-action=swap]').count(),0);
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
    await page.setViewportSize({width:900,height:860});
    await page.evaluate(()=>{newBlock();state.skipNext={fullA:{ex:['pull.3']}};save();render();});
    const regular=await plan();
    await click('dayadjust');
    await page.selectOption('#day-time','30');
    await page.selectOption('#day-place','day-bodyweight');
    await page.locator('[data-action=daypace][data-v=light]').click();
    const light=await previewRows();
    assert.ok(await checkWidth());
    await click('daystart');await page.waitForFunction(()=>ui.tab==='workout');
    const recovery=await exerciseRows();
    assert.deepEqual(recovery.map(x=>x.slice(0,2)),light);
    assert.deepEqual(await page.evaluate(()=>[state.light,state.draft.light,state.draft.place,dSlots().every(s=>!lightDrop(s)&&s.cfg.sets<=2),!!state.skipNext.fullA]),[undefined,'recovery','day-bodyweight',true,true]);
    await reload();await click('resume');await page.waitForFunction(()=>ui.tab==='workout');
    assert.deepEqual(await exerciseRows(),recovery);
    assert.deepEqual(await page.evaluate(()=>{
      const slots=dSlots(), X=sessionExtras(state.draft,slots);
      return [exerciseSwapEq().size,slots.every(s=>hasEq(EX[s.id],new Set())),X.warm[0].mode,X.cool.some(m=>!!m.roll),X.finisher];
    }),[0,true,'walk',false,null]);
    assert.deepEqual(await page.evaluate(async()=>{
      const d=state.draft, s=dSlots()[0], w=JSON.stringify(state.ex), n=historyCount();
      Object.assign(d.sets[s.pk][0],{w:'10',r:'8',done:true});
      finishWorkout();await flushDevice();closeModal();
      return [state.extra[0].kind,JSON.stringify(state.ex)===w,n===historyCount(),nextWorkoutKey(),!!state.skipNext.fullA];
    }),['recovery',true,true,'fullA',true]);
    assert.deepEqual(await plan(),regular);
    // One-time preview must not overwrite a draft that arrived while the dialog was open.
    await click('dayadjust');
    await page.evaluate(()=>{startWorkout('fullB');state.draft.sets[dSlots()[0].pk][0].r='9';save();});
    await click('daystart');await page.waitForFunction(()=>!document.querySelector('#day-result'));
    assert.deepEqual(await page.evaluate(()=>[state.draft.key,state.draft.sets[dSlots()[0].pk][0].r]),['fullB','9']);
    assert.deepEqual(errors,[]);
    console.log('Adjust today passed on phone and desktop: preview, place, time, draft, partial, completion, recovery and stale-start checks.');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
