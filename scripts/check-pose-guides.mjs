import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import vm from 'node:vm';
import {sha,imageInfo} from './lib/pose-review-core.mjs';
import {catalogueURL,publicURL} from './lib/pose-inventory.mjs';
import '../exercise-guides/pose-format.js';
const data=JSON.parse(readFileSync(publicURL)),names=JSON.parse(readFileSync(catalogueURL));
const files={assets:new Set(),tiles:new Set()};
function checkImage(frame,folder){
 const {asset,bytes,sha256,width,height,sourceSha256}=frame;
 assert(new RegExp('^'+folder+'/[a-z0-9-]+\\.[a-f0-9]{12}\\.webp$').test(asset),'Invalid image path '+asset);
 const buffer=readFileSync(new URL(asset,publicURL));
 assert.equal(buffer.length,bytes,asset);
 assert.equal(sha(buffer),sha256,asset);assert(asset.endsWith('.'+sha256.slice(0,12)+'.webp'));
 assert.deepEqual(imageInfo(buffer),{ext:'webp',width,height},asset);
 assert(/^[a-f0-9]{64}$/.test(sourceSha256),asset);
 files[folder].add(asset.split('/')[1]);
}
assert.equal(data.schemaVersion,1);
assert(Object.keys(data.sequences??{}).every(id=>!Object.hasOwn(data.exercises,id)));
for(const [id,entry] of Object.entries({...data.exercises,...data.sequences})){
 assert.equal(entry.name,names[id],id);
 assert.deepEqual(entry.enabledEnvironments,['development','production']);
 assert.equal(entry.review,'owner-approved');
 const {frame}=StrongStartPoseFormat.playback(entry);
 assert.equal(frame,entry.preview?.frame,'An explicit tile is required for '+id);
 const selected=entry.frames[frame],{bounds,tile}=entry.preview;
 assert(Array.isArray(bounds)&&bounds.length===4&&bounds.every(Number.isInteger));
 assert(bounds[0]>=0&&bounds[1]>=0&&bounds[2]>bounds[0]&&bounds[3]>bounds[1]&&bounds[2]<=selected.width&&bounds[3]<=selected.height,'Invalid preview bounds '+id);
 assert(entry.frames.every(f=>f.width===selected.width&&f.height===selected.height));
 for(const f of entry.frames)checkImage(f,'assets');
 assert(tile&&tile.width===192&&tile.height===192&&tile.bytes<=125000&&tile.sourceSha256===selected.sha256,'Rebuild the tile for '+id);
 assert(tile.asset.startsWith('tiles/'+id+'-'+frame+'.'));
 checkImage(tile,'tiles');
}
const publicCount=files.assets.size;
// The original review history can still reference a superseded public pose.
const seed=JSON.parse(readFileSync(new URL('../pose-review/seed.v1.json',publicURL)));
for(const record of seed.exercises)for(const f of record.versions[0].frames){
 assert(/^\/exercise-guides\/poses\/assets\/[a-z0-9-]+\.[a-f0-9]{12}\.webp$/.test(f.url));
 files.assets.add(f.url.split('/').at(-1));
}
for(const [folder,filenames] of Object.entries(files)){
 assert.deepEqual([...filenames].sort(),readdirSync(new URL(folder+'/',publicURL)).sort(),'Unregistered or missing files in '+folder);
}
for(const script of ['pose-format.js','pose-guides.js','shared-guides.js'])new vm.Script(readFileSync(new URL('../'+script,publicURL),'utf8'));
console.log('PASS approved public demos, ordered playback, preview bounds,',publicCount,'source WebPs and',files.tiles.size,'derived tiles');
