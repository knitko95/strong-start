/* Public demonstrations first. Development previews are session-scoped and never persisted. */
(()=>{
 'use strict';
 const format=window.StrongStartPoseFormat,base=new URL('poses/',document.currentScript.src);
 const loaded=new Map(),observers=new WeakMap();
 let cataloguePromise,access;
 function setPreviewAccess(owner,request){
  if(access?.owner==owner)return;
  access=owner?{owner,request,loaded:new Map(),tiles:new Map()}:null;
 }
 async function preview(id){
  const session=access;
  if(!session||navigator.onLine===false)return null;
  if(!session.entries||Date.now()>=session.refresh){
   session.refresh=Date.now()+60000;
   session.loaded.clear();session.tiles.clear();
   session.entries=session.request('').then(r=>r.json()).catch(error=>{session.entries=null;throw error;});
  }
  const entries=await session.entries;
  if(access!==session||!Object.hasOwn(entries,id))return null;
  const entry=entries[id];
  format.playback(entry);
  const frames=entry.frames.map((frame,i)=>({...frame,session,
   asset:'?'+new URLSearchParams({id,version:entry.version,frame:i})}));
  return {...entry,frames,previewOnly:true};
 }
 async function draftImage(frame){
  const {session}=frame;
  if(access!==session)throw Error('Session changed');
  const response=await session.request(frame.asset),blob=await response.blob();
  // A data URL lets the player clone each image even after its cache entry is evicted.
  const asset=await new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onerror=()=>reject(reader.error);
   reader.onload=()=>resolve(reader.result);
   reader.readAsDataURL(blob);
  });
  const image=await loadImage({...frame,asset});
  if(access!==session)throw Error('Session changed');
  return image;
 }
 function valid(entry){
  try{
   format.playback(entry);
   return entry.review==='owner-approved'&&Array.isArray(entry.enabledEnvironments)&&
    entry.frames.every(f=>/^assets\/[a-z0-9-]+\.[a-f0-9]{12}\.webp$/.test(f.asset)&&f.width>0&&f.height>0);
  }catch{return false;}
 }
 async function find(id,environment){
  if(!cataloguePromise)cataloguePromise=fetch(new URL('catalogue.v1.json',base),{cache:'no-cache'}).then(async response=>{
   if(!response.ok)throw Error('Pose catalogue unavailable');
   const data=await response.json();
   if(data.schemaVersion!==1||!data.exercises)throw Error('Invalid pose catalogue');
   const result=new Map();
   for(const group of [data.exercises,data.sequences||{}])for(const [key,entry] of Object.entries(group)){
    if(result.has(key))throw Error('Duplicate pose ID');
    result.set(key,valid(entry)?entry:null);
   }
   return result;
  }).catch(error=>{cataloguePromise=null;throw error;});
  const entry=(await cataloguePromise).get(id);
  if(entry?.enabledEnvironments.includes(environment))return entry;
  return environment==='development'?preview(id):null;
 }
 function loadImage(frame){
  return new Promise((resolve,reject)=>{
   const image=new Image();image.decoding='async';
   const timeout=setTimeout(()=>finish(Error('Pose image timeout')),15000);
   function finish(error){
    clearTimeout(timeout);image.onload=image.onerror=null;
    if(error)reject(error);else resolve(image);
   }
   image.onload=()=>{
    if(image.naturalWidth!==frame.width||image.naturalHeight!==frame.height){finish(Error('Pose dimensions mismatch'));return;}
    image.decode().then(()=>finish(),finish);
   };
   image.onerror=()=>finish(Error('Pose image unavailable'));
   image.src=new URL(frame.asset,base).href;
  });
 }
 function loadFrame(frame){
  const key=frame.asset,cache=frame.session?.loaded||loaded;
  if(!cache.has(key)){
   const task=(frame.session?draftImage(frame):loadImage(frame)).catch(error=>{if(cache.get(key)===task)cache.delete(key);throw error;});
   cache.set(key,task);
   while(cache.size>8)cache.delete(cache.keys().next().value);
  }
  return cache.get(key);
 }
 async function preload(id,environment){
  try{const entry=await find(id,environment);if(entry)await Promise.all(entry.frames.map(loadFrame));}catch{}
 }
 async function showPreview(target,environment){
  const id=target.dataset.poseId;
  const current=()=>target.isConnected&&target.dataset.poseId===id;
  if(!current()||['loading','ready'].includes(target.dataset.previewStatus))return;
  target.dataset.previewStatus='loading';
  try{
   const entry=await find(id,environment),tile=entry?.preview?.tile;
   if(!current())return;
   let image;
   if(entry?.previewOnly){
    const frame=entry.frames[entry.preview.frame],tiles=frame.session.tiles;
    if(!tiles.has(frame.asset)){
     const source=await loadFrame(frame);
     if(!current()||access!==frame.session)return;
     tiles.set(frame.asset,format.tile(source).canvas.toDataURL('image/webp'));
     if(tiles.size>96)tiles.delete(tiles.keys().next().value);
    }
    image=new Image();
    image.src=tiles.get(frame.asset);
   }else{
    if(!tile||!/^tiles\/[a-z0-9-]+\.[a-f0-9]{12}\.webp$/.test(tile.asset)){target.dataset.previewStatus='missing';return;}
    image=await loadImage(tile);
   }
   if(!current())return;
   image.alt='';image.draggable=false;
   target.replaceChildren(image);
   target.dataset.previewStatus='ready';target.dataset.previewFrame=String(entry.preview.frame);
  }catch{if(current())target.dataset.previewStatus='error';}
 }
 function hydratePreviews(root,environment){
  if(!root)return;
  observers.get(root)?.disconnect();
  const targets=root.querySelectorAll('.today-exercise-preview[data-pose-id]');
  if(!targets.length)return;
  // Skip tiles scrolled past quickly. A test-only tile needs the selected source image.
  const pending=new Map();
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
   for(const item of entries){
    const target=item.target;
    clearTimeout(pending.get(target));pending.delete(target);
    if(item.isIntersecting)pending.set(target,setTimeout(()=>{
     pending.delete(target);observer.unobserve(target);showPreview(target,environment);
    },access?100:0));
   }
  },{rootMargin:'160px 0px'}):null;
  if(observer)observers.set(root,observer);
  for(const target of targets){
   if(['loading','ready','missing'].includes(target.dataset.previewStatus))continue;
   if(observer)observer.observe(target);else showPreview(target,environment);
  }
 }
 async function mount(view,entry,{suspended=false,isCurrent=()=>true}={}){
  const images=await Promise.all(entry.frames.map(loadFrame));
  if(!isCurrent())throw new DOMException('Cancelled pose mount','AbortError');
  const stage=document.createElement('div');
  stage.className='pose-stage';stage.setAttribute('role','img');stage.setAttribute('aria-label',entry.name+' demonstration.');
  for(const source of images){
   const image=source.cloneNode();image.alt='';image.width=source.naturalWidth;image.height=source.naturalHeight;
   image.draggable=false;image.hidden=true;stage.append(image);
  }
  if(entry.previewOnly&&entry.pending){
   const label=document.createElement('span');label.className='pose-review-label';
   label.textContent='In review';stage.append(label);
   stage.setAttribute('aria-label',entry.name+' demonstration, in review.');
  }
  view.replaceChildren(stage);
  const frames=[...stage.querySelectorAll('img')];
  const player=format.play(stage,entry,phase=>frames.forEach((image,i)=>image.hidden=i!==phase),{paused:suspended});
  return {suspend:player.suspend,unmount(){player.dispose();stage.remove();}};
 }
 window.StrongStartPoseDemos=Object.freeze({find,mount,preload,hydratePreviews,setPreviewAccess});
})();
