// Materialize the authored browser fixture in a new directory for the HTTP handler.
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {authoredPlaypenBundle} from './oddballz-authored-playpen-bundle.mjs';

const aging=process.argv[3]==='--egg-aging';
if(process.argv.length!==(aging?4:3))throw Error('Expected a new bundle directory and optional --egg-aging.');
const directory=path.resolve(process.argv[2]);
const {manifest,blobs}=authoredPlaypenBundle({secondEgg:true,...(aging&&{shelfWidth:256,ageModels:true})});
await mkdir(directory);
for(const [file,bytes] of blobs)await writeFile(path.join(directory,file),bytes,{flag:'wx'});
await writeFile(path.join(directory,'manifest.json'),JSON.stringify(manifest),{flag:'wx'});
