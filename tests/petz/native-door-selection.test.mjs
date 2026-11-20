import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeDoorSelection} from '../../web/petz/native-door-selection.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nativeRuntimeMemory:heap,stricmp:(a,b)=>a.toLowerCase()===b.toLowerCase()?0:1,getNativeDoorSelectionStackBytes:n=>new Uint8Array(n).fill(0xa5)},shell=createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(0x764)).record(0,0x764),head={};head.field4=head;head.field8=head;const make=kind=>{const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field3ac4=kind;actor.execution.flag1c8=0;actor.execution.field3430.flag8=0;return actor;},first=make(2),second=make(2),other=make(1),caseActor={execution:{field3c60:0},field130:{field4:0}};world.global66ab54=caseActor;world.resolveReferenceLinkHead=()=>head;world.global66a820={field32a:'Family Room',field110:[first,second,other],field114:3};let draws=0;world.nextRandom=()=>{draws++;return 4;};const baseline=heap.diagnostics().heapAllocations;return{heap,world,shell,head,first,second,other,caseActor,baseline,draws:()=>draws,api:createNativeDoorSelection(world)};}
function clean(f){assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,f.baseline);assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);}

test('Door selection missing or blocked Case releases real references and skips RNG',()=>{
 for(const kind of ['missing','blocked','lowercase-adoption']){const f=fixture();if(kind==='missing')f.world.global66ab54=null;else f.caseActor.execution.field3c60=2;if(kind==='lowercase-adoption')f.world.global66a820.field32a='adoption center';assert.equal(f.api.select(),kind==='lowercase-adoption'?f.second:null);assert.equal(f.draws(),kind==='lowercase-adoption'?1:0);clean(f);}
});

test('Door selection recursively snapshots available doors and returns selected borrowed owner',()=>{
 const f=fixture();f.first.execution.flag1c8=1;f.other.execution.field3430={flag8:1,field110:[f.second],field114:1};f.world.global66a820.field110=[f.first,f.other];f.world.global66a820.field114=2;f.world.global66a820.field32a='Nursery';assert.equal(f.api.select(),f.second);assert.equal(f.draws(),1);clean(f);
});

test('Door selection empty query does not consume randomness and reloads Case singleton',()=>{
 const f=fixture();f.first.execution.flag1c8=1;f.second.execution.flag1c8=1;assert.equal(f.api.select(),null);assert.equal(f.draws(),0);clean(f);
 const g=fixture(),original=g.world.resolveReferenceLinkHead;let count=0;g.world.resolveReferenceLinkHead=(...args)=>{if(++count===1)g.world.global66ab54={execution:{field3c60:2},field130:{field4:0}};return original(...args);};assert.equal(g.api.select(),null);assert.equal(count,2);clean(g);
});

test('Door selection captures count before RNG and reads current vector afterward',()=>{
 const f=fixture(),scratch=new Uint8Array(32);f.world.getNativeDoorSelectionStackBytes=()=>scratch;f.world.nextRandom=()=>{const data=new DataView(scratch.buffer);assert.equal(data.getInt32(8,true),2);data.setInt32(8,1,true);const raw=f.heap.readPointer(scratch,4);f.heap.writePointer(raw,4,f.first);return 4;};assert.equal(f.api.select(),f.first);clean(f);
});

test('Door query native failures retire predicate and both vectors; host failures retain diagnostic prefix',()=>{
 for(const native of [true,false]){const f=fixture(),error=native?{nativeCode:6}:Error('query');f.world.invokeNativePetCandidateActorVirtual=()=>{throw error;};assert.throws(()=>f.api.select(),e=>e===error);if(native)clean(f);else{assert.equal(f.heap.stackDiagnostics().frames,1);assert.ok(f.heap.diagnostics().heapAllocations>f.baseline);}}
});


test('Door predicate child failure performs base unlink once before vector unwind',()=>{
 const f=fixture(),scratch=new Uint8Array(32),error={nativeCode:7},child={field0:{address:0x123456}},back={};let predicate,unlinks=0,backWrites=0;
 f.world.getNativeDoorSelectionStackBytes=()=>scratch;
 f.world.invokeNativePetCandidateActorVirtual=()=>{
  if(!predicate){const views=createNativeHeapRecordViews(f.heap,scratch);for(const offset of[16,20,24,28])views.pointers.add(offset);predicate=views.record(16,16);predicate.field4=child;predicate.field8=back;Object.defineProperty(back,'field4',{set(value){backWrites++;assert.equal(value,child);}});}
  return 2;
 };
 f.world.invokeNativeWorldScenePredicate=(receiver,table,slot)=>{unlinks++;assert.equal(receiver,child);assert.equal(table,child.field0);assert.equal(slot,0);throw error;};
 assert.throws(()=>f.api.select(),e=>e===error);assert.equal(unlinks,1);assert.equal(backWrites,1);assert.equal(child.field8,back);clean(f);
});


test('Door early and EH releases clear storage only after a successful free; final borrowed return leaves its word',()=>{
 for(const kind of ['early','native-query','final','free-failure']){const f=fixture(),scratch=new Uint8Array(32),data=new DataView(scratch.buffer),original=f.world.freeNativePetConstruction,error={nativeCode:88};f.world.getNativeDoorSelectionStackBytes=()=>scratch;let calls=0,failed;
 if(kind==='early'||kind==='free-failure')f.world.global66ab54=null;
 if(kind==='native-query')f.world.invokeNativePetCandidateActorVirtual=()=>{throw error;};
 f.world.freeNativePetConstruction=p=>{calls++;if(kind==='free-failure'){failed=p;assert.notEqual(data.getUint32(4,true),0);throw error;}return original(p);};
 if(kind==='native-query'||kind==='free-failure')assert.throws(()=>f.api.select(),e=>e===error);else f.api.select();
 assert.equal(data.getUint32(4,true)===0,kind==='early'||kind==='native-query',kind);assert.equal(f.heap.stackDiagnostics().frames,0);if(kind==='free-failure'){assert.equal(calls,1);original(failed);}clean(f);}
});
