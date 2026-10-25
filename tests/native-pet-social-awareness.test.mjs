import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { createNativeActorStorage, createNativeHeapRecordViews } from '../web/native-actor-storage.js';
import { constructNativeSpriteReference } from '../web/native-reference-link.js';
import { createNativePetSocialAwareness } from '../web/native-pet-social-awareness.js';

function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: n => new Uint8Array(n) });
  const shell = { field368: 42 }, events = [];
  const world = { ...heap.hostServices, getShell: () => shell, global66acf8: null, global66ab54:null,
    getNativePetSocialStackBytes: n => new Uint8Array(n).fill(0xcc) };
  function actor(id) {
    const raw = heap.hostServices.allocateNativePetConstruction(0x4be4), value = createNativeActorStorage(heap, raw, 'pet'), s = value.execution;
    s.field0 = { address: 0x5b88c0 }; value.stateMachine.field0 = { address: 0x5b8858 }; value.stateMachine.field4 = 3;
    s.field3694 = id; s.field140 = 10; s.field144 = 20; s.field148 = 30; s.field14c = 40;
    s.field3f38 = 300; s.field3f3c = 150; s.field3f40 = 100; s.field3f44 = 100; s.field3e1c = 1;
    for (const offset of [0x48b0, 0x48c0, 0x48d0]) constructNativeSpriteReference(s[`field${offset.toString(16)}`]);
    return value;
  }
  const pet = actor(100), other = actor(101), scene = { field110: [pet], field114: 1, flag109: 0 };
  world.global66a820 = scene;
  world.invokeNativePetSocialVirtual = (owner, table, slot, ...args) => {
    events.push([owner, table, slot, ...args]);
    if (slot !== 0x790 && slot !== 0x384) throw new Error(`unexpected slot ${slot.toString(16)}`);
  };
  return { heap, world, pet, other, shell, scene, events, api: createNativePetSocialAwareness(world) };
}

test('actual first tick queries canonical scene children and frees both native temporary vectors', () => {
  const f = fixture(), before = f.heap.diagnostics().heapAllocations;
  f.api.handleSocialAwareness(f.pet);
  assert.deepEqual(f.events, []); assert.equal(f.heap.diagnostics().heapAllocations, before);
  assert.equal(f.heap.stackDiagnostics().frames, 0);
  assert.equal(f.pet.execution.field3f44, 100);
});

test('nearby pet notification precedes timestamp storage and reloads tick after callback', () => {
  const f = fixture(); f.scene.field110.push(f.other); f.scene.field114 = 2;
  const original = f.world.invokeNativePetSocialVirtual;
  f.world.invokeNativePetSocialVirtual = (...args) => { original(...args); f.shell.field368 = 77; };
  f.api.handleSocialAwareness(f.pet);
  assert.equal(f.events.length, 1); assert.equal(f.events[0][2], 0x790);
  assert.deepEqual(f.events[0].slice(3), [19, null, f.other]);
  assert.equal(f.api.timestamp(f.pet, 101), 77);
  f.api.handleSocialAwareness(f.pet); assert.equal(f.events.length, 1);
});

test('timestamp lookup terminates at first zero WORD, keeps padding and never writes past 300 entries', () => {
  const f = fixture(), raw = f.heap.bytes(f.pet), data = new DataView(raw.buffer, raw.byteOffset, raw.length);
  data.setUint16(0x3f4e, 0xa5a5, true);
  f.api.timestamp(f.pet, 0x10005, 123, true);
  assert.equal(data.getUint16(0x3f4c, true), 5); assert.equal(data.getUint16(0x3f4e, true), 0xa5a5);
  assert.equal(f.api.timestamp(f.pet, 5), 123); assert.equal(f.api.timestamp(f.pet, 6), -1000);
  for (let i = 0; i < 300; i++) { data.setUint16(0x3f4c + i * 8, i + 1, true); data.setInt32(0x3f50 + i * 8, i, true); }
  f.pet.execution.field48ac = 900;
  f.api.timestamp(f.pet, 999, 9999, true);
  assert.equal(f.api.timestamp(f.pet, 999), -1000); assert.equal(f.pet.execution.field48ac, 900);
});

test('relative rectangle resolves real target virtual28 instead of invented prepared pose', () => {
  const f = fixture(), outputRaw = f.heap.hostServices.allocateNativePetConstruction(16), output = createNativeHeapRecordViews(f.heap, outputRaw).record(0, 16);
  assert.equal(f.api.relativeRectangle(f.pet, output, f.other), output);
  assert.deepEqual([output.field0, output.field4, output.field8, output.fieldc], [10, 20, 30, 40]);
});

test('sixtieth tick reaches actual candidate-query virtual384 with original arguments', () => {
  const f = fixture(); f.pet.execution.field3e1c = 60;
  f.api.handleSocialAwareness(f.pet);
  assert.equal(f.events.length, 1); assert.equal(f.events[0][2], 0x384);
  const args = f.events[0].slice(3);
  assert.equal(args[0], 0); assert.equal(args[1], 0); assert.equal(args[3], 0); assert.equal(args[4], 0);
  assert.equal(args[2].backing.length, 12);
});

test('unknown social consumer preserves reached writes on host errors, native errors free owned vectors', () => {
  for (const native of [false, true]) {
    const f = fixture(), before = f.heap.diagnostics().heapAllocations, error = new Error('notify');
    if (native) error.nativeCode = 9;
    f.scene.field110.push(f.other); f.scene.field114 = 2;
    f.world.invokeNativePetSocialVirtual = () => { throw error; };
    assert.throws(() => f.api.handleSocialAwareness(f.pet), value => value === error);
    assert.equal(f.heap.stackDiagnostics().frames, native ? 0 : 1);
    assert.equal(f.heap.diagnostics().heapAllocations, before + (native ? 0 : 1));
    assert.equal(f.api.timestamp(f.pet, 101), -1000);
  }
});

test('fifth-tick hover reads the actual global reference fieldc when scalar alias is absent',()=>{const f=fixture();f.pet.execution.field3e1c=5;const allocation=f.heap.registerStaticStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(f.heap,allocation);for(const o of [0,4,8,12])views.pointers.add(o);f.world.global66a088=constructNativeSpriteReference(views.record(0,16));let queried=0;f.world.enumerateNativeSocialCandidates=()=>{queried++;return 0;};f.api.handleSocialAwareness(f.pet);assert.equal(queried,1);assert.equal(f.world.global66a088.fieldc,null);assert.equal(f.heap.stackDiagnostics().frames,0);});


test('hover candidate row zero keeps canonical byte-backed links through temporary retirement and native unwind', () => {
  const f = fixture(), head = { field4: null, field8: null };
  head.field4 = head; head.field8 = head;
  const hover = { execution: { field0: {} }, field130: { field4: 0 } };
  f.world.global66a094 = hover;
  f.world.resolveReferenceLinkHead = target => { assert.equal(target, hover); return head; };
  f.world.invokeNativePetSocialVirtual = (owner, table, slot) => {
    assert.equal(owner, hover); assert.equal(slot, 0x10); return 0;
  };
  f.pet.execution.field3e1c = 5;
  const error = Object.assign(new Error('after append'), { nativeCode: 7 });
  let observed = false;
  f.world.enumerateNativeSocialCandidates = () => {
    const row = head.field4;
    assert.equal(row.fieldc, hover);
    assert.equal(row.field4, head); assert.equal(row.field8, head);
    assert.equal(f.heap.readPointer(row, 4), head);
    assert.equal(f.heap.readPointer(row, 8), head);
    assert.equal(f.heap.readPointer(row, 12), hover);
    observed = true; throw error;
  };
  const before = f.heap.diagnostics().heapAllocations;
  assert.throws(() => f.api.handleSocialAwareness(f.pet), value => value === error);
  assert.equal(observed, true);
  assert.equal(head.field4, head); assert.equal(head.field8, head);
  assert.equal(f.heap.diagnostics().heapAllocations, before);
  assert.equal(f.heap.stackDiagnostics().frames, 0);
});

test('sixtieth tick defaults to actual384 query and retires both nested vectors',()=>{
 const f=fixture();delete f.world.invokeNativePetSocialVirtual;
 f.scene.field114=0;f.scene.field110=[];f.pet.execution.field3e1c=60;
 const before=f.heap.diagnostics().heapAllocations;
 f.api.handleSocialAwareness(f.pet);
 assert.equal(f.heap.diagnostics().heapAllocations,before);
 assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual(f.events,[]);
});

test('social candidate defaults compose real target gate, type and relative draw-point children',()=>{const f=fixture();delete f.world.invokeNativePetSocialVirtual;const table=f.pet.execution.field0,out={};assert.equal(f.api.invoke(f.pet,table,0x35c,null),false);assert.equal(f.api.invoke(f.pet,table,0x260),0);assert.equal(f.api.invoke(f.pet,table,0x270,f.other),0);f.other.execution.field3b54=73;assert.equal(f.api.invoke(f.other,f.other.execution.field0,0x18c,36),73);f.api.invoke(f.pet,table,0x318,out,f.other);assert.deepEqual(out,{field0:20,field4:30});assert.equal(f.heap.stackDiagnostics().frames,0);});
