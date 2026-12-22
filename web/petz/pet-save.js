import { nativeBodyFatness } from "./native-fatness-offsets.js";
import { patchLnzRegions } from "./byte-patches.js";
import { BrowserRefusal } from "../shared/browser-refusal.js";

// A check of a pet file that the header, state and appearance readers make, and the copy budget of an edit, is a
// refusal of the catalog (../shared/browser-refusal.js: petFile.*), its English sentence as its message; the Pet
// Editor's error lines and a restore's failure say it in the page's words. A field of the native layout is named by
// its own sentence (petFile.truncated.<field>, petFile.unexpected.<field>), and numbers are values. The checks of a
// caller's arguments and the behavior and association readers keep their sentences as written.
export const PET_HEADER_BYTES = 0x330;
export const PET_STATE_BYTES = 3335;
export const PET_INSPECTION_MAX_BYTES = 16 * 1024 * 1024;
const FORMAT_VERSION = 0x0acb0003;
const PETZ4_VERSION = 0x0acb0002;
const CHECKSUM_OFFSET = 0x31c;
const EYELID_OVERRIDE_OFFSET = PET_STATE_BYTES + 4 + 2;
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

function headerText(bytes, start, length, code) {
  const field = bytes.subarray(start, start + length);
  const end = field.indexOf(0);
  if (end < 0) throw new BrowserRefusal(`petFile.unterminated.${code}`);
  return new TextDecoder("windows-1252").decode(field.subarray(0, end));
}

export function inspectPetHeader(bytes, { allowPetz4 = false } = {}) {
  if (!(bytes instanceof Uint8Array)) throw new Error("Pet header inspection requires a byte array.");
  if (bytes.length < PET_HEADER_BYTES) {
    throw new BrowserRefusal("petFile.headerTruncated", { need: PET_HEADER_BYTES, received: bytes.length });
  }
  const header = bytes.subarray(0, PET_HEADER_BYTES);
  const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
  const version = view.getUint32(0x318, true);
  if (version !== FORMAT_VERSION && !(allowPetz4 && version === PETZ4_VERSION)) {
    throw new BrowserRefusal("petFile.headerVersion", { version: version.toString(16).padStart(8, "0") });
  }
  const checksum = headerChecksum(header);
  const stored = view.getUint16(CHECKSUM_OFFSET, true);
  if (stored !== checksum) {
    throw new BrowserRefusal("petFile.headerChecksum", { stored, calculated: checksum });
  }
  const species = view.getInt32(0x310, true);
  if (species !== 0 && species !== 1) throw new BrowserRefusal("petFile.species", { code: species });
  return {
    scope: "load-info-header",
    formatVersion: "0x" + version.toString(16).padStart(8, "0"),
    headerBytes: PET_HEADER_BYTES,
    name: headerText(header, 2, 256, "saveName"),
    breedName: headerText(header, 0x102, 256, "breedName"),
    definitionPath: headerText(header, 0x202, 260, "definitionPath"),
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
  const header = inspectPetHeader(bytes, options);
  if (bytes.length < PET_STATE_BYTES) {
    throw new BrowserRefusal("petFile.stateTruncated", { need: PET_STATE_BYTES, received: bytes.length });
  }
  if (STATE_MARKER.some((value, index) => bytes[PET_HEADER_BYTES + index] !== value)) {
    throw new BrowserRefusal("petFile.stateMarker");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, PET_STATE_BYTES), outOfRange = [];
  const biorhythms = BRAIN_NAMES.map((name, index) => {
    const value = view.getInt32(BRAIN_OFFSET + index * 4, true);
    if (value < 0 || value > 100) {
      if (needs === "refuse") {
        throw new BrowserRefusal("petFile.need", { need: name, value });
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
    throw new BrowserRefusal("petFile.tooLarge");
  }
  const state = inspectPetState(bytes, options);
  // The picture marker is outside the native checksum. Reject ambiguous framing,
  // including marker-like bytes in opaque data, rather than choosing a match.
  let payloadEnd = -1;
  for (let index = PET_HEADER_BYTES; index <= bytes.length - PICTURE_MARKER.length; index++) {
    if (bytes[index] !== PICTURE_MARKER[0] ||
        !PICTURE_MARKER.every((value, part) => bytes[index + part] === value)) continue;
    if (payloadEnd !== -1) throw new BrowserRefusal("petFile.pictureAmbiguous");
    payloadEnd = index;
  }
  if (payloadEnd < PET_STATE_BYTES) throw new BrowserRefusal("petFile.pictureMissing");
  const checksum = sum16(bytes.subarray(PET_HEADER_BYTES, payloadEnd));
  if (checksum !== state.payloadChecksum) {
    throw new BrowserRefusal("petFile.payloadChecksum", { stored: state.payloadChecksum, calculated: checksum });
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let position = PET_STATE_BYTES;
  // field: the layout field's code, petFile.truncated.<field> and petFile.unexpected.<field>.
  function take(count, field) {
    if (count < 0 || count > payloadEnd - position) {
      throw new BrowserRefusal(`petFile.truncated.${field}`, { position });
    }
    const start = position;
    position += count;
    return bytes.subarray(start, position);
  }
  function int32(field) {
    const start = position;
    take(4, field);
    return view.getInt32(start, true);
  }
  function marker(expected, field) {
    const actual = take(expected.length, field);
    if (expected.some((value, index) => actual[index] !== value)) {
      throw new BrowserRefusal(`petFile.unexpected.${field}`, { position: position - expected.length });
    }
  }
  take(4, "postBrainField");
  // PetSavedColorInfo starts with the enabled and suppressed flags and a shared eyelid index.
  // native-ballz-appearance.js applies this before the first blink, even on a pet with no painted balls.
  const colors = take(6, "savedColorFields");
  const savedLid = view.getInt32(EYELID_OVERRIDE_OFFSET, true);
  const enabled = colors[0] && !colors[1];
  const eyelidOverride = enabled && savedLid >= 0 ? savedLid : null;
  function colorArray(count, stride) {
    const actual = int32("savedColorCount");
    if (actual !== count) throw new BrowserRefusal("petFile.colorCount", { actual, expected: count });
    return take(count * stride, "savedColorArray");
  }
  const mask = colorArray(512, 1);
  const groups = colorArray(15, 4);
  const values = colorArray(512, 4);
  // Preview readers can request the paint layer separately from the original definitions.
  const ballColors = options.savedColors && enabled ? new Map() : null;
  const groupColors = ballColors ? Array.from({ length: 15 }, (_, index) =>
    view.getInt32(groups.byteOffset - bytes.byteOffset + index * 4, true)) : null;
  if (ballColors) {
    const palette = new DataView(values.buffer, values.byteOffset, values.byteLength);
    mask.forEach((active, index) => {
      if (active) ballColors.set(index, palette.getInt32(index * 4, true));
    });
  }
  take(4, "postColorField");
  marker(STATE_MARKER, "appearanceMarker");
  function definition(stage) {
    const offset = position;
    const end = bytes.subarray(position, payloadEnd).indexOf(0);
    if (end < 0) throw new BrowserRefusal(`petFile.unterminatedLnz.${stage}`);
    const text = new TextDecoder("windows-1252").decode(take(end, `${stage}Lnz`));
    take(1, `${stage}LnzTerminator`);
    marker(LNZ_SENTINEL, `${stage}LnzSentinel`);
    return { offset, byteLength: end, text };
  }
  const adult = definition("adult"), juvenile = definition("juvenile");
  // The earlier appearance has 17 slots. Petz 5 added a pants slot.
  take(4 + (state.formatVersion === "0x0acb0002" ? 0xd04 : 0xdc8), "appearanceBinaryFields");
  const records = int32("appearanceRecordCount");
  if (records < 0 || records > Math.floor((payloadEnd - position) / 6)) {
    throw new BrowserRefusal("petFile.recordCount", { count: records });
  }
  for (let index = 0; index < records; index++) {
    take(2, "appearanceRecordId");
    const length = int32("appearanceRecordStringLength");
    take(length, "appearanceRecordString");
  }
  marker(STATE_MARKER, "postAppearanceMarker");
  return { ...state, scope: "pet-appearance", payloadChecksumVerified: true,
    payloadOffset: PET_HEADER_BYTES, payloadBytes: payloadEnd - PET_HEADER_BYTES,
    pictureOffset: payloadEnd + PICTURE_MARKER.length,
    pictureBytes: bytes.length - payloadEnd - PICTURE_MARKER.length,
    appearance: { adult, juvenile, records, endOffset: position, eyelidOverride, ...(ballColors && { ballColors, groupColors }) },
    undecodedPayloadBytes: payloadEnd - position };
}

export function sealPetCopy(result, payloadEnd, options) {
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

export function copyPetAtAge(bytes, age) {
  if (!Number.isInteger(age) || age < 0 || age > 100) throw new RangeError("Invalid preview age.");
  const pet = inspectPetAppearance(bytes), result = new Uint8Array(bytes);
  new DataView(result.buffer).setInt32(BRAIN_OFFSET + 8 * 4, age, true);
  return sealPetCopy(result, pet.payloadOffset + pet.payloadBytes);
}

export function clearPetEyelidOverride(bytes, options = {}) {
  const pet = inspectPetAppearance(bytes, options);
  if (pet.appearance.eyelidOverride === null) return bytes;
  const result = new Uint8Array(bytes);
  new DataView(result.buffer).setInt32(EYELID_OVERRIDE_OFFSET, -1, true);
  return sealPetCopy(result, pet.payloadOffset + pet.payloadBytes, options);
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
    if (after.length > PET_INSPECTION_MAX_BYTES) throw new BrowserRefusal("petFile.replacementSize");
    if (after.includes(0)) throw new Error("Pet LNZ replacements cannot contain NUL bytes.");
    return { offset: definition.offset, byteLength: definition.byteLength, after };
  }).sort((left, right) => left.offset - right.offset);
  const delta = ordered.reduce((sum, replacement) => sum + replacement.after.length - replacement.byteLength, 0);
  if (bytes.length + delta > PET_INSPECTION_MAX_BYTES) {
    throw new BrowserRefusal("petFile.resized");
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

// Use the saved trait without advancing the live pet's clock. Appearance-only
// previews can still draw files whose behavior records cannot be identified.
export function savedBodyFatness(bytes, appearance) {
  const need = appearance.biorhythms.find(item => item.name === "Fatness").value;
  const value = Math.max(0, Math.min(100, need));
  let traits;
  try { traits = behaviorSnapshot(bytes, appearance).behavior.traits; }
  catch { return value; }
  return nativeBodyFatness(value, (index, first, last) =>
    map0To100ToRange(traits[index].storedValue, first, last));
}

export function inspectPetBehavior(bytes, options) {
  return behaviorSnapshot(bytes, inspectPetAppearance(bytes, options));
}

function behaviorSnapshot(bytes, appearance) {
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

export function inspectPetAssociations(bytes, options) {
  const snapshot = inspectPetBehavior(bytes, options);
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
    throw new BrowserRefusal("petFile.tooLarge");
  }
  return readPetPrefix(file, file.size, bytes => {
    const pet = inspect(bytes, { allowPetz4: true, savedColors: true });
    return { ...pet, bodyFatness: savedBodyFatness(bytes, pet) };
  });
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
import { BEHAVIOR_TRAIT_NAMES, map0To100ToRange, ASSOCIATION_ITEM_LIMIT, validateGoalAssociations } from "./goal-selection.js";
