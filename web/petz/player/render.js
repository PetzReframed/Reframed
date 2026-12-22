import { inspectPetAppearance } from "../pet-save.js";
import { openNativeApplicationBundle } from "../native-application-loader.js";
import { createBrowserPictureKeeper } from "../../shared/browser-picture-keep.js";
import { nativeBunnyLooksPacket } from "../native-bunny-looks.js";
import { createPreviewModels } from "../editor/preview-model.js";
import { playerDefinitions } from "./saved-colors.js";
import { playerHex, HexFileError } from "./hex.js";
import { prepareBodyModel } from "../texture-body.js";
import { visibleModel } from "./appearance.js";
import { playerProgram } from "./modules.js";
import { scan } from "../browser-item-sprites.js";
import { milkImage } from "./milk.js";
import { toySoundRows, toySounds } from "./toy-sounds.js";

// State 6's actions 37–40 use distinct small and large stepping turns.
const actions = {
  cat: { idle: 0, walk: 384, turn37: 230, turn38: 231, turn39: 232, turn40: 233,
    rest: 91, pet: 191, play: 442, drink: 312, nurse: 315, pull: 316, carry: 243 },
  dog: { idle: 0, walk: 390, turn37: 280, turn38: 281, turn39: 282, turn40: 283,
    rest: 427, pet: 61, play: 377, fetch: 246, give: 146, drink: 338, pull: 339, carry: 294 },
};
const balls = [["Rubber Star Ball", "BALL_S1"], ["Yarn Ball", "BALL_Y1"]];

export function playerAppearance(bytes) {
  const pet = inspectPetAppearance(bytes, { needs: "report", allowPetz4: true, savedColors: true });
  const need = name => Math.max(0, Math.min(100, pet.biorhythms.find(row => row.name === name).value));
  return { species: pet.species, breedName: pet.breedName, age: need("Age"), fatness: need("Fatness"),
    ...playerDefinitions(pet) };
}

async function picture(canvas) {
  return new FileReaderSync().readAsDataURL(await canvas.convertToBlob());
}

// Fast and reverse strips reuse the slow strip's artwork. Store each
// distinct frame once and preserve the game's playback order by index.
function ballSheet(bytes, palette) {
  const groups = scan(bytes, () => true), frames = [], ids = new Map(), strips = {};
  for (const { sequence, frames: strip } of groups) {
    strips[sequence] = strip.map(frame => {
      const key = String.fromCharCode(...frame.runs);
      if (!ids.has(key)) ids.set(key, frames.push(frame) - 1);
      return ids.get(key);
    });
  }
  const size = frames[0].width, columns = 8;
  const sheet = new OffscreenCanvas(columns * size, Math.ceil(frames.length / columns) * size);
  const ctx = sheet.getContext("2d"), image = new ImageData(size, size);
  frames.forEach(({ data }, index) => {
    for (let i = 0; i < size * size; i++) {
      const start = 54 + 4 * data[i * 2];
      image.data.set([palette[start + 2], palette[start + 1], palette[start], data[i * 2 + 1]], i * 4);
    }
    ctx.putImageData(image, index % columns * size, Math.floor(index / columns) * size);
  });
  return { sheet, size, strips };
}

// Resolve only names in the game manifest. Nothing from the save is used
// as a request URL, query, body or cache key.
async function resources({ species, breedName }, { names, pictures, custom }, pictureKeeper) {
  const kind = species.toUpperCase();
  const wanted = new Set(["BHD:" + kind, "LNZ:" + kind + "MASTER",
    ...Object.values(actions[species]).map(clip => "BDT:" + kind + clip)]);
  const bundle = await openNativeApplicationBundle({ pictureKeeper, cacheStorage: null });
  const payload = bundle.payload({ partial: true });
  const breeds = payload.breeds.filter(packet => packet.species === species);
  const matches = name => breeds.find(packet =>
    packet.modules[0].container.split("/").pop().split(".")[0].toLowerCase() === name.toLowerCase());
  const own = matches(custom?.parent ?? breedName);
  const packet = nativeBunnyLooksPacket(own ?? matches(species === "cat" ? "Calico" : "Scottie"), payload.bunnyLooks);
  const sprites = balls.map(([toy, key]) => payload.adoptionToys.modules
    .find(module => module.container === "Toyz/" + toy + ".toy").resources
    .find(row => row.type === "SPR" && row.name === key));
  const shared = payload.adoptionToys.modules.find(module => module.container === "Petz 5 Rez.dll");
  const milk = ["LNZ:MILK", "BHD:MILK", "BDT:MILK0"].map(key =>
    shared.resources.find(row => row.type + ":" + row.name === key));
  const sounds = toySoundRows(payload);
  const palette = payload.palette.resources.find(row => row.name === "PALETTE");
  const library = packet.modules[1].resources.filter(row => wanted.has(row.type + ":" + row.name.toUpperCase()));
  // Each stock packet lists only the shared textures its breed needs. A hex
  // can also reference other entries in those same species and game libraries.
  const stock = new Map();
  for (const [index, module] of packet.modules.entries()) {
    if (!index && custom) continue;
    const sources = index ? [module, ...payload.breeds.map(other => other.modules[index])
      .filter(other => other.container === module.container)] : [module];
    for (const source of sources) for (const row of source.resources) {
      if (row.type !== "BMP") continue;
      const name = row.name.toUpperCase();
      if (names.has(name) && !pictures.has(name) && !stock.has(name)) stock.set(name, row);
    }
  }
  const rows = [...sprites, ...milk, ...sounds.flatMap(groups => Object.values(groups).flat()),
    palette, ...library, ...stock.values()];
  if (!custom) rows.push(packet.breedModule);
  // Keep just the selected references. The loader can then skip making copies of
  // every other toy, sound and animation when rebuilding these same byte files.
  const selected = new Set(rows);
  function discard(value) {
    if (!value || typeof value !== "object" || selected.has(value) || ArrayBuffer.isView(value)) return;
    if (value.encoded?.$nativeBytes) bundle.discard(value);
    else for (const child of Object.values(value)) discard(child);
  }
  discard(payload);
  // Small resources such as MILK0 are inline in the manifest.
  const files = new Set(rows.filter(row => row.encoded.$nativeBytes).map(row => row.encoded.$nativeBytes[0]));
  for (const file of files) await bundle.loadModules([file]);
  bundle.attach(rows);
  for (const row of rows) {
    if (typeof row.encoded === "string") row.encoded = Uint8Array.from(atob(row.encoded), c => c.charCodeAt(0));
  }
  const images = sprites.map(row => ballSheet(row.encoded, palette.encoded));
  images[1].colors = [80, 89].map(index => {
    const offset = 54 + 4 * index;
    return "#" + [2, 1, 0].map(c => palette.encoded[offset + c].toString(16).padStart(2, "0")).join("");
  });
  images.push(milkImage(milk, palette.encoded));
  const toys = [];
  for (const [i, { sheet, ...model }] of images.entries()) {
    toys.push(await compress({ ...model, image: await picture(sheet), sounds: toySounds(sounds[i]) }));
  }
  const breed = { id: packet.breedId, species, container: packet.modules[0].container };
  for (const [name, row] of stock) pictures.set(name, row.encoded);
  // Native cursor states 0, 1 and 2 are pointing, holding and petting.
  const hand = [0, 1, 2].map(frame => {
    const { hotspotX, hotspotY } = payload.cursor.manifest.frames.find(row => row.frame === frame);
    return { image: "data:image/png;base64," + payload.cursor.images[frame], hotspotX, hotspotY };
  });
  return { library, hand, module: custom?.bytes ?? packet.breedModule.encoded, breed, fallback: !own, toys };
}

// Only the geometry of the selected life stage and the sampled colour
// tiles are needed after conversion. Keep the save and definitions here.
async function compress(visual) {
  const stream = new Blob([JSON.stringify(visual)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new FileReaderSync().readAsDataURL(await new Response(stream).blob()).split(",")[1];
}

export async function renderPlayer(appearance, options, progress) {
  const { species, age, fatness } = appearance;
  const hex = await playerHex(appearance, options);
  const { pictures, notices, paletteOverride, texturedIrises, enableTransparency } = hex;
  const keeper = createBrowserPictureKeeper({ slots: 1, Worker: null });
  const { library, hand, module, breed, toys, fallback } = await resources(appearance, hex, keeper).finally(() => keeper.close());
  if (fallback) notices.push("Using " + breed.container.split("/").pop() + " resources. Add the breed file for " + appearance.breedName + ".");
  const models = createPreviewModels(request => ({ ready: true, module,
    resources: request.resources.map(({ type, name }) => ({ type, name, bytes: type === "BMP"
      ? [pictures.get(name)] : [null, library.find(row => row.type === type && row.name.toUpperCase() === name)?.encoded] })),
  }), { missingTextures: "undrawn", looseTextures: true, paletteOverride, enableTransparency });
  const clips = {};
  let model, textures;
  for (const [action, animation] of Object.entries(actions[species])) {
    progress(action.startsWith("turn") ? "turn" : action);
    const loaded = await models.load({ ...appearance, breed, animation });
    const body = prepareBodyModel({ ...loaded.base, ...loaded.nativePasses() }, {
      attachments: true, projections: true, moves: true, head: true, extensions: true,
      legs: true, ears: true, feet: true, sizes: true, scales: true, ageAnatomy: true, age, fatness,
    });
    if (!model) {
      if (loaded.missingTextures.length) {
        notices.push("Missing textures — " + loaded.missingTextures.map(name => name + ".bmp").join(", ") + ".");
      }
      model = visibleModel(body);
      textures = [...loaded.textureSources].map(([index, { width, height, indices, remaps }]) =>
        [index, width, height, Array.from(indices), Array.from(remaps)]);
    }
    const { frames, frameRotations, frameRadii } = body;
    if (frames.some(frame => frame.some(([x, y, z], i) => body.balls[i].visible &&
        Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 1024))) {
      throw new HexFileError("This pet’s shape is outside the player’s frame limits.");
    }
    clips[action] = { frames, frameRotations, frameRadii };
  }
  progress("package");
  const data = await compress({ model, clips, textures, texturedIrises, enableTransparency });
  return { data, hand, program: await playerProgram(), toys, notices };
}
