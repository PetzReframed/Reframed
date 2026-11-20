// Reference copy of the Proxy record projection that native-actor-storage.js
// used before per-layout accessors. Differential tests run the same operations
// through both paths; this module is not served to the browser.
import { nativeRuntimeMemoryFor, nativeRuntimeByteAccessIsPure } from "../../web/shared/native-runtime-memory.js";

const fail = name => { throw new Error(`Native actor storage requires ${name}.`); };
const recordInfo = new WeakMap();
// Only the property spelling is invariant. Width, pointer membership, bytes and
// allocation lifetime remain live on every access.
const parsedFields = new Map();
function field(property) {
  if (typeof property !== "string") return null;
  const known = parsedFields.get(property);
  if (known !== undefined) return known;
  if (!/^(field|flag)[0-9a-f]+$/.test(property)) { if (parsedFields.size < 4096) parsedFields.set(property, null); return null; }
  const parsed = [parseInt(property.replace(/^(field|flag)/, ""), 16), property.startsWith("flag")];
  parsedFields.set(property, parsed); return parsed;
}
// A pure base-allocation access and its DataView are fixed per heap/allocation.
// Reuse still calls access() for each projection, retaining the freed check.
const pureBases = new WeakMap();
// Forwarding shape traps only record that a target gained, lost or froze own
// properties; every operation still reaches the target unchanged.
const reshaped = new WeakSet(), shapeTraps = {
  defineProperty(owner, property, descriptor) { reshaped.add(owner); return Reflect.defineProperty(owner, property, descriptor); },
  deleteProperty(owner, property) { reshaped.add(owner); return Reflect.deleteProperty(owner, property); },
  preventExtensions(owner) { reshaped.add(owner); return Reflect.preventExtensions(owner); },
  setPrototypeOf(owner, prototype) { reshaped.add(owner); return Reflect.setPrototypeOf(owner, prototype); },
};

export function createProxyHeapRecordViews(memory, allocation) {
  let bases = pureBases.get(memory), base = bases?.get(allocation);
  if (!base) {
    const access = memory.createByteAccess ? memory.createByteAccess(allocation) : () => memory.bytes(allocation);
    const backing = access(), data = new DataView(backing.buffer, backing.byteOffset, backing.byteLength);
    base = { access, backing, data, pureAccess: nativeRuntimeByteAccessIsPure(access) && nativeRuntimeMemoryFor(backing)===memory };
    if (base.pureAccess && backing === allocation) { if (!bases) pureBases.set(memory, bases = new WeakMap()); bases.set(allocation, base); }
  } else base.access();
  const { access, backing, data, pureAccess } = base;
  const pointers = new Set(), cache = new Map();
  function record(offset, length, { bytes = [], words = [], unsigned = [] } = {}) {
    if (offset < 0 || length < 0 || offset + length > backing.length) fail("allocated receiver backing");
    if (cache.has(offset)) return cache.get(offset);
    const byteFields = new Set(bytes), wordFields = new Set(words), unsignedFields = new Set(unsigned);
    const target = { backing: backing.subarray(offset, offset + length) };
    const proxy = new Proxy(target, {
      __proto__: shapeTraps,
      get(owner, property, receiver) {
        if (Reflect.has(owner, property)) return Reflect.get(owner, property, receiver);
        const parsed = field(property); if (!parsed) return undefined;
        access();
        const relative = parsed[0], flag = parsed[1], absolute = offset + relative;
        const width = flag || byteFields.has(relative) ? 1 : wordFields.has(relative) ? 2 : 4;
        if (relative + width > length) fail(`allocated ${String(property)} backing`);
        if (width === 1) return data.getUint8(absolute);
        if (width === 2) return data.getInt16(absolute, true);
        if (pointers.has(absolute)) return memory.readPointer(backing, absolute);
        return unsignedFields.has(relative) ? data.getUint32(absolute, true) : data.getInt32(absolute, true);
      },
      set(owner, property, value, receiver) {
        if (Reflect.has(owner, property)) return Reflect.set(owner, property, value, receiver);
        const parsed = field(property); if (!parsed) return Reflect.set(owner, property, value, receiver);
        access();
        const relative = parsed[0], flag = parsed[1], absolute = offset + relative;
        const width = flag || byteFields.has(relative) ? 1 : wordFields.has(relative) ? 2 : 4;
        if (relative + width > length) fail(`allocated ${String(property)} backing`);
        if (width === 1) data.setUint8(absolute, value);
        else if (width === 2) data.setInt16(absolute, value, true);
        else if (value === null || typeof value === "object" || pointers.has(absolute)) {
          pointers.add(absolute); memory.writePointer(backing, absolute, value);
        } else data.setInt32(absolute, value, true);
        return true;
      },
    });
    recordInfo.set(proxy, { target, pointers, offset, length, byteFields, wordFields, unsignedFields, narrowFields:[...byteFields,...wordFields,...unsignedFields], memory, pureAccess, backing, data, access });
    cache.set(offset, proxy); memory.bindView(proxy, allocation); return proxy;
  }
  // Binding an embedded view must not overwrite the native bytes at its start.
  const embed = (owner, property, value) => Object.defineProperty(owner, property, {
    configurable: true, enumerable: true, value, writable: true,
  });
  return { record, embed, backing, pointers };
}
