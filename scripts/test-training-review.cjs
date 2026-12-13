// Synthetic, training summaries, records, plateaus, missed days and review. No authentication or backend calls.
// node scripts/test-training-review.cjs [http://127.0.0.1:8731/ | https://dev.strongstart.app/]
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const root=path.resolve(__dirname,'..'), url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},timezoneId:'America/New_York',isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}), errors=[];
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
    const click=sel=>page.locator(sel).click();
    const sheet=()=>page.locator('#modal .sheet').innerText();
    const shot=async(name,sel)=>{
      assert(await ev(()=>document.documentElement.scrollWidth<=innerWidth+1&&!Array.from(document.querySelectorAll('.training-week,.review-chart,.sheet,.record-pace')).some(el=>el.scrollWidth>el.clientWidth+1)),name+' overflow');
      if(!process.env.REVIEW_SHOTS)return;
      fs.mkdirSync(process.env.REVIEW_SHOTS,{recursive:true});
      await (sel?page.locator(sel):page).screenshot({path:path.join(process.env.REVIEW_SHOTS,name+'.png')});
    };
    assert.match(await page.locator('#environment-banner').innerText(),/TESTING/);
    await day(0);
    await ev(()=>{
      closeModal();AUTH.ready=true;AUTH.user=null;CLOUD.ok=false;ui.qsLater=true;
      state=defaults();state.setup=null;state.onboarded=true;logs=[];ui.tab='today';
      Object.assign(state.settings,{level:'regular',units:'lb',goals:['muscle'],days:[1,3,5],split:'fb3',mins:45,sound:false,rest:{kind:'none',days:[]}});
      state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';
      newBlock();state.block.bal.fresh=0;save();render();
    });
    await settle();await day(2);await reload();
    const schedule=()=>ev(()=>JSON.stringify([state.settings.days,weekKeys(),state.block.plan,nextWorkoutKey()]));
    const saved=await schedule();
    await act('weekoptions');
    assert.match(await sheet(),/Today[\s\S]*Fri, Oct 30/);
    await shot('schedule','.sheet');
    await act('recoveryadjust');await page.locator('#day-time').selectOption('20');
    await ev(()=>closeModal());assert.equal(await schedule(),saved);
    await ev(()=>{
      state.settings.flex=true;if(remainingSchedule())throw Error('flexible days');state.settings.flex=false;
      state.light={kind:Object.keys(LIGHT_KINDS)[0],start:'2026-10-25',end:'2026-10-30'};
      if(!lightOn()||remainingSchedule())throw Error('light schedule');
      delete state.light;
      state.draft=newWorkoutDraft(nextWorkoutKey());if(remainingSchedule())throw Error('draft');
      state.draft=null;
    });
    await day(5);await reload();await act('weekoptions');
    assert.match(await sheet(),/no more training days/);await act('closemodal');
    await day(11);
    const seed=async type=>{
      await ev(async type=>{
        closeModal();ui.tab='today';state.draft=null;logs=[];state.ex={};
        const keys=weekKeys(),slots=sessionSlots(keys[0]);
        const s=slots.find(x=>!x.cfg.mv&&EX[x.id].mode==='L'&&historyMetric({ex:x.id,sets:[{w:10,r:8}]},{units:'lb'}));
        if(!s)throw Error('No comparable slot');
        window.reviewSlot=s;
        const log=(id,day,w,r,key=0,status='complete',units='lb')=>{
          const date=new Date(Date.UTC(2026,9,26+day,15)).toISOString();
          return {id,date,completedAt:date,week:Math.floor(day/7)+1,block:day<0?0:1,key:keys[key],status,
            units,entries:w?[{ex:s.id,name:EX[s.id].n,sets:[{w,r}],plan:'8–12 reps'}]:[],completed:3,planned:3,
            orderAdvanced:false,dur:30,name:'Training'};
        };
        window.reviewLog=log;
        if(type==='long'){
          logs.push(log('all-time',-60,50,8));
          for(let i=1;i<=33;i++)logs.push(log('old-'+i,-i,0,0));
          logs.push(log('a',0,40,8),log('b',2,42,8,1),log('c',4,43,8,2),
            log('d',7,22.6796185,8,0,'complete','kg'),log('e',9,50,9),log('p',10,150,8,1,'partial'));
          state.weekPlan={b:1,w:{1:3}};
        }else{
          logs.push(log('a',0,50,8),log('b',2,50,8,1),log('c',4,50,8,2),log('d',7,50,8));
        }
        logs.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
        await PAGE.store.replace({state,logs,sync:compactSync(SYNC)});
        PAGE.sig=null;await loadHistoryPage(null,null,false);await refreshHistory(false);save();render();
      },type);await settle();
    };
    await seed('long');
    assert.deepEqual(await ev(()=>[historyCount(),logs.length,trainingReview().completed]),[40,30,39]);
    await click('[data-action="tab"][data-tab="history"]:visible');
    const weekly=page.locator('.training-week');
    assert.match(await weekly.innerText(),/1 of 3 workouts[\s\S]*1 personal best/);
    assert.equal(await page.locator('.progress-card [data-week="2"]').count(),1);
    await click('.progress-card [data-week="2"]');
    assert.match(await sheet(),/2 completed sessions · 6 working sets[\s\S]*65 lb/);
    await shot('week-summary','.sheet');
    await click('#modal [data-week="1"]');
    assert.doesNotMatch(await sheet(),/Personal bests/,'Best from outside the visible page still counts');
    assert.match(await sheet(),/3 of 3 workouts/);
    assert.match(await sheet(),/Weekly goals reached · 1/);
    await shot('goal-history','.sheet');
    await act('closemodal');
    await ev(()=>document.querySelector('.history-score')?.scrollIntoView({block:'start'}));
    await shot('progress');
    await day(23);await reload();
    await click('[data-action="tab"][data-tab="today"]:visible');
    assert.equal(await page.locator('.return-training').count(),1);
    await shot('welcome-back','.return-training');
    await click('.return-training [data-action="dayadjust"]');
    assert.equal(await page.locator('[data-v="light"][data-action="daypace"]').getAttribute('aria-pressed'),'true');
    await ev(()=>{closeModal();const r=trainingReview();
      if(returningToTraining({lastAt:0})||returningToTraining({lastAt:Date.now()-13*864e5}))throw Error('Early return');
      const extra=state.extra;state.extra=[{at:new Date().toISOString()}];
      if(returningToTraining(r))throw Error('Recent light session');state.extra=extra;
    });
    await click('[data-action="tab"][data-tab="history"]:visible');
    await day(42);await reload();await act('programreview');
    assert.match(await sheet(),/5 completed workouts[\s\S]*One result improved[\s\S]*50.7 lb → 65 lb/);
    assert.equal(await page.locator('.review-track').count(),6);
    await shot('six-weeks','.sheet');
    await page.setViewportSize({width:320,height:568});
    await shot('six-weeks-small');
    await act('closemodal');
    assert(await ev(()=>document.querySelector('.program-change [data-action=newblock]').getBoundingClientRect().bottom<=innerHeight));
    await day(9);await seed('flat');
    const pattern=async totals=>{
      await ev(async totals=>{
        const items=totals.map((n,i)=>{
          const l=reviewLog('work'+i,[0,2,4,7][i],50,10);
          l.entries[0].sets=[10,8,n-18].map(r=>({w:50,r}));l.entries[0].of=3;
          return l;
        });
        logs=items.reverse();
        await PAGE.store.replace({state,logs,sync:compactSync(SYNC)});
        // Simulate an existing installation with cached best sets only.
        await PAGE.store.tx(['facts'],'readwrite',t=>{
          for(const l of logs){const f=historyFact(l,'lb');delete f.entries[0].work;t.objectStore('facts').put(f,f.id);}
        });
        PAGE.sig=null;await loadHistoryPage(null,null,false);await refreshHistory(false);render();
      },totals);await settle();
    };
    await pattern([24,25,25,26]);
    const card=page.locator('.training-insight');
    assert.equal(await card.getAttribute('data-pattern'),'building');
    assert.match(await card.innerText(),/24 → 25 → 25 → 26/);
    assert.equal(await ev(()=>ciItems(state,logs).some(x=>x.g==='well'&&x.key.startsWith('volume:'))),true);
    await shot('more-reps','.training-insight');
    await pattern([28,28,25,24]);
    assert.equal(await card.getAttribute('data-pattern'),'recovery');
    await ev(()=>{
      const check=(ok,m)=>{if(!ok)throw Error(m);};
      const s=reviewSlot,points=trainingReview().series.get(s.id).recent;
      const kind=p=>trainingPattern(p,'lb')?.kind;
      check(weeklyCard().includes('28 → 28 → 25 → 24'),'Weekly evidence');
      check(ciItems(state,logs).some(x=>x.g==='look'&&x.key.startsWith('recovery:')),'Coach evidence');
      check(!trainingPattern(points,'kg',Date.now()+29*864e5),'Stale');
      for(const patch of [{total:28},{kg:20},{count:2},{plan:'different'}]){
        const one=copySync(points);Object.assign(one[2].work,patch);
        check(kind(one)!=='recovery','One dip or changed prescription');
      }
      const hard=copySync(points);hard.forEach(p=>p.work.total=28);
      hard[3].work.hard=true;check(kind(hard)==='steady','One hard session');
      hard[2].work.hard=true;check(kind(hard)==='recovery','Two hard sessions');
      check(trainingPattern(points,'kg').detail.includes('22.7 kg'),'Display units');
      state.draft=newWorkoutDraft(nextWorkoutKey());check(!renderToday().includes('training-insight'),'Draft');state.draft=null;
    });
    await shot('recovery','.training-insight');
    const beforePreview=await ev(()=>JSON.stringify(state));
    await click('[data-action="dayadjust"][data-light="1"]');
    assert.equal(await page.locator('[data-action="daypace"][data-v="light"]').getAttribute('aria-pressed'),'true');
    await shot('light-preview','.sheet');
    await ev(()=>closeModal());
    assert.equal(await ev(()=>JSON.stringify(state)),beforePreview);
    await seed('flat');
    await ev(()=>{
      const s=reviewSlot,assert=(ok,msg)=>{if(!ok)throw Error(msg);};
      const active=items=>levelResults(reviewFromLogs(items,historyContext()).series.get(s.id).recent);
      const original=logs.slice(),changed=reviewLog('change',8,50,9);
      assert(stalled(s.id)&&active(original),'Expected 4 equal measures');
      assert(!active(original.slice(1))&&!active([...original,changed]),'Three sessions or more reps');
      assert(!active([...original,reviewLog('timed',8,50,31)]),'Unsupported result');
      assert(active([...original,{...changed,status:'partial'}]),'Partial attempt');
      assert(!active([...original,{...changed,date:original.at(-1).date}]),'Use completion time');
      const mixed=copySync(original);mixed[0].units='kg';mixed[0].entries[0].sets[0].w=22.6796185;
      assert(active(mixed),'Unit conversion');
      const look=ls=>ciItems(state,ls).some(x=>x.key.startsWith('stall:')&&x.d.includes('4 workouts'));
      assert(look(original)&&!look([...original,changed]),'Member check-in');
      const slot={...s,cfg:{...s.cfg,sets:2,lo:8,hi:12,custom:true}},rows=[{r:8,w:50},{r:8,w:50}];
      const old=copySync(state.ex),run=(feel,cfg=slot.cfg)=>applyProgression({...slot,cfg},rows,feel,{},trainingReview());
      assert(run(null).includes('Try 9 reps'),'Small next step');
      assert(!run('hard').includes('Try')&&!run(null,{...slot.cfg,dayPlannedSets:3}).includes('Try'),'Respect effort and shortened sessions');
      const hold=Object.values(EX).find(x=>x.mode==='T'&&historyMetric({ex:x.id,sets:[{r:20}]},{units:'lb'}));
      const holds=copySync(original);
      for(const l of holds)l.entries=[{ex:hold.id,sets:[{r:20}],plan:'20 sec'}];
      const results=reviewFromLogs(holds,historyContext()).series.get(hold.id);
      assert(levelResults(results.recent)&&results.kinds.get('time').best===20,'Timed results');
      holds[0].entries[0].plan='20 reps';
      assert(!levelResults(reviewFromLogs(holds,historyContext()).series.get(hold.id).recent),'Changed measure');
      const restart=reviewFromLogs(original,{...historyContext(),cycleStart:Date.parse(original[1].date)});
      assert(restart.weeks[0].sessions===0&&restart.weeks[1].sessions===1&&restart.completed===4,'Restart boundary');
      const stale=reviewFromLogs(original,historyContext()).series.get(s.id).recent;
      assert(!levelResults(stale,Date.now()+30*864e5),'Stale results');
      state.ex=old;
      state.settings.autoRest=true;
      startWorkout(nextWorkoutKey());const d=state.draft,first=dSlots().find(x=>x.id===s.id);
      d.rampDone=99;d.step={ph:'ex',pk:first.pk};ui.tab='workout';
      Object.assign(d.sets[first.pk][0],{w:'50',r:'8'});
      render();
    });
    const cue=page.locator('.record-pace'),reps=page.locator('input[data-f=r]'),weight=page.locator('input[data-f=w]');
    const logButton=page.getByRole('button',{name:'Log set',exact:true});
    const award=page.locator('.pr-celebration');
    assert.equal(await cue.textContent(),'','A tie cannot earn a new record');
    assert.equal(await logButton.count(),1);
    const testedId=await ev(()=>reviewSlot.id);
    if(process.env.REVIEW_SHOTS)await page.locator('.exercise-hero .eg-inline[data-guide-status="ready"]').waitFor();
    const top=()=>logButton.evaluate(el=>el.getBoundingClientRect().top);
    const originalTop=await top();
    for(const value of ['120','120.5','120.25']){
      await weight.fill(value);
      assert.ok(await weight.evaluate(el=>el.scrollWidth<=el.clientWidth+1),value+' should fit at 320px');
      assert.ok((await cue.innerText()).includes(value+' lb × 8'));
    }
    await click('[data-action=fbump][data-f=r][data-dir="1"]');
    assert.ok(await weight.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Reloading the stepper must fit the full weight');
    assert.ok(await page.locator('.asteps .abtn').evaluateAll(btns=>btns.length===4&&btns.every(b=>b.offsetWidth>=44&&b.offsetHeight>=44)));
    await weight.fill('50');
    await reps.fill('9');
    assert.match(await cue.innerText(),/50 lb × 9 would be a PR/);
    assert.match(await page.locator('.record-extra').innerText(),/Estimated max · 63.3 lb → 65 lb/);
    assert.equal(await top(),originalTop,'The cue must keep Log set still');
    await reps.fill('7');assert.equal(await cue.textContent(),'');
    await weight.fill('55');assert.match(await cue.innerText(),/55 lb × 7/);
    await weight.fill('50');assert.equal(await cue.textContent(),'');
    await reps.fill('8');await reps.blur();
    await click('[data-action=fbump][data-f=r][data-dir="1"]');
    assert.match(await cue.innerText(),/50 lb × 9 would be a PR/);
    await click('[data-action=fbump][data-f=r][data-dir="-1"]');
    assert.equal(await cue.textContent(),'');
    await reps.fill('9');await reps.blur();
    await ev(()=>{
      const s=reviewSlot,d=state.draft,sets=d.sets[s.pk];
      const active=()=>!!setRecord(d,s,0)?.combo;
      const check=(ok,why)=>{if(!ok)throw Error(why);};
      d.light='recovery';check(!active(),'No records on a light day');delete d.light;
      check(!setRecord(d,{...s,limited:true},0),'No record after a limitation change');
      sets[0].done=true;check(!active(),'Editing a logged set');sets[0].done=false;
      const old=sets[1];sets[1]={w:50,r:9,done:true};
      check(!active(),'Tie with another set in the same workout');
      sets[0].r='10';check(active(),'Beating an earlier record in this workout');
      sets[0].r='9';sets[1]={w:'',r:9,done:true};
      check(active(),'A missing earlier load cannot erase a comparable best');
      sets[1]=old;
    });
    assert(await logButton.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
    await shot('record-target-small');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await logButton.click();
    assert.match(await award.innerText(),/Personal record![\s\S]*50 lb × 9[\s\S]*Finish the workout to count it/);
    assert.match(await page.locator('#set-status').textContent(),/Personal record set/);
    assert.equal(await award.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
    assert.equal(await award.evaluate(el=>getComputedStyle(el).animationName),'pr-arrive');
    const restEnd=await ev(()=>state.draft.rest?.end);
    assert.ok(restEnd);
    assert(await award.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('.atimer').getBoundingClientRect().top));
    assert.equal(await ev(()=>document.activeElement.tagName),'H1');
    await award.waitFor({state:'detached',timeout:5000});
    assert.equal(await ev(()=>state.draft.rest.end),restEnd);
    await page.emulateMedia({reducedMotion:'reduce'});
    await ev(()=>finishWorkout());assert.doesNotMatch(await sheet(),/personal best|5 workouts complete/i);
    await ev(()=>closeModal());await settle();
    await reload();
    assert.deepEqual(await ev(()=>[trainingReview().completed,state.draft.partialSaved]),[4,true]);
    await page.setViewportSize({width:390,height:844});
    await ev(()=>{
      state.draft.elapsedMs=27*60*1000;
      for(const rows of Object.values(state.draft.sets))for(const x of rows)if(!x.done)Object.assign(x,{w:'50',r:'8',done:true});
      finishWorkout();
    });
    await page.locator('[data-workout-result]').filter({hasText:'Workout saved'}).waitFor();
    assert.match(await sheet(),/5 workouts complete[\s\S]*new personal best[\s\S]*63.3 lb → 65 lb/i);
    assert.equal(await award.count(),0);
    assert.match(await sheet(),/First gain/);
    assert.match(await sheet(),/of 3 workouts this week/);
    await shot('personal-best','.workout-recap');
    await page.setViewportSize({width:320,height:568});
    await page.locator('.workout-sheet').evaluate(el=>el.scrollTop=0);
    const done=await page.locator('.workout-recap .ffoot button').boundingBox();
    assert(done.y>=0&&done.y+done.height<=568,'Done is visible on a short phone with a milestone and PR');
    await shot('recap-small');
    await page.setViewportSize({width:390,height:844});
    await ev(()=>{
      const assert=(ok,m)=>{if(!ok)throw Error(m);};
      const ex=logs.find(l=>l.entries.some(e=>e.ex&&e.sets.length))?.entries.find(e=>EX[e.ex]?.mode==='L')?.ex;
      assert(ex,'Loaded exercise');
      const reviewLog=(id,day,w,r,key)=>({id,date:new Date(Date.UTC(2026,9,26+day,15)).toISOString(),
        key:weekKeys()[key],week:2,block:state.block.n,status:'complete',units:'lb',entries:[{ex,sets:[{w,r}]}]});
      const prior=[reviewLog('one',7,50,8,0),reviewLog('two',8,50,9,1)];
      const review=reviewFromLogs(prior,historyContext());
      const same=recordRecap(reviewLog('again',9,50,10,1),review);
      assert(!same.includes('First gain')&&!same.includes('Weekly goal reached')&&same.includes('2 of 3'),'Repeat credit or gain');
      const third=reviewLog('third',9,50,10,2);
      review.completed=24;
      const html=recordRecap(third,review);
      assert(html.includes('25 workouts complete')&&html.includes('Weekly goal reached'),'Milestones');
      assert(!recordRecap({...third,status:'partial'},review),'Partial');
      const ok=storageOk;
      try{storageOk=false;setSync();assert(document.querySelector('.review-wins').hidden,'Save failed');}
      finally{storageOk=ok;setSync();}
    });
    await act('closemodal');await reload();
    assert.equal(await ev(()=>trainingReview().completed),5);
    assert.equal(await ev(id=>stalled(id),testedId),false);
    // Use the actual next set and save-changes path. The earlier PR remains the
    // threshold for this workout, and the animation is never replayed on edits.
    await seed('flat');
    await ev(()=>{
      state.settings.autoRest=false;
      startWorkout(nextWorkoutKey());
      const d=state.draft,s=reviewSlot;
      d.rampDone=99;d.step={ph:'ex',pk:s.pk};ui.tab='workout';
      Object.assign(d.sets[s.pk][0],{w:'50',r:'9'});render();
    });
    await logButton.click();
    assert.equal(await award.evaluate(el=>getComputedStyle(el).animationName),'none');
    assert.equal(await award.evaluate(el=>el.getAnimations({subtree:true}).length),0);
    assert.equal(await cue.textContent(),'');
    await ev(()=>{state.draft.step={ph:'ex',pk:reviewSlot.pk,i:0};render();});
    assert.equal(await award.count(),0,'No stale award on the next screen');
    await reps.fill('10');
    assert.equal(await cue.textContent(),'');
    await page.getByRole('button',{name:'Save changes',exact:true}).click();
    assert.equal(await award.count(),0);
    await reps.fill('10');
    assert.equal(await cue.textContent(),'');
    await logButton.click();
    assert.equal(await award.count(),0,'Repeated weight and reps');
    assert.deepEqual(errors,[]);
    console.log('PASS Weekly review, schedule, six weeks, comparable efforts, records, milestones and coach insights '+url.origin);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
