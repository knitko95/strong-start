// Run with node scripts/test-equipment-coverage.cjs [--source | --dist | https://dev.strongstart.app/]
// Synthetic local setup. Block service workers, API requests and third-party assets.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'), path=require('node:path'), fs=require('node:fs');
const arg=process.argv[2]||'--source', hosted=['https://dev.strongstart.app/','http://127.0.0.1:8731/'].includes(arg);
assert(hosted||['--source','--dist'].includes(arg));
const origin=hosted?new URL(arg).origin:'http://127.0.0.1:8731';
const root=path.resolve(__dirname,'..',arg==='--dist'?'dist':'.');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';

async function run(){
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    for(const width of [320,390]){
      const page=await browser.newPage({viewport:{width,height:740},serviceWorkers:'block',reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
      await page.route('**/*',route=>{
        const req=route.request(), u=new URL(req.url());
        if(u.origin!==origin||req.method()!=='GET'||u.pathname.startsWith('/api/')) return route.fulfill({body:''});
        if(hosted) return route.continue();
        const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
        return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:''});
      });
      page.setDefaultTimeout(6500);
      const ready=async()=>{
        await page.waitForFunction(()=>typeof state==='object'&&state&&document.querySelector("#app h1"));
        assert.ok(await page.evaluate(()=>APP_ENV==='development'&&localOnly()&&!AUTH.user&&!sb));
      };
      await page.addInitScript(()=>localStorage.setItem('dev_strongstart_local_only','1'));
      await page.addInitScript(()=>{window.LIVE_FLOW_TEST=true;}); // exercise the original setup path
      await page.goto(origin+'/');
      await ready();
      const button=(name,v)=>page.locator('[data-action="'+name+'"]'+(v?'[data-v="'+v+'"]':''));
      const click=(name,v)=>button(name,v).first().click();
      const gaps=page.locator('.balance-gaps');
      const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      const week=()=>page.evaluate(()=>weekKeys().flatMap(sessionSlots).filter(s=>s.pk==='mv.push').map(s=>s.id));
      const preview=async(place,pain=[])=>page.evaluate(({place,pain})=>{
        let seed=41729;
        Math.random=()=>((seed=(seed*16807)%2147483647)/2147483647);
        const a=state.setup.a, k=place||'home';
        Object.assign(a,{goals:['muscle'],places:[{k,eq:place?PLACE_TYPES[k].eq.split(' '):[],confirmed:true}],
          pain,painNone:!pain.length,level:'start',comfort:'learning',mvTouched:true,mvPick:[],mvLvl:{}});
        state.setup.step='week1';applySetup(a);buildPlanFromSetup();render();
        const S=Object.fromEntries(weekKeys().map(k=>[k,sessionSlots(k)])), W=balWeek(S);
        return {back:W.back,missing:BAL_KS.filter(k=>W[k]===0).map(balName),html:document.querySelector('.balance-gaps')?.innerText||''};
      },{place,pain});
      for(const place of ['any','gym',null]){
        const result=await preview(place);
        assert.equal(result.back>0,!!place);
        assert.equal(!!result.html,!!result.missing.length);
        for(const name of result.missing) assert.ok(result.html.toLowerCase().includes(name.toLowerCase()));
        await fits();
      }
      await preview(null,['wrists']);
      assert.equal(await button('suedit','moves').count(),0);
      await preview(null);
      assert.match(await gaps.innerText(),/long band/i);
      assert.match(await button('sufinish').innerText(),/gaps/i);
      await click('suedit','equip');await click('sueqedit');
      await page.click('[data-action="sueq"][data-k="bd"]');await click('sueqconfirm');await click('sunext');
      assert.ok(await page.evaluate(()=>state.setup.step==='week1'&&balWeek(Object.fromEntries(weekKeys().map(k=>[k,sessionSlots(k)]))).back>0));
      // Editing the gear after choosing a step preserves the goal and explains the pause.
      await preview('gym');
      await page.evaluate(()=>{
        const a=state.setup.a;
        a.mvPick=['push'];a.mvLvl={push:'3'};
        applySetup(a);buildPlanFromSetup();render();
      });
      assert.ok((await week()).includes('bench-push-up'));
      await page.evaluate(()=>{
        const a=state.setup.a;
        a.places[0].eq=[];applySetup(a);buildPlanFromSetup();render();
      });
      assert.deepEqual(await week(),[]);
      assert.match(await page.locator('#app').innerText(),/paused at gym[\s\S]*bench push-ups/i);
      await preview(null);
      await click('suedit','moves');await page.click('[data-action="sumv"][data-k="push"]');await click('sunext');
      assert.ok(await button('sumvl','3').isDisabled());
      await click('sumvl','2');await click('sunext');
      assert.ok((await week()).includes('counter-push-up'));
      assert.doesNotMatch(await gaps.innerText(),/chest/i);
      await click('sufinish');
      await page.evaluate(()=>{
        closeModal();ui.qsLater=true;ui.tab='today';
        state.block.bal.fresh=0;render();
      });
      assert.match(await gaps.innerText(),/back/i);
      await click('editeq','home');await page.click('[data-action="seteq"][data-k="bd"]');await button('eqdone').last().click();
      await page.waitForFunction(()=>ui.tab==='today');
      assert.ok(await page.evaluate(()=>balWeek(Object.fromEntries(weekKeys().map(k=>[k,sessionSlots(k)]))).back>0));
      assert.doesNotMatch(await gaps.count()?await gaps.innerText():'',/\bback\b/i);
      await page.evaluate(()=>{
        closeModal();
        state.places[0].eq=PLACE_TYPES.home.eq.split(' ');
        state.places.push({k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')});
        ensurePlan();balancePlan();state.block.bal.fresh=0;
        Object.assign(state.moves.push,{ready:2,hits:2,reps:12});save();render();
      });
      await page.evaluate(()=>{ui.mvKey='push';ui.tab='move';render();});
      assert.match(await page.locator('#app').innerText(),/missing equipment.*bench/i);
      assert.equal(await button('mvup').count(),0);
      await fits();
      assert.ok(await page.evaluate(()=>{
        for(const coach of [null,{uid:'member',name:'Member'}]){
          coachMode=coach;
          mvAction('mvup',{dataset:{k:'push'}});
          if(bwCur('push')!==2||renderMove().includes('data-action="mvup"'))return false;
        }
        coachMode=null;
        return !renderPlan().includes('data-action="swap" data-pk="mv.push"');
      }));
      await click('editeq','home');await page.click('[data-action="seteq"][data-k="bn"]');await button('eqdone').last().click();
      await page.evaluate(()=>{closeModal();ui.mvKey='push';ui.tab='move';render();});
      await click('mvup');
      assert.ok((await week()).includes('bench-push-up'));
      await page.evaluate(()=>{
        state.places[0].eq=PLACE_TYPES.home.eq.split(' ');
        state.block.bal.fresh=0;ui.tab='plan';render();
      });
      assert.deepEqual(await week(),[]);
      assert.match(await page.evaluate(()=>renderMove()),/Step paused/);
      await click('setplace','gym');
      assert.ok((await week()).includes('bench-push-up'));
      await page.evaluate(async()=>{save();await flushDevice();});
      await page.reload();await ready();
      assert.ok((await week()).includes('bench-push-up'));
      // A workout away from the selected plan place must use its own equipment.
      await page.evaluate(()=>{
        closeModal();ui.qsLater=true;state.curPlace='home';
        mvSetStep(state.moves.push,2,'push');
        const key=weekKeys().find(k=>sessionSlots(k).some(s=>s.pk==='mv.push'));
        startWorkout(key);state.curPlace='gym';ui.tab='workout';swapSheet('mv.push');
      });
      assert.equal(await page.locator('[data-action="swapselect"][data-id="bench-push-up"]').count(),0);
      await page.click('[data-action="swapselect"][data-id="wall-push-up"]');
      assert.equal(await page.locator('#swapkeep').count(),0);
      assert.match(await page.locator('#modal').innerText(),/today only/i);
      await click('swapapply');
      const result=await page.evaluate(()=>{
        const check=(ok,msg)=>{if(!ok)throw Error(msg);};
        check(dSlots().some(s=>s.pk==='mv.push'&&s.id==='wall-push-up'),'today-only swap missing');
        applyExerciseSwap('mv.push','knee-push-up',true);
        check(!state.block.plan['mv.push']&&bwCur('push')===2,'persistent ladder swap');
        check(weekKeys().flatMap(sessionSlots).some(s=>s.id==='counter-push-up'),'goal was replaced');
        state.settings.pain=['back'];check(!painExclusions(EX['band-pull-through']).length&&canKeepSwap('pull.0',EX['band-pull-through']),'caution treated as exclusion');
        let cases=0;
        for(const k of MV_ORDER) for(const [i,step] of BW_MOVES[k].steps.entries()){
          for(const gear of [[],['pu','bd'],['assist'],['bn'],['adjb'],EQ_ALL]) for(const area of [null,...Object.keys(PAIN)]){
            const eq=new Set(gear), pain=area?[area]:[];
            const can=step.ids.some(id=>hasEq(EX[id],eq)&&!painExclusions(EX[id],pain).length);
            check(!mvStepBlock(k,i+1,pain,eq)===can,[k,i+1,gear,area].join('/'));
            cases++;
          }
        }
        return {cases,build:APP_BUILD.id};
      });
      assert.deepEqual(errors,[]);
      console.log('PASS equipment and coverage',width,result);
      await page.close();
    }
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
