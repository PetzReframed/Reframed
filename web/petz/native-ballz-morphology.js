import { NATIVE_HEAD_FLAGS } from "./native-base-ball-sizes.js";
import { nativeLnzAddedDefinition } from "./native-lnz-added-storage.js";

// MorphAddedBallz4545e0..454907,807bytes, original EXE SHA256
//908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab;
// body dc2d52fb2f94f2c7a6c3747adc5ccb9a11f2422934a604a9b74ea652295ca5de.
// Direct captured Ballz receiver; no owner adjustment, allocation or callbacks.
// Requires existing shared Ballz fields and LnZ field15110 definitions (flat
// fourteen-DWORD rows or live record views). Mutates coordinates, sizes,
// activity, active end, masks, dirty byte and permutation in native order.
// Value is a signed DWORD at the API, but native FILD zero extends it to64 bits.
// Mask changes alone trigger reordering. Errors retain the reached writes.
function roundedInteger(value) {
  const integer = Number.isFinite(value) && value >= -(2 ** 63) && value < 2 ** 63 ? Math.trunc(value) | 0 : 0;
  if (value > 0) return value - integer < 0.5 ? integer : (integer + 1) | 0;
  if (value < 0) return integer - value < 0.5 ? integer : (integer - 1) | 0;
  return 0;
}
export function createNativeBallzMorphology(world) {
  const fail = name => { throw new Error(`Native Ballz morphology requires ${name}.`); };
  const object = (value, name) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) fail(name);
    return value;
  };
  const integer = (value, name) => {
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail(`signed ${name}`);
    return value;
  };
  const slot = (values, index, name) => {
    if ((!Array.isArray(values) && !(values instanceof Int32Array)) ||
        !Number.isInteger(index) || index < 0 || index >= values.length) fail(`${name}[${index}]`);
    return values;
  };
  const read = (values, index, name) => integer(slot(values, index, name)[index], `${name}[${index}]`);
  const write = (values, index, value, name) => { slot(values, index, name)[index] = value; };
  const own = node => object(node.field184, "own field184");
  const definition = (params, index) => nativeLnzAddedDefinition(params.field15110, index);
  const row = (rows, index) => slot(rows, index, "field7b38")[index];
  const copyOffset = (source, destination) => {
    for (let axis = 0; axis < 3; axis++) write(destination, axis, read(source, axis, "field4"), "field7b38 row");
  };

  function morphAddedBallz(actor, node, group, value, force) {
    const previous = read(node.field988, integer(group, "group"), "field988");
    if (previous === -1) return;
    integer(value, "value");
    if (previous === value && !force) return;
    const scale = (value >>> 0) * 0.01;
    write(node.field988, group, value, "field988");
    let params = own(node);
    node.field10c0 = 0;
    let index = 0;
    if (integer(params.fieldc, "own fieldc") > 0) {
      const activity = node.field9cc, offsets = node.field7b38;
      do {
        const def = definition(params, index);
        if (integer(def.field2c, "field2c") === group) {
          const destination = row(offsets, index);
          copyOffset(def.field4, destination);
          if (integer(def.field34, "field34") < 0) {
            const size = integer(def.field24, "field24");
            const base = integer(node.field150, "field150");
            write(node.field188, (base + index) | 0, roundedInteger(size * scale), "field188");
          }
          // Native loads Y before storing rounded X, and Z before storing Y.
          const x = read(destination, 0, "field7b38 row");
          const y = read(destination, 1, "field7b38 row");
          write(destination, 0, roundedInteger(x * scale), "field7b38 row");
          const z = read(destination, 2, "field7b38 row");
          write(destination, 1, roundedInteger(y * scale), "field7b38 row");
          write(destination, 2, roundedInteger(z * scale), "field7b38 row");
        }
        const rowGroup = integer(def.field2c, "field2c");
        const activityValue = read(node.field988, rowGroup, "field988");
        write(activity, index, activityValue, "field9cc");
        let included = activityValue > 0;
        if (!included) {
          const base = integer(node.field150, "field150");
          const category = read(own(node).field74, (base + index) | 0, "field74");
          if (category < 0 || category >= NATIVE_HEAD_FLAGS.length) fail(`head category ${category}`);
          included = NATIVE_HEAD_FLAGS[category] !== 0;
        }
        if (included) node.field10c0 = (index + 1) | 0;
        index = (index + 1) | 0;
        params = own(node);
      } while (index < integer(params.fieldc, "own fieldc"));
    }
    params = own(node);
    const groups = integer(params.field1510c, "field1510c");
    let low = 0, high = 0;
    if (groups > 0) {
      const weights = node.field988;
      for (let group = 0; group < groups; group++) {
        if (read(weights, group, "field988") > 0) {
          if (group < 32) low |= 1 << group;
          else high |= 1 << ((group - 32) & 31);
        }
      }
    }
    if (low !== integer(node.field10c4, "field10c4") || high !== integer(node.field10c8, "field10c8")) {
      const owner = object(node.fieldc, "owner");
      const base = integer(node.field150, "field150");
      const added = integer(node.field10c0, "field10c0");
      const counts = object(owner.field184, "owner.field184");
      const count = (base + added) | 0;
      const total = (integer(counts.fieldc, "owner fieldc") + integer(counts.field8, "owner field8")) | 0;
      node.field78e8 = 1;
      if (count > 0) {
        const map = node.field9a20;
        for (let index = 0; index < count; index++) {
          const previous = read(map, index, "field9a20");
          if (previous >= count) {
            for (let candidate = count; candidate < total; candidate++) {
              if (read(map, candidate, "field9a20") < count) {
                write(map, index, read(map, candidate, "field9a20"), "field9a20");
                write(map, candidate, previous, "field9a20");
                break;
              }
            }
          }
        }
      }
    }
    node.field10c4 = low;
    node.field10c8 = high;
  }

  return { morphAddedBallz, hostServices: { morphAddedBallz } };
}
