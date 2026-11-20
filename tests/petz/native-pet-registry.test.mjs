import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetConstruction,NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';
import {NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

function fixture(){
 const sizes=[],heap=createNativeRuntimeMemory({allocateBytes:n=>{sizes.push(n);return new Uint8Array(n).fill(0xa5);}});
 const storage=heap.registerStaticStorage(new Uint8Array(0x1c).fill(0xc7)),world={...heap.hostServices};
 const api=createNativePetRegistry(world,storage);api.bind();return{heap,world,api,storage,sizes};
}
test('both original empty registry constructors allocate distinct cleared bytes and publish live globals',()=>{
 const f=fixture(),steps=[];const alloc=f.world.allocateNativePetConstruction;
 f.world.allocateNativePetConstruction=n=>{steps.push([f.world.global66aa00,f.world.global66aa04,f.world.global66aa08,f.world.global66aa10,f.world.global66aa14,f.world.global66aa18]);return alloc(n);};
 f.api.constructDescriptors();f.api.constructInfos();
 assert.deepEqual(f.sizes,[1,1]);assert.notEqual(f.world.global66aa00,f.world.global66aa10);
 assert.deepEqual([...f.world.global66aa00],[0]);assert.deepEqual([...f.world.global66aa10],[0]);
 assert.deepEqual(steps[0].slice(0,3),[null,0,0]);assert.deepEqual(steps[1].slice(3),[null,0,0]);
 assert.deepEqual([...f.storage.subarray(12,16)],[0xc7,0xc7,0xc7,0xc7]);
 assert.equal(f.world.getReservedAlpoInitializationIds().count,0);assert.deepEqual(f.world.getReservedAlpoInitializationIds().entries,[]);assert.deepEqual(f.world.getPetLnzBreedRecords(),[]);
 f.heap.hostServices.freeNativePetConstruction(f.world.global66aa00);f.heap.hostServices.freeNativePetConstruction(f.world.global66aa10);
 assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('registry accessors reload descriptors, counts and canonical intrusive references from shared bytes',()=>{
 const f=fixture();f.api.constructDescriptors(1);f.api.constructInfos(1);
 const descriptor=nativeLoadInfoStorage(f.world.global66aa00);descriptor.field0=42;f.world.global66aa04=1;
 const reserved=f.world.getReservedAlpoInitializationIds();assert.equal(reserved.entries[0].field0,42);assert.equal(reserved.count,1);
 new DataView(f.storage.buffer).setInt32(4,0,true);assert.equal(reserved.count,0);assert.deepEqual(reserved.entries,[]);
 const replacement=f.heap.hostServices.allocateNativePetConstruction(0x430);nativeLoadInfoStorage(replacement).field0=71;f.world.global66aa00=replacement;f.world.global66aa04=1;assert.equal(reserved.entries[0].field0,71);
 f.world.global66aa14=1;const ref=f.api.infoRows()[0];assert.equal(ref,f.world.global66aa10,'row zero preserves already-published allocation identity');
 ref.field4=ref;ref.field8=ref;ref.fieldc=null;const target={field1408:{}};target.field1408.field4=target.field1408;target.field1408.field8=target.field1408;
 createNativeReferenceLink({}).link(ref,target.field1408);ref.fieldc=target;
 assert.equal(f.heap.readPointer(f.world.global66aa10,4),target.field1408);assert.equal(f.heap.readPointer(f.world.global66aa10,12),target);
 assert.equal(target.field1408.field4,ref);createNativeReferenceLink({}).detach(ref);assert.equal(target.field1408.field4,target.field1408);assert.equal(f.heap.readPointer(f.world.global66aa10,4),ref);
});
test('native allocation error retains constructor stores, prior vector owner and diagnostic mutation',()=>{
 const f=fixture();f.api.constructDescriptors();const prior=f.world.global66aa00,state={},calls=[];
 f.world.allocateNativePetConstruction=()=>null;f.world.getRawMemoryErrorState=()=>state;
 f.world.reportRawMemoryDiagnostic=(...args)=>{calls.push(args);state.code=17;};
 assert.throws(()=>f.api.constructInfos(3),error=>error.nativeCode===17&&error.parameter==='48');
 assert.deepEqual(calls,[[0x63ac58,0x640a98,0x16f,1]]);assert.equal(f.world.global66aa00,prior);
 assert.equal(f.world.global66aa10,null);assert.equal(f.world.global66aa14,0);assert.equal(f.world.global66aa18,3);assert.equal(f.heap.bytes(prior)[0],0);
});
test('CRT callbacks release both empty vector owners once and preserve unrelated guard bits',()=>{
 const f=fixture(),callbacks=[];f.world.registerNativeExitHandler=callback=>{callbacks.push(callback);return 0;};
 f.api.initializeDescriptors();f.api.initializeInfos();assert.equal(callbacks.length,2);
 assert.throws(()=>callbacks[1](),/global66a990/);assert.equal(f.heap.diagnostics().heapAllocations,2);
 f.world.global66a990=0x80;f.world.global66a991=0x40;
 callbacks[1]();callbacks[0]();callbacks[1]();callbacks[0]();
 assert.equal(f.world.global66a990,0x81);assert.equal(f.world.global66a991,0x41);
 assert.equal(f.world.global66aa00,null);assert.equal(f.world.global66aa10,null);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('registry destruction unlinks captured canonical rows without destroying their external PetzInfo',()=>{
 const f=fixture();f.api.constructInfos(2);f.world.global66aa14=2;
 const rows=f.api.infoRows(),target={field1408:{},live:true};target.field1408.field4=target.field1408;target.field1408.field8=target.field1408;
 for(const ref of rows){ref.field0={address:0x5a79ec};ref.field4=ref;ref.field8=ref;ref.fieldc=target;createNativeReferenceLink({}).link(ref,target.field1408);}
 const bytes=f.heap.bytes(f.world.global66aa10);f.api.destroyInfos();
 assert.equal(target.field1408.field4,target.field1408);assert.equal(target.field1408.field8,target.field1408);assert.equal(target.live,true);
 assert.equal(f.world.global66aa10,null);assert.equal(f.world.global66aa14,2);assert.equal(f.world.global66aa18,2);
 assert.equal(new DataView(bytes.buffer).getUint32(0,true),0x5a76ac);assert.equal(new DataView(bytes.buffer).getUint32(16,true),0x5a76ac);
 assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('reference destruction captures old rows and count but frees the live vector after callbacks',()=>{
 const f=fixture();f.api.constructInfos(2);f.world.global66aa14=2;const old=f.world.global66aa10,rows=f.api.infoRows();
 const first={address:0x123456},second={address:0x123460},replacement=f.heap.hostServices.allocateNativePetConstruction(16),calls=[];
 rows[0].field0=first;rows[1].field0=first;
 f.world.invokeNativePetRegistryReferenceVirtual=(ref,table,slot,flags)=>{
  calls.push([ref,table,slot,flags]);
  if(calls.length===1){rows[1].field0=second;f.world.global66aa14=0;f.world.global66aa10=replacement;}
 };
 f.api.destroyInfos();assert.deepEqual(calls,[[rows[0],first,8,0],[rows[1],second,8,0]]);
 assert.equal(f.world.global66aa10,null);assert.throws(()=>f.heap.bytes(replacement),/not been freed/);assert.equal(f.heap.bytes(old).length,32);
 f.heap.hostServices.freeNativePetConstruction(old);
});
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
test('registry descriptor append constructs real defaults and growth copies all1072 bytes before retiring old backing',()=>{
 const f=fixture();f.api.constructDescriptors();const a=f.api.appendDescriptor();assert.equal(a.field0,-1);assert.equal(a.field318,0xacb0003);a.backing[0x307]=0x91;a.field0=3100;const old=f.world.global66aa00,b=f.api.appendDescriptor();assert.equal(f.world.global66aa04,2);assert.equal(f.world.global66aa08,2);assert.equal(b.field0,-1);assert.equal(f.api.descriptorRows()[0].field0,3100);assert.equal(f.api.descriptorRows()[0].backing[0x307],0x91);assert.throws(()=>f.heap.bytes(old));f.api.destroyDescriptors();assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('registry info growth relinks actual PetzInfo head, retires old references and never destroys pointee',()=>{
 const f=fixture();f.api.constructInfos();const info=constructNativePetzInfo(f.world.allocateNativePetConstruction(0x5bc88),f.world),a=f.api.appendInfo();f.api.assignInfo(a,info);assert.equal(info.field1408.field4,a);const old=f.world.global66aa10,b=f.api.appendInfo(),rows=f.api.infoRows();assert.equal(rows[0].fieldc,info);assert.equal(b.fieldc,null);assert.equal(info.field1408.field4,rows[0]);assert.equal(info.field1408.field8,rows[0]);assert.throws(()=>f.heap.bytes(old));f.api.assignInfo(b,info);assert.equal(info.field1408.field4,b);f.api.destroyInfos();assert.equal(info.field1408.field4,info.field1408);assert.equal(info.field1408.field8,info.field1408);assert.ok(f.heap.bytes(info).length>=0x5bc88);
});


test('roster-first heap table identity survives later actual Pet and PetzInfo construction',()=>{
 const f=fixture();f.api.constructInfos();f.api.appendInfo(null);
 const roster=f.api.infoRows()[0];assert.equal(roster.field0,NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE);
 Object.assign(f.world,{nextUnixTime:()=>123,nextRandom:()=>20,getNativeNullSprite:()=>null});
 const actor=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');
 createNativePetConstruction(actor,f.world).construct(1);
 const reference=actor.execution.field4b58,info=actor.execution.field4b64;
 assert.equal(reference.field0,NATIVE_PET_CONSTRUCTION_VTABLES.petzInfoReference);
 assert.equal(reference.field0,roster.field0);assert.equal(reference.fieldc,info);
 assert.equal(info.field1408.field4,reference);assert.equal(info.field1408.field8,reference);
 createNativeReferenceLink(f.world).unlink(reference);
 assert.equal(reference.fieldc,null);assert.equal(info.field1408.field4,info.field1408);
});
