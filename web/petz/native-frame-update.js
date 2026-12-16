import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeLightFrameHost} from './native-light-frame-host.js';
import {countNativeScriptFrames} from './native-script-frame-count.js';
import { resolveNativeStack } from "./native-stack-storage.js";

import { normalizePetzAngle } from "./motion.js";
import { createNativeFudgerControls } from "./native-fudger-controls.js";
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeFrameRequests} from './native-frame-requests.js';

// PopScript [4826c0,48535e), original Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Full 11422-byte body: 9565982bc4b1abcd1211e827453e88bd9616b539bd885b751cf866b334eb5e61.
// Prefix [4826c0,48272f): 83d81253cab49886966d9d5ba1325a0bdb9011d2c17c84fcbea7f889e402caef.
// Suffix [484a86,484d0e): 8337588312358c625fb8cd2b49f9a81242f07b0015f176d4ef98e5193b88b849.
// External secondary [484d0e,48513c): 40e88d70846e2840d4b5b3bb092c1d1a792ce657e931b79f60950ea90412e9a9.
// Tail [48513c,48535e): 96449e8ce256e3ae65a876b9510a0e3fe5457a6d683201b26f4258579b8ced15.
// Pins: 482716=ff9020010000; 484abb=c744242401000000;
// 485167=ff9024010000; 48530d=8b5c2424; 485356=8bc3; 48535d=c3.
//
// Live actor.execution.field<hex> signed DWORDs; flag<hex> unsigned bytes.
// Pointer fields 3364/3374/3384 use null or 0 for absent, otherwise opaque identities.
// field3080 is the actual Ballz object, NOT stackReset.resources. Reached Ballz
// fields: field150 (ball count), fieldc.field184.field874 (target bounds key).
// Blend frames default to execution.field2df8 (array). Optional synchronous
// getFrameUpdateBlendFrames(a) binds the existing stackReset.capturedValues
// projection directly, without a second copy of native memory at +2df8.
// Packed five enable bytes are
// field2db8/flag2dbc, copied into field3294/flag3298. Fudgers use the same raw
// actor.fudgers["0xb38"/"0xa80"] {field8:i32,field4:u8,field20:i32} as the pass.
//
// All world callbacks are synchronous, invoked with world as `this`, actor first.
// Void callbacks own their external side effects; no default renderer/physics.
// getFrameUpdateDrawRect(a) -> {left,top,right,bottom}: vtable+28, snapshotted.
// saveStackPlaybackReference(a, 1) -> void: vtable+120, including BallState copy.
// stepStackCommands(a, context) -> {kind:"frame"|"empty",frame:i32|null,
//   continuation:0x484a86}; bind existing core.stepCommands(context).
// context = {drawRect, callFlags}; drawRect is mutable call-local native RECT.
// callFlags = {lookAtUser,initializeAlignment,initializeThrow}, initially false.
// The base core leaves all three false. Extended request producers require
// world.enableDeferredFrameRequests; lookAtUser requires enableGazeDialog.
// getFrameUpdateHoldPoint(a, target) -> {x,y}: target's virtual+34; target=a last.
// frameUpdatePointC0(a, point) -> void: +c0 (point may be mutated).
// getFrameUpdateTargetRect(a, key, field305c, field3060, field3064) -> RECT: +d0.
// getStackPlaybackGlueBall(a, requested) -> i32: GetGlueBall.
// getFrameUpdateRawOffset(a, capturedBallz, frame, blendFrame, ball) -> {x,y,z}.
// getFrameUpdateFrameCount(a) -> i32: +98, clamps transition count.
// frameUpdateCompare58(a,target) / frameUpdateCompare54(a,target) -> u8: +58/+54.
// frameUpdatePointC4(a, point, side) -> void: +c4; side=0,1,-1.
// frameUpdatePointC8(a, point) -> void: +c8 (flag3034 != 0).
// updateFrameUpdateSwing(a) -> void: +128, only field3364 != 0.
// stepSecondaryStackCommands(a, context) -> {continuation:0x48513c}:
//   owns EXACT [484d0e,48513c), including slot/repeat/queue mutations; called
//   only field2d54>0. Does NOT own subsequent layer-byte copy or frame pass.
// updateFrameUpdateFrame(a) -> void: +124, native sprite-wide Fudger pass.
// getFrameUpdateAlignment(a, capturedBallz, frame) -> i32: GetAlignment.
// moveStackPlaybackRect(a, context) -> void: MoveFrameRect, current vs reference.
// checkStackPlaybackAlignment(a, frame, reference) -> i32.
// moveStackPlaybackRectBall(a, currentBallz, context, ball) -> void.
// processFrameUpdateAlignRequest(a, context) -> void: ProcessAlignRequest.
// internalUpdateFudger(a, numericOffset, 0) -> i32: same contract as Fudger pass.
// constrainFrameUpdateRect(a, context) -> void: +e4 (can mutate RECT).
// contactFrameUpdate(a, field3068) -> void: +f0; conditional with +e4 on 32ec==0.
// publishFrameUpdateRect(a, context) -> void: +2c, ALWAYS (also prediction).
// queueFrameUpdateAlignment(a, a, 0x40000003, 0x40000063) -> void: +90 varargs;
//   called AFTER publication iff final return bit 1. Must really enqueue.
// initializeFrameUpdateAlignment(a, context), initializeFrameUpdateThrow(a, context):
//   called AFTER completion queue insertion, using the SAME mutable drawRect,
//   in that order, iff their captured call-local flags were set.
//
// Returns native mask: 1=primary cursor>=logical end, 2=target point inside
// half-open target bounds. No other return bits are set on the supported path.
// External callbacks must faithfully implement their operation or explicitly
// throw; supplying no-ops is only valid for deliberately inert test fixtures.
// texture-body's immutable queue snapshots/postPublicationTail are incompatible
// with these pointer/cursor identities and reached-only native side effects.
export const NATIVE_FRAME_UPDATE_SCOPE = Object.freeze({
  entry: 0x4826c0, coreEntry: 0x48272f, coreContinuation: 0x484a86,
  secondaryEntry: 0x484d0e, secondaryContinuation: 0x48513c, end: 0x48535e,
});

// Speed pass: constant tables are module-level, each callback is looked up
// once per call, and the Fudger controls (only reached for lookAtUser) are
// built on first use; their construction reads and writes nothing.
const REQUEST_METHODS = {processFrameUpdateAlignRequest:'processAlignRequest', initializeFrameUpdateAlignment:'initializeAlignRequest', initializeFrameUpdateThrow:'initializeThrowRequest'};
const CALL_FLAGS = ["lookAtUser", "initializeAlignment", "initializeThrow"];
export function createNativeFrameUpdate(actor, world) {
  const fail = message => { throw new Error(`Native frame update ${message}.`); };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const integer = (value, name, low = -2147483648, high = 2147483647) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name} in ${low}..${high}`);
    return value === 0 ? 0 : value;
  };
  const state = object(actor?.execution, "actor.execution");
  let fudgerControls = null;
  const controls = () => fudgerControls ??= createNativeFudgerControls(actor, {});
  // Fields are read by literal name at each site (one shared keyed load over
  // the actor record was megamorphic); these check the value already read.
  const read = (value, name) => integer(value, name);
  const byte = (value, name) => integer(value, name, 0, 255);
  const pointer = (value, name) => {
    if (value === undefined) fail(`requires ${name} pointer`);
    return value;
  };
  const present = value => value !== 0 && value !== null;
  const ballz = () => object(pointer(state.field3080, "field3080"), "field3080 Ballz");
  const call = (name, ...args) => {
    const callback = world?.[name];
    if (callback === undefined && nativeRuntimeMemoryFor(actor)) {
      if(name==='getFrameUpdateFrameCount')return countNativeScriptFrames(actor,world);
      if(name==='updateFrameUpdateSwing'&&(state.field0===NATIVE_MOUSE_SPRITE_TABLES.root||isNativeBreedVtable(state.field0)))return createNativeLightFrameHost(world).hostServices.updateSwing(actor);
      const methods = REQUEST_METHODS;
      if (methods[name]) return createNativeFrameRequests(actor,world)[methods[name]](args[0].drawRect);
    }
    if (typeof callback !== "function") fail(`requires ${name}`);
    const value = callback.call(world, actor, ...args);
    if (value && typeof value.then === "function") fail(`requires synchronous ${name}`);
    return value;
  };
  const rect = value => {
    object(value, "rectangle");
    integer(value.left, "rectangle.left"); integer(value.top, "rectangle.top");
    integer(value.right, "rectangle.right"); integer(value.bottom, "rectangle.bottom");
    return value;
  };
  const point = value => {
    object(value, "point");
    integer(value.x, "point.x"); integer(value.y, "point.y");
    return value;
  };
  const activeStack = () => object(resolveNativeStack(actor.stackReset, actor.stackReset.activeStack), "active stack");
  const translation = offset => {
    const f = object(actor.fudgers?.[`0x${offset.toString(16)}`], "translation Fudger");
    f.field20 = 0;
    if (integer(f.field8, "Fudger.field8") !== 0 || integer(f.field4, "Fudger.field4", 0, 255) !== 0) {
      return integer(call("internalUpdateFudger", offset, 0), "translation output");
    }
    return 0;
  };

  function popScript() {
    let status = 0, glueBall = -1;
    const context = { drawRect: { ...rect(call("getFrameUpdateDrawRect")) },
      callFlags: { lookAtUser: false, initializeAlignment: false, initializeThrow: false }, glueBall: -1 };
    if (byte(state.flag2d49, "flag2d49") === 0) call("saveStackPlaybackReference", 1);
    state.flag2d49 = 0;
    state.field3068 = 0;
    state.field306c = 0;
    const core = call("stepStackCommands", context);
    if (core?.continuation !== 0x484a86 || (core.kind !== "frame" && core.kind !== "empty")) {
      fail("requires supported command-core continuation 0x00484a86");
    }
    for (const key of CALL_FLAGS) {
      const flag = context.callFlags[key];
      const enabled = nativeRuntimeMemoryFor(actor) ? true : key === "lookAtUser" ? world?.enableGazeDialog : world?.enableDeferredFrameRequests;
      if (flag !== false && (flag !== true || enabled !== true)) {
        fail(`unsupported call-local ${key} at 0x00484a86`);
      }
    }
    const initializeAlignment = context.callFlags.initializeAlignment, initializeThrow = context.callFlags.initializeThrow;
    glueBall = integer(context.glueBall, "call-local glue ball");
    state.field2f94 = (read(state.field2f94, "field2f94") + 1) | 0;
    state.field3258 = read(state.field304c, "field304c");
    const stack = activeStack();
    if (integer(stack.field90, "stack.field90") <= integer(stack.field98, "stack.field98")) {
      status = 1;
      state.field3028 = read(state.field302c, "field302c");
    }
    if (present(pointer(state.field3374, "field3374"))) {
      call("frameUpdatePointC0", { ...point(call("getFrameUpdateHoldPoint", pointer(state.field3374, "field3374"))) });
      const resources = ballz();
      const key = integer(resources.fieldc?.field184?.field874, "Ballz.fieldc.field184.field874");
      const bounds = { ...rect(call("getFrameUpdateTargetRect", key, read(state.field305c, "field305c"), read(state.field3060, "field3060"), read(state.field3064, "field3064"))) };
      const target = point(call("getFrameUpdateHoldPoint", pointer(state.field3374, "field3374")));
      if (bounds.left <= target.x && target.x < bounds.right && bounds.top <= target.y && target.y < bounds.bottom) {
        status |= 2;
      }
    }
    if (read(state.field2f90, "field2f90") !== 0) {
      state.field3244 = read(state.field2f8c, "field2f8c");
      state.field3248 = read(state.field2f90, "field2f90");
    }
    if (read(state.field2df4, "field2df4") !== 0 && read(state.field2df4, "field2df4") === read(state.field2df0, "field2df0")) {
      glueBall = integer(call("getStackPlaybackGlueBall", read(state.field2f88, "field2f88")), "glue ball");
      state.field2df4 = (read(state.field2df4, "field2df4") + 1) | 0;
      state.field3244 = -1;
      state.field3248 = 0;
    }
    const blendIndex = read(state.field2df4, "field2df4");
    if (blendIndex < read(state.field2df0, "field2df0")) {
      state.field2df4 = (blendIndex + 1) | 0;
      // A negative index aliases unrelated native fields, not this frame array.
      integer(blendIndex, "blend frame index", 0);
      const blendFrames = world?.getFrameUpdateBlendFrames === undefined
        ? nativeRuntimeMemoryFor(actor) ? actor.stackReset.capturedValues : state.field2df8
        : call("getFrameUpdateBlendFrames");
      state.field3244 = integer(blendFrames?.[blendIndex], "blend frame");
      if (read(state.field2df4, "field2df4") === 1) {
        const resources = ballz();
        const ball = integer(call("getStackPlaybackGlueBall", read(state.field2f88, "field2f88")), "glue ball");
        const offset = point(call("getFrameUpdateRawOffset", resources, read(state.field31b8, "field31b8"), read(state.field3244, "field3244"), ball));
        state.field324c = offset.x;
        state.field3250 = offset.y;
        state.field3254 = integer(offset.z, "offset.z");
        const count = integer(call("getFrameUpdateFrameCount"), "frame count");
        state.field2df0 = Math.min(read(state.field2df0, "field2df0"), count);
      }
      const numerator = Math.imul(read(state.field2df4, "field2df4"), 100), denominator = (read(state.field2df0, "field2df0") + 1) | 0;
      if (denominator === 0 || (numerator === -2147483648 && denominator === -1)) fail("native blend IDIV fault at 0x00484c85");
      state.field3248 = Math.trunc(numerator / denominator) | 0;
    }
    if (present(pointer(state.field3384, "field3384"))) {
      const targetPoint = { ...point(call("getFrameUpdateHoldPoint", pointer(state.field3384, "field3384"))) };
      if (byte(state.flag3034, "flag3034") !== 0) call("frameUpdatePointC8", targetPoint);
      else {
        let side = integer(call("frameUpdateCompare58", pointer(state.field3384, "field3384")), "comparison +58", 0, 255) !== 0 ? 1 : 0;
        if (integer(call("frameUpdateCompare54", pointer(state.field3384, "field3384")), "comparison +54", 0, 255) !== 0) side = -1;
        call("frameUpdatePointC4", targetPoint, side);
      }
    }
    if (present(pointer(state.field3364, "field3364"))) call("updateFrameUpdateSwing");
    if (read(state.field2d54, "field2d54") > 0) {
      const secondary = call("stepSecondaryStackCommands", context);
      if (secondary?.continuation !== 0x48513c) fail("requires secondary continuation 0x0048513c");
      for (let index = 0; index < read(state.field2d54, "field2d54"); index++) {
        integer(index, "layer byte index", 0, 4);
        const enabled = index === 4 ? byte(state.flag2dbc, "flag2dbc") : (read(state.field2db8, "field2db8") >>> (index * 8)) & 255;
        if (index === 4) state.flag3298 = enabled;
        else state.field3294 = (read(state.field3294, "field3294") & ~(255 << (index * 8))) | (enabled << (index * 8));
      }
    }
    call("updateFrameUpdateFrame");
    const angle = read(state.field31f8, "field31f8");
    const alignment = integer(call("getFrameUpdateAlignment", ballz(), read(state.field31b8, "field31b8")), "alignment");
    state.field32dc = normalizePetzAngle((angle - alignment + 64) | 0);
    if (glueBall < 0 || glueBall >= integer(ballz().field150, "Ballz.field150")) {
      call("moveStackPlaybackRect", context);
    } else {
      const delta = integer(call("checkStackPlaybackAlignment", read(state.field31b8, "field31b8"), read(state.field3084, "field3084")), "alignment delta");
      if (delta > 6 || delta < -6) {
        state.field31f8 = normalizePetzAngle((read(state.field31f8, "field31f8") + delta) | 0);
        if (context.callFlags.lookAtUser) controls().setAimTarget(0x408, (-read(state.field31f8, "field31f8")) | 0);
      }
      call("moveStackPlaybackRectBall", ballz(), context, glueBall);
    }
    if (byte(state.flag2dc4, "flag2dc4") !== 0) call("processFrameUpdateAlignRequest", context);
    const dy = translation(0xb38), dx = translation(0xa80), working = rect(context.drawRect);
    working.bottom = (working.bottom + dy) | 0;
    working.left = (working.left + dx) | 0;
    working.right = (working.right + dx) | 0;
    working.top = (working.top + dy) | 0;
    const hold = point(call("getFrameUpdateHoldPoint", actor));
    state.field1d0 = hold.x;
    state.field1d4 = hold.y;
    const snapshot = state.field32ec;
    if (snapshot === null || (typeof snapshot !== "object" && integer(snapshot, "field32ec") === 0)) {
      call("constrainFrameUpdateRect", context);
    if (!(status & 1)) world.nativeBallzDraws?.ahead(actor, context.drawRect);
      call("contactFrameUpdate", read(state.field3068, "field3068"));
    }
    call("publishFrameUpdateRect", context);
    if (status & 1) call("queueFrameUpdateAlignment", actor, 0x40000003, 0x40000063);
    if (initializeAlignment) call("initializeFrameUpdateAlignment", context);
    if (initializeThrow) call("initializeFrameUpdateThrow", context);
    return status;
  }

  // PetSprite::PopScript [4d35d0,4d3616), 70 bytes, SHA256:
  // 271d461b66d1f5b2b5bedec4e8cd7cc62253415464e9687932b07c71bbbe1b6e.
  // Boolean return means skipped; the separate output DWORD receives the mask.
  function popPetScript(output) {
    const tick = integer(call("getPetFrameUpdateTick"), "shell.field368");
    if (read(state.field3e18, "field3e18") === tick) return true;
    const mask = popScript();
    object(output, "frame result output").value = mask;
    if (!(mask & 1)) state.field3e18 = integer(call("getPetFrameUpdateTick"), "shell.field368");
    return false;
  }

  return { popScript, popPetScript };
}
