/* Approved public pose demonstrations only. No account, plan or workout storage access. */
(()=>{
 'use strict';
 const format=window.StrongStartPoseFormat,base=new URL('poses/',document.currentScript.src);
 const loaded=new Map(),observers=new WeakMap();
 let cataloguePromise;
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
  return entry?.enabledEnvironments.includes(environment)?entry:null;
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
  const key=frame.asset;
  if(!loaded.has(key)){
   const task=loadImage(frame).catch(error=>{if(loaded.get(key)===task)loaded.delete(key);throw error;});
   loaded.set(key,task);
   while(loaded.size>8)loaded.delete(loaded.keys().next().value);
  }
  return loaded.get(key);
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
   if(!tile||!/^tiles\/[a-z0-9-]+\.[a-f0-9]{12}\.webp$/.test(tile.asset)){target.dataset.previewStatus='missing';return;}
   const image=await loadImage(tile);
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
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
   for(const item of entries)if(item.isIntersecting){observer.unobserve(item.target);showPreview(item.target,environment);}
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
  view.replaceChildren(stage);
  const frames=[...stage.children];
  const player=format.play(stage,entry,phase=>frames.forEach((image,i)=>image.hidden=i!==phase),{paused:suspended});
  return {suspend:player.suspend,unmount(){player.dispose();stage.remove();}};
 }
 window.StrongStartPoseDemos=Object.freeze({find,mount,preload,hydratePreviews});
})();
