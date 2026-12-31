// node tests/oddballz/benchmark-script-load.mjs 6d108dd9
// Measure the SCP parser called on each hatch or food initialization. Read files outside timing.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {fileURLToPath} from 'node:url';
import {encodeOddballzScripts,readOddballzScripts} from '../../web/oddballz/script.js';

const root=new URL('../../',import.meta.url),file='web/oddballz/script.js';
const git=(...args)=>execFileSync('git',args,{cwd:fileURLToPath(root),encoding:'utf8'}).trimEnd();
const revision=git('rev-parse','--verify','--end-of-options',(process.argv[2]??'HEAD')+'^{commit}');
const source=git('show',revision+':'+file).replace(/from '(\.\/[^']+)'/g,(_,name)=>"from '"+new URL(name,new URL(file,root)).href+"'");
const previous=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const lanes=[previous.readOddballzScripts,readOddballzScripts];
const median=values=>{const sorted=values.slice().sort((a,b)=>a-b);return (sorted[3]+sorted[4])/2;};
for(const [path,readsPerSample] of [['eggs/WALRET/odd/scripts/WA.json',8],['common/base/scripts/GRUB.json',64],['common/retail/scripts/LOLP.json',128]]){
 const bytes=encodeOddballzScripts(JSON.parse(readFileSync(new URL('resources/oddballz/'+path,root),'utf8')));
 const decoded=lanes.map(read=>read(bytes));assert.deepEqual(decoded[0],decoded[1]);
 const times=[[],[]],ratios=[];
 for(let round=0;round<10;round++){
  const ms=[],check=[];
  for(const id of round%2?[1,0]:[0,1]){
   let sum=0;const start=performance.now();
   for(let n=0;n<readsPerSample;n++){const lib=lanes[id](bytes);sum+=lib.pool[n%lib.pool.length];}
   ms[id]=(performance.now()-start)/readsPerSample;check[id]=sum;
  }
  assert.equal(check[0],check[1]);
  if(round>=2){times[0].push(ms[0]);times[1].push(ms[1]);ratios.push(ms[1]/ms[0]);}
 }
 console.log(JSON.stringify({revision,path,actions:decoded[0].actions.length,words:decoded[0].pool.length,
  readsPerSample,medianMs:times.map(median),medianPairedRatio:median(ratios)}));
}
