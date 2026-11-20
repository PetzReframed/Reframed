import { resolveNativeStack } from "./native-stack-storage.js";

import { createNativeFudgerSetup } from "./native-fudger-setup.js";
import { createNativeFudgerControls } from "./native-fudger-controls.js";
import { nativeBallScreenPoint } from "./eyelids.js";
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeScriptSpriteClone} from './native-script-sprite-clone.js';
import {createNativeFrameUpdate} from './native-frame-update.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';

// Read-only Petz 5.exe: 8679424 bytes, SHA256
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Whole bodies through RET, excluding padding (VA: length, SHA256):
// 481490: 606, 820727fa2fbac9356ed295e81b6a7c2240938c4cdb9fa4cbc1a65ad0c4d768cf
// 4816f0: 175, a47bf8348d886598574a09a7b53692409007fac7a33b2c07dbae02e9b956e9b4
// 4817a0: 552, 8cc877106bf9d44810b160d1a865157acc2579af27bd2687346dd9e554b786ce
// Pins: 481721=d996dc2d0000 (FST float, keep live sum);
// 48173d=d8e9 (sum minus OLD truncated accumulator, then ftol);
// 4815c2=8b80f8020000,4815c8=8b0f (fresh globals then retained globals);
// 48194b=8b8eec320000 (reread snapshot after restore);
// 481961=8b8ecc2d0000 (capture target BEFORE flag/accumulator stores).
// 5aa918=9a9999999999b93f (.1); 5aa920=9a9999999999d93f (.4).
// GetBallOffset 455140..455190 uses signed-short Cartesian points/origin.
// pyghidra-layered-commands.json: 15679 bytes, SHA256
// 463f854f11c33845328fde6994d123c478a4f81e50e0fcbb9181820f794bc763.
//
// Methods return undefined; only processAlignRequest reads/mutates caller rect
// {left,top,right,bottom} (signed i32). Initializers ignore their rect argument.
// execution: flag2dc4=u8; field2dc8=ball selector (-11=center,-12=no prediction);
// field2dcc/2dd0=target x/y; field2dd4/2dd8=float increments;
// field2ddc/2de0=float accumulators; field2de4/2de8=i32 elapsed/steps;
// field3038=i32 decay; field3080/32ec/3364=opaque pointers (0/null absent).
// Float fields are numeric binary32, including nonfinite numbers; other fields
// are native signed i32, not raw float bit patterns. No eager field defaults.
// Active stack uses stackReset.activeStack/stacks; fields84/90/98, words and
// savedPositions have native-stack-reset's schema. Scans are do/while (even at
// logical EOF); they save/restore ONLY the cursor, not RAND's other side effects.
//
// Reached world callbacks are synchronous, actor-first, with world as receiver:
// resolveStackRand(a,stack)->i32; getStackVerbOperandCount(a,opcode)->i32;
// skipStackOperands(a,stack,count)->void: RAND/Skip own native cursor mutations.
// isFrameRequestSwingLinked(a,0x3358)->boolean: compare +335c to &actor+3358.
// detachFrameRequestSwing(a,0x3358)->void: native XDLink::Detach only.
// getFrameRequestGlobals(a)->live ShlGlobals {field2f8,2fc,300,304,308,30c}.
// Eight independent calls; each pair retains its FIRST pointer, calls again,
// reads SECOND's newer coordinate, then FIRST's older coordinate.
// captureFrameRequestState(a,1)->opaque pointer|null|0: vtable+7c.
// advanceFrameRequestPrediction(a)->void: EXACTLY one recursive PopScript,
// including its own local flags/frame/Fudger/physics lifecycle; no default.
// getFrameRequestRect(a)->live rect: vtable+28, copied immediately.
// getFrameGeometryPose(a,execution.field3080,0x31b8)->Cartesian pose, same contract
// as native-frame-geometry. Only nonnegative selectors need resource/pose reads.
// restoreFrameRequestState(a,pointer)->void: vtable+80, owns native restoration;
// releaseFrameRequestState(a,FRESH field32ec,1)->void: deleting destructor.
// Pointer results preserve identity. Restore may replace/null field32ec.
// Void return values are ignored, thenables rejected; errors preserve earlier
// mutations, with NO finally rollback/release. Caller owns PopScript local flags.
// Producer contract: retain the native active cursor at the initializer callsite,
// not a rewind to the yielded frame. Alignment counts subsequent frame words;
// throw uses that count minus one and stops ONLY at 40000001. Alignment also
// stops at 40000002/40000006. Alignment producers supply field2dc8/2dcc/2dd0
// and pending Fudger field7c/78; throw supplies field3038 and mouse globals.
// The pending alignment/throw flags are call-local, not new execution fields.
export function createNativeFrameRequests(actor, world) {
  const setup = createNativeFudgerSetup(actor, world);
  const controls = createNativeFudgerControls(actor, world);
  const fail = message => { throw new Error(`Native frame requests ${message}.`); };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name}`);
    return value;
  };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const state = () => object(actor?.execution, "actor.execution");
  const read = name => integer(state()[name], name);
  const float = name => {
    const heap = nativeRuntimeMemoryFor(actor);
    if (heap) { const bytes=heap.bytes(actor,parseInt(name.slice(5),16),4); return new DataView(bytes.buffer,bytes.byteOffset,4).getFloat32(0,true); }
    const value = state()[name];
    if (typeof value !== "number") fail(`requires ${name} float`);
    return Math.fround(value);
  };
  const storeFloat = (name,value) => {
    const heap=nativeRuntimeMemoryFor(actor);
    if(heap){const bytes=heap.bytes(actor,parseInt(name.slice(5),16),4);new DataView(bytes.buffer,bytes.byteOffset,4).setFloat32(0,value,true);}
    else state()[name]=Math.fround(value);
  };
  const pointer = (value, name) => {
    if (value === undefined || (typeof value !== "object" && typeof value !== "number") ||
        (typeof value === "number" && (!Number.isInteger(value) || value < 0 || value > 0xffffffff))) {
      fail(`requires ${name} pointer`);
    }
    return value;
  };
  const present = value => value !== null && value !== 0;
  const call = (name, ...args) => {
    if(world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)){
      const table=state().field0,known=isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8,0x5aa794].includes(table?.address);
      if(known&&name==='captureFrameRequestState')return createNativeScriptSpriteClone(world).clone(actor,...args);
      if(known&&name==='restoreFrameRequestState')return createNativeScriptSpriteClone(world).restore(actor,...args);
      if(name==='releaseFrameRequestState'&&args[0]?.execution?.field0?.address===0x5aa794)return createNativeScriptSpriteClone(world).destroy(...args);
      if(name==='advanceFrameRequestPrediction')return createNativeFrameUpdate(actor,world).popScript();
      if(name==='getFrameRequestRect')return createNativeFramePointVirtuals(world).invoke(actor,table,0x28);
      if(name==='getFrameRequestGlobals'&&typeof world.getShlGlobals==='function')return world.getShlGlobals();
      if(name==='isFrameRequestSwingLinked'){const ref=state().field3358;return ref.field4!==ref;}
      if(name==='detachFrameRequestSwing')return createNativeReferenceLink(world).detach(state().field3358);
    }
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const active = () => {
    const data = object(actor?.stackReset, "stackReset");
    return object(resolveNativeStack(data, data.activeStack), "active stack");
  };
  const scan = alignment => {
    let stack = active();
    const depth = integer(stack.field84, "stack.field84", -1, 8);
    const cursor = integer(stack.field98, "stack.field98");
    stack.field84 = depth + 1;
    if (!Array.isArray(stack.savedPositions)) fail("requires savedPositions");
    stack.savedPositions[depth + 1] = cursor;
    let count = 0;
    do {
      stack = active();
      const index = integer(stack.field98, "stack.field98");
      if (!Array.isArray(stack.words)) fail("requires stack.words");
      let word = integer(stack.words[index], "stack word");
      if (word === 0x4000002f) word = integer(call("resolveStackRand", stack), "resolved word");
      else stack.field98 = (index + 1) | 0;
      if (word === 0x40000001 || (alignment && (word === 0x40000006 || word === 0x40000002))) break;
      if (word < 0x40000000) count = (count + 1) | 0;
      else {
        const operands = integer(call("getStackVerbOperandCount", word), "verb operand count");
        call("skipStackOperands", active(), operands);
      }
      stack = active();
      const end = integer(stack.field90, "stack.field90");
      if (end <= integer(stack.field98, "stack.field98")) break;
    } while (true);
    stack = active();
    const savedDepth = integer(stack.field84, "stack.field84", 0, 9);
    const saved = integer(stack.savedPositions?.[savedDepth], "saved cursor");
    stack.field98 = saved;
    stack.field84 = savedDepth - 1;
    return alignment ? count : (count - 1) | 0;
  };
  // MSVCRT _ftol returns signed i64; these callers consume EAX only.
  const ftol = value => !Number.isFinite(value) || value < -(2 ** 63) || value >= 2 ** 63
    ? 0 : Math.trunc(value) | 0;

  function processAlignRequest(rect) {
    const oldX = ftol(float("field2ddc")), oldY = ftol(float("field2de0"));
    const x = float("field2dd4") + float("field2ddc");
    storeFloat('field2ddc',x);
    const y = float("field2dd8") + float("field2de0");
    storeFloat('field2de0',y);
    const dy = ftol(y - oldY), dx = ftol(x - oldX);
    object(rect, "rect");
    rect.left = (integer(rect.left, "rect.left") + dx) | 0;
    rect.top = (integer(rect.top, "rect.top") + dy) | 0;
    const right = (integer(rect.right, "rect.right") + dx) | 0;
    const bottom = (integer(rect.bottom, "rect.bottom") + dy) | 0;
    rect.right = right;
    rect.bottom = bottom;
    const elapsed = read("field2de4"), steps = read("field2de8");
    state().field2de4 = (elapsed + 1) | 0;
    if (((elapsed + 1) | 0) >= steps) state().flag2dc4 = 0;
  }

  function initializeAlignRequest(rect) {
    const steps = scan(true);
    if (steps <= 0) return;
    for (let i = 0; i < 59; i++) setup.startStateAlignment(0x1e0 + i * 0xb8, steps);
    if (read("field2dc8") === -12) return;
    if (!present(pointer(state().field32ec, "field32ec"))) {
      state().field32ec = pointer(call("captureFrameRequestState", 1), "captured state");
    }
    for (let i = 0; i < steps; i++) call("advanceFrameRequestPrediction");
    const source = object(call("getFrameRequestRect"), "draw rect");
    const left = integer(source.left, "draw left"), top = integer(source.top, "draw top");
    const right = integer(source.right, "draw right"), bottom = integer(source.bottom, "draw bottom");
    const ball = read("field2dc8");
    let point = { x: 0, y: 0 };
    if (ball >= 0) {
      const resource = pointer(state().field3080, "field3080");
      const pose = object(call("getFrameGeometryPose", resource, 0x31b8), "Cartesian pose");
      point = nativeBallScreenPoint({ x: pose.points?.[ball]?.[0], y: pose.points?.[ball]?.[1] },
        { x: pose.bounds?.left, y: pose.bounds?.top }, { x: left, y: top });
    } else if (ball === -11) {
      point = { x: Math.trunc(((left + right) | 0) / 2), y: Math.trunc(((top + bottom) | 0) / 2) };
    }
    const snapshot = pointer(state().field32ec, "field32ec");
    if (present(snapshot)) {
      call("restoreFrameRequestState", snapshot);
      const current = pointer(state().field32ec, "field32ec");
      if (present(current)) {
        call("releaseFrameRequestState", current, 1);
        state().field32ec = 0;
      }
    }
    const dx = (read("field2dcc") - point.x) | 0, dy = (read("field2dd0") - point.y) | 0;
    state().flag2dc4 = 1;
    state().field2de0 = 0;
    state().field2ddc = 0;
    state().field2de4 = 0;
    state().field2de8 = steps;
    storeFloat('field2dd4',dx / steps);
    storeFloat('field2dd8',dy / steps);
  }

  function initializeThrowRequest(rect) {
    if (present(pointer(state().field3364, "field3364"))) {
      const linked = call("isFrameRequestSwingLinked", 0x3358);
      if (typeof linked !== "boolean") fail("requires isFrameRequestSwingLinked boolean");
      if (linked) call("detachFrameRequestSwing", 0x3358);
      state().field3364 = 0;
    }
    const steps = scan(false);
    if (steps < 1) {
      setup.resetStackFudger(0x350);
      setup.resetStackFudger(0x298);
      return;
    }
    setup.setupStateAlignment(0x350, 0);
    setup.setupStateAlignment(0x298, 0);
    setup.startStateAlignment(0x350, steps);
    setup.startStateAlignment(0x298, steps);
    const difference = (older, newer, scale) => {
      const previous = object(call("getFrameRequestGlobals"), "ShlGlobals");
      const current = object(call("getFrameRequestGlobals"), "ShlGlobals");
      const next = integer(current[newer], newer), prior = integer(previous[older], older);
      return ftol(((next - prior) | 0) * scale);
    };
    let x = difference("field300", "field2f8", .4);
    let y = difference("field304", "field2fc", .4);
    x = (x + difference("field308", "field300", .1)) | 0;
    y = (y + difference("field30c", "field304", .1)) | 0;
    x = Math.max(-125, Math.min(125, x));
    y = Math.max(-125, Math.min(125, y));
    controls.setDriftTarget(0xa80, 0);
    controls.setDriftTarget(0xb38, 20);
    controls.decayToTarget(0xa80, 0, x, read("field3038"));
    controls.decayToTarget(0xb38, 0, y, read("field3038"));
  }

  return { processAlignRequest, initializeAlignRequest, initializeThrowRequest };
}
