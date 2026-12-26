// Progress trends with synthetic completed and partial workouts. No auth or backend requests.
// node scripts/test-progress-trend.cjs [http://127.0.0.1:8731/ | https://dev.strongstart.app/]
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const root=path.resolve(__dirname,'..'), url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}), errors=[];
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
    assert.match(await page.locator('#environment-banner').innerText(),/TESTING/i);
    assert.equal(await page.evaluate(()=>SB_URL),'https://gvyfgqhgqnfmtoytqpeo.supabase.co');
    const seed=async(count=14,theme='light',mode='usual')=>{
      await page.evaluate(async({count,theme,mode})=>{
        closeModal();sb=null;AUTH.ready=true;AUTH.user=null;CLOUD.ok=false;ui.qsLater=true;
        state=defaults();state.setup=null;state.onboarded=true;
        Object.assign(state.settings,{theme,units:'lb',sound:false,rest:{kind:'none',days:[]}});
        state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';newBlock();state.block.bal.fresh=0;
        const results=[45,50,50,55,50,55,60,60,55,55,65,65,70,70], sets=(name,w,r)=>{
          const e=LIB.find(x=>x.n===name);
          return {ex:e.id,name,sets:[{w,r},{w,r},{w,r}],plan:e.mode==='T'?'3 × 30 sec':'3 × 8–12 reps'};
        };
        logs=Array.from({length:count},(_,i)=>{
          const w=mode==='decline'?80-i*4:mode==='flat'?60:results[i%results.length];
          const entries=mode==='time'?[sets('Plank',null,25+i*5)]:[sets('Leg Press',w,10)];
          if(mode==='usual'){
            entries.push(sets('Plank',null,(count<4?25+i*5:30+Math.floor(i/3)*3)));
            if(count>=4)entries.push(sets('Dumbbell Bench Press',20+(i>4?2.5:0)+(i>9?2.5:0),[9,10,11,12,10,10,9,10,11,9,9,10,11,12][i%14]));
          }
          return {id:'trend-session-'+i,date:new Date(Date.UTC(2026,11,10-(count-1-i)*(count<4?1:5),15)).toISOString(),units:'lb',name:'Full body A',status:'complete',entries,dur:40,activeTime:true};
        }).reverse();
        if(count)logs.unshift({...structuredClone(logs[0]),id:'partial',status:'partial',date:'2026-12-11T15:00:00Z',completed:1,planned:9,entries:[sets('Leg Press',999,20)]});
        Object.assign(ui,{tab:'history',histView:'sessions',histArea:'overall',histFilter:'all',histQuery:'',histExercise:null,histOpen:null});
        await PAGE.store.replace({state,logs,sync:compactSync(SYNC)});await loadHistoryPage(null,null,false);await refreshHistory(false);render();window.scrollTo(0,0);
        // Rendering a new fixture can schedule a plan repair and a fresh history summary.
        await flushDevice();await PAGE.reloadFlight;await refreshHistory(false);
      },{count,theme,mode});
    };
    const retired=page.locator('.trend-chart,.training-week,.recent-changes,[data-action=weekreview],[data-action=programreview]');
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:844});
      for(const n of [0,1,2,3,4,14]){
        await seed(n,width===390?'dark':'light');
        await page.locator('.history-breakdown').waitFor();
        assert.equal(await retired.count(),0);
        assert.equal(await page.locator('.history-score').count(),n>=4?1:0);
        if(n<4)assert.match(await page.locator('#app').innerText(),/Building your baseline/);
        else {
          for(const area of ['lower','upper','overall']){
            await page.locator('[data-action=histarea][data-id="'+area+'"]').click();
            assert.equal(await page.locator('.history-score').count(),1);
            assert.ok(await page.locator('.history-score').evaluate(el=>!!el.closest('section').querySelector('svg')));
            assert.equal(await retired.count(),0);
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
          }
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS original Progress score and chart at four comparable sessions, area filters and no added reviews');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
