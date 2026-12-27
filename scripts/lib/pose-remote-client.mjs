import {readFileSync} from 'node:fs';
import '../../exercise-guides/pose-review/pages.js';
export function remoteClient(url,credentialFile){
 const base=new URL(url);if(base.protocol!=='https:'&&!['127.0.0.1','localhost'].includes(base.hostname))throw Error('Remote workspace requires HTTPS');
 const token=readFileSync(credentialFile,'utf8').trim();if(!/^pose_[a-f0-9]{64}$/.test(token))throw Error('Invalid private credential file');
 async function request(action,input,{method,raw=false,path,id,after,summary}={}){
  const target=new URL('/api/pose-review/'+action,base);if(id)target.searchParams.set('id',id);if(path)target.searchParams.set('path',path.replaceAll('\\','/'));
  if(after!==undefined)target.searchParams.set('after',after);
  if(summary)target.searchParams.set('summary','1');
  const response=await fetch(target,{method:method||(input===undefined?'GET':'POST'),headers:{Authorization:'Bearer '+token,...(input!==undefined?{'Content-Type':raw?'application/octet-stream':'application/json'}:{})},body:input===undefined?undefined:raw?input:JSON.stringify(input),redirect:'error',signal:AbortSignal.timeout(120000)});
  if(!response.ok){const text=await response.text();let reason;try{reason=JSON.parse(text).error;}catch{}throw Error('Workspace '+response.status+': '+(reason||'request failed'));}
  return raw&&input===undefined?Buffer.from(await response.arrayBuffer()):response.json();
 }
 return async(action,input,options)=>{
  if(input!==undefined||options?.summary||!['state','files'].includes(action))return request(action,input,options);
  const page=after=>request(action,undefined,{...options,after});
  return globalThis.StrongStartPosePages(await page(''),page,action==='files'?'files':'exercises');
 };
}
