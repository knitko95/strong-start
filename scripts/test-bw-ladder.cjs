// Body-weight rep ladder (owner decision Dec 11, 2026): real frontend logic, synthetic state, no backend.
// Usage: node scripts/build-dev.mjs && node scripts/test-bw-ladder.cjs [chrome path]
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'test-results');fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.join(root,'dist',req.url==='/'?'index.html':req.url.split('?')[0]);try{res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404);res.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch({executablePath:process.argv[2]||process.env.CHROME_PATH||undefined});const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1')?r.continue():r.fulfill({status:200,body:''}));
await p.goto(`http://127.0.0.1:${server.address().port}/`);await p.waitForTimeout(800);
const R=await p.evaluate(()=>{const res={};
 closeModal();sb=null;AUTH.ready=true;AUTH.user=null;ui.qsLater=true;state=defaults();logs=[];state.setup=null;state.onboarded=true;state.settings.goals=['muscle'];state.settings.days=[1,3,5];state.settings.split='fb3';state.settings.rest={kind:'none',days:[],asked:1};
 state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';
 // Migration: old push step 8 (regular, 3 × 6 then weight) becomes the push-up step at 6 reps, not graduated.
 const old=migrate({v:6,settings:{},moves:{push:{step:8,hits:1,auto:true,v:2},pull:{step:7,auto:true,prev:6},dip:{step:2,auto:true}}});
 res.mig=[old.moves.push.step,old.moves.push.reps,!!old.moves.push.grad,old.moves.pull.step,old.moves.pull.reps,old.moves.pull.prev,old.moves.dip.step];
 state.moves={push:{step:6,rs:6,reps:6,auto:true,v:3}};newBlock();
 const run=(r,feel)=>{const s=bwSlot('push');const d={feel:{[s.pk]:feel||null},sets:{[s.pk]:[0,1,2].map(()=>({r:String(r),done:true}))}};const sl={...s,cfg:{...s.cfg,mv:'push'}};return bwAfterWorkout([sl],d)[0];};
 res.cfg=[bwSlot('push').cfg.lo,bwSlot('push').cfg.hi,bwSlot('push').cfg.sets];
 // No added weight on a step, even if it felt easy or old data had a weight
 state.ex['push-up']={w:5};const ps=bwSlot('push');res.w0=[target(ps).w];applyProgression(ps,[0,1,2].map(()=>({w:'0',r:'6',done:true})),'easy');res.w0.push(state.ex['push-up'].w,target(ps).w);
 res.miss=run(5);res.afterMiss=mvReps('push');
 res.hardUp=run(6,'hard');res.afterHard=mvReps('push');
 // Beating the target in every set: next target starts from the lowest set done (owner, Dec 14 2026)
 state.moves={push:{step:6,rs:6,reps:2,auto:true,v:3}};const beat=run(5);res.beat=[beat.did,beat.to,mvReps('push')];
 state.moves={push:{step:6,rs:6,reps:2,auto:true,v:3}};const over=run(14);res.over=[over.to,state.moves.push.hits];
 state.moves={push:{step:6,rs:6,reps:6,auto:true,v:3}};
 const steps=[];for(let i=0;i<20&&!mvReady('push');i++){const n=run(mvReps('push'),i===7?'hard':'good');steps.push(n.up?'+'+n.to:n.ready?'ready':n.hard?'hard':n.hit?'hit'+n.hits:'miss');}
 res.steps=steps;res.stillStep=[bwCur('push'),mvGrad('push')];
 // Not yet: asked again after the next workout at the goal
 mvAction('mvnotyet',{dataset:{k:'push'},closest:()=>null});res.notyet=[mvReady('push'),state.moves.push.hits];const again=run(12,'good');res.again=!!again.ready;
 mvAction('mvup',{dataset:{k:'push'},closest:()=>null});res.gradCfg=[mvGrad('push'),bwSlot('push').cfg.custom];
 // Moving up a step starts low and needs goal twice
 state.moves={push:{step:4,rs:4,reps:12,auto:true,v:3}};const a=run(12),c=run(12);res.move=[a.hit&&a.hits,!!c.ready,bwCur('push')];mvAction('mvup',{dataset:{k:'push'},closest:()=>null});res.move.push(bwCur('push'),mvReps('push'),mvNeed('push',5));
 // Levels
 res.lvl=[JSON.stringify(mvFromLevel('push','6.6')),JSON.stringify(mvFromLevel('pull','6.g')),JSON.stringify(mvFromLevel('dip','u'))];
 // Holds use seconds
 state.moves={dip:{step:1,auto:true,v:3}};res.hold=[mvReps('dip'),mvGoalTxt('dip',1)];
 return res;});
console.log(JSON.stringify(R));
assert.deepEqual(R.mig.map(x=>x??null),[6,6,false,6,5,null,2]);
assert.deepEqual(R.cfg,[6,6,3]);assert.deepEqual(R.w0,[0,0,0]);assert.equal(R.miss.hit,false);assert.equal(R.afterMiss,6);
assert.deepEqual(R.beat,[5,5,5]);assert.deepEqual(R.over,[12,1]);assert.equal(R.hardUp.hard,true);assert.equal(R.afterHard,6);
assert.deepEqual(R.steps,['+7','+8','+9','+10','+11','+12','hit1','hard','hit1','hit2','ready']);assert.deepEqual(R.stillStep,[6,false]);
assert.deepEqual(R.notyet,[false,2]);assert.equal(R.again,true);assert.deepEqual(R.gradCfg,[true,undefined]);
assert.deepEqual(R.move,[1,true,4,5,2,3]);
assert.deepEqual(R.hold,[10,'3 × 30 sec']);
// The steps sheet and summary cards render
await p.evaluate(()=>{state.moves={push:{step:3,rs:3,reps:6,auto:true,prev:2,movedAt:new Date().toISOString(),v:3}};ui.tab='today';render();});await p.waitForTimeout(1500);
await p.evaluate(()=>{closeModal();document.querySelector('#app').innerHTML='<section class="stack" style="padding:16px;gap:12px">'+bwRecap([{k:'push',ready:true,step:3},{k:'push',moved:true,from:2,to:3},{k:'push',up:true,from:6,to:8,step:3,real:18,easy:0,sets:[6,6,6]}])+'</section>';});
await p.screenshot({path:out+'/bw-recap.png'});
await p.locator('[data-action="mvhow"]').first().click();await p.getByText('When you move up').waitFor();await p.screenshot({path:out+'/bw-sheet.png'});
assert.ok(await p.getByText('Go back to counter push-ups').count());
await p.evaluate(()=>{closeModal();ui.tab='move';ui.mvKey='push';ui.mvFrom='plan';render();});await p.getByText('Target per set · 6 reps').waitFor();await p.screenshot({path:out+'/bw-page.png',fullPage:true});
assert.deepEqual(errors,[]);console.log('PASS body-weight ladder');await b.close();server.close();})().catch(e=>{console.error(e);process.exit(1);});
