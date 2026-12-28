// Read-only dev member view. Never return workspace records, paths or review metadata.
import {authenticate} from './feedback-core.mjs';
import {assert,validId,fingerprint,presentation} from '../scripts/lib/pose-review-core.mjs';
import {HostedPoseStore} from './pose-review-store.mjs';
import names from './pose-review-catalogue.json' with {type:'json'};

// Project only the selected version in D1. A full review history can be several MB.
const selection=`SELECT p.id, json_extract(p.record,'$.review.status')='unreviewed' AS pending,
 json_extract(v.value,'$.id') AS version,
 json_extract(v.value,'$.frames') AS frames, json_extract(v.value,'$.fingerprint') AS fingerprint,
 json_extract(v.value,'$.playback') AS playback, json_extract(v.value,'$.preview.frame') AS tile
 FROM pose_records p, json_each(p.record,'$.versions') v
 WHERE p.id != 'athlete-reference-sheet'
 AND json_extract(p.record,'$.review.status') IN ('unreviewed','approved')
 AND json_extract(p.record,'$.review.versionId')=json_extract(v.value,'$.id')
 AND json_extract(v.value,'$.audit.status') IN ('not-recorded','passed')`;

function candidate(row){
 if(!row||!Object.hasOwn(names,row.id)||!/^v-[a-f0-9]{16}$/.test(row.version))return null;
 try{
  const frames=JSON.parse(row.frames);
  const view=presentation(frames,{playback:row.playback??undefined,preview:row.tile==null?undefined:{frame:row.tile}});
  if(fingerprint(frames,view)!==row.fingerprint)return null;
  if(!frames.every((f,i)=>{
   const path='/workspace/'+row.id+'/versions/'+row.version+'/frame-'+i+'.';
   return (f.url===path+'png'||f.url===path+'webp')&&/^[a-f0-9]{64}$/.test(f.sha256);
  }))return null;
  return view;
 }catch{return null;}
}

export async function previewFetch(request,env,headers){
 const response=(data,status=200)=>Response.json(data,{status,headers});
 try{
  assert(request.method==='GET','Read only',405);
  await authenticate(request,'development');
  const params=new URL(request.url).searchParams;
  if(!params.has('id')){
   const {results}=await env.POSE_DB.prepare(selection).all();
   const entries={};
   for(const row of results){
    const view=candidate(row);
    if(!view)continue;
    entries[row.id]={name:names[row.id],pending:!!row.pending,version:row.version,playback:view.playback,preview:view.preview,
     frames:view.frames.map(({width,height,durationMs})=>({width,height,durationMs}))};
   }
   return response(entries);
  }
  // Recheck eligibility on every read. Never accept paths or object keys from a client.
  const id=params.get('id'),index=params.get('frame');
  assert(validId(id)&&/^(0|[1-9]\d?)$/.test(index),'Invalid frame',400);
  const row=await env.POSE_DB.prepare(selection+' AND p.id=?').bind(id).first();
  const frame=candidate(row)?.frames[Number(index)];
  assert(frame&&params.get('version')===row.version,'Unavailable',404);
  const {row:file,bytes}=await new HostedPoseStore(env).bytes(frame.url);
  assert(file.digest===frame.sha256&&['image/png','image/webp'].includes(file.mime),'Unavailable',404);
  return new Response(bytes,{headers:{...headers,'Content-Type':file.mime}});
 }catch(error){return response({error:'Preview unavailable'},error.status||503);}
}
