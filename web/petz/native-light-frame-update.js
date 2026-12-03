import { createNativeFudgerControls } from "./native-fudger-controls.js";
import { tryEqualNativeHeapRecordDwords } from "./native-actor-storage.js";

// Read-only Petz 5.exe: 8679424 bytes, SHA256
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Bodies [start,end), through RET, excluding padding:
// UpdateSwing [4824f0,4825b6), 198 bytes:
// 77355c1b16caf808ba0bbb786080425dc13e7bb6a1c2a827a046925667b3d865
// PopScriptLight [4825c0,4826bf), 255 bytes:
// c644d3a03823fb9c199cb6e549a10cb734a2180f9e4d72cd58bc40b1f3fa661d
// PopScriptOnHoldPoint [47f1a0,47f1f1), 81 bytes:
// eb527ae578d5f2d5046c9617de37742ceafea4c173d0198758a1b8c615150a92
// Pins: 482506=8d542408 (swing output buffer, not an uninitialized local);
// 48254e=8b8e402d0000 (damping LOW), 482548=8b86442d0000 (HIGH);
// 48259d=f7b91c9a0000 (signed division BEFORE negation);
// 48264e=898b88300000 (counter copy AFTER MoveFrameRect);
// 482683=f3a7, 4826a0=f3a7 (two fresh, short-circuit 57-DWORD comparisons);
// 4826ac=8883482d0000 (flag before assignment);
// 5a7f30=00e7470060594800f0244800: v+120 AdvanceToNextBallState,
// v+124 UpdateFudgers, v+128 UpdateSwing. Light NEVER calls AdvanceToNextBallState
// and does not increment the counter or write flag2d49.
// 47f1bf=50, 47f1c2=ff523c (second hold-point output pointer);
// 47f1de=52, 47f1df=51, 47f1e0=8d4c2414, 47f1e4=51:
// SetHoldPoint receives that SAME second buffer, then original x,y, not the
// decompiler's uninitialized ESI or three aliases of the original point.
// Cached pyghidra-frame-lifecycle.json: 101726 bytes, SHA256
// 6ee51f49d463f1c3fe55516a3c083e7ddfd81f95e3f46ff65b434459dab0c3b3.
//
// Raw actor.execution: field3364 is target object|null; field3080 is Ballz
// object (signed field9a1c divisor). flag2d38/39/3a and flag2d48 are u8;
// field2d3c is signed length; field2d40/44 are unsigned raw damping halves.
// BallState DWORDs use field<absolute hex offset>, signed or unsigned bit
// patterns, from +3084/+31b8 through +e0 inclusive. There is no snapshot.
//
// Reached world callbacks, all synchronous and actor-first:
// getFrameRect(actor) -> borrowed {left,top,right,bottom} signed i32.
// getSwingInputs(actor,target,out) writes signed out.x/out.y; return ignored.
// updateSwing(actor) -> ignored: virtual +128, normally bound to api.updateSwing.
// updateFudgers(actor) -> ignored: virtual +124; can bind native-fudger-pass.js.
// moveFrameRect(actor,resources,rect,currentBase,referenceBase) -> ignored:
// mutates the SAME rect later passed to setFrameRect, bases 0x31b8/0x3084.
// setFrameRect(actor,rect) -> ignored: virtual +2c; may mutate execution.
// copyFrameState(actor,destinationBase,sourceBase) -> ignored: 0x3084/0x31b8.
// This is the BallState assignment boundary, not a second implementation.
// getHoldPoint(actor,out) writes signed out.x/out.y and returns a point pointer.
// First return is ignored; second return (which may differ from out) is compared.
// setHoldPoint(actor,out,x,y) -> ignored: out is the second getHoldPoint buffer.
// Every callback sees the original actor/resources/target identities. Only native
// stack-local rectangles/points are allocated. No queue or full tick is implied.
// Optional resolveLightFrameTarget(actor, rawPointer) hydrates serialized sprite
// keys before the target's virtual hold-point call; it does not replace field3364.
// texture-body's snapshot swing/copy helpers cannot preserve raw aliasing,
// mutation order or NaN payloads; its compatible Fudger primitive is reused here.
export function createNativeLightFrameUpdate(actor, world) {
  const fail = message => { throw new Error(`Native light frame update ${message}.`); };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name} in ${low}..${high}`);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const execution = () => object(actor?.execution, "actor.execution");
  const signed = (state, name) => integer(state[name], name);
  const byte = (state, name) => integer(state[name], name, 0, 255);
  const word = (state, name) => integer(state[name], name, -0x80000000, 0xffffffff) >>> 0;
  const dword = (state, base) => integer(state[`field${base.toString(16)}`],
    `field${base.toString(16)}`, -0x80000000, 0xffffffff);
  const target = state => {
    const value = state.field3364;
    if (value === null) return null;
    if (world?.resolveLightFrameTarget !== undefined) {
      const resolved = call("resolveLightFrameTarget", value);
      if (value === 0 && resolved === null) return null;
      return object(resolved, "resolved field3364 target");
    }
    return object(value, "field3364 target or null");
  };
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const equal57 = state => {
    const memory = new Proxy(state, { get: (source, name) =>
      integer(Reflect.get(source, name), String(name), -0x80000000, 0xffffffff) | 0 });
    if (memory.field3084 !== memory.field31b8) return false;
    // The first two getters may have changed the remaining fields. Check their
    // current storage only now, and again on the comparison after setFrameRect.
    const direct = tryEqualNativeHeapRecordDwords(state, 0x3088, state, 0x31bc, 56);
    if (direct !== null) return direct;
    for (let offset = 4; offset < 0xe4; offset += 4) {
      if (memory[`field${(0x3084 + offset).toString(16)}`] !==
          memory[`field${(0x31b8 + offset).toString(16)}`]) return false;
    }
    return true;
  };
  const controls = createNativeFudgerControls(actor, world);

  function updateSwing() {
    const state = execution(), sprite = target(state);
    if (sprite === null) return;
    const point = {};
    call("getSwingInputs", sprite, point);
    if (byte(state, "flag2d3a") !== 0) {
      const rect = object(call("getFrameRect"), "frame rectangle");
      const bottom = signed(rect, "bottom"), top = signed(rect, "top");
      const halfHeight = Math.trunc(((bottom - top) | 0) / 2);
      state.field2d3c = Math.max(signed(state, "field2d3c"), halfHeight) | 0;
    }
    const high = word(state, "field2d44"), low = word(state, "field2d40");
    const length = signed(state, "field2d3c"), alternate = byte(state, "flag2d38");
    controls.setSwingTarget(0x298, (-signed(point, "x")) | 0, alternate, length, { low, high });
    const secondHigh = word(state, "field2d44"), secondLow = word(state, "field2d40");
    const secondLength = signed(state, "field2d3c"), secondAlternate = byte(state, "flag2d39");
    const y = signed(point, "y"), resources = object(state.field3080, "field3080 Ballz reference");
    const divisor = signed(resources, "field9a1c");
    if (divisor === 0 || (y === -0x80000000 && divisor === -1)) fail("encountered native signed division fault");
    controls.setSwingTarget(0x350, (-Math.trunc(y / divisor)) | 0, secondAlternate,
      secondLength, { low: secondLow, high: secondHigh });
  }

  function popScriptLight() {
    const state = execution(), borrowed = object(call("getFrameRect"), "frame rectangle");
    const rect = { left: signed(borrowed, "left"), top: signed(borrowed, "top"),
      right: signed(borrowed, "right"), bottom: signed(borrowed, "bottom") };
    const top = signed(borrowed, "top"), left = signed(borrowed, "left");
    const right = signed(borrowed, "right"), bottom = signed(borrowed, "bottom");
    if (target(state) !== null) call("updateSwing");
    call("updateFudgers");
    const resources = object(state.field3080, "field3080 Ballz reference");
    call("moveFrameRect", resources, rect, 0x31b8, 0x3084);
    const movedLeft = signed(rect, "left");
    state.field3088 = dword(state, 0x31bc);
    if (movedLeft !== left || signed(rect, "top") !== top ||
        signed(rect, "right") !== right || signed(rect, "bottom") !== bottom || !equal57(state)) {
      call("setFrameRect", rect);
    }
    state.flag2d48 = equal57(state) ? 0 : 1;
    call("copyFrameState", 0x3084, 0x31b8);
  }

  function popScriptOnHoldPoint() {
    const original = {}, current = {};
    call("getHoldPoint", original);
    popScriptLight();
    const returned = object(call("getHoldPoint", current), "returned hold point");
    const x = signed(original, "x"), changedX = signed(returned, "x") !== x;
    const y = signed(original, "y");
    if (changedX || signed(returned, "y") !== y) call("setHoldPoint", current, x, y);
    return 0;
  }

  return { updateSwing, popScriptLight, popScriptOnHoldPoint };
}
