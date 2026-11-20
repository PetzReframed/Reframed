import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// Original Petz 5.exe SHA-256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab
// Stack::SaveState 0048d780..0048d7eb (108 bytes):
// e5cc689a57e7cf3c875c6fe47a1b76086a76a53111e775130c3da45405ec1f9d
// Stack::RestoreState 0048d7f0..0048d86f (128 bytes):
// ef5947f4a7b9b4cd78614af333bf503b5f9e9b1f69b0f9748b554060d171ccad
// Pins: 0048d78c=8b4b04; 0048d78f=8d7358; 0048d799=b912000000;
// 0048d7b9=89448b30; 0048d803=895304; 0048d83d=c1e102;
// 0048d842=c1e902; 0048d866=c70600000000.
//
// Extends the reset/queue raw stack with field4 (full-state depth, initially 0),
// savedStates (+08, ten header pointers), savedWords (+30, ten data pointers),
// field58, field88 and field8c. Pointer tables may start as [].
// Each header allocation is exactly 18 DWORDs, +58..+9c:
// field58, savedPositions[0..9] (+5c..+80), field84, field88, field8c,
// field90, field94, field98, words (an array identity or null pointer).
// The first 17 entries are signed DWORDs. All ten cursor cells must be explicit,
// including inactive cells. field84 is the INDEPENDENT cursor-only depth (-1);
// reset's inline cursor helpers at 0047e8dc/0047e9a8 are NOT these methods.
// words is the +9c allocation: its POINTER, not a clone, IS in the header.
//
// Save allocates/copies header, allocates/copies live data, then increments +4.
// Restore decrements +4, copies header, nulls its freed slot, copies saved data
// into the RESTORED words allocation, then nulls its freed slot. Cursor storage
// and tables retain identity; words returns to its saved identity. No allocation
// is shortened or cleared (tables can fill new slots).
// Copies are forward, preserving aliases and completed writes on failure.
// Uncopied backing tails and other properties remain untouched. Neither helper
// compresses, initializes missing fields, resets cursors, or grows words.
// SHL 2 / SHR 2 makes the data count field90 & 0x3fffffff, not a signed clamp.
// Full-state indices outside0..9 remain explicit backing boundaries. Legacy
// Array traces retain their1,048,576-word budget; shared heap copies use actual
// allocated backing and the native wrapped DWORD byte count.
const headerFields = ["field84", "field88", "field8c", "field90", "field94", "field98"];
const fail = message => { throw new Error(`Native stack state malformed memory: ${message}.`); };
const integer = (value, name) => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) {
    fail(`${name} must be a signed DWORD`);
  }
  return value;
};
const record = stack => {
  if (!stack || typeof stack !== "object" || Array.isArray(stack)) fail("stack record is required");
};
const array = (value, name) => {
  if (!Array.isArray(value)) fail(`${name} allocation is required`);
  return value;
};
const pointer = value => value === null ? null : array(value, "words pointer");
const index = depth => {
  integer(depth, "field4");
  if (depth < 0 || depth >= 10) fail("full-state depth is outside slots 0..9");
  return depth;
};
const cell = (words, offset, name) => {
  array(words, name);
  if (offset >= words.length) fail(`${name}[${offset}] is outside allocation`);
  return integer(words[offset], `${name}[${offset}]`);
};
const put = (words, offset, word, name) => {
  array(words, name);
  if (offset >= words.length) fail(`${name}[${offset}] is outside allocation`);
  words[offset] = word;
};
const count = stack => {
  const size = integer(stack.field90, "field90") & 0x3fffffff;
  if (size > 1048576) fail("copy exceeded the 1048576-word budget");
  return size;
};
const heapCount = stack => integer(stack.field90, "field90") & 0x3fffffff;
const slot = (stack, name, depth) => {
  index(depth);
  return array(stack[name], name);
};
const copy = (source, destination, length) => {
  for (let i = 0; i < length; i++) {
    const word = cell(source, i, "source words");
    put(destination, i, word, "destination words");
  }
};

// Runtime storage copies the original DWORDs, including pointer tokens and
// untouched cursor cells. Resolve pointers only when the native body dereferences
// them. In particular, a zero-length copy does not inspect either pointer.
function copyHeapWords(heap, destination, destinationOffset, source, sourceOffset, length) {
  for (let i = 0; i < length; i++) {
    const input = heap.bytes(source, sourceOffset + i * 4, 4);
    const word = new DataView(input.buffer, input.byteOffset, 4).getUint32(0, true);
    const output = heap.bytes(destination, destinationOffset + i * 4, 4);
    new DataView(output.buffer, output.byteOffset, 4).setUint32(0, word, true);
  }
}
function saveHeapState(stack, heap) {
  //48d787 allocates before reading the live depth or validating its destination.
  const allocation = heap.hostServices.allocateNativePetConstruction(0x48);
  let depth = integer(stack.field4, "field4");
  slot(stack, "savedStates", depth)[depth] = allocation;
  depth = integer(stack.field4, "field4");
  copyHeapWords(heap, slot(stack, "savedStates", depth)[depth], 0, stack, 0x58, 18);
  const words = heap.hostServices.allocateNativePetConstruction(heapCount(stack) * 4);
  depth = integer(stack.field4, "field4");
  slot(stack, "savedWords", depth)[depth] = words;
  const length = heapCount(stack);
  depth = integer(stack.field4, "field4");
  const destinations = slot(stack, "savedWords", depth);
  if (length !== 0) {
    const source = heap.readPointer(stack, 0x9c), destination = destinations[depth];
    copyHeapWords(heap, destination, 0, source, 0, length);
  }
  stack.field4 = (integer(stack.field4, "field4") + 1) | 0;
}
function restoreHeapState(stack, heap) {
  let depth = (integer(stack.field4, "field4") - 1) | 0;
  stack.field4 = depth;
  copyHeapWords(heap, stack, 0x58, slot(stack, "savedStates", depth)[depth], 0, 18);
  depth = integer(stack.field4, "field4");
  const headers = slot(stack, "savedStates", depth), header = headers[depth];
  if (header !== null) {
    heap.hostServices.freeNativePetConstruction(header);
    headers[depth] = null;
  }
  const length = heapCount(stack);
  depth = integer(stack.field4, "field4");
  const sources = slot(stack, "savedWords", depth);
  if (length !== 0) {
    const destination = heap.readPointer(stack, 0x9c), source = sources[depth];
    copyHeapWords(heap, destination, 0, source, 0, length);
  }
  depth = integer(stack.field4, "field4");
  const saved = slot(stack, "savedWords", depth), words = saved[depth];
  if (words !== null) {
    heap.hostServices.freeNativePetConstruction(words);
    saved[depth] = null;
  }
}

export function saveNativeStackState(stack) {
  record(stack);
  const heap = nativeRuntimeMemoryFor(stack);
  if (heap) return saveHeapState(stack, heap);
  let depth = integer(stack.field4, "field4");
  slot(stack, "savedStates", depth)[depth] = new Array(18);
  depth = integer(stack.field4, "field4");
  const header = slot(stack, "savedStates", depth)[depth];
  put(header, 0, integer(stack.field58, "field58"), "saved header");
  const positions = stack.savedPositions;
  for (let i = 0; i < 10; i++) {
    put(header, i + 1, cell(positions, i, "savedPositions"), "saved header");
  }
  for (let i = 0; i < headerFields.length; i++) {
    put(header, i + 11, integer(stack[headerFields[i]], headerFields[i]), "saved header");
  }
  put(header, 17, pointer(stack.words), "saved header");
  const allocation = new Array(count(stack));
  depth = integer(stack.field4, "field4");
  slot(stack, "savedWords", depth)[depth] = allocation;
  const length = count(stack);
  depth = integer(stack.field4, "field4");
  const source = stack.words;
  const destination = slot(stack, "savedWords", depth)[depth];
  copy(source, destination, length);
  stack.field4 = (integer(stack.field4, "field4") + 1) | 0;
}

export function restoreNativeStackState(stack) {
  record(stack);
  const heap = nativeRuntimeMemoryFor(stack);
  if (heap) return restoreHeapState(stack, heap);
  let depth = (integer(stack.field4, "field4") - 1) | 0;
  stack.field4 = depth;
  const header = slot(stack, "savedStates", depth)[depth];
  stack.field58 = cell(header, 0, "saved header");
  const positions = stack.savedPositions;
  for (let i = 0; i < 10; i++) {
    put(positions, i, cell(header, i + 1, "saved header"), "savedPositions");
  }
  for (let i = 0; i < headerFields.length; i++) {
    stack[headerFields[i]] = cell(header, i + 11, "saved header");
  }
  if (header.length <= 17) fail("saved header[17] is outside allocation");
  stack.words = pointer(header[17]);
  depth = integer(stack.field4, "field4");
  const headers = slot(stack, "savedStates", depth);
  if (headers[depth] !== null) headers[depth] = null;
  const length = count(stack);
  depth = integer(stack.field4, "field4");
  const destination = stack.words;
  const source = slot(stack, "savedWords", depth)[depth];
  copy(source, destination, length);
  depth = integer(stack.field4, "field4");
  const saved = slot(stack, "savedWords", depth);
  if (saved[depth] !== null) saved[depth] = null;
}
