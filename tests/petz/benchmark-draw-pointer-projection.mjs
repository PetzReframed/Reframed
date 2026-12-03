// node --expose-gc tests/petz/benchmark-draw-pointer-projection.mjs <baseline commit>
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import * as current from '../../web/petz/native-actor-storage.js';

const revision=process.argv[2];
if(!global.gc || !/^[0-9a-f]{7,40}$/i.test(revision??''))throw Error('Pass a baseline Git commit and --expose-gc.');
const root=new URL('../../',import.meta.url),path='web/petz/native-actor-storage.js';
const source=execFileSync('git',['show',revision+':'+path],{cwd:fileURLToPath(root),encoding:'utf8'})
 .replace(/(from\s+['"])(\.[^'"]+)(['"])/g,(_,a,p,b)=>a+new URL(p,new URL(path,root))+b);
const before=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const median=ns=>ns.toSorted((a,b)=>a-b)[Math.floor(ns.length/2)];
function probe(api) {
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const alloc=heap.hostServices.allocateNativePetConstruction,actor=alloc(0x4be4),node=alloc(4);
 heap.writePointer(actor,0x329c,node);
 function project(retained) {
  const view=api.createNativeHeapRecordViews(heap,actor);
  view.pointers.add(0x329c);
  const state=view.record(0x31b8,0x134);
  assert.equal(state.fielde4,node);
  if(retained)retained.push(state);
 }
 const full=api.createNativeHeapRecordViews(heap,actor);
 for(const slot of [0,24,320,0x190,0x244,0x3050,0x329c])full.pointers.add(slot);
 const r=full.record(0,0x4be4);
 return {
  draws(){for(let i=0;i<1000;i++)project();},
  mixedFields(){let n=0;for(let i=0;i<20000;i++)n+=r.field329c===node&&r.field14===0;assert.equal(n,20000);},
  retained(){global.gc();const start=process.memoryUsage().heapUsed,held=[];
   for(let i=0;i<300;i++)project(held);
   global.gc();const bytes=process.memoryUsage().heapUsed-start;
   assert.equal(held.at(-1).fielde4,node);return bytes;}
 };
}
const lanes=[probe(before),probe(current)];
for(const mode of ['draws','mixedFields']) {
 const times=[[],[]];
 for(let r=0;r<16;r++)for(const i of r%2?[1,0]:[0,1]){
  const t=performance.now();lanes[i][mode]();if(r>=4)times[i].push(performance.now()-t);
 }
 console.log(JSON.stringify({mode,medianMs:times.map(median)}));
}
for(const i of [0,1,1,0])console.log(JSON.stringify({lane:i,bytesFor300LiveProjections:lanes[i].retained()}));
