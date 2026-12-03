// node tests/petz/benchmark-native-pointer-token.mjs 924f74db
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
const rev=process.argv[2]??'924f74db';
const source=execFileSync('git',['show',rev+':web/shared/native-runtime-memory.js'],{
 cwd:fileURLToPath(new URL('../../',import.meta.url)),encoding:'utf8'});
const {createNativeRuntimeMemory:baseline}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
// Separate module instances give identical-source controls independent heaps and JIT feedback.
const control=process.argv[3]==='--control';
const comparison=control?(await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64')+'#control')).createNativeRuntimeMemory:createNativeRuntimeMemory;
const rounds=12,steps=24000,median=values=>[...values].sort((a,b)=>a-b)[values.length>>1];
function fixture(make,kind){
 const heap=make({allocateBytes:n=>new Uint8Array(n)}),targets=[],tokens=[],canonical=[];
 const dst=heap.hostServices.allocateNativePetConstruction(64),words=new DataView(dst.buffer,dst.byteOffset,64);
 let phase=0;
 for(let i=0;i<48;i++){
  const raw=heap.hostServices.allocateNativePetConstruction(72),a=heap.bytes(raw,8,4),b=heap.bytes(raw,24,4);
  const selected=kind==='mixed'?['base','slice','projection','temporary'][i%4]:kind;
  let value,first,second;
  if(selected==='base'){value=first=second=raw;}
  else if(selected==='slice'){value=first=second=a;}
  else if(selected==='projection'){value=heap.bindView({get backing(){return phase?b:a;}},raw);first=a;second=b;}
  else{value=first=second={field4:0,field8:0,fieldc:null};}
  targets.push(value);tokens.push([heap.token(first),heap.token(second)]);canonical.push([first,second]);
 }
 return write=>{
  let sum=0,expected=0;
  for(let i=0;i<steps;i++)expected+=tokens[i%48][(i>>5)&1];
  const start=performance.now();
  for(let i=0;i<steps;i++){
   const j=i%48;phase=(i>>5)&1;
   if(write){const at=(i&15)*4;heap.writePointer(dst,at,targets[j]);sum+=words.getUint32(at,true);}
   else sum+=heap.token(targets[j]);
  }
  const ms=performance.now()-start;
  assert.equal(sum,expected);
  if(write)for(let i=steps-16;i<steps;i++)assert.equal(heap.readPointer(dst,(i&15)*4),canonical[i%48][(i>>5)&1]);
  return ms;
 };
}
for(const kind of ['base','slice','projection','temporary','mixed']){
 const lanes=[fixture(baseline,kind),fixture(comparison,kind)];
 for(const write of [false,true]){
  const times=[[],[]],ratios=[];
  for(let r=0;r<rounds;r++){
   const row=[];
   for(const i of r%2?[1,0]:[0,1])row[i]=lanes[i](write);
   if(r>=4){times[0].push(row[0]);times[1].push(row[1]);ratios.push(row[1]/row[0]);}
  }
  console.log(JSON.stringify({kind,control,operation:write?'writePointer':'token',steps,
   baselineMs:median(times[0]),candidateMs:median(times[1]),pairedMedianRatio:median(ratios)}));
 }
}
