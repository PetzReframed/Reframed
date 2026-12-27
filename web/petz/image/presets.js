// Curated clip presets, camera angles/trajectories, [Head Shot] parsing, and standing-loop
// classification for Petz Image Maker (port addition, web/petz/image).

import { lnzSections } from "../custom-breed-file.js";
import { NATIVE_BASE_BODY_AREAS } from "../native-lnz-ball-groups.js";
import { decodeRawBallFrame } from "../raw-frame-data.js";

export const IMAGE_LIMITS = Object.freeze({
  maxSide: 512,
  maxScaledSide: 1280,
  maxBackgroundSide: 1024,
  maxBackgroundBytes: 16 * 1024 * 1024,
  maxJxlPixels: 1_048_576,
  maxPets: 10,
  minPetScale: 0.5,
  maxPetScale: 4,
  pixelBudget: 2_000_000,
  maxFrames: 180,
  minDelay: 2,
  maxDelay: 100,
  defaultDelay: 5,
});

export const GIF_LIMITS = IMAGE_LIMITS;

// Classic (1024 × 768) Petz 5 playscenes from the native application bundle.
export const PETZ5_PLAYSCENES = Object.freeze([
  Object.freeze({ id: "family", label: "Family Room", variants: Object.freeze({ day: "FAMILYROOM", night: "FAMILYROOMN", rain: "FAMILYROOMR" }) }),
  Object.freeze({ id: "adoption", label: "Adoption Center", variants: Object.freeze({ day: "ADOPTIONCENTER", night: "ADOPTIONCENTERN", rain: "ADOPTIONCENTERR" }) }),
  Object.freeze({ id: "nursery", label: "Nursery", variants: Object.freeze({ day: "NURSERY", night: "NURSERYN" }) }),
  Object.freeze({ id: "kitchen", label: "Kitchen", variants: Object.freeze({ day: "KITCHEN", night: "KITCHENN" }) }),
  Object.freeze({ id: "backYard", label: "Back Yard", variants: Object.freeze({ day: "BACKYARD", night: "BACKYARDN", rain: "BACKYARDR" }) }),
  Object.freeze({ id: "beach", label: "Beach", variants: Object.freeze({ day: "BEACH", night: "BEACHN", rain: "BEACHR" }) }),
  Object.freeze({ id: "snowScene", label: "Snow Scene", variants: Object.freeze({ day: "SNOWSCENE", night: "SNOWSCENEN" }) }),
  Object.freeze({ id: "southSeas", label: "South Seas", variants: Object.freeze({ day: "SOUTHSEAS", night: "SOUTHSEASN", rain: "SOUTHSEASR" }) }),
  Object.freeze({ id: "arabia", label: "Arabia", variants: Object.freeze({ day: "ARABIA", night: "ARABIAN" }) }),
  Object.freeze({ id: "asianTemple", label: "Asian Temple", variants: Object.freeze({ day: "ASIANTEMPLE", night: "ASIANTEMPLEN", rain: "ASIANTEMPLER" }) }),
  Object.freeze({ id: "circus", label: "Circus", variants: Object.freeze({ day: "CIRCUS", night: "CIRCUSN" }) }),
  Object.freeze({ id: "fantasyCastle", label: "Fantasy Castle", variants: Object.freeze({ day: "FANTASYCASTLE", night: "FANTASYCASTLEN" }) }),
  Object.freeze({ id: "hauntedMansion", label: "Haunted Mansion", variants: Object.freeze({ day: "HAUNTEDMANSION" }) }),
  Object.freeze({ id: "salon", label: "Salon", variants: Object.freeze({ day: "SALON", night: "SALONN", rain: "SALONR" }) }),
  Object.freeze({ id: "wildWest", label: "Wild West", variants: Object.freeze({ day: "WILDWEST", night: "WILDWESTN" }) }),
]);

// Classic (1024 × 768) Petz 4 playscenes from the restored-rooms inventory.
export const PETZ4_PLAYSCENES = Object.freeze([
  Object.freeze({ id: "Family Room", label: "Family Room" }),
  Object.freeze({ id: "Adoption Center", label: "Adoption Center" }),
  Object.freeze({ id: "Kitchen", label: "Kitchen" }),
  Object.freeze({ id: "Back Yard", label: "Back Yard" }),
  Object.freeze({ id: "Beach", label: "Beach" }),
  Object.freeze({ id: "Clothes Closet", label: "Clothes Closet" }),
  Object.freeze({ id: "Toy Closet", label: "Toy Closet" }),
  Object.freeze({ id: "Snow Scene", label: "Snow Scene" }),
  Object.freeze({ id: "Snow SceneTrn", label: "Snow Scene (Training)" }),
  Object.freeze({ id: "South Seas Island", label: "South Seas Island" }),
  Object.freeze({ id: "South Seas IslandTrn", label: "South Seas Island (Training)" }),
  Object.freeze({ id: "Arabia", label: "Arabia" }),
  Object.freeze({ id: "ArabiaTrn", label: "Arabia (Training)" }),
  Object.freeze({ id: "Gypsy Circus", label: "Gypsy Circus" }),
  Object.freeze({ id: "Gypsy CircusTrn", label: "Gypsy Circus (Training)" }),
  Object.freeze({ id: "Wild West", label: "Wild West" }),
  Object.freeze({ id: "Wild WestTrn", label: "Wild West (Training)" }),
]);

// Oddballz playpen backgrounds (default Logo tile plus all 33 stock playpens).
export const ODDBALLZ_PLAYSCENES = Object.freeze([
  Object.freeze({ id: "Logo", label: "Logo" }),
  Object.freeze({ id: "AGAR", label: "Agar" }),
  Object.freeze({ id: "AREA_51", label: "Area 51" }),
  Object.freeze({ id: "BIOLAB", label: "Biolab" }),
  Object.freeze({ id: "BULLSEYE", label: "Bullseye" }),
  Object.freeze({ id: "CLOUDS", label: "Clouds" }),
  Object.freeze({ id: "DARKRAIN", label: "Dark Rain" }),
  Object.freeze({ id: "DOTS", label: "Dots" }),
  Object.freeze({ id: "EMERALD", label: "Emerald" }),
  Object.freeze({ id: "FLOWER", label: "Flower" }),
  Object.freeze({ id: "GRN_SAND", label: "Green Sand" }),
  Object.freeze({ id: "GRY_SAND", label: "Gray Sand" }),
  Object.freeze({ id: "JADE", label: "Jade" }),
  Object.freeze({ id: "LAVALAMP", label: "Lava Lamp" }),
  Object.freeze({ id: "LAVENDER", label: "Lavender" }),
  Object.freeze({ id: "LIGHTS", label: "Lights" }),
  Object.freeze({ id: "LILAC", label: "Lilac" }),
  Object.freeze({ id: "NIGHTSKY", label: "Night Sky" }),
  Object.freeze({ id: "NON_SKID", label: "Non-Skid" }),
  Object.freeze({ id: "ODD_MOON", label: "Odd Moon" }),
  Object.freeze({ id: "ODDBALL1", label: "Oddball 1" }),
  Object.freeze({ id: "ODDBALL2", label: "Oddball 2" }),
  Object.freeze({ id: "ODDBALL3", label: "Oddball 3" }),
  Object.freeze({ id: "ODDBALL4", label: "Oddball 4" }),
  Object.freeze({ id: "ODDBALL5", label: "Oddball 5" }),
  Object.freeze({ id: "OIC", label: "OIC" }),
  Object.freeze({ id: "PATIO", label: "Patio" }),
  Object.freeze({ id: "PLAIN", label: "Plain" }),
  Object.freeze({ id: "PLANET_Z", label: "Planet Z" }),
  Object.freeze({ id: "RUBY", label: "Ruby" }),
  Object.freeze({ id: "SAND", label: "Sand" }),
  Object.freeze({ id: "SQUARES", label: "Squares" }),
  Object.freeze({ id: "XENA", label: "Xena" }),
  Object.freeze({ id: "YELLOW", label: "Yellow" }),
]);

// Classic (1024 × 768) Babyz house rooms from the Babyz asset bundle.
export const BABYZ_PLAYSCENES = Object.freeze([
  Object.freeze({ id: "playroom", label: "Playroom" }),
  Object.freeze({ id: "nursery", label: "Nursery" }),
  Object.freeze({ id: "kitchen", label: "Kitchen" }),
  Object.freeze({ id: "family-room", label: "Family Room" }),
  Object.freeze({ id: "clothes-closet", label: "Clothes Closet" }),
  Object.freeze({ id: "attic", label: "Attic" }),
  Object.freeze({ id: "back-yard", label: "Back Yard" }),
]);

export const NEUTRAL_EYES = Object.freeze({
  leftClosure: 20,
  rightClosure: 20,
  leftSlant: 10,
  rightSlant: 10,
});

export const EYE_EXPRESSIONS = Object.freeze([
  "portrait", "normal", "wide", "pleased", "sad", "mean", "tired", "closed",
]);

export const VIEW_PRESETS = Object.freeze({
  portrait: null,
  front: Object.freeze({ yaw: 0, pitch: 0, roll: 0 }),
  "three-quarter": Object.freeze({ yaw: 32, pitch: 0, roll: 0 }),
  left: Object.freeze({ yaw: -64, pitch: 0, roll: 0 }),
  right: Object.freeze({ yaw: 64, pitch: 0, roll: 0 }),
  back: Object.freeze({ yaw: 128, pitch: 0, roll: 0 }),
});

// Default [Head Shot] rows for pets whose adult definition omits one (such as Bunny),
// matching the shipped Calico (cat skeleton) and German Shepherd (dog skeleton).
const SPECIES_HEAD_SHOTS = Object.freeze({
  cat: Object.freeze(["0", "51", "0", "0", "-51", "0", "0", "29 29", "17 17", "0 0"]),
  dog: Object.freeze(["0", "51", "0", "3", "-51", "5", "8", "35 35", "23 23", "0 0"]),
});

export const CURATED_CLIPS = Object.freeze({
  cat: Object.freeze([
    Object.freeze({ id: "stretch", label: "Stretch", clip: 91 }),
    Object.freeze({ id: "idle", label: "Idle", clip: 0 }),
    Object.freeze({ id: "walk", label: "Walk", clip: 384, start: 10, end: 30, inPlace: true }),
    Object.freeze({ id: "walk-loop", label: "Walk (short cycle)", clip: 104, start: 0, end: 18, inPlace: true }),
    Object.freeze({ id: "pet", label: "Petted", clip: 191 }),
    Object.freeze({ id: "play", label: "Play", clip: 442 }),
    Object.freeze({ id: "chew", label: "Investigate", clip: 300 }),
    Object.freeze({ id: "drink", label: "Drink", clip: 312 }),
    Object.freeze({ id: "carry", label: "Picked up", clip: 243, start: 13, end: 26 }),
  ]),
  dog: Object.freeze([
    Object.freeze({ id: "wag", label: "Tail wag", clip: 427 }),
    Object.freeze({ id: "idle", label: "Idle", clip: 0 }),
    Object.freeze({ id: "walk", label: "Walk", clip: 390, start: 15, end: 30, inPlace: true }),
    Object.freeze({ id: "pet", label: "Petted", clip: 61 }),
    Object.freeze({ id: "play", label: "Play", clip: 377 }),
    Object.freeze({ id: "chew", label: "Shake toy", clip: 21 }),
    Object.freeze({ id: "fetch", label: "Fetch", clip: 246 }),
    Object.freeze({ id: "give", label: "Drop toy", clip: 146 }),
    Object.freeze({ id: "drink", label: "Drink", clip: 338 }),
    Object.freeze({ id: "carry", label: "Picked up", clip: 294, start: 21, end: 39 }),
  ]),
});

export function wrapTurn(value) {
  const n = Math.round(Number(value) || 0);
  return (((n + 128) % 256) + 256) % 256 - 128;
}

export function degreesToTurn(degrees) {
  const value = Math.round((Number(degrees) || 0) * 256 / 360);
  return Math.max(-128, Math.min(128, value));
}

export function turnToDegrees(turn) {
  return Math.round((Number(turn) || 0) * 360 / 256);
}

function leadingNumbers(line) {
  const prefix = /^[\s,\d.+-]+/.exec(line ?? "");
  return prefix ? Array.from(prefix[0].matchAll(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g), m => Number(m[0])) : [];
}

function parseHeadShotRows(rows, source) {
  const row = (index, count) => {
    const values = leadingNumbers(rows[index]).slice(0, count);
    if (values.length !== count || !values.every(Number.isInteger)) return null;
    return values;
  };
  const frame = row(0, 1);
  const body = [1, 2, 3].map(i => row(i, 1));
  const head = [4, 5, 6].map(i => row(i, 1));
  const closure = row(7, 2);
  const slant = row(8, 2);
  const gaze = row(9, 2);
  if (!frame || body.some(v => !v) || head.some(v => !v) || !closure || !slant || !gaze) return null;
  const [rightClosure, leftClosure] = closure;
  const [rightSlant, leftSlant] = slant;
  const [gx, gy] = gaze;
  return {
    source,
    frame: frame[0],
    actorRotation: { yaw: wrapTurn(body[0][0]), pitch: wrapTurn(body[1][0]), roll: wrapTurn(body[2][0]), tilt: 0 },
    headRotation: [wrapTurn(head[0][0]), wrapTurn(head[1][0]), wrapTurn(head[2][0])],
    eyelids: {
      leftClosure: Math.max(0, Math.min(100, leftClosure)),
      rightClosure: Math.max(0, Math.min(100, rightClosure)),
      leftSlant: Math.max(-100, Math.min(100, leftSlant)),
      rightSlant: Math.max(-100, Math.min(100, rightSlant)),
    },
    gaze: gx || gy ? { mode: 1, x: gx, y: gy } : null,
  };
}

export function parseHeadShot(adult, species) {
  const bytes = adult instanceof Uint8Array
    ? adult
    : typeof adult === "string"
      ? new TextEncoder().encode(adult)
      : null;
  const own = adult instanceof Map ? adult.get("head shot") : bytes ? lnzSections(bytes).get("head shot") : null;
  if (own) {
    const parsed = parseHeadShotRows(own, "definition");
    if (parsed) return parsed;
  }
  return parseHeadShotRows(SPECIES_HEAD_SHOTS[species === "dog" ? "dog" : "cat"], "species");
}

// Build a seamless frame + camera schedule across one or more whole animation cycles.
export function buildFrameSchedule({
  clipFrames,
  start = 0,
  end = clipFrames,
  motion = "still",
  baseYaw = 0,
  pitch = 0,
  roll = 0,
  maxFrames = GIF_LIMITS.maxFrames,
}) {
  if (!Number.isInteger(clipFrames) || clipFrames < 1) {
    throw RangeError("A clip needs at least one frame.");
  }
  const from = Math.max(0, Math.min(clipFrames - 1, Math.trunc(start)));
  const to = Math.max(from + 1, Math.min(clipFrames, Math.trunc(end)));
  const sliceLength = to - from;
  const cap = Math.max(1, Math.trunc(maxFrames));
  const clampedPitch = Math.max(-128, Math.min(128, Math.round(pitch)));
  const clampedRoll = Math.max(-128, Math.min(128, Math.round(roll)));

  let cycles = 1;
  let total = Math.min(sliceLength, cap);
  let truncated = sliceLength > cap;

  if (motion === "sway") {
    if (sliceLength < cap) {
      cycles = Math.max(1, Math.min(Math.floor(cap / sliceLength), Math.ceil(40 / sliceLength)));
      total = cycles * sliceLength;
      truncated = false;
    }
  } else if (motion === "spin") {
    if (sliceLength < cap) {
      cycles = Math.max(1, Math.min(Math.floor(cap / sliceLength), Math.ceil(48 / sliceLength)));
      total = cycles * sliceLength;
      truncated = false;
    }
  } else if (motion !== "still") {
    throw RangeError("Unknown camera motion: " + motion);
  }

  const steps = new Array(total);
  for (let i = 0; i < total; i++) {
    let yaw = wrapTurn(baseYaw);
    if (motion === "sway") {
      yaw = wrapTurn(baseYaw + Math.round(25 * Math.sin((2 * Math.PI * i) / total)));
    } else if (motion === "spin") {
      yaw = wrapTurn(baseYaw + Math.round((256 * i) / total));
    }
    steps[i] = {
      frame: from + (i % sliceLength),
      yaw,
      pitch: clampedPitch,
      roll: clampedRoll,
    };
  }
  return { steps, cycles, truncated, start: from, end: to };
}

const STANDING_PARTS = Object.freeze({
  torso: [1],
  head: [8, 11, 12, 15, 17, 18],
  tail: [13],
  paws: [4, 5, 6, 7],
});

function isStandingFrame(points, areas) {
  const paws = new Map([[4, -Infinity], [5, -Infinity], [6, -Infinity], [7, -Infinity]]);
  let ground = -Infinity, top = Infinity, bottom = -Infinity, near = Infinity, far = -Infinity;
  for (let ball = 0; ball < points.length; ball++) {
    const [, y, z] = points[ball];
    const area = areas[ball];
    if (paws.has(area)) {
      if (y > paws.get(area)) paws.set(area, y);
      if (y > ground) ground = y;
    }
    if (area === 1) {
      if (y < top) top = y;
      if (y > bottom) bottom = y;
      if (z < near) near = z;
      if (z > far) far = z;
    }
  }
  const length = far - near;
  for (const y of paws.values()) {
    if (ground - y > 10) return false;
  }
  return 2 * (bottom - top) <= length && 2 * (ground - bottom) >= length;
}

// Identify clips suitable as standing loops (same thresholds as tools/petz/pet_picture/render.mjs).
export function standingLoopClips(directory, readBdt, species) {
  const count = directory.ballCount;
  const areas = NATIVE_BASE_BODY_AREAS[species];
  const members = Object.fromEntries(Object.entries(STANDING_PARTS).map(([part, list]) => [
    part,
    areas.flatMap((area, ball) => (list.includes(area) ? [ball] : [])),
  ]));
  const framesOf = clip => {
    const bytes = readBdt(clip);
    if (!bytes) return null;
    return directory.groups[clip].map(offset => decodeRawBallFrame(bytes, offset, count).points);
  };
  const firstClip = directory.groupEnds.findIndex(end => end > 0);
  const stanceFrames = firstClip >= 0 ? framesOf(firstClip) : null;
  if (!stanceFrames?.length) return new Set();
  const stance = stanceFrames[0];

  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const meanDist = (a, b) => {
    let sum = 0;
    for (let ball = 0; ball < count; ball++) sum += dist(a[ball], b[ball]);
    return sum / count;
  };
  const center = points => [0, 1, 2].map(axis =>
    members.torso.reduce((sum, ball) => sum + points[ball][axis], 0) / members.torso.length);

  const compatible = new Set();
  for (let clip = 0; clip < directory.groups.length; clip++) {
    const len = directory.groups[clip].length;
    if (len < 16 || len > 80) continue;
    const points = framesOf(clip);
    if (!points) continue;
    const first = points[0], last = points[len - 1];
    if (!isStandingFrame(first, areas) || !isStandingFrame(last, areas)) continue;
    if (meanDist(first, stance) > 10 || meanDist(last, stance) > 10) continue;

    const origin = center(first);
    let body = 0, tail = 0, head = 0, paws = 0;
    for (let f = 1; f < len; f++) {
      const c = center(points[f]);
      const shift = [c[0] - origin[0], c[1] - origin[1], c[2] - origin[2]];
      const bodyMove = Math.hypot(shift[0], shift[1], shift[2]);
      if (bodyMove > body) body = bodyMove;
      for (const part of ["tail", "head", "paws"]) {
        const list = members[part];
        let moved = 0;
        for (const ball of list) {
          const p = points[f][ball];
          const q = part === "paws" ? p : [p[0] - shift[0], p[1] - shift[1], p[2] - shift[2]];
          moved += dist(q, first[ball]);
        }
        const avg = moved / list.length;
        if (part === "tail" && avg > tail) tail = avg;
        else if (part === "head" && avg > head) head = avg;
        else if (part === "paws" && avg > paws) paws = avg;
      }
    }
    if (paws <= 30 && body <= 45 && Math.max(tail, head, body) >= 40) compatible.add(clip);
  }
  return compatible;
}
