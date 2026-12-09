// Release check for balanced plans (owner decisions Dec 9 2026). Real browser, synthetic local state only:
// no accounts and no database writes. Build first: node scripts/build-dev.mjs
// Fails if the plans the app builds leave major muscles under their weekly minimum where there is time for them,
// if balancing makes a workout run past its time, or if the plan-ready and edit popups stop working.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const dist=path.resolve(__dirname,'../dist');
const server=http.createServer((req,res)=>{try{const f=path.resolve(dist,'.'+(req.url==='/'?'/index.html':req.url.split('?')[0]));if(!f.startsWith(dist+path.sep))throw Error();res.setHeader('Content-Type',({'html':'text/html','js':'application/javascript','css':'text/css','json':'application/json','png':'image/png'})[f.split('.').pop()]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404);res.end();}});
const chrome=process.env.CHROME_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/google-chrome');
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url=process.argv[2]||`http://127.0.0.1:${server.address().port}/`,origin=new URL(url).origin;
 const browser=await chromium.launch({headless:true,executablePath:chrome});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[],mutations=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname.endsWith('.supabase.co')&&r.request().method()!=='GET'){mutations.push(u.pathname);return r.abort();}return u.origin===origin?r.continue():r.fulfill({status:200,body:''});});
  await page.goto(url);await page.waitForFunction(()=>typeof balancePlan==='function');
  assert.equal(await page.evaluate(()=>APP_ENV),'development');

  // 1. Every split, length, place, goal, with and without body-weight goals. Picks are random, so the random numbers are seeded.
  const plans=await page.evaluate(()=>{
   closeModal();sb=null;AUTH.ready=true;AUTH.user=null;ui.qsLater=true;
   let seed=12345;Math.random=()=>((seed=(seed*1103515245+12345)%2147483648)/2147483648);
   const rows=[];
   for(const sp of Object.keys(SPLITS).filter(k=>k!=='custom'))for(const mins of [30,45,60,75])for(const pl of ['gym','home','any'])for(const mv of [0,1])for(const goal of ['muscle','lose','strong','health']){
    state=defaults();state.setup=null;state.onboarded=true;logs=[];const s=state.settings;
    s.split=sp;s.days=[1,2,3,4,5,6,0].slice(0,SPLITS[sp].days);s.flex=false;s.mins=mins;s.goals=[goal];s.level='regular';s.focus=[];s.rest={kind:'none',days:[]};
    state.places=[{k:'p',n:'Test',eq:PLACE_TYPES[pl].eq.split(' ')}];state.curPlace='p';
    state.moves=mv?{pull:{step:2,auto:true},push:{step:2,auto:true},dip:{step:2,auto:true}}:{};
    newBlock();
    const keys=weekKeys(),after=keys.map(k=>workoutMins(k)),short=balShortList().map(x=>x.k);
    const B=state.block.bal;state.block.bal={days:{}};const before=keys.map(k=>workoutMins(k));state.block.bal=B;
    const W=balWeek(Object.fromEntries(keys.map(k=>[k,sessionSlots(k)])));
    rows.push({sp,n:keys.length,mins,pl,mv,goal,short,detail:BAL_KS.some(k=>k!=='core'&&W[k]===0)?keys.map(k=>k+' '+workoutMins(k)+'m: '+sessionSlots(k).map(x=>EX[x.id].n+'/'+x.cfg.role+'/'+x.cfg.rest).join(', ')).join(' || ')+' BAL '+JSON.stringify(state.block.bal.days):'',longer:after.some((m,i)=>m>Math.max(mins+1,before[i])),after,before,zero:BAL_KS.filter(k=>W[k]===0)});
   }
   return rows;});
  const share=(rows,f)=>rows.filter(f).length/rows.length;
  const met=x=>!x.short.length, roomy=x=>x.n>=3&&x.mins>=45&&x.pl!=='any';
  assert.equal(plans.filter(x=>x.longer).length,0,'Balancing made a workout run past its time: '+JSON.stringify(plans.filter(x=>x.longer).slice(0,3)));
  for(const goal of ['lose','strong','health']) assert(share(plans.filter(x=>x.goal===goal&&roomy(x)),met)>=0.95,`${goal}: 3+ days of 45+ minutes with equipment should meet every weekly minimum`);
  assert(share(plans.filter(x=>x.goal==='muscle'&&roomy(x)),met)>=0.8,'muscle: 3+ days of 45+ minutes with equipment should meet every weekly minimum');
  assert(share(plans.filter(x=>x.n>=4&&x.mins>=60&&x.pl!=='any'),met)>=0.98,'4+ days of 60+ minutes with equipment should meet every weekly minimum');
  const zero=plans.filter(x=>roomy(x)&&x.zero.some(k=>k!=='core'));
  assert.equal(zero.length,0,'A major muscle gets no work at all: '+zero.slice(0,3).map(x=>`${x.goal} ${x.sp} ${x.pl} ${x.mins}: ${x.zero} ${x.detail}`).join('; '));
  // No-equipment plans train legs now that the library has bodyweight squats, lunges, calf raises, bridges and leg curls
  const any=plans.filter(x=>x.pl==='any'&&x.n>=3&&x.mins>=45);
  // ...and abs, now that it has crunches, reverse crunches, bicycle crunches and other floor moves
  for(const k of ['quads','hamstrings','glutes','calves','core']) assert(share(any,x=>!x.short.includes(k))>=0.9,`No-equipment plans leave ${k} under its minimum`);

  // 2. A new short plan opens "Your plan is ready"; "Make it 45 min" rebalances. Older programs get no popup.
  await page.evaluate(()=>{state=defaults();state.setup=null;state.onboarded=true;logs=[];const s=state.settings;s.goals=['muscle'];s.split='fb2';s.days=[1,4];s.mins=30;s.rest={kind:'none',days:[]};s.sound=false;
   state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';newBlock();state.block.bal.fresh=1;/* as at the end of setup */ui.tab='today';render();});
  await page.locator('#modal .sheet').getByText('Your plan is ready').waitFor();
  assert.match(await page.locator('#modal .sheet').innerText(),/of \d+ sets/);
  await page.click('#modal [data-action="balmore"][data-v="mins"]');assert.equal(await page.evaluate(()=>state.settings.mins),45);
  await page.waitForTimeout(1000);if(await page.locator('#modal .sheet').count())await page.click('#modal [data-action="closemodal"]');
  await page.evaluate(()=>{delete state.block.bal;closeModal();render();});await page.waitForTimeout(1000);
  assert.equal(await page.locator('#modal .sheet').count(),0,'Older programs should not get the plan-ready popup');

  // 3. Edit popup: removing a chest move in Edit plan offers a fix, an undo and keeping the change.
  await page.evaluate(()=>{const s=state.settings;s.split='fb3';s.days=[1,3,5];s.mins=60;newBlock();closeModal();ui.tab='plan';render();});
  await page.waitForTimeout(900);if(await page.locator('#modal .sheet').count())await page.click('#modal [data-action="closemodal"]');
  await page.click('[data-action="coachedit"]');
  const chest=()=>page.evaluate(()=>Math.round(balWeek(Object.fromEntries(weekKeys().map(k=>[k,sessionSlots(k)]))).chest));
  const floor=await page.evaluate(()=>balFloors().chest);assert(await chest()>=floor);
  const moves=await page.evaluate(()=>weekKeys().flatMap(k=>sessionSlots(k).filter(x=>countOf(x.id).m.includes('chest')).map(x=>[k,x.pk])));
  for(const [k,pk] of moves){await page.evaluate(([k,pk])=>{exRemove(k,pk);render();},[k,pk]);await page.waitForTimeout(250);if(await page.locator('#modal .sheet').count())break;}
  await page.locator('#modal .sheet').getByText('Heads up').waitFor();
  const dropped=await chest();assert(dropped<floor);
  for(const a of ["balfix","balundo"])assert.equal(await page.locator(`#modal [data-action="${a}"]`).count(),1);assert.match(await page.locator("#modal .sheet").innerText(),/Keep my change/);
  await page.click('#modal [data-action="balfix"]');await page.waitForTimeout(300);
  assert(await chest()>dropped,'The fix should add chest work');assert.equal(await page.locator('#modal .sheet').count(),0);
  await page.click('[data-action="coachundo"]');await page.waitForTimeout(300);
  assert.equal(await chest(),dropped);assert.equal(await page.locator('#modal .sheet').count(),0,'Undo should not reopen a popup');
  await page.click('[data-action="coachundo"]');await page.waitForTimeout(300);assert(await chest()>=floor,'Undo should put the removed move back');

  // 4. Narrow phone: popups fit without sideways scrolling
  await page.setViewportSize({width:320,height:700});await page.evaluate(()=>balReadyOpen([{k:'biceps',sets:2,min:4},{k:'calves',sets:1,min:4}]));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('#modal .sheet').scrollWidth<=document.querySelector('#modal .sheet').clientWidth+1));
  fs.mkdirSync(path.resolve(__dirname,'../test-results'),{recursive:true});await page.screenshot({path:path.resolve(__dirname,'../test-results/plan-balance-320.png')});
  assert.deepEqual(errors,[]);assert.deepEqual(mutations,[]);
  const goals=['muscle','lose','strong','health'];
  console.log(JSON.stringify({url,plans:plans.length,everyMinimumMet:Object.fromEntries(goals.map(g=>[g,{all:+share(plans.filter(x=>x.goal===g),met).toFixed(2),'3+ days 45+ min with equipment':+share(plans.filter(x=>x.goal===g&&roomy(x)),met).toFixed(2)}])),popups:'ok',errors},null,1));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
