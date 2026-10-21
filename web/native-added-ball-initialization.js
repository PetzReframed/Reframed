import { NATIVE_HEAD_FLAGS } from "./native-base-ball-sizes.js";
import { createNativeFatnessOffsets } from "./native-fatness-offsets.js";
import { nativeLnzAddedDefinition } from "./native-lnz-added-storage.js";

// Petz 5.exe SHA256:
// 908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab.
// Read-only PeFile + Capstone, exclusive ends, including RET:
// InitAddedBallz 453fe0..4540d1 (241 bytes):
// 2367e9c46dbb914b570cf59ce4b12e9c849bfd9a6c941cffcaa4dc213724a856.
// MorphAddedBallz 4545e0..454907 (807 bytes):
// dc2d52fb2f94f2c7a6c3747adc5ccb9a11f2422934a604a9b74ea652295ca5de.
// Pins: 453ff4=c7868809000064000000; 453ffe=f3ab;
// 454067=896908/45406a=896904/45406d=8929 (inactive Z,Y,X);
// 45407e=8b03 (reread group AFTER size store); 454087=8b8684010000;
// 4540ae=3d00020000; 4540bc=e81f050000; 4540c7=e8642e0000;
// 45462e=89bec0100000; 4547a5=8902; 4547d3=8996c0100000;
// 45488e=c686e878000001; 4548f2=8986c4100000/4548f8=898ec8100000.
//
// initialize(nodeKey) -> undefined. Only host callback:
// getRawFrameNode(actor,nodeKey) -> LIVE XBallz, synchronous, world as `this`.
// No allocation, release, frame-constructor, texture or rendering callbacks:
// neither native routine allocates or sizes frame vectors. Storage is explicit
// and already exists. The caller owns construction and Cartesian resize calls.
// No field10cc/field544/field548/field54c/field144 writes are invented here.
//
// Child contracts, executed internally against the CAPTURED native receiver:
// MorphAddedBallz(this,0,100,true): its forced group-zero initialization slice.
// The stored f64 multiplier is exactly 1 (u32 100 * DAT_005a89e8 f64 .01);
// integer inputs round identically, without substituting preview geometry.
// SetFatness(this,50,true): real createNativeFatnessOffsets, force is essential
// even if field9214 already equals 50. No second host receiver lookup.
//
// OWN field184 supplies live signed fieldc count, field1510c group count,
// field15110 definitions (0x38-byte records), and field74 body categories.
// Definition fields: field4=[i32 X,Y,Z], field24=i32 size, field2c=i32 group,
// field34=i32 size-link selector (<0 rewrites size during the morph child).
// field150 is live signed base count. Embedded writable storage:
// field988=i32 group weights (16 reset slots), field7b38=added XYZ rows,
// field188=i32 sizes (512), field9cc=i32 activity (445), field9a20=i32
// permutation (512). Own definitions and added XYZ have 445 native slots;
// field9218 fatness storage has 512. Smaller host views are sufficient only
// when the native execution never accesses their unavailable slots.
// Child publishes field10c0=last active OR head-category added index + 1,
// not an active population count; masks field10c4/field10c8 are signed DWORDs.
// Mask change sets field78e8=1 (otherwise leaves it untouched).
// ONLY the changed-mask permutation path reads fieldc.field184 owner counts:
// owner.fieldc + owner.field8. Fatness has its own documented owner/own reads.
// Arrays are Array/Int32Array; validate slots only on access, preserve writes
// and errors, no rollback, preflight, automatic once guard or capacity growth.
export function createNativeAddedBallInitialization(actor, world) {
  const fail = name => { throw new Error(`Native added ball initialization requires ${name}.`); };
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

  function morphInitialGroup(node) {
    if (read(node.field988, 0, "field988") === -1) return;
    write(node.field988, 0, 100, "field988");
    let params = own(node);
    node.field10c0 = 0;
    let index = 0;
    if (integer(params.fieldc, "own fieldc") > 0) {
      const activity = node.field9cc, offsets = node.field7b38;
      do {
        const def = definition(params, index);
        if (integer(def.field2c, "field2c") === 0) {
          const destination = row(offsets, index);
          copyOffset(def.field4, destination);
          if (integer(def.field34, "field34") < 0) {
            const size = integer(def.field24, "field24");
            const base = integer(node.field150, "field150");
            write(node.field188, (base + index) | 0, size, "field188");
          }
          // Native loads Y before storing rounded X, and Z before storing Y.
          const x = read(destination, 0, "field7b38 row");
          const y = read(destination, 1, "field7b38 row");
          write(destination, 0, x, "field7b38 row");
          const z = read(destination, 2, "field7b38 row");
          write(destination, 1, y, "field7b38 row");
          write(destination, 2, z, "field7b38 row");
        }
        const group = integer(def.field2c, "field2c");
        const value = read(node.field988, group, "field988");
        write(activity, index, value, "field9cc");
        let included = value > 0;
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

  function initialize(nodeKey) {
    if (typeof world?.getRawFrameNode !== "function") fail("getRawFrameNode");
    const result = world.getRawFrameNode(actor, nodeKey);
    if (result && typeof result.then === "function") fail("synchronous getRawFrameNode");
    const node = object(result, "live receiver"), weights = node.field988;
    write(weights, 0, 100, "field988");
    for (let group = 1; group < 16; group++) write(weights, group, -1, "field988");
    let params = own(node), index = 0;
    if (integer(params.fieldc, "own fieldc") > 0) {
      const offsets = node.field7b38;
      do {
        const def = definition(params, index), destination = row(offsets, index);
        if (integer(def.field2c, "field2c") === 0) {
          copyOffset(def.field4, destination);
          const base = integer(node.field150, "field150");
          const size = integer(def.field24, "field24");
          write(node.field188, (base + index) | 0, size, "field188");
        } else {
          for (const axis of [2, 1, 0]) write(destination, axis, 0, "field7b38 row");
          const base = integer(node.field150, "field150");
          write(node.field188, (base + index) | 0, 0, "field188");
          const group = integer(def.field2c, "field2c");
          write(node.field988, group, 0, "field988");
        }
        params = own(node);
        index = (index + 1) | 0;
      } while (index < integer(params.fieldc, "own fieldc"));
    }
    const map = node.field9a20;
    for (let index = 0; index < 512; index++) write(map, index, index, "field9a20");
    morphInitialGroup(node);
    createNativeFatnessOffsets(actor, { getRawFrameNode() { return node; } }).setFatness(nodeKey, 50, true);
  }
  return { initialize };
}
