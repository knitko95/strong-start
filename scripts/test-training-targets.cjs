// Synthetic progression and body-weight sessions. Optional argument is a local build or hosted dev URL.
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const root=path.resolve(__dirname,'..'), url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    const page=await browser.newPage({viewport:{width:320,height:568},serviceWorkers:'block',reducedMotion:'reduce'}), errors=[];
    page.setDefaultTimeout(6000);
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
    await page.waitForFunction(()=>typeof state==='object'&&state&&document.querySelector('#app h1'));
    assert.equal(await page.evaluate(()=>SB_URL),'https://gvyfgqhgqnfmtoytqpeo.supabase.co');
    assert.match(await page.locator('#environment-banner').innerText(),/TESTING/i);
    await page.evaluate(()=>{
      closeModal(); sb=null; AUTH.ready=true; AUTH.user=null; CLOUD.ok=false; ui.qsLater=true;
      state=defaults(); state.setup=null; state.onboarded=true; logs=[];
      Object.assign(state.settings,{goals:['muscle'],days:[1,3,5],split:'fb3',level:'regular',mins:45,rest:{kind:'none',days:[]},sound:false});
      state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}]; state.curPlace='gym'; newBlock();
      const check=(ok,label)=>{if(!ok) throw Error(label);};
      const id='dumbbell-bench-press', slot={pk:'test',id,cfg:{sets:3,lo:8,hi:12,rest:90}};
      const sets=(weights,r=12,hard=false)=>weights.map((w,i)=>({w,r,done:true,hard:hard&&i===0}));
      function attempt(weights,feel='good',r=12,hard=false,s=slot){
        const e={}; applyProgression(s,sets(weights,r,hard),feel,e);return e;
      }
      const even=[40,40,40];
      const up=attempt(even);
      check(up.next.w===45&&up.canHold&&up.msg.includes('12+'),'three equal working sets');
      for(const w of [[40,20,20],[40,30,20],[20,20,40]]){
        for(const effort of ['good','easy',null]){
          const e=attempt(w,effort);check(e.next.w===20&&!e.canHold&&e.msg.includes('different weights'),'mixed load '+w);
        }
      }
      check(attempt([40,40,''],'easy').next.w===20,'missing weight');
      check(attempt([40],'easy').next.w===20,'unfinished');
      check(attempt(even,'easy',12,true).next.w===40,'hard set wins over easy');
      check(attempt(even,'hard').next.w===40,'hard session');
      check(attempt(even,'easy',10).next.w===45,'easy complete sets');
      check(attempt([40,40],'easy',12,false,{...slot,cfg:{...slot.cfg,sets:2,dayPlannedSets:3}}).next.w===45,'shortened session held');
      check(attempt(even,'good',7).next.w===40,'first miss');
      check(attempt([35,35,35],'good',7).next.w===35,'different load resets streak');
      check(attempt([35,35,35],'good',7).next.w===30,'repeated miss');
      changeUnits('kg');
      check(attempt([20,10,10]).next.w===10,'mixed kg');
      check(attempt([20,20,20]).next.w===22.5,'even kg');
      changeUnits('lb');
      const carry={...slot,id:slugify("Dumbbell Farmer's Carry"),cfg:{...slot.cfg,lo:20,hi:30,unit:'sec'}};
      const timed=attempt(even,'good',30,false,carry);
      check(timed.msg.includes('30+ sec')&&!timed.msg.includes('reps'),'timed carrying load');
      const n=BW_MOVES.pull.steps.length;
      state.moves={pull:{step:n,rs:n,reps:8,grad:n,v:3}};
      const graduated=bwSlot('pull'); Object.assign(graduated.cfg,{lo:8,hi:12,sets:3,custom:true});
      state.ex[graduated.id]={w:20};
      check(target(graduated).w===20&&attempt([20,20,20],'good',12,false,graduated).next.w===25,'weighted graduated step');
      state.moves={};
      const heel='alternating-heel-touch';
      state.ex={[id]:{w:40},[heel]:{r:8}};
      const d=state.draft=newWorkoutDraft(weekKeys()[0]);
      d.shape=[['a',1],['b',2]];d.planned={a:40,b:null};d.planCounts={a:3,b:3};
      rememberDraftSlot(d,{...slot,pk:'a'});
      rememberDraftSlot(d,{...slot,pk:'b',id:heel});
      d.sets={a:sets(even),b:sets(['','',''],8)};d.sets.b[2].done=false;
      d.feel.a='good';finishWorkout();
      check(logs[0].status==='partial'&&state.ex[heel].r===8,'partial');
      closeModal();d.sets.b[2].done=true;finishWorkout();
      const [lift,body]=logs[0].entries;
      check(logs.length===1&&logs[0].status==='complete'&&lift.next.w===45,'resume once');
      check(body.plan==='3×8 reps'&&body.next.r===9&&body.sets.every(x=>x.r===8),'planned, recorded and next');
      state.ex[heel].r=16;
      ui.histOpen=logs[0].id;
      coachMode={name:'Synthetic'};
      const html=historySession(logs[0],0);
      coachMode=null;
      check(html.includes('3×8 reps')&&html.includes('9 reps')&&!html.includes('16 reps'),'coach history');
    });
    // A filtered history page used to evict the recap record before the hold tap.
    await page.evaluate(async()=>{
      if(!PAGE.active) throw Error('expected paged history');
      await flushDevice(); await loadHistoryPage(null,'wall-sit',false);
    });
    await page.locator('.workout-recap summary').filter({hasText:'Next targets'}).click();
    const recap=page.locator('.workout-recap');
    assert.match(await recap.innerText(),/45 lb/);
    assert.match(await recap.innerText(),/3×8 reps/);
    await recap.getByRole('button',{name:'Keep 40 lb'}).click();
    assert.match(await recap.innerText(),/chose to repeat/);
    assert.equal(await recap.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await page.evaluate(()=>{
      const id='dumbbell-bench-press',e=logs[0].entries[0];
      if(e.next.w!==40||state.ex[id].w!==40) throw Error('hold');
      changeUnits('kg');
      if(!historySession(logs[0],0).includes('18.14 kg')||e.next.w!==e.planned||e.next.w!==e.sets[0].w) throw Error('normalized next');
      changeUnits('lb'); save();
    });
    const backup=page.waitForEvent('download');
    await page.evaluate(()=>downloadHistoryBackup());
    const exported=JSON.parse(fs.readFileSync(await (await backup).path(),'utf8'));
    const entries=exported.logs[0].entries;
    assert.equal(entries[0].next.w,40);
    assert.equal(entries[1].plan,'3×8 reps');assert.equal(entries[1].next.r,9);
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>{
      closeModal(); state.moves={push:{step:1,rs:1,reps:6,auto:true,v:3}};
      state.block.ease=true;state.easeUntil=3;
      const s=applyAdj(bwSlot('push'));
      if(s.cfg.sets!==2) throw Error('expected beginner pair');
      const d=state.draft=newWorkoutDraft(weekKeys()[0]);
      d.shape=[[s.pk,1]];rememberDraftSlot(d,s);
      d.planCounts[s.pk]=2;d.sets[s.pk]=[1,2].map(()=>({done:true,r:'6',w:''}));
      finishWorkout();
      if(mvReps('push')!==8||logs[0].entries[0].next.r!==8) throw Error('two prescribed sets should earn the next rep target');
    });
    assert.match(await recap.innerText(),/2 × 6/);
    assert.doesNotMatch(await recap.innerText(),/Not every set/);
    await page.evaluate(()=>{
      const st=state.moves.push;st.reps=mvStep('push',1).goal;
      function run(r=st.reps,feel='good',hard=false,count=3){
        const s=bwSlot('push');s.cfg.sets=count;
        const rows=Array.from({length:count},(_,i)=>({r,done:true,hard:hard&&i===0}));
        return bwAfterWorkout([s],{sets:{[s.pk]:rows},feel:{[s.pk]:feel}})[0];
      }
      if(!run(st.reps,'good',false,2).held||st.hits!==0) throw Error('two goal sets are not three');
      for(const fail of [()=>run(st.reps,'hard'),()=>run(st.reps,'good',true),()=>run(st.reps-1)]){
        run();run();if(!mvReady('push')) throw Error('expected prompt');
        fail();if(mvReady('push')||st.ready||st.hits!==0) throw Error('stale prompt');
      }
      st.auto=false;run();run();
      if(mvReady('push')) throw Error('coach decides');
    });
    assert.deepEqual(errors,[]);
    console.log('PASS mixed and repeated loads, hard effort, hold, units, partial, recap, history, coach view, backup and step readiness');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
