import { inspectPetAppearance } from "../pet-save.js";
import { openNativeApplicationBundle } from "../native-application-loader.js";
import { createBrowserPictureKeeper } from "../../shared/browser-picture-keep.js";
import { nativeBunnyLooksPacket } from "../native-bunny-looks.js";
import { createPreviewModels } from "../editor/preview-model.js";
import { playerDefinitions } from "./saved-colors.js";
import { playerHex, HexFileError } from "./hex.js";
import { individualRenderer } from "../individual-model.js";
import { blinkTrace, eyelidExpressionTargets } from "../eyelids.js";
import { projectModel, ballVisibleAtFrame } from "../../shared/renderer.js";
import { scan } from "../browser-item-sprites.js";

// Clip, first and last frame within the species animation group. The two walks
// are drawn separately so that a pet with asymmetric markings can turn around.
const actions = {
  cat: { idle: [0, 0, 20], walk: [384, 10, 30], pet: [191, 0, 39], play: [199, 0, 14], drink: [312, 8, 15] },
  dog: { idle: [0, 0, 16], walk: [390, 15, 30], pet: [61, 0, 11], play: [260, 0, 20], drink: [338, 6, 13] },
};
const toys = [
  ["Rubber Star Ball", "BALL_S1", "RestingA"],
  ["Yarn Ball", "BALL_Y1", "RestingA"],
  ["Milk Bottle", "MILK_X1", "InShelfA"],
];

export function playerAppearance(bytes) {
  const pet = inspectPetAppearance(bytes, { needs: "report", allowPetz4: true, savedColors: true });
  const need = name => Math.max(0, Math.min(100, pet.biorhythms.find(row => row.name === name).value));
  return { species: pet.species, breedName: pet.breedName, age: need("Age"), fatness: need("Fatness"),
    ...playerDefinitions(pet) };
}

async function picture(canvas) {
  return new FileReaderSync().readAsDataURL(await canvas.convertToBlob());
}

function toyImage(row, sequence, palette) {
  const groups = scan(row.encoded, (name, index) => name === sequence && index === 0);
  const { width, height, data } = groups.find(group => group.sequence === sequence).frames[0];
  const image = new ImageData(width, height);
  for (let i = 0; i < width * height; i++) {
    const start = 54 + 4 * data[i * 2];
    image.data.set([palette[start + 2], palette[start + 1], palette[start], data[i * 2 + 1]], i * 4);
  }
  const tile = new OffscreenCanvas(width, height);
  tile.getContext("2d").putImageData(image, 0, 0);
  return tile;
}

// Resolve only names in the game manifest. Nothing from the save is used
// as a request URL, query, body or cache key.
async function resources({ species, breedName }, { names, pictures, custom }, pictureKeeper) {
  const kind = species.toUpperCase();
  const wanted = new Set(["BHD:" + kind, "LNZ:" + kind + "MASTER",
    ...Object.values(actions[species]).map(([clip]) => "BDT:" + kind + clip)]);
  const bundle = await openNativeApplicationBundle({ pictureKeeper, cacheStorage: null });
  const payload = bundle.payload({ partial: true });
  const breeds = payload.breeds.filter(packet => packet.species === species);
  const matches = name => breeds.find(packet =>
    packet.modules[0].container.split("/").pop().split(".")[0].toLowerCase() === name.toLowerCase());
  const own = matches(custom?.parent ?? breedName);
  const packet = nativeBunnyLooksPacket(own ?? matches(species === "cat" ? "Calico" : "Scottie"), payload.bunnyLooks);
  const sprites = toys.map(([toy, key]) => payload.adoptionToys.modules
    .find(module => module.container === "Toyz/" + toy + ".toy").resources
    .find(row => row.type === "SPR" && row.name === key));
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
  const rows = [...sprites, palette, ...library, ...stock.values()];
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
  const files = new Set(rows.map(row => row.encoded.$nativeBytes[0]));
  for (const file of files) await bundle.loadModules([file]);
  bundle.attach(rows);
  const images = sprites.map((row, i) => toyImage(row, toys[i][2], palette.encoded));
  const breed = { id: packet.breedId, species, container: packet.modules[0].container };
  for (const [name, row] of stock) pictures.set(name, row.encoded);
  return { library, module: custom?.bytes ?? packet.breedModule.encoded, breed, fallback: !own, images };
}

function bounds(model, frame) {
  let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
  for (const point of projectModel(model, 0, 0, 1, frame)) {
    if (!ballVisibleAtFrame(model, point.index, frame)) continue;
    const r = model.frameRadii[frame][point.index];
    left = Math.min(left, point.x - r);
    right = Math.max(right, point.x + r);
    top = Math.min(top, point.y - r);
    bottom = Math.max(bottom, point.y + r);
  }
  return { left, right, top, bottom };
}

// The stage moves the pet. Centre each frame horizontally to remove the
// forward travel baked into walks and pounces, keeping jumps above the ground.
async function sheet(renderer, first, last, bottle, yaw) {
  const count = last - first + 1;
  const boxes = Array.from({ length: count }, (_, i) => bounds(renderer.model, first + i));
  const span = Math.max(...boxes.map(box => box.right - box.left));
  const top = Math.min(...boxes.map(box => box.top)), ground = Math.max(...boxes.map(box => box.bottom));
  const width = Math.ceil(span) + (bottle ? 88 : 24), height = Math.ceil(ground - top) + (bottle ? 64 : 32);
  if (!(width > 24 && height > 32 && width <= 536 && height <= 544)) {
    throw new HexFileError("This pet’s shape is outside the player’s frame limits.");
  }
  const columns = Math.ceil(Math.sqrt(count * height / width));
  const atlas = new OffscreenCanvas(width * columns, height * Math.ceil(count / columns));
  const ctx = atlas.getContext("2d");
  try {
    for (let i = 0; i < count; i++) {
      const box = boxes[i], x = i % columns * width, y = Math.floor(i / columns) * height;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, width, height);
      ctx.clip();
      const baseline = y + height - 20 - ground;
      renderer.draw(ctx, first + i, true, { clear: false, angle: 0, viewScale: 1,
        x: x + width / 2, y: baseline + box.bottom });
      if (bottle) {
        // The milk bottle meets logical ball 19 (the tongue, as in
        // native-edible-toy-clicks.js). Only the finished frame is exported.
        const mouth = projectModel(renderer.model, 0, 0, 1, first + i)[renderer.model.species === "cat" ? 55 : 63];
        ctx.translate(x + width / 2 + mouth.x - (box.left + box.right) / 2, baseline + mouth.y);
        ctx.rotate(yaw < 0 ? -2.2 : 2.2);
        ctx.drawImage(bottle, -bottle.width / 2, -2);
      }
      ctx.restore();
    }
    return { width, height, columns, count, image: await picture(atlas) };
  } finally {
    atlas.width = 0;
  }
}

export async function renderPlayer(appearance, options, progress) {
  const { species, age, fatness } = appearance;
  const hex = await playerHex(appearance, options);
  const { pictures, notices, paletteOverride, texturedIrises, enableTransparency } = hex;
  const keeper = createBrowserPictureKeeper({ slots: 1, Worker: null });
  const { library, module, breed, images, fallback } = await resources(appearance, hex, keeper).finally(() => keeper.close());
  if (fallback) notices.push("Using " + breed.container.split("/").pop() + " resources. Add the breed file for " + appearance.breedName + ".");
  const models = createPreviewModels(request => ({ ready: true, module,
    resources: request.resources.map(({ type, name }) => ({ type, name, bytes: type === "BMP"
      ? [pictures.get(name)] : [null, library.find(row => row.type === type && row.name.toUpperCase() === name)?.encoded] })),
  }), { missingTextures: "undrawn", looseTextures: true, paletteOverride, enableTransparency });
  const clips = {};
  for (const [action, [animation, first, last]] of Object.entries(actions[species])) {
    progress(action);
    const loaded = await models.load({ ...appearance, breed, animation });
    if (action === "idle" && loaded.missingTextures.length) {
      notices.push("Missing textures — " + loaded.missingTextures.map(name => name + ".bmp").join(", ") + ".");
    }
    const base = { ...loaded.base, ...loaded.nativePasses() };
    const eyes = eyelidExpressionTargets({ leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 },
      action === "pet" ? "pleased" : "normal");
    const eyelids = action === "idle" ? blinkTrace(eyes, base.frames.length,
      { initialCountdown: 7, closeSample: 0, reopenSample: 0 }).map(row => row.eyes) : eyes;
    const portrait = action === "idle" || action === "pet";
    for (const yaw of portrait ? [-42] : [-64, 64]) {
      const renderer = individualRenderer(base, loaded.pixels, age, fatness, null, {
        actorRotation: { yaw, pitch: 0, roll: 0, tilt: 0 }, headRotation: portrait ? [42, 0, 0] : null,
        eyelids, furSeed: 1, shading: true, depthOrder: true, textureSources: loaded.textureSources,
        texturedIrises, enableTransparency,
      });
      try {
        clips[action + (yaw > 0 ? "Left" : "")] = await sheet(renderer, first, last, action === "drink" && images[2], yaw);
      } finally {
        renderer.dispose();
      }
    }
  }
  return { clips, toys: await Promise.all(images.map(picture)), notices };
}
