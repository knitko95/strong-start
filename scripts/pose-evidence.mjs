// Read-only authoring lookup. A matching ID locates evidence, never establishes correct form.
import {readFileSync} from 'node:fs';
import {inventory} from './lib/pose-inventory.mjs';
import {validId} from './lib/pose-review-core.mjs';

const read=file=>readFileSync(new URL('../docs/'+file,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const json=file=>JSON.parse(read(file));
const cardioKeys={
 'easy-walk':['walking-and-treadmill-walking'],'incline-walk':['walking-and-treadmill-walking'],'treadmill-walk':['walking-and-treadmill-walking'],
 'walk-or-jog':['walking-and-treadmill-walking','jogging-and-running'],jog:['jogging-and-running'],'easy-marching':['marching-and-high-knees'],
 'jumping-jacks-and-high-knees':['jumping-jacks','marching-and-high-knees'],'jumping-jacks-and-marching':['jumping-jacks','marching-and-high-knees']
};
const app=inventory(),requested=process.argv[2];
if(!requested||requested==='--help'){
 console.log('node scripts/pose-evidence.mjs ARTWORK_ID | --check   (local, read only)');
 process.exit(requested?0:1);
}
const guides=json('exercise-technique/guides.json').guides;
const strength=json('exercise-technique/catalog.json').exercises;
const cardio=json('exercise-technique/cardio.json').types;
const sources=json('exercise-technique/sources.json').sources,visual=json('exercise-visuals/entries.json').entries;
const media=json('exercise-visuals/media.json').media;
const candidates=['EXERCISE-SOURCES.md','LIBRARY-ADDITIONS-2026-12-09.md','LIBRARY-ADDITIONS-2026-12-27.md','pose-authoring/evidence-2026-12-26.md'];
const entries=candidates.flatMap(file=>{
 const lines=read(file).split('\n'),refs=new Map();
 for(const line of lines){
  const m=line.match(/^\[([^\]]+)\]:/);
  if(m)refs.set(m[1],line);
 }
 return lines.flatMap((line,i)=>{
  if(!line.startsWith('| '))return [];
  const [,name,column,label]=line.split('|').map(s=>s.trim());
  const key=column.match(/^\x60([a-z0-9-]+)\x60$/)?.[1];
  const links=[...line.matchAll(/\]\[([^\]]+)\]/g)].map(m=>refs.get(m[1])).filter(Boolean);
  const match=key&&['Direct','Partial','Resolve'].includes(label)?label:undefined;
  return [{name,key,column,record:{document:'docs/'+file,line:i+1,match,entry:line,links}}];
 });
});
const briefs=read('pose-authoring/pilot.md').split(/^## /m);
function lookup(row){
 const id=row.id;
 const names=new Set(row.uses.map(u=>u.title));
 const howTo=new Map();
 const evidence=Array.from(app.evidence.get(id)).sort().map(s=>JSON.parse(s));
 for(const [where,title,values] of evidence){
  if(values===null)continue;
  const item={title};
  if(where==='Strength'||where.startsWith('Base exercise ')){
   [item.cue,item.equipment,item.requirements,item.mode,item.unilateral,item.steps]=values;
  }else if(where.startsWith('Easier ')||where.startsWith('Progression')||where.startsWith('Equipment')||where.startsWith('Saved ID')){
   item.details=values;
  }else{
   [item.dose,item.how,item.gear,item.type,item.roll,item.mode,item.phase,item.timerOptions]=values;
  }
  const key=JSON.stringify(item);
  if(!howTo.has(key))howTo.set(key,{...item,contexts:[]});
  howTo.get(key).contexts.push(where);
 }
 const baseIds=new Set(evidence.map(([where])=>where).filter(w=>w.startsWith('Base exercise ')).map(w=>w.slice('Base exercise '.length)));
 const notes=[
  ...strength.filter(e=>e.id===id||baseIds.has(e.id)),
  ...guides.filter(e=>names.has(e.name)),
  ...cardio.filter(e=>e.id===id||cardioKeys[id]?.includes(e.id))
 ];
 const historical=notes.map(note=>{
  const ref=visual.find(v=>v.id===note.id&&v.kind===note.kind);
  return {
   via:note.id===id?'id':note.kind==='guide'?'title':note.kind==='cardio'?'cardio family':'base exercise',
   document:'docs/exercise-technique/'+note.document+'#'+note.id,technique:note,
   sourceLeads:note.sourceIds.map(key=>sources[key]||{id:key,unresolved:true}),
   visualRecord:ref||null,mediaLeads:ref?[ref.image,ref.video].filter(Boolean).map(key=>media[key]||{id:key,unresolved:true}):[]
  };
 });
 const register=[];
 for(const {key,name,column,record} of entries){
  const via=key===id?'id':baseIds.has(key)?'base exercise':
   names.has(name)&&!column.startsWith('\x60')?'title':record.entry.includes('pose-authoring/pilot.md#'+id+')')?'pilot':null;
  if(via)register.push({...record,via});
 }
 const pilot=briefs.find(s=>s.includes('\x60'+id+'\x60 \u00b7 \x60'));
 return {
  id,name:row.name,sourceHash:row.sourceHash,libraryIds:row.libraryIds,integrated:row.integrated,variationCheck:row.question||null,
  uses:row.uses,appInstructions:[...howTo.values()],pilotBrief:pilot?.trim()||null,
  caution:'Historical references can cover a different variation. Check the current equipment, instructions, dates and media. Record missing or unviewed evidence. No exercise or image is cleared by this lookup.',
  historical,register,
  next:row.question||((historical.length||register.length)?'Read the full cited records and independently verify the actual variation.':'No directly indexed evidence. Resolve the variation with specific sources and update the source register before generation.')
 };
}

if(requested==='--check'){
 const rows=app.rows.map(lookup);
 const missing=rows.filter(r=>!r.historical.length&&!r.register.length);
 const problems=rows.filter(r=>!r.appInstructions.length);
 const indexed=rows.filter(r=>r.register.some(item=>item.via==='id'&&item.match));
 const report={
  movements:rows.length,withHistoricalNotes:rows.filter(r=>r.historical.length).length,
  withRegisterOnly:rows.filter(r=>!r.historical.length&&r.register.length).length,
  additionalComparisons:indexed.length,
  variationChecks:rows.filter(r=>r.variationCheck).length,
  briefs:rows.filter(r=>r.pilotBrief).map(r=>r.id),
  missingEvidence:missing.map(r=>r.id),missingAppContext:problems.map(r=>r.id),
  scope:'Checks that records can be found. Read the sources and verify each variation and pose separately.'
 };
 console.log(JSON.stringify(report,null,2));
 if(missing.length||problems.length)process.exitCode=1;
}else{
 const id=app.library.get(requested)||requested;
 const row=app.rows.find(r=>r.id===id);
 if(!validId(id)||!row){console.error('Unknown movement. Look up the artwork ID in docs/pose-authoring/coverage.md');process.exit(1);}
 console.log(JSON.stringify(lookup(row),null,2));
}
