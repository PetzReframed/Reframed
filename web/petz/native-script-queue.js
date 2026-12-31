import { resolveNativeStack, nativeStackWords, readPlaybackWord } from "./native-stack-storage.js";

// Native bodies through final RET (no alignment or jump tables):
// 00481340: 93 bytes, 49bae8f68e32a617f336b3c6fa21b8c9584ab56bba8fb0e48b97a043d22aa7dd
// 00481020: 728 bytes, b5815d25336795716be186c12b5d90f5dc0258b4a37e4bd88842890150f8b9d0
// 0048d870: 82 bytes, 37b6569903817f12e4996d7b413773dd8ed8486a98d330715a5d3e163fd760ee
// 0048d730: 79 bytes, aa890bf2f4ca9ed12fc5b13514fd8f4a2056de3f2ee15bda88364c0cdadce902
// Pins: 00481376=83ff1e7ce7; 00481391=ff92a4000000;
// 0048102c=e8ffc60000; 00481083=81bdc02d000096000000;
// 004812e2=8b44241848894424180f8544fdffff;
// 0048d89a=ff1588735a00; 0048d8ba=8914b9.
//
// Uses native-stack-reset's actor.stackReset identities and records. words.length
// is physical backing capacity, NOT field90 (logical end) or field94 (watermark).
// Provide backing words in advance; none of these native bodies allocates a stack,
// grows its storage, selects a slot, or calls InsertElement from PushScript.
// Null/unallocated slots and unsafe memory accesses fail instead of inventing
// allocation or selection. All successful writes retain the backing array.
//
// Random sequence operands use actor.execution.field2dc0 and
// actor.stackReset.selectorValues (the signed DWORD table at +33f4).
// Only reached values are validated: trailing input/backing/table cells are inert.
// texture-body's immutable operand/sequence helpers validate unreachable words
// and copy selectors, so cannot implement these ordered, in-place native effects.
//
// Only sequenceToEnd/Start need synchronous world callbacks:
// getStackRawFrame(actor, resources, frame) -> {fieldc: unsigned 16-bit flags}
// releaseStackRawFrame(actor, resources, frame) -> ignored.
// resources is the current actor.stackReset.resources identity (native +3080).
// Optional getStackQueueResources(actor) supplies the actual Ballz receiver.
// Capture flags before release; retain that resource through the paired release.
// Callbacks may mutate actor/stack/input; subsequent native reads see mutations.
// Exceptions preserve completed native writes; no rollback, pump, or playback.
//
// Integration: world.queueStackWords = (_, words) => queue.queueStackWords(words);
// world.compressStack = (_, stack) => queue.compressStack(stack).
// Compression uses the shared helper's signed/wrapped cursor semantics and
// 1,048,576-word copy budget; insertion and queue expansion remain capped at 4096.
export const NATIVE_STACK_QUEUE_WORD_LIMIT = 31;

export function createNativeScriptQueue(actor, world) {
  const fail = message => { throw new Error(`Native script queue ${message}.`); };
  const integer = (value, name, low = -2147483648, high = 2147483647) => {
    if (!Number.isInteger(value) || value < low || value > high) fail(`requires ${name} in ${low}..${high}`);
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
  const state = record(actor?.execution, "actor.execution");
  const data = () => record(actor.stackReset, "actor.stackReset");
  const selectedStack = () => {
    const records = data(), identity = records.activeStack;
    if (identity === null || identity === undefined) fail("requires an allocated activeStack");
    return record(resolveNativeStack(records, identity), "allocated active stack record");
  };
  const read = (words, index) => {
    integer(index, "word index", 0, words.length - 1);
    return integer(readPlaybackWord(words, index), "signed word");
  };
  const storage = stack => array(record(stack, "stack record").words, "stack.words");
  const end = stack => integer(stack.field90, "stack.field90", 0, storage(stack).length);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== "function") fail(`requires ${name}`);
    const result = world[name](actor, ...args);
    if (result && typeof result.then === "function") fail(`requires synchronous ${name}`);
    return result;
  };
  const compressStack = compressNativeStack;
  function insertElement(stack, word, position) {
    integer(word, "inserted word");
    const words = storage(stack), length = end(stack);
    integer(position, "insertion position", 0, length);
    if (length >= words.length) fail("exceeds backing capacity");
    if (length - position > 4096) fail("exceeds bounded insertion (4096 moved words)");
    for (let i = length; i > position; i--) words[i] = read(words, i - 1);
    stack.field90 = length + 1;
    words[position] = word;
  }
  // sourceOffset represents a native interior pointer without copying the source.
  function pushScript(words, length, stack = selectedStack(), sourceOffset = 0) {
    array(words, "script words");
    integer(length, "script length");
    compressStack(stack);
    let cursor = sourceOffset, dispatches = 0, writes = 0;
    const take = () => read(words, cursor++);
    const operand = () => {
      const token = take();
      if (token !== 0x4000002f) return token;
      const low = take(), high = take(), span = Math.max(1, (high - low + 1) | 0);
      let index = integer(state.field2dc0, "field2dc0");
      if (index >= 150) state.field2dc0 = index = 0;
      integer(index, "selector index", 0, 149);
      const sample = read(array(nativeStackWords(data().selectorValues), "selectorValues"), index);
      state.field2dc0 = index + 1;
      return (sample % span + low) | 0;
    };
    const append = word => {
      if (++writes > 4096) fail("exceeds bounded expansion (4096 words)");
      const words = storage(stack), length = end(stack);
      if (length >= words.length) fail("exceeds backing capacity");
      words[length] = word;
      stack.field90 = length + 1;
    };
    // Native length counts dispatches, not consumed DWORDs, and is a do/while.
    // Even zero/negative lengths read once and can terminate on END.
    do {
      if (++dispatches > 4096) fail("exceeds bounded dispatch (4096 commands)");
      const token = take();
      if (token === 0x40000063) return;
      if (token === 0x40000033) {
        let first = operand();
        const last = operand(), step = last < first ? -1 : 1;
        do {
          append(first);
          first = (first + step) | 0;
        } while (step < 0 ? last <= first : first <= last);
      } else if (token === 0x40000034 || token === 0x40000035) {
        let frame = operand();
        const step = token === 0x40000034 ? 1 : -1, mask = step > 0 ? 2 : 1;
        for (;;) {
          append(frame);
          const resource = record(typeof world?.getStackQueueResources === "function"
            ? call("getStackQueueResources") : data().resources, "resources");
          const raw = record(call("getStackRawFrame", resource, frame), "raw frame");
          const flags = integer(raw.fieldc, "raw frame.fieldc", 0, 65535);
          call("releaseStackRawFrame", resource, frame);
          if (flags & mask) break;
          frame = (frame + step) | 0;
        }
      } else {
        append(token);
      }
      length = (length - 1) | 0;
    } while (length !== 0);
  }
  function queueStackWords(words) {
    array(words, "script words");
    const copied = [read(words, 0)];
    // The first argument is copied unconditionally; the terminator check begins
    // at argument TWO, and native storage fits the first plus 30 more words.
    for (let index = 1; index < NATIVE_STACK_QUEUE_WORD_LIMIT; index++) {
      const word = read(words, index);
      copied.push(word);
      if (word === 0x40000063) break;
    }
    pushScript(copied, copied.length, selectedStack());
  }
  return { queueStackWords, pushScript, insertElement, compressStack };
}
import { compressNativeStack } from "./native-stack-compress.js";
