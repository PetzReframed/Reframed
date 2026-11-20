import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";
import { nativeDefinitionColor } from "./color-state.js";

// Selected Add Ball470a5f..470dbc and Add Ball Override47197c..471b10.
// 471978 is inside the preceding conditional branch, not a body boundary.
// Records are14 signed DWORDs at field15110, native stride0x38. The seventh
// input integer is discarded scratch; it does not occupy a record word.
// All14 Add Ball defaults are explicit original writes. Override writes only
// XYZ and retains its index scratch across rows, including subtraction of the
// base count. An unread initial index cannot be replaced with an invented0.
//
// Caller supplies actual Int32Array record backing. Neither consumer allocates
// or clears that backing wholesale. Native indices/addresses wrap to32 bits;
// an access outside supplied storage is an explicit native memory boundary.
// No RNG is reached in these bodies. Only the shared pinned MSVCIRT >>int,
// comma/whitespace behavior and native definition-color aliases are used.
// nextLine(section) and getNativeLnzParserLocale()->"C" are synchronous,
// this=world. Failed extraction retains explicit defaults or existing fields.
const fail = name => { throw new Error(`Native LnZ add-ball sections require ${name}.`); };
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
function cell(lnz, byteOffset) {
  function access() {
    const values = lnz.field15110, index = (byteOffset >>> 0) / 4;
    if (!(values instanceof Int32Array) || !Number.isInteger(index) || index >= values.length) {
      fail(`allocated field15110[${index}] (native memory boundary)`);
    }
    return { values, index };
  }
  return {
    get value() { const { values, index } = access(); return values[index]; },
    set value(value) { const { values, index } = access(); values[index] = value; },
  };
}
function flag(lnz, value) {
  if (lnz.field15108 instanceof Uint8Array) {
    if (lnz.field15108.length === 0) fail("nonempty field15108 byte");
    lnz.field15108[0] = value;
  } else lnz.field15108 = value;
}

export function createNativeLnzAddBallSections(world, { nextLine }) {
  function line(section) {
    if (typeof nextLine !== "function") fail("nextLine");
    const value = nextLine.call(world, section);
    if (value && typeof value.then === "function") fail("synchronous nextLine");
    return value;
  }
  function streamFor(bytes) {
    if (typeof world?.getNativeLnzParserLocale !== "function") fail("getNativeLnzParserLocale");
    const locale = world.getNativeLnzParserLocale.call(world);
    if (locale && typeof locale.then === "function") fail("synchronous getNativeLnzParserLocale");
    if (locale !== "C") fail("explicit C locale");
    return createNativeLnzInputStream(bytes);
  }
  function loadAddBall(lnz, section) {
    flag(lnz, 0);
    lnz.fieldc = 0;
    lnz.field10 = 0;
    lnz.field1510c = 0;
    const scratch = {};
    for (let bytes = line(section); bytes !== null; bytes = line(section)) {
      const stream = streamFor(bytes), offset = Math.imul(signed(lnz.fieldc), 0x38);
      const at = word => cell(lnz, (offset + word * 4) | 0);
      try {
        // Preserve native initialization order for partial backing failures.
        for (const [word, value] of [[0, -1], [3, 0], [2, 0], [1, 0], [4, 248],
          [5, -1], [6, 0], [7, -1], [8, -1], [9, 0], [10, 0], [11, 0], [12, -1], [13, -1]]) {
          at(word).value = value;
        }
        for (const word of [0, 1, 2, 3, 4, 5, null, 6, 7, 8, 9, 10, 11]) {
          stream.integer(word === null ? scratch : at(word));
          stream.skipComma();
        }
        stream.whitespace();
        if (!(stream.state & 1)) { stream.integer(at(12)); stream.skipComma(); }
        stream.whitespace();
        if (!(stream.state & 1)) {
          stream.integer(at(13)); stream.skipComma();
          if (at(13).value >= 0) flag(lnz, 1);
        }
        at(4).value = nativeDefinitionColor(at(4).value);
        at(5).value = nativeDefinitionColor(at(5).value);
        const parent = at(0).value, base = signed(lnz.field8);
        if (parent >= base) {
          const source = Math.imul((parent - base) | 0, 0x38);
          at(0).value = cell(lnz, source).value;
          // Read/write each coordinate in native order, including self aliases.
          for (let word = 1; word <= 3; word++) {
            at(word).value = (at(word).value + cell(lnz, (source + word * 4) | 0).value) | 0;
          }
        }
        lnz.fieldc = (signed(lnz.fieldc) + 1) | 0;
      } finally {
        stream.destroy();
      }
    }
    lnz.field10 = signed(lnz.fieldc);
  }
  function loadAddBallOverride(lnz, section) {
    const scratch = {};
    for (let bytes = line(section); bytes !== null; bytes = line(section)) {
      const stream = streamFor(bytes);
      try {
        stream.integer(scratch, "index");
        stream.skipComma();
        if (scratch.index === undefined) fail("initialized native index scratch DWORD");
        scratch.index = (signed(scratch.index) - signed(lnz.field8)) | 0;
        const offset = Math.imul(scratch.index, 0x38);
        for (let word = 1; word <= 3; word++) {
          stream.integer(cell(lnz, (offset + word * 4) | 0));
          stream.skipComma();
        }
      } finally {
        stream.destroy();
      }
    }
  }
  return { loadAddBall, loadAddBallOverride };
}
