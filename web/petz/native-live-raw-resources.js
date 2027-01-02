import { decodeRawFrameDirectory } from "./raw-frame-directory.js";
import { readRawFrameGroupHeader, decodeRawBallFrame } from "./raw-frame-data.js";
import { decodeRawFrameSizeChanges } from "./raw-frame-size-data.js";
import { createNativeRawFrameCache } from "./native-raw-frame-cache.js";
import { createNativeRawFrameRelease } from "./native-raw-frame-release.js";

const DIRECTORY_LIMIT = 1024 * 1024;
const GROUP_LIMIT = 16 * 1024 * 1024;
const TOTAL_LIMIT = 64 * 1024 * 1024;
const fail = message => { throw new Error(`Live raw resources: ${message}.`); };
const integer = (value, maximum, name) => {
  if (!Number.isInteger(value) || value < 0 || value > maximum) fail(`invalid ${name}`);
  return value;
};
function ownerFor(species) {
  if (species !== "cat" && species !== "dog" && species !== "horse") fail("only explicit cat/dog/horse species owners are supported");
  return Object.freeze({
    species: species === "horse" ? "cat" : species,
    container: species === "dog" ? "Dogz 5 Rez.dll" : "Catz 5 Rez.dll",
    resource: species.toUpperCase(),
  });
}
function copyBytes(bytes, limit, name) {
  if (!(bytes instanceof Uint8Array)) fail(`${name} requires Uint8Array bytes`);
  if (bytes.byteLength > limit) fail(`${name} exceeds byte limit`);
  return bytes.slice();
}
function validateIdentity(actor, rootKey) {
  if ((!actor || typeof actor !== "object" || Array.isArray(actor)) &&
      (typeof actor !== "string" || !actor.length)) fail("requires an actor identity");
  if (typeof rootKey !== "string" || !rootKey.length || rootKey.includes("\0")) fail("requires a root key");
}
function validateDirectory(directory) {
  if (directory.fixedFrameHeaderSize !== 14 || directory.groups.length > 500 ||
      directory.frameCount > 32767) fail("unsupported fixed-header/group/frame directory bounds");
}

// A bounded, unmodified species-resource host, NOT an actor/bootstrap adapter.
// directoryBytes is the original packed BHD; groups maps zero-based BHD group
// indices to complete BDT bytes. Missing groups are allowed but cannot be read.
// Actor identity is strict object/string identity; rootKey is the sole supported
// root, covering global BHD frame indices starting at zero. No aliases, offsets,
// breed morphology, manager eviction, or linked animation-owner rings are inferred.
// Native cache/release helpers own lookup, header validation and lock ordering.
// The no-op modification boundary deliberately means ORIGINAL frames only.
export function createNativeLiveRawResources({ actor, rootKey, species, directoryBytes, groups }) {
  validateIdentity(actor, rootKey);
  const owner = ownerFor(species);
  const directory = decodeRawFrameDirectory(copyBytes(directoryBytes, DIRECTORY_LIMIT, "directory"));
  validateDirectory(directory);
  if (!(groups instanceof Map)) fail("groups requires a Map");

  const sources = new Map();
  let sourceBytes = directoryBytes.byteLength;
  for (const [index, input] of groups) {
    integer(index, directory.groups.length - 1, "group index");
    if (!(input instanceof Uint8Array) || input.length > GROUP_LIMIT) fail("invalid group bytes");
    sourceBytes += input.length;
    if (sourceBytes > TOTAL_LIMIT) fail("source storage exceeds 64 MiB");
    const bytes = copyBytes(input, GROUP_LIMIT, "group");
    const offsets = directory.groups[index];
    if (!offsets.length) fail("cannot supply an empty directory group");
    const header = readRawFrameGroupHeader(bytes);
    const frames = new Map();
    offsets.forEach((offset, local) => {
      const end = offsets[local + 1] ?? bytes.length;
      if (offset < 84 || offset >= end) fail("requires increasing frame offsets after the group header");
      const frame = decodeRawBallFrame(bytes, offset, directory.ballCount);
      frame.sizeChanges = decodeRawFrameSizeChanges(bytes, offset, end, directory.ballCount);
      frame.sizeChangeCount = frame.sizeChanges.length;
      frames.set(offset, frame);
    });
    sources.set(index, { bytes, header, frames });
  }

  const headerKey = `${rootKey}\0header`;
  const header = {
    field496: directory.groups.map(() => 0), fieldc66: directory.frameOffsets,
  };
  const frameGroups = directory.groups.flatMap((offsets, index) => offsets.map(() => index));
  const node = {
    field4: rootKey, field158: 0, field154: directory.frameCount, field138: frameGroups,
    field164: headerKey, fieldc: { field180: null },
    // Virtual file tokens, not guessed original filesystem paths.
    field14: "", field118: owner.resource,
  };
  const memories = new Map([[headerKey, { fieldc: 0, header }]]);
  const errorState = { parameter: "", code: 0 };
  const generation = { lastBdtFileNotFoundBase: null, lastBdtLoadErrorCode: 0 };
  const leases = new Map();
  let allocations = 0, loads = 0, acquisitions = 0, releases = 0;
  const memory = key => {
    if (!memories.has(key)) fail("unknown memory identity");
    return memories.get(key);
  };
  const world = {
    getRawFrameNode: (_actor, key) => {
      if (key !== rootKey) fail("unsupported raw owner/root alias");
      return node;
    },
    getRawFrameMemory: (_actor, key) => memory(key),
    getRawFrameErrorState: () => errorState,
    getRawFrameGenerationState: () => generation,
    lockRawFrameMemory: (_actor, key) => {
      const record = memory(key);
      if (!record.header) return null;
      if (record.fieldc === 0x7fffffff) fail("lock count overflow");
      record.fieldc++;
      return record.header;
    },
    unlockRawFrameMemory: (_actor, key) => {
      const record = memory(key);
      if (record.fieldc < 1) fail("unbalanced memory unlock");
      record.fieldc--;
    },
    allocateRawFrameGroup: () => {
      const key = `${rootKey}\0group${++allocations}`;
      memories.set(key, { fieldc: 0, field8: 0, header: null });
      return key;
    },
    loadRawFrameGroup: (_actor, key, path) => {
      const index = header.field496.indexOf(key);
      const source = sources.get(index);
      if (!source || path !== `${owner.resource}${index}.bdt`) fail("unsupported original group load");
      const record = memory(key);
      record.field8 = source.bytes.length;
      record.header = { ...source.header, frames: source.frames };
      loads++;
    },
    destroyRawFrameGroup: (_actor, key) => {
      if (memory(key).fieldc !== 0) fail("cannot destroy a leased group");
      memories.delete(key);
    },
    modifyRawBallzData: () => {},
    getRawFramePointer: (_actor, groupHeader, offset) => {
      const frame = groupHeader.frames.get(offset);
      if (!frame) fail("frame offset is not indexed by the supplied directory");
      return frame;
    },
  };
  const cache = createNativeRawFrameCache(actor, world);
  const releaseHelper = createNativeRawFrameRelease(actor, world);
  function request(requestActor, root, frame) {
    if (requestActor !== actor) fail("actor identity mismatch");
    if (root !== rootKey) fail("unsupported raw owner/root alias");
    integer(frame, directory.frameCount - 1, "global frame index");
    if (!sources.has(frameGroups[frame])) fail(`group ${frameGroups[frame]} was not supplied`);
  }
  function diagnostics() {
    const groupLocks = [...memories].filter(([key]) => key !== headerKey)
      .map(([key, record]) => ({ key, locks: record.fieldc, bytes: record.field8 }));
    return {
      scope: "original-unmodified-species", rootKey, owner: { ...owner }, sourceBytes,
      allocations, loads, acquisitions, releases,
      nodeLocks: memory(headerKey).fieldc, groupLocks,
      outstandingLeases: [...leases.values()].reduce((sum, count) => sum + count, 0),
      leases: [...leases].map(([frame, count]) => ({ frame, count })),
      errorState: { ...errorState },
    };
  }
  return Object.freeze({
    actor, rootKey, owner,
    // Return copies: diagnostics/metadata cannot redirect native lookup.
    directory: () => structuredClone(directory),
    frameIndex(group, localFrame) {
      integer(group, directory.groups.length - 1, "group index");
      integer(localFrame, directory.groups[group].length - 1, "local frame index");
      return (group === 0 ? 0 : directory.groupEnds[group - 1]) + localFrame;
    },
    acquire(requestActor, root, frame) {
      request(requestActor, root, frame);
      const pointer = cache.acquire(root, frame);
      leases.set(frame, (leases.get(frame) ?? 0) + 1);
      acquisitions++;
      return pointer;
    },
    release(requestActor, root, frame) {
      request(requestActor, root, frame);
      const count = leases.get(frame);
      if (!count) fail("release requires an outstanding lease for this frame");
      releaseHelper.release(root, frame);
      if (count === 1) leases.delete(frame);
      else leases.set(frame, count - 1);
      releases++;
    },
    diagnostics,
    assertBalanced() {
      const state = diagnostics();
      if (state.outstandingLeases || state.nodeLocks || state.groupLocks.some(row => row.locks)) {
        fail("outstanding raw-frame leases or memory locks");
      }
      return state;
    },
  });
}

// server/petz/assets.py raw_frame_directory/raw_frame_data and server/shared/server.py define
// these contracts. breedId selects the species owner; a saved pet (including
// Tug) must first resolve its breed using resourceBreed, never its display name.
// Network access is explicit and completed BEFORE constructing the sync host.
function validateGroupIndices(groupIndices) {
  if (!Array.isArray(groupIndices) || !groupIndices.length || groupIndices.length > 500 ||
      new Set(groupIndices).size !== groupIndices.length) fail("requires distinct bounded group indices");
  groupIndices.forEach(index => integer(index, 499, "group index"));
}

async function payloadVerifier({ actor, rootKey, species, directoryPayload, signal }) {
  const owner = ownerFor(species);
  let total = 0;
  function prepare(payload, resource, limit) {
    signal?.throwIfAborted();
    if (payload?.species !== species || payload.source?.container !== owner.container ||
        payload.source?.resource !== resource) fail("original resource owner mismatch");
    if (typeof payload.encoded !== "string" ||
        payload.encoded.length > 4 * Math.ceil(limit / 3)) fail("encoded resource exceeds byte limit");
    // Count without allocating a decoded string/array, retaining atob's support
    // for whitespace and unpadded base64. atob still validates the actual syntax.
    let length = 0, padding = 0;
    for (let i = 0; i < payload.encoded.length; i++) {
      const code = payload.encoded.charCodeAt(i);
      if (code === 9 || code === 10 || code === 12 || code === 13 || code === 32) continue;
      length++;
      if (code === 61) padding++;
    }
    const byteLength = Math.floor(length * 3 / 4) - Math.min(padding, 2);
    if (byteLength > limit) fail("decoded resource exceeds byte limit");
    total += Math.max(0, byteLength);
    if (total > TOTAL_LIMIT) fail("source storage exceeds 64 MiB");
    return { encoded: payload.encoded, sha256: payload.sha256, limit };
  }
  async function unpack({ encoded, sha256, limit }) {
    signal?.throwIfAborted();
    const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
    if (bytes.length > limit) fail("decoded resource exceeds byte limit");
    signal?.throwIfAborted();
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
      byte => byte.toString(16).padStart(2, "0")).join("");
    signal?.throwIfAborted();
    if (hash !== sha256) fail("original resource SHA-256 mismatch");
    return bytes;
  }
  const directoryBytes = await unpack(prepare(directoryPayload, owner.resource, DIRECTORY_LIMIT));
  const directory = decodeRawFrameDirectory(directoryBytes);
  if (directoryPayload.ballCount !== directory.ballCount ||
      directoryPayload.groupCount !== directory.groups.length ||
      directoryPayload.frameCount !== directory.frameCount) fail("directory metadata mismatch");
  validateDirectory(directory);
  const groups = new Map();
  const prepared = new Set();
  function validateGroup(index) {
    signal?.throwIfAborted();
    integer(index, directory.groups.length - 1, "group index");
    if (prepared.has(index)) fail("requires distinct bounded group indices");
    if (!directory.groups[index].length) fail("cannot supply an empty directory group");
  }
  function prepareGroup(payload, index) {
    validateGroup(index);
    if (payload?.animation !== index || payload.ballCount !== directory.ballCount ||
        JSON.stringify(payload.frameOffsets) !== JSON.stringify(directory.groups[index])) {
      fail("group metadata mismatch");
    }
    const job = prepare(payload, `${owner.resource}${index}`, GROUP_LIMIT);
    prepared.add(index);
    return { ...job, index };
  }
  return {
    validateGroup,
    prepareGroup,
    async addGroup(job) {
      groups.set(job.index, await unpack(job));
      signal?.throwIfAborted();
    },
    finish() {
      signal?.throwIfAborted();
      return createNativeLiveRawResources({ actor, rootKey, species, directoryBytes, groups });
    },
  };
}

// Accept the individual packed API responses, never compact/synthetic frames.
// Supplied groups may be a subset; selected global IDs belong to the caller.
export async function createNativeLiveRawResourcesFromPayload({
  actor, rootKey, species, directoryPayload, groupPayloads, signal,
}) {
  signal?.throwIfAborted();
  validateIdentity(actor, rootKey);
  ownerFor(species);
  if (!Array.isArray(groupPayloads) || !groupPayloads.length || groupPayloads.length > 500) {
    fail("requires distinct bounded group indices");
  }
  const indices = groupPayloads.map(payload => payload?.animation);
  validateGroupIndices(indices);
  const verifier = await payloadVerifier({ actor, rootKey, species, directoryPayload, signal });
  // Reserve the entire packet budget before decoding any group.
  const jobs = groupPayloads.map((payload, i) => verifier.prepareGroup(payload, indices[i]));
  for (const job of jobs) await verifier.addGroup(job);
  return verifier.finish();
}

export async function loadNativeLiveRawResources({
  actor, rootKey, species, breedId, groupIndices, fetchImpl = globalThis.fetch, signal,
}) {
  signal?.throwIfAborted();
  validateIdentity(actor, rootKey);
  ownerFor(species);
  if (typeof breedId !== "string" || !breedId.length) fail("requires a breedId");
  validateGroupIndices(groupIndices);
  async function read(path) {
    signal?.throwIfAborted();
    const response = await fetchImpl(path, { signal });
    signal?.throwIfAborted();
    if (!response.ok) fail(`HTTP ${response.status} for ${path}`);
    const payload = await response.json();
    signal?.throwIfAborted();
    return payload;
  }
  const id = encodeURIComponent(breedId);
  const directoryPayload = await read(`/api/raw-frame-directory/${id}`);
  const verifier = await payloadVerifier({ actor, rootKey, species, directoryPayload, signal });
  for (const index of groupIndices) {
    verifier.validateGroup(index);
    const payload = await read(`/api/raw-frames/${id}?animation=${index}`);
    await verifier.addGroup(verifier.prepareGroup(payload, index));
  }
  return verifier.finish();
}
