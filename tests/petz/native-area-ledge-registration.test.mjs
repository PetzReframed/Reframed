import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeAreaLedgeRegistration} from '../../web/petz/native-area-ledge-registration.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeAreaLedgeStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const raw=world.allocateNativePetConstruction(0xaf4),area=createNativeAreaStorage(heap,raw);
 area.field658=null;area.field65c=0;area.field660=0;
 return{heap,world,raw,area,api:createNativeAreaLedgeRegistration(world)};
}
const rows=f=>Array.from({length:f.area.field65c},(_,i)=>f.heap.readPointer(f.area.field658,4*i));

test('AddLedge preserves order and duplicates through growth; null has no effect',()=>{
 const f=fixture(),one={},two={},three={};f.api.add(f.area,null);f.api.add(f.area,0);
 assert.equal(f.heap.diagnostics().heapAllocations,1);
 for(const ledge of[one,two,one,three])f.api.add(f.area,ledge);
 assert.deepEqual(rows(f),[one,two,one,three]);assert.equal(f.area.field660,4);
 assert.equal(f.heap.diagnostics().heapAllocations,2);
 f.api.remove(f.area,one);assert.deepEqual(rows(f),[two,one,three]);
 assert.equal(f.area.field660,4);assert.equal(f.heap.readPointer(f.area.field658,12),three);
 f.api.remove(f.area,three);f.api.remove(f.area,two);f.api.remove(f.area,one);
 assert.equal(f.area.field65c,0);assert.equal(f.area.field660,4);
 f.world.freeNativePetConstruction(f.area.field658);f.world.freeNativePetConstruction(f.raw);
 assert.equal(f.heap.diagnostics().heapAllocations,0);
});

test('missing removal leaves empty and nonempty vectors untouched, including repeated removal',()=>{
 const f=fixture(),one={},two={},absent={};f.api.remove(f.area,absent);
 assert.equal(f.area.field65c,0);assert.equal(f.area.field658,null);
 f.api.add(f.area,one);f.api.add(f.area,two);
 const allocation=f.area.field658,before=f.heap.bytes(allocation).slice();
 f.api.remove(f.area,absent);assert.deepEqual(rows(f),[one,two]);
 assert.deepEqual(f.heap.bytes(allocation),before);assert.equal(f.area.field658,allocation);
 f.api.remove(f.area,one);f.api.remove(f.area,one);assert.deepEqual(rows(f),[two]);
 f.api.remove(f.area,two);f.api.remove(f.area,two);assert.equal(f.area.field65c,0);
});

test('growth publishes capacity before allocation failure but retains old vector and count',()=>{
 const f=fixture(),one={},two={},error=Object.assign(Error('allocation'),{nativeCode:9});
 f.api.add(f.area,one);const old=f.area.field658;
 f.world.allocateNativePetConstruction=n=>{assert.equal(n,8);assert.equal(f.area.field660,2);throw error;};
 assert.throws(()=>f.api.add(f.area,two),e=>e===error);
 assert.equal(f.area.field658,old);assert.equal(f.area.field65c,1);assert.deepEqual(rows(f),[one]);
});

test('PetzNew null result reports original diagnostic without publishing new vector',()=>{
 const f=fixture(),state={},calls=[];f.world.allocateNativePetConstruction=()=>null;
 f.world.getRawMemoryErrorState=()=>state;f.world.reportRawMemoryDiagnostic=(...args)=>calls.push(args);
 assert.throws(()=>f.api.add(f.area,{}),e=>e.nativeCode===1);
 assert.deepEqual(state,{parameter:'4',code:1});assert.deepEqual(calls,[[0x63ac58,0x640a98,0x16f,1]]);
 assert.equal(f.area.field658,null);assert.equal(f.area.field65c,0);assert.equal(f.area.field660,1);
});

test('growth publishes copied contents before freeing the old borrowed-pointer vector',()=>{
 const f=fixture(),one={},two={};f.api.add(f.area,one);const old=f.area.field658,free=f.world.freeNativePetConstruction;
 f.world.freeNativePetConstruction=p=>{assert.equal(p,old);assert.notEqual(f.area.field658,old);assert.deepEqual(rows(f),[one]);free(p);};
 f.api.add(f.area,two);assert.deepEqual(rows(f),[one,two]);
});

test('AddLedge owns exact12-byte automatic locals even on null and leaves non-growth bytes untouched',()=>{
 const f=fixture(),supplied=[];f.world.getNativeAreaLedgeStackBytes=n=>{assert.equal(n,12);const b=new Uint8Array(n).fill(0xa5);supplied.push(b);return b;};
 f.api.add(f.area,null);assert.deepEqual([...supplied[0]],Array(12).fill(0xa5));assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 f.api.add(f.area,{});f.api.add(f.area,{});f.api.add(f.area,{});f.api.add(f.area,{});
 assert.deepEqual([...supplied.at(-1)],Array(12).fill(0xa5));assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('growth preserves the original capacity-selection locals through allocator and old-vector release callbacks',()=>{
 const f=fixture(),one={},two={},bytes=new Uint8Array(12).fill(0xa5);f.api.add(f.area,one);
 f.world.getNativeAreaLedgeStackBytes=()=>bytes;const allocate=f.world.allocateNativePetConstruction,free=f.world.freeNativePetConstruction;let callbacks=0;
 const check=()=>{assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:12});const view=new DataView(bytes.buffer);assert.deepEqual([0,4,8].map(o=>view.getInt32(o,true)),[1,2,2]);callbacks++;};
 f.world.allocateNativePetConstruction=n=>{check();return allocate(n);};f.world.freeNativePetConstruction=p=>{check();return free(p);};
 f.api.add(f.area,two);assert.equal(callbacks,2);assert.deepEqual(rows(f),[one,two]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('AddLedge native allocation failure retires automatic locals but diagnostic failures retain their captured prefix',()=>{
 for(const native of[true,false]){const f=fixture(),error=native?{nativeCode:88}:Error('missing allocator');f.world.allocateNativePetConstruction=()=>{assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:12});throw error;};assert.throws(()=>f.api.add(f.area,{}),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.equal(f.area.field660,1);assert.equal(f.area.field65c,0);assert.equal(f.area.field658,null);}
});
