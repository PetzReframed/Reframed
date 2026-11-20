import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeBallzDwords} from './native-ballz-storage.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativeStackScheduling} from './native-stack-scheduling.js';
import {createNativeActionTransitions} from './native-action-transitions.js';
import { resolveNativeStack } from "./native-stack-storage.js";

// Original read-only Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Primary 2e: [48330f,483355), 70 bytes,
// ea58bc01c3c3aa71c30da8f6dfd51da62c410f3c20bd98f470011de59a30b695.
// Primary 27/28/29: [483355,483740), 1003 bytes,
// 64a1195a76bc08c1103b987b7d35d14b2b3df4c262796c1b80008e812e3b9b55.
// SetLastScriptIndex: [47e6a0,47e6be), 30 bytes,
// d4b3128f13a0fe7c1e6239dc5b870a849c11f3af79f4e969c8ae61d3c022fd81.
// InsertElement: [48d870,48d8c2), 82 bytes,
// 37b6569903817f12e4996d7b413773dd8ed8486a98d330715a5d3e163fd760ee.
// Pins: 48349a=ff9230010000 (PushStackList, NOT SaveState);
// 483527=ff92ac000000 (each repetition passes the SAME EBP base index);
// 483548=e853b1ffff, 483563=e838b1ffff (store final EDI on self/peer);
// 4835d0=898898000000 (scan starts at pre-push logical size);
// 4836cd=47 (minimum insertion is post-read cursor PLUS ONE);
// 48371c=e84fa10000; 48d8b4=898690000000 (size before inserted word).
//
// Uses the mutable execution/stackReset model. lastScriptIndices is the +33fc
// backing array; execution.field339c is its signed logical count. Neither it
// nor stack.words is grown. savedPositions models ten embedded cursor cells.
// readOperand owns active-stack reload, mutable cursor updates, and native RNG,
// including speculative lookahead whose cursor (but NOT RNG) may be restored.
// Reached-only synchronous world callbacks, actor first:
// pushStackList(), pushStoredAction(action, baseIndex, 0)->signed index,
// pushTransitionToNeutralPos(position), pushTransitionToAction(action),
// getStackPlaybackOtherPet()->actor|null (called twice for nonnull peers),
// queueStackWords(words), walkFramesBackwards(stack,count)->signed index,
// getStackVerbOperandCount(opcode)->signed count, skipStackOperands(stack,count).
// primaryActionDiagnostic(code, detail) records a native diagnostic and permits
// its native continuation; absent callback throws at that exact branch. Codes:
// recall-unset, dialog-no-frame, dialog-clamped. No fabricated action or frame.
export const NATIVE_PRIMARY_ACTION_OPCODES = Object.freeze([
  0x40000027, 0x40000028, 0x40000029, 0x4000002e,
]);

export function createNativePrimaryActionCommands(actor, world) {
  const fail = message => { throw new Error(`Native primary action commands ${message}.`); };
  const signed = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) {
      fail(`requires signed DWORD ${name}`);
    }
    return value;
  };
  const record = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  const array = (value, name) => {
    if (!Array.isArray(value)) fail(`requires ${name}`);
    return value;
  };
  // Shared-heap actors keep the +33fc DWORD vector natively (47e6a0 writes it).
  const lastScriptIndices = (owner, data) => data.lastScriptIndices ?? (nativeRuntimeMemoryFor(owner) ? nativeBallzDwords(owner.execution.field33fc) : undefined);
  const cell = (values, index, name) => {
    array(values, name);
    if (index < 0 || index >= values.length) fail(`${name}[${index}] outside physical capacity`);
    return signed(values[index], `${name}[${index}]`);
  };
  const put = (values, index, value, name) => {
    array(values, name);
    if (index < 0 || index >= values.length) fail(`${name}[${index}] outside physical capacity`);
    values[index] = value;
  };
  const active = () => {
    const data = record(actor?.stackReset, "actor.stackReset");
    if (data.activeStack === null || data.activeStack === undefined) fail("requires activeStack");
    return record(resolveNativeStack(data, data.activeStack), "active stack");
  };
  const read = (stack, name) => signed(stack[name], `stack.${name}`);
  const call = (name, ...args) => {
    if(world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)&&name==="pushStackList")return createNativeStackScheduling(actor,world).pushStackList();
    if(world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)&&name==="pushTransitionToAction")return createNativeActionTransitions(actor,world).pushTransitionToAction(...args); //48334b: ScriptSprite::PushTransitionToAction 480440
    if(world?.[name]===undefined&&nativeRuntimeMemoryFor(actor)&&name==="getStackPlaybackOtherPet")return createNativeScriptSpriteSelection(world).hostServices.getStackPlaybackOtherPet(actor,...args); //47c9e0: Pet+118(3)
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const diagnostic = (code, detail) => {
    if (typeof world?.primaryActionDiagnostic !== "function") fail(`native diagnostic ${code}`);
    call("primaryActionDiagnostic", code, detail);
  };
  const cursorCell = (stack, depth, value, writing) => {
    if (depth < 0 || depth >= 10) fail("saved cursor depth outside slots 0..9");
    if (writing) put(stack.savedPositions, depth, value, "savedPositions");
    else return cell(stack.savedPositions, depth, "savedPositions");
  };
  const saveCursor = () => {
    const stack = active(), depth = (read(stack, "field84") + 1) | 0;
    stack.field84 = depth;
    cursorCell(stack, depth, read(stack, "field98"), true);
  };
  const popCursor = restore => {
    const stack = active();
    if (restore) stack.field98 = cursorCell(stack, read(stack, "field84"), undefined, false);
    stack.field84 = (read(stack, "field84") - 1) | 0;
  };

  function setLastScriptIndex(action, index, other = actor) {
    signed(action, "action");
    const state = record(other?.execution, "actor.execution");
    if (action >= signed(state.field339c, "field339c")) return;
    const data = record(other.stackReset, "actor.stackReset");
    put(lastScriptIndices(other, data), action, signed(index, "last script index"), "lastScriptIndices");
  }

  function insertElement(stack, word, index) {
    record(stack, "stack");
    signed(index, "insert index");
    // Native SHL wraps the byte count; memmove shifts overlapping words right.
    const count = (read(stack, "field90") - index) & 0x3fffffff;
    const words = array(stack.words, "stack.words");
    if (count > 1048576) fail("insert copy exceeds 1048576-word budget");
    for (let offset = count - 1; offset >= 0; offset--) {
      const source = cell(words, index + offset, "stack.words");
      put(words, index + offset + 1, source, "stack.words");
    }
    const length = read(stack, "field90"), destination = array(stack.words, "stack.words");
    stack.field90 = (length + 1) | 0;
    put(destination, index, signed(word, "insert word"), "stack.words");
  }

  function execute(opcode, readOperand, context) {
    if (!NATIVE_PRIMARY_ACTION_OPCODES.includes(opcode)) return false;
    const operand = () => {
      if (typeof readOperand !== "function") fail("requires readOperand");
      return signed(readOperand(), "operand");
    };
    const action = operand();
    if (opcode === 0x4000002e) {
      call("pushStackList");
      call("pushTransitionToAction", action);
      return true;
    }
    const repeats = operand();
    saveCursor();
    const next = operand();
    let dialogFrames = 0, start = 0;
    if (next === 0x4000000e) dialogFrames = operand();
    popCursor(next !== 0x4000000d && next !== 0x4000000e);
    if (repeats > 0) {
      call("pushStackList");
      start = read(active(), "field90");
      let baseIndex = -1, lastIndex = -1;
      if (opcode === 0x40000028) {
        const data = record(actor?.stackReset, "actor.stackReset");
        const stored = cell(lastScriptIndices(actor, data), action, "lastScriptIndices");
        if (stored < 0) diagnostic("recall-unset", { action, index: stored });
        else baseIndex = stored;
      }
      for (let remaining = repeats; remaining > 0; remaining--) {
        lastIndex = signed(call("pushStoredAction", action, baseIndex, 0), "stored action return");
      }
      if (opcode === 0x40000029) {
        setLastScriptIndex(action, lastIndex);
        const other = call("getStackPlaybackOtherPet");
        if (other !== null) {
          record(other, "other pet or null");
          const reachedOther = call("getStackPlaybackOtherPet");
          record(reachedOther, "second other pet");
          setLastScriptIndex(action, lastIndex, reachedOther);
        }
      }
    }
    const queueDialog = () => call("queueStackWords", [0x4000000d, 0x40000063]);
    if (next === 0x4000000d) {
      if (repeats === 0) call("pushStackList");
      queueDialog();
    } else if (next === 0x4000000e) {
      saveCursor();
      active().field98 = start;
      let iterations = 0;
      do {
        if (++iterations > 4096) fail("dialog scan exceeded bounded progress");
        const word = operand();
        if (word < 0x40000000) break;
        const count = signed(call("getStackVerbOperandCount", word), "verb operand count");
        call("skipStackOperands", active(), count);
        const stack = active();
        if (read(stack, "field90") <= read(stack, "field98")) break;
      } while (true);
      const stack = active();
      if (read(stack, "field90") <= read(stack, "field98")) {
        diagnostic("dialog-no-frame", { start });
        popCursor(true);
        queueDialog();
      } else {
        const minimum = (read(stack, "field98") + 1) | 0;
        popCursor(true);
        let insertion = signed(call("walkFramesBackwards", active(), dialogFrames), "frame index");
        if (insertion < minimum) {
          diagnostic("dialog-clamped", { missing: (minimum - insertion) | 0 });
          insertion = minimum;
        }
        insertElement(active(), 0x4000000d, insertion);
      }
    }
    if (repeats !== 0) {
      const state = record(actor?.execution, "actor.execution");
      call("pushTransitionToNeutralPos", signed(state.field3028, "field3028"));
    }
    return true;
  }

  return { execute, setLastScriptIndex, insertElement };
}
