// Read-only coordination. Never claim an exercise, upload a file, or print private notes or credentials.
import {writeFileSync} from 'node:fs';
import {privatePath} from './lib/pose-private-path.mjs';
import {remoteClient} from './lib/pose-remote-client.mjs';
import {generationIndex} from './lib/pose-generation.mjs';
import {reconcile,verifyAgents} from './lib/pose-reconcile.mjs';
const args=process.argv.slice(2),value=flag=>args.includes(flag)?args[args.indexOf(flag)+1]:null;
if(!args.length||args.includes('--help')){
 console.log('node scripts/pose-reconcile.mjs --generator-file PRIVATE_FILE --reviewer-file PRIVATE_FILE [--out NEW_PRIVATE_JSON]');
 process.exit(0);
}
try{
 const url='https://dev.strongstart.app';
 const a=privatePath(value('--generator-file')),b=privatePath(value('--reviewer-file'));
 const out=args.includes('--out')?privatePath(value('--out'),true):null;
 if(a===b)throw Error('Two distinct private agent credentials required');
 const clients=[a,b].map(file=>remoteClient(url,file));
 const [generator,reviewer]=await Promise.all(clients.map(api=>api('state')));
 verifyAgents(generator,reviewer);
 const report=reconcile(generator.exercises);
 const locate=generationIndex((await clients[0]('files')).files);
 report.generationRecords={};
 for(const row of [...report.rows,report.reference]){
  if(!row.latest)continue;
  const key=locate(row.id,row.latest).scope;
  row.generationRecord=key;
  report.generationRecords[key]=(report.generationRecords[key]||0)+1;
 }
 const {rows,reference,unmatched,pilot,...summary}=report;
 if(out)writeFileSync(out,JSON.stringify(report,null,2)+'\n',{mode:0o600,flag:'wx'});
 console.log(JSON.stringify({...summary,distinctAgents:true,unmatched:unmatched.length,reference:reference.status,
  pilot:pilot.map(({id,status,eligible})=>({id,status,eligible})),privateReportSaved:!!out},null,2));
 if(unmatched.length||reference.status==='name-conflict'||rows.some(r=>r.status==='name-conflict'))throw Error('Resolve unmatched records or naming conflicts before assigning work');
}catch(error){console.error(error.message);process.exitCode=1;}
