// Real coach UI with synthetic inbox and private check-in data. No backend writes.
// node scripts/test-coach-inbox.cjs [http://127.0.0.1:8731/ | https://dev.strongstart.app/]
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),url=new URL(process.argv[2]||'http://127.0.0.1:8731/');
assert(['127.0.0.1','localhost'].includes(url.hostname)||url.origin==='https://dev.strongstart.app');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(fs.existsSync(chrome)?chrome:undefined)});
  try{
    const page=await browser.newPage({viewport:{width:320,height:760},serviceWorkers:'block'}),errors=[];
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.route('**/*',route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.origin!==url.origin||req.method()!=='GET'||u.pathname.startsWith('/api/'))return route.fulfill({body:''});
      if(process.argv[2])return route.continue();
      const f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
      return f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()
        ?route.fulfill({path:f}):route.fulfill({status:404,body:''});
    });
    const open=async()=>{
      await page.goto(url.href);
      await page.waitForFunction(()=>typeof state==='object'&&state&&PAGE.summary&&DEVICE.pending===0);
      await page.evaluate(()=>{
        if(APP_ENV!=='development')throw Error('Development build required');
        closeModal();sb=null;AUTH.user=null;AUTH.ready=true;CLOUD.ok=false;ui.qsLater=true;
        state=defaults();state.setup=null;state.onboarded=true;logs=[];
        Object.assign(state.settings,{goals:['muscle'],days:[1,3,5],flex:false,split:'fb3',rest:{kind:'none',days:[]}});
        state.places=[{k:'gym',n:'Gym',eq:PLACE_TYPES.gym.eq.split(' ')}];state.curPlace='gym';newBlock();
        AUTH.user={id:'coach'};AUTH.coach=true;AUTH.access='ok';cmReset('coach');orgReset('coach');
      });
    };
    const act=name=>page.locator('[data-action="'+name+'"]:visible').first();
    await open();
    await page.evaluate(async()=>{
      const b=window.mock={rows:[],actions:[],fail:false};
      b.add=(sender_id='member',message='Question from a member about this week’s workout')=>{
        const n=b.rows.length+1,id=String(9007199254740992n+BigInt(n));
        b.rows.push({id,sender_id,kind:'message',message:message+' '+n,created_at:new Date(1750000000000+n*60000).toISOString(),resolved_at:null,read_at:null});
      };
      for(let i=0;i<25;i++)b.add();
      const incoming=()=>b.rows.filter(m=>m.sender_id==='member');
      sb={rpc:async(name,{p_action:a,p_member,p_body:p})=>{
        if(name!=='coach_messaging')return {data:false};
        const needs_reply=incoming().some(m=>!m.resolved_at);
        if(a==='summary')return {data:{coach:null,inbox:[{member_id:'member',name:'Member',unread:incoming().filter(m=>!m.read_at).length,needs_reply}]}};
        if(p_member!=='member')throw Error('Unexpected member');
        if(a==='read'||a==='peek'){
          if(a==='read')incoming().forEach(m=>m.read_at='read');
          return {data:{member_name:'Member',coach_name:'Coach',member_id:'member',messages:structuredClone(b.rows),through:incoming().at(-1).id,needs_reply}};
        }
        if(a==='done'||a==='send'){
          b.actions.push([a,p.through,p.client_id]);
          if(b.fail){b.fail=false;return {error:'offline'};}
          for(const m of incoming())if(BigInt(m.id)<=BigInt(p.through))m.resolved_at='done';
          if(a==='send')b.add('coach',p.message);
          return {data:{ok:true}};
        }
        throw Error('Unknown message action '+a);
      }};
      ui.tab='inbox';ui.cmInbox=true;await cmRefresh();await cmOpen('member','Member');
    });
    const id=n=>String(9007199254740992n+BigInt(n));
    const scrollBack=()=>page.evaluate(async()=>{
      document.querySelector('#cm-conversation').scrollTop=0;
      if(cmNearBottom())throw Error('Scrollback fixture did not overflow');
      mock.add();cmLiveStop();cmLiveStart();await cmLiveFlush(CM.live);
    });
    const idle=()=>page.waitForFunction(()=>!CM.thread.loading&&!CM.thread.liveLoading&&!CM.thread.busy&&!CM.flight);
    const status=()=>page.evaluate(()=>{
      const last=mock.rows.filter(m=>m.sender_id==='member').at(-1);
      return [mock.actions.at(-1)?.[1],last.read_at,last.resolved_at,CM.summary.inbox[0].needs_reply];
    });
    await scrollBack();
    await act('cmnew').waitFor();
    await act('cmdone').click();await idle();
    assert.deepEqual(await status(),[id(25),null,null,true],'Done must not resolve or read unseen arrivals');
    await act('cmnew').click();await page.waitForFunction(()=>!!mock.rows[25].read_at);await idle();
    await scrollBack();
    await page.locator('#cm-text').fill('Reply while reading older messages');
    await act('cmsend').click();await idle();
    assert.deepEqual(await status(),[id(26),null,null,true],'Reply must resolve only displayed member messages');
    await page.evaluate(()=>{mock.fail=true;});
    await page.locator('#cm-text').fill('Retry across reconnect');
    await act('cmsend').click();await idle();
    await act('cmnew').click();await page.waitForFunction(()=>!!mock.rows[26].read_at);await idle();
    await act('cmsend').click();await idle();
    const retry=await page.evaluate(()=>mock.actions.slice(-2));
    assert.deepEqual(retry[0],retry[1],'Retry must preserve both client ID and original resolution boundary');
    assert.deepEqual(await status(),[id(26),'read',null,true]);
    await act('cmdone').click();await idle();
    assert.deepEqual(await status(),[id(27),'read','done',false]);
    // A new device gets only the saved server response and the current member history.
    const checkin=async(days,marks)=>{
      await open();
      await page.evaluate(async({days,marks})=>{
        const now=+new Date(2026,6,10+days,12);Date.now=()=>now;
        const week=ciWeekStart(+new Date(2026,6,10,12));
        logs=[1,2,3].map(i=>({id:'session-'+i,key:'workout-'+i,date:new Date(+week+i*60000).toISOString(),entries:[]}));
        if(ciItems(state,logs.map(l=>({...l,key:'repeat'}))).some(x=>x.key.startsWith('wk:')))throw Error('Repeat counted as weekly goal');
        window.remoteMarks=marks;window.markWrites=0;
        const q={select(){return this;},eq(){return this;},gte(){return this;},order(){return this;},
          async maybeSingle(){return {data:{state}};},async limit(){return {data:logs.map(data=>({data}))};}};
        sb={from:()=>q,rpc:async(name,p)=>{
          if(name!=='coach_private'||p.p_member!=='member')throw Error('Unexpected check-in RPC');
          if(p.p_action==='get')return {data:{checkin:{marks:structuredClone(remoteMarks)}}};
          if(p.p_action==='checkin'){
            if(JSON.stringify(p.p_body.expected_marks)!==JSON.stringify(remoteMarks))return {data:{ok:false,conflict:true}};
            window.remoteMarks=structuredClone(p.p_body.checkin.marks);window.markWrites++;
            return {data:{ok:true}};
          }
          throw Error('Unexpected private action');
        }};
        await ciLoad('member');
        coachMode={uid:'member',name:'Member',base:structuredClone(state),rev:'1',ci:ciEntry('member')};
        ui.tab='checkin';render();
      },{days,marks});
    };
    const saved=page.locator('section').filter({hasText:'Saved for later'}).last();
    const getMarks=()=>page.evaluate(()=>remoteMarks);
    await checkin(0,{});
    await act('cisave').click();await page.waitForFunction(()=>window.markWrites===1);
    const first=await getMarks(),key=Object.keys(first)[0];assert.match(key,/^wk:/);
    assert(!JSON.stringify(first).includes('session-'),'Full workout data must not be copied into marks');
    await checkin(7,first);
    assert.match(await saved.innerText(),/3 of 3 workouts/);
    await saved.locator('[data-action=cinote]').click();
    await page.locator('#cinote').fill('Preserve <private> note');
    await act('cinotesave').click();await page.waitForFunction(()=>window.markWrites===1);
    const noted=await getMarks();
    await checkin(50,noted);
    assert.match(await saved.innerText(),/3 of 3 workouts/);
    assert.match(await saved.innerText(),/Preserve <private> note/);
    await page.evaluate(()=>{remoteMarks['legacy-event']={s:'saved',at:'2026-06-01T00:00:00Z',note:'Earlier note'};});
    await saved.locator('[data-action=ciseen]').click();
    await page.waitForFunction(()=>!coachMode.ci.saving);
    assert.equal(await page.evaluate(()=>window.markWrites),0,'Stale tab must not lose another device’s saved check-in');
    assert.match(await saved.innerText(),/Preserve <private> note/);
    await checkin(51,await getMarks());
    assert.match(await saved.innerText(),/Earlier note/);
    await saved.locator('[data-action=ciseen]').filter({hasText:'Done'}).first().click();
    await page.waitForFunction(()=>window.markWrites===1);
    const final=await getMarks();assert.equal(final[key].s,'seen');assert.equal(final['legacy-event'].s,'saved');
    await checkin(52,final);
    assert.doesNotMatch(await saved.innerText(),/Preserve <private> note/);
    assert.match(await saved.innerText(),/Earlier note/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.deepEqual(errors,[]);
    console.log('PASS viewed message boundaries, reconnect and retry, weekly and legacy saves across devices, stale tab and Done',process.argv[2]||'local source');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
