import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeActorStorage } from "../../web/petz/native-actor-storage.js";
import { createNativePetConstruction } from "../../web/petz/native-pet-construction.js";
import { createNativePetStartupInfo } from "../../web/petz/native-pet-startup-info.js";
function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const world = { ...heap.hostServices, nextUnixTime: () => 123, nextRandom: () => 20,
    getNativeNullSprite: () => null,
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    getScriptCallbackGlobals: () => null,
    getReservedAlpoInitializationIds: () => ({ count: 1, entries: [{ field0: 7 }] }) };
  const make = () => {
    const actor = createNativeActorStorage(heap, world.allocateNativePetConstruction(0x4be4), "pet");
    createNativePetConstruction(actor, world).construct(1); actor.execution.field3694 = 7; return actor;
  };
  const actor = make(), other = make();
  return { heap, world, actor, other, run: () => createNativePetStartupInfo(actor, world).load(91) };
}
test("a Rehome visitor outside the roster uses its saved PetzInfo for startup geometry", () => {
  for (const sex of [0, 1]) {
    const f = fixture(), saved = f.actor.execution.field4b64;
    saved.flag5bbb0 = sex;
    saved.field4c = 537;
    f.world.getPetLnzBreedIndex = () => -1;
    f.world.nativeAdoptionRehome = {startupDescriptor: actor => actor === f.actor ? {field318: 0xacb0003} : null};
    f.world.initializePetStartupPetzInfo = () => assert.fail("a visit must retain the saved pet");
    let applied = false;
    f.world.adjustPetLnzGeometry = (_actor, _ballz, appearance) => { applied = appearance === saved.field9c0; };
    f.run();
    assert.ok(applied);
    assert.equal(f.actor.execution.field4b64, saved);
    assert.deepEqual([saved.flag5bbb0, saved.field4c], [sex, 537]);
  }
});
test("native breed lookup transfers the live raw reference and preserves previous owner", () => {
  const f = fixture(), old = f.actor.execution.field4b64, target = f.other.execution.field4b64;
  const ref = f.actor.execution.field4b58;
  f.world.getPetLnzBreedRecords = () => [f.other.execution.field4b58];
  f.world.adjustPetLnzGeometry = (actor, ballz, appearance) => {
    assert.equal(actor, f.actor); assert.equal(ballz, actor.execution.field3080);
    assert.equal(appearance, target.field9c0);
  };
  f.run();
  assert.equal(f.actor.execution.field4b64, target);
  assert.equal(f.heap.readPointer(f.actor.execution.backing, 0x4b64), target);
  assert.equal(old.field1408.field4, old.field1408);
  assert.equal(target.field1408.field4, ref);
  assert.equal(ref.field4, f.other.execution.field4b58);
  assert.equal(f.other.execution.field4b58.field8, ref);
  assert.equal(f.heap.bytes(old).length, 0x5bc88);
  f.run(); // Same pointer leaves the existing ring intact.
  assert.equal(ref.field4, f.other.execution.field4b58);
});
test("unmatched initialization reloads PetzInfo before copying actual LnZ seed", () => {
  const f = fixture(), old = f.actor.execution.field4b64, target = f.other.execution.field4b64;
  f.world.getPetLnzBreedIndex = (actor, arg) => { assert.equal(arg, 0); return -1; };
  f.world.initializePetStartupPetzInfo = (actor, mode) => {
    assert.equal(mode, 91); actor.execution.field4b64 = target;
    target.field1414.field8b0.field104 = -123;
  };
  f.world.adjustPetLnzGeometry = (actor, ballz, appearance) => {
    assert.equal(appearance, target.field9c0); assert.equal(target.field4c, -123);
  };
  const before = old.field4c; f.run(); assert.equal(old.field4c, before);
});
test("abstract initializer fails explicitly and does not publish a seed", () => {
  const f = fixture(); f.world.getPetLnzBreedIndex = () => -1;
  const before = f.actor.execution.field4b64.field4c;
  assert.throws(f.run, /_purecall/);
  assert.equal(f.actor.execution.field4b64.field4c, before);
  f.world.initializePetStartupPetzInfo = () => Promise.resolve();
  assert.throws(f.run, /synchronous initializePetStartupPetzInfo/);
});
test("unknown link callback observes published ownership; appearance reloads its mutation", () => {
  const f = fixture(), target = f.other.execution.field4b64, old = f.actor.execution.field4b64;
  f.actor.execution.field4b58.field0 = { address: 1234 };
  f.world.getPetLnzBreedRecords = () => [{ fieldc: target }];
  f.world.linkPetStartupInfoReference = (actor, ref, table, head) => {
    assert.equal(ref.fieldc, target); assert.equal(ref.field4, ref);
    assert.equal(table.address, 1234); assert.equal(head, target.field1408);
    actor.execution.field4b64 = old;
  };
  f.world.adjustPetLnzGeometry = (actor, ballz, appearance) => assert.equal(appearance, old.field9c0);
  f.run();
});
test("null registry target detaches before the reached appearance dereference fails", () => {
  const f = fixture(), old = f.actor.execution.field4b64;
  f.world.getPetLnzBreedRecords = () => [{ fieldc: null }];
  assert.throws(f.run, /PetzInfo/);
  assert.equal(f.actor.execution.field4b64, null);
  assert.equal(old.field1408.field4, old.field1408);
});
test("default appearance body applies selected raw PetzInfo and reaches texture delivery", () => {
  const f = fixture(), target = f.other.execution.field4b64;
  const lnz = { field8: 0, fieldc: 0, field3218: null, field35c0: 9, field35c4: 27,
    fieldd7d4: new Int32Array(512).fill(8), fielddfd4: new Int32Array(512).fill(42),
    field8cc: { field0: [], field4: 0, field8: 0 } };
  const node = { field184: lnz, field78e9: new Uint8Array(512).fill(7),
    field7aec: new Int32Array(15).fill(4), field10dc: [] };
  node.fieldc = node; f.actor.execution.field3080 = node;
  target.field9c0.field0 = 0; target.field9c0.field1 = 0;
  f.world.getPetLnzBreedRecords = () => [{ fieldc: target }];
  let calls = 0;
  f.world.loadAppearanceTextures = (actor, receiver, flag) => {
    assert.equal(actor, f.actor); assert.equal(receiver, node); assert.equal(flag, false); calls++;
  };
  f.run();
  assert.equal(calls, 1); assert.ok(node.field78e9.every(x => x === 0));
  assert.ok(node.field7aec.every(x => x === -1));
  assert.ok(lnz.fieldd7d4.every(x => x === 42)); assert.equal(lnz.field35c0, 27);
});
test("unmatched native initialization composes raw vectors, trick history, clock and sex overrides", () => {
  const f = fixture(), info = f.actor.execution.field4b64;
  f.world.getPetLnzBreedIndex = () => -1;
  const events = []; let clocks = 100;
  f.world.nextUnixTime = () => ++clocks;
  f.world.nextRandom = () => { events.push("random"); return 20; };
  f.world.initializePetStartupBreedValues = () => {
    assert.equal(info.field1c, 35); assert.equal(info.field28, 85);
    info.field1c = 65; info.field28 = 101;
  };
  f.world.getPetStartupNewTrick = (actor, gesture) => {
    events.push(gesture); return { field0: gesture, field4: 44, field8: 55, fieldc: 66 };
  };
  info.flag5bbb2 = 0;
  info.field1414.field3234 = 1; info.field1414.field3238 = 1;
  info.field1414.field8b0.field104 = 987;
  f.world.adjustPetLnzGeometry = () => events.push("appearance");
  f.run();
  assert.equal(info.field8, 3); assert.equal(info.field1c, 65); assert.equal(info.field28, 101);
  assert.equal(info.field30, 101); assert.equal(info.field34, 102); assert.equal(info.field3c, 103);
  assert.equal(info.flag5bbb0, 0); assert.equal(info.field5bbcc, 100005); assert.equal(info.field4c, 987);
  assert.equal(info.field5bb78.field4, 0); assert.equal(info.field5bb78.field10, 0);
  assert.equal(f.heap.bytes(info.field5bb78.field0).length, 0);
  assert.equal(info.field5bb7c.field0.address, 0x5bf454);
  assert.equal(info.field5bb7c.field4, info.field5bb7c);
  for (const offset of [12,24,36,48,60]) assert.equal(f.heap.bytes(info.field5bb7c[`field${offset.toString(16)}`]).length, 0);
  const rows = new DataView(info.field50.buffer, info.field50.byteOffset, info.field50.byteLength);
  for (let i = 0; i < 120; i++) {
    assert.equal(rows.getInt32(i*20, true), Math.floor(i/3)%5);
    assert.equal(rows.getInt32(i*20+16, true), 10);
  }
  assert.equal(events.filter(x => x === "random").length, 5);
  assert.equal(events.at(-1), "appearance");
});
test("abstract species purecall preserves prefix writes and exactly three RNG samples", () => {
  for (const address of [0x5b7e28, 0x5b88c0, 0x5b92d8]) {
    const f = fixture(), info = f.actor.execution.field4b64;
    f.actor.execution.field0 = { address };
    f.world.getPetLnzBreedIndex = () => -1;
    let count = 0; f.world.nextRandom = () => { count++; return 20; };
    const untouched = info.field30;
    assert.throws(f.run, /_purecall/);
    assert.equal(count, 3); assert.equal(info.field20, 101); assert.equal(info.field28, 85);
    assert.equal(info.field30, untouched);
  }
});
test("new-info construction unwinds completed zero-sized vectors only for native exceptions", () => {
  for (const native of [false, true]) {
    const f = fixture(), info = f.actor.execution.field4b64;
    f.world.getPetLnzBreedIndex = () => -1;
    f.world.initializePetStartupBreedValues = () => {};
    f.world.initializePetStartupTrickMemory = () => {};
    const allocate = f.world.allocateNativePetConstruction;
    const freed = [], allocated = []; let zeroCalls = 0;
    const error = new Error("allocation failed"); if (native) error.nativeCode = 6;
    f.world.allocateNativePetConstruction = size => {
      if (size === 0 && ++zeroCalls === 2) throw error;
      const raw = allocate(size); allocated.push(raw); return raw;
    };
    const free = f.world.freeNativePetConstruction;
    f.world.freeNativePetConstruction = value => { freed.push(value); free(value); };
    const before = info.field5bb78;
    assert.throws(f.run, value => value === error);
    assert.equal(info.field5bb78, before);
    assert.equal(allocated.length, 2);
    if (native) {
      assert.deepEqual(freed, [allocated[1], allocated[0]]);
      assert.throws(() => f.heap.bytes(allocated[0]), /freed/);
    } else {
      assert.equal(freed.length, 0);
      assert.equal(f.heap.readPointer(allocated[0], 0), allocated[1]);
    }
  }
});
test("unmatched startup fills all120 raw history rows through actual random-trick selection", () => {
  const f = fixture(), info = f.actor.execution.field4b64;
  f.world.getPetLnzBreedIndex = () => -1;
  f.world.getScriptCallbackGlobals = () => ({ field274: 0 });
  f.world.initializePetStartupBreedValues = () => {};
  f.world.adjustPetLnzGeometry = () => {};
  f.actor.execution.field3ac8 = 1;
  info.flag5bbb2 = 1;
  let draws = 0; f.world.nextRandom = () => { draws++; return 0; };
  f.run();
  assert.equal(draws, 125);
  const history = new DataView(info.field50.buffer, info.field50.byteOffset, info.field50.byteLength);
  const expected = [[99,560,-1,-1],[102,531,-1,-1],[102,546,-1,-1],[101,553,-1,0],[101,552,-1,0]];
  for (let row = 0; row < 120; row++) {
    const values = Array.from({length:5}, (_, column) => history.getInt32(row*20+column*4,true));
    assert.deepEqual(values, [...expected[Math.floor(row/3)%5],10]);
  }
});
