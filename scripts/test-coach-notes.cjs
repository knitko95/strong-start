// Manual notes and activity summary, synthetic RPCs. No sign-in or communication with a database.
// node scripts/test-coach-notes.cjs [http://127.0.0.1:8731/ | https://dev.strongstart.app/]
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
      const original='X'.repeat(19994)+'tail';
      let remote=original,activity=null,failed=false,release,hold=false;
      const writes=[];
      sb={
        from:()=>({select(){return this;},eq(){return this;},gt(){return this;},
          order(){return {data:[{data:{name:'Synthetic session',entries:[]}}]};}}),
        rpc:async(name,{p_action:a,p_member:id,p_body:b})=>{
          if(name!=='coach_private')return {data:{}};
          check(id==='member','Unexpected member');
          if(a==='get')return {data:{notes:remote,seen:coachLookSnap(),seen_at:new Date(0).toISOString(),activity}};
          if(a==='seen')activity=b.activity||activity;
          if(a==='notes'){
            writes.push(b.notes);
            if(failed)throw Error('Offline');
            if(hold)await new Promise(resolve=>release=resolve);
            if(b.expected_notes!==remote)return {data:{ok:false,conflict:true,notes:remote}};
            remote=b.notes;
          }
          return {data:{ok:true}};
        }
      };
      const cm=coachMode={name:'Synthetic',uid:'member',rev:'4',base:structuredClone(state)};
      ui.tab='plan';await coachLookOpen(cm);
      check(writes.length===0&&cm.notes===original,'Opening the member changed manual notes');
      check(cm.look?.items.some(x=>x.includes('Synthetic session'))&&activity,'Missing activity summary');
      closeModal();render();
      const edit=value=>{
        const box=$('#coachnotes');box.value=value;box.dispatchEvent(new Event('input',{bubbles:true}));
      };
      check($('#coachnotes').value===original&&$('#coachnotes').maxLength===20000,'Original text missing');
      edit(original+'!!');failed=true;await coachNotesSave();render();
      check(remote===original&&$('#coachnotes').value.endsWith('tail!!')&&$('#coachnotes-status').textContent.includes('save'),'Failed save lost draft');
      failed=false;await coachNotesSave();check(remote===original+'!!','Retry failed');
      // Another tab commits before this editor saves.
      remote='Updated in tab two';edit('Local edits');await coachNotesSave();
      check(remote==='Updated in tab two'&&cm.notes==='Local edits'&&cm.notesConflict===remote,'Stale tab replaced notes');
      check(document.querySelector('[data-action="coachnotereview"]'),'Missing conflict action');
      document.querySelector('[data-action="coachnotereview"]').click();
      check($('#modal').textContent.includes(remote),'Latest notes hidden');
      document.querySelector('[data-action="coachnotekeep"]').click();
      edit('Combined notes');await coachNotesSave();check(remote==='Combined notes','Reviewed save failed');
      hold=true;edit('First change');const saving=coachNotesSave();
      edit('Second change');hold=false;release();await saving;
      check(cm.notes==='Second change','Stale save response lost input');
      await coachNotesSave();check(remote==='Second change','Follow-up save failed');
      hold=true;edit('Before switch');const pending=coachNotesSave();
      orgReset('other-coach');coachMode=null;release();await pending;
      check(!coachMode,'Late save reopened a member');
    });
    assert.deepEqual(errors,[]);
    console.log('PASS note boundary, activity, failed save, retry, concurrent edits and switching coaches');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
