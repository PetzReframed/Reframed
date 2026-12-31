import { unpackBrowserSprite } from "../../shared/browser-sprite-package.js";

export const CIRCUS_FIXTURES = Object.freeze([
  Object.freeze({ id: "band", label: "One-Man Band & Cannon" }),
  Object.freeze({ id: "machine", label: "Balloon Machine & Cannon" }),
  Object.freeze({ id: "band-only", label: "One-Man Band only" }),
  Object.freeze({ id: "machine-only", label: "Balloon Machine only" }),
  Object.freeze({ id: "cannon", label: "Cannon only" }),
  Object.freeze({ id: "none", label: "None" }),
]);

// Decode one frame from a Petz SPR (or PZSP sprite package) into top-down RGBA.
// Supports 8-bit indexed Mode 1/4, 24-bit BGR Mode 2, 24-bit + 2-bit alpha Mode 3,
// and empty Mode 5 frames without toy-editor frame size caps.
export function decodeSpriteFrame(input, groupName, frameIndex = 0, paletteBgra = null) {
  if (!(input instanceof Uint8Array) || input.length < 8) return null;
  const bytes = input[0] === 0x50 && input[1] === 0x5a && input[2] === 0x53 && input[3] === 0x50
    ? unpackBrowserSprite(input, { verify: false })
    : input;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint32(0, true);
  const base = 4 + 4 * count;
  if (count < 1 || count > 256 || base > bytes.length) return null;

  const targetLower = String(groupName).toLowerCase();
  for (let i = 0; i < count; i++) {
    const at = base + view.getUint32(4 + i * 4, true);
    if (at >= bytes.length) continue;
    const nameLen = bytes[at];
    const header = at + (nameLen ? nameLen + 2 : 1);
    if (header + 8 > bytes.length) continue;
    const name = nameLen ? String.fromCharCode(...bytes.subarray(at + 1, at + 1 + nameLen)) : "";
    if (name.toLowerCase() !== targetLower) continue;

    const total = view.getUint32(header + 4, true);
    if (frameIndex < 0 || frameIndex >= total) return null;
    const records = header + 8;
    const payload = records + 24 * total + 4;
    if (payload > bytes.length) return null;
    const r = records + frameIndex * 24;
    const x = view.getInt16(r, true);
    const y = view.getInt16(r + 2, true);
    const height = view.getUint16(r + 8, true);
    const width = view.getUint16(r + 10, true);
    const dataOffset = view.getUint32(r + 12, true);
    const mode = view.getUint32(r + 20, true);

    if (mode === 5 || width === 0 || height === 0) {
      return { x, y, width: 0, height: 0, rgba: new Uint8ClampedArray(0) };
    }
    const start = payload + dataOffset;
    if (start + 4 > bytes.length) return null;
    const stop = Math.min(bytes.length, start + view.getUint32(start, true));
    const size = width * height;
    const rgba = new Uint8ClampedArray(size * 4);
    const mask = mode === 3 ? 63 : 127;
    const full = mask + 1;
    let written = 0;
    let pos = start + 4;

    while (pos < stop && written < size) {
      const command = bytes[pos++];
      const run = (command & mask) || full;
      const take = Math.min(run, size - written);
      if (mode === 1) {
        if ((command & 128) === 0) {
          if (pos + run > stop) break;
          for (let j = 0; j < take; j++) {
            const idx = bytes[pos + j];
            const d = (written + j) * 4;
            if (paletteBgra && idx * 4 + 2 < paletteBgra.length) {
              const p = idx * 4;
              rgba[d] = paletteBgra[p + 2];
              rgba[d + 1] = paletteBgra[p + 1];
              rgba[d + 2] = paletteBgra[p];
            } else {
              rgba[d] = rgba[d + 1] = rgba[d + 2] = idx;
            }
            rgba[d + 3] = 255;
          }
          pos += run;
        }
      } else if (mode === 2) {
        if ((command & 128) === 0) {
          if (pos + run * 3 > stop) break;
          for (let j = 0; j < take; j++) {
            const s = pos + j * 3;
            const d = (written + j) * 4;
            rgba[d] = bytes[s + 2];
            rgba[d + 1] = bytes[s + 1];
            rgba[d + 2] = bytes[s];
            rgba[d + 3] = 255;
          }
          pos += run * 3;
        }
      } else if (mode === 3) {
        const op = command >>> 6;
        if (op !== 0) {
          const alpha = op * 85;
          if (pos + run * 3 > stop) break;
          for (let j = 0; j < take; j++) {
            const s = pos + j * 3;
            const d = (written + j) * 4;
            rgba[d] = bytes[s + 2];
            rgba[d + 1] = bytes[s + 1];
            rgba[d + 2] = bytes[s];
            rgba[d + 3] = alpha;
          }
          pos += run * 3;
        }
      } else if (mode === 4) {
        if (command & 128) {
          if (pos >= stop) break;
          const idx = bytes[pos++];
          if (idx !== 253) {
            const rCol = paletteBgra ? paletteBgra[idx * 4 + 2] : idx;
            const gCol = paletteBgra ? paletteBgra[idx * 4 + 1] : idx;
            const bCol = paletteBgra ? paletteBgra[idx * 4] : idx;
            for (let j = 0; j < take; j++) {
              const d = (written + j) * 4;
              rgba[d] = rCol;
              rgba[d + 1] = gCol;
              rgba[d + 2] = bCol;
              rgba[d + 3] = 255;
            }
          }
        } else {
          if (pos + run > stop) break;
          for (let j = 0; j < take; j++) {
            const idx = bytes[pos + j];
            if (idx === 253) continue;
            const d = (written + j) * 4;
            if (paletteBgra && idx * 4 + 2 < paletteBgra.length) {
              const p = idx * 4;
              rgba[d] = paletteBgra[p + 2];
              rgba[d + 1] = paletteBgra[p + 1];
              rgba[d + 2] = paletteBgra[p];
            } else {
              rgba[d] = rgba[d + 1] = rgba[d + 2] = idx;
            }
            rgba[d + 3] = 255;
          }
          pos += run;
        }
      } else {
        return null;
      }
      written += take;
    }

    return { x, y, width, height, rgba };
  }
  return null;
}

// Blend RGBA sprite pixels onto destination RGBA using Petz 5 43a970 1/3 and 2/3 weights
// for Mode 3 alpha levels (85, 170) over opaque surfaces.
export function blitSpriteRgba(dest, destW, destH, frame, dx, dy) {
  if (!frame || frame.width <= 0 || frame.height <= 0) return;
  const xStart = Math.max(0, -dx);
  const xEnd = Math.min(frame.width, destW - dx);
  const yStart = Math.max(0, -dy);
  const yEnd = Math.min(frame.height, destH - dy);
  if (xStart >= xEnd || yStart >= yEnd) return;

  const src = frame.rgba;
  for (let sy = yStart; sy < yEnd; sy++) {
    const srcRow = sy * frame.width * 4;
    const dstRow = ((dy + sy) * destW + dx) * 4;
    for (let sx = xStart; sx < xEnd; sx++) {
      const s = srcRow + sx * 4;
      const sa = src[s + 3];
      if (sa === 0) continue;
      const d = dstRow + sx * 4;
      if (sa === 255 || dest[d + 3] === 0) {
        dest[d] = src[s];
        dest[d + 1] = src[s + 1];
        dest[d + 2] = src[s + 2];
        dest[d + 3] = sa;
      } else if (sa === 85 && dest[d + 3] === 255) {
        dest[d] = Math.imul(src[s] + dest[d] * 2, 0x5556) >>> 16;
        dest[d + 1] = Math.imul(src[s + 1] + dest[d + 1] * 2, 0x5556) >>> 16;
        dest[d + 2] = Math.imul(src[s + 2] + dest[d + 2] * 2, 0x5556) >>> 16;
      } else if (sa === 170 && dest[d + 3] === 255) {
        dest[d] = Math.imul(dest[d] + src[s] * 2, 0x5556) >>> 16;
        dest[d + 1] = Math.imul(dest[d + 1] + src[s + 1] * 2, 0x5556) >>> 16;
        dest[d + 2] = Math.imul(dest[d + 2] + src[s + 2] * 2, 0x5556) >>> 16;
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

const BAND_ANCHOR = [320, 575];
const BAND_PARTS = [
  ["Band", 2, 38],
  ["Bell", 90, 17],
  ["Cymbal", -64, -11],
  ["Drum", 25, 27],
  ["Horns", -95, 72],
  ["SnareDrum", 0, -72],
  ["Tuba", 60, -73],
  ["Xylophone", -45, 80],
];

function circusBandSpecs() {
  const [bx, by] = BAND_ANCHOR;
  return BAND_PARTS.map(([group, ox, oy]) => ({
    spr: "BAND_X1",
    group,
    frame: 0,
    place: "center",
    cx: bx + ox,
    cy: by + oy,
  }));
}

function circusCannonSpec() {
  return {
    spr: "CNON_C1",
    group: "RestingA",
    frame: 0,
    place: "center",
    cx: 800,
    cy: 500,
  };
}

export function roomPropSpecs(set, id, variant = "day", fixture = "band") {
  if (set === "petz5") {
    switch (id) {
      case "adoption":
        return [
          { spr: "ADPT", group: "SizeA", frame: 2 },
          { spr: "ADPT", group: "ButtA", frame: 0 },
          { spr: "ADPT", group: "ButtB", frame: 0 },
          { spr: "ADPT", group: "ButtC", frame: 0 },
          { spr: "ADPT", group: "ButtD", frame: 0 },
          { spr: "ADPTDOOR", group: "DoorA", frame: 0 },
          { spr: "ADPTDOOR", group: "LockA", frame: 0 },
        ];
      case "arabia":
        return [
          { spr: "VASELIDS", group: "vase01lidpopanim", frame: 0 },
          { spr: "VASELIDS", group: "vase02lidpopanim", frame: 0 },
          { spr: "VASELIDS", group: "vase03lidpopanim", frame: 0 },
          { spr: "VASELIDS", group: "vase04lidpopanim", frame: 0 },
        ];
      case "asianTemple":
        return [{ spr: "SLEEPINMONKEY", group: "SleepIdleAnim", frame: 0 }];
      case "backYard": {
        const group = variant === "night" ? "PropAn" : "PropAd";
        return [
          { spr: "BACKYARD_LEAF_A", group, frame: 0 },
          { spr: "BACKYARD_LEAF_B", group, frame: 0 },
          { spr: "BACKYARD_LEAF_C", group, frame: 0 },
        ];
      }
      case "circus": {
        if (fixture === "none") return [];
        if (fixture === "cannon") return [circusCannonSpec()];
        const machineSpecs = [
          { spr: "BLLN_M1", group: "Machine", frame: 0, place: "center", cx: 376, cy: 249 },
          { spr: "HANDLE", group: "Pump", frame: 0, place: "center", cx: 294, cy: 268 },
          { spr: "DIAL01", group: "Turn", frame: 0, place: "center", cx: 452, cy: 301 },
          { spr: "DIAL02", group: "Turn", frame: 0, place: "center", cx: 382, cy: 240 },
        ];
        if (fixture === "machine-only") return machineSpecs;
        if (fixture === "machine") return [...machineSpecs, circusCannonSpec()];
        if (fixture === "band-only") return circusBandSpecs();
        return [...circusBandSpecs(), circusCannonSpec()];
      }
      case "family":
        return [
          { spr: "FAMILYROOM_FIRE", group: "FireA", frame: 0 },
          { spr: "FAMILYROOM_LAIR_A", group: "LairA", frame: 0 },
          { spr: "FAMILYROOM_LAIR_B", group: "LairA", frame: 0 },
          { spr: "FAMILYROOM_WINDOWA", group: "ClosedA", frame: 0 },
        ];
      case "fantasyCastle":
        return [
          { spr: "MAGICBOOK", group: "magicBookclosestill", frame: 0 },
          { spr: "KNIGHT_ARM", group: "reststill", frame: 0 },
          { spr: "KNIGHT_HEAD", group: "AsleepHoldstill", frame: 0 },
        ];
      case "hauntedMansion":
        return [
          { spr: "HAUNTEDCLOCK_PENDULUM", group: "pendulumstill", frame: 0, place: "shift", dx: 806, dy: 195 },
          { spr: "HAUNTEDCLOCK_HOURHAND", group: "12still", frame: 0, place: "shift", dx: 815, dy: 85 },
          { spr: "HAUNTEDCLOCK_MINUTEHAND", group: "minutehandstill", frame: 0, place: "shift", dx: 815, dy: 85 },
          { spr: "EYES", group: "eyesanim", frame: 0 },
          { spr: "MRBONEZ", group: "MrBonesSleepIdleanim", frame: 0 },
        ];
      case "kitchen":
        return [
          { spr: "KITCHEN_WINDOWA", group: "ClosedA", frame: 0 },
          { spr: "KITCHEN_WINDOWB", group: "ClosedA", frame: 0 },
          { spr: "KITCHEN_HANDLEA", group: "ClosedA", frame: 0 },
          { spr: "KITCHEN_HANDLEB", group: "ClosedA", frame: 0 },
        ];
      case "nursery":
        return [
          { spr: "NURSERYWINDOWS", group: "ClosedA", frame: 0 },
          { spr: "NURSERYMOBILE", group: "StartA", frame: 0 },
        ];
      case "salon":
        return [
          { spr: "SALONLEFTWINDOW", group: "ClosedA", frame: 0 },
          { spr: "SALONRIGHTWINDOW", group: "ClosedA", frame: 0 },
          { spr: "SALONSHOWERHANDLE", group: "showerhandleoff", frame: 0 },
          { spr: "CLOSETBUTTONS", group: "ButtA", frame: 0 },
          { spr: "CLOSETBUTTONS", group: "ButtB", frame: 0 },
          { spr: "BATHTUBFRONT", group: "TubFrontStill", frame: 0, foreground: true },
        ];
      case "snowScene": {
        const list = [{ spr: "SNOWSMOKE", group: variant === "night" ? "SmokeNight" : "SmokeDay", frame: 0 }];
        if (variant === "night") list.push({ spr: "SNOWLITESNIGHT", group: "snowscenelites", frame: 0 });
        return list;
      }
      case "southSeas":
        return [{ spr: "PIRATESHIP", group: "WaitA", frame: 0 }];
      case "wildWest":
        return [
          { spr: "DOOR_X1", group: "doorSwingIn", frame: 0 },
          { spr: "WANT_X1", group: "HangingA", frame: 0, place: "center", cx: 878, cy: 80 },
          { spr: "PRARIEDOGHOST", group: "PDArrivestill", frame: 0 },
          { spr: "PUMP_X1", group: "PumpA", frame: 0 },
          { spr: "PMPH_X1", group: "waterpumpanim", frame: 0 },
          { spr: "TRGH_X1", group: "Refill1to2", frame: 0 },
        ];
      default:
        return [];
    }
  }

  if (set === "petz4") {
    switch (id) {
      case "Adoption Center":
        return [
          { spr: "ADPT", group: "SizeA", frame: 2 },
          { spr: "ADPT", group: "ButtA", frame: 0 },
          { spr: "ADPT", group: "ButtB", frame: 0 },
          { spr: "ADPT", group: "ButtC", frame: 0 },
          { spr: "ADPT", group: "ButtD", frame: 0 },
          { spr: "ADPTDOOR", group: "DoorA", frame: 0 },
          { spr: "ADPTDOOR", group: "LockA", frame: 0 },
        ];
      case "Clothes Closet":
        return [
          { spr: "CCLO", group: "ButtA", frame: 0 },
          { spr: "CCLO", group: "ButtB", frame: 0 },
        ];
      case "Family Room":
        return [
          { spr: "FAMILYROOM_FIRE", group: "FireA", frame: 0 },
          { spr: "FAMILYROOM_LAIR_A", group: "LairA", frame: 0 },
          { spr: "FAMILYROOM_LAIR_B", group: "LairA", frame: 0 },
        ];
      case "Gypsy Circus": {
        if (fixture === "none") return [];
        if (fixture === "cannon") return [circusCannonSpec()];
        const machineSpecs = [
          { spr: "BLLN_M1", group: "Machine", frame: 0, place: "center", cx: 376, cy: 249 },
          { spr: "DIAL02", group: "Turn", frame: 0, place: "center", cx: 382, cy: 240 },
          { spr: "HANDLE", group: "Pump", frame: 0, place: "center", cx: 266, cy: 267 },
          { spr: "DIAL01", group: "Turn", frame: 0, place: "center", cx: 452, cy: 301 },
        ];
        if (fixture === "machine-only") return machineSpecs;
        if (fixture === "machine") return [...machineSpecs, circusCannonSpec()];
        if (fixture === "band-only") return circusBandSpecs();
        return [...circusBandSpecs(), circusCannonSpec()];
      }
      case "Snow Scene":
        return [
          { spr: "TREE_X1", group: "Tree", frame: 0, place: "topLeft", x: 0, y: 22 },
          { spr: "TREE_X1", group: "Tree", frame: 1, place: "topLeft", x: 41, y: 1 },
          { spr: "TREE_X1", group: "Tree", frame: 2, place: "topLeft", x: 856, y: 1 },
          { spr: "TREE_X1", group: "Tree", frame: 3, place: "topLeft", x: 991, y: 41 },
          { spr: "SMKE_X1", group: "Smoke", frame: 0, place: "topLeft", x: 583, y: 0 },
        ];
      case "South Seas Island":
        return [{ spr: "PIRATESHIP", group: "WaitA", frame: 0 }];
      case "Toy Closet":
        return [
          { spr: "TCLO", group: "ButtA", frame: 0 },
          { spr: "TCLO", group: "ButtB", frame: 0 },
        ];
      case "Wild West":
        return [
          { spr: "WANT_X1", group: "HangingA", frame: 0, place: "center", cx: 878, cy: 80 },
          { spr: "DOOR_X1", group: "In", frame: 0, place: "center", cx: 588, cy: 144 },
          { spr: "PUMP_X1", group: "Pump", frame: 0, place: "shift", dx: 30, dy: 385 },
          { spr: "PMPH_X1", group: "Handle", frame: 0, place: "center", cx: 96, cy: 455 },
          { spr: "TRGH_X1", group: "Refill1to2", frame: 0, place: "center", cx: 175, cy: 602 },
          { spr: "PUMP_X2", group: "Drops", frame: 0, place: "center", cx: 160, cy: 514 },
        ];
      default:
        return [];
    }
  }
  return [];
}

function resolvePlacement(frame, spec) {
  if (spec.place === "shift") {
    return [frame.x + spec.dx, frame.y + spec.dy];
  }
  if (spec.place === "center") {
    const cx = Math.trunc((frame.x + frame.x + frame.width) / 2);
    const cy = Math.trunc((frame.y + frame.y + frame.height) / 2);
    return [spec.cx + frame.x - cx, spec.cy + frame.y - cy];
  }
  if (spec.place === "topLeft") {
    return [spec.x, spec.y];
  }
  return [frame.x, frame.y];
}

export function composeRoomProps({
  set,
  id,
  variant = "day",
  fixture = "band",
  baseRgba,
  width,
  height,
  getSpriteBytes,
  paletteBgra = null,
}) {
  const specs = roomPropSpecs(set, id, variant, fixture);
  if (!specs.length) return { rgba: baseRgba, foregroundRgba: null };

  const rgba = baseRgba.slice();
  let foregroundRgba = null;

  for (const spec of specs) {
    const sprBytes = getSpriteBytes(spec.spr);
    if (!sprBytes) continue;
    const frame = decodeSpriteFrame(sprBytes, spec.group, spec.frame ?? 0, paletteBgra);
    if (!frame || frame.width <= 0 || frame.height <= 0) continue;
    const [dx, dy] = resolvePlacement(frame, spec);
    if (spec.foreground) {
      foregroundRgba ??= new Uint8ClampedArray(width * height * 4);
      blitSpriteRgba(foregroundRgba, width, height, frame, dx, dy);
    } else {
      blitSpriteRgba(rgba, width, height, frame, dx, dy);
    }
  }

  return { rgba, foregroundRgba };
}
