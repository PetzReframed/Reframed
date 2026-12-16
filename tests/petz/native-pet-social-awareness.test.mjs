import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage, createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { constructNativeSpriteReference } from '../../web/petz/native-reference-link.js';
import { createNativePetSocialAwareness } from '../../web/petz/native-pet-social-awareness.js';
import { createNativeSceneCandidateQuery } from '../../web/petz/native-scene-candidate-query.js';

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
  return { heap, world, pet, other, shell, scene, events, makeActor: actor, api: createNativePetSocialAwareness(world) };
}

test('repeated social shelf checks use the current Case resolver and retire both fresh links', () => {
  const {api, pet, world} = fixture();
  world.global66ab54 = {field130: {field4: -0x130}, execution: {field3b64: null}};
  world.global66a820 = null;
  const heads = [{}, {}];
  for (const head of heads) {
    head.field4 = head.field8 = head;
    const visits = [];
    world.resolveReferenceLinkHead = function(target, offset) {
      assert.equal(this, world);
      assert.equal(target, world.global66ab54);
      assert.equal(offset, 0);
      visits.push(head.field4);
      return head;
    };
    assert.equal(api.invoke(pet, pet.execution.field0, 0x350), true);
    assert.equal(visits.length, 2);
    assert.equal(visits[0], head);
    assert.notEqual(visits[1], head);
    assert.equal(head.field4, head);
    assert.equal(head.field8, head);
  }
});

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

test('four-pet social scan reads live slots without building pointer accessors', () => {
  for (const replaceMethod of [false, true]) {
    const f = fixture(), third = f.makeActor(102), fourth = f.makeActor(103), replacement = f.makeActor(104);
    f.scene.field110.push(f.other, third, fourth);
    f.scene.field114 = 4;
    let raw, accessorArray, accessors = 0, overriddenReads = 0;
    const query = createNativeSceneCandidateQuery(f.world);
    f.world.enumerateNativeSocialPets = (scene, out, predicate, flag) => {
      const result = query.query(scene, out, predicate, flag);
      raw = out.field0;
      return result;
    };
    const notify = f.world.invokeNativePetSocialVirtual;
    f.world.invokeNativePetSocialVirtual = (owner, table, slot, ...args) => {
      notify(owner, table, slot, ...args);
      if (args[2] !== f.other) return;
      f.heap.writePointer(raw, 4, replacement);
      f.shell.field368 = 77;
      if (replaceMethod) {
        const original = f.heap.pointerWords;
        f.heap.pointerWords = (...params) => {
          if (params[0] === raw) overriddenReads++;
          return original(...params);
        };
      }
    };
    const define = Object.defineProperty;
    Object.defineProperty = (value, key, descriptor) => {
      if (key === 'backing' && raw && descriptor.value?.buffer === raw.buffer && Array.isArray(value)) accessorArray = value;
      if (value === accessorArray && typeof key === 'number') accessors++;
      return define(value, key, descriptor);
    };
    try { f.api.handleSocialAwareness(f.pet); }
    finally { Object.defineProperty = define; }
    assert.deepEqual(f.events.map(event => event[5]), [f.other, third, fourth]);
    assert.deepEqual([101, 102, 103, 104].map(id => f.api.timestamp(f.pet, id)), [-1000, 77, 77, 77]);
    assert.equal(overriddenReads > 0, replaceMethod);
    assert.equal(accessors, replaceMethod ? 4 : 0);
  }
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

test('four-pet social scan copies live frame rectangles without forwarding getters', () => {
  const f = fixture(), third = f.makeActor(102), fourth = f.makeActor(103);
  f.scene.field110.push(f.other, third, fourth);
  f.scene.field114 = 4;
  const old = Object.defineProperty, fields = new Set(['field0', 'field4', 'field8', 'fieldc']);
  let forwarders = 0;
  Object.defineProperty = (target, key, descriptor) => {
    if (fields.has(key) && typeof descriptor.get === 'function' && !('set' in descriptor) &&
        !('enumerable' in descriptor) && !('configurable' in descriptor)) forwarders++;
    return old(target, key, descriptor);
  };
  try { f.api.handleSocialAwareness(f.pet); }
  finally { Object.defineProperty = old; }
  assert.deepEqual(f.events.map(event => event[5]), [f.other, third, fourth]);
  const publicRect = f.api.invoke(f.other, f.other.execution.field0, 0x28);
  const output = { set field0(value) { assert.equal(value, 10); f.other.execution.field144 = 61; } };
  assert.equal(f.api.relativeRectangle(f.pet, output, f.other), output);
  assert.deepEqual([output.field4, output.field8, output.fieldc], [61, 30, 40]);
  assert.equal(publicRect.field4, 61);
  assert.equal(forwarders, 0);
});

test('social scan calls the selected heap reader once and uses native vector byte bounds', () => {
  for (const adapter of ['reader', 'byteLength']) {
    const f = fixture(), query = createNativeSceneCandidateQuery(f.world);
    f.scene.field110.push(f.other);
    f.scene.field114++;
    const original = Object.getOwnPropertyDescriptor(f.heap, 'pointerWords');
    let reads = 0, calls = 0, raw;
    f.world.enumerateNativeSocialPets = (scene, out, predicate, flags) => {
      const result = query.query(scene, out, predicate, flags);
      raw = out.field0;
      if (adapter === 'reader') {
        Object.defineProperty(f.heap, 'pointerWords', { configurable: true, get() {
          const selected = ++reads;
          return function (storage) {
            assert.equal(selected, ++calls);
            assert.equal(this, f.heap);
            return original.value.call(this, storage);
          };
        } });
      } else {
        Object.defineProperty(raw, 'byteLength', { configurable: true, get() {
          throw new Error('host byteLength getter is not the native allocation extent');
        } });
      }
      return result;
    };
    try { f.api.handleSocialAwareness(f.pet); }
    finally {
      Object.defineProperty(f.heap, 'pointerWords', original);
      if (raw && adapter === 'byteLength') delete raw.byteLength;
    }
    assert.equal(f.events.length, 1);
    assert.equal(f.events[0][5], f.other);
    assert.equal(f.api.timestamp(f.pet, 101), 42);
    if (adapter === 'reader') assert.equal(calls, 7);
  }
});

test('overlap reads the captured right edge after the cursor query and stops at a touching edge', () => {
  const f = fixture(), table = f.pet.execution.field0, reads = [];
  let right = 4;
  const actor = {execution: {
    field0: table,
    get field148() { reads.push('right'); return right; },
    get field14c() { throw new Error('unexpected bottom edge'); },
  }};
  f.world.global66a338 = {execution: {
    field0: table, field140: 3, field144: 0, field148: 6,
    get field14c() {
      reads.push('cursor');
      actor.execution = {field0: table, field140: 0, field144: 0, field148: 9, field14c: 9};
      right = 3;
      return 7;
    },
  }};
  assert.equal(f.api.invoke(actor, table, 0x370, null), 0);
  assert.deepEqual(reads, ['cursor', 'right']);
});

test('relative rectangle resolves real target virtual28 instead of invented prepared pose', () => {
  const f = fixture(), outputRaw = f.heap.hostServices.allocateNativePetConstruction(16), output = createNativeHeapRecordViews(f.heap, outputRaw).record(0, 16);
  assert.equal(f.api.relativeRectangle(f.pet, output, f.other), output);
  assert.deepEqual([output.field0, output.field4, output.field8, output.fieldc], [10, 20, 30, 40]);
});

test('relative rectangle copies the captured record edge by edge when output setters replace the target execution', () => {
  const f = fixture();
  const state = {field0: {address: 0x5b88c0}, field140: 1, field144: 2, field148: 3, field14c: 4};
  const cursor = {execution: state};
  f.world.global66a338 = cursor;
  const out = {set field0(x) {
    assert.equal(x, 1);
    cursor.execution = {field144: 100, field148: 200, field14c: 300};
    state.field144 = 5;
  }};
  assert.equal(f.api.relativeRectangle(f.pet, out, null), out);
  assert.deepEqual([out.field4, out.field8, out.fieldc], [5, 3, 4]);
});

test('foreign relative rectangle receives only the captured +28 call and preserves a partial copy on error', () => {
  const f = fixture(), table = {address: 123}, cursor = {execution: {field0: table}}, out = {};
  f.world.global66a338 = cursor;
  function failure() { throw new Error('third edge'); }
  f.world.invokeUnknownNativeFramePointVirtual = function(...args) {
    assert.equal(this, f.world);
    assert.deepEqual(args, [cursor, table, 0x28]);
    return {left: 4, top: 6, get right() { return failure(); }};
  };
  assert.throws(() => f.api.relativeRectangle(f.pet, out, null), /third edge/);
  assert.deepEqual(out, {field0: 4, field4: 6});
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


test('repeated candidate reads repair changed fields and follow replacement pointer hooks', () => {
  const f = fixture(), head = {};
  head.field4 = head.field8 = head;
  const target = f.other;
  target.field130 = {field4: 0};
  f.world.global66a094 = target;
  f.world.global66a338 = null;
  f.world.resolveReferenceLinkHead = () => head;
  f.pet.execution.field3e1c = 5;
  let reads = 0, notified = 0;
  f.world.enumerateNativeSocialCandidates = () => {
    const row = head.field4, read = f.heap.readPointer;
    assert.equal(row.fieldc, target);
    Object.defineProperty(row, 'fieldc', {configurable: true, get: () => null});
    delete row.field8;
    f.heap.readPointer = (raw, offset) => {
      if (raw === row && offset === 12) reads++;
      return read(raw, offset);
    };
    return 0;
  };
  f.world.invokeNativePetSocialVirtual = (owner, table, slot, ...args) => {
    if (slot === 0x10 || slot === 0x35c || slot === 0x270) return 0;
    if (slot === 0x318) { args[0].field0 = 14; args[0].field4 = 21; return; }
    assert.equal(slot, 0x790);
    assert.equal(args[1], target);
    assert.equal(head.field4.field8, head);
    notified++;
  };
  f.api.handleSocialAwareness(f.pet);
  assert.equal(notified, 1);
  assert.ok(reads > 1);
  const hover = f.pet.execution.field48b0;
  assert.equal(hover.fieldc, target);
  assert.equal(head.field4, hover);
  assert.equal(head.field8, hover);
  assert.equal(hover.field4, head);
  assert.equal(hover.field8, head);
  assert.equal(f.heap.stackDiagnostics().frames, 0);
});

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
