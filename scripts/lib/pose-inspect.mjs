import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';
import {sha,imageInfo,validId,validateRecord} from './pose-review-core.mjs';
import {privatePath} from './pose-private-path.mjs';

// A read-only contact sheet for agents. No login, queue copy, owner notes or write capability.
export async function inspectVersion(api,id,version,out){
 if(!validId(id)||!validId(version))throw Error('Supply the exercise and exact version IDs');
 const dest=privatePath(out,true);
 const record=validateRecord((await api('record',undefined,{id})).record);
 const item=record.versions.find(v=>v.id===version);
 if(record.id!==id||!item)throw Error('Unknown version for this movement');
 let preview=item.preview;
 if(!preview){
  const catalogue=JSON.parse(readFileSync(new URL('../../exercise-guides/poses/catalogue.v1.json',import.meta.url)));
  const known=catalogue.exercises[id]||catalogue.sequences[id];
  if(known&&known.frames.length===item.frames.length&&item.frames.every((f,i)=>[known.frames[i].sha256,known.frames[i].sourceSha256].includes(f.sha256)))preview={frame:known.preview.frame};
 }
 const {mode,timingMs,frame}=StrongStartPoseFormat.playback({...item,preview});
 const descriptor={id,version,fingerprint:item.fingerprint,playback:mode,timingMs,preview:{frame},frames:[]};
 mkdirSync(dest,{mode:0o700});
 const write=(file,data)=>writeFileSync(path.join(dest,file),data,{mode:0o600,flag:'wx'});
 let selected;
 for(const [i,f] of item.frames.entries()){
  const bytes=await api('file',undefined,{raw:true,path:f.url});
  if(sha(bytes)!==f.sha256)throw Error('Frame '+i+' does not match the registered SHA-256');
  const {width,height,ext}=imageInfo(bytes);
  if(width!==f.width||height!==f.height||!f.url.endsWith('.'+ext))throw Error('Frame '+i+' has inconsistent dimensions or type');
  const src='frame-'+i+'.'+ext;
  write(src,bytes);
  descriptor.frames.push({src,width,height,sha256:f.sha256});
  // Only the selected image needs local canvas pixel access under file://.
  if(i===frame)selected='data:image/'+ext+';base64,'+bytes.toString('base64');
 }
 const current=validateRecord((await api('record',undefined,{id})).record);
 if(current.id!==id||current.revision!==record.revision||!current.versions.some(v=>v.id===version&&v.fingerprint===item.fingerprint))throw Error('Review changed during inspection. Check the new record before continuing.');
 const template=readFileSync(new URL('./pose-inspect.html',import.meta.url),'utf8');
 const format=readFileSync(new URL('../../exercise-guides/pose-format.js',import.meta.url),'utf8');
 const data=JSON.stringify({...descriptor,selected}).replaceAll('<','\\u003c');
 write('manifest.json',JSON.stringify(descriptor,null,2)+'\n');
 write('inspect.html',template.replace('/* FORMAT */',()=>format).replace('/* DATA */',()=>data));
 return {id,version,revision:record.revision,fingerprint:item.fingerprint,verifiedFrames:item.frames.length,file:path.join(dest,'inspect.html')};
}
