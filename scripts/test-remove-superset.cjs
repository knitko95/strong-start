// Remove superset mid-workout: real frontend, synthetic workout, no backend.
// Usage: node scripts/build-dev.mjs && node scripts/test-remove-superset.cjs [chrome path]
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=path.join(root,'test-results');fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.join(root,'dist',req.url==='/'?'index.html':req.url.split('?')[0]);try{res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404);res.end();}});
async function seed(page,mid){await page.evaluate(mid=>{let z=7;Math.random=()=>((z=(z*16807)%2147483647)/2147483647);
  closeModal();sb=null;AUTH.ready=true;AUTH.user=null;ui.qsLater=true;ui.timer=null;
  state=defaults();logs=[];state.setup=null;state.onboarded=true;state.settings.goals=['muscle'];state.settings.level='regular';state.settings.days=[1,3,5];state.settings.split='fb3';state.settings.mins=30;state.settings.sound=false;state.settings.color='green';
  state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';
  let key,found=false;for(let i=0;i<200&&!found;i++){newBlock();for(const k of weekKeys())if(fGroups(sessionSlots(k)).some(g=>g.length===2)){key=k;found=true;break;}}
  startWorkout(key);const d=state.draft,slots=dSlots();d.rampDone=99;ui.tab='workout';
  const [a,b]=fGroups(slots).find(g=>g.length===2).map(i=>slots[i]);window.MOCKP={a:a.pk,b:b.pk};
  d.step={ph:'ex',pk:a.pk};
  if(mid){d.pairSeen={[a.pk+'|'+b.pk]:true};d.sets[a.pk][0]={w:'60',r:'12',done:true};d.step={ph:'ex',pk:b.pk};}
  render();},mid);}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}/`;
const browser=await chromium.launch({executablePath:process.argv[2]||process.env.CHROME_PATH||undefined});
for(const [w,h] of [[390,844],[320,568]]){
const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:2});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.fulfill({status:200,body:''}));
await page.goto(url);await page.waitForTimeout(800);
// From the superset intro
await seed(page,false);await page.getByText('Two moves, then rest.').waitFor();
if(w===390)await page.screenshot({path:out+'/u1-intro.png'});
await page.getByRole('button',{name:'Remove superset'}).click();
assert.equal(await page.getByText('Two moves, then rest.').count(),0);
const label=await page.evaluate(()=>document.querySelector('.focus').textContent);assert.ok(!/Superset \d+[AB]/.test(label),'still labelled superset');
assert.equal(await page.evaluate(()=>dSlots().filter(s=>[MOCKP.a,MOCKP.b].includes(s.pk)).every(s=>!(s.cfg.ssLen>1))),true);
if(w===390)await page.screenshot({path:out+'/u2-after.png'});
// Mid-pair from the menu: logged set kept
await seed(page,true);await page.locator('#app [data-action="fmore"]').first().click();
if(w===390)await page.screenshot({path:out+'/u3-menu.png'});
await page.getByRole('button',{name:/Remove superset/}).click();
assert.equal(await page.evaluate(()=>state.draft.sets[MOCKP.a][0].done),true);
assert.equal(await page.evaluate(()=>state.draft.step.pk===MOCKP.b&&dSlots().every(s=>!(s.cfg.ssLen>1)||![MOCKP.a,MOCKP.b].includes(s.pk))),true);
assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
assert.deepEqual(errors,[]);console.log('PASS',w);await page.close();}
await browser.close();server.close();})().catch(e=>{console.error(e);process.exit(1);});
