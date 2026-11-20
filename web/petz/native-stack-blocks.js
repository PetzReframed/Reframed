import {createNativeStackEffects} from './native-stack-effects.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import { resolveNativeStack } from "./native-stack-storage.js";

// Original read-only Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// PeFile/capstone-verified primary PopScript spans [start,end), bytes, SHA256:
// 482b45..482de6, 673, d172452bf6f2e2f10a2e88b4676cedf715a15fb701d5d349d8318a8f0ec84a35
// 482de6..482dfc, 22, a63d89a3b028ff904a52e6ed85d7b735fb95beeedda62b0d3ce09c50b0ed1938
// 4838ab..48391e, 115, 949452fa7303c4ee2aaec10874fd0c5bebac03626637ecce6d9430e961aca753
// Primary jump/selector tables 485360..4854b4, 340:
// ee7b573cc580469c045e1065cc075fccefdd7270811e8dbaffad9ad7173a48cb.
// Block table 4854c4..4854dc, 24:
// 9ffda92dbdb9f9e8b7737bda87ec4daba639b4a0852779c61c7d1c2a35622281.
// Pins: 482bc6=c1f802; 482bcf=f7f9; 482d01=899884000000;
// 482d7a=89bc96ec2f0000; 482d9f=898ec02f0000;
// 482da5=89bc86982f0000; 482dbe=898496c42f0000;
// 4838c8=49; 4838f4=899198000000; 483904=e887aeffff.
//
// Primary commands only, not a tick. readOperand() owns cursor/RAND handling.
// Raw execution DWORDs are field<hex offset>, NOT parallel block arrays:
// result[depth] at 2fec+4*depth, count[depth] at 2f98+4*depth,
// position[depth] at 2fc4+4*depth, depth at 2fc0. Aliases are intentional:
// writing count[10] replaces depth BEFORE the position index is reloaded.
// Only aligned DWORDs 2f98..3010 are projected. Reached reads need signed
// values; writes need no old value. Other memory fails, preserving prior writes.
// Cursor-only saves use savedPositions[0..9]; known adjacent scalar aliases
// (+58, +84..+98) use the SAME stack record. The +9c pointer is not a DWORD.
//
// Reached synchronous callbacks (no fallback implementations):
// skipStackLoop(actor, stack): shared native SkipToEndOfLoop, owns cursor.
// evaluateStackCondition(actor, type, parameter) -> signed DWORD, not boolean.
// nextRandom() -> raw MSVCRT sample 0..32767, shared with operand RAND.
// getStackPlaybackOtherPet(actor) -> other actor or null. 54/5a ignore it;
// 58 dereferences it and therefore explicitly fails on null.
// notifyStackPlaybackOtherPet(actor, other): other's vtable+a0(actor).
// getStackPlaybackGlueBall(actor, -1) -> signed ball, only a REPEATING 12.
// That result is written to caller context.glueBall for the frame suffix.
// Assertion at 482dd4 is an explicit failure, never fabricated success.
// Minimal block-only JSON queue (merge with the command core's required state):
// {"execution":{"field2fc0":0},"stackReset":{"activeStack":"main","stacks":{"main":{"words":[1073741909,2,7,1073741909,2,8,1073741841,9,1073741841,10],"field90":10,"field98":0,"field84":-1,"savedPositions":[]}}}}
// Successive caller frame yields: 7,8,8,9,7,8,8,9,10. No RNG/callbacks needed.
export const NATIVE_STACK_BLOCK_OPCODES = Object.freeze([
  0x40000011, 0x40000012, 0x40000054, 0x40000055, 0x40000056,
  0x40000057, 0x40000058, 0x40000059, 0x4000005a,
]);

export function createNativeStackBlocks(actor, world, evaluateCondition) {
  const fail = message => { throw new Error(`Native stack blocks ${message}.`); };
  const integer = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) {
      fail(`requires signed DWORD ${name}`);
    }
    return value;
  };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const active = () => {
    const data = record(actor?.stackReset, "actor.stackReset");
    if (data.activeStack === null || data.activeStack === undefined) fail("requires activeStack");
    return record(resolveNativeStack(data, data.activeStack), "active stack");
  };
  const call = (name, ...args) => {
    if(name==='evaluateStackCondition'&&world?.[name]===undefined&&evaluateCondition!==undefined)return evaluateCondition(args[1],args[2]);
    if(world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)&&name==='skipStackLoop')return createNativeStackEffects(actor,world).skipToEndOfLoop(args[1]);
    if (world?.[name] === undefined && nativeRuntimeMemoryFor(actor) && ["getStackPlaybackOtherPet", "notifyStackPlaybackOtherPet"].includes(name))
      return createNativeScriptSpriteSelection(world).hostServices[name](...args);
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const field = (base, depth) => {
    const offset = (base + Math.imul(depth, 4)) >>> 0;
    if (offset < 0x2f98 || offset > 0x3010) {
      fail(`unprojected block DWORD +${offset.toString(16)}`);
    }
    return `field${offset.toString(16)}`;
  };
  const savedCell = (stack, depth) => {
    const offset = (0x5c + Math.imul(depth, 4)) >>> 0;
    if (offset >= 0x5c && offset <= 0x80) {
      if (!Array.isArray(stack.savedPositions)) fail("requires stack.savedPositions");
      return [stack.savedPositions, (offset - 0x5c) / 4];
    }
    if (offset === 0x58 || (offset >= 0x84 && offset <= 0x98)) {
      return [stack, `field${offset.toString(16)}`];
    }
    fail(`unprojected saved cursor DWORD +${offset.toString(16)}`);
  };

  function execute(opcode, readOperand, context) {
    if (!NATIVE_STACK_BLOCK_OPCODES.includes(opcode)) return false;
    const state = record(actor?.execution, "actor.execution");
    const read = name => integer(state[name], name);
    const depth = () => read("field2fc0");
    const operand = () => {
      if (typeof readOperand !== "function") fail("requires readOperand");
      return integer(readOperand(), "operand");
    };
    const skip = () => call("skipStackLoop", actor, active());
    if (opcode === 0x40000054) {
      call("getStackPlaybackOtherPet", actor);
      state.field1d8 = 2;
      return true;
    }
    if (opcode === 0x40000011 || opcode === 0x40000012) {
      let level = depth();
      if (level === 0) return true;
      const countField = field(0x2f98, level), count = read(countField);
      if (count !== 999) state[countField] = (count - 1) | 0;
      level = depth();
      if (read(field(0x2f98, level)) <= 0) state.field2fc0 = (level - 1) | 0;
      else {
        const stack = active(), position = read(field(0x2fc4, level));
        stack.field98 = position;
        if (opcode === 0x40000012) {
          const ball = integer(call("getStackPlaybackGlueBall", actor, -1), "glue ball");
          record(context, "context").glueBall = ball;
        }
      }
      return true;
    }
    let result, listen = false;
    switch (opcode) {
      case 0x40000055: result = operand(); break;
      case 0x40000056: {
        const type = operand(), parameter = operand();
        result = integer(call("evaluateStackCondition", actor, type, parameter), "condition result");
        break;
      }
      case 0x40000057: {
        const threshold = operand(), sample = call("nextRandom");
        if (!Number.isInteger(sample) || sample < 0 || sample > 32767) {
          fail("requires nextRandom sample 0..32767");
        }
        result = (sample >> 2) % 100 < threshold ? 1 : 0;
        break;
      }
      case 0x40000058: {
        const other = record(call("getStackPlaybackOtherPet", actor), "other pet");
        const status = integer(record(other.execution, "other.execution").field1d8, "other.field1d8");
        if (status !== 3 && status !== 4) listen = true;
        else {
          result = 0;
          call("notifyStackPlaybackOtherPet", actor, other);
          const status = read("field1d8");
          if (status === 3) state.field1d8 = 1;
          else if (status === 4) state.field1d8 = 2;
        }
        break;
      }
      case 0x40000059: {
        const name = field(0x2fec, depth());
        result = read(name) === 0 ? 1 : 0;
        state[name] = result;
        break;
      }
      case 0x4000005a:
        call("getStackPlaybackOtherPet", actor);
        state.field1d8 = 2;
        listen = true;
        break;
    }
    if (listen) {
      result = 999;
      let stack = active();
      const level = (integer(stack.field84, "stack.field84") + 1) | 0;
      stack.field84 = level;
      const cursor = integer(stack.field98, "stack.field98");
      const [storage, key] = savedCell(stack, level);
      storage[key] = cursor;
      skip();
      state.field3050 = read("field2d64");
      state.field3054 = integer(active().field98, "stack.field98");
      state.field3058 = read("field302c");
      stack = active();
      const [saved, index] = savedCell(stack, integer(stack.field84, "stack.field84"));
      stack.field98 = integer(saved[index], "saved cursor");
      stack.field84 = (integer(stack.field84, "stack.field84") - 1) | 0;
    }
    state[field(0x2fec, depth())] = result;
    if (result === 0) skip();
    else {
      const level = (depth() + 1) | 0;
      state.field2fc0 = level;
      state[field(0x2f98, level)] = result;
      const stack = active(), positionDepth = depth();
      const position = integer(stack.field98, "stack.field98");
      state[field(0x2fc4, positionDepth)] = position;
      if (depth() >= 10) fail("reached native block-depth assertion at 0x482dd4");
    }
    return true;
  }
  return { execute };
}
