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
    const chart=page.locator('.trend-chart input[type=range]'), amount=page.locator('.history-score strong'), change=page.locator('.history-change b');
    const area=id=>page.locator('[data-action="histarea"][data-id="'+id+'"]').click();
    const inspect=()=>page.evaluate(()=>JSON.stringify({state,logs,storage:{...localStorage}}));
    const fit=async()=>{
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
      if(!await chart.count())return;
      await chart.scrollIntoViewIfNeeded();
      assert.ok((await chart.boundingBox()).height>80);
      assert.doesNotMatch(await page.locator('.trend').innerHTML(),/NaN|Infinity|undefined/);
    };
    await seed(0);assert.match(await page.locator('.progress-card').innerText(),/Building your baseline/);
    assert.equal(await chart.count(),0);assert.equal(await amount.count(),0);
    await seed(1);assert.equal(await chart.count(),0);
    assert.match(await page.locator('.trend').innerText(),/1 of 4/);
    await seed(2);await fit();
    assert.equal(await chart.getAttribute('max'),'1');
    assert.match(await amount.innerText(),/66.7 lb/);
    assert.match(await change.innerText(),/↑ 11.1%/);
    assert.match(await chart.getAttribute('aria-label'),/Leg Press.*Estimated max/);
    assert.match(await page.locator('.trend-meta').innerText(),/2 of 4/);
    assert.match(await page.locator('.recent-changes').innerText(),/60 lb → 66.7 lb/);
    const start=await inspect();
    await chart.focus();await page.keyboard.press('Home');
    assert.equal(await amount.innerText(),'60 lb');
    assert.match(await chart.getAttribute('aria-valuetext'),/60 lb/);
    await page.keyboard.press('ArrowRight');assert.match(await amount.innerText(),/66.7 lb/);
    await area('upper');assert.equal(await chart.count(),0);
    await area('lower');assert.equal(await chart.getAttribute('max'),'1');
    assert.equal(await inspect(),start);
    await page.evaluate(()=>{state.settings.units='kg';render();});
    assert.match(await amount.innerText(),/30.2 kg/);
    assert.match(await change.innerText(),/11.1%/);
    await seed(3,'dark','time');
    assert.match(await page.locator('.trend-meta').innerText(),/3 of 4/);
    assert.match(await amount.innerText(),/35 sec/);
    await seed(4,'dark','flat');await fit();
    assert.equal(await amount.innerText(),'100.0');assert.equal(await change.innerText(),'→ 0.0%');
    await page.setViewportSize({width:320,height:568});
    await seed(5,'dark','decline');await fit();
    assert.match(await change.innerText(),/↓ 12.8%/);
    await seed(14);await fit();
    assert.equal(await amount.innerText(),'139.0');
    assert.match(await change.innerText(),/↑ 39.0%/);
    const saved=await inspect(), box=await chart.boundingBox();
    const y=box.y+box.height/2;
    await page.touchscreen.tap(box.x+1,y);
    assert.equal(await amount.innerText(),'100.0');
    assert.equal(await chart.inputValue(),'0');
    await page.mouse.move(box.x+2,y);await page.mouse.down();
    await page.mouse.move(box.x+box.width/2,y,{steps:6});await page.mouse.up();
    const point=await page.evaluate(()=>{
      const input=document.querySelector('[data-trend]'), i=input.valueAsNumber, dot=document.querySelector('.trend-marker').transform.baseVal[0].matrix;
      const target=document.querySelector('.trend-chart polyline').points.getItem(i);
      return {i,v:historyProgress(historyData(),'overall').points[i].v.toFixed(1),matches:Math.abs(dot.e-target.x)<0.01&&Math.abs(dot.f-target.y)<0.01};
    });
    assert.ok(point.i>0&&point.i<12&&point.matches);
    assert.equal(await amount.innerText(),point.v);
    await chart.focus();await page.keyboard.press('End');assert.equal(await amount.innerText(),'139.0');
    await area('upper');await fit();assert.equal(await amount.innerText(),'129.7');
    await area('lower');await fit();assert.equal(await amount.innerText(),'147.4');
    await area('overall');assert.equal(await inspect(),saved);
    await page.evaluate(()=>{coachMode={name:'Synthetic member',own:{state:structuredClone(state),logs:structuredClone(logs)}};render();});
    const coachSaved=await inspect();await chart.focus();await page.keyboard.press('Home');
    assert.equal(await amount.innerText(),'100.0');assert.equal(await inspect(),coachSaved);
    assert.equal(await page.locator('[data-action=dellog]').count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS early trends, four-session threshold, units, filters, direction, touch, mouse, keyboard and read-only coach review');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
