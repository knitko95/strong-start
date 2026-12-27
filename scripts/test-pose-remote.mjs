// Exercise the actual CLI against a local in-memory HTTP fixture. No live records or credentials.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {createRequire} from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import {candidateVersion,sha,validateRecord,validateSubmission,auditChecks} from './lib/pose-review-core.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const dir=fs.mkdtempSync(path.join(fs.realpathSync(tmpdir()),'strong-start-synthetic-'));
const id='synthetic-test',files=new Map(),issued=Date.now(),events=[];
let record={id,name:'Demo',revision:1,assignment:{worker:'generator',batch:'test'},versions:[],approvedVersionId:null,developmentVersionId:null,
 productionVersionId:null,review:{versionId:null,status:'unreviewed',note:''},history:[]};
const local=name=>path.join(dir,name);
const json=(file,data)=>fs.writeFileSync(local(file),JSON.stringify(data));
const token=n=>'pose_'+n.repeat(64);
let interrupt=true,corrupt=false,changed=false;
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),action=url.pathname.split('/').at(-1);
 const reply=(body,status=200)=>{
  res.writeHead(status,{'Content-Type':Buffer.isBuffer(body)?'application/octet-stream':'application/json'});
  res.end(Buffer.isBuffer(body)?body:JSON.stringify(body));
 };
 try{
  const worker=req.headers.authorization==='Bearer '+token('a')?'generator':req.headers.authorization==='Bearer '+token('b')?'reviewer':null;
  if(!worker)return reply({error:'Invalid synthetic auth'},401);
  const chunks=[];for await(const data of req)chunks.push(data);
  const bytes=Buffer.concat(chunks),input=action!=='file'&&bytes.length?JSON.parse(bytes):null;
  events.push(req.method+' '+action);
  if(action==='state'){
   const meta={role:'agent',hosted:true,worker,expires:issued+3600000};
   if(url.searchParams.get('summary')==='1')return reply({...meta,records:1});
   if(url.searchParams.get('after')==='')return reply({...meta,exercises:[record],next:id});
   if(url.searchParams.get('after')===id)return reply({...meta,exercises:[{...record,id:'synthetic-two'}],next:null});
   return reply({error:'Use a page cursor'},400);
  }
  if(action==='record'){assert.equal(url.searchParams.get('id'),id);return reply({record});}
  if(action==='files')return reply({files:[...files].map(([path,b])=>({path,size:b.length,digest:sha(b)}))});
  if(action==='file'){
   const key=url.searchParams.get('path');
   if(req.method==='PUT'){
    assert.equal(worker,'generator');
    if(interrupt&&key.endsWith('frame-1.webp')){interrupt=false;return reply({error:'Interrupted'},503);}
    if(files.has(key))assert.equal(sha(files.get(key)),sha(bytes));
    files.set(key,bytes);return reply({path:key,digest:sha(bytes)});
   }
   if(!files.has(key))return reply({error:'Missing'},404);
   if(changed){record.revision++;changed=false;}
   return reply(corrupt?Buffer.from('invalid'):files.get(key));
  }
  assert.equal(input.expectedRevision,record.revision);
  if(action==='candidate'){
   assert.equal(worker,record.assignment.worker);
   for(const f of input.frames)assert.equal(sha(files.get(f.url)),f.sha256);
   const v=candidateVersion(input.frames,input.brief);
   record.versions.push({...v,generator:worker,references:[],constraints:[],audit:{status:'not-recorded',checks:[],findings:[]}});
   record.review.versionId=v.id;
   record.revision++;
   return reply({record:validateRecord(record)});
  }
  if(action==='audit'){
   validateSubmission(input.audit,record.versions.at(-1),worker,record.assignment?.worker);
   record.versions.at(-1).audit=input.audit;record.revision++;
   return reply({record:validateRecord(record)});
  }
  return reply({error:'Unrecognized command'},400);
 }catch(e){reply({error:e.message},e.status||500);}
});
let browser;
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const cli=async(credential,...args)=>{
  const result=await promisify(execFile)(process.execPath,[path.join(root,'scripts/pose-review-remote.mjs'),...args,'--credential-file',local(credential+'.txt'),'--url','http://127.0.0.1:'+server.address().port],{cwd:root,timeout:20000});
  assert.equal(result.stderr,'');return JSON.parse(result.stdout);
 };
 fs.writeFileSync(local('generator.txt'),token('a')+'\n');fs.writeFileSync(local('reviewer.txt'),token('b')+'\n');
 assert.deepEqual((await cli('generator','list')).map(x=>x.id),[id,'synthetic-two']);
 await import('../exercise-guides/pose-review/pages.js');
 const first={role:'agent',worker:'generator',exercises:[record],next:id};
 for(const second of [{exercises:[record],next:null},{exercises:[],next:null},{exercises:[{id:'b'}],next:'bad'},{exercises:[{id:'b'}],worker:'changed',next:null}]){
  await assert.rejects(globalThis.StrongStartPosePages(first,async()=>({...first,...second})),/incomplete list/);
 }
 await assert.rejects(globalThis.StrongStartPosePages(first,async()=>{throw Error('offline');}),/offline/);
 for(const role of ['generator','reviewer']){
  const data=await cli(role,'list','--verify');assert.equal(data.worker,role);assert.equal(data.records,1);
  assert.deepEqual(Object.keys(data).sort(),['expires','records','worker']);
 }
 const seed=JSON.parse(fs.readFileSync(path.join(root,'exercise-guides/pose-review/seed.v1.json'))).exercises[0];
 const poses=seed.versions[0].frames.map((f,i)=>{const file=local(i+'.webp');fs.copyFileSync(path.join(root,f.url),file);return file;});
 const frames=Array.from({length:7},(_,i)=>poses[i%2]);
 const brief={timingMs:frames.map(()=>180),preview:{frame:6},playback:'hold',generation:{sourceReview:[{document:'synthetic'}],prompt:'synthetic prompt'}};
 json('brief.json',brief);
 const upload=revision=>cli('generator','candidate','--id',id,'--frames',...frames,'--brief',local('brief.json'),'--expected-revision',String(revision));
 await assert.rejects(upload(0),/Record changed/);
 assert.equal(files.size,0);
 await assert.rejects(upload(1),/Interrupted/);assert.equal(files.size,1);assert.equal(record.revision,1);
 const registered=await upload(1);
 assert.equal(registered.revision,2);assert.equal(files.size,frames.length);
 const count=events.length;
 const retried=await upload(1);
 assert.equal(retried.alreadyRegistered,true);assert.equal(retried.fingerprint,registered.fingerprint);
 assert.equal(record.versions.length,1);assert.deepEqual(events.slice(count),['GET record']);
 const inspect=folder=>cli('reviewer','inspect','--id',id,'--version',registered.version,'--out',folder);
 const dest=local('inspection');
 await assert.rejects(inspect(path.join(root,'test-results','forbidden-inspection')),/outside source checkouts/);
 const proof=await inspect(dest);
 assert.equal(proof.verifiedFrames,7);assert.equal(proof.revision,2);
 const pageBytes=fs.readFileSync(proof.file,'utf8');
 for(const text of [token('a'),token('b'),'synthetic prompt','/api/pose-review','/workspace/'])assert(!pageBytes.includes(text));
 for(const [i,file] of frames.entries())assert.deepEqual(fs.readFileSync(path.join(dest,'frame-'+i+'.webp')),fs.readFileSync(file));
 await assert.rejects(inspect(dest),/new private output/);
 corrupt=true;await assert.rejects(inspect(local('bad-hash')),/SHA-256/);corrupt=false;
 assert(!fs.existsSync(local('bad-hash/inspect.html')));
 changed=true;await assert.rejects(inspect(local('stale')),/Review changed/);
 assert(!fs.existsSync(local('stale/inspect.html')));
 // Restore only exact, fingerprint-bound generation history. Never print private prompts or import paths.
 const historyStart=events.length;
 const source=(out,version=registered.version)=>cli('reviewer','generation','--id',id,'--version',version,...(out?['--out',out]:[]));
 const suffix='/'+id+'/versions/'+registered.version+'/generation.json';
 const hosted='/workspace'+suffix,imported='C:/private/previous-workspace/exercises'+suffix;
 const target=local('generation.json'),original=Buffer.from(JSON.stringify(brief.generation));
 files.set('/archive/abc/exercises'+suffix,original);
 files.set(imported.replace('/'+id+'/', '/other-exercise/'),original);
 await assert.rejects(source(target),/No versioned/);
 await assert.rejects(source(target,'not-a-version'),/Unknown version/);
 assert(!fs.existsSync(target));
 files.set(imported,original);
 const previous=await source(target);
 assert.equal(previous.source,'imported');
 assert(previous.hasPrompt&&previous.hasSourceReview&&previous.saved);
 assert.equal(previous.fingerprint,registered.fingerprint);
 assert.deepEqual(fs.readFileSync(target),original);
 assert(!JSON.stringify(previous).includes('synthetic prompt'));
 assert(!JSON.stringify(previous).includes('previous-workspace'));
 await assert.rejects(source(target),/new private output/);
 await assert.rejects(source(path.join(root,'test-results','private.json')),/outside source checkouts/);
 files.set(hosted,original);
 assert.equal((await source()).source,'hosted');
 files.set(hosted,Buffer.from('{"prompt":"other"}'));
 await assert.rejects(source(),/Conflicting generation/);
 files.delete(imported);
 const partial=await source();
 assert.equal(partial.saved,false);
 assert.equal(partial.hasSourceReview,false);
 corrupt=true;await assert.rejects(source(),/SHA-256/);corrupt=false;
 changed=true;await assert.rejects(source(),/Review changed/);
 files.set(hosted,Buffer.from('{"versionId":"different"}'));
 await assert.rejects(source(),/does not match/);
 files.set(hosted,Buffer.from('incomplete'));
 await assert.rejects(source(),/Invalid generation file/);
 assert(events.slice(historyStart).every(event=>event.startsWith('GET ')));
 console.log('PASS private prompt retrieval, original imports, incomplete evidence, conflicts, stale reads and integrity checks');
 const a={versionId:registered.version,fingerprint:registered.fingerprint,reviewer:'reviewer',status:'passed',checks:auditChecks.map(id=>({id,label:id,result:'pass'})),findings:[]};
 json('audit.json',a);
 const audit=role=>cli(role,'audit','--id',id,'--version',registered.version,'--expected-revision',String(record.revision),'--file',local('audit.json'));
 await assert.rejects(audit('generator'),/independently/);
 await audit('reviewer');assert.equal(record.versions[0].audit.reviewer,'reviewer');
 json('brief.json',{...brief,playback:'loop',preview:{frame:2}});
 const revised=await upload(record.revision);
 assert.notEqual(revised.fingerprint,registered.fingerprint);
 assert.equal(record.versions[1].audit.status,'not-recorded');assert.equal(record.versions[0].audit.status,'passed');
 console.log('PASS private CLI identity, stale writes, interrupted and duplicate uploads, exact seven-pose downloads, evidence checks, separate audit and re-review');
 if(process.argv.includes('--browser')){
  const {chromium}=createRequire(import.meta.url)('playwright');
  browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
  const page=await browser.newPage({viewport:{width:390,height:840}}),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  page.setDefaultTimeout(8000);
  await page.goto(pathToFileURL(proof.file).href);
  await page.locator('#stage[data-pose="6"][data-playing=false]').waitFor();
  assert.equal(await page.locator('#all img').count(),7);
  for(const selector of ['#day','#night'])assert.deepEqual(await page.locator(selector+' img').evaluateAll(imgs=>imgs.map(i=>i.clientWidth)),[46,52,88]);
  await page.locator('#steps button').nth(1).click();
  await page.locator('#overlay').selectOption('0');await page.locator('#zoom').selectOption('2');
  assert.equal(await page.locator('#stage').getAttribute('data-pose'),'1');
  assert.equal(await page.locator('#stage img:visible').count(),2);
  assert.equal(await page.locator('#stage .overlay').evaluate(i=>i.clientWidth),seed.versions[0].frames[0].width*2);
  await page.locator('#background').selectOption('dark');
  await page.emulateMedia({reducedMotion:'reduce'});await page.locator('#play').click();
  assert.equal(await page.locator('#stage').getAttribute('data-pose'),'6');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
  console.log('PASS local inspection page, overlay and zoom, three sizes, held position, reduced motion and zero network requests');
 }
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
 assert.equal(path.dirname(dir),fs.realpathSync(tmpdir()));assert(path.basename(dir).startsWith('strong-start-synthetic-'));
 fs.rmSync(dir,{recursive:true,force:true});
}
