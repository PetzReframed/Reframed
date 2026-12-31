// A player's palette file (port addition), shared across Petz Reframed, Oddballz Reframed,
// Babyz Reframed, Image Maker, Petz Player, and the AI Asset Editor.
//
// Supports two directly readable formats plus Adobe .act conversion helpers:
// 1. Modern human- and machine-editable JSON (.palette.json, format "reframed-palette-v1"):
//    256 "#rrggbb" hex strings (or [r, g, b] triples), parsed directly into the 1,024-byte
//    BGRA table in microseconds with zero WASM JPEG XL overhead.
// 2. Classic uncompressed 8-bit Windows bitmap (.bmp) with a 40-byte DIB header and 256
//    colour-table entries (the form of Petz 5's \Art\palette.bmp), preserved for original
//    Petz 4, Petz 5, and Oddballz compatibility.
export const REFRAMED_PALETTE_FORMAT = "reframed-palette-v1";
export const PALETTE_FILE_LIMITS = Object.freeze({
  fileBytes: 8 * 1024 * 1024,
  jsonBytes: 256 * 1024,
  name: 96,
});

export class PaletteFileError extends Error {
  constructor(code, detail = "") {
    super(`Palette file refused (${code})${detail === "" ? "" : ": " + detail}.`);
    this.name = "PaletteFileError";
    this.code = code;
    this.detail = String(detail);
  }
}

const refuse = (code, detail = "") => {
  throw new PaletteFileError(code, detail);
};

const utf8Decoder = new TextDecoder("utf-8", { fatal: true });
const utf8Encoder = new TextEncoder();
const HEX_BYTE = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));

function validPaletteStem(stem, originalName) {
  if (
    !stem ||
    stem.length > PALETTE_FILE_LIMITS.name ||
    !/^[\x20-\x7e]+$/.test(stem) ||
    /[\\/:*?"<>|]/.test(stem) ||
    /^ | $|\.$/.test(stem)
  ) {
    refuse("palette-name", String(originalName));
  }
  return stem;
}

// The palette extension (.palette.json or .bmp), or null if unrecognized.
export function paletteFileExtension(fileName) {
  if (typeof fileName !== "string") return null;
  if (/\.palette\.json$/i.test(fileName)) return ".palette.json";
  if (/\.bmp$/i.test(fileName)) return ".bmp";
  return null;
}

// The palette name a player's file answers to: its stem without .bmp or .palette.json.
export function paletteFileName(fileName) {
  if (typeof fileName !== "string") refuse("palette-name", String(fileName));
  const jsonMatch = /^([\x20-\x7e]+)\.palette\.json$/i.exec(fileName);
  if (jsonMatch) return validPaletteStem(jsonMatch[1], fileName);
  const bmpMatch = /^([\x20-\x7e]+)\.bmp$/i.exec(fileName);
  if (bmpMatch) return validPaletteStem(bmpMatch[1], fileName);
  refuse("palette-name", String(fileName));
}

function firstNonSpaceByte(bytes) {
  let at = 0;
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    at = 3;
  }
  while (at < bytes.length) {
    const b = bytes[at];
    if (b !== 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) return b;
    at++;
  }
  return -1;
}

// Fast header check for a JSON palette candidate without parsing unrelated binaries.
export function isReframedPaletteJsonBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 2 || bytes.length > PALETTE_FILE_LIMITS.jsonBytes) {
    return false;
  }
  if (firstNonSpaceByte(bytes) !== 0x7b) return false;
  let preview;
  try {
    preview = utf8Decoder.decode(bytes.subarray(0, Math.min(bytes.length, 256)));
  } catch {
    return false;
  }
  return preview.includes(REFRAMED_PALETTE_FORMAT);
}

function parseHexDigit(code) {
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 70) return code - 55;
  if (code >= 97 && code <= 102) return code - 87;
  return -1;
}

function writeColorEntry(table, index, entry) {
  const outAt = index * 4;
  if (typeof entry === "string") {
    if (entry.length !== 7 || entry.charCodeAt(0) !== 35) refuse("palette-format");
    const rHi = parseHexDigit(entry.charCodeAt(1));
    const rLo = parseHexDigit(entry.charCodeAt(2));
    const gHi = parseHexDigit(entry.charCodeAt(3));
    const gLo = parseHexDigit(entry.charCodeAt(4));
    const bHi = parseHexDigit(entry.charCodeAt(5));
    const bLo = parseHexDigit(entry.charCodeAt(6));
    if ((rHi | rLo | gHi | gLo | bHi | bLo) < 0) refuse("palette-format");
    table[outAt] = (bHi << 4) | bLo;
    table[outAt + 1] = (gHi << 4) | gLo;
    table[outAt + 2] = (rHi << 4) | rLo;
    table[outAt + 3] = 0;
    return;
  }
  if (
    Array.isArray(entry) &&
    entry.length === 3 &&
    Number.isInteger(entry[0]) &&
    Number.isInteger(entry[1]) &&
    Number.isInteger(entry[2]) &&
    (entry[0] | entry[1] | entry[2]) >= 0 &&
    (entry[0] | entry[1] | entry[2]) <= 255
  ) {
    table[outAt] = entry[2];
    table[outAt + 1] = entry[1];
    table[outAt + 2] = entry[0];
    table[outAt + 3] = 0;
    return;
  }
  refuse("palette-format");
}

export function paletteColorsToTable(colors) {
  if (!Array.isArray(colors)) refuse("palette-format");
  if (colors.length !== 256) refuse("palette-colours", String(colors.length));
  const table = new Uint8Array(1024);
  for (let i = 0; i < 256; i++) {
    writeColorEntry(table, i, colors[i]);
  }
  return table;
}

export function paletteTableToColors(input) {
  if (Array.isArray(input)) {
    const table = paletteColorsToTable(input);
    return paletteTableToColors(table);
  }
  if (!(input instanceof Uint8Array)) refuse("palette-file");
  if (input.length === 1024) {
    const out = new Array(256);
    for (let i = 0; i < 256; i++) {
      const at = i * 4;
      out[i] = "#" + HEX_BYTE[input[at + 2]] + HEX_BYTE[input[at + 1]] + HEX_BYTE[input[at]];
    }
    return out;
  }
  if (input.length === 768) {
    const out = new Array(256);
    for (let i = 0; i < 256; i++) {
      const at = i * 3;
      out[i] = "#" + HEX_BYTE[input[at]] + HEX_BYTE[input[at + 1]] + HEX_BYTE[input[at + 2]];
    }
    return out;
  }
  refuse("palette-size", String(input.length));
}

export function readReframedPaletteJson(bytes) {
  if (!(bytes instanceof Uint8Array)) refuse("palette-file");
  if (bytes.length < 2 || bytes.length > PALETTE_FILE_LIMITS.jsonBytes) {
    refuse("palette-size", String(bytes.length));
  }
  let doc;
  try {
    const text = utf8Decoder.decode(
      bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf
        ? bytes.subarray(3)
        : bytes,
    );
    doc = JSON.parse(text);
  } catch {
    refuse("palette-format");
  }
  if (!doc || typeof doc !== "object" || Array.isArray(doc) || doc.format !== REFRAMED_PALETTE_FORMAT) {
    refuse("palette-format");
  }
  if (doc.name !== undefined && (typeof doc.name !== "string" || !doc.name.trim() || doc.name.length > PALETTE_FILE_LIMITS.name)) {
    refuse("palette-name", String(doc.name ?? ""));
  }
  const list = doc.colors !== undefined ? doc.colors : doc.colours;
  return paletteColorsToTable(list);
}

// Serialize a 256-color table (1,024-byte BGRA, 768-byte RGB, or 256-entry array)
// into a clean, human- and machine-editable UTF-8 .palette.json (8 colors per line).
export function writeReframedPaletteJson(colorsOrTable, { name } = {}) {
  const colors = paletteTableToColors(colorsOrTable);
  const header = name !== undefined && name !== null
    ? `{\n  "format": "${REFRAMED_PALETTE_FORMAT}",\n  "name": ${JSON.stringify(validPaletteStem(String(name), name))},\n  "colors": [\n`
    : `{\n  "format": "${REFRAMED_PALETTE_FORMAT}",\n  "colors": [\n`;
  const rows = new Array(32);
  for (let row = 0; row < 32; row++) {
    const base = row * 8;
    rows[row] =
      "    " +
      `"${colors[base]}", "${colors[base + 1]}", "${colors[base + 2]}", "${colors[base + 3]}", ` +
      `"${colors[base + 4]}", "${colors[base + 5]}", "${colors[base + 6]}", "${colors[base + 7]}"`;
  }
  return utf8Encoder.encode(header + rows.join(",\n") + "\n  ]\n}\n");
}

// Synthesize a standard 16x16 uncompressed 8-bit Windows BMP (1,334 bytes) with all 256
// colours and a 0..255 swatch grid, compatible with Petz 4, Petz 5, Oddballz, Babyz, and PetzA.
export function writePaletteBmp(colorsOrTable) {
  const table = colorsOrTable instanceof Uint8Array && colorsOrTable.length === 1024
    ? colorsOrTable
    : paletteColorsToTable(paletteTableToColors(colorsOrTable));
  const size = 54 + 1024 + 256;
  const bytes = new Uint8Array(size);
  const view = new DataView(bytes.buffer);
  bytes[0] = 66;
  bytes[1] = 77;
  view.setUint32(2, size, true);
  view.setUint32(10, 54 + 1024, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, 16, true);
  view.setInt32(22, 16, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 8, true);
  view.setUint32(34, 256, true);
  view.setUint32(46, 256, true);
  for (let i = 0; i < 256; i++) {
    const at = i * 4;
    bytes[54 + at] = table[at];
    bytes[54 + at + 1] = table[at + 1];
    bytes[54 + at + 2] = table[at + 2];
    bytes[54 + at + 3] = 0;
  }
  // Bottom-up rows so top-left pixel in viewers is index 0.
  for (let row = 0; row < 16; row++) {
    const srcRow = 15 - row;
    for (let col = 0; col < 16; col++) {
      bytes[54 + 1024 + row * 16 + col] = srcRow * 16 + col;
    }
  }
  return bytes;
}

// Adobe Color Table (.act, 768 bytes of 256 RGB triples, or 772 bytes with count + transparency index).
export function readActPalette(bytes) {
  if (!(bytes instanceof Uint8Array)) refuse("palette-file");
  if (bytes.length !== 768 && bytes.length !== 772) refuse("palette-size", String(bytes.length));
  if (bytes.length === 772) {
    const count = (bytes[768] << 8) | bytes[769];
    if (count > 256 || count === 0) refuse("palette-colours", String(count));
  }
  const table = new Uint8Array(1024);
  for (let i = 0; i < 256; i++) {
    table[i * 4] = bytes[i * 3 + 2];
    table[i * 4 + 1] = bytes[i * 3 + 1];
    table[i * 4 + 2] = bytes[i * 3];
    table[i * 4 + 3] = 0;
  }
  return table;
}

export function writeActPalette(colorsOrTable) {
  const colors = paletteTableToColors(colorsOrTable);
  const out = new Uint8Array(768);
  for (let i = 0; i < 256; i++) {
    const c = colors[i];
    out[i * 3] = (parseHexDigit(c.charCodeAt(1)) << 4) | parseHexDigit(c.charCodeAt(2));
    out[i * 3 + 1] = (parseHexDigit(c.charCodeAt(3)) << 4) | parseHexDigit(c.charCodeAt(4));
    out[i * 3 + 2] = (parseHexDigit(c.charCodeAt(5)) << 4) | parseHexDigit(c.charCodeAt(6));
  }
  return out;
}

// The colour table of a palette file: 1,024 bytes (blue, green, red, 0 for each of 256 entries).
// Accepts either a modern "reframed-palette-v1" JSON file or an uncompressed 8-bit 256-colour Windows BMP.
export function readPaletteFile(bytes) {
  if (!(bytes instanceof Uint8Array)) refuse("palette-file");
  if (firstNonSpaceByte(bytes) === 0x7b && isReframedPaletteJsonBytes(bytes)) {
    return readReframedPaletteJson(bytes);
  }
  if (bytes.length < 54 + 1024 || bytes.length > PALETTE_FILE_LIMITS.fileBytes) {
    refuse("palette-size", String(bytes.length));
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const used = view.getUint32(46, true);
  const pixels = view.getUint32(10, true);
  if (
    bytes[0] !== 66 ||
    bytes[1] !== 77 ||
    view.getUint32(14, true) !== 40 ||
    view.getUint16(26, true) !== 1 ||
    view.getUint16(28, true) !== 8 ||
    view.getUint32(30, true) !== 0
  ) {
    refuse("palette-format");
  }
  if ((used !== 0 && used !== 256) || pixels < 54 + 1024 || pixels > bytes.length) {
    refuse("palette-colours", String(used));
  }
  const table = bytes.slice(54, 54 + 1024);
  for (let index = 3; index < 1024; index += 4) table[index] = 0;
  return table;
}
