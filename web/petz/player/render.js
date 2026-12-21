import { inspectPetAppearance } from "../pet-save.js";
import { openNativeApplicationBundle } from "../native-application-loader.js";
import { createBrowserPictureKeeper } from "../../shared/browser-picture-keep.js";
import { encodePhotoRgbaPng } from "../../shared/browser-photo-encoding.js";
import { nativeBunnyLooksPacket } from "../native-bunny-looks.js";
import { createPreviewModels } from "../editor/preview-model.js";
import { playerDefinitions } from "./saved-colors.js";
import { playerHex, HexFileError } from "./hex.js";
import { individualRenderer } from "../individual-model.js";
import { blinkTrace, eyelidAimTrace, eyelidExpressionTargets } from "../eyelids.js";
import { headTargetFromScreen } from "../../shared/look-targets.js";
import { projectModel, ballVisibleAtFrame } from "../../shared/renderer.js";
import { scan } from "../browser-item-sprites.js";

// Each action starts and finishes standing. Group zero also supplies the
// standing poses that the head and body controllers turn in the generator.
const actions = {
  cat: { idle: 0, walk: 384, rest: 91, pet: 191, play: 442, drink: 312, carry: 243 },
  dog: { idle: 0, walk: 390, rest: 427, pet: 61, play: 377, drink: 338, carry: 294 },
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
    ...Object.values(actions[species]).map(clip => "BDT:" + kind + clip)]);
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

// Petz angles are 256 units to a turn. The idle strip samples 13 gaze
// targets and a blink. Split the turn at the profiles to bound the number
// of shaded variants of each coat texture in one preview model.
function pose(base, action, side) {
  const normal = { leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 };
  const portrait = ["idle", "pet", "rest"].includes(action);
  const actorRotations = base.frames.map((_, i) => {
    let yaw = side * (portrait ? 32 : 64);
    if (action === "turn") yaw = side * Math.min(i, 8) * 8;
    if (action === "turnBack") yaw = side * (64 + Math.min(i, 8) * 8);
    if (action === "walkDown") yaw = 0;
    if (action === "walkUp") yaw = 128;
    return { yaw, pitch: 0, roll: 0, tilt: 0 };
  });
  const gaze = [];
  const headRotations = actorRotations.map(({ yaw }, i) => {
    gaze.push({ mode: 0 });
    if (action === "turn") {
      const face = 1 - Math.max(0, Math.abs(yaw) - 32) / 32;
      return [Math.round(-yaw * face), 0, 0];
    }
    if (action === "idle" && i < 13 && i !== 6) {
      const target = headTargetFromScreen({ x: (i - 6) * 4, y: 0 }, {
        neck: { x: 0, y: 0 }, reverse: false, distanceDivisor: 4, bodyAlignment: yaw,
        trackingMode: 0, facing: 0, yawLimits: { min: -75, max: 75 },
      });
      gaze[i] = target.iris;
      return [target.head.yaw, target.head.pitch, Math.round((i - 6) * 0.8)];
    }
    const amount = Math.sin(Math.PI * i / (base.frames.length - 1));
    if (action === "rest") return [Math.round(-yaw * (1 - amount)), 0, 0];
    if (action === "pet") return [-yaw, Math.round(6 * amount), Math.round(side * 9 * amount)];
    return [portrait ? -yaw : 0, 0, 0];
  });
  let eyelids = normal;
  if (action === "idle") {
    eyelids = blinkTrace(normal, base.frames.length,
      { initialCountdown: 14, closeSample: 0, reopenSample: 0 }).map(row => row.eyes);
  } else if (action === "pet" || (action === "rest" && base.species === "cat")) {
    const target = eyelidExpressionTargets(normal, action === "pet" ? "pleased" : "closed");
    const aim = eyelidAimTrace(normal, target, base.frames.length);
    eyelids = aim.map((_, i) => aim[Math.min(i, aim.length - 1 - i)].eyes);
  }
  return { actorRotations, headRotations: base.headRotation.pivot === null ? null : headRotations, eyelids, gaze };
}

// Hold the ground and the actor's origin steady as the tail, paws and head
// move. Only the walk transfers its forward travel to the stage. Measure it
// after anatomy, age, breed scale and rotation, before centering the picture.
async function sheet(frames, action, side, bottle) {
  const count = frames.length, cat = frames[0].renderer.model.species === "cat";
  const boxes = frames.map(({ renderer, index }) => bounds(renderer.model, index));
  const axis = action === "walkUp" || action === "walkDown" ? 2 : 0;
  const center = frames.map(({ points }) => (points[cat ? 6 : 50][axis] + points[cat ? 3 : 49][axis]) / 2);
  // Logical ball 2 in the game's petting contact map is the scruff.
  const carry = action === "carry", scruff = cat ? 36 : 54;
  const shift = frames.map(({ points }, i) => carry ? points[scruff][0] : action === "walk" ? center[i] - center[0] : 0);
  const left = Math.min(...boxes.map((box, i) => box.left - shift[i]));
  const right = Math.max(...boxes.map((box, i) => box.right - shift[i]));
  const ground = boxes[0].bottom;
  const span = Math.max(...boxes.map(box => (carry ? box.bottom : ground) - box.top));
  const pad = action === "drink" ? 44 : 12, anchor = Math.ceil(pad - left);
  const width = anchor + Math.ceil(right + pad), height = Math.ceil(span) + (action === "drink" ? 64 : 32);
  if (!(width > 24 && height > 32 && width <= 536 && height <= 544)) {
    throw new HexFileError("This pet’s shape is outside the player’s frame limits.");
  }
  const clip = { width, height, anchor, count, columns: Math.ceil(Math.sqrt(count * height / width)) };
  if (action.startsWith("walk")) {
    // The first and last poses of the middle stride coincide one cycle apart.
    const direction = action === "walkUp" ? 1 : action === "walkDown" ? -1 : -side;
    clip.travel = center.map(n => direction * (n - center[0]));
    clip.entry = cat ? 10 : 15;
    clip.exit = 30;
  } else if (action === "play") {
    clip.contact = cat ? 6 : 9;
    const paws = cat ? [22, 23] : [13, 37];
    const { points, radii } = frames[clip.contact];
    clip.reach = Math.max(1, ...paws.map(id => -side * points[id][0] + radii[id]));
  } else if (action === "drink") {
    clip.reach = Math.max(1, -side * frames[0].points[cat ? 55 : 63][0]);
  } else if (carry) {
    clip.entry = cat ? 13 : 21;
    clip.exit = cat ? 26 : 39;
    clip.grip = frames.map(({ points, radii }, i) => boxes[i].bottom - points[scruff][1] + radii[scruff]);
  }
  const { columns } = clip;
  const atlas = new OffscreenCanvas(width * columns, height * Math.ceil(count / columns));
  const ctx = atlas.getContext("2d");
  try {
    for (let i = 0; i < count; i++) {
      const box = boxes[i], x = i % columns * width, y = Math.floor(i / columns) * height;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, width, height);
      ctx.clip();
      const baseline = y + height - 20, origin = x + anchor - shift[i];
      const { renderer, index, points } = frames[i];
      renderer.draw(ctx, index, true, { clear: false, angle: 0, viewScale: 1, shadow: !carry,
        x: origin + (box.left + box.right) / 2, y: carry ? baseline : baseline + box.bottom - ground });
      if (action === "drink") {
        const [mx, my] = points[cat ? 55 : 63];
        const lift = Math.min(1, i / 5, (count - 1 - i) / 5);
        ctx.translate(origin + mx * lift - side * clip.reach * (1 - lift),
          baseline + (my - ground) * lift - bottle.height * (1 - lift));
        ctx.rotate(side * 2.2 * lift);
        ctx.drawImage(bottle, -bottle.width / 2, -2);
      }
      ctx.restore();
    }
    // The game's unfiltered PNG rows compress repeated fur and empty space
    // much better than the browser's fast canvas encoder.
    const { data } = ctx.getImageData(0, 0, atlas.width, atlas.height);
    const png = encodePhotoRgbaPng(atlas.width, atlas.height, data, { preserveAlpha: true });
    const image = new FileReaderSync().readAsDataURL(new Blob([png], { type: "image/png" }));
    return { ...clip, image };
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
  for (const [action, animation] of Object.entries(actions[species])) {
    progress(action);
    const loaded = await models.load({ ...appearance, breed, animation });
    if (action === "idle" && loaded.missingTextures.length) {
      notices.push("Missing textures — " + loaded.missingTextures.map(name => name + ".bmp").join(", ") + ".");
    }
    const base = { ...loaded.base, ...loaded.nativePasses() };
    const draw = async (name, side = 0) => {
      const settings = pose(base, name, side), renderers = [], frames = [];
      // Shaded variants of the same coat count as distinct textures. A
      // detailed hex can need multiple bounded previews for a single turn.
      function prepare(start, end) {
        const slice = rows => Array.isArray(rows) ? rows.slice(start, end) : rows;
        const part = { ...base, sizing: { ...base.sizing, changes: slice(base.sizing.changes) } };
        for (const field of ["frames", "rawFrames", "frameRotations", "frameFlags", "frameHeadings", "resourceFrameIds"]) {
          part[field] = slice(base[field]);
        }
        let renderer;
        try {
          renderer = individualRenderer(part, loaded.pixels, age, fatness, null, {
            actorRotations: slice(settings.actorRotations), headRotations: slice(settings.headRotations),
            eyelids: slice(settings.eyelids), gaze: slice(settings.gaze),
            furSeed: 1, shading: true, depthOrder: true, textureSources: loaded.textureSources,
            texturedIrises, enableTransparency,
          });
        } catch (error) {
          if (end - start <= 1 || !error.message.includes("64-texture limit")) throw error;
          const middle = Math.floor((start + end) / 2);
          prepare(start, middle);
          prepare(middle, end);
          return;
        }
        renderers.push(renderer);
        renderer.model.frames.forEach((points, index) => {
          frames.push({ renderer, index, points, radii: renderer.model.frameRadii[index] });
        });
      }
      try {
        prepare(0, name === "idle" ? 17 : name.startsWith("turn") ? 9 : base.frames.length);
        clips[name + (side > 0 ? "Left" : "")] = await sheet(frames, name, side, images[2]);
      } finally {
        for (const renderer of renderers) renderer.dispose();
      }
    };
    if (action === "carry") {
      await draw(action);
      continue;
    }
    await draw(action, -1);
    await draw(action, 1);
    if (action === "idle") {
      await draw("turn", -1);
      await draw("turn", 1);
      await draw("turnBack", -1);
      await draw("turnBack", 1);
    } else if (action === "walk") {
      await draw("walkUp");
      await draw("walkDown");
    }
  }
  return { clips, toys: await Promise.all(images.map(picture)), notices };
}
