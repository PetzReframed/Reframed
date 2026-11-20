import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeRelationshipManager} from '../../web/petz/native-relationship-manager.js';
import {createNativeRelationshipIdentityRows} from '../../web/petz/native-relationship-identity-rows.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},rows=createNativeRelationshipManager(world),api=createNativeRelationshipIdentityRows(world),alloc=n=>world.allocateNativePetConstruction(n);return{heap,world,rows,api,alloc};}
const word=(heap,p,i)=>{const b=heap.bytes(p,i*4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
test('identity copy writes18 bytes preserving padding; UUID comparison precedes live WORD checks',()=>{
 const f=fixture(),a=createNativeHeapRecordViews(f.heap,f.alloc(20)).record(0,20,{words:[16]}),b=createNativeHeapRecordViews(f.heap,f.alloc(20)).record(0,20,{words:[16]});a.field0=1;a.field4=2;a.field8=3;a.fieldc=4;a.field10=55;
 f.api.copyIdentifier(b,a);assert.equal(b.field10,55);assert.deepEqual([...f.heap.bytes(b,18,2)],[0xa5,0xa5]);
 const status={};f.world.uuidEqual=(first,second,out)=>{assert.equal(out,status);assert.equal(first.byteOffset,f.heap.bytes(b).byteOffset);assert.equal(second.byteOffset,f.heap.bytes(a).byteOffset);a.field10=9;b.field10=9;return 1;};assert.equal(f.api.equalIdentifier(a,b,status),1);f.world.uuidEqual=()=>{a.field10=9;b.field10=10;return 1;};assert.equal(f.api.equalIdentifier(a,b),0);f.world.uuidEqual=()=>0;assert.equal(f.api.equalIdentifier(a,b),0);
});
test('zero allocation is owned; deep copy and grow retire independent old index owners',()=>{
 const f=fixture(),v={pointer:null,count:0,capacity:0};let first=f.api.append(v);assert.equal(v.count,1);assert.equal(first.field20&65535,65535);f.api.appendIndex(first,17);f.api.appendIndex(first,23);first.field10=123;first.field20=42;
 const oldOuter=v.pointer,oldIndexes=first.field4;const second=f.api.append(v);assert.equal(v.count,2);assert.equal(v.capacity,2);first=f.rows.row(v.pointer,0,36);assert.notEqual(first.field4,oldIndexes);assert.equal(first.field10,123);assert.equal(first.field20,42);assert.deepEqual([word(f.heap,first.field4,0),word(f.heap,first.field4,1)],[17,23]);assert.throws(()=>f.heap.bytes(oldOuter));assert.throws(()=>f.heap.bytes(oldIndexes));assert.equal(second.field8,0);
 f.api.destroy(first);f.api.destroy(second);f.world.freeNativePetConstruction(v.pointer);
});
test('assignment shrink retains unused index bytes and self-assignment preserves data',()=>{
 const f=fixture(),v={pointer:null,count:0,capacity:0},a=f.api.append(v);for(const x of[7,8,9])f.api.appendIndex(a,x);const raw=f.alloc(36);f.rows.constructRows(raw,0,1,36);const b=f.rows.row(raw,0,36);f.api.appendIndex(b,11);b.field20=99;f.api.assign(a,b);assert.equal(a.field8,1);assert.equal(a.field20,99);assert.equal(word(f.heap,a.field4,1),8);f.api.assign(a,a);assert.equal(word(f.heap,a.field4,0),11);
});
test('allocation failure publishes capacity but retains old pointer/count; constructor publishes base table only after allocation',()=>{
 const f=fixture(),v={pointer:null,count:0,capacity:0},error=Object.assign(Error('allocation'),{nativeCode:1});f.world.allocateNativePetConstruction=()=>{throw error;};assert.throws(()=>f.api.append(v),e=>e===error);assert.deepEqual(v,{pointer:null,count:0,capacity:1});const row={field0:123,field4:8,field8:9,fieldc:10};assert.throws(()=>f.api.construct(row),e=>e===error);assert.deepEqual(row,{field0:123,field4:null,field8:0,fieldc:0});
});
test('row virtual retirement captures original table; failure preserves new live storage and old owning rows',()=>{
 const f=fixture(),v={pointer:null,count:0,capacity:0},first=f.api.append(v);first.field0=0x123456;const old=v.pointer,error=Object.assign(Error('destructor'),{nativeCode:1});let call;
 f.world.invokeNativeRelationshipIdentityRowDestructor=(row,table,slot,flags)=>{call=[table,slot,flags];throw error;};assert.throws(()=>f.api.append(v),e=>e===error);assert.deepEqual(call,[0x123456,0,0]);assert.notEqual(v.pointer,old);assert.equal(v.count,1);assert.equal(v.capacity,2);assert.equal(f.heap.bytes(old).length,36);
});
test('destruction sets base before free and clears pointer only after successful free',()=>{
 const f=fixture(),row={};f.api.construct(row);const p=row.field4,error=Error('free');f.world.freeNativePetConstruction=raw=>{assert.equal(raw,p);assert.equal(row.field0,0x5bf47c);throw error;};assert.throws(()=>f.api.destroy(row),e=>e===error);assert.equal(row.field4,p);
});
