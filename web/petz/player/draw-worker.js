import { playerAppearance, renderPlayer } from "./render.js";
import { HexFileError } from "./hex.js";

self.onmessage = async ({ data: { file, options } }) => {
  let appearance;
  try {
    appearance = playerAppearance(new Uint8Array(await file.arrayBuffer()));
  } catch {
    postMessage({ error: "Couldn’t read this save. Choose an intact Reframed, Petz 4 or Petz 5 .pet file." });
    return;
  }
  let drawing = false;
  try {
    const media = await renderPlayer(appearance, options, action => {
      drawing = true;
      postMessage({ action });
    });
    postMessage({ media });
  } catch (error) {
    postMessage({ error: error instanceof HexFileError ? error.message :
      error.code === "model.textureFields" ? "Each texture needs a BMP name and mode. Optional width and height must be between 1 and 1024." :
      error.name === "PetEditorRefusal" ? "This pet’s appearance couldn’t be drawn. " + error.message :
      drawing ? "Couldn’t draw this pet. Check its markings and the selected hex files." :
      "Couldn’t build the player. Check your connection and try choosing the file again." });
  }
};
