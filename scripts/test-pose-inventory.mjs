import assert from 'node:assert/strict';
import {inventory} from './lib/pose-inventory.mjs';
import {appSource,poseApp} from './lib/pose-app.mjs';
const source=appSource(),base=inventory({source}),index=new Map(base.rows.map(row=>[row.id,row]));
const run=poseApp(source);
const guide=run('guideAnimationId');
for(const [title,id] of Object.entries({
 'Towel row on a door':null,'Side step-outs':'side-step-outs','Glute bridge march':'glute-bridge-march',
 'Dead hang':'prep-dead-hang','Wall sit':'wall-sit','Dead bugs':'dead-bug','Bird dogs':'prep-bird-dogs',
 'Side lunges':'prep-side-lunges','Bodyweight good mornings':'prep-bodyweight-good-mornings',
 'Seated twist':'prep-seated-twist','Seated twists':'prep-seated-twists','Jumping jacks and high knees':'jumping-jacks-and-high-knees',
 'Unknown row':null,'My march':null,'constructor':null,'A new walk':null
}))assert.equal(guide({t:title}),id,title);
const jog={t:'Walk-jog',mode:'jog',phases:[{label:'Brisk walk'},{label:'Easy jog'},{label:'Cool off: easy walk'}]};
assert.deepEqual([0,1,2].map(i=>guide(jog,i)),['easy-walk','jog','easy-walk']);
assert.equal(guide({t:'Easy bike'},0,new Set(['airbike'])),'air-bike');
assert.equal(guide({t:'Easy bike'},0,new Set(['bike'])),'stationary-bike');
assert.equal(guide({t:'Warm-up set: Dumbbell Bench Press',ramp:true}),'dumbbell-bench-press');
assert.equal(guide({t:'Unknown Dumbbell Bench Press',ramp:true}),null);
const strength=run('strengthPoseId');
assert.equal(strength('constructor'),null);
assert.equal(strength('side-step-lunge'),'lateral-lunge');
assert.equal(strength('flexed-arm-hang',{cfg:{mv:'chin'}}),'chin-flexed-arm-hang');
assert.equal(strength('flexed-arm-hang',{cfg:{mv:'chin'},sub:true}),'flexed-arm-hang');
assert.equal(strength('barbell-curl',null,new Set(['ez'])),'ez-bar-curl');
assert.equal(base.library.get('half-kneeling-single-arm-cable-press'),'half-kneeling-single-arm-cable-press');
assert.equal(base.library.get('lateral-lunge'),'lateral-lunge');
assert(index.get('prep-dead-hang').question&&index.get('dead-hang').question);
assert(!index.has('towel-row-on-a-door'));
assert(!Object.hasOwn(base.reviewCatalogue,'towel-row-on-a-door'));
assert.equal(guide({t:'Towel curl against your foot'}),'towel-curl-against-your-foot');
assert(index.get('prep-bird-dogs').uses.some(u=>u.where.includes('Rest day')));
assert(index.get('counter-push-up').uses.some(u=>u.where.includes('Easier bench-push-up')));
assert(index.get('thread-the-needle-reps').uses.some(u=>u.where.includes('Mobility')));
// A new non-library movement must fail closed. A new library row enters both outputs.
// A cue-only revision must also change its public checksum even when the ID is stable.
assert.throws(()=>inventory({source:source+"\nBW_EASY.synthetic=['Unknown row','2 reps'];"}),/Unmapped movement.*Unknown row/);
const added=inventory({source:source.replace('const WU_EXTRA={','const WU_EXTRA={synthetic:[M("Sample new move","3 reps")],')});
assert.equal(added.library.size,base.library.size+1);
assert.equal(added.reviewCatalogue['prep-sample-new-move'],'Sample new move');
const revised=inventory({source:source+"\nEX['plank'].cue+=' Test change.';"});
assert.notEqual(index.get('plank').sourceHash,revised.rows.find(r=>r.id==='plank').sourceHash);
console.log('PASS movement routing, aliases, swaps, added or unknown movements and changed cues');
