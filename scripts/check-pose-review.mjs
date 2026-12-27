import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {pilotIds} from './lib/pose-reconcile.mjs';
import {validateRecord,fingerprint,sha,imageInfo,auditChecks,candidateVersion,validateAudit} from './lib/pose-review-core.mjs';
const root=fileURLToPath(new URL('../',import.meta.url)),folder=path.join(root,'exercise-guides/pose-review');
const seed=JSON.parse(readFileSync(path.join(folder,'seed.v1.json'))),briefs=JSON.parse(readFileSync(path.join(folder,'briefs.v1.json')));
// This is the original approval import. Today's public releases can add or correct poses
// without rewriting the evidence of what was reviewed in the original pilot.
assert.equal(sha(JSON.stringify(seed)),'f19e6f8d702828c96367dce4e1a9e47a6e92020f835401c0d44256d26b835825','Preserve the original review seed');
assert.equal(sha(JSON.stringify(briefs)),'d4f251a45631112e97d83910c5cd2e0b1458c72304e30d43707361d9e11d93d7','Preserve the original briefs');
assert.deepEqual(seed.exercises.map(r=>r.id).sort(),Object.keys(briefs.exercises).sort());
for(const r of seed.exercises){
 validateRecord(r);
 assert.equal(r.revision,0);assert.equal(r.versions.length,1);
 const v=r.versions[0];
 assert.equal(v.audit.status,'not-recorded');assert.equal(r.review.status,'approved');
 assert.equal(r.approvedVersionId,v.id);assert.equal(r.developmentVersionId,v.id);assert.equal(r.productionVersionId,null);
 assert.deepEqual(v.constraints,briefs.exercises[r.id].constraints);assert.deepEqual(v.references,briefs.exercises[r.id].references);
 assert.equal(v.fingerprint,fingerprint(v.frames));
 for(const f of v.frames){
  assert(f.url.startsWith('/exercise-guides/poses/assets/'));
  const buffer=readFileSync(path.join(root,f.url));
  assert.equal(sha(buffer),f.sha256);
  assert.deepEqual(imageInfo(buffer),{ext:'webp',width:f.width,height:f.height});
 }
 assert(v.references.every(ref=>!ref.url||ref.url.startsWith('https://')),'Private local reference paths must stay out of the public seed');
}
for(const file of ['review.js','pages.js','hosted.js'])new vm.Script(readFileSync(path.join(folder,file),'utf8'));
const authoring=path.join(root,'docs/pose-authoring');
for(const file of ['README.md','astra.md','coverage.md','athlete.md','pilot.md','straight-bar-curl.md','evidence-2026-12-26.md','hosted-workspace.md','integration.md','visual-spec.md','coordinator.md','generator.md','auditor.md','templates/batch-handoff.md','templates/audit.schema.json']){
 assert(existsSync(path.join(authoring,file)),file);
 const text=readFileSync(path.join(authoring,file),'utf8');
 assert.doesNotMatch(text,/[\u00ab\u00bb]/,file);
 for(const [,href] of text.matchAll(/\]\(([^)\s]+)\)/g)){
  if(/^(https?:|#)/.test(href))continue;
  assert(existsSync(path.resolve(path.dirname(path.join(authoring,file)),href.split('#')[0])),file+' missing '+href);
 }
}
// Invoke the same public lookup used at handoff. Indexed evidence is not a form audit.
const lookup=id=>JSON.parse(execFileSync(process.execPath,[path.join(root,'scripts/pose-evidence.mjs'),id],{encoding:'utf8'}));
const checked=lookup('--check');
assert.deepEqual(checked.missingEvidence,[]);
assert.deepEqual(checked.missingAppContext,[]);
assert.deepEqual(checked.briefs,[...pilotIds].sort());
const evidence=readFileSync(path.join(authoring,'evidence-2026-12-26.md'),'utf8');
const compared=[...evidence.matchAll(/^\| [^|]+ \| \x60([a-z0-9-]+)\x60 \| (Direct|Partial|Resolve|Disabled) \| (.+?) \|/gm)];
assert.equal(compared.length,49,'Keep the dated comparison intact');
assert.deepEqual(compared.filter(m=>m[2]==='Disabled').map(m=>m[1]),['towel-row-on-a-door']);
assert.equal(new Set(compared.map(m=>m[1])).size,compared.length);
for(const [,id,,links] of compared)assert(links.includes('](https://'),id+' needs a written reference');
for(const level of ['Direct','Partial','Resolve']){
 const [,id]=compared.find(m=>m[2]===level);
 const found=lookup(id);
 assert.equal(found.id,id);
 assert(found.register.some(x=>x.via==='id'&&x.match===level));
}
console.log('PASS',checked.movements,'movements with indexed references and app context,',checked.briefs.length,'pilot briefs');
const template=name=>JSON.parse(readFileSync(path.join(authoring,'templates',name+'.json')));
const audit=template('audit');validateAudit(audit);
assert.deepEqual(audit.checks.map(check=>check.id),auditChecks);
const brief=template('brief');
assert.equal(candidateVersion(seed.exercises[0].versions[0].frames,brief).preview.frame,brief.preview.frame);
console.log('PASS frozen approval evidence, original files, authoring links, candidate and independent audit templates');
await import('./pose-inventory.mjs');
