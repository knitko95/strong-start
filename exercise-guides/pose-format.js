/* One playback contract for the app, review workspace, authoring tools and builds.
   Loaded as a classic script in both UIs, and a side-effect import in Node/Workers. */
(()=>{
 'use strict';
 const maxFrames=24;
 function playback(entry){
  const frames=entry.frames,n=frames?.length;
  if(!Array.isArray(frames)||n<1||n>maxFrames)throw Error('Supply 1 to '+maxFrames+' ordered frames');
  const mode=entry.playback===undefined?(n===1?'still':'loop'):entry.playback;
  if(n===1?mode!=='still':!['loop','hold'].includes(mode))throw Error('Use still for one pose, loop or hold for multiple poses');
  const frame=entry.preview===undefined?(mode==='hold'?n-1:0):entry.preview?.frame;
  if(!Number.isInteger(frame)||frame<0||frame>=n||(mode==='hold'&&frame!==n-1))throw Error('Choose a valid tile pose, the final pose for a hold');
  const timing=entry.timingMs;
  const timingMs=Array.isArray(timing)?timing:frames.map(f=>timing===undefined?(f.durationMs===undefined?900:f.durationMs):timing);
  if(timingMs.length!==n||!timingMs.every(ms=>Number.isInteger(ms)&&ms>=100&&ms<=3000))throw Error('Specify 100 to 3000 ms per pose');
  return {mode,frame,timingMs,reduced:mode==='hold'?n-1:0};
 }
 // No intermediate transformations. The final pose of a hold has no timer.
 function play(stage,entry,display,{paused=false,inspect=null}={}){
  const {mode,timingMs,reduced}=playback(entry),motion=matchMedia('(prefers-reduced-motion: reduce)');
  const controller=new AbortController(),options={signal:controller.signal};
  let phase=inspect??0,visible=true,timer;
  function refresh(){
   clearTimeout(timer);
   if(controller.signal.aborted)return;
   if(inspect===null&&motion.matches)phase=reduced;
   const ended=mode==='still'||(mode==='hold'&&phase===timingMs.length-1);
   const playing=inspect===null&&!ended&&!motion.matches&&!document.hidden&&visible&&!paused;
   stage.dataset.pose=String(phase);
   stage.dataset.playing=String(playing);
   stage.dataset.playback=mode;
   display(phase,{playing,ended,reduced:motion.matches,mode,timingMs});
   if(playing)timer=setTimeout(()=>{phase=(phase+1)%timingMs.length;refresh();},timingMs[phase]);
  }
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{visible=entries.at(-1).isIntersecting;refresh();}):null;
  observer?.observe(stage);
  document.addEventListener('visibilitychange',refresh,options);
  motion.addEventListener('change',refresh,options);
  refresh();
  return {
   suspend(value){paused=!!value;refresh();},
   dispose(){clearTimeout(timer);controller.abort();observer?.disconnect();}
  };
 }
 // The same alpha threshold and margin are used for the review tile and exported WebP.
 function tile(image,size=192,bounds){
  const canvas=document.createElement('canvas'),width=image.naturalWidth,height=image.naturalHeight;
  if(!width||!height)throw Error('Missing preview image');
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if(!bounds){
   canvas.width=width;canvas.height=height;
   context.drawImage(image,0,0);
   const pixels=context.getImageData(0,0,width,height).data;
   let l=width,t=height,r=0,b=0;
   for(let i=3;i<pixels.length;i+=4)if(pixels[i]>32){
    const offset=(i-3)/4,x=offset%width,y=Math.floor(offset/width);
    l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x+1);b=Math.max(b,y+1);
   }
   if(l>=r||t>=b)throw Error('Empty tile');
   bounds=[l,t,r,b];
  }
  const [left,top,right,bottom]=bounds,scale=size/(Math.max(right-left,bottom-top)*1.1);
  canvas.width=size;canvas.height=size;
  context.imageSmoothingQuality='high';
  context.drawImage(image,(size-(left+right)*scale)/2,(size-(top+bottom)*scale)/2,width*scale,height*scale);
  return {canvas,bounds};
 }
 globalThis.StrongStartPoseFormat=Object.freeze({maxFrames,playback,play,tile});
})();
