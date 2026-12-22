import { BaseTexturePreview, bodyTextureRequests, prepareBodyModel, prepareNativeDepthOrder, prepareNativeShading } from "./texture-body.js";
import { prepareTraceModel } from "../shared/renderer.js";
import { NativeSurfaceLookups } from "../shared/line-surface.js";
import { materializeNativeIndividualResources } from "./native-individual-resources.js";
import { createNativeLiveCartesianCache } from "./native-live-cartesian-cache.js";
import { NativeRandom } from "./goal-selection.js";

let surfaceLookups = null;
const rawResourceOwners = new WeakMap();

function validateTextureSource(source) {
  if (!source || !Number.isInteger(source.width) || !Number.isInteger(source.height) ||
      source.width < 1 || source.height < 1 || source.width > 256 || source.height > 256 ||
      !(source.indices instanceof Uint8Array) || source.indices.length !== source.width * source.height ||
      !(source.remaps instanceof Uint8Array) || source.remaps.length !== 140 * 256) {
    throw new Error("Individual remapping requires a bounded indexed tile and all 140 native color mappings.");
  }
}

export function remapIndividualTexture(source, color, palette) {
  validateTextureSource(source);
  if (!Number.isInteger(color) || color < 10 || color >= 150 ||
      !Array.isArray(palette) || palette.length < 1 || palette.length > 256 ||
      !Array.from(palette).every(value => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value))) {
    throw new Error("Individual remapping requires a color from 10 through 149 and an explicit RGB palette.");
  }
  const colors = palette.map(value => [1, 3, 5].map(offset => parseInt(value.slice(offset, offset + 2), 16)));
  const data = new Uint8ClampedArray(source.indices.length * 4), offset = (color - 10) * 256;
  source.indices.forEach((index, pixel) => {
    const mapped = source.remaps[offset + index], rgb = colors[mapped];
    if (!rgb) throw new Error("Individual remapped index exceeds the breed palette.");
    data.set([...rgb, mapped === source.transparentIndex ? 0 : 255], pixel * 4);
  });
  return new ImageData(data, source.width, source.height);
}

// furSeed (port addition, tools/petz/pet_picture): fur lookups of the renderer's own, drawn from the MSVCRT rand stream
// (goal-selection.js NativeRandom) started at that seed, so the same seed gives the same fur on every run. Without a
// seed, the page's shared lookups and their browser randomness, as the editor has always drawn.
function individualSurfaceLookups(furSeed = null) {
  if (furSeed !== null) {
    const random = new NativeRandom(furSeed);
    return new NativeSurfaceLookups(() => random.next()).forPort(true);
  }
  if (surfaceLookups === null) {
    const sample = new Uint16Array(1);
    const random = () => crypto.getRandomValues(sample)[0] & 32767;
    surfaceLookups = new NativeSurfaceLookups(random);
  }
  return surfaceLookups.forPort(true);
}

export function resourceBreed(catalog, species, name) {
  const matches = catalog.breeds.filter(item => item.species === species &&
    item.name.toLowerCase() === name.toLowerCase());
  if (matches.length !== 1) throw new Error("No unique installed resource breed matches this save; no stock fallback was selected.");
  return matches[0];
}

export async function loadIndividualModel(breedId, adult, juvenile, animation, signal) {
  return loadDefinition(breedId, adult, juvenile, { animation }, signal);
}

export async function loadIndividualFrames(breedId, adult, juvenile, frameIds, signal) {
  if (!Array.isArray(frameIds) || frameIds.length < 1 || frameIds.length > 256 ||
      frameIds.some(frame => !Number.isInteger(frame) || frame < 0 || frame >= 0x40000000)) {
    throw new Error("Individual action playback requires 1 through 256 valid frame IDs.");
  }
  return loadDefinition(breedId, adult, juvenile, { frameIds }, signal);
}

async function loadDefinition(breedId, adult, juvenile, selection, signal) {
  signal?.throwIfAborted();
  const response = await fetch(`/api/individual-preview/${encodeURIComponent(breedId)}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, signal,
    body: JSON.stringify({ adult, juvenile, ...selection, rawResources: true }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Individual request failed (${response.status}).`);
  if (!result || !result.model || typeof result.model !== "object" || Array.isArray(result.model) ||
      !Array.isArray(result.textures) || result.textures.length > 64) {
    throw new Error("Invalid individual model or texture response.");
  }
  if (!Object.hasOwn(result, "rawResources")) {
    throw new Error("Individual preview requires original raw resources.");
  }
  if (selection.frameIds
    ? JSON.stringify(result.model.resourceFrameIds) !== JSON.stringify(selection.frameIds)
    : result.model.animation !== selection.animation) {
    throw new Error("Individual resource frame selection does not match the request.");
  }
  const { model: base, resources, nativeAddedPoseMetadata } = await materializeNativeIndividualResources(
    result.model, result.rawResources, { signal });
  const pixels = new Map(), textureSources = new Map();
  for (const texture of result.textures) {
    signal?.throwIfAborted();
    if (!texture || typeof texture.key !== "string" || !/^\d+:\d+$/.test(texture.key) || pixels.has(texture.key) ||
        typeof texture.png !== "string" || texture.png.length > 1048576) {
      throw new Error("Invalid or duplicate individual texture.");
    }
    const bytes = Uint8Array.from(atob(texture.png), character => character.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    try {
      if (image.width < 1 || image.height < 1 || image.width > 256 || image.height > 256) {
        throw new Error("Individual texture dimensions exceed the native tile.");
      }
      const source = new OffscreenCanvas(image.width, image.height);
      const target = source.getContext("2d");
      if (!target) throw new Error("Canvas 2D is required for coat textures.");
      target.drawImage(image, 0, 0);
      pixels.set(texture.key, target.getImageData(0, 0, image.width, image.height));
      if (texture.source !== undefined) {
        const index = Number(texture.key.split(":")[0]), source = texture.source;
        if (!Number.isInteger(index) || index < 0 || index > 255 || textureSources.has(index) ||
            !source || typeof source.indices !== "string" || source.indices.length > 87384 ||
            typeof source.remaps !== "string" || source.remaps.length !== 47788) {
          throw new Error("Invalid or duplicate individual indexed texture source.");
        }
        const decoded = { width: source.width, height: source.height,
          indices: Uint8Array.from(atob(source.indices), character => character.charCodeAt(0)),
          remaps: Uint8Array.from(atob(source.remaps), character => character.charCodeAt(0)) };
        validateTextureSource(decoded);
        textureSources.set(index, decoded);
      }
    } finally {
      image.close();
    }
  }
  for (const [key, image] of pixels) {
    const source = textureSources.get(Number(key.split(":")[0]));
    if (source && (source.width !== image.width || source.height !== image.height)) {
      throw new Error("Individual indexed sources must match their PNG dimensions.");
    }
  }
  signal?.throwIfAborted();
  rawResourceOwners.set(base, { resources, nativeAddedPoseMetadata });
  return { base, pixels, textureSources, rawResources: resources, nativeAddedPoseMetadata };
}

// actorRotation ({yaw, pitch, roll, tilt} in 1/256 of a turn, the tilt numeric) turns every frame as the game turns an
// actor (texture-body.js prepareBodyModel actorRotations, one per frame): the scaled coordinates are turned before
// their signed-short store, and coats, eye bases and paintballs turn with them, so the eye pass draws at any turn.
// The frames carry the turn; such a renderer is drawn at camera angle 0.
// headRotation (port addition, tools/petz/pet_picture): the head turned by [turn, tilt, cock] in 1/256 of a turn, the
// native look state's head angles as a pet's [Head Shot] gives them, on every frame: the game's head rotation about
// the neck after the body is built and before the actor's turn (prepareBodyModel headRotations,
// native-live-head-rotation.js). base.headRotation names the neck and the head's members. null: no turn, as the
// editor draws.
// furSeed: an unsigned 32-bit seed for the fur (individualSurfaceLookups); null, the page's shared fur.
export function individualRenderer(base, pixels, age, fatness, trace = null,
  { eyelids = null, gaze = null, eyeBallStates = null, depthOrder = false, shading = false, textureSources = null,
    actorRotation = null, headRotation = null, furSeed = null } = {}) {
  if (typeof depthOrder !== "boolean") {
    throw new Error("Individual native depth order requires an explicit boolean option.");
  }
  if (typeof shading !== "boolean") throw new Error("Individual native shading requires an explicit boolean option.");
  const drawOptions = { paintballs: true, eyelids, gaze, eyeBallStates,
    nativeWhiskers: trace === null && (depthOrder || shading || eyelids !== null || eyeBallStates !== null) };
  const source = rawResourceOwners.get(base);
  const model = prepareBodyModel(base, {
    attachments: true, projections: true, moves: true, head: true, extensions: true,
    legs: true, ears: true, feet: true, sizes: true, scales: true, ageAnatomy: true, age, fatness,
    nativeAddedPoseMetadata: source?.nativeAddedPoseMetadata ?? null,
    headRotations: headRotation === null ? null : base.frames.map(() => headRotation),
    actorRotations: actorRotation === null ? null : base.frames.map(() => actorRotation),
  });
  const geometry = trace ? prepareTraceModel(model, trace) : model;
  const ordered = depthOrder ? prepareNativeDepthOrder(geometry) : geometry;
  const prepared = shading ? prepareNativeShading(ordered, ordered.shading?.contrast ?? 0) : ordered;
  let renderPixels = pixels;
  if (shading) {
    if (!(textureSources instanceof Map)) throw new Error("Individual native shading requires indexed texture sources.");
    renderPixels = new Map(pixels);
    for (const [key, request] of bodyTextureRequests(prepared, {
      lineCoats: true, paintballs: true, eyePass: eyelids !== null || eyeBallStates !== null,
    })) {
      if (renderPixels.has(key)) continue;
      const source = textureSources.get(request.index);
      if (!source) throw new Error(`Missing individual indexed texture ${request.index}.`);
      renderPixels.set(key, remapIndividualTexture(source, request.color, prepared.palette));
    }
  }
  // Cache unprojected geometry; trace yaw/glue stay in the draw stage, outside this key.
  const preparedGeometryCache = source
    ? createNativeLiveCartesianCache(prepared, source.resources) : null;
  let renderer;
  try {
    renderer = new BaseTexturePreview({
      ...prepared,
      limitations: [...prepared.limitations,
        "The playable individual uses native ball fills, outlines, fur, connecting-line surfaces/coats and clipped paintball markings.",
        furSeed === null
          ? "Fur lookups persist for this page and use browser randomness."
          : "A fixed fur seed repeats the preview without reproducing the running game’s random state.",
        "Paintball offsets follow the parent’s texture motion from the first preview frame.",
        eyelids !== null || eyeBallStates !== null
          ? "Native eyes use explicit preview expressions/gaze, not saved or automatically scheduled eye state."
          : "Native eye composition is off.",
        depthOrder
          ? "Native draw order replays a reset-once, static-group timeline in the neutral camera, not a live ordering lifecycle."
          : "Native draw order is off.",
        shading
          ? "Native depth shading uses the model’s Z Shade Slope and starts its depth history at the first frame."
          : "Native depth shading is off."],
    }, renderPixels, { ...individualSurfaceLookups(furSeed), ...drawOptions, preparedGeometryCache });
  } catch (cause) {
    preparedGeometryCache?.dispose();
    throw cause;
  }
  if (source) renderer.rawResources = source.resources;
  return renderer;
}
