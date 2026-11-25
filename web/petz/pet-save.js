import { patchLnzRegions } from "./byte-patches.js";

export const PET_HEADER_BYTES = 0x330;
export const PET_STATE_BYTES = 3335;
export const PET_INSPECTION_MAX_BYTES = 16 * 1024 * 1024;
const FORMAT_VERSION = 0x0acb0003;
const CHECKSUM_OFFSET = 0x31c;
const STATE_MARKER = new TextEncoder().encode("p.f.magicpetzIII\0");
const PICTURE_MARKER = new TextEncoder().encode("PFMAGICPETZIII\0");
const LNZ_SENTINEL = new Uint8Array([0xaa, 0xcc, 0xbb, 0x03]);
const LNZ_VARIATION_SEED_OFFSET = PET_HEADER_BYTES + 79;
const BRAIN_OFFSET = PET_HEADER_BYTES + 83 + 0x960;
const BRAIN_NAMES = ["Energy", "Fullness", "Fatness", "Sickness", "Catnip effect", "Fleas",
  "Breeding drive", "Neglect", "Age"];

function hex(bytes) {
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}

function sum16(bytes) {
  let sum = 0;
  for (const value of bytes) sum += value;
  return sum & 0xffff;
}

function headerChecksum(bytes) {
  return (sum16(bytes.subarray(0, PET_HEADER_BYTES)) -
    bytes[CHECKSUM_OFFSET] - bytes[CHECKSUM_OFFSET + 1]) & 0xffff;
}

function headerText(bytes, start, length, label) {
  const field = bytes.subarray(start, start + length);
  const end = field.indexOf(0);
  if (end < 0) throw new Error(`${label} is not terminated within its native header field.`);
  return new TextDecoder("windows-1252").decode(field.subarray(0, end));
}

export function inspectPetHeader(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new Error("Pet header inspection requires a byte array.");
  if (bytes.length < PET_HEADER_BYTES) {
    throw new Error(`Truncated pet header: need ${PET_HEADER_BYTES} bytes, received ${bytes.length}.`);
  }
  const header = bytes.subarray(0, PET_HEADER_BYTES);
  const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
  const version = view.getUint32(0x318, true);
  if (version !== FORMAT_VERSION) {
    throw new Error(`Unsupported pet header version 0x${version.toString(16).padStart(8, "0")}; only 0x0acb0003 is reconstructed.`);
  }
  const checksum = headerChecksum(header);
  const stored = view.getUint16(CHECKSUM_OFFSET, true);
  if (stored !== checksum) {
    throw new Error(`Pet header checksum mismatch: stored ${stored}, calculated ${checksum}.`);
  }
  const species = view.getInt32(0x310, true);
  if (species !== 0 && species !== 1) throw new Error(`Unsupported pet species code ${species}; expected cat (0) or dog (1).`);
  return {
    scope: "load-info-header",
    formatVersion: "0x0acb0003",
    headerBytes: PET_HEADER_BYTES,
    name: headerText(header, 2, 256, "Save name"),
    breedName: headerText(header, 0x102, 256, "Breed name"),
    definitionPath: headerText(header, 0x202, 260, "Definition path"),
    species: species === 0 ? "cat" : "dog",
    characterId: view.getInt16(0, true),
    headerChecksum: stored,
    payloadChecksum: view.getUint16(0x31e, true),
    payloadChecksumVerified: false,
    extensionHex: hex(header.subarray(0x320)),
    rawHeaderHex: hex(header),
  };
}

// options.needs: "refuse" (the default) refuses a saved need outside 0 to 100; "report" keeps such a file and lists
// those needs in needsOutOfRange ({index, name, value}, the values as saved). The pet editor opens files with
// "report" (Tools > Editor, docs petz/interface/pet-editor.md); the readers of imports stay strict.
function needsMode(options) {
  const needs = options?.needs ?? "refuse";
  if (!["refuse", "report"].includes(needs)) throw new Error("Pet inspection needs must be refuse or report.");
  return needs;
}

export function inspectPetState(bytes, options = {}) {
  const needs = needsMode(options);
  const header = inspectPetHeader(bytes);
  if (bytes.length < PET_STATE_BYTES) {
    throw new Error(`Truncated pet state prefix: need ${PET_STATE_BYTES} bytes, received ${bytes.length}.`);
  }
  if (STATE_MARKER.some((value, index) => bytes[PET_HEADER_BYTES + index] !== value)) {
    throw new Error("Pet state prefix does not begin with the expected native marker.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, PET_STATE_BYTES), outOfRange = [];
  const biorhythms = BRAIN_NAMES.map((name, index) => {
    const value = view.getInt32(BRAIN_OFFSET + index * 4, true);
    if (value < 0 || value > 100) {
      if (needs === "refuse") {
        throw new Error(`Unsupported saved ${name} value ${value}; this inspector supports native values 0 through 100.`);
      }
      outOfRange.push({ index, name, value });
    }
    return { index, name, value };
  });
  const age = biorhythms[8].value;
  return { ...header, scope: "pet-state-prefix", biorhythms,
    lnzVariationSeed: view.getUint32(LNZ_VARIATION_SEED_OFFSET, true),
    ageBand: age < 6 ? "newborn" : age < 12 ? "infant" : age < 30 ? "juvenile" : "adult",
    rawStateHex: hex(bytes.subarray(PET_HEADER_BYTES, PET_STATE_BYTES)),
    ...(needs === "report" ? { needsOutOfRange: outOfRange } : {}) };
}

export function inspectPetAppearance(bytes, options = {}) {
  if (!(bytes instanceof Uint8Array)) throw new Error("Pet appearance inspection requires a byte array.");
  if (bytes.length > PET_INSPECTION_MAX_BYTES) {
    throw new Error("Whole-file inspection is limited to 16 MiB in this browser inspector.");
  }
  const state = inspectPetState(bytes, options);
  // The picture marker is outside the native checksum. Reject ambiguous framing,
  // including marker-like bytes in opaque data, rather than choosing a match.
  let payloadEnd = -1;
  for (let index = PET_HEADER_BYTES; index <= bytes.length - PICTURE_MARKER.length; index++) {
    if (bytes[index] !== PICTURE_MARKER[0] ||
        !PICTURE_MARKER.every((value, part) => bytes[index + part] === value)) continue;
    if (payloadEnd !== -1) throw new Error("Ambiguous native picture marker; payload checksum boundary cannot be established.");
    payloadEnd = index;
  }
  if (payloadEnd < PET_STATE_BYTES) throw new Error("Missing native picture marker after the saved state prefix.");
  const checksum = sum16(bytes.subarray(PET_HEADER_BYTES, payloadEnd));
  if (checksum !== state.payloadChecksum) {
    throw new Error(`Pet payload checksum mismatch: stored ${state.payloadChecksum}, calculated ${checksum}.`);
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let position = PET_STATE_BYTES;
  function take(count, label) {
    if (count < 0 || count > payloadEnd - position) {
      throw new Error(`Truncated or invalid ${label} at byte ${position}.`);
    }
    const start = position;
    position += count;
    return bytes.subarray(start, position);
  }
  function int32(label) {
    const start = position;
    take(4, label);
    return view.getInt32(start, true);
  }
  function marker(expected, label) {
    const actual = take(expected.length, label);
    if (expected.some((value, index) => actual[index] !== value)) {
      throw new Error(`Unexpected ${label} at byte ${position - expected.length}.`);
    }
  }
  take(4, "post-brain field");
  take(6, "saved-color fields");
  for (const [count, stride] of [[512, 1], [15, 4], [512, 4]]) {
    const actual = int32("saved-color count");
    if (actual !== count) throw new Error(`Unsupported saved-color count ${actual}; expected ${count} from the native writer.`);
    take(count * stride, "saved-color array");
  }
  take(4, "post-color field");
  marker(STATE_MARKER, "appearance marker");
  function definition(label) {
    const offset = position;
    const end = bytes.subarray(position, payloadEnd).indexOf(0);
    if (end < 0) throw new Error(`Unterminated ${label} LNZ before the payload boundary.`);
    const text = new TextDecoder("windows-1252").decode(take(end, `${label} LNZ`));
    take(1, `${label} LNZ terminator`);
    marker(LNZ_SENTINEL, `${label} LNZ sentinel`);
    return { offset, byteLength: end, text };
  }
  const adult = definition("adult"), juvenile = definition("juvenile");
  take(4 + 0xdc8, "appearance binary fields");
  const records = int32("appearance record count");
  if (records < 0 || records > Math.floor((payloadEnd - position) / 6)) {
    throw new Error(`Invalid appearance record count ${records}.`);
  }
  for (let index = 0; index < records; index++) {
    take(2, "appearance record ID");
    const length = int32("appearance record string length");
    take(length, "appearance record string");
  }
  marker(STATE_MARKER, "post-appearance marker");
  return { ...state, scope: "pet-appearance", payloadChecksumVerified: true,
    payloadOffset: PET_HEADER_BYTES, payloadBytes: payloadEnd - PET_HEADER_BYTES,
    pictureOffset: payloadEnd + PICTURE_MARKER.length,
    pictureBytes: bytes.length - payloadEnd - PICTURE_MARKER.length,
    appearance: { adult, juvenile, records, endOffset: position },
    undecodedPayloadBytes: payloadEnd - position };
}

function sealPetCopy(result, payloadEnd, options) {
  const view = new DataView(result.buffer);
  view.setUint16(0x31e, sum16(result.subarray(PET_HEADER_BYTES, payloadEnd)), true);
  view.setUint16(CHECKSUM_OFFSET, headerChecksum(result), true);
  inspectPetAppearance(result, options);
  return result;
}

// options: as inspectPetAppearance's, for the copy read and the copy written.
export function patchPetLnz(bytes, patches, options = {}) {
  const inspection = inspectPetAppearance(bytes, options);
  const definitions = [inspection.appearance.adult, inspection.appearance.juvenile];
  const result = patchLnzRegions(bytes, patches, definitions, "Pet");
  return sealPetCopy(result, inspection.payloadOffset + inspection.payloadBytes, options);
}

export function replacePetLnz(bytes, replacements, options = {}) {
  const inspection = inspectPetAppearance(bytes, options);
  if (!Array.isArray(replacements) || replacements.length > 2) {
    throw new Error("Pet LNZ replacements require an array of at most two definitions.");
  }
  const seen = new Set();
  const ordered = Array.from(replacements, replacement => {
    if (!replacement || !["adult", "juvenile"].includes(replacement.stage) ||
        !(replacement.before instanceof Uint8Array) || !(replacement.after instanceof Uint8Array)) {
      throw new Error("Each pet LNZ replacement requires adult/juvenile stage and before/after byte arrays.");
    }
    const { stage, before, after } = replacement;
    if (seen.has(stage)) throw new Error(`Duplicate pet LNZ replacement for ${stage}.`);
    seen.add(stage);
    const definition = inspection.appearance[stage];
    if (before.length !== definition.byteLength ||
        !before.every((value, index) => bytes[definition.offset + index] === value)) {
      throw new Error(`Stale pet LNZ replacement for ${stage}: expected complete definition bytes do not match.`);
    }
    if (after.length > PET_INSPECTION_MAX_BYTES) throw new Error("Replacement LNZ exceeds the 16 MiB copy budget.");
    if (after.includes(0)) throw new Error("Pet LNZ replacements cannot contain NUL bytes.");
    return { offset: definition.offset, byteLength: definition.byteLength, after };
  }).sort((left, right) => left.offset - right.offset);
  const delta = ordered.reduce((sum, replacement) => sum + replacement.after.length - replacement.byteLength, 0);
  if (bytes.length + delta > PET_INSPECTION_MAX_BYTES) {
    throw new Error("Resized pet exceeds the 16 MiB copy budget.");
  }
  const result = new Uint8Array(bytes.length + delta);
  let sourceOffset = 0, targetOffset = 0;
  for (const replacement of ordered) {
    const unchanged = bytes.subarray(sourceOffset, replacement.offset);
    result.set(unchanged, targetOffset);
    targetOffset += unchanged.length;
    result.set(replacement.after, targetOffset);
    targetOffset += replacement.after.length;
    sourceOffset = replacement.offset + replacement.byteLength;
  }
  result.set(bytes.subarray(sourceOffset), targetOffset);
  return sealPetCopy(result, inspection.payloadOffset + inspection.payloadBytes + delta, options);
}

export function inspectPetBehavior(bytes) {
  const appearance = inspectPetAppearance(bytes);
  const payloadEnd = appearance.payloadOffset + appearance.payloadBytes;
  const familyMarker = new TextEncoder().encode("PfMaGiCpEtZIII\0");
  function uniqueMarker(expected, end, label) {
    let found = -1;
    for (let offset = appearance.appearance.endOffset; offset <= end - expected.length; offset++) {
      if (bytes[offset] !== expected[0] || !expected.every((value, index) => bytes[offset + index] === value)) continue;
      if (found !== -1) throw new Error(`Ambiguous ${label} marker in the remaining pet payload.`);
      found = offset;
    }
    if (found === -1) throw new Error(`Missing ${label} marker in the remaining pet payload.`);
    return found;
  }
  const familyOffset = uniqueMarker(familyMarker, payloadEnd, "family boundary");
  const markerOffset = uniqueMarker(STATE_MARKER, familyOffset, "behavior descriptor");
  const start = markerOffset + STATE_MARKER.length;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let position = start;
  function take(length) {
    if (length > familyOffset - position) throw new Error(`Truncated saved behavior descriptors at byte ${position}.`);
    const offset = position;
    position += length;
    return offset;
  }
  function count(expected, label) {
    const actual = view.getInt32(take(4), true);
    if (actual !== expected) throw new Error(`Unsupported saved ${label} count ${actual}; expected ${expected}.`);
  }
  function record(index) {
    const offset = take(23);
    const base = view.getInt32(offset, true), modifier = view.getInt32(offset + 15, true);
    return { index, offset, base, field08: view.getInt32(offset + 4, true),
      flag12: view.getUint8(offset + 8), field0c: view.getInt32(offset + 9, true),
      flag10: view.getUint8(offset + 13), flag11: view.getUint8(offset + 14),
      modifier, period: view.getInt32(offset + 19, true), storedValue: (base + modifier) | 0,
      rawHex: hex(bytes.subarray(offset, offset + 23)) };
  }
  count(41, "sprite descriptor");
  const spriteDescriptor = Array.from({ length: 41 }, (_, index) => record(index));
  count(BEHAVIOR_TRAIT_NAMES.length, "behavior descriptor");
  const traits = BEHAVIOR_TRAIT_NAMES.map((name, index) => ({ index, name, ...record(index) }));
  return { ...appearance, scope: "pet-behavior-snapshot",
    behavior: { framing: "unique-native-markers", markerOffset, offset: start, endOffset: position,
      opaqueBeforeBytes: markerOffset - appearance.appearance.endOffset,
      opaqueDescriptorTailBytes: familyOffset - position, spriteRecords: 41, spriteDescriptor, traits } };
}

export function inspectPetAssociations(bytes) {
  const snapshot = inspectPetBehavior(bytes);
  const start = snapshot.behavior.endOffset;
  const end = start + snapshot.behavior.opaqueDescriptorTailBytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let position = start, items = 0;
  function take(length) {
    if (length > end - position) throw new Error(`Truncated saved association matrix at byte ${position}.`);
    const offset = position;
    position += length;
    return offset;
  }
  function count(stride) {
    const value = view.getInt32(take(4), true);
    if (value < 0 || value > Math.floor((end - position) / stride)) {
      throw new Error(`Invalid saved association count ${value} at byte ${position - 4}.`);
    }
    items += value;
    if (items > ASSOCIATION_ITEM_LIMIT) throw new Error("Saved association matrix exceeds the 65536-item inspection budget.");
    return value;
  }
  function vector() {
    return Array.from({ length: count(4) }, () => view.getInt32(take(4), true));
  }
  const spriteKeys = Array.from({ length: count(22) }, () => {
    const offset = position, indices = vector(), guidOffset = take(16);
    return { offset, indices, guidHex: hex(bytes.subarray(guidOffset, guidOffset + 16)), id: view.getInt16(take(2), true) };
  });
  const goalKeys = Array.from({ length: count(6) }, () => {
    const offset = position, indices = vector();
    return { offset, indices, id: view.getInt16(take(2), true) };
  });
  const values = vector(), timestamps = vector();
  const affinities = Array.from({ length: count(33) }, () => {
    const offset = take(33);
    return { offset, guidHex: hex(bytes.subarray(offset, offset + 16)),
      field10: view.getInt32(offset + 16, true), field14: view.getInt32(offset + 20, true),
      field18: view.getInt32(offset + 24, true), field1c: view.getInt32(offset + 28, true),
      flag20: view.getUint8(offset + 32) };
  });
  if (position !== end) throw new Error(`Unexpected ${end - position} bytes after the saved association matrix.`);
  const associations = { offset: start, endOffset: end, spriteKeys, goalKeys, values, timestamps, affinities };
  validateGoalAssociations(associations);
  return { ...snapshot, scope: "pet-association-snapshot", associations };
}

async function readPetPrefix(file, count, inspect) {
  if (!(file instanceof Blob)) throw new Error("Choose a local file for header inspection.");
  const bytes = new Uint8Array(await file.slice(0, count).arrayBuffer());
  return { ...inspect(bytes), fileBytes: file.size, inspectedBytes: count, uninspectedBytes: file.size - count };
}

export function readPetHeader(file) {
  return readPetPrefix(file, PET_HEADER_BYTES, inspectPetHeader);
}

export function readPetState(file) {
  return readPetPrefix(file, PET_STATE_BYTES, inspectPetState);
}

function readPetWhole(file, inspect) {
  if (!(file instanceof Blob)) throw new Error("Choose a local file for appearance inspection.");
  if (file.size > PET_INSPECTION_MAX_BYTES) {
    throw new Error("Whole-file inspection is limited to 16 MiB in this browser inspector.");
  }
  return readPetPrefix(file, file.size, inspect);
}

export function readPetAppearance(file) {
  return readPetWhole(file, inspectPetAppearance);
}

export function readPetBehavior(file) {
  return readPetWhole(file, inspectPetBehavior);
}

export function readPetAssociations(file) {
  return readPetWhole(file, inspectPetAssociations);
}
import { BEHAVIOR_TRAIT_NAMES, ASSOCIATION_ITEM_LIMIT, validateGoalAssociations } from "./goal-selection.js";
