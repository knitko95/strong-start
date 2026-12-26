// Authoring only. Derive public thumbnails locally, without changing approved frames.
// node scripts/build-pose-tiles.cjs [id ...] or --check. Needs Playwright and Chrome.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const hash=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const base=path.resolve(__dirname,'../exercise-guides/poses');
const file=path.join(base,'catalogue.v1.json'),data=JSON.parse(fs.readFileSync(file));
const args=process.argv.slice(2),check=args.includes('--check'),ids=args.filter(a=>a!=='--check');
const entries={...data.exercises,...data.sequences};
(async()=>{
 for(const id of ids)assert(Object.hasOwn(entries,id),'Unknown demo '+id);
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
 try{
  const page=await browser.newPage();
  await page.addScriptTag({path:path.resolve(base,'../pose-format.js')});
  if(!check)fs.mkdirSync(path.join(base,'tiles'),{recursive:true});
  let count=0,total=0;
  for(const [id,entry] of Object.entries(entries)){
   if(ids.length&&!ids.includes(id))continue;
   assert(/^[a-z0-9-]+$/.test(id)&&entry.review==='owner-approved');
   const preview=entry.preview,selected=entry.frames[preview.frame];
   assert(/^assets\/[a-z0-9-]+\.[a-f0-9]{12}\.webp$/.test(selected.asset));
   const bytes=fs.readFileSync(path.join(base,selected.asset));
   assert.equal(hash(bytes),selected.sha256,id);
   const {bounds,url}=await page.evaluate(async data=>{
    const image=new Image();image.src='data:image/webp;base64,'+data;
    await image.decode();
    const {canvas,bounds}=StrongStartPoseFormat.tile(image);
    return {bounds,url:canvas.toDataURL('image/webp',0.92)};
   },bytes.toString('base64'));
   assert(url.startsWith('data:image/webp;base64,'));
   const tileBytes=Buffer.from(url.split(',')[1],'base64'),sha256=hash(tileBytes);
   const asset='tiles/'+id+'-'+preview.frame+'.'+sha256.slice(0,12)+'.webp';
   const tile={asset,width:192,height:192,bytes:tileBytes.length,sha256,sourceSha256:selected.sha256};
   if(check){
    assert.deepEqual(preview.bounds,bounds,id);assert.deepEqual(preview.tile,tile,id);
    assert.equal(hash(fs.readFileSync(path.join(base,asset))),sha256,id);
   }else{
    fs.writeFileSync(path.join(base,asset),tileBytes);
    preview.bounds=bounds;preview.tile=tile;
   }
   count++;total+=tile.bytes;
  }
  if(!check)fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
  console.log(check?'Verified':'Prepared',count,'tiles,',total,'bytes. Approved frames unchanged.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
