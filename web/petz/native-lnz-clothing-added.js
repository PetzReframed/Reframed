import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";
import { createNativeLnzTextures } from "./native-lnz-textures.js";
import { createNativeLnzLinesPaint } from "./native-lnz-lines-paint.js";
import { nativeLnzClothingPointerView, nativeLnzClothingPointerOwner } from "./native-lnz-clothing-construction.js";
import { nativeDefinitionColor } from "./color-state.js";

//427ef0..4285c7: virtual+c on the already constructed0x128 added record.
// The selected [Add Clothing] cursor supplies category, texture list, dimensions,
// added balls, Linez and remaps. The last three blocks use _stricmp(line,"end");
// texture46dfc0 has its own three-byte end-prefix rule. There is no rollback.
// clothing is the owning construction factory: clearVector/appendVector/
// vectorEntry retain its actual allocations, pointer sidecars and publication.
// field114 deliberately uses storage kind"ball" (40 bytes), not"line" (44).
//
// All56 scratch bytes are written by each added-ball row. If lines are reached
// before any added ball, getNativeLnzAddedClothingScratch supplies56 actual
// writable stack bytes:472a80 leaves endpoints on failed prefix and preserves
// padding37..39. No zero-filled replacement for those uninitialized bytes.
// This service is reached only for that case. All callbacks are synchronous.
const fail = name => { throw new Error(`Native added clothing requires ${name}.`); };
const names = ["Shirt", "Pant", "Sock_FrontL", "Sock_FrontR", "Sock_BackL", "Sock_BackR",
  "Tail", "Hat", "Hat2", "NoseThing", "NoseThing2", "Glasses", "EarringL", "EarringR", "EarringL2", "EarringR2", "Pant_Long"];
const bytes = value => {
  if (!(value instanceof Uint8Array) || value.indexOf(0) < 0) fail("NUL-terminated line bytes");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const dword = (data, offset) => ({
  get value() { return data.getInt32(offset, true); },
  set value(value) { data.setInt32(offset, value, true); },
});

export function createNativeLnzClothingAdded(world, { nextLine, clothing } = {}) {
  const textures = createNativeLnzTextures(world, {
    pointerView: nativeLnzClothingPointerView, pointerOwner: nativeLnzClothingPointerOwner,
  });
  const lines = createNativeLnzLinesPaint(world, { nextLine });
  function invoke(receiver, callback, name, ...args) {
    if (typeof callback !== "function") fail(name);
    const result = callback.call(receiver, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  }
  const call = (name, ...args) => invoke(world, world?.[name], name, ...args);
  const own = (name, ...args) => invoke(clothing, clothing?.[name], name, ...args);
  const next = section => invoke(world, nextLine, "nextLine", section);
  const locale = () => { if (call("getNativeLnzParserLocale") !== "C") fail("explicit C locale"); };
  function end(line) {
    bytes(line); locale();
    return (line[0] === 101 || line[0] === 69) && (line[1] === 110 || line[1] === 78) &&
      (line[2] === 100 || line[2] === 68) && line[3] === 0;
  }
  function category(line) {
    const length = line.indexOf(0);
    const index = names.findIndex(name => name.length === length && [...name].every((c, i) => c.charCodeAt(0) === line[i]));
    return index < 0 ? 18 : index + 1;
  }
  function stream(line) { locale(); return createNativeLnzInputStream(line); }
  function copy(row, source, count) {
    if (!(row?.backing instanceof Uint8Array) || row.backing.length < count) fail("allocated clothing row backing");
    const target = new DataView(row.backing.buffer, row.backing.byteOffset, row.backing.byteLength);
    for (let offset = 0; offset < count; offset += 4) target.setUint32(offset, source.getUint32(offset, true), true);
  }
  function load(row, section, library) {
    row.fielde0 = 256; row.fielde4 = 256; row.fielddc = 0; row.fielde8 = 0;
    row.fieldec = -1; row.fieldf0 = -1; row.field10c = -1; row.field110 = -1;
    row.fieldf8 = 0; row.field104 = 0; row.field120 = -1; row.field124 = -1;
    //519180 has no element work; retain the allocation and capacity.
    row.field118 = 0;
    let line = next(section);
    row.field4 = 0;
    own("clearVector", row, 0xd0, "texture");
    if (line === null || end(line)) return false;
    row.field4 = category(line);
    textures.load(section, own("textureVector", row, 0xd0), library);
    const dimensions = stream(next(section));
    let scratch = null, data = null;
    const useScratch = value => {
      if (!(value instanceof Uint8Array) || value.length !== 56) fail("56-byte added clothing stack scratch");
      scratch = value; data = new DataView(value.buffer, value.byteOffset, value.byteLength);
    };
    try {
      for (const field of ["fielde0", "fielde4", "fielde8"]) { dimensions.integer(row, field); dimensions.skipComma(); }
      if (!(dimensions.state & 1)) {
        dimensions.integer(row, "fieldec"); dimensions.skipComma(); dimensions.integer(row, "fieldf0");
      }
      row.fielddc = row.field4;
      for (line = next(section); line !== null && !end(line); line = next(section)) {
        const input = stream(line);
        try {
          if (scratch === null) useScratch(new Uint8Array(56));
          // Native stores every DWORD before the first extraction; the group
          // value19 replaces its initial0 after ws/peek.
          for (const [offset, value] of [[0,-1],[12,0],[8,0],[4,0],[16,248],[20,-1],[24,0],
            [28,-1],[32,-1],[36,0],[40,0],[44,0],[48,-1],[52,-1]]) data.setInt32(offset, value, true);
          input.whitespace();
          // Legacy unformatted peek performs ipfx(1); it sets fail after EOF.
          if (input.state !== 0) input.state |= 2;
          data.setInt32(40, 19, true);
          for (const offset of [0,4,8,12,16,20,24,28,32,36,48]) {
            input.integer(dword(data, offset)); input.skipComma();
          }
          for (const offset of [16,20]) data.setInt32(offset, nativeDefinitionColor(data.getInt32(offset, true)), true);
          own("appendVector", row, 0xf4, "index").field0 = -1;
          copy(own("appendVector", row, 0x100, "addBall"), data, 56);
        } finally { input.destroy(); }
      }
      const index = { value: 0 };
      for (line = next(section); line !== null && !end(line); line = next(section)) {
        const input = stream(line);
        try {
          if (scratch === null) useScratch(call("getNativeLnzAddedClothingScratch"));
          lines.readLine(data, input, 0, 100);
          copy(own("appendVector", row, 0x114, "ball"), data, 40);
        } finally { input.destroy(); }
        index.value = (index.value + 1) | 0;
      }
      if (signed(row.fieldec) < 0) row.fieldec = row.field104;
      if (signed(row.fieldf0) < 0) row.fieldf0 = row.field118;
      for (line = next(section); line !== null && !end(line); line = next(section)) {
        const input = stream(line);
        try {
          input.integer(index); input.skipComma();
          // Native forms an unchecked address, but failed ipfx does not write.
          // Resolve the actual allocation only when extraction writes to it.
          input.integer({ set value(value) { own("vectorEntry", row, 0xf4, "index", index.value).field0 = value; } });
        } finally { input.destroy(); }
      }
      return true;
    } finally { dimensions.destroy(); }
  }
  return { load };
}
