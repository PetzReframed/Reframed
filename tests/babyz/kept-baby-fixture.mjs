// The babies of the Babyz storage tests (babyz-storage.test.mjs, babyz-backup.test.mjs, babyz-photos.test.mjs), built
// as PetzInfo::SaveAPet writes a save: the header with the baby's name, child type and both checksums, a body laid out as
// PetzInfoPOD::StreamOut writes it and one or two portraits (babyz/feeding.md#care-fields-in-the-save). The body is
// counted here without the care-field module: the marker, 74 packed bytes, a 0x960-byte block, then the nine brain
// values. The rest of the header and a second pfmagic2 inside the body are bytes no reader understands.
import {randomInt} from "node:crypto";

// Generate once per role so repeated saves agree. Initials keep the book order stable, and a four-byte source
// lets the save-copy test grow the name by one byte without changing the original body layout.
const letters = count => Array.from({length: count}, () => String.fromCharCode(97 + randomInt(26))).join("");
export const BABY_NAMES = Object.freeze({
  kept: "K" + letters(3) + " " + letters(4),
  other: "O" + letters(4) + " " + letters(4),
  source: letters(4),
  visitor: "V" + letters(6),
  // BabyPlanDanceSingOrListen compares this exact string at 0x56ab03.
  dancer: "Travolta",
});
export const CARE_OFFSETS = Object.freeze({lastMeal: 0x435 + 9 + 50, saved: 0x435 + 9 + 66, brains: 0x435 + 9 + 74 + 0x960});
const encoder = new TextEncoder();
const cache = encoder.encode("pfmagic1\0Linez cache with pfmagic2\0 inside a field");
// Like the page preparer, give the care reader the offset after the stages and diaper fields.
export const SPOT_LISTS = CARE_OFFSETS.brains + 36 + cache.length + 16 + 9;

function joined(...parts) {
  const bytes = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}

const sum = bytes => bytes.reduce((total, byte) => total + byte, 0) & 0xffff;

function pod({brains = [99, 47, 50, 3, 4, 5, 6, 7, 12], lastMeal = 0, saved = 1_000_000_000, development, savedSeed}) {
  const scalars = Uint8Array.from({length: 74}, (_, index) => index + 1);
  if (development) {
    const time = new DataView(scalars.buffer);
    time.setInt32(1, development.minutes, true);
    time.setInt32(5, development.days, true);
  }
  new DataView(scalars.buffer).setInt32(50, lastMeal, true);
  new DataView(scalars.buffer).setInt32(66, saved, true);
  if (savedSeed !== undefined) new DataView(scalars.buffer).setUint32(70, savedSeed, true);
  const block = Uint8Array.from({length: 0x960}, (_, index) => index * 7 & 0xff);
  const values = new Uint8Array(36);
  brains.forEach((value, index) => new DataView(values.buffer).setInt32(4 * index, value, true));
  return joined(encoder.encode("pfmagic1\0"), scalars, block, values);
}

export function authoredBaby(options = {}) {
  const {bodyEnd = null, illnessData = null, diaperFlag = 0, development,
    wordMemory = [], diaperCountdown = 8400, diaperTime = 998_000_000} = options;
  let body = joined(pod(options), cache);
  if (illnessData) {
    const fields = new Uint8Array(16 + 9);
    const view = new DataView(fields.buffer);
    development?.stages.forEach((stage, i) => view.setInt32(i * 4, stage, true));
    view.setInt32(16, diaperCountdown, true);
    fields[20] = diaperFlag;
    view.setInt32(21, diaperTime, true);
    const words = new Uint8Array(4 * wordMemory.length);
    wordMemory.forEach((value, i) => new DataView(words.buffer).setInt32(4 * i, value, true));
    body = joined(body, words, fields, illnessData);
  }
  // A body that ends early: a save the reader frames but whose brain values are cut off.
  if (bodyEnd !== null) body = joined(encoder.encode("pfmagic1\0"), new Uint8Array(bodyEnd - 0x435 - 9));
  return framedBaby(body, options);
}

function framedBaby(body, {role = "kept", code, loadType = 2, portraits = 1, uuid}) {
  const header = new Uint8Array(0x435).fill(0xa7);
  header.set(encoder.encode(BABY_NAMES[role] + "\0"), 2);
  if (uuid) header.subarray(0x320, 0x330).set(uuid);
  if (code !== undefined) header.subarray(0x330, 0x430).set(encoder.encode(code + "\0"));
  const view = new DataView(header.buffer);
  view.setUint32(0x318, 0x0acb0002, true);
  view.setUint16(0x31c, 0, true);
  view.setUint16(0x31e, sum(body), true);
  view.setInt32(0x431, loadType, true);
  view.setUint16(0x31c, (sum(header.subarray(0, 0x31c)) + sum(header.subarray(0x31e))) & 0xffff, true);
  const portrait = joined(Uint8Array.of(3, 0, 0, 0), encoder.encode("dib"));
  return joined(header, body, encoder.encode("pfmagic2\0"), ...Array(portraits).fill(portrait));
}

// A complete PetzInfo stream with nonempty lists and an embedded portrait marker.
// Frame even a deliberately malformed body with correct checksums.
export function fullBaby({dependent = false, ancestry = false, matchingCaches = true, cacheText = "", trait = [32, 0, -4, 2],
  development = {stages: [0, 1, 6, 4], minutes: 6, days: 2}, diaperFlag = 0, diaperCountdown = 8400,
  diaperTime = 998_000_000, wordMemory = [1, 4, 3, 2, 7, 2], portraits = dependent ? 2 : 1,
  initialFatness = 50, favoriteToys = [], favoriteFoods = [], dislikedToys = [], dislikedFoods = [112],
  relations, throws = [], goalTraits = {}, spriteTraits = {}, associations, editBody = body => body, ...options} = {}) {
  const blank = size => new Uint8Array(size);
  function ints(...numbers) {
    const bytes = blank(4 * numbers.length), view = new DataView(bytes.buffer);
    numbers.forEach((value, i) => view.setInt32(i * 4, value, true));
    return bytes;
  }
  const counted = (...items) => joined(ints(items.length), ...items);
  const rows = (count, size) => joined(ints(count), blank(count * size));
  const text = value => joined(ints(value.length), encoder.encode(value));
  const marker = encoder.encode("pfmagic1\0");
  const colors = joined(ints(202), blank(6), rows(645, 1), rows(15, 4), rows(645, 4), ints(0));
  const appearance = line => joined(encoder.encode("[Texture List]" + line + cacheText), Uint8Array.of(0, 170, 204, 187, 3));
  const clothing = joined(appearance("\n"), appearance(matchingCaches ? "\n" : "\r\n"), ints(6), blank(4116),
    counted(joined(Uint8Array.of(2, 0), text("item"))));
  const spots = Array.from({length: 17}, (_, i) => 2 + i);
  const peers = relations ? counted(...relations.map(({uuid, lastInteraction, value}) =>
    joined(uuid, ints(lastInteraction, value)))) : rows(2, 24);
  const hits = counted(...throws.map(({uuid, lastThrow}) => joined(uuid, ints(lastThrow, 0))));
  const care = joined(ints(...development.stages, diaperCountdown), Uint8Array.of(diaperFlag), ints(diaperTime),
    ints(17, ...spots.map(n => -n), 17, ...spots), ints(3), Uint8Array.of(0), ints(initialFatness, 93, 1000, 111), blank(12),
    ...[favoriteToys, favoriteFoods, dislikedToys, dislikedFoods].map(list => ints(list.length, ...list)),
    peers, hits, blank(256));
  const history = joined(counted(joined(ints(73, 42), rows(1, 4), rows(3, 4))), rows(2, 40));
  const set = joined(rows(43, 15), rows(10, 15), rows(25, 15)), genome = joined(set, set);
  const node = joined(blank(16), text("a"), text(""), text("bc"), blank(13));
  const leaf = joined(node, blank(2)), branch = joined(Uint8Array.of(1), leaf);
  const extra = ancestry ? joined(genome, clothing, node, branch, branch, blank(5)) : blank(0);
  function attitude(row) {
    if (!row) return blank(23);
    const [value, mask, drift, rate, range = 8, weight = 0, mode = 0] = row;
    return joined(ints(value, range), Uint8Array.of(mask), ints(weight), Uint8Array.of(mode, 0), ints(drift, rate));
  }
  const goals = counted(...Array.from({length: 10}, (_, i) => attitude(goalTraits[i] ?? (i ? null : trait))));
  const sprites = counted(...Array.from({length: 43}, (_, i) => attitude(spriteTraits[i])));
  const {keys, values, times, goals: links = [{id: 0, indices: [0, 0]}]} = associations ?? {keys: [{classId: 0, indices: [0]}], values: [0, 0], times: [0]};
  const matrix = joined(counted(...keys.map(({classId, indices, uuid = blank(16)}) =>
    joined(ints(indices.length, ...indices), uuid, ints(classId).subarray(0, 2)))),
    counted(...links.map(({id, indices}) => joined(ints(indices.length, ...indices), ints(id).subarray(0, 2)))),
    ints(values.length, ...values), ints(times.length, ...times), rows(2, 33));
  const comments = joined(encoder.encode("pfmagic3\0"), ints(14), text("field pfmagic2\0"), text(""), ints(9),
    counted(joined(text("entry"), ints(4))));
  const stream = joined(pod({savedSeed: 0, ...options, development}), colors, marker, clothing, ints(...wordMemory), care,
    marker, Uint8Array.of(1, 0, 0, Number(ancestry)), history, genome, extra, marker, sprites, goals,
    matrix, comments);
  const tail = joined(blank(13), rows(0, 24), rows(2, 24), rows(1, 24));
  const child = dependent ? joined(stream, Uint8Array.of(0), tail) : blank(0);
  return framedBaby(editBody(joined(stream, Uint8Array.of(Number(dependent)), child, tail)), {...options, portraits});
}

export async function sha256(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    byte => byte.toString(16).padStart(2, "0")).join("");
}

// A Storage of names and values in memory, in insertion order, as localStorage keeps them.
export function memoryStorage(entries = []) {
  const values = new Map(entries);
  return {
    values,
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

// Two eyes, their irises and an independently sized and dressed body. Pack the pose as #baby-live does.
export function portraitHouse() {
  const palette = Array.from({length: 256}, (_, i) => "#" + i.toString(16).padStart(2, "0").repeat(3));
  palette[17] = "#0a41bc";
  const ball = (diameter, fill, extra) => ({diameter, fill, shown: true, outline: -1, outlineColor: -1,
                                           fuzz: 0, texture: null, ...extra});
  const eye = () => ball(24, 40), iris = () => ball(12, 200, {outline: 3, outlineColor: 125});
  const form = {
    baseBallCount: 6, roll: 0, scales: {points: 256, balls: 256}, outline: true,
    drawSmallBalls: false, drawLinesBeforeBalls: false,
    balls: [eye(), iris(), eye(), iris(), ball(1, 30, {shown: false}), ball(24, 60)],
    eyes: [{eye: 0, iris: 1}, {eye: 2, iris: 3}], head: {neck: 4, balls: [0, 1, 2, 3]},
    attached: {}, addedGroups: [], tears: [], lines: [], textures: [], paintBalls: [], polygons: [],
    thinFat: [[5, -6, 12]],
    spots: [{ball: 5, at: 0, size: 40, direction: [0, 0, -1], project: false, fill: 110, fuzz: 0, texture: null}],
  };
  const lids = {skin: palette[55], upper: palette[75], left: 2};
  const points = [[-17, 0, 0], [-17, 0, -1], [16, 0, 0], [16, 0, -1], [0, 0, 0], [0, 36, 0]];
  const packed = Buffer.alloc(points.length * 9);
  points.forEach((row, i) => row.forEach((value, axis) => packed.writeInt16LE(value, i * 9 + axis * 2)));
  return {...form, palette, lidColors: lids, frames: {1123: {frame: packed.toString("base64")}},
    clothing: {worn: [], textures: [], garments: {Top: {kind: 6, balls: [[5, 80, -1, 0, -1, 0, -1]], paintBalls: []}}},
    appearances: {positions: {}, layers: {}, forms: {AB: {form, lids, headBall: 5, garmentSizes: {},
      sizeDifferences: [0, 0, 0, 0, 0, 0], variants: [[0, "fill", [5], [61, 62, 63]]]}}}};
}
