// Evaluate the same derived IDs, movement lists and routing functions used by the UI.
// Stop before boot. This sandbox never reads a member's state or opens the network.
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
export function appSource(){
 const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
 const script=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('function defaults()'));
 const boot=script?.indexOf('/* ---------------- Boot ---------------- */');
 if(!(boot>0))throw Error('Review the exercise inventory harness after a change to app initialization');
 return script.slice(0,boot);
}
export function poseApp(source=appSource()){
 const element=()=>({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},setAttribute(){},innerHTML:'',querySelector(){return null;},focus(){}});
 const context=vm.createContext({console,URL,URLSearchParams,Date,Math,Promise,Map,Set,JSON,crypto,AbortSignal,
  LIVE_FLOW_TEST:true,location:new URL('http://localhost:8731/'),history:{replaceState(){}},
  navigator:{onLine:false,userAgent:'Inventory'},matchMedia:()=>({matches:false,addEventListener(){}}),
  document:{body:{...element(),insertBefore(){}},documentElement:element(),visibilityState:'visible',addEventListener(){},
   createElement:element,querySelector:element,getElementById:element},
  localStorage:{getItem(){return null;},setItem(){},removeItem(){}},window:{addEventListener(){},scrollTo(){},scrollBy(){}},
  setTimeout(){},clearTimeout(){},setInterval(){},clearInterval(){},fetch(){throw Error('Unexpected network access');}
 });
 const run=code=>vm.runInContext(code,context,{timeout:5000});
 run(source);
 run("state=defaults();state.setup=null;state.places=[{k:'gym',n:'Gym',eq:EQ_ALL}];state.curPlace='gym';logs=[];");
 return run;
}
