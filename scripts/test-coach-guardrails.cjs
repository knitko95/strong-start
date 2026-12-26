// Real frontend, synthetic check-ins and RPCs. No sign-in or communication with a database.
// node scripts/test-coach-guardrails.cjs [http://127.0.0.1:8731/ | https://dev.strongstart.app/]
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const root=path.resolve(__dirname,'..'), url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'}), errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const req=route.request(), u=new URL(req.url());
      if(u.origin!==url.origin||req.method()!=='GET'||u.pathname.startsWith('/api/')) return route.fulfill({status:200,body:''});
      if(process.argv[2]) return route.continue();
      const file=path.join(root,u.pathname==='/'?'index.html':u.pathname);
      return file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:''});
    });
    await page.goto(url.href); await page.waitForFunction(()=>typeof state==='object'&&state&&document.querySelector('#app h1'));
    await page.evaluate(async()=>{
      const check=(ok,msg)=>{if(!ok)throw Error(msg);};
      closeModal(); sb=null; AUTH.ready=true; AUTH.user=null; CLOUD.ok=false; ui.qsLater=true;
      state=defaults(); state.setup=null; state.onboarded=true; logs=[];
      Object.assign(state.settings,{goals:['muscle'],days:[1,3,5],split:'fb3',rest:{kind:'none',days:[]}});
      state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}]; state.curPlace='gym'; newBlock();
      AUTH.user={id:'coach-1'}; AUTH.coach=true; AUTH.access='ok'; cmReset('coach-1'); orgReset('coach-1');
      const week=ciWeekStart(Date.now()), key='wk:'+week.toISOString().slice(0,10);
      logs=[1,2,3].map(id=>({id:String(id),date:new Date(+week+id*60000).toISOString(),entries:[]}));
      const writes=[], delays={};
      const query={select(){return this;},eq(){return this;},gte(){return this;},order(){return this;},
        async maybeSingle(){return {data:{state}};},async limit(){return {data:logs.map(data=>({data}))};}};
      sb={from:()=>query,rpc:async(name,p)=>{
        if(name!=='coach_private')return {data:{}};
        const {p_action:a,p_member:id,p_body:body}=p;
        if(a==='get'){await delays[id];return {data:{checkin:{marks:{[key]:{s:'saved',note:id+' private'}}}}};}
        if(a==='checkin'){writes.push([id,body.checkin.marks[key].note]);await delays.save;}
        return {data:{ok:true}};
      }};
      const preview=id=>({uid:id,name:id,base:structuredClone(state),rev:'17'});
      // Same event key in two members, with an earlier quick check-in.
      await ciQuick('A','A'); closeModal(); coachMode=preview('B'); ui.tab='checkin';
      await coachLookOpen(coachMode); render();
      const edit=()=>document.querySelector('[data-action=cinote]').click();
      edit(); check($('#cinote').value==='B private','editor used a previous member');
      $('#cinote').value='B updated'; await ciAction('cinotesave',$('[data-action=cinotesave]'));
      check(JSON.stringify(writes)==='[["B","B updated"]]','save used the wrong member or note');
      edit(); const previous=coachMode;
      coachMode=preview('C'); await coachLookOpen(coachMode);
      await ciAction('cinotesave',$('[data-action=cinotesave]'));
      check(writes.length===1,'stale editor wrote into a different preview'); closeModal();
      // Changing coaches cannot reuse in-memory private marks, late reads or pending saves.
      let releaseRead,releaseSave;
      delays.save=new Promise(r=>{releaseSave=r;}); edit();
      const save=ciAction('cinotesave',$('[data-action=cinotesave]'));
      coachMode=null; delays.A=new Promise(r=>{releaseRead=r;}); const pending=ciLoad('A');
      cmReset(); AUTH.user={id:'coach-2'}; cmReset('coach-2'); orgReset('coach-2');
      releaseRead();releaseSave();await Promise.all([pending,save]);
      check(!$('#cinote')&&!ciEntry('A')&&!ciEntry('B')&&!ciEntry('C'),'stale check-in survived a switch');
      coachMode=preview(previous.uid); check(!renderCheckin().includes('B updated'),'cached note shown before private load');
      ui.tab='plan'; render();
      // Suggestions are displayed in the member's unit but untouched values retain the exact stored mass.
      const slot=sessionSlots(weekKeys()[0]).find(s=>usesLoad(EX[s.id])), id=slot.id;
      const saveAdjust=()=>document.querySelector('[data-action=adjsave]').click();
      for(const [amount,from,to,display] of [[100,'lb','kg','45.36'],[50,'kg','lb','110.23']]){
        changeUnits(from); state.sugg={[id]:{w:amount,u:from}}; changeUnits(to); const before=JSON.stringify(state.ex);
        adjustSheet(slot.pk);
        check($('#adj-sugg').value===display&&suggTag(id).includes(display+' '+to),'incorrect load display '+to);
        $('#adj-rest').value='93'; saveAdjust();
        const sent=JSON.parse(planCode()).sugg[id];
        check(sent.w===amount&&sent.u===from,'unrelated adjustment rewrote suggestion');
        adjustSheet(slot.pk); $('#adj-sugg').value='25.5'; saveAdjust();
        check(state.sugg[id].w===25.5&&state.sugg[id].u===to,'edited suggestion has wrong unit');
        adjustSheet(slot.pk); $('#adj-sugg').value=''; saveAdjust();
        check(!state.sugg[id]&&JSON.stringify(state.ex)===before,'clearing suggestion changed working weight');
      }
    });
    assert.deepEqual(errors,[]); console.log('PASS coach check-in isolation and weight suggestions',process.argv[2]||'local source');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
