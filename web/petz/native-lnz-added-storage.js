// Layout views over caller-owned LnZ arrays. Parsers/averaging use flattened
// DWORD storage; pose/sizing consumers use records. These views never copy,
// initialize or resize it. Each field access checks only its reached slot.
// Existing live record arrays remain unchanged for established callers.
const cache = new WeakMap();
const fail = name => { throw new Error(`Native LnZ record storage requires ${name}.`); };
function row(storage, index, width, name, xyz) {
  if (!Number.isSafeInteger(index) || index < 0) fail(`${name}[${index}]`);
  if (Array.isArray(storage)) {
    const result = storage[index];
    if (!result || typeof result !== "object" || Array.isArray(result)) fail(`${name}[${index}] live record`);
    return result;
  }
  if (!(storage instanceof Int32Array)) fail(`${name} live DWORD or record array`);
  const base = index * width;
  let layouts = cache.get(storage);
  if (!layouts) { layouts = new Map(); cache.set(storage, layouts); }
  const identity = `${width}:${index}`;
  if (layouts.has(identity)) return layouts.get(identity);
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
  layouts.set(identity, result);
  return result;
}
export const nativeLnzAddedDefinition = (storage, index) => row(storage, index, 14, "field15110", true);
// Dynamic sizing reads only the final DWORD of each 0x38-byte definition.
export function nativeLnzAddedSizeReference(storage, index) {
  if (!ArrayBuffer.isView(storage) || !(storage instanceof Int32Array) ||
      !Number.isSafeInteger(index) || index < 0) return nativeLnzAddedDefinition(storage, index).field34;
  const word = index * 14 + 13;
  if (word >= storage.length) fail(`field15110[${index}] DWORD13`);
  return storage[word];
}
export const nativeLnzProjectionDefinition = (storage, index) => row(storage, index, 3, "field1b270", false);
export const nativeLnzMoveDefinition = (storage, index) => row(storage, index, 5, "field12908", false);
