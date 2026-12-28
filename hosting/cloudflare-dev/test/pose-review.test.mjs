import {env} from 'cloudflare:workers';
import {beforeAll,beforeEach,afterAll,describe,it,expect} from 'vitest';
import {setupNetwork} from '@msw/cloudflare';
import {http,HttpResponse} from 'msw';
import schema from '../../pose-review-schema.sql?raw';
import {poseFetch} from '../../pose-review-worker.mjs';
import {HostedPoseStore} from '../../pose-review-store.mjs';
import {sha,fingerprint} from '../../../scripts/lib/pose-review-core.mjs';
import {PROJECTS} from '../../feedback-core.mjs';

const network=setupNetwork(),origin='https://pose.test',owner='00000000-0000-4000-8000-000000000001';
const base={...env,FEEDBACK_ENVIRONMENT:'development'};
const token='pose_'+'b'.repeat(64),session='c'.repeat(64),csrf='d'.repeat(64);
let user;
const call=(action,input,role='owner',extra={})=>poseFetch(new Request(origin+'/api/pose-review/'+action,{method:input===undefined?'GET':'POST',headers:{...(role==='owner'?{Cookie:'__Host-pose-review='+session,Origin:origin,'X-Pose-Review-Token':csrf}:{Authorization:'Bearer '+token}),...(input!==undefined?{'Content-Type':'application/json'}:{}),...extra},...(input!==undefined?{body:JSON.stringify(input)}:{})}),base);
const record=()=>({id:'barbell-back-squat',name:'Barbell Back Squat',revision:0,versions:[],approvedVersionId:null,developmentVersionId:null,productionVersionId:null,review:{versionId:null,status:'unreviewed',note:'',updatedAt:new Date().toISOString()},assignment:null,history:[]});
beforeAll(()=>network.enable());afterAll(()=>network.disable());
beforeEach(async()=>{
 await env.POSE_DB.exec(schema.replace(/\n/g,' '));
 await env.POSE_DB.batch(['pose_records','pose_revisions','pose_files','pose_sessions','pose_agents','pose_settings'].map(t=>env.POSE_DB.prepare('DELETE FROM '+t)));
 await env.POSE_DB.prepare('INSERT INTO pose_settings VALUES(?,?)').bind('owner-emails','owner@example.invalid').run();
 await env.POSE_DB.prepare('INSERT INTO pose_sessions VALUES(?,?,?,?)').bind(sha(session),'owner:'+owner,csrf,Date.now()+3600000).run();
 await env.POSE_DB.prepare('INSERT INTO pose_agents VALUES(?,?,?,?)').bind(sha(token),'generator-1',Date.now(),Date.now()+3600000).run();
 user={id:owner,email_confirmed_at:new Date().toISOString(),is_anonymous:false,identities:[{user_id:owner,provider:'google',identity_data:{email:'owner@example.invalid',email_verified:true}}]};
 network.use(http.get(PROJECTS.development.url+'/auth/v1/user',()=>HttpResponse.json(user)),http.all('*',()=>HttpResponse.error()));
});
describe('private hosted exercise workspace',()=>{
 it('serves only current eligible exercise frames to approved dev accounts, without changing review state',async()=>{
  const store=new HostedPoseStore(base),id='45-degree-leg-press',image=Buffer.from('synthetic');
  const fp=fingerprint([{sha256:sha(image)}]),version='v-'+fp.slice(0,16);
  async function seed(key){
   const url='/workspace/'+key+'/versions/'+version+'/frame-0.webp';
   await store.upload(url,image,'image/webp');
   const candidate={id:version,fingerprint:fp,frames:[{url,sha256:sha(image),width:8,height:8}],constraints:['private'],references:[],audit:{status:'not-recorded',findings:[],checks:[]}};
   await store.migrate({...record(),id:key,versions:[candidate],review:{...record().review,versionId:version,note:'private'}});
  }
  for(const key of [id,'athlete-reference-sheet','unknown-move'])await seed(key);
  const url='previews?id='+id+'&version='+version+'&frame=0';
  const read=(path='previews')=>call(path,undefined,'agent',{Authorization:'Bearer synthetic.dev.session'});
  expect((await call('previews')).status).toBe(401);
  expect((await call(url)).status).toBe(401);
  expect((await call('previews',{})).status).toBe(405);
  let status='blocked';
  network.use(http.post(PROJECTS.development.url+'/rest/v1/rpc/account_status',()=>HttpResponse.json(status)));
  expect((await read()).status).toBe(403);
  expect((await read(url)).status).toBe(403);
  status='ok';
  const list=await read();
  expect(list.headers.get('Cache-Control')).toBe('no-store');
  expect(await list.json()).toEqual({[id]:{name:'45-Degree Leg Press',pending:true,version,playback:'still',preview:{frame:0},frames:[{width:8,height:8}]}});
  const result=await read(url);
  expect(result.headers.get('Cache-Control')).toBe('no-store');
  expect(Buffer.from(await result.arrayBuffer())).toEqual(image);
  for(const bad of [url.replace(id,'athlete-reference-sheet'),url.replace(version,'stale'),url+'1'])expect((await read(bad)).ok).toBe(false);
  expect((await store.get(id)).revision).toBe(0);
  await store.mutate(id,0,'test',r=>store.decision(r,{versionId:version,fingerprint:fp,status:'approved',note:''}));
  expect((await (await read()).json())[id].pending).toBe(false);
  await store.mutate(id,1,'test',r=>{r.versions[0].audit.status='needs-changes';});
  expect((await read(url)).status).toBe(404);
  await store.mutate(id,2,'test',r=>{r.versions[0].audit.status='passed';r.review.status='needs-changes';});
  expect(await (await read()).json()).toEqual({});
  expect((await read(url)).status).toBe(404);
 });
 it('authenticates summary and cursor requests and preserves every review across pages',async()=>{
  const ids=Array.from({length:35},(_,i)=>'test-'+String(i).padStart(2,'0'));
  await env.POSE_DB.batch(ids.map(id=>env.POSE_DB.prepare('INSERT INTO pose_records VALUES(?,0,?)').bind(id,JSON.stringify({...record(),id}))));
  for(const action of ['state?summary=1','state?after=','files?after=']){
   expect((await poseFetch(new Request(origin+'/api/pose-review/'+action),base)).status).toBe(401);
  }
  const summary=await (await call('state?summary=1',undefined,'agent')).json();
  expect(summary.records).toBe(35);expect(summary.exercises).toBeUndefined();expect(summary.worker).toBe('generator-1');
  expect((await call('state?after=../invalid')).status).toBe(400);
  expect((await call('files?after=../invalid')).status).toBe(400);
  const first=await (await call('state?after=')).json();
  expect(first.exercises).toHaveLength(32);expect(first.next).toBe(ids[31]);
  const last=await (await call('state?after='+first.next)).json();
  expect(last.next).toBeNull();expect(last.token).toBe(first.token);
  const original=await (await call('state')).json();
  expect([...first.exercises,...last.exercises]).toEqual(original.exercises);
  expect(original.exercises.map(r=>r.id)).toEqual(ids);
  await env.POSE_DB.prepare('UPDATE pose_records SET record=? WHERE id=?').bind('{}',ids.at(-1)).run();
  expect((await call('state?after='+first.next)).ok).toBe(false);
 });
 it('resumes private file listings after the exact last path',async()=>{
  const store=new HostedPoseStore(base);
  for(const path of ['/archive/first.txt','/archive/second.txt'])await store.upload(path,Buffer.from(path),'text/plain');
  const all=await (await call('files?after=',undefined,'agent')).json();
  expect(all.files).toHaveLength(2);expect(all.next).toBeNull();
  const rest=await (await call('files?after='+encodeURIComponent(all.files[0].path),undefined,'agent')).json();
  expect(rest.files).toEqual(all.files.slice(1));expect(rest.next).toBeNull();
 });
 it('requires auth for records, file listings and private images',async()=>{for(const p of ['/api/pose-review/state','/api/pose-review/files','/workspace/private/frame.png'])expect((await poseFetch(new Request(origin+p),base)).status).toBe(401);});
 it('verifies the authorized Google identity, ignores editable metadata and rejects anonymous/unverified users',async()=>{
  const login=()=>call('login',{accessToken:'synthetic-token'});
  expect((await login()).status).toBe(200);user.identities[0].identity_data.email='other@example.invalid';user.user_metadata={email:'owner@example.invalid',email_verified:true};expect((await login()).status).toBe(403);
  user.identities[0].identity_data.email='owner@example.invalid';user.identities[0].identity_data.email_verified=false;expect((await login()).status).toBe(403);user.identities[0].identity_data.email_verified=true;user.is_anonymous=true;expect((await login()).status).toBe(403);
 });
 it('uses secure HttpOnly cookies and rejects cross-origin or missing CSRF writes',async()=>{
  const response=await call('login',{accessToken:'synthetic-token'});expect(response.headers.get('Set-Cookie')).toContain('HttpOnly; Secure; SameSite=Strict');
  expect((await call('agent-create',{worker:'other'},'owner',{'X-Pose-Review-Token':'wrong'})).status).toBe(403);expect((await call('agent-create',{worker:'other'},'owner',{Origin:'https://evil.test'})).status).toBe(403);
 });
 it('agents can claim but cannot make decisions, manage credentials, import or impersonate workers',async()=>{
  expect((await call('claim',{id:'barbell-back-squat',expectedRevision:0,batch:'synthetic'},'agent')).status).toBe(200);
  const state=await (await call('state',undefined,'agent')).json();expect(state.exercises[0].assignment.worker).toBe('generator-1');
  for(const action of ['decision','agent-create','migrate','reference-images'])expect((await call(action,{},'agent')).status).toBe(403);
  expect((await call('release',{id:'barbell-back-squat',expectedRevision:1,worker:'someone-else'},'owner')).status).toBe(403);
  expect((await call('claim',{id:'barbell-back-squat',expectedRevision:1,batch:'x'},'agent',{Origin:origin})).status).toBe(403);
 });
 it('rejects simultaneous stale claims and preserves prior records in transactional history',async()=>{
  const store=new HostedPoseStore(base);await store.migrate(record());
  const results=await Promise.allSettled([store.claim({id:'barbell-back-squat',expectedRevision:0,batch:'a'},'one',{}),store.claim({id:'barbell-back-squat',expectedRevision:0,batch:'b'},'two',{})]);expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);expect((await store.get('barbell-back-squat')).revision).toBe(1);expect((await env.POSE_DB.prepare('SELECT * FROM pose_revisions').all()).results).toHaveLength(1);
 });
 it('stores immutable R2 bytes and verifies hashes on read and registration',async()=>{
  const store=new HostedPoseStore(base);const p='/archive/'+sha('original')+'/source.txt';await store.upload(p,Buffer.from('original'),'text/plain');expect((await store.bytes(p)).bytes.toString()).toBe('original');await expect(store.upload(p,Buffer.from('replacement'),'text/plain')).rejects.toThrow('immutable');
  const r=record();r.versions=[{id:'v-'+fingerprint([{sha256:sha('a')},{sha256:sha('b')}]).slice(0,16),fingerprint:fingerprint([{sha256:sha('a')},{sha256:sha('b')}]),frames:[0,1].map(i=>({url:'/exercise-guides/poses/assets/test.'+'a'.repeat(12)+'.webp',sha256:sha(i?'b':'a'),width:8,height:8})),constraints:[],references:[],audit:{status:'not-recorded',findings:[],checks:[]}}];r.review.versionId=r.versions[0].id;await expect(store.migrate(r)).rejects.toThrow('Upload all exact pose assets');
 });
 it('keeps fresh credentials distinct and avoids overwriting an existing agent',async()=>{
  const worker='another-reviewer';
  const response=await call('agent-create',{worker});
  expect(response.status).toBe(200);
  const issued=await response.json();
  expect(issued.expires).toBeGreaterThan(Date.now()+29*86400000);
  expect((await call('agent-create',{worker})).status).toBe(409);
  const state=await (await call('state',undefined,'agent',{Authorization:'Bearer '+issued.token})).json();
  expect(state.worker).toBe(worker);
  expect((await call('state',undefined,'agent')).status).toBe(200);
 });
 it('revokes and rotates scoped agent credentials immediately',async()=>{
  const worker='generator-1',created=(await (await call('agents')).json()).agents[0].created;
  expect((await call('agent-create',{worker})).status).toBe(409);
  expect((await call('agent-create',{worker,replaceCreated:created-1})).status).toBe(409);
  expect((await call('state',undefined,'agent')).status).toBe(200);
  expect((await call('agent-create',{worker,replaceCreated:created})).status).toBe(200);
  expect((await call('state',undefined,'agent')).status).toBe(401);
  expect((await call('agent-revoke',{worker:'generator-1'})).status).toBe(200);expect((await env.POSE_DB.prepare('SELECT * FROM pose_agents').all()).results).toHaveLength(0);
 });
 it('candidates preserve approval/history, bind independent audits and accept only exact owner decisions',async()=>{
  const store=new HostedPoseStore(base);await store.claim({id:'barbell-back-squat',expectedRevision:0,batch:'x'},'generator-1',{'barbell-back-squat':'Barbell Back Squat'});
  const make=n=>{const b=Buffer.alloc(32);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);b.writeUInt32BE(8,16);b.writeUInt32BE(8,20);b[31]=n;return b;};const pair=[make(1),make(2)],fp=fingerprint(pair.map(b=>({sha256:sha(b)}))),version='v-'+fp.slice(0,16),frames=[];
  for(let i=0;i<2;i++){const url='/workspace/barbell-back-squat/versions/'+version+'/frame-'+i+'.png';await store.upload(url,pair[i],'text/html');frames.push({url,sha256:sha(pair[i]),width:8,height:8});}
  const candidate=await store.candidate({id:'barbell-back-squat',expectedRevision:1,frames,brief:{constraints:['Synthetic'],references:[],generation:{prompt:'Synthetic test',sourceReview:[{document:'synthetic fixture'}]}}},'generator-1');expect(candidate.review.status).toBe('unreviewed');expect(candidate.approvedVersionId).toBeNull();expect((await store.file(frames[0].url)).mime).toBe('image/png');
  const audit={versionId:version,fingerprint:fp,reviewer:'generator-1',status:'not-recorded',findings:[],checks:[]};await expect(store.audit({id:candidate.id,expectedRevision:2,versionId:version,audit},'generator-1')).rejects.toThrow('Generator cannot');audit.reviewer='auditor-1';const audited=await store.audit({id:candidate.id,expectedRevision:2,versionId:version,audit},'auditor-1');expect(audited.revision).toBe(3);
  const decision={id:candidate.id,expectedRevision:3,versionId:version,fingerprint:fp,status:'approved',note:'Synthetic owner review'};expect((await call('decision',{...decision,fingerprint:'0'.repeat(64)})).status).toBe(409);expect((await call('decision',decision)).status).toBe(200);expect((await call('decision',decision)).status).toBe(409);const approved=await store.get(candidate.id);expect(approved.approvedVersionId).toBe(version);expect(approved.history.at(-1).actor).toBe('owner:'+owner);
 });
 it('migration is idempotent, cannot overwrite existing records, and is disabled after cutover',async()=>{
  await env.POSE_DB.prepare('INSERT INTO pose_settings VALUES(?,?)').bind('migration-token',sha(token)).run();const r=record();expect((await call('migrate',{record:r},'agent')).status).toBe(200);expect((await call('migrate',{record:r},'agent')).status).toBe(200);r.name='changed';expect((await call('migrate',{record:r},'agent')).status).toBe(409);await call('migration-complete',{},'agent');expect((await call('migrate',{record:r},'agent')).status).toBe(403);
 });
 it('registers four version-bound timed frames while preserving an approved pair',async()=>{
  const store=new HostedPoseStore(base),id='barbell-back-squat';
  await store.claim({id,expectedRevision:0,batch:'sequence'},'generator-1',{[id]:'Barbell Back Squat'});
  const make=n=>{const b=Buffer.alloc(32);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);b.writeUInt32BE(8,16);b.writeUInt32BE(8,20);b[31]=n;return b;};
  const brief={constraints:['Synthetic'],references:[],generation:{prompt:'Synthetic sequence',sourceReview:[{document:'synthetic'}]}};
  async function register(values,durations,revision){
   const items=values.map((n,i)=>({bytes:make(n),sha256:sha(make(n)),width:8,height:8,...(durations?{durationMs:durations[i]}:{})}));
   const version='v-'+fingerprint(items).slice(0,16),frames=[];
   for(let i=0;i<items.length;i++){const {bytes,...f}=items[i];f.url='/workspace/'+id+'/versions/'+version+'/frame-'+i+'.png';await store.upload(f.url,bytes,'image/png');frames.push(f);}
   return store.candidate({id,expectedRevision:revision,frames,brief},'generator-1');
  }
  let r=await register([1,2],null,1);const approved=r.versions[0];
  r=await store.mutate(id,r.revision,'owner:synthetic',r=>store.decision(r,{versionId:approved.id,fingerprint:approved.fingerprint,status:'approved',note:''}));
  r=await register([3,4,5,4],[900,650,900,650],r.revision);
  expect(r.versions).toHaveLength(2);expect(r.versions[0]).toEqual(approved);expect(r.approvedVersionId).toBe(approved.id);expect(r.review.status).toBe('unreviewed');
  const current=r.versions.at(-1);expect(current.frames.map(f=>f.durationMs)).toEqual([900,650,900,650]);expect(current.frames[1].sha256).toBe(current.frames[3].sha256);
  expect(fingerprint(current.frames)).not.toBe(fingerprint(current.frames.map(({durationMs,...f})=>f)));
  await expect(store.candidate({id,expectedRevision:r.revision,frames:Array(25).fill(current.frames[0]),brief},'generator-1')).rejects.toThrow('Supply 1 to 24');
  const invalid=current.frames.map(f=>({...f,durationMs:1}));await expect(store.candidate({id,expectedRevision:r.revision,frames:invalid,brief},'generator-1')).rejects.toThrow();
  expect((await store.get(id)).revision).toBe(r.revision);
 });

 it('returns the credential identity, supports the extended catalogue and refuses inherited names',async()=>{
  const state=await (await call('state',undefined,'agent')).json();
  expect(state.worker).toBe('generator-1');expect(state.expires).toBeGreaterThan(Date.now());
  expect((await call('claim',{id:'constructor',batch:'pilot',expectedRevision:0},'agent')).status).toBe(400);
  expect((await call('claim',{id:'towel-row-on-a-door',batch:'pilot',expectedRevision:0},'agent')).status).toBe(400);
  for(const id of ['prep-bird-dogs','rowing-machine','glute-bridge-march','side-step-outs']){
   expect((await call('claim',{id,batch:'pilot',expectedRevision:0},'agent')).status).toBe(200);
   expect((await call('claim',{id,batch:'pilot',expectedRevision:0},'agent')).status).toBe(409);
  }
 });
 it('resumes an incomplete upload and keeps earlier decisions after still, hold, longer sequence or tile corrections',async()=>{
  const store=new HostedPoseStore(base),id='rowing-machine',generator='generator-1';
  let r=await store.claim({id,expectedRevision:0,batch:'new-poses'},generator,{[id]:'Rowing machine'});
  const make=n=>{const b=Buffer.alloc(32);Buffer.from([137,80,78,71,13,10,26,10]).copy(b);b.writeUInt32BE(8,16);b.writeUInt32BE(8,20);b[31]=n;return b;};
  async function register(playback,frame,timingMs,interrupt=false){
   const brief={playback,preview:{frame},timingMs,generation:{prompt:'Synthetic sequence',sourceReview:['test']}};
   const raw=timingMs.map((_,i)=>({sha256:sha(make(i)),width:8,height:8}));
   const version='v-'+fingerprint(raw,brief).slice(0,16);
   const frames=raw.map((f,i)=>({...f,url:'/workspace/'+id+'/versions/'+version+'/frame-'+i+'.png'}));
   const input={id,expectedRevision:r.revision,frames,brief};
   for(let i=0;i<frames.length;i++){
    if(interrupt&&i===1){
     await expect(store.candidate(input,generator)).rejects.toThrow('File not registered');
     expect((await store.get(id)).revision).toBe(r.revision);
     await store.upload(frames[0].url,make(0),'image/png');
    }
    await store.upload(frames[i].url,make(i),'image/png');
   }
   r=await store.candidate(input,generator);
   expect(r.versions.at(-1).frames.map(f=>f.durationMs)).toEqual(timingMs);
   expect(r.versions.at(-1).playback).toBe(playback);
   expect(r.versions.at(-1).preview.frame).toBe(frame);
   expect(r.versions.at(-1).id).toBe(version);
   expect(r.versions.at(-1).audit.status).toBe('not-recorded');
   expect(r.review.status).toBe('unreviewed');
   await expect(store.candidate(input,generator)).rejects.toThrow('Record changed');
   await expect(store.candidate({...input,expectedRevision:r.revision},generator)).rejects.toThrow('already registered');
   return r.versions.at(-1);
  }
  const single=await register('still',0,[900]);
  const decide=async(v,status,note)=>{r=await store.mutate(id,r.revision,'owner:test',record=>store.decision(record,{versionId:v.id,fingerprint:v.fingerprint,status,note}));};
  await decide(single,'approved','Synthetic');
  const setup=await register('hold',1,[400,900],true);
  await decide(setup,'needs-changes','Show the recovery');
  const loop=await register('loop',0,[400,900]);
  expect(loop.id).not.toBe(setup.id);
  const timing=[400,500,320,300,250,400,400,500,400,500,300,600];
  const first=await register('loop',2,timing),next=await register('loop',3,timing);
  expect(first.id).not.toBe(next.id);
  const changed=await register('loop',3,timing.map((n,i)=>i===3?n+50:n));
  expect(changed.id).not.toBe(next.id);
  expect(r.approvedVersionId).toBe(single.id);expect(r.versions[0]).toEqual(single);
  expect(r.history.some(e=>e.note==='Show the recovery'&&e.versionId===setup.id)).toBe(true);
  const auditor='auditor-1';
  const checks=['variation','anatomy','grip','form','perspective','fixed-elements','transparency','readability'].map(id=>({id,label:id,result:'pass'}));
  const input={id,expectedRevision:r.revision,versionId:changed.id,audit:{status:'passed',reviewer:auditor,checks,findings:[],versionId:changed.id,fingerprint:changed.fingerprint}};
  await expect(store.audit(input,auditor)).rejects.toThrow('all checks');
  checks.push(...['athlete','motion','tile','source'].map(id=>({id,label:id,result:'pass'})));
  await expect(store.audit({...input,audit:{...input.audit,fingerprint:first.fingerprint}},auditor)).rejects.toThrow('Exact audit version');
  r=await store.audit(input,auditor);
  expect(r.versions.at(-1).audit.reviewer).toBe(auditor);
  expect(r.review.status).toBe('unreviewed');
  expect(r.approvedVersionId).toBe(single.id);
  expect(r.versions).toHaveLength(6);
 });

});
