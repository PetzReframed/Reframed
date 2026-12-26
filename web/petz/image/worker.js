import { PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { HexFileError } from "../player/hex.js";
import { encodeAnimatedGif } from "../../shared/animated-gif.js";
import { IMAGE_LIMITS } from "./presets.js";
import { createImageWorkspace, gifAppearance } from "./render.js";
import { compositeSceneFrame } from "./scene.js";

const workspace = createImageWorkspace();
const MAX_CLOTH_BYTES = 8 * 1024 * 1024;

function formatError(error, loaded) {
  if (error instanceof HexFileError) return error.message;
  if (error?.code === "model.textureFields") {
    return "Check [Texture List]. Each entry needs a BMP name and mode. If you set a width or height, use 1 to 1024.";
  }
  if (error?.name === "PetEditorRefusal" || error?.code === "limits") return error.message;
  if (loaded) return "Couldn’t draw this pet. Check its markings and hex files.";
  return "Couldn’t load Petz Image Maker. Check your connection and try again.";
}

async function handleLoadPet(id, petId, { file, options }) {
  let appearance;
  try {
    if (!(file instanceof File) || !file.size || file.size > PET_INSPECTION_MAX_BYTES) throw new TypeError();
    appearance = gifAppearance(new Uint8Array(await file.arrayBuffer()));
  } catch {
    postMessage({
      type: "petError",
      id,
      petId,
      message: "Couldn’t open this pet. Try a .pet file from Petz 4, Petz 5 or Reframed.",
    });
    return;
  }
  let loaded = false;
  try {
    const session = await workspace.addPet(petId, appearance, options ?? {}, () => {
      loaded = true;
      postMessage({ type: "petStatus", id, petId, message: "Preparing pet…" });
    });
    postMessage({
      type: "petReady",
      id,
      petId,
      name: session.name,
      species: session.species,
      breedName: session.breedName,
      headShot: session.headShot,
      presets: session.presets,
      clips: session.clips,
      notices: session.notices,
    });
  } catch (error) {
    postMessage({ type: "petError", id, petId, message: formatError(error, loaded) });
  }
}

async function handleAddCloth(id, { file }) {
  try {
    if (!(file instanceof File) || !file.size || file.size > MAX_CLOTH_BYTES) {
      throw RangeError("Choose a .clo file no larger than 8 MB.");
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const item = workspace.addCustomCloth(bytes, file.name);
    postMessage({ type: "customClothAdded", id, item });
  } catch (error) {
    postMessage({
      type: "customClothError",
      id,
      message: error?.message || "Couldn’t open this clothing file. Try a Petz .clo file.",
    });
  }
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

    if (type === "removePet") {
      workspace.removePet(petId);
      return;
    }

    if (type === "standingLoops") {
      const pet = workspace.getPet(petId);
      if (!pet) return;
      postMessage({ type: "standingLoops", id, petId, clips: [...pet.standingLoops()] });
      return;
    }

    if (type === "renderPet") {
      const pet = workspace.getPet(petId);
      if (!pet) {
        postMessage({ type: "petRenderSkipped", id, petId });
        return;
      }
      const rendered = await pet.render({ ...(data.options ?? {}), raw: true });
      const shots = rendered.shots.map(shot => ({
        width: shot.width,
        height: shot.height,
        rgba: shot.rgba.slice(),
        origin: shot.origin,
        shadow: shot.shadow,
      }));
      const transfers = shots.map(shot => shot.rgba.buffer);
      postMessage({
        type: "petRendered",
        id,
        petId,
        bounds: rendered.bounds,
        width: rendered.width,
        height: rendered.height,
        frameCount: rendered.frameCount,
        cycles: rendered.cycles,
        truncated: rendered.truncated,
        notices: rendered.notices,
        shots,
      }, transfers);
      return;
    }

    if (type === "loadClothesCatalog") {
      const items = await workspace.loadClothesCatalog();
      postMessage({ type: "clothesCatalog", id, items });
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
      const copy = scene.rgba.slice();
      const fgCopy = scene.foregroundRgba ? scene.foregroundRgba.slice() : null;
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
      const safeDelay = Math.max(IMAGE_LIMITS.minDelay, Math.min(IMAGE_LIMITS.maxDelay, Math.trunc(delay ?? IMAGE_LIMITS.defaultDelay)));
      if (width * safeScale > IMAGE_LIMITS.maxScaledSide || height * safeScale > IMAGE_LIMITS.maxScaledSide) {
        throw Object.assign(
          RangeError(`Choose a smaller scale. At ${safeScale}×, this GIF would exceed ${IMAGE_LIMITS.maxScaledSide} pixels on a side.`),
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
          if (!pet?.lastRender?.shots?.length) continue;
          layers.push({
            id: spec.id,
            shots: pet.lastRender.shots,
            bounds: pet.lastRender.bounds,
            x: spec.x,
            y: spec.y,
            scale: spec.scale,
            frameOffset: spec.frameOffset ?? 0,
            paused: Boolean(spec.paused),
          });
        }
        if (!layers.length) throw Error("Add at least one pet before downloading a GIF.");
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
        const frameCount = Math.max(1, Math.trunc(options.frameCount ?? 1));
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
      postMessage({ type: "playsceneError", id, message: "Couldn’t load that playscene. Choose another room or try again." });
    } else if (type === "loadClothesCatalog") {
      postMessage({ type: "clothesCatalogError", id, message: "Couldn’t load the clothing catalog. Try again." });
    } else {
      postMessage({ type: "renderError", id, petId, message: formatError(error, true) });
    }
  }
};
