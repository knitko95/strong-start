// Single-button logging, manual rest, explicit pauses and small screens with synthetic state. No auth or backend requests.
// node scripts/test-workout-logging.cjs [http://127.0.0.1:8731/ | https://dev.strongstart.app/]
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const root=path.resolve(__dirname,'..'), url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    const page=await browser.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}), errors=[];
    page.setDefaultTimeout(16000);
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
    const seed=(options={})=>page.evaluate(({pair=false,autoRest=true,rest=75}={})=>{
      closeModal(); sb=null; AUTH.ready=true; AUTH.user=null; CLOUD.ok=false; ui.qsLater=true;
      fClearTimer(); state=defaults(); state.setup=null; state.onboarded=true; logs=[];
      Object.assign(state.settings,{goals:['muscle'],days:[1,3,5],split:'fb3',level:'regular',mins:45,rest:{kind:'none',days:[]},sound:false,autoRest,betweenTimer:true});
      state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}]; state.curPlace='gym'; newBlock();
      // The test measures an expanded approved demo. A randomized first exercise
      // may correctly have only a muscle diagram and written instructions.
      const key=weekKeys()[0];
      const fixed=sessionSlots(key).filter(slot=>usesLoad(EX[slot.id])).slice(0,2);
      for(const [index,slot] of fixed.entries()){
        state.block.orig[slot.pk]=state.block.plan[slot.pk]=['leg-press','dumbbell-bench-press'][index];
      }
      startWorkout(key);
      const d=state.draft, [a,b]=dSlots().filter(s=>usesLoad(EX[s.id])).slice(0,2).map(s=>s.pk);
      d.shape=[[a,1],[b,pair?1:2]];
      for(const pk of [a,b]){
        const s=d.startedSlots[pk];
        s.chosenPair=pair; s.cfg.rest=pair&&pk===a?45:rest; s.cfg.sets=3;
        d.sets[pk]=Array.from({length:3},()=>({w:'20',r:'10',done:false})); d.planCounts[pk]=3;
      }
      d.rampDone=99; d.step={ph:'ex',pk:a}; ui.tab='workout'; save(); render();
      return {a,b};
    },options);
    assert.match(await page.locator('#environment-banner').innerText(),/TESTING/i);
    const byAction=a=>page.locator('[data-action="'+a+'"]');
    const tap=async a=>{
      await byAction(a).click();
      if(a==='fdone')await page.waitForFunction(()=>!DEVICE.pending&&!document.querySelector('.focus[inert]'));
    };
    const view=id=>page.locator('[data-path-id="'+id+'"]').click();
    const reload=async()=>{
      await page.waitForFunction(()=>!DEVICE.pending&&storageOk);
      await page.reload(); await page.waitForFunction(()=>state?.draft&&ui.tab==='workout');
    };
    const rest=()=>page.evaluate(()=>state.draft.rest);
    const row=(pk,i)=>page.evaluate(([pk,i])=>state.draft.sets[pk][i],[pk,i]);
    const checkTimer=async(total,end)=>{
      const r=await rest();
      assert.equal(r.total,total);
      assert.equal(r.hardSec,undefined);
      if(end!=null) assert.equal(r.end,end);
      assert.deepEqual(await page.evaluate(()=>[ui.timer.label,ui.timer.end,ui.timer.total]),['Rest',r.end,total]);
      assert.equal(await byAction('fready').isVisible(),true);
      return r.end;
    };
    async function checkLayout(){
      const result=await page.evaluate(()=>{
        if(document.documentElement.scrollWidth>innerWidth) return 'Page is wider than screen';
        for(const e of document.querySelectorAll('.atimer button,.abtn,.afoot button')){
          const box=e.getBoundingClientRect();
          if(box.x<0||box.right>innerWidth||e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1)return 'Clipped '+e.innerText;
          if(box.width<44||box.height<44)return 'Small tap target '+e.innerText;
          if(e.closest('.afoot')&&box.bottom>innerHeight)return e.innerText+' is below the fold at '+box.bottom;
        }
        return 'ok';
      });
      assert.equal(result,'ok');
    }
    const trial=await seed(),weight=page.locator('input[data-f=w]'),reps=page.locator('input[data-f=r]');
    for(const [field,value] of [[weight,'22..5'],[weight,'-10'],[weight,''],[reps,''],[reps,'9.5']]){
      await weight.fill('20');await reps.fill('9');await field.fill(value);await tap('fdone');
      assert.equal(await field.inputValue(),value);
      assert(await field.evaluate(el=>el===document.activeElement));
      assert.equal((await row(trial.a,0)).done,false);
      assert.equal(await rest(),undefined);
    }
    await reload();assert.equal(await reps.inputValue(),'9.5');
    await reps.fill('9');await weight.fill('22,5');
    await page.evaluate(async()=>{
      await flushDevice();
      const store=DEVICE.store,write=store.write;
      store.write=function(){store.write=write;return Promise.reject(Object.assign(new Error('Conflict'),{code:'stale_device_copy'}));};
    });
    await tap('fdone');
    assert.match(await page.locator('#set-status').textContent(),/not saved/i);
    assert.equal((await row(trial.a,0)).done,false);
    assert.equal(await rest(),undefined);
    assert.equal(await weight.inputValue(),'22.5');
    await tap('fdone');await checkTimer(75);await reload();
    assert.equal(+(await row(trial.a,0)).w,22.5);
    assert.equal((await row(trial.a,0)).done,true);
    const {a}=await seed();
    assert.doesNotMatch(await page.locator('meta[name=viewport]').getAttribute('content'),/user-scalable=no|maximum-scale/);
    await page.evaluate(pk=>{
      const s=state.draft.startedSlots[pk];
      state.ex[s.id]={last:[{w:15,r:9}],lastUnit:'sec'}; render();
    },a);
    assert.doesNotMatch(await page.locator('.acard').innerText(),/Last time/);
    await page.evaluate(pk=>{state.ex[state.draft.startedSlots[pk].id].lastUnit='reps';render();},a);
    assert.match(await page.locator('.acard').innerText(),/Last time.*15 lb.*9 reps/);
    assert.equal(await byAction('fdone').innerText(),'Log set');
    assert.equal(await byAction('fhard').count(),0);
    await page.locator('.eg-inline[data-guide-status="ready"]').waitFor();
    await checkLayout();
    // Measure the same set during manifest lookup, player startup and playback.
    // A cached demo may otherwise skip both loading states on a fast machine.
    const positions=await page.evaluate(()=>{
      const hero=document.querySelector('.exercise-hero'), copy=hero.cloneNode(true);
      const card=copy.querySelector('.eg-inline'),mount=copy.querySelector('.workout-demo');
      const top=()=>document.querySelector('[data-action=fdone]').getBoundingClientRect().top;
      const ready=top();
      hero.before(copy); hero.hidden=true;
      card.removeAttribute('data-guide-status');card.querySelector('.eg-view').replaceChildren();
      const loading=top();
      mount.replaceChildren();copy.classList.remove('has-demo');const lookup=top();
      copy.remove();hero.hidden=false;
      return {ready,loading,lookup};
    });
    assert.equal(positions.loading,positions.ready,'demo startup shifted Log set');
    assert.equal(positions.lookup,positions.ready,'manifest lookup shifted Log set');
    await page.getByRole('button',{name:'Expand demonstration'}).click();
    assert.ok(await page.locator('.eg-inline.expanded').evaluate(el=>el.getBoundingClientRect().height>=400));
    await page.getByRole('button',{name:'Collapse demonstration'}).click();
    await checkLayout();
    await tap('fdone');
    assert.equal((await row(a,0)).hard,undefined);
    assert.match(await page.locator('#set-status').textContent(),/Set 1 saved.*75 seconds/);
    assert.equal(await page.evaluate(()=>document.activeElement.tagName),'H1');
    const end=await checkTimer(75);
    await checkLayout();
    await page.getByRole('button',{name:'15 seconds more'}).click();
    const adjusted=end+15000, ring=(await rest()).total;
    await tap('fmore');await page.locator('[data-do="fexit"]').click();await tap('fpause');
    await page.evaluate(()=>{const d=state.draft;d.startedAt=d.pausedAt-34*60000;d.pausedAt-=30*60000;save();});
    await page.waitForFunction(()=>!DEVICE.pending&&storageOk);
    await page.reload();await page.waitForFunction(()=>state?.draft?.pausedAt);
    assert.equal(await page.evaluate(()=>ui.tab),'today');
    assert.equal(await page.evaluate(()=>workoutActiveMs(state.draft)),240000);
    await tap('resume');
    assert.equal(await page.evaluate(()=>Math.round(workoutActiveMs(state.draft)/60000)),4);
    await checkTimer(ring,adjusted);
    await reload();await checkTimer(ring,adjusted);
    await view('s0');
    assert.equal(await byAction('fdone').innerText(),'Save changes');await checkLayout();
    const plus=page.locator('[data-action="fbump"][data-f="r"][data-dir="1"]');
    await plus.focus();await page.keyboard.press('Enter');
    assert.equal(await plus.evaluate(el=>el===document.activeElement),true);
    assert.equal(await page.locator('#set-status').textContent(),'11 reps');
    await tap('fdone');assert.equal(+(await row(a,0)).r,11);await checkTimer(ring,adjusted);
    await tap('fready');await tap('fdone');await checkTimer(75);
    await tap('fready');await tap('fdone');
    assert.equal(await page.evaluate(()=>state.draft.step.ph==='exdone'&&ui.timer.label==='Recover'&&ui.timer.total===recovery(dSlots()[0]).sec),true);

    await seed({autoRest:false});await tap('fdone');
    assert.equal(await page.evaluate(()=>ui.timer),null);
    await view('r0');await tap('freststart');await checkTimer(75);
    await seed({rest:0});await tap('fdone');
    assert.equal(await page.evaluate(()=>ui.timer),null);
    await page.setViewportSize({width:390,height:844});
    const pair=await seed({pair:true});await tap('fpairbegin');
    await checkLayout();await tap('fdone');
    assert.match(await page.locator('#set-status').textContent(),/Set 1A saved/);
    await reload();
    assert.deepEqual(await page.evaluate(()=>[state.draft.step.pk,ui.timer]),[pair.b,null]);
    await page.evaluate(pk=>{state.draft.sets[pk][0].hard=true;},pair.a);
    await tap('fdone');const first=await checkTimer(75);await checkLayout();
    await view('s0a');await tap('fdone');await checkTimer(75,first);
    await tap('fready');await tap('fdone');await tap('fdone');await checkTimer(75);
    await tap('fready');await tap('fdone');await tap('fdone');
    assert.equal(await page.evaluate(()=>ui.timer.label==='Recover'&&ui.timer.total===recovery(dSlots()[1]).sec),true);
    const uneven=await seed({pair:true});
    await page.evaluate(pk=>{state.draft.sets[pk].length=1;},uneven.b);
    await tap('fpairbegin');await tap('fdone');await tap('fdone');await tap('fready');
    await tap('fdone');await checkTimer(45);
    // Exercise the viewport and the sheet with two simultaneous touch points.
    await page.setViewportSize({width:320,height:568});await seed();
    const cdp=await page.context().newCDPSession(page);
    const pinch=async(y)=>{
      const touch=(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:d?[{x:156-d,y,id:1},{x:156+d,y,id:2}]:[]});
      await touch('touchStart',30);
      for(let i=32;i<=110;i+=4){await touch('touchMove',i);await page.waitForTimeout(18);}
      await touch('touchEnd',0);await page.waitForTimeout(240);return page.evaluate(()=>visualViewport.scale);
    };
    assert.ok(await pinch(280)>=2,'workout should allow 200% zoom');
    await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
    await tap('fmore');
    assert.match(await page.locator('.sheet').evaluate(el=>getComputedStyle(el).touchAction),/pinch-zoom/);
    assert.ok(await pinch(370)>=2,'menu should allow 200% zoom');
    assert.deepEqual(errors,[]);
    console.log('PASS one-button logging, active minutes, manual rest, reload, paired sets and small screens '+url.origin);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
