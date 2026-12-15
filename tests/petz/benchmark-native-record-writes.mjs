import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';

// node tests/petz/benchmark-native-record-writes.mjs <baseline-commit> [--reverse]
// Compare each revision's record projections with its own heap and token map.
// Every iteration links two fields, checks their identities and clears both.
const rev=process.argv[2],root=fileURLToPath(new URL('../../',import.meta.url));
assert.ok(rev && !rev.startsWith('-'));
const read=file=>execFileSync('git',['show',rev+':web/'+file+'.js'],{cwd:root,encoding:'utf8'});
const url=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const prior=url(read('shared/native-runtime-memory'));
const oldMemory=await import(prior);
const oldViews=await import(url(read('petz/native-actor-storage').replace('../shared/native-runtime-memory.js',prior)));

function fixture(memory,project){
  const heap=memory({allocateBytes:n=>new Uint8Array(n)});
  const alloc=heap.hostServices.allocateNativePetConstruction;
  const slots=[],targets=[];
  for(let i=0;i<32;i++){
    const raw=alloc(512),views=project(heap,raw);
    views.pointers.add(132);views.pointers.add(136);
    slots.push(views.record(128,16));
    targets.push(alloc(256));
  }
  return {slots,targets};
}
const cases=[fixture(oldMemory.createNativeRuntimeMemory,oldViews.createNativeHeapRecordViews),
  fixture(createNativeRuntimeMemory,createNativeHeapRecordViews)];
function run({slots,targets},kind){
  let errors=0;
  const start=process.threadCpuUsage(),time=performance.now();
  for(let i=0;i<60000;i++){
    const s=slots[i&31],t=kind==='temporary'?{field4:null,field8:null,fieldc:null}:targets[(i>>>5)&31];
    s.field4=t;s.field8=t;
    if(s.field4!==t||s.field8!==t)errors++;
    s.field8=null;s.field4=null;
  }
  assert.equal(errors,0);
  const elapsed=performance.now()-time,cpu=process.threadCpuUsage(start);
  return {elapsed,cpu:(cpu.user+cpu.system)/1000};
}
for(const kind of ['actor','temporary']){
  const times=[[],[]],cpu=[0,0];
  for(let round=0;round<14;round++){
    for(const i of (round+(process.argv.includes('--reverse')?1:0))%2?[1,0]:[0,1]){
      const sample=run(cases[i],kind);
      if(round>=4){times[i].push(sample.elapsed);cpu[i]+=sample.cpu;}
    }
  }
  const median=values=>{
    values.sort((x,y)=>x-y);
    return ((values[4]+values[5])/2).toFixed(2);
  };
  console.log(kind,'median ms',times.map(median),'thread ms',cpu);
}
