import { lnzSections } from "../custom-breed-file.js";
import { indexedBitmap } from "../editor/preview-model.js";
import { decodeRawBallFrame } from "../raw-frame-data.js";
import { prepareNativeLiveCoordinateTransform } from "../native-live-coordinate-transform.js";
import { prepareNativeLiveFrameSizing } from "../native-live-sizing.js";
import { BaseTexturePreview } from "../texture-body.js";
import { NativeSurfaceLookups } from "../../shared/line-surface.js";
import { NativeRandom } from "../../shared/native-random.js";

// The bottle and bone each have one rigid pose. Their BHD files reserve more
// diameter slots than they use, so read the frame table at its declared offset.
function toyPose([{ encoded: lnz }, { encoded: bhd }, { encoded: bdt }], palette, pitch) {
  const sections = lnzSections(lnz);
  const header = new DataView(bhd.buffer, bhd.byteOffset, bhd.byteLength);
  const baseBallCount = header.getUint16(6, true);
  const baseDiameters = Array.from({ length: baseBallCount }, (_, i) => header.getUint16(38 + i * 2, true));
  const { points, rotations } = decodeRawBallFrame(bdt, header.getUint32(header.getUint16(0, true), true), baseBallCount);
  const { colors } = indexedBitmap(palette);
  const numbers = row => row.split(/[,\s]+/).map(Number);
  const [pointScale, scale] = sections.get("default scales").map(row => parseInt(row, 10));
  const omitted = (sections.get("omissions") ?? []).map(Number);
  const info = sections.get("ballz info").map(numbers);
  const balls = info.map(([colorIndex, edge, , fuzz, outline, , , texture], i) => ({
    colorIndex, color: colors[colorIndex], outlineColor: colors[edge], fuzz, outline, texture, visible: !omitted.includes(i),
  }));
  const lines = sections.get("linez").map(row => {
    const [start, end, fuzz, color, left, right, w1, w2, outline] = numbers(row);
    return { start, end, fuzz, color: color === -1 ? balls[start].color : colors[color],
      leftColor: colors[left], rightColor: colors[right], startWidth: w1 / 100, endWidth: w2 / 100,
      drawAfter: sections.get("draw linez before ballz")?.[0] === "0", extra: [outline] };
  });
  const model = { baseBallCount, balls, lines, frames: [points], frameRotations: [rotations], palette: colors,
    sizing: { sizeOffsets: info.map(row => row[5]), drawSmallBalls: false, changes: [[]] } };
  model.frames = prepareNativeLiveCoordinateTransform(model, { pointScale,
    actorRotations: [{ yaw: 0, pitch, roll: 0, tilt: 0 }] });
  model.frameRadii = prepareNativeLiveFrameSizing(model, { baseDiameters, scale });
  balls.forEach((ball, i) => { ball.radius = model.frameRadii[0][i]; });
  const random = new NativeRandom(1);
  const surfaces = new NativeSurfaceLookups(() => random.next()).forPort(true);
  function draw(sheet, x) {
    const renderer = new BaseTexturePreview(model, new Map(), surfaces);
    try {
      renderer.draw(sheet.getContext("2d"), 0, false, { viewScale: 1, clear: false,
        x, y: sheet.height, shadow: false });
    } finally {
      renderer.dispose();
    }
  }
  return { balls, points: model.frames[0], draw };
}

export function boneImage(rows, palette) {
  const { balls, points, draw } = toyPose(rows, palette, 0);
  const span = axis => Math.max(...points.map((p, i) => p[axis] + balls[i].radius)) -
    Math.min(...points.map((p, i) => p[axis] - balls[i].radius));
  const width = span(0), height = span(1), sheet = new OffscreenCanvas(width, height);
  draw(sheet, width / 2);
  return { sheet, width, height };
}

export function milkImage(rows, palette) {
  // Milk's +330 returns a quarter turn. Ball 3 meets the mouth and ball 1 follows the hand.
  const { balls, points, draw } = toyPose(rows, palette, 64);
  const y = i => points[i][1];
  const top = y(3) - balls[3].radius, bottom = y(1) + balls[1].radius;
  const width = 2 * balls[1].radius, sheet = new OffscreenCanvas(width * 2, bottom - top);
  // Suckling (states 67 and 68) hides the tip inside the pet's mouth.
  draw(sheet, width / 2);
  balls[3].visible = false;
  draw(sheet, 1.5 * width);
  return { sheet, width, tip: y(3) - top, grip: y(1) - top };
}
