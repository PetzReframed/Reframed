// Only the draw passes use these rows. Build fresh records so that source
// definitions, anatomy rules and file metadata stay in the generator.
function number(value) {
  if (!Number.isFinite(value)) throw TypeError("Invalid appearance number.");
  return value;
}

function color(value) {
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) throw TypeError("Invalid appearance color.");
  return value;
}

function material(row, numbers, colors, flags = []) {
  const out = {};
  for (const key of numbers) {
    const value = row[key];
    if (value !== undefined) out[key] = value === null ? null : number(value);
  }
  for (const key of colors) out[key] = row[key] === null ? null : color(row[key]);
  for (const key of flags) {
    if (row[key] === undefined) continue;
    if (typeof row[key] !== "boolean") throw TypeError("Invalid appearance flag.");
    out[key] = row[key];
  }
  return out;
}

export function visibleModel(model) {
  const { species, baseBallCount, eyes, headRotation, depthOrder, shading } = model;
  if (species !== "cat" && species !== "dog") throw TypeError("Invalid player species.");
  const eye = row => material(row, ["ball", "iris"], ["color", "irisColor"]);
  const coat = ["colorIndex", "outlineColorIndex", "texture", "fuzz", "outline"];
  const balls = Array.from(model.balls, row => material(row,
    [...coat, "radius", "addGroup"], ["color", "outlineColor"], ["visible", "whiskerTip", "noTextureRotate"]));
  return {
    species, baseBallCount: number(baseBallCount), balls, attachmentMode: "raw-parent-offsets",
    // Native frame bounds and head rotation check the number of added balls.
    // Their resolved positions already live in the animation frames.
    attachments: { balls: Array(balls.length - baseBallCount).fill(null) },
    lines: Array.from(model.lines, row => ({
      ...material(row, ["start", "end", "startWidth", "endWidth", "fuzz", "textureBall",
        "colorIndex", "leftColorIndex", "rightColorIndex"], ["color", "leftColor", "rightColor"], ["drawAfter"]),
      extra: row.extra?.length ? [number(row.extra[0])] : [],
    })),
    paintballs: Array.from(model.paintballs, row => ({
      ...material(row, [...coat, "ball", "sizePercent", "colorGroup"], ["color", "outlineColor"], ["project", "cancelledDirection"]),
      direction: Array.from(row.direction, number),
    })),
    whiskers: Array.from(model.whiskers, row => ({ start: number(row.start), end: number(row.end) })),
    eyes: { left: eye(eyes.left), right: eye(eyes.right), lidColor: color(eyes.lidColor), colorIndex: number(eyes.colorIndex) },
    palette: Array.from(model.palette, color),
    headRotation: { pivot: headRotation.pivot === null ? null : number(headRotation.pivot),
      balls: Array.from(headRotation.balls, number) },
    depthOrder: { headBall: number(depthOrder.headBall), mouthBalls: Array.from(depthOrder.mouthBalls, number) },
    shading: { referenceBalls: Array.from(shading.referenceBalls, number), contrast: number(shading.contrast ?? 0) },
  };
}
