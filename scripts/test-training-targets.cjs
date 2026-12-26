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
        const msg=applyProgression(s,sets(weights,r,hard),feel);
        return {msg,w:state.ex[s.id]?.w};
      }
      const even=[40,40,40];
      check(attempt(even).w===45,'three equal working sets');
      check(attempt([40,20,20]).w===45,'original highest-load rule');
      check(attempt(even,'hard').w===40,'hard exercise');
      check(attempt(even,'easy',10).w===45,'first easy result');
      check(attempt(even,'easy',10).w===50,'original repeated-easy increase');
      check(attempt(even,null,15).w===50,'three reps above the range');
      check(attempt(even,'good',7).w===40,'first miss');
      check(attempt(even,'good',7).w===35,'second miss');
      check(attempt([40,40],'easy',12,false,{...slot,cfg:{...slot.cfg,sets:2,dayPlannedSets:3}}).w===35,'old shortened draft');
      changeUnits('kg');
      check(attempt([20,20,20]).w===22.5,'kg increment');
      changeUnits('lb');
      const n=BW_MOVES.pull.steps.length;
      state.moves={pull:{step:n,rs:n,reps:8,grad:n,v:3}};
      const graduated=bwSlot('pull'); Object.assign(graduated.cfg,{lo:8,hi:12,sets:3,custom:true});
      state.ex[graduated.id]={w:20};
      check(target(graduated).w===20&&attempt([20,20,20],'good',12,false,graduated).w===25,'weighted graduated step');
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
      check(logs.length===1&&logs[0].status==='complete'&&state.ex[id].w===45&&!lift.next,'resume once');
      check(body.plan==='3×8 reps'&&state.ex[heel].r===9&&body.sets.every(x=>x.r===8),'planned, recorded and next');
      state.ex[heel].r=16;
      ui.histOpen=logs[0].id;
      coachMode={name:'Synthetic'};
      const html=historySession(logs[0],0);
      coachMode=null;
      check(html.includes('3×8 reps')&&html.includes('next target 9 reps')&&!html.includes('16 reps'),'coach history');
    });
    await page.locator('.workout-recap summary').filter({hasText:'Next targets'}).click();
    const recap=page.locator('.workout-recap');
    assert.match(await recap.innerText(),/45 lb/);
    assert.equal(await recap.locator('[data-action=keepweight]').count(),0);
    assert.equal(await recap.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
    await page.evaluate(()=>{
      // Existing structured targets still convert and display correctly.
      const entry=logs[0].entries[0];
      entry.next={w:40};entry.msg='Earlier suggestion';
      changeUnits('kg');
      if(!historySession(logs[0],0).includes('18.14 kg')||entry.next.w!==entry.planned||entry.next.w!==entry.sets[0].w)throw Error('legacy target');
      changeUnits('lb');save();
    });
    const backup=page.waitForEvent('download');
    await page.evaluate(()=>downloadHistoryBackup());
    const exported=JSON.parse(fs.readFileSync(await (await backup).path(),'utf8'));
    const entries=exported.logs[0].entries;
    assert.equal(entries[0].next.w,40);
    assert.equal(entries[1].plan,'3×8 reps');assert.match(entries[1].msg,/next target 9 reps/);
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
      if(mvReps('push')!==6) throw Error('under three sets should not advance a step');
    });
    assert.match(await recap.innerText(),/3 × 6/);
    assert.match(await recap.innerText(),/Not every set/);
    await page.evaluate(()=>{
      const st=state.moves.push;st.reps=mvStep('push',1).goal;
      function run(r=st.reps,feel='good',hard=false,count=3){
        const s=bwSlot('push');s.cfg.sets=count;
        const rows=Array.from({length:count},(_,i)=>({r,done:true,hard:hard&&i===0}));
        return bwAfterWorkout([s],{sets:{[s.pk]:rows},feel:{[s.pk]:feel}})[0];
      }
      if(run(st.reps,'good',false,2).hit||st.hits!==0) throw Error('two goal sets are not three');
      for(const fail of [()=>run(st.reps,'hard'),()=>run(st.reps-1)]){
        run(st.reps,'good',true);run();if(!mvReady('push')) throw Error('expected prompt');
        fail();if(mvReady('push')||st.ready||st.hits!==0) throw Error('stale prompt');
      }
      st.auto=false;run();run();
      if(mvReady('push')) throw Error('coach decides');
    });
    assert.deepEqual(errors,[]);
    console.log('PASS original progression, old targets, units, partial saves, history, coach view, backup and step readiness');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
