import { playerAppearance, renderPlayer } from "./render.js";
import { HexFileError } from "./hex.js";

self.onmessage = async ({ data: { file, options } }) => {
  let appearance;
  try {
    appearance = playerAppearance(new Uint8Array(await file.arrayBuffer()));
  } catch {
    postMessage({ error: "Couldn’t open this pet. Try a .pet file from Petz 4, Petz 5 or Reframed." });
    return;
  }
  let drawing = false;
  try {
    const media = await renderPlayer(appearance, options, () => {
      drawing = true;
      postMessage({ drawing });
    });
    postMessage({ media });
  } catch (error) {
    postMessage({ error: error instanceof HexFileError ? error.message :
      error.code === "model.textureFields" ? "Check [Texture List]. Each entry needs a BMP name and mode. If you set a width or height, use 1 to 1024." :
      error.name === "PetEditorRefusal" ? error.message :
      drawing ? "Couldn’t draw this pet. Check its markings and hex files." :
      "Couldn’t load Petz Player. Check your connection and try again." });
  }
};
