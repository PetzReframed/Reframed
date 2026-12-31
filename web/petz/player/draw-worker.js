import { playerAppearance, renderPlayer } from "./render.js";
import { HexFileError } from "./hex.js";
import { PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { compileReframedPetToBinary, isReframedPetSaveBytes } from "../reframed-pet-save.js";

// Each preview owns one worker. Accept its files once, only on the port
// returned to the generator, before starting any asynchronous reads.
const { port1, port2 } = new MessageChannel();
port1.addEventListener("message", async ({ data }) => {
  port1.close();
  const { file, options } = data ?? {};
  let appearance;
  try {
    if (!(file instanceof File) || !file.size || file.size > PET_INSPECTION_MAX_BYTES) throw new TypeError();
    let bytes = new Uint8Array(await file.arrayBuffer());
    if (isReframedPetSaveBytes(bytes)) bytes = compileReframedPetToBinary(bytes, { target: "petz5" });
    appearance = playerAppearance(bytes);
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
}, { once: true });
port1.start();
postMessage({ request: port2 }, [port2]);
