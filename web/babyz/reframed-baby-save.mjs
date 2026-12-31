// Modern human- and machine-editable Babyz save format (.baby.json,
// reframed-baby-save-v1) with lossless bidirectional conversion to and from
// original Babyz.exe .baby saves (LoadInfo version 0x0acb0002).
//
// Why this format is faster and smaller than legacy Base64 .baby blobs:
// - Deduplicates juvenile LNZ when identical to adult LNZ (~8 KB saved).
// - Stores worn clothing slots sparsely instead of 4,116 bytes of padded C slots.
// - Packs zero-heavy state/color blocks and 8-bit portrait DIBs with extended
//   PackBits RLE, decoding straight into pre-sized TypedArrays via V8 memset.
// - Exposes header, care clocks, named brain sliders, LNZ line arrays and
//   worn clothing slots as plain JSON fields that humans and scripts can edit,
//   recomputing both 16-bit header (0x31c) and body (0x31e) checksums on compile.

import {
  bytesToHex,
  decodeRleBase64,
  encodeRleBase64,
  hexToBytes,
  joinLnzLines,
  readCStringCp1252,
  splitLnzBytes,
  writeCStringCp1252,
} from "../shared/reframed-byte-rle.js";
import { babySaveHeaderSum, readBabySaveParts } from "./save-copy.mjs";

export const REFRAMED_BABY_SAVE_FORMAT = "reframed-baby-save-v1";

const HEADER_BYTES = 0x435;
const FORMAT_VERSION = 0x0acb0002;
const BODY_MARKER = new TextEncoder().encode("pfmagic1\0");
const PORTRAIT_MARKER = new TextEncoder().encode("pfmagic2\0");
const LNZ_SENTINEL = new Uint8Array([0xaa, 0xcc, 0xbb, 0x03]);
const CLOTHING_SLOT_COUNT = 21;
const CLOTHING_SLOT_STRIDE = 196;
const CLOTHING_TABLE_BYTES = CLOTHING_SLOT_COUNT * CLOTHING_SLOT_STRIDE;

// Fixed offsets inside a Babyz .baby stream (PetzInfoPOD::StreamOut).
const OFF_MINUTES_OUT = HEADER_BYTES + 9 + 1;
const OFF_DAYS_OUT = HEADER_BYTES + 9 + 5;
const OFF_LAST_MEAL = HEADER_BYTES + 9 + 50;
const OFF_SAVED_TIME = HEADER_BYTES + 9 + 66;
const OFF_VARIATION_SEED = HEADER_BYTES + 9 + 70;
const OFF_BRAINS = HEADER_BYTES + 9 + 74 + 0x960;
const OFF_SAVED_COLORS_END = OFF_BRAINS + 36 + 4 + 6 + (4 + 645) + (4 + 15 * 4) + (4 + 645 * 4) + 4;
const OFF_APPEARANCE_START = OFF_SAVED_COLORS_END + BODY_MARKER.length;

export const BABYZ_BRAIN_KEYS = Object.freeze([
  "energy",
  "fullness",
  "fatness",
  "sickness",
  "medicine",
  "illness",
  "chickenPox",
  "neglect",
  "age",
]);

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8", { fatal: true });

function sum16(bytes) {
  let total = 0;
  for (let i = 0; i < bytes.length; i++) total += bytes[i];
  return total & 0xffff;
}

function matchesMarker(bytes, at, marker) {
  if (at < 0 || at + marker.length > bytes.length) return false;
  for (let i = 0; i < marker.length; i++) {
    if (bytes[at + i] !== marker[i]) return false;
  }
  return true;
}

export function isReframedBabySaveBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 32 || bytes.length > 8 * 1024 * 1024) {
    return false;
  }
  let at = 0;
  while (at < bytes.length && (bytes[at] === 0x20 || bytes[at] === 0x09 || bytes[at] === 0x0a || bytes[at] === 0x0d)) {
    at++;
  }
  if (bytes[at] !== 0x7b) return false;
  const head = new TextDecoder("latin1").decode(bytes.subarray(at, Math.min(bytes.length, at + 256)));
  return head.includes(`"${REFRAMED_BABY_SAVE_FORMAT}"`);
}

function readOptionalCString(bytes, start, length) {
  const slot = bytes.subarray(start, start + length);
  const end = slot.indexOf(0);
  if (end < 0) return null;
  return readCStringCp1252(bytes, start, length);
}

function parseAppearanceSection(bytes, bodyEnd) {
  if (bodyEnd < OFF_APPEARANCE_START + 10) return null;
  if (!matchesMarker(bytes, OFF_SAVED_COLORS_END, BODY_MARKER)) return null;

  let pos = OFF_APPEARANCE_START;
  const adultEnd = bytes.subarray(pos, bodyEnd).indexOf(0);
  if (adultEnd < 0 || pos + adultEnd + 1 + LNZ_SENTINEL.length > bodyEnd) return null;
  const adultBytes = bytes.subarray(pos, pos + adultEnd);
  pos += adultEnd + 1;
  if (!matchesMarker(bytes, pos, LNZ_SENTINEL)) return null;
  pos += LNZ_SENTINEL.length;

  const juvEnd = bytes.subarray(pos, bodyEnd).indexOf(0);
  if (juvEnd < 0 || pos + juvEnd + 1 + LNZ_SENTINEL.length > bodyEnd) return null;
  const juvBytes = bytes.subarray(pos, pos + juvEnd);
  pos += juvEnd + 1;
  if (!matchesMarker(bytes, pos, LNZ_SENTINEL)) return null;
  pos += LNZ_SENTINEL.length;

  if (pos + 4 + CLOTHING_TABLE_BYTES > bodyEnd) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const postLnzInt = view.getInt32(pos, true);
  const clothesOffset = pos + 4;
  const tailOffset = clothesOffset + CLOTHING_TABLE_BYTES;

  const clothes = [];
  let cleanClothesTable = true;
  for (let slot = 0; slot < CLOTHING_SLOT_COUNT; slot++) {
    const slotAt = clothesOffset + slot * CLOTHING_SLOT_STRIDE;
    const rawSlot = bytes.subarray(slotAt, slotAt + CLOTHING_SLOT_STRIDE);
    if (rawSlot.every(b => b === 0)) continue;
    const type = view.getInt32(slotAt, true);
    const fileField = bytes.subarray(slotAt + 4, slotAt + 68);
    const clzField = bytes.subarray(slotAt + 68, slotAt + 196);
    const fileEnd = fileField.indexOf(0);
    const clzEnd = clzField.indexOf(0);
    if (
      fileEnd < 0 ||
      clzEnd < 0 ||
      fileField.subarray(fileEnd).some(b => b !== 0) ||
      clzField.subarray(clzEnd).some(b => b !== 0)
    ) {
      cleanClothesTable = false;
      break;
    }
    clothes.push({
      slot,
      type,
      file: readCStringCp1252(bytes, slotAt + 4, 64, "clothing file"),
      clz: readCStringCp1252(bytes, slotAt + 68, 128, "clothing CLZ"),
    });
  }

  const sameLnz =
    adultBytes.length === juvBytes.length &&
    adultBytes.every((b, idx) => b === juvBytes[idx]);
  const adultSplit = splitLnzBytes(adultBytes);
  const juvSplit = sameLnz ? null : splitLnzBytes(juvBytes);

  return {
    adultLines: adultSplit.lines,
    adultEol: adultSplit.eol,
    juvenileSameAsAdult: sameLnz,
    juvenileLines: juvSplit?.lines ?? null,
    juvenileEol: juvSplit?.eol ?? adultSplit.eol,
    postLnzInt,
    clothes: cleanClothesTable ? clothes : null,
    rawClothes: cleanClothesTable ? null : bytes.subarray(clothesOffset, tailOffset),
    tailOffset,
  };
}

function readHeaderFields(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, HEADER_BYTES);
  return {
    name: readCStringCp1252(bytes, 2, 256, "baby name"),
    displayBreed: readOptionalCString(bytes, 0x102, 256),
    breedPath: readOptionalCString(bytes, 0x202, 260),
    sessionId: view.getUint16(0, true),
    species: view.getInt32(0x310, true),
    uuid: bytesToHex(bytes.subarray(0x320, 0x330)),
    adoptionCode: readOptionalCString(bytes, 0x330, 256),
    adopted: bytes[0x430] !== 0,
    adoptedByte: bytes[0x430],
    loadType: view.getInt32(0x431, true),
  };
}

function readCareSection(bytes, bodyEnd) {
  if (bodyEnd < OFF_BRAINS + 36) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bodyEnd);
  const brains = {};
  for (let i = 0; i < BABYZ_BRAIN_KEYS.length; i++) {
    brains[BABYZ_BRAIN_KEYS[i]] = view.getInt32(OFF_BRAINS + i * 4, true);
  }
  return {
    minutesOut: view.getInt32(OFF_MINUTES_OUT, true),
    daysOut: view.getInt32(OFF_DAYS_OUT, true),
    lastMealTime: view.getInt32(OFF_LAST_MEAL, true),
    savedTime: view.getInt32(OFF_SAVED_TIME, true),
    variationSeed: view.getUint32(OFF_VARIATION_SEED, true),
    brains,
  };
}

export function decompileBabySaveToReframedObject(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError("Expected Babyz .baby Uint8Array.");
  const { bodyEnd } = readBabySaveParts(bytes);
  const header = readHeaderFields(bytes);
  const care = readCareSection(bytes, bodyEnd);
  const appearance = parseAppearanceSection(bytes, bodyEnd);

  // Extract length-prefixed portrait slices after pfmagic2\0.
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const portraits = [];
  let at = bodyEnd + PORTRAIT_MARKER.length;
  while (at < bytes.length) {
    const size = view.getUint32(at, true);
    const slice = bytes.subarray(at + 4, at + 4 + size);
    portraits.push({ size: slice.length, rle: encodeRleBase64(slice) });
    at += 4 + size;
  }

  const headerCopy = bytes.slice(0, HEADER_BYTES);
  headerCopy[0x31c] = 0;
  headerCopy[0x31d] = 0;
  headerCopy[0x31e] = 0;
  headerCopy[0x31f] = 0;

  if (!appearance) {
    const bodyBytes = bytes.subarray(HEADER_BYTES, bodyEnd);
    return {
      format: REFRAMED_BABY_SAVE_FORMAT,
      version: 1,
      header,
      care,
      appearance: null,
      framing: {
        mode: "raw-body",
        headerRle: encodeRleBase64(headerCopy),
        bodySize: bodyBytes.length,
        bodyRle: encodeRleBase64(bodyBytes),
        portraits,
      },
    };
  }

  const prefixBytes = bytes.subarray(HEADER_BYTES, OFF_APPEARANCE_START);
  const tailBytes = bytes.subarray(appearance.tailOffset, bodyEnd);
  return {
    format: REFRAMED_BABY_SAVE_FORMAT,
    version: 1,
    header,
    care,
    appearance: {
      adultLnz: appearance.adultLines,
      juvenileSameAsAdult: appearance.juvenileSameAsAdult,
      ...(appearance.juvenileSameAsAdult ? {} : { juvenileLnz: appearance.juvenileLines }),
      ...(appearance.clothes !== null ? { clothes: appearance.clothes } : {}),
    },
    framing: {
      mode: "structured",
      headerRle: encodeRleBase64(headerCopy),
      prefixSize: prefixBytes.length,
      prefixRle: encodeRleBase64(prefixBytes),
      adultEol: appearance.adultEol,
      juvenileEol: appearance.juvenileEol,
      postLnzInt: appearance.postLnzInt,
      ...(appearance.rawClothes
        ? { rawClothesRle: encodeRleBase64(appearance.rawClothes) }
        : {}),
      tailSize: tailBytes.length,
      tailRle: encodeRleBase64(tailBytes),
      portraits,
    },
  };
}

export function decompileBabySaveToReframedBytes(bytes, { pretty = true } = {}) {
  const doc = decompileBabySaveToReframedObject(bytes);
  return textEncoder.encode(JSON.stringify(doc, null, pretty ? 2 : 0) + (pretty ? "\n" : ""));
}

function applyHeaderEdits(headerBuf, headerDoc) {
  if (!headerDoc || typeof headerDoc !== "object") {
    throw new Error("Missing header section in Reframed Babyz save.");
  }
  const base = readHeaderFields(headerBuf);
  const view = new DataView(headerBuf.buffer, headerBuf.byteOffset, HEADER_BYTES);

  if (typeof headerDoc.name !== "string" || headerDoc.name.length === 0) {
    throw new Error("Saved baby name must be a non-empty string.");
  }
  if (headerDoc.name !== base.name) {
    writeCStringCp1252(headerBuf, 2, 256, headerDoc.name, "baby name");
  }
  if (headerDoc.displayBreed !== undefined && headerDoc.displayBreed !== null && headerDoc.displayBreed !== base.displayBreed) {
    writeCStringCp1252(headerBuf, 0x102, 256, String(headerDoc.displayBreed), "display breed");
  }
  if (headerDoc.breedPath !== undefined && headerDoc.breedPath !== null && headerDoc.breedPath !== base.breedPath) {
    writeCStringCp1252(headerBuf, 0x202, 260, String(headerDoc.breedPath), "breed path");
  }
  if (headerDoc.sessionId !== undefined) {
    if (!Number.isInteger(headerDoc.sessionId) || headerDoc.sessionId < 0 || headerDoc.sessionId > 0xffff) {
      throw new Error("Invalid sessionId in Babyz save header.");
    }
    view.setUint16(0, headerDoc.sessionId, true);
  }
  if (headerDoc.species !== undefined) {
    if (!Number.isInteger(headerDoc.species)) throw new Error("Invalid species in Babyz save header.");
    view.setInt32(0x310, headerDoc.species, true);
  }
  if (headerDoc.uuid !== undefined && headerDoc.uuid !== base.uuid) {
    headerBuf.set(hexToBytes(headerDoc.uuid, 16), 0x320);
  }
  if (headerDoc.adoptionCode !== undefined && headerDoc.adoptionCode !== null && headerDoc.adoptionCode !== base.adoptionCode) {
    writeCStringCp1252(headerBuf, 0x330, 256, String(headerDoc.adoptionCode), "adoption code");
  }
  if (headerDoc.adopted !== undefined && Boolean(headerDoc.adopted) !== base.adopted) {
    headerBuf[0x430] = headerDoc.adopted ? (Number.isInteger(headerDoc.adoptedByte) && headerDoc.adoptedByte > 0 ? headerDoc.adoptedByte & 0xff : 1) : 0;
  } else if (Number.isInteger(headerDoc.adoptedByte) && headerDoc.adoptedByte !== base.adoptedByte) {
    headerBuf[0x430] = headerDoc.adoptedByte & 0xff;
  }
  if (headerDoc.loadType !== undefined) {
    if (!Number.isInteger(headerDoc.loadType)) throw new Error("Invalid loadType in Babyz save header.");
    view.setInt32(0x431, headerDoc.loadType, true);
  }
  view.setUint32(0x318, FORMAT_VERSION, true);
}

function applyCareEdits(targetBytes, bodyOffset, careDoc) {
  if (!careDoc || typeof careDoc !== "object") return;
  const minBodyBytes = OFF_BRAINS + 36 - HEADER_BYTES;
  if (targetBytes.length - bodyOffset < minBodyBytes) return;
  const view = new DataView(targetBytes.buffer, targetBytes.byteOffset, targetBytes.byteLength);
  const rel = offset => bodyOffset + (offset - HEADER_BYTES);

  const setInt = (value, offset, label) => {
    if (value === undefined) return;
    if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
      throw new Error(`Invalid ${label} in Babyz care fields.`);
    }
    view.setInt32(rel(offset), value, true);
  };

  setInt(careDoc.minutesOut, OFF_MINUTES_OUT, "minutesOut");
  setInt(careDoc.daysOut, OFF_DAYS_OUT, "daysOut");
  setInt(careDoc.lastMealTime, OFF_LAST_MEAL, "lastMealTime");
  setInt(careDoc.savedTime, OFF_SAVED_TIME, "savedTime");

  if (careDoc.variationSeed !== undefined) {
    if (!Number.isInteger(careDoc.variationSeed) || careDoc.variationSeed < 0 || careDoc.variationSeed > 0xffffffff) {
      throw new Error("Invalid variationSeed in Babyz care fields.");
    }
    view.setUint32(rel(OFF_VARIATION_SEED), careDoc.variationSeed, true);
  }

  if (careDoc.brains && typeof careDoc.brains === "object") {
    for (let i = 0; i < BABYZ_BRAIN_KEYS.length; i++) {
      const key = BABYZ_BRAIN_KEYS[i];
      if (Object.hasOwn(careDoc.brains, key)) {
        setInt(careDoc.brains[key], OFF_BRAINS + i * 4, `brains.${key}`);
      }
    }
  }
}

function encodeClothingTable(clothes, rawClothesRle) {
  if (!Array.isArray(clothes)) {
    if (typeof rawClothesRle === "string") {
      return decodeRleBase64(rawClothesRle, CLOTHING_TABLE_BYTES, CLOTHING_TABLE_BYTES);
    }
    return new Uint8Array(CLOTHING_TABLE_BYTES);
  }
  const table = new Uint8Array(CLOTHING_TABLE_BYTES);
  const view = new DataView(table.buffer);
  const seen = new Set();
  for (const item of clothes) {
    if (!item || typeof item !== "object" || !Number.isInteger(item.slot) || item.slot < 0 || item.slot >= CLOTHING_SLOT_COUNT) {
      throw new Error("Invalid clothing slot index in Babyz save.");
    }
    if (seen.has(item.slot)) throw new Error(`Duplicate clothing slot ${item.slot} in Babyz save.`);
    seen.add(item.slot);
    const slotAt = item.slot * CLOTHING_SLOT_STRIDE;
    const type = item.type !== undefined ? item.type : item.slot;
    if (!Number.isInteger(type)) throw new Error("Invalid clothing slot type.");
    if (typeof item.file !== "string" || item.file.length === 0 || typeof item.clz !== "string" || item.clz.length === 0) {
      throw new Error("Clothing slot entry requires non-empty file and clz paths.");
    }
    view.setInt32(slotAt, type, true);
    writeCStringCp1252(table, slotAt + 4, 64, item.file, "clothing file");
    writeCStringCp1252(table, slotAt + 68, 128, item.clz, "clothing CLZ");
  }
  return table;
}

export function compileReframedBabyToBinary(input) {
  let doc = input;
  if (input instanceof Uint8Array) {
    doc = JSON.parse(textDecoder.decode(input));
  } else if (typeof input === "string") {
    doc = JSON.parse(input);
  }
  if (!doc || typeof doc !== "object" || doc.format !== REFRAMED_BABY_SAVE_FORMAT || doc.version !== 1) {
    throw new Error("Unsupported Reframed Babyz save format.");
  }
  const framing = doc.framing;
  if (!framing || typeof framing !== "object" || !Array.isArray(framing.portraits) || framing.portraits.length < 1 || framing.portraits.length > 2) {
    throw new Error("Invalid framing section in Reframed Babyz save.");
  }

  const headerBuf = framing.headerRle
    ? decodeRleBase64(framing.headerRle, HEADER_BYTES, HEADER_BYTES)
    : new Uint8Array(HEADER_BYTES);
  applyHeaderEdits(headerBuf, doc.header);

  const portraitDibs = framing.portraits.map(entry => {
    if (!entry || typeof entry !== "object") throw new Error("Invalid portrait entry in Reframed Babyz save.");
    return decodeRleBase64(entry.rle, entry.size, 2 * 1024 * 1024);
  });
  const portraitsBytes =
    PORTRAIT_MARKER.length + portraitDibs.reduce((sum, dib) => sum + 4 + dib.length, 0);

  let bodyBytes;
  if (framing.mode === "raw-body") {
    if (doc.appearance !== null && doc.appearance !== undefined) {
      throw new Error("Raw-body Babyz save cannot carry structured appearance.");
    }
    bodyBytes = decodeRleBase64(framing.bodyRle, framing.bodySize, 4 * 1024 * 1024);
    applyCareEdits(bodyBytes, 0, doc.care);
  } else if (framing.mode === "structured") {
    if (!doc.appearance || typeof doc.appearance !== "object") {
      throw new Error("Missing appearance section in structured Babyz save.");
    }
    const expectedPrefix = OFF_APPEARANCE_START - HEADER_BYTES;
    if (framing.prefixSize !== expectedPrefix) {
      throw new Error("Unexpected Babyz prefix byte size.");
    }
    const prefix = decodeRleBase64(framing.prefixRle, expectedPrefix, expectedPrefix);
    applyCareEdits(prefix, 0, doc.care);

    const adultBytes = joinLnzLines(doc.appearance.adultLnz, framing.adultEol ?? "crlf");
    const juvSame = doc.appearance.juvenileSameAsAdult === true && !Array.isArray(doc.appearance.juvenileLnz);
    const juvBytes = juvSame
      ? adultBytes
      : joinLnzLines(doc.appearance.juvenileLnz, framing.juvenileEol ?? framing.adultEol ?? "crlf");
    const clothesBytes = encodeClothingTable(doc.appearance.clothes, framing.rawClothesRle);
    const tailBytes = decodeRleBase64(framing.tailRle, framing.tailSize, 4 * 1024 * 1024);

    const bodyLen =
      prefix.length +
      adultBytes.length + 1 + LNZ_SENTINEL.length +
      juvBytes.length + 1 + LNZ_SENTINEL.length +
      4 + clothesBytes.length + tailBytes.length;
    bodyBytes = new Uint8Array(bodyLen);
    let pos = 0;
    bodyBytes.set(prefix, pos);
    pos += prefix.length;
    bodyBytes.set(adultBytes, pos);
    pos += adultBytes.length;
    bodyBytes[pos++] = 0;
    bodyBytes.set(LNZ_SENTINEL, pos);
    pos += LNZ_SENTINEL.length;
    bodyBytes.set(juvBytes, pos);
    pos += juvBytes.length;
    bodyBytes[pos++] = 0;
    bodyBytes.set(LNZ_SENTINEL, pos);
    pos += LNZ_SENTINEL.length;
    const postInt = framing.postLnzInt ?? 0;
    if (!Number.isInteger(postInt)) throw new Error("Invalid postLnzInt in Babyz save.");
    new DataView(bodyBytes.buffer).setInt32(pos, postInt, true);
    pos += 4;
    bodyBytes.set(clothesBytes, pos);
    pos += clothesBytes.length;
    bodyBytes.set(tailBytes, pos);
  } else {
    throw new Error("Unknown framing mode in Reframed Babyz save.");
  }

  const out = new Uint8Array(HEADER_BYTES + bodyBytes.length + portraitsBytes);
  out.set(headerBuf, 0);
  out.set(bodyBytes, HEADER_BYTES);
  let pPos = HEADER_BYTES + bodyBytes.length;
  out.set(PORTRAIT_MARKER, pPos);
  pPos += PORTRAIT_MARKER.length;
  const outView = new DataView(out.buffer);
  for (const dib of portraitDibs) {
    outView.setUint32(pPos, dib.length, true);
    pPos += 4;
    out.set(dib, pPos);
    pPos += dib.length;
  }

  outView.setUint16(0x31e, sum16(bodyBytes), true);
  outView.setUint16(0x31c, babySaveHeaderSum(out), true);
  readBabySaveParts(out);
  return out;
}
