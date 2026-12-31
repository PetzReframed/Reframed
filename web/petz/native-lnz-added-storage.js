// Layout views over caller-owned LnZ arrays. Parsers/averaging use flattened
// DWORD storage; pose/sizing consumers use records. These views never copy,
// initialize or resize it. Each field access checks only its reached slot.
// Existing live record arrays remain unchanged for established callers.
const addedRows = new WeakMap(), projectionRows = new WeakMap(), moveRows = new WeakMap();
const fail = name => { throw new Error(`Native LnZ record storage requires ${name}.`); };
function row(cache, storage, index, width, name, xyz) {
  if (!Number.isSafeInteger(index) || index < 0) fail(`${name}[${index}]`);
  if (Array.isArray(storage)) {
    const result = storage[index];
    if (!result || typeof result !== "object" || Array.isArray(result)) fail(`${name}[${index}] live record`);
    return result;
  }
  if (!(storage instanceof Int32Array)) fail(`${name} live DWORD or record array`);
  const base = index * width;
  let rows = cache.get(storage);
  if (!rows) { rows = new Map(); cache.set(storage, rows); }
  const existing = rows.get(index);
  if (existing !== undefined) return existing;
  const access = (target, property, offset) => Object.defineProperty(target, property, {
    enumerable: true,
    get() { if (base + offset >= storage.length) fail(`${name}[${index}] DWORD${offset}`); return storage[base + offset]; },
    set(value) {
      if (base + offset >= storage.length) fail(`${name}[${index}] DWORD${offset}`);
      if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
      storage[base + offset] = value;
    },
  });
  const result = {};
  for (let word = 0; word < width; word++) {
    if (xyz && word === 1) {
      const coordinates = Array(3);
      for (let axis = 0; axis < 3; axis++) access(coordinates, axis, axis + 1);
      Object.defineProperty(result, "field4", {value: coordinates, enumerable: true});
    } else access(result, `field${(word * 4).toString(16)}`, word);
  }
  rows.set(index, result);
  return result;
}
export const nativeLnzAddedDefinition = (storage, index) => row(addedRows, storage, index, 14, "field15110", true);
// Dynamic sizing reads only the final DWORD of each 0x38-byte definition.
export function nativeLnzAddedSizeReference(storage, index) {
  if (!ArrayBuffer.isView(storage) || !(storage instanceof Int32Array) ||
      !Number.isSafeInteger(index) || index < 0) return nativeLnzAddedDefinition(storage, index).field34;
  const word = index * 14 + 13;
  if (word >= storage.length) fail(`field15110[${index}] DWORD13`);
  return storage[word];
}
// A packed Move or Project rule in the raw-frame loop. A rotation or
// ball-count lookup can change the next word, so check each as it is read.
export function nativeLnzRuleWord(storage, index, move, column) {
  const at = index * (move ? 5 : 3) + column;
  if (at >= storage.length) fail(`${move ? "field12908" : "field1b270"}[${index}] DWORD${column}`);
  return storage[at];
}
export const nativeLnzProjectionDefinition = (storage, index) => row(projectionRows, storage, index, 3, "field1b270", false);
export const nativeLnzMoveDefinition = (storage, index) => row(moveRows, storage, index, 5, "field12908", false);
