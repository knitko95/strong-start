// Synthetic check: after the cool-down walk, a "You'll need" screen appears; its button starts the first move (owner, Dec 2, 2026). No account or backend writes.
const {chromium}=require('playwright');const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const dist=path.resolve(__dirname,'../dist');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json'};
const server=http.createServer((q,r)=>{let f=path.join(dist,q.url.split('?')[0]);if(q.url.split('?')[0]==='/')f=path.join(dist,'index.html');try{r.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f));}catch{r.writeHead(404);r.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{for(const width of [390,320]){const page=await browser.newPage({viewport:{width,height:844}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.fulfill({status:200,body:''}));
  await page.goto(url+'/');await page.waitForFunction(()=>state&&document.querySelector('#app h1')&&!PAGE.flight&&!DEVICE.pending);
  const r=await page.evaluate(()=>{const run=(eq)=>{sb=null;AUTH.ready=true;AUTH.user=null;ui.qsLater=true;state=defaults();logs=[];state.setup=null;state.onboarded=true;
    Object.assign(state.settings,{goals:['muscle'],days:[1,3,5],split:'fb3',sound:false});state.places=[{k:'gym',n:'Gym',eq}];state.curPlace='gym';newBlock();startWorkout(weekKeys()[0]);
    const d=state.draft;d.rampDone=99;ui.tab='workout';dSlots().forEach(s=>d.sets[s.pk].forEach(x=>{x.w='20';x.r='10';x.done=true;}));d.cmin=0;d._x=null;d.step={ph:'cool'};gStart('cool');
    const G=d.guide,items=gItems('cool'),o={first:items[1]?.t};G.i=0;G.mode='ready';gAdvance();G.end=Date.now()-1;gAdvance();
    o.mode=G.mode;o.i=G.i;render();o.h1=document.querySelector('.ahead h1')?.textContent;o.gear=[...document.querySelectorAll('.setup-gear-row')].map(x=>x.textContent);o.btn=document.querySelector('[data-action="gsetupgo"]')?.textContent;
    document.querySelector('[data-action="gsetupgo"]').click();o.after=G.mode;o.afterI=G.i;o.running=G.end>Date.now();
    if(rollOf(items[G.i+1])){const S=segsFor(items[G.i]);while(state.draft.guide.i===o.afterI){G.end=Date.now()-1;gAdvance();if(G.mode==='gap'&&G.i===o.afterI){G.end=Date.now()-1;gAdvance();}}o.nextRoll=G.mode;}
    clearInterval(gInt);clearInterval(timerInt);return o;};
   const all=run(EQ_ALL);const noRoll=run(new Set([...EQ_ALL].filter(x=>x!=='foam'&&x!=='mball')));return {all,noRoll};});
  assert.equal(r.all.mode,'setup');assert.equal(r.all.i,1);assert.equal(r.all.h1,'Foam roll and stretch');assert.ok(r.all.gear.includes('Foam roller'));assert.ok(r.all.gear.includes('Mat'));
  assert.equal(r.all.btn,`Start ${r.all.first}`);assert.equal(r.all.after,'run');assert.equal(r.all.afterI,1);assert.equal(r.all.running,true);assert.equal(r.all.nextRoll,'gap');
  assert.equal(r.noRoll.mode,'setup');assert.equal(r.noRoll.h1,'Stretch');assert.ok(!r.noRoll.gear.includes('Foam roller'));assert.equal(r.noRoll.after,'run');
  assert.deepEqual(errors,[]);console.log(`PASS ${width}px: after the walk, "You'll need" (${r.all.gear.join(', ')}) then the button starts the first foam roll; later foam rolls keep the short countdown; stretch-only version without a roller`);await page.close();}
 }finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
