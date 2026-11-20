import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES} from './native-script-sprite-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";
import { resolveNativeStack } from "./native-stack-storage.js";
import { nativeScriptActionRecords, nativeScriptActionWord } from "./native-script-action-storage.js";

// Native bodies, inclusive final RET, excluding alignment:
// 0057f980: 35 bytes, db507a479ce486e64969eda8376e215f9a4e2ca86f57d3f1c6b2f92968d7452b
// 0047e820: 1302 bytes, a949b2da1c90754f9b0e7c802ce10494892d7f51fcd96376c0a7c961ed0633e2
// Pins: 0057f989=e8f2a1eeff; 0047e855=8a8e14300000; 0047e89c=ff9084000000;
// 0047ea70=0fbf4010; 0047ec92=e899ea0000; 0047ed26=ff9190000000.
//
// execution contains only raw scalars; actor.stackReset owns serializable pointer
// identities, stack records, action records, resource fields and capturedValues.
// World callbacks implement the unported synchronous calls, never fake playback.
// Shape: {activeStack:"main", stackSlots:["main"], stacks:{main:{
//   field84:-1, field90:1, field94:1, field98:0,
//   savedPositions:[], words:[0x40000001]}},
//   normalActions:[{field8:0,fieldc:0,field10:0,field14:0}], specialActions:[],
//   resources:{field8:1,field322c:0,field150:1}, capturedValues:[]}.
// activeStack/stackSlots replace pointers at +3418/+3400; null is native NULL.
// Actions are +33a0/+33ac records; resources flatten +3080's nested resource
// count/default (+8/+322c) and the outer instance count (+150).
// Required only when reached, all callbacks receive actor first:
// resetStackFudger(actor, 0x1828), resolveStackRand(actor, stack)->signed word,
// getStackVerbOperandCount(actor, opcode)->signed count,
// skipStackOperands(actor, stack, count), compressStack(actor, stack),
// queueStackWords(actor, words), getStackResetGlobals(actor),
// resetStack(actor, 0, 5) (virtual dispatch; wire back to resetStack).
// ResolveRand/Skip own cursor changes; Compress/queue own native stack mutation.
// script-vm's local evaluation stack and texture-body's immutable operand reader
// cannot replace this mutable stack: the latter validates even unreachable words.
export function createNativeStackReset(actor, world) {
  if (!actor || !actor.execution || typeof actor.execution !== "object") {
    throw new Error("Native stack reset requires actor.execution.");
  }
  const state = actor.execution;
  const integer = (value, name, low = -2147483648, high = 2147483647) => {
    if (!Number.isInteger(value) || value < low || value > high) {
      throw new Error(`Native stack reset requires ${name} in ${low}..${high}.`);
    }
    return value;
  };
  const read = name => integer(state[name], name);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") throw new Error(`Native stack reset requires ${name}.`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") {
      throw new Error(`Native stack reset requires synchronous ${name}.`);
    }
    return result;
  };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`Native stack reset requires ${name}.`);
    }
    return value;
  };
  const array = (value, name) => {
    if (!Array.isArray(value)) throw new Error(`Native stack reset requires ${name}.`);
    return value;
  };
  const data = () => record(actor.stackReset, "actor.stackReset");
  const active = () => {
    const records = data();
    if (records.activeStack === null || records.activeStack === undefined) {
      throw new Error("Native stack reset requires activeStack.");
    }
    return record(resolveNativeStack(records, records.activeStack), "active stack record");
  };
  const stackRead = (stack, name) => integer(stack[name], `stack.${name}`);
  const action = () => {
    const index = read("field3030");
    const ordinary = index < read("field33a4");
    const records = data();
    const table = array(nativeScriptActionRecords(ordinary ? records.normalActions : records.specialActions), "action table");
    return record(table[ordinary ? index : (index - 100000) | 0], "action record");
  };
  const actionRead = name => {
    const row = action();
    const value = name === "field10" || name === "field14"
      ? nativeScriptActionWord(row, parseInt(name.slice(5), 16)) : row[name];
    return name === "field10" || name === "field14"
      ? integer(value, `action.${name}`, -32768, 32767) : integer(value, `action.${name}`);
  };
  const resourceRead = name => {
    if (!nativeRuntimeMemoryFor(actor)) return integer(record(data().resources, "resources")[name], `resources.${name}`);
    //47ea78/47eb46/47eb6b: native Ballz -> source -> LnZ, not a
    // separately populated resource summary. Each reached lookup stays live.
    const ballz = record(state.field3080, "Ballz field3080");
    const owner = name === "field150" ? ballz
      : record(record(ballz.fieldc, "Ballz source").field184, "Ballz source LnZ");
    return integer(owner[name], `Ballz resource.${name}`);
  };
  const saveCursor = () => {
    const stack = active();
    const depth = stackRead(stack, "field84");
    const cursor = stackRead(stack, "field98");
    integer(depth, "saved cursor depth", -1, 8);
    const saved = array(stack.savedPositions, "stack.savedPositions");
    stack.field84 = depth + 1;
    saved[depth + 1] = cursor;
  };
  const restoreCursor = () => {
    const stack = active();
    const depth = integer(stackRead(stack, "field84"), "saved cursor depth", 0, 9);
    const saved = array(stack.savedPositions, "stack.savedPositions");
    stack.field98 = integer(saved[depth], "saved cursor");
    stack.field84 = depth - 1;
  };
  const scan = capture => {
    let count = 0, iterations = 0;
    const visited = new Map();
    // Type zero is a native do/while: it reads once even at logical end.
    while (!capture || stackRead(active(), "field98") < stackRead(active(), "field90")) {
      const stack = active();
      const cursor = stackRead(stack, "field98");
      let positions = visited.get(stack);
      if (!positions) visited.set(stack, positions = new Set());
      if (positions.has(cursor) || ++iterations > 4096) {
        throw new Error("Native stack reset scan exceeded bounded progress.");
      }
      positions.add(cursor);
      const words = array(stack.words, "stack.words");
      integer(cursor, "stack word cursor", 0, words.length - 1);
      let word = integer(words[cursor], "stack word");
      if (word === 0x4000002f) {
        word = integer(call("resolveStackRand", stack), "resolveStackRand result");
      } else {
        stack.field98 = (cursor + 1) | 0;
      }
      if (word === 0x40000001 || word === 0x40000016) break;
      if (word >= 0x40000000) {
        const operands = integer(call("getStackVerbOperandCount", word), "verb operand count");
        call("skipStackOperands", active(), operands);
      } else if (capture) {
        const size = read("field2df0");
        if (size < 100) {
          const values = array(data().capturedValues, "capturedValues");
          integer(size, "captured value index", 0, 99);
          state.field2df0 = size + 1;
          values[size] = word;
        }
        count = (count + 1) | 0;
      }
      if (stackRead(active(), "field98") >= stackRead(active(), "field90")) break;
    }
    return count;
  };
  const resetSelectedStack = () => {
    state.field2fc0 = 0;
    state.flag3015 = 0;
    state.field2d64 = 0;
    const records = data();
    const slots = array(records.stackSlots, "stackSlots");
    if (slots[0] === undefined) throw new Error("Native stack reset requires stackSlots[0].");
    records.activeStack = slots[0];
    if (records.activeStack !== null) {
      const stack = active();
      stack.field98 = 0;
      stack.field90 = 0;
    }
    const index = read("field3030");
    state.flag2dc4 = 0;
    state.flag2dc5 = 0;
    return index;
  };
  function executeScriptStack(type, flags) {
    integer(type, "type");
    integer(flags, "flags");
    state.field2fc0 = 0;
    state.field1d8 = 0;
    if (type === 0) {
      saveCursor();
      scan(false);
      const end = stackRead(active(), "field98");
      restoreCursor();
      const stack = active();
      const maximum = stackRead(stack, "field94");
      stack.field90 = end;
      if (maximum < end) stack.field94 = end;
      call("compressStack", active());
      const selected = read("field2d64");
      if (selected !== 0) {
        const records = data();
        const slots = array(records.stackSlots, "stackSlots");
        integer(selected, "selected stack index", 0, slots.length - 1);
        const first = slots[0], chosen = slots[selected];
        if (first === undefined || chosen === undefined) {
          throw new Error("Native stack reset requires selected stack identities.");
        }
        slots[selected] = first;
        slots[0] = chosen;
        state.field2d64 = 0;
        records.activeStack = chosen;
      }
      state.field3028 = read("field3030") < 0 ? read("field302c") : actionRead("fieldc");
      call("queueStackWords", [0x4000000b, 0, 0x40000032, -1, 0x40000003, 0x40000063]);
      return;
    }
    if (type === 1) {
      const index = read("field3030");
      // x86 loads this BYTE even when the action WORD later makes it irrelevant.
      const flag = integer(state.flag3014, "flag3014", 0, 255);
      if ((index >= 0 && actionRead("field14") !== 0 || flag === 0) && read("field2f94") > 1) {
        const table = state.field0; //47e895 captures +84 before the recursive call.
        if(world?.resetStack===undefined&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)||table===NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES.root||table===NATIVE_MOUSE_SPRITE_TABLES.root||nativeStarterToyKind(table)!==null))invokeResetStack(table,0,5);
        else call("resetStack", 0, 5);
        return;
      }
    } else if (type !== 2) {
      return;
    }
    const index = read("field3030");
    state.field3244 = -1;
    state.field3248 = 0;
    if (index < 0) {
      state.field3028 = read("field302c");
    } else {
      saveCursor();
      state.field2df0 = 0;
      state.field2df4 = 0;
      const count = scan(true);
      restoreCursor();
      const value = actionRead(read("field2f94") < count ? "field8" : "fieldc");
      state.field302c = value;
      state.field3028 = value;
      if(world.getStackResetGlobals!==undefined)call("getStackResetGlobals");
      else {if(typeof world.getShlGlobals!=="function")throw new Error("Native stack reset requires getShlGlobals.");const globals=world.getShlGlobals();if(globals?.then)throw new Error("Native stack reset requires synchronous getShlGlobals.");}
      if (flags < read("field2df0")) state.field2df0 = flags;
      let resource = actionRead("field10");
      if (resource < 0 || resource >= resourceRead("field8")) resource = resourceRead("field322c");
      state.field2f88 = resource;
      if (type === 2) {
        state.field2df4 = 0;
        state.field2df0 = 0;
      }
    }
    const selectedAction = resetSelectedStack();
    let resource;
    if (selectedAction >= 0) {
      call("queueStackWords", [0x40000001, 0x40000063]);
      resource = actionRead("field10");
      if (resource < 0 || resource >= resourceRead("field8")) resource = resourceRead("field322c");
    } else {
      resource = resourceRead("field322c");
    }
    if (resource < 0 || resource >= resourceRead("field150")) resource = resourceRead("field322c");
    call("queueStackWords", [0x4000000b, 0, 0x40000014, resource, 0x40000063]);
    state.field2db8 = 0;
    state.flag2dbc = 0;
  }
  let depth = 0;
  function enter(type, flags, pet) {
    integer(type, "type");
    integer(flags, "flags");
    if (depth >= 32) throw new Error("Native stack reset exceeded bounded recursion.");
    depth++;
    try {
      if (pet) call("resetStackFudger", 0x1828);
      executeScriptStack(type, flags);
    } finally {
      depth--;
    }
  }
  const resetStack = (type, flags) => enter(type, flags, true);
  const resetScriptStack = (type, flags) => enter(type, flags, false);
  function invokeResetStack(table,type,flags){
    if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address))return resetStack(type,flags);
    if(table===NATIVE_SCRIPT_SPRITE_CONSTRUCTION_VTABLES.root||table===NATIVE_MOUSE_SPRITE_TABLES.root||nativeStarterToyKind(table)!==null)return resetScriptStack(type,flags);
    return call('invokeUnknownNativeStackReset',table,0x84,type,flags);
  }
  return { resetStack, resetScriptStack, invokeResetStack };
}
