import { createNativePetTrickSelection } from "./native-pet-trick-selection.js";
import { randomSample } from "./goal-selection.js";
import { createNativeHeapRecordViews } from "./native-actor-storage.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// InitNewPetSprite57e7d0, InitTrickMemory57a120, vector constructors4ee250
// and530c80. Pet/Cat/Dog abstract tables all route virtual46c to _purecall.
// Actual breed modules must provide initializePetStartupBreedValues(actor).
// getPetStartupNewTrick(actor,gesture) optionally overrides recovered57a2f0.
const fail = name => { throw new Error(`Native pet new info requires ${name}.`); };
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("signed DWORD");
  return value;
};
const record = value => { if (!value || typeof value !== "object") fail("live record"); return value; };
export function createNativePetNewInfo(actor, world) {
  const state = () => record(actor.execution), info = () => record(state().field4b64);
  const shared = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const call = (name, ...args) => shared(name, actor, ...args);
  const draw = () => randomSample(() => shared("nextRandom")) >> 2;
  const range = (first, last) => first + draw() % (last - first + 1);
  function trickMemory() {
    let offset = 0;
    while (offset < 0x960) for (let gesture = 0; gesture < 5; gesture++) for (let n = 0; n < 3; n++) {
      const source = record(world?.getPetStartupNewTrick === undefined
        ? createNativePetTrickSelection(actor, world).select(gesture)
        : call("getPetStartupNewTrick", gesture));
      const put = (relative, value) => {
        const storage = info().field50;
        if (!(storage instanceof Uint8Array)) fail("live trick-memory bytes");
        new DataView(storage.buffer, storage.byteOffset, storage.byteLength).setInt32(offset + relative, signed(value), true);
      };
      put(16, 10);
      for (let i = 0; i < 4; i++) put(i * 4, source[`field${(i * 4).toString(16)}`]);
      offset += 20;
    }
  }
  function construct(bytes, offsets, head) {
    const raw = shared("allocateNativePetConstruction", bytes);
    if (raw === null) return null;
    const memory = nativeRuntimeMemoryFor(raw);
    const view = memory ? createNativeHeapRecordViews(memory, raw).record(0, bytes) : record(raw);
    const allocated = [];
    try {
      if (head) {
        view.field8 = view; view.field4 = view; view.field0 = { address: 0x5a76d0 };
      }
      for (const offset of offsets) {
        const key = n => `field${n.toString(16)}`;
        view[key(offset)] = null; view[key(offset + 4)] = 0; view[key(offset + 8)] = 0;
        const allocation = shared("allocateNativePetConstruction", 0);
        view[key(offset)] = allocation; allocated.push(offset);
      }
      if (head) view.field0 = { address: 0x5bf454 };
      return view;
    } catch (error) {
      // Only native C++ exceptions run allocation unwind; host contract failures
      // retain completed stores and allocations for inspection.
      if (Number.isInteger(error?.nativeCode)) {
        for (const offset of allocated.reverse()) {
          const key = `field${offset.toString(16)}`;
          if (head && (offset === 12 || offset === 24) && view[`field${(offset + 4).toString(16)}`] !== 0)
            call("destroyPetStartupInfoVectorElements", view, offset);
          const allocation = view[key];
          if (allocation !== null && allocation !== 0) {
            shared("freeNativePetConstruction", allocation); view[key] = null;
          }
        }
        if (head) {
          view.field0 = { address: 0x5a76d0 };
          if (view.field4 !== view) call("destroyPetStartupInfoHead", view);
        }
        shared("freeNativePetConstruction", raw);
      }
      throw error;
    }
  }
  function initialize(mode) {
    signed(mode);
    let captured = info(); captured.field8 = range(1, 3);
    info().fieldc = 10; info().field10 = 10; info().field14 = 1; info().field18 = 10;
    captured = info(); captured.field1c = range(30, 50);
    captured = info(); captured.field28 = range(80, 100);
    info().field20 = 101; info().field24 = 101;
    // These abstract tables have no successful46c body. Never substitute a no-op.
    if (world?.initializePetStartupBreedValues === undefined &&
        [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(state().field0?.address)) {
      fail("concrete breed virtual46c; abstract Pet/Cat/Dog reaches _purecall");
    }
    call("initializePetStartupBreedValues");
    if (world?.initializePetStartupTrickMemory !== undefined) call("initializePetStartupTrickMemory");
    else trickMemory();
    info().flag2c = 0;
    let stamp = signed(shared("nextUnixTime", null)); info().field30 = stamp;
    stamp = signed(shared("nextUnixTime", null)); info().field34 = stamp;
    info().field38 = 0;
    stamp = signed(shared("nextUnixTime", null)); info().field3c = stamp;
    info().field40 = 0; info().field44 = 0; info().field48 = 0;
    info().flag4 = 0; info().flag9c1 = 0; info().flag9c0 = 0;
    let value = construct(0x18, [0, 12], false); info().field5bb78 = value;
    value = construct(0x48, [12, 24, 36, 48, 60], true); info().field5bb7c = value;
    info().field5bb8c = 0; info().field5bb98 = 0;
    captured = info();
    const sex = world?.petStartupChance === undefined ? draw() % 100 < mode : call("petStartupChance", mode);
    captured.flag5bbb0 = Number(sex) & 255;
    info().flag5bbb1 = 0;
    if (!info().flag5bbb2) {
      if (info().field1414.field3234 !== 0) info().flag5bbb0 = 1;
      if (info().field1414.field3238 !== 0) info().flag5bbb0 = 0;
    }
    captured = info(); captured.field5bbcc = range(100000, 999999);
    info().field5bbd0 = 0; info().field5bbd4 = 0; info().flag5bbd8 = 0; info().field5bc00 = 0;
  }
  return { initialize, trickMemory, constructHistory: () => construct(0x18, [0, 12], false), constructRelationships: () => construct(0x48, [12, 24, 36, 48, 60], true) };
}
