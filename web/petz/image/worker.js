// Dedicated Web Worker per pet in Petz Image Maker (web/petz/image).
// Accepts the local .pet and Hex files once over a private MessageChannel port,
// keeps the loaded species animations in worker memory for instant clip switching,
// renders raw transparent per-frame shots for live multi-pet compositing, and
// encodes animated GIFs off-thread on request.

import { PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { HexFileError } from "../player/hex.js";
import { encodeAnimatedGif } from "../../shared/animated-gif.js";
import { IMAGE_LIMITS } from "./presets.js";
import { createGifSession, gifAppearance } from "./render.js";

let session = null;

function formatError(error, loaded) {
  if (error instanceof HexFileError) return error.message;
  if (error?.code === "model.textureFields") {
    return "Check [Texture List]. Each entry needs a BMP name and mode. If you set a width or height, use 1 to 1024.";
  }
  if (error?.name === "PetEditorRefusal" || error?.code === "limits") return error.message;
  if (loaded) return "Couldn’t draw this pet. Check its markings and hex files.";
  return "Couldn’t load Petz Image Maker. Check your connection and try again.";
}

async function handleInit({ file, options }) {
  let appearance;
  try {
    if (!(file instanceof File) || !file.size || file.size > PET_INSPECTION_MAX_BYTES) throw new TypeError();
    appearance = gifAppearance(new Uint8Array(await file.arrayBuffer()));
  } catch {
    postMessage({ type: "error", message: "Couldn’t open this pet. Try a .pet file from Petz 4, Petz 5 or Reframed." });
    return;
  }
  let loaded = false;
  try {
    session = await createGifSession(appearance, options ?? {}, () => {
      loaded = true;
      postMessage({ type: "status", message: "Preparing pet…" });
    });
    postMessage({
      type: "ready",
      species: session.species,
      breedName: session.breedName,
      headShot: session.headShot,
      presets: session.presets,
      clips: session.clips,
      notices: session.notices,
    });
  } catch (error) {
    postMessage({ type: "error", message: formatError(error, loaded) });
  }
}

self.onmessage = async ({ data }) => {
  const { type, id, options } = data ?? {};
  try {
    if (type === "encodeGif") {
      const { width, height, frames, delay, scale, transparent } = options ?? {};
      const safeScale = Math.max(1, Math.min(4, Math.trunc(scale ?? 1)));
      const safeDelay = Math.max(IMAGE_LIMITS.minDelay, Math.min(IMAGE_LIMITS.maxDelay, Math.trunc(delay ?? IMAGE_LIMITS.defaultDelay)));
      if (width * safeScale > IMAGE_LIMITS.maxScaledSide || height * safeScale > IMAGE_LIMITS.maxScaledSide) {
        throw Object.assign(
          RangeError(`Choose a smaller scale. At ${safeScale}×, this GIF would exceed ${IMAGE_LIMITS.maxScaledSide} pixels on a side.`),
          { code: "limits" },
        );
      }
      const encoded = encodeAnimatedGif({
        width,
        height,
        frames,
        delay: safeDelay,
        loop: 0,
        scale: safeScale,
        transparent: Boolean(transparent),
      });
      postMessage({
        type: "encoded",
        id,
        width: encoded.width,
        height: encoded.height,
        colors: encoded.colors,
        quantized: encoded.quantized,
        bytes: encoded.bytes,
      }, [encoded.bytes.buffer]);
      return;
    }
    if (!session) return;
    if (type === "standingLoops") {
      postMessage({ type: "standingLoops", id, clips: [...session.standingLoops()] });
      return;
    }
    if (type === "render") {
      const rendered = await session.render({ ...(options ?? {}), raw: true });
      const shots = rendered.shots.map(shot => ({
        width: shot.width,
        height: shot.height,
        rgba: shot.rgba.slice(),
        origin: shot.origin,
        shadow: shot.shadow,
      }));
      const transfers = shots.map(shot => shot.rgba.buffer);
      postMessage({
        type: "rendered",
        id,
        bounds: rendered.bounds,
        width: rendered.width,
        height: rendered.height,
        frameCount: rendered.frameCount,
        cycles: rendered.cycles,
        truncated: rendered.truncated,
        notices: rendered.notices,
        shots,
      }, transfers);
    }
  } catch (error) {
    postMessage({ type: "renderError", id, message: formatError(error, true) });
  }
};

// Accept the local pet and hex files once on a private channel before handling commands.
const { port1, port2 } = new MessageChannel();
port1.addEventListener("message", ({ data }) => {
  port1.close();
  handleInit(data ?? {});
}, { once: true });
port1.start();
postMessage({ type: "request", port: port2 }, [port2]);
