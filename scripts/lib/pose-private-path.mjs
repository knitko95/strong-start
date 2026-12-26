import {realpathSync,existsSync} from 'node:fs';
import path from 'node:path';

// Keep credentials, draft downloads and private reports out of any working tree.
// Resolve parent junctions too. Callers create new outputs exclusively.
export function privatePath(file,output=false){
 if(!file||file.startsWith('--'))throw Error('Supply a private path outside the repository');
 const target=output?path.join(realpathSync(path.dirname(file)),path.basename(file)):realpathSync(file);
 let parent=path.dirname(target);
 while(true){
  if(existsSync(path.join(parent,'.git')))throw Error('Keep private files outside source checkouts');
  const next=path.dirname(parent);if(parent===next)break;parent=next;
 }
 if(output&&existsSync(target))throw Error('Choose a new private output name to keep earlier snapshots intact');
 return target;
}
