// Serve only the dashboard files with synthetic in-memory owner access. Never use a signed-in browser.
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'../dist'),origin='https://exercise-review.invalid';
const seed=JSON.parse(fs.readFileSync(path.join(base,'exercise-guides/pose-review/seed.v1.json')));
(async()=>{
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'});
 try{
  for(const width of [1280,320]){
   const page=await browser.newPage({viewport:{width,height:850},acceptDownloads:true,serviceWorkers:'block'});
   page.setDefaultTimeout(8000);
   const agents=[{worker:'existing',created:1,expires:Date.now()+86400000}],calls=[],errors=[];
   const synthetic='synthetic-secret-never-issued';
   const last=seed.exercises.at(-1);
   let offline=false,reads=0,decisions=0;
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.startsWith('/exercise-guides/')){
     const file=path.resolve(base,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
     assert(file.startsWith(base+path.sep));
     return route.fulfill({path:file});
    }
    const action=url.pathname.split('/').at(-1);
    if(action==='config')return route.fulfill({json:{hosted:true}});
    if(action==='state'){
     const after=url.searchParams.get('after'),next=seed.exercises[0].id;
     assert.ok(after===''||after===next);
     if(offline&&after)return route.fulfill({status:503,json:{error:'Unavailable'}});
     return route.fulfill({json:{...seed,role:'owner',hosted:true,mode:'workspace',token:'synthetic-csrf',
      exercises:after?seed.exercises.slice(1):seed.exercises.slice(0,1),next:after?null:next}});
    }
    if(action==='record'){
     assert.equal(url.searchParams.get('id'),last.id);
     reads++;
     return route.fulfill({json:{record:{...last,review:{...last.review,note:'Changed in another window'}}}});
    }
    if(action==='decision'){decisions++;return route.fulfill({status:409,json:{error:'Unexpected save'}});}
    if(action==='agents')return route.fulfill({json:{agents}});
    if(action==='agent-create'){
     const body=request.postDataJSON();
     assert.equal(request.headers()['x-pose-review-token'],'synthetic-csrf');
     calls.push(body);
     const old=agents.find(a=>a.worker===body.worker);
     if(old&&body.replaceCreated!==old.created)return route.fulfill({status:409,json:{error:'Choose an unused agent name'}});
     if(!old)agents.push({worker:body.worker,created:2,expires:Date.now()+86400000});
     return route.fulfill({json:{worker:body.worker,token:synthetic}});
    }
    return route.fulfill({status:404,body:''});
   });
   await page.goto(origin+'/exercise-guides/pose-review/');
   const summary=page.getByText('Agent access',{exact:true});
   await summary.click();
   const name=page.getByLabel('Agent name'),create=page.getByRole('button',{name:'Create 30-day credential'}),secret=page.getByLabel('New agent credential');
   await name.fill('existing');await create.click();
   await page.locator('#message').filter({hasText:'unused'}).waitFor();
   assert(!await secret.isVisible());
   await name.fill('new-agent');await create.click();
   await secret.waitFor();
   assert.equal(await secret.inputValue(),synthetic);
   const download=page.waitForEvent('download');
   await page.getByRole('button',{name:'Save credential file'}).click();
   const file=await download;
   assert.equal(file.suggestedFilename(),'new-agent.txt');
   assert.equal(fs.readFileSync(await file.path(),'utf8').trim(),synthetic);
   await file.delete();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   assert(!await page.evaluate(text=>JSON.stringify(localStorage).includes(text)||JSON.stringify(sessionStorage).includes(text),synthetic));
   await summary.click();
   await page.waitForFunction(()=>!document.querySelector('textarea[aria-label="New agent credential"]').value);
   await summary.click();
   const replace=page.getByRole('button',{name:'Replace existing'});
   page.once('dialog',d=>d.dismiss());await replace.click();
   assert.deepEqual(calls,[{worker:'existing'},{worker:'new-agent'}]);
   page.once('dialog',d=>d.accept());await replace.click();
   await secret.waitFor();assert.deepEqual(calls.at(-1),{worker:'existing',replaceCreated:1});
   await page.selectOption('#review-filter','all');
   await page.click('[data-exercise-id="'+last.id+'"]');
   await page.fill('#review-note','Keep this draft');
   offline=true;
   await page.click('#refresh-workspace');
   await page.locator('#message').filter({hasText:'unavailable'}).waitFor();
   assert.equal(await page.locator('.exercise-item').count(),seed.exercises.length);
   assert.equal(await page.inputValue('#review-note'),'Keep this draft');
   offline=false;
   await page.click('#needs-changes');
   await page.locator('#message').filter({hasText:'references changed'}).waitFor();
   assert.equal(reads,1);assert.equal(decisions,0);
   assert.equal(await page.inputValue('#review-note'),'Keep this draft');
   assert.deepEqual(errors,[]);
   console.log('PASS synthetic owner access',width,'fresh-only creation, private download, cleared secret, explicit replacement and no client storage');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
