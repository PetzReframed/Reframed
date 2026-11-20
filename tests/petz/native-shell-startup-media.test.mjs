import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/native-actor-storage.js';
import {createNativeShellStartupMedia} from '../../web/native-shell-startup-media.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xcc)}),world={...heap.hostServices},alloc=n=>world.allocateNativePetConstruction(n),raw=alloc(16);raw.fill(0);const views=createNativeHeapRecordViews(heap,raw);for(let i=0;i<16;i+=4)views.pointers.add(i);const cell=i=>views.record(i*4,4),text=s=>{const b=alloc(s.length+1);b.set(Buffer.from(s+'\0','latin1'));return b;};return{heap,world,raw,cell,text,api:createNativeShellStartupMedia(world)};}
test('startup label pairs own four independent copies and replace old strings only after copying',()=>{
 const f=fixture(),first=f.text('old'),module={},events=[];f.cell(0).field0=first;f.world.getShlGlobals=()=>({field518:module});f.world.getNativeShellStartupMediaStackBytes=n=>new Uint8Array(n).fill(0xa5);f.world.loadNativeShellString441950=(m,id,out,n)=>{assert.equal(m,module);assert.equal(n,256);events.push(id);out.set(Buffer.from((id===0x1bf5?'Cat':'Dog')+'\0'));};
 assert.equal(f.api.initializeLabels(f.raw),f.raw);assert.deepEqual(events,[0x1bf5,0x1bf6]);const pointers=[0,1,2,3].map(i=>f.cell(i).field0);assert.equal(new Set(pointers).size,4);assert.deepEqual(pointers.map(p=>Buffer.from(p).toString('latin1')),['Cat\0','Cat\0','Dog\0','Dog\0']);assert.throws(()=>f.heap.bytes(first),/freed/);pointers[0][0]=88;assert.equal(pointers[1][0],67);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('owning assignment accepts its own old source and reloads source length after allocation',()=>{
 const f=fixture(),cell=f.cell(0),old=f.text('longer');cell.field0=old;const allocate=f.world.allocateNativePetConstruction;f.world.allocateNativePetConstruction=n=>{assert.equal(n,7);old.set([111,107,0]);return allocate(n);};assert.equal(f.api.assignString(cell,old),cell);assert.deepEqual([...cell.field0],[111,107,0,204,204,204,204]);assert.throws(()=>f.heap.bytes(old),/freed/);
});
test('bitmap reinitialization captures DeleteObject but reloads each cell and shell module',()=>{
 const f=fixture(),a={},b={},c={},replacement={},modules=[{}, {}, {}],events=[];f.cell(0).field0=a;f.cell(1).field0=b;f.cell(2).field0=c;
 f.world.deleteObject=value=>{events.push(['delete',value]);if(value===a){f.world.deleteObject=()=>assert.fail('captured import');f.cell(1).field0=replacement;}return false;};let index=0;f.world.getShlGlobals=()=>({field518:modules[index++]});f.world.loadNativeShellMenuBitmap4d6bf0=(module,id,flag)=>{assert.equal(module,modules[id-0x1f8]);assert.equal(flag,0);assert.ok(events.length>=3);const result={id};events.push(['load',id]);return result;};assert.equal(f.api.initializeBitmaps(f.raw),f.raw);assert.deepEqual(events.slice(0,3),[['delete',a],['delete',replacement],['delete',c]]);assert.deepEqual([0,1,2].map(i=>f.cell(i).field0.id),[0x1f8,0x1f9,0x1fa]);
});
test('native label failure preserves completed pair and unwinds scratch; host failure retains reached prefix',()=>{
 for(const native of [false,true]){const f=fixture(),error=Object.assign(Error('missing string'),native?{nativeCode:5}:{});f.world.getShlGlobals=()=>({field518:{}});f.world.getNativeShellStartupMediaStackBytes=n=>new Uint8Array(n);f.world.loadNativeShellString441950=(_m,id,out)=>{if(id===0x1bf6)throw error;out.set([65,0]);};assert.throws(()=>f.api.initializeLabels(f.raw),e=>e===error);assert.equal(f.cell(0).field0[0],65);assert.equal(f.cell(1).field0[0],65);assert.equal(f.cell(2).field0,null);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});
