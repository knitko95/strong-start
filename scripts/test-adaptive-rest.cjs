// One-tap hard sets and rest timing with synthetic state. No auth or backend requests.
// node scripts/test-adaptive-rest.cjs [http://127.0.0.1:8731/ | https://dev.strongstart.app/]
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
    const seed=(options={})=>page.evaluate(({pair=false,autoRest=true,rest=75}={})=>{
      closeModal(); sb=null; AUTH.ready=true; AUTH.user=null; CLOUD.ok=false; ui.qsLater=true;
      fClearTimer(); state=defaults(); state.setup=null; state.onboarded=true; logs=[];
      Object.assign(state.settings,{goals:['muscle'],days:[1,3,5],split:'fb3',level:'regular',mins:45,rest:{kind:'none',days:[]},sound:false,autoRest,betweenTimer:true});
      state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}]; state.curPlace='gym'; newBlock();
      startWorkout(weekKeys()[0]);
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
    const tap=a=>byAction(a).click();
    const view=id=>page.locator('[data-path-id="'+id+'"]').click();
    const reload=async()=>{
      await page.waitForFunction(()=>!DEVICE.pending&&storageOk);
      await page.reload(); await page.waitForFunction(()=>state?.draft&&ui.tab==='workout');
    };
    const rest=()=>page.evaluate(()=>state.draft.rest);
    const row=(pk,i)=>page.evaluate(([pk,i])=>state.draft.sets[pk][i],[pk,i]);
    async function checkTimer(total,extra,end){
      const r=await rest();
      assert.equal(r.total,total);
      assert.equal(r.hardSec,extra);
      if(end!=null) assert.equal(r.end,end);
      assert.deepEqual(await page.evaluate(()=>[ui.timer.label,ui.timer.end,ui.timer.total]),['Rest',r.end,total]);
      assert.equal(await page.locator('.hard-rest').count(),extra?1:0);
      if(extra) assert.match(await page.locator('.hard-rest').innerText(),/Hard set\s*\+30 s/);
      assert.equal(await byAction('fready').isVisible(),true);
      return r.end;
    }
    async function checkLayout(){
      const result=await page.evaluate(()=>{
        const rect=s=>document.querySelector(s)?.getBoundingClientRect();
        if(document.documentElement.scrollWidth>innerWidth) return 'Page is wider than screen';
        for(const e of document.querySelectorAll('.set-logging button,.atimer button,.hard-rest,.afoot button')){
          const box=e.getBoundingClientRect();
          if(box.x<0||box.right>innerWidth||e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1)return 'Clipped '+e.innerText;
          if(e.matches('button')&&(box.width<44||box.height<44))return 'Small tap target '+e.innerText;
        }
        const reason=rect('.hard-rest');
        if(reason&&(reason.left<rect('.atimer .fring').right||reason.bottom>rect('.atimer .aside:last-child').top)) return 'Rest explanation overlaps timer';
        return 'ok';
      });
      assert.equal(result,'ok');
    }

    const {a}=await seed();
    assert.equal(await byAction('fdone').innerText(),'Log set');
    assert.match(await byAction('fhard').innerText(),/Log hard set\s*\+30 s rest/);
    await checkLayout();
    await tap('fhard');
    assert.equal((await row(a,0)).hard,true);
    assert.equal(await page.evaluate(()=>dSlots()[0].cfg.rest),75);
    const end=await checkTimer(105,30);
    await checkLayout();
    await page.getByRole('button',{name:'15 seconds more'}).click();
    await tap('fmore'); await page.locator('[data-do="fexit"]').click(); await tap('fpause'); await tap('resume');
    // The ring scales to the larger of the old duration and the seconds
    // remaining at the tap. The deadline must always move exactly 15 s.
    const adjusted=end+15000, ring=(await rest()).total;
    assert.ok(ring>=105&&ring<=120);
    await checkTimer(ring,30,adjusted);
    await reload();
    await checkTimer(ring,30,adjusted);
    await view('s0');
    assert.equal(await byAction('fdone').innerText(),'Save changes'); await checkLayout();
    await page.locator('[data-action="fbump"][data-f="r"][data-dir="1"]').click();
    await tap('fdone');
    assert.equal(+(await row(a,0)).r,11);
    await checkTimer(ring,30,adjusted);
    await view('s0');
    assert.equal(await byAction('fhard').innerText(),'Undo hard'); await tap('fhard');
    assert.equal((await row(a,0)).hard,undefined);
    await checkTimer(ring-30,0,adjusted-30000);
    await view('s0');
    assert.equal(await byAction('fhard').innerText(),'Mark hard'); await tap('fhard');
    await checkTimer(ring,30,adjusted);
    await tap('fready'); await tap('fdone');
    const normal=await checkTimer(75,0);
    await view('s0'); await tap('fhard'); // A past round cannot change the current timer.
    await checkTimer(75,0,normal);
    await tap('fready');
    assert.equal(await byAction('fhard').innerText(),'Log hard set');
    await tap('fhard');
    assert.equal((await row(a,2)).hard,true);
    assert.equal(await page.evaluate(()=>state.draft.step.ph==='exdone'&&ui.timer.label==='Recover'&&ui.timer.total===recovery(dSlots()[0]).sec),true);

    await seed({autoRest:false}); await tap('fhard');
    assert.equal(await page.evaluate(()=>ui.timer),null);
    await view('r0'); await tap('freststart');
    const manual=await checkTimer(75,undefined);
    await view('s0'); await tap('fhard'); await checkTimer(75,undefined,manual);
    await seed({rest:0}); await tap('fhard');
    assert.equal(await page.evaluate(()=>ui.timer),null);
    const short=await seed({rest:15});
    await page.locator('input[data-f="r"]').fill('0'); await tap('fhard');
    assert.equal((await row(short.a,0)).done,false);
    assert.equal((await row(short.a,0)).hard,undefined);
    await page.locator('input[data-f="r"]').fill('8'); await tap('fhard');
    await checkTimer(45,30);
    for(let i=0;i<2;i++) await page.getByRole('button',{name:'15 seconds less'}).click();
    await view('s0'); await tap('fhard'); // No time left after undo.
    assert.deepEqual(await page.evaluate(()=>[state.draft.step.ph,ui.timer,state.draft.rest]),['ex',null,undefined]);

    await page.setViewportSize({width:390,height:844});
    const pair=await seed({pair:true});
    await tap('fpairbegin');
    assert.match(await byAction('fhard').innerText(),/\+30 s after pair/); await checkLayout();
    await tap('fhard'); await reload();
    assert.deepEqual(await page.evaluate(()=>[state.draft.step.pk,ui.timer]),[pair.b,null]);
    await tap('fdone');
    const first=await checkTimer(105,30); await checkLayout();
    await view('s0b'); await tap('fhard'); // Both hard means a single extension.
    await checkTimer(105,30,first);
    await view('s0a'); await tap('fhard'); // Partner still hard.
    await checkTimer(105,30,first);
    await tap('fready'); await tap('fdone'); await tap('fhard');
    await checkTimer(105,30);
    await tap('fready'); await tap('fhard'); await tap('fhard');
    assert.equal(await page.evaluate(()=>ui.timer.label==='Recover'&&ui.timer.total===recovery(dSlots()[1]).sec),true);
    const uneven=await seed({pair:true});
    await page.evaluate(pk=>{state.draft.sets[pk].length=1;},uneven.b);
    await tap('fpairbegin'); await tap('fdone'); await tap('fdone'); await tap('fready');
    await tap('fhard'); await checkTimer(75,30); // A continues alone on its own 45 s plan.
    assert.deepEqual(errors,[]);
    console.log('Adaptive rest passed at '+url.origin);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
