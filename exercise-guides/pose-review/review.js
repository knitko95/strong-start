/* Standalone authoring UI. Review records never enter member/workout storage. */
(()=>{
 'use strict';
 const STORAGE_KEY='strongstart_pose_review_v1',DRAFT_KEY='strongstart_pose_review_notes_v1';
 const $=selector=>document.querySelector(selector),statusNames={'unreviewed':'Unreviewed','approved':'Approved','needs-changes':'Needs changes'};
 let publicDemos={};
 let hosted=false,exercises=[],mode='browser',token=null,selectedId=null,selectedVersionId=null,baseRevisions={},draftNotes={},disposeViewer=()=>{},busy=false,seedRevision='',background='light',viewMode='animation',compareOpen=false,storageSnapshot=null,referencePreviewURL=null;
 function node(tag,attributes={},...children){const e=document.createElement(tag);for(const [key,value] of Object.entries(attributes)){if(value===undefined||value===null)continue;if(key==='class')e.className=value;else if(key==='text')e.textContent=value;else if(key==='hidden')e.hidden=!!value;else e.setAttribute(key,String(value));}for(const child of children.flat()){if(child!==null&&child!==undefined)e.append(typeof child==='string'?document.createTextNode(child):child);}return e;}
 function message(text,error=false){const e=$('#message');e.textContent=text;e.hidden=!text;e.classList.toggle('error',error);}
 const clone=value=>JSON.parse(JSON.stringify(value));
 const now=()=>new Date().toISOString();
 const eventId=()=>typeof crypto.randomUUID==='function'?crypto.randomUUID():'review-'+Date.now()+'-'+Math.random().toString(36).slice(2);
 const selected=()=>exercises.find(e=>e.id===selectedId);
 const latest=e=>e.versions[e.versions.length-1];
 function reviewFor(exercise,version){
  if(!version)return {status:'unreviewed',note:''};
  if(exercise.review?.versionId===version.id)return exercise.review;
  const decision=[...(exercise.history||[])].reverse().find(event=>event.versionId===version.id&&['approved','needs-changes'].includes(event.status)&&!String(event.type||'').toLowerCase().includes('audit'));
  if(decision)return {versionId:version.id,status:decision.status,note:decision.note||'',updatedAt:decision.at};
  return {versionId:version.id,status:exercise.approvedVersionId===version.id?'approved':'unreviewed',note:''};
 }
 const versionStatus=(exercise,version)=>reviewFor(exercise,version).status;
 const status=e=>versionStatus(e,latest(e));
 const flagged=e=>latest(e)?.audit?.status==='needs-changes'||latest(e)?.audit?.findings?.some(f=>f.severity==='error'||f.severity==='warning')||latest(e)?.audit?.checks?.some(c=>c.result==='fail');
 const keyFor=(id,version)=>id+'@'+version;
 function safeURL(value,{image=false}={}){if(typeof value!=='string'||value.length>2048)throw Error('Invalid reference or image URL.');const u=new URL(value,location.href);if(image){if(u.origin!==location.origin||u.search||u.hash||!/^\/(?:exercise-guides\/poses\/assets\/[a-z0-9-]+\.[a-f0-9]{12}\.webp|workspace\/[a-z0-9-]+\/[a-zA-Z0-9/_.-]+)$/.test(u.pathname)||u.pathname.includes('..'))throw Error('Image is outside this authoring workspace.');}else if(!['https:','http:'].includes(u.protocol))throw Error('Reference link is not a web URL.');return u.href;}
 function validateRecords(bundle){
  if(!bundle||bundle.schemaVersion!==1||!Array.isArray(bundle.exercises)||bundle.exercises.length>1000)throw Error('Choose a schema-version 1 review export.');const ids=new Set();
  for(const record of bundle.exercises){
   if(!record||!/^[-a-z0-9]+$/.test(record.id)||ids.has(record.id)||typeof record.name!=='string'||!Number.isSafeInteger(record.revision)||record.revision<0||!Array.isArray(record.versions)||record.versions.length>100)throw Error('Invalid or duplicate exercise record.');ids.add(record.id);
   const versions=new Set();for(const version of record.versions){if(!version||typeof version.id!=='string'||versions.has(version.id)||!/^[a-f0-9]{64}$/.test(version.fingerprint)||!Array.isArray(version.frames))throw Error('Invalid exercise version.');window.StrongStartPoseFormat.playback(version);versions.add(version.id);for(const frame of version.frames){safeURL(frame.url,{image:true});if(!/^[a-f0-9]{64}$/.test(frame.sha256)||!Number.isInteger(frame.width)||!Number.isInteger(frame.height)||frame.width<1||frame.height<1||frame.width>8192||frame.height>8192||frame.durationMs!==undefined&&(!Number.isInteger(frame.durationMs)||frame.durationMs<100||frame.durationMs>3000))throw Error('Invalid pose frame.');}}
   if(!record.review||!Object.hasOwn(statusNames,record.review.status)||typeof record.review.note!=='string'||record.review.note.length>12000||record.review.versionId!==null&&!versions.has(record.review.versionId))throw Error('Invalid version-specific review.');
  }return bundle;
 }
 function checkImmutable(incoming,current){
  if(incoming.name!==current.name)throw Error('Exercise names cannot be changed through a review import.');
  if(JSON.stringify(incoming.versions)!==JSON.stringify(current.versions))throw Error('This export changes version data. Register candidates through the authoring workflow; review import only transfers decisions.');
  if(JSON.stringify(incoming.reviewReferences||[])!==JSON.stringify(current.reviewReferences||[]))throw Error('This export changes reference images. Attach images in the local workspace.');
  const v=current.versions.find(v=>v.id===incoming.review.versionId);if(incoming.review.versionId!==null&&!v)throw Error('The reviewed version is not registered in this workspace.');return v;
 }
 function decisionRecord(current,{versionId,fingerprint,status:decision,note},type='review'){
  const version=current.versions.find(v=>v.id===versionId);if(!version||version.fingerprint!==fingerprint)throw Error('The selected version changed. Refresh before reviewing it.');if(!['approved','needs-changes'].includes(decision))throw Error('Select an approval or request changes.');if(note.length>12000)throw Error('Keep review notes under 12,000 characters.');if(decision==='needs-changes'&&!note.trim())throw Error('Describe what needs to change before saving.');
  const next=clone(current),at=now();next.revision++;next.review={versionId,status:decision,note:note.trim(),updatedAt:at};if(decision==='approved')next.approvedVersionId=versionId;
  next.history=Array.isArray(next.history)?next.history:[];next.history.push({id:eventId(),at,type,versionId,status:decision,note:note.trim(),fingerprint});return next;
 }
 function persist(records=exercises){if(localStorage.getItem(STORAGE_KEY)!==storageSnapshot)throw Error('Another window changed review drafts. Your entered note is retained. Export your current reviews, then reload before saving again.');const serialized=JSON.stringify({schemaVersion:1,revision:seedRevision,baseRevisions,exercises:records});localStorage.setItem(STORAGE_KEY,serialized);storageSnapshot=serialized;}
 async function browserCommit(records){const write=()=>persist(records);if(navigator.locks?.request)return navigator.locks.request(STORAGE_KEY,write);return write();}
 function saveDrafts(){try{localStorage.setItem(DRAFT_KEY,JSON.stringify(draftNotes));}catch{message('Your note is still visible, but this browser could not save the draft. Export saved reviews before leaving.',true);}}
 function readDrafts(){try{const value=JSON.parse(localStorage.getItem(DRAFT_KEY)||'{}');if(value&&typeof value==='object'&&!Array.isArray(value))draftNotes=Object.fromEntries(Object.entries(value).filter(([k,v])=>typeof v==='string'&&v.length<=12000));}catch{draftNotes={};}}
 function setStorageNotice(){
  $('#storage-mode').textContent=mode==='workspace'?(hosted?'Connected to private hosted workspace':'Connected to local review workspace'):'Browser review drafts';
  $('#storage-detail').textContent=mode==='workspace'?(hosted?'Decisions and reference images save to the shared private workspace. Refresh to see changes from other computers.':'Decisions save to disk for your agents. Candidate registration and audit records stay version-specific.'):'Decisions save in this browser only. Export reviews to share with an agent or import into the local workspace. Clearing browser data removes unexported drafts.';
  $('#refresh-workspace').hidden=mode!=='workspace';
 }
 async function api(path,body){const r=await fetch('/api/pose-review/'+path,{method:body?'POST':'GET',cache:'no-store',headers:body?{'Content-Type':'application/json','X-Pose-Review-Token':token}:{},body:body?JSON.stringify(body):undefined});let data;try{data=await r.json();}catch{throw Error('The authoring service returned an unreadable response.');}if(!r.ok){const error=Error(data.error||data.message||(r.status===409?'This record changed in another agent or window. Refresh the workspace before saving.':'The workspace could not save this review.'));error.status=r.status;throw error;}return data;}
 async function load(){
  readDrafts();let data=await window.poseHosted?.connect();if(data===false)return;if(data){validateRecords(data);hosted=true;mode='workspace';token=data.token;}
  if(!data&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)){try{const r=await fetch('/api/pose-review/state',{cache:'no-store'});if(r.ok&&r.headers.get('content-type')?.includes('application/json')){const candidate=await r.json();if(candidate.mode==='workspace'&&candidate.token){validateRecords(candidate);data=candidate;mode='workspace';token=candidate.token;}}}catch{}}
  if(!data){const r=await fetch('seed.v1.json',{cache:'no-cache'});if(!r.ok)throw Error('The exercise review library could not be loaded.');data=validateRecords(await r.json());}
  try{const res=await fetch('../poses/catalogue.v1.json',{cache:'no-cache'});if(res.ok){const catalogue=await res.json();publicDemos={...catalogue.exercises,...catalogue.sequences};}}catch{/* Legacy versions can still be reviewed offline. */}
  exercises=clone(data.exercises);seedRevision=data.revision||'workspace';baseRevisions=Object.fromEntries(exercises.map(e=>[e.id,e.revision]));
  if(mode==='browser'){
   try{storageSnapshot=localStorage.getItem(STORAGE_KEY);const cached=JSON.parse(storageSnapshot||'null');if(cached){validateRecords(cached);let ignored=0;for(const saved of cached.exercises){const index=exercises.findIndex(e=>e.id===saved.id);if(index<0){ignored++;continue;}try{checkImmutable(saved,exercises[index]);exercises[index]={...exercises[index],revision:saved.revision,review:saved.review,approvedVersionId:saved.approvedVersionId,history:saved.history};if(Number.isSafeInteger(cached.baseRevisions?.[saved.id]))baseRevisions[saved.id]=cached.baseRevisions[saved.id];}catch{ignored++;}}if(ignored)message('Some older browser drafts no longer match registered versions. Their saved file has not been overwritten; export it before replacing those drafts.');}}
   catch{message('An older browser draft could not be read. The approved library is available; keep a backup of your previous export.',true);}
  }
  const params=new URLSearchParams(location.search),requested=exercises.find(e=>e.id===params.get('exercise'));selectedId=requested?.id||selectedId||exercises[0]?.id;
  const requestedFilter=params.get('review');if([...$('#review-filter').options].some(o=>o.value===requestedFilter))$('#review-filter').value=requestedFilter;else if(!requested&&exercises.some(e=>status(e)==='unreviewed'))$('#review-filter').value='pending';
  setStorageNotice();renderList();renderDetail();if(hosted)window.poseHosted.controls(api);
 }
 function renderList(){
  const query=$('#exercise-search').value.trim().toLowerCase(),filter=$('#review-filter').value;
  $('#status-counts').replaceChildren(...[['All exercises',exercises.length,'all'],['Approved',exercises.filter(e=>status(e)==='approved').length,'approved'],['Needs review',exercises.filter(e=>status(e)==='unreviewed').length,'pending'],['Needs changes',exercises.filter(e=>status(e)==='needs-changes').length,'needs-changes']].map(([label,count,value])=>{const b=node('button',{type:'button',class:'count-chip'+(value==='pending'?' review-queue':''),'aria-label':label+' ('+count+')','aria-pressed':String(filter===value)},node('strong',{text:count}),label);b.addEventListener('click',()=>{ $('#exercise-search').value='';$('#review-filter').value=value;updateList();});return b;}));
  const found=exercises.filter(e=>(e.name.toLowerCase().includes(query)||e.id.includes(query))&&(filter==='all'||filter==='pending'&&status(e)==='unreviewed'||filter==='flagged'&&flagged(e)||filter==='implemented'&&!!e.developmentVersionId||status(e)===filter));$('#result-count').textContent=String(found.length);
  if(!found.some(e=>e.id===selectedId)){selectedId=found[0]?.id||null;selectedVersionId=null;viewMode='animation';}
  $('#exercise-list').replaceChildren(...found.map(e=>{const b=node('button',{type:'button',class:'exercise-item','data-exercise-id':e.id,'aria-current':String(e.id===selectedId)},node('span',{class:'exercise-name',text:e.name}),node('span',{class:'exercise-meta'},node('span',{class:'tiny-dot '+status(e),'aria-hidden':'true'}),statusNames[status(e)],e.assignment?' · '+e.assignment.worker:''));b.addEventListener('click',()=>selectExercise(e.id));return b;}));
  if(!found.length)$('#exercise-list').append(node('p',{class:'empty-state',text:filter==='pending'&&!query?'No unreviewed demonstrations. Choose Needs changes to view your correction requests.':'No exercises match this view.'}));
 }
 function updateList(){renderList();renderDetail();const url=new URL(location.href);url.searchParams.set('review',$('#review-filter').value);if(selectedId)url.searchParams.set('exercise',selectedId);else url.searchParams.delete('exercise');history.replaceState(null,'',url);}
 function selectExercise(id){selectedId=id;selectedVersionId=null;viewMode='animation';compareOpen=false;const url=new URL(location.href);url.searchParams.set('exercise',id);history.replaceState(null,'',url);renderList();renderDetail();if(matchMedia('(max-width:650px)').matches){$('#exercise-detail').scrollIntoView({block:'start',behavior:'auto'});$('#exercise-title')?.focus({preventScroll:true});}}
 function renderDetail(){
  disposeViewer();disposeViewer=()=>{};if(referencePreviewURL){URL.revokeObjectURL(referencePreviewURL);referencePreviewURL=null;}const exercise=selected(),detail=$('#exercise-detail');if(!exercise){detail.replaceChildren(node('div',{class:'empty-state',text:'No exercise selected.'}));return;}
  const version=exercise.versions.find(v=>v.id===selectedVersionId)||latest(exercise);selectedVersionId=version?.id||null;
  const heading=node('div',{class:'detail-heading'},node('div',{},node('span',{class:'eyebrow',text:'MOVEMENT LIBRARY'}),node('h2',{id:'exercise-title',tabindex:'-1',text:exercise.name}),node('p',{class:'detail-subtitle',text:version?'Reviewing '+version.id:'Waiting for the first candidate'})),node('div',{class:'badges'},node('span',{class:'badge '+versionStatus(exercise,version),text:statusNames[versionStatus(exercise,version)]}),node('span',{class:'badge',text:version&&exercise.developmentVersionId===version.id?'On dev':'Not on dev'}),node('span',{class:'badge',text:version&&exercise.productionVersionId===version.id?'On production':'Not on production'})));
  detail.replaceChildren(heading);
  if(exercise.assignment)detail.append(node('p',{class:'assignment',text:'Assigned to '+exercise.assignment.worker+' · batch '+exercise.assignment.batch}));
  if(!version){detail.append(node('div',{class:'panel empty-state',text:'This exercise is queued. A generator must register a candidate before it can be reviewed.'}));renderReview(exercise,null);renderReferenceImages(exercise,null);renderHistory(exercise);return;}
  const selector=node('select',{id:'version-select','aria-label':'Exercise version'});for(const v of [...exercise.versions].reverse()){const option=node('option',{value:v.id,text:v.id+(v.id===exercise.approvedVersionId?' · approved':'')});option.selected=v.id===version.id;selector.append(option);}selector.addEventListener('change',()=>{selectedVersionId=selector.value;viewMode='animation';renderDetail();});
  const switcher=node('div',{class:'segmented','aria-label':'Pose view'});for(const [value,label] of [['animation','Animation'],...version.frames.map((_,i)=>['pose'+i,'Pose '+(i+1)])]){const b=node('button',{type:'button','data-view':value,'aria-pressed':String(viewMode===value),text:label});b.addEventListener('click',()=>{viewMode=value;renderDetail();});switcher.append(b);}
  const stage=node('div',{id:'pose-stage',class:'viewer-stage surface-'+background,role:'img','aria-label':exercise.name+' '+(viewMode==='animation'?version.frames.length+'-pose demonstration':'pose '+(Number(viewMode.slice(4))+1))});const imgs=version.frames.map((frame,index)=>{const img=node('img',{src:safeURL(frame.url,{image:true}),alt:'',width:frame.width,height:frame.height});img.hidden=index!==0;img.addEventListener('error',()=>{if(!stage.querySelector('.load-error'))stage.append(node('p',{class:'load-error',text:'This pose image is unavailable here. Refresh the workspace to reload the registered candidate assets.'}));});stage.append(img);return img;});
  const backgrounds=node('div',{class:'background-choice'},node('span',{text:'Background'}));for(const [value,label] of [['light','Light'],['dark','Dark'],['checker','Checkerboard']]){const b=node('button',{type:'button',class:'swatch surface-'+value,'aria-label':label+' background','aria-pressed':String(background===value)});b.addEventListener('click',()=>{background=value;stage.className='viewer-stage surface-'+background;detail.querySelector('.review-tile').className='review-tile surface-'+background;detail.querySelectorAll('.swatch').forEach(s=>s.setAttribute('aria-pressed',String(s===b)));detail.querySelectorAll('.compare-poses').forEach(s=>s.className='compare-poses surface-'+background);});backgrounds.append(b);}
  detail.append(node('div',{class:'viewer-card'},node('div',{class:'viewer-toolbar'},node('label',{class:'version-label'},'Version',selector),switcher),stage,node('div',{class:'viewer-bottom'},node('p',{class:'viewer-note',id:'playback-note',text:'Automatic · 0.9 seconds per pose'}),backgrounds),node('div',{class:'fingerprint',text:'Exact version · '+version.fingerprint})));
  setupViewer(stage,imgs,version,exercise.id);
  const stopPlayback=disposeViewer,stopFraming=fitPosePair(stage,imgs);disposeViewer=()=>{stopPlayback();stopFraming();};
  renderReview(exercise,version);
  renderReferenceImages(exercise,version);
  renderComparison(exercise,version);
  const columns=node('div',{class:'columns'});columns.append(collapsedPanel(renderConstraints(version),'Generation brief','generation-brief'),collapsedPanel(renderAudit(version),'Independent audit','independent-audit'));detail.append(columns);
  renderHistory(exercise);
 }
 function collapsedPanel(panel,title,id){panel.querySelector('h3')?.remove();return node('details',{class:'panel secondary-panel',id},node('summary',{text:title}),node('div',{class:'disclosure-content'},...panel.childNodes));}
 function setupViewer(stage,imgs,version,exerciseId){
  const format=window.StrongStartPoseFormat,note=$('#playback-note'),settings=format.playback(version);
  const inspect=viewMode.startsWith('pose')?Math.min(Number(viewMode.slice(4)),imgs.length-1):null;
  const tile=node('div',{class:'review-tile surface-'+background}),caption=node('p',{class:'viewer-note'});
  const replay=node('button',{type:'button',class:'secondary',text:'Replay setup',hidden:settings.mode!=='hold'||inspect!==null});
  const sizes=node('div',{class:'tile-examples'},tile,caption,replay);
  stage.after(sizes);
  let disposed=false,player;
  const start=()=>{
   player?.dispose();
   player=format.play(stage,version,(phase,{mode,ended,reduced,timingMs})=>{
    imgs.forEach((img,i)=>img.hidden=i!==phase);
    replay.disabled=reduced;
    const label=inspect!==null?'Inspect pose '+(phase+1):mode==='still'?'Still':reduced?'Reduced motion · pose '+(phase+1):
     mode==='hold'?(ended?'Final position held':'Setup, then hold'):'Repeat';
    note.textContent=label+(mode==='still'?'':' · '+timingMs.join(' / ')+' ms');
   },{inspect});
  };
  replay.addEventListener('click',start);
  const published=publicDemos[exerciseId];
  const matches=published&&published.frames.length===version.frames.length&&published.frames.every((f,i)=>[f.sha256,f.sourceSha256].includes(version.frames[i].sha256));
  const chosen=version.preview?.frame??(matches?published.preview.frame:settings.frame);
  caption.textContent=(version.preview?'Proposed tile':matches?'App tile':'Suggested tile')+' · pose '+(chosen+1)+' · 46 px';
  // Do not start a short setup while its later poses are still downloading.
  note.textContent='Loading poses…';
  Promise.all(imgs.map(image=>image.decode())).then(()=>{
   if(disposed)return;
   if(imgs.some((img,i)=>img.naturalWidth!==version.frames[i].width||img.naturalHeight!==version.frames[i].height)){
    note.textContent='Pose dimensions differ from this version. Check the files before approval.';return;
   }
   start();
   try{
    const {canvas}=format.tile(imgs[chosen]);
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Exercise tile, pose '+(chosen+1));
    tile.dataset.frame=String(chosen);tile.replaceChildren(canvas);
   }catch{caption.textContent='Tile unavailable. Check the selected pose.';}
  },()=>{if(!disposed)note.textContent='Check the pose files and refresh before reviewing.';});
  disposeViewer=()=>{disposed=true;player?.dispose();};
 }
 // Fit the union of all silhouettes so animation keeps one camera and scale.
 function fitPosePair(stage,imgs){
  let bounds=null,disposed=false;
  function layout(){if(!bounds||disposed)return;const {x,y,w,h}=bounds,pad=12,scale=Math.min((stage.clientWidth-pad*2)/w,(stage.clientHeight-pad*2)/h);for(const img of imgs){Object.assign(img.style,{padding:'0',objectFit:'fill',width:scale+'px',height:scale*(img.naturalHeight/img.naturalWidth)+'px',left:((stage.clientWidth-w*scale)/2-x*scale)+'px',top:((stage.clientHeight-h*scale)/2-y*scale)+'px'});}stage.dataset.framing='paired-content';}
  function measure(){if(disposed||!imgs.every(img=>img.complete&&img.naturalWidth))return;try{let left=1,top=1,right=0,bottom=0;for(const img of imgs){const canvas=document.createElement('canvas');canvas.width=384;canvas.height=Math.max(1,Math.round(384*img.naturalHeight/img.naturalWidth));const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(data[(y*canvas.width+x)*4+3]>8){left=Math.min(left,x/canvas.width);right=Math.max(right,(x+1)/canvas.width);top=Math.min(top,y/canvas.width);bottom=Math.max(bottom,(y+1)/canvas.width);}}if(right>left&&bottom>top){bounds={x:left,y:top,w:right-left,h:bottom-top};layout();}}catch{/* Original contain view remains available if pixels cannot be read. */}}
  imgs.forEach(img=>img.addEventListener('load',measure));const observer=new ResizeObserver(layout);observer.observe(stage);measure();return()=>{disposed=true;observer.disconnect();imgs.forEach(img=>img.removeEventListener('load',measure));};
 }
 function renderComparison(exercise,version){
  const approved=exercise.versions.find(v=>v.id===exercise.approvedVersionId),button=node('button',{type:'button',id:'compare-toggle',class:'secondary','aria-expanded':String(compareOpen),text:'Compare with approved'}),body=node('div',{id:'compare-panel',hidden:!compareOpen});
  button.addEventListener('click',()=>{compareOpen=!compareOpen;button.setAttribute('aria-expanded',String(compareOpen));body.hidden=!compareOpen;if(compareOpen&&!body.childElementCount)fill();});
  function fill(){if(!approved){body.append(node('p',{class:'muted',text:'There is no approved version to compare yet.'}));return;}if(approved.id===version.id)body.append(node('p',{class:'muted',text:'You are viewing the approved version. Register a candidate to compare revisions.'}));const grid=node('div',{class:'compare-grid'});for(const [label,v] of [['Selected · '+version.id,version],['Approved · '+approved.id,approved]]){const poses=node('div',{class:'compare-poses surface-'+background});v.frames.forEach((frame,i)=>poses.append(node('figure',{class:'compare-frame'},node('img',{src:safeURL(frame.url,{image:true}),alt:label+', pose '+(i+1),width:frame.width,height:frame.height,loading:'lazy'}),node('figcaption',{text:'Pose '+(i+1)}))));grid.append(node('div',{class:'compare-version'},node('div',{class:'compare-label',text:label}),poses));}body.append(grid);}
  if(compareOpen)fill();$('#exercise-detail').append(node('section',{class:'panel compare'},node('div',{class:'compare-head'},node('h3',{text:'Version comparison'}),button),body));
 }
 function renderConstraints(version){
  const panel=node('section',{class:'panel'},node('h3',{text:'Generation brief'}));if(version.constraints?.length)panel.append(node('ul',{class:'constraint-list'},...version.constraints.map(text=>node('li',{text}))));else panel.append(node('p',{text:'Exercise-specific constraints have not been recorded yet.'}));panel.append(node('h3',{text:'References'}));
  if(!version.references?.length)panel.append(node('p',{text:'No reference is attached to this version. Add a form reference before generating a revision.'}));
  for(const ref of version.references||[]){const item=node('div',{class:'reference-item'},node('strong',{text:ref.label||'Reference'}));if(ref.note)item.append(node('p',{text:ref.note}));if(ref.url){try{const href=safeURL(ref.url);const u=new URL(href);if(u.origin===location.origin&&u.pathname.startsWith('/workspace/')){const b=node('button',{type:'button',class:'secondary',text:'Show reference'});b.addEventListener('click',()=>{if(item.querySelector('img')){item.querySelector('img').remove();b.textContent='Show reference';}else{item.append(node('img',{class:'reference-image',src:href,alt:ref.label||'Exercise form reference',loading:'lazy'}));b.textContent='Hide reference';}});item.append(b);}else item.append(node('a',{href,target:'_blank',rel:'noopener noreferrer',text:'Open reference ↗'}));}catch{item.append(node('p',{text:'Reference link unavailable.'}));}}panel.append(item);}return panel;
 }
 function renderAudit(version){const audit=version.audit||{},panel=node('section',{class:'panel'},node('div',{class:'audit-summary'},node('h3',{text:'Independent audit'}),node('span',{class:'badge '+(audit.status==='needs-changes'?'flagged':''),text:audit.status==='passed'?'Audit passed':audit.status==='needs-changes'?'Findings to review':'Not audited'})));
  panel.append(node('p',{text:audit.reviewer?'Reviewed by '+audit.reviewer:'Owner artwork approval is preserved. A separate technique audit has not been recorded.'}));
  const checklist=audit.checks?.length?audit.checks:[['variation','Exercise variation and start/finish match'],['anatomy','Limb count, joints and hand anatomy'],['grip','Hand contact and wrist alignment'],['form','Movement against form notes and references'],['perspective','Equipment perspective and fixed camera'],['fixed-elements','Stable and intended moving regions'],['transparency','Transparency, clipping and identity'],['readability','Movement reads clearly in both poses']].map(([id,label])=>({id,label,result:'not-checked'}));for(const check of checklist){panel.append(node('div',{class:'audit-check'},node('span',{class:'check-symbol '+check.result,'aria-label':check.result.replaceAll('-',' '),text:check.result==='pass'?'✓':check.result==='fail'?'!':'○'}),node('div',{},node('span',{text:check.label||check.id}),check.note?node('p',{text:check.note}):null)));}
  for(const finding of audit.findings||[])panel.append(node('p',{class:'finding '+finding.severity,text:finding.text}));for(const limitation of audit.limitations||[])panel.append(node('p',{text:limitation}));panel.append(node('p',{text:'Playback and file checks do not establish correct exercise technique.'}));return panel;
 }
 function renderReferenceImages(exercise,version){
  const panel=node('section',{class:'panel review-panel reference-panel'},node('h3',{text:'Your reference images'}),node('p',{text:'Add form examples or correction details for this exercise. Agents must review these alongside the detailed exercise notes. Images apply across revisions; adding one does not approve or change the demonstration.'}));
  const refs=exercise.reviewReferences||[];
  const existingImages=(version?.references||[]).filter(ref=>ref.url?.startsWith('/workspace/'));
  if(existingImages.length){const originals=node('div',{class:'reference-gallery'});for(const ref of existingImages)originals.append(node('figure',{class:'reference-card'},node('a',{href:safeURL(ref.url,{image:true}),target:'_blank',rel:'noopener noreferrer','aria-label':'Open '+ref.label+' full size'},node('img',{src:safeURL(ref.url,{image:true}),alt:ref.label,loading:'lazy'})),node('figcaption',{},node('strong',{text:ref.label}),ref.note?node('p',{text:ref.note}):null)));panel.append(originals);}
  if(refs.length){
   const gallery=node('div',{class:'reference-gallery'});
   for(const ref of refs){
    const caption=node('figcaption',{},node('strong',{text:ref.label}),ref.note?node('p',{text:ref.note}):null,node('p',{class:'muted',text:'Added '+formatDate(ref.createdAt)+(ref.sourceVersionId?' while viewing '+ref.sourceVersionId:' before the first candidate')}));
    gallery.append(node('figure',{class:'reference-card'},node('a',{href:safeURL(ref.url,{image:true}),target:'_blank',rel:'noopener noreferrer','aria-label':'Open '+ref.label+' full size'},node('img',{src:safeURL(ref.url,{image:true}),alt:ref.label,loading:'lazy'})),caption));
   }panel.append(gallery);
  }else if(!existingImages.length)panel.append(node('p',{text:'No reference image attached yet.'}));
  if(mode!=='workspace'){panel.append(node('p',{text:'To save reference images for your agents, open the local review workspace. This hosted preview does not upload images.'}),node('a',{class:'button secondary',href:'http://127.0.0.1:8734/exercise-guides/pose-review/?exercise='+exercise.id,text:'Open local review workspace'}));$('#exercise-detail').append(panel);return;}
  const file=node('input',{id:'reference-file',type:'file',accept:'image/png,image/jpeg,image/webp'}),label=node('input',{id:'reference-label',type:'text',maxlength:'200',placeholder:'e.g. Correct wrist position'}),note=node('textarea',{id:'reference-guidance',maxlength:'3000',placeholder:'What should the agent follow in this image?'}),preview=node('img',{class:'reference-upload-preview',alt:'Selected reference image preview',hidden:true}),upload=node('button',{id:'add-reference',type:'button',class:'primary',text:'Add reference image'}),feedback=node('p',{role:'status','aria-live':'polite'});
  upload.disabled=refs.length>=20;panel.append(node('p',{text:'PNG, JPEG or WebP · up to 5 MB per image · 20 images per exercise. '+(hosted?'Saved in the shared private workspace.':'Saved privately on this computer.')}),node('label',{for:'reference-file',text:'Reference image'}),file,preview,node('label',{for:'reference-label',text:'Image label'}),label,node('label',{for:'reference-guidance',text:'Guidance for agents (optional)'}),note,upload,feedback);
  file.addEventListener('change',()=>{if(referencePreviewURL)URL.revokeObjectURL(referencePreviewURL);referencePreviewURL=null;preview.hidden=true;feedback.textContent='';const chosen=file.files[0];if(!chosen)return;if(!['image/png','image/jpeg','image/webp'].includes(chosen.type)||chosen.size>5_000_000){feedback.textContent='Choose a PNG, JPEG or WebP image no larger than 5 MB.';return;}referencePreviewURL=URL.createObjectURL(chosen);preview.src=referencePreviewURL;preview.hidden=false;if(!label.value.trim())label.value=chosen.name.replace(/\.[^.]+$/,'').slice(0,200);});
  upload.addEventListener('click',async()=>{
   const chosen=file.files[0];if(!chosen||!label.value.trim()){feedback.textContent='Choose an image and add a label.';return;}if(!['image/png','image/jpeg','image/webp'].includes(chosen.type)||chosen.size>5_000_000){feedback.textContent='Choose a PNG, JPEG or WebP image no larger than 5 MB.';return;}
   upload.disabled=true;feedback.textContent='Saving reference image…';
   try{const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Could not read this image.'));reader.readAsDataURL(chosen);});const decoded=new Image();decoded.src=data;await decoded.decode();if(decoded.naturalWidth>8192||decoded.naturalHeight>8192||decoded.naturalWidth*decoded.naturalHeight>32_000_000)throw Error('Use an image up to 8192 pixels per side and 32 megapixels.');
    const current=exercises.find(e=>e.id===exercise.id);const result=await api('reference-images',{id:exercise.id,expectedRevision:current.revision,versionId:version?.id||null,fingerprint:version?.fingerprint||null,label:label.value.trim(),note:note.value,image:data.slice(data.indexOf(',')+1)});validateRecords({schemaVersion:1,exercises:[result.record]});exercises=exercises.map(e=>e.id===result.record.id?result.record:e);baseRevisions[result.record.id]=result.record.revision;
    if(selectedId===exercise.id){renderList();renderDetail();}message('Reference image saved privately for '+exercise.name+'. Your review note and approval are unchanged.');
   }catch(error){feedback.textContent=error.status===409?error.message+' Your selected image and guidance are retained. Use Refresh workspace, then select the image again before retrying.':error.message;upload.disabled=false;}
  });$('#exercise-detail').append(panel);
 }
 function renderReview(exercise,version){
  const panel=node('section',{class:'panel review-panel'},node('h3',{text:'Your review'}),node('p',{class:'review-description',text:version?'Your decision applies to this exact version. It does not replace the app asset or publish a release.':'Review becomes available when a candidate has been registered.'}));
  const review=reviewFor(exercise,version),draftKey=keyFor(exercise.id,version?.id),value=Object.hasOwn(draftNotes,draftKey)?draftNotes[draftKey]:review.note;
  const textarea=node('textarea',{id:'review-note',placeholder:'Describe exactly what should change, and what must stay fixed. Use anatomical left/right and name the pose.',maxlength:12000});textarea.value=value||'';textarea.disabled=!version;textarea.addEventListener('input',()=>{draftNotes[draftKey]=textarea.value;saveDrafts();});
  const approve=node('button',{id:'approve',type:'button',class:'approve',text:'Approve version'}),changes=node('button',{id:'needs-changes',type:'button',text:'Needs changes'});approve.disabled=changes.disabled=!version||busy;approve.addEventListener('click',()=>saveDecision('approved'));changes.addEventListener('click',()=>saveDecision('needs-changes'));
  panel.append(node('label',{for:'review-note',text:'Notes for the next revision'}),textarea,node('div',{class:'review-actions'},approve,changes));if(review.updatedAt)panel.append(node('p',{class:'review-saved',text:statusNames[review.status]+' · '+formatDate(review.updatedAt)+(mode==='workspace'?(hosted?' · saved to shared workspace':' · saved to disk'):' · saved in this browser')}));$('#exercise-detail').append(panel);
 }
 function formatDate(value){const date=new Date(value);return Number.isNaN(date.valueOf())?String(value):date.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});}
 function renderHistory(exercise){const history=node('ol',{class:'history-list'});for(const event of [...(exercise.history||[])].reverse()){const text=event.status?statusNames[event.status]||event.status:event.type==='seed'?'Approved starting version':event.type?.replaceAll('-',' ')||'Version event';history.append(node('li',{class:'history-event'},node('strong',{text}),node('time',{datetime:event.at,text:formatDate(event.at)}),node('code',{text:event.versionId||''}),event.note?node('p',{text:event.note}):null));}if(!history.childElementCount)history.append(node('p',{class:'muted',text:'No review history recorded.'}));$('#exercise-detail').append(collapsedPanel(node('section',{},history),'Decision history','decision-history'));}
 async function saveDecision(decision){
  if(busy)return;const exercise=selected(),version=exercise?.versions.find(v=>v.id===selectedVersionId);if(!version)return;const note=$('#review-note').value,payload={id:exercise.id,expectedRevision:exercise.revision,versionId:version.id,fingerprint:version.fingerprint,status:decision,note};
  try{decisionRecord(exercise,payload);busy=true;$('#approve').disabled=$('#needs-changes').disabled=true;let record;
   if(mode==='workspace'){
    const fresh=validateRecords(hosted?{schemaVersion:1,exercises:[(await api('record?id='+encodeURIComponent(exercise.id))).record]}:await api('state'));
    const current=fresh.exercises.find(e=>e.id===exercise.id),currentVersion=current?.versions.find(v=>v.id===version.id);
    if(!currentVersion||currentVersion.fingerprint!==version.fingerprint||latest(current)?.id!==latest(exercise)?.id||JSON.stringify(current.review)!==JSON.stringify(exercise.review)||JSON.stringify(current.reviewReferences||[])!==JSON.stringify(exercise.reviewReferences||[]))throw Object.assign(Error('The candidate, review or references changed. Refresh and review them before saving.'),{status:409});
    token=fresh.token||token;payload.expectedRevision=current.revision;
    record=(await api('decision',payload)).record;validateRecords({schemaVersion:1,exercises:[record]});baseRevisions[record.id]=record.revision;
   }else{record=decisionRecord(exercise,payload);const next=exercises.map(e=>e.id===record.id?record:e);await browserCommit(next);}
   exercises=exercises.map(e=>e.id===record.id?record:e);delete draftNotes[keyFor(exercise.id,version.id)];saveDrafts();message(decision==='approved'?'Review saved: version approved. App integration and publication remain separate.':'Review saved: changes requested. The approved artwork remains preserved.');busy=false;renderList();renderDetail();
  }catch(error){busy=false;message(error.status===409?error.message+' Your entered note is retained. Use Refresh workspace, then review the current record.':error.message,true);$('#approve').disabled=$('#needs-changes').disabled=false;}
 }
 async function refreshWorkspace(){if(mode!=='workspace')return;try{const data=validateRecords(hosted?await window.poseHosted.state():await api('state'));exercises=clone(data.exercises);token=data.token||token;baseRevisions=Object.fromEntries(exercises.map(e=>[e.id,e.revision]));renderList();renderDetail();message('Workspace refreshed. Unsaved notes are retained; check the selected version before saving.');}catch(e){message(e.message,true);}}
 function exportReviews(){try{const blob=new Blob([JSON.stringify({schemaVersion:1,revision:seedRevision,exportedAt:now(),baseRevisions,exercises},null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=node('a',{href:url,download:'strong-start-pose-reviews-'+new Date().toISOString().slice(0,10)+'.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Review export downloaded. It archives decision history and version metadata. Import transfers the latest saved decision for each exercise; unsaved note edits and image files are not included.');}catch(e){message('Could not export reviews: '+e.message,true);}}
 async function importReviews(file){if(hosted){message('Review imports are disabled here. Review the exact shared version directly; export is available for backup.',true);return;}
  if(!file)return;try{if(file.size>8*1024*1024)throw Error('Review exports must be smaller than 8 MB.');const bundle=validateRecords(JSON.parse(await file.text()));if(!bundle.baseRevisions||typeof bundle.baseRevisions!=='object')throw Error('This export is missing base revisions needed to detect conflicts.');
   const changed=[];for(const incoming of bundle.exercises){const current=exercises.find(e=>e.id===incoming.id);if(!current)throw Error('Exercise '+incoming.id+' is not registered. Add it through the coordinator workflow first.');checkImmutable(incoming,current);if(JSON.stringify(incoming.review)===JSON.stringify(current.review))continue;if(!['approved','needs-changes'].includes(incoming.review.status))continue;if(bundle.baseRevisions[incoming.id]!==current.revision)throw Error('Import conflict for '+current.name+'. This workspace changed after the export began. Keep the export and reconcile the notes before importing.');changed.push(incoming);}
   if(!changed.length){message('No new review decisions to import. Registered artwork and existing reviews are unchanged.');return;}
   if(!confirm('Import '+changed.length+' version-specific review decision'+(changed.length===1?'':'s')+'? Existing history and registered artwork will be preserved.'))return;
   if(mode==='workspace'){const data=await api('import',{records:changed,expectedRevisions:Object.fromEntries(changed.map(e=>[e.id,exercises.find(c=>c.id===e.id).revision]))});validateRecords({schemaVersion:1,exercises:data.exercises});const imported=new Map(data.exercises.map(e=>[e.id,e]));exercises=exercises.map(e=>imported.get(e.id)||e);for(const e of data.exercises)baseRevisions[e.id]=e.revision;}
   else{const replacements=new Map(changed.map(incoming=>{const current=exercises.find(e=>e.id===incoming.id),v=current.versions.find(v=>v.id===incoming.review.versionId);return [incoming.id,decisionRecord(current,{...incoming.review,fingerprint:v.fingerprint},'review-import')];}));const next=exercises.map(e=>replacements.get(e.id)||e);await browserCommit(next);exercises=next;}
   message('Imported '+changed.length+' review decision'+(changed.length===1?'':'s')+'. No candidate assets were replaced or published.');renderList();renderDetail();
  }catch(error){message('Import not applied: '+error.message,true);}finally{$('#import-reviews').value='';}
 }
 $('#exercise-search').addEventListener('input',updateList);$('#review-filter').addEventListener('change',updateList);$('#export-reviews').addEventListener('click',exportReviews);$('#import-reviews').addEventListener('change',event=>importReviews(event.target.files[0]));$('#refresh-workspace').addEventListener('click',refreshWorkspace);
 window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY&&mode==='browser')message('Another window changed review drafts. Export your current reviews before reloading so notes are not lost.',true);});
 load().catch(error=>{message(error.message,true);$('#storage-mode').textContent='Review library unavailable';$('#exercise-detail').replaceChildren(node('div',{class:'panel empty-state',text:'The review library could not be loaded. Refresh when the seed catalogue or local workspace is available.'}));});
})();
