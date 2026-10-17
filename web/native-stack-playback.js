import { normalizePetzAngle } from "./motion.js";

// Original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// PopScript body [004826c0,0048535e), 11422 bytes through RET, no jump tables:
// 9565982bc4b1abcd1211e827453e88bd9616b539bd885b751cf866b334eb5e61.
// Verified code spans [start,end), NOT claims of whole-function implementation:
// 48272f..4827d4 81063baa4e33f1047dfe9344b04b587b04423325c7512fbe56117acab9f0f3a4
// 482955..482b27 3fdd1ce8627cc996595584480fbc86c62c0bf08064b6d098c9928ce12775f4f3
// 483849..483855 4cab3914ed31c3e588383f23d95f250a774f1a327b41ae8f77851d340c92804f
// 483c8a..483cdc 103bd753269ccf8c85cede3f10f7a8f4bfb2dea7aec3a41e0c575549226f113f
// 4848a1..484905 16b7ee907622900efc124b9087306ae4088347b7869244a606e308298a09d1c1
// 48492f..4849e4 81e3d60ed9e8f48268b28a66b4e5def450c1eb3f40da1b98a5672e4b56f0b8bd
// 484a80..484a86 97b27e042ad901e8d8fada834ee9c242a6e2f215da1d77655ed3dbbc5720bdec
// Pins: 482790=e82baf0000 (RAND); 483ccd=c6403401 (requested Fudger byte);
// 483849=c686602d000001 (alignment pending);
// 4849d9=ff9220010000 (save reference); 484a80=899eb8310000 (frame yield).
//
// This is deliberately a COMMAND CORE, not PopScript/PopScriptLight or a tick.
// Caller enters at 0048272f AFTER PopScript's prefix (draw rect snapshot,
// conditional vtable+120(1), flag2d49=0, field3068=field306c=0).
// Return means "continue at 00484a86", NOT native RET or completed playback.
// That suffix increments field2f94, copies field304c to field3258, conditionally
// copies field302c to field3028, runs secondary stacks, frame/Fudger/geometry/
// physics callbacks and may queue alignment. None of it is executed here.
// PopScriptLight has no primary queue fetch: it is not a substitute wrapper.
//
// Uses native-stack-reset/script-queue's actor.execution and actor.stackReset.
// No copies, pre-scans, or end sentinels: field90 is logical end, field98 is
// the native DWORD cursor; END (0x40000063) is a no-op when reached here.
// field2db8 is the existing packed signed DWORD of FOUR layer-enable bytes;
// flag2dbc is byte FIVE. Do not create a second, divergent layer flag array.
// stackReset.requestedFudgers is exactly 59 native +2c48 pointer identities:
// null or keys into actor.fudgers; each reached Fudger uses unsigned byte field34.
//
// Required only when reached, world callbacks are synchronous, actor first:
// resolveStackRand(actor, stack) -> signed word; owns cursor, including opcode.
// restoreStackPlayback(actor) -> void; vtable+12c owns active stack/depth restore.
// updateRequestedFudgerList(actor, type) -> void; owns +2c48 pointer selection.
// getStackPlaybackOtherPet(actor) -> null | other actor (execution.field1d8).
// notifyStackPlaybackOtherPet(actor, other) -> void; other's vtable+a0(actor).
// Alignment callbacks receive caller-owned opaque context (e.g. draw rect):
// moveStackPlaybackRect(actor, context): native XBallz::MoveFrameRect BEFORE
// the new field31b8 write, current +31b8 against reference +3084.
// checkStackPlaybackAlignment(actor, frame, referenceFrame) -> signed delta.
// getStackPlaybackGlueBall(actor, -1) -> signed ball.
// moveStackPlaybackRectBall(actor, resources, context, ball): same state pair;
// resources is captured BEFORE GetGlueBall, as in native EBX.
// Optional getStackPlaybackResources(actor) -> Ballz receiver overrides the
// legacy stackReset.resources bundle, without changing standalone behavior.
// saveStackPlaybackReference(actor, 0): vtable+120, including reference writes.
// These are external geometry calls, not fake download/render/animation.
// texture-body's stepNativePrimaryCommands pre-validates/copies whole queues and
// cannot preserve these raw mutations; only its compatible angle math is reused.
export const NATIVE_STACK_COMMAND_SCOPE = Object.freeze({
  entry: 0x48272f,
  continuation: 0x484a86,
  opcodes: Object.freeze([0x40000000, 0x40000001, 0x40000003, 0x40000006,
    0x4000000b, 0x40000020, 0x40000032, 0x40000063]),
  rand: 0x4000002f,
  instructionLimit: 4096,
  actionDone: "No downloaded-action residency branch (flag3389 != 0 && field32ec == 0).",
});

export function createNativeStackCommandStep(actor, world) {
  const fail = message => { throw new Error(`Native stack command step ${message}.`); };
  const integer = (value, name, low = -2147483648, high = 2147483647) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name} in ${low}..${high}`);
    return value;
  };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const state = record(actor?.execution, "actor.execution");
  const read = name => integer(state[name], name);
  const byte = name => integer(state[name], name, 0, 255);
  const data = () => record(actor.stackReset, "actor.stackReset");
  const active = () => {
    const records = data(), id = records.activeStack;
    if (id === null || id === undefined) fail("requires allocated activeStack");
    return record(records.stacks?.[id], "active stack");
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const operand = () => {
    const stack = active(), cursor = integer(stack.field98, "stack.field98");
    const words = stack.words;
    if (!Array.isArray(words)) fail("requires stack.words");
    integer(cursor, "backing word index", 0, words.length - 1);
    const word = integer(words[cursor], "stack word");
    if (word === 0x4000002f) return integer(call("resolveStackRand", stack), "resolved word");
    stack.field98 = (cursor + 1) | 0;
    return word;
  };
  const action = () => {
    const index = read("field3030"), ordinary = index < read("field33a4");
    return record((ordinary ? data().normalActions : data().specialActions)?.[
      ordinary ? index : (index - 100000) | 0], "action record");
  };
  const clearLayer = index => {
    integer(index, "layer byte index", 0, 4);
    if (index === 4) state.flag2dbc = 0;
    else state.field2db8 = read("field2db8") & ~(255 << (index * 8));
  };

  function stepCommands(context = null) {
    let operations = 0;
    for (;;) {
      if (++operations > NATIVE_STACK_COMMAND_SCOPE.instructionLimit) fail("exceeded bounded progress (4096)");
      const stack = active();
      if (integer(stack.field98, "stack.field98") >= integer(stack.field90, "stack.field90")) {
        if (read("field2d64") === 0) {
          return { kind: "empty", frame: null, continuation: 0x484a86 };
        }
        call("restoreStackPlayback");
        continue;
      }
      const cursor = stack.field98, opcode = operand();
      if (opcode < 0x40000000) {
        if (byte("flag2d60") === 0) {
          state.field31b8 = opcode;
          return { kind: "frame", frame: opcode, continuation: 0x484a86 };
        }
        state.flag2d60 = 0;
        call("moveStackPlaybackRect", context);
        state.field31b8 = opcode;
        const difference = integer(call("checkStackPlaybackAlignment", opcode, read("field3084")), "alignment delta");
        if (difference > 6 || difference < -6) {
          state.field31f8 = normalizePetzAngle((read("field31f8") + difference) | 0);
        }
        // look-at-user's call-local pending flag stays zero in this supported set.
        const resources = typeof world?.getStackPlaybackResources === "function"
          ? call("getStackPlaybackResources") : data().resources;
        const ball = integer(call("getStackPlaybackGlueBall", -1), "glue ball");
        call("moveStackPlaybackRectBall", resources, context, ball);
        call("saveStackPlaybackReference", 0);
        continue; // An alignment frame does NOT yield.
      }
      switch (opcode) {
        case 0x40000000:
        case 0x40000006:
        case 0x40000020:
        case 0x40000063:
          break;
        case 0x40000001: {
          if (read("field3030") >= 0) {
            if (integer(action().fieldc, "action.fieldc") !== read("field301e")) {
              state.field302c = integer(action().fieldc, "action.fieldc");
            }
            if (read("field2d64") === 0) {
              state.field1d8 = 0;
              const other = call("getStackPlaybackOtherPet");
              if (other !== null) {
                if (integer(record(other?.execution, "other.execution").field1d8, "other.field1d8") === 2) {
                  call("notifyStackPlaybackOtherPet", other);
                }
              }
            }
          }
          state.flag3014 = 1;
          state.flag214 = 1;
          state.field304c = -2;
          if (byte("flag3389") !== 0 && read("field32ec") === 0) {
            fail(`unsupported actionDone residency branch at 0x00482a29 (word ${cursor})`);
          }
          state.field3030 = -1;
          break;
        }
        case 0x40000003:
          state.flag2d60 = 1;
          break;
        case 0x4000000b:
          call("updateRequestedFudgerList", operand());
          for (let index = 0; index < 59; index++) {
            const pointers = data().requestedFudgers;
            if (!Array.isArray(pointers)) fail("requires stackReset.requestedFudgers");
            const id = pointers[index];
            if (id === undefined) fail(`requires requestedFudgers[${index}]`);
            if (id !== null) record(actor.fudgers?.[id], `fudger ${id}`).field34 = 1;
          }
          break;
        case 0x40000032: {
          const layer = operand();
          if (layer === -1) {
            for (let index = 0; index < read("field2d54"); index++) clearLayer(index);
          } else clearLayer(layer);
          break;
        }
        default:
          fail(`unsupported reached opcode 0x${opcode.toString(16).padStart(8, "0")} at word ${cursor}; cursor already consumed`);
      }
    }
  }
  return { stepCommands };
}
