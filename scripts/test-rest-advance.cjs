// Synthetic check: the rest between exercises moves on by itself when it runs out (owner, Nov 30, 2026). No account or backend writes.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const dist=path.resolve(__dirname,'../dist');
const server=http.createServer((req,res)=>{try{const file=path.join(dist,req.url.split('?')[0]==='/'?'index.html':req.url.split('?')[0]);res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'application/javascript');res.end(fs.readFileSync(file));}catch{res.writeHead(404);res.end();}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{for(const width of [390,320]){
  const page=await browser.newPage({viewport:{width,height:844}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.fulfill({status:200,body:''}));
  await page.goto(url);
  const r=await page.evaluate(()=>{
   sb=null;AUTH.ready=true;AUTH.user=null;ui.qsLater=true;state=defaults();logs=[];state.setup=null;state.onboarded=true;
   Object.assign(state.settings,{goals:['muscle'],days:[1,3,5],split:'fb3',sound:false});
   state.places=[{k:'gym',n:'Gym',eq:EQ_ALL}];state.curPlace='gym';newBlock();startWorkout(weekKeys()[0]);
   const d=state.draft;d.rampDone=99;ui.tab='workout';
   const slots=dSlots(),gs=fGroups(slots),first=gs[0],second=gs[1],last=gs[gs.length-1];
   const finish=g=>g.forEach(i=>d.sets[slots[i].pk].forEach(x=>{x.w='20';x.r='10';x.done=true;}));
   const expire=()=>{ui.timer.end=Date.now()-1;tick();};
   const out={};const realNeed=needFeel;
   const toasts=[];const realToast=toast;toast=t=>{toasts.push(t);realToast(t);};
   // 1. No question needed: moves on to the next exercise.
   needFeel=()=>false;finish(first);d.step={ph:'exdone',pk:slots[first[0]].pk};fRest(60,{label:'Recover',next:'x'});render();expire();
   out.next={ph:d.step.ph,pk:d.step.pk,want:slots[second[0]].pk,h1:document.querySelector('.ahead h1')?.textContent,wantName:EX[slots[second[0]].id].n,timer:ui.timer};
   // 2. A weight question still unanswered: stays on the rest screen.
   needFeel=()=>true;d.step={ph:'exdone',pk:slots[first[0]].pk};fRest(60,{label:'Recover',next:'x'});render();expire();out.pending=d.step.ph;
   // 2b. Once answered, the next run-out moves on.
   first.forEach(i=>{d.feel=d.feel||{};d.feel[slots[i].pk]='good';});fRest(60,{label:'Recover',next:'x'});expire();out.answered=d.step.ph;
   needFeel=()=>false;
   // 4. App closed during the rest and reopened after it ran out.
   d.step={ph:'exdone',pk:slots[first[0]].pk};fRest(60,{label:'Recover',next:'x'});d.step.tEnd=Date.now()-5000;ui.timer=null;clearInterval(timerInt);fRestoreTimer();out.restored={ph:d.step.ph,pk:d.step.pk,want:slots[second[0]].pk};
   // 5. Between-set rest still behaves as before.
   d.step={ph:'rest',pk:slots[second[0]].pk};fRest(60,{label:'Rest'});expire();out.setRest=d.step.ph;
   // 6. Tapping Start still works.
   d.step={ph:'exdone',pk:slots[first[0]].pk};fRest(60,{label:'Recover',next:'x'});render();document.querySelector('[data-action="fnext"]').click();out.tap={ph:d.step.ph,pk:d.step.pk,want:slots[second[0]].pk,timer:ui.timer};
   // 3. Last exercise goes to the cool-down.
   gs.forEach(finish);d.step={ph:'exdone',pk:slots[last[0]].pk};fRest(60,{label:'Recover',next:'x'});expire();out.cool=d.step.ph;
   // 7. Cool-down that opens with foam rolling: jumps there but waits for Start.
   const orig=sessionExtras;sessionExtras=(...a)=>({...orig(...a),finisher:null,cool:[{k:'r0',t:'Foam roll quads',d:'30 s'}]});d._x=null;delete d.guide;
   const rollReal=rollOf;rollOf=it=>it&&it.k==='r0'?{tool:'foam'}:rollReal(it);segsForReal=segsFor;segsFor=it=>it&&it.k==='r0'?{timer:true,segs:[{sec:30}]}:segsForReal(it);
   d.step={ph:'exdone',pk:slots[last[0]].pk};fRest(60,{label:'Recover',next:'x'});expire();render();render();
   out.roll={ph:d.step.ph,mode:d.guide?.mode,end:d.guide?.end,k:gItems('cool')[d.guide.i]?.k};
   gAdvance();out.rollStart=d.guide.mode;sessionExtras=orig;rollOf=rollReal;segsFor=segsForReal;
   // 8. Between sets, and a superset switching moves: no pop-up either.
   d.step={ph:'rest',pk:slots[second[0]].pk};fRest(60,{label:'Rest'});expire();
   out.toasts=toasts.slice();toast=realToast;
   needFeel=realNeed;clearInterval(timerInt);clearInterval(gInt);return out;
  });
  assert.equal(r.next.ph,'ex');assert.equal(r.next.pk,r.next.want);assert.equal(r.next.h1,r.next.wantName);assert.equal(r.next.timer,null);
  assert.equal(r.pending,'exdone');assert.equal(r.answered,'ex');assert.equal(r.cool,'cool');
  assert.equal(r.restored.ph,'ex');assert.equal(r.restored.pk,r.restored.want);assert.equal(r.setRest,'ex');
  assert.equal(r.tap.ph,'ex');assert.equal(r.tap.pk,r.tap.want);assert.equal(r.tap.timer,null);
  assert.equal(r.roll.ph,'cool');assert.equal(r.roll.k,'r0');assert.equal(r.roll.mode,'ready');assert.equal(r.roll.end,null);assert.equal(r.rollStart,'run');
  assert.deepEqual(r.toasts,[],'no pop-ups');
  assert.deepEqual(errors,[]);console.log(`PASS ${width}px: rest between exercises moves on by itself (next exercise, cool-down, reopened app); waits for an unanswered weight question; set rest and Start button unchanged; cool-down foam rolling waits for Start; no pop-ups`);
  await page.close();
 }}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
