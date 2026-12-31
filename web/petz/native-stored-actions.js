import { resolveNativeStack, nativeStackWords, nativePlaybackWords, readPlaybackWord, exposePlaybackWords } from "./native-stack-storage.js";
import { nativeScriptActionRecords } from "./native-script-action-storage.js";

import { createNativeScriptQueue } from "./native-script-queue.js";

// Only the built-in reader and its shared world router accept the playback
// request. Custom readers keep the two-argument call and return their own array.
const nativeReaders = new WeakSet();
export function registerNativeActionReader(reader) {
  nativeReaders.add(reader);
  return reader;
}

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Through final RET, excluding alignment:
// PushStoredAction 480860: 497 bytes,
// e924c379660508fc5fa1040cfca4205af41ceba12f75be8386feb7607aac0375.
// GetNumDialogElements 480820: 55 bytes,
// 3fccdac8fcb0cd94cad64650c76791a49ac85e4004f860b5aeeaf28c2e6ea06a.
// SupressNextAutoTransition 480a60: 8 bytes,
// bf8fca0f30a8cd53bf3e01bec2da249570def9a1e8753220c404c9bf92afef62.
// Pins: 4808a3=6683781a00; 480910=f77904; 480940=8d6c8d00;
// 48097e=e8adf9ffff; 480991=ff9190000000; 480997=8b8618340000;
// 4809ab=ff92a4000000; 4809c3=ff9190000000; 480a00=c6861530000000.
//
// action indexes stackReset.normalActions below execution.field33a4;
// otherwise it indexes specialActions[action-100000]. Records use signed
// DWORD field4 (variant count), field8 (entry state), fieldc (exit state),
// field1c (DWORD source offset), signed short field18 (dialog count) and
// field1a (zero=own source, nonzero=reference). Source pointer identities are
// execution.field33c4 and field3390. NULL own source returns -1 immediately.
//
// Required synchronous callbacks, retaining world as receiver:
// getPrimaryActionWords(actor, sourceBase) -> ORIGINAL mutable DWORD array.
// pushTransitionToNeutralPos(actor, entryState) -> ignored (including false).
// Optional synchronous virtual overrides, otherwise native queue helpers:
// queueStackWords(actor, words) -> ignored.
// pushPrimaryScript(actor, sourceWords, wordOffset, 0, destinationStack) -> ignored.
// The body destination is stackReset.stacks[stackReset.activeStack], reloaded
// AFTER actionStart. Overrides own their mutations; this module never allocates.
//
// Source and variant pointer are captured before transition; source resolution
// happens once. Prefix lengths walk variants, NOT body bounds. Body expansion
// reads the same array through END (including aliases rewritten by callbacks).
// baseFrame==-1 shares selectorValues/field2dc0 with native queue RAND operands.
// Signed remainder can be negative; only positive variants walk prefixes.
// flag is unused in the original, so is neither interpreted nor validated.
// Queue order: transition prefix, actionStart/action, body, align/actionDone.
// Exit records/state reload after tail queueing; unequal exit clears flag3015
// before another record reload writes field3028. Failures retain earlier writes.
//
// Default sequence-to-end/start additionally needs getStackRawFrame and
// releaseStackRawFrame, with the live execution.field3080 resource identity.
// Only reached fields are checked; no resource synthesis, storage replacement,
// rollback, playback, RNG generation, or asynchronous callbacks.
export function createNativeStoredActions(actor, world) {
  const fail = text => { throw new Error(`Native stored actions requires ${text}.`); };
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
  const data = () => record(actor.stackReset, "actor.stackReset");
  const read = name => integer(state[name], name);
  const pointer = name => {
    const value = state[name];
    return value === null || (value && typeof value === "object") ? value : integer(value, name);
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const callback = world[name];
    if (name === "getPrimaryActionWords" && nativeReaders.has(callback)) args.push(nativePlaybackWords);
    const result = Reflect.apply(callback, world, [actor, ...args]);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const actionRecord = action => {
    const ordinary = action < read("field33a4"), records = data();
    const table = array(nativeScriptActionRecords(ordinary ? records.normalActions : records.specialActions), "action table");
    const index = ordinary ? action : (action - 100000) | 0;
    integer(index, "action table index", 0, table.length - 1);
    return record(table[index], "action record");
  };
  const selectedStack = () => {
    const records = data(), id = records.activeStack;
    if (id === null || id === undefined) fail("allocated activeStack");
    return record(resolveNativeStack(records, id), "active stack record");
  };
  const queue = createNativeScriptQueue(actor, {
    getStackQueueResources: () => state.field3080,
    getStackRawFrame: (_, resources, frame) => call("getStackRawFrame", resources, frame),
    releaseStackRawFrame: (_, resources, frame) => call("releaseStackRawFrame", resources, frame),
  });
  const enqueue = words => {
    if (world?.queueStackWords !== undefined) call("queueStackWords", words);
    else queue.queueStackWords(words);
  };
  function pushStoredAction(action, baseFrame, flag) {
    const own = pointer("field33c4");
    if (own === 0 || own === null) return -1;
    integer(action, "action");
    const reference = integer(actionRecord(action).field1a, "action.field1a", -32768, 32767);
    const source = reference === 0 ? own : pointer("field3390");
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
    const variant = (baseFrame % count) | 0;
    let offset = (integer(actionRecord(action).field1c, "action.field1c") >>> 0) % 0x40000000;
    const words = array(call("getPrimaryActionWords", source), "source DWORD array");
    for (let i = 0; i < variant; i++) {
      if (i >= 4096) fail("bounded variant walk (4096)");
      integer(offset, "variant prefix index", 0, words.length - 1);
      offset = ((offset + integer(readPlaybackWord(words, offset), "variant prefix")) >>> 0) % 0x40000000;
    }
    call("pushTransitionToNeutralPos", integer(actionRecord(action).field8, "action.field8"));
    enqueue([0x40000002, action, 0x40000063]);
    const stack = selectedStack();
    offset = (offset + 1) % 0x40000000;
    if (world?.pushPrimaryScript !== undefined) call("pushPrimaryScript", exposePlaybackWords(words), offset, 0, stack);
    else queue.pushScript(words, 0, stack, offset);
    enqueue([0x40000003, 0x40000001, 0x40000063]);
    if (integer(actionRecord(action).fieldc, "action.fieldc") !== read("field301e")) {
      state.flag3015 = 0;
      state.field3028 = integer(actionRecord(action).fieldc, "action.fieldc");
    }
    return variant;
  }
  function getNumDialogElements(action) {
    return integer(actionRecord(integer(action, "action")).field18, "action.field18", -32768, 32767);
  }
  function suppressNextAutoTransition() {
    state.flag3015 = 1;
  }
  return { pushStoredAction, getNumDialogElements, suppressNextAutoTransition };
}
