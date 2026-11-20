import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,clearNativeReferenceTarget} from './native-reference-link.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
// Original read-only Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Full PopScript [4826c0,48535e), 11422 bytes:
// 9565982bc4b1abcd1211e827453e88bd9616b539bd885b751cf866b334eb5e61.
// Verified primary branch spans [start,end), byte count, SHA256:
// 4849e4..484a80, 156, ad299978cb1c06f20a2c0487660310a8e6ec52927b7207efa7bbabbd613ffd68
// 483129..4831b4, 139, c8273df48498c350affb80bc81eaa2fc6f30886e6beca2d57672b1e1211a7609
// 4831b4..483276, 194, 02e139691e946d8511fab33c12d4762e04102143d58db9be5f8fd34f7220f563
// 483e5c..483ef8, 156, 7a1ab0b117e6c0917446d0f063d7393a70bcdabef883a52f7535296ec8646539
// 483ef8..483f21, 41, 844340e6dda528def951d2fd8f47ba442ef86701129b77596798b95b71f7e8e1
// 4847b9..4847f7, 62, 5e38337cf3e27113a1bb274ec82ae76bd8006f3df68fbffba614dc1c5ec12c10
// 4837ca..4837fb, 49, b0f4e18ecbbf335fb69430cac659e9ab21e2849b5adc83a3b18582088c73c39e
// 4837fb..483849, 78, 91ba3baca91547837f4806ea6656cd826d4b5ba6c694a7087a57f14a9d425263
// 4098f0..4098f1, 1, ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e
// Jump/selector tables 485360..4854b4, 340,
// ee7b573cc580469c045e1065cc075fccefdd7270811e8dbaffad9ad7173a48cb.
// Pins: 483131=8bbeb8310000 (3f frame captured BEFORE its sole operand);
// 484a6c=899eb8310000 (08 stores start AFTER all three operands);
// 483eac=896f0c (target store BEFORE virtual attach);
// 483ec9=8a863a2d0000 (auto-length flag AFTER attach);
// 483ee6=2bc3,483ee9=2bc2,483eeb=d1f8 (wrapped, truncating half-height);
// 4098f0=c3 (0a diagnostic is a genuine no-op).
// 48323f=e84cb5ffff (GetGlueBall); 483244=8b8e80300000 (Ballz reload AFTER);
// 48324a=50,48324b=57,483250=53,483251=52 (ball,to,from,hidden result);
// 483252=e85920fdff (GetRawOffset); 48325f=89964c320000,
// 483265=8b5004,483268=895104,48326b=8b4008 (interleaved xyz read/store).
//
// Primary dispatch only. 08 returns true after storing frame/blend operands;
// its CALLER MUST yield to 484a86, unlike every other handled opcode here.
// No suffix, UpdateSwing or Fudger calls occur here. 07 belongs to
// native-stack-controller-commands. Explicit raw-offset opcode 36 is separate
// from the common frame suffix, not implied by "blendToFrame".
// readOperand owns active-stack cursor and shared RAND, including ignored args.
//
// Synchronous actor-first callbacks, required only when reached:
// resolveSpatialSprite(actor, signedSelector) -> native owner or stable key|null.
// Shared heap owners default to the original +118 selector, intrusive reference
// assignment and +28 frame rectangle; explicit callbacks retain precedence.
// assignSpatialReference(actor, 0x3358, key|null) and
// clearSpatialReference(actor, 0x3358) own the shared native linked-reference
// helper: exact unlink/target store/virtual attach, not copied link records.
// Canonical links/target: execution.field335c/field3360/field3364;
// scriptReferences.selfNodes["0x3358"] is the stable self-node identity.
// getFrameRect(actor) -> borrowed {bottom,top} signed i32, read in that order.
// getStackPlaybackGlueBall(actor, signedSelector) -> signed ball.
// getSpatialRawOffset(actor, resources, fromFrame, toFrame, ball) -> {x,y,z},
// signed i32s. 36 reads all three operands, resolves ball, THEN reloads canonical
// execution.field3080 (opaque Ballz object), and calls the raw helper with that
// exact receiver. Returned coordinates are read/stored one at a time, not copied.
// Canonical execution fields: flag2d3a (u8), field2d3c (signed length),
// field31b8, field3244/3248 (frame/blend), field2f8c/2f90 (motion pair),
// field324c/3250/3254 (offset), field304c (pivot). No constructor defaults.
export const NATIVE_SPATIAL_OPCODES = Object.freeze([
  0x40000008, 0x4000000a, 0x4000000c, 0x40000010, 0x40000036, 0x4000003f,
  0x40000040, 0x40000042, 0x4000005e, 0x4000005f, 0x40000060,
]);

export function createNativeSpatialCommands(actor, world) {
  const fail = message => { throw new Error(`Native spatial commands ${message}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const integer = (value, name, low = -0x80000000, high = 0x7fffffff) => {
    if (!Number.isInteger(value) || value < low || value > high) {
      fail(`requires ${name} in ${low}..${high}`);
    }
    return value === 0 ? 0 : value;
  };
  const state = () => record(actor?.execution, "actor.execution");
  const call = (name, ...args) => {
    if(world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)){
      if(name==='resolveSpatialSprite')return createNativeScriptSpriteSelection(world).invoke(actor,state().field0,0x118,args[0]);
      if(name==='assignSpatialReference')return createNativeReferenceLink(world).assign(state()[`field${args[0].toString(16)}`],args[1]);
      if(name==='clearSpatialReference')return clearNativeReferenceTarget(state()[`field${args[0].toString(16)}`]);
      if(name==='getFrameRect')return createNativeFramePointVirtuals(world).invoke(actor,state().field0,0x28);
    }
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };

  function execute(opcode, readOperand, context) {
    if (!NATIVE_SPATIAL_OPCODES.includes(opcode)) return false;
    const operand = () => {
      if (typeof readOperand !== "function") fail("requires readOperand");
      return integer(readOperand(), "signed i32 operand");
    };
    switch (opcode) {
      case 0x40000008: {
        const frame = operand(), blendFrame = operand(), amount = operand();
        state().field31b8 = frame;
        state().field3244 = blendFrame;
        state().field3248 = amount;
        break;
      }
      case 0x4000000c:
        call("clearSpatialReference", 0x3358);
        break;
      case 0x40000010: {
        const selector = operand(), target = call("resolveSpatialSprite", selector);
        if (target !== null && (nativeRuntimeMemoryFor(actor) ? !nativeRuntimeMemoryFor(target) : (typeof target !== "string" || target.length === 0))) {
          fail("requires native sprite owner or stable sprite key, or null");
        }
        call("assignSpatialReference", 0x3358, target);
        if (integer(state().flag2d3a, "flag2d3a", 0, 255) !== 0) {
          const rect = record(call("getFrameRect"), "frame rectangle");
          const bottom = integer(rect.bottom, "rectangle.bottom");
          const top = integer(rect.top, "rectangle.top");
          state().field2d3c = Math.trunc(((bottom - top) | 0) / 2) | 0;
        }
        break;
      }
      case 0x40000036: {
        const from = operand(), to = operand(), selector = operand();
        const ball = integer(call("getStackPlaybackGlueBall", selector), "glue ball");
        const resources = record(state().field3080, "field3080 Ballz reference");
        const offset = record(call("getSpatialRawOffset", resources, from, to, ball), "raw offset");
        state().field324c = integer(offset.x, "raw offset.x");
        state().field3250 = integer(offset.y, "raw offset.y");
        state().field3254 = integer(offset.z, "raw offset.z");
        break;
      }
      case 0x4000003f:
      case 0x40000040: {
        const frame = opcode === 0x4000003f
          ? integer(state().field31b8, "field31b8") : operand();
        const amount = operand();
        state().field2f8c = frame;
        state().field2f90 = amount;
        state().field324c = 0;
        state().field3250 = 0;
        state().field3254 = 0;
        break;
      }
      case 0x40000042: {
        const value = operand();
        state().field304c = value;
        break;
      }
      default:
        operand();
    }
    return true;
  }

  return { execute };
}
