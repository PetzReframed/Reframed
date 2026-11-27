import test from "node:test";
import assert from "node:assert/strict";
import {
  createNativeAlpoConstruction, NATIVE_ALPO_CONSTRUCTION_VTABLES as T,
  NATIVE_ALPO_VBTABLE, NATIVE_ALPO_UPDATE_VBTABLE,
} from "../../web/petz/native-alpo-construction.js";
import {
  createNativePetConstruction, NATIVE_PET_VBTABLE, NATIVE_PET_UPDATE_VBTABLE,
  NATIVE_PET_CONSTRUCTION_VTABLES,
} from "../../web/petz/native-pet-construction.js";

// Explicit ScriptSprite boundary double, NOT a usable constructed game actor.
function fixture(flag = 1) {
  const update = { field9: new Array(256).fill(91), field11c: new Array(256).fill(92), untouched: 7 };
  const secondary = { untouched: 8 };
  const state = {
    field3430: update, field364c: secondary, flag3e14: 129,
    field366b: 777, field399a: 778, field3c28: 779, field3b18: 999,
    field3696: new Uint8Array(256).fill(33),
  };
  const actor = { execution: state, fudgers: {}, stackReset: {} };
  const events = [], allocations = [];
  const world = {
    constructNativeScriptSprite(receiver, virtual) {
      assert.equal(this, world);
      assert.equal(receiver, actor);
      assert.equal(virtual, 0);
      events.push("script");
    },
    allocateNativePetConstruction(bytes) {
      assert.equal(this, world);
      events.push(`allocate:${bytes}`);
      const allocation = new Array(bytes / 4).fill(0x1234);
      allocations.push(allocation);
      return allocation;
    },
    freeNativePetConstruction(allocation) {
      assert.equal(this, world);
      events.push(`free:${allocations.indexOf(allocation)}`);
    },
  };
  const api = createNativeAlpoConstruction(actor, world);
  return { state, actor, world, api, update, secondary, events, allocations, run: () => api.construct(flag) };
}

test("complete Alpo ctor preserves native call/allocation/free order", () => {
  const f = fixture(), name = f.state.field3696;
  assert.equal(f.run(), f.actor);
  assert.deepEqual(f.events, [
    "script", "allocate:0", "allocate:0", "allocate:0", "allocate:0",
    "allocate:128", "free:2", "allocate:80", "free:3",
  ]);
  assert.equal(f.state.field3696, name);
  assert.equal(f.state.field3430, f.update);
  assert.equal(f.state.field364c, f.secondary);
  assert.equal(f.state.field0, T.root);
  assert.equal(f.update.field0, T.update);
  assert.equal(f.secondary.field0, T.member364c);
  assert.equal(f.state.field3c60.field0, T.head);
  assert.equal(f.state.field3c60.field4, f.state.field3c60);
  assert.equal(f.state.field3c60.field8, f.state.field3c60);
  assert.equal(f.state.field130, NATIVE_ALPO_VBTABLE);
  assert.equal(f.state.field3434, NATIVE_ALPO_UPDATE_VBTABLE);
  assert.equal(f.state.field3ba0, f.allocations[4]);
  assert.equal(f.state.field3ba4, 0);
  assert.equal(f.state.field3ba8, 8);
  assert.deepEqual(f.state.field3ba0, new Array(32).fill(0x1234));
  assert.equal(f.state.field3c18, f.allocations[5]);
  assert.equal(f.state.field3c1c, 5);
  assert.equal(f.state.field3c20, 5);
  assert.deepEqual(f.state.field3c18, new Array(20).fill(0));
});

test("flag0 keeps derived vbtables and constructs the adjusted shared head", () => {
  const f = fixture(0), head = { field4: "next", field8: "previous", fieldc: "untouched" };
  f.state.field130 = NATIVE_PET_VBTABLE;
  f.state.field3434 = NATIVE_PET_UPDATE_VBTABLE;
  f.state.field4bd8 = head;
  f.run();
  assert.equal(f.state.field130, NATIVE_PET_VBTABLE);
  assert.equal(f.update.field4, NATIVE_PET_UPDATE_VBTABLE);
  assert.equal(f.state.field4bd8, head);
  assert.deepEqual(head, { field0: T.head, field4: "next", field8: "previous", fieldc: "untouched" });
  assert.equal(f.state.field3c60, undefined);
});

test("embedded aliases are live in both directions and reference pointers never split", () => {
  const f = fixture();
  const ref = { marker: 123 };
  f.state.field3b58 = ref;
  f.run();
  assert.equal(f.state.field3b58, ref);
  assert.equal(ref.field4, ref);
  assert.equal(ref.field8, ref);
  assert.equal(ref.field0, T.attachment);
  assert.equal(f.state.field3b64, null);
  const target = {};
  f.state.field3b64 = target;
  assert.equal(ref.fieldc, target);
  ref.fieldc = null;
  assert.equal(f.state.field3b64, null);
  const storage = [];
  f.state.field3540 = storage;
  assert.equal(f.update.field110, storage);
  f.secondary.field4 = storage;
  assert.equal(f.state.field3650, storage);
  f.state.flag3438 = 7;
  assert.equal(f.update.flag8, 7);
  f.actor.field130 = { field4: 88 };
  assert.equal(f.state.field130, f.actor.field130);
});

test("identifier constructor clears exact byte ranges and leaves padding and allocator bytes", () => {
  const f = fixture();
  f.run();
  for (const [offset, length] of [[0x3696, 256], [0x3796, 256], [0x3896, 260], [0x39c4, 256]]) {
    assert.deepEqual(Array.from(f.state[`field${offset.toString(16)}`]), new Array(length).fill(0));
  }
  assert.equal(f.state.field3694, -1);
  assert.equal(f.state.field399c, -1);
  assert.equal(f.state.field39ac, 0x0acb0003);
  assert.equal(f.state.field39b2, 0);
  assert.equal(f.state.field39c0, 0);
  assert.equal(f.state.field399a, 778);
  assert.equal(f.state.field366b, 777);
  assert.equal(f.state.field3c28, 779);
  assert.equal(f.state.flag3e14, 129);
  assert.deepEqual(f.update.field9, [0, ...new Array(255).fill(91)]);
  assert.deepEqual(f.update.field11c, [0, ...new Array(255).fill(92)]);
  assert.equal(f.update.untouched, 7);
  assert.equal(f.secondary.untouched, 8);
  for (let offset = 0x3ac4; offset < 0x3b58; offset += 4) {
    assert.equal(f.state[`field${offset.toString(16)}`], offset === 0x3b18 ? 50 : offset === 0x3b1c ? 0 : -1);
  }
  for (const offset of [0x365c, 0x365d, 0x3662, 0x3664, 0x3b9e, 0x3bc0]) {
    assert.equal(f.state[`flag${offset.toString(16)}`], 0);
  }
  for (const offset of [0x3663, 0x3665, 0x366a, 0x3690, 0x3bac, 0x3bcc, 0x3c14]) {
    assert.equal(f.state[`flag${offset.toString(16)}`], 1);
  }
});

test("identifier construction clears bounded typed views and honors ordered array writes", () => {
  const f = fixture(), source = new Uint8Array(1050).fill(0xa5);
  let begin = 1;
  for (const [name, size] of [["field3696",256],["field3796",256],["field3896",260],["field39c4",256]]) {
    const view = source.subarray(begin,begin+size+1);
    view.fill = () => assert.fail("instance fill override");
    f.state[name] = view;
    begin += size+1;
  }
  f.run();
  assert.equal(source[0],0xa5);
  for (const name of ["field3696","field3796","field3896","field39c4"]) {
    const view=f.state[name];
    assert.ok(view.subarray(0,-1).every(value=>value===0));
    assert.equal(view.at(-1),0xa5);
  }
  const g=fixture(),writes=[];
  g.state.field3696=new Proxy(new Array(256),{set(target,index,value){
    writes.push([index,value]);
    if(index==="2")throw Error("reached third byte");
    return Reflect.set(target,index,value);
  }});
  assert.throws(()=>g.run(),/reached third byte/);
  assert.deepEqual(writes,[["0",0],["1",0],["2",0]]);
});
test("explicit ScriptSprite overrides must be callable and synchronous", () => {
  for (const callback of [null, () => Promise.resolve()]) {
    const f = fixture();
    f.world.constructNativeScriptSprite = callback;
    assert.throws(f.run, /constructNativeScriptSprite/);
    assert.equal(f.state.field130, NATIVE_ALPO_VBTABLE);
    assert.equal(f.state.field3c60.field0, T.linkHead);
    assert.equal(f.state.field3ba0, undefined);
    assert.equal(f.update.field0, undefined);
  }
});

test("no implicit flag0 vbtable fallback; completed allocation remains visible", () => {
  const f = fixture(0);
  assert.throws(f.run, /vbtable/);
  assert.equal(f.update.field110, f.allocations[0]);
  assert.equal(f.update.field0, T.baseUpdate);
  assert.equal(f.state.field3694, undefined);
});

test("allocator side effects are read live for rectangle initialization/copy/free", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (bytes) {
    if (bytes === 128) {
      f.state.field3ba4 = 1;
      f.state.field3ba0.push(10, 20, 30, 40);
    }
    return allocate.call(this, bytes);
  };
  f.run();
  assert.equal(f.state.field3ba4, 1);
  assert.deepEqual(f.state.field3ba0.slice(0, 8), [10, 20, 30, 40, 0x1234, 0x1234, 0x1234, 0x1234]);
});

test("free side effects are read by final resize, including a second growth", () => {
  const f = fixture(), free = f.world.freeNativePetConstruction;
  f.world.freeNativePetConstruction = function (allocation) {
    free.call(this, allocation);
    if (allocation === f.allocations[3]) {
      f.state.field3c20 = 1;
      f.state.field3c1c = 1;
      f.state.field3c18.splice(0, 4, 1, 2, 3, 4);
    }
  };
  f.run();
  assert.equal(f.allocations.length, 7);
  assert.equal(f.state.field3c20, 5);
  assert.deepEqual(f.state.field3c18, [1, 2, 3, 4, ...new Array(16).fill(0)]);
});

test("failed growth retains capacity but old pointer; failed free retains new pointer", () => {
  for (const failing of ["allocate", "free"]) {
    const f = fixture(), allocate = f.world.allocateNativePetConstruction;
    if (failing === "allocate") {
      f.world.allocateNativePetConstruction = function (bytes) {
        if (bytes === 128) throw new Error("allocator failed");
        return allocate.call(this, bytes);
      };
    } else f.world.freeNativePetConstruction = () => { throw new Error("free failed"); };
    assert.throws(f.run, /failed/);
    assert.equal(f.state.field3ba8, 8);
    assert.equal(f.state.field3ba0, f.allocations[failing === "allocate" ? 2 : 4]);
    assert.equal(f.state.field3b18, -1);
    assert.equal(f.state.flag3bac, undefined);
  }
});

test("null zero allocations need no frees; null nonzero allocation faults only on reached writes", () => {
  const f = fixture();
  f.world.allocateNativePetConstruction = bytes => bytes === 80 ? new Array(20) : null;
  f.run();
  assert.equal(f.state.field3ba0, null);
  assert.equal(f.update.field110, null);
  assert.deepEqual(f.state.field3c18, new Array(20).fill(0));
  const g = fixture();
  g.world.allocateNativePetConstruction = () => null;
  assert.throws(g.run, /DWORD backing/);
  assert.equal(g.state.field3c20, 5);
  assert.equal(g.state.field3c18, null);
  assert.equal(g.state.field3c1c, 0);
  assert.equal(g.state.field3b18, -1);
});

test("unknown reference tables do not select fallback virtual consumers for direct detach", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  const neighbor = {};
  f.world.allocateNativePetConstruction = function (bytes) {
    if (bytes === 128) {
      const ref = f.state.field3c2c;
      ref.field0 = { address: 0x123 };
      ref.field4 = neighbor;
      ref.field8 = neighbor;
      ref.fieldc = {};
      neighbor.field4 = ref;
      neighbor.field8 = ref;
    }
    return allocate.call(this, bytes);
  };
  f.run();
  assert.equal(neighbor.field4, neighbor);
  assert.equal(neighbor.field8, neighbor);
  assert.equal(f.state.field3c2c.fieldc, null);
  assert.equal(f.state.field3c2c.field4, f.state.field3c2c);
});

test("undefined allocation is not successful zero-size construction", () => {
  const f = fixture();
  f.world.allocateNativePetConstruction = () => undefined;
  assert.throws(f.run, /allocation object or explicit null/);
  assert.equal(f.update.field110, null);
  assert.equal(f.update.field114, 0);
  assert.equal(f.update.field118, 0);
  assert.equal(f.update.field0, undefined);
});

test("update constructor captures vbtable before publishing its vtable and clears count last", () => {
  const f = fixture(), observations = [], allocate = f.world.allocateNativePetConstruction;
  const initial = NATIVE_ALPO_UPDATE_VBTABLE;
  let table;
  Object.defineProperty(f.update, "field0", {
    get: () => table,
    set(value) {
      table = value;
      if (value === T.baseUpdate) {
        observations.push(f.update.field114);
        f.update.field4 = { field4: 0x44 };
      }
    },
  });
  f.world.allocateNativePetConstruction = function (bytes) {
    if (f.allocations.length === 0) f.update.field114 = 9;
    return allocate.call(this, bytes);
  };
  f.run();
  assert.deepEqual(observations, [9]);
  assert.equal(f.update.field114, 0);
  assert.equal(f.state.field3478, undefined, "captured original vbtable determines base head");
  assert.equal(f.state.field3c60.field0, T.head);
  assert.notEqual(f.update.field4, initial);
});

test("real outer PetSprite can delegate to this Alpo ctor without duplicate backing", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  const info = {};
  f.world.constructNativeAlpoSprite = (actor, flag) => createNativeAlpoConstruction(actor, f.world).construct(flag);
  f.world.allocateNativePetConstruction = function (bytes) {
    return bytes === 0x5bc88 ? info : allocate.call(this, bytes);
  };
  f.world.constructNativePetzInfo = allocation => {
    allocation.field1408 = {};
    allocation.field1408.field4 = allocation.field1408;
    allocation.field1408.field8 = allocation.field1408;
    return allocation;
  };
  f.world.nextUnixTime = () => 10;
  f.world.getNativeNullSprite = () => null;
  f.world.nextRandom = () => 20;
  assert.equal(createNativePetConstruction(f.actor, f.world).construct(1), f.actor);
  assert.equal(f.state.field0, NATIVE_PET_CONSTRUCTION_VTABLES.root);
  assert.equal(f.state.field4bd8.field0, NATIVE_PET_CONSTRUCTION_VTABLES.head);
  assert.equal(f.state.field3c60, undefined);
  assert.equal(f.actor.field130, NATIVE_PET_VBTABLE);
  assert.equal(f.state.field3430, f.update);
  assert.equal(f.update.field4, NATIVE_PET_UPDATE_VBTABLE);
  assert.equal(f.state.field4b64, info);
  assert.equal(info.field1408.field4, f.state.field4b58);
  assert.equal(f.state.field3694, -1);
});
