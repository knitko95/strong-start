/* Optional private hosted authoring adapter. Public preview/local mode stay separate. */
window.poseHosted=(()=>{
 const $=s=>document.querySelector(s);
 const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 const message=s=>{$('#message').textContent=s;$('#message').hidden=false;};
 const readPage=after=>fetch('/api/pose-review/state?after='+encodeURIComponent(after),{cache:'no-store'});
 async function state(response){
  const data=async r=>{
   if(!r.ok)throw Error('The shared workspace is unavailable. Your saved records have not been replaced.');
   return r.json();
  };
  return window.StrongStartPosePages(await data(response||await readPage('')),async after=>data(await readPage(after)));
 }
 async function connect(){
  if(['localhost','127.0.0.1','[::1]','strongstart.app','knitko95.github.io'].includes(location.hostname))return null;
  const config=await fetch('/api/pose-review/config',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null);if(!config?.hosted){if(location.hostname==='dev.strongstart.app')throw Error('The shared workspace is unavailable. Retry later; reviews have not been switched to browser-only storage.');return null;}
  const response=await readPage('');if(response.ok)return state(response);
  if(response.status!==401)throw Error('The shared workspace is unavailable. Your saved records have not been replaced.');
  $('#storage-mode').textContent='Private hosted workspace';$('#storage-detail').textContent='Sign in with your authorized Google account to review the shared demonstrations.';$('#exercise-list').replaceChildren();
  const panel=el('div'),button=el('button','Sign in with Google');panel.className='panel';panel.append(el('h2','Sign in to exercise review'),el('p','Artwork, notes, reference images and decisions are shared privately across computers.'),button);$('#exercise-detail').replaceChildren(panel);
  if(!window.supabase)await new Promise((resolve,reject)=>{const s=el('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js';s.onload=resolve;s.onerror=()=>reject(Error('Sign-in library unavailable'));document.head.append(s);});
  const client=window.supabase.createClient(config.auth.url,config.auth.key,{auth:{storageKey:'strongstart_pose_auth_v1',persistSession:true,flowType:'pkce'}});
  const session=(await client.auth.getSession()).data.session;
  if(session){const r=await fetch('/api/pose-review/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({accessToken:session.access_token})});if(r.ok){history.replaceState(null,'',location.pathname);await client.auth.signOut({scope:'local'});location.reload();return false;}message((await r.json()).error||'This account cannot access exercise review.');await client.auth.signOut({scope:'local'});}
  button.addEventListener('click',async()=>{const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname,queryParams:{prompt:'select_account'}}});if(error)message(error.message);});return false;
 }
 function controls(api){
  if($('#hosted-controls'))return;
  $('#import-trigger').hidden=true;
  const out=el('div'),agents=el('details'),name=el('input'),list=el('div'),logout=el('button','Sign out');
  const create=el('button','Create 30-day credential'),save=el('button','Save credential file'),secret=el('textarea'),panel=el('div');
  out.id='hosted-controls';out.className='file-actions';
  name.placeholder='Agent name, e.g. generator-1';name.setAttribute('aria-label','Agent name');name.autocomplete='off';
  secret.setAttribute('aria-label','New agent credential');secret.readOnly=true;secret.autocomplete='off';secret.spellcheck=false;
  panel.append(secret,save);panel.hidden=true;
  let filename,issuing=false;
  const clear=()=>{secret.value='';filename='';panel.hidden=true;};
  save.addEventListener('click',()=>{
   if(!secret.value||!filename)return;
   const link=el('a'),url=URL.createObjectURL(new Blob([secret.value+'\n'],{type:'text/plain'}));
   link.href=url;link.download=filename;link.click();
   setTimeout(()=>URL.revokeObjectURL(url),30000);
  });
  async function issue(worker,replaceCreated){
   if(issuing)return;
   if(replaceCreated!==undefined&&!window.confirm('Replace access for '+worker+'? The previous credential will stop working immediately.'))return;
   issuing=true;create.disabled=true;
   try{
    const data=await api('agent-create',{worker,replaceCreated});
    filename=data.worker+'.txt';secret.value=data.token;panel.hidden=false;agents.open=true;name.value='';
    message('Save this one-time credential outside the repository before closing Agent access or creating another. Never paste it into chat.');
    await refresh();
   }catch(e){message(e.message);}
   finally{issuing=false;create.disabled=false;}
  }
  async function refresh(){
   try{
    const data=await api('agents');
    list.replaceChildren(...data.agents.map(a=>{
     const row=el('p',a.worker+' · expires '+new Date(a.expires).toLocaleDateString()+' ');
     const replace=el('button','Replace '+a.worker),revoke=el('button','Revoke '+a.worker);
     replace.addEventListener('click',()=>issue(a.worker,a.created));
     revoke.addEventListener('click',async()=>{
      if(!window.confirm('Revoke access for '+a.worker+'?'))return;
      try{await api('agent-revoke',{worker:a.worker});if(filename===a.worker+'.txt')clear();await refresh();}catch(e){message(e.message);}
     });
     row.append(replace,revoke);return row;
    }));
   }catch(e){message(e.message);}
  }
  create.addEventListener('click',()=>issue(name.value.trim()));
  logout.addEventListener('click',async()=>{try{clear();await api('logout',{});location.reload();}catch(e){message(e.message);}});
  agents.append(el('summary','Agent access'),el('p','Use a different, unused name for each generator and reviewer. Only the owner can approve artwork.'),name,create,panel,list);
  agents.addEventListener('toggle',()=>{if(agents.open)refresh();else clear();});
  window.addEventListener('pagehide',clear);
  out.append(agents,logout);$('.page-header').append(out);
 }
 return {connect,controls,state};
})();
