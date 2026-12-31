import {nativeScriptActionRecords} from './native-script-action-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import { resolveNativeStack, nativeStackWords, nativePlaybackWords, readPlaybackWord, exposePlaybackWords } from "./native-stack-storage.js";

import { createNativeScriptQueue } from "./native-script-queue.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Inclusive final RET, excluding alignment:
// PushLayeredAction 480690: 392 bytes,
// 83b5dca0c2470dc49c2d8aaaf4a68e49e1aecebbc31df7676f460d3869ff88a6.
// ResetLayeredAction 480650: 61 bytes,
// cbe16e56fbe9e8178c97a5b5c8cd712205435724892de3b1600070506fb16d7a.
// ResetAllLayeredActions 480620: 41 bytes,
// 2ccef7f088e13daf052656b35113c83709132b53bd3ddc977713c4d315c59701.
// Pins: 4806ec=6683781a00; 480761=f77f04; 480795=8d3c87;
// 4807ca=ff9290000000; 4807f5=ff92a4000000; 480682=889c08b82d0000;
// 480635=ff90b4000000; 48063b=8b86542d0000.
//
// Native signature is (action, baseFrame, repeats, slot, extra). baseFrame
// selects a SCRIPT VARIANT, not an animation frame: signed remainder by field4.
// Actions are stackReset.normalActions/specialActions records with signed
// field4 (variant count), signed short field1a (zero=own, nonzero=reference),
// field1c (DWORD offset into source). Special indices subtract 100000.
// execution.field33a4 is the normal count; field33c4/field3390 are explicit
// source pointer identities (signed address or object; 0/null means NULL).
//
// getLayeredActionWords(actor, sourceBase) -> actual mutable DWORD array.
// Records are length-prefixed; walk field1c by each prefix, then skip ONE
// prefix and PushScript through END. Prefix is NOT a copy length. No copied
// scripts, fabricated action lookup, allocation, frame counts or RNG draws.
// Variant selection consumes stackReset.selectorValues[field2dc0] only when
// baseFrame==-1, wrapping at 150. Queue range RAND uses that SAME selector.
//
// Native secondary IDs are stackReset.secondaryStacks[i] into .stacks.
// Existing queues use words (physical capacity), field90 and field98;
// all other stack metadata is preserved. Raw slot scalars are field<base+4*i>:
// 2d68 reference, 2d7c action, 2d90 repeats. Reset also writes 326c and clears
// its packed byte in field2db8 (slots0..3) or flag2dbc (slot4).
// 2da4 and 3280 are untouched. field2d54 is reloaded by ResetAll each time.
//
// Optional synchronous virtual overrides (otherwise actual native helpers):
// queueStackWords(actor, words) -> ignored; v90, selected secondary is active.
// pushLayeredScript(actor, sourceWords, wordOffset, 0, stack) -> ignored; vA4.
// resetLayeredAction(actor, slot) -> ignored; vB4 from ResetAll only.
// These overrides own their mutations, including any allocation they implement.
// The three bodies themselves never allocate missing stacks.
//
// Default PushScript's sequence-to-end/start branches additionally require:
// getStackRawFrame(actor, resources, frame) -> {fieldc: unsigned short flags},
// releaseStackRawFrame(actor, resources, frame) -> ignored.
// resources is the actual execution.field3080 Ballz object, captured before
// lookup and retained through release; never stackReset.resources. Flags are
// captured before release. Other scripts do not require resources/callbacks.
// All callbacks retain world as receiver, reject promises, validate only
// reached data and preserve completed writes on errors (no rollback/finally).
export function createNativeLayeredActions(actor, world) {
  const fail = text => { throw new Error(`Native layered actions requires ${text}.`); };
  const integer = (value, name, low = -2147483648, high = 2147483647) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`${name} in ${low}..${high}`);
    return value;
  };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const array = (value, name) => {
    if (!Array.isArray(value)) fail(name);
    return value;
  };
  const state = record(actor?.execution, "actor.execution");
  const read = name => integer(state[name], name);
  const data = () => record(actor.stackReset, "actor.stackReset");
  const slotIndex = slot => integer(slot, "backed slot", 0, 4);
  const field = (base, slot) => `field${(base + 4 * slotIndex(slot)).toString(16)}`;
  const pointer = name => {
    const value = state[name];
    return value === null || (value && typeof value === "object")
      ? value : integer(value, name);
  };
  const call = (name, ...args) => {
    if(world?.[name]===undefined&&name==="getLayeredActionWords"&&nativeRuntimeMemoryFor(args[0]))return nativePlaybackWords(args[0]);
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const secondaryId = slot => array(data().secondaryStacks, "secondaryStacks")[slotIndex(slot)];
  const secondary = slot => {
    const id = secondaryId(slot);
    if (id === undefined || id === null) fail("allocated secondary stack");
    return record(resolveNativeStack(data(), id), "secondary stack record");
  };
  const actionRecord = index => {
    const ordinary = index < read("field33a4");
    const records = data();
    const table = array(nativeScriptActionRecords(ordinary ? records.normalActions : records.specialActions), "action table");
    const offset = ordinary ? index : (index - 100000) | 0;
    integer(offset, "action table index", 0, table.length - 1);
    return record(table[offset], "action record");
  };
  // Project only the legacy queue helper's resource access. All other reads
  // remain live, and callbacks always receive the original actor identity.
  const queue = createNativeScriptQueue({
    execution: state,
    get stackReset() {
      return new Proxy(data(), {
        get: (target, key) => key === "resources" ? state.field3080 : Reflect.get(target, key),
      });
    },
  }, {
    getStackRawFrame: (_, resource, frame) => call("getStackRawFrame", resource, frame),
    releaseStackRawFrame: (_, resource, frame) => call("releaseStackRawFrame", resource, frame),
  });
  function pushLayeredAction(action, baseFrame, repeats, slot, extra) {
    const enabled = pointer("field33c4");
    if (enabled === null || enabled === 0) return;
    if (integer(repeats, "repeats") === 0) return;
    state[field(0x2d90, slot)] = repeats;
    state[field(0x2d7c, slot)] = integer(action, "action");
    const reference = integer(actionRecord(action).field1a, "action.field1a", -32768, 32767);
    const source = pointer(reference === 0 ? "field33c4" : "field3390");
    integer(baseFrame, "baseFrame");
    if (baseFrame === -1) {
      let cursor = read("field2dc0");
      if (cursor >= 150) state.field2dc0 = cursor = 0;
      const selectors = array(nativeStackWords(data().selectorValues), "selectorValues");
      integer(cursor, "selector index", 0, selectors.length - 1);
      baseFrame = integer(selectors[cursor], "selector word");
      state.field2dc0 = (cursor + 1) | 0;
    }
    const count = integer(actionRecord(action).field4, "action.field4");
    if (count === 0 || (baseFrame === -2147483648 && count === -1)) fail("nonfaulting signed division");
    const variant = baseFrame % count;
    let offset = (integer(actionRecord(action).field1c, "action.field1c") >>> 0) % 0x40000000;
    const words = array(call("getLayeredActionWords", source), "source DWORD array");
    for (let i = 0; i < variant; i++) {
      if (i >= 4096) fail("bounded variant walk (4096)");
      integer(offset, "variant prefix index", 0, words.length - 1);
      offset = ((offset + integer(readPlaybackWord(words, offset), "variant prefix")) >>> 0) % 0x40000000;
    }
    const primary = data().activeStack, depth = read("field2d64");
    const selected = secondaryId(slot);
    const prefix = [0x4000003e, integer(extra, "extra"), slot, 0x40000063];
    offset = (offset + 1) % 0x40000000;
    const cursor = state.field2dc0;
    const push = () => {
      data().activeStack = selected;
      if (world?.queueStackWords !== undefined) call("queueStackWords", prefix);
      else queue.queueStackWords(prefix);
      data().activeStack = primary;
      state.field2d64 = depth;
      const stack = secondary(slot);
      if (world?.pushLayeredScript !== undefined) call("pushLayeredScript", exposePlaybackWords(words), offset, 0, stack);
      else queue.pushScript(words, 0, stack, offset);
    };
    // Bug fix: PushScript 481020 has no capacity check, so a layer pushed every
    // update (Plan 64 retrying BlendDock on an adjective-8 = 100 target) writes
    // past its 5,000-word calloc buffer. A full layer is reset as by
    // ResetLayeredAction 480650 and this action is queued again on its own.
    try { push(); } catch (error) {
      let full = false;
      try { const stack = secondary(slot); full = stack.field90 >= stack.words.length; } catch {}
      if (!full) throw error;
      data().activeStack = primary;
      state.field2d64 = depth;
      state.field2dc0 = cursor;
      resetLayeredAction(slot);
      state[field(0x2d90, slot)] = repeats;
      push();
    }
    const referenceField = field(0x2d68, slot);
    if (read(referenceField) < 0) state[referenceField] = 0;
  }

  function resetLayeredAction(slot) {
    const stack = secondary(slot);
    stack.field98 = 0;
    stack.field90 = 0;
    state[field(0x2d68, slot)] = -1;
    state[field(0x326c, slot)] = -1;
    state[field(0x2d90, slot)] = 0;
    if (slot === 4) state.flag2dbc = 0;
    else state.field2db8 = read("field2db8") & ~(255 << (slot * 8));
  }

  function resetAllLayeredActions() {
    for (let slot = 0; slot < read("field2d54"); slot++) {
      slotIndex(slot);
      if (world?.resetLayeredAction !== undefined) call("resetLayeredAction", slot);
      else resetLayeredAction(slot);
    }
  }
  return { pushLayeredAction, resetLayeredAction, resetAllLayeredActions };
}
