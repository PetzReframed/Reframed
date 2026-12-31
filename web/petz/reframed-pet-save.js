// Modern human- and machine-editable Petz save format (.pet.json,
// reframed-pet-save-v1) with lossless bidirectional conversion to and from
// Petz 5 (0x0acb0003) and Petz 3/4 (0x0acb0002) .pet files.
//
// Exposes header identity, variationSeed, named brain sliders, painted ball &
// group colors, adult/juvenile LNZ line arrays (deduplicated when identical),
// worn clothing slots, biological flags (sex, spayed, dependent, pregnant) and
// Petz Profile owner/comment strings as clean JSON fields. Recomputes both
// 16-bit payload (0x31e) and header (0x31c) checksums and supports compiling to
// either Petz 5 or Petz 4 binary .pet files.

import {
  bytesToHex,
  decodeBijectiveCp1252,
  decodeRleBase64,
  encodeBijectiveCp1252,
  encodeRleBase64,
  hexToBytes,
  joinLnzLines,
  readCStringCp1252,
  splitLnzBytes,
  writeCStringCp1252,
} from "../shared/reframed-byte-rle.js";
import { editablePetForPetz5, originalBreedPet, readSavedPetSections, savedPetForPetz4 } from "./browser-export-target.js";
import { PET_HEADER_BYTES, PET_STATE_BYTES, inspectPetAppearance } from "./pet-save.js";

export const REFRAMED_PET_SAVE_FORMAT = "reframed-pet-save-v1";

const PETZ5_VERSION = 0x0acb0003;
const PETZ4_VERSION = 0x0acb0002;
const CHECKSUM_OFFSET = 0x31c;
const PAYLOAD_CHECKSUM_OFFSET = 0x31e;
const VARIATION_SEED_OFFSET = PET_HEADER_BYTES + 79;
const BRAIN_OFFSET = PET_HEADER_BYTES + 83 + 0x960;
const SAVED_COLOR_FLAGS_OFFSET = PET_STATE_BYTES + 4;
const EYELID_OVERRIDE_OFFSET = SAVED_COLOR_FLAGS_OFFSET + 2;
const COLOR_MASK_COUNT_OFFSET = SAVED_COLOR_FLAGS_OFFSET + 6;
const COLOR_MASK_OFFSET = COLOR_MASK_COUNT_OFFSET + 4;
const COLOR_GROUPS_OFFSET = COLOR_MASK_OFFSET + 512 + 4;
const COLOR_VALUES_OFFSET = COLOR_GROUPS_OFFSET + 15 * 4 + 4;
const APPEARANCE_MARKER_OFFSET = COLOR_VALUES_OFFSET + 512 * 4 + 4;
const STATE_MARKER = new TextEncoder().encode("p.f.magicpetzIII\0");
const FAMILY_MARKER = new TextEncoder().encode("PfMaGiCpEtZIII\0");
const PICTURE_MARKER = new TextEncoder().encode("PFMAGICPETZIII\0");
const LNZ_SENTINEL = new Uint8Array([0xaa, 0xcc, 0xbb, 0x03]);
const CLOTHING_SLOT_STRIDE = 196;

export const PETZ_BRAIN_KEYS = Object.freeze([
  "energy",
  "fullness",
  "fatness",
  "sickness",
  "catnip",
  "fleas",
  "horniness",
  "neglect",
  "age",
]);

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8", { fatal: true });

function sum16(bytes) {
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) sum += bytes[i];
  return sum & 0xffff;
}

function headerChecksum(bytes) {
  return (sum16(bytes.subarray(0, PET_HEADER_BYTES)) - bytes[CHECKSUM_OFFSET] - bytes[CHECKSUM_OFFSET + 1]) & 0xffff;
}

export function isReframedPetSaveBytes(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 32 || bytes.length > 16 * 1024 * 1024) {
    return false;
  }
  let at = 0;
  while (at < bytes.length && (bytes[at] === 0x20 || bytes[at] === 0x09 || bytes[at] === 0x0a || bytes[at] === 0x0d)) {
    at++;
  }
  if (bytes[at] !== 0x7b) return false;
  const head = new TextDecoder("latin1").decode(bytes.subarray(at, Math.min(bytes.length, at + 256)));
  return head.includes(`"${REFRAMED_PET_SAVE_FORMAT}"`);
}

function findFamilyProfileSpans(bytes, afterAppearance, payloadEnd) {
  let familyAt = -1;
  for (let at = afterAppearance; at <= payloadEnd - FAMILY_MARKER.length; at++) {
    if (bytes[at] !== FAMILY_MARKER[0]) continue;
    let match = true;
    for (let i = 1; i < FAMILY_MARKER.length; i++) {
      if (bytes[at + i] !== FAMILY_MARKER[i]) {
        match = false;
        break;
      }
    }
    if (!match) continue;
    if (familyAt !== -1) return null;
    familyAt = at;
  }
  if (familyAt < 0) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, payloadEnd);
  let pos = familyAt + FAMILY_MARKER.length + 4;
  let nodes = 0;
  function walkAncestry(depth) {
    if (depth > 64 || ++nodes > 1024 || pos + 16 > payloadEnd) return false;
    pos += 16;
    for (let k = 0; k < 3; k++) {
      if (pos + 4 > payloadEnd) return false;
      const len = view.getInt32(pos, true);
      if (len < 0 || len > 255 || pos + 4 + len > payloadEnd) return false;
      pos += 4 + len;
    }
    if (pos + 13 > payloadEnd) return false;
    pos += 12;
    if (bytes[pos++] > 3) return false;
    for (let p = 0; p < 2; p++) {
      if (pos >= payloadEnd) return false;
      const hasParent = bytes[pos++];
      if (hasParent > 1) return false;
      if (hasParent === 1 && !walkAncestry(depth + 1)) return false;
    }
    return true;
  }
  if (!walkAncestry(0)) return null;
  if (pos + 4 > payloadEnd) return null;
  const ownerLenAt = pos;
  const ownerLen = view.getInt32(ownerLenAt, true);
  if (ownerLen < 0 || ownerLen > 255 || ownerLenAt + 4 + ownerLen + 4 > payloadEnd) return null;
  const commentLenAt = ownerLenAt + 4 + ownerLen;
  const commentLen = view.getInt32(commentLenAt, true);
  if (commentLen < 0 || commentLen > 0x7ffe || commentLenAt + 4 + commentLen > payloadEnd) return null;

  return {
    ownerStart: ownerLenAt,
    ownerText: decodeBijectiveCp1252(bytes.subarray(ownerLenAt + 4, ownerLenAt + 4 + ownerLen)),
    commentStart: commentLenAt,
    commentEnd: commentLenAt + 4 + commentLen,
    commentText: decodeBijectiveCp1252(bytes.subarray(commentLenAt + 4, commentLenAt + 4 + commentLen)),
  };
}

function readHeaderFields(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, PET_HEADER_BYTES);
  const speciesCode = view.getInt32(0x310, true);
  return {
    name: readCStringCp1252(bytes, 2, 256, "pet name"),
    breed: readCStringCp1252(bytes, 0x102, 256, "breed name"),
    breedPath: readCStringCp1252(bytes, 0x202, 260, "breed path"),
    species: speciesCode === 1 ? "dog" : "cat",
    characterId: view.getInt16(0, true),
    uuid: bytesToHex(bytes.subarray(0x320, 0x330)),
  };
}

export function decompilePetSaveToReframedObject(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError("Expected Petz .pet Uint8Array.");
  // Validate complete StreamIn framing as well as appearance regions.
  readSavedPetSections(bytes);
  const inspection = inspectPetAppearance(bytes, { allowPetz4: true, needs: "report" });
  const isPetz4 = inspection.formatVersion === "0x0acb0002";
  const slotCount = isPetz4 ? 17 : 18;
  const clothesBytesCount = slotCount * CLOTHING_SLOT_STRIDE;
  const payloadEnd = inspection.payloadOffset + inspection.payloadBytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  const header = readHeaderFields(bytes);
  const brains = {};
  for (let i = 0; i < PETZ_BRAIN_KEYS.length; i++) {
    brains[PETZ_BRAIN_KEYS[i]] = view.getInt32(BRAIN_OFFSET + i * 4, true);
  }
  const variationSeed = view.getUint32(VARIATION_SEED_OFFSET, true);

  // Saved colors (512 painted balls + 15 color groups).
  const paintedBalls = {};
  for (let i = 0; i < 512; i++) {
    if (bytes[COLOR_MASK_OFFSET + i] !== 0) {
      paintedBalls[String(i)] = view.getInt32(COLOR_VALUES_OFFSET + i * 4, true);
    }
  }
  const groupColors = Array.from({ length: 15 }, (_, i) => view.getInt32(COLOR_GROUPS_OFFSET + i * 4, true));
  const savedColors = {
    enabled: bytes[SAVED_COLOR_FLAGS_OFFSET] !== 0,
    suppressed: bytes[SAVED_COLOR_FLAGS_OFFSET + 1] !== 0,
    eyelidOverride: view.getInt32(EYELID_OVERRIDE_OFFSET, true),
    paintedBalls,
    groupColors,
  };

  const adultDef = inspection.appearance.adult;
  const juvDef = inspection.appearance.juvenile;
  const adultRaw = bytes.subarray(adultDef.offset, adultDef.offset + adultDef.byteLength);
  const juvRaw = bytes.subarray(juvDef.offset, juvDef.offset + juvDef.byteLength);
  const sameLnz = adultRaw.length === juvRaw.length && adultRaw.every((b, idx) => b === juvRaw[idx]);
  const adultSplit = splitLnzBytes(adultRaw);
  const juvSplit = sameLnz ? null : splitLnzBytes(juvRaw);

  const postLnzOffset = juvDef.offset + juvDef.byteLength + 1 + LNZ_SENTINEL.length;
  const postLnzInt = view.getInt32(postLnzOffset, true);
  const clothesOffset = postLnzOffset + 4;
  const afterClothesOffset = clothesOffset + clothesBytesCount;

  const clothes = [];
  let cleanClothesTable = true;
  for (let slot = 0; slot < slotCount; slot++) {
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

  const bioOffset = inspection.appearance.endOffset;
  const sexByte = bytes[bioOffset];
  const spayedByte = bytes[bioOffset + 1];
  const dependentByte = bytes[bioOffset + 2];
  const pregnantByte = bytes[bioOffset + 3];
  const bio = {
    sex: sexByte !== 0 ? "female" : "male",
    sexByte,
    spayed: spayedByte !== 0,
    spayedByte,
    dependent: dependentByte !== 0,
    pregnant: pregnantByte !== 0,
  };

  const profileSpans = findFamilyProfileSpans(bytes, bioOffset + 4, payloadEnd);
  const profile = profileSpans
    ? { owner: profileSpans.ownerText, comment: profileSpans.commentText }
    : null;

  const headerCopy = bytes.slice(0, PET_HEADER_BYTES);
  headerCopy[CHECKSUM_OFFSET] = 0;
  headerCopy[CHECKSUM_OFFSET + 1] = 0;
  headerCopy[PAYLOAD_CHECKSUM_OFFSET] = 0;
  headerCopy[PAYLOAD_CHECKSUM_OFFSET + 1] = 0;

  const prefixEnd = APPEARANCE_MARKER_OFFSET + STATE_MARKER.length;
  const prefixBytes = bytes.subarray(PET_HEADER_BYTES, prefixEnd);
  const picturesBytes = bytes.subarray(payloadEnd + PICTURE_MARKER.length);

  let tailFraming;
  if (profileSpans) {
    const midBytes = bytes.subarray(afterClothesOffset, profileSpans.ownerStart);
    const postProfileBytes = bytes.subarray(profileSpans.commentEnd, payloadEnd);
    tailFraming = {
      profileSplit: true,
      midSize: midBytes.length,
      midRle: encodeRleBase64(midBytes),
      bioRelativeOffset: bioOffset - afterClothesOffset,
      postProfileSize: postProfileBytes.length,
      postProfileRle: encodeRleBase64(postProfileBytes),
    };
  } else {
    const tailBytes = bytes.subarray(afterClothesOffset, payloadEnd);
    tailFraming = {
      profileSplit: false,
      tailSize: tailBytes.length,
      tailRle: encodeRleBase64(tailBytes),
      bioRelativeOffset: bioOffset - afterClothesOffset,
    };
  }

  return {
    format: REFRAMED_PET_SAVE_FORMAT,
    version: 1,
    sourceFormatVersion: isPetz4 ? "petz4" : "petz5",
    header,
    variationSeed,
    brains,
    savedColors,
    appearance: {
      adultLnz: adultSplit.lines,
      juvenileSameAsAdult: sameLnz,
      ...(sameLnz ? {} : { juvenileLnz: juvSplit.lines }),
      ...(cleanClothesTable ? { clothes } : {}),
    },
    bio,
    ...(profile ? { profile } : {}),
    framing: {
      headerRle: encodeRleBase64(headerCopy),
      prefixSize: prefixBytes.length,
      prefixRle: encodeRleBase64(prefixBytes),
      adultEol: adultSplit.eol,
      juvenileEol: juvSplit?.eol ?? adultSplit.eol,
      postLnzInt,
      slotCount,
      ...(cleanClothesTable ? {} : { rawClothesRle: encodeRleBase64(bytes.subarray(clothesOffset, afterClothesOffset)) }),
      ...tailFraming,
      picturesSize: picturesBytes.length,
      picturesRle: encodeRleBase64(picturesBytes),
    },
  };
}

export function decompilePetSaveToReframedBytes(bytes, { pretty = true } = {}) {
  const doc = decompilePetSaveToReframedObject(bytes);
  return textEncoder.encode(JSON.stringify(doc, null, pretty ? 2 : 0) + (pretty ? "\n" : ""));
}

function applyHeaderEdits(headerBuf, headerDoc, isPetz4) {
  if (!headerDoc || typeof headerDoc !== "object") {
    throw new Error("Missing header section in Reframed Petz save.");
  }
  const base = readHeaderFields(headerBuf);
  const view = new DataView(headerBuf.buffer, headerBuf.byteOffset, PET_HEADER_BYTES);

  if (typeof headerDoc.name !== "string" || headerDoc.name.length === 0) {
    throw new Error("Saved pet name must be a non-empty string.");
  }
  if (headerDoc.name !== base.name) {
    writeCStringCp1252(headerBuf, 2, 256, headerDoc.name, "pet name");
  }
  if (typeof headerDoc.breed !== "string" || headerDoc.breed.length === 0) {
    throw new Error("Saved breed name must be a non-empty string.");
  }
  if (headerDoc.breed !== base.breed) {
    writeCStringCp1252(headerBuf, 0x102, 256, headerDoc.breed, "breed name");
  }
  if (typeof headerDoc.breedPath !== "string" || headerDoc.breedPath.length === 0) {
    throw new Error("Saved breedPath must be a non-empty string.");
  }
  if (headerDoc.breedPath !== base.breedPath) {
    writeCStringCp1252(headerBuf, 0x202, 260, headerDoc.breedPath, "breed path");
  }
  if (headerDoc.species !== undefined) {
    if (headerDoc.species !== "cat" && headerDoc.species !== "dog") {
      throw new Error("Pet species must be 'cat' or 'dog'.");
    }
    view.setInt32(0x310, headerDoc.species === "dog" ? 1 : 0, true);
  }
  if (headerDoc.characterId !== undefined) {
    if (!Number.isInteger(headerDoc.characterId) || headerDoc.characterId < -0x8000 || headerDoc.characterId > 0x7fff) {
      throw new Error("Invalid characterId in Petz save header.");
    }
    view.setInt16(0, headerDoc.characterId, true);
  }
  if (headerDoc.uuid !== undefined && headerDoc.uuid !== base.uuid) {
    headerBuf.set(hexToBytes(headerDoc.uuid, 16), 0x320);
  }
  view.setUint32(0x318, isPetz4 ? PETZ4_VERSION : PETZ5_VERSION, true);
}

function applyPrefixEdits(prefix, doc) {
  const view = new DataView(prefix.buffer, prefix.byteOffset, prefix.byteLength);
  const rel = offset => offset - PET_HEADER_BYTES;

  if (doc.variationSeed !== undefined) {
    if (!Number.isInteger(doc.variationSeed) || doc.variationSeed < 0 || doc.variationSeed > 0xffffffff) {
      throw new Error("Invalid variationSeed in Petz save.");
    }
    view.setUint32(rel(VARIATION_SEED_OFFSET), doc.variationSeed, true);
  }

  if (doc.brains && typeof doc.brains === "object") {
    for (let i = 0; i < PETZ_BRAIN_KEYS.length; i++) {
      const key = PETZ_BRAIN_KEYS[i];
      if (!Object.hasOwn(doc.brains, key)) continue;
      const val = doc.brains[key];
      if (!Number.isInteger(val) || val < -0x80000000 || val > 0x7fffffff) {
        throw new Error(`Invalid brains.${key} in Petz save.`);
      }
      view.setInt32(rel(BRAIN_OFFSET + i * 4), val, true);
    }
  }

  if (doc.savedColors && typeof doc.savedColors === "object") {
    const sc = doc.savedColors;
    const flagsRel = rel(SAVED_COLOR_FLAGS_OFFSET);
    if (sc.enabled !== undefined) {
      if (!sc.enabled) prefix[flagsRel] = 0;
      else if (prefix[flagsRel] === 0) prefix[flagsRel] = 1;
    }
    if (sc.suppressed !== undefined) {
      if (!sc.suppressed) prefix[flagsRel + 1] = 0;
      else if (prefix[flagsRel + 1] === 0) prefix[flagsRel + 1] = 1;
    }
    if (sc.eyelidOverride !== undefined) {
      if (!Number.isInteger(sc.eyelidOverride)) throw new Error("Invalid eyelidOverride.");
      view.setInt32(rel(EYELID_OVERRIDE_OFFSET), sc.eyelidOverride, true);
    }
    if (Array.isArray(sc.groupColors)) {
      if (sc.groupColors.length !== 15) throw new Error("savedColors.groupColors must have 15 integers.");
      for (let i = 0; i < 15; i++) {
        if (!Number.isInteger(sc.groupColors[i])) throw new Error("Invalid group color integer.");
        view.setInt32(rel(COLOR_GROUPS_OFFSET + i * 4), sc.groupColors[i], true);
      }
    }
    if (sc.paintedBalls && typeof sc.paintedBalls === "object" && !Array.isArray(sc.paintedBalls)) {
      const maskRel = rel(COLOR_MASK_OFFSET);
      const valRel = rel(COLOR_VALUES_OFFSET);
      // Preserve existing inactive value slots while updating active mask + values.
      const nextActive = new Map();
      for (const [k, v] of Object.entries(sc.paintedBalls)) {
        const idx = Number(k);
        if (!Number.isInteger(idx) || idx < 0 || idx >= 512 || !Number.isInteger(v)) {
          throw new Error(`Invalid paintedBalls entry ${k}.`);
        }
        nextActive.set(idx, v);
      }
      for (let i = 0; i < 512; i++) {
        if (nextActive.has(i)) {
          if (prefix[maskRel + i] === 0) prefix[maskRel + i] = 1;
          view.setInt32(valRel + i * 4, nextActive.get(i), true);
        } else if (prefix[maskRel + i] !== 0) {
          prefix[maskRel + i] = 0;
          view.setInt32(valRel + i * 4, 0, true);
        }
      }
    }
  }
}

function encodeClothingTable(clothes, slotCount, rawClothesRle) {
  const tableBytes = slotCount * CLOTHING_SLOT_STRIDE;
  if (!Array.isArray(clothes)) {
    if (typeof rawClothesRle === "string") {
      return decodeRleBase64(rawClothesRle, tableBytes, tableBytes);
    }
    return new Uint8Array(tableBytes);
  }
  const table = new Uint8Array(tableBytes);
  const view = new DataView(table.buffer);
  const seen = new Set();
  for (const item of clothes) {
    if (!item || typeof item !== "object" || !Number.isInteger(item.slot) || item.slot < 0 || item.slot >= slotCount) {
      throw new Error(`Invalid clothing slot index in Petz save (expected 0..${slotCount - 1}).`);
    }
    if (seen.has(item.slot)) throw new Error(`Duplicate clothing slot ${item.slot}.`);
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

function applyBioEdits(midOrTail, bioRel, bioDoc) {
  if (!bioDoc || typeof bioDoc !== "object") return;
  if (!Number.isInteger(bioRel) || bioRel < 0 || bioRel + 4 > midOrTail.length) {
    throw new Error("Invalid bioRelativeOffset in Reframed Petz save.");
  }
  if (bioDoc.sex !== undefined) {
    if (bioDoc.sex !== "male" && bioDoc.sex !== "female") throw new Error("bio.sex must be 'male' or 'female'.");
    const wantFemale = bioDoc.sex === "female";
    if (!wantFemale) midOrTail[bioRel] = 0;
    else if (midOrTail[bioRel] === 0) {
      midOrTail[bioRel] = Number.isInteger(bioDoc.sexByte) && bioDoc.sexByte > 0 ? bioDoc.sexByte & 0xff : 1;
    }
  } else if (Number.isInteger(bioDoc.sexByte)) {
    midOrTail[bioRel] = bioDoc.sexByte & 0xff;
  }

  if (bioDoc.spayed !== undefined) {
    const wantSpayed = Boolean(bioDoc.spayed);
    if (!wantSpayed) midOrTail[bioRel + 1] = 0;
    else if (midOrTail[bioRel + 1] === 0) {
      midOrTail[bioRel + 1] = Number.isInteger(bioDoc.spayedByte) && bioDoc.spayedByte > 0 ? bioDoc.spayedByte & 0xff : 1;
    }
  } else if (Number.isInteger(bioDoc.spayedByte)) {
    midOrTail[bioRel + 1] = bioDoc.spayedByte & 0xff;
  }
}

function encodeLengthPrefixedText(text, maxBytes, label) {
  const bytes = encodeBijectiveCp1252(String(text ?? ""), label);
  if (bytes.length > maxBytes) throw new Error(`${label} exceeds ${maxBytes} bytes.`);
  const out = new Uint8Array(4 + bytes.length);
  new DataView(out.buffer).setInt32(0, bytes.length, true);
  out.set(bytes, 4);
  return out;
}

// Compiles a reframed-pet-save-v1 document back into binary .pet bytes.
// target:
//   - "source" (default): preserves the original Petz 5 or Petz 4 binary version
//   - "petz5": upgrades Petz 4 saves to Petz 5 layout via editablePetForPetz5
//   - "petz5-retail": upgrades to Petz 5 layout and maps hosted Pigz/Bunnyz breed paths
//   - "petz4": compiles and converts to Petz 4 layout via savedPetForPetz4
export function compileReframedPetToBinary(input, { target = "source", force = false } = {}) {
  let doc = input;
  if (input instanceof Uint8Array) {
    doc = JSON.parse(textDecoder.decode(input));
  } else if (typeof input === "string") {
    doc = JSON.parse(input);
  }
  if (!doc || typeof doc !== "object" || doc.format !== REFRAMED_PET_SAVE_FORMAT || doc.version !== 1) {
    throw new Error("Unsupported Reframed Petz save format.");
  }
  const framing = doc.framing;
  if (!framing || typeof framing !== "object" || !doc.appearance || typeof doc.appearance !== "object") {
    throw new Error("Missing framing or appearance section in Reframed Petz save.");
  }

  const isSourcePetz4 = doc.sourceFormatVersion === "petz4";
  const slotCount = isSourcePetz4 ? 17 : 18;
  if (framing.slotCount !== slotCount) {
    throw new Error("Mismatched clothing slot count in Reframed Petz save.");
  }

  const headerBuf = decodeRleBase64(framing.headerRle, PET_HEADER_BYTES, PET_HEADER_BYTES);
  applyHeaderEdits(headerBuf, doc.header, isSourcePetz4);

  const expectedPrefix = APPEARANCE_MARKER_OFFSET + STATE_MARKER.length - PET_HEADER_BYTES;
  if (framing.prefixSize !== expectedPrefix) {
    throw new Error("Unexpected Petz prefix byte size.");
  }
  const prefix = decodeRleBase64(framing.prefixRle, expectedPrefix, expectedPrefix);
  applyPrefixEdits(prefix, doc);

  const adultBytes = joinLnzLines(doc.appearance.adultLnz, framing.adultEol ?? "crlf");
  const juvSame = doc.appearance.juvenileSameAsAdult === true && !Array.isArray(doc.appearance.juvenileLnz);
  const juvBytes = juvSame
    ? adultBytes
    : joinLnzLines(doc.appearance.juvenileLnz, framing.juvenileEol ?? framing.adultEol ?? "crlf");
  const clothesBytes = encodeClothingTable(doc.appearance.clothes, slotCount, framing.rawClothesRle);

  let tailChunks;
  if (framing.profileSplit) {
    const mid = decodeRleBase64(framing.midRle, framing.midSize, 4 * 1024 * 1024);
    applyBioEdits(mid, framing.bioRelativeOffset, doc.bio);
    const ownerChunk = encodeLengthPrefixedText(doc.profile?.owner ?? "", 255, "owner");
    const commentChunk = encodeLengthPrefixedText(doc.profile?.comment ?? "", 0x7ffe, "comment");
    const postProfile = decodeRleBase64(framing.postProfileRle, framing.postProfileSize, 4 * 1024 * 1024);
    tailChunks = [mid, ownerChunk, commentChunk, postProfile];
  } else {
    const tail = decodeRleBase64(framing.tailRle, framing.tailSize, 8 * 1024 * 1024);
    applyBioEdits(tail, framing.bioRelativeOffset, doc.bio);
    tailChunks = [tail];
  }

  const picturesBytes = decodeRleBase64(framing.picturesRle, framing.picturesSize, 4 * 1024 * 1024);
  const tailLen = tailChunks.reduce((sum, part) => sum + part.length, 0);
  const payloadBytes =
    prefix.length +
    adultBytes.length + 1 + LNZ_SENTINEL.length +
    juvBytes.length + 1 + LNZ_SENTINEL.length +
    4 + clothesBytes.length + tailLen;

  const out = new Uint8Array(PET_HEADER_BYTES + payloadBytes + PICTURE_MARKER.length + picturesBytes.length);
  out.set(headerBuf, 0);
  let pos = PET_HEADER_BYTES;
  out.set(prefix, pos);
  pos += prefix.length;
  out.set(adultBytes, pos);
  pos += adultBytes.length;
  out[pos++] = 0;
  out.set(LNZ_SENTINEL, pos);
  pos += LNZ_SENTINEL.length;
  out.set(juvBytes, pos);
  pos += juvBytes.length;
  out[pos++] = 0;
  out.set(LNZ_SENTINEL, pos);
  pos += LNZ_SENTINEL.length;

  const postInt = framing.postLnzInt ?? 0;
  if (!Number.isInteger(postInt)) throw new Error("Invalid postLnzInt in Petz save.");
  const outView = new DataView(out.buffer);
  outView.setInt32(pos, postInt, true);
  pos += 4;
  out.set(clothesBytes, pos);
  pos += clothesBytes.length;
  for (const part of tailChunks) {
    out.set(part, pos);
    pos += part.length;
  }

  const payloadEnd = pos;
  out.set(PICTURE_MARKER, pos);
  pos += PICTURE_MARKER.length;
  out.set(picturesBytes, pos);

  outView.setUint16(PAYLOAD_CHECKSUM_OFFSET, sum16(out.subarray(PET_HEADER_BYTES, payloadEnd)), true);
  outView.setUint16(CHECKSUM_OFFSET, headerChecksum(out), true);
  readSavedPetSections(out);

  if (target === "petz5") {
    return editablePetForPetz5(out);
  }
  if (target === "petz5-retail") {
    const petz5 = editablePetForPetz5(out);
    const retail = originalBreedPet(petz5);
    if (!retail) throw new Error("Hosted Pigz/Bunnyz custom breed path has no stock Petz 5 equivalent.");
    return retail;
  }
  if (target === "petz4") {
    return savedPetForPetz4(out, { force }).bytes;
  }
  return out;
}
