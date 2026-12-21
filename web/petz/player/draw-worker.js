import { playerAppearance, renderPlayer } from "./render.js";

self.onmessage = async ({ data: file }) => {
  let appearance;
  try {
    appearance = playerAppearance(new Uint8Array(await file.arrayBuffer()));
  } catch {
    postMessage({ error: "Couldn’t read this save. Choose an intact Reframed, Petz 4 or Petz 5 .pet file." });
    return;
  }
  try {
    const media = await renderPlayer(appearance, action => postMessage({ action }));
    postMessage({ media });
  } catch (error) {
    postMessage({ error: error.name === "PetEditorRefusal" ? "This pet’s appearance couldn’t be drawn. " + error.message :
      "Couldn’t build the player. Check your connection and try choosing the file again." });
  }
};
