// Dependency-free clock and lifecycle checks for both public and review players.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {candidateVersion,fingerprint,maxFrames,validateRecord} from './lib/pose-review-core.mjs';
const timers=new Map(),motion=new EventTarget(),document=new EventTarget();
let serial=0,intersection;
class Observer{
 constructor(callback){intersection=callback;}
 observe(){}
 disconnect(){intersection=null;}
}
const scope=vm.createContext({
 document,AbortController,IntersectionObserver:Observer,matchMedia:()=>motion,
 setTimeout(fn,ms){timers.set(++serial,{fn,ms});return serial;},clearTimeout(id){timers.delete(id);}
});
vm.runInContext(readFileSync(new URL('../exercise-guides/pose-format.js',import.meta.url),'utf8'),scope);
const format=scope.StrongStartPoseFormat;
const entry=(playback,timingMs,frame=0)=>({playback,timingMs,frames:timingMs.map((ms,i)=>({sha256:String(i).padStart(64,'0'),width:10,height:10})),preview:{frame}});
const start=(v,inspect=null)=>{
 const stage={dataset:{}},seen=[];
 const p=format.play(stage,v,phase=>seen.push(phase),{inspect});
 return {stage,seen,...p,phase:()=>+stage.dataset.pose,playing:()=>stage.dataset.playing==='true'};
};
function tick(ms){
 assert.equal(timers.size,1);
 const [id,t]=timers.entries().next().value;
 assert.equal(t.ms,ms);timers.delete(id);t.fn();
}
function stopped(player,phase){
 assert.equal(player.phase(),phase);assert(!player.playing());assert.equal(timers.size,0);
}
const single=entry('still',[900]),loop=entry('loop',[150,600],1),long=entry('loop',[150,250,350,450,550,650],2),hold=entry('hold',[450,820,900],2);
let p=start(single);stopped(p,0);p.dispose();
p=start(loop);tick(150);p.suspend(true);stopped(p,1);p.suspend(false);tick(600);
document.hidden=true;document.dispatchEvent(new Event('visibilitychange'));stopped(p,0);
document.hidden=false;document.dispatchEvent(new Event('visibilitychange'));tick(150);
intersection([{isIntersecting:false}]);stopped(p,1);intersection([{isIntersecting:true}]);tick(600);
p.dispose();assert.equal(timers.size,0);assert.equal(intersection,null);
p=start(long);for(const ms of long.timingMs)tick(ms);assert.deepEqual(p.seen,[0,1,2,3,4,5,0]);p.dispose();
p=start(hold);tick(450);tick(820);stopped(p,2);p.suspend(true);p.suspend(false);stopped(p,2);p.dispose();
motion.matches=true;
for(const [v,phase] of [[single,0],[loop,0],[long,0],[hold,2]]){p=start(v);stopped(p,phase);p.dispose();}
p=start(hold,1);stopped(p,1);p.dispose();
motion.matches=false;p=start(hold);motion.matches=true;motion.dispatchEvent(new Event('change'));stopped(p,2);p.dispose();
for(const bad of [entry('still',[]),entry('loop',[900]),entry('hold',[200,900]),entry('still',[200,900]),entry('repeat',[900,900]),entry('loop',[99,500]),entry('loop',[200,3001]),entry('loop',[200,300],2),entry('loop',Array(maxFrames+1).fill(900)),{...loop,timingMs:[900]}])assert.throws(()=>format.playback(bad));
const variant=candidateVersion(long.frames,long),hash=variant.fingerprint;
assert.deepEqual(variant.frames.map(f=>f.durationMs),long.timingMs);
assert.equal(hash,fingerprint(variant.frames,variant));
assert.notEqual(hash,fingerprint(variant.frames,{playback:'hold',preview:{frame:5}}));
assert.notEqual(hash,fingerprint(variant.frames,{playback:'loop',preview:{frame:3}}));
assert.notEqual(hash,fingerprint(variant.frames.toReversed(),variant));
assert.notEqual(hash,fingerprint(variant.frames.map((f,i)=>i?f:{...f,durationMs:160}),variant));
assert.throws(()=>candidateVersion(variant.frames,{...long,timingMs:Array(6).fill(300)}));
const seeds=JSON.parse(readFileSync(new URL('../exercise-guides/pose-review/seed.v1.json',import.meta.url)));
for(const seed of seeds.exercises)validateRecord(seed);
console.log('PASS playback, pause, visibility, disposal, still, timed repeat, longer sequence, hold, inspection, reduced motion and immutable versions');
