// Dedicated Web Worker per file selection for Petz GIF Maker (web/petz/gif).
// Accepts the local .pet and Hex files once over a private MessageChannel port,
// keeps the loaded species animations in worker memory for instant clip switching,
// renders unit-scale RGBA frames for live preview, and encodes animated GIFs off-thread.

import { PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { HexFileError } from "../player/hex.js";
import { encodeAnimatedGif } from "../../shared/animated-gif.js";
import { GIF_LIMITS } from "./presets.js";
import { createGifSession, gifAppearance } from "./render.js";

let session = null;
let lastRender = null;

function formatError(error, loaded) {
  if (error instanceof HexFileError) return error.message;
  if (error?.code === "model.textureFields") {
    return "Check [Texture List]. Each entry needs a BMP name and mode. If you set a width or height, use 1 to 1024.";
  }
  if (error?.name === "PetEditorRefusal" || error?.code === "limits") return error.message;
  if (loaded) return "Couldn’t draw this pet. Check its markings and hex files.";
  return "Couldn’t load Petz GIF Maker. Check your connection and try again.";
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
  if (!session) return;
  const { type, id, options } = data ?? {};
  try {
    if (type === "standingLoops") {
      postMessage({ type: "standingLoops", id, clips: [...session.standingLoops()] });
      return;
    }
    if (type === "render") {
      const rendered = await session.render(options ?? {});
      lastRender = rendered;
      // Copy frame buffers when transferring so the worker keeps them ready for immediate GIF encoding.
      const copies = rendered.frames.map(frame => frame.slice());
      const transfers = copies.map(frame => frame.buffer);
      postMessage({
        type: "rendered",
        id,
        width: rendered.width,
        height: rendered.height,
        frameCount: rendered.frameCount,
        cycles: rendered.cycles,
        truncated: rendered.truncated,
        transparent: rendered.transparent,
        notices: rendered.notices,
        frames: copies,
      }, transfers);
      return;
    }
    if (type === "encode") {
      const rendered = lastRender ?? await session.render(options ?? {});
      const scale = Math.max(1, Math.min(4, Math.trunc(options?.scale ?? 2)));
      const delay = Math.max(GIF_LIMITS.minDelay, Math.min(GIF_LIMITS.maxDelay, Math.trunc(options?.delay ?? GIF_LIMITS.defaultDelay)));
      if (rendered.width * scale > GIF_LIMITS.maxScaledSide || rendered.height * scale > GIF_LIMITS.maxScaledSide) {
        throw Object.assign(
          RangeError(`Choose a smaller scale. At ${scale}×, this GIF would exceed ${GIF_LIMITS.maxScaledSide} pixels on a side.`),
          { code: "limits" },
        );
      }
      const encoded = encodeAnimatedGif({
        width: rendered.width,
        height: rendered.height,
        frames: rendered.frames,
        delay,
        loop: 0,
        scale,
        transparent: rendered.transparent,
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
