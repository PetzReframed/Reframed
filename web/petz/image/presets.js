import { lnzSections } from "../custom-breed-file.js";
import { NATIVE_BASE_BODY_AREAS } from "../native-lnz-ball-groups.js";
import { decodeRawBallFrame } from "../raw-frame-data.js";

// Windows 95/98 16-bit USER timer tick (1193182 Hz / 65536 ≈ 54.9254 ms, 18.2 fps)
// delivered for Petz 4's 50 ms SetTimer, versus Petz 5's 50 ms (20 fps) engine rate.
export const PETZ4_ENGINE_DELAY_CS = 65536e2 / 1193182;
export const PETZ5_ENGINE_DELAY_CS = 5;
export const DEFAULT_ENGINE_VERSION = "4";
export const TIMING_STORAGE_KEY = "reframed.image-maker.timing";

export const IMAGE_LIMITS = Object.freeze({
  maxSide: 8192,
  maxScaledSide: 16384,
  maxOutputPixels: 67_108_864,
  maxGifTotalPixels: 480_000_000,
  maxPetChainShotBytes: 192 * 1024 * 1024,
  maxSceneShotBytes: 512 * 1024 * 1024,
  maxPngBytes: 288 * 1024 * 1024,
  maxBackgroundSide: 8192,
  maxBackgroundBytes: 64 * 1024 * 1024,
  maxToyBytes: 64 * 1024 * 1024,
  maxJxlSide: 4096,
  maxJxlPixels: 4_194_304,
  maxPets: 200,
  maxChainSteps: 64,
  maxChainFrames: 1800,
  maxStepRepeat: 20,
  maxStepHold: 180,
  maxChainStartDelay: 600,
  minPetScale: 0.1,
  maxPetScale: 6,
  pixelBudget: 128_000_000,
  maxFrames: 180,
  minDelay: 2,
  maxDelay: 100,
  defaultDelay: PETZ4_ENGINE_DELAY_CS,
});

export const GIF_LIMITS = IMAGE_LIMITS;

export function engineDelayCsForVersion(engine) {
  const v = String(engine ?? "").trim().toLowerCase();
  if (v === "4" || v === "petz4") return PETZ4_ENGINE_DELAY_CS;
  if (v === "5" || v === "petz5") return PETZ5_ENGINE_DELAY_CS;
  return null;
}

export function detectEngineVersionFromDelayCs(delayCs) {
  const cs = Number(delayCs);
  if (!Number.isFinite(cs)) return null;
  if (Math.abs(cs - PETZ5_ENGINE_DELAY_CS) < 1e-4) return "5";
  if (Math.abs(cs - PETZ4_ENGINE_DELAY_CS) < 0.05) return "4";
  return null;
}

export function formatDelaySummary(delayCs) {
  const cs = Number(delayCs);
  const fps = Math.round((100 / cs) * 10) / 10;
  const ms = Number.isInteger(cs) ? cs * 10 : Math.round(cs * 100) / 10;
  return `${fps} fps (${ms} ms)`;
}

export function readStoredTiming(storage) {
  const fallback = { engine: DEFAULT_ENGINE_VERSION, delayCs: PETZ4_ENGINE_DELAY_CS };
  if (!storage || typeof storage.getItem !== "function") return fallback;
  let raw;
  try {
    raw = storage.getItem(TIMING_STORAGE_KEY);
  } catch {
    return fallback;
  }
  if (!raw) return fallback;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fallback;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fallback;
  const byEngine = engineDelayCsForVersion(parsed.engine);
  if (byEngine !== null) {
    return { engine: byEngine === PETZ4_ENGINE_DELAY_CS ? "4" : "5", delayCs: byEngine };
  }
  const num = typeof parsed.delayCs === "number" ? parsed.delayCs : NaN;
  if (!Number.isFinite(num) || num < IMAGE_LIMITS.minDelay || num > IMAGE_LIMITS.maxDelay) {
    return fallback;
  }
  const detected = detectEngineVersionFromDelayCs(num);
  if (detected === "4") return { engine: "4", delayCs: PETZ4_ENGINE_DELAY_CS };
  if (detected === "5") return { engine: "5", delayCs: PETZ5_ENGINE_DELAY_CS };
  return { engine: null, delayCs: Math.round(num) };
}

export function writeStoredTiming(storage, selection) {
  if (!storage || typeof storage.setItem !== "function" || !selection || typeof selection !== "object") {
    return false;
  }
  const byEngine = engineDelayCsForVersion(selection.engine);
  let payload;
  if (byEngine !== null) {
    payload = { engine: byEngine === PETZ4_ENGINE_DELAY_CS ? "4" : "5" };
  } else {
    const num = typeof selection.delayCs === "number" ? selection.delayCs : Number(selection.delayCs);
    if (!Number.isFinite(num) || num < IMAGE_LIMITS.minDelay || num > IMAGE_LIMITS.maxDelay) {
      return false;
    }
    const detected = detectEngineVersionFromDelayCs(num);
    payload = detected ? { engine: detected } : { engine: null, delayCs: Math.round(num) };
  }
  try {
    storage.setItem(TIMING_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

// Classic (1024 × 768) Petz 5 playscenes from the native application bundle.
export const PETZ5_PLAYSCENES = Object.freeze([
  Object.freeze({ id: "family", label: "Family Room", variants: Object.freeze({ day: "FAMILYROOM", night: "FAMILYROOMN", rain: "FAMILYROOMR" }) }),
  Object.freeze({ id: "adoption", label: "Adoption Center", variants: Object.freeze({ day: "ADOPTIONCENTER", night: "ADOPTIONCENTERN", rain: "ADOPTIONCENTERR" }) }),
  Object.freeze({ id: "nursery", label: "Nursery", variants: Object.freeze({ day: "NURSERY", night: "NURSERYN" }) }),
  Object.freeze({ id: "kitchen", label: "Kitchen", variants: Object.freeze({ day: "KITCHEN", night: "KITCHENN" }) }),
  Object.freeze({ id: "backYard", label: "Back Yard", variants: Object.freeze({ day: "BACKYARD", night: "BACKYARDN", rain: "BACKYARDR" }) }),
  Object.freeze({ id: "beach", label: "Beach", variants: Object.freeze({ day: "BEACH", night: "BEACHN", rain: "BEACHR" }) }),
  Object.freeze({ id: "snowScene", label: "Snow", variants: Object.freeze({ day: "SNOWSCENE", night: "SNOWSCENEN" }) }),
  Object.freeze({ id: "southSeas", label: "South Seas", variants: Object.freeze({ day: "SOUTHSEAS", night: "SOUTHSEASN", rain: "SOUTHSEASR" }) }),
  Object.freeze({ id: "arabia", label: "Arabia", variants: Object.freeze({ day: "ARABIA", night: "ARABIAN" }) }),
  Object.freeze({ id: "asianTemple", label: "Asian Temple", variants: Object.freeze({ day: "ASIANTEMPLE", night: "ASIANTEMPLEN", rain: "ASIANTEMPLER" }) }),
  Object.freeze({ id: "circus", label: "Circus", variants: Object.freeze({ day: "CIRCUS", night: "CIRCUSN" }), fixtures: true }),
  Object.freeze({ id: "fantasyCastle", label: "Fantasy Castle", variants: Object.freeze({ day: "FANTASYCASTLE" }) }),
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
  Object.freeze({ id: "Snow Scene", label: "Snow" }),
  Object.freeze({ id: "Snow SceneTrn", label: "Snow Intro" }),
  Object.freeze({ id: "South Seas Island", label: "South Seas" }),
  Object.freeze({ id: "South Seas IslandTrn", label: "South Seas Intro" }),
  Object.freeze({ id: "Arabia", label: "Arabia" }),
  Object.freeze({ id: "ArabiaTrn", label: "Arabia Intro" }),
  Object.freeze({ id: "Gypsy Circus", label: "Circus", fixtures: true }),
  Object.freeze({ id: "Gypsy CircusTrn", label: "Circus Intro" }),
  Object.freeze({ id: "Wild West", label: "Wild West" }),
  Object.freeze({ id: "Wild WestTrn", label: "Wild West Intro" }),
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

// Synchronized two-pet interaction sequences from the Petz 5 combat and social state tables
// (States 82/83 CatFight, States 73/74/75/78 Wrestling, Goal 39 GroomOther, Goal 49 LickNoses,
// and Goal 89 SniffPet). Frame slices are 0-based [start, end) into each species' BHD/BDT clip.
// Attached combat/wrestling bouts lock the responder's belly (UBall 16) to the initiator's
// attachment ball (UBall 20) at a shared 3D origin and world yaw (CheckAlignment 0x4851cb).
// Dialog interactions (Goal 49 LickNoses, Goal 89 SniffPet) run two alternating turns in
// StateMaltoscript (0x504e10): roleA talks while roleB listens, then roleB talks while roleA listens.
export const PAIRED_PETZ_INTERACTIONS = Object.freeze([
  Object.freeze({
    id: "cat-fight",
    label: "Cat fight (full bout)",
    roleA: Object.freeze({
      cat: Object.freeze({ clip: 143, start: 2, end: 36 }),
    }),
    roleB: Object.freeze({
      cat: Object.freeze({ clip: 250, start: 3, end: 37 }),
    }),
    yawA: 0,
    yawB: 0,
    inPlace: false,
    sharedOrigin: true,
    overlapFactor: 0,
  }),
  Object.freeze({
    id: "wrestle-tumble",
    label: "Fight / Wrestle (tumble & pin)",
    roleA: Object.freeze({
      cat: Object.freeze({ clip: 155, start: 0, end: 46 }),
      dog: Object.freeze({ clip: 215, start: 0, end: 46 }),
    }),
    roleB: Object.freeze({
      cat: Object.freeze({ clip: 340, start: 0, end: 46 }),
      dog: Object.freeze({ clip: 352, start: 0, end: 46 }),
    }),
    yawA: 32,
    yawB: 32,
    inPlace: false,
    sharedOrigin: true,
    overlapFactor: 0,
  }),
  Object.freeze({
    id: "wrestle-grapple",
    label: "Fight / Wrestle (grapple & roll)",
    roleA: Object.freeze({
      cat: Object.freeze({ clip: 154, start: 7, end: 46 }),
      dog: Object.freeze({ clip: 214, start: 6, end: 45 }),
    }),
    roleB: Object.freeze({
      cat: Object.freeze({ clip: 339, start: 7, end: 46 }),
      dog: Object.freeze({ clip: 351, start: 7, end: 46 }),
    }),
    yawA: 32,
    yawB: 32,
    inPlace: false,
    sharedOrigin: true,
    overlapFactor: 0,
  }),
  Object.freeze({
    id: "wrestle-pin",
    label: "Fight / Wrestle (pin & shake)",
    roleA: Object.freeze({
      cat: Object.freeze({ clip: 342, start: 1, end: 23 }),
      dog: Object.freeze({ clip: 354, start: 1, end: 23 }),
    }),
    roleB: Object.freeze({
      cat: Object.freeze({ clip: 157, start: 1, end: 23 }),
      dog: Object.freeze({ clip: 217, start: 1, end: 23 }),
    }),
    yawA: 32,
    yawB: 32,
    inPlace: false,
    sharedOrigin: true,
    overlapFactor: 0,
  }),
  Object.freeze({
    id: "wrestle-flip",
    label: "Fight / Wrestle (flip & escape)",
    roleA: Object.freeze({
      cat: Object.freeze({ clip: 341, start: 0, end: 18 }),
      dog: Object.freeze({ clip: 353, start: 0, end: 18 }),
    }),
    roleB: Object.freeze({
      cat: Object.freeze({ clip: 156, start: 2, end: 20 }),
      dog: Object.freeze({ clip: 216, start: 1, end: 19 }),
    }),
    yawA: 32,
    yawB: 32,
    inPlace: false,
    sharedOrigin: true,
    overlapFactor: 0,
  }),
  Object.freeze({
    id: "dog-nip",
    label: "Play nip & takedown",
    roleA: Object.freeze({
      dog: Object.freeze({ clip: 208, start: 4, end: 15 }),
    }),
    roleB: Object.freeze({
      dog: Object.freeze({ clip: 323, start: 5, end: 16 }),
    }),
    yawA: -64,
    yawB: -64,
    inPlace: false,
    sharedOrigin: true,
    overlapFactor: 0,
  }),
  Object.freeze({
    id: "groom",
    label: "Groom & lick",
    roleA: Object.freeze({
      cat: Object.freeze({ clip: 41, start: 4, end: 26 }),
      dog: Object.freeze({ clip: 50, start: 5, end: 26 }),
    }),
    roleB: Object.freeze({
      cat: Object.freeze({ clip: 181, start: 0, end: 22 }),
      dog: Object.freeze({ clip: 55, start: 0, end: 21 }),
    }),
    yawA: -52,
    yawB: 40,
    inPlace: false,
    overlapFactor: 0.72,
  }),
  Object.freeze({
    id: "lick-noses",
    label: "Lick noses",
    roleA: Object.freeze({
      cat: Object.freeze({ clip: 41, start: 0, end: 36 }),
      dog: Object.freeze({ clip: 50, start: 0, end: 26 }),
    }),
    roleB: Object.freeze({
      cat: Object.freeze({ clip: 184, start: 0, end: 36 }),
      dog: Object.freeze({ clip: 420, start: 0, end: 29 }),
    }),
    alternatingTurns: true,
    yawA: -58,
    yawB: 58,
    inPlace: false,
    overlapFactor: 0.80,
  }),
  Object.freeze({
    id: "sniff-greet",
    label: "Sniff & greet",
    roleA: Object.freeze({
      cat: Object.freeze({ clip: 273, start: 0, end: 28 }),
      dog: Object.freeze({ clip: 422, start: 0, end: 31 }),
    }),
    roleB: Object.freeze({
      cat: Object.freeze({ clip: 184, start: 0, end: 36 }),
      dog: Object.freeze({ clip: 420, start: 0, end: 29 }),
    }),
    alternatingTurns: true,
    yawA: -58,
    yawB: 58,
    inPlace: false,
    overlapFactor: 0.78,
  }),
]);

export function pairedInteractionsForSpecies(speciesA, speciesB) {
  if (!speciesA || !speciesB) return [];
  return PAIRED_PETZ_INTERACTIONS.filter(item => {
    if (item.alternatingTurns) {
      return (
        Boolean(item.roleA[speciesA]) &&
        Boolean(item.roleB[speciesA]) &&
        Boolean(item.roleA[speciesB]) &&
        Boolean(item.roleB[speciesB])
      );
    }
    return (
      (Boolean(item.roleA[speciesA]) && Boolean(item.roleB[speciesB])) ||
      (Boolean(item.roleB[speciesA]) && Boolean(item.roleA[speciesB]))
    );
  });
}

export function pairedInteractionsForSoloSpecies(species) {
  if (!species) return [];
  return PAIRED_PETZ_INTERACTIONS.filter(item =>
    Boolean(item.roleA[species]) || Boolean(item.roleB[species]),
  );
}

function stepTimelineLength(spec) {
  const start = spec.start ?? 0;
  const rawLen = Number.isInteger(spec.end) ? Math.max(1, spec.end - start) : 1;
  return rawLen + Math.max(0, Math.trunc(Number(spec.holdEnd) || 0));
}

function equalizeRoleSliceLengths(firstSpec, secondSpec) {
  const firstStart = firstSpec.start ?? 0;
  const secondStart = secondSpec.start ?? 0;
  if (!Number.isInteger(firstSpec.end) || !Number.isInteger(secondSpec.end)) {
    return [firstSpec, secondSpec];
  }
  const lenFirst = Math.max(1, firstSpec.end - firstStart);
  const lenSecond = Math.max(1, secondSpec.end - secondStart);
  if (lenFirst === lenSecond) return [firstSpec, secondSpec];
  const shared = Math.min(lenFirst, lenSecond);
  return [
    { ...firstSpec, start: firstStart, end: firstStart + shared },
    { ...secondSpec, start: secondStart, end: secondStart + shared },
  ];
}

// Match a listening turn's timeline length to the active talking turn without cutting
// off the active gesture: trim excess frames when the listen clip is longer, or hold its
// neutral end frame when the listen clip is shorter.
function equalizeDialogTurnSpecs(talkSpec, listenSpec) {
  const talkStart = talkSpec.start ?? 0;
  const listenStart = listenSpec.start ?? 0;
  if (!Number.isInteger(talkSpec.end) || !Number.isInteger(listenSpec.end)) {
    return [
      { ...talkSpec, holdEnd: 0, turnPhase: "talk" },
      { ...listenSpec, holdEnd: 0, turnPhase: "listen" },
    ];
  }
  const talkLen = Math.max(1, talkSpec.end - talkStart);
  const listenLen = Math.max(1, listenSpec.end - listenStart);
  const active = { ...talkSpec, start: talkStart, end: talkStart + talkLen, holdEnd: 0, turnPhase: "talk" };
  if (listenLen >= talkLen) {
    return [
      active,
      { ...listenSpec, start: listenStart, end: listenStart + talkLen, holdEnd: 0, turnPhase: "listen" },
    ];
  }
  return [
    active,
    {
      ...listenSpec,
      start: listenStart,
      end: listenStart + listenLen,
      holdEnd: talkLen - listenLen,
      turnPhase: "listen",
    },
  ];
}

export function resolvePairedInteractionRoles(interactionId, speciesFirst, speciesSecond, preferredFirstRole = "A") {
  const item = PAIRED_PETZ_INTERACTIONS.find(row => row.id === interactionId);
  if (!item || !speciesFirst || !speciesSecond) return null;
  const wantA = preferredFirstRole !== "B";

  if (item.alternatingTurns) {
    const firstOk = Boolean(item.roleA[speciesFirst]) && Boolean(item.roleB[speciesFirst]);
    const secondOk = Boolean(item.roleA[speciesSecond]) && Boolean(item.roleB[speciesSecond]);
    if (!firstOk || !secondOk) return null;
    const firstIsA = wantA;
    const firstYaw = firstIsA ? item.yawA : item.yawB;
    const secondYaw = firstIsA ? item.yawB : item.yawA;
    const firstTalk = { ...item.roleA[speciesFirst], yaw: firstYaw, inPlace: item.inPlace };
    const firstListen = { ...item.roleB[speciesFirst], yaw: firstYaw, inPlace: item.inPlace };
    const secondTalk = { ...item.roleA[speciesSecond], yaw: secondYaw, inPlace: item.inPlace };
    const secondListen = { ...item.roleB[speciesSecond], yaw: secondYaw, inPlace: item.inPlace };

    let firstSteps;
    let secondSteps;
    if (firstIsA) {
      const [t1First, t1Second] = equalizeDialogTurnSpecs(firstTalk, secondListen);
      const [t2Second, t2First] = equalizeDialogTurnSpecs(secondTalk, firstListen);
      firstSteps = [t1First, t2First];
      secondSteps = [t1Second, t2Second];
    } else {
      const [t1Second, t1First] = equalizeDialogTurnSpecs(secondTalk, firstListen);
      const [t2First, t2Second] = equalizeDialogTurnSpecs(firstTalk, secondListen);
      firstSteps = [t1First, t2First];
      secondSteps = [t1Second, t2Second];
    }
    const totalFrames = firstSteps.reduce((sum, st) => sum + stepTimelineLength(st), 0);
    return {
      interaction: item,
      firstRole: firstIsA ? "A" : "B",
      secondRole: firstIsA ? "B" : "A",
      canSwap: true,
      first: firstSteps[0],
      second: secondSteps[0],
      firstSteps,
      secondSteps,
      totalFrames,
    };
  }

  const canAFirst = Boolean(item.roleA[speciesFirst]) && Boolean(item.roleB[speciesSecond]);
  const canBFirst = Boolean(item.roleB[speciesFirst]) && Boolean(item.roleA[speciesSecond]);
  if (!canAFirst && !canBFirst) return null;
  const firstIsA = wantA ? (canAFirst ? true : false) : (canBFirst ? false : true);
  const rawFirst = firstIsA
    ? { ...item.roleA[speciesFirst], yaw: item.yawA, inPlace: item.inPlace }
    : { ...item.roleB[speciesFirst], yaw: item.yawB, inPlace: item.inPlace };
  const rawSecond = firstIsA
    ? { ...item.roleB[speciesSecond], yaw: item.yawB, inPlace: item.inPlace }
    : { ...item.roleA[speciesSecond], yaw: item.yawA, inPlace: item.inPlace };
  const [first, second] = equalizeRoleSliceLengths(rawFirst, rawSecond);
  const firstStep = { ...first, holdEnd: 0 };
  const secondStep = { ...second, holdEnd: 0 };
  return {
    interaction: item,
    firstRole: firstIsA ? "A" : "B",
    secondRole: firstIsA ? "B" : "A",
    canSwap: canAFirst && canBFirst,
    first: firstStep,
    second: secondStep,
    firstSteps: [firstStep],
    secondSteps: [secondStep],
    totalFrames: stepTimelineLength(firstStep),
  };
}

export function resolveSoloPairedInteraction(interactionId, species, preferredRole = "A") {
  const item = PAIRED_PETZ_INTERACTIONS.find(row => row.id === interactionId);
  if (!item || !species) return null;
  const hasA = Boolean(item.roleA[species]);
  const hasB = Boolean(item.roleB[species]);
  if (!hasA && !hasB) return null;
  const useA = preferredRole !== "B" ? hasA : !hasB;
  const spec = useA
    ? { ...item.roleA[species], yaw: item.yawA, inPlace: item.inPlace }
    : { ...item.roleB[species], yaw: item.yawB, inPlace: item.inPlace };
  const canSwap = hasA && hasB && (
    item.roleA[species].clip !== item.roleB[species].clip ||
    item.roleA[species].start !== item.roleB[species].start ||
    item.roleA[species].end !== item.roleB[species].end ||
    item.yawA !== item.yawB
  );
  return {
    interaction: item,
    role: useA ? "A" : "B",
    canSwap,
    spec,
  };
}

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

// Parse a 1-based cut-frame range specification such as "1-4, 9, 18-22" into a sorted
// array of 1-based frame numbers within 1..totalFrames, always leaving at least 1 kept frame.
export function parseCutFrameList(rawText, totalFrames) {
  const cap = Math.max(1, Math.trunc(Number(totalFrames) || 1));
  if (cap <= 1 || typeof rawText !== "string" || !rawText.trim()) return [];
  const chosen = new Set();
  for (const part of rawText.split(/[,\s;]+/)) {
    const token = part.trim();
    if (!token) continue;
    const rangeMatch = /^(\d+)\s*(?:-|–|\.\.)\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      let a = Math.trunc(Number(rangeMatch[1]));
      let b = Math.trunc(Number(rangeMatch[2]));
      if (a > b) [a, b] = [b, a];
      const lo = Math.max(1, a);
      const hi = Math.min(cap, b);
      for (let f = lo; f <= hi; f++) chosen.add(f);
      continue;
    }
    if (/^\d+$/.test(token)) {
      const f = Math.trunc(Number(token));
      if (f >= 1 && f <= cap) chosen.add(f);
    }
  }
  const sorted = [...chosen].sort((a, b) => a - b);
  if (sorted.length >= cap) sorted.pop();
  return sorted;
}

export function formatCutFrameList(cutFrames) {
  const sorted = [...new Set((cutFrames ?? []).map(n => Math.trunc(Number(n))).filter(n => n >= 1))]
    .sort((a, b) => a - b);
  if (!sorted.length) return "";
  const parts = [];
  let start = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    if (cur === prev + 1) {
      prev = cur;
      continue;
    }
    parts.push(start === prev ? String(start) : `${start}-${prev}`);
    start = prev = cur;
  }
  parts.push(start === prev ? String(start) : `${start}-${prev}`);
  return parts.join(", ");
}

export function filterShotsByCutFrames(fullRender, rawCutFrames = []) {
  const rawShots = fullRender?.shots ?? [];
  const total = rawShots.length;
  if (!total) {
    return {
      render: fullRender,
      cutFrames: [],
      keptFrameIndices: null,
    };
  }
  const validSet = new Set();
  for (const n of rawCutFrames ?? []) {
    const f = Math.trunc(Number(n));
    if (f >= 1 && f <= total) validSet.add(f);
  }
  const cutFrames = [...validSet].sort((a, b) => a - b);
  if (cutFrames.length >= total) cutFrames.pop();
  if (!cutFrames.length) {
    return {
      render: fullRender,
      cutFrames: [],
      keptFrameIndices: null,
    };
  }
  const cutSet = new Set(cutFrames);
  const keptFrameIndices = [];
  const shots = [];
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (let i = 0; i < total; i++) {
    if (cutSet.has(i + 1)) continue;
    keptFrameIndices.push(i);
    const shot = rawShots[i];
    shots.push(shot);
    const ox = shot.origin?.x ?? 0;
    const oy = shot.origin?.y ?? 0;
    if (ox < left) left = ox;
    if (oy < top) top = oy;
    if (ox + shot.width > right) right = ox + shot.width;
    if (oy + shot.height > bottom) bottom = oy + shot.height;
  }
  const bounds = Number.isFinite(left)
    ? { left, top, right, bottom }
    : (fullRender.bounds ?? { left: 0, top: 0, right: 1, bottom: 1 });
  return {
    render: {
      ...fullRender,
      shots,
      frameCount: shots.length,
      bounds,
      width: Math.max(1, bounds.right - bounds.left),
      height: Math.max(1, bounds.bottom - bounds.top),
    },
    cutFrames,
    keptFrameIndices,
  };
}

export const STEP_ORDER_MODES = Object.freeze(["forward", "reverse", "pingpong"]);
export const STEP_SPEED_VALUES = Object.freeze([0.25, 0.5, 1, 1.5, 2, 3]);
export const CHAIN_END_MODES = Object.freeze(["loop", "hold", "pingpong", "hide"]);

function wrapPlacementDegrees(degrees) {
  const n = Number(degrees) || 0;
  if (!Number.isFinite(n)) return 0;
  let wrapped = (((n + 180) % 360) + 360) % 360 - 180;
  if (wrapped === -180 && n > 0) wrapped = 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

function normalizeStepPlacement(placement, fallback = null) {
  const src = placement && typeof placement === "object" ? placement : (fallback ?? {});
  const baseScale = Number.isFinite(Number(src.scale))
    ? Math.max(IMAGE_LIMITS.minPetScale, Math.min(IMAGE_LIMITS.maxPetScale, Number(src.scale)))
    : 1;
  const scaleX = Number.isFinite(Number(src.scaleX))
    ? Math.max(IMAGE_LIMITS.minPetScale, Math.min(IMAGE_LIMITS.maxPetScale, Number(src.scaleX)))
    : baseScale;
  const scaleY = Number.isFinite(Number(src.scaleY))
    ? Math.max(IMAGE_LIMITS.minPetScale, Math.min(IMAGE_LIMITS.maxPetScale, Number(src.scaleY)))
    : baseScale;
  return {
    x: Math.round(Number(src.x) || 0),
    y: Math.round(Number(src.y) || 0),
    scale: (scaleX + scaleY) / 2,
    scaleX,
    scaleY,
    rotation: wrapPlacementDegrees(src.rotation ?? 0),
    flipX: Boolean(src.flipX),
  };
}

export function effectiveMaxGifFrames(outWidth, outHeight, maxChainFrames = IMAGE_LIMITS.maxChainFrames) {
  const w = Math.max(1, Math.round(Number(outWidth) || 1));
  const h = Math.max(1, Math.round(Number(outHeight) || 1));
  const byStream = Math.max(1, Math.floor(IMAGE_LIMITS.maxGifTotalPixels / (w * h)));
  return Math.max(1, Math.min(Math.trunc(maxChainFrames), byStream));
}

// Expand a step's 0-based kept shot indices by playback order, speed multiplier,
// start hold, repeat count, and end hold while enforcing the remaining chain frame cap.
export function expandStepFrameIndices(keptIndices, {
  order = "forward",
  speed = 1,
  repeat = 1,
  holdStart = 0,
  holdEnd = 0,
  maxFrames = IMAGE_LIMITS.maxChainFrames,
} = {}) {
  const base = Array.isArray(keptIndices)
    ? keptIndices.filter(idx => Number.isInteger(idx) && idx >= 0)
    : [];
  if (!base.length) return { indices: [], truncated: false };
  const cap = Math.max(1, Math.trunc(Number(maxFrames) || IMAGE_LIMITS.maxChainFrames));

  let ordered;
  if (order === "reverse") {
    ordered = [...base].reverse();
  } else if (order === "pingpong") {
    ordered = base.length <= 2
      ? [...base]
      : [...base, ...base.slice(1, -1).reverse()];
  } else {
    ordered = [...base];
  }

  const rawSpeed = Number(speed);
  const spd = Number.isFinite(rawSpeed) && rawSpeed > 0 ? rawSpeed : 1;
  let paced;
  if (Math.abs(spd - 1) < 1e-6) {
    paced = ordered;
  } else if (spd < 1) {
    const mult = Math.max(1, Math.min(4, Math.round(1 / spd)));
    paced = [];
    for (const idx of ordered) {
      for (let m = 0; m < mult; m++) paced.push(idx);
    }
  } else {
    const sampleCount = Math.max(1, Math.round(ordered.length / spd));
    paced = [];
    for (let i = 0; i < sampleCount; i++) {
      paced.push(ordered[Math.min(ordered.length - 1, Math.floor(i * spd))]);
    }
  }

  const rep = Math.max(1, Math.min(IMAGE_LIMITS.maxStepRepeat, Math.trunc(Number(repeat) || 1)));
  const hStart = Math.max(0, Math.min(IMAGE_LIMITS.maxStepHold, Math.trunc(Number(holdStart) || 0)));
  const hEnd = Math.max(0, Math.min(IMAGE_LIMITS.maxStepHold, Math.trunc(Number(holdEnd) || 0)));
  const firstIdx = paced[0];
  const lastIdx = paced[paced.length - 1];

  const desiredTotal = hStart + paced.length * rep + hEnd;
  const indices = [];
  let truncated = false;

  const pushIdx = idx => {
    if (indices.length >= cap) {
      truncated = true;
      return false;
    }
    indices.push(idx);
    return true;
  };

  for (let i = 0; i < hStart; i++) {
    if (!pushIdx(firstIdx)) break;
  }
  if (!truncated) {
    outer: for (let r = 0; r < rep; r++) {
      for (let i = 0; i < paced.length; i++) {
        if (!pushIdx(paced[i])) break outer;
      }
    }
  }
  if (!truncated) {
    for (let i = 0; i < hEnd; i++) {
      if (!pushIdx(lastIdx)) break;
    }
  }
  if (desiredTotal > indices.length) truncated = true;
  return { indices, truncated };
}

// Concatenate one or more rendered steps of a pet's GIF chain into a unified shot timeline,
// reusing unique shot RGBA references for repeats/holds/ping-pong and computing optional
// per-step placement overrides and smooth glide trajectories.
export function assembleChainTimeline(steps, {
  basePlacement = null,
  maxFrames = IMAGE_LIMITS.maxChainFrames,
} = {}) {
  const validSteps = Array.isArray(steps) ? steps.slice(0, IMAGE_LIMITS.maxChainSteps) : [];
  const cap = Math.max(1, Math.trunc(Number(maxFrames) || IMAGE_LIMITS.maxChainFrames));
  const defaultPl = normalizeStepPlacement(basePlacement);
  const shots = [];
  const framePlacements = [];
  const frameMap = [];
  const chainFrames = [];
  const stepRanges = [];
  const notices = [];
  const seenNotices = new Set();
  const seenUniqueShots = new Set();
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  let anyCustomPlacement = false;
  let truncated = Array.isArray(steps) && steps.length > IMAGE_LIMITS.maxChainSteps;
  let prevEndPlacement = defaultPl;

  for (let stepIndex = 0; stepIndex < validSteps.length; stepIndex++) {
    const step = validSteps[stepIndex];
    const fullRender = step?.fullRender;
    const rawShots = fullRender?.shots ?? [];
    if (!rawShots.length) continue;

    for (const msg of fullRender.notices ?? []) {
      if (msg && !seenNotices.has(msg)) {
        seenNotices.add(msg);
        notices.push(msg);
      }
    }
    if (fullRender.truncated) truncated = true;

    const filtered = filterShotsByCutFrames(fullRender, step.cutFrames ?? []);
    const keptIndices = filtered.keptFrameIndices
      ?? Array.from({ length: rawShots.length }, (_, i) => i);

    const remaining = cap - shots.length;
    if (remaining <= 0) {
      truncated = true;
      stepRanges.push({
        stepIndex,
        stepId: step.stepId,
        startFrame: shots.length,
        endFrame: shots.length,
        frameCount: 0,
        keptCount: keptIndices.length,
        rawCount: rawShots.length,
        cutFrames: filtered.cutFrames,
        truncated: true,
      });
      continue;
    }

    const expanded = expandStepFrameIndices(keptIndices, {
      order: step.order ?? "forward",
      speed: step.speed ?? 1,
      repeat: step.repeat ?? 1,
      holdStart: step.holdStart ?? 0,
      holdEnd: step.holdEnd ?? 0,
      maxFrames: remaining,
    });
    if (expanded.truncated) truncated = true;

    const useCustom = Boolean(step.useStepPlacement && step.stepPlacement);
    if (useCustom) anyCustomPlacement = true;
    const targetPl = useCustom ? normalizeStepPlacement(step.stepPlacement, defaultPl) : defaultPl;
    const glide = Boolean(useCustom && step.glidePlacement);
    const startPl = glide ? prevEndPlacement : targetPl;
    const deltaAngle = wrapPlacementDegrees(targetPl.rotation - startPl.rotation);
    const stepLen = expanded.indices.length;
    const startFrame = shots.length;

    for (let f = 0; f < stepLen; f++) {
      const rawIdx = expanded.indices[f];
      const shot = rawShots[rawIdx];
      shots.push(shot);
      if (!seenUniqueShots.has(shot)) {
        seenUniqueShots.add(shot);
        const ox = shot.origin?.x ?? 0;
        const oy = shot.origin?.y ?? 0;
        if (ox < left) left = ox;
        if (oy < top) top = oy;
        if (ox + shot.width > right) right = ox + shot.width;
        if (oy + shot.height > bottom) bottom = oy + shot.height;
      }
      chainFrames.push([step.stepId, rawIdx]);
      frameMap.push({
        stepIndex,
        stepId: step.stepId,
        stepLocalFrame: f,
        rawShotIndex: rawIdx,
        rawFrame1: rawIdx + 1,
      });
      const t = !glide || stepLen <= 1 ? 1 : f / (stepLen - 1);
      const sx = startPl.scaleX + (targetPl.scaleX - startPl.scaleX) * t;
      const sy = startPl.scaleY + (targetPl.scaleY - startPl.scaleY) * t;
      framePlacements.push({
        x: Math.round(startPl.x + (targetPl.x - startPl.x) * t),
        y: Math.round(startPl.y + (targetPl.y - startPl.y) * t),
        scale: (sx + sy) / 2,
        scaleX: sx,
        scaleY: sy,
        rotation: wrapPlacementDegrees(startPl.rotation + deltaAngle * t),
        flipX: targetPl.flipX,
      });
    }

    prevEndPlacement = targetPl;
    stepRanges.push({
      stepIndex,
      stepId: step.stepId,
      startFrame,
      endFrame: shots.length,
      frameCount: stepLen,
      keptCount: keptIndices.length,
      rawCount: rawShots.length,
      cutFrames: filtered.cutFrames,
      truncated: expanded.truncated,
    });
  }

  if (!shots.length) return null;
  const bounds = Number.isFinite(left)
    ? { left, top, right, bottom }
    : { left: 0, top: 0, right: 1, bottom: 1 };
  return {
    shots,
    uniqueShotCount: seenUniqueShots.size,
    framePlacements: anyCustomPlacement ? framePlacements : null,
    frameMap,
    chainFrames,
    stepRanges,
    bounds,
    width: Math.max(1, bounds.right - bounds.left),
    height: Math.max(1, bounds.bottom - bounds.top),
    frameCount: shots.length,
    truncated,
    notices,
  };
}
