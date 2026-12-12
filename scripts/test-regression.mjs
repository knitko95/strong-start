// Run after node scripts/build-dev.mjs with Playwright and Chrome available.
// Exercise the local candidate only. Never opt into real analytics ingestion.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';

const root=fileURLToPath(new URL('../',import.meta.url));
if(!existsSync(new URL('../dist/index.html',import.meta.url)))throw Error('Run node scripts/build-dev.mjs first.');
const tests=[
  'account-deletion', 'analytics', 'analytics-browser', 'bw-ladder',
  'bw-limitations', 'coach-attention', 'coach-guardrails', 'coach-inbox',
  'coach-members', 'coach-messaging', 'coach-notes', 'coach-plan-updates',
  'coaching-organizations', 'cooldown-setup', 'cooldown-timeline', 'device-recovery',
  'draft-identity', 'equipment-coverage', 'feedback-delivery', 'flex-day',
  'history', 'history-boundaries', 'history-guardrails', 'history-migration',
  'history-progress', 'incremental-storage', 'muscle-map', 'paged-history',
  'pain-cautions', 'plan-balance', 'policy-navigation', 'profile-photos',
  'program-transition', 'progress-trend', 'recovery-restart', 'remove-superset',
  'rest-advance', 'rest-chimes', 'settings-navigation', 'setup-progress',
  'setup-settings', 'sign-in-methods', 'style-consistency', 'sync-browser',
  'today-muscles', 'today-previews', 'today-workout', 'training-review', 'training-targets',
  'warmup-timeline', 'workout-layout', 'workout-logging', 'workout-order',
  'workout-previews',
];
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const env={...process.env,ANALYTICS_VERIFY_INGESTION:''};
if(!env.CHROME_PATH&&existsSync(chrome))env.CHROME_PATH=chrome;
const failures=[];
let next=0;
async function worker(){
  while(next<tests.length){
    const name=tests[next++],file='scripts/test-'+name+'.cjs';
    const child=spawn(process.execPath,[file],{cwd:root,windowsHide:true,env});
    let output='';
    const capture=chunk=>{output=(output+chunk).slice(-5000);};
    child.stdout.on('data',capture);child.stderr.on('data',capture);
    const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',resolve);});
    if(code===0)console.log('PASS',name);
    else{failures.push(name);console.error('FAIL',name,output);}
  }
}
await Promise.all([worker(),worker(),worker()]);
console.log((tests.length-failures.length)+' / '+tests.length+' regression scripts passed.');
if(failures.length){console.error('Failed scripts',failures.join(', '));process.exitCode=1;}
