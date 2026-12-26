// Read-only lookup for versioned generation records, including original import keys.
// Legacy filesystem paths are opaque remote keys. They must never be opened locally.
import {writeFileSync} from 'node:fs';
import {parseJSON,sha,validId,validateRecord} from './pose-review-core.mjs';
import {privatePath} from './pose-private-path.mjs';

export function generationIndex(files){
 if(!Array.isArray(files))throw Error('Private file manifest unavailable');
 const index=new Map();
 for(const file of files){
  if(typeof file.path!=='string'||!file.path.endsWith('generation.json'))continue;
  const key=file.path.replaceAll('\\','/');
  const match=key.match(/^(\/workspace|(?:[a-zA-Z]:)?\/[^\x00-\x1f]+\/exercises)\/([a-z0-9-]+)\/versions\/([a-z0-9-]+)\/generation\.json$/);
  if(!match||key.startsWith('/archive/')||key.includes('..'))continue;
  const [,root,id,version]=match;
  const scope=root==='/workspace'?'hosted':'imported';
  const entry={scope,path:key,digest:file.digest,size:file.size};
  const item=id+'/'+version,prior=index.get(item);
  // Conflicting registered contents must be reconciled before use.
  if(prior&&(prior.digest!==entry.digest||prior.size!==entry.size))index.set(item,{scope:'conflict'});
  else if(!prior||scope==='hosted')index.set(item,entry);
 }
 return (id,version)=>index.get(id+'/'+version)||{scope:'not-recorded'};
}

export async function fetchGeneration(api,id,version,out){
 if(!validId(id)||!validId(version))throw Error('Supply the exercise and exact version IDs');
 const destination=out===undefined?null:privatePath(out,true);
 const read=async()=>validateRecord((await api('record',undefined,{id})).record);
 const record=await read(),item=record.versions.find(v=>v.id===version);
 if(record.id!==id||!item)throw Error('Unknown version for this movement');
 const entry=generationIndex((await api('files')).files)(id,version);
 if(entry.scope==='not-recorded')throw Error('No versioned generation file. Retain the gap and check the original brief, references and frames.');
 if(entry.scope==='conflict')throw Error('Conflicting generation files for this version. Resolve the source before editing.');
 const bytes=await api('file',undefined,{raw:true,path:entry.path});
 if(bytes.length!==entry.size||sha(bytes)!==entry.digest)throw Error('Generation file size or SHA-256 does not match the private manifest');
 let data;
 try{data=parseJSON(bytes.toString('utf8').replace(/^\uFEFF/,''));}catch{throw Error('Invalid generation file. Inspect the private archive.');}
 if(!data||typeof data!=='object'||Array.isArray(data)||data.exerciseId!==undefined&&data.exerciseId!==id||data.versionId!==undefined&&data.versionId!==version)throw Error('Generation record does not match this exercise version');
 const current=await read();
 if(current.id!==id||current.revision!==record.revision||!current.versions.some(v=>v.id===version&&v.fingerprint===item.fingerprint))throw Error('Review changed during retrieval. Check the new record before continuing.');
 if(destination)writeFileSync(destination,bytes,{mode:0o600,flag:'wx'});
 const present=value=>typeof value==='string'?!!value.trim():!!value&&typeof value==='object'&&!!Object.keys(value).length;
 return {id,version,fingerprint:item.fingerprint,revision:record.revision,source:entry.scope,sha256:entry.digest,
  hasPrompt:present(data.prompt),hasSourceReview:present(data.sourceReview),saved:!!destination};
}
