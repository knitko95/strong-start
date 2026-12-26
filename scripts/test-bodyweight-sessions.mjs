// Exercise the actual app definitions on synthetic state. No member, account or network access.
import assert from 'node:assert/strict';
import {poseApp} from './lib/pose-app.mjs';
const run=poseApp();
const moves=['Chair squat','Incline push-up on a counter','Glute bridge','Dead bug','Bird dog'];
const legacy=['Chair squat','Incline push-up on a counter','Towel row on a door','Glute bridge','Dead bug','Bird dog'].map((t,i)=>({k:'b'+i,t,d:'2 × 10'}));
const evaluate=expression=>JSON.parse(run('JSON.stringify('+expression+')'));
assert.deepEqual(evaluate("lightPlan('bw',null).map(it=>it.n)"),moves);
assert.deepEqual(evaluate("guidedMoves('bw',null).map(it=>it.t)"),moves);
// A move that can also fill a secondary slot must not quietly replace a disabled primary slot.
run(`const testPull=LIB.find(e=>e.slots.includes('pull_h')),testPush=LIB.find(e=>e.slots.includes('push_h'));
  const testSlot=s=>({id:s==='push_h'?testPush.id:testPull.id,cfg:{s}});
  sessionSlots=()=>['pull_h','pull_2','push_h'].map(testSlot);`);
assert.deepEqual(evaluate("guidedMoves('bw','test').map(it=>it.t)"),['Prone T raises','Incline push-up on a counter']);
const preserve={block:{plan:{test:'untouched'}},extra:[{title:'Old session',done:6,of:6}]};
function resume(i,mode='paused',other={}){
 const old={light:'bw',lightRest:true,step:{ph:'cool'},lightMoves:legacy,_x:{cool:legacy},wskip:{},cool:{b0:true,b1:true},guide:{ph:'cool',i,s:1,mode,pmode:'run',left:3333,end:null,positions:{'cool:b2:Towel row on a door':{s:1},'cool:b4:Dead bug':{s:1}}},...other};
 run(`state=migrate({...defaults(),...${JSON.stringify(preserve)},draft:${JSON.stringify(old)}})`);
 const d=evaluate('state.draft');
 assert.deepEqual(evaluate('({block:state.block,extra:state.extra})'),preserve);
 assert.deepEqual(d.lightMoves.map(m=>m.t),moves);
 assert.deepEqual(d.lightMoves.map(m=>m.k),['b0','b1','b3','b4','b5']);
 assert.equal(d._x,undefined);
 assert.deepEqual(d.guide.positions,{'cool:b4:Dead bug':{s:1}});
 assert.deepEqual(evaluate('migrate(state).draft'),d);
 return d;
}
const prior=resume(0);
assert.equal(prior.guide.i,0);
const active=resume(2);
assert.deepEqual([active.guide.i,active.guide.s,active.guide.mode,active.guide.left],[2,0,'ready',undefined]);
assert.equal(run("gItems('cool')[state.draft.guide.i].t"),'Glute bridge');
const after=resume(4);
assert.deepEqual([after.guide.i,after.guide.s,after.guide.mode,after.guide.left],[3,1,'paused',3333]);
const skipped=resume(2,'reps',{wskip:{coolb0:true},lightMoves:undefined});
assert.equal(skipped.guide.i,1);
assert.equal(run("gItems('cool')[state.draft.guide.i].k"),'b3');
assert.equal(resume(2,'reps',{cool:{b0:true,b1:true,b3:true,b4:true,b5:true}}).guide.mode,'end');
assert.equal(resume(5,'end').guide.mode,'end');
assert.equal(run('workoutCompletion(state.draft).planned'),5);
console.log('PASS scheduled and rest-day body weight, saved guided sessions, skipped items, timers and unchanged history');
