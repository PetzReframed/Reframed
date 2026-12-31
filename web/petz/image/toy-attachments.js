// Cross-game toy-to-character animation attachment rules, socket catalogs,
// clip-item recommendations, native grab-ball/hold-point lookups, and nearest-neighbor
// RGBA sprite transforms for Image Maker (web/petz/image/).

export const CONNECTED_TOY_LIMITS = Object.freeze({
  minOffset: -240,
  maxOffset: 240,
  minScalePercent: 25,
  maxScalePercent: 250,
  minAngleDeg: -180,
  maxAngleDeg: 180,
});

export const PETZ_TOY_SOCKETS = Object.freeze([
  Object.freeze({ id: "auto", label: "Auto (match animation)" }),
  Object.freeze({ id: "mouth", label: "Mouth / Jaws" }),
  Object.freeze({ id: "prop", label: "Paws / Prop socket" }),
  Object.freeze({ id: "suckle", label: "Suckle (mouth tip)" }),
  Object.freeze({ id: "paw-left", label: "Left paw" }),
  Object.freeze({ id: "paw-right", label: "Right paw" }),
  Object.freeze({ id: "floor-front", label: "Floor in front / Bowl" }),
  Object.freeze({ id: "ride", label: "Under feet / Ride & bed" }),
]);

export const BABYZ_TOY_SOCKETS = Object.freeze([
  Object.freeze({ id: "auto", label: "Auto (match animation)" }),
  Object.freeze({ id: "hand", label: "Hands (finger-wrapped)" }),
  Object.freeze({ id: "mouth", label: "Mouth (drink / spoon bite)" }),
  Object.freeze({ id: "belly", label: "Belly / Lap (drum)" }),
  Object.freeze({ id: "head-top", label: "Top of head (brush / therm)" }),
  Object.freeze({ id: "floor-behind", label: "Seat / Floor behind" }),
]);

export const ODDBALLZ_TOY_SOCKETS = Object.freeze([
  Object.freeze({ id: "auto", label: "Auto (match animation)" }),
  Object.freeze({ id: "paws", label: "Paws / Hands (prop socket)" }),
  Object.freeze({ id: "mouth", label: "Mouth / Chin" }),
  Object.freeze({ id: "suckle", label: "Suckle (Locopop in mouth)" }),
  Object.freeze({ id: "hand-right", label: "Right hand" }),
  Object.freeze({ id: "hand-left", label: "Left hand" }),
  Object.freeze({ id: "ride", label: "Under feet / Ride" }),
  Object.freeze({ id: "floor-behind", label: "Floor / Liqui-Food" }),
]);

export function toySocketsForGame(game) {
  if (game === "babyz") return BABYZ_TOY_SOCKETS;
  if (game === "oddballz") return ODDBALLZ_TOY_SOCKETS;
  return PETZ_TOY_SOCKETS;
}

export function normalizeConnectedToySpec(spec, game = "petz") {
  if (!spec || typeof spec !== "object") return null;
  const toyId = typeof spec.toyId === "string" ? spec.toyId.trim() : "";
  if (!toyId) return null;
  const validSockets = new Set(toySocketsForGame(game).map(s => s.id));
  const socket = typeof spec.socket === "string" && validSockets.has(spec.socket)
    ? spec.socket
    : "auto";
  const rawClip = spec.clip;
  const clip = rawClip === null || rawClip === undefined || rawClip === "" || rawClip === "auto"
    ? null
    : (Number.isInteger(Number(rawClip)) && Number(rawClip) >= 0 ? Math.trunc(Number(rawClip)) : null);
  const clamp = (val, lo, hi, def) => {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : def;
  };
  return {
    toyId,
    socket,
    clip,
    palette: typeof spec.palette === "string" ? spec.palette : "",
    offsetX: clamp(spec.offsetX, CONNECTED_TOY_LIMITS.minOffset, CONNECTED_TOY_LIMITS.maxOffset, 0),
    offsetY: clamp(spec.offsetY, CONNECTED_TOY_LIMITS.minOffset, CONNECTED_TOY_LIMITS.maxOffset, 0),
    scalePercent: clamp(spec.scalePercent, CONNECTED_TOY_LIMITS.minScalePercent, CONNECTED_TOY_LIMITS.maxScalePercent, 100),
    angleDeg: clamp(spec.angleDeg, CONNECTED_TOY_LIMITS.minAngleDeg, CONNECTED_TOY_LIMITS.maxAngleDeg, 0),
    flipX: Boolean(spec.flipX),
  };
}

const PETZ_CAT_SUCKLE_CLIPS = new Set([313, 314, 315, 316, 317, 319]);
const PETZ_CAT_BOWL_CLIPS = new Set([64, 65, 66, 67, 68, 312, 318, 324]);
const PETZ_CAT_CHEW_CLIPS = new Set([37]);
const PETZ_CAT_HOLD_CLIPS = new Set([121, 122, 214, 216, 218, 219]);
const PETZ_CAT_PICKUP_CLIPS = new Set([354]);
const PETZ_CAT_NOSE_CLIPS = new Set([161, 162, 164, 165, 166, 178]);
const PETZ_CAT_SWAT_CLIPS = new Set([1, 31, 33, 257, 258, 259, 260, 325, 326, 327, 328, 329, 330, 331, 332, 333, 334, 345, 346]);
const PETZ_CAT_SNAG_CLIPS = new Set([270]);
const PETZ_CAT_BASKET_CLIPS = new Set([13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 488]);
const PETZ_CAT_RIDE_CLIPS = new Set([415, 452]);
const PETZ_CAT_HOOP_CLIPS = new Set([441]);
const PETZ_CAT_SCRATCH_CLIPS = new Set([40]);
const PETZ_CAT_DIG_CLIPS = new Set([81, 88]);

const PETZ_DOG_FETCH_CLIPS = new Set([11, 21, 146, 246, 247, 439]);
const PETZ_DOG_TUG_CLIPS = new Set([371, 372, 373, 374, 375, 376, 378, 379, 380, 381, 382, 383, 384, 385, 386, 387]);
const PETZ_DOG_CHEW_CLIPS = new Set([131, 132]);
const PETZ_DOG_BOWL_CLIPS = new Set([28, 148, 338, 339]);
const PETZ_DOG_NOSE_CLIPS = new Set([221, 222, 223, 224]);
const PETZ_DOG_DIG_CLIPS = new Set([136, 137, 138, 139, 140]);
const PETZ_DOG_BASKET_CLIPS = new Set([116, 117, 118, 119, 120, 121, 122, 408, 409, 443]);
const PETZ_DOG_RIDE_CLIPS = new Set([5, 20]);
const PETZ_DOG_SNAG_CLIPS = new Set([9]);
const PETZ_DOG_HOOP_CLIPS = new Set([181]);
const PETZ_DOG_SWAT_CLIPS = new Set([345, 346, 347, 348, 397, 398, 423]);

const BABYZ_BOTTLE_CLIPS = new Set([151, 317, 357, 358, 359, 360, 361]);
const BABYZ_SPOON_MOUTH_CLIPS = new Set([134, 230, 254, 255, 256, 257, 258, 270, 291]);
const BABYZ_FOOD_HAND_CLIPS = new Set([
  137, 138, 139, 147, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166,
  313, 343, 344, 345, 346, 347, 348,
]);
const BABYZ_HAND_TOY_CLIPS = new Set([
  44, 45, 46,
  64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74,
  82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97,
  101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112,
  149, 167, 168, 169, 198, 199, 200,
  214, 215, 216, 217, 218, 219, 220, 221, 222, 223, 224, 225, 226, 227, 228, 229,
  231, 232, 233, 234, 235, 236, 237, 238,
  352, 353,
]);
const BABYZ_BLOCK_CLIPS = new Set([
  177, 178,
  184, 185, 186, 187, 188, 189, 190,
  191, 192, 193, 194, 195, 196, 197,
  201, 241, 242, 243,
]);
const BABYZ_PIANO_CLIPS = new Set([56, 57, 58, 75, 98, 99]);
const BABYZ_CHAIR_CLIPS = new Set([123, 135, 136, 140, 141, 142, 143, 144, 145, 146, 148, 150, 152, 153, 154, 155]);
const BABYZ_BATH_CLIPS = new Set([287, 288]);

const ODDBALLZ_SUCKLE_CLIPS = new Set([100, 103, 107]);
const ODDBALLZ_EAT_PAWS_CLIP = 6;
const ODDBALLZ_PAWS_CLIPS = new Set([
  50, 121, 123, 124, 125, 142, 143, 177, 178, 191,
  255, 256, 257, 277, 278, 280,
]);
const ODDBALLZ_EYE_CLIPS = new Set([316]);
const ODDBALLZ_THROW_CLIPS = new Set([302]);
const ODDBALLZ_HANG_CLIPS = new Set([229]);
const ODDBALLZ_RIDE_CLIPS = new Set([283, 317]);
const ODDBALLZ_MOUTH_CLIPS = new Set([16, 69, 75, 78, 132, 152, 168, 206, 208]);
const ODDBALLZ_FLOOR_FOOD_CLIPS = new Set([122, 158, 159, 232]);

export function classifyClipItemHint({ game = "petz", species = "dog", clipId = -1 } = {}) {
  const c = Number(clipId);
  if (!Number.isInteger(c) || c < 0) return null;

  if (game === "babyz") {
    if (BABYZ_BOTTLE_CLIPS.has(c)) {
      return {
        category: "bottle",
        hintLabel: "Bottle drinking clip",
        defaultSocket: "mouth",
        recommendedIds: ["milk-bottle", "medicine-dropper"],
        keywords: ["bottle", "dropper"],
      };
    }
    if (BABYZ_SPOON_MOUTH_CLIPS.has(c)) {
      return {
        category: "spoon",
        hintLabel: "Spoon / snack bite clip",
        defaultSocket: "mouth",
        recommendedIds: ["spoon", "food-blob", "cookie-jar", "cracker-box"],
        keywords: ["spoon", "food", "cookie", "cracker"],
      };
    }
    if (BABYZ_FOOD_HAND_CLIPS.has(c)) {
      return {
        category: "food",
        hintLabel: "Held food / spoon clip",
        defaultSocket: "hand",
        recommendedIds: ["food-blob", "spoon", "cookie-jar", "cracker-box", "banana-food-jar", "carrot-food-jar", "peas-food-jar"],
        keywords: ["food", "spoon", "cookie", "cracker", "jar", "bowl"],
      };
    }
    if (BABYZ_BLOCK_CLIPS.has(c)) {
      return {
        category: "blocks",
        hintLabel: "Block play clip",
        defaultSocket: "hand",
        recommendedIds: ["block", "block-bucket"],
        keywords: ["block"],
      };
    }
    if (BABYZ_PIANO_CLIPS.has(c)) {
      return {
        category: "piano",
        hintLabel: "Floor piano / music clip",
        defaultSocket: "floor-behind",
        recommendedIds: ["floor-piano", "drum", "rattle"],
        keywords: ["piano", "drum", "rattle"],
      };
    }
    if (BABYZ_CHAIR_CLIPS.has(c)) {
      return {
        category: "chair",
        hintLabel: "High chair clip",
        defaultSocket: "floor-behind",
        recommendedIds: ["high-chair", "spoon", "milk-bottle", "food-blob"],
        keywords: ["high-chair", "high chair", "spoon", "bottle"],
      };
    }
    if (BABYZ_BATH_CLIPS.has(c)) {
      return {
        category: "bath",
        hintLabel: "Bath splash clip",
        defaultSocket: "hand",
        recommendedIds: ["rubber-ducky", "sponge", "towel", "bathtub"],
        keywords: ["ducky", "sponge", "towel", "bath"],
      };
    }
    if (BABYZ_HAND_TOY_CLIPS.has(c)) {
      return {
        category: "hand",
        hintLabel: "Held toy clip",
        defaultSocket: "hand",
        recommendedIds: [
          "rattle", "teddy-bear", "panda-bear", "pink-rag-doll", "brown-rag-doll",
          "clown-doll", "rubber-star-ball", "rubber-duo-ball", "rubber-ducky", "dogz-plush", "catz-plush",
        ],
        keywords: ["rattle", "doll", "teddy", "panda", "ball", "plush", "ducky"],
      };
    }
    return null;
  }

  if (game === "oddballz") {
    if (ODDBALLZ_SUCKLE_CLIPS.has(c)) {
      return {
        category: "suckle",
        hintLabel: "Locopop suckling clip",
        defaultSocket: "suckle",
        recommendedIds: ["LOLP"],
        keywords: ["lollipop", "locopop"],
      };
    }
    if (c === ODDBALLZ_EAT_PAWS_CLIP || ODDBALLZ_PAWS_CLIPS.has(c)) {
      return {
        category: "paws",
        hintLabel: "Held item / grub clip",
        defaultSocket: "paws",
        recommendedIds: ["GRUB", "MOLE", "BALL", "EYE", "MAGN", "RGUN"],
        keywords: ["grub", "atomic", "ball", "eyeball", "gravitron"],
      };
    }
    if (ODDBALLZ_EYE_CLIPS.has(c)) {
      return {
        category: "eye",
        hintLabel: "Held eyeball clip",
        defaultSocket: "paws",
        recommendedIds: ["EYE", "GRUB"],
        keywords: ["eyeball", "grub"],
      };
    }
    if (ODDBALLZ_THROW_CLIPS.has(c)) {
      return {
        category: "throw",
        hintLabel: "Right-hand throw clip",
        defaultSocket: "hand-right",
        recommendedIds: ["SNOW", "BALL", "GRUB", "MOLE"],
        keywords: ["snowball", "ball", "grub"],
      };
    }
    if (ODDBALLZ_HANG_CLIPS.has(c)) {
      return {
        category: "hang",
        hintLabel: "Snag-hang clip",
        defaultSocket: "hand-left",
        recommendedIds: ["MOLE", "MAGN", "LOLP"],
        keywords: ["atomic", "gravitron", "lollipop"],
      };
    }
    if (ODDBALLZ_RIDE_CLIPS.has(c)) {
      return {
        category: "ride",
        hintLabel: "Ride / balance clip",
        defaultSocket: "ride",
        recommendedIds: ["BALL", "WIND"],
        keywords: ["seismo", "pogo"],
      };
    }
    if (ODDBALLZ_FLOOR_FOOD_CLIPS.has(c)) {
      return {
        category: "floor",
        hintLabel: "Liqui-Food eating clip",
        defaultSocket: "floor-behind",
        recommendedIds: ["FOOD", "GRUB"],
        keywords: ["liqui-food", "food", "grub"],
      };
    }
    if (ODDBALLZ_MOUTH_CLIPS.has(c)) {
      return {
        category: "mouth",
        hintLabel: "Mouth pickup / spit clip",
        defaultSocket: "mouth",
        recommendedIds: ["GRUB", "RGUN", "FIRE", "MAGN", "SNOW"],
        keywords: ["grub", "transformer", "blaster", "gravitron"],
      };
    }
    return null;
  }

  // Petz (Cat & Dog)
  if (species === "cat") {
    if (PETZ_CAT_SUCKLE_CLIPS.has(c)) {
      return {
        category: "suckle",
        hintLabel: "Bottle suckling clip",
        defaultSocket: "suckle",
        recommendedIds: ["Toyz/Milk Bottle.toy"],
        keywords: ["milk bottle"],
      };
    }
    if (PETZ_CAT_BOWL_CLIPS.has(c)) {
      return {
        category: "bowl",
        hintLabel: "Eat / drink clip",
        defaultSocket: "floor-front",
        recommendedIds: ["Toyz/Red Cat Food Bowl.toy", "Toyz/Green Cat Food Bowl.toy", "Toyz/White Water Bowl.toy", "Toyz/Fish Bone.toy"],
        keywords: ["cat food bowl", "water bowl", "plate of leftovers", "mug", "fish", "cheese", "treat"],
      };
    }
    if (PETZ_CAT_CHEW_CLIPS.has(c)) {
      return {
        category: "chew",
        hintLabel: "Chew clip",
        defaultSocket: "prop",
        recommendedIds: ["Toyz/Fish Bone.toy", "rez3d:MOUSE", "Toyz/Catz Plush.toy", "Toyz/Wool Chew Doll.toy"],
        keywords: ["fish bone", "mouse", "chew", "plush"],
      };
    }
    if (PETZ_CAT_HOLD_CLIPS.has(c)) {
      return {
        category: "hold",
        hintLabel: "Toy-holding clip",
        defaultSocket: "prop",
        recommendedIds: ["rez3d:MOUSE", "Toyz/Yarn Ball.toy", "Toyz/Jingle Ball.toy", "Toyz/Fish Bone.toy", "Toyz/Catz Plush.toy"],
        keywords: ["mouse", "yarn", "jingle", "fish bone", "plush", "feather"],
      };
    }
    if (PETZ_CAT_PICKUP_CLIPS.has(c)) {
      return {
        category: "mouth",
        hintLabel: "Mouth pick-up clip",
        defaultSocket: "mouth",
        recommendedIds: ["rez3d:MOUSE", "Toyz/Fish Bone.toy", "Toyz/Jingle Ball.toy", "Toyz/Yarn Ball.toy"],
        keywords: ["mouse", "fish bone", "ball", "plush"],
      };
    }
    if (PETZ_CAT_NOSE_CLIPS.has(c)) {
      return {
        category: "nose",
        hintLabel: "Nose-push toy clip",
        defaultSocket: "floor-front",
        recommendedIds: ["Toyz/Yarn Ball.toy", "Toyz/Jingle Ball.toy", "Toyz/Auto-Rolling Ball.toy", "Toyz/Tennis Ball.toy"],
        keywords: ["yarn", "jingle", "rolling ball", "ball"],
      };
    }
    if (PETZ_CAT_SNAG_CLIPS.has(c)) {
      return {
        category: "snag",
        hintLabel: "Snag-hang clip",
        defaultSocket: "paw-left",
        recommendedIds: ["Toyz/Yellow Cat Dancer.toy", "Toyz/Red Feather.toy", "Toyz/Yarn Ball.toy"],
        keywords: ["cat dancer", "feather", "yarn"],
      };
    }
    if (PETZ_CAT_SWAT_CLIPS.has(c)) {
      return {
        category: "swat",
        hintLabel: "Toy swat clip",
        defaultSocket: "prop",
        recommendedIds: ["Toyz/Yarn Ball.toy", "Toyz/Red Feather.toy", "Toyz/Yellow Cat Dancer.toy", "rez3d:MOUSE", "Toyz/Jingle Ball.toy"],
        keywords: ["yarn", "feather", "cat dancer", "mouse", "jingle"],
      };
    }
    if (PETZ_CAT_BASKET_CLIPS.has(c)) {
      return {
        category: "basket",
        hintLabel: "Basket / bed clip",
        defaultSocket: "ride",
        recommendedIds: ["Toyz/Wicker Basket.toy", "Toyz/Nest Bed.toy", "Toyz/Satin Pillow.toy"],
        keywords: ["basket", "bed", "pillow"],
      };
    }
    if (PETZ_CAT_RIDE_CLIPS.has(c)) {
      return {
        category: "ride",
        hintLabel: "Platform / ride clip",
        defaultSocket: "ride",
        recommendedIds: ["Toyz/Skateboard.toy", "Toyz/Sled.toy", "Toyz/Blue Carpet.toy", "Toyz/Short Stool.toy"],
        keywords: ["skateboard", "sled", "carpet", "stool"],
      };
    }
    if (PETZ_CAT_HOOP_CLIPS.has(c)) {
      return {
        category: "hoop",
        hintLabel: "Hoop jump clip",
        defaultSocket: "prop",
        recommendedIds: ["Toyz/Gold Hoop.toy", "Toyz/Silver Hoop.toy"],
        keywords: ["hoop"],
      };
    }
    if (PETZ_CAT_SCRATCH_CLIPS.has(c)) {
      return {
        category: "scratch",
        hintLabel: "Scratching post clip",
        defaultSocket: "floor-front",
        recommendedIds: ["Toyz/Burlap Scratching Post.toy", "Toyz/Wool Scratching Post.toy"],
        keywords: ["scratching post"],
      };
    }
    if (PETZ_CAT_DIG_CLIPS.has(c)) {
      return {
        category: "dig",
        hintLabel: "Digging clip",
        defaultSocket: "floor-front",
        recommendedIds: ["rez3d:DIRT", "rez3d:SAND", "rez3d:GRASS"],
        keywords: ["mound", "dirt", "sand"],
      };
    }
    return null;
  }

  // Petz Dog
  if (PETZ_DOG_TUG_CLIPS.has(c)) {
    return {
      category: "tug",
      hintLabel: "Tug-of-war clip",
      defaultSocket: "mouth",
      recommendedIds: ["Toyz/Tug Toy.toy", "Toyz/Bone.toy", "Toyz/Stick.toy", "Toyz/Driftwood.toy", "Toyz/Chewy Sneaker.toy"],
      keywords: ["tug toy", "bone", "stick", "driftwood", "sneaker", "chew"],
    };
  }
  if (PETZ_DOG_FETCH_CLIPS.has(c)) {
    return {
      category: "fetch",
      hintLabel: "Fetch / carry toy clip",
      defaultSocket: "mouth",
      recommendedIds: [
        "Toyz/Bone.toy", "Toyz/Stick.toy", "Toyz/Green Flying Disk.toy",
        "Toyz/Yellow Flying Disk.toy", "Toyz/Tennis Ball.toy", "Toyz/Red Boomerang.toy",
      ],
      keywords: ["bone", "stick", "flying disk", "tennis ball", "boomerang", "ball"],
    };
  }
  if (PETZ_DOG_CHEW_CLIPS.has(c)) {
    return {
      category: "chew",
      hintLabel: "Chew clip",
      defaultSocket: "mouth",
      recommendedIds: ["Toyz/Bone.toy", "Toyz/Chewy Sneaker.toy", "Toyz/Wool Chew Doll.toy", "Toyz/Stick.toy", "Toyz/Dogz Plush.toy"],
      keywords: ["bone", "sneaker", "chew", "stick", "plush"],
    };
  }
  if (PETZ_DOG_BOWL_CLIPS.has(c)) {
    return {
      category: "bowl",
      hintLabel: "Eat / drink clip",
      defaultSocket: "floor-front",
      recommendedIds: ["Toyz/Blue Dog Food Bowl.toy", "Toyz/Gray Dog Food Bowl.toy", "Toyz/Brown Water Bowl.toy", "Toyz/Bone.toy"],
      keywords: ["dog food bowl", "water bowl", "mug", "treat", "bone"],
    };
  }
  if (PETZ_DOG_NOSE_CLIPS.has(c)) {
    return {
      category: "nose",
      hintLabel: "Nose-push toy clip",
      defaultSocket: "floor-front",
      recommendedIds: ["Toyz/Tennis Ball.toy", "Toyz/Soccer Ball.toy", "Toyz/Beach Ball.toy", "Toyz/Auto-Rolling Ball.toy"],
      keywords: ["tennis ball", "soccer ball", "beach ball", "rolling ball"],
    };
  }
  if (PETZ_DOG_DIG_CLIPS.has(c)) {
    return {
      category: "dig",
      hintLabel: "Digging clip",
      defaultSocket: "floor-front",
      recommendedIds: ["rez3d:DIRT", "rez3d:GRASS", "rez3d:SAND", "Toyz/Bone.toy", "Toyz/Fossil.toy"],
      keywords: ["mound", "bone", "fossil", "treasure"],
    };
  }
  if (PETZ_DOG_BASKET_CLIPS.has(c)) {
    return {
      category: "basket",
      hintLabel: "Basket / bed clip",
      defaultSocket: "ride",
      recommendedIds: ["Toyz/Dogbed.toy", "Toyz/Wicker Basket.toy", "Toyz/Red Pillow.toy"],
      keywords: ["dogbed", "basket", "bed", "pillow"],
    };
  }
  if (PETZ_DOG_RIDE_CLIPS.has(c)) {
    return {
      category: "ride",
      hintLabel: "Platform / ride clip",
      defaultSocket: "ride",
      recommendedIds: ["Toyz/Skateboard.toy", "Toyz/Sled.toy", "Toyz/Blue Carpet.toy", "Toyz/Short Stool.toy"],
      keywords: ["skateboard", "sled", "carpet", "stool"],
    };
  }
  if (PETZ_DOG_SNAG_CLIPS.has(c)) {
    return {
      category: "snag",
      hintLabel: "Snag-hang clip",
      defaultSocket: "mouth",
      recommendedIds: ["Toyz/Tug Toy.toy", "Toyz/Green Flying Disk.toy", "Toyz/Chewy Sneaker.toy"],
      keywords: ["tug toy", "flying disk", "sneaker"],
    };
  }
  if (PETZ_DOG_HOOP_CLIPS.has(c)) {
    return {
      category: "hoop",
      hintLabel: "Hoop jump clip",
      defaultSocket: "prop",
      recommendedIds: ["Toyz/Gold Hoop.toy", "Toyz/Silver Hoop.toy"],
      keywords: ["hoop"],
    };
  }
  if (PETZ_DOG_SWAT_CLIPS.has(c)) {
    return {
      category: "swat",
      hintLabel: "Paw swipe clip",
      defaultSocket: "prop",
      recommendedIds: ["Toyz/Tennis Ball.toy", "Toyz/Soccer Ball.toy", "Toyz/Beach Ball.toy"],
      keywords: ["ball"],
    };
  }
  return null;
}

const PETZ_RIDEABLE_TOY_RE = /\b(?:basket|dogbed|nest bed|pillow|carpet|skateboard|sled|stool)\b/i;
const PETZ_BOWL_TOY_RE = /\b(?:bowl|plate of leftovers|mug|dish|feeder|mound|scratching post)\b/i;
const PETZ_SUCKLE_TOY_RE = /\bmilk bottle\b/i;

export function resolveAutoToySocket({
  game = "petz",
  species = "dog",
  clipId = -1,
  toyId = "",
  toyLabel = "",
} = {}) {
  const hint = classifyClipItemHint({ game, species, clipId });
  const idLower = String(toyId ?? "").toLowerCase();
  const nameLower = `${idLower} ${String(toyLabel ?? "").toLowerCase()}`;

  if (game === "babyz") {
    if (idLower === "drum") return "belly";
    if (idLower === "high-chair" || idLower === "floor-piano" || idLower === "bathtub") return "floor-behind";
    if ((idLower === "blue-brush" || idLower === "thermometer") && !hint) return "head-top";
    if ((idLower === "milk-bottle" || idLower === "medicine-dropper") && BABYZ_BOTTLE_CLIPS.has(Number(clipId))) {
      return "mouth";
    }
    if (idLower === "spoon" && BABYZ_SPOON_MOUTH_CLIPS.has(Number(clipId))) {
      return "mouth";
    }
    if (hint) return hint.defaultSocket;
    return "hand";
  }

  if (game === "oddballz") {
    const upper = String(toyId ?? "").toUpperCase();
    if (upper === "LOLP" && ODDBALLZ_SUCKLE_CLIPS.has(Number(clipId))) return "suckle";
    if ((upper === "BALL" || upper === "WIND") && ODDBALLZ_RIDE_CLIPS.has(Number(clipId))) return "ride";
    if (upper === "FOOD" && ODDBALLZ_FLOOR_FOOD_CLIPS.has(Number(clipId))) return "floor-behind";
    if (hint) return hint.defaultSocket;
    if (upper === "LOLP") return "paws";
    return "paws";
  }

  // Petz
  if (PETZ_SUCKLE_TOY_RE.test(nameLower) && (PETZ_CAT_SUCKLE_CLIPS.has(Number(clipId)) || Number(clipId) === 312 || Number(clipId) === 338)) {
    return "suckle";
  }
  if (PETZ_RIDEABLE_TOY_RE.test(nameLower)) return "ride";
  if (PETZ_BOWL_TOY_RE.test(nameLower)) {
    return (hint?.category === "fetch" || hint?.category === "tug") ? "mouth" : "floor-front";
  }
  if (hint) {
    // Loose bones/treats on eat clips attach to mouth rather than floor bowl docking.
    if (hint.category === "bowl" && !PETZ_BOWL_TOY_RE.test(nameLower)) return "mouth";
    return hint.defaultSocket;
  }
  return "mouth";
}

export function matchRecommendedToys(toys, hint) {
  if (!hint || !Array.isArray(toys) || !toys.length) return [];
  const recIds = new Set((hint.recommendedIds ?? []).map(s => s.toLowerCase()));
  const keywords = (hint.keywords ?? []).map(k => k.toLowerCase());
  const exact = [];
  const fuzzy = [];
  const seen = new Set();
  for (const toy of toys) {
    const idKey = String(toy.id ?? "").toLowerCase();
    if (recIds.has(idKey)) {
      exact.push(toy);
      seen.add(toy.id);
    }
  }
  exact.sort((a, b) => {
    const ia = (hint.recommendedIds ?? []).findIndex(x => x.toLowerCase() === String(a.id).toLowerCase());
    const ib = (hint.recommendedIds ?? []).findIndex(x => x.toLowerCase() === String(b.id).toLowerCase());
    return ia - ib;
  });
  for (const toy of toys) {
    if (seen.has(toy.id)) continue;
    const text = `${toy.label ?? ""} ${toy.id ?? ""}`.toLowerCase();
    if (keywords.some(kw => text.includes(kw))) {
      fuzzy.push(toy);
      seen.add(toy.id);
    }
  }
  return [...exact, ...fuzzy].slice(0, 12);
}

// Petz character anchor ball index by species & resolved socket (PetSprite::MapFromUBall).
export function petzAnchorBallForSocket(species, socket) {
  const isCat = species === "cat";
  switch (socket) {
    case "mouth":
      return isCat ? 7 : 51; // UBall 3 (chin)
    case "suckle":
      return isCat ? 55 : 63; // UBall 19 (tongue1)
    case "paw-left":
      return isCat ? 22 : 13; // UBall 6 (handL)
    case "paw-right":
      return isCat ? 23 : 37; // UBall 7 (handR)
    case "floor-front":
      return isCat ? 37 : 55; // UBall 10 (nose)
    case "ride":
    case "prop":
    default:
      return 66; // UBall 20 (eBall_ztrans)
  }
}

// Native 3D Petz toy grab ball, auxiliary yaw offset, and hidden balls (ToySprite3D::GetFreeBallToAttachTo & AlignToPet).
export function petz3dToyGrabSpec(modelStem, socket, clipId = -1) {
  const stem = String(modelStem ?? "").toUpperCase();
  const isTugClip = PETZ_DOG_TUG_CLIPS.has(Number(clipId));
  if (stem === "BONE" || stem === "BONE_F1") {
    return {
      grabBall: isTugClip ? 4 : 3,
      auxYaw: -64,
      hideBalls: null,
    };
  }
  if (stem === "STIC" || stem === "STIC_D1") {
    return {
      grabBall: isTugClip ? 6 : 3,
      auxYaw: -64,
      hideBalls: null,
    };
  }
  if (stem === "TUGS") {
    if (isTugClip) {
      return { grabBall: 13, auxYaw: 0, hideBalls: new Set([13]) };
    }
    return { grabBall: 3, auxYaw: 64, hideBalls: null };
  }
  if (stem === "MILK") {
    if (socket === "suckle") {
      return { grabBall: 3, auxYaw: 0, hideBalls: new Set([3]) };
    }
    return { grabBall: 0, auxYaw: 0, hideBalls: null };
  }
  if (stem === "MOUSE") {
    return { grabBall: 0, auxYaw: 0, hideBalls: null };
  }
  return { grabBall: 0, auxYaw: 0, hideBalls: null };
}

// Babyz 2D FLH/FLM filmstrip GetHoldMagic hold point by toy slug.
const BABYZ_HOLD_MAGIC_300 = new Set([
  "drum", "alphabet-book", "color-book", "number-book", "shape-book", "toy-book",
  "block", "block-bucket", "record", "intercom", "train", "plane", "rubber-ducky",
  "sponge", "rag", "cracker-box", "cookie-jar", "medicine-bottle",
  "tall-green-plant", "yellow-flowers-plant", "kitchen-magnet",
]);

export function babyz2dHoldPoint(toySlug, frame, socket) {
  const slug = String(toySlug ?? "").toLowerCase();
  if (socket === "belly" || socket === "floor-behind") {
    const fy = socket === "floor-behind" ? Math.trunc(frame.height * 0.62) : Math.trunc(frame.height / 2);
    return { grabX: Math.trunc(frame.width / 2), grabY: fy };
  }
  let hx = 128;
  let hy = 90;
  if (slug === "towel") {
    hx = 300;
    hy = 350;
  } else if (slug === "thermometer") {
    hx = 330;
    hy = 300;
  } else if (slug === "cookie-jar" && /^cookie/i.test(frame.stemName ?? "")) {
    hx = 315;
    hy = 308;
  } else if (BABYZ_HOLD_MAGIC_300.has(slug)) {
    hx = 300;
    hy = 300;
  }
  const relX = hx - (frame.left ?? 0);
  const relY = hy - (frame.top ?? 0);
  // Fall back to frame center if a strip's local origin does not enclose the nominal hold magic canvas point.
  if (relX < -frame.width || relX > frame.width * 2 || relY < -frame.height || relY > frame.height * 2) {
    return { grabX: Math.trunc(frame.width / 2), grabY: Math.trunc(frame.height / 2) };
  }
  return { grabX: relX, grabY: relY };
}

// Nearest-neighbor 2D scale, horizontal flip, and arbitrary-angle rotation of a cropped RGBA
// toy sprite around its anchor (grabX, grabY), returning a unit-scale RGBA sprite and transformed anchor.
export function transformConnectedToySprite(sprite, {
  scalePercent = 100,
  angleDeg = 0,
  flipX = false,
} = {}) {
  if (!sprite || !sprite.width || !sprite.height || !sprite.rgba) return null;
  const scale = Math.max(0.1, Math.min(4, (Number(scalePercent) || 100) / 100));
  const deg = Number(angleDeg) || 0;
  const doFlip = Boolean(flipX);
  if (Math.abs(scale - 1) < 1e-4 && Math.abs(deg) < 1e-4 && !doFlip) {
    return {
      width: sprite.width,
      height: sprite.height,
      data: sprite.rgba,
      rgba: sprite.rgba,
      grabX: Math.round(sprite.grabX ?? sprite.width / 2),
      grabY: Math.round(sprite.grabY ?? sprite.height / 2),
    };
  }

  const sw = sprite.width;
  const sh = sprite.height;
  const gx = Number.isFinite(sprite.grabX) ? sprite.grabX : sw / 2;
  const gy = Number.isFinite(sprite.grabY) ? sprite.grabY : sh / 2;

  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Forward transform from source offset (dx, dy) relative to (gx, gy):
  // fx = (doFlip ? -dx : dx) * scale; fy = dy * scale
  // rx = fx * cos - fy * sin; ry = fx * sin + fy * cos
  const corners = [
    [-gx, -gy],
    [sw - gx, -gy],
    [sw - gx, sh - gy],
    [-gx, sh - gy],
  ].map(([dx, dy]) => {
    const fx = (doFlip ? -dx : dx) * scale;
    const fy = dy * scale;
    return [fx * cos - fy * sin, fx * sin + fy * cos];
  });

  const minX = Math.floor(Math.min(...corners.map(c => c[0])));
  const maxX = Math.ceil(Math.max(...corners.map(c => c[0])));
  const minY = Math.floor(Math.min(...corners.map(c => c[1])));
  const maxY = Math.ceil(Math.max(...corners.map(c => c[1])));
  const outW = Math.max(1, maxX - minX);
  const outH = Math.max(1, maxY - minY);
  const out = new Uint8ClampedArray(outW * outH * 4);
  const src = sprite.rgba;
  const invScale = 1 / scale;

  for (let py = 0; py < outH; py++) {
    const ry = minY + py + 0.5;
    const dstRow = py * outW * 4;
    for (let px = 0; px < outW; px++) {
      const rx = minX + px + 0.5;
      const fx = rx * cos + ry * sin;
      const fy = -rx * sin + ry * cos;
      const dx = (doFlip ? -fx : fx) * invScale;
      const dy = fy * invScale;
      const sx = Math.floor(dx + gx);
      const sy = Math.floor(dy + gy);
      if (sx < 0 || sx >= sw || sy < 0 || sy >= sh) continue;
      const s = (sy * sw + sx) * 4;
      if (src[s + 3] === 0) continue;
      const d = dstRow + px * 4;
      out[d] = src[s];
      out[d + 1] = src[s + 1];
      out[d + 2] = src[s + 2];
      out[d + 3] = src[s + 3];
    }
  }

  return {
    width: outW,
    height: outH,
    data: out,
    rgba: out,
    grabX: -minX,
    grabY: -minY,
  };
}

// Alpha-blit a non-transparent RGBA layer onto a destination RGBA buffer.
export function blitRgbaOver(dest, destW, destH, src, srcW, srcH, dstX, dstY) {
  const x0 = Math.max(0, -dstX);
  const y0 = Math.max(0, -dstY);
  const x1 = Math.min(srcW, destW - dstX);
  const y1 = Math.min(srcH, destH - dstY);
  if (x0 >= x1 || y0 >= y1) return;
  for (let sy = y0; sy < y1; sy++) {
    const sRow = sy * srcW * 4;
    const dRow = ((dstY + sy) * destW + dstX) * 4;
    for (let sx = x0; sx < x1; sx++) {
      const s = sRow + sx * 4;
      const sa = src[s + 3];
      if (sa === 0) continue;
      const d = dRow + sx * 4;
      if (sa === 255 || dest[d + 3] === 0) {
        dest[d] = src[s];
        dest[d + 1] = src[s + 1];
        dest[d + 2] = src[s + 2];
        dest[d + 3] = sa;
      } else {
        const da = dest[d + 3];
        const inv = 255 - sa;
        const outA = sa + (da * inv) / 255;
        dest[d] = Math.round((src[s] * sa + dest[d] * da * inv / 255) / outA);
        dest[d + 1] = Math.round((src[s + 1] * sa + dest[d + 1] * da * inv / 255) / outA);
        dest[d + 2] = Math.round((src[s + 2] * sa + dest[d + 2] * da * inv / 255) / outA);
        dest[d + 3] = Math.round(outA);
      }
    }
  }
}
