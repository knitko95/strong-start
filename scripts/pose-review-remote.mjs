import fs from 'node:fs';
import path from 'node:path';
import {privatePath} from './lib/pose-private-path.mjs';
import {fetchGeneration} from './lib/pose-generation.mjs';
import {inspectVersion} from './lib/pose-inspect.mjs';
import {remoteClient} from './lib/pose-remote-client.mjs';
import {sha,candidateVersion,maxFrames,validId,imageInfo,parseJSON} from './lib/pose-review-core.mjs';
const args=process.argv.slice(2),cmd=args[0],value=(flag,fallback)=>args.includes(flag)?args[args.indexOf(flag)+1]:fallback;
if(!cmd||cmd==='--help'){console.log(`Shared private pose workspace CLI. Supply --url HTTPS_URL --credential-file PRIVATE_FILE.
 list [--verify] | get --id ID | export --out PRIVATE_JSON
 inspect --id ID --version VERSION --out NEW_PRIVATE_DIRECTORY
 generation --id ID --version VERSION [--out NEW_PRIVATE_JSON]
 claim --id ID --batch NAME --expected-revision N
 release --id ID --expected-revision N
 candidate --id ID --frames POSE0 [POSE1 ... POSE23] --brief PRIVATE_JSON --expected-revision N
 audit --id ID --version VERSION --file PRIVATE_JSON --expected-revision N
 upload --file PRIVATE_FILE [--path /archive/HASH/FILENAME]
 fetch --path ORIGINAL_OR_REGISTERED_PATH --out PRIVATE_FILE
The credential fixes your worker identity. Separate generator/auditor credentials are required.
Owner decisions and credential management belong in the signed-in browser. No command publishes artwork.`);process.exit(0);}
try{
 const api=remoteClient(value('--url','https://dev.strongstart.app'),privatePath(value('--credential-file'))),id=value('--id'),expectedRevision=Number(value('--expected-revision','-1'));let result;
 if(cmd==='list'&&args.includes('--verify')){
  const state=await api('state',undefined,{summary:true}),records=state.records??state.exercises?.length;
  if(state.role!=='agent'||!state.hosted||!validId(state.worker)||!(state.expires>Date.now())||!Number.isSafeInteger(records)||records<0)throw Error('Valid, unexpired agent identity required');
  result={worker:state.worker,expires:state.expires,records};
 }else if(cmd==='list'||cmd==='export'){
  result=await api('state');
  if(cmd==='export'){fs.writeFileSync(privatePath(value('--out'),true),JSON.stringify(result,null,2)+'\n',{mode:0o600,flag:'wx'});result={exported:value('--out')};}
  else result=result.exercises.map(r=>({id:r.id,name:r.name,revision:r.revision,review:r.review,assignment:r.assignment,version:r.versions.at(-1)?.id}));
 }
 else if(cmd==='inspect')result=await inspectVersion(api,id,value('--version'),value('--out'));
 else if(cmd==='generation')result=await fetchGeneration(api,id,value('--version'),args.includes('--out')?value('--out',null):undefined);
 else if(cmd==='get'){if(!validId(id))throw Error('Exercise ID required');result=(await api('record',undefined,{id})).record;}
 else if(cmd==='claim'||cmd==='release')result=await api(cmd,{id,expectedRevision,...(cmd==='claim'?{batch:value('--batch')}:{})});
 else if(cmd==='candidate'){
  const n=args.indexOf('--frames'),rest=n<0?[]:args.slice(n+1),end=rest.findIndex(a=>a.startsWith('--'));
  const files=end<0?rest:rest.slice(0,end);
  if(!validId(id)||files.length<1||files.length>maxFrames)throw Error('Specify an exercise ID and 1 to '+maxFrames+' poses');
  const brief=parseJSON(fs.readFileSync(privatePath(value('--brief')),'utf8'));
  if(!brief.generation?.sourceReview||!brief.generation?.prompt?.trim())throw Error('Full source review and generation prompt required');
  if(!brief.playback||!Number.isInteger(brief.preview?.frame))throw Error('Specify playback and preview.frame in the private brief');
  const raw=files.map(file=>{
   const bytes=fs.readFileSync(file),info=imageInfo(bytes);
   if(!(info.width>0&&info.height>0&&info.width<=8192&&info.height<=8192))throw Error('Image dimensions unsupported');
   return {...info,sha256:sha(bytes)};
  });
  const {frames,id:version,fingerprint}=candidateVersion(raw,brief);
  const {record}=await api('record',undefined,{id});
  const prior=record.versions.find(v=>v.fingerprint===fingerprint);
  if(prior){
   result={id,revision:record.revision,version:prior.id,fingerprint,alreadyRegistered:true};
  }else{
   if(record.revision!==expectedRevision)throw Error('Record changed. Fetch the current revision before uploading.');
   if(!record.assignment)throw Error('Claim the exercise with this credential before uploading.');
   for(const [i,f] of frames.entries()){
    f.url='/workspace/'+id+'/versions/'+version+'/frame-'+i+'.'+f.ext;
    const bytes=fs.readFileSync(files[i]);
    if(sha(bytes)!==f.sha256)throw Error('File changed after preflight');
    await api('file',bytes,{method:'PUT',raw:true,path:f.url});
   }
   const submitted=await api('candidate',{id,expectedRevision,frames:frames.map(({ext,...frame})=>frame),brief});
   result={id,revision:submitted.record.revision,version,fingerprint};
  }
 }else if(cmd==='audit')result=await api('audit',{id,expectedRevision,versionId:value('--version'),audit:parseJSON(fs.readFileSync(privatePath(value('--file')),'utf8'))});
 else if(cmd==='upload'){const file=privatePath(value('--file')),bytes=fs.readFileSync(file),registered=value('--path','/archive/'+sha(bytes)+'/'+path.basename(file).replace(/[^a-zA-Z0-9_.-]/g,'_'));result=await api('file',bytes,{method:'PUT',raw:true,path:registered});}
 else if(cmd==='fetch'){const bytes=await api('file',undefined,{raw:true,path:value('--path')});fs.writeFileSync(privatePath(value('--out'),true),bytes,{mode:0o600,flag:'wx'});result={saved:value('--out'),sha256:sha(bytes)};}
 else throw Error('Unknown command; use --help');
 console.log(JSON.stringify(result,null,2));
}catch(e){console.error(e.message);process.exitCode=1;}
