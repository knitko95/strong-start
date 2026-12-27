import {sha,candidateVersion,maxFrames,validateSubmission,validId,assert,text,validateRecord,imageInfo} from '../scripts/lib/pose-review-core.mjs';

export const event=(type,versionId,note,status)=>({id:crypto.randomUUID(),at:new Date().toISOString(),type,versionId,note,...(status?{status}:{})});
const assetPath=p=>typeof p==='string'&&p.length<=1500&&!p.includes('..')&&!/[\x00-\x1f]/.test(p);
export class HostedPoseStore {
 constructor(env){this.db=env.POSE_DB;this.assets=env.POSE_FILES;}
 async list(){return (await this.db.prepare('SELECT record FROM pose_records ORDER BY id').all()).results.map(r=>validateRecord(JSON.parse(r.record)));}
 async page(after){
  assert(after===''||validId(after),'Invalid exercise cursor');
  const {results}=await this.db.prepare('SELECT id,record FROM pose_records WHERE id>? ORDER BY id LIMIT 33').bind(after).all();
  const exercises=results.slice(0,32).map(row=>{
   const record=validateRecord(JSON.parse(row.record));
   assert(record.id===row.id,'Exercise record mismatch',503);
   return record;
  });
  return {exercises,next:results.length>32?exercises.at(-1).id:null};
 }
 async filePage(after){
  assert(after===''||assetPath(after),'Invalid file cursor');
  const {results}=await this.db.prepare('SELECT path,digest,size,mime FROM pose_files WHERE path>? ORDER BY path LIMIT 1001').bind(after).all();
  const files=results.slice(0,1000);
  return {files,next:results.length>1000?files.at(-1).path:null};
 }
 async get(id){assert(validId(id),'Invalid exercise',400);const row=await this.db.prepare('SELECT record FROM pose_records WHERE id=?').bind(id).first();assert(row,'Unknown exercise',404);return validateRecord(JSON.parse(row.record));}
 async file(p){assert(assetPath(p),'Invalid path');return this.db.prepare('SELECT * FROM pose_files WHERE path=?').bind(p).first();}
 async upload(p,bytes,mime){mime=({'png':'image/png','webp':'image/webp','jpg':'image/jpeg','jpeg':'image/jpeg','json':'application/json','md':'text/plain','txt':'text/plain'})[p.split('.').at(-1)?.toLowerCase()]||'application/octet-stream';assert(assetPath(p)&&bytes.length<=25_000_000,'File too large or invalid');const digest=sha(bytes),old=await this.file(p);assert(!old||old.digest===digest,'Files are immutable; use a new version/path',409);if(old)return old;
  await this.assets.put(digest,bytes,{onlyIf:{etagDoesNotMatch:'*'},sha256:digest}); // Immutable content-addressed private R2 object.
  const row=await this.db.prepare('INSERT INTO pose_files(path,digest,size,mime) VALUES(?,?,?,?) ON CONFLICT(path) DO NOTHING RETURNING *').bind(p,digest,bytes.length,mime).first();
  const current=row||await this.file(p);assert(current.digest===digest,'Another upload registered different bytes',409);return current;
 }
 async bytes(p){const row=await this.file(p);assert(row,'File not registered',404);const object=await this.assets.get(row.digest);assert(object,'File unavailable',503);const bytes=Buffer.from(await object.arrayBuffer());assert(sha(bytes)===row.digest,'File integrity check failed',503);return {row,bytes};}
 async checkAssets(r){for(const v of r.versions)for(const f of v.frames){const row=await this.file(f.url);assert(row?.digest===f.sha256,'Upload all exact pose assets before registering',409);}for(const ref of [...(r.reviewReferences||[]),...r.versions.flatMap(v=>v.references)])if(ref.url?.startsWith('/workspace/')){const row=await this.file(ref.url);assert(row?.digest===(ref.sha256||ref.url.split('/').at(-1).split('.')[0]),'Missing or changed reference asset',409);}}
 async migrate(r){validateRecord(r);await this.checkAssets(r);const old=await this.db.prepare('SELECT record FROM pose_records WHERE id=?').bind(r.id).first();if(old){assert(JSON.stringify(JSON.parse(old.record))===JSON.stringify(r),'Migration conflicts with existing shared record',409);return r;}await this.db.prepare('INSERT INTO pose_records(id,revision,record) VALUES(?,?,?)').bind(r.id,r.revision,JSON.stringify(r)).run();return r;}
 async mutate(id,expected,actor,change){const r=await this.get(id);assert(Number.isSafeInteger(expected)&&r.revision===expected,'Record changed; refresh before saving',409);const prior=r.history.length;await change(r);for(const e of r.history.slice(prior))e.actor=actor;r.revision++;validateRecord(r);const row=await this.db.prepare('UPDATE pose_records SET revision=?,record=? WHERE id=? AND revision=? RETURNING record').bind(r.revision,JSON.stringify(r),id,expected).first();assert(row,'Another agent or browser saved first; refresh before retrying',409);return r;}
 decision(r,{versionId,fingerprint:fp,status,note}){const v=r.versions.find(v=>v.id===versionId);assert(v&&v.fingerprint===fp,'Version changed; refresh before reviewing',409);assert(['approved','needs-changes'].includes(status)&&text(note),'Invalid decision');assert(status!=='needs-changes'||note.trim(),'Describe the requested change');r.review={versionId,status,note:note.trim(),updatedAt:new Date().toISOString()};if(status==='approved')r.approvedVersionId=versionId;r.history.push(event('owner-decision',versionId,note.trim(),status));}
 async reference(input,actor){assert(typeof input.image==='string'&&input.image.length<=6_666_668,'Invalid image');const bytes=Buffer.from(input.image,'base64');assert(bytes.toString('base64')===input.image&&bytes.length<=5_000_000,'Reference must be at most 5 MB');const info=imageInfo(bytes,{allowJpeg:true});assert(info.width*info.height<=32_000_000&&info.width<=8192&&info.height<=8192,'Reference dimensions unsupported');assert(text(input.label,200)&&input.label.trim()&&text(input.note,3000),'Label and short guidance required');const digest=sha(bytes),url='/workspace/'+input.id+'/references/'+digest+'.'+info.ext;await this.upload(url,bytes,info.ext==='jpg'?'image/jpeg':'image/'+info.ext);return this.mutate(input.id,input.expectedRevision,actor,r=>{assert(r.versions.some(v=>v.id===input.versionId&&v.fingerprint===input.fingerprint),'Viewed version changed',409);const refs=r.reviewReferences||[];assert(refs.length<20&&!refs.some(x=>x.sha256===digest),'Reference duplicate or limit reached',409);r.reviewReferences=[...refs,{id:'ref-'+digest.slice(0,16),sha256:digest,url,...info,label:input.label.trim(),note:input.note.trim(),sourceVersionId:input.versionId,createdAt:new Date().toISOString()}];r.history.push(event('reference-added',input.versionId,input.label.trim()+(input.note.trim()?' — '+input.note.trim():'')));});}
 async claim(input,worker,catalogue){const {id,expectedRevision,batch}=input;assert(validId(id)&&text(batch,150)&&batch.trim(),'Exercise and batch required');if(!await this.db.prepare('SELECT id FROM pose_records WHERE id=?').bind(id).first()){assert(Object.hasOwn(catalogue,id),'Exercise absent from catalogue');assert(expectedRevision===0,'New records start at revision 0',409);const r={id,name:catalogue[id],revision:0,versions:[],approvedVersionId:null,developmentVersionId:null,productionVersionId:null,review:{versionId:null,status:'unreviewed',note:'',updatedAt:new Date().toISOString()},assignment:null,history:[]};await this.db.prepare('INSERT INTO pose_records(id,revision,record) VALUES(?,0,?) ON CONFLICT(id) DO NOTHING').bind(id,JSON.stringify(r)).run();}return this.mutate(id,expectedRevision,'agent:'+worker,r=>{assert(!r.assignment||r.assignment.worker===worker,'Another worker owns this exercise',409);r.assignment={worker,batch};r.history.push(event('claimed',r.review.versionId,worker+' / '+batch));});}
 async release(input,worker){return this.mutate(input.id,input.expectedRevision,'agent:'+worker,r=>{assert(r.assignment?.worker===worker,'Only the assigned worker can release',403);r.assignment=null;r.history.push(event('released',r.review.versionId,worker));});}
 async candidate(input,worker){
  return this.mutate(input.id,input.expectedRevision,'agent:'+worker,async r=>{
   assert(r.assignment?.worker===worker,'Claim with this credential before registering',403);
   const {brief}=input;
   assert(brief?.generation?.sourceReview&&text(brief.generation.prompt,80000)&&brief.generation.prompt.trim(),'Full source review and generation prompt required');
   assert(Array.isArray(input.frames)&&input.frames.length>=1&&input.frames.length<=maxFrames,'Supply 1 to '+maxFrames+' frames');
   const raw=input.frames.map(f=>{
    assert(f&&typeof f.url==='string'&&typeof f.sha256==='string'&&/^[a-f0-9]{64}$/.test(f.sha256),'Invalid frame');
    return {url:f.url,sha256:f.sha256,width:f.width,height:f.height,...(f.durationMs!==undefined?{durationMs:f.durationMs}:{})};
   });
   const version=candidateVersion(raw,brief);
   assert(!r.versions.some(v=>v.fingerprint===version.fingerprint),'Demonstration already registered',409);
   for(const [i,f] of version.frames.entries()){
    const prefix='/workspace/'+r.id+'/versions/'+version.id+'/frame-'+i+'.';
    assert(f.url===prefix+'png'||f.url===prefix+'webp','Invalid frame path');
    const {bytes,row}=await this.bytes(f.url),info=imageInfo(bytes);
    assert(row.digest===f.sha256&&f.url===prefix+info.ext&&info.width===f.width&&info.height===f.height&&info.width<=8192&&info.height<=8192,'Frame content/dimensions mismatch');
   }
   const previous=r.versions.at(-1);
   r.versions.push({...version,generator:worker,createdAt:new Date().toISOString(),
    references:structuredClone(brief.references??previous?.references??[]),constraints:structuredClone(brief.constraints??previous?.constraints??[]),
    audit:{status:'not-recorded',findings:[],checks:[]}});
   r.review={versionId:version.id,status:'unreviewed',note:'',updatedAt:new Date().toISOString()};
   r.history.push(event('candidate-added',version.id,'New candidate. Existing approved version retained.'));
   validateRecord(r);
   // Earlier immutable versions were checked when registered. Avoid reloading the entire archive on each edit.
   await this.checkAssets({versions:[r.versions.at(-1)]});
   await this.upload('/workspace/'+r.id+'/versions/'+version.id+'/generation.json',Buffer.from(JSON.stringify(brief.generation,null,2)+'\n'),'application/json');
  });
 }
 async audit(input,worker){
  return this.mutate(input.id,input.expectedRevision,'agent:'+worker,r=>{
   const a=input.audit,v=r.versions.find(v=>v.id===input.versionId);
   validateSubmission(a,v,worker,r.assignment?.worker);
   v.audit=structuredClone(a);
   r.history.push({...event('audit-recorded',v.id,worker+' / '+a.status),audit:structuredClone(a)});
  });
 }
}
