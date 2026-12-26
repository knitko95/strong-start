import {inventory,publicDemos,referenceId} from './pose-inventory.mjs';
import {validateRecord,validId} from './pose-review-core.mjs';
import assert from 'node:assert/strict';

export const pilotIds=['ez-bar-curl','machine-chest-press','plank','wall-sit','prep-bird-dogs','rowing-machine'];
export function verifyAgents(generator,reviewer,now=Date.now()){
 for(const state of [generator,reviewer]){
  assert(state?.role==='agent'&&state.hosted===true&&validId(state.worker),'An owner-issued hosted agent credential is required');
  assert(state.expires>now,'Review credential expired');
  assert(Array.isArray(state.exercises),'Hosted records unavailable');
 }
 assert.notEqual(generator.worker,reviewer.worker,'Independent reviewer and generator must have different identities');
 const revisions=state=>state.exercises.map(r=>r.id+'@'+r.revision).sort().join('|');
 assert.equal(revisions(generator),revisions(reviewer),'Queue changed between reads. Repeat the check.');
}
export function exactPublicVersion(version,entry){
 if(!version||!entry||version.frames.length!==entry.frames.length)return false;
 const runtime=StrongStartPoseFormat.playback(entry),review=StrongStartPoseFormat.playback(version);
 return runtime.mode===review.mode&&(!version.preview||review.frame===runtime.frame)&&version.frames.every((f,i)=>{
  const published=entry.frames[i];
  return [published.sourceSha256,published.sha256].includes(f.sha256)&&runtime.timingMs[i]===review.timingMs[i];
 });
}
function describe(row,record,entry){
 const latest=record?.versions.at(-1),decision=record?.review;
 const bound=latest&&decision?.versionId===latest.id;
 const assigned=record?.assignment;
 const approved=record?.versions.find(v=>v.id===record.approvedVersionId);
 const match=entry&&record?.versions.findLast(v=>exactPublicVersion(v,entry));
 const corrected=bound&&decision.status==='needs-changes'||latest?.audit.status==='needs-changes';
 const passed=latest?.audit.status==='passed'&&latest.audit.reviewer!==latest.generator&&!!latest.audit.reviewer;
 const existing=record?.versions.length||0;
 let status,next;
 if(record&&record.name!==row.name){
  status='name-conflict';next='Reconcile the exact exercise and equipment before acting.';
 }else if(assigned){
  status='claimed';next='Check the assignment and resume only under the assigned identity. Do not duplicate.';
 }else if(corrected){
  status='correction';next='Read the version-specific feedback, references and generation record. Make a new revision.';
 }else if(!latest){
  if(entry){status='integrated';next='Preserve current approved public artwork. Check historical provenance before changes.';}
  else if(row.question){status='check-variation';next=row.question;}
  else{status=record?'queued':'missing';next='Check evidence and claim the current revision if selected.';}
 }else if(approved?.id===latest.id&&bound&&decision.status==='approved'){
  status=match?.id===latest.id?'integrated':'approved';
  next=status==='integrated'?'Preserve the approved version.':passed?'Await separate integration authorization.':'Retain the approval. Verify independent audit evidence before integration.';
 }else if(!passed){
  status='needs-audit';next='Have a separate reviewer audit the latest exact version.';
 }else{
  status='owner-review';next='Await an owner decision on the current version. Continue other authorized work.';
 }
 return {id:row.id,name:row.name,libraryIds:row.libraryIds,sourceHash:row.sourceHash,question:row.question,
  integrated:!!entry,matchedPublicVersion:match?.id||null,approvedVersion:approved?.id||null,revision:record?.revision??0,
  versions:existing,latest:latest?.id||null,fingerprint:latest?.fingerprint||null,assignment:assigned||null,
  decision:bound?decision.status:'unreviewed',audit:latest?.audit.status||'not-recorded',
  needsCorrection:!!corrected,status,next};
}
export function reconcile(records,{demos=publicDemos(),app=inventory({demos})}={}){
 const byId=new Map(),unmatched=[];
 for(const record of records){
  validateRecord(record);
  assert(!byId.has(record.id),'Duplicate hosted record '+record.id);byId.set(record.id,record);
  if(!Object.hasOwn(app.reviewCatalogue,record.id))unmatched.push(record.id);
 }
 const rows=app.rows.map(row=>describe(row,byId.get(row.id),demos[row.id]));
 const reference=describe({id:referenceId,name:app.reviewCatalogue[referenceId]},byId.get(referenceId));
 if(reference.status==='approved')reference.next='Use this private approved sheet as the identity reference. Never ship it with the app.';
 const pilot=pilotIds.map(id=>{
  const row=rows.find(r=>r.id===id);assert(row,'Unknown pilot exercise '+id);
  const eligible=['missing','queued'].includes(row.status)&&!row.integrated&&!row.versions&&!row.assignment&&!row.question;
  return {id,status:row.status,revision:row.revision,eligible,next:eligible?'Eligible for the pilot after source checks.':row.next};
 });
 // Count each movement once. Private review and integration are separate dimensions.
 const counts={},coverage={integrated:0,approvedOutsideApp:0,correctionsOutsideApp:0,otherPrivateWork:0,noVersionOrDemo:0};
 for(const row of rows){
  counts[row.status]=(counts[row.status]||0)+1;
  if(row.integrated)coverage.integrated++;
  else if(!row.versions)coverage.noVersionOrDemo++;
  else if(row.needsCorrection)coverage.correctionsOutsideApp++;
  else if(row.status==='approved')coverage.approvedOutsideApp++;
  else coverage.otherPrivateWork++;
 }
 return {asOf:new Date().toISOString(),counts,coverage,total:rows.length,integrated:coverage.integrated,
  integratedWithDifferentApproval:rows.filter(r=>r.integrated&&r.approvedVersion&&r.approvedVersion!==r.matchedPublicVersion).length,
  variationChecks:rows.filter(r=>r.question).length,
  claimed:rows.filter(r=>r.assignment).length,corrections:rows.filter(r=>r.needsCorrection).length,
  approvedWithoutPublicMatch:rows.filter(r=>r.approvedVersion&&r.approvedVersion!==r.matchedPublicVersion).length,
  unmatched,reference,pilot,rows};
}
