import { createBrowserPictureKeeper } from "../../shared/browser-picture-keep.js";
import { openNativeApplicationBundle } from "../native-application-loader.js";
import { indexedBitmap } from "../editor/preview-model.js";
import { base64Bytes } from "./frame.js";

async function tile(canvas, bytes) {
  const { width, height, indices, colors } = indexedBitmap(bytes);
  const palette = colors.map(color => {
    const rgb = parseInt(color.slice(1), 16);
    return [rgb >> 16, rgb >> 8 & 255, rgb & 255, 255];
  });
  const image = new ImageData(width, height);
  for (let i = 0; i < indices.length; i++) image.data.set(palette[indices[i]], i * 4);
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").putImageData(image, 0, 0);
  return new FileReaderSync().readAsDataURL(await canvas.convertToBlob());
}

async function playerWallpapers() {
  const pictureKeeper = createBrowserPictureKeeper({ slots: 1 });
  try {
    const bundle = await openNativeApplicationBundle({ pictureKeeper, cacheStorage: null });
    const rows = bundle.payload({ partial: true }).files.filter(row => /\/Wallpaper\/[^/]+\.bmp$/i.test(row.path));
    const files = new Set(rows.filter(row => row.encoded.$nativeBytes).map(row => row.encoded.$nativeBytes[0]));
    await bundle.loadModules(files);
    bundle.attach(rows);
    const canvas = new OffscreenCanvas(1, 1), wallpapers = [];
    for (const { path, encoded } of rows) {
      const name = path.split("/").pop().slice(0, -4);
      const bytes = typeof encoded === "string" ? base64Bytes(encoded) : encoded;
      wallpapers.push({ name, image: await tile(canvas, bytes) });
    }
    // General Options lists Logo after the alphabetized Playpen wallpapers.
    return wallpapers.sort((a, b) => (a.name === "Logo") - (b.name === "Logo") || a.name.localeCompare(b.name, "en"));
  } finally {
    pictureKeeper.close();
  }
}

playerWallpapers().then(rows => postMessage(rows), () => postMessage([]));
