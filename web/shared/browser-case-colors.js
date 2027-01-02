// Shared Carrying Case skin geometry, button color derivation, and toolbar/species icon masks
// used by Petz 5 and Babyz Reframed.

export const CASE_BUTTON_WIDTH = 22;
export const CASE_BUTTON_HEIGHT = 24;
export const CASE_ARROW_WIDTH = 13;

// 438790..4391d2: Case skin loader crop table (each row is [name, left, top, right, bottom, anchorX, anchorY, mode]).
export const NATIVE_CASE_SKIN_CROPS = Object.freeze([
  Object.freeze(["SizeAA", 26, 324, 156, 554, 26, 324, 1]),
  Object.freeze(["SizeBA", 275, 64, 582, 296, 275, 64, 1]),
  Object.freeze(["SizeCA", 603, 325, 748, 378, 645, 297, 1]),
  Object.freeze(["SizeAB", 26, 324, 156, 554, 26, 324, 1]),
  Object.freeze(["SizeBB", 275, 64, 582, 296, 275, 64, 1]),
  Object.freeze(["SizeCB", 603, 325, 748, 378, 645, 297, 1]),
  Object.freeze(["ButtA", 296, 133, 381, 155, 276, 64, 0]),
  Object.freeze(["ButtA", 47, 393, 132, 415, 27, 324, 2]),
  Object.freeze(["ButtA", 318, 156, 381, 178, 276, 87, 2]),
  Object.freeze(["ButtA", 69, 416, 132, 438, 27, 347, 3]),
  Object.freeze(["ButtB", 296, 133, 381, 155, 276, 42, 0]),
  Object.freeze(["ButtB", 47, 393, 132, 415, 27, 302, 2]),
  Object.freeze(["ButtB", 318, 156, 381, 178, 276, 64, 2]),
  Object.freeze(["ButtB", 69, 416, 132, 438, 27, 324, 3]),
  Object.freeze(["ButtC", 686, 340, 711, 363, 646, 297, 0]),
  Object.freeze(["ButtC", 511, 512, 535, 535, 471, 470, 3]),
  Object.freeze(["ButtD", 296, 109, 341, 132, 276, 64, 0]),
  Object.freeze(["ButtD", 47, 369, 92, 392, 27, 323, 3]),
  Object.freeze(["ButtD2", 296, 109, 341, 131, 303, 66, 0]),
  Object.freeze(["ButtD2", 47, 369, 92, 392, 55, 325, 3]),
  Object.freeze(["ButtE", 344, 389, 363, 412, 257, 344, 0]),
  Object.freeze(["ButtE", 113, 369, 132, 392, 27, 325, 2]),
  Object.freeze(["ButtE", 362, 109, 381, 132, 276, 64, 2]),
  Object.freeze(["ButtE", 511, 480, 530, 503, 425, 435, 3]),
  Object.freeze(["ButtF", 712, 339, 731, 362, 646, 297, 0]),
  Object.freeze(["ButtF", 511, 542, 530, 565, 445, 497, 2]),
  Object.freeze(["ButtF", 342, 109, 361, 132, 276, 64, 2]),
  Object.freeze(["ButtF", 93, 368, 112, 392, 27, 323, 3]),
  Object.freeze(["ToyzA", 397, 107, 549, 271, 272, 57, 1]),
  Object.freeze(["Scroll_Cursor", 344, 424, 363, 435, 144, 211, 0]),
  Object.freeze(["Scroll_Cursor", 511, 424, 530, 436, 311, 211, 3]),
  Object.freeze(["ButtIconA", 296, 156, 318, 178, 276, 87, 0]),
  Object.freeze(["ButtIconA", 47, 416, 68, 438, 27, 347, 2]),
  Object.freeze(["ButtIconA", 344, 448, 364, 470, 324, 379, 2]),
  Object.freeze(["ButtIconA", 511, 448, 532, 470, 491, 379, 2]),
  Object.freeze(["ButtIconA", 212, 438, 232, 460, 192, 369, 2]),
  Object.freeze(["ButtIconA", 240, 438, 261, 460, 220, 369, 2]),
  Object.freeze(["ButtIconA", 212, 466, 232, 488, 192, 397, 2]),
  Object.freeze(["ButtIconA", 240, 466, 261, 488, 220, 397, 3]),
  Object.freeze(["ButtIconB", 296, 156, 318, 178, 276, 64, 0]),
  Object.freeze(["ButtIconB", 47, 416, 68, 438, 27, 324, 2]),
  Object.freeze(["ButtIconB", 344, 448, 364, 470, 324, 356, 2]),
  Object.freeze(["ButtIconB", 511, 448, 532, 470, 491, 356, 2]),
  Object.freeze(["ButtIconB", 212, 438, 232, 460, 192, 346, 2]),
  Object.freeze(["ButtIconB", 240, 438, 261, 460, 220, 346, 2]),
  Object.freeze(["ButtIconB", 212, 466, 232, 488, 192, 374, 2]),
  Object.freeze(["ButtIconB", 240, 466, 261, 488, 220, 374, 3]),
]);

export const CASE_TOOLBAR_WIDTHS = Object.freeze({ButtD: 39, ButtC: 23, ButtF: 12, ButtE: 11});

// RGB for Case UI controls. Each override is independent of the skin and the other colors.
export function caseControlColors(world, defaults) {
  const fill = world.nativeCaseBackgroundRgb ?? defaults.fill;
  const glyph = world.nativeCaseTextRgb ?? defaults.glyph;
  if (!world.nativeCaseBackgroundRgb && !world.nativeCaseTextRgb) {
    return world.nativeCaseDividerRgb ? {...defaults, edge: world.nativeCaseDividerRgb} : defaults;
  }
  const mix = (a, b, t) => a.map((c, i) => Math.round(c + (b[i] - c) * t));
  return {
    fill,
    glyph,
    edge: world.nativeCaseDividerRgb ?? (world.nativeCaseBackgroundRgb ? mix(fill, [255, 255, 255], 0.4) : defaults.edge),
    shadow: world.nativeCaseBackgroundRgb ? mix(fill, [0, 0, 0], 0.5) : defaults.shadow,
    disabled: mix(fill, glyph, 0.5),
  };
}

// Three levels of ink sampled from the sharpened normal Default.bmp camera for the picker preview.
export const caseCameraPreview = [
  "0000000000000000000",
  "0310013310332001220",
  "0333100000000013320",
  "0012310023100321000",
  "0000101321310000000",
  "0000003310231010000",
  "0013333111112233100",
  "0132000001100002300",
  "0320000122221000330",
  "0310003321123200130",
  "0310023212212300130",
  "0310023121000300130",
  "0310023111000310130",
  "0300023300003300130",
  "0320002320023100330",
  "0132002333333102310",
  "0023333333333333000",
  "0000000000000000000",
];

const DOWN = ["#########", ".#######.", "..#####..", "...###...", "....#...."];
const LEFT = ["....#", "...##", "..###", ".####", "#####", ".####", "..###", "...##", "....#"];
const UP = [...DOWN].reverse();
const RIGHT = LEFT.map(row => [...row].reverse().join(""));

export function caseToolbarGlyph(index, offset) {
  if (index === 5) return offset & 2 ? LEFT : RIGHT;
  return offset & 2 ? DOWN : UP;
}

// The two upright templates share an opening. Some skins include an extra
// pixel of button face or rim at its edges. Include that fringe in the panel.
export function caseToolbarOpenings(bytes, bottomUp) {
  const pixel = (x, y) => 54 + ((bottomUp ? 599 - y : y) * 800 + x) * 3;
  const covered = (x, y, dx, dy) => {
    const edge = pixel(x, y), inside = pixel(x + dx, y + dy), outside = pixel(x - dx, y - dy);
    let distance = 0, projection = 0;
    for (let k = 0; k < 3; k++) {
      const contrast = bytes[inside + k] - bytes[outside + k];
      distance += contrast * contrast;
      projection += (bytes[edge + k] - bytes[outside + k]) * contrast;
    }
    return distance > 256 && projection > distance * 0.25;
  };
  const either = (x, y, dx, dy) => covered(26 + x, 324 + y, dx, dy) || covered(275 + x, 64 + y, dx, dy);
  const upright = {
    left: either(20, 55, 1, 0) ? 20 : 21,
    right: either(106, 80, -1, 0) ? 107 : 106,
    top: either(36, 44, 0, 1) ? 44 : 45,
    bottom: either(60, 113, 0, -1) ? 114 : 113,
  };
  return [upright, upright, {left: 38, top: 15, right: 128, bottom: 38}];
}

// Copy the icon interiors from the two camera buttons on the skin template. A one-pixel
// sharpening filter retains the original flash, shutter and round lens at native resolution.
export function caseCameraFrames(bytes, bottomUp) {
  const at = (x, y) => 54 + ((bottomUp ? 599 - y : y) * 800 + x) * 3;
  return [[690, 343], [514, 515]].map(([left, top]) => {
    const rgb = new Uint8Array(19 * 18 * 3);
    for (let y = 0; y < 18; y++) {
      for (let x = 0; x < 19; x++) {
        const p = at(left + x, top + y);
        for (let k = 0; k < 3; k++) {
          const i = p + 2 - k;
          const neighbors = bytes[i - 3] + bytes[i + 3] + bytes[i - 2400] + bytes[i + 2400];
          rgb[(y * 19 + x) * 3 + k] = Math.max(0, Math.min(255, Math.round(2 * bytes[i] - neighbors / 4)));
        }
      }
    }
    return rgb;
  });
}

// The next cell supplies the far divider. Only the outside edge uses a
// pixel at both ends of the cell. Keep any half-pixel remainder on one side.
export function caseContentStart(start, end, size, outer = false) {
  return start + 1 + Math.floor((end - start - 1 - Number(outer) - size) / 2);
}

// ButtIconA and ButtIconB each contain normal and pressed frames for
// female cat, female dog, male cat and male dog, in that order. Identify
// each stock interior once at skin load so custom badges keep their art.
const STOCK_BADGES = [0x3dbb74e2, 0x2919dc0d, 0x81db7cc1, 0xeeec140f, 0x0db68591, 0x03ff6e95, 0xda7911e9, 0xe2db52a9];

export function caseBadgeFrames(bytes, bottomUp, crops = NATIVE_CASE_SKIN_CROPS) {
  const badges = [];
  for (const row of ["ButtIconA", "ButtIconB"]) {
    const first = crops.findIndex(([name]) => name === row);
    for (let i = 0; i < 8; i++) {
      const [, left, top] = crops[first + i];
      let hash = 0;
      for (let y = top + 1; y <= top + 20; y++) {
        let at = 54 + ((bottomUp ? 599 - y : y) * 800 + left + 1) * 3;
        for (let x = 0; x < 19; x++, at += 3) {
          const rgb = bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
          hash = (Math.imul(hash, 31) + rgb) >>> 0;
        }
      }
      if (hash !== STOCK_BADGES[i]) continue;
      if (i & 1) {
        const normal = badges[first + i - 1];
        if (normal) badges[first + i] = {...normal, pressed: true};
        continue;
      }
      const red = (x, y) => bytes[54 + ((bottomUp ? 599 - top - y : top + y) * 800 + left + x) * 3 + 2];
      const base = red(3, 3), ink = i & 4 ? [173, 201, 244] : [234, 153, 216];
      const cutoff = base + 0.4 * (ink[0] - base), glyph = [];
      for (let y = 2; y <= 18; y++) {
        let line = "";
        for (let x = 3; x <= 18; x++) line += red(x, y) >= cutoff ? "#" : ".";
        glyph.push(line);
      }
      badges[first + i] = {glyph, ink, pressed: false};
    }
  }
  return badges;
}

const hexColor = value => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : null;

export function caseTextRgb(value) {
  const hex = hexColor(value);
  return hex ? [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16)) : null;
}

export function createCaseButtonColors(storage, apply, {
  key = "petz.case.buttonColors",
  legacyTextKey = "petz.case.buttonTextColor",
  legacyBackgroundKey = "petz.case.buttonBackgroundColor",
} = {}) {
  const normalize = colors => ({
    text: hexColor(colors?.text),
    background: hexColor(colors?.background),
    divider: hexColor(colors?.divider),
  });
  let value = normalize(null);
  try {
    const saved = storage?.getItem(key);
    value = normalize(saved ? JSON.parse(saved) : {
      text: legacyTextKey ? storage?.getItem(legacyTextKey) : null,
      background: legacyBackgroundKey ? storage?.getItem(legacyBackgroundKey) : null,
    });
  } catch {}
  return {
    get value() {
      return {...value};
    },
    async set(next) {
      const colors = normalize(next);
      for (const part of Object.keys(colors)) {
        if (next[part] !== null && next[part] !== undefined && !colors[part]) {
          throw TypeError("Expected a six-digit Case button color.");
        }
      }
      storage?.setItem(key, JSON.stringify(colors));
      try {
        await apply(colors);
      } catch (error) {
        storage?.setItem(key, JSON.stringify(value));
        throw error;
      }
      value = colors;
    },
  };
}

export function caseButtonOverrides(colors) {
  return {
    nativeCaseTextRgb: caseTextRgb(colors?.text),
    nativeCaseBackgroundRgb: caseTextRgb(colors?.background),
    nativeCaseDividerRgb: caseTextRgb(colors?.divider),
  };
}

export function rgbToHsv([red, green, blue], previousHue = 0) {
  const max = Math.max(red, green, blue), min = Math.min(red, green, blue), delta = max - min;
  let h = previousHue;
  if (delta) {
    const sector = max === red ? (green - blue) / delta : max === green ? 2 + (blue - red) / delta : 4 + (red - green) / delta;
    h = (sector * 60 + 360) % 360;
  }
  return {h, s: max ? delta / max : 0, v: max / 255};
}

export function hsvToRgb({h, s, v}) {
  const channel = n => {
    const k = (n + h / 60) % 6;
    return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return [channel(5), channel(3), channel(1)];
}

// Pig and Bunny silhouettes in the stock species-icon pixel style (16x16 popup masks and 19x18 Case slot badges).
export const PIG16 = Object.freeze([
  "................", "................", "................", "..........#.....",
  ".........###....", "....#########...", "..###########...", ".#.###########..",
  ".###########.##.", "..#############.", "...###########..", "....#########...",
  "....##....##....", "....##....##....", "................", "................",
]);

export const BUNNY16 = Object.freeze([
  "................", "........#..#....", "........##.##...", "........##.##...",
  "........#####...", "........######..", "........######..", ".......######...",
  ".....#######....", "....########....", "...#########....", ".###########....",
  ".###########....", "...###########..", "................", "................",
]);

export const HORSE16 = Object.freeze([
  "................", "..........##....", ".........####...", "........#####...",
  ".......######...", "......###.###...", ".....####.##....", "..#######.###...",
  ".############...", ".##.########....", ".#..##....##....", "....##....##....",
  "....##....##....", "...###...###....", "................", "................",
]);

const buttonMask = mask => Object.freeze(["...................", ...mask.map(row => "." + row + ".."), "..................."]);
export const PIG19 = buttonMask(PIG16);
export const BUNNY19 = buttonMask(BUNNY16);
export const HORSE19 = buttonMask(HORSE16);

// Extra Case controls: search field glyphs and standalone 22x24 Search and Menu Bar buttons.
export const CASE_MAGNIFIER_ROWS = Object.freeze([
  "..XXXX......", ".XXXXXX.....", "XXX..XXX....", "XX....XX....", "XX....XX....",
  "XXX..XXX....", ".XXXXXXX....", "..XXXXXXX...", ".......XXX..", "........XXX.", ".........XXX",
]);

export const CASE_CLEAR_ROWS = Object.freeze([
  "XX...XX", "XXX.XXX", ".XXXXX.", "..XXX..", ".XXXXX.", "XXX.XXX", "XX...XX",
]);

export const CASE_SEARCH_ROWS = Object.freeze([
  "....XXXXX.......",
  "..XXXXXXXXX.....",
  ".XXXX...XXXX....",
  ".XX.......XX....",
  "XXX.......XXX...",
  "XX.........XX...",
  "XX.........XX...",
  "XX.........XX...",
  "XXX.......XXX...",
  ".XX.......XX....",
  ".XXXX...XXXXX...",
  "..XXXXXXXXXXXX..",
  "....XXXXX..XXXX.",
  "............XXXX",
  ".............XXX",
  "..............XX",
]);

export const CASE_MENU_ROWS = Object.freeze([
  "XXXXXXXXXXXXXXXX",
  "XXXXXXXXXXXXXXXX",
  "XX............XX",
  "XXXXXXXXXXXXXXXX",
  "X..............X",
  "X..............X",
  "X......XX......X",
  "X.....XXXX.....X",
  "X....XXXXXX....X",
  "X...XXX..XXX...X",
  "X..XXX....XXX..X",
  "X...X......X...X",
  "X..............X",
  "X..............X",
  "X..............X",
  "XXXXXXXXXXXXXXXX",
]);

// Win32 StretchBlt BLACKONWHITE (STRETCH_ANDSCANS) reduction used by 4d6bf0 to scale
// 16x16 species silhouettes to SM_CXMENUCHECK x SM_CYMENUCHECK (13x13) without losing thin strokes.
export function scaleMenuImageBlackOnWhite(source, width = 13, height = 13) {
  const sw = source.width, sh = source.height;
  if (sw === width && sh === height) {
    return {width, height, data: new Uint8ClampedArray(source.data)};
  }
  const interval = (p, sourceSize, size) => size >= sourceSize
    ? [Math.floor((p + 0.5) * sourceSize / size), Math.floor((p + 0.5) * sourceSize / size) + 1]
    : [p === 0 ? 0 : Math.floor((p - 0.5) * sourceSize / size) + 1, Math.floor((p + 0.5) * sourceSize / size) + 1];
  const out = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    const [top, bottom] = interval(row, sh, height);
    for (let col = 0; col < width; col++) {
      const [left, right] = interval(col, sw, width);
      let r = 255, g = 255, b = 255;
      for (let yy = top; yy < bottom; yy++) {
        for (let xx = left; xx < right; xx++) {
          const offset = (yy * sw + xx) * 4;
          r &= source.data[offset];
          g &= source.data[offset + 1];
          b &= source.data[offset + 2];
        }
      }
      const dst = (row * width + col) * 4;
      out[dst] = r;
      out[dst + 1] = g;
      out[dst + 2] = b;
      out[dst + 3] = 255;
    }
  }
  return {width, height, data: out};
}

export function speciesMask16ToImage(mask16) {
  const data = new Uint8ClampedArray(16 * 16 * 4);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const ink = mask16[y][x] === "#" ? 0 : 255;
      const at = (y * 16 + x) * 4;
      data[at] = ink;
      data[at + 1] = ink;
      data[at + 2] = ink;
      data[at + 3] = 255;
    }
  }
  return {width: 16, height: 16, data};
}
