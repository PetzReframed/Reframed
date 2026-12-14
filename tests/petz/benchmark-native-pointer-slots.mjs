// node --expose-gc tests/petz/benchmark-native-pointer-slots.mjs <baseline-revision> [--word | --array]
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {Session} from 'node:inspector/promises';
import {fileURLToPath} from 'node:url';
import * as working from '../../web/shared/native-runtime-memory.js';

const revision=process.argv[2]??'HEAD',path='web/shared/native-runtime-memory.js';
const source=execFileSync('git',['show',revision+':'+path],{cwd:fileURLToPath(new URL('../../',import.meta.url)),encoding:'utf8'});
const baseline=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const calls=65536;
const single=process.argv.includes('--word');
const array=process.argv.includes('--array');
const lookupName=array?'get':single?'readNativeRuntimePointerWord':'nativeRuntimePointerSlots';
function fixture(implementation){
 const heap=implementation.createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)});
 const vectors=Array.from({length:64},(_,i)=>heap.hostServices.allocateNativePetConstruction((8+i%4)*4));
 const handles=vectors.map((vector,i)=>{
  const next=vectors[(i+1)%vectors.length];
  heap.writePointer(vector,0,next);
  return implementation.nativeRuntimePointerSlots(vector);
 });
 function walk(){
  let sum=0;
  for(let n=0;n<calls;n++){
   const index=n&63,slots=implementation.nativeRuntimePointerSlots(vectors[index]);
   if(slots!==handles[index] || slots.read(0)!==vectors[(index+1)&63])throw Error('incorrect slot resolution');
   sum+=slots.count;
  }
  return sum;
 }
 function readWord(){
  let sum=0;
  for(let n=0;n<calls;n++){
   const index=n&63,vector=vectors[index];
   const value=implementation.readNativeRuntimePointerWord(heap,heap.pointerWords,vector,0);
   if(value!==vectors[(index+1)&63])throw Error('incorrect pointer word');
   sum+=vector.length/4;
  }
  return sum;
 }
 if(array){
  const words=vectors.map((v,i)=>{
   const slots=heap.pointerWords(v,4,4);
   for(let j=0;j<4;j++)slots[j]=vectors[(i+j+1)&63];
   return slots;
  });
  return function readArray(){
   let sum=0;
   for(let n=0;n<calls;n++){
    const i=n&63,j=(n>>6)&3;
    if(words[i][j]!==vectors[(i+j+1)&63])throw Error('incorrect pointer slot');
    sum+=vectors[i].length/4;
   }
   return sum;
  };
 }
 return single?readWord:walk;
}
const walk=[fixture(baseline),fixture(working)];
const checksum=calls*9.5;
for(let i=0;i<4;i++)for(const scan of walk)assert.equal(scan(),checksum);
const elapsed=[[],[]];
for(let i=0;i<8;i++)for(const lane of (i%2?[1,0]:[0,1])){
 const start=performance.now(),sum=walk[lane]();
 elapsed[lane].push(performance.now()-start);assert.equal(sum,checksum);
}
const profiler=new Session();profiler.connect();
async function profile(scan){
 globalThis.gc?.();
 await profiler.post('HeapProfiler.startSampling',{samplingInterval:4096,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
 for(let i=0;i<4;i++)assert.equal(scan(),checksum);
 const {profile}=await profiler.post('HeapProfiler.stopSampling');
 let total=0,lookup=0;
 function visit(node,inLookup){
  inLookup ||= node.callFrame.functionName===lookupName;
  total+=node.selfSize;if(inLookup)lookup+=node.selfSize;
  for(const child of node.children??[])visit(child,inLookup);
 }
 visit(profile.head,false);return {calls:calls*4,totalSampledBytes:total,lookupSampledBytes:lookup};
}
try{
 const reports=[];
 for(const [lane,scan] of walk.entries()){
  const times=elapsed[lane].sort((a,b)=>a-b);
  reports.push({medianMsPerScan:(times[3]+times[4])/2,allocation:await profile(scan)});
 }
 console.log(JSON.stringify({revision,lookupName,node:process.version,callsPerScan:calls,checksum,baseline:reports[0],working:reports[1]}));
}finally{profiler.disconnect();}
