// Optional goals use the same hard limitations as regular exercise selection.
// Run after build-dev.mjs, or pass a local or hosted development URL.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'), path=require('node:path'), fs=require('node:fs');
const root=path.resolve(__dirname,'../dist'), url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert(['127.0.0.1','localhost'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    for(const width of [390,320]){
      const page=await browser.newPage({viewport:{width,height:844},serviceWorkers:'block',reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
      await page.route('**/*',route=>{
        const req=route.request(), u=new URL(req.url());
        if(u.origin!==url.origin||req.method()!=='GET'||u.pathname.startsWith('/api/')) return route.fulfill({status:200,body:''});
        if(process.argv[2])return route.continue();
        const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
        return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:''});
      });
      await page.addInitScript(()=>localStorage.setItem('dev_strongstart_local_only','1'));
      await page.addInitScript(()=>{window.LIVE_FLOW_TEST=true;}); // exercise the original setup path
      await page.goto(url.href);
      await page.locator('#su-name').fill('Sam');
      assert.equal(await page.evaluate(()=>APP_ENV),'development');
      const act=(name,v)=>page.locator('[data-action="'+name+'"]'+(v?'[data-v="'+v+'"]':''));
      const next=()=>act('sunext').click();
      await next(); await act('sugoal','muscle').click(); await next();
      await act('suplace','gym').click(); await next(); await act('sueqconfirm').click(); await next();
      await act('sulevel','start').click(); await act('suquickcomfort','learning').click(); await next();
      await act('supain','none').click(); await page.locator('#su-moves summary').click();
      const push=page.locator('[data-action="sumv"][data-k="push"]');
      await push.click(); await next(); await act('sumvl','1').click();
      await act('suback').click();
      await act('supain','wrists').click(); await act('supain','back').click();
      assert.equal(await push.isDisabled(),true);
      assert.match(await push.innerText(),/wrists/i);
      assert.deepEqual(await page.evaluate(()=>state.setup.a.mvPick),[]);
      await page.locator('[data-action="sumv"][data-k="legraise"]').click(); await next();
      assert.equal(await act('sumvl','3.2').isDisabled(),true);
      await act('sumvl','2').click(); await next(); await next();
      assert.equal(await page.evaluate(()=>state.setup.step),'week1');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
      const result=await page.evaluate(()=>{
        const check=(cond,msg)=>{if(!cond)throw Error(msg);};
        const planned=()=>weekKeys().flatMap(sessionSlots);
        check(planned().every(s=>!PAIN.wrists.re.test(EX[s.id].n)&&!PAIN.back.re.test(EX[s.id].n)),'conflict in preview');
        check(planned().some(s=>s.id==='hanging-knee-raise'),'compatible step missing');
        state.setup=null; state.onboarded=true;
        state.moves.push=mvFromLevel('push','1');
        check(!bwSlot('push')&&!planned().some(s=>s.pk==='mv.push'),'existing goal bypassed limitation');
        ui.mvKey='push'; check(renderMove().includes('Step paused'),'paused goal not explained');
        state.settings.pain=['back']; check(bwSlot('push').id==='wall-push-up','removed limitation lost step');
        ui.mvKey='legraise'; state.moves.legraise.ready=2;
        check(!renderMove().includes('data-action="mvup"'),'offered a blocked step');
        for(const coach of [null,{uid:'member',name:'Sam'}]){
          coachMode=coach;
          mvAction('mvup',{dataset:{k:'legraise'}});
          check(bwCur('legraise')===2,'blocked move-up applied');
        }
        coachMode=null;
        // The reason dialog remembers the move. Its confirmation has no data-k.
        state.settings.pain=['knees']; state.moves.slsquat=mvFromLevel('slsquat','5');
        ui.mvWhy={k:'slsquat',v:null,note:''};
        mvAction('mvwhygo',{dataset:{}});
        check(bwCur('slsquat')===5,'stale reason dialog moved down to an excluded step');
        ui.mvWhy=null;
        state.settings.pain=['shoulders']; state.moves.chin=mvFromLevel('chin','4');
        check(bwStepId('chin',5,new Set(EQ_ALL))==='assisted-pull-up-machine','eligible variant ignored');
        check(!bwStepId('chin',5,new Set(['pu','bd'])),'conflicting variant offered');
        const eq=new Set(EQ_ALL);
        let cases=0;
        for(const k of MV_ORDER){
          state.moves[k]=mvFromLevel(k,'1');
          for(const [i,step] of BW_MOVES[k].steps.entries()){
            for(const area of [null,...Object.keys(PAIN)]){
              state.settings.pain=area?[area]:[];
              const expected=step.ids.find(id=>hasEq(EX[id],eq)&&(!area||!PAIN[area].re.test(EX[id].n)))||null;
              check(bwStepId(k,i+1,eq)===expected,[k,i+1,area].join('/'));
              cases++;
            }
          }
        }
        return {cases,build:APP_BUILD.id};
      });
      assert.deepEqual(errors,[]);
      console.log('PASS body-weight limitations',width,result);
      await page.close();
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
