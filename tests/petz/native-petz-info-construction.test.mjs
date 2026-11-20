import test from "node:test";
import assert from "node:assert/strict";
import {
  constructNativePetzInfo, NATIVE_PETZ_INFO_VTABLES as T,
} from "../../web/petz/native-petz-info-construction.js";
import { createNativePetConstruction } from "../../web/petz/native-pet-construction.js";
import { createNativeReferenceLink } from "../../web/petz/native-reference-link.js";

// Explicit test doubles for the still-required LnZ/resource bodies. They are
// witnesses for order and ownership, not fabricated game-ready LnZ resources.
function fixture() {
  const traits = Array.from({ length: 9 }, (_, index) => ({ untouched: index }));
  const descriptors = { untouched: 71 };
  const info = { untouched: 93, field28: 123, field9c4: 456, field1400: 789,
    field5bb8c: 12, field5bbc0: { untouched: 42 }, field5bc04: { untouched: 87 },
    field1408: { untouched: 37 }, field1414: { field5a760: "old descriptor pointer" } };
  const calls = [], allocations = [];
  const world = {
    allocateNativePetConstruction(bytes) {
      assert.equal(this, world);
      calls.push(["allocate", bytes]);
      const allocation = bytes === 0x18c ? traits : bytes === 0xdd8 ? descriptors : [];
      allocations.push(allocation);
      return allocation;
    },
    constructNativePetzInfoLnz(lnz, source) {
      assert.equal(this, world);
      assert.equal(source, null);
      calls.push(["construct", lnz]);
      lnz.witness = "constructed";
    },
    resetNativePetzInfoLnz(lnz) {
      assert.equal(this, world);
      assert.equal(lnz.witness, "constructed");
      calls.push(["reset", lnz]);
      lnz.witness = "reset";
    },
  };
  return { info, world, calls, allocations, traits, descriptors,
    run: () => constructNativePetzInfo(info, world) };
}

test("complete native allocation and LnZ call order, same allocation returned", () => {
  const f = fixture();
  assert.equal(f.run(), f.info);
  const aggregate = f.info.field1414;
  assert.deepEqual(f.calls, [
    ["allocate", 0x18c], ["construct", aggregate],
    ["construct", aggregate.field1e274], ["construct", aggregate.field3c4e8],
    ["reset", aggregate], ["reset", aggregate.field1e274], ["reset", aggregate.field3c4e8],
    ["allocate", 0xdd8], ["allocate", 0x10], ...Array.from({ length: 4 }, () => ["allocate", 0]),
  ]);
  assert.equal(new Set(f.allocations).size, 7);
  assert.equal(aggregate.field5a75c, 0);
  assert.equal(aggregate.field5a760, f.descriptors);
  assert.equal(f.info.field9b0.field0, f.traits);
  assert.equal(f.info.field9b0.field4, 9);
  assert.equal(f.info.field9b0.field8, 9);
  for (const [index, name] of ["field5bbc0", "field5bbdc", "field5bbe8", "field5bbf4"].entries()) {
    assert.equal(f.info[name].field0, f.allocations[index + 3]);
    assert.equal(f.info[name].field4, 0);
    assert.equal(f.info[name].field8, 0);
  }
  assert.equal(f.descriptors.fielddcc.field0, f.allocations[2]);
  assert.equal(f.descriptors.fielddcc.field4, 0);
  assert.equal(f.descriptors.fielddcc.field8, 2);
});

test("trait memset precedes all constructors; native setter order and no clock or RNG", () => {
  const f = fixture(), setters = [], originalTraits = f.traits.slice();
  let constructors = 0;
  for (let index = 0; index < 9; index++) {
    f.traits[index] = new Proxy(originalTraits[index], {
      set(target, name, value) {
        if (name === "field0" && value === T.trait) {
          if (constructors === 0) {
            for (const item of originalTraits) {
              for (let offset = 0; offset < 0x2c; offset += 4) {
                assert.equal(item[`field${offset.toString(16)}`], 0);
              }
            }
          }
          constructors++;
        }
        if (name === "field4") setters.push([index, value]);
        target[name] = value;
        return true;
      },
    });
  }
  f.run();
  assert.equal(constructors, 9);
  assert.deepEqual(setters.slice(-9), [
    [0, 50], [1, 50], [3, 0], [4, 0], [5, 0], [6, 10], [2, 50], [7, 0], [8, 0],
  ]);
  assert.deepEqual(f.traits.map(value => value.field4), [50, 50, 50, 0, 0, 0, 10, 0, 0]);
  for (const [index, trait] of f.traits.entries()) {
    assert.equal(trait.field0, T.trait);
    assert.equal(trait.field8, 50);
    assert.equal(trait.field10, 50);
    assert.equal(trait.untouched, index);
    for (const offset of [0xc, 0x14, 0x18, 0x1c, 0x20, 0x24, 0x28]) {
      assert.equal(trait[`field${offset.toString(16)}`], 0);
    }
  }
});

test("live embedded identities, buffers, and native consumer aliases have one owner", () => {
  const f = fixture(), info = f.info;
  const head = info.field1408, vector = info.field5bbc0, reference = info.field5bc04;
  const firstDescriptor = { field4: new Uint8Array(64).fill(9), field44: new Uint8Array(128).fill(8) };
  f.descriptors.field0 = firstDescriptor;
  const buffer = info.field50 = new Uint8Array(0x964).fill(7);
  f.run();
  assert.equal(info.field1408, head);
  assert.equal(info.field5bbc0, vector);
  assert.equal(info.field5bc04, reference);
  assert.equal(f.descriptors.field0, firstDescriptor);
  assert.equal(info.field50, buffer);
  assert.ok(buffer.subarray(0, 0x960).every(value => value === 0));
  assert.deepEqual([...buffer.subarray(0x960)], [7, 7, 7, 7]);
  for (let index = 0; index < 18; index++) {
    const descriptor = f.descriptors[`field${(index * 0xc4).toString(16)}`];
    assert.equal(descriptor.field0, 0);
    assert.ok(descriptor.field4 instanceof Uint8Array);
    assert.ok(descriptor.field44 instanceof Uint8Array);
    assert.equal(descriptor.field4.length, 64);
    assert.equal(descriptor.field44.length, 128);
    assert.ok([...descriptor.field4, ...descriptor.field44].every(value => value === 0));
  }
  const resource = {};
  info.field1414.field3218 = resource;
  assert.equal(info.field462c, resource);
  info.field462c = null;
  assert.equal(info.field1414.field3218, null);
  info.field1414.field118fc = 100;
  assert.equal(info.field12d10, 100);
  info.field12d10 = 150;
  assert.equal(info.field1414.field118fc, 150);
  assert.equal(info.flag5bc80, 0);
  info.flag5bc80 = 1;
  assert.equal(info.field5bc6c[20], 1);
  info.field5bc6c[20] = 255;
  assert.equal(info.flag5bc80, 255);
});

test("final vtables, direct head and four reference rings; untouched storage is not filled", () => {
  const f = fixture(), info = f.run();
  assert.equal(info.field0, T.root);
  assert.equal(info.field1408.field0, T.head);
  assert.equal(info.field1408.field4, info.field1408);
  assert.equal(info.field1408.field8, info.field1408);
  assert.equal(Object.hasOwn(info.field1408, "fieldc"), false);
  for (let index = 0; index < 4; index++) {
    const ref = info[`field${(0x5bc04 + index * 16).toString(16)}`];
    assert.equal(ref.field0, T.reference);
    assert.equal(ref.field4, ref);
    assert.equal(ref.field8, ref);
    assert.equal(ref.fieldc, null);
    assert.equal(info[`field${(0x5bba0 + index * 4).toString(16)}`], 0);
  }
  assert.equal(info.flag4, 1);
  assert.equal(info.flag5bbb0, 1);
  for (const name of ["flag2c", "flag9c0", "flag9c1", "flag5bb9c", "flag5bbb1",
    "flag5bbb2", "flag5bbd8", "field5bc84", "field5bb8c", "field1404"]) assert.equal(info[name], 0);
  assert.deepEqual([info.untouched, info.field28, info.field9c4, info.field1400], [93, 123, 456, 789]);
  for (const name of ["guid", "id", "name", "species", "field130", "field9c2", "field5bbb3"]) {
    assert.equal(Object.hasOwn(info, name), false);
  }
});

test("startup limit aliases follow first-LnZ backing bidirectionally without reset defaults", () => {
  const f = fixture();
  f.run();
  const lnz = f.info.field1414;
  const pairs = [
    ["field49c4", "field35b0"], ["field49c8", "field35b4"],
    ["field49cc", "field35b8"], ["field49d0", "field35bc"],
  ];
  for (const [index, [outer, inner]] of pairs.entries()) {
    assert.equal(Object.hasOwn(lnz, inner), false);
    assert.equal(f.info[outer], undefined);
    lnz[inner] = -111 - index;
    assert.equal(f.info[outer], -111 - index);
    f.info[outer] = 222 + index;
    assert.equal(lnz[inner], 222 + index);
    lnz[inner] = -333 - index;
    assert.equal(f.info[outer], -333 - index);
    delete lnz[inner];
    assert.equal(f.info[outer], undefined);
  }
});

test("startup limits expose synchronous constructor and reset writes on the same first LnZ", () => {
  const f = fixture(), first = f.info.field1414;
  f.world.constructNativePetzInfoLnz = lnz => {
    if (lnz === first) {
      lnz.field35b0 = -27;
      assert.equal(f.info.field49c4, -27);
      f.info.field49c8 = 31;
      assert.equal(lnz.field35b4, 31);
    }
  };
  f.world.resetNativePetzInfoLnz = lnz => {
    if (lnz === first) {
      lnz.field35b0 = -42;
      lnz.field35b8 = -19;
      f.info.field49d0 = 23;
    }
  };
  f.run();
  assert.equal(f.info.field1414, first);
  assert.deepEqual([f.info.field49c4, f.info.field49c8, f.info.field49cc, f.info.field49d0],
    [-42, 31, -19, 23]);
  assert.equal(first.field35bc, 23);
  assert.equal(Object.hasOwn(first.field1e274, "field35b0"), false);
  assert.equal(Object.hasOwn(first.field3c4e8, "field35b0"), false);
});

test("null descriptor allocation skips its nested vector, but zero allocations are still called", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (bytes) {
    const result = allocate.call(this, bytes);
    return bytes === 0xdd8 || bytes === 0 ? null : result;
  };
  f.run();
  assert.equal(f.info.field1414.field5a760, null);
  assert.equal(f.calls.some(([name, size]) => name === "allocate" && size === 16), false);
  assert.equal(f.calls.filter(([name, size]) => name === "allocate" && size === 0).length, 4);
  for (const name of ["field5bbc0", "field5bbdc", "field5bbe8", "field5bbf4"]) {
    assert.equal(f.info[name].field0, null);
  }
  assert.deepEqual(f.descriptors, { untouched: 71 });
});

test("null nonzero trait allocation stops at native memset with the completed prefix", () => {
  const info = { field28: 7, field50: new Uint8Array([99]) };
  assert.throws(() => constructNativePetzInfo(info, {
    allocateNativePetConstruction(bytes) { assert.equal(bytes, 0x18c); return null; },
  }), /native memset/);
  assert.equal(info.flag4, 1);
  assert.equal(info.field28, 7);
  assert.equal(info.field0, T.base);
  assert.deepEqual(info.field9b0, { field0: null, field4: 0, field8: 9 });
  assert.equal(info.field9bc, 0);
  assert.equal(info.field50[0], 99);
  assert.equal(Object.hasOwn(info, "field1408"), false);
});

test("explicit LnZ overrides must be callable and synchronous", () => {
  for (const async of [false, true]) {
    const f = fixture();
    if (async) {
      f.world.constructNativePetzInfoLnz = lnz => {
        lnz.partial = 17;
        return Promise.resolve();
      };
    } else f.world.constructNativePetzInfoLnz = null;
    assert.throws(f.run, /constructNativePetzInfoLnz/);
    assert.equal(f.info.field0, T.intermediate);
    assert.equal(f.info.field1408.field0, T.headBase);
    assert.equal(f.info.field1408.field4, f.info.field1408);
    assert.equal(f.info.field9b0.field4, 9);
    assert.equal(f.info.field5bb8c, 12);
    assert.equal(f.info.field1414.partial, async ? 17 : undefined);
    assert.equal(Object.hasOwn(f.info, "flag5bbb0"), false);
  }
});

test("descriptor nested allocation failure preserves initialized descriptors, not its final pointer store", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (bytes) {
    if (bytes === 16) throw new Error("allocation failed");
    return allocate.call(this, bytes);
  };
  assert.throws(f.run, /allocation failed/);
  assert.equal(f.info.field1414.field5a760, "old descriptor pointer");
  assert.equal(f.info.field1414.field3c4e8.witness, "reset");
  assert.equal(f.descriptors.fieldd04.field44[127], 0);
  assert.equal(f.descriptors.fielddc8, 0);
  assert.deepEqual(f.descriptors.fielddcc, { field0: null, field4: 0, field8: 2 });
  assert.equal(f.info.field0, T.intermediate);
});

test("late vector failure preserves prefix without final vtables or implicit rollback", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  let zeros = 0;
  f.world.allocateNativePetConstruction = function (bytes) {
    if (bytes === 0 && ++zeros === 3) return Promise.resolve([]);
    return allocate.call(this, bytes);
  };
  assert.throws(f.run, /synchronous allocateNativePetConstruction/);
  assert.equal(f.info.flag5bbb0, 1);
  assert.equal(f.info.field5bb8c, 12);
  assert.equal(f.info.field0, T.intermediate);
  assert.equal(f.info.field1408.field0, T.headBase);
  assert.equal(f.info.field5bbdc.field0, f.allocations.at(-1));
  assert.deepEqual(f.info.field5bbe8, { field0: null, field4: 0, field8: 0 });
  assert.equal(Object.hasOwn(f.info, "field5bbf4"), false);
  assert.equal(Object.hasOwn(f.info.field5bc04, "field0"), false);
});

test("outer PetSprite links the exact allocated PetzInfo head and canonical pointer", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  const actor = { execution: { flag3e14: 0 } };
  Object.assign(f.world, {
    constructNativeAlpoSprite() {},
    nextUnixTime: () => 0,
    nextRandom: () => 0,
    getNativeNullSprite: () => null,
    allocateNativePetConstruction(bytes) {
      return bytes === 0x5bc88 ? f.info : allocate.call(this, bytes);
    },
    constructNativePetzInfo(info) { return constructNativePetzInfo(info, this); },
  });
  createNativePetConstruction(actor, f.world).construct(1);
  const ref = actor.execution.field4b58, head = f.info.field1408;
  assert.equal(actor.execution.field4b64, f.info);
  assert.equal(ref.fieldc, f.info);
  assert.equal(head.field4, ref);
  assert.equal(head.field8, ref);
  assert.equal(ref.field4, head);
  assert.equal(ref.field8, head);
  createNativeReferenceLink(f.world).detach(ref);
  assert.equal(head.field4, head);
  assert.equal(head.field8, head);
});

test("final inline reference clearing repairs real neighbors without dispatching release", () => {
  const f = fixture(), target = {}, links = createNativeReferenceLink(f.world);
  const externalHead = {};
  externalHead.field4 = externalHead;
  externalHead.field8 = externalHead;
  let linked;
  const info = new Proxy(f.info, {
    set(storage, name, value) {
      storage[name] = value;
      if (name === "field0" && value === T.root) {
        linked = storage.field5bc04;
        linked.fieldc = target;
        links.link(linked, externalHead);
        assert.equal(externalHead.field4, linked);
        assert.equal(storage.field5bb8c, 12);
      }
      return true;
    },
  });
  constructNativePetzInfo(info, f.world);
  assert.equal(linked.fieldc, null);
  assert.equal(linked.field4, linked);
  assert.equal(linked.field8, linked);
  assert.equal(externalHead.field4, externalHead);
  assert.equal(externalHead.field8, externalHead);
  assert.equal(linked.field0, T.reference);
});

test("second LnZ reset failure leaves only reached receivers and preallocation stores", () => {
  const f = fixture();
  let resets = 0;
  f.world.resetNativePetzInfoLnz = lnz => {
    lnz.witness = "reset";
    if (++resets === 2) throw new Error("LnZ reset failed");
  };
  assert.throws(f.run, /LnZ reset failed/);
  const aggregate = f.info.field1414;
  assert.equal(aggregate.field5a75c, 0);
  assert.equal(aggregate.field5a760, "old descriptor pointer");
  assert.equal(aggregate.witness, "reset");
  assert.equal(aggregate.field1e274.witness, "reset");
  assert.equal(aggregate.field3c4e8.witness, "constructed");
  assert.equal(f.allocations.length, 1);
  assert.equal(f.info.field0, T.intermediate);
});

test("null descriptor vector allocation is stored without fabricating its two elements", () => {
  const f = fixture(), allocate = f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction = function (bytes) {
    return bytes === 16 ? null : allocate.call(this, bytes);
  };
  f.run();
  assert.equal(f.info.field1414.field5a760, f.descriptors);
  assert.deepEqual(f.descriptors.fielddcc, { field0: null, field4: 0, field8: 2 });
  assert.equal(f.info.field0, T.root);
});
