import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";
import { createNativeLnzTextures } from "./native-lnz-textures.js";
import { createNativeLnzLinesPaint } from "./native-lnz-lines-paint.js";
import { createNativeLnzClothingRecordStorage, nativeLnzClothingPointerView,
  nativeLnzClothingPointerOwner } from "./native-lnz-clothing-construction.js";
import { nativeDefinitionColor } from "./color-state.js";

// FlatClothingInfo virtual+c426fa0..427573: load(record,section,library)->AL.
// The selected section is consumed in order: category, textures, ball overrides,
// paint, lines. Geometry delimiters are FULL case-insensitive"end" strings;
// texture46dfc0 retains its different first-three-byte end-prefix comparison.
// The resource parser already handles comments and conditional directives.
//
// Required synchronous world services include the existing texture/scanner /
// allocator services and, on the first geometry row only:
// getNativeLnzFlatClothingScratch(record,section)->Uint8Array(0x14c).
// Those actual caller-owned stack bytes represent[ESP+10..ESP+15b]. Parent
// scratch is at+8, the48-byte part at+c, the44-byte line at+120. Integer reads
// can retain their incoming bytes. Line padding25..27 is copied, not invented;
// line+28 is explicitly set-1. The buffer is retained across all rows of a call.
// Paint still uses the shared getNativeLnzPaintColorScratch contract.
//
// clothing is the live construction factory, owning vector helpers. It preserves
// allocator identity, deep copies, publication-before-construction and exact
// shrink-to-count reallocation. Missing paint parents reach native index=count
// and its actual backing; they are never ignored or remapped to another ball.
// No catch is present in the seven-state native EH table. Only local stream and
// completed temporary-part ownership unwind; published destination rows remain.
const fail = name => { throw new Error(`Native flat clothing requires ${name}.`); };
const names = Object.freeze([
  "Shirt", "Pant", "Sock_FrontL", "Sock_FrontR", "Sock_BackL", "Sock_BackR",
  "Tail", "Hat", "Hat2", "NoseThing", "NoseThing2", "Glasses",
  "EarringL", "EarringR", "EarringL2", "EarringR2", "Pant_Long",
]);
const signed = value => {
  if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) fail("signed DWORD");
  return value;
};
const view = bytes => {
  if (!(bytes instanceof Uint8Array)) fail("actual byte backing");
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
};
const text = bytes => {
  if (!(bytes instanceof Uint8Array) || bytes.indexOf(0) < 0) fail("NUL-terminated row");
  return String.fromCharCode(...bytes.subarray(0, bytes.indexOf(0)));
};
const ended = bytes => /^[eE][nN][dD]$/.test(text(bytes));
const cell = (data, offset) => ({
  get value() { return data.getInt32(offset, true); },
  set value(value) { data.setInt32(offset, value, true); },
});

export function createNativeLnzClothingFlat(world, { nextLine, clothing }) {
  const textures = createNativeLnzTextures(world, {
    pointerView: nativeLnzClothingPointerView, pointerOwner: nativeLnzClothingPointerOwner,
  });
  const geometry = createNativeLnzLinesPaint(world, { nextLine });
  function invoke(callback, name, ...args) {
    if (typeof callback !== "function") fail(name);
    const result = callback.call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  }
  const line = section => invoke(nextLine, "nextLine", section);
  function streamFor(bytes) {
    if (invoke(world?.getNativeLnzParserLocale, "getNativeLnzParserLocale") !== "C") fail("explicit C locale");
    return createNativeLnzInputStream(bytes);
  }
  function load(record, section, library) {
    clothing.clearVector(record, 0xe0, "part");
    clothing.clearVector(record, 0xec, "part");
    clothing.clearVector(record, 0xf8, "line");
    clothing.clearVector(record, 0x104, "ball");
    const category = line(section);
    record.field4 = 0;
    clothing.clearVector(record, 0xd0, "texture");
    if (category === null || ended(category)) return false;
    const index = names.indexOf(text(category));
    record.field4 = index < 0 ? 18 : index + 1;
    textures.load(section, clothing.textureVector(record, 0xd0), library);

    let scratch;
    function frame() {
      if (scratch === undefined) {
        scratch = invoke(world?.getNativeLnzFlatClothingScratch, "getNativeLnzFlatClothingScratch", record, section);
        if (!(scratch instanceof Uint8Array) || scratch.length !== 0x14c) fail("caller-owned0x14c-byte stack backing");
      }
      return scratch;
    }
    for (let bytes = line(section); bytes !== null && !ended(bytes); bytes = line(section)) {
      const stream = streamFor(bytes);
      let temporary, ready = false;
      try {
        temporary = createNativeLnzClothingRecordStorage(frame().subarray(0xc, 0x3c), "part");
        clothing.initializeRecord(temporary, "part"); ready = true;
        const data = view(temporary.backing), fields = [0, 4, 0xc, 0x10, 0x14, 0x18, 0x1c, 0x20];
        for (let index = 0; index < fields.length; index++) {
          stream.integer(cell(data, fields[index]));
          if (index + 1 < fields.length) stream.skipComma();
        }
        temporary.field4 = nativeDefinitionColor(temporary.field4);
        temporary.fieldc = nativeDefinitionColor(temporary.fieldc);
        temporary.field8 = temporary.field4;
        const destination = clothing.appendVector(record, 0xe0, "part");
        clothing.copyRecord(destination, temporary, "part");
        ready = false;
        clothing.destroyRecord(temporary, "part");
      } catch (error) {
        if (Number.isInteger(error?.nativeCode) && ready) clothing.destroyRecord(temporary, "part");
        throw error;
      } finally { stream.destroy(); }
    }
    for (let bytes = line(section); bytes !== null && !ended(bytes); bytes = line(section)) {
      const stream = streamFor(bytes);
      try {
        const parent = cell(view(frame()), 8);
        stream.integer(parent); stream.skipComma();
        const count = signed(record.fielde4);
        let index = 0;
        if (count > 0) {
          const search = { field0: record.fielde0 }, id = parent.value;
          while (index < count && clothing.vectorEntry(search, 0, "part", index).field0 !== id) index++;
        }
        const part = clothing.vectorEntry(record, 0xe0, "part", index);
        const paint = clothing.appendVector(part, 0x24, "paint");
        geometry.readPaint(view(paint.backing), stream);
      } finally { stream.destroy(); }
    }
    for (let bytes = line(section); bytes !== null && !ended(bytes); bytes = line(section)) {
      const stream = streamFor(bytes);
      try {
        const backing = frame().subarray(0x120, 0x14c), data = view(backing);
        data.setInt32(0x28, -1, true);
        geometry.readLine(data, stream, 0, 100);
        const destination = clothing.appendVector(record, 0xf8, "line");
        clothing.copyRecord(destination, createNativeLnzClothingRecordStorage(backing, "line"), "line");
      } finally { stream.destroy(); }
    }
    clothing.shrinkVector(record, 0xe0, "part");
    clothing.shrinkVector(record, 0xf8, "line");
    for (let index = 0; index < signed(record.fielde4); index++) {
      clothing.shrinkVector(clothing.vectorEntry(record, 0xe0, "part", index), 0x24, "paint");
    }
    return true;
  }
  return { load };
}
