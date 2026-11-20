import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePlaybackContext} from './native-playback-context.js';
import { createNativeFudgerControls } from "./native-fudger-controls.js";
import { createNativeFudgerSetup } from "./native-fudger-setup.js";

// Original read-only x86 Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Primary PopScript verified spans [start,end), byte count, SHA256:
// 48391e..483c8a, 876, d517a889ab4ec14ce0677c252803558f7de46c6f5d1aef72903cd5a07ab98e4d
// 483cdc..483e5c, 384, 8927ebaa138036a8dae593f3554308424d2d61cbdde3bcfdbd1b7cc130bd8070
// 484720..4847b9, 153, 1f57872bd49eb19c099926882f41138245332ce744415eb78b1b686adf1a9786
// Jump/selector tables 485360..4854b4, 340,
// ee7b573cc580469c045e1065cc075fccefdd7270811e8dbaffad9ad7173a48cb.
// Pins: 483d1f=c6403400 (byte clear); 483b83=897808 (mode clear);
// 483d5b=e840d6ffff (selection BEFORE default-aim operands);
// 483e40=55535052 (braking, damping, steps, rate pushes);
// 484720=c786c82d0000f4ffffff, 48472a=c686c52d000001 (before operands).
//
// This is only primary dispatch, not a tick or secondary-stack interpreter.
// Native primary has no limits/decay/swing controller calls. Do not synthesize
// them from other interpreters. 0b remains in native-stack-playback.js.
// readOperand() owns active-stack capture, cursor writes and native RAND.
// world.updateRequestedFudgerList(actor, signedType) must synchronously select
// existing actor.stackReset.requestedFudgers identities (native-playback-context).
// Shared-heap actors default to the recovered selection body; no copied lists,
// default controller fields or pre-scans.
// All scalar operands are captured ONCE; only the 59 pointer slots are read
// per iteration. Null skips a target; holes and missing reached state fail.
export const NATIVE_STACK_CONTROLLER_OPCODES = Object.freeze([
  0x40000007, 0x4000000f, 0x40000030, 0x40000031, 0x40000037,
  0x40000038, 0x40000039, 0x4000003a, 0x4000003b, 0x4000005b, 0x4000005c,
]);

export function createNativeStackControllerCommands(actor, world) {
  const controls = createNativeFudgerControls(actor, world);
  const setup = createNativeFudgerSetup(actor, world);
  const fail = message => { throw new Error(`Native stack controller commands ${message}.`); };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const signed = value => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
      fail("requires signed i32 operand");
    }
    return value === 0 ? 0 : value;
  };
  const select = type => {
    if (world?.updateRequestedFudgerList === undefined && nativeRuntimeMemoryFor(actor)) return createNativePlaybackContext(actor,world).updateRequestedFudgerList(type);
    if (typeof world?.updateRequestedFudgerList !== "function") {
      fail("requires updateRequestedFudgerList");
    }
    const result = world.updateRequestedFudgerList(actor, type);
    if (result && typeof result.then === "function") fail("requires synchronous updateRequestedFudgerList");
  };
  const each = apply => {
    const pointers = record(actor?.stackReset, "actor.stackReset").requestedFudgers;
    if (!Array.isArray(pointers) || pointers.length < 59) {
      fail("requires requestedFudgers backing for 59 pointers");
    }
    for (let index = 0; index < 59; index++) {
      let key = pointers[index];
      if (key === null) continue;
      const memory = nativeRuntimeMemoryFor(key);
      if (memory) {
        if (memory !== nativeRuntimeMemoryFor(actor) || memory.owner(key) !== memory.owner(actor)) fail('owning Fudger receiver');
        const offset = memory.bytes(key).byteOffset - memory.bytes(actor).byteOffset;
        const name = `0x${offset.toString(16)}`;
        if (actor.fudgers[name] !== key) fail('canonical Fudger receiver');
        key = name;
      }
      if (typeof key !== "string" || !/^0x[0-9a-f]+$/.test(key)) {
        fail(`requires requestedFudgers[${index}] identity or null`);
      }
      const offset = Number(key);
      if (offset > 0xffffffff || `0x${offset.toString(16)}` !== key) {
        fail(`requires canonical Fudger identity at requestedFudgers[${index}]`);
      }
      apply(offset, key);
    }
  };

  function execute(opcode, readOperand) {
    if (!NATIVE_STACK_CONTROLLER_OPCODES.includes(opcode)) return false;
    if (opcode === 0x40000007) {
      const state = record(actor?.execution, "actor.execution");
      state.field2dc8 = -12;
      state.flag2dc5 = 1;
    }
    const operand = () => {
      if (typeof readOperand !== "function") fail("requires readOperand");
      return signed(readOperand());
    };
    const type = operand();
    if (opcode === 0x40000037) {
      select(type);
      const rate = operand(), steps = operand(), damping = operand(), braking = operand();
      each(offset => controls.setDefaultAimRate(offset, rate, steps, damping, braking));
      return true;
    }
    if (opcode === 0x40000007 || (opcode >= 0x40000038 && opcode <= 0x4000003b)) {
      const value = operand();
      select(type);
      const method = {
        [0x40000007]: setup.setupStateAlignment,
        [0x40000038]: controls.setDriftTarget,
        [0x40000039]: controls.setAimRate,
        [0x4000003a]: controls.setAimTarget,
        [0x4000003b]: controls.setFudgerNow,
      }[opcode];
      each(offset => method(offset, value));
      return true;
    }
    select(type);
    each((offset, key) => {
      switch (opcode) {
        case 0x4000000f:
          record(actor?.fudgers?.[key], `actor.fudgers["${key}"]`).field34 = 0;
          break;
        case 0x40000030: setup.resetStackFudger(offset); break;
        case 0x40000031: controls.resume(offset); break;
        case 0x4000005b:
          record(actor?.fudgers?.[key], `actor.fudgers["${key}"]`).field8 = 0;
          break;
        case 0x4000005c: controls.suspend(offset); break;
      }
    });
    return true;
  }

  return { execute };
}
