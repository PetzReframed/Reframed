export const PET_HEADER_BYTES = 0x330;
export const PET_STATE_BYTES = 3335;
export const PET_INSPECTION_MAX_BYTES = 16 * 1024 * 1024;
const FORMAT_VERSION = 0x0acb0003;
const CHECKSUM_OFFSET = 0x31c;
const STATE_MARKER = new TextEncoder().encode("p.f.magicpetzIII\0");
const PICTURE_MARKER = new TextEncoder().encode("PFMAGICPETZIII\0");
const LNZ_SENTINEL = new Uint8Array([0xaa, 0xcc, 0xbb, 0x03]);
const BRAIN_OFFSET = PET_HEADER_BYTES + 83 + 0x960;
const BRAIN_NAMES = ["Energy", "Fullness", "Fatness", "Sickness", "Catnip effect", "Fleas",
  "Breeding drive", "Neglect", "Age"];

function hex(bytes) {
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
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
  let checksum = 0;
  for (let index = 0; index < header.length; index++) {
    if (index !== CHECKSUM_OFFSET && index !== CHECKSUM_OFFSET + 1) checksum += header[index];
  }
  checksum &= 0xffff;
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

export function inspectPetState(bytes) {
  const header = inspectPetHeader(bytes);
  if (bytes.length < PET_STATE_BYTES) {
    throw new Error(`Truncated pet state prefix: need ${PET_STATE_BYTES} bytes, received ${bytes.length}.`);
  }
  if (STATE_MARKER.some((value, index) => bytes[PET_HEADER_BYTES + index] !== value)) {
    throw new Error("Pet state prefix does not begin with the expected native marker.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, PET_STATE_BYTES);
  const biorhythms = BRAIN_NAMES.map((name, index) => {
    const value = view.getInt32(BRAIN_OFFSET + index * 4, true);
    if (value < 0 || value > 100) {
      throw new Error(`Unsupported saved ${name} value ${value}; this inspector supports native values 0 through 100.`);
    }
    return { index, name, value };
  });
  const age = biorhythms[8].value;
  return { ...header, scope: "pet-state-prefix", biorhythms,
    ageBand: age < 6 ? "newborn" : age < 12 ? "infant" : age < 30 ? "juvenile" : "adult",
    rawStateHex: hex(bytes.subarray(PET_HEADER_BYTES, PET_STATE_BYTES)) };
}

export function inspectPetAppearance(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new Error("Pet appearance inspection requires a byte array.");
  if (bytes.length > PET_INSPECTION_MAX_BYTES) {
    throw new Error("Whole-file inspection is limited to 16 MiB in this browser inspector.");
  }
  const state = inspectPetState(bytes);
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
  let checksum = 0;
  for (let index = PET_HEADER_BYTES; index < payloadEnd; index++) checksum += bytes[index];
  checksum &= 0xffff;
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

export function readPetAppearance(file) {
  if (!(file instanceof Blob)) throw new Error("Choose a local file for appearance inspection.");
  if (file.size > PET_INSPECTION_MAX_BYTES) {
    throw new Error("Whole-file inspection is limited to 16 MiB in this browser inspector.");
  }
  return readPetPrefix(file, file.size, inspectPetAppearance);
}
