import { createNativeLnzInputStream } from "./native-lnz-texture-row.js";
import { nativeDefinitionColor } from "./color-state.js";

// Selected [Ballz Info]4713ad..47160e / [Color Info Override]47162f..4718fe.
// Whole-byte executable evidence: tests/petz/test_native_lnz_ball_info.py.
// nextLine is433050; availableGroups is472970; fixTextures is46e5e0.
// These injected helpers are the recovered loader bodies, not host stand-ins.
// Calls are synchronous with this=world. Each nonempty row additionally needs
// getNativeLnzParserLocale()=="C" for the shared pinned MSVCIRT int scanner.
//
// All scalar buffers are construction's live Int32Arrays. field8dc is its
// Array of records (texture at field0); field15110 contains14 DWORDs per added
// definition. No new backing is allocated. The 512-slot initialization writes
// fill/outline/width per slot, then copies fill into alternate, then clears
// groups. Availability is computed BEFORE reading Ballz Info rows. Textures
// are repaired AFTER either section, including a selected section with no rows.
//
// Ballz Info's third column is parsed into unused scratch, not a destination.
// Missing columns retain actual destination contents. Its two color columns
// map0/255/8/9 to244/245/248/7, even after a failed parse. Override maps only
// fill; its optional group/texture cells reset to INT_MIN for EACH row, and
// only values>=-1 are written. Index/color scratch remains live across rows;
// routing an added index overwrites that scratch with index-field8. Initially
// unread scratch is a reached explicit boundary, never an invented zero.
// No count/row cap, RNG, preflight or rollback is introduced. x86 destination
// arithmetic wraps; accesses outside supplied backing fail when reached.
const fail = name => { throw new Error(`Native LnZ ball info requires ${name}.`); };
const signed = (value, name = "signed DWORD") => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail(name);
  return value;
};
function slot(values, byteOffset, name) {
  const index = (byteOffset >>> 0) / 4;
  if (!(values instanceof Int32Array) || !Number.isInteger(index) || index >= values.length) fail(`allocated ${name}[${index}]`);
  return index;
}
function read(values, byteOffset, name) { return values[slot(values, byteOffset, name)]; }
function write(values, byteOffset, value, name) { values[slot(values, byteOffset, name)] = value; }
function textureRow(lnz, index) {
  const rows = lnz.field8dc, rowIndex = (Math.imul(index, 20) >>> 0) / 20;
  if (!Array.isArray(rows) || !Number.isInteger(rowIndex) || rowIndex >= rows.length) fail(`allocated field8dc[${rowIndex}]`);
  const row = rows[rowIndex];
  if (!row || typeof row !== "object" || Array.isArray(row) || ArrayBuffer.isView(row)) fail("live texture record");
  return row;
}

export function createNativeLnzBallInfo(world, { nextLine, availableGroups, fixTextures }) {
  const invoke = (callback, name, ...args) => {
    if (typeof callback !== "function") fail(name);
    const result = callback.call(world, ...args);
    if (result && typeof result.then === "function") fail(`synchronous ${name}`);
    return result;
  };
  const line = section => invoke(nextLine, "nextLine", section);
  function streamFor(bytes) {
    if (invoke(world?.getNativeLnzParserLocale, "getNativeLnzParserLocale") !== "C") fail("explicit C locale");
    return createNativeLnzInputStream(bytes);
  }
  const cell = (lnz, field, offset) => ({
    set value(value) { write(lnz[field], offset, value, field); },
  });
  function remap(lnz, field, offset) {
    const value = read(lnz[field], offset, field);
    // Native only writes when a replacement is selected.
    if (value === 0 || value === 255 || value === 8 || value === 9) write(lnz[field], offset, nativeDefinitionColor(value), field);
  }
  function loadBallInfo(lnz, section) {
    for (let index = 0; index < 512; index++) {
      write(lnz.fieldd7d4, index * 4, 248, "fieldd7d4");
      write(lnz.fielde7d4, index * 4, 244, "fielde7d4");
      write(lnz.fieldefd4, index * 4, 2, "fieldefd4");
    }
    for (let index = 0; index < 512; index++) {
      const value = read(lnz.fieldd7d4, index * 4, "fieldd7d4");
      write(lnz.fielddfd4, index * 4, value, "fielddfd4");
    }
    for (let index = 0; index < 512; index++) write(lnz.fieldf7d4, index * 4, -1, "fieldf7d4");
    invoke(availableGroups, "availableGroups", lnz);
    const scratch = {};
    let index = 0;
    for (let bytes = line(section); bytes !== null; bytes = line(section)) {
      const stream = streamFor(bytes), offset = Math.imul(index, 4);
      try {
        stream.integer(cell(lnz, "fieldd7d4", offset)); stream.skipComma();
        stream.integer(cell(lnz, "fielde7d4", offset)); stream.skipComma();
        stream.integer(scratch, "ignored"); stream.skipComma();
        for (const field of ["field1ca70", "fieldefd4", "field1d270", "fieldf7d4"]) {
          stream.integer(cell(lnz, field, offset)); stream.skipComma();
        }
        stream.integer({ set value(value) { textureRow(lnz, index).field0 = value; } });
        remap(lnz, "fieldd7d4", offset);
        remap(lnz, "fielde7d4", offset);
      } finally {
        stream.destroy();
      }
      index = (index + 1) | 0;
    }
    invoke(fixTextures, "fixTextures", lnz);
  }
  function loadColorOverride(lnz, section) {
    const scratch = {};
    for (let bytes = line(section); bytes !== null; bytes = line(section)) {
      scratch.group = scratch.texture = -2147483648;
      const stream = streamFor(bytes);
      try {
        stream.integer(scratch, "index"); stream.skipComma();
        stream.integer(scratch, "color"); stream.skipComma();
        scratch.color = nativeDefinitionColor(signed(scratch.color, "initialized native color scratch DWORD"));
        stream.whitespace();
        if (!(stream.state & 1)) { stream.integer(scratch, "group"); stream.skipComma(); }
        stream.whitespace();
        if (!(stream.state & 1)) { stream.integer(scratch, "texture"); stream.skipComma(); }
        const base = signed(lnz.field8), index = signed(scratch.index, "initialized native index scratch DWORD");
        if (index < base) {
          const offset = Math.imul(index, 4);
          write(lnz.fieldd7d4, offset, scratch.color, "fieldd7d4");
          if (scratch.group >= -1) write(lnz.fieldf7d4, offset, scratch.group, "fieldf7d4");
          if (scratch.texture >= -1) textureRow(lnz, index).field0 = scratch.texture;
        } else {
          scratch.index = (index - base) | 0;
          const offset = Math.imul(scratch.index, 0x38);
          write(lnz.field15110, (offset + 0x10) | 0, scratch.color, "field15110");
          if (scratch.group >= -1) write(lnz.field15110, (offset + 0x1c) | 0, scratch.group, "field15110");
          if (scratch.texture >= -1) write(lnz.field15110, (offset + 0x30) | 0, scratch.texture, "field15110");
        }
      } finally {
        stream.destroy();
      }
    }
    invoke(fixTextures, "fixTextures", lnz);
  }
  return { loadBallInfo, loadColorOverride };
}
