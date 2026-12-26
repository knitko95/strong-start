import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {poseApp} from './pose-app.mjs';

export const catalogueURL=new URL('../../hosting/pose-review-catalogue.json',import.meta.url);
export const reportURL=new URL('../../docs/pose-authoring/coverage.md',import.meta.url);
export const publicURL=new URL('../../exercise-guides/poses/catalogue.v1.json',import.meta.url);
export function publicDemos(){
 const data=JSON.parse(readFileSync(publicURL));
 return {...data.exercises,...data.sequences};
}
// These names describe distinct media choices, never new members of the exercise library.
export const referenceId='athlete-reference-sheet';
const names={
 'chin-flexed-arm-hang':'Flexed-Arm Hang (chin-up grip)','assisted-chin-up-machine':'Assisted Chin-Up Machine',
 'ez-bar-skull-crusher':'EZ-Bar Skull Crusher','kettlebell-goblet-squat-pry':'Kettlebell goblet squat pry',
 'box-incline-push-up':'Incline push-up on a box','thread-the-needle-reps':'Thread the needle (mobility repetitions)',
 'treadmill-walk':'Treadmill walk','incline-walk':'Incline walk','easy-walk':'Easy walk','jog':'Jog or run',
 'walk-or-jog':'Walk or jog (recovery choices)','stationary-bike':'Stationary bike','air-bike':'Air bike',
 'rowing-machine':'Rowing machine','elliptical':'Elliptical','stair-climber':'Stair climber','easy-marching':'March in place',
 'jump-rope':'Jump rope','shadow-boxing':'Shadow boxing'
};
// Separate unresolved movement decisions from the broader requirement for a source and visual audit of every pose.
export const questions={
 'dead-hang':'Strength cues active shoulders. Resolve the difference from the warm-up before generating either.',
 'prep-dead-hang':'Warm-up cues relaxed shoulders. Confirm whether this is a passive hang before sharing artwork.',
 'thread-the-needle-reps':'Mobility specifies repetitions. The stretch steps describe a hold. Verify how to enter and return.',
 'chair-squat':'Confirm touch-and-rise versus a full seated start before sharing with either bench movement.',
 'towel-row-on-a-door':'Verify the intended setup, anchor and load safety before depiction. Never substitute a rowing machine.',
 'towel-curl-against-your-foot':'Confirm body position, resistance and grip against specific evidence.',
 'side-step-outs':'Confirm foot tap versus weight transfer, knee depth and return to centre.',
 'single-leg-reach-holding-a-chair':'Confirm the reaching limb, direction and trunk movement with chair support.',
 'bodyweight-step-up':'The written references disagree on trailing-foot push. Check the planted-foot drive in the app.',
 'lying-leg-raise':'Verify the lower endpoint against the back-position cue.',
 'dip':'Check the app\'s slight lean and elbow bend against the specific bars and reference.',
 'negative-dip':'Check the shallower app endpoint and step reset against a matching demonstration.',
 'pull-up':'Verify chin clearance at the top. One source describes chin level instead.',
 'flexed-arm-hang':'Confirm the default grip for this use and keep it distinct from the chin-up progression.',
 'prep-foam-roll-lats':'Verify lower rib landmark and roller contact below the armpit.',
 'prep-foam-roll-outer-hips':'Check forearm support and the short path over muscle at the side of the hip.',
 'prep-foam-roll-shins':'Check bilateral contact and range. A related single-leg reference rotates one shin.',
 'prep-massage-ball-chest':'Confirm ball placement below the collarbone and the circular path against a matching reference.',
 'prep-massage-ball-quads':'Verify forearm support and the loaded path with another matching source.',
 'prep-massage-ball-shoulders':'Resolve wall contact and relaxed arm position. Existing references use different arm or body positions.',
 'prep-massage-ball-upper-back':'Check the knee-driven roll and one-sided contact with the wall.',
 'assisted-chin-up-machine':'Chin progression uses the pull-up machine ID. Confirm grip and pad, including the easier finish.',
 'chin-flexed-arm-hang':'Chin progression explicitly specifies palms facing the athlete. Verify the grip in every pose.',
 'walk-or-jog':'Show both permitted recovery choices. The workout does not select one.',
 'weighted-push-up':'Plate or vest is allowed. Verify the selected setup, load placement and assistance.',
 'deficit-push-up':'Plates or handles are permitted. Verify height and hand contact.',
 'medicine-ball-push-up':'The cue permits one or both hands on the ball. Confirm the intended version.',
 'prep-wrist-flexor-and-extensor-stretch':'Include both wrist positions and hand changes. Check the selected hold.',
 'prep-leg-swings-front-to-back-and-side-to-side':'Cover both planes, both directions and the leg change.',
 'jumping-jacks-and-marching':'Show a jack and marching, including the change between them.',
 'jumping-jacks-and-high-knees':'Show a jack and high knees. Verify impact and the change between them.',
 'prep-side-lunges':'Body weight only. Strength Side Lunge uses a dumbbell and retains lateral-lunge.',
 'prep-broomstick-or-towel-pass-throughs':'Select an allowed implement and check hand spacing and shoulder range.',
 'mini-band-lateral-walk':'Use the shared above-knee position. Both prep labels also permit an ankle placement.',
 'prep-goblet-squat-pry':'Use a dumbbell here. A kettlebell-only place has a separate route.',
 'prep-bodyweight-good-mornings':'Unloaded hinge. Never share the barbell Good Morning.',
 'prep-walking-lunges':'Verify the step-through pattern. The in-place alternative has a different return.',
 'side-lying-hip-abduction':'Confirm an unweighted leg raise with the same toe angle before sharing with the light session.',
 'bodyweight-calf-raise':'Match the light wall-supported and warm-up rail-supported options without adding weight.',
 'prep-seated-twists':'Repetitions. Keep separate from the static Seated twist.',
 'prep-seated-twist':'Static hold. Keep separate from the dynamic Seated twists.'
};
const sort=(a,b)=>a<b?-1:a>b?1:0;
export function inventory({source,demos=publicDemos()}={}){
 const run=poseApp(source);
 const app=run('({LIB,EX,EX_ALIAS,PREP_LIB,MOVE_HOW,ROLL_HOW,WU_MOVES,WU_EXTRA,WU_CARDIO,COOL_WALK,MOBILITY_FLOW,BW_EASY,BW_REST,BW_FINISH,BW_MOVES,EITHER_MOVES,STRETCH_BY_MUSCLE,ROLL_SPOTS,BALL_SPOTS,C_NAME,C_STYLES,POSE_LIGHT,POSE_ALIASES,POSE_CARDIO,EQ_ALL,guideAnimationId,strengthPoseId,guidedMoves,myWarmLib,myStretchLib,rollItem,usesLoad,exHowTo})');
 const {LIB,EX,PREP_LIB,guideAnimationId,strengthPoseId}=app;
 const all=new Set(app.EQ_ALL),movements=new Map(),library=new Map(),evidence=new Map();
 const titles={...Object.fromEntries(PREP_LIB.map(m=>[m.id,m.t])),...Object.fromEntries(LIB.map(e=>[e.id,e.n])),...names};
 for(const group of [app.POSE_LIGHT,app.POSE_CARDIO])for(const [title,id] of Object.entries(group))titles[id]??=title;
 function add(id,title,where,details,libraryId){
  assert(id&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)&&Object.hasOwn(titles,id),`Unmapped movement in ${where}: ${title} (${id})`);
  if(!movements.has(id))movements.set(id,{id,name:titles[id],uses:new Map(),libraryIds:[],question:questions[id]||'',integrated:!!demos[id]});
  const row=movements.get(id);
  if(!row.uses.has(title))row.uses.set(title,new Set());
  row.uses.get(title).add(where);
  if(libraryId){
   assert(!library.has(libraryId),'Duplicate library ID '+libraryId);
   library.set(libraryId,id);row.libraryIds.push(libraryId);
  }
  if(!evidence.has(id))evidence.set(id,new Set());
  evidence.get(id).add(JSON.stringify([where,title,details]));
 }
 const strength=(id,where,slot,detail,eq=all)=>{
  const ex=EX[id];assert(ex,'Unknown strength variation '+id);
  const route=strengthPoseId(id,slot,eq);
  add(route,ex.n,where,detail);
  if(route!==id)add(route,ex.n,'Base exercise '+id,[ex.cue,ex.eq,ex.req,ex.mode,ex.uni,app.exHowTo(ex)]);
 };
 for(const e of LIB){
  assert.equal(strengthPoseId(e.id,null,all),e.id);
  add(e.id,e.n,'Strength',[e.cue,e.eq,e.req,e.mode,e.uni,app.exHowTo(e)],e.id);
  if(app.usesLoad(e)&&e.mode==='L'){
   const title='Warm-up set: '+e.n;
   assert.equal(guideAnimationId({t:title,ramp:true},0,all),e.id);
   add(e.id,e.n,'Ramp');
  }
  // Enumerate each alternative the app accepts. Only a different media choice needs another assignment.
  for(const group of e.req)for(const option of group.slice(1)){
   const gear=new Set([...all].filter(k=>!group.includes(k)||k===option));
   if(strengthPoseId(e.id,null,gear)!==e.id)strength(e.id,'Equipment · '+option,null,group,gear);
  }
 }
 for(const [old,id] of Object.entries(app.EX_ALIAS)){
  assert.equal(strengthPoseId(old,null,all),id,'Saved exercise must use current demo '+old);
  add(id,EX[id].n,'Saved ID '+old,[old,id]);
 }
 function guide(it,where,eq=all,segment=0,libraryId){
  const id=guideAnimationId(it,segment,eq);
  const title=it.phases?it.t+' / '+it.phases[segment].label:it.t;
  const details=[it.d,it.how||app.MOVE_HOW[it.t]||app.ROLL_HOW[it.t],it.eq||[...(it.gear||[])],it.type,it.roll,it.mode,it.phases?.[segment].label,app.EITHER_MOVES[it.t]];
  add(id,title,where,details,libraryId);
  return id;
 }
 for(const m of PREP_LIB){
  const visible=!EX[m.id.replace(/^prep-/,'')];
  const id=guide(m,visible?'Prep library':'Prep only',all,0,visible?m.id:null);
  guide(m,'Prep swaps');
  for(const [label,eq] of [['Box',['bx']],['Kettlebell',['kb']],['No equipment',[]]]){
   if(guideAnimationId(m,0,new Set(eq))!==id)guide(m,label,new Set(eq));
  }
 }
 for(const key of new Set([...Object.keys(app.MOVE_HOW),...Object.keys(app.ROLL_HOW),...Object.keys(app.EITHER_MOVES)])){
  assert(PREP_LIB.some(m=>m.t===key),'Cue without preparation movement '+key);
 }
 function tree(item,where){
  guide(item,where);
  for(const alt of [...(item.alt||[]),...(item.alts||[])])tree(alt,where+' swap');
 }
 for(const group of Object.values(app.WU_MOVES))for(const moves of Object.values(group))for(const it of moves)tree(it,'Warm-up');
 for(const it of Object.values(app.WU_EXTRA).flat())tree(it,'Extra warm-up');
 for(const [,t,d] of app.STRETCH_BY_MUSCLE)guide({t,d},'Stretch');
 for(const it of app.myWarmLib())guide(it,'Custom warm-up');
 for(const it of app.myStretchLib())guide(it,'Custom stretch');
 for(const it of [...Object.values(app.WU_CARDIO).flat(),...app.COOL_WALK]){
  const key=guide(it,'Cardio options');
  if(key!==guideAnimationId(it,0,new Set(['airbike'])))guide(it,'Air bike only',new Set(['airbike']));
 }
 for(const [tool,spots] of [['foam',app.ROLL_SPOTS],['ball',app.BALL_SPOTS]])for(const spot of Object.keys(spots))guide(app.rollItem(tool,spot),'Recovery tool');
 for(const kind of ['recovery','foam','bodyweight'])for(const item of app.guidedMoves(kind,null))tree(item,kind==='bodyweight'?'Rest day':kind);
 const rotation=new Set();
 for(let day=0;day<app.MOBILITY_FLOW.length;day++)for(const it of app.guidedMoves('mobility',null,day)){
  rotation.add(it.t);guide(it,'Mobility');
 }
 for(const [title] of app.MOBILITY_FLOW)assert(rotation.has(title),'Missing from mobility rotation '+title);
 for(const [t,d] of Object.values(app.BW_EASY))guide({t,d},'Light workout');
 for(const k of app.BW_REST)assert(app.BW_EASY[k],'Unknown rest day slot '+k);
 for(const [key,movement] of Object.entries(app.BW_MOVES)){
  for(const step of movement.steps)for(const id of step.ids)strength(id,'Progression · '+key,{cfg:{mv:key}},[step.label,step.note]);
  for(const id of movement.harder||[])strength(id,'Harder · '+key);
 }
 for(const [id,finish] of Object.entries(app.BW_FINISH)){
  assert(EX[id],'Unknown easier finish parent '+id);
  strength(finish.f,'Easier '+id,null,[finish.lab,finish.how]);
 }
 // Exercise the real phase builders and alternate lists at all levels, including forced steady swaps.
 for(const [mode] of app.C_STYLES)if(mode!=='mix')assert(Object.hasOwn(app.C_NAME,mode),'Missing cardio mode '+mode);
 const items=run(`(()=>{
  const list=[],eq=new Set(EQ_ALL);
  for(let level=0;level<=3;level++){
   cLevel=()=>level;lowImpact=()=>false;weekKeys=()=>['first','second'];weekIntervals=()=>0;
   for(const mode of Object.keys(C_NAME)){
    state.settings.cardio={style:mode};
    for(const item of [cWarmItem('first',eq),cAfterItem('first',eq,15),cAfterItem('second',eq,15)])list.push(item,...item.alts);
   }
  }
  return list;
 })()`);
 for(const it of items)for(let i=0;i<it.phases.length;i++){
  guide(it,it.cardio==='after'?'Finisher':'Cardio warm-up',all,i);
  if(it.mode==='bike')guide(it,'Air bike only',new Set(['airbike']),i);
 }
 for(const id of Object.keys(demos))assert(movements.has(id),'Unmapped approved demo '+id);
 for(const [label,id] of Object.entries({...app.POSE_ALIASES,...app.POSE_LIGHT,...app.POSE_CARDIO})){
  assert(movements.get(id)?.uses.has(label),'Unused or stale media route '+label+' -> '+id);
 }
 for(const id of Object.keys(questions))assert(movements.has(id),'Stale variation question '+id);
 const rows=[...movements.values()].sort((a,b)=>sort(a.id,b.id));
 for(const row of rows){
  row.uses=[...row.uses].map(([title,where])=>({title,where:[...where].sort()})).sort((a,b)=>sort(a.title,b.title));
  row.sourceHash=createHash('sha256').update([...evidence.get(row.id)].sort().join('\n')).digest('hex').slice(0,12);
 }
 return {rows,library,evidence,reviewCatalogue:{[referenceId]:'Athlete reference sheet',...Object.fromEntries(rows.map(r=>[r.id,r.name]))},strength:LIB.length,prep:PREP_LIB.length};
}
