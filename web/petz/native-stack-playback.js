import {createNativeSpatialCommands,NATIVE_SPATIAL_OPCODES} from './native-spatial-commands.js';
import {createNativeGazeCommands,NATIVE_GAZE_OPCODES} from './native-gaze-commands.js';
import {createNativeStackEffects} from './native-stack-effects.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {createNativeScriptCallbacks} from './native-script-callbacks.js';
import {createNativeStackBlocks,NATIVE_STACK_BLOCK_OPCODES} from './native-stack-blocks.js';
import {createNativeStackControllerCommands,NATIVE_STACK_CONTROLLER_OPCODES} from './native-stack-controller-commands.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePlaybackContext} from './native-playback-context.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeDownloadedScripts} from './native-downloaded-scripts.js';
import {createNativeDialogCoordination} from './native-dialog-coordination.js';
import { resolveNativeStack } from "./native-stack-storage.js";
import { nativeScriptActionRecords, nativeScriptActionWord } from "./native-script-action-storage.js";

import { normalizePetzAngle } from "./motion.js";
import { randomSample } from "./goal-selection.js";
import { createNativeFudgerControls } from "./native-fudger-controls.js";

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
// resolveStackPlaybackSprite(actor, selector): optional captured +118 override;
// default selector uses the real shared registry. Opcode61 owns reference3368.
// saveStackPlaybackReference(actor, 0): vtable+120, including reference writes.
// These are external geometry calls, not fake download/render/animation.
// texture-body's stepNativePrimaryCommands pre-validates/copies whole queues and
// cannot preserve these raw mutations; only its compatible angle math is reused.
// Optional world.enableExtendedCommands enables request/event/layer producers:
// 484660..484701 (04) fa3656a367987422684b5caf938f776560b4528e858426c7f5bbebb459c0b2ec
// 484701..484720 (05) b337e4effcd8b88741cbb7045d25353a384aaddf2c2f990350aa0ca328414bdc
// 4847f7..48483d (09) 5207ec4128856ec3f0c393d457b59b7e6f5627ec7da50cc8ec1c3c86e852c21d
// 48483d..4848a1 (5d) da11c44e91cb737ae43bcd8e21d1eba27f89c84bdbbf2dc7e2cde0a3d1db0cc1
// 483f21..483f39 (62) 0c006ee85e458d5b3a374d16cbd961eeccf08273ab0d96598ac133193c3a774e
// executeStackControllerCommand(actor, opcode, operand) and
// handleStackSoundVerb(actor, opcode, activeStack) return booleans; unknown
// commands still fail explicitly. Without opt-in the original core is unchanged.
// enableActionScheduling additionally dispatches 11/12/54..5a through
// executeStackBlock(actor, opcode, operand, context), and 2a..2d through
// pushLayeredStackAction(actor, action, baseFrame, repeats, slot, extra).
// Conditional producers call evaluateStackCondition(actor, type, 0) only after
// reading every argument. 13/14 publish GetGlueBall to context.glueBall.
// Primary 3e updates an active slot directly; native diagnostic branches throw.
// enablePrimaryActions adds actionStart02, null21..26 and
// executePrimaryActionCommand(actor, opcode, operand, context) delegation.
// Action entry [4827d4,482955), 385 bytes:
// a4e94138ba160032c62235213a5d6fccc27f3b5ee6add359493aa81893c53371.
// The dialog role is signed16; role2 draws shared RNG only for peer state5.
// enableGazeDialog delegates gaze/dialog opcodes and permits the same-call
// lookAtUser correction after an alignment frame changes field31f8.
export const NATIVE_STACK_COMMAND_SCOPE = Object.freeze({
  entry: 0x48272f,
  continuation: 0x484a86,
  opcodes: Object.freeze([0x40000000, 0x40000001, 0x40000003, 0x40000006,
    0x40000009, 0x4000000b, 0x40000020, 0x40000032, 0x40000061, 0x40000063]),
  rand: 0x4000002f,
  extendedOpcodes: Object.freeze([0x40000004, 0x40000005, 0x4000005d, 0x40000062]),
  schedulingOpcodes: Object.freeze([0x40000013, 0x40000014, 0x4000002a, 0x4000002b,
    0x4000002c, 0x4000002d, 0x4000003e]),
  primaryActionOpcodes: Object.freeze([0x40000002, 0x40000021, 0x40000022,
    0x40000023, 0x40000024, 0x40000025, 0x40000026]),
  instructionLimit: 4096,
  actionDone: "Downloaded-action residency requires enableResourceLifecycle and completeStackActionResidency.",
});

// The helpers below are module-level (built once, not per call) and every
// actor field is spelled at its site. nativeRuntimeMemoryFor(actor) is read
// once per step: a value's heap never changes once it is located. Each world
// callback is read once per call; reached callbacks are data properties.
const fail = message => { throw new Error(`Native stack command step ${message}.`); };
const integer = (value, name, low = -2147483648, high = 2147483647) => {
  if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name} in ${low}..${high}`);
  return value;
};
const record = (value, name) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
  return value;
};
// Sets over the frozen opcode lists, built on the first step: those modules
// import this one, so their lists may not be initialized at load.
let SPATIAL_OPCODES = null, GAZE_OPCODES = null, BLOCK_OPCODES = null, CONTROLLER_OPCODES = null;
const data = actor => record(actor.stackReset, "actor.stackReset");
const active = actor => {
  const records = data(actor), id = records.activeStack;
  if (id === null || id === undefined) fail("requires allocated activeStack");
  return record(resolveNativeStack(records, id), "active stack");
};
const snapshotAbsent = state => {
  const value = state.field32ec;
  return value === null || (typeof value !== "object" && integer(value, "field32ec") === 0);
};
function call(actor, world, heap, state, name, ...args) {
  const callback = world?.[name];
  if (callback === undefined && heap) {
    switch (name) {
      case "handleStackSoundVerb": return createNativeStackEffects(actor, world).handleSoundVerb(...args);
      case "skipStackLoop": return createNativeStackEffects(actor, world).skipToEndOfLoop(...args);
      case "executeStackBlock":
        return createNativeStackBlocks(actor, world, (...operands) => call(actor, world, heap, state, 'evaluateStackCondition', ...operands)).execute(...args);
      case "pushLayeredStackAction": return createNativeLayeredActions(actor, world).pushLayeredAction(...args);
      case "evaluateStackCondition": {
        const table = state.field0;
        if (isNativeBreedVtable(table) || [0x5b7e28, 0x5b88c0, 0x5b92d8].includes(table?.address)) return createNativeScriptCallbacks(actor, world).handlePetCallbacks(...args);
        fail("requires verified callback virtual for shared actor");
      }
      // falls through (fail throws)
      case "restoreStackPlayback": return createNativePlaybackContext(actor, world).popStackList();
      case "updateRequestedFudgerList": return createNativePlaybackContext(actor, world).updateRequestedFudgerList(...args);
      case "getStackPlaybackOtherPet":
      case "notifyStackPlaybackOtherPet": return createNativeScriptSpriteSelection(world).hostServices[name](actor, ...args);
    }
  }
  if (typeof callback !== "function") fail(`requires ${name}`);
  const result = callback.call(world, actor, ...args);
  if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
  return result;
}
const action = (actor, state, index) => {
  const ordinary = index < integer(state.field33a4, "field33a4");
  return record(nativeScriptActionRecords(ordinary ? data(actor).normalActions : data(actor).specialActions)?.[
    ordinary ? index : (index - 100000) | 0], "action record");
};
const clearLayer = (state, index) => {
  integer(index, "layer byte index", 0, 4);
  if (index === 4) state.flag2dbc = 0;
  else state.field2db8 = integer(state.field2db8, "field2db8") & ~(255 << (index * 8));
};
const callFlag = (context, name, value) => {
  record(record(context, "frame context").callFlags, "frame context.callFlags")[name] = value;
};
const enableLayer = (state, index) => {
  integer(index, "layer byte index", 0, 4);
  if (index === 4) state.flag2dbc = 1;
  else state.field2db8 = (integer(state.field2db8, "field2db8") & ~(255 << (index * 8))) | (1 << (index * 8));
};

export function createNativeStackCommandStep(actor, world) {
  const state = record(actor?.execution, "actor.execution");
  return { stepCommands: (context = null) => stepCommands(actor, world, state, context) };
}
// createNativeStackCommandStep(actor, world).stepCommands(context) without the
// step object; the factory's only work, the actor.execution check, comes first.
export function stepNativeStackCommands(actor, world, context = null) {
  return stepCommands(actor, world, record(actor?.execution, "actor.execution"), context);
}

function stepCommands(actor, world, state, context) {
  if (SPATIAL_OPCODES === null) {
    SPATIAL_OPCODES = new Set(NATIVE_SPATIAL_OPCODES); GAZE_OPCODES = new Set(NATIVE_GAZE_OPCODES);
    BLOCK_OPCODES = new Set(NATIVE_STACK_BLOCK_OPCODES); CONTROLLER_OPCODES = new Set(NATIVE_STACK_CONTROLLER_OPCODES);
  }
  const heap = nativeRuntimeMemoryFor(actor);
  let controls = null; // createNativeFudgerControls reads and writes nothing until used.
  const operand = () => {
    const stack = active(actor), cursor = integer(stack.field98, "stack.field98");
    const words = stack.words;
    if (!Array.isArray(words)) fail("requires stack.words");
    integer(cursor, "backing word index", 0, words.length - 1);
    const word = integer(words[cursor], "stack word");
    if (word === 0x4000002f) return integer(call(actor, world, heap, state, "resolveStackRand", stack), "resolved word");
    stack.field98 = (cursor + 1) | 0;
    return word;
  };
  let operations = 0;
  for (;;) {
    if (++operations > NATIVE_STACK_COMMAND_SCOPE.instructionLimit) fail("exceeded bounded progress (4096)");
    const stack = active(actor);
    if (integer(stack.field98, "stack.field98") >= integer(stack.field90, "stack.field90")) {
      if (integer(state.field2d64, "field2d64") === 0) {
        return { kind: "empty", frame: null, continuation: 0x484a86 };
      }
      call(actor, world, heap, state, "restoreStackPlayback");
      continue;
    }
    const cursor = stack.field98, opcode = operand();
    if (opcode < 0x40000000) {
      if (integer(state.flag2d60, "flag2d60", 0, 255) === 0) {
        state.field31b8 = opcode;
        return { kind: "frame", frame: opcode, continuation: 0x484a86 };
      }
      state.flag2d60 = 0;
      call(actor, world, heap, state, "moveStackPlaybackRect", context);
      state.field31b8 = opcode;
      const difference = integer(call(actor, world, heap, state, "checkStackPlaybackAlignment", opcode, integer(state.field3084, "field3084")), "alignment delta");
      if (difference > 6 || difference < -6) {
        state.field31f8 = normalizePetzAngle((integer(state.field31f8, "field31f8") + difference) | 0);
        if ((world?.enableGazeDialog === true || heap) && context?.callFlags?.lookAtUser === true) {
          (controls ??= createNativeFudgerControls(actor, {})).setAimTarget(0x408, (-integer(state.field31f8, "field31f8")) | 0);
        }
      }
      const resources = typeof world?.getStackPlaybackResources === "function"
        ? call(actor, world, heap, state, "getStackPlaybackResources") : data(actor).resources;
      const ball = integer(call(actor, world, heap, state, "getStackPlaybackGlueBall", -1), "glue ball");
      call(actor, world, heap, state, "moveStackPlaybackRectBall", resources, context, ball);
      call(actor, world, heap, state, "saveStackPlaybackReference", 0);
      continue; // An alignment frame does NOT yield.
    }
    if(heap&&SPATIAL_OPCODES.has(opcode)){
      const handled=world.executeSpatialCommand===undefined?createNativeSpatialCommands(actor,world).execute(opcode,operand,context):call(actor,world,heap,state,'executeSpatialCommand',opcode,operand,context);
      if(handled!==true)fail('requires handled native spatial opcode');
      if(opcode===0x40000008)return {kind:'frame',frame:integer(state.field31b8,'field31b8'),continuation:0x484a86};
      continue;
    }
    if (world?.enableSpatialPlayback === true) {
      const handled = call(actor, world, heap, state, "executeSpatialCommand", opcode, operand, context);
      if (typeof handled !== "boolean") fail("requires boolean executeSpatialCommand result");
      if (handled) {
        if (opcode === 0x40000008) return { kind: "frame", frame: integer(state.field31b8, "field31b8"), continuation: 0x484a86 };
        continue;
      }
    }
    if (world?.enableGazeDialog === true) {
      const handled = call(actor, world, heap, state, "executeGazeDialogCommand", opcode, operand, context);
      if (typeof handled !== "boolean") fail("requires boolean executeGazeDialogCommand result");
      if (handled) continue;
    }
    if (world?.enablePrimaryActions === true) {
      if (opcode === 0x40000002) {
        const id = operand();
        state.field3030 = id;
        state.field2f94 = 0;
        state.flag3014 = Number(integer(nativeScriptActionWord(action(actor, state, id), 0x10), "action.field10", -32768, 32767) === -2);
        if (integer(action(actor, state, id).field8, "action.field8") !== integer(state.field301e, "field301e")) {
          state.field302c = integer(action(actor, state, id).field8, "action.field8");
        }
        if (integer(state.field1d8, "field1d8") === 0) {
          const role = integer(action(actor, state, id).field16, "action.field16", -32768, 32767);
          if (role === 0) state.field1d8 = 3;
          else if (role === 1) state.field1d8 = 4;
          else if (role === 3) state.field1d8 = 0;
          else if (role === 2) {
            const other = record(call(actor, world, heap, state, "getStackPlaybackOtherPet")?.execution, "other.execution");
            const status = integer(other.field1d8, "other.field1d8");
            if (status === 3) state.field1d8 = 4;
            else if (status === 4) state.field1d8 = 3;
            else if (status === 5) state.field1d8 = 3 + ((randomSample(() => call(actor, world, heap, state, "nextRandom")) >> 2) & 1);
          }
        }
        continue;
      }
      if (opcode >= 0x40000021 && opcode <= 0x40000026) {
        for (let index = 0; index < opcode - 0x40000020; index++) operand();
        continue;
      }
      const handled = call(actor, world, heap, state, "executePrimaryActionCommand", opcode, operand, context);
      if (typeof handled !== "boolean") fail("requires boolean executePrimaryActionCommand result");
      if (handled) continue;
    }
    if (world?.enableActionScheduling === true || heap) {
      if (opcode === 0x40000013 || opcode === 0x40000014) {
        const requested = opcode === 0x40000014 ? operand() : -1;
        const ball = integer(call(actor, world, heap, state, "getStackPlaybackGlueBall", requested), "glue ball");
        record(context, "frame context").glueBall = ball;
        continue;
      }
      if (opcode === 0x4000002a || opcode === 0x4000002b) {
        const action = operand(), repeats = operand(), slot = operand();
        const extra = opcode === 0x4000002b ? operand() : -1;
        call(actor, world, heap, state, "pushLayeredStackAction", action, -1, repeats, slot, extra);
        continue;
      }
      if (opcode === 0x4000002c || opcode === 0x4000002d) {
        const type = operand(), accepted = operand(), rejected = operand(), repeats = operand(), slot = operand();
        const extra = opcode === 0x4000002d ? operand() : -1;
        const condition = integer(call(actor, world, heap, state, "evaluateStackCondition", type, 0), "condition result");
        call(actor, world, heap, state, "pushLayeredStackAction", condition === 0 ? rejected : accepted, -1, repeats, slot, extra);
        continue;
      }
      if (opcode === 0x4000003e) {
        // PopScript 4826c0: slot -1, or an inactive slot (+2d68 negative), calls 4098f0 (RET).
        const reference = operand(), slot = operand();
        if (integer(slot, "secondary slot index", -1, 4) === -1) continue;
        const key = `field${(0x2d68 + slot * 4).toString(16)}`;
        if (integer(state[key], key) < 0) continue;
        state[key] = reference;
        continue;
      }
      const block = call(actor, world, heap, state, "executeStackBlock", opcode, operand, context);
      if (typeof block !== "boolean") fail("requires boolean executeStackBlock result");
      if (block) continue;
    }
    if (world?.enableExtendedCommands === true || heap) {
      switch (opcode) {
        case 0x40000004:
          state.field2dc8 = operand();
          state.field2dcc = operand();
          state.field2dd0 = operand();
          callFlag(context, "initializeAlignment", false);
          state.flag2dc5 = 1;
          continue;
        case 0x40000005:
          if (integer(state.flag2dc5, "flag2dc5", 0, 255) !== 0) {
            callFlag(context, "initializeAlignment", true);
            state.flag2dc5 = 0;
          }
          continue;
        case 0x4000005d: {
          const layer = operand();
          if (layer === -1) {
            for (let index = 0; index < integer(state.field2d54, "field2d54"); index++) enableLayer(state, index);
          } else enableLayer(state, layer);
          continue;
        }
        case 0x40000062:
          callFlag(context, "initializeThrow", true);
          record(actor.fudgers?.["0x350"], "fudger 0x350").field8 = 0;
          record(actor.fudgers?.["0x298"], "fudger 0x298").field8 = 0;
          continue;
      }
    }
    switch (opcode) {
      case 0x40000000:
      case 0x40000006:
      case 0x40000020:
      case 0x40000063:
        break;
      case 0x40000001: {
        if (integer(state.field3030, "field3030") >= 0) {
          if (integer(action(actor, state, integer(state.field3030, "field3030")).fieldc, "action.fieldc") !== integer(state.field301e, "field301e")) {
            state.field302c = integer(action(actor, state, integer(state.field3030, "field3030")).fieldc, "action.fieldc");
          }
          if (integer(state.field2d64, "field2d64") === 0) {
            state.field1d8 = 0;
            const other = call(actor, world, heap, state, "getStackPlaybackOtherPet");
            if (other !== null) {
              if (integer(record(other?.execution, "other.execution").field1d8, "other.field1d8") === 2) {
                call(actor, world, heap, state, "notifyStackPlaybackOtherPet", other);
              }
            }
          }
        }
        state.flag3014 = 1;
        state.flag214 = 1;
        state.field304c = -2;
        if (integer(state.flag3389, "flag3389", 0, 255) !== 0 && snapshotAbsent(state)) {
          if (world?.enableResourceLifecycle === true) call(actor, world, heap, state, "completeStackActionResidency");
          else if (heap) createNativeDownloadedScripts(world).completeResidency(actor);
          else fail(`unsupported actionDone residency branch at 0x00482a29 (word ${cursor})`);
        }
        state.field3030 = -1;
        break;
      }
      case 0x40000009: { //4847f7..48483d; x86 masks shift count to five bits.
        const bit = operand();
        state.field3068 = integer(state.field3068, "field3068") | (1 << bit);
        break;
      }
      case 0x40000003:
        state.flag2d60 = 1;
        break;
      case 0x4000000b:
        call(actor, world, heap, state, "updateRequestedFudgerList", operand());
        for (let index = 0; index < 59; index++) {
          const pointers = data(actor).requestedFudgers;
          if (!Array.isArray(pointers)) fail("requires stackReset.requestedFudgers");
          const id = pointers[index];
          if (id === undefined) fail(`requires requestedFudgers[${index}]`);
          if (id !== null) record(nativeRuntimeMemoryFor(id) ? id : actor.fudgers?.[id], `fudger ${id}`).field34 = 1;
        }
        break;
      case 0x40000061: { //4844b7..484660, zero-selector tail4837c3..4837f8
        const selector=operand(),links=createNativeReferenceLink(world);
        if(selector===0){
          const previous=state.field3374;
          if(previous===undefined)fail('requires explicit field3374 pointer');
          if(previous!==null&&previous!==0){const reference=record(state.field3368,'reference3368');links.detach(reference);reference.fieldc=null;}
          operand();operand();operand();
        }else{
          const target=world.resolveStackPlaybackSprite===undefined
            ?createNativeScriptSpriteSelection(world).invoke(actor,state.field0,0x118,selector)
            :call(actor,world,heap,state,'resolveStackPlaybackSprite',selector);
          links.assign(record(state.field3368,'reference3368'),target);
          state.field305c=operand();state.field3060=operand();state.field3064=operand();
        }
        break;
      }
      case 0x40000032: {
        const layer = operand();
        if (layer === -1) {
          for (let index = 0; index < integer(state.field2d54, "field2d54"); index++) clearLayer(state, index);
        } else clearLayer(state, layer);
        break;
      }
      default:
        //484905 dispatches unhandled primary verbs to485550. Its complete
        //43..53 sound range is available on shared actors without a feature flag.
        if(heap&&opcode>=0x40000043&&opcode<=0x40000053){
          if(call(actor,world,heap,state,'handleStackSoundVerb',opcode,active(actor))!==true)fail('requires handled native sound opcode');
          break;
        }
        if(heap&&GAZE_OPCODES.has(opcode)){createNativeGazeCommands(actor,world).execute(opcode,operand,context);break;}
        //482dfc/482e25 doneTalking: optional operand, then Pet+118(3) peer +a0.
        if(heap&&(opcode===0x4000000d||opcode===0x4000000e)){createNativeDialogCoordination(actor,world).execute(opcode,operand,context);break;}
        if (heap && BLOCK_OPCODES.has(opcode)) {
          if (world?.executeStackBlock === undefined) createNativeStackBlocks(actor,world).execute(opcode,operand,context);
          else if (call(actor,world,heap,state,"executeStackBlock",opcode,operand,context)!==true) fail("requires handled native block opcode");
          break;
        }
        if (heap && CONTROLLER_OPCODES.has(opcode)) {
          if (world?.executeStackControllerCommand === undefined) createNativeStackControllerCommands(actor,world).execute(opcode,operand);
          else if (call(actor,world,heap,state,"executeStackControllerCommand",opcode,operand)!==true) fail("requires handled native controller opcode");
          break;
        }
        if (world?.enableExtendedCommands === true) {
          const controller = call(actor, world, heap, state, "executeStackControllerCommand", opcode, operand);
          if (typeof controller !== "boolean") fail("requires boolean executeStackControllerCommand result");
          if (controller) break;
          const sound = call(actor, world, heap, state, "handleStackSoundVerb", opcode, active(actor));
          if (typeof sound !== "boolean") fail("requires boolean handleStackSoundVerb result");
          if (sound) break;
        }
        fail(`unsupported reached opcode 0x${opcode.toString(16).padStart(8, "0")} at word ${cursor}; cursor already consumed`);
    }
  }
}
