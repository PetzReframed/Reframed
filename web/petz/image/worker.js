// Persistent Web Worker for Image Maker (web/petz/image).
// Keeps shared Petz, Oddballz, and Babyz bundle handles and up to 200 actor or toy
// sessions in memory, accepts local .pet, .baby, .ini, .toy, .clo, and Hex files over
// private MessageChannel ports, loads clothes, wallpapers, and playscenes across all
// three games, renders raw transparent per-frame shots, and encodes animated GIFs off-thread.

import { PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { compileReframedPetToBinary, isReframedPetSaveBytes } from "../reframed-pet-save.js";
import { compileReframedBabyToBinary, isReframedBabySaveBytes } from "../../babyz/reframed-baby-save.mjs";
import { isReframedOddballzEggBytes } from "../../oddballz/egg-profile-import.js";
import { HexFileError } from "../player/hex.js";
import { encodeAnimatedGif } from "../../shared/animated-gif.js";
import { isBabyzSaveBytes } from "./babyz-actors.js";
import { isOddballzSaveBytes } from "./oddballz-actors.js";
import { PALETTE_FILE_LIMITS, PaletteFileError } from "./paint-palettes.js";
import { isPetzToyBytes } from "./petz-catalog.js";
import { IMAGE_LIMITS } from "./presets.js";
import { createImageWorkspace, gifAppearance } from "./render.js";
import { compositeSceneFrame } from "./scene.js";

const workspace = createImageWorkspace();
const MAX_CLOTH_BYTES = 8 * 1024 * 1024;
const MAX_TEXTURE_BYTES = 4 * 1024 * 1024;
const petChainStepCaches = new Map();

function normalizeRenderedShots(rendered) {
  const rawShots = rendered.shots ?? [];
  let bounds = rendered.bounds;
  if (!bounds) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const shot of rawShots) {
      const ox = shot.origin?.x ?? 0;
      const oy = shot.origin?.y ?? 0;
      left = Math.min(left, ox);
      top = Math.min(top, oy);
      right = Math.max(right, ox + shot.width);
      bottom = Math.max(bottom, oy + shot.height);
    }
    bounds = Number.isFinite(left) ? { left, top, right, bottom } : { left: 0, top: 0, right: 1, bottom: 1 };
  }
  let shotBytes = 0;
  for (const shot of rawShots) shotBytes += shot.rgba?.byteLength ?? 0;
  return {
    ...rendered,
    bounds,
    width: rendered.width ?? Math.max(1, bounds.right - bounds.left),
    height: rendered.height ?? Math.max(1, bounds.bottom - bounds.top),
    frameCount: rendered.frameCount ?? rawShots.length,
    shots: rawShots,
    shotBytes,
  };
}

function totalCachedSceneShotBytes(excludePetId = null) {
  let total = 0;
  for (const [id, stepMap] of petChainStepCaches) {
    if (id === excludePetId) continue;
    for (const entry of stepMap.values()) total += entry.shotBytes ?? 0;
  }
  return total;
}

function gameDisplayName(game) {
  if (game === "babyz") return "Babyz";
  if (game === "oddballz") return "Oddballz";
  return "Petz";
}

function formatError(error, loaded, game = "petz") {
  if (error?.missing) {
    return `${gameDisplayName(game)} assets aren’t installed on this server.`;
  }
  if (error instanceof HexFileError) return error.message;
  if (error?.code === "model.textureFields") {
    return "Check [Texture List]. Each entry needs a BMP name and mode. If you set a width or height, use 1 to 1024.";
  }
  if (error?.name === "PetEditorRefusal" || error?.code === "limits") return error.message;
  if (game === "babyz") {
    return loaded
      ? "Couldn’t draw this Babyz character or toy."
      : "Couldn’t load Babyz assets. Check your connection and try again.";
  }
  if (game === "oddballz") {
    return loaded
      ? "Couldn’t draw this Oddballz creature or toy."
      : "Couldn’t load Oddballz assets. Check your connection and try again.";
  }
  if (loaded) return "Couldn’t draw this pet or toy. Check its markings and hex files.";
  return "Couldn’t load Image Maker. Check your connection and try again.";
}

function safeDetect(fn, bytes, fileName) {
  try {
    return Boolean(fn(bytes, fileName));
  } catch {
    return false;
  }
}

function serializePetReady(id, petId, session) {
  return {
    type: "petReady",
    id,
    petId,
    game: session.game ?? "petz",
    kind: session.kind ?? "pet",
    is3d: session.is3d !== false,
    supportsHex: Boolean(session.supportsHex),
    hexCapabilities: session.hexCapabilities ?? null,
    supportsClothes: Boolean(session.supportsClothes),
    supportsBody: Boolean(session.supportsBody),
    bodyFeatures: session.bodyFeatures ?? null,
    bodyDefaults: session.bodyDefaults ?? null,
    supportsPaint: Boolean(session.supportsPaint),
    paintConfig: session.paintConfig ?? null,
    supportsItemPalette: Boolean(session.supportsItemPalette),
    supportsAddballzPalette: Boolean(session.supportsAddballzPalette),
    equippedClothes: session.equippedClothes ?? "",
    defaultClothes: Array.isArray(session.defaultClothes) ? [...session.defaultClothes] : [],
    name: session.name,
    species: session.species,
    breedName: session.breedName,
    headShot: session.headShot ?? null,
    presets: [...(session.presets ?? [])],
    clips: [...(session.clips ?? [])],
    notices: [...(session.notices ?? [])],
    textureNames: [...(session.textureNames ?? [])],
    missingTextures: [...(session.missingTextures ?? [])],
    textureDetails: [...(session.textureDetails ?? [])],
  };
}

async function handleLoadPet(id, petId, { file, options }) {
  let bytes;
  let fileName = file instanceof File ? file.name : "";
  const isToyName = /\.toy(?:\.json|\.zip)?$/i.test(fileName);
  const maxFileBytes = isToyName ? IMAGE_LIMITS.maxToyBytes : PET_INSPECTION_MAX_BYTES;
  try {
    if (!(file instanceof File) || !file.size || file.size > maxFileBytes) throw new TypeError();
    bytes = new Uint8Array(await file.arrayBuffer());
    if (isReframedPetSaveBytes(bytes)) {
      bytes = compileReframedPetToBinary(bytes, { target: "petz5" });
      fileName = fileName.replace(/\.pet\.json$/i, ".pet");
    } else if (isReframedBabySaveBytes(bytes)) {
      bytes = compileReframedBabyToBinary(bytes);
      fileName = fileName.replace(/\.baby\.json$/i, ".baby");
    } else if (isReframedOddballzEggBytes(bytes) && !isOddballzSaveBytes(bytes, fileName)) {
      throw new TypeError("Invalid Reframed Oddballz egg profile.");
    }
  } catch {
    postMessage({
      type: "petError",
      id,
      petId,
      message: isToyName
        ? "Couldn’t open this toy. Try a .toy file up to 64 MB."
        : /\.egg\.json$/i.test(fileName)
          ? "Couldn’t open this Oddballz profile. Try an Oddballz .ini or .egg.json creature save."
          : "Couldn’t open this file. Try a .pet, .baby, .ini, .egg.json or .toy file up to 16 MB (or .toy up to 64 MB).",
    });
    return;
  }

  const isBaby = safeDetect(isBabyzSaveBytes, bytes, fileName);
  const isOddball = !isBaby && safeDetect(isOddballzSaveBytes, bytes, fileName);
  const isToy = !isBaby && !isOddball && safeDetect(isPetzToyBytes, bytes, fileName);
  const game = isBaby ? "babyz" : isOddball ? "oddballz" : "petz";

  let appearance = null;
  if (!isBaby && !isOddball && !isToy) {
    if (/\.baby$/i.test(fileName)) {
      postMessage({ type: "petError", id, petId, message: "Couldn’t open this Babyz save. Try a valid .baby file." });
      return;
    }
    if (/\.(?:ini|egg\.json)$/i.test(fileName)) {
      postMessage({ type: "petError", id, petId, message: "Couldn’t open this Oddballz profile. Try an Oddballz .ini or .egg.json creature save." });
      return;
    }
    if (/\.toy$/i.test(fileName)) {
      postMessage({ type: "petError", id, petId, message: "Couldn’t open this toy. Try a valid Petz .toy file." });
      return;
    }
    try {
      appearance = gifAppearance(bytes);
    } catch {
      postMessage({
        type: "petError",
        id,
        petId,
        message: "Couldn’t open this pet. Try a .pet, .baby, .ini or .toy file from Petz, Oddballz, Babyz or Reframed.",
      });
      return;
    }
  }

  let loaded = false;
  petChainStepCaches.delete(petId);
  const onPreparing = message => {
    loaded = true;
    postMessage({ type: "petStatus", id, petId, message });
  };
  try {
    let session;
    if (isBaby) {
      session = await workspace.addUploadedBaby(
        petId,
        { bytes, fileName, clothesSlug: options?.clothesSlug ?? "", hexOptions: options ?? {} },
        () => onPreparing("Preparing baby…"),
      );
    } else if (isOddball) {
      session = await workspace.addUploadedCreature(
        petId,
        { bytes, fileName, hexOptions: options ?? {} },
        () => onPreparing("Preparing Oddballz creature…"),
      );
    } else if (isToy) {
      session = await workspace.addUploadedPetzToy(
        petId,
        { bytes, fileName, hexOptions: options ?? {} },
        () => onPreparing("Preparing toy…"),
      );
    } else {
      session = await workspace.addPet(
        petId,
        appearance,
        options ?? {},
        () => onPreparing("Preparing pet…"),
      );
    }
    postMessage(serializePetReady(id, petId, session));
  } catch (error) {
    postMessage({ type: "petError", id, petId, message: formatError(error, loaded, game) });
  }
}

async function handleAddCloth(id, { file, game = "petz" }) {
  try {
    if (!(file instanceof File) || !file.size || file.size > MAX_CLOTH_BYTES) {
      throw RangeError("Choose a .clo file no larger than 8 MB.");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const item = workspace.addCustomCloth(bytes, file.name, game);
    postMessage({ type: "customClothAdded", id, game: item.game ?? game, item });
  } catch (error) {
    postMessage({
      type: "customClothError",
      id,
      game,
      message: error?.message || "Couldn’t open this clothing file. Try a Petz or Babyz .clo file.",
    });
  }
}

async function handleAddConnectedToy(id, { files, file }) {
  const list = Array.isArray(files) ? files : (file ? [file] : []);
  const added = [];
  const errors = [];
  for (const entry of list) {
    if (!(entry instanceof File)) continue;
    try {
      if (!entry.size || entry.size > IMAGE_LIMITS.maxToyBytes) {
        throw RangeError("Choose a .toy file no larger than 64 MB.");
      }
      const bytes = new Uint8Array(await entry.arrayBuffer());
      const item = await workspace.addCustomConnectedToy(bytes, entry.name);
      added.push(item);
    } catch (error) {
      errors.push(error?.message || `Couldn’t open ${entry.name || "this .toy file"}.`);
    }
  }
  postMessage({
    type: "customConnectedToyAdded",
    id,
    added,
    errors,
    customToys: workspace.listCustomConnectedToys(),
  });
}

async function handleAddPalette(id, { file, bytes: rawBytes, fileName, source = "upload" }) {
  try {
    let bytes = rawBytes;
    let name = fileName;
    if (file instanceof File) {
      if (!file.size || file.size > PALETTE_FILE_LIMITS.fileBytes) {
        throw RangeError("Choose a .palette.json, .bmp, or .act palette file no larger than 8 MB.");
      }
      bytes = new Uint8Array(await file.arrayBuffer());
      name = file.name;
    }
    if (!(bytes instanceof Uint8Array) || !bytes.length) {
      throw RangeError("Choose a .palette.json, .bmp, or .act palette file.");
    }
    const item = workspace.addCustomPalette(bytes, name, { source });
    postMessage({
      type: "customPaletteAdded",
      id,
      item,
      palettes: workspace.listPalettes(),
      silent: source === "localFiles",
    });
  } catch (error) {
    if (source === "localFiles") return;
    const message = error instanceof PaletteFileError
      ? "Use a Reframed .palette.json file, an uncompressed 8-bit Windows BMP with all 256 colors, or a 256-color .act palette."
      : (error?.message || "Couldn’t open this palette file. Use a .palette.json, 256-color .bmp, or .act palette.");
    postMessage({ type: "customPaletteError", id, message });
  }
}

async function handleAddTextures(id, { files, entries, source = "upload", alsoRegisterPalettes = false }) {
  const added = [];
  const errors = [];
  let paletteChanged = false;
  if (Array.isArray(files)) {
    for (const file of files) {
      if (!(file instanceof File)) continue;
      try {
        if (!file.size || file.size > MAX_TEXTURE_BYTES) {
          throw new HexFileError(
            `Couldn’t read ${file.name}. Use an uncompressed 8-bit or 24-bit Windows BMP up to 1024 × 1024 pixels (max 4 MB).`,
          );
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        added.push(workspace.addCustomTexture(bytes, file.name, { source }));
        if (alsoRegisterPalettes) {
          try {
            workspace.addCustomPalette(bytes, file.name, { source });
            paletteChanged = true;
          } catch {}
        }
      } catch (error) {
        errors.push(error?.message || `Couldn’t read ${file.name}.`);
      }
    }
  }
  if (Array.isArray(entries)) {
    for (const row of entries) {
      if (!(row?.bytes instanceof Uint8Array) || !row.bytes.length) continue;
      try {
        added.push(workspace.addCustomTexture(row.bytes, row.fileName ?? "", { source }));
      } catch (error) {
        if (source !== "localFiles") {
          errors.push(error?.message || `Couldn’t read ${row.fileName ?? "texture"}.`);
        }
      }
    }
  }
  if (paletteChanged) {
    postMessage({
      type: "customPaletteAdded",
      id,
      item: null,
      palettes: workspace.listPalettes(),
      silent: true,
    });
  }
  postMessage({
    type: "customTexturesUpdated",
    id,
    added,
    errors,
    textures: workspace.listCustomTextures(),
    silent: source === "localFiles",
  });
}

self.onmessage = async ({ data }) => {
  const { type, id, petId } = data ?? {};
  try {
    if (type === "addPet") {
      const { port1, port2 } = new MessageChannel();
      port1.addEventListener("message", ({ data: payload }) => {
        port1.close();
        handleLoadPet(id, petId, payload ?? {});
      }, { once: true });
      port1.start();
      postMessage({ type: "petRequest", id, petId, port: port2 }, [port2]);
      return;
    }

    if (type === "addCustomCloth") {
      const { port1, port2 } = new MessageChannel();
      port1.addEventListener("message", ({ data: payload }) => {
        port1.close();
        handleAddCloth(id, payload ?? {});
      }, { once: true });
      port1.start();
      postMessage({ type: "clothRequest", id, port: port2 }, [port2]);
      return;
    }

    if (type === "addCustomConnectedToy") {
      const { port1, port2 } = new MessageChannel();
      port1.addEventListener("message", ({ data: payload }) => {
        port1.close();
        handleAddConnectedToy(id, payload ?? {});
      }, { once: true });
      port1.start();
      postMessage({ type: "connectedToyRequest", id, port: port2 }, [port2]);
      return;
    }

    if (type === "inspectConnectedToy") {
      const game = data.game ?? "petz";
      const toyId = data.toyId ?? "";
      try {
        const info = await workspace.inspectConnectedToy(game, toyId);
        postMessage({ type: "connectedToyInfo", id, game, toyId, info });
      } catch (error) {
        postMessage({
          type: "connectedToyInfoError",
          id,
          game,
          toyId,
          message: formatError(error, true, game),
        });
      }
      return;
    }

    if (type === "addCustomPalette") {
      if (data.bytes instanceof Uint8Array) {
        await handleAddPalette(id, {
          bytes: data.bytes,
          fileName: data.fileName ?? "",
          source: data.source ?? "localFiles",
        });
        return;
      }
      const { port1, port2 } = new MessageChannel();
      port1.addEventListener("message", ({ data: payload }) => {
        port1.close();
        handleAddPalette(id, payload ?? {});
      }, { once: true });
      port1.start();
      postMessage({ type: "paletteRequest", id, port: port2 }, [port2]);
      return;
    }

    if (type === "addCustomTextures") {
      if (Array.isArray(data.entries)) {
        await handleAddTextures(id, {
          entries: data.entries,
          source: data.source ?? "localFiles",
        });
        return;
      }
      const { port1, port2 } = new MessageChannel();
      port1.addEventListener("message", ({ data: payload }) => {
        port1.close();
        handleAddTextures(id, payload ?? {});
      }, { once: true });
      port1.start();
      postMessage({ type: "textureRequest", id, port: port2 }, [port2]);
      return;
    }

    if (type === "removeCustomTexture") {
      workspace.removeCustomTexture(data.stem ?? "", { source: data.source ?? "upload" });
      postMessage({
        type: "customTexturesUpdated",
        id,
        added: [],
        errors: [],
        textures: workspace.listCustomTextures(),
        silent: true,
      });
      return;
    }

    if (type === "clearCustomTextures") {
      workspace.clearCustomTextures({ source: data.source ?? "upload" });
      postMessage({
        type: "customTexturesUpdated",
        id,
        added: [],
        errors: [],
        textures: workspace.listCustomTextures(),
        silent: true,
      });
      return;
    }

    if (type === "loadCatalog") {
      const game = data.game ?? "petz";
      try {
        const catalog = await workspace.listCatalog(game);
        postMessage({ type: "catalogLoaded", id, game, catalog });
      } catch (error) {
        const label = gameDisplayName(game);
        const message = error?.missing
          ? `${label} assets aren’t installed on this server.`
          : `Couldn’t load the ${label} catalog. Check your connection and try again.`;
        postMessage({ type: "catalogError", id, game, missing: Boolean(error?.missing), message });
      }
      return;
    }

    if (type === "addCatalogActor") {
      petChainStepCaches.delete(petId);
      const spec = data.spec ?? {};
      let loaded = false;
      try {
        const session = await workspace.addCatalogActor(
          petId,
          spec,
          data.options ?? {},
          () => {
            loaded = true;
            postMessage({ type: "petStatus", id, petId, message: "Preparing scene item…" });
          },
        );
        postMessage(serializePetReady(id, petId, session));
      } catch (error) {
        postMessage({ type: "petError", id, petId, message: formatError(error, loaded, spec.game ?? "petz") });
      }
      return;
    }

    if (type === "setPetClothes") {
      const session = await workspace.setPetClothes(petId, data.clothesSlug ?? "");
      postMessage({
        type: "petClothesUpdated",
        id,
        petId,
        equippedClothes: session.equippedClothes ?? data.clothesSlug ?? "",
      });
      return;
    }

    if (type === "removePet") {
      petChainStepCaches.delete(petId);
      workspace.removePet(petId);
      return;
    }

    if (type === "standingLoops") {
      const pet = workspace.getPet(petId);
      if (!pet) return;
      postMessage({ type: "standingLoops", id, petId, clips: [...(pet.standingLoops?.() ?? [])] });
      return;
    }

    if (type === "renderPet") {
      const pet = workspace.getPet(petId);
      if (!pet) {
        postMessage({ type: "petRenderSkipped", id, petId });
        return;
      }

      if (Array.isArray(data.chainSteps)) {
        if (data.chainSteps.length > IMAGE_LIMITS.maxChainSteps) {
          throw Object.assign(
            RangeError(`A GIF chain supports up to ${IMAGE_LIMITS.maxChainSteps} steps per character.`),
            { code: "limits" },
          );
        }
        let stepCache = petChainStepCaches.get(petId);
        if (!stepCache) {
          stepCache = new Map();
          petChainStepCaches.set(petId, stepCache);
        }
        if (Array.isArray(data.keepStepIds)) {
          const keep = new Set(data.keepStepIds);
          for (const existingId of [...stepCache.keys()]) {
            if (!keep.has(existingId)) stepCache.delete(existingId);
          }
        }
        const otherPetsBytes = totalCachedSceneShotBytes(petId);
        const stepResults = [];
        const transfers = [];
        for (const stepReq of data.chainSteps) {
          const stepId = stepReq.stepId;
          const rendered = await pet.render({ ...(stepReq.options ?? {}), raw: true });
          const normalized = normalizeRenderedShots(rendered);
          let petBytes = normalized.shotBytes;
          for (const [cachedId, cachedEntry] of stepCache) {
            if (cachedId !== stepId) petBytes += cachedEntry.shotBytes ?? 0;
          }
          if (petBytes > IMAGE_LIMITS.maxPetChainShotBytes) {
            throw Object.assign(
              RangeError("This character’s GIF chain reached the frame-memory limit. Use Repeat or Hold, trim clip ranges, or remove a step."),
              { code: "limits" },
            );
          }
          if (otherPetsBytes + petBytes > IMAGE_LIMITS.maxSceneShotBytes) {
            throw Object.assign(
              RangeError("The scene reached the combined GIF chain memory limit across all tabs. Use Repeat or Hold, trim clips, or remove steps."),
              { code: "limits" },
            );
          }
          stepCache.set(stepId, normalized);
          try {
            pet.lastRender = normalized;
          } catch {}
          const shots = normalized.shots.map(shot => ({
            width: shot.width,
            height: shot.height,
            rgba: shot.rgba instanceof Uint8ClampedArray ? shot.rgba.slice() : new Uint8ClampedArray(shot.rgba),
            origin: shot.origin ?? { x: 0, y: 0 },
            shadow: shot.shadow ?? null,
          }));
          for (const shot of shots) transfers.push(shot.rgba.buffer);
          stepResults.push({
            stepId,
            bounds: normalized.bounds,
            width: normalized.width,
            height: normalized.height,
            frameCount: normalized.frameCount,
            cycles: rendered.cycles ?? 1,
            truncated: Boolean(rendered.truncated),
            notices: rendered.notices ?? pet.notices ?? [],
            shots,
          });
        }
        postMessage({
          type: "petChainRendered",
          id,
          petId,
          textureNames: [...(pet.textureNames ?? [])],
          missingTextures: [...(pet.missingTextures ?? [])],
          textureDetails: [...(pet.textureDetails ?? [])],
          stepResults,
        }, transfers);
        return;
      }

      const rendered = await pet.render({ ...(data.options ?? {}), raw: true });
      const normalized = normalizeRenderedShots(rendered);
      try {
        pet.lastRender = normalized;
      } catch {}
      const shots = normalized.shots.map(shot => ({
        width: shot.width,
        height: shot.height,
        rgba: shot.rgba instanceof Uint8ClampedArray ? shot.rgba.slice() : new Uint8ClampedArray(shot.rgba),
        origin: shot.origin ?? { x: 0, y: 0 },
        shadow: shot.shadow ?? null,
      }));
      const transfers = shots.map(shot => shot.rgba.buffer);
      postMessage({
        type: "petRendered",
        id,
        petId,
        bounds: normalized.bounds,
        width: normalized.width,
        height: normalized.height,
        frameCount: normalized.frameCount,
        cycles: rendered.cycles ?? 1,
        truncated: Boolean(rendered.truncated),
        notices: rendered.notices ?? pet.notices ?? [],
        textureNames: [...(pet.textureNames ?? [])],
        missingTextures: [...(pet.missingTextures ?? [])],
        textureDetails: [...(pet.textureDetails ?? [])],
        shots,
      }, transfers);
      return;
    }

    if (type === "loadClothesCatalog") {
      const game = data.game ?? "petz";
      const items = await workspace.loadClothesCatalog(game);
      postMessage({ type: "clothesCatalog", id, game, items });
      return;
    }

    if (type === "loadWallpapers") {
      const list = await workspace.loadWallpapers();
      const copies = list.map(item => ({
        name: item.name,
        width: item.width,
        height: item.height,
        rgba: item.rgba.slice(),
      }));
      postMessage({ type: "wallpapers", id, wallpapers: copies }, copies.map(item => item.rgba.buffer));
      return;
    }

    if (type === "loadPlayscene") {
      const scene = await workspace.loadPlayscene(
        data.set,
        data.sceneId,
        data.variant ?? "day",
        data.fixture ?? "band",
      );
      const copy = scene.rgba instanceof Uint8ClampedArray ? scene.rgba.slice() : new Uint8ClampedArray(scene.rgba);
      const fgCopy = scene.foregroundRgba
        ? (scene.foregroundRgba instanceof Uint8ClampedArray ? scene.foregroundRgba.slice() : new Uint8ClampedArray(scene.foregroundRgba))
        : null;
      const transfers = fgCopy ? [copy.buffer, fgCopy.buffer] : [copy.buffer];
      postMessage({
        type: "playscene",
        id,
        key: scene.key,
        width: scene.width,
        height: scene.height,
        rgba: copy,
        foregroundRgba: fgCopy,
      }, transfers);
      return;
    }

    if (type === "encodeGif") {
      const options = data.options ?? {};
      const { width, height, delay, scale, transparent } = options;
      const safeScale = Math.max(1, Math.min(4, Math.trunc(scale ?? 1)));
      const numDelay = Number(delay);
      const safeDelay = Math.max(
        IMAGE_LIMITS.minDelay,
        Math.min(IMAGE_LIMITS.maxDelay, Number.isFinite(numDelay) ? numDelay : IMAGE_LIMITS.defaultDelay),
      );
      const outW = width * safeScale;
      const outH = height * safeScale;
      if (outW > IMAGE_LIMITS.maxScaledSide || outH > IMAGE_LIMITS.maxScaledSide) {
        throw Object.assign(
          RangeError(`Choose a smaller scale. At ${safeScale}×, this GIF would exceed ${IMAGE_LIMITS.maxScaledSide} pixels on a side.`),
          { code: "limits" },
        );
      }
      if (outW * outH > IMAGE_LIMITS.maxOutputPixels) {
        const maxMp = Math.round(IMAGE_LIMITS.maxOutputPixels / 1_048_576);
        throw Object.assign(
          RangeError(`Choose a smaller scale. At ${safeScale}×, this GIF would exceed ${maxMp} MP.`),
          { code: "limits" },
        );
      }

      const frameCount = Math.max(1, Math.min(IMAGE_LIMITS.maxChainFrames, Math.trunc(options.frameCount ?? 1)));
      if (outW * outH * frameCount > IMAGE_LIMITS.maxGifTotalPixels) {
        const maxAllowedFrames = Math.max(1, Math.floor(IMAGE_LIMITS.maxGifTotalPixels / (outW * outH)));
        throw Object.assign(
          RangeError(`At ${outW} × ${outH} px, GIF chains support up to ${maxAllowedFrames} frames (currently ${frameCount}). Shorten steps or choose a smaller scale.`),
          { code: "limits" },
        );
      }

      let encoded;
      if (Array.isArray(options.frames)) {
        encoded = encodeAnimatedGif({
          width,
          height,
          frames: options.frames,
          delay: safeDelay,
          loop: 0,
          scale: safeScale,
          transparent: Boolean(transparent),
          provenance: options.provenance ?? null,
        });
      } else {
        const layers = [];
        for (const spec of options.layers ?? []) {
          const pet = workspace.getPet(spec.id);
          if (!pet) continue;
          const stepCache = petChainStepCaches.get(spec.id);
          let shots = null;
          let bounds = null;

          if (Array.isArray(spec.chainFrames) && spec.chainFrames.length && stepCache?.size) {
            const assembled = [];
            const seen = new Set();
            let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
            for (const pair of spec.chainFrames) {
              if (!Array.isArray(pair) || pair.length < 2) continue;
              const stepRender = stepCache.get(pair[0]);
              const shot = stepRender?.shots?.[pair[1]];
              if (!shot) continue;
              assembled.push(shot);
              if (!seen.has(shot)) {
                seen.add(shot);
                const ox = shot.origin?.x ?? 0;
                const oy = shot.origin?.y ?? 0;
                left = Math.min(left, ox);
                top = Math.min(top, oy);
                right = Math.max(right, ox + shot.width);
                bottom = Math.max(bottom, oy + shot.height);
              }
            }
            if (assembled.length) {
              shots = assembled;
              bounds = Number.isFinite(left) ? { left, top, right, bottom } : { left: 0, top: 0, right: 1, bottom: 1 };
            }
          }

          if (!shots) {
            if (!pet.lastRender?.shots?.length) continue;
            const baseShots = pet.lastRender.shots;
            shots = baseShots;
            bounds = pet.lastRender.bounds;
            if (Array.isArray(spec.keptFrameIndices) && spec.keptFrameIndices.length) {
              const filtered = spec.keptFrameIndices
                .filter(idx => Number.isInteger(idx) && idx >= 0 && idx < baseShots.length)
                .map(idx => baseShots[idx]);
              if (filtered.length) {
                shots = filtered;
                let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
                for (const shot of shots) {
                  const ox = shot.origin?.x ?? 0;
                  const oy = shot.origin?.y ?? 0;
                  left = Math.min(left, ox);
                  top = Math.min(top, oy);
                  right = Math.max(right, ox + shot.width);
                  bottom = Math.max(bottom, oy + shot.height);
                }
                if (Number.isFinite(left)) bounds = { left, top, right, bottom };
              }
            }
          }

          layers.push({
            id: spec.id,
            shots,
            bounds,
            x: spec.x,
            y: spec.y,
            scale: spec.scale,
            scaleX: spec.scaleX,
            scaleY: spec.scaleY,
            rotation: spec.rotation ?? 0,
            flipX: Boolean(spec.flipX),
            framePlacements: Array.isArray(spec.framePlacements) ? spec.framePlacements : null,
            frameOffset: spec.frameOffset ?? 0,
            paused: Boolean(spec.paused),
            endMode: spec.endMode || "loop",
            startDelay: spec.startDelay ?? 0,
          });
        }
        if (!layers.length) throw Error("Add at least one character or toy before downloading a GIF.");
        const background = options.background ?? "transparent";
        const wallpaper = background === "tile" ? workspace.getWallpaper(options.wallpaperName) : null;
        let bgImage = null;
        if (background === "playscene") {
          bgImage = workspace.getPlayscene(options.playsceneKey);
          if (!bgImage) {
            bgImage = await workspace.loadPlayscene(
              options.playsceneSet,
              options.playsceneId,
              options.playsceneVariant ?? "day",
              options.playsceneFixture ?? "band",
            );
          }
        } else if (background === "image" && options.bgImage?.rgba) {
          bgImage = options.bgImage;
        }
        const bgForeground = bgImage?.foregroundRgba
          ? { width: bgImage.width, height: bgImage.height, rgba: bgImage.foregroundRgba }
          : null;
        encoded = encodeAnimatedGif({
          width,
          height,
          frameCount,
          renderFrame: (index, out) => {
            compositeSceneFrame({
              width,
              height,
              originX: options.originX ?? 0,
              originY: options.originY ?? 0,
              background,
              color: options.color ?? "#d3e7ff",
              wallpaper,
              bgImage,
              bgForeground,
              layers,
              frameIndex: index,
              shadow: Boolean(options.shadow),
              shadowMode: options.shadowMode ?? (transparent ? "stipple" : "blend"),
              outputScale: 1,
              out,
            });
          },
          delay: safeDelay,
          loop: 0,
          scale: safeScale,
          transparent: Boolean(transparent),
          provenance: options.provenance ?? null,
        });
      }

      postMessage({
        type: "encoded",
        id,
        width: encoded.width,
        height: encoded.height,
        colors: encoded.colors,
        quantized: encoded.quantized,
        bytes: encoded.bytes,
      }, [encoded.bytes.buffer]);
    }
  } catch (error) {
    if (type === "loadWallpapers") {
      postMessage({ type: "wallpapersError", id, message: "Couldn’t load the wallpapers. Choose another background or try again." });
    } else if (type === "loadPlayscene") {
      const message = error?.missing
        ? `${gameDisplayName(data?.set)} room assets aren’t installed on this server.`
        : "Couldn’t load that playscene. Choose another room or try again.";
      postMessage({ type: "playsceneError", id, message });
    } else if (type === "loadClothesCatalog") {
      postMessage({ type: "clothesCatalogError", id, game: data?.game ?? "petz", message: "Couldn’t load the clothing catalog. Try again." });
    } else {
      const activeGame = workspace.getPet(petId)?.game ?? "petz";
      postMessage({ type: "renderError", id, petId, message: formatError(error, true, activeGame) });
    }
  }
};
