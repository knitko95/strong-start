// Used by the private dashboard and the command line. Never expose an incomplete list.
globalThis.StrongStartPosePages=async function readPages(first,readNext,collection='exercises'){
 if(!Object.hasOwn(first,'next'))return first; // Local workspace or an earlier hosted version.
 const key=collection==='exercises'?'id':'path',seen=new Set(),rows=[];
 const invalid=()=>{throw Error('The workspace changed or returned an incomplete list. Refresh and try again.');};
 let page=first;
 while(true){
  if(!page||!Array.isArray(page[collection])||(page!==first&&!page[collection].length))invalid();
  for(const field of ['schemaVersion','hosted','mode','token','role','worker','expires']){
   if(page[field]!==first[field])invalid();
  }
  for(const item of page[collection]){
   const id=item?.[key];
   if(typeof id!=='string'||!id||seen.has(id))invalid();
   seen.add(id);
   rows.push(item);
  }
  if(page.next===null)break;
  if(!page.next||page.next!==page[collection].at(-1)?.[key])invalid();
  page=await readNext(page.next);
 }
 const {next,...data}=first;
 return {...data,[collection]:rows};
};
