import {createNativeMouseSpriteConstruction,NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';
import {createNativeSceneCandidateQuery,NATIVE_CHARACTER_SCENE_PREDICATE} from '../../web/petz/native-scene-candidate-query.js';
import {createNativeScriptSpriteConstruction} from '../../web/petz/native-script-sprite-construction.js';
import {constructNativeSpriteReference,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size).fill(0xa5)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');
 actor.execution.field0={address:0x5b7e28};actor.execution.flag1c8=0;
 const frames=[];world.getNativePickupAttachmentStackBytes=(_actor,size)=>{const bytes=new Uint8Array(size).fill(0xa5);frames.push(bytes);return bytes;};
 return{heap,world,actor,frames,api:createNativePetPickupAttachment(world)};
}
const candidate=(target,table=0x5b7e28)=>({execution:{field0:{address:table},field32fc:target,flag1c8:0}});
test('held query excludes self, snapshots direct characters and frees all query storage',()=>{
 const f=fixture(),target={},other=candidate(target),cursor=candidate(target,0x5b7648),toy=candidate(target,0x5b5510);
 f.actor.execution.field32fc=target;
 for(const [actors,expected]of[[[f.actor,toy],0],[[f.actor,other],1],[[cursor],1]]){
  f.world.global66a820={field110:actors,field114:actors.length};assert.equal(f.api.heldByOther(f.actor,target),expected);
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
 const before=f.heap.diagnostics();f.world.global66a820={field110:[other],field114:1};f.api.heldByOther(f.actor,target);assert.deepEqual(f.heap.diagnostics(),before);
});
test('held query sees live held references after snapshot and unwinds native failures',()=>{
 const f=fixture(),target={},first=candidate(null),second=candidate(target);f.world.global66a820={field110:[first,second],field114:2};
 const called=[];f.world.invokeNativePickupAttachmentVirtual=(a,t,slot)=>{called.push(a);assert.equal(slot,0x100);if(a===first){f.world.global66a820.field110=[];f.world.global66a820.field114=0;}return a.execution.field32fc;};
 assert.equal(f.api.heldByOther(f.actor,target),1);assert.deepEqual(called,[first,second]);
 f.world.global66a820={field110:[first],field114:1};const before=f.heap.diagnostics();f.world.invokeNativePickupAttachmentVirtual=()=>{throw{nativeCode:4};};
 assert.throws(()=>f.api.heldByOther(f.actor,target),e=>e.nativeCode===4);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.deepEqual(f.heap.diagnostics(),before);
});
test('character predicate includes the non-pet CharacterSprite and captures mode before callback',()=>{
 const f=fixture(),q=createNativeSceneCandidateQuery(f.world),filter={field0:NATIVE_CHARACTER_SCENE_PREDICATE,fieldc:0},cursor=candidate(null,0x5b7648);
 assert.equal(q.predicate(filter,cursor),cursor);filter.fieldc=2;assert.equal(q.predicate(filter,cursor),null);cursor.execution.flag1c8=1;assert.equal(q.predicate(filter,cursor),null);
 const foreign=candidate(null,123);filter.fieldc=0;f.world.invokeNativeSceneCandidateActorVirtual=(a,t,slot)=>{if(slot===0x68)return 0;assert.equal(slot,0xc);filter.fieldc=2;return 257;};assert.equal(q.predicate(filter,foreign),foreign);
});
test('position check uses strict edges and only expands a point, preserving native integer wrap',()=>{
 const f=fixture();let point=[0,0],rect=[-5,-5,5,5];f.world.invokeNativePickupAttachmentVirtual=(a,t,slot,...args)=>{if(slot===0x10)return 1;if(slot===0xf8){args[0].field0=point[0];args[0].field4=point[1];return args[0];}if(slot===0x328){for(const [i,k]of ['field0','field4','field8','fieldc'].entries())args[0][k]=rect[i];return args[0];}assert.fail(slot.toString(16));};
 for(const [p,r,expected]of[[[0,0],[-5,-5,5,5],1],[[10,0],[-5,-5,5,5],0],[[0,10],[-5,-5,5,5],0],[[0,0],[5,0,5,0],1],[[0,0],[5,-1,5,1],0],[[2147483647,0],[-5,-5,5,5],0]]){point=p;rect=r;assert.equal(f.api.positionSafe(f.actor,{},7,5),expected);}
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('position callback can alias bottom scratch but cannot change captured left/right/top',()=>{
 const f=fixture();f.world.invokeNativePickupAttachmentVirtual=(a,t,slot,...args)=>{if(slot===0x10)return 0;if(slot===0xf8)assert.fail('non-Pet branch');if(slot===0x328){Object.assign(args[0],{field0:-1,field4:0,field8:1,fieldc:1});new DataView(f.frames.at(-1).buffer).setInt32(12,0,true);}};
 assert.equal(f.api.positionSafe(f.actor,{},0,5),0);f.world.invokeNativePickupAttachmentVirtual=()=>{throw{nativeCode:2};};assert.throws(()=>f.api.positionSafe(f.actor,{},0,5),e=>e.nativeCode===2);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('safety gates preserve ordering, captured mouse identity and state33 exception',()=>{
 const f=fixture(),target=candidate(null),cursor={},calls=[],controls={held:0,trait:0,kind:0,container:0,holder:null,state:0};f.world.global66a338=cursor;
 f.world.invokeNativePickupAttachmentVirtual=(a,t,slot,...args)=>{calls.push(slot);if(slot===0x32c)return controls.held;if(slot===0x18c)return controls.trait;if(slot===0x270)return controls.kind;if(slot===0x10)return 1;if(slot===0x21c)return controls.holder;if(slot===0x358)return controls.container;if(slot===0x390){assert.deepEqual(args,[target,7,30]);return 257;}assert.fail(slot.toString(16));};
 f.world.invokeNativePickupAttachmentStateVirtual=()=>controls.state;target.execution.field3d00={field0:{address:12}};
 assert.equal(f.api.safe(f.actor,target,7,30),257);assert.deepEqual(calls,[0x32c,0x18c,0x270,0x10,0x21c,0x358,0x390]);
 calls.length=0;controls.held=1;assert.equal(f.api.safe(f.actor,target,7,30),0);assert.deepEqual(calls,[0x32c]);controls.held=0;
 controls.holder=cursor;calls.length=0;assert.equal(f.api.safe(f.actor,target,7,30),0);assert.equal(calls.at(-1),0x358);
 f.actor.execution.field3d04=33;calls.length=0;assert.equal(f.api.safe(f.actor,target,7,30),257);assert.equal(calls.includes(0x21c),false);
 controls.kind=1;for(const state of [1,2]){controls.state=state;assert.equal(f.api.safe(f.actor,target,7,30),0);}controls.state=0;controls.container=1;assert.equal(f.api.safe(f.actor,target,7,30),257);
});
test('a pet target built in the runtime\'s memory is read through its embedded state machine: states 1 and 2 are not safe',()=>{
 // Such a pet owns its state machine at +3d00 as actor.stateMachine; the execution record's +3d00 is the pointer
 // slot of the machine's first word (its table), not the machine.
 const f=fixture(),target=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');f.world.global66a338={};
 target.execution.field0={address:0x5b92d8};target.execution.flag1c8=0;target.stateMachine.field0={address:0x5b9270};
 f.world.invokeNativePickupAttachmentVirtual=(a,t,slot)=>slot===0x270||slot===0x10?1:slot===0x390?257:slot===0x21c?null:0;
 for(const [state,expected] of [[1,0],[2,0],[0,257],[0x4f,257]]){target.stateMachine.field4=state;assert.equal(f.api.safe(f.actor,target,7,30),expected,`state ${state}`);}
});

test('the state of a Pet target comes from its own state machine +4 without a host hook (4b6b46 +3d00 +8 = 45b580)',()=>{
 const f=fixture(),target=candidate(null),cursor={};f.world.global66a338=cursor;let kind=1;
 f.world.invokeNativePickupAttachmentVirtual=(a,t,slot,...args)=>{if(slot===0x32c||slot===0x18c||slot===0x358||slot===0x21c)return 0;if(slot===0x270)return kind;if(slot===0x10)return 1;if(slot===0x390)return 257;assert.fail(slot.toString(16));};
 for(const address of [0x5b7dc0,0x5b8858,0x5b9270]){for(const [state,expected] of [[1,0],[2,0],[0,257],[3,257]]){target.execution.field3d00={field0:{address},field4:state};assert.equal(f.api.safe(f.actor,target,7,30),expected);}}
 target.execution.field3d00={field0:{address:12},field4:1};assert.throws(()=>f.api.safe(f.actor,target,7,30),/invokeNativePickupAttachmentStateVirtual/);
 kind=0;assert.equal(f.api.safe(f.actor,target,7,30),257);
});

function attachmentFixture(){
 const f=fixture(),target=candidate(null),calls=[],control={restricted:0,deniedTrait:0,locked:0,enabled:1,shelf:0,targetShelf:0,ownerShelf:0,kind:0,state:0,adaptable:0,pet:0,prop:0};
 f.world.global66a338={};f.world.global66a810={};target.execution.field3d00={field0:{address:12}};
 f.world.invokeNativePickupAttachmentVirtual=(a,t,slot,...args)=>{calls.push([a,slot,...args]);
  if(slot===0x358)return control.restricted;if(slot===0x18c)return args[0]===8?control.deniedTrait:args[0]===2?control.locked:args[0]===5?control.adaptable:0;
  if(slot===0x214)return control.enabled;if(slot===0x350)return control.shelf;if(slot===0x354)return args[0]===target?control.targetShelf:control.ownerShelf;
  if(slot===0x270)return control.kind;if(slot===0x26c)return 0;if(slot===0x10)return a===target?control.pet:1;if(slot===0x1c)return control.prop;
  if([0x3a0,0x104,0x220,0x280,0xfc].includes(slot))return;if(slot===0x2b0){args[2].field0=77;args[3].field0=88;return;}assert.fail(slot.toString(16));};
 f.world.invokeNativePickupAttachmentStateVirtual=()=>control.state;
 f.world.moveNativePickupAttachmentToArea=(...args)=>calls.push(['scene',...args]);
 return{...f,target,calls,control};
}
test('attachment screens all guards before changing held state, and compares shelf low bytes',()=>{
 for(const patch of [{restricted:1},{deniedTrait:100},{locked:16},{enabled:0},{shelf:1,targetShelf:1,ownerShelf:0},{kind:1,state:1},{kind:1,state:2}]){
  const f=attachmentFixture();Object.assign(f.control,patch);f.api.attach(f.actor,f.target,4,55,-1,0,1,0);assert.equal(f.calls.some(x=>x[1]===0x3a0),false);assert.equal(f.calls.some(x=>x[0]==='scene'),false);
 }
 const f=attachmentFixture();Object.assign(f.control,{shelf:1,targetShelf:257,ownerShelf:1});f.api.attach(f.actor,f.target,4,55,-1,0,1,0);assert.equal(f.calls.at(-1)[0],'scene');
});
test('toy attachment clears before holder and speed writes, then attaches before moving scene',()=>{
 const f=attachmentFixture();f.api.attach(f.actor,f.target,4,55,-1,0,257,2);
 assert.deepEqual(f.calls.map(x=>x[1]),[0x358,0x18c,0x18c,0x214,0x350,0x270,0x3a0,0x18c,0x10,0x1c,0x104,0x220,0x280,0xfc,f.world.global66a810]);
 assert.deepEqual(f.calls.find(x=>x[1]===0xfc).slice(2),[f.target,0,2,4,-1]);assert.deepEqual(f.calls.at(-1),['scene',f.world.global66a810,f.target,f.actor.execution.field3430,0]);
 const g=attachmentFixture();g.control.pet=1;g.api.attach(g.actor,g.target,4,0,36,0,256,0);assert.equal(g.calls.filter(x=>x[1]===0x3a0).length,2);assert.equal(g.calls.some(x=>x[1]===0x104),false);assert.equal(g.calls.find(x=>x[1]===0xfc)[3],-1);
});
test('adaptable toy output arguments write actual owner action and ball fields',()=>{
 const f=attachmentFixture();f.control.adaptable=100;f.api.attach(f.actor,f.target,7,0,-1,0,1,0);
 assert.deepEqual([f.actor.execution.field3cb4,f.actor.execution.field3cb8],[77,88]);assert.deepEqual(f.calls.find(x=>x[1]===0xfc).slice(2),[f.target,0,0,7,77]);
});
test('attachment child failure preserves completed prefix and never transfers scene',()=>{
 const f=attachmentFixture(),original=f.world.invokeNativePickupAttachmentVirtual;f.world.invokeNativePickupAttachmentVirtual=(a,t,slot,...args)=>{const result=original(a,t,slot,...args);if(slot===0x220)throw{nativeCode:12};return result;};
 assert.throws(()=>f.api.attach(f.actor,f.target,4,0,-1,0,1,0),e=>e.nativeCode===12);assert.equal(f.calls.at(-1)[1],0x220);assert.equal(f.calls.some(x=>x[1]===0xfc),false);assert.equal(f.calls.some(x=>x[0]==='scene'),false);
});
test('carrying replaces both intrusive relationships and restores the original head limit on release',()=>{
 const f=fixture(),make=()=>{const a=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');createNativeScriptSpriteConstruction(a,f.world).construct(1);for(const offset of ['field3ee8','field3ed8']){constructNativeSpriteReference(a.execution[offset]);a.execution[offset].field0=NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE;}a.execution.field4b64={field49cc:-75};return a;};
 const owner=make(),first=make(),second=make(),calls=[];f.world.invokeNativePickupAttachmentVirtual=(a,t,slot,...args)=>{assert.equal(slot,0x220);calls.push([a,...args]);};
 f.api.carrying(owner,first);assert.equal(owner.execution.field3ef4,first);assert.equal(first.execution.field3ed8.fieldc,owner);assert.equal(owner.fudgers['0x4c0'].field14,30);
 f.api.carrying(owner,second);assert.equal(first.execution.field3ed8.fieldc,null);assert.equal(first.execution.flag490c,1);assert.equal(second.execution.field3ed8.fieldc,owner);assert.equal(owner.execution.field3ef4,second);
 f.api.carrying(owner,0);assert.equal(owner.execution.field3ef4,null);assert.equal(second.execution.field3ed8.fieldc,null);assert.equal(second.execution.flag490c,1);assert.equal(owner.fudgers['0x4c0'].field14,-75);
 assert.deepEqual(calls,[[first,owner,0],[first,0,0],[second,owner,0],[second,0,0]]);
});

test('constructed Mouse pickup uses actual trait, reciprocal references, BallState owner and scene transfer',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeRegionAddStackBytes:n=>new Uint8Array(n),global66ab54:null,global66a810:{field4:{fieldc:null}},global66a820:{field114:0,field110:[]}},make=()=>createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),actor=make(),target=make(),cursor=make(),api=createNativePetPickupAttachment(world);world.global66a338=cursor;world.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];target.execution.flag3667=1;for(const value of [1,2]){target.execution.field3d00.field4=value;api.invoke(actor,actor.execution.field0,0x394,target,0,0,0,null,1,0);assert.equal(actor.execution.field32fc,null);assert.equal(target.execution.field3b64,null);}target.execution.field3d00.field4=0;api.invoke(actor,actor.execution.field0,0x394,target,0,0,0,null,1,0);assert.equal(actor.execution.field32fc,target);assert.equal(actor.execution.field330c,target);assert.equal(target.execution.field3320,actor);assert.equal(target.execution.field3b64,actor.execution.field3430);assert.equal(actor.execution.field3430.field114,1);assert.equal(heap.readPointer(actor.execution.field3430.field110,0),target);assert.equal(heap.readPointer(actor.execution.field329c.field0,12),target);const traits=createNativeHeapRecordViews(heap,heap.readPointer(target,0x3d4c));assert.equal(traits.record(44,44).field4,100);assert.equal(heap.stackDiagnostics().frames,0);assert.throws(()=>api.invoke(actor,{...NATIVE_MOUSE_SPRITE_TABLES.root},0x394,target,0,0,0,null,1,0),/invokeUnknown/);});
test('a pounce onto the Enchanted or Haunted Box reads its adjectives through the imported GetAdjValue 4206c0 (+18c) and its shared Alpo class bodies (+214, +10)',async()=>{
 const {nativeEnchantedBoxTables}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)}),world={...heap.hostServices},api=createNativePetPickupAttachment(world);
 for(const container of['Toyz/Enchanted Box.toy','Toyz/Haunted Box.toy']){
  const {sha256}=NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY.find(r=>r.container===container),table=nativeEnchantedBoxTables(Object.freeze({container,sha256})).root;
  const box=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3cfc),'alpo');box.execution.field0=table;box.execution.field3ae4=100;box.execution.field3ac4=7;
  assert.equal(api.invoke(box,table,0x18c,8),100,container);assert.equal(api.invoke(box,table,0x18c,0),7,container);
  box.execution.flag3667=1;assert.equal(api.invoke(box,table,0x214),1,container);assert.equal(api.invoke(box,table,0x10),0,container); //GetGrabable 420940, GetIsPetz 4b2670
 }
});
test('a dog snag-pouncing at the cursor reads CursorSprite 5b64c8 GetAdjValue 4206c0 (+18c) and its Alpo class bodies',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)}),world={...heap.hostServices},api=createNativePetPickupAttachment(world),table={address:0x5b64c8};
 const cursor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c80),'alpo');cursor.execution.field0=table;cursor.execution.field3ae4=40;cursor.execution.flag3667=1;
 assert.equal(api.invoke(cursor,table,0x18c,8),40);assert.equal(api.invoke(cursor,table,0x214),1);assert.equal(api.invoke(cursor,table,0x10),0);
});
