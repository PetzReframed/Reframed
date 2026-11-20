import { NATIVE_HEAD_FLAGS } from './native-base-ball-sizes.js';
import { nativeLnzClothingPointerView } from './native-lnz-clothing-construction.js';
import { createNativeLnzAddedClothingGeometry, nativeLnzAddedClothingData } from './native-lnz-clothing-added-geometry.js';

// Added clothing virtual+10 4286b0 and virtual+14 428ae0. The binding is an
// actual Ballz receiver: record.fieldc8.fieldc.field184 is its live LnZ.
// Temporary56/40-byte vectors always allocate, including malloc(0). They
// preserve forward DWORD copies and native unwind registration boundaries.
// Host services, synchronous with this=world: allocateNativePetConstruction
// and freeNativePetConstruction. Native exceptions alone unwind owned members;
// a reached backing/service error retains the original operation's prefix.
const fail = name => { throw new Error(`Native added clothing attachment requires ${name}.`); };
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail('signed DWORD');
  return value;
};
const key = offset => `field${offset.toString(16)}`;
const nil = value => value === null || value === 0;
const get = (pointer, word) => nativeLnzAddedClothingData(pointer).getInt32(word * 4, true);
const put = (pointer, word, value) => nativeLnzAddedClothingData(pointer).setInt32(word * 4, value, true);
const cell = (record, field) => ({ get value() { return record[field]; }, set value(value) { record[field] = value; } });
const root = binding => {
  const lnz = binding?.fieldc?.field184;
  if (!lnz || typeof lnz !== 'object') fail('bound Ballz fieldc.field184 LnZ');
  return lnz;
};

export function createNativeLnzAddedClothingAttachment(world) {
  const geometry = createNativeLnzAddedClothingGeometry(world);
  const call = (name, ...args) => {
    if (typeof world?.[name] !== 'function') fail(name);
    const result = world[name].call(world, ...args);
    if (result && typeof result.then === 'function') fail(`synchronous ${name}`);
    return result;
  };
  function zero(pointer, first, count, stride) {
    const size = Math.imul(count, stride) >>> 0;
    if (!size) return;
    const data = nativeLnzAddedClothingData(pointer), start = Math.imul(first, stride) | 0;
    for (let at = 0; at < size; at += 4) data.setInt32(start + at, 0, true);
  }
  function copy(destination, source, count, words) {
    for (let row = 0; row < count; row++) for (let word = 0; word < words; word++) put(destination, row * words + word, get(source, row * words + word));
  }
  function construct(source, offset, stride, count) {
    const vector = { field0: null, field4: count, field8: count };
    const allocation = call('allocateNativePetConstruction', Math.imul(count, stride) >>> 0);
    const initial = vector.field4; vector.field0 = allocation;
    zero(allocation, 0, initial, stride);
    const copied = vector.field4, input = source[key(offset)], output = vector.field0;
    copy(output, input, copied, stride / 4);
    return vector;
  }
  function resize(vector, requested, stride) {
    if (requested > vector.field8) {
      const previous = vector.field0, capacity = Math.max((vector.field8 * 2) | 0, 1, requested);
      vector.field8 = capacity;
      const allocation = call('allocateNativePetConstruction', Math.imul(capacity, stride) >>> 0);
      const initial = vector.field4; vector.field0 = allocation;
      zero(allocation, 0, initial, stride);
      copy(vector.field0, previous, vector.field4, stride / 4);
      if (!nil(previous)) call('freeNativePetConstruction', previous);
    }
    const previous = vector.field4;
    if (requested > previous) zero(vector.field0, previous, (requested - previous) | 0, stride);
    //519180 is a real no-op; negative requested sizes remain signed values.
    vector.field4 = requested;
  }
  function free(vector) {
    if (!nil(vector.field0)) { call('freeNativePetConstruction', vector.field0); vector.field0 = null; }
  }
  function attach(record) {
    let adds, lines, state = -1;
    try {
      adds = construct(record, 0x100, 56, signed(record.field104));
      const lineCount = signed(record.field118); state = 0;
      lines = construct(record, 0x114, 40, lineCount);
      const binding = record.fieldc8; state = 1;
      const lnz = root(binding);
      for (let index = 0; index < adds.field4; index++) {
        const pointer = adds.field0, row = index * 14, remaps = record.fieldf4;
        let parent = get(pointer, row);
        if (index === 0) {
          parent = Math.abs(parent) | 0; put(pointer, row, parent);
          if (signed(lnz.field18) === 0) {
            put(pointer, row, 0); put(pointer, row + 3, 0); put(pointer, row + 2, 0); put(pointer, row + 1, 0);
          }
          parent = get(pointer, row);
          const base = signed(lnz.field8);
          if (parent >= base) {
            const input = lnz.field15110, at = ((parent - base) | 0) * 14;
            put(pointer, row, get(input, at));
            const x = get(pointer, row + 1), dx = get(input, at + 1), y = get(pointer, row + 2);
            put(pointer, row + 1, (x + dx) | 0);
            put(pointer, row + 2, (y + get(input, at + 2)) | 0);
            const dz = get(input, at + 3); put(pointer, row + 3, (get(pointer, row + 3) + dz) | 0);
          }
        } else {
          const at = parent * 14;
          put(pointer, row, get(pointer, at));
          const dx = get(pointer, at + 1), x = get(pointer, row + 1), y = get(pointer, row + 2);
          put(pointer, row + 1, (x + dx) | 0);
          put(pointer, row + 2, (y + get(pointer, at + 2)) | 0);
          const dz = get(pointer, at + 3); put(pointer, row + 3, (get(pointer, row + 3) + dz) | 0);
        }
        const category = get(lnz.field74, get(pointer, row));
        if (category < 0 || category >= NATIVE_HEAD_FLAGS.length) fail('native body category table index');
        if (NATIVE_HEAD_FLAGS[category]) put(pointer, row + 10, 20);
        if (signed(lnz.field18) === 0) for (const word of [4, 5]) {
          const color = get(pointer, row + word);
          if (color >= 10 && color < 150) put(pointer, row + word, Math.trunc((color - 10) / 10) * 10 + 12);
        }
        const group = get(pointer, row + 7);
        let mapped = -1;
        if (group >= 0) {
          mapped = get(lnz.fieldffd8, group);
          if (mapped < 0) {
            const count = signed(lnz.fieldffd4);
            mapped = count > 0 ? get(lnz.fieldffd8, group % count) : 0;
            // Warning4098f0 is a verified RET.
          }
        }
        const texture = get(pointer, row + 12); put(pointer, row + 7, mapped);
        let replacement = -1;
        if (texture >= 0) {
          const pointers = nativeLnzClothingPointerView(record.fieldd0);
          if (!Array.isArray(pointers) || texture >= pointers.length || pointers[texture] === undefined) fail('allocated texture pointer backing');
          if (!nil(pointers[texture])) replacement = (signed(record.fieldcc) + texture) | 0;
        }
        put(pointer, row + 12, replacement);
        if (signed(lnz.field18) !== 0) {
          const indexToCopy = get(remaps, index);
          if (indexToCopy >= 0) {
            put(pointer, row + 4, get(lnz.fieldd7d4, indexToCopy));
            put(pointer, row + 7, get(lnz.fieldf7d4, get(remaps, index)));
          }
        }
      }
      if (signed(lnz.field18) !== 0) {
        resize(adds, signed(record.fieldec), 56);
        resize(lines, signed(record.fieldf0), 40);
      }
      record.field110 = adds.field4; record.field124 = lines.field4;
      const parameters = {};
      for (const offset of [0, 4, 8, 12]) Object.defineProperty(parameters, key(offset), { get: () => record[key(0xdc + offset)] });
      geometry.insert(lnz, parameters, adds, cell(record, 'field10c'), lines, cell(record, 'field120'));
      state = 0; free(lines);
      state = -1; free(adds);
    } catch (error) {
      if (!Number.isInteger(error?.nativeCode)) throw error;
      if (state === 1) {
        state = 0;
        try { free(lines); } catch (cleanupError) {
          if (Number.isInteger(cleanupError?.nativeCode)) free(adds);
          throw cleanupError;
        }
      }
      if (state === 0) free(adds);
      throw error;
    }
  }
  function detach(record) {
    const lineCount = signed(record.field124), lineStart = signed(record.field120);
    const count = signed(record.field110), start = signed(record.field10c), lnz = root(record.fieldc8);
    geometry.remove(lnz, start, count, lineStart, lineCount);
  }
  return { attach, detach };
}
