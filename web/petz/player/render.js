import { inspectPetAppearance, savedBodyFatness } from "../pet-save.js";
import { openNativeApplicationBundle } from "../native-application-loader.js";
import { createBrowserPictureKeeper } from "../../shared/browser-picture-keep.js";
import { nativeBunnyLooksPacket } from "../native-bunny-looks.js";
import { createPreviewModels } from "../editor/preview-model.js";
import { previewDefinitions } from "../editor/saved-appearance.js";
import { playerHex, HexFileError } from "./hex.js";
import { prepareBodyModel } from "../texture-body.js";
import { visibleModel } from "./appearance.js";
import { handFrames } from "./hand.js";
import { playerProgram } from "./modules.js";
import { scan } from "../browser-item-sprites.js";
import { boneImage, milkImage } from "./milk.js";

// State 6's actions 37–40 use distinct small and large stepping turns.
const actions = {
  cat: { idle: 0, walk: 384, turn37: 230, turn38: 231, turn39: 232, turn40: 233,
    rest: 91, pet: 191, play: 442, chew: 300, drink: 312, nurse: 315, pull: 316, carry: 243 },
  dog: { idle: 0, walk: 390, turn37: 280, turn38: 281, turn39: 282, turn40: 283,
    rest: 427, pet: 61, play: 377, chew: 21, fetch: 246, give: 146, drink: 338, pull: 339, carry: 294 },
};
const spriteToys = [
  ["Rubber Star Ball", "BALL_S1"], ["Yarn Ball", "BALL_Y1"],
  ["Tennis Ball", "BALL_T1"], ["Soccer Ball", "BALL_S2"],
  ["Green Flying Disk", "TOSS_G1"], ["Red Feather", "FTHR_R1"], ["Wool Chew Doll", "CHEW_W1"],
];

export function playerAppearance(bytes) {
  const pet = inspectPetAppearance(bytes, { needs: "report", allowPetz4: true, savedColors: true });
  const need = name => Math.max(0, Math.min(100, pet.biorhythms.find(row => row.name === name).value));
  return { species: pet.species, breedName: pet.breedName, definitionPath: pet.definitionPath,
    age: need("Age"), fatness: savedBodyFatness(bytes, pet),
    furSeed: pet.lnzVariationSeed, ...previewDefinitions(pet, { loose: true, seed: pet.lnzVariationSeed }) };
}

async function picture(canvas) {
  return new FileReaderSync().readAsDataURL(await canvas.convertToBlob());
}

// Fast and reverse strips reuse the slow strip's artwork. Keep the position
// in the key because the same picture can move between frames.
function spriteSheet({ encoded, name }, palette) {
  const groups = scan(encoded, () => true), frames = [], ids = new Map(), strips = {};
  const ball = name.startsWith("BALL_");
  for (const { sequence, frames: strip } of groups) {
    strips[sequence] = strip.map(frame => {
      const key = [frame.x, frame.y, frame.width, frame.height].join(",") + ":" + String.fromCharCode(...frame.runs);
      if (!ids.has(key)) ids.set(key, frames.push(frame) - 1);
      return ids.get(key);
    });
  }
  // The feather flutters across its frame, and the tennis ball gains a
  // column during a roll. Keep one anchor and align square cells to the floor.
  const left = Math.min(...frames.map(f => f.x)), bottom = Math.max(...frames.map(f => f.y + f.height));
  let width = Math.max(...frames.map(f => f.x + f.width)) - left;
  let height = bottom - Math.min(...frames.map(f => f.y));
  if (ball) width = height = Math.max(width, height);
  const columns = 8, sheet = new OffscreenCanvas(columns * width, Math.ceil(frames.length / columns) * height);
  const ctx = sheet.getContext("2d");
  const bounds = frames.map(({ x, y, width: w, height: h, data }, index) => {
    const image = new ImageData(w, h), dx = x - left, dy = y + height - bottom;
    for (let i = 0; i < w * h; i++) {
      const start = 54 + 4 * data[i * 2];
      image.data.set([palette[start + 2], palette[start + 1], palette[start], data[i * 2 + 1]], i * 4);
    }
    ctx.putImageData(image, index % columns * width + dx, Math.floor(index / columns) * height + dy);
    return [dx, dy, w, h];
  });
  if (!ball) return { sheet, width, height, strips, bounds };
  const model = { sheet, size: width, strips };
  if (name === "BALL_Y1") model.colors = [80, 89].map(index => {
    const offset = 54 + 4 * index;
    return "#" + [2, 1, 0].map(c => palette[offset + c].toString(16).padStart(2, "0")).join("");
  });
  return model;
}

// Resolve only names in the game manifest. Nothing from the save is used
// as a request URL, query, body or cache key.
async function resources({ species, breedName, definitionPath }, { names, pictures, custom }, pictureKeeper) {
  const kind = species.toUpperCase();
  const wanted = new Set(["BHD:" + kind, "LNZ:" + kind + "MASTER",
    ...Object.values(actions[species]).map(clip => "BDT:" + kind + clip)]);
  const bundle = await openNativeApplicationBundle({ pictureKeeper, cacheStorage: null });
  const payload = bundle.payload({ partial: true });
  const breeds = payload.breeds.filter(packet => packet.species === species);
  const matches = name => name && breeds.find(packet =>
    packet.modules[0].container.split("/").pop().split(".")[0].toLowerCase() === name.toLowerCase());
  const pathStem = definitionPath?.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "");
  const own = matches(custom?.parent) ?? matches(breedName) ?? matches(pathStem);
  const packet = nativeBunnyLooksPacket(own ?? matches(species === "cat" ? "Calico" : "Scottie"), payload.bunnyLooks);
  const sprites = spriteToys.map(([toy, key]) => payload.adoptionToys.modules
    .find(module => module.container === "Toyz/" + toy + ".toy").resources
    .find(row => row.type === "SPR" && row.name === key));
  const shared = payload.adoptionToys.modules.find(module => module.container === "Petz 5 Rez.dll");
  const modelRows = name => ["LNZ:" + name, "BHD:" + name, "BDT:" + name + "0"].map(key =>
    shared.resources.find(row => row.type + ":" + row.name === key));
  const milk = modelRows("MILK"), bone = modelRows("BONE");
  const palette = payload.palette.resources.find(row => row.name === "PALETTE");
  const library = packet.modules[1].resources.filter(row => wanted.has(row.type + ":" + row.name.toUpperCase()));
  // Each stock packet lists only the shared textures its breed needs. A hex
  // can also reference other entries in those same species and game libraries.
  const stock = new Map();
  const collectStock = source => {
    for (const row of source?.resources ?? []) {
      if (row.type !== "BMP") continue;
      const name = row.name.toUpperCase();
      if (names.has(name) && !pictures.has(name) && !stock.has(name)) stock.set(name, row);
    }
  };
  for (const [index, module] of packet.modules.entries()) {
    if (!index && custom) continue;
    const sources = index ? [module, ...payload.breeds.map(other => other.modules[index])
      .filter(other => other.container === module.container)] : [module];
    for (const source of sources) collectStock(source);
  }
  // Each clothing packet lists the complete common bitmap library. Only
  // fetch the saved coat's remaining textures after the breed libraries.
  collectStock(payload.clothes?.[0]?.modules[1]);
  const needsMoreStock = () => {
    for (const name of names) {
      if (!pictures.has(name) && !stock.has(name)) return true;
    }
    return false;
  };
  // Cross-breed hexes can also reference bitmaps shipped in other stock breeds, species Rez libraries, or restored looks.
  if (needsMoreStock()) {
    collectStock(payload.bunnyLooks);
    for (const other of payload.breeds) {
      for (const module of other.modules) collectStock(module);
      if (other.restored) collectStock({ resources: other.restored });
      if (other.port) collectStock({ resources: other.port });
    }
  }
  if (needsMoreStock()) {
    for (const fileRow of payload.files ?? []) {
      if (!/\/(?:Downloaded_Textures|Textures)\/[^/]+\.bmp$/i.test(fileRow.path ?? "")) continue;
      const stem = fileRow.path.split("/").pop().slice(0, -4).toUpperCase();
      if (names.has(stem) && !pictures.has(stem) && !stock.has(stem)) stock.set(stem, fileRow);
    }
    for (const mod of payload.garments?.modules ?? []) collectStock(mod);
  }
  const rows = [...sprites, ...milk, ...bone, palette, ...library, ...stock.values()];
  if (!custom) rows.push(packet.breedModule);
  // Keep just the selected references. The loader can then skip making copies of
  // every other toy and animation when rebuilding these same byte files.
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
  // Build and encode one sheet at a time in the same order as the picker.
  const images = sprites.map(row => () => spriteSheet(row, palette.encoded));
  images.splice(2, 0, () => milkImage(milk, palette.encoded), () => boneImage(bone, palette.encoded));
  const toys = [];
  for (const draw of images) {
    const { sheet, ...model } = draw();
    toys.push(await compress({ ...model, image: await picture(sheet) }));
    sheet.width = 0;
  }
  const breed = { id: packet.breedId, species, container: packet.modules[0].container };
  for (const [name, row] of stock) pictures.set(name, row.encoded);
  const hand = handFrames.map(frame => {
    const { hotspotX, hotspotY } = payload.cursor.manifest.frames.find(row => row.frame === frame);
    return { image: "data:image/png;base64," + payload.cursor.images[frame], hotspotX, hotspotY };
  });
  const defaultPalette = Array.from({ length: 256 }, (_, index) => {
    const start = 54 + 4 * index;
    return "#" + [2, 1, 0].map(c => palette.encoded[start + c].toString(16).padStart(2, "0")).join("");
  });
  return { library, hand, module: custom?.bytes ?? packet.breedModule.encoded, breed, fallback: !own, toys, defaultPalette };
}

// Only the geometry of the selected life stage and the sampled colour
// tiles are needed after conversion. Keep the save and definitions here.
async function compress(visual) {
  const stream = new Blob([JSON.stringify(visual)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new FileReaderSync().readAsDataURL(await new Response(stream).blob()).split(",")[1];
}

export async function renderPlayer(appearance, options, onDraw) {
  const { species, age, fatness } = appearance;
  const hex = await playerHex(appearance, options);
  const { pictures, notices, paletteOverride, texturedIrises, enableTransparency } = hex;
  const keeper = createBrowserPictureKeeper({ slots: 1, Worker: null });
  const { library, hand, module, breed, toys, fallback, defaultPalette } =
    await resources(appearance, hex, keeper).finally(() => keeper.close());
  if (fallback) notices.push("Using " + breed.container.split("/").pop() + " until you add the breed file for " + appearance.breedName + ".");
  onDraw();
  const models = createPreviewModels(request => ({ ready: true, module,
    resources: request.resources.map(({ type, name }) => ({ type, name, bytes: type === "BMP"
      ? [pictures.get(name)] : [null, library.find(row => row.type === type && row.name.toUpperCase() === name)?.encoded] })),
  }), { missingTextures: "undrawn", looseTextures: true, loose: true, paletteOverride, defaultPalette, enableTransparency });
  const clips = {};
  let model, textures;
  for (const [action, animation] of Object.entries(actions[species])) {
    const loaded = await models.load({ ...appearance, breed, animation });
    const body = prepareBodyModel({ ...loaded.base, ...loaded.nativePasses() }, {
      attachments: true, projections: true, moves: true, head: true, extensions: true,
      legs: true, ears: true, feet: true, sizes: true, scales: true, ageAnatomy: true, age, fatness,
      retainUnscaledFrames: true, allowInactiveProjections: true,
    });
    if (!model) {
      if (loaded.missingTextures.length) {
        notices.push("Add " + loaded.missingTextures.map(name => name + ".bmp").join(", ") + " under Hex options to show the missing textures.");
      }
      model = visibleModel(body);
      textures = [...loaded.textureSources].map(([index, { width, height, indices, remaps, surfaceWidth, surfaceHeight }]) =>
        surfaceWidth !== undefined && surfaceWidth !== 256 || surfaceHeight !== undefined && surfaceHeight !== 256
          ? [index, width, height, Array.from(indices), Array.from(remaps), surfaceWidth ?? 256, surfaceHeight ?? 256]
          : [index, width, height, Array.from(indices), Array.from(remaps)]);
    }
    const { frames, frameRotations, frameRadii } = body;
    if (frames.some(frame => frame.some(([x, y, z], i) => body.balls[i].visible &&
        Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 1024))) {
      throw new HexFileError("Part of this pet is too far from its body for Petz Player to draw.");
    }
    // Keep the checked radii. The head must turn before point scale rounds its coordinates.
    clips[action] = { frames: body.unscaledFrames, pointScale: body.scaleStats.points, frameRotations, frameRadii };
  }
  const chew = await compress(clips.chew);
  delete clips.chew;
  const data = await compress({ model, clips, textures, texturedIrises, enableTransparency, furSeed: appearance.furSeed });
  return { data, chew, hand, program: await playerProgram(), toys, notices };
}
