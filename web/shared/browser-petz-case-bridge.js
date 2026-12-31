// Shared cross-game Petz Carrying Case roster reader, portrait decoder, and slot/admission controller.
// Reads Adopted Petz stored by Petz Reframed in this browser without creating empty Petz databases
// when Petz Reframed has not been played yet, and manages Case pet slots, paging, and admission gating.

export const PETZ_HEADS_DATABASE = "petz-native.pet-heads.v1";
export const PETZ_BLOBS_DATABASE = "petz-native.pet-heads.v1.blobs";
export const PETZ_PORTRAIT_COVERAGE_DATABASE = "petz-portrait-coverage";
export const PETZ_CASE_BRIDGE_CHANNEL = "reframed:petz-case-bridge";
export const PETZ_CASE_MAX_SLOTS_LIMIT = 1000;

const PET_HEADER_BYTES = 0x330;
const PET_STATE_BYTES = 3335;
const PET_MAX_BYTES = 16 * 1024 * 1024;
const FORMAT_V5 = 0x0acb0003;
const FORMAT_V4 = 0x0acb0002;
const CHECKSUM_OFFSET = 0x31c;
const BRAIN_OFFSET = PET_HEADER_BYTES + 83 + 0x960;
const PORTRAIT_WIDTH = 108;
const PORTRAIT_HEIGHT = 80;
const PORTRAIT_DIB_BYTES = 40 + PORTRAIT_WIDTH * PORTRAIT_HEIGHT * 3;
const PORTRAIT_MASK_BYTES = (PORTRAIT_WIDTH * PORTRAIT_HEIGHT) / 8;

const STATE_MARKER = new TextEncoder().encode("p.f.magicpetzIII\0");
const PICTURE_MARKER = new TextEncoder().encode("PFMAGICPETZIII\0");
const LNZ_SENTINEL = Uint8Array.of(0xaa, 0xcc, 0xbb, 0x03);
const ID_PATTERN = /^[0-9a-f]{64}$/;

// Original 24-bit portraits store palette entry 4 as opaque RGB (0, 0, 128).
// Without captured coverage, clear that exact backdrop color anywhere in the display copy.
export function clearPetPortraitBackdrop({data}) {
  let changed = false;
  for (let p = 0; p < data.length; p += 4) {
    if (data[p] === 0 && data[p + 1] === 0 && data[p + 2] === 128 && data[p + 3] !== 0) {
      data[p + 3] = 0;
      changed = true;
    }
  }
  return changed;
}

// Apply the capture's packed, top-down coverage mask to the RGBA display copy.
export function applyPetPortraitCoverage(image, coverage) {
  const {width, height, data} = image;
  const pixels = width * height;
  if (!(coverage instanceof Uint8Array) || coverage.length !== Math.ceil(pixels / 8) || data.length !== pixels * 4) {
    return false;
  }
  for (let i = 0; i < pixels; i++) {
    data[4 * i + 3] = (coverage[i >> 3] & (1 << (i & 7))) ? 255 : 0;
  }
  return true;
}

export function transparentPetPortrait({width, height, data}, coverage) {
  const picture = {width, height, data: new Uint8ClampedArray(data)};
  if (!applyPetPortraitCoverage(picture, coverage)) clearPetPortraitBackdrop(picture);
  return picture;
}

export function notifyPetzCaseBridgeChanged(type = "pets-changed") {
  if (typeof globalThis.BroadcastChannel !== "function") return;
  try {
    const channel = new globalThis.BroadcastChannel(PETZ_CASE_BRIDGE_CHANNEL);
    channel.postMessage({type});
    channel.close();
  } catch {
    // Cross-tab notification is best-effort.
  }
}

function sum16(bytes) {
  let sum = 0;
  for (let i = 0; i < bytes.length; i++) sum += bytes[i];
  return sum & 0xffff;
}

function hexBytes(bytes) {
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(bytes) {
  if (!globalThis.crypto?.subtle) return null;
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return hexBytes(new Uint8Array(digest));
}

function decodeCString(bytes, label) {
  const end = bytes.indexOf(0);
  if (end < 0) throw new Error(`Unterminated ${label} in pet file.`);
  return new TextDecoder("windows-1252").decode(bytes.subarray(0, end));
}

function detectSpecies(speciesCode, definitionPath, breedName) {
  const normalized = definitionPath.replace(/\//g, "\\").toLowerCase();
  const breedLower = breedName.trim().toLowerCase();
  if (normalized === "\\resource\\dogz\\pig.dog" || normalized === "\\resource\\pigz\\pig.pig" ||
      (speciesCode === 1 && breedLower === "pig" && /\\pig\.(?:dog|pig)$/.test(normalized))) {
    return "pig";
  }
  if (normalized === "\\resource\\catz\\bunny.cat" || normalized === "\\resource\\bunnyz\\bunny.bunny" ||
      (speciesCode === 0 && breedLower === "bunny" && /\\bunny\.(?:cat|bunny)$/.test(normalized))) {
    return "bunny";
  }
  return speciesCode === 0 ? "cat" : "dog";
}

export function decodePetPortraitDib(dibBytes, coverage = null) {
  if (!(dibBytes instanceof Uint8Array) || dibBytes.byteLength < PORTRAIT_DIB_BYTES) return null;
  const view = new DataView(dibBytes.buffer, dibBytes.byteOffset, dibBytes.byteLength);
  const headerSize = view.getUint32(0, true);
  const width = view.getInt32(4, true);
  const signedHeight = view.getInt32(8, true);
  const planes = view.getUint16(12, true);
  const bits = view.getUint16(14, true);
  const compression = view.getUint32(16, true);
  const height = Math.abs(signedHeight);
  if (headerSize !== 40 || width !== PORTRAIT_WIDTH || height !== PORTRAIT_HEIGHT ||
      planes !== 1 || bits !== 24 || compression !== 0) {
    return null;
  }
  const topDown = signedHeight < 0;
  const stride = ((width * 3 + 3) & ~3);
  if (40 + stride * height > dibBytes.byteLength) return null;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const srcRow = 40 + (topDown ? y : height - 1 - y) * stride;
    const dstRow = y * width * 4;
    for (let x = 0; x < width; x++) {
      const s = srcRow + x * 3, d = dstRow + x * 4;
      rgba[d] = dibBytes[s + 2];
      rgba[d + 1] = dibBytes[s + 1];
      rgba[d + 2] = dibBytes[s];
      rgba[d + 3] = 255;
    }
  }
  return transparentPetPortrait({width, height, data: rgba}, coverage);
}

// Strict, standalone .pet reader for cross-game roster display and portrait extraction.
export function inspectCrossGamePet(bytes, coverage = null) {
  if (!(bytes instanceof Uint8Array)) throw new Error("Expected pet file bytes.");
  if (bytes.length < PET_STATE_BYTES || bytes.length > PET_MAX_BYTES) {
    throw new Error("Pet file length is out of bounds.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint32(0x318, true);
  if (version !== FORMAT_V5 && version !== FORMAT_V4) {
    throw new Error("Unsupported pet file format version.");
  }
  const expectedHeaderSum = (sum16(bytes.subarray(0, PET_HEADER_BYTES)) -
    bytes[CHECKSUM_OFFSET] - bytes[CHECKSUM_OFFSET + 1]) & 0xffff;
  if (view.getUint16(CHECKSUM_OFFSET, true) !== expectedHeaderSum) {
    throw new Error("Pet header checksum mismatch.");
  }
  const speciesCode = view.getInt32(0x310, true);
  if (speciesCode !== 0 && speciesCode !== 1) {
    throw new Error("Unsupported pet species code.");
  }
  const characterId = view.getInt16(0, true);
  const rawName = decodeCString(bytes.subarray(2, 0x102), "pet name");
  const breedName = decodeCString(bytes.subarray(0x102, 0x202), "breed name");
  const definitionPath = decodeCString(bytes.subarray(0x202, 0x306), "definition path");
  const guid = hexBytes(bytes.subarray(0x320, 0x330));
  const payloadChecksum = view.getUint16(0x31e, true);

  for (let i = 0; i < STATE_MARKER.length; i++) {
    if (bytes[PET_HEADER_BYTES + i] !== STATE_MARKER[i]) {
      throw new Error("Missing pet state marker.");
    }
  }

  let payloadEnd = -1;
  for (let i = PET_HEADER_BYTES; i <= bytes.length - PICTURE_MARKER.length; i++) {
    if (bytes[i] !== PICTURE_MARKER[0]) continue;
    let matched = true;
    for (let k = 1; k < PICTURE_MARKER.length; k++) {
      if (bytes[i + k] !== PICTURE_MARKER[k]) {
        matched = false;
        break;
      }
    }
    if (!matched) continue;
    if (payloadEnd !== -1) throw new Error("Ambiguous picture marker in pet file.");
    payloadEnd = i;
  }
  if (payloadEnd < PET_STATE_BYTES) throw new Error("Missing picture marker in pet file.");
  if (sum16(bytes.subarray(PET_HEADER_BYTES, payloadEnd)) !== payloadChecksum) {
    throw new Error("Pet payload checksum mismatch.");
  }

  const neglect = view.getInt32(BRAIN_OFFSET + 7 * 4, true);
  const age = view.getInt32(BRAIN_OFFSET + 8 * 4, true);

  let position = PET_STATE_BYTES;
  const take = count => {
    if (count < 0 || count > payloadEnd - position) throw new Error("Truncated pet appearance payload.");
    const at = position;
    position += count;
    return at;
  };
  const readInt32 = () => view.getInt32(take(4), true);
  const expectMarker = marker => {
    const at = take(marker.length);
    for (let i = 0; i < marker.length; i++) {
      if (bytes[at + i] !== marker[i]) throw new Error("Unexpected marker in pet appearance payload.");
    }
  };
  take(4);
  take(6);
  for (const [expectedCount, stride] of [[512, 1], [15, 4], [512, 4]]) {
    if (readInt32() !== expectedCount) throw new Error("Unexpected saved color array count.");
    take(expectedCount * stride);
  }
  take(4);
  expectMarker(STATE_MARKER);
  for (let stage = 0; stage < 2; stage++) {
    const end = bytes.subarray(position, payloadEnd).indexOf(0);
    if (end < 0) throw new Error("Unterminated LNZ block in pet file.");
    take(end + 1);
    expectMarker(LNZ_SENTINEL);
  }
  take(4 + (version === FORMAT_V4 ? 0xd04 : 0xdc8));
  const records = readInt32();
  if (records < 0 || records > Math.floor((payloadEnd - position) / 6)) {
    throw new Error("Invalid appearance record count.");
  }
  for (let i = 0; i < records; i++) {
    take(2);
    const len = readInt32();
    take(len);
  }
  expectMarker(STATE_MARKER);

  let female = false, spayed = false, dependent = false;
  if (position + 3 <= payloadEnd) {
    female = bytes[position] !== 0;
    spayed = bytes[position + 1] !== 0;
    dependent = bytes[position + 2] !== 0;
  }

  const pictureStart = payloadEnd + PICTURE_MARKER.length;
  const remaining = bytes.length - pictureStart;
  let portraitDib = null;
  if (remaining >= 4 + PORTRAIT_DIB_BYTES && view.getUint32(pictureStart + 4, true) === 40) {
    const declared = view.getUint32(pictureStart, true);
    if (declared >= PORTRAIT_DIB_BYTES && pictureStart + 4 + declared <= bytes.length) {
      portraitDib = bytes.subarray(pictureStart + 4, pictureStart + 4 + declared);
    }
  } else if (remaining >= PORTRAIT_DIB_BYTES && view.getUint32(pictureStart, true) === 40) {
    portraitDib = bytes.subarray(pictureStart);
  }
  const portrait = portraitDib ? decodePetPortraitDib(portraitDib, coverage) : null;
  const species = detectSpecies(speciesCode, definitionPath, breedName);
  const name = rawName || "Unnamed";
  return {
    characterId,
    name,
    breedName,
    label: `${name} the ${breedName}`,
    definitionPath,
    species,
    engineSpecies: speciesCode === 0 ? "cat" : "dog",
    female,
    sex: female ? "female" : "male",
    spayed,
    dependent,
    neglect,
    age,
    // 4db3b0: adult/independent adopted pets hit the runaway threshold at Neglect >= 99.
    runaway: !dependent && neglect >= 99,
    guid,
    portraitDib,
    portrait,
  };
}

// Open an existing IndexedDB database read-only without creating a blank database if absent.
async function openExistingDatabase(indexedDB, name) {
  if (!indexedDB || typeof name !== "string" || !name) return null;
  if (typeof indexedDB.databases === "function") {
    try {
      const listed = await indexedDB.databases();
      if (Array.isArray(listed) && !listed.some(entry => entry?.name === name)) return null;
    } catch {
      // Fall back to aborting onupgradeneeded below.
    }
  }
  return new Promise(resolve => {
    let abortedMissing = false;
    let request;
    try {
      request = indexedDB.open(name);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = event => {
      if (event.oldVersion === 0) {
        abortedMissing = true;
        request.transaction.abort();
      }
    };
    request.onblocked = () => resolve(null);
    request.onerror = event => {
      if (abortedMissing) event?.preventDefault?.();
      resolve(null);
    };
    request.onsuccess = () => {
      if (abortedMissing) {
        request.result.close();
        resolve(null);
        return;
      }
      resolve(request.result);
    };
  });
}

function hasObjectStore(db, storeName) {
  if (!db) return false;
  if (typeof db.objectStoreNames?.contains === "function") {
    return db.objectStoreNames.contains(storeName);
  }
  return true;
}

function readAllFromStore(db, storeName) {
  if (!hasObjectStore(db, storeName)) return Promise.resolve([]);
  return new Promise(resolve => {
    let req;
    try {
      const tx = db.transaction(storeName, "readonly");
      req = tx.objectStore(storeName).getAll();
    } catch {
      resolve([]);
      return;
    }
    req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
    req.onerror = () => resolve([]);
  });
}

function readKeyFromStore(db, storeName, key) {
  if (!hasObjectStore(db, storeName)) return Promise.resolve(undefined);
  return new Promise(resolve => {
    let req;
    try {
      const tx = db.transaction(storeName, "readonly");
      req = tx.objectStore(storeName).get(key);
    } catch {
      resolve(undefined);
      return;
    }
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(undefined);
  });
}

// Discover and read Petz Reframed's Adopted Petz from browser storage.
export async function readAdoptedPetzRoster({
  indexedDB = globalThis.indexedDB,
  headsDatabase = PETZ_HEADS_DATABASE,
  blobsDatabase = PETZ_BLOBS_DATABASE,
  coverageDatabase = PETZ_PORTRAIT_COVERAGE_DATABASE,
} = {}) {
  const headsDb = await openExistingDatabase(indexedDB, headsDatabase);
  if (!headsDb) return [];
  let blobsDb = null, coverageDb = null;
  try {
    const rawHeads = await readAllFromStore(headsDb, "heads");
    const adopted = rawHeads
      .filter(row => row && (row.directory ?? "Adopted Petz") === "Adopted Petz" &&
        typeof row.name === "string" && typeof row.key === "string" &&
        ID_PATTERN.test(row.id) && Number.isSafeInteger(row.ordinal) && row.ordinal >= 1)
      .sort((a, b) => a.ordinal - b.ordinal);
    if (!adopted.length) return [];
    [blobsDb, coverageDb] = await Promise.all([
      openExistingDatabase(indexedDB, blobsDatabase),
      openExistingDatabase(indexedDB, coverageDatabase),
    ]);
    if (!blobsDb) return [];
    const roster = [];
    for (const head of adopted) {
      if (roster.length >= PETZ_CASE_MAX_SLOTS_LIMIT) break;
      try {
        const record = await readKeyFromStore(blobsDb, "files", head.id);
        if (!record || !(record.blob instanceof Blob)) continue;
        const bytes = new Uint8Array(await record.blob.arrayBuffer());
        const digest = await sha256Hex(bytes);
        if (digest && digest !== head.id) continue;
        const parsed = inspectCrossGamePet(bytes, null);
        // 4e3420: dependent newborns stay with their mother and are omitted from Pick A Pet.
        if (parsed.dependent) continue;
        let portrait = parsed.portrait;
        if (coverageDb && parsed.portraitDib && parsed.portraitDib.byteLength >= PORTRAIT_DIB_BYTES) {
          const dibKey = await sha256Hex(new Uint8Array(parsed.portraitDib));
          if (dibKey) {
            const mask = await readKeyFromStore(coverageDb, "masks", dibKey);
            if (mask instanceof Uint8Array && mask.length === PORTRAIT_MASK_BYTES) {
              portrait = decodePetPortraitDib(parsed.portraitDib, mask) ?? portrait;
            }
          }
        }
        const index = roster.length;
        roster.push({
          id: 3000 + index,
          rosterIndex: index,
          ordinal: head.ordinal,
          key: head.key,
          fileName: head.name,
          contentId: head.id,
          name: parsed.name,
          breedName: parsed.breedName,
          label: parsed.label,
          species: parsed.species,
          engineSpecies: parsed.engineSpecies,
          sex: parsed.sex,
          female: parsed.female,
          spayed: parsed.spayed,
          neglect: parsed.neglect,
          age: parsed.age,
          runaway: parsed.runaway,
          guid: parsed.guid,
          portrait,
          bytes,
        });
      } catch {
        // Skip unreadable or non-conforming records without blocking the rest of the roster.
      }
    }
    return roster;
  } finally {
    try { headsDb.close(); } catch {}
    try { blobsDb?.close(); } catch {}
    try { coverageDb?.close(); } catch {}
  }
}

// Cross-game Petz Carrying Case slot, paging, roster, and door-admission framework.
// When allowTakeOut is false (as in Babyz Reframed while Petz world playback is staged),
// the roster and Pick A Pet popup show the player's Petz Reframed pets with take-out disabled.
export function createPetzCaseFramework({
  allowTakeOut = false,
  maxPets = 50,
  indexedDB = globalThis.indexedDB,
  headsDatabase = PETZ_HEADS_DATABASE,
  blobsDatabase = PETZ_BLOBS_DATABASE,
  coverageDatabase = PETZ_PORTRAIT_COVERAGE_DATABASE,
  loadRoster: customLoadRoster = null,
  onAdmitPet = null,
  onReturnPet = null,
  onChange = null,
  broadcast = true,
} = {}) {
  const cap = Math.max(2, Math.min(PETZ_CASE_MAX_SLOTS_LIMIT, Number.isInteger(maxPets) ? maxPets : 50));
  const slots = new Array(cap).fill(null);
  let slotLength = 2;
  let page = 0;
  let roster = [];
  let loadingPromise = null;
  let channel = null;

  function compactSlots() {
    let write = 0;
    for (let read = 0; read < cap; read++) {
      if (slots[read]) {
        if (write !== read) {
          slots[write] = slots[read];
          slots[read] = null;
        }
        write++;
      }
    }
    slotLength = Math.max(2, Math.min(cap, write + 1));
    page = Math.max(0, Math.min(page, slotLength - 2));
  }

  function emitChange() {
    onChange?.();
  }

  async function refreshRoster() {
    if (loadingPromise) return loadingPromise;
    const reader = customLoadRoster ?? (() => readAdoptedPetzRoster({
      indexedDB,
      headsDatabase,
      blobsDatabase,
      coverageDatabase,
    }));
    loadingPromise = Promise.resolve().then(reader).then(next => {
      roster = Array.isArray(next) ? next : [];
      // Reconcile any active slot references by key.
      const byKey = new Map(roster.map(pet => [pet.key, pet]));
      for (let i = 0; i < cap; i++) {
        if (slots[i] && byKey.has(slots[i].key)) {
          slots[i] = {...slots[i], ...byKey.get(slots[i].key)};
        }
      }
      emitChange();
      return roster;
    }).finally(() => {
      loadingPromise = null;
    });
    return loadingPromise;
  }

  if (broadcast && typeof globalThis.BroadcastChannel === "function") {
    try {
      channel = new globalThis.BroadcastChannel(PETZ_CASE_BRIDGE_CHANNEL);
      channel.unref?.();
      channel.onmessage = event => {
        if (event?.data?.type === "pets-changed") void refreshRoster();
      };
    } catch {
      channel = null;
    }
  }

  function firstEmptySlot() {
    for (let k = 0; k < cap; k++) {
      if (!slots[k]) return k;
    }
    return -1;
  }

  function isPetOut(petKey) {
    return slots.some(entry => entry?.key === petKey);
  }

  function canTakePetOut(petKey = null) {
    if (!allowTakeOut) return false;
    if (firstEmptySlot() < 0) return false;
    if (petKey !== null && isPetOut(petKey)) return false;
    return true;
  }

  async function requestTakePetOut(petKey, requestedSlot = null) {
    if (!allowTakeOut) {
      return {admitted: false, reason: "take-out-disabled"};
    }
    const pet = roster.find(entry => entry.key === petKey || entry.id === petKey);
    if (!pet) return {admitted: false, reason: "not-found"};
    if (isPetOut(pet.key)) return {admitted: false, reason: "already-out"};
    const targetSlot = Number.isInteger(requestedSlot) && requestedSlot >= 0 && requestedSlot < cap && !slots[requestedSlot]
      ? requestedSlot
      : firstEmptySlot();
    if (targetSlot < 0) return {admitted: false, reason: "slots-full"};
    if (pet.runaway) return {admitted: false, reason: "runaway"};
    const actor = onAdmitPet ? await onAdmitPet(pet, targetSlot) : {key: pet.key};
    if (actor === false || actor === null) return {admitted: false, reason: "refused"};
    slots[targetSlot] = {...pet, actor};
    compactSlots();
    emitChange();
    return {admitted: true, slot: targetSlot, pet: slots[targetSlot]};
  }

  async function returnPetToCase(slotIndex) {
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= cap || !slots[slotIndex]) {
      return false;
    }
    const current = slots[slotIndex];
    if (onReturnPet) await onReturnPet(current, slotIndex);
    slots[slotIndex] = null;
    compactSlots();
    emitChange();
    return true;
  }

  async function putAllPetzAway() {
    let returned = 0;
    for (let i = cap - 1; i >= 0; i--) {
      if (slots[i]) {
        if (onReturnPet) await onReturnPet(slots[i], i);
        slots[i] = null;
        returned++;
      }
    }
    compactSlots();
    if (returned) emitChange();
    return returned;
  }

  function canScroll(step) {
    return step < 0 ? page > 0 : page + 2 < slotLength;
  }

  function scroll(step) {
    const next = page + step;
    if (next < 0 || next > slotLength - 2) return false;
    page = next;
    emitChange();
    return true;
  }

  function visibleSlotIndex(position) {
    return page + (position ? 1 : 0);
  }

  function slotAt(index) {
    return index >= 0 && index < cap ? slots[index] : null;
  }

  function visibleSlots() {
    return [slotAt(page), slotAt(page + 1)];
  }

  function close() {
    try { channel?.close(); } catch {}
    channel = null;
  }

  return {
    get allowTakeOut() {
      return allowTakeOut;
    },
    get maxPets() {
      return cap;
    },
    get page() {
      return page;
    },
    get length() {
      return slotLength;
    },
    getRoster: () => roster.slice(),
    loadRoster: refreshRoster,
    visibleSlotIndex,
    slotAt,
    visibleSlots,
    firstEmptySlot,
    isPetOut,
    canTakePetOut,
    requestTakePetOut,
    returnPetToCase,
    putAllPetzAway,
    canScroll,
    scroll,
    close,
  };
}
