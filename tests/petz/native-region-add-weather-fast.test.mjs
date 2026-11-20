import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeRegionAdd as NEW_REGIONS} from '../../web/petz/native-region-add.js';
import {createNativeRegionAdd as OLD_REGIONS} from './native-region-add-weather-reference.js';

// Region add 47b240 (weather pass: falling rain and snow add two dirty
// rectangles each per publish): the scan reads the rectangle rows and areas
// as signed DWORDs through one DataView each, the frame's rectangle and
// overlap are plain numbers, and grown rows are copied as bytes. The former
// module (tests/petz/native-region-add-weather-reference.js) and this one run on
// twin heaps built from the same seed: every return value or failure, every
// shell read, every heap allocation's bytes and the stack diagnostics must
// match. (The 84-byte frame is still registered and released; its scratch
// bytes are the frame's own and are not compared.)
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32;};}
const fnv=b=>{let h=0x811c9dc5;for(let i=0;i<b.length;i++)h=Math.imul(h^b[i],16777619);return (h>>>0).toString(16)+':'+b.length;};
function run(create,seed){
 const random=rng(seed),int=(a,b)=>a+Math.floor(random()*(b-a+1)),allocations=[];
 const memory=createNativeRuntimeMemory({allocateBytes:n=>{const b=new Uint8Array(n);for(let i=0;i<n;i++)b[i]=(random()*256)|0;allocations.push(b);return b;}});
 const log=[];let failAt=-1,allocs=0;
 const world={...memory.hostServices,getNativeRegionAddStackBytes:n=>new Uint8Array(n).fill(0xcc)};
 const allocate=world.allocateNativePetConstruction;world.allocateNativePetConstruction=n=>{if(++allocs===failAt)throw Object.assign(Error('native allocation'),{nativeCode:6});return allocate(n);};
 const shells=[{field288:0,field28c:0,field290:1024,field294:768},{field288:0,field28c:0,field290:640,field294:480},{field288:10,field28c:-20,field290:30,field294:40}];
 let shellMode=int(0,2);world.getShell=()=>{log.push('shell');return shellMode===2?shells[int(0,2)]:shells[shellMode];};
 const alloc=n=>{const raw=allocate(n);memory.bytes(raw).fill(0);return raw;};
 const views=createNativeHeapRecordViews(memory,alloc(0x34));views.pointers.add(0);views.pointers.add(12);
 const target=views.record(0,0x34),capacity=int(0,6);
 target.field0=alloc(Math.max(1,capacity*16));target.fieldc=alloc(Math.max(1,capacity*4));target.field8=target.field14=capacity;target.field18=[0,0,50,1000,-5][int(0,4)];
 const api=create(world),outcome=fn=>{try{const v=fn();return{value:v===undefined?'undefined':'returned'};}catch(e){return{error:String(e?.message??e),native:e?.nativeCode};}};
 // Coarse grid coordinates give touching edges, equal costs and containment.
 const grid=random()<0.7,coord=()=>random()<0.05?[-2147483648,2147483647,0][int(0,2)]:grid?int(-2,8)*20:int(-60,700),span=()=>grid?int(-1,5)*20:int(-20,120);
 for(let step=0;step<int(1,60);step++){
  if(random()<0.03)failAt=allocs+int(1,3);
  const r=createNativeHeapRecordViews(memory,alloc(16)).record(0,16);
  if(random()<0.3&&target.field4>0){const raw=memory.bytes(target.field0),d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),i=Math.min(int(0,target.field4-1),(raw.byteLength>>4)-1);if(i>=0)for(const [n,o] of [['field0',0],['field4',4],['field8',8],['fieldc',12]])r[n]=d.getInt32(i*16+o,true)+int(-3,3);}
  else{r.field0=coord();r.field4=coord();r.field8=random()<0.5?r.field0+span():coord();r.fieldc=random()<0.5?r.field4+span():coord();}
  const result=outcome(()=>api.add(target,r));log.push(result,[target.field4,target.field8,target.field10,target.field14,target.field1c,target.field20,target.field24,target.field28]);
  if(result.error)break; //a native PetzNew failure ends the game; the region is not used again
 }
 log.push(memory.stackDiagnostics(),memory.diagnostics());
 return{log,bytes:allocations.map(fnv)};
}
test('region add: the direct DWORD scan equals the former one on twin heaps',()=>{
 for(let seed=1;seed<=1500;seed++)assert.deepStrictEqual(run(NEW_REGIONS,seed),run(OLD_REGIONS,seed),'seed '+seed);
});
