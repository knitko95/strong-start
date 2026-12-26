// Only synthetic member state. Intercept all non-local requests and all writes.
const {chromium}=require('playwright'),assert=require('node:assert/strict')
const url=new URL(process.argv[2]||'http://127.0.0.1:8731/')
assert(['http://127.0.0.1:8731','https://dev.strongstart.app'].includes(url.origin))
const expected=['Chair squat','Incline push-up on a counter','Glute bridge','Dead bug','Bird dog']
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const width of [1250,390,320]){
   const ctx=await browser.newContext({viewport:{width,height:width>600?920:820},hasTouch:width<600,serviceWorkers:'block'})
   const p=await ctx.newPage(),errors=[],writes=[]
   p.setDefaultTimeout(9000)
   p.on('pageerror',err=>errors.push(err.message))
   p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))})
   await ctx.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url())
    if(!['GET','HEAD'].includes(req.method())){writes.push(u.pathname);return route.abort()}
    if(u.origin!==url.origin||u.pathname.startsWith('/api/'))return route.fulfill({status:200,body:''})
    return route.continue()
   })
   await p.addInitScript(()=>localStorage.setItem('dev_strongstart_local_only','1'))
   await p.goto(url.href)
   await p.waitForFunction(()=>typeof state!=='undefined'&&state&&!DEVICE.pending&&!PAGE.flight&&document.querySelector('#app h1'))
   const start=await p.evaluate(()=>{
    if(APP_ENV!=='development'||!SB_URL.includes('gvyfgqhgqnfmtoytqpeo')||!document.body.innerText.includes('TESTING'))throw Error('Wrong environment')
    closeModal();sb=null;AUTH.ready=true;AUTH.user=null;CLOUD.ok=false;ui.qsLater=true;state=defaults();logs=[];state.onboarded=true;state.setup=null
    Object.assign(state.settings,{goals:['muscle'],days:[1,4],split:'ul2',sound:false})
    state.places=[{k:'gym',n:'Test',eq:EQ_ALL}];state.curPlace='gym';newBlock()
    ui.tab='today';render()
    const today=ltYmd(new Date()),key=weekKeys().find(k=>sessionSlots(k).some(s=>s.cfg?.s==='pull_h'))||weekKeys()[0]
    ui.rdPick={k:'bw',d:today};ui.restOpen=today
    document.querySelector('#app').innerHTML=restDayCard('Next day')
    return {version:APP_VERSION,key,names:lightPlan('bw',null).map(x=>x.n),before:JSON.stringify([state.block.plan,logs])}
   })
   assert.deepEqual(start.names,expected)
   async function check(){
    assert(!/Towel row on a door/i.test(await p.locator('#app').innerText()))
    assert.equal(await p.locator('[data-exercise-guide="towel-row-on-a-door"]').count(),0)
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
    assert.equal(await p.evaluate(()=>JSON.stringify([state.block.plan,logs])),start.before)
   }
   const click=a=>p.locator('#app [data-action="'+a+'"]:visible').first().click()
   await check()
   await click('ltrun')
   assert.deepEqual(await p.evaluate(()=>state.draft.lightMoves.map(x=>x.t)),expected)
   await check()
   const result=await p.evaluate(()=>{
    const d=state.draft
    d.lightMoves.splice(2,0,{t:'Towel row on a door',d:'2 × 10'})
    d.lightMoves.forEach((m,i)=>m.k='b'+i)
    d.cool={b0:true,b1:true}
    d.guide={ph:'cool',mode:'reps',i:2,s:1,fin:'no'}
    d._x=lightExtras(d)
    state=migrate(JSON.parse(JSON.stringify(state)));render()
    return [state.draft.guide.i,gItems('cool')[state.draft.guide.i].t,workoutCompletion(state.draft).completed]
   })
   assert.deepEqual(result,[2,'Glute bridge',2])
   await check();await click('gdone');await check()
   await p.evaluate(()=>{state.draft.cool=Object.fromEntries(state.draft.lightMoves.map(it=>[it.k,true]));state.draft.guide.mode='end';render()})
   await click('finish')
   assert.deepEqual(await p.evaluate(()=>[state.extra[0].done,state.extra[0].of]),[5,5])
   const scheduled=await p.evaluate(key=>{
    closeModal();ui.tab='today';const t=ltYmd(new Date());state.light={kind:'bw',start:t,end:t};ui.todayExercises=key
    document.querySelector('#app').innerHTML=lightCards(key)
    return lightPlan('bw',key).map(m=>m.n)
   },start.key)
   assert(scheduled.length>0)
   await check();await click('ltrun');await check()
   assert.deepEqual(await p.evaluate(()=>state.draft.lightMoves.map(m=>m.t)),scheduled)
   assert.deepEqual(writes,[]);assert.deepEqual(errors,[])
   console.log('PASS',width,start.version,scheduled.length,'scheduled moves. Rest-day preview, start, older draft, next, finish and history')
   await ctx.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
