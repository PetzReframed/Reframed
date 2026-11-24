import { createNativeLiveRawResourcesFromPayload } from "./native-live-raw-resources.js";

const fail = message => { throw new Error(`Individual raw resources: ${message}.`); };
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const same = (a, b) => Array.isArray(a) && a.length === b.length &&
  Array.from(a).every((value, index) => value === b[index]);

function validateModel(model) {
  const count = model.baseBallCount, ids = model.resourceFrameIds;
  const frameLimit = model.frameIds === null ? 32767 : 256;
  if (!Number.isInteger(count) || count < 1 || count > 256 ||
      !Array.isArray(model.frames) || !model.frames.length || model.frames.length > frameLimit ||
      !Array.isArray(ids) || ids.length !== model.frames.length ||
      !Array.from(ids).every(id => Number.isInteger(id) && id >= 0 && id < 32767)) {
    fail(`requires 1 through ${frameLimit} aligned frames and valid global frame IDs`);
  }
  if (!Array.from(model.frames).every(frame => Array.isArray(frame) && frame.length === count &&
      Array.from(frame).every(point => Array.isArray(point) && point.length === 3 &&
        Array.from(point).every(Number.isFinite))) ||
      !Array.isArray(model.frameHeadings) || model.frameHeadings.length !== ids.length ||
      !Array.from(model.frameHeadings).every(value => value === null || Number.isFinite(value))) {
    fail("frame geometry/headings must align with the base skeleton and selection");
  }
  if (model.frameIds !== null && !same(model.frameIds, ids)) {
    fail("frameIds must match resourceFrameIds in requested order");
  }
  if (!object(model.sizing) || !Array.isArray(model.sizing.baseSizes) ||
      model.sizing.baseSizes.length !== count) fail("requires base sizing metadata");
}

// The selected frames of restored (a copy of the compact model) read through the native raw-frame cache of resources.
// supplied: the directory groups the resources were given.
function restoreFrames(restored, resources, supplied, signal) {
  const count = restored.baseBallCount;
  const directory = resources.directory(), selection = restored.resourceFrameIds;
  if (directory.ballCount !== count || !same(restored.sizing.baseSizes, directory.sizes) ||
      selection.some(id => id >= directory.frameCount)) {
    fail("model base sizing or global selection does not match the directory");
  }
  if (restored.frameIds === null) {
    const animation = restored.animation;
    if (!Number.isInteger(animation) || animation < 0 || animation >= directory.groups.length) {
      fail("animation must identify a directory group");
    }
    const first = animation === 0 ? 0 : directory.groupEnds[animation - 1];
    if (!same(selection, directory.groups[animation].map((_, local) => first + local))) {
      fail("animation selection must match its complete directory group");
    }
  }
  if (selection.some(id => !supplied.has(directory.groupEnds.findIndex(end => id < end)))) {
    fail("selected frame group was not supplied");
  }
  restored.rawFrames = [];
  restored.frameRotations = [];
  restored.frameFlags = [];
  restored.sizing.changes = [];
  const nativeAddedPoseMetadata = { frameTrailingBytes: [] };
  for (const id of selection) {
    signal?.throwIfAborted();
    const raw = resources.acquire(resources.actor, resources.rootKey, id);
    try {
      signal?.throwIfAborted();
      restored.rawFrames.push(structuredClone(raw.points));
      restored.frameRotations.push(structuredClone(raw.rotations));
      restored.frameFlags.push(raw.fieldc);
      restored.sizing.changes.push(structuredClone(raw.sizeChanges));
      nativeAddedPoseMetadata.frameTrailingBytes.push([...raw.trailingBytes]);
    } finally {
      resources.release(resources.actor, resources.rootKey, id);
    }
  }
  signal?.throwIfAborted();
  resources.assertBalanced();
  return { model: restored, resources, nativeAddedPoseMetadata };
}

// Restore only original species data. Breed/age modifications belong to
// prepareBodyModel, after this independently owned model has been materialized.
export async function materializeNativeIndividualResources(model, packet, { signal } = {}) {
  signal?.throwIfAborted();
  if (!object(model) || !object(packet) || !object(packet.directory) ||
      !Array.isArray(packet.groups) || !packet.groups.length || packet.groups.length > 500) {
    fail("requires a compact model and a bounded directory/groups packet");
  }
  validateModel(model);
  const restored = structuredClone(model);
  const resources = await createNativeLiveRawResourcesFromPayload({
    actor: restored, rootKey: `${restored.species}-individual-original`, species: restored.species,
    directoryPayload: packet.directory, groupPayloads: packet.groups, signal,
  });
  signal?.throwIfAborted();
  return restoreFrames(restored, resources, new Set(packet.groups.map(group => group.animation)), signal);
}

// The same restoration from raw resources the caller made of original bytes it already holds
// (native-live-raw-resources.js createNativeLiveRawResources with groups), as the pet editor's preview makes them from
// the game's own resources (editor/preview-model.js). The model is copied; the caller's is not changed.
export function materializeNativeIndividualFrames(model, resources, groups, { signal } = {}) {
  signal?.throwIfAborted();
  if (!object(model) || typeof resources?.acquire !== "function" || !(groups instanceof Map)) {
    fail("requires a compact model, its raw resources and their groups");
  }
  validateModel(model);
  return restoreFrames(structuredClone(model), resources, new Set(groups.keys()), signal);
}
