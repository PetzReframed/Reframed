import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePhenotypeMixHelpers} from '../../web/petz/native-phenotype-mix-helpers.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {createNativePhenotypeMixGeometry} from '../../web/petz/native-phenotype-mix-geometry.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),make=()=>createNativeLnzStorage(heap,heap.hostServices.allocateNativePetConstruction(0x1e274)),receiver=make(),source=make(),calls=[],frames=[];const world={getNativePhenotypeMixGeometryStackBytes:n=>{assert.equal(n,12);const b=new Uint8Array(n).fill(0xcd);frames.push(b);return b;}};receiver.field0={address:0x5aa99c};source.field0={address:0x5aa99c};return{heap,make,receiver,source,calls,frames,world};}
test('geometry selects balls/moves/projects, copies raw rows, remaps endpoints and delegates lines/clothing',()=>{
 const f=fixture(),r=f.receiver,s=f.source;s.field8=2;s.fieldc=1;r.field8=10;s.field12904=2;s.field12908.set([0,11,12,13,14,1,21,22,23,24]);s.field1b26c=1;s.field1b270.set([2,0,55]);s.field3210=1;
 const invoke=(owner,table,slot,...args)=>{f.calls.push([owner,slot,...args]);if(slot===4)return args[0]!==1?1:0;if(slot===0x40)return args[0]+10;};
 createNativePhenotypeMixGeometry(f.world,invoke).mix(r,s,5);
 assert.deepEqual(f.calls.filter(c=>c[1]===0x28).map(c=>c.slice(2)),[[0,s,5],[2,s,5]]);assert.equal(r.field12904,1);assert.deepEqual([...r.field12908.slice(0,5)],[0,11,12,13,14]);assert.equal(r.field1b26c,1);assert.deepEqual([...r.field1b270.slice(0,3)],[12,10,55]);assert.equal(f.heap.bytes(r,0x1b268,1)[0],1);assert.deepEqual(f.calls.slice(-2).map(c=>c.slice(1)),[[0x2c,s,5],[0x64,s,5]]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('geometry keeps register trait after skipped project but reloads after selected project',()=>{
 const f=fixture(),s=f.source;s.field1b26c=3;s.field1b270.set([0,1,10,2,3,20,4,5,30]);const traits=[];let maps=0;
 const invoke=(owner,table,slot,...args)=>{const d=new DataView(f.frames[0].buffer);if(slot===4){traits.push(args[1]);d.setInt32(8,9,true);return traits.length===1?0:1;}if(slot===0x40){maps++;return args[0];}if(slot===0x2c)assert.equal(args[1],9);};
 createNativePhenotypeMixGeometry(f.world,invoke).mix(f.receiver,s,5);assert.deepEqual(traits,[5,5,9]);assert.equal(maps,4);
});
test('geometry reloads saved move pointer after copy and incoming counter after callback',()=>{
 const f=fixture(),s=f.source;s.field12904=3;s.field12908.set([0,1,2,3,4,10,11,12,13,14,20,21,22,23,24]);let selected=0;
 const invoke=(owner,table,slot,...args)=>{if(slot===4){selected++;if(selected===1){f.heap.writePointer(f.frames[0],0,f.heap.bytes(s,0x12908+20,20));new DataView(f.frames[0].buffer).setInt32(4,1,true);}return 1;}};
 createNativePhenotypeMixGeometry(f.world,invoke).mix(f.receiver,s,5);assert.equal(selected,2);assert.deepEqual([...f.receiver.field12908.slice(0,10)],[0,1,2,3,4,20,21,22,23,24]);
});
test('geometry captures final trait across line callback and reloads clothing/table afterward',()=>{
 const f=fixture(),s=f.source,r=f.receiver,other={address:0x1234};s.field3210=0;const calls=[];
 createNativePhenotypeMixGeometry(f.world,(owner,table,slot,...args)=>{calls.push([table,slot,...args]);if(slot===0x2c){s.field3210=1;r.field0=other;new DataView(f.frames[0].buffer).setInt32(8,99,true);}}).mix(r,s,5);
 assert.deepEqual(calls.map(c=>c.slice(1)),[[0x2c,s,5],[0x64,s,5]]);assert.equal(calls[1][0],other);
});
test('geometry native exceptions release automatic frame; diagnostic failures retain it',()=>{
 for(const native of [true,false]){const f=fixture(),error=Error('child');if(native)error.nativeCode=0xc0000005;assert.throws(()=>createNativePhenotypeMixGeometry(f.world,()=>{throw error;}).mix(f.receiver,f.source,5),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});


test('geometry null clothing pointer skips the adjustment child on actual LnZ storage',()=>{
 const f=fixture();f.source.field3210=null;let calls=0;
 createNativePhenotypeMixGeometry(f.world,(_owner,_table,slot)=>{assert.equal(slot,0x2c);calls++;}).mix(f.receiver,f.source,5);
 assert.equal(calls,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('MixHelpers geometry/whisker slots compose actual ball, line, clothing and mapping children with override precedence',()=>{
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...h.hostServices};
 for(const name of ['MixGeometry','MixWhiskers','CopyBall','FurMark','BallAppearance','CopyLinez','ClothingAdjustment'])w['getNativePhenotype'+name+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);
 const make=()=>{const raw=w.allocateNativePetConstruction(0x1ec8c),views=createNativeHeapRecordViews(h,raw),r=createNativeLnzStorage(h,raw,0,0x1ec8c,views);r.field0={address:0x5aa99c};r.field8=10;r.field11900=100;r.field118fc=100;r.field118ec=100;for(const key of ['field8a0','field8a4','field8a8','field8ac'])r[key]=100;for(const offset of [0x1ec74,0x1ec80]){views.pointers.add(offset);views.embed(r,'field'+offset.toString(16),views.record(offset,12));}views.embed(r,'field1e274',{field188:Array(512).fill(10)});return r;};
 const r=make(),s=make(),helpers=createNativePhenotypeMixHelpers(w);s.field0={address:0x5aa4a0};assert.throws(()=>helpers.invoke(s,s.field0,0x68,r,4),/invokeUnknownNativePhenotypeMixVirtual/);r.field1ec80.field0=w.allocateNativePetConstruction(0);s.field74[0]=8;s.field74[1]=8;s.field35cc[0]=7;s.field37cc=1;s.field37d4.set([0,1,2,3,4,5,6,7,8,1]);
 s.field3210=w.allocateNativePetConstruction(432);const sourceAdjustment=new DataView(s.field3210.buffer);sourceAdjustment.setUint8(8*24,1);sourceAdjustment.setInt32(8*24+4,123,true);
 helpers.invoke(r,r.field0,0x68,s,4);assert.equal(r.field35cc[0],7);assert.equal(r.field37d0,1);assert.equal(r.field1ec80.field4,1);assert.equal(h.readPointer(r.field1ec80.field0,0),s);const adjustment=h.bytes(r.field3210);assert.equal(new DataView(adjustment.buffer,adjustment.byteOffset).getInt32(8*24+4,true),123);
 s.field3210=null;s.field37cc=0;s.field54=1;s.field74[0]=14;s.field74[1]=14;s.field10014.set([0,1,99,0,0,0]);helpers.invoke(r,r.field0,0x8c,s);assert.deepEqual([...r.field10014.slice(0,3)],[0,1,99]);assert.equal(r.field100d4[0],1);assert.equal(h.stackDiagnostics().frames,0);
 for(const slot of [0x68,0x8c]){w.invokeNativePhenotypeMixHelperVirtual=(...args)=>{assert.deepEqual(args,[r,r.field0,slot,s,5]);return 77;};assert.equal(helpers.invoke(r,r.field0,slot,s,5),77);}h.hostServices.freeNativePetConstruction(r.field3210);h.hostServices.freeNativePetConstruction(r.field1ec80.field0);
});
