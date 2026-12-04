// Sprite Host ownership and registered DWORD access against the supplied revision.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import * as working from '../../web/shared/native-runtime-memory.js';

const root=new URL('../../',import.meta.url),revision=process.argv[2]??'HEAD';
const source=execFileSync('git',['show',revision+':web/shared/native-runtime-memory.js'],{cwd:fileURLToPath(root),encoding:'utf8'});
const baseline=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function fixture(api){
 const memory=api.createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const rows=[];
 for(let i=0;i<128;i++){
  const raw=memory.hostServices.allocateNativePetConstruction(0x3c84);
  const actor={backing:raw},host={backing:raw.subarray(0x3430,0x3480)};
  memory.bindView(actor,raw);memory.bindView(host,raw);actor.execution={field3430:host};
  rows.push({raw,actor,host});
 }
 return (kind,cycles)=>{
  let sum=0;
  for(let r=0;r<cycles;r++)for(const {raw,actor,host} of rows){
   if(kind==='host'){
    if(api.nativeRuntimeMemoryFor(actor)!==memory||api.nativeRuntimeMemoryFor(host)!==memory||
      actor.execution.field3430!==host||memory.owner(actor)!==memory.owner(host)||
      memory.bytes(host).byteOffset-memory.bytes(actor).byteOffset!==0x3430)throw Error('Host owner');
    sum++;
   }else if(kind==='fresh')sum+=memory.bytes(raw.subarray(7,10)).length;
   else if(kind==='partial')sum+=memory.bytes(host,2,3).length;
   else sum+=memory.bytes(host).length;
  }
  return sum;
 };
}
function registeredDwords(api, fresh){
 const memory=api.createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const allocate=memory.hostServices.allocateNativePetConstruction;
 const bases=Array.from({length:127},()=>allocate(192));
 const targets=Array.from({length:12},()=>allocate(28));
 const views=fresh?null:bases.map(base=>memory.bytes(base,24,64));
 const calls=fresh?4608:18000;
 function run(){
  let matches=0;
  for(let i=0;i<calls;i++){
   const index=i%127,word=i%12;
   const slice=fresh?memory.bytes(bases[index],24,24):views[index];
   const offset=fresh?4:word*4,target=targets[(word+(i>>7))%12];
   memory.writePointer(slice,offset,target);
   if(memory.readPointer(slice,offset)===target)matches++;
  }
  return matches;
 }
 // Independently observe the final stores through the original allocation.
 // Reading and writing the same wrong slice displacement would pass matches.
 run.verify=()=>{
  for(let i=calls-bases.length;i<calls;i++){
   const word=i%12,offset=fresh?4:word*4;
   assert.equal(memory.readPointer(bases[i%127],24+offset),targets[(word+(i>>7))%12]);
  }
 };
 return run;
}
for(const kind of ['host','whole','partial','fresh','registered-dword','fresh-registered-dword']){
 const registered=kind==='registered-dword'||kind==='fresh-registered-dword';
 const fresh=kind==='fresh-registered-dword',calls=kind==='registered-dword'?18000:4608;
 const lanes=[baseline,working].map(api=>registered?registeredDwords(api,fresh):fixture(api));
 const times=[[],[]],ratios=[];
 for(let i=0;i<11;i++){
  const sums=[];
  for(const n of i%2?[1,0]:[0,1]){
   const start=performance.now();sums[n]=lanes[n](kind,36);times[n].push(performance.now()-start);
  }
  assert.equal(sums[0],sums[1]);
  if(registered){
   assert.equal(sums[0],calls);
   for(const lane of lanes)lane.verify();
  }
  if(i>=3)ratios.push(times[1][i]/times[0][i]);
 }
 const median=a=>a.slice().sort((a,b)=>a-b)[a.length>>1];
 console.log(JSON.stringify({kind,calls,baselineMs:median(times[0].slice(3)),candidateMs:median(times[1].slice(3)),pairedMedianRatio:median(ratios)}));
}
