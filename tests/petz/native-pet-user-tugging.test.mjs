import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { createNativePetUserTugging } from '../../web/petz/native-pet-user-tugging.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import { constructNativeSpriteReference } from '../../web/petz/native-reference-link.js';
function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const actor = createNativeActorStorage(heap, heap.hostServices.allocateNativePetConstruction(0x4be4), 'pet');
  Object.assign(actor, { kind: 'pet', id: 7, guidHex: '11'.repeat(16) });
  actor.execution.field0 = { address: 0x5b88c0 };
  const world = {}, ops = createNativePetUserTugging(world);
  return { heap, actor, s: actor.execution, world, ops };
}
test('native null held pointer returns without shell, cursor, RNG or optional callbacks', () => {
  const f = fixture(); f.s.field32fc = null;
  f.ops.handleUserTugging(f.actor); assert.equal(f.s.flag496c, 0);
  f.s.field32fc = { execution: { field0: { address: 0x5b92d8 } } };
  f.ops.handleUserTugging(f.actor); //420b10 delegates the captured target's IsPet slot.
});
test('existing tug checks captured GoalManager slot8 before clearing via live owner slot620', () => {
  const f = fixture(), table = {}, manager = { field0: table }; f.s.flag496c = 1; f.s.field3d50 = manager;
  f.world.invokeNativePetUserTuggingGoalVirtual = (actor, receiver, captured, slot, ...args) => {
    assert.equal(actor, f.actor); assert.equal(receiver, manager); assert.equal(captured, table);
    assert.equal(slot, 8); assert.deepEqual(args, [-1, 0, 0, 100]); manager.field0 = {}; return {};
  };
  f.world.invokeNativePetUserTuggingVirtual = (actor, captured, slot, value) => {
    assert.equal(actor, f.actor); assert.equal(captured, f.s.field0); assert.equal(slot, 0x620); assert.equal(value, 0);
  };
  f.ops.handleUserTugging(f.actor);
});
function heldFixture() {
  const f = fixture(), table = {}, later = {}, held = { execution: { field0: {} } }, calls = [];
  f.s.field0 = table; f.s.field3b64 = null; f.s.field3310 = 5;
  const cursor = { field130: { field4: 0 } }, head = {}; head.field4 = head; head.field8 = head;
  f.world.global66a338 = cursor;
  f.world.getScriptCallbackGlobals = () => ({ flag2da: 1, flag2db: 0, field30: 1 });
  f.world.resolveReferenceLinkHead = () => head;
  constructNativeSpriteReference(f.s.field4b10);
  f.world.invokeNativePetUserTuggingVirtual = (actor, captured, slot, ...args) => {
    calls.push(slot);
    if (slot === 0x100) return held;
    if (slot === 0x26c) return 0;
    if (slot === 0x318) { assert.equal(args[1], cursor); Object.assign(args[0], { field0: 2, field4: 3 }); return; }
    if (slot === 0x328) { assert.equal(args[1], held); Object.assign(args[0], { field0: 0, field4: 0, field8: 4, fieldc: 5 }); return; }
    if (slot === 0x410) { assert.equal(captured, table); f.s.field0 = later; return 10; }
    if (slot === 0x2b8) { assert.equal(captured, table); assert.equal(args[0], 10); return 0; }
    if (slot === 0xe8) return 5;
    if (slot === 0x18c) return 1;
    if (slot === 0x84) { assert.deepEqual(args, [1, 5]); assert.equal(f.s.flag496c, 1); assert.equal(f.s.field4b10.fieldc, cursor); return; }
    if (slot === 0x3a0) { assert.deepEqual(args, [-1, 666]); return; }
    if (slot === 0x224) { assert.equal(actor, held); return; }
    if (slot === 0x820) { assert.deepEqual(args, [9]); return; }
    assert.fail(`unexpected slot ${slot.toString(16)}`);
  };
  f.world.petStateMachineNewState = (actor, state) => { assert.equal(actor, f.actor); assert.equal(state, 59); calls.push('state59'); };
  return { ...f, calls, head, cursor };
}
test('tug start captures paired trait/chance table then links cursor before reset and state59', () => {
  const f = heldFixture(); f.ops.handleUserTugging(f.actor);
  assert.deepEqual(f.calls, [0x100, 0x26c, 0x318, 0x328, 0x410, 0x2b8, 0xe8, 0x18c, 0x84, 'state59']);
  assert.equal(f.head.field4, f.s.field4b10); assert.equal(f.s.field4b10.fieldc, f.cursor);
});
test('failed tug conditions release captured held sprite before action9 and preserve native flag', () => {
  const f = heldFixture(); f.s.field3310 = 6; f.ops.handleUserTugging(f.actor);
  assert.deepEqual(f.calls.slice(-3), [0x3a0, 0x224, 0x820]); assert.equal(f.s.flag496c, 0);
});

test('actual carried Brush classification reaches the live mouse-button return without a virtual stub',()=>{
 const f=fixture(),world={...f.heap.hostServices},brush=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Blue Dog Brush.toy'));
 f.s.field32fc=brush;let reads=0;f.world.getScriptCallbackGlobals=()=>{reads++;return{flag2da:0};};f.ops.handleUserTugging(f.actor);assert.equal(reads,1);assert.equal(f.s.flag496c,0);
 brush.execution.field0={...brush.execution.field0};assert.throws(()=>f.ops.handleUserTugging(f.actor),/invokeNativePetUserTuggingVirtual/);
});

// A food or water bowl held in the mouth imports the brush's +10 (4b2670) and +224 (4a88b0).
for(const container of ['Toyz/Red Cat Food Bowl.toy','Toyz/Brown Water Bowl.toy'])test(`carried ${container} classification reaches the live mouse-button return without a virtual stub`,()=>{
 const f=fixture(),world={...f.heap.hostServices,nextRandom:()=>0},bowl=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c94),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container===container));
 f.s.field32fc=bowl;let reads=0;f.world.getScriptCallbackGlobals=()=>{reads++;return{flag2da:0};};f.ops.handleUserTugging(f.actor);assert.equal(reads,1);assert.equal(f.s.flag496c,0);
});

for(const fail of [false,true])test('tug initiation retains cursor and reset prefix across pending state exit '+(fail?'failure':'success'),()=>{
 const f=heldFixture(),intent={kind:'durable-save'},error={nativeCode:19};let entries=0;f.world.petStateMachineNewStateTask=function*(actor,id){assert.equal(actor,f.actor);assert.equal(id,59);entries++;yield intent;};
 const task=f.ops.handleUserTuggingTask(f.actor);assert.equal(task.next().value,intent);const before=f.calls.slice();assert.equal(f.s.flag496c,1);assert.equal(f.s.field4b10.fieldc,f.cursor);
 if(fail)assert.throws(()=>task.throw(error),e=>e===error);else assert.equal(task.next().done,true);
 assert.equal(entries,1);assert.deepEqual(f.calls,before);assert.equal(f.s.field4b10.fieldc,f.cursor);assert.equal(f.heap.stackDiagnostics().frames,0);
});
for(const fail of [false,true])test('tug completion propagates pending owner620 '+(fail?'failure':'success'),()=>{
 const f=fixture(),intent={kind:'durable-save'},error={nativeCode:19};f.s.flag496c=1;f.s.field3d50={field0:{}};let calls=0;
 f.world.invokeNativePetUserTuggingGoalVirtual=()=>({});f.world.invokeNativePetUserTuggingVirtual=function*(actor,table,slot,value){assert.equal(actor,f.actor);assert.equal(slot,0x620);assert.equal(value,0);calls++;yield intent;};
 const task=f.ops.handleUserTuggingTask(f.actor);assert.equal(task.next().value,intent);if(fail)assert.throws(()=>task.throw(error),e=>e===error);else assert.equal(task.next().done,true);assert.equal(calls,1);
});

// A Tug Toy or Bone held in the mouth imports IsPet 4b2670 (+10) and AttachedToGrabbing 4a88b0 (+224) like the Brush.
for(const kind of ['tug','bone'])test(`carried ${kind} starter toy classification reaches the live mouse-button return without a virtual stub`,()=>{
 const f=fixture(),world={...f.heap.hostServices,nextRandom:()=>0,nextUnixTime:()=>1,getNativeNullSprite:()=>null},toy=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),kind);
 f.s.field32fc=toy;let reads=0;f.world.getScriptCallbackGlobals=()=>{reads++;return{flag2da:0};};f.ops.handleUserTugging(f.actor);assert.equal(reads,1);assert.equal(f.s.flag496c,0);
});


test('active user tugging queries the real GoalManager without an injected goal callback',()=>{
 for(const priority of [99,100,101]){
  const f=fixture();Object.assign(f.world,f.heap.hostServices,{nextUnixTime:()=>100,global66acf8:null});
  const manager=f.world.allocateNativePetConstruction(0x174),managers=createNativePetManagers(f.actor,f.world);
  managers.constructGoalManager(manager);managers.initGoalManager(manager);f.s.field3d50=manager;f.s.flag496c=1;
  manager.field14[9].field4=105;manager.field14[9].field38=priority;
  let ended=0;f.world.invokeNativePetUserTuggingVirtual=(actor,table,slot,value)=>{assert.equal(actor,f.actor);assert.equal(table,f.s.field0);assert.equal(slot,0x620);assert.equal(value,0);ended++;};
  f.ops.handleUserTugging(f.actor);assert.equal(ended,priority>=100?1:0,'only an urgent native goal ends user tugging');
  assert.equal(manager.field14[9].field38,priority);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});


test('active tugging completes through real EndFloorPlay without optional dispatch callbacks',()=>{
 for(const priority of [99,100,101]){
  const f=fixture();Object.assign(f.world,f.heap.hostServices,{nextUnixTime:()=>100});
  const manager=f.world.allocateNativePetConstruction(0x174),managers=createNativePetManagers(f.actor,f.world);
  managers.constructGoalManager(manager);managers.initGoalManager(manager);
  f.s.field3d50=manager;f.s.flag496c=1;f.s.field3cb4=59;
  manager.field14[9].field4=105;manager.field14[9].field38=priority;
  f.ops.handleUserTugging(f.actor);
  assert.equal(f.s.flag496c,priority>=100?0:1);
  assert.equal(f.s.field3cb4,priority>=100?-1:59);
  assert.equal(manager.field14[9].field38,priority);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
