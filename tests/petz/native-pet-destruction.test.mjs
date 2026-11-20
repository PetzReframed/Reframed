import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetConstruction,NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {nativePetEventRow,NATIVE_PET_EVENT_TABLE} from '../../web/petz/native-pet-event-insertion.js';
import {createNativeAreaRestoredPets} from '../../web/petz/native-area-restored-pets.js';
import {nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
import {createNativeWorldSceneChanges} from '../../web/petz/native-world-scene-changes.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2c:0,flag2d:1,field2c8:null};
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>20,getNativeNullSprite:()=>null,getShlGlobals:()=>shell,
  global66a860:0,global66a85c:[],global66aacc:null,global66ab54:null,global66a820:null,global66a810:{field50:0,field4c:[]},
  resolveReferenceLinkHead:(actor,offset)=>actor.execution['field'+offset.toString(16)]};
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');
 createNativePetConstruction(actor,world).construct(1);
 return{heap,world,actor,ops:createNativePetDestruction(world),shell};
}
function eventRow(f){const raw=f.world.allocateNativePetConstruction(40),row=nativePetEventRow(raw),heads=[{},{}];row.field0=NATIVE_PET_EVENT_TABLE;for(const [i,ref]of[row.field8,row.field18].entries()){constructNativeSpriteReference(ref);const head=heads[i];head.field4=head;head.field8=head;createNativeReferenceLink(f.world).link(ref,head);}return{raw,row,heads};}
test('queued event vector projects and retires both real intrusive references before freeing storage',()=>{const f=fixture(),e=eventRow(f),vector={field0:e.raw,field4:1,field8:1},free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{if(p===e.raw)for(const head of e.heads){assert.equal(head.field4,head);assert.equal(head.field8,head);}free(p);};f.ops.scalarVector(vector);assert.equal(vector.field0,null);assert.throws(()=>f.heap.bytes(e.raw),/freed/);f.ops.deletePet(f.actor,1);assert.equal(f.heap.diagnostics().heapAllocations,0);});
test('event scalar deleting path frees only after both references retire',()=>{const f=fixture(),e=eventRow(f),free=f.world.freeNativePetConstruction;f.actor.execution.field4afc=e.row;let freed=false;f.world.freeNativePetConstruction=p=>{if(p===e.row){freed=true;for(const head of e.heads)assert.equal(head.field4,head);}free(p);};f.ops.deletePet(f.actor,1);assert.equal(freed,true);assert.equal(f.heap.diagnostics().heapAllocations,0);});
test('event destructor failure preserves published base tables and the unretired reference/storage',()=>{const f=fixture(),e=eventRow(f),vector={field0:e.raw,field4:1},firstTable=e.row.field8.field0,error=Error('reference detach failure');Object.defineProperty(e.heads[1],'field8',{configurable:true,set:()=>{throw error;}});assert.throws(()=>f.ops.scalarVector(vector),x=>x===error);assert.equal(e.row.field0.address,0x5b87c8);assert.equal(e.row.field18.field0.address,0x5a76ac);assert.equal(e.row.field8.field0,firstTable);assert.equal(vector.field0,e.raw);assert.equal(f.heap.bytes(e.raw).length,40);});
test('complete constructed pet scalar destructor releases sole-owned info, members, base and enclosing storage',()=>{
 const f=fixture(),observer=constructNativeSpriteReference({});observer.fieldc=f.actor;
 createNativeReferenceLink(f.world).link(observer,f.actor.execution.field4bd8);
 f.shell.field2c8=f.actor;
 f.ops.deletePet(f.actor,1);
 assert.equal(observer.fieldc,null);assert.equal(observer.field4,observer);assert.equal(f.shell.field2c8,null);
 assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.diagnostics().globalAllocations,0);
});
test('nondeleting pet destructor retains only enclosing actor until scalar head/free stages',()=>{
 const f=fixture();f.ops.deletePet(f.actor,0);
 assert.equal(f.heap.diagnostics().heapAllocations,1);f.world.freeNativePetConstruction(f.actor);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('failed owned virtual preserves its pointer and outer owner; only native errors unwind completed members',()=>{
 for(const nativeCode of [undefined,31]){
  const f=fixture(),s=f.actor.execution,failed={field0:{address:123}},info=s.field4b64,vector=s.field48e0.field0;
  s.field4afc=failed;const error=Object.assign(Error('owned child'),{nativeCode});
  f.world.invokeUnknownNativePetDestructionVirtual=()=>{throw error;};
  assert.throws(()=>f.ops.deletePet(f.actor,1),e=>e===error);
  assert.equal(s.field4afc,failed);assert.equal(s.field4b64,info);assert.equal(f.heap.bytes(f.actor).length,0x4be4);
  if(nativeCode){assert.equal(s.field48e0.field0,null);assert.throws(()=>f.heap.bytes(vector),/freed/);}
  else assert.equal(s.field48e0.field0,vector);
 }
});
test('active pet persistence preserves original action/save ordering before resource destruction',()=>{
 const f=fixture(),s=f.actor.execution,seen=[];s.flag3b68=1;s.field4902=-1;s.flag366a=1;s.field39a8=0;s.field4b64.flag5bbb2=0;
 Object.assign(f.shell,{flag2c:1,field30:1});f.world.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});
 f.world.performNativePetDestructionAction4d3620=(p,id)=>{assert.equal(p,f.actor);assert.equal(id,243);seen.push('action');};
 f.world.saveNativePet57f840=(p,flag)=>{assert.equal(p,f.actor);assert.equal(flag,0);seen.push('save');assert.ok(s.field4b64);};
 f.world.saveNativePet57f770=p=>{assert.equal(p,f.actor);seen.push('write');};
 f.ops.deletePet(f.actor,1);assert.deepEqual(seen,['action','save','write']);assert.equal(f.heap.diagnostics().heapAllocations,0);
});

function saving(f){const s=f.actor.execution;s.flag3b68=1;s.field4902=-1;s.flag366a=1;s.field39a8=0;s.field4b64.flag5bbb2=0;Object.assign(f.shell,{flag2c:1,field30:1});f.world.getNativeShellGlobalStorage=()=>({global668a84:{flag10:0}});const seen=[];f.world.performNativePetDestructionAction4d3620=()=>seen.push('picture');f.world.saveNativePet57f840=()=>seen.push('synchronize');return seen;}
test('MovePetz retires an inactive Door-state pet and calls its live save only when eligible',()=>{
 for(const mode of ['writable','read-only','suppressed info']){
  const f=fixture(),{world,heap,actor,shell}=f,s=actor.execution,info=s.field4b64,manager=world.global66a810;
  Object.assign(s,{field3694:3004,field3d04:14,flag3e0c:1,flag3b68:1,field4900:-1,field4902:-1,
   flag366a:1,field39a8:mode==='read-only'?0x200:0});
  info.flag5bbb2=Number(mode==='suppressed info');
  Object.assign(shell,{flag2b:0,flag2c:1,flag2d:0,field30:1});
  const alloc=world.allocateNativePetConstruction;
  const saved=alloc(16),actors=alloc(4),infos=alloc(32),descriptors=alloc(2*0x430);
  const ref=nativeOberonSceneReferences(saved)[0];
  constructNativeSpriteReference(ref);createNativeReferenceLink(world).assign(ref,actor);
  heap.writePointer(actors,0,actor);Object.assign(manager,{field4c:actors,field50:1});
  heap.writePointer(infos,28,info); // The fixture pet is the second registry entry.
  const seen=[],scope={},expectActor=p=>assert.equal(p,actor);
  Object.assign(world,{global66a0e8:saved,global66a0ec:1,global66a110:null,global66a114:0,
   global6597e4:null,global66aa10:infos,global66aa00:descriptors,
   getScriptCallbackGlobals:()=>shell,getReservedAlpoInitializationIds:()=>({count:2,entries:[{field0:3000},{field0:3004}]}),
   getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),getNativeResourceLibraryModuleQueue:()=>({field4:0}),
   // Area placement, movement into the Crib and animation cleanup are scene services.
   addNativeRestoredPetToCurrent:(m,p,index)=>{assert.equal(m,manager);expectActor(p);assert.equal(index,-1);seen.push('restore');},
   invokeNativeActorRemovalVirtual:(p,table,slot,...args)=>{
    expectActor(p);assert.equal(table,s.field0);seen.push(slot);
    if(slot===0x470)return s.flag3b68;
    if(slot===0x918)assert.deepEqual(args,[]);else{assert.equal(slot,0x3a0);assert.deepEqual(args,[-1,666]);}
   },
   findNativeArea4ced30:(m,name,index)=>{assert.equal(m,manager);assert.equal(name,'Crib');assert.equal(index,-1);return scope;},
   moveNativeActorToArea:(m,p,area)=>{assert.equal(m,manager);expectActor(p);assert.equal(area,scope);seen.push('move');},
   notifyNativeAlpoDestruction4cefd0:()=>{},
   performNativePetDestructionAction4d3620:(p,id)=>{expectActor(p);assert.equal(id,243);seen.push('picture');},
   saveNativePet57f840:(p,flag)=>{expectActor(p);assert.equal(flag,0);seen.push('synchronize');},
   // 57f770 itself resolves the actual actor's info and descriptor before this persistence boundary.
   saveNativeLivePetCoordinator:function*(row,record,sync){
    assert.equal(record,info);assert.equal(row.backing.byteOffset-descriptors.byteOffset,0x430);
    assert.equal(sync,1);seen.push('write');return yield 'pending write';
   }
  });
  createNativeAreaRestoredPets(world).restore();
  assert.deepEqual(seen,['restore',0x470,0x918,0x3a0,'move']);
  assert.equal(world.global66a0ec,0);assert.equal(s.flag1c8,1);assert.equal(manager.field50,1);
  seen.length=0;
  const retire=createNativeWorldSceneChanges(world).resolveWorldSceneChangesTask(manager);
  if(mode==='writable'){
   assert.deepEqual(retire.next(),{done:false,value:'pending write'});assert.equal(manager.field50,1);
   assert.deepEqual(seen,['picture','synchronize','write']);assert.equal(retire.next(true).done,true);
  }else{
   assert.equal(retire.next().done,true);assert.deepEqual(seen,mode==='read-only'?[]:['synchronize']);
  }
  assert.equal(manager.field50,0);assert.throws(()=>heap.bytes(actor),/freed/);
  for(const allocation of [descriptors,infos,actors,saved])world.freeNativePetConstruction(allocation);
  assert.equal(heap.diagnostics().heapAllocations,0);
 }
});

test('pet deletion holds actual info and observer owners through durable-save suspension, including canceled result',()=>{for(const committed of[true,false]){const f=fixture(),seen=saving(f),info=f.actor.execution.field4b64,observer=constructNativeSpriteReference({});observer.fieldc=f.actor;createNativeReferenceLink(f.world).link(observer,f.actor.execution.field4bd8);f.world.saveNativePet57f770=function*(){seen.push('write');const result=yield{kind:'write',bytes:Uint8Array.of(1,2)};assert.equal(result,committed);seen.push('settled');return result;};const task=f.ops.deletePetTask(f.actor,1),first=task.next();assert.equal(first.done,false);assert.equal(first.value.kind,'write');assert.equal(observer.fieldc,f.actor);assert.doesNotThrow(()=>f.heap.bytes(info));assert.deepEqual(seen,['picture','synchronize','write']);assert.equal(task.next(committed).done,true);assert.deepEqual(seen,['picture','synchronize','write','settled']);assert.equal(observer.fieldc,null);assert.equal(f.heap.diagnostics().heapAllocations,0);}});
test('throwing into suspended save preserves native destructor unwind versus host failure',()=>{for(const native of[true,false]){const f=fixture();saving(f);const vector=f.actor.execution.field48e0.field0,before=f.heap.diagnostics(),error=Object.assign(Error('save rejected'),native?{nativeCode:7}:{});f.world.saveNativePet57f770=function*(){yield{kind:'write'};};const task=f.ops.deletePetTask(f.actor,1);assert.equal(task.next().done,false);assert.throws(()=>task.throw(error),e=>e===error);assert.doesNotThrow(()=>f.heap.bytes(f.actor));if(native){assert.equal(f.actor.execution.field48e0.field0,null);assert.throws(()=>f.heap.bytes(vector));}else assert.deepEqual(f.heap.diagnostics(),before);}});

test('linked partner deletion propagates durable suspension before the enclosing pet save without replay',()=>{const f=fixture(),seen=saving(f),partner=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');createNativePetConstruction(partner,f.world).construct(1);const p=partner.execution;Object.assign(p,{field3694:88,field4902:-1,flag3b68:1,flag366a:1,field39a8:0});p.field4b64.flag5bbb2=0;f.actor.execution.field4902=88;const registry=f.world.allocateNativePetConstruction(4);f.world.global66a85c=registry;f.heap.writePointer(registry,0,partner);f.world.global66a860=1;f.world.saveNativePet57f770=function*(actor){yield{kind:'write',actor};return true;};const task=f.ops.deletePetTask(f.actor,1);assert.equal(task.next().value.actor,partner);assert.doesNotThrow(()=>f.heap.bytes(partner));assert.doesNotThrow(()=>f.heap.bytes(f.actor));assert.equal(task.next(true).value.actor,f.actor);assert.throws(()=>f.heap.bytes(partner));assert.doesNotThrow(()=>f.heap.bytes(f.actor));assert.equal(task.next(true).done,true);assert.deepEqual(seen,['picture','synchronize','picture','synchronize']);f.world.freeNativePetConstruction(registry);assert.equal(f.heap.diagnostics().heapAllocations,0);});

test('partner lookup captures WORD id/count/backing and reloads the matched row before yielding',()=>{const f=fixture(),s=f.actor.execution;s.flag3b68=1;s.field4902=88;const replacement={execution:{field0:{address:99}}},backing=[{execution:{get field3694(){s.field4902=99;f.world.global66a860=0;f.world.global66a85c=[];backing[0]=replacement;return 0x10058;}}}];f.world.global66a860=1;f.world.global66a85c=backing;let deleted=0;f.world.invokeUnknownNativePetDestructionVirtual=function*(p,table,slot,flags){assert.equal(p,replacement);assert.deepEqual([table.address,slot,flags],[99,0,1]);deleted++;yield{kind:'write'};};const task=f.ops.deletePetTask(f.actor,1);assert.equal(task.next().value.kind,'write');assert.equal(deleted,1);assert.equal(task.next(true).done,true);assert.equal(f.heap.diagnostics().heapAllocations,0);});

test('pet destructor retains its virtual-base table before root publication callbacks',()=>{const f=fixture(),s=f.actor.execution,head=s.field4bd8,error=Error('stop after publications');Object.defineProperty(s,'field0',{configurable:true,get:()=>f.heap.readPointer(f.actor,0),set:table=>{f.heap.writePointer(f.actor,0,table);s.field130={field4:0x6000};}});f.world.getShlGlobals=()=>{throw error;};assert.throws(()=>f.ops.destroy(f.actor),e=>e===error);assert.equal(head.field0,NATIVE_PET_CONSTRUCTION_VTABLES.head);});
