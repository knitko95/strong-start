// Coach roster, check-ins and account switches. Synthetic data only.
// node scripts/test-coach-attention.cjs [http://127.0.0.1:8731/ | https://dev.strongstart.app/]
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const root=path.resolve(__dirname,'..'), url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    const page=await browser.newPage({viewport:{width:320,height:568},serviceWorkers:'block',reducedMotion:'reduce'}), errors=[];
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
    assert.match(await page.locator('#environment-banner').innerText(),/TESTING/i);
    const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal page scrolling');
    const act=(k,v)=>page.locator('[data-action="'+k+'"]'+(v?'[data-v="'+v+'"]':'')).first();
    const tap=(...args)=>act(...args).click();
    await page.evaluate(()=>{closeModal();sb=null;AUTH.ready=true;AUTH.user=null;CLOUD.ok=false;ui.qsLater=true;state=defaults();logs=[];render();});
    await page.evaluate(async()=>{
      state.setup=null;state.onboarded=true;state.settings.rest={kind:'none',days:[]};
      state.settings.goals=['muscle'];state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';newBlock();
      AUTH.user={id:'coach-a'};AUTH.coach=true;AUTH.access='ok';cmReset('coach-a');orgReset('coach-a');
      const team=['Drew','Jordan','Alex','Riley','Removed','Disabled','Casey','Robin','Avery'].map((name,i)=>({id:String(i),name,workouts_7d:2,workouts_28d:10,workouts_total:30,pending_update:i<2,disabled_at:i===5?'2026-01-02':null}));
      for(const i of [0,3,4,5,6,7,8])team[i].workouts_7d=0;
      team[7].workouts_28d=0;team[8].workouts_7d=null;
      const inbox=['2','4','5','other'].map(member_id=>({member_id,unread:1,needs_reply:true,preview:'private conversation'}));
      const self={id:AUTH.user.id,is_admin:true,role:'coach',name:'Demo coach'};
      const organization={organization:{name:'Training team'},self,coaches:[self,{id:'coach-b',name:'Other coach',role:'coach'}],
        members:team.map(p=>({id:p.id,coach_id:p.id==='1'?'coach-b':self.id}))};
      const sample=(id,days,w,status='complete')=>({id,date:new Date(Date.now()-days*864e5).toISOString(),units:'lb',status,entries:[{ex:'leg-press',name:'Leg Press',sets:[{w,r:10}]}]});
      window.checkLogs=[sample('old',140,160),sample('now',2,80),sample('prior',60,60),sample('partial',1,110,'partial')];
      const saved={one:{s:'saved',note:'Check form'},two:{s:'saved',note:'Review schedule'}};
      window.calls=[];window.control={};
      sb={rpc:async(name,p)=>{
        calls.push(name);
        if(name==='coaching_organization')return {data:organization};
        if(name==='coach_messaging'){
          if(p.p_action==='read')return {data:{member_name:'Jordan',messages:[],access:[]}};
          if(p.p_action==='send')throw Error('Unexpected message');
          return {data:{inbox}};
        }
        if(name==='admin_coachless')return {data:[{id:'4',removed_at:'2026-01-01'}]};
        if(name==='coach_people'){if(control.wait)await control.wait;return {data:team};}
        if(name==='my_coach_code')return {data:null};
        if(name==='my_practice_requests')return {data:[]};
        if(name==='coach_private'&&p.p_action==='get')return {data:{checkin:{marks:p.p_member==='6'?{other:{s:'saved',note:'Casey only'}}:saved}}};
        throw Error('unexpected request '+name);
      },from:name=>{
        calls.push(name);
        return {select(){return this;},order(){return this;},gte(){return this;},eq(){return this;},
          async maybeSingle(){return {data:{state}};},async limit(){return {data:name==='workout_logs'?checkLogs.map(data=>({data})):[]};}};
      }};
      ui.tab='people';await loadPeople();await cmRefresh();
    });
    assert.equal(await page.locator('.attention,.team-queue,.ci-members').count(),0);
    assert.ok(await page.evaluate(()=>calls.includes('coach_people')&&calls.includes('coach_requests')&&!calls.some(n=>['coach_attention','coach_private','app_state','workout_logs'].includes(n))));
    await fits();
    for(const width of [320,1280]){
      await page.setViewportSize({width,height:800});
      await page.locator('[data-action=ciquick][data-id="1"]').click();
      await page.locator('.ci-sheet [data-action=cifull]').waitFor();
      const sheet=await page.locator('.ci-sheet').innerText();
      assert.match(sheet,/80 lb/);assert.doesNotMatch(sheet,/110 lb|160 lb|Draft encouragement|Casey only/);
      assert.equal(await page.locator('.ci-members,[data-action=cicheer]').count(),0);
      await fits();await page.keyboard.press('Escape');
    }
    assert.deepEqual(await page.evaluate(()=>ciWindow(checkLogs).map(l=>l.id)),['prior','now']);
    await page.evaluate(()=>{ORG.coach='coach-b';render();});
    assert.equal(await page.locator('[data-action=ciquick]').count(),1);
    await page.evaluate(async()=>{
      ORG.coach=null;let release;control.wait=new Promise(r=>release=r);
      const old=loadPeople();await new Promise(r=>setTimeout(r,35));AUTH.user={id:'coach-c'};cmReset('coach-c');release();await old;render();
      if(ui.people||document.querySelector('.attention-row'))throw Error('stale roster after account change');
    });
    assert.deepEqual(errors,[]);
    console.log('PASS Coach roster, check-ins and account switches. '+url.origin);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
