import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSoundBufferPool} from '../../web/petz/native-sound-mixer.js';
import {createNativeSoundWavePlayback} from '../../web/petz/native-sound-wave-playback.js';
import {createNativeSoundPoolLifetime,initializeNativeSoundPoolLifetime} from '../../web/petz/native-sound-pool-lifetime.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.registerStaticStorage(new Uint8Array(80*0x15c).fill(0xa5)),globals={field65b4c0:createNativeSoundBufferPool(raw)},exits=[],world={...heap.hostServices,getNativeSoundMixerGlobals:()=>globals,registerNativeExitHandler:fn=>exits.push(fn)};
 initializeNativeSoundPoolLifetime(world,heap);
 const wave=createNativeSoundWavePlayback(world),row=i=>wave.project(heap.bytes(raw,i*0x15c,0x128)),allocate=heap.hostServices.allocateNativePetConstruction;
 function own(i){const r=row(i),result=[allocate(9),allocate(7),allocate(5)];[r.field118,r.field0,r.field10c]=result;return result;}
 return {heap,raw,globals,world,exits,row,own,api:createNativeSoundPoolLifetime(world)};
}
test('static constructor preserves padding, creates unique handles and registers one guarded CRT retirement',()=>{
 const f=fixture(),d=new DataView(f.raw.buffer,f.raw.byteOffset,f.raw.length);
 assert.equal(f.globals.field66205c,80);assert.equal(f.exits.length,1);
 for(let i=0;i<80;i++){assert.equal(d.getInt32(i*0x15c+0x140,true),i);assert.equal(d.getInt32(i*0x15c+0x13c,true),-1);assert.equal(d.getUint16(i*0x15c+0x124,true),16);assert.equal(f.raw[i*0x15c+0x139],0xa5);}
 const lower=f.own(3),upper=f.own(79),freed=[],free=f.world.freeNativePetConstruction;
 f.globals.field6620b4=0xa4;
 f.world.freeNativePetConstruction=p=>{assert.equal(f.globals.field6620b4&1,1);freed.push(p);free(p);};
 f.exits[0]();assert.deepEqual(freed,[...upper,...lower]);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.globals.field6620b4,0xa5);
 f.exits[0]();assert.equal(freed.length,6);assert.equal(f.heap.bytes(f.raw).length,80*0x15c);
});
test('native failure retires remaining earlier rows without replaying failed member; guard remains set',()=>{
 const f=fixture(),lower=f.own(4),upper=f.own(79),error=Object.assign(Error('free'),{nativeCode:5}),freed=[],free=f.world.freeNativePetConstruction;
 f.world.freeNativePetConstruction=p=>{freed.push(p);if(p===upper[1])throw error;free(p);};
 assert.throws(()=>f.api.exit(),e=>e===error);assert.deepEqual(freed,[upper[0],upper[1],...lower]);
 assert.equal(f.row(79).field118,null);assert.equal(f.row(79).field0,upper[1]);assert.equal(f.row(79).field10c,upper[2]);
 assert.equal(f.heap.diagnostics().heapAllocations,2);f.api.exit();assert.equal(freed.length,5);
});
test('host failure preserves unvisited rows; a second native unwind failure remains explicit',()=>{
 const f=fixture(),lower=f.own(4),upper=f.own(79),error=Error('host');
 f.world.freeNativePetConstruction=()=>{throw error;};assert.throws(()=>f.api.exit(),e=>e===error);assert.equal(f.heap.diagnostics().heapAllocations,6);
 const g=fixture();g.own(4);g.own(79);g.world.freeNativePetConstruction=()=>{throw Object.assign(Error('native C++'),{nativeCode:0xe06d7363});};
 assert.throws(()=>g.api.exit(),/CRT termination/);assert.equal(g.heap.diagnostics().heapAllocations,6);
});

test('unwind filter propagates a second non-C++ native exception without substituting termination',()=>{
 const f=fixture();f.own(4);f.own(79);let n=0;const first=Object.assign(Error('first'),{nativeCode:5}),second=Object.assign(Error('second'),{nativeCode:0xc0000005});
 f.world.freeNativePetConstruction=()=>{throw ++n===1?first:second;};
 assert.throws(()=>f.api.exit(),e=>e===second);assert.equal(n,2);
});
test('WaveFile destruction captures each pointer once and clears only after successful free',()=>{
 const owned={},order=[],record={field0:null,field10c:null};let reads=0;
 Object.defineProperty(record,'field118',{get(){reads++;return owned;},set:value=>order.push(['clear',value])});
 createNativeSoundWavePlayback({freeNativePetConstruction:p=>order.push(['free',p])}).destroy(record);
 assert.equal(reads,1);assert.deepEqual(order,[['free',owned],['clear',null]]);
});
