// Host::load_contained_sprites (0x5e5276, babyz/rooms.md) asks for a module and a class.
// Match only the stock models already on the page. Never open a path from the file.
import {BABYZ_KITCHEN_FOODS, BABYZ_ROOMS} from "./storage.mjs";

const BYTES = 736;
const pathOf = name => "\\resource\\toyz\\" + name.toLowerCase() + ".toy";

function modelsFor(doc, room) {
  const models = new Map(), plants = new Map();
  function add(entries, toy, path) {
    const home = toy.dataset.room ?? "Nursery";
    if (home !== room && !doc.getElementById("chest-picture-" + toy.dataset.toyKind)) return;
    // Travel can change which room's Rattle comes first in the document.
    // Keep all eligible sources when checking what is already in the room.
    const chosen = entries.get(path), sources = chosen?.sources ?? [];
    sources.push({toy, home});
    if (!chosen || home === room) entries.set(path, {toy, home, copies: true, sources});
  }
  for (const toy of doc.querySelectorAll("[data-toy-module]")) {
    if (!toy.dataset.toyModule || /-closet-\d+$/.test(toy.id) || toy.dataset.placement) continue;
    add(models, toy, pathOf(toy.dataset.toyModule));
  }
  if (room === "Back Yard") {
    // Class 1 in each seed box module is the growing plant. The Attic supplies
    // roses and daisies. A box and a plant have separate lists of saved copies.
    for (const toy of doc.querySelectorAll(".movable-toy [role=button]")) {
      if (toy.planPlant) add(plants, toy, pathOf(toy.dataset.toyKind.replace("-seed", " Seeds")));
    }
  }
  if (room === "Nursery") {
    const toy = doc.getElementById("nursery-milk-bottle");
    if (toy) models.set(pathOf("Milk Bottle"), {toy, home: room, bottle: true});
  }
  // The Block Bucket's hidden models stay in the Playroom. Every loose copy
  // can travel in the Toy Chest, using its own filmstrip for the picture.
  const blocks = [];
  for (const toy of doc.querySelectorAll('[data-toy-kind="block"]')) {
    if (toy.dataset.toyKind === "block" && !/-closet-\d+$/.test(toy.id)) {
      blocks.push({toy, home: toy.dataset.room});
    }
  }
  return {models, plants, blocks};
}

// GetDrawPoint halves the sum of the edges toward zero. A complete matching frame
// keeps its top left. A point or a different pose supplies the centre of the toy.
function bounds(toy, frame, box) {
  if (!frame) return;
  const {width, height} = toy.ownerSVGElement.viewBox.baseVal;
  const [x, y, w, h] = ["x", "y", "width", "height"].map(key => Number(frame.getAttribute(key)));
  if (!(w > 0 && h > 0 && w <= width && h <= height)) return;
  const [l, t, r, b] = box;
  const same = r - l === w && b - t === h;
  const left = same ? l : Math.trunc((l + r) / 2) - Math.trunc(x + w / 2) + x;
  const top = same ? t : Math.trunc((t + b) / 2) - Math.trunc(y + h / 2) + y;
  const a = Math.max(0, Math.min(width - w, left)), c = Math.max(0, Math.min(height - h, top));
  return [a, c, a + w, c + h];
}

function savedBox(field) {
  const box = [field(0x210), field(0x214), field(0x218), field(0x21c)];
  if (!(box[0] === box[2] && box[1] === box[3]) && !(box[0] < box[2] && box[1] < box[3])) return;
  return box;
}

// The original saves Physical separately from the room (0x69783f). Only the
// floor pose and the end of its fall share the resting size (0x697b97).
function fallenClock(toy, [l, t, r, b]) {
  let resting = false;
  for (const frame of toy.querySelectorAll("[data-toy-frame]")) {
    if (Number(frame.getAttribute("width")) !== r - l || Number(frame.getAttribute("height")) !== b - t) continue;
    const group = frame.getAttribute("data-toy-frame");
    if (group === "RestingA") resting = true;
    else if (group !== "DroppedA") return false;
  }
  return resting;
}

// The host restores these adjectives per copy, including loose foods (0x5e2d6e).
function motionFields(field) {
  const adjective = i => field(0x220 + 4 * i);
  return {friction: adjective(10), gravity: adjective(21), floorOffset: adjective(22), elasticity: adjective(26)};
}

const busyToy = item => Boolean(item?.dataset?.babyHolder || item?.dataset?.held ||
  item?.dataset?.moving !== undefined || (item?.id && item.closest?.(".scene")?.dataset?.heldToy === item.id));

function placement(doc, model, field) {
  const {toy, bottle, stuck} = model;
  const {dataset} = toy;
  const copies = bottle ? doc.querySelectorAll?.("[data-nipple-ball]")
    : dataset.toyKind ? doc.querySelectorAll?.(`[data-toy-kind="${dataset.toyKind}"]`) : null;
  const copyBusy = item => bottle ? item?.dataset?.nippleBall !== undefined && busyToy(item)
    : item?.dataset?.toyKind === dataset.toyKind && busyToy(item);
  if (busyToy(toy) || Array.from(copies ?? []).some(copyBusy)) return;
  const box = savedBox(field);
  if (!box) return;
  const adjective = i => field(0x220 + 4 * i);
  const record = motionFields(field);
  if (record.gravity < 0 || record.gravity > 100) delete record.gravity;
  if (Math.abs(record.floorOffset) > toy.ownerSVGElement.viewBox.baseVal.height) delete record.floorOffset;
  let selector = bottle ? "rect" : "[data-toy-rest]";
  if (toy.planPlant) {
    const {frame, ...plant} = toy.planPlant();
    record.rect = bounds(toy, frame, box);
    return record.rect ? {...record, size: adjective(8), ...plant} : null;
  }
  if (stuck !== undefined) {
    record.stuck = stuck;
    selector = stuck ? '[data-toy-frame="Stuck"]' : '[data-toy-frame="RestingA"]';
    if (stuck) box.splice(0, 4, field(0x2c8), field(0x2cc), field(0x2c8), field(0x2cc));
  } else if (!bottle) {
    record.size = adjective(8);
    if (dataset.toyModule === "Cuckoo Clock" && fallenClock(toy, box)) {
      record.physical = true;
      selector = '[data-toy-frame="RestingA"]';
    }
    // Keep the indices until the toy's initializer selects its own fields.
    if (dataset.toyAdjectives) record.adjectives = Array.from({length: 39}, (_, index) => adjective(index));
    const page = field(0x2c0);
    if (dataset.toyModule?.endsWith(" Book") && page >= 1 && page <= 5) record.page = page;
  }
  record.rect = bounds(toy, toy.querySelector(selector), box);
  return record.rect ? record : null;
}

function membership(current, key) {
  if (!current.has(key)) return {away: [], copies: []};
  try {
    const saved = JSON.parse(current.get(key));
    if ([saved.away, saved.copies].every(list => Array.isArray(list) && list.every(id => typeof id === "string"))) {
      return saved;
    }
  } catch {
    // Leave an unreadable list intact, even if the new file holds a single toy.
  }
  throw new Error("A saved toy list is unreadable. The rooms have not changed.");
}

const kitchenKind = name => /^\\resource\\toyz\\([a-z]+(?: [a-z]+)*)\.toy$/.exec(name)?.[1].replaceAll(" ", "-");
const cabinets = {fridge: [0, 9], freezer: [9, 3], l: [12, 1], m: [13, 1]};

async function readShelves(cabinet, file, shelves) {
  const [first, count] = cabinets[cabinet];
  if (file.size !== count * BYTES || shelves.has(first)) {
    throw new Error("Choose one complete file per Kitchen cabinet.");
  }
  const bytes = await file.arrayBuffer(), decoder = new TextDecoder("ascii");
  for (let i = 0; i < count; i++) {
    const record = new Uint8Array(bytes, i * BYTES, BYTES);
    const end = record.subarray(0, 260).indexOf(0);
    // Only an explicit empty record clears the slot. An unrecognized item
    // leaves the corresponding first-fill item alone.
    const view = new DataView(bytes, i * BYTES, BYTES);
    const field = at => view.getInt32(at, true);
    let item;
    if (record.every(byte => !byte)) item = null;
    else if (end > 0 && field(0x208) === 0) {
      const name = decoder.decode(record.subarray(0, end)).toLowerCase();
      const kind = kitchenKind(name);
      item = {name, kind, field};
      // SpriteCabinet calls FillAlpoInfo on this slot (0x65c317). A name alone
      // identifies the item but gives no motion settings to a feeding toy.
      const type = kind === "milk-bottle" ? 36 : kind === "spoon" ? 50 : 8;
      if (field(0x220) === 6 && field(0x228) === type) item.motion = motionFields(field);
    }
    shelves.set(first + i, item);
  }
}

// All selected rooms share a copy of the membership lists. A visiting toy and
// one at home can need different copies of the same model in a single import.
export async function roomToyPlan(doc, files, current) {
  const hosts = new Map(), shelves = new Map(), changes = new Map(), placed = [];
  let skipped = 0, extraLists = false;
  for (const file of files) {
    const filename = file.name.toLowerCase();
    // Selecting Resource/Keys also picks up container contents a second time
    // in Limbo, and the closet catalogue has no room positions.
    if (filename === "host limbo's alpoinfo.lkv" || filename === "toy closet's nameinfo.lkv") {
      extraLists = true;
      continue;
    }
    const cabinet = /^c kitchen_(fridge|freezer|l|m)_cabinet\.flm's sprites\.lkv$/.exec(filename);
    if (cabinet) {
      await readShelves(cabinet[1], file, shelves);
      continue;
    }
    const room = BABYZ_ROOMS.find(name => filename === "host " + name.toLowerCase() + "'s alpoinfo.lkv");
    if (!room || !file.size || file.size % BYTES || file.size > BYTES * 256) {
      throw new Error("Choose complete Host AlpoInfo.lkv files for playable rooms, with up to 256 records each.");
    }
    if (hosts.has(room)) throw new Error("Choose one file for the " + room + ".");
    hosts.set(room, file);
  }
  if (shelves.size && !hosts.has("Kitchen")) hosts.set("Kitchen", null);
  if (!hosts.size) throw new Error("Choose a playable room or a Kitchen cabinet.");
  // A travelling Spoon, bottle or jar is in the destination's Host file.
  // Build one inventory across the batch. A previous visit always wins.
  const fridge = !current.has(BABYZ_KITCHEN_FOODS) && doc.getElementById("kitchen-fridge");
  let inventory;
  for (const [room, file] of hosts) {
    const plan = await planRoom(doc, room, file, current, room === "Kitchen" ? shelves : new Map(), fridge, inventory);
    if (plan.inventory) inventory = plan.inventory;
    const items = [];
    if (plan.count) items.push(plan.count + (plan.count === 1 ? " toy" : " toys"));
    if (plan.stains) items.push(plan.stains + (plan.stains === 1 ? " food stain" : " food stains"));
    if (plan.slots) items.push(plan.slots + (plan.slots === 1 ? " cabinet slot" : " cabinet slots"));
    if (items.length) placed.push(items.join(", ") + " in the " + room);
    skipped += plan.skipped;
    for (const [key, value] of plan.changes) {
      current.set(key, value);
      changes.set(key, value);
    }
  }
  if (inventory) changes.set(BABYZ_KITCHEN_FOODS, JSON.stringify(inventory));
  if (!changes.size) {
    if (shelves.size && current.has(BABYZ_KITCHEN_FOODS)) {
      throw new Error("This Kitchen already has a saved inventory. Its food and cabinets stay unchanged.");
    }
    throw new Error("No new toys or stains to place. Saved and unsupported items stay unchanged.");
  }
  return {changes, placed: placed.join(", "), skipped, extraLists};
}

function savedBottleInRoom(current, room) {
  if (room === "Nursery") {
    if (!current.has(BABYZ_KITCHEN_FOODS)) return false;
    try {
      const milk = JSON.parse(current.get(BABYZ_KITCHEN_FOODS))?.find?.(entry => entry?.id === "milk-bottle");
      return Boolean(milk?.room?.some?.(place => place?.chest === undefined && place?.area === "Nursery"));
    } catch {
      return true;
    }
  }
  const raw = current.get("babyz:Nursery:toy:nursery-milk-bottle");
  if (!raw) return false;
  try {
    const saved = JSON.parse(raw);
    return !saved?.away && saved?.chest === undefined && saved?.destination === room;
  } catch {
    return false;
  }
}

async function planRoom(doc, room, file, current, shelves, fridge, inventory) {
  const bytes = file ? await file.arrayBuffer() : new ArrayBuffer(0);
  const {models, plants, blocks} = modelsFor(doc, room);
  const bottleHere = savedBottleInRoom(current, room);
  const lists = new Map(), changes = new Map(), decoder = new TextDecoder("ascii");
  function members(home) {
    const list = "babyz:" + home + ":toys";
    if (!lists.has(list)) lists.set(list, membership(current, list));
    return lists.get(list);
  }
  function alreadyPlaced({toy, home}) {
    const {away, copies} = members(home), key = "babyz:" + home + ":toy:";
    const id = toy.id, returned = away.includes(id);
    // Never move or bring back the original toy to make room for an import.
    if (home === room && (returned || current.has(key + id))) return true;
    function here(entry) {
      try {
        const saved = JSON.parse(current.get(key + entry));
        return (saved.chest === undefined && BABYZ_ROOMS.includes(saved.destination) ? saved.destination : home) === room;
      } catch {
        return true;
      }
    }
    if (!returned && current.has(key + id) && here(id)) return true;
    // A copy keeps its home key when it travels. Only previous copies count,
    // since the same file can have several toys with one session number.
    return copies.some(copy => copy.startsWith(id + "-closet-") && !changes.has(key + copy) && here(copy));
  }
  function place(model, field, slot) {
    const {home, toy} = model, id = toy.id, key = "babyz:" + home + ":toy:";
    const record = placement(doc, model, field);
    if (!record) return false;
    if ((model.sources ?? [model]).some(alreadyPlaced)) return false;
    const list = "babyz:" + home + ":toys", {copies} = members(home);
    const prefix = id + "-closet-";
    let entry = id;
    if (model.treat || toy.planPlant || toy.dataset.toyKind === "block" || home !== room ||
        toy.dataset.closetModel !== undefined || changes.has(key + id)) {
      if (!model.copies) return false;
      let number = 1;
      while (current.has(key + prefix + number) || copies.includes(prefix + number)) number++;
      entry = prefix + number;
      copies.push(entry);
      changes.set(list, JSON.stringify(lists.get(list)));
      if (home !== room) record.destination = room;
    }
    if (slot !== undefined) record.shelf = slot;
    changes.set(key + entry, JSON.stringify(record));
    return true;
  }
  const stains = [], stainKey = "babyz:" + room + ":stains";
  const scene = [...doc.querySelectorAll(".scene")].find(node => node.dataset.room === room);
  const food = new Map();
  let count = 0;
  for (let offset = 0; offset < bytes.byteLength; offset += BYTES) {
    const view = new DataView(bytes, offset, BYTES), field = at => view.getInt32(at, true);
    // Host loads type 29 by colour and variant, independently of the toy module and class.
    if (field(0x2bc) === 29) {
      if (current.has(stainKey) || stains.length >= 20) continue;
      const box = savedBox(field);
      if (!box) continue;
      const point = [Math.trunc((box[0] + box[2]) / 2), Math.trunc((box[1] + box[3]) / 2)];
      const mark = {color: field(0x2c0), floor: field(0x2c4) !== 0, variant: field(0x2cc), point};
      if (scene?.acceptsStain?.(mark)) stains.push(mark);
      continue;
    }
    const number = field(0x208), type = field(0x228);
    const plant = number === 1 && type === 52;
    if (!plant && type !== 55 && number !== 0) continue;
    const path = new Uint8Array(bytes, offset, 260), end = path.indexOf(0);
    if (end < 0) continue;
    const name = decoder.decode(path.subarray(0, end)).toLowerCase();
    if (type === 55) {
      // Class zero is the box. GetNewTrea requests cracker classes 1–4 (RVA 0x2080)
      // or cookie class 1 (RVA 0x1750). A box can travel before the snack comes out.
      const cracker = name === pathOf("Cracker Box") && number >= 1 && number <= 4;
      const cookie = name === pathOf("Cookie Jar") && number === 1;
      if ((!cracker && !cookie) || (room !== "Kitchen" && !doc.getElementById("babyz-chest"))) continue;
      const toy = doc.getElementById(cracker ? "kitchen-cracker-" + number : "kitchen-cookie");
      if (toy?.dataset.toyKind !== (cracker ? "cracker" : "cookie")) continue;
      if (place({toy, home: "Kitchen", copies: true, treat: true}, field)) count++;
      continue;
    }
    let model = (plant ? plants : models).get(name);
    if (plant && !model) continue;
    if (name === pathOf("Block") && type === 6 && blocks.length) {
      // InitToyResources chooses a new design even on restore. The room file
      // has no per-block save fields (slots +0x1ac and +0x1b0, VA 0x40e570).
      const index = (Math.floor(Math.random() * 32768) >> 2) % blocks.length;
      model = {...blocks[index], sources: blocks, copies: true};
    }
    if (room === "Kitchen" && name === pathOf("Kitchen Magnet") && field(0x2bc) === 33) {
      const letter = ["b1", "b2", "a", "y", "z"][field(0x2c4)];
      const toy = letter && doc.getElementById("kitchen-magnet-" + letter);
      if (toy) model = {toy, home: room, stuck: field(0x2c0) !== 0};
    }
    if (name === pathOf("Milk Bottle") && bottleHere) continue;
    // A first Nursery bottle has its own save key. Extra bottles share
    // the travelling inventory with the ones taken out of the fridge.
    if (!model || (model.bottle && changes.has("babyz:Nursery:toy:" + model.toy.id))) {
      // Kitchen shelf foods use the module's lower-case name with spaces replaced by dashes.
      const kind = fridge && kitchenKind(name);
      const box = kind && savedBox(field);
      if (box) {
        if (!food.has(kind)) food.set(kind, []);
        const center = [Math.trunc((box[0] + box[2]) / 2), Math.trunc((box[1] + box[3]) / 2)];
        food.get(kind).push({center, ...motionFields(field)});
      }
      continue;
    }
    if (place(model, field)) count++;
  }
  function visitor({name, field}, slot, pictures) {
    const model = models.get(name);
    // A Pink Rag Doll can belong to the Kitchen and still use its own shelf picture.
    return model && pictures.has(model.toy.dataset.toyKind) && place(model, field, slot);
  }
  const planned = fridge && (food.size || shelves.size) && fridge.planFoods?.(food, shelves, room, inventory, visitor);
  if (planned) count += planned.count;
  if (stains.length) changes.set(stainKey, JSON.stringify(stains));
  const slots = planned?.slots ?? 0;
  return {changes, count, slots, inventory: planned?.entries, stains: stains.length,
    skipped: bytes.byteLength / BYTES + shelves.size - count - stains.length - slots};
}
