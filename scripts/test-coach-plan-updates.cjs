// Synthetic coach and member state. No real sign-ins, messages or plan writes.
// node scripts/test-coach-plan-updates.cjs [https://dev.strongstart.app/]
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    const page=await browser.newPage({viewport:{width:320,height:680},serviceWorkers:'block'}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.origin!==url.origin||req.method()!=='GET'||u.pathname.startsWith('/api/'))return route.fulfill({status:200,body:''});
      if(process.argv[2])return route.continue();
      const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
      return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:''});
    });
    await page.goto(url.href);
    await page.waitForFunction(()=>typeof state==='object'&&state&&document.querySelector('#app h1')&&DEVICE.pending===0);
    const first=await page.evaluate(()=>{
      if(APP_ENV!=='development') throw Error('Development only');
      closeModal();sb=null;AUTH.ready=true;AUTH.user=null;CLOUD.ok=false;ui.qsLater=true;
      state=defaults();state.setup=null;state.onboarded=true;logs=[];
      Object.assign(state.settings,{goals:['muscle'],days:[1,3,5],split:'fb3',mins:45,rest:{kind:'none',days:[]},focus:[],focusBy:'me'});
      state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';newBlock();
      state.moves={push:{v:3,step:6,auto:true,reps:12,rs:6,hits:1,ready:6},chin:{v:3,step:3,rs:3,reps:12,auto:false,hits:1}};
      AUTH.user={id:'coach-1'};AUTH.coach=true;AUTH.access='ok';cmReset('coach-1');orgReset('coach-1');
      const base=structuredClone(state);
      window.openFixture=(uid='member')=>{closeModal();state=structuredClone(base);coachMode={uid,name:uid,rev:'27',base:structuredClone(base)};ui.tab='plan';render();};
      openFixture();
      const edit=()=>{
        focusToggle('arms');state.settings.rest={kind:'mobility',days:[2,4],by:'coach'};
        state.light={kind:'mobility',start:ltYmd(new Date()),end:ltAdd(ltYmd(new Date()),5),by:'coach'};
        state.settings.split='custom';state.settings.dayTypes=['push','pull','legs'];
        state.moves.push.grad=6;state.names={fullA:'Custom name'};render();
      };
      edit();coachUndo(false);const undone=coachChanges();coachUndo(true);
      const redone=coachChanges();coachDiscard();render();
      const discarded=coachChanges(),days=state.settings.dayTypes;
      state.settings.mins=75;
      return {undone,redone,discarded,days,update:JSON.parse(planCode())};
    });
    assert.deepEqual(first.undone,[]);
    assert.ok(first.redone.length>=6);
    assert.deepEqual(first.discarded,[]);
    assert.equal(first.days,undefined);
    assert.deepEqual(first.update.sched,{mins:75});
    assert.deepEqual(Object.keys(first.update).sort(),['note','sched','t','v']);
    // A row press should expand, even when its title is short enough to place Rename in the center.
    for(const name of ['Upper','Upper body strength and mobility']){
      await page.evaluate(name=>{
        openFixture();state.names={fullA:name};coachMode.base=structuredClone(state);
        coachMode.edit={undo:[],redo:[],last:null,on:true};ui.open={};render();window.scrollTo(0,0);
      },name);
      const row=page.locator('.coach-wrow').first();
      await row.locator('.coach-whead').click();
      assert.equal(await row.locator('.coach-wname').getAttribute('aria-expanded'),'true');
      assert.equal(await page.locator('#modal .sheet').count(),0);
      await row.locator('.coach-chev').click();
      assert.equal(await row.locator('.coach-wname').getAttribute('aria-expanded'),'false');
      await row.locator('.coach-wname').click();
      assert.equal(await row.locator('.coach-wname').getAttribute('aria-expanded'),'true');
      await row.locator('[data-action="coachrename"]').click();
      assert.match(await page.locator('#modal h2').innerText(),/Rename workout/);
      await page.locator('#modal .sheet-close').click();
      await page.locator('#modal .sheet').waitFor({state:'detached'});
    }
    await page.evaluate(()=>openFixture());
    // Test independent edits too. Discard must restore absent fields, metadata
    // and existing nested values without leaking them into an unrelated send.
    const leaked=await page.evaluate(()=>{
      const edits={
        focus:()=>focusToggle('arms'),
        rest:()=>state.settings.rest={kind:'mobility',days:[2,4],by:'coach'},
        light:()=>state.light={kind:'mobility',start:ltYmd(new Date()),end:ltAdd(ltYmd(new Date()),5)},
        split:()=>{state.settings.split='custom';state.settings.dayTypes=['full','push','legs'];},
        names:()=>state.names={fullA:'Changed'},
        moves:()=>state.moves.push.grad=6,
        auto:()=>state.moves.push.auto=false,
        cardio:()=>{state.settings.cardio={after:10,style:'bike'};state.settings.cardioBy='coach';},
        open:()=>state.settings.planOpen=!state.settings.planOpen,
        order:()=>state.settings.order={fb3:['fullB','fullA','fullC']},
        adj:()=>state.adj={'fullA.0':{sets:4}},
        sugg:()=>state.sugg={'machine-chest-press':{w:30,u:'lb'}}
      };
      return Object.keys(edits).filter(k=>{
        openFixture();const before=coachSnap();
        edits[k]();if(!coachChanges().length)return true;
        coachDiscard();if(coachSnap()!==before||coachChanges().length)return true;
        state.settings.mins=75;
        return planCode()!==JSON.stringify({t:'ssplan',v:2,note:'',sched:{mins:75}});
      });
    });
    assert.deepEqual(leaked,[]);
    const moves=await page.evaluate(()=>{
      openFixture();
      const action=a=>mvAction(a,{dataset:{k:'push'}});
      const current=()=>({wire:JSON.parse(planCode()),changes:coachChanges()});
      action('mvup');const graduate=current();
      const advanced=structuredClone(state);coachMode.base=advanced;
      action('mvdown');const resume=current();
      coachMode.base=structuredClone(state);
      action('mvdown');const down=current();
      openFixture();action('mvauto');const toggle=current();
      openFixture();state.settings.split='custom';state.settings.dayTypes=['pull','legs','push'];
      const custom=current();coachDiscard();
      return {graduate,resume,down,toggle,custom};
    });
    assert.deepEqual(moves.graduate.wire.moves,{push:{step:6,auto:true,grad:6,reps:12,ready:null}});
    assert.match(moves.graduate.changes.join(' '),/regular exercise/);
    assert.deepEqual(moves.resume.wire.moves,{push:{step:6,auto:true,grad:null,reps:12,ready:null}});
    assert.match(moves.resume.changes.join(' '),/back to step 6/);
    assert.equal(moves.down.wire.moves.push.step,5);
    assert.deepEqual(moves.toggle.wire.moves,{push:{auto:false}});
    assert.deepEqual(moves.custom.wire.sched,{split:'custom',dayTypes:['pull','legs','push']});
    await page.evaluate(()=>{
      const queue=[],seen=new Map(),calls=[];
      window.plans={queue,calls,delay:null,lose:false};
      sb={
        from:table=>{
          if(table!=='plan_updates')throw Error('Unexpected table');
          return {select(){return this;},eq(){return this;},order(){return this;},
            async is(){return {count:queue.length};},
            async limit(){return {data:seen.size?[{applied_at:new Date().toISOString()}]:[]};}};
        },
        rpc:async(name,p)=>{
          if(name==='coach_private')return {data:{}};
          if(name!=='queue_coach_plan')throw Error('Unexpected call');
          calls.push(p);if(plans.delay)await plans.delay;
          if(plans.fail){plans.fail=false;return {error:{message:'No connection'}};}
          const prior=seen.get(p.p_request);
          if(!prior){
            const duplicate=queue.some(q=>q.names&&p.p_update.names);
            if(duplicate)return {data:{ok:false,conflict:['names'],pending:queue.length}};
            if(plans.stale)return {data:{ok:false,conflict:['revision'],pending:queue.length}};
            queue.push(p.p_update);seen.set(p.p_request,p.p_update);
          }
          if(plans.lose){plans.lose=false;throw Error('Lost response');}
          return {data:{ok:true,pending:queue.length,applied:!!prior&&!queue.length}};
        }
      };
      openFixture();
      state.draft={key:'fullA',sets:{}};state.names={fullA:'Early workout'};
      plans.lose=true;coachSendSheet(false);
    });
    const send=()=>page.locator('#modal [data-action=coachsend]').click({timeout:5000});
    await page.fill('#sendnote','Updated for Tuesday');
    await send();
    assert.match(await page.locator('#coach-send-error').innerText(),/not confirmed/);
    assert.equal(await page.inputValue('#sendnote'),'Updated for Tuesday');
    await page.getByRole('button',{name:'Keep editing'}).click();
    await page.evaluate(()=>coachSendSheet(false));
    assert.equal(await page.inputValue('#sendnote'),'Updated for Tuesday');
    await send();
    assert.equal(await page.evaluate(()=>plans.calls[0].p_request===plans.calls[1].p_request),true);
    assert.equal(await page.evaluate(()=>plans.queue.length),1);
    assert.match(await page.locator('[data-coach-plan-status]').first().innerText(),/1 pending/);
    await page.evaluate(()=>{
      openFixture();state.settings.mins=75;coachSendSheet(false);
    });
    assert.doesNotMatch(await page.locator('#modal .sheet').innerText(),/Early workout/);
    await send();
    const writes=await page.evaluate(()=>plans.calls);
    assert.equal(writes[2].p_member,'member');
    assert.equal(writes[2].p_revision,'27');
    assert.deepEqual(Object.keys(writes[0].p_update).sort(),['names','note','t','v']);
    assert.deepEqual(Object.keys(writes[2].p_update).sort(),['note','sched','t','v']);
    assert.deepEqual(writes[2].p_update.sched,{mins:75});
    assert.equal(writes[2].p_update.v,2);
    await page.evaluate(()=>{openFixture();state.names={fullA:'Later workout'};coachSendSheet(false);});
    await send();
    assert.match(await page.locator('#coach-send-error').innerText(),/Needs review.*workout names/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.equal(await page.evaluate(()=>plans.queue.length),2);
    assert.equal(await page.evaluate(()=>state.names.fullA),'Later workout');
    await page.locator('#modal [data-action=coachdiscard]').click();
    assert.equal(await page.evaluate(()=>state.names?.fullA),undefined);
    await page.evaluate(async()=>{
      plans.queue.length=0;await readCoachPlanStatus(coachMode);
    });
    assert.match(await page.locator('[data-coach-plan-status]').first().innerText(),/applied/i);
    await page.evaluate(()=>{state.names={fullA:'Later workout'};plans.stale=true;coachSendSheet(false);});
    await send();
    assert.match(await page.locator('#coach-send-error').innerText(),/Reopen/);
    await page.evaluate(()=>{openFixture();state.settings.mins=60;plans.stale=false;plans.fail=true;coachSendSheet(false);});
    await send();
    await page.fill('#sendnote','Edited after failure');await send();
    assert.equal(await page.evaluate(()=>plans.calls.at(-1).p_request!==plans.calls.at(-2).p_request),true);
    // A response that belongs to a closed preview cannot discard the next member's work.
    const switched=await page.evaluate(async()=>{
      openFixture();state.settings.mins=30;coachSendSheet(false);
      let release;plans.delay=new Promise(resolve=>release=resolve);
      const sending=coachSend();const count=plans.calls.length;await coachSend();
      openFixture('other');state.settings.mins=75;release();await sending;
      return {uid:coachMode.uid,changes:coachChanges(),noDuplicate:count===plans.calls.length};
    });
    assert.equal(switched.uid,'other');
    assert.deepEqual(switched.changes,['Workouts: 75 minutes']);
    assert.equal(switched.noDuplicate,true);
    assert.deepEqual(errors,[]);
    console.log('PASS coach plan editing and pending updates',process.argv[2]||'local source');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
