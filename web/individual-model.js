import { BaseTexturePreview, prepareBodyModel } from "./texture-body.js";
import { prepareTraceModel } from "./renderer.js";
import { NativeFuzzLookup } from "./ball-surface.js";
import { NativeLineFuzzLookup } from "./line-surface.js";

let surfaceLookups = null;

function individualSurfaceLookups() {
  if (surfaceLookups === null) {
    const sample = new Uint16Array(1);
    const random = () => crypto.getRandomValues(sample)[0] & 32767;
    surfaceLookups = { fur: new NativeFuzzLookup(random), lineFur: new NativeLineFuzzLookup(random) };
  }
  return surfaceLookups;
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
    body: JSON.stringify({ adult, juvenile, ...selection }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Individual request failed (${response.status}).`);
  if (!result || !result.model || typeof result.model !== "object" || Array.isArray(result.model) ||
      !Array.isArray(result.textures) || result.textures.length > 64) {
    throw new Error("Invalid individual model or texture response.");
  }
  const pixels = new Map();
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
    } finally {
      image.close();
    }
  }
  signal?.throwIfAborted();
  return { base: result.model, pixels };
}

export function individualRenderer(base, pixels, age, fatness, trace = null) {
  const model = prepareBodyModel(base, {
    attachments: true, projections: true, moves: true, head: true, extensions: true,
    legs: true, ears: true, feet: true, sizes: true, scales: true, ageAnatomy: true, age, fatness,
  });
  const prepared = trace ? prepareTraceModel(model, trace) : model;
  return new BaseTexturePreview({
    ...prepared,
    limitations: [...prepared.limitations,
      "The playable individual uses native ball fills, outlines, fur, connecting-line surfaces/coats and clipped paintball markings.",
      "Fur lookups persist for this page; their browser-generated randomness is not the original game's seed.",
      "Paintball offsets follow actor yaw; the optional preview camera and actor texture orientation remain approximate.",
      "Native eye composition, depth shading and persistent native ordering are not yet integrated here."],
  }, pixels, { ...individualSurfaceLookups(), paintballs: true });
}
