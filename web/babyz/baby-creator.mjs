// Character-creator-grade Baby Creator Studio for the Babyz Reframed house.
// Compiles custom LNZ anatomy, hair, eyes, skin, sculpting, wardrobe and optional
// Advanced Settings (adoption codes, seeds, milestones, care, preferences and
// 256-color palette overrides) into authentic live previews and household saves.
import {cacheText, resolveAdoptionCache} from "./adoption-cache.mjs";
import {createWardrobe} from "./clothing.mjs";
import {adoptionClothes} from "./house-import.mjs";
import {drawCreatorPreview, housePalette, houseWardrobeCatalog} from "./live-models.mjs";
import {parseAdoptionCode, soloCode} from "./save-copy.mjs";
import {parseLinezText} from "./save-layout.mjs";

const APPEARANCE_FORMS = [
  "AB", "ABX", "AG", "AGX", "BB", "BBX", "BG", "BGX",
  "BRB", "BRBX", "BRG", "BRGX", "WB", "WBX", "WG", "WGX",
];

const HERITAGE_LABELS = {
  "": "Classic Default (CU)",
  AB: "Boy 1 — East Asian (AB)",
  ABX: "Boy 2 — East Asian (ABX)",
  BB: "Boy 3 — African (BB)",
  BBX: "Boy 4 — African (BBX)",
  BRB: "Boy 5 — Hispanic (BRB)",
  BRBX: "Boy 6 — Hispanic (BRBX)",
  WB: "Boy 7 — European (WB)",
  WBX: "Boy 8 — European (WBX)",
  AG: "Girl 1 — East Asian (AG)",
  AGX: "Girl 2 — East Asian (AGX)",
  BG: "Girl 3 — African (BG)",
  BGX: "Girl 4 — African (BGX)",
  BRG: "Girl 5 — Hispanic (BRG)",
  BRGX: "Girl 6 — Hispanic (BRGX)",
  WG: "Girl 7 — European (WG)",
  WGX: "Girl 8 — European (WGX)",
};

const SUGGESTED_NAMES = {
  boy: ["Leo", "Milo", "Oliver", "Theo", "Sammy", "Noah", "Toby", "Felix", "Charlie", "Benji", "Max", "Niko"],
  girl: ["Mia", "Lily", "Sophie", "Chloe", "Emma", "Maya", "Zoe", "Ruby", "Clara", "Nina", "Ella", "Hannah"],
};

export const SKIN_SWATCHES = [
  {id: null, label: "Heritage", hex: ""},
  {id: 192, label: "Porcelain", hex: "#ebd6b1"},
  {id: 42, label: "Ivory", hex: "#cfb58a"},
  {id: 44, label: "Rose Fair", hex: "#c8a28e"},
  {id: 45, label: "Warm Peach", hex: "#c59e89"},
  {id: 35, label: "Apricot", hex: "#c8987e"},
  {id: 43, label: "Soft Beige", hex: "#bca587"},
  {id: 41, label: "Sand", hex: "#ad977c"},
  {id: 48, label: "Golden Tan", hex: "#b98c71"},
  {id: 37, label: "Terracotta", hex: "#be8269"},
  {id: 47, label: "Warm Honey", hex: "#a7836d"},
  {id: 36, label: "Amber Tan", hex: "#af7b5c"},
  {id: 49, label: "Sienna", hex: "#a36a52"},
  {id: 204, label: "Caramel", hex: "#936e4b"},
  {id: 17, label: "Chestnut", hex: "#896458"},
  {id: 34, label: "Cocoa", hex: "#8c5a4c"},
  {id: 208, label: "Rich Umber", hex: "#724f33"},
  {id: 212, label: "Mahogany", hex: "#693619"},
  {id: 18, label: "Espresso", hex: "#4a2112"},
];

export const HAIR_COLOR_PRESETS = [
  {id: "", label: "Heritage", hex: "", texture: null, fill: null, brow: null},
  {id: "blonde", label: "Golden Blonde", hex: "#e6c36b", texture: "\\art\\autobuild\\B_Blond1.bmp\t0", fill: 181, brow: 194},
  {id: "platinum", label: "Light Flaxen", hex: "#f4ebce", texture: "\\art\\autobuild\\hair3.bmp\t1", fill: 63, brow: 190},
  {id: "honey", label: "Honey Brown", hex: "#c98e48", texture: "\\art\\autobuild\\B_LtBrown1.bmp\t0", fill: 10, brow: 12},
  {id: "ginger", label: "Strawberry Ginger", hex: "#e86008", texture: "\\art\\autobuild\\B_Orange1.bmp\t0", fill: 200, brow: 205},
  {id: "auburn", label: "Copper Auburn", hex: "#b46a14", texture: "\\art\\autobuild\\B_Orange2.bmp\t0", fill: 205, brow: 212},
  {id: "chestnut", label: "Chestnut Brown", hex: "#846235", texture: "\\art\\autobuild\\B_DarkBrown1.bmp\t0", fill: 12, brow: 16},
  {id: "espresso", label: "Dark Espresso", hex: "#4a2112", texture: "\\art\\autobuild\\B_DarkBrown3.bmp\t0", fill: 18, brow: 216},
  {id: "jet", label: "Jet Black", hex: "#1f1f1f", texture: "\\art\\autobuild\\hair3.bmp\t1", fill: 51, brow: 51},
  {id: "afro", label: "Textured Curl", hex: "#3f2a1d", texture: "\\art\\autobuild\\B_Afro1.bmp\t0", fill: 216, brow: 216},
];

export const HAIR_TIE_SWATCHES = [
  {id: null, label: "Default", hex: ""},
  {id: 46, label: "Coral Rose", hex: "#d78f77"},
  {id: 70, label: "Bright Pink", hex: "#e54f86"},
  {id: 220, label: "Cherry Red", hex: "#e01508"},
  {id: 38, label: "Sunny Yellow", hex: "#ffcb00"},
  {id: 108, label: "Sky Blue", hex: "#30acf8"},
  {id: 90, label: "Royal Blue", hex: "#2d4a99"},
  {id: 130, label: "Meadow Green", hex: "#4faf3c"},
  {id: 28, label: "Lavender", hex: "#8547b1"},
  {id: 66, label: "Crisp White", hex: "#ffffff"},
];

export const IRIS_SWATCHES = [
  {id: null, label: "Heritage", hex: ""},
  {id: 110, label: "Ocean Blue", hex: "#296c8c"},
  {id: 95, label: "Sapphire", hex: "#316bcb"},
  {id: 108, label: "Sky Blue", hex: "#30acf8"},
  {id: 14, label: "Slate Grey", hex: "#62707d"},
  {id: 134, label: "Sage Green", hex: "#556d4f"},
  {id: 149, label: "Meadow Hazel", hex: "#6a9137"},
  {id: 12, label: "Golden Hazel", hex: "#846235"},
  {id: 204, label: "Warm Amber", hex: "#936e4b"},
  {id: 17, label: "Chestnut", hex: "#896458"},
  {id: 16, label: "Deep Brown", hex: "#6b4a0c"},
  {id: 32, label: "Soft Violet", hex: "#69499b"},
];

export const LIP_SWATCHES = [
  {id: null, label: "Match Skin", hex: ""},
  {id: 46, label: "Peach Rose", hex: "#d78f77"},
  {id: 228, label: "Soft Blush", hex: "#f8a7a7"},
  {id: 221, label: "Dusty Rose", hex: "#d28a88"},
  {id: 20, label: "Warm Coral", hex: "#be7861"},
  {id: 68, label: "Berry", hex: "#bd4a6b"},
  {id: 33, label: "Terracotta", hex: "#a26a5d"},
];

export const EYELID_SWATCHES = [
  {id: null, label: "Auto / Skin", hex: ""},
  {id: 44, label: "Soft Peach", hex: "#c8a28e"},
  {id: 48, label: "Warm Honey", hex: "#b98c71"},
  {id: 41, label: "Sand", hex: "#ad977c"},
  {id: 17, label: "Chestnut", hex: "#896458"},
  {id: 208, label: "Umber", hex: "#724f33"},
  {id: 228, label: "Rosy Tint", hex: "#f8a7a7"},
  {id: 88, label: "Powder Blue", hex: "#cdd5f4"},
];

export const BROW_SWATCHES = [
  {id: null, label: "Auto / Hair", hex: ""},
  {id: 184, label: "Light Blonde", hex: "#ead193"},
  {id: 194, label: "Dark Blonde", hex: "#b48c4d"},
  {id: 205, label: "Auburn", hex: "#914d12"},
  {id: 12, label: "Medium Brown", hex: "#846235"},
  {id: 16, label: "Dark Brown", hex: "#6b4a0c"},
  {id: 216, label: "Espresso", hex: "#2e140b"},
  {id: 51, label: "Jet Black", hex: "#0f0f0f"},
];

export const TOY_CONCEPTS = [
  [88, "Ball"], [89, "Teddy Bear"], [90, "Rattle"], [91, "Panda Bear"], [92, "Clown Doll"],
  [93, "Pink Rag Doll"], [94, "Brown Rag Doll"], [95, "Rubber Ducky"], [96, "Blocks"],
  [97, "Floor Piano"], [98, "Drum"], [99, "Firetruck"], [100, "Bird"], [101, "Butterfly"],
  [102, "Bunny"], [103, "Picture Book"], [104, "Record Player"], [105, "Red Toy Car"],
  [106, "Dogz Plush"], [107, "Catz Plush"],
];

export const FOOD_CONCEPTS = [
  [108, "Milk Bottle"], [109, "Cracker"], [110, "Cookie"], [111, "Banana"],
  [112, "Peas"], [113, "Carrots"], [114, "Oatmeal"], [115, "Meat with Gravy"], [116, "Vegetables"],
];

const NON_SKIN_BASE_BALLS = new Set([
  32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46,
  66, 67, 68, 69, 70, 108,
]);
const LIP_BALLS = new Set([73, 74, 75, 76, 77, 78, 79, 80, 110, 111, 112, 113, 114, 115]);
const CHEEK_BALLS = [8, 9];
const CHIN_BALLS = [12, 13, 14, 15, 109];
const EAR_BALLS = [16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29];
const NOSE_BALLS = [82, 83, 84, 85, 86];
const EYE_BALLS = [35, 36];
const IRIS_BALLS = [68, 69];
const BROW_BALLS = [37, 38, 39, 40, 41, 42, 43, 44, 45, 46];
const FIXED_SKIN_ADDED = [2, 10, 11];
const FIXED_ADDED_COUNT = 18;
const FIXED_LEADING_LINES = 68;
const FIXED_TRAILING_LINES = 4;

function rowNumbers(row) {
  const prefix = String(row).match(/^[\s,\d.+-]*/)[0];
  return (prefix.match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g) ?? []).map(Number);
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, Math.trunc(Number(value) || 0)));
}

export function creatorDefaultState() {
  return {
    genderFilter: "all",
    appearance: "WG",
    seed: 1,
    twins: false,
    loadType: 0,
    skinColor: null,
    fatness: 50,
    headScale: 100,
    feetScale: 100,
    bodyScale: 100,
    bodyFuzz: 0,
    cheekSize: 0,
    earSize: 0,
    noseSize: 0,
    chinSize: 0,
    lipColor: null,
    rosyCheeks: "heritage",
    blushColor: 46,
    freckles: "heritage",
    freckleColor: 34,
    hairstyle: "",
    hairColor: "",
    hairPaletteIndex: null,
    hairTieColor: null,
    hairScale: 100,
    hairFuzz: null,
    irisColor: null,
    heterochromia: false,
    irisRightColor: null,
    eyeSize: 0,
    eyelidColor: null,
    browColor: null,
    browSize: 0,
    eyelashes: "heritage",
    lashCurl: 15,
    outfitMode: "preset",
    presetOutfitIndex: 0,
    wardrobeSlots: {
      diaper: "",
      top: "",
      bottom: "",
      socks: "",
      hat: "",
      glasses: "",
      accessory: "",
    },
    advancedOpen: false,
    stages: [0, 0, 0, 0],
    age: 0,
    energy: 50,
    fullness: 50,
    favoriteFood: -1,
    dislikedFood: 0,
    favoriteToy: -1,
    pose: "sitting",
    expression: "happy",
    yaw: -24,
    backdrop: "cream",
  };
}

export function isVisualCustom(state) {
  return Boolean(
    state.skinColor !== null ||
    state.headScale !== 100 ||
    state.feetScale !== 100 ||
    state.bodyScale !== 100 ||
    state.bodyFuzz !== 0 ||
    state.cheekSize !== 0 ||
    state.earSize !== 0 ||
    state.noseSize !== 0 ||
    state.chinSize !== 0 ||
    state.lipColor !== null ||
    state.rosyCheeks !== "heritage" ||
    state.freckles !== "heritage" ||
    state.hairstyle !== "" ||
    state.hairColor !== "" ||
    state.hairPaletteIndex !== null ||
    state.hairTieColor !== null ||
    state.hairScale !== 100 ||
    state.hairFuzz !== null ||
    state.irisColor !== null ||
    (state.heterochromia && state.irisRightColor !== null) ||
    state.eyeSize !== 0 ||
    state.eyelidColor !== null ||
    state.browColor !== null ||
    state.browSize !== 0 ||
    state.eyelashes !== "heritage",
  );
}

export function isCareCustom(state) {
  return Boolean(
    state.loadType !== 0 ||
    state.stages.some(stage => stage !== 0) ||
    state.age !== 0 ||
    state.energy !== 50 ||
    state.fullness !== 50 ||
    state.favoriteFood !== -1 ||
    state.dislikedFood !== 0 ||
    state.favoriteToy !== -1,
  );
}

function classifyHairstyle(addedRows, lineRows, scalpRow, textureRow, form) {
  const ballCount = addedRows.length;
  const lineCount = lineRows.length;
  const ties = addedRows.filter(row => {
    const nums = rowNumbers(row);
    return (nums[13] ?? -1) === -1 && nums[9] === 2;
  }).length;
  const isAfro = /b_afro/i.test(textureRow ?? "");
  if (ballCount === 0 && !scalpRow) return {key: "bald", label: "Bald", order: 1};
  if (ballCount === 0 && scalpRow) {
    return isAfro
      ? {key: "afro_fuzz", label: "Textured Baby Curls", order: 3}
      : {key: "scalp_fuzz", label: "Soft Baby Fuzz", order: 2};
  }
  if (ballCount === 1 && lineCount === 0) {
    return isAfro
      ? {key: "afro_puff_1", label: "Textured Top Puff", order: 5}
      : {key: "forehead_tuft", label: "Forehead Tuft", order: 4};
  }
  if (ballCount === 3 && lineCount === 0) {
    return isAfro
      ? {key: "afro_puffs_3", label: "Triple Curl Puffs", order: 7}
      : {key: "forehead_curl", label: "Forehead Ringlet", order: 6};
  }
  if (ballCount === 3 && lineCount === 2) return {key: "alfalfa_spike", label: "Alfalfa Spike", order: 8};
  if (ballCount === 7 && lineCount === 6) return {key: "spiky_crown", label: "Spiky Crown", order: 9};
  if (ballCount === 7 && lineCount === 7) return {key: "layered_locks", label: "Layered Locks", order: 10};
  if (ties === 1 || (ballCount === 5 && lineCount === 0)) return {key: "top_ponytail", label: "Top Ponytail", order: 11};
  if (ties === 2 || (ballCount === 10 && lineCount === 0)) return {key: "side_pigtails", label: "Side Pigtails", order: 12};
  if (ties >= 3 || (ballCount === 13 && lineCount === 0)) return {key: "triple_ponytails", label: "Triple Ponytails", order: 13};
  return {key: `${form}_${ballCount}_${lineCount}`, label: `Style (${form}, ${ballCount} locks)`, order: 20};
}

export function extractCatalogHairstyles(cache) {
  if (!cache?.forms) return [];
  const found = new Map();
  const sampleSeeds = [1, 2, 3, 4, 5, 6, 7, 8, 11, 13, 17, 23, 31, 47];
  for (const form of APPEARANCE_FORMS) {
    if (!Object.hasOwn(cache.forms, form)) continue;
    for (const seed of sampleSeeds) {
      let sections;
      try {
        sections = resolveAdoptionCache(cache, form, seed);
      } catch {
        continue;
      }
      const added = (sections["add ball"] ?? []).slice(FIXED_ADDED_COUNT);
      const allLines = sections["linez"] ?? [];
      const hairLineEnd = Math.max(FIXED_LEADING_LINES, allLines.length - FIXED_TRAILING_LINES);
      const lines = allLines.slice(FIXED_LEADING_LINES, hairLineEnd);
      const scalpPaint = (sections["paint ballz"] ?? []).find(row => {
        const nums = rowNumbers(row);
        return nums[0] === 63 && nums[1] > 0;
      }) ?? null;
      const textures = sections["texture list"] ?? [];
      let refSlot = -1;
      for (const row of added) {
        const slot = rowNumbers(row)[13] ?? -1;
        if (slot >= 0) {
          refSlot = slot;
          break;
        }
      }
      if (refSlot < 0 && scalpPaint) refSlot = rowNumbers(scalpPaint)[10] ?? -1;
      const textureRow = refSlot >= 0 && refSlot < textures.length ? textures[refSlot] : null;
      const info = classifyHairstyle(added, lines, scalpPaint, textureRow, form);
      if (!found.has(info.key)) {
        found.set(info.key, {
          id: info.key,
          label: info.label,
          order: info.order,
          addedRows: added,
          lineRows: lines,
          scalpPaint,
          textureRow,
          refSlot,
          hasTies: added.some(row => {
            const nums = rowNumbers(row);
            return (nums[13] ?? -1) === -1 && nums[9] === 2;
          }),
        });
      }
    }
  }
  return [...found.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
}

function ensureTextureSlot(textures, textureRow) {
  if (!textureRow) return -1;
  const targetStem = textureRow.trim().split(/[\s,]+/)[0].toLowerCase();
  const targetMode = Number(textureRow.trim().split(/[\s,]+/)[1] ?? 0);
  for (let i = 0; i < textures.length; i++) {
    const parts = textures[i].trim().split(/[\s,]+/);
    if (parts[0].toLowerCase() === targetStem && Number(parts[1] ?? 0) === targetMode) return i;
  }
  textures.push(textureRow);
  return textures.length - 1;
}

function isHairTieBall(nums) {
  return (nums[13] ?? -1) === -1 && nums[9] === 2;
}

export function effectiveCreatorAppearance(state) {
  if (state.appearance && APPEARANCE_FORMS.includes(state.appearance)) return state.appearance;
  if (!isVisualCustom(state) && !isCareCustom(state)) return "";
  return state.genderFilter === "boy" ? "WB" : "WG";
}

export function buildCreatorSections(cache, state, catalogStyles = null) {
  const appearance = effectiveCreatorAppearance(state);
  if (!cache || !appearance) return null;
  const seed = clamp(state.seed || 1, 1, 0x7fffffff);
  const sections = resolveAdoptionCache(cache, appearance, seed);
  const styles = catalogStyles ?? extractCatalogHairstyles(cache);

  const textures = [...(sections["texture list"] ?? [])];
  const baseBalls = (sections["ballz info"] ?? []).map(row => rowNumbers(row));
  const fixedAdded = (sections["add ball"] ?? []).slice(0, FIXED_ADDED_COUNT).map(row => rowNumbers(row));
  let hairAdded = (sections["add ball"] ?? []).slice(FIXED_ADDED_COUNT).map(row => rowNumbers(row));

  const allLines = (sections["linez"] ?? []).map(row => rowNumbers(row));
  const leadingLines = allLines.slice(0, FIXED_LEADING_LINES);
  const trailingLines = allLines.slice(Math.max(FIXED_LEADING_LINES, allLines.length - FIXED_TRAILING_LINES));
  let hairLines = allLines.slice(FIXED_LEADING_LINES, Math.max(FIXED_LEADING_LINES, allLines.length - FIXED_TRAILING_LINES));

  const allPaints = (sections["paint ballz"] ?? []).map(row => rowNumbers(row));
  const dormantSpots = allPaints.filter(nums => nums[1] < 0);
  let scalpPaints = allPaints.filter(nums => nums[1] > 0 && nums[0] === 63);
  let blushPaints = allPaints.filter(nums => nums[1] >= 18 && (nums[0] === 8 || nums[0] === 9));
  let frecklePaints = allPaints.filter(nums =>
    nums[1] > 0 && nums[0] !== 63 && !((nums[0] === 8 || nums[0] === 9) && nums[1] >= 18));

  // 1. Hairstyle replacement (preserving all 18 fixed utility attachments).
  if (state.hairstyle) {
    const chosen = styles.find(item => item.id === state.hairstyle);
    if (chosen) {
      const slot = chosen.textureRow ? ensureTextureSlot(textures, chosen.textureRow) : -1;
      hairAdded = chosen.addedRows.map(row => {
        const nums = rowNumbers(row);
        while (nums.length < 15) nums.push(nums.length === 13 ? -1 : -1);
        if (!isHairTieBall(nums) && (nums[13] ?? -1) >= 0 && slot >= 0) nums[13] = slot;
        return nums;
      });
      hairLines = chosen.lineRows.map(row => rowNumbers(row));
      if (chosen.scalpPaint) {
        const p = rowNumbers(chosen.scalpPaint);
        if (slot >= 0 && p.length > 10 && p[10] >= 0) p[10] = slot;
        scalpPaints = [p];
      } else {
        scalpPaints = [];
      }
    }
  }

  // 2. Hair color, hair palette override, tie color, hair volume & fuzz.
  const hairPreset = HAIR_COLOR_PRESETS.find(item => item.id === state.hairColor && item.id !== "");
  const customHairIndex = state.hairPaletteIndex !== null ? clamp(state.hairPaletteIndex, 0, 255) : null;
  if (hairPreset || customHairIndex !== null) {
    let slot = -1;
    let fill = customHairIndex ?? hairPreset.fill;
    if (customHairIndex !== null) {
      // Monochrome greyscale ramp 50..66 supports hair3.bmp shading; arbitrary single indices render crisp untextured fuzz.
      if (customHairIndex >= 50 && customHairIndex <= 59) {
        slot = ensureTextureSlot(textures, "\\art\\autobuild\\hair3.bmp\t1");
      } else {
        slot = -1;
      }
    } else if (hairPreset?.texture) {
      slot = ensureTextureSlot(textures, hairPreset.texture);
    }
    for (const nums of hairAdded) {
      if (isHairTieBall(nums)) continue;
      nums[4] = fill;
      if (nums[5] >= 0) nums[5] = fill;
      while (nums.length < 14) nums.push(-1);
      nums[13] = slot;
      if (slot === -1 && nums[7] < 2) nums[7] = 2;
    }
    for (const line of hairLines) {
      while (line.length < 9) line.push(line.length === 8 ? -2 : 100);
      line[3] = fill;
      line[4] = fill;
      line[5] = fill;
    }
    for (const p of scalpPaints) {
      p[5] = fill;
      if (p.length > 10) p[10] = slot;
    }
  }
  if (state.hairTieColor !== null) {
    const tie = clamp(state.hairTieColor, 0, 255);
    for (const nums of hairAdded) {
      if (isHairTieBall(nums)) {
        nums[4] = tie;
        nums[5] = tie;
      }
    }
  }
  if (state.hairScale !== 100 || state.hairFuzz !== null) {
    const scale = clamp(state.hairScale, 60, 150) / 100;
    const fuzz = state.hairFuzz === null ? null : clamp(state.hairFuzz, 0, 6);
    for (const nums of hairAdded) {
      if (isHairTieBall(nums)) continue;
      nums[10] = clamp(Math.round(nums[10] * scale), 2, 95);
      if (fuzz !== null) nums[7] = fuzz;
    }
    if (fuzz !== null) {
      for (const line of hairLines) line[2] = fuzz;
    }
  }

  // 3. Skin tone, lip tint, body fuzz.
  const oldSkin = baseBalls[0]?.[0] ?? 45;
  if (state.skinColor !== null) {
    const skin = clamp(state.skinColor, 0, 255);
    for (let i = 0; i < Math.min(118, baseBalls.length); i++) {
      if (NON_SKIN_BASE_BALLS.has(i)) continue;
      if (LIP_BALLS.has(i) && state.lipColor !== null) continue;
      baseBalls[i][0] = skin;
      if (baseBalls[i][1] === oldSkin) baseBalls[i][1] = skin;
    }
    for (const eyeIdx of EYE_BALLS) {
      if (baseBalls[eyeIdx]) baseBalls[eyeIdx][1] = skin;
    }
    for (const addIdx of FIXED_SKIN_ADDED) {
      if (fixedAdded[addIdx]) {
        fixedAdded[addIdx][4] = skin;
        if (fixedAdded[addIdx][5] === oldSkin) fixedAdded[addIdx][5] = skin;
      }
    }
  }
  if (state.lipColor !== null) {
    const lip = clamp(state.lipColor, 0, 255);
    for (const idx of LIP_BALLS) {
      if (baseBalls[idx]) baseBalls[idx][0] = lip;
    }
  }
  if (state.bodyFuzz > 0) {
    const fuzz = clamp(state.bodyFuzz, 0, 5);
    for (let i = 0; i < Math.min(118, baseBalls.length); i++) {
      if (!NON_SKIN_BASE_BALLS.has(i)) baseBalls[i][3] = fuzz;
    }
  }

  // 4. Iris colors (outlineColor col 1 on 68 & 69; col 0 stays 244 black pupil!).
  if (state.irisColor !== null) {
    const leftIris = clamp(state.irisColor, 0, 255);
    const rightIris = state.heterochromia && state.irisRightColor !== null
      ? clamp(state.irisRightColor, 0, 255)
      : leftIris;
    if (baseBalls[68]) {
      baseBalls[68][0] = 244;
      baseBalls[68][1] = leftIris;
      if (baseBalls[68][4] < 2) baseBalls[68][4] = 2;
    }
    if (baseBalls[69]) {
      baseBalls[69][0] = 244;
      baseBalls[69][1] = rightIris;
      if (baseBalls[69][4] < 2) baseBalls[69][4] = 2;
    }
  } else if (state.heterochromia && state.irisRightColor !== null && baseBalls[69]) {
    baseBalls[69][0] = 244;
    baseBalls[69][1] = clamp(state.irisRightColor, 0, 255);
    if (baseBalls[69][4] < 2) baseBalls[69][4] = 2;
  }

  // 5. Eyelid color (auto-harmonizes with custom skin when not explicitly overridden).
  if (state.eyelidColor !== null) {
    sections["256 eyelid color"] = [`${clamp(state.eyelidColor, 0, 255)}, -1`];
  } else if (state.skinColor !== null) {
    sections["256 eyelid color"] = [`${clamp(state.skinColor, 0, 255)}, -1`];
  }

  // 6. Eyebrows (color & thickness).
  const autoBrow = state.browColor !== null
    ? clamp(state.browColor, 0, 255)
    : (customHairIndex ?? hairPreset?.brow ?? null);
  if (autoBrow !== null) {
    const browSet = new Set(BROW_BALLS);
    for (const idx of BROW_BALLS) {
      if (baseBalls[idx]) {
        baseBalls[idx][0] = autoBrow;
        if (baseBalls[idx][1] >= 0) baseBalls[idx][1] = autoBrow;
      }
    }
    for (const line of leadingLines) {
      if (browSet.has(line[0]) && browSet.has(line[1])) {
        if (line[3] >= 0) line[3] = autoBrow;
        if (line[4] >= 0) line[4] = autoBrow;
        if (line[5] >= 0) line[5] = autoBrow;
      }
    }
  }

  // 7. Facial & feature sculpting deltas.
  const applyDelta = (indices, delta) => {
    if (!delta) return;
    for (const idx of indices) {
      if (baseBalls[idx]) baseBalls[idx][5] = clamp(baseBalls[idx][5] + delta, -28, 28);
    }
  };
  applyDelta(CHEEK_BALLS, clamp(state.cheekSize, -6, 10));
  applyDelta(CHIN_BALLS, clamp(state.chinSize, -6, 8));
  applyDelta(EAR_BALLS, clamp(state.earSize, -6, 10));
  applyDelta(NOSE_BALLS, clamp(state.noseSize, -5, 8));
  applyDelta(EYE_BALLS, clamp(state.eyeSize, -4, 8));
  applyDelta(IRIS_BALLS, Math.trunc(clamp(state.eyeSize, -4, 8) / 2));
  applyDelta(BROW_BALLS, clamp(state.browSize, -3, 6));
  if (state.noseSize) {
    const d = clamp(state.noseSize, -5, 8);
    for (const addIdx of [10, 11]) {
      if (fixedAdded[addIdx]) fixedAdded[addIdx][10] = clamp(fixedAdded[addIdx][10] + d, 2, 60);
    }
  }

  // 8. Proportions (Head, Feet, Limb/Body Default Scales).
  if (state.headScale !== 100) {
    sections["head enlargement"] = [String(clamp(state.headScale, 75, 130)), "0"];
  }
  if (state.feetScale !== 100) {
    sections["feet enlargement"] = [String(clamp(state.feetScale, 75, 130)), "0"];
  }
  if (state.bodyScale !== 100) {
    const s = String(clamp(state.bodyScale, 80, 120));
    sections["default scales"] = [s, s];
  }

  // 9. Eyelashes.
  if (state.eyelashes !== "heritage") {
    if (state.eyelashes === "none") {
      delete sections["eyelash info"];
    } else {
      const lengths = state.eyelashes === "short"
        ? "2, 3, 4, 3, 2, -1"
        : state.eyelashes === "long"
          ? "6, 8, 9, 8, 6, -1"
          : "4, 5, 6, 5, 4, -1";
      const spacing = state.eyelashes === "long" ? "45" : "50";
      const curl = String(clamp(state.lashCurl, 0, 48));
      sections["eyelash info"] = [
        lengths,
        curl,
        spacing,
        "244",
        "37, 39, 41, 43, 45, -1",
        "38, 40, 42, 44, 46, -1",
      ];
    }
  }

  // 10. Rosy cheeks & freckles (keeping all 17 negative-size dormant spots first!).
  if (state.rosyCheeks !== "heritage") {
    if (state.rosyCheeks === "off") {
      blushPaints = [];
    } else {
      const radius = state.rosyCheeks === "rosy" ? 34 : 24;
      const blush = clamp(state.blushColor ?? 46, 0, 255);
      blushPaints = [
        [8, radius, 0.2, 0.0, -0.98, blush, -1, 3, -1, -1, -1, 0],
        [9, radius, -0.2, 0.0, -0.98, blush, -1, 3, -1, -1, -1, 0],
      ];
    }
  }
  if (state.freckles !== "heritage") {
    const dot = clamp(state.freckleColor ?? 34, 0, 255);
    const rows = [];
    if (state.freckles === "nose" || state.freckles === "both") {
      rows.push(
        [83, 6, -0.35, -0.25, -0.9, dot, -1, 0, -1, -1, -1, 0],
        [83, 6, 0.35, -0.25, -0.9, dot, -1, 0, -1, -1, -1, 0],
        [83, 5, 0.0, -0.45, -0.89, dot, -1, 0, -1, -1, -1, 0],
      );
    }
    if (state.freckles === "cheeks" || state.freckles === "both") {
      rows.push(
        [8, 6, 0.15, -0.3, -0.94, dot, -1, 0, -1, -1, -1, 0],
        [8, 5, 0.42, -0.15, -0.89, dot, -1, 0, -1, -1, -1, 0],
        [9, 6, -0.15, -0.3, -0.94, dot, -1, 0, -1, -1, -1, 0],
        [9, 5, -0.42, -0.15, -0.89, dot, -1, 0, -1, -1, -1, 0],
      );
    }
    frecklePaints = rows;
  }

  sections["texture list"] = textures;
  sections["ballz info"] = baseBalls.map(nums => nums.join(", "));
  sections["add ball"] = [...fixedAdded, ...hairAdded].map(nums => nums.join(", "));
  sections["linez"] = [...leadingLines, ...hairLines, ...trailingLines].map(nums => nums.join(", "));
  sections["paint ballz"] = [...dormantSpots, ...frecklePaints, ...scalpPaints, ...blushPaints]
    .map(nums => nums.join(", "));
  return sections;
}

export function resolveCreatorOutfit(state, outfitsData, garmentsCatalog) {
  if (!garmentsCatalog) return null;
  const eff = effectiveCreatorAppearance(state);
  if (!eff && state.outfitMode !== "mix") return null;
  const appearance = eff || "WG";
  const isGirl = appearance.endsWith("G") || appearance.endsWith("GX");
  if (state.outfitMode === "diaper") {
    const wardrobe = createWardrobe({garments: garmentsCatalog, worn: []}, 0);
    wardrobe.need();
    return wardrobe.state();
  }
  if (state.outfitMode === "preset" && outfitsData) {
    const list = (isGirl ? outfitsData.girl?.full : outfitsData.boy?.full) ?? [];
    if (list.length) {
      const idx = ((state.presetOutfitIndex % list.length) + list.length) % list.length;
      try {
        return adoptionClothes({appearance, outfit: [idx]}, outfitsData, garmentsCatalog);
      } catch {
        // Fall through to wardrobe assembly if a preset references an excluded piece.
      }
    }
  }
  const wardrobe = createWardrobe({garments: garmentsCatalog, worn: []}, 0);
  const order = ["diaper", "top", "bottom", "socks", "hat", "glasses", "accessory"];
  for (const key of order) {
    const item = state.wardrobeSlots?.[key];
    if (item && Object.hasOwn(garmentsCatalog, item)) wardrobe.put(item);
  }
  wardrobe.need();
  return wardrobe.state();
}

function categorizeGarments(garmentsCatalog) {
  const groups = {diaper: [], top: [], bottom: [], socks: [], hat: [], glasses: [], accessory: []};
  if (!garmentsCatalog) return groups;
  for (const [name, info] of Object.entries(garmentsCatalog)) {
    const kind = info?.kind;
    if (!kind || kind >= 18 || /\bbubble\b/i.test(name)) continue;
    if (kind === 1) groups.diaper.push(name);
    else if (kind === 2 || kind === 3 || kind === 4 || kind === 6) groups.top.push(name);
    else if (kind === 5) groups.bottom.push(name);
    else if (kind === 7) groups.socks.push(name);
    else if (kind === 8 || kind === 9) groups.hat.push(name);
    else if (kind === 12) groups.glasses.push(name);
    else if ((kind >= 10 && kind <= 11) || (kind >= 13 && kind <= 17)) groups.accessory.push(name);
  }
  for (const list of Object.values(groups)) list.sort((a, b) => a.localeCompare(b));
  return groups;
}

function buildSwatchRow(doc, container, swatches, currentValue, onSelect, signal) {
  if (!container) return () => {};
  container.replaceChildren();
  const buttons = [];
  for (const swatch of swatches) {
    const btn = doc.createElement("button");
    btn.type = "button";
    btn.className = "creator-swatch";
    btn.title = swatch.label;
    btn.setAttribute("aria-label", swatch.label);
    if (swatch.hex) {
      btn.style.setProperty("--swatch-color", swatch.hex);
    } else {
      btn.dataset.swatchAuto = "true";
      btn.textContent = "Auto";
    }
    btn.addEventListener("click", () => onSelect(swatch.id), signal ? {signal} : undefined);
    container.append(btn);
    buttons.push([btn, swatch.id]);
  }
  const sync = active => {
    for (const [btn, id] of buttons) {
      btn.setAttribute("aria-pressed", String(id === active));
    }
  };
  sync(currentValue);
  return sync;
}

export function bindBabyCreator(doc, {
  cacheNode,
  outfitsNode,
  catalogNode,
  random,
  defaultFatness = 50,
  signal = null,
  onAdopt,
} = {}) {
  const listen = (el, type, fn) => {
    if (!el?.addEventListener) return;
    el.addEventListener(type, (...args) => {
      if (signal?.aborted) return;
      return fn(...args);
    }, signal ? {signal} : undefined);
  };
  const dialog = doc.getElementById("house-adopt");
  const form = doc.getElementById("house-adopt-form");
  const canvas = doc.getElementById("house-adopt-portrait");
  const nameInput = doc.getElementById("house-adopt-name");
  const appearanceSelect = doc.getElementById("house-adopt-appearance");
  const anotherBtn = doc.getElementById("house-adopt-variation");
  const errorOut = doc.getElementById("house-adopt-error");
  if (!form || !nameInput || !appearanceSelect) return null;

  let parsedCache = null;
  let outfitsData = null;
  let garmentsCatalog = null;
  let catalogStyles = null;

  function ensureData() {
    if (!parsedCache && cacheNode?.textContent) {
      try {
        parsedCache = JSON.parse(cacheNode.textContent);
      } catch {
        parsedCache = null;
      }
    }
    if (!outfitsData && outfitsNode?.textContent) {
      try {
        outfitsData = JSON.parse(outfitsNode.textContent);
      } catch {
        outfitsData = null;
      }
    }
    if (!garmentsCatalog) {
      garmentsCatalog = houseWardrobeCatalog(doc);
      if (!garmentsCatalog && catalogNode?.textContent) {
        try {
          garmentsCatalog = JSON.parse(catalogNode.textContent);
        } catch {
          garmentsCatalog = null;
        }
      }
    }
    if (!catalogStyles && parsedCache) {
      catalogStyles = extractCatalogHairstyles(parsedCache);
    }
  }

  const state = creatorDefaultState();
  state.fatness = Number.isInteger(defaultFatness) ? defaultFatness : 50;
  state.seed = undefined;
  if (!dialog?.querySelector?.("[data-creator-tab]")) {
    // Minimal fallback markup (e.g. non-studio unit test fixtures): keep legacy 3-field behavior working cleanly!
    const renderBasic = () => {
      ensureData();
      if (!canvas) return;
      canvas.hidden = true;
      drawCreatorPreview(doc, canvas, {
        appearance: appearanceSelect.value,
        seed: state.seed,
        fatness: state.fatness,
      });
      if (anotherBtn) anotherBtn.disabled = !appearanceSelect.value || canvas.hidden;
    };
    listen(dialog, "beforetoggle", event => {
      if (event.newState === "open") renderBasic();
    });
    listen(dialog, "babyz-dialog-open", renderBasic);
    listen(appearanceSelect, "change", () => {
      state.seed = undefined;
      renderBasic();
    });
    listen(anotherBtn, "click", () => {
      if (!appearanceSelect.value || anotherBtn.disabled) return;
      state.seed = Math.max(1, random());
      renderBasic();
    });
    listen(form, "submit", event => {
      event.preventDefault();
      try {
        if (errorOut) errorOut.textContent = "";
        onAdopt?.({
          names: [nameInput.value],
          appearance: appearanceSelect.value,
          seed: appearanceSelect.value ? state.seed : undefined,
          fatness: undefined,
          customVisual: false,
          customCare: false,
          sections: null,
          materials: null,
          outfit: null,
          state: null,
        });
      } catch (error) {
        if (errorOut) errorOut.textContent = error.message;
      }
    });
    return {render: renderBasic, state};
  }
  state.seed = Math.max(1, random());

  // Full Baby Creator Studio wiring
  const get = id => doc.getElementById(id);
  const twinField = get("babyz-code-twin");
  const twinsCheck = get("babyz-creator-twins");
  const advToggle = get("babyz-creator-advanced-toggle");
  const advTabBtn = dialog.querySelector('[data-creator-tab="advanced"]');
  const tabButtons = Array.from(dialog.querySelectorAll("[data-creator-tab]"));
  const tabPanels = Array.from(dialog.querySelectorAll("[data-creator-panel]"));

  function activateTab(tabName) {
    for (const btn of tabButtons) {
      const active = btn.dataset.creatorTab === tabName;
      btn.setAttribute("aria-selected", String(active));
      btn.tabIndex = active ? 0 : -1;
      btn.classList.toggle("is-active", active);
    }
    for (const panel of tabPanels) {
      panel.hidden = panel.dataset.creatorPanel !== tabName;
    }
  }
  for (const btn of tabButtons) {
    listen(btn, "click", () => activateTab(btn.dataset.creatorTab));
    listen(btn, "keydown", event => {
      const visible = tabButtons.filter(item => !item.hidden);
      const index = visible.indexOf(btn);
      if (index < 0 || !visible.length) return;
      const next = event.key === "ArrowRight" ? visible[(index + 1) % visible.length]
        : event.key === "ArrowLeft" ? visible[(index + visible.length - 1) % visible.length]
          : event.key === "Home" ? visible[0]
            : event.key === "End" ? visible.at(-1)
              : null;
      if (next) {
        event.preventDefault();
        activateTab(next.dataset.creatorTab);
        next.focus?.();
      }
    });
  }

  function populateAppearanceOptions() {
    const current = state.appearance;
    appearanceSelect.replaceChildren();
    if (state.genderFilter === "all") {
      const opt = doc.createElement("option");
      opt.value = "";
      opt.textContent = HERITAGE_LABELS[""];
      appearanceSelect.append(opt);
    }
    const forms = APPEARANCE_FORMS.filter(code => {
      const girl = code.endsWith("G") || code.endsWith("GX");
      return state.genderFilter === "all" || (state.genderFilter === "girl" ? girl : !girl);
    });
    for (const code of forms) {
      const opt = doc.createElement("option");
      opt.value = code;
      opt.textContent = HERITAGE_LABELS[code] ?? code;
      appearanceSelect.append(opt);
    }
    if (forms.includes(current) || (current === "" && state.genderFilter === "all")) {
      appearanceSelect.value = current;
    } else {
      state.appearance = forms[0] ?? "WG";
      appearanceSelect.value = state.appearance;
    }
  }

  let syncSkinSwatches = () => {};
  let syncHairSwatches = () => {};
  let syncTieSwatches = () => {};
  let syncIrisSwatches = () => {};
  let syncRightIrisSwatches = () => {};
  let syncLipSwatches = () => {};
  let syncLidSwatches = () => {};
  let syncBrowSwatches = () => {};
  let populatedDynamic = false;

  function populateDynamicCatalogs() {
    ensureData();
    if (populatedDynamic) return;
    populatedDynamic = true;

    const hairSelect = get("babyz-creator-hairstyle");
    if (hairSelect) {
      hairSelect.replaceChildren();
      const def = doc.createElement("option");
      def.value = "";
      def.textContent = "Heritage Hairstyle";
      hairSelect.append(def);
      for (const style of catalogStyles ?? []) {
        const opt = doc.createElement("option");
        opt.value = style.id;
        opt.textContent = style.label;
        hairSelect.append(opt);
      }
      hairSelect.value = state.hairstyle;
    }

    const groups = categorizeGarments(garmentsCatalog);
    const slotMap = [
      ["diaper", "babyz-creator-garment-diaper", "White Diaper (Default)"],
      ["top", "babyz-creator-garment-top", "None"],
      ["bottom", "babyz-creator-garment-bottom", "None"],
      ["socks", "babyz-creator-garment-socks", "Barefoot"],
      ["hat", "babyz-creator-garment-hat", "No Hat"],
      ["glasses", "babyz-creator-garment-glasses", "No Glasses"],
      ["accessory", "babyz-creator-garment-accessory", "No Accessory"],
    ];
    for (const [slot, elemId, emptyLabel] of slotMap) {
      const sel = get(elemId);
      if (!sel) continue;
      sel.replaceChildren();
      const none = doc.createElement("option");
      none.value = "";
      none.textContent = emptyLabel;
      sel.append(none);
      for (const name of groups[slot]) {
        const opt = doc.createElement("option");
        opt.value = name;
        opt.textContent = name;
        sel.append(opt);
      }
      sel.value = state.wardrobeSlots[slot] ?? "";
      listen(sel, "change", () => {
        state.wardrobeSlots[slot] = sel.value;
        state.outfitMode = "mix";
        syncControlsFromState();
        renderPreview();
      });
    }

    const favFoodSel = get("babyz-creator-fav-food");
    const disFoodSel = get("babyz-creator-disliked-food");
    if (favFoodSel && favFoodSel.options.length <= 1) {
      for (const [concept, label] of FOOD_CONCEPTS) {
        const opt = doc.createElement("option");
        opt.value = String(concept);
        opt.textContent = label;
        favFoodSel.append(opt);
      }
    }
    if (disFoodSel && disFoodSel.options.length <= 2) {
      for (const [concept, label] of FOOD_CONCEPTS) {
        if (concept === 108) continue; // Milk cannot be disliked in Babyz
        const opt = doc.createElement("option");
        opt.value = String(concept);
        opt.textContent = label;
        disFoodSel.append(opt);
      }
    }
    const favToySel = get("babyz-creator-fav-toy");
    if (favToySel && favToySel.options.length <= 1) {
      for (const [concept, label] of TOY_CONCEPTS) {
        const opt = doc.createElement("option");
        opt.value = String(concept);
        opt.textContent = label;
        favToySel.append(opt);
      }
    }

    syncSkinSwatches = buildSwatchRow(doc, get("babyz-creator-skin-swatches"), SKIN_SWATCHES, state.skinColor, val => {
      state.skinColor = val;
      syncControlsFromState();
      renderPreview();
    }, signal);
    syncHairSwatches = buildSwatchRow(doc, get("babyz-creator-hair-swatches"), HAIR_COLOR_PRESETS, state.hairColor, val => {
      state.hairColor = val;
      state.hairPaletteIndex = null;
      syncControlsFromState();
      renderPreview();
    }, signal);
    syncTieSwatches = buildSwatchRow(doc, get("babyz-creator-tie-swatches"), HAIR_TIE_SWATCHES, state.hairTieColor, val => {
      state.hairTieColor = val;
      syncControlsFromState();
      renderPreview();
    }, signal);
    syncIrisSwatches = buildSwatchRow(doc, get("babyz-creator-iris-swatches"), IRIS_SWATCHES, state.irisColor, val => {
      state.irisColor = val;
      syncControlsFromState();
      renderPreview();
    }, signal);
    syncRightIrisSwatches = buildSwatchRow(doc, get("babyz-creator-iris-right-swatches"), IRIS_SWATCHES, state.irisRightColor, val => {
      state.irisRightColor = val;
      syncControlsFromState();
      renderPreview();
    }, signal);
    syncLipSwatches = buildSwatchRow(doc, get("babyz-creator-lip-swatches"), LIP_SWATCHES, state.lipColor, val => {
      state.lipColor = val;
      syncControlsFromState();
      renderPreview();
    }, signal);
    syncLidSwatches = buildSwatchRow(doc, get("babyz-creator-lid-swatches"), EYELID_SWATCHES, state.eyelidColor, val => {
      state.eyelidColor = val;
      syncControlsFromState();
      renderPreview();
    }, signal);
    syncBrowSwatches = buildSwatchRow(doc, get("babyz-creator-brow-swatches"), BROW_SWATCHES, state.browColor, val => {
      state.browColor = val;
      syncControlsFromState();
      renderPreview();
    }, signal);
  }

  function populatePresetOutfits() {
    ensureData();
    const presetSel = get("babyz-creator-outfit-preset");
    if (!presetSel) return;
    const appearance = effectiveCreatorAppearance(state) || "WG";
    const isGirl = appearance.endsWith("G") || appearance.endsWith("GX");
    const list = (isGirl ? outfitsData?.girl?.full : outfitsData?.boy?.full) ?? [];
    presetSel.replaceChildren();
    list.forEach((pieces, idx) => {
      const opt = doc.createElement("option");
      opt.value = String(idx);
      opt.textContent = `${idx + 1}. ${pieces.join(" + ")}`;
      presetSel.append(opt);
    });
    if (!list.length) {
      const opt = doc.createElement("option");
      opt.value = "0";
      opt.textContent = "Classic Diaper";
      presetSel.append(opt);
    }
    state.presetOutfitIndex = clamp(state.presetOutfitIndex, 0, Math.max(0, list.length - 1));
    presetSel.value = String(state.presetOutfitIndex);
  }

  let compiledSections = null;
  let compiledMaterials = null;
  let compiledOutfit = null;

  function compileCurrent() {
    ensureData();
    const customVis = isVisualCustom(state);
    const customCare = isCareCustom(state);
    const effAppearance = effectiveCreatorAppearance(state);
    compiledOutfit = resolveCreatorOutfit(state, outfitsData, garmentsCatalog);
    if ((customVis || customCare) && parsedCache && effAppearance) {
      compiledSections = buildCreatorSections(parsedCache, {...state, appearance: effAppearance}, catalogStyles);
      compiledMaterials = compiledSections ? parseLinezText(cacheText(compiledSections).text) : null;
    } else {
      compiledSections = null;
      compiledMaterials = null;
    }
    return {effAppearance, customVis, customCare};
  }

  function updateGeneratedCodeReadout(effAppearance, customVis, customCare) {
    const out = get("babyz-code-generated");
    const copyBtn = get("babyz-code-copy");
    if (!out) return;
    if (!effAppearance || customVis || customCare) {
      out.value = customVis || customCare ? "Custom Reframed Baby (uses .baby / .babyz.json)" : "Classic Default (CU)";
      if (copyBtn) copyBtn.disabled = true;
      return;
    }
    try {
      out.value = soloCode({
        appearance: effAppearance,
        seed: clamp(state.seed, 1, 0x7fffffff),
        initialFatness: clamp(state.fatness, 0, 100),
        twins: state.twins,
      });
      if (copyBtn) copyBtn.disabled = false;
    } catch {
      out.value = "";
      if (copyBtn) copyBtn.disabled = true;
    }
  }

  function syncPaletteChip(inputId, chipId, val) {
    const input = get(inputId), chip = get(chipId);
    if (input) input.value = val === null ? "" : String(val);
    if (chip) {
      const pal = housePalette(doc);
      const hex = val !== null && pal?.[val] ? (pal[val].startsWith("#") ? pal[val] : `#${pal[val]}`) : "transparent";
      chip.style.background = hex;
    }
  }

  function syncControlsFromState() {
    populateAppearanceOptions();
    populatePresetOutfits();
    if (anotherBtn) anotherBtn.disabled = !effectiveCreatorAppearance(state);
    if (twinsCheck) twinsCheck.checked = state.twins;
    if (twinField?.parentElement) {
      twinField.parentElement.hidden = !state.twins;
      twinField.required = state.twins;
    }
    if (advToggle) advToggle.checked = state.advancedOpen;
    if (advTabBtn) advTabBtn.hidden = !state.advancedOpen;

    const setVal = (id, value, labelId = null, suffix = "") => {
      const el = get(id);
      if (el) el.value = String(value);
      const lbl = labelId ? get(labelId) : null;
      if (lbl) lbl.textContent = `${value}${suffix}`;
    };

    setVal("babyz-creator-gender", state.genderFilter);
    setVal("babyz-creator-voice", state.loadType);
    setVal("babyz-creator-yaw", state.yaw);
    setVal("babyz-creator-pose", state.pose);
    setVal("babyz-creator-expression", state.expression);
    setVal("babyz-creator-backdrop", state.backdrop);

    setVal("babyz-creator-fatness", state.fatness, "babyz-creator-fatness-val");
    setVal("babyz-creator-head-scale", state.headScale, "babyz-creator-head-scale-val", "%");
    setVal("babyz-creator-body-scale", state.bodyScale, "babyz-creator-body-scale-val", "%");
    setVal("babyz-creator-feet-scale", state.feetScale, "babyz-creator-feet-scale-val", "%");
    setVal("babyz-creator-body-fuzz", state.bodyFuzz, "babyz-creator-body-fuzz-val");
    setVal("babyz-creator-cheeks", state.cheekSize, "babyz-creator-cheeks-val");
    setVal("babyz-creator-ears", state.earSize, "babyz-creator-ears-val");
    setVal("babyz-creator-nose", state.noseSize, "babyz-creator-nose-val");
    setVal("babyz-creator-chin", state.chinSize, "babyz-creator-chin-val");
    setVal("babyz-creator-rosy", state.rosyCheeks);
    setVal("babyz-creator-freckles", state.freckles);

    setVal("babyz-creator-hairstyle", state.hairstyle);
    setVal("babyz-creator-hair-scale", state.hairScale, "babyz-creator-hair-scale-val", "%");
    setVal("babyz-creator-hair-fuzz", state.hairFuzz ?? -1, "babyz-creator-hair-fuzz-val");
    const fuzzLbl = get("babyz-creator-hair-fuzz-val");
    if (fuzzLbl && state.hairFuzz === null) fuzzLbl.textContent = "Auto";
    setVal("babyz-creator-eye-size", state.eyeSize, "babyz-creator-eye-size-val");
    setVal("babyz-creator-brow-size", state.browSize, "babyz-creator-brow-size-val");
    setVal("babyz-creator-eyelashes", state.eyelashes);
    setVal("babyz-creator-lash-curl", state.lashCurl, "babyz-creator-lash-curl-val");

    setVal("babyz-creator-outfit-mode", state.outfitMode);
    const presetRow = get("babyz-creator-preset-box");
    const mixRow = get("babyz-creator-mix-box");
    if (presetRow) presetRow.hidden = state.outfitMode !== "preset";
    if (mixRow) mixRow.hidden = state.outfitMode !== "mix";

    setVal("babyz-creator-seed", state.seed);
    setVal("babyz-creator-stage-move", state.stages[0], "babyz-creator-stage-move-val");
    setVal("babyz-creator-stage-talk", state.stages[1], "babyz-creator-stage-talk-val");
    setVal("babyz-creator-stage-music", state.stages[2], "babyz-creator-stage-music-val");
    setVal("babyz-creator-stage-grasp", state.stages[3], "babyz-creator-stage-grasp-val");
    setVal("babyz-creator-age", state.age, "babyz-creator-age-val");
    setVal("babyz-creator-energy", state.energy, "babyz-creator-energy-val");
    setVal("babyz-creator-fullness", state.fullness, "babyz-creator-fullness-val");
    setVal("babyz-creator-fav-food", state.favoriteFood);
    setVal("babyz-creator-disliked-food", state.dislikedFood);
    setVal("babyz-creator-fav-toy", state.favoriteToy);

    const hetCheck = get("babyz-creator-heterochromia");
    const hetBox = get("babyz-creator-heterochromia-box");
    if (hetCheck) hetCheck.checked = state.heterochromia;
    if (hetBox) hetBox.hidden = !state.heterochromia;

    syncSkinSwatches(state.skinColor);
    syncHairSwatches(state.hairPaletteIndex !== null ? "__custom__" : state.hairColor);
    syncTieSwatches(state.hairTieColor);
    syncIrisSwatches(state.irisColor);
    syncRightIrisSwatches(state.irisRightColor);
    syncLipSwatches(state.lipColor);
    syncLidSwatches(state.eyelidColor);
    syncBrowSwatches(state.browColor);

    syncPaletteChip("babyz-creator-pal-skin", "babyz-creator-pal-skin-chip", state.skinColor);
    syncPaletteChip("babyz-creator-pal-iris", "babyz-creator-pal-iris-chip", state.irisColor);
    syncPaletteChip("babyz-creator-pal-hair", "babyz-creator-pal-hair-chip", state.hairPaletteIndex);
    syncPaletteChip("babyz-creator-pal-lip", "babyz-creator-pal-lip-chip", state.lipColor);
  }

  function renderPreview() {
    const {effAppearance, customVis, customCare} = compileCurrent();
    updateGeneratedCodeReadout(effAppearance, customVis, customCare);
    if (!canvas) return;
    drawCreatorPreview(doc, canvas, {
      appearance: effAppearance,
      seed: effAppearance ? state.seed : undefined,
      materials: compiledMaterials,
      outfit: compiledOutfit,
      fatness: state.fatness,
      pose: state.pose,
      expression: state.expression,
      yaw: state.yaw,
      backdrop: state.backdrop,
    });
  }

  // Interactive horizontal drag-to-rotate on the preview canvas
  if (canvas) {
    let dragging = false, startX = 0, startYaw = 0;
    listen(canvas, "pointerdown", event => {
      dragging = true;
      startX = event.clientX;
      startYaw = state.yaw;
      canvas.setPointerCapture?.(event.pointerId);
    });
    listen(canvas, "pointermove", event => {
      if (!dragging) return;
      const delta = Math.round((event.clientX - startX) * 0.75);
      let next = startYaw + delta;
      while (next > 127) next -= 256;
      while (next < -128) next += 256;
      if (next !== state.yaw) {
        state.yaw = next;
        const yawSlider = get("babyz-creator-yaw");
        if (yawSlider) yawSlider.value = String(state.yaw);
        renderPreview();
      }
    });
    const stopDrag = () => { dragging = false; };
    listen(canvas, "pointerup", stopDrag);
    listen(canvas, "pointercancel", stopDrag);
  }

  const bindRange = (id, apply) => {
    const el = get(id);
    if (!el) return;
    listen(el, "input", () => {
      apply(Number(el.value));
      syncControlsFromState();
      renderPreview();
    });
  };
  const bindSelect = (id, apply) => {
    const el = get(id);
    if (!el) return;
    listen(el, "change", () => {
      apply(el.value);
      syncControlsFromState();
      renderPreview();
    });
  };

  bindSelect("babyz-creator-gender", val => {
    state.genderFilter = val;
    populateAppearanceOptions();
  });
  listen(appearanceSelect, "change", () => {
    state.appearance = appearanceSelect.value;
    state.seed = Math.max(1, random());
    syncControlsFromState();
    renderPreview();
  });
  listen(anotherBtn, "click", () => {
    state.seed = Math.max(1, random());
    syncControlsFromState();
    renderPreview();
  });
  listen(get("babyz-creator-random-name"), "click", () => {
    const eff = effectiveCreatorAppearance(state) || "WG";
    const isGirl = eff.endsWith("G") || eff.endsWith("GX");
    const pool = isGirl ? SUGGESTED_NAMES.girl : SUGGESTED_NAMES.boy;
    nameInput.value = pool[Math.abs(random()) % pool.length];
    if (state.twins && twinField && !twinField.value.trim()) {
      const others = pool.filter(n => n !== nameInput.value);
      twinField.value = others[Math.abs(random()) % others.length];
    }
  });
  bindSelect("babyz-creator-voice", val => { state.loadType = clamp(val, 0, 3); });
  listen(twinsCheck, "change", () => {
    state.twins = twinsCheck.checked;
    syncControlsFromState();
    renderPreview();
  });

  // Preview studio controls
  bindRange("babyz-creator-yaw", val => { state.yaw = clamp(val, -128, 127); });
  listen(get("babyz-creator-turn-left"), "click", () => {
    state.yaw = ((state.yaw - 20 + 384) % 256) - 128;
    syncControlsFromState();
    renderPreview();
  });
  listen(get("babyz-creator-turn-reset"), "click", () => {
    state.yaw = -24;
    syncControlsFromState();
    renderPreview();
  });
  listen(get("babyz-creator-turn-right"), "click", () => {
    state.yaw = ((state.yaw + 20 + 384) % 256) - 128;
    syncControlsFromState();
    renderPreview();
  });
  bindSelect("babyz-creator-pose", val => { state.pose = val; });
  bindSelect("babyz-creator-expression", val => { state.expression = val; });
  bindSelect("babyz-creator-backdrop", val => { state.backdrop = val; });

  // Body & Face controls
  bindRange("babyz-creator-fatness", val => { state.fatness = clamp(val, 0, 100); });
  bindRange("babyz-creator-head-scale", val => { state.headScale = clamp(val, 75, 130); });
  bindRange("babyz-creator-body-scale", val => { state.bodyScale = clamp(val, 80, 120); });
  bindRange("babyz-creator-feet-scale", val => { state.feetScale = clamp(val, 75, 130); });
  bindRange("babyz-creator-body-fuzz", val => { state.bodyFuzz = clamp(val, 0, 5); });
  bindRange("babyz-creator-cheeks", val => { state.cheekSize = clamp(val, -4, 8); });
  bindRange("babyz-creator-ears", val => { state.earSize = clamp(val, -4, 8); });
  bindRange("babyz-creator-nose", val => { state.noseSize = clamp(val, -3, 6); });
  bindRange("babyz-creator-chin", val => { state.chinSize = clamp(val, -4, 6); });
  bindSelect("babyz-creator-rosy", val => { state.rosyCheeks = val; });
  bindSelect("babyz-creator-freckles", val => { state.freckles = val; });

  // Hair & Eyes controls
  bindSelect("babyz-creator-hairstyle", val => { state.hairstyle = val; });
  bindRange("babyz-creator-hair-scale", val => { state.hairScale = clamp(val, 65, 145); });
  bindRange("babyz-creator-hair-fuzz", val => { state.hairFuzz = val < 0 ? null : clamp(val, 0, 6); });
  bindRange("babyz-creator-eye-size", val => { state.eyeSize = clamp(val, -3, 6); });
  bindRange("babyz-creator-brow-size", val => { state.browSize = clamp(val, -2, 4); });
  bindSelect("babyz-creator-eyelashes", val => { state.eyelashes = val; });
  bindRange("babyz-creator-lash-curl", val => { state.lashCurl = clamp(val, 0, 45); });

  // Outfit controls
  bindSelect("babyz-creator-outfit-mode", val => { state.outfitMode = val; });
  bindSelect("babyz-creator-outfit-preset", val => {
    state.presetOutfitIndex = clamp(val, 0, 200);
    state.outfitMode = "preset";
  });
  listen(get("babyz-creator-random-outfit"), "click", () => {
    ensureData();
    const eff = effectiveCreatorAppearance(state) || "WG";
    const isGirl = eff.endsWith("G") || eff.endsWith("GX");
    const list = (isGirl ? outfitsData?.girl?.full : outfitsData?.boy?.full) ?? [];
    if (list.length) {
      state.outfitMode = "preset";
      state.presetOutfitIndex = Math.abs(random()) % list.length;
      syncControlsFromState();
      renderPreview();
    }
  });

  // Advanced Settings toggle & controls
  listen(advToggle, "change", () => {
    state.advancedOpen = advToggle.checked;
    syncControlsFromState();
    if (state.advancedOpen) activateTab("advanced");
    else if (advTabBtn?.getAttribute("aria-selected") === "true") activateTab("basics");
  });

  const codeInput = get("babyz-code");
  const codeInfo = get("babyz-code-info");
  let appliedCode = "";
  function applyLoadedCode(showErrors = false) {
    ensureData();
    if (!codeInput) return null;
    const raw = codeInput.value.trim();
    if (!raw) {
      appliedCode = "";
      if (codeInfo) codeInfo.textContent = "";
      return null;
    }
    const parsed = parseAdoptionCode(raw);
    if (!parsed) {
      if (codeInfo && showErrors) codeInfo.textContent = "Check the adoption code, including the capital letters.";
      return null;
    }
    let mixPieces = null;
    if (parsed.outfit.length > 1 && outfitsData && garmentsCatalog) {
      mixPieces = adoptionClothes(parsed, outfitsData, garmentsCatalog);
    }
    const keepAdv = state.advancedOpen;
    const keepName = nameInput.value;
    Object.assign(state, creatorDefaultState(), {
      advancedOpen: keepAdv,
      appearance: parsed.appearance,
      seed: parsed.seed || Math.max(1, random()),
      fatness: parsed.fatness,
      twins: parsed.twins,
    });
    if (parsed.outfit.length === 1 && parsed.outfit[0] >= 0) {
      state.outfitMode = "preset";
      state.presetOutfitIndex = parsed.outfit[0];
    } else if (mixPieces) {
      state.outfitMode = "mix";
      for (const key of Object.keys(state.wardrobeSlots)) state.wardrobeSlots[key] = "";
      const groups = categorizeGarments(garmentsCatalog);
      for (const piece of mixPieces.worn) {
        for (const [slot, items] of Object.entries(groups)) {
          if (items.includes(piece)) state.wardrobeSlots[slot] = piece;
        }
      }
    } else {
      state.outfitMode = "diaper";
    }
    appliedCode = raw;
    nameInput.value = keepName;
    if (codeInfo) {
      codeInfo.textContent = `Loaded ${parsed.twins ? "Twins" : "Single baby"} code (${parsed.appearance}, seed ${state.seed}).`;
    }
    syncControlsFromState();
    renderPreview();
    return parsed;
  }
  listen(codeInput, "input", () => {
    appliedCode = "";
    const parsed = parseAdoptionCode(codeInput.value);
    if (parsed && codeInfo) {
      codeInfo.textContent = `${parsed.twins ? "Twins" : "One baby"} (${parsed.appearance}) — press Load Code to apply.`;
    } else if (codeInfo && !codeInput.value.trim()) {
      codeInfo.textContent = "";
    }
  });
  listen(get("babyz-code-load"), "click", () => applyLoadedCode(true));
  listen(get("babyz-code-copy"), "click", () => {
    const out = get("babyz-code-generated");
    if (!out?.value) return;
    doc.defaultView?.navigator?.clipboard?.writeText?.(out.value).catch(() => {});
    if (codeInfo) codeInfo.textContent = "Copied adoption code to clipboard.";
  });

  listen(get("babyz-creator-seed"), "change", event => {
    state.seed = clamp(event.target.value, 1, 0x7fffffff);
    syncControlsFromState();
    renderPreview();
  });
  bindRange("babyz-creator-stage-move", val => { state.stages[0] = clamp(val, 0, 9); });
  bindRange("babyz-creator-stage-talk", val => { state.stages[1] = clamp(val, 0, 9); });
  bindRange("babyz-creator-stage-music", val => { state.stages[2] = clamp(val, 0, 9); });
  bindRange("babyz-creator-stage-grasp", val => { state.stages[3] = clamp(val, 0, 9); });
  for (const btn of dialog.querySelectorAll("[data-milestone-preset]")) {
    listen(btn, "click", () => {
      const preset = btn.dataset.milestonePreset;
      state.stages = preset === "crawler" ? [2, 1, 2, 3]
        : preset === "toddler" ? [7, 4, 5, 7]
          : preset === "master" ? [9, 9, 9, 9]
            : [0, 0, 0, 0];
      syncControlsFromState();
      renderPreview();
    });
  }
  bindRange("babyz-creator-age", val => { state.age = clamp(val, 0, 100); });
  bindRange("babyz-creator-energy", val => { state.energy = clamp(val, 0, 100); });
  bindRange("babyz-creator-fullness", val => { state.fullness = clamp(val, 0, 100); });
  bindSelect("babyz-creator-fav-food", val => { state.favoriteFood = Number(val); });
  bindSelect("babyz-creator-disliked-food", val => { state.dislikedFood = Number(val); });
  bindSelect("babyz-creator-fav-toy", val => { state.favoriteToy = Number(val); });

  listen(get("babyz-creator-heterochromia"), "change", event => {
    state.heterochromia = event.target.checked;
    if (state.heterochromia && state.irisRightColor === null) {
      state.irisRightColor = state.irisColor ?? 134;
    }
    syncControlsFromState();
    renderPreview();
  });

  const bindPaletteInput = (inputId, apply) => {
    const el = get(inputId);
    if (!el) return;
    listen(el, "change", () => {
      const raw = el.value.trim();
      apply(raw === "" ? null : clamp(raw, 0, 255));
      syncControlsFromState();
      renderPreview();
    });
  };
  bindPaletteInput("babyz-creator-pal-skin", val => { state.skinColor = val; });
  bindPaletteInput("babyz-creator-pal-iris", val => { state.irisColor = val; });
  bindPaletteInput("babyz-creator-pal-hair", val => { state.hairPaletteIndex = val; });
  bindPaletteInput("babyz-creator-pal-lip", val => { state.lipColor = val; });

  // Randomize & Reset
  listen(get("babyz-creator-randomize"), "click", () => {
    ensureData();
    const pick = arr => arr[Math.abs(random()) % arr.length];
    const forms = APPEARANCE_FORMS.filter(code => {
      const girl = code.endsWith("G") || code.endsWith("GX");
      return state.genderFilter === "all" || (state.genderFilter === "girl" ? girl : !girl);
    });
    state.appearance = pick(forms);
    state.seed = Math.max(1, random());
    state.skinColor = pick(SKIN_SWATCHES.slice(1)).id;
    state.hairstyle = catalogStyles?.length ? pick(catalogStyles).id : "";
    state.hairColor = pick(HAIR_COLOR_PRESETS.slice(1)).id;
    state.hairPaletteIndex = null;
    state.hairTieColor = pick(HAIR_TIE_SWATCHES.slice(1)).id;
    state.irisColor = pick(IRIS_SWATCHES.slice(1)).id;
    state.fatness = 35 + (Math.abs(random()) % 36);
    state.headScale = 94 + (Math.abs(random()) % 17);
    state.cheekSize = -2 + (Math.abs(random()) % 6);
    state.earSize = -2 + (Math.abs(random()) % 6);
    state.noseSize = -1 + (Math.abs(random()) % 5);
    state.eyeSize = -1 + (Math.abs(random()) % 5);
    state.rosyCheeks = pick(["off", "soft", "rosy", "heritage"]);
    state.freckles = pick(["off", "off", "nose", "both"]);
    state.eyelashes = pick(["heritage", "short", "classic", "long"]);
    const isGirl = state.appearance.endsWith("G") || state.appearance.endsWith("GX");
    const list = (isGirl ? outfitsData?.girl?.full : outfitsData?.boy?.full) ?? [];
    if (list.length) {
      state.outfitMode = "preset";
      state.presetOutfitIndex = Math.abs(random()) % list.length;
    }
    syncControlsFromState();
    renderPreview();
  });

  listen(get("babyz-creator-reset"), "click", () => {
    const keepAdv = state.advancedOpen;
    const keepApp = state.appearance;
    appliedCode = "";
    if (codeInput) codeInput.value = "";
    if (codeInfo) codeInfo.textContent = "";
    Object.assign(state, creatorDefaultState(), {
      advancedOpen: keepAdv,
      appearance: keepApp,
      fatness: Number.isInteger(defaultFatness) ? defaultFatness : 50,
      seed: Math.max(1, random()),
    });
    syncControlsFromState();
    renderPreview();
  });

  listen(dialog, "beforetoggle", event => {
    if (event.newState === "open") {
      if (errorOut) errorOut.textContent = "";
      populateDynamicCatalogs();
      syncControlsFromState();
      renderPreview();
    }
  });
  listen(dialog, "babyz-dialog-open", () => {
    if (errorOut) errorOut.textContent = "";
    populateDynamicCatalogs();
    syncControlsFromState();
    renderPreview();
  });

  listen(form, "submit", event => {
    event.preventDefault();
    try {
      if (errorOut) errorOut.textContent = "";
      // If the player typed an adoption code into the Advanced tab without clicking Load Code yet, apply it if valid.
      if (state.advancedOpen && codeInput?.value.trim() && appliedCode !== codeInput.value.trim()) {
        const loaded = applyLoadedCode(true);
        if (!loaded) throw new Error("Check the adoption code in Advanced Settings, or clear the code field.");
      }
      const {effAppearance, customVis, customCare} = compileCurrent();
      const names = [nameInput.value];
      if (state.twins) names.push(twinField?.value ?? "");
      onAdopt?.({
        names,
        appearance: effAppearance,
        seed: effAppearance ? clamp(state.seed, 1, 0x7fffffff) : undefined,
        fatness: clamp(state.fatness, 0, 100),
        customVisual: customVis,
        customCare,
        sections: compiledSections,
        materials: compiledMaterials,
        outfit: compiledOutfit,
        state: {...state, stages: [...state.stages]},
      });
    } catch (error) {
      if (errorOut) errorOut.textContent = error.message;
    }
  });

  return {
    state,
    render: () => {
      populateDynamicCatalogs();
      syncControlsFromState();
      renderPreview();
    },
    openAdvancedCode() {
      state.advancedOpen = true;
      populateDynamicCatalogs();
      syncControlsFromState();
      activateTab("advanced");
      renderPreview();
      codeInput?.focus?.();
    },
  };
}
