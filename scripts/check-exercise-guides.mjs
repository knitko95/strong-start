// A file allowlist keeps retired renderers, workspaces and unapproved drafts out of both packages.
import assert from 'node:assert/strict';
import {copyFileSync,lstatSync,mkdirSync,readFileSync,realpathSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {publicDemos} from './lib/pose-inventory.mjs';
import './pose-inventory.mjs';
import './check-pose-guides.mjs';
const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const runtime=['guides.css','pose-format.js','pose-guides.js','shared-guides.js','poses/catalogue.v1.json'];
const review=['index.html','review.css','review.js','pages.js','hosted.js','seed.v1.json','briefs.v1.json'];
const read=name=>readFileSync(path.join(root,name),'utf8');
const shell=read('index.html'),worker=read('sw.js');
for(const file of runtime){
 assert(worker.includes("'exercise-guides/"+file+"'"),'Missing offline dependency '+file);
 if(!file.endsWith('.json'))assert(shell.includes('"exercise-guides/'+file+'"'),'Missing app dependency '+file);
}
for(const file of ['index.html','sw.js',...runtime.map(f=>'exercise-guides/'+f)]){
 assert.doesNotMatch(read(file),/model-viewer|\.glb\b|exercise-guides\/(?:guides\.js|registry\.v1|shared\/|vendor\/|models\/)|animationgallery|three\.module|webglrenderer/i,'Retired viewer dependency in '+file);
}
export function packageGuides(out,{includeReview=false}={}){
 const destination=realpathSync(out),target=path.resolve(destination,'exercise-guides');
 assert(['dist','dist-production'].some(name=>path.join(root,name)===destination));
 assert.equal(path.dirname(target),destination);
 assert(!includeReview||destination===path.join(root,'dist'));
 assert(!lstatSync(target,{throwIfNoEntry:false})?.isSymbolicLink());
 rmSync(target,{recursive:true,force:true});
 const allowed=new Set(runtime);
 for(const entry of Object.values(publicDemos())){
  for(const image of [...entry.frames,entry.preview.tile])allowed.add('poses/'+image.asset);
 }
 if(includeReview){
  for(const name of review)allowed.add('pose-review/'+name);
  const seed=JSON.parse(read('exercise-guides/pose-review/seed.v1.json'));
  for(const record of seed.exercises)for(const frame of record.versions[0].frames)allowed.add(frame.url.slice('/exercise-guides/'.length));
 }
 for(const file of allowed){
  const source=path.join(root,'exercise-guides',file),dest=path.join(target,file);
  assert.equal(source,realpathSync(source));
  assert(dest.startsWith(target+path.sep));
  mkdirSync(path.dirname(dest),{recursive:true});
  copyFileSync(source,dest);
 }
 console.log('PASS packaged',allowed.size,'allowed exercise files in',path.basename(out));
}
