import { nativeScriptActionRecords } from "./native-script-action-storage.js";
import { nativeStackWords, nativeStackWordsSpan } from "./native-stack-storage.js";
import { nativeRuntimeMemoryFor, nativeRuntimeSpan } from "../shared/native-runtime-memory.js";

// Original Petz 5.exe SHA-256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Bodies include final RET, exclude alignment; verified with PeFile/capstone:
// 0047f810, 2848 bytes: e3211cf7fe899e8d72057031e0c5b79b9bf1a754f231e73ac48c749e7ea72e57
// 00480330,  261 bytes: dfc1999a8df78ec3ea1e3f5f7e7cdc7c6f7511a2e31a9e50da91fb9b866f045d
// 00480440,   65 bytes: ab910af10d827e50880cf2dab6e131a6c64eebfb4086994e857f2ca37cd26b78
// 00481f00,   95 bytes: 5db57c0b07440439cf6806871c428ef3a82efda5b8000e70079821b594c3119e
// Pins: 0047f852=8b8622300000; 0047f90e=8b540808; 0047fbe8=8b530c;
// 00480151=32c0; 00480319=894a10; 0048040d=ff92ac000000; 004098f0=c3.
//
// execution holds raw DWORDs field3016/3022 (candidate counts), field3028
// (queued neutral), field301e/301a (preserve/default sentinels), field33a4
// (action cutoff), field33ec/33f0 (graph dimensions), and BYTE flag3015.
// stackReset.normalActions/specialActions are +33a0/+33ac records {field8,fieldc}.
// stackReset.neutralGraph = {normalWords, normalToSpecialWords, specialWords}
// records the physical DWORD arrays at +33c8/+33d4/+33e0. These are observations,
// not a graph inferred from action metadata. Normal->normal has stride field33ec;
// normal->special has stride field33f0 and column to-20000; special rows use
// stride field33ec+field33f0, with normal columns then special columns.
// Only reached cells/fields are checked; no graph copy, topology validation or RNG.
// Required when reached: synchronous world.virtualPushStoredAction(actor,id,-1,0).
// It owns stack/state mutation and is looked up again for every push. Wire the
// actual stored-action loader, not pushTransitionToAction itself.
// 004098f0 is RET in this binary: four/five-hop diagnostic successes are valid.
// BuildTransition's exhausted search returns false; the neutral wrapper instead
// runs five no-op diagnostics, then returns true without queueing any action.
// Minimal serializable fixture (pushTransitionToNeutralPos(1) queues [1,-1,0]):
// {execution:{field3016:2,field3022:0,field3028:0,field301e:-2,field301a:-3,
//   flag3015:0,field33a4:2,field33ec:2,field33f0:0},
//  stackReset:{normalActions:[{field8:-101,fieldc:-102},{field8:0,fieldc:1}],
//   specialActions:[],neutralGraph:{normalWords:[0,1,0,0],
//   normalToSpecialWords:[],specialWords:[]}}}
export function createNativeActionTransitions(actor, world) {
  if (!actor?.execution || typeof actor.execution !== "object") {
    throw new Error("Native action transitions require actor.execution.");
  }
  const state = actor.execution;
  // An actor's heap never changes, so it is looked up once, not per cell.
  let runtime, graphSpan;
  const graph = (name, field) => (runtime ??= nativeRuntimeMemoryFor(actor) !== null)
    ? state[field] : actor.stackReset?.neutralGraph?.[name];
  const fail = message => { throw new Error(`Native action transitions ${message}.`); };
  const integer = (value, name, low = -2147483648, high = 2147483647) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`require signed ${name}`);
    return value;
  };
  const read = name => integer(state[name], name);
  const words = (value, name) => {
    if (!Array.isArray(value)) fail(`require ${name} physical words`);
    return value;
  };
  const cell = (table, index, name) => {
    if (runtime) {
      // One transition can touch just one edge of a large matrix. Read the
      // live DWORD without installing an Array accessor for every edge.
      if (table instanceof Uint8Array) {
        if (graphSpan?.bytes !== table) graphSpan = table.buffer.resizable ? null : nativeRuntimeSpan(table);
        if (graphSpan?.bytes === table && graphSpan.direct() && !graphSpan.life.freed &&
            !(table.byteOffset % 4 || table.byteLength % 4) && index >= 0 && index < table.byteLength / 4) {
          return graphSpan.data.getInt32(index * 4, true);
        }
      }
      table = nativeStackWords(table);
    }
    words(table, name);
    if (index < 0 || index >= table.length) fail(`exceed ${name} physical bounds`);
    // integer(), with the cell's name built only for its failure message. A
    // runtime word view's cell is read as its accessor would read it.
    const span = nativeStackWordsSpan(table);
    let value;
    if (span !== null && span.direct()) { span.access(); value = span.data.getInt32(index * 4, true); } else value = table[index];
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(`require signed ${name}[${index}]`);
    return value;
  };
  // 00481f00 returns a cell address; callers dereference it immediately. The
  // fifth-hop inlined comparison retains its first +33ec load for both lookups.
  const edge = (from, to, count = read("field33ec")) => {
    let table, index;
    if (from < count) {
      if (to < count) {
        table = graph("normalWords", "field33c8");
        index = (Math.imul(count, from) + to) | 0;
      } else {
        const extra = read("field33f0");
        table = graph("normalToSpecialWords", "field33d4");
        index = (Math.imul(extra, from) + to - 20000) | 0;
      }
    } else {
      const column = to < count ? to : (to + count - 20000) | 0;
      const stride = (read("field33f0") + count) | 0;
      table = graph("specialWords", "field33e0");
      index = (Math.imul(stride, (from - 20000) | 0) + column) | 0;
    }
    return cell(table, (index << 2) >> 2, "neutral graph");
  };
  // Capture the table pointer, but do not dereference an action record before
  // the next graph lookup: callbacks/getters may replace the table meanwhile.
  const actionPointer = id => {
    const normal = id < read("field33a4");
    const table = nativeScriptActionRecords(normal ? actor.stackReset?.normalActions : actor.stackReset?.specialActions);
    return { table, index: ((normal ? id : (id - 100000) | 0) << 5) >> 5 };
  };
  const actionField = (pointer, field) => {
    const { table, index } = pointer;
    if (!Array.isArray(table) || index < 0 || index >= table.length) {
      fail("exceed action table physical bounds");
    }
    return integer(table[index]?.[field], `action.${field}`);
  };
  const compatible = (a, b, c, leftFirst = false, inline = false) => {
    const count = inline ? read("field33ec") : undefined;
    const left = actionPointer(edge(a, b, count));
    const right = actionPointer(edge(b, c, count));
    if (leftFirst) {
      const end = actionField(left, "fieldc");
      return end === actionField(right, "field8");
    }
    const start = actionField(right, "field8");
    return actionField(left, "fieldc") === start;
  };
  function buildTransition(outputFiveWords, from, to) {
    integer(from, "from"); integer(to, "to");
    words(outputFiveWords, "five-output buffer");
    if (outputFiveWords.length !== 5) fail("require a five-output buffer");
    const store = (index, value) => {
      if (index >= 5 || index >= outputFiveWords.length) fail("exceed five-output physical bounds");
      outputFiveWords[index] = value;
    };
    const output = path => {
      for (let i = 0; i + 1 < path.length; i++) store(i, edge(path[i], path[i + 1]));
      return true;
    };
    if (edge(from, to) !== 0) {
      store(0, edge(from, to));
      return true;
    }
    // Native loads +3022 before +3016, retaining both across every search pass.
    const extra = read("field3022"), count = read("field3016");
    const limit = extra > 0 ? (extra + 20000) | 0 : count;
    const next = value => {
      value = (value + 1) | 0;
      return value === count ? 20000 : value;
    };
    for (let a = 0; a < limit; a = next(a)) {
      if (edge(from, a) !== 0 && edge(a, to) !== 0 && compatible(from, a, to)) {
        return output([from, a, to]);
      }
    }
    for (let a = 0; a < limit; a = next(a)) {
      if (edge(from, a) === 0) continue;
      for (let b = 0; b < limit; b = next(b)) {
        // There is deliberately no zero test for the middle edge.
        if (edge(b, to) !== 0 && compatible(from, a, b) && compatible(a, b, to)) {
          return output([from, a, b, to]);
        }
      }
    }
    for (let a = 0; a < limit; a = next(a)) {
      if (edge(from, a) === 0) continue;
      for (let c = 0; c < limit; c = next(c)) {
        if (edge(c, to) === 0) continue;
        for (let b = 0; b < limit; b = next(b)) {
          if (edge(a, b) !== 0 && compatible(from, a, b, true) &&
              compatible(a, b, c, true) && compatible(b, c, to)) {
            return output([from, a, b, c, to]);
          }
        }
      }
    }
    for (let a = 0; a < limit; a = next(a)) {
      if (edge(from, a) === 0) continue;
      for (let d = 0; d < limit; d = next(d)) {
        if (edge(d, to) === 0) continue;
        for (let b = 0; b < limit; b = next(b)) {
          if (edge(a, b) === 0) continue;
          for (let c = 0; c < limit; c = next(c)) {
            if (edge(b, c) !== 0 && compatible(from, a, b) &&
                compatible(a, b, c, true) && compatible(b, c, d, true) &&
                compatible(c, d, to, true, true)) {
              return output([from, a, b, c, d, to]);
            }
          }
        }
      }
    }
    return false;
  }
  function pushTransitionToNeutralPos(target) {
    integer(target, "target");
    const current = read("field3028");
    if (target === current) return false;
    if (integer(state.flag3015, "flag3015", 0, 255) !== 0) return false;
    const preserve = read("field301e");
    if (target === preserve || current === preserve) return false;
    const neutral = read("field301a");
    if (target === neutral || current === neutral) {
      state.field3028 = neutral;
      return false;
    }
    const output = [-1, -1, -1, -1, -1];
    if (!buildTransition(output, current, target)) {
      // 4803b3..4803ef: five calls to4098f0 (RET), including this live read.
      // Continue through the same output loop; all five words remain -1.
      read("field3028");
    }
    for (let i = 0; i < 5; i++) {
      const id = output[i];
      if (id < 0) return true;
      const push = world?.virtualPushStoredAction;
      if (typeof push !== "function") fail("require virtualPushStoredAction");
      const result = push.call(world, actor, id, -1, 0);
      if (result && typeof result.then === "function") fail("require synchronous virtualPushStoredAction");
    }
    return true;
  }
  function pushTransitionToAction(action) {
    integer(action, "action");
    return pushTransitionToNeutralPos(actionField(actionPointer(action), "field8"));
  }
  return { buildTransition, pushTransitionToNeutralPos, pushTransitionToAction };
}
