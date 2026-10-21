import { resolveNativeStack } from "./native-stack-storage.js";

// Petz 5.exe: 8679424 bytes, SHA-256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// UnloadDownloadedScripts 47d800..47d903 (259 bytes, exclusive end):
// 2809c4a7fe9d5f94037d3d585e3a03ede3ca832c10bd71aac0f458c28073c854.
// PopScript residency branch 482a29..482b45 (284 bytes, exclusive end):
// 522a1c37f0ee3243b855379670c744c8b285f64cffb810ac39e1bd597042eea4.
// Pins: 47d83f=e83cb90900 (519180 RET 8); 47d85f=8b869c330000;
// 47d8b5=ff5208; 47d8b8=899f7c010000; 482a66=6683781a00;
// 482a91=3b877c010000; 482acb=7445; 482afc=e8ffacffff.
// Diagnostics 4098f0: c3 (1 byte), SHA-256:
// ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e.
//
// completeActionResidency starts AFTER flag3389!=0 && field32ec==0.
// The caller owns the actionDone prefix, partner notification and field3030=-1.
// execution holds native scalars and field3080 (actual Ballz object|null|0).
// Ballz.field17c and resolver results are stable string keys|null|0, not objects.
// stackReset.normalActions/specialActions hold {field1a:i16} records;
// special indices are action-100000. activeStack identifies stacks[key], whose
// field90/field98 are logical end/cursor. Counts remain in execution at base+4.
// Vector bases: 33a0 normalActions, 33ac specialActions, 33b8 baseActions,
// 33d4 downloadActionIndices, 33e0 downloadOffsets (all in stackReset).
//
// Synchronous, actor-first world hooks, required only when reached:
// resizeScriptWordVector(actor,base,count), getScriptStoragePointer(actor,base)
// -> array|null, zeroScriptWords(actor,array|null,count),
// clearScriptWordVector(actor,base), resizeScriptActionVector(actor,base,count),
// copyScriptActions(actor,destination|null,source|null,count),
// clearScriptVectorLength(actor,base),
// resolveFrameData(actor,resources,frame,false)->node key|null|0,
// destroyDownloadedFrameData(actor,key,1).
// Storage/destruction hooks perform real mutations. No request-only fallbacks.
const fail = name => { throw new Error(`Native action residency requires ${name}.`); };
const object = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
  return value;
};
const integer = (value, name, low = -2147483648, high = 2147483647) => {
  if (!Number.isInteger(value) || value < low || value > high) fail(name);
  return value;
};
const token = (value, name) => {
  if (value === null || value === 0) return null;
  if (typeof value !== "string" || value.length === 0) fail(name);
  return value;
};

export function createNativeActionResidency(actor, world) {
  const state = object(actor?.execution, "actor.execution");
  const read = name => integer(state[name], name);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(name);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const storage = base => {
    const result = call("getScriptStoragePointer", base);
    if (result !== null && !Array.isArray(result)) fail("script storage array or null");
    return result;
  };
  const resources = () => {
    const result = state.field3080;
    return result === null || result === 0 ? null : object(result, "field3080 Ballz");
  };
  const resolve = (resource, frame) =>
    token(call("resolveFrameData", object(resource, "field3080 Ballz"), frame, false), "resolved frame node");
  const pointsIntoDownload = field => {
    const resource = object(resources(), "field3080 Ballz");
    const frame = read(field);
    if (token(resource.field17c, "field17c") === null) return false;
    const node = resolve(resource, frame);
    // EDI is captured across the call; its field17c is not.
    return node === token(resource.field17c, "field17c");
  };

  function unloadDownloadedScripts() {
    state.flag3389 = 0;
    state.field338c = 0;
    state.field3394 = 0;
    call("resizeScriptWordVector", 0x33d4, 0);
    call("resizeScriptWordVector", 0x33e0, 0);
    // 519180 is RET 8, but its argument loads still occur before the reloads.
    read("field33d8");
    storage(0x33d4);
    const wordCount = read("field33d8");
    const words = storage(0x33d4);
    call("zeroScriptWords", words, wordCount);
    call("clearScriptWordVector", 0x33e0);
    state.field33f0 = 0;
    const bound = read("field339c");
    state.field3022 = 0;
    if (bound > 0) {
      call("resizeScriptActionVector", 0x33a0, read("field33bc"));
      const count = read("field33a4");
      const source = storage(0x33b8);
      const destination = storage(0x33a0);
      call("copyScriptActions", destination, source, count);
      call("clearScriptVectorLength", 0x33ac);
    }
    const resource = resources();
    if (resource === null) return;
    const downloaded = token(resource.field17c, "field17c");
    if (downloaded !== null) {
      call("destroyDownloadedFrameData", downloaded, 1);
      resource.field17c = 0;
    }
    const current = read("field3084");
    if (resolve(resources(), current) === null) state.field3084 = 0;
    const reference = read("field31b8");
    if (resolve(resources(), reference) === null) state.field31b8 = read("field3084");
  }

  function completeActionResidency() {
    const action = read("field3030");
    if (action < 0 || action >= read("field339c")) {
      state.flag3388 = 0;
      return;
    }
    const normal = action < read("field33a4");
    const reset = object(actor.stackReset, "actor.stackReset");
    const table = normal ? reset.normalActions : reset.specialActions;
    if (!Array.isArray(table)) fail("action table");
    const record = object(table[normal ? action : (action - 100000) | 0], "action record");
    if (integer(record.field1a, "action.field1a", -32768, 32767) !== 0
        || pointsIntoDownload("field3084") || pointsIntoDownload("field31b8")) {
      state.flag3388 = 0;
      return;
    }
    if (integer(state.flag3388, "flag3388 byte", 0, 255) === 0) {
      state.flag3388 = 1;
      return;
    }
    if (read("field2d64") !== 0) return;
    const live = object(actor.stackReset, "actor.stackReset");
    const key = token(live.activeStack, "activeStack");
    if (key === null) fail("active stack");
    const stack = object(resolveNativeStack(live, key), "active stack");
    const end = integer(stack.field90, "stack.field90");
    const cursor = integer(stack.field98, "stack.field98");
    if (cursor >= end) unloadDownloadedScripts();
    // Already-set flag3388 is deliberately neither cleared nor normalized.
  }
  return { completeActionResidency, unloadDownloadedScripts };
}
