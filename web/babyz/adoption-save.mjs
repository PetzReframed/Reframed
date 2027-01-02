// Build a solo save from one validated house adoption. A native import always
// keeps its own stream, including any other baby, unknown records and portraits.
import {adoptionBody} from "./adoption-body.mjs";
import {adoptionLinez, adoptionLinezFromSections} from "./adoption-cache.mjs";
import {adoptionTail} from "./adoption-tail.mjs";
import {adoptionDraws, adoptionTraits} from "./adoption-traits.mjs";
import {encodeWordMemory, nativeWardrobe} from "./care-fields.mjs";
import {createWardrobe} from "./clothing.mjs";
import {adoptionUuid, frameBabySave} from "./save-copy.mjs";
import {savedBabyLayout} from "./save-layout.mjs";
import {HOUSE_SAVE_BYTES} from "./storage.mjs";

function careRecord({baby, development, diaper, illness, favoriteToy, favoriteFood}, marks, draw, adoptedTime) {
  const spots = illness?.spots, clock = development.diaperClock;
  if (spots && marks.length !== 17) throw new Error("This appearance cannot carry the baby's spots.");
  const sizes = spots ? marks.map(([, size], i) => spots[i] === "1" ? -size : size) : [];
  const paints = spots ? marks.map(([i]) => i) : [];
  const hated = baby.dislikedFood == null ? [] : [baby.dislikedFood];
  const marker = new TextEncoder().encode("pfmagic1\0");
  const growthAndSpots = 16 + 9 + 8 + sizes.length * 8;
  const preferences = 33 + 16 + hated.length * 4 + 8 + 256;
  const bytes = new Uint8Array(growthAndSpots + preferences + marker.length + 12);
  const view = new DataView(bytes.buffer);
  let at = 0;
  function integers(...values) {
    for (const value of values) {
      if (!Number.isInteger(value) || value < -0x80000000 || value > 0x7fffffff) {
        throw new Error("The baby's progress is outside the saved game's range.");
      }
      view.setInt32(at, value, true);
      at += 4;
    }
  }
  // Before the first biorhythm update, use LoadBabyBiorhythms' initial draw
  // (0x58c5dc). A recorded zero means the countdown has actually expired.
  function firstCountdown() {
    const range = (draw() >> 2) % 100 < 20 ? 4 : 29;
    return (2 + (draw() >> 2) % range) * 840;
  }
  integers(...development.stages, clock?.countdown ?? firstCountdown());
  bytes[at++] = diaper ?? 0;
  integers(clock?.time ?? 0, sizes.length, ...sizes, paints.length, ...paints, development.visits);
  bytes[at++] = Number(illness?.sick ?? false);
  // Keep the old transfer defaults for adoptions saved before food choices carried a time.
  const food = favoriteFood?.concept ?? favoriteFood ?? -1;
  const foodTime = favoriteFood?.time ?? (food === -1 ? adoptedTime : baby.care.savedTime);
  integers(baby.initialFatness, favoriteToy?.concept ?? -1, favoriteToy?.time ?? adoptedTime,
           food, foodTime, -1, adoptedTime);
  integers(0, 0, 0, hated.length, ...hated);
  integers(0, 0); // The house adds known playmates after dressing the baby.
  at += 256; // Two remembered garment names, filled by nativeWardrobe.
  bytes.set(marker, at);
  at += marker.length;
  // Match the saved sex flag to the house’s explicit Boy or Girl selection.
  bytes[at] = Number(/GX?$/.test(baby.appearance));
  // The other flags, veterinary history and ancestry start empty.
  return bytes;
}

export function adoptionSave(data, {cache, sections, portrait, catalog, words, allowLongName = false}) {
  const {baby, id} = data;
  const {record, marks} = sections
    ? adoptionLinezFromSections(sections, baby.seed)
    : adoptionLinez(cache, baby.appearance, baby.seed);
  const uuid = adoptionUuid(id);
  // InitNewBabySprite stamps these clocks once, separately from SaveAnAdoptedPet's last save time.
  const adoptedTime = baby.adoptedTime ?? baby.care.savedTime, counter = Number.parseInt(id.slice(8, 16), 16);
  const draw = adoptionDraws(counter);
  const bodyStart = adoptionBody(data, baby.seed, draw, {adoptedTime, counter});
  const tail = adoptionTail(uuid, draw, adoptedTime, data.familiar);
  const parts = [
    bodyStart,
    record, encodeWordMemory(words), careRecord(data, marks, draw, adoptedTime),
    adoptionTraits(adoptionDraws(Number.parseInt(id.slice(0, 8), 16))),
    tail,
  ];
  const body = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let at = 0;
  for (const part of parts) {
    body.set(part, at);
    at += part.length;
  }
  // SavePetzInfo accepts 3000 through 3999 (0x591168). The destination game
  // reassigns a duplicate. Choose the same number on repeat downloads.
  const sessionId = 3000 + Number.parseInt(id.slice(16, 24), 16) % 1000;
  const save = frameBabySave({id, baby, sessionId, body, portrait, allowLongName});
  const layout = savedBabyLayout(save);
  if (!layout?.wardrobeAt || save.length > HOUSE_SAVE_BYTES) throw new Error("Invalid Babyz transfer layout.");
  const wardrobe = nativeWardrobe(save, layout.spotLists, String(layout.wardrobeAt), catalog);
  let clothes = data.clothes;
  if (!clothes) {
    const fresh = createWardrobe({garments: catalog, worn: []}, 0);
    fresh.need();
    clothes = fresh.state();
  }
  const dressed = wardrobe?.dress(save, clothes);
  if (!dressed || !savedBabyLayout(dressed)) throw new Error("The outfit cannot be written to this baby.");
  return dressed;
}
