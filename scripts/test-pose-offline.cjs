// A real service worker and fresh local device storage, with the auth SDK stubbed.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../dist');
// Match the CDN. Some Windows Python servers label WebP as application/octet-stream.
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+(req.url==='/'?'/index.html':req.url.split('?')[0]));
 try{
  if(!file.startsWith(root+path.sep))throw Error();
  const bytes=fs.readFileSync(file);
  res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png'})[path.extname(file)]||'application/octet-stream');
  res.end(bytes);
 }catch{res.writeHead(404);res.end();}
});
const url=new URL(process.argv[2]||'http://127.0.0.1/');
assert(['localhost','127.0.0.1'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
(async()=>{
 if(!process.argv[2]){await new Promise(r=>server.listen(0,'127.0.0.1',r));url.port=String(server.address().port);}
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
  const page=await context.newPage(),errors=[],writes=[];
  page.setDefaultTimeout(18000);
  let offline=false;
  page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',route=>{
   const r=route.request(),u=new URL(r.url());
   if(!['GET','HEAD'].includes(r.method())){writes.push(u.pathname);return route.abort();}
   if(offline)return route.abort('internetdisconnected');
   if(u.hostname==='cdn.jsdelivr.net')return route.fulfill({status:200,contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:'/* synthetic signed-out device */'});
   return u.origin===url.origin&&!u.pathname.startsWith('/api/')?route.continue():route.abort();
  });
  await page.addInitScript(()=>localStorage.setItem('dev_strongstart_local_only','1'));
  const ready=()=>page.waitForFunction(()=>typeof state==='object'&&state&&document.querySelector('#app h1')&&!PAGE.flight&&!DEVICE.pending);
  await page.goto(url.href);await ready();
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  const cacheFiles=()=>page.evaluate(async()=>{
   const result=[];
   for(const key of await caches.keys())for(const request of await (await caches.open(key)).keys())result.push(request.url);
   return result;
  });
  const initial=await cacheFiles();
  assert(initial.some(r=>r.endsWith('/pose-format.js')));
  assert(!initial.some(r=>r.endsWith('.webp')||/shared\/player|registry\.v1|\.glb/.test(r)));
  const original=await page.evaluate(()=>{
   closeModal();sb=null;AUTH.ready=true;AUTH.user=null;CLOUD.ok=false;ui.qsLater=true;state=defaults();state.setup=null;state.onboarded=true;logs=[];
   Object.assign(state.settings,{goals:['muscle'],days:[1,3,5],split:'fb3',sound:false});
   state.places=[{k:'gym',n:'Synthetic',eq:EQ_ALL}];state.curPlace='gym';newBlock();
   ui.tab='library';ui.libShowAll=true;ui.libEasy=false;ui.libQ='Goblet Squat';save();render();
   return JSON.stringify(state.block.plan);
  });
  const tile=page.locator('.lib-item [data-id=goblet-squat] .library-demo img');
  const full=page.locator('#modal [data-guide-status=ready] .pose-stage');
  await tile.click();await full.waitFor();await page.waitForFunction(()=>!DEVICE.pending);
  const media=await cacheFiles();
  assert(media.some(r=>r.includes('/tiles/goblet-squat-1.')));
  assert.equal(media.filter(r=>r.includes('/assets/goblet-squat-')).length,2);
  assert(!media.some(r=>r.includes('/workspace/')||r.includes('pose-review')||r.includes('/api/')));
  offline=true;await context.setOffline(true);await page.reload();await ready();
  assert.equal(await page.evaluate(()=>JSON.stringify(state.block.plan)),original);
  await page.locator('#offline-notice').waitFor();
  await page.evaluate(()=>{ui.tab='library';ui.libShowAll=true;ui.libEasy=false;ui.libQ='Goblet Squat';render();});
  await tile.click();await full.waitFor();assert.equal(await full.locator('img').count(),2);
  await page.evaluate(()=>{closeModal();ui.libQ='Hammer Curl';render();});
  const unseen=page.locator('.lib-item [data-id=hammer-curl]');
  await unseen.locator('[data-preview-status=error] .mthumb').waitFor();
  await unseen.click();await page.locator('#modal .exercise-guide-mount > p[role=status]').waitFor();
  assert(await page.locator('#modal .howto').count());
  offline=false;await context.setOffline(false);await full.waitFor();await page.evaluate(()=>closeModal());
  await unseen.locator('.library-demo img').waitFor();
  assert.equal(await page.evaluate(()=>JSON.stringify(state.block.plan)),original);
  assert.deepEqual(writes,[]);assert.deepEqual(errors,[]);
  console.log('PASS real service worker, offline reopen, cached tile and frames, uncached fallback, online recovery and saved plan');
 }finally{await browser.close();if(server.listening)server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
