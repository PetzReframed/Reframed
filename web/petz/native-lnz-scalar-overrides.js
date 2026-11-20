import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";

// 472eb0..47307f; load enters the already-selected body472efd..47306a.
// nextLine(section) is the loader's433050 helper (nonempty NUL bytes/null).
// getNativeLnzParserLocale() must synchronously return "C", as for other
// consumers of the pinned MSVCIRT scanner. No new host primitive is needed.
//
// The so-called transform vtables contain ADDRESS accessors, thiscall(record*)
// -> int*, ret4: 474bb0 returns+24,474ba0 returns+18,474bc0 returns+14.
// They never transform values: outline colors are NOT nativeDefinitionColor.
// Base destinations retain construction's Int32Array backing; added records
// use field15110,14 signed DWORDs per record. Counts, parent/category fields,
// omissions and other slots are untouched. No reset, inheritance or wildcard
// expansion occurs, and fieldc is never consulted.
//
// The index/value stack cells are uninitialized at entry, then retained across
// rows. Added-ball routing overwrites the index cell with index-field8 BEFORE
// the next row. An unread initial cell is an explicit boundary, not zero.
// x86 address arithmetic wraps to32 bits. Writes outside supplied backing
// (including ordinary negative indices) fail explicitly: separate JS fields
// cannot model arbitrary preceding/following native memory. Completed stores
// and cursor advances survive failures; no replacement buffers or rollback.
const fail = name => { throw new Error(`Native LnZ scalar overrides require ${name}.`); };
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const accessors = Object.freeze({
  0x5aa4e4: Object.freeze({ destination: 0x1d270, offset: 0x24 }),
  0x5aa4dc: Object.freeze({ destination: 0x1ca70, offset: 0x18 }),
  0x5aa4d4: Object.freeze({ destination: 0xe7d4, offset: 0x14 }),
});
function write(values, byteOffset, value, name) {
  const index = (byteOffset >>> 0) / 4;
  if (!(values instanceof Int32Array) || !Number.isInteger(index) || index >= values.length) {
    fail(`allocated ${name}[${index}] (native memory boundary)`);
  }
  values[index] = value;
}

export function createNativeLnzScalarOverrides(world, { nextLine }) {
  function load(lnz, section, descriptor) {
    const accessor = accessors[descriptor?.transformVtable];
    if (!accessor || descriptor.destination !== accessor.destination) fail("verified scalar descriptor");
    if (typeof nextLine !== "function") fail("nextLine");
    const stack = {};
    for (let line = nextLine(section); line !== null; line = nextLine(section)) {
      if (typeof world?.getNativeLnzParserLocale !== "function") fail("getNativeLnzParserLocale");
      const locale = world.getNativeLnzParserLocale.call(world);
      if (locale && typeof locale.then === "function") fail("synchronous getNativeLnzParserLocale");
      if (locale !== "C") fail("explicit C locale");
      const stream = createNativeLnzInputStream(line);
      try {
        stream.integer(stack, "index");
        stream.skipComma();
        stream.integer(stack, "value");
        stream.skipComma();
        if (stack.index === undefined) fail("initialized native index scratch DWORD");
        const base = signed(lnz.field8), index = signed(stack.index);
        let values, offset, name;
        if (index < base) {
          name = `field${descriptor.destination.toString(16)}`;
          values = lnz[name];
          offset = Math.imul(index, 4);
        } else {
          stack.index = (index - base) | 0;
          name = "field15110";
          values = lnz.field15110;
          offset = (Math.imul(stack.index, 0x38) + accessor.offset) | 0;
        }
        if (stack.value === undefined) fail("initialized native value scratch DWORD");
        write(values, offset, signed(stack.value), name);
      } finally {
        stream.destroy();
      }
    }
  }
  return { load };
}
