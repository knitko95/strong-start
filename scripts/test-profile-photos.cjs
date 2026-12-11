// Profile photos: real frontend, synthetic sessions/RPCs (no network). Permissions are tested in SQL on the dev database.
// Usage: node scripts/build-dev.mjs && node scripts/test-profile-photos.cjs [chrome path]
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{try{const p=new URL(req.url,'http://localhost').pathname;const f=path.join(root,'dist',p==='/'?'index.html':p);res.setHeader('Content-Type',f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.svg')?'image/svg+xml':f.endsWith('.png')?'image/png':'text/plain');res.end(fs.readFileSync(f));}catch{res.writeHead(404);res.end();}});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({executablePath:process.argv[2]||process.env.CHROME_PATH||undefined,headless:true});
try{for(const width of [390,320]){
  const page=await browser.newPage({viewport:{width,height:844}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',r=>new URL(r.request().url()).origin===url?r.continue():r.fulfill({status:200,body:''}));
  await page.goto(url);await page.waitForLoadState('networkidle');await page.waitForTimeout(800);
  // A synthetic 400 x 300 PNG drawn in the page.
  const png=Buffer.from((await page.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=300;const g=c.getContext('2d');g.fillStyle='#c46';g.fillRect(0,0,400,300);g.fillStyle='#246';g.fillRect(150,100,100,100);return c.toDataURL('image/png');})).split(',')[1],'base64');
  // Member without a photo who was never asked.
  await page.evaluate(()=>{
    state=defaults();state.setup=null;state.onboarded=true;state.settings.name='Synthetic member';state.settings.goals=['muscle'];state.settings.days=[1,4];state.settings.split='ul2';state.settings.comfort='machines';state.settings.tstyle='machines';state.settings.cardio={style:'walk',jog:'none',after:0};state.settings.rest={kind:'none',days:[],asked:1};state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';logs=[];newBlock();state.tips={};ui.qsLater=true;
    AUTH.user={id:'member',email:'member@example.invalid'};AUTH.coach=false;AUTH.access='ok';AUTH.ready=true;CLOUD.ok=true;clearTimeout(CLOUD.t);SYNC={owner:'member',base:null,conflict:null,recovery:null};
    window.db={profiles:{member:{photo:null,photo_asked_at:null},coach:{photo:null,photo_asked_at:null}},updates:[],photoCalls:[]};
    const thread={member_name:'Synthetic member',coach_name:'Synthetic coach',messages:[{id:'1',sender_id:'member',message:'Hello coach',created_at:'2026-12-09T10:00:00Z',kind:'message',read_at:null,resolved_at:null}],has_more:false,through:'1',needs_reply:true};
    const people=[{id:'member',name:'Synthetic member',email:'member@example.invalid',last_workout:null,workouts_7d:2,workouts_28d:5,workouts_total:9,pending_update:false,disabled_at:null,staff:false}];
    const from=table=>{if(table==='app_state')return {select(){return this;},eq(){return this;},maybeSingle:async()=>({data:{settings:{age:'34',gender:'f',bw:150,units:'lb',level:'back',goals:['muscle'],focus:['glutes'],days:[1,3,5],mins:45,pain:['knees']}},error:null})};const q={_f:{},select(){return q;},eq(k,v){q._f[k]=v;return q;},maybeSingle:async()=>({data:{...db.profiles[q._f.id]},error:null}),update(fields){q._u=fields;return q;},then(res,rej){db.updates.push({id:q._f.id,...q._u});Object.assign(db.profiles[q._f.id],q._u);return Promise.resolve({error:null}).then(res,rej);}};return q;};
    sb={from,rpc:async(name,p)=>{
      if(name==='profile_photos'){db.photoCalls.push(p.p_ids);return {data:p.p_ids.filter(id=>db.profiles[id]&&db.profiles[id].photo).map(id=>({id,photo:db.profiles[id].photo}))};}
      if(name==='coach_people')return {data:people};
      if(name==='coach_messaging'){const coach=AUTH.user.id==='coach';
        if(p.p_action==='summary')return {data:{coach:coach?null:{id:'coach',name:'Synthetic coach',unread:0,through:'0'},inbox:coach?[{member_id:'member',name:'Synthetic member',last_at:'2026-12-09T10:00:00Z',preview:'Hello coach',unread:1,needs_reply:true}]:[]}};
        if(p.p_action==='read'||p.p_action==='peek')return {data:JSON.parse(JSON.stringify(thread))};return {data:{ok:true}};}
      return {data:false};},auth:{signOut:async()=>({error:null})},channel:()=>({on(){return this;},subscribe(){return this;}}),removeChannel:async()=>{}};
    cmReset('member');ui.tab='today';persistLocal();render();photoMine('member');
  });
  // 1. The one-time pop-up appears; Not now records that it was asked.
  await page.getByRole('heading',{name:'Add a profile photo'}).waitFor({timeout:5000});
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});await page.screenshot({path:path.join(root,`test-results/profile-photos-ask-${width}.png`)});
  await page.waitForFunction(()=>db.profiles.member.photo_asked_at);await page.locator('#modal .sheet').getByRole('button',{name:'Close'}).first().click().catch(async()=>page.keyboard.press('Escape'));
  await page.waitForFunction(()=>!document.querySelector('#modal .sheet'));
  await page.waitForFunction(()=>db.profiles.member.photo_asked_at);assert.equal(await page.evaluate(()=>db.profiles.member.photo),null);
  await page.evaluate(()=>{render();});await page.waitForTimeout(1500);assert.equal(await page.getByRole('heading',{name:'Add a profile photo'}).count(),0,'asked again');
  // Next sign-in after Not now: no pop-up.
  await page.evaluate(()=>photoMine('member'));await page.waitForTimeout(1500);assert.equal(await page.getByRole('heading',{name:'Add a profile photo'}).count(),0);
  // 2. Not during a workout: reset as never asked, start a workout, then sign in again.
  await page.evaluate(()=>{db.profiles.member.photo_asked_at=null;startWorkout(weekKeys()[0]);ui.tab='workout';render();photoMine('member');});
  await page.waitForTimeout(1600);assert.equal(await page.getByRole('heading',{name:'Add a profile photo'}).count(),0,'asked during workout');
  await page.evaluate(()=>{state.draft=null;ui.tab='today';closeModal();render();});
  await page.getByRole('heading',{name:'Add a profile photo'}).waitFor({timeout:5000});
  // 3. Choose a photo: shrunk to a square JPEG and saved.
  const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Choose photo'}).click();
  await (await chooser).setFiles({name:'me.png',mimeType:'image/png',buffer:png});
  await page.waitForFunction(()=>db.profiles.member.photo);
  const saved=await page.evaluate(()=>db.profiles.member.photo);assert.ok(saved.startsWith('data:image/jpeg;base64,')&&saved.length<120000);
  const dims=await page.evaluate(src=>new Promise(r=>{const i=new Image();i.onload=()=>r([i.naturalWidth,i.naturalHeight]);i.src=src;}),saved);assert.deepEqual(dims,[256,256]);
  assert.equal(await page.getByRole('dialog').count(),0);
  // 3b. Setup's first step offers the photo too (and the one-time pop-up stays away during setup).
  await page.evaluate(()=>{window._saved=state;state=JSON.parse(JSON.stringify(state));state.setup={step:'about',a:{quickSetup:true,units:'lb',color:'blush',goals:[],places:[],days:[1,3,5],mins:45,pain:[]}};ui.tab='today';render();});
  await page.locator('#su-name').fill('Typed name');
  await page.screenshot({path:path.join(root,`test-results/profile-photos-setup-${width}.png`)});
  await page.locator('#app [data-action="photoopen"]').click();await page.getByRole('button',{name:'Done'}).click();
  assert.equal(await page.locator('#su-name').inputValue(),'Typed name');assert.equal(await page.locator('#app [data-photo-id="member"] img').count(),1);
  await page.evaluate(()=>{state=window._saved;render();});
  // 4. Settings › Your profile shows it, with Change and Remove.
  await page.evaluate(()=>{ui.tab='settings';ui.settingsPage='profile';render();});
  assert.equal(await page.locator('#app [data-photo-id="member"] img').count(),1);
  await page.screenshot({path:path.join(root,`test-results/profile-photos-settings-${width}.png`)});
  await page.getByRole('button',{name:'Change'}).click();await page.getByRole('button',{name:'Remove photo'}).click();
  await page.waitForFunction(()=>db.profiles.member.photo===null);assert.equal(await page.locator('#app [data-photo-id="member"] img').count(),0);
  await page.getByRole('button',{name:'Add photo'}).waitFor();
  // 5. Member sees their coach's photo on the Your coach card.
  await page.evaluate(async()=>{db.profiles.coach.photo=db.profiles.member.photo||'data:image/jpeg;base64,'+btoa('x');ui.settingsPage=null;ui.settingsGroup=null;await cmRefresh();render();});
  await page.waitForFunction(()=>document.querySelector('#app .cm-card [data-photo-id="coach"] img'));
  // 6. Coach: open the conversation, tap the member's name/photo, see their profile, go back.
  await page.evaluate(async()=>{db.profiles.member.photo='data:image/jpeg;base64,'+btoa('member');cmReset('coach');AUTH.user={id:'coach',email:'coach@example.invalid'};AUTH.coach=true;db.profiles.coach.photo_asked_at='x';photoMine('coach');ui.tab='inbox';ui.cmInbox=true;await cmRefresh();render();});
  await page.waitForFunction(()=>document.querySelector('.cm-person [data-photo-id="member"] img'));
  await page.locator('.cm-person').click();await page.waitForFunction(()=>CM.thread&&!CM.thread.loading);
  await page.locator('#cm-text').fill('Draft kept');
  await page.getByRole('button',{name:'See Synthetic member’s profile'}).click();
  await page.getByText('9 total',{exact:false}).waitFor();
  await page.getByText('Getting back into it').waitFor();await page.getByText('Knees').waitFor();await page.getByText('3 a week · 45 min').waitFor();assert.equal(await page.locator('.photo-lg img').count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});await page.screenshot({path:path.join(root,`test-results/profile-photos-coach-${width}.png`)});
  await page.getByRole('button',{name:'‹ Messages'}).click();await page.locator('#cm-text').waitFor();assert.equal(await page.locator('#cm-text').inputValue(),'Draft kept');
  await page.getByRole('button',{name:'See Synthetic member’s profile'}).click();await page.getByRole('button',{name:'Check-in'}).waitFor();
  await page.getByRole('button',{name:'Close'}).click();assert.equal(await page.evaluate(()=>CM.thread),null);
  // Members don't get a profile button for their coach.
  await page.evaluate(async()=>{cmReset('member');AUTH.user={id:'member',email:'member@example.invalid'};AUTH.coach=false;await cmRefresh();cmOpen();});
  await page.waitForFunction(()=>CM.thread&&!CM.thread.loading);assert.equal(await page.locator('[data-action="cmprofile"]').count(),0);
  assert.deepEqual(errors,[],errors.join('\n'));
  console.log(`PASS profile photos at ${width}px`);await page.close();
}}finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
