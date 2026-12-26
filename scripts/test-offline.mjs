import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createHash,webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
new vm.Script(readFileSync(new URL('../offline.js',import.meta.url),'utf8'));
function worker(base='https://test.example/strong-start/') {
  const stores=new Map(), handlers={}, requests=[];let offline=false, failed='';
  const caches={async keys(){return [...stores.keys()];},async delete(k){return stores.delete(k);},async open(k){
    if(!stores.has(k))stores.set(k,new Map());const data=stores.get(k);
    return {async match(k){return data.get(k)?.clone();},async put(k,v){data.set(k,v.clone());}};
  }};
  const context=vm.createContext({URL,Request,Response,crypto:webcrypto,AbortController,Promise,Set,Map,setTimeout,clearTimeout,caches,
    self:{location:{href:base+'sw.js'},clients:{async claim(){}},addEventListener(k,fn){handlers[k]=fn;}},
    async fetch(request){const url=typeof request==='string'?request:request.url;requests.push(url);if(offline||url.includes(failed||'not-a-file'))throw Error('offline');return new Response(url,{status:200,headers:{'Content-Type':url.endsWith('.webp')?'image/webp':'text/plain'}});}
  });
  vm.runInContext(source,context);
  const fire=async (type,extra={})=>{let work;handlers[type]({...extra,waitUntil(p){work=p;},respondWith(p){work=p;}});return await work;};
  return {stores,requests,fire,run:s=>vm.runInContext(s,context),offline(v){offline=v;},fail(s){failed=s;},base};
}
let passed=0;
async function test(name,fn){await fn();console.log('PASS '+name);passed++;}
await test('offline installation includes the app, SDK and icons',async()=>{
  const w=worker();await w.fire('install');assert.equal(await w.run('ready()'),true);
  assert.ok(w.requests.some(x=>x.includes('supabase.min.js')));
  assert.ok(w.requests.includes(w.base+'offline.js'));
  for(const file of ['theme.css','appearance.js','policy.css'])assert(w.requests.includes(w.base+file));
});
await test('closed-page navigation and SDK reload fall back to cached files without network',async()=>{
  const w=worker();await w.fire('install');w.offline(true);
  const page=await w.fire('fetch',{request:{url:w.base,method:'GET',mode:'navigate'}});
  assert.equal(await page.text(),w.base+'index.html');
  const sdk=await w.fire('fetch',{request:new Request(w.run('SDK'))});assert.match(await sdk.text(),/supabase/);
});
await test('cached policy pages retain all shared theme files offline',async()=>{
  const w=worker();await w.fire('install');w.offline(true);
  for(const file of ['privacy.html','terms.html','theme.css','appearance.js','policy.css']){
    const response=await w.fire('fetch',{request:new Request(w.base+file)});
    assert.equal(await response.text(),w.base+file);
  }
});
await test('new domain root has its own offline scope and preserves Auth query/hash navigation',async()=>{
  const w=worker('https://strongstart.app/');await w.fire('install');w.offline(true);
  for(const url of [w.base,w.base+'index.html',w.base+'?code=synthetic-code#recovery']) {
    const response=await w.fire('fetch',{request:{url,method:'GET',mode:'navigate'}});
    assert.equal(await response.text(),w.base+'index.html');
  }
  assert.ok(w.run('PREFIX').includes(encodeURIComponent(w.base)));
  assert.equal(await w.fire('fetch',{request:{url:'https://knitko95.github.io/strong-start/',method:'GET',mode:'navigate'}}),undefined);
});
await test('API, auth, other paths and mutation requests never enter the shell cache',async()=>{
  const w=worker();await w.fire('install');const before=w.requests.length;
  for(const request of [new Request('https://backend.supabase.co/auth/v1/token'),new Request(w.base+'api'),new Request(w.base+'index.html',{method:'POST'}),{url:'https://test.example/other/',method:'GET',mode:'navigate'}]) {
    assert.equal(await w.fire('fetch',{request}),undefined);
  }
  assert.equal(w.requests.length,before);
  const response=await w.fire('fetch',{request:{url:w.base+'?code=synthetic-auth-code',method:'GET',mode:'navigate'}});
  assert.ok(response);assert.equal(await (await w.run('caches.open(CACHE)')).match(w.base+'?code=synthetic-auth-code'),undefined);
  assert.equal(await (await w.run('caches.open(CACHE)')).match(w.base+'index.html').then(r=>r.text()),w.base+'index.html');
});
await test('a failed required download cannot report offline readiness and can be retried',async()=>{
  const w=worker();w.fail('supabase.min.js');await assert.rejects(w.fire('install'));
  assert.equal(await w.run('ready()'),false);w.fail('');
  let response;await w.fire('message',{data:{type:'PREPARE_OFFLINE'},ports:[{postMessage(v){response=v;}}]});
  assert.equal(response.ready,true);
});
await test('activation removes only this app scope’s old shell and never forces an update',async()=>{
  const w=worker();await w.fire('install');const prefix=w.run('PREFIX');
  w.stores.set(prefix+'old',new Map());w.stores.set('another-app-cache',new Map());
  await w.fire('activate');assert.equal(w.stores.has(prefix+'old'),false);assert.equal(w.stores.has('another-app-cache'),true);
  assert.equal(/skipWaiting\s*\(/.test(source),false);
});
await test('versioned public pose images cache after use without downloading the collection',async()=>{
 const w=worker();await w.fire('install');assert(!w.requests.some(u=>u.endsWith('.webp')));
 const hash=createHash('sha256').update('sample').digest('hex').slice(0,12);
 w.run("fetch=async()=>new Response('sample',{headers:{'Content-Type':'image/webp'}})");
 for(const kind of ['assets','tiles']){
  const url=w.base+'exercise-guides/poses/'+kind+'/dead-bug-0.'+hash+'.webp';
  await w.fire('fetch',{request:new Request(url)});
  w.run("fetch=async()=>{throw Error('offline')}");
  assert.equal(await (await w.fire('fetch',{request:new Request(url)})).text(),'sample');
  for(const bad of [url+'?code=synthetic',url.replace(hash+'.',''),url.replace('test.example','other.example'),url.replace('/poses/','/pose-review/'),url.replace('/'+kind+'/','/'+kind+'/private/')])assert.equal(await w.fire('fetch',{request:new Request(bad)}),undefined);
  w.run("fetch=async()=>new Response('sample',{headers:{'Content-Type':'image/webp'}})");
 }
});
await test('corrupt WebP bytes cannot enter the cache even with a correct media type',async()=>{
 const w=worker();await w.fire('install');const url=w.base+'exercise-guides/poses/tiles/dead-bug-0.0123456789ab.webp';
 await w.fire('fetch',{request:new Request(url)});assert.equal(await (await w.run('caches.open(CACHE)')).match(url),undefined);
});
await test('HTML and failed image responses are never stored as pose images',async()=>{
 const w=worker();await w.fire('install');const url=w.base+'exercise-guides/poses/assets/dead-bug-0.0123456789ab.webp';
 w.run("fetch=async()=>new Response('not an image',{headers:{'Content-Type':'text/html'}})");
 await w.fire('fetch',{request:new Request(url)});assert.equal(await (await w.run('caches.open(CACHE)')).match(url),undefined);
});
console.log(`\n${passed} offline scenarios passed.`);
