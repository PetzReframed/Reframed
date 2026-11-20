import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";
import { readNativeLnzDouble } from "./native-lnz-float-stream.js";
import { nativeRuntimeMemoryFor } from "../shared/native-runtime-memory.js";

// Adjustment constructor42aa50..42acb0 and record initializer42acb0..42acca.
// This is NOT the separate clothing constructor429820: its resource loading,
// polymorphic record copying and ownership remain the existing explicit host
// boundary. The adjustment section has already been selected by470570.
//
// Caller owns a0x1b0-byte allocation:18 records with stride0x18. Byte0=active,
// DWORD4/8/c=XYZ, Float64 at10=scale; bytes1..3 are untouched native padding.
// Every record starts inactive, XYZ0,scale1.0. Exact case-sensitive category
// names map to slots1..17. No match maps to18, a real out-of-allocation native
// access: never silently skip it, clamp it, or use the reserved slot0.
// The char* extraction scratch is retained across rows. Failed initial ipfx
// with no prior name cannot be replaced with an invented name. Both shared
// scanners preserve their original fail/EOF behavior; active is written after
// all extractions even if they fail. Only stream destructors unwind here.
//
// Required synchronous callbacks, this=world: nextLine(section) (433050) and
// getNativeLnzParserLocale()->"C". No allocations, RNG, or source selection.
const names = Object.freeze([
  "Shirt", "Pant", "Sock_FrontL", "Sock_FrontR", "Sock_BackL", "Sock_BackR",
  "Tail", "Hat", "Hat2", "NoseThing", "NoseThing2", "Glasses",
  "EarringL", "EarringR", "EarringL2", "EarringR2", "Pant_Long",
]);
const fail = name => { throw new Error(`Native LnZ clothing adjustment requires ${name}.`); };
const space = byte => byte === 32 || (byte >= 9 && byte <= 13);
function storage(allocation) {
  if (!allocation || typeof allocation !== "object" || Array.isArray(allocation)) fail("allocation record");
  const bytes = allocation.backing;
  if (!(bytes instanceof Uint8Array) || bytes.length !== 0x1b0) fail("caller-owned432-byte backing");
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}
const adjustmentOwners = new WeakMap();
export const nativeLnzAdjustmentAllocationOwner = value => adjustmentOwners.get(value) ?? value;
export function createNativeLnzAdjustmentStorage(backing, owner) {
  const allocation = { backing };
  storage(allocation);
  if (owner !== undefined) adjustmentOwners.set(allocation, owner);
  return allocation;
}

export function createNativeLnzClothingLoading(world, { nextLine }) {
  function line(section) {
    if (typeof nextLine !== "function") fail("nextLine");
    const result = nextLine.call(world, section);
    if (result && typeof result.then === "function") fail("synchronous nextLine");
    return result;
  }
  function streamFor(bytes) {
    if (typeof world?.getNativeLnzParserLocale !== "function") fail("getNativeLnzParserLocale");
    const locale = world.getNativeLnzParserLocale.call(world);
    if (locale && typeof locale.then === "function") fail("synchronous getNativeLnzParserLocale");
    if (locale !== "C") fail("explicit C locale");
    return createNativeLnzInputStream(bytes);
  }
  function constructAdjustment(allocation, section) {
    if (allocation instanceof Uint8Array && nativeRuntimeMemoryFor(allocation)) {
      Object.defineProperty(allocation, 'backing', { value: allocation, configurable: true });
    }
    const view = storage(allocation);
    for (let offset = 0; offset < 0x1b0; offset += 0x18) {
      view.setUint8(offset, 0);
      view.setInt32(offset + 4, 0, true);
      view.setInt32(offset + 8, 0, true);
      view.setInt32(offset + 12, 0, true);
      view.setUint32(offset + 16, 0, true);
      view.setUint32(offset + 20, 0x3ff00000, true);
    }
    let previousName;
    for (let bytes = line(section); bytes !== null; bytes = line(section)) {
      const stream = streamFor(bytes);
      try {
        stream.whitespace();
        if (stream.prefix()) {
          const start = stream.position;
          while (stream.peek() !== -1 && !space(stream.peek())) stream.position++;
          // Name begins at row ESP+84; saved exception-chain data starts+184.
          if (stream.position - start >= 256) fail("name within native256-byte scratch backing");
          previousName = String.fromCharCode(...stream.bytes.subarray(start, stream.position));
          if (stream.peek() === -1) stream.state |= 1;
        }
        stream.skipComma();
        if (previousName === undefined) fail("initialized native category name scratch");
        const found = names.indexOf(previousName), index = found < 0 ? 18 : found + 1;
        const offset = index * 0x18;
        const checked = (relative, width) => {
          if (offset + relative + width > view.byteLength) fail(`allocated adjustment slot${index} (native memory boundary)`);
          return offset + relative;
        };
        for (const relative of [4, 8, 12]) {
          stream.integer({ set value(value) { view.setInt32(checked(relative, 4), value, true); } });
          stream.skipComma();
        }
        readNativeLnzDouble(stream, view, offset + 16);
        view.setUint8(checked(0, 1), 1);
      } finally {
        stream.destroy();
      }
    }
    return allocation;
  }
  return { constructAdjustment };
}
