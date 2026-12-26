/* Keep a workout's player alive during rerenders and suspend it under a modal. */
(()=>{
 'use strict';
 const active=new Map();
 let covered=false;
 function dispose(surface){
  if(!surface){for(const key of [...active.keys()])dispose(key);return;}
  const entry=active.get(surface);
  if(!entry)return;
  active.delete(surface);entry.observer.disconnect();entry.pose?.unmount();
  entry.mount.replaceChildren();entry.mount.parentElement?.classList.remove('has-demo');
 }
 async function attach({exerciseId,mount,environment,mode='guide'}){
  const workout=mode==='workout',surface=workout?'workout':'modal';
  dispose(surface);
  if(!mount)return;
  mount.hidden=true;
  if(!exerciseId)return;
  const entry={mount,exerciseId,environment,mode};
  const current=()=>active.get(surface)===entry&&mount.isConnected;
  active.set(surface,entry);
  entry.observer=new MutationObserver(()=>{if(!mount.isConnected&&active.get(surface)===entry)dispose(surface);});
  entry.observer.observe(document.body,{childList:true,subtree:true});
  try{
   const definition=await window.StrongStartPoseDemos.find(exerciseId,environment);
   if(!current()||!definition)return;
   const card=document.createElement('section');
   card.className='eg-demo'+(workout?' eg-inline':'');card.dataset.exerciseGuide=exerciseId;
   card.setAttribute('aria-label',definition.name+' demonstration');
   card.innerHTML='<span class="eg-status" role="status">Loading demonstration…</span><div class="eg-view"></div>'+
    (workout?'<button type="button" class="eg-expand" aria-expanded="false" aria-label="Expand demonstration">⤢</button>':'');
   card.addEventListener('click',e=>e.stopPropagation());
   card.querySelector('.eg-expand')?.addEventListener('click',e=>{
    const value=card.classList.toggle('expanded');e.currentTarget.setAttribute('aria-expanded',String(value));
    e.currentTarget.setAttribute('aria-label',value?'Collapse demonstration':'Expand demonstration');
   });
   mount.hidden=false;mount.replaceChildren(card);
   if(workout)mount.parentElement.classList.add('has-demo');
   const pose=await window.StrongStartPoseDemos.mount(card.querySelector('.eg-view'),definition,{suspended:workout&&covered,isCurrent:current});
   if(!current()){pose.unmount();return;}
   entry.pose=pose;pose.suspend(workout&&covered);
   card.dataset.mediaType='pose';card.dataset.guideStatus='ready';card.querySelector('.eg-status').hidden=true;
  }catch{
   if(!current())return;
   entry.failed=true;
   mount.replaceChildren();mount.parentElement?.classList.remove('has-demo');
   if(!workout){
    const note=document.createElement('p');note.className='small muted';note.setAttribute('role','status');
    note.textContent='Demonstration unavailable. You can still follow the written steps.';
    mount.hidden=false;mount.append(note);
   }
  }
 }
 function suspendWorkout(value){covered=!!value;active.get('workout')?.pose?.suspend(covered);}
 function preload(exerciseId,environment){return window.StrongStartPoseDemos?.preload(exerciseId,environment);}
 window.addEventListener('online',()=>{for(const entry of [...active.values()])if(entry.failed&&entry.mount.isConnected)attach(entry);});
 window.StrongStartExerciseGuides=Object.freeze({attach,dispose,suspendWorkout,preload});
 document.dispatchEvent(new Event('exercise-guides-ready'));
})();
