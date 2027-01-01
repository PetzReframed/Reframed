// Convert the opt-in runs from tools/babyz/adoption_variants.py into the
// stock LnzInfo record of a new baby.
import {variationDraw} from "./live-models.mjs";

function fields(row) {
  const prefix = row.match(/^[\s,\d.+-]*/)[0];
  return (prefix.match(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g) ?? []).map(Number);
}

export function resolveAdoptionCache(cache, appearance, seed) {
  // A zero code seed asks the game for a new seed. The caller must supply the one kept at adoption.
  if (!cache || !Object.hasOwn(cache.forms, appearance) ||
      !Number.isInteger(seed) || seed <= 0 || seed > 0xffffffff) {
    throw new Error("A stock adoption form and its resolved appearance seed are required.");
  }
  const draw = variationDraw(seed);
  // File-local draw indices let a form replace an entire section, even an empty one,
  // without changing the numbered choices that follow in the master.
  const sections = {...cache.master, ...cache.forms[appearance]};
  for (const [name, blocks] of Object.entries(sections)) {
    sections[name] = blocks.flatMap(block => {
      const index = Array.isArray(block) ? block[1 + draw(block[0]) % (block.length - 1)] : block;
      return cache.runs[index].map(row => cache.rows[row]);
    });
  }

  // ReallyLoadLinezFile defaults an omitted texture to -1. PaintBallInfo::Parse stops
  // at the projection flag. Match the decimal fields returned by adoption_appearance.
  const base = sections["ballz info"], added = sections["add ball"];
  for (const [i, row] of added.entries()) {
    if (fields(row).length === 13) added[i] = row.replace(/[, ]+$/, "") + ", -1";
  }
  const paint = sections["paint ballz"] ?? [];
  for (const [i, row] of paint.entries()) {
    const values = fields(row);
    if (values.length === 13 && values[12] === 0) {
      // Some paint directions include a signed zero, which toFixed alone turns positive.
      paint[i] = values.slice(0, 12).map(n =>
        Object.is(n, -0) ? "-0.0" : Number.isInteger(n) ? n.toFixed(1) : String(n)).join(", ");
    }
  }

  // The override indices count base balls before added balls. Modify the selected
  // rows only so the same pool can serve another baby or another seed.
  for (const [name, column, extra] of [["color info override", 0, 4], ["ball size override", 5, 10],
                                        ["outline color override", 1, 5]]) {
    for (const row of sections[name] ?? []) {
      const pair = fields(row), [index, value] = pair;
      if (pair.length !== 2 || !pair.every(Number.isInteger) || index < 0 || index >= base.length + added.length) {
        throw new Error("Invalid stock appearance override.");
      }
      const [rows, i, field] = index < base.length ? [base, index, column] : [added, index - base.length, extra];
      const values = fields(rows[i]);
      if (values.length <= field || !values.every(Number.isInteger)) throw new Error("Invalid stock ball fields.");
      values[field] = value;
      rows[i] = values.join(", ");
    }
    delete sections[name];
  }
  return sections;
}

// ReallyLoadLinezFile translates the reserved palette indices on input.
const palette = {0: 244, 8: 248, 9: 7, 255: 245};
const color = value => palette[value] ?? value;
const byBall = ([a], [b]) => a - b;

function paintRow([ball, size, x, y, z, fill, edge, fuzz, outline, group, texture, project = 1]) {
  // PaintBallInfo::Parse (0x4c32da) stores a unit direction. Its writer at 0x4c3193
  // streams three doubles. Use six significant digits for the stock directions.
  const length = Math.sqrt(x * x + y * y + z * z);
  if (!length) throw new Error("Missing paint direction.");
  const direction = [x, y, z].map(n => Object.is(n, -0) ? "-0" : Number((n / length).toPrecision(6)));
  if ([-1, -3, -4].includes(outline)) edge = -1;
  return [ball, size, ...direction, color(fill), color(edge), fuzz, outline, group, texture, Number(!!project)];
}

export function cacheText(sections) {
  const lines = [];
  const rows = name => (sections[name.toLowerCase()] ?? []).map(fields);
  function write(name, values = rows(name)) {
    if (values.length) lines.push("[" + name + "]", ...values.map(row => Array.isArray(row) ? row.join(" ") : row));
  }
  write("Texture List", sections["texture list"].map(row => {
    const [path, mode, width = 256, height = 256] = row.split(/[\s,]+/);
    return [path, mode, width, height];
  }));

  // The four parameter tables (0x4b99fe–0x4b9d79) include defaults even where the
  // stock master leaves out a section. A negative glue ball takes Key Balls slot 1.
  const keys = rows("Key Balls");
  const before = rows("Draw Linez Before Ballz")[0]?.[0] ?? 1;
  for (const [name, fallback] of [
    ["Num Ballz"], ["Lnz Version"], ["Species"], ["Draw Linez Before Ballz", before],
    ["Circle Render Mode", 0], ["Line Render Mode", 0], ["Default Glue Ball", Math.max(0, keys[1][0])],
    ["Z Shade Slope", 130], ["Force To Female", 0], ["Force To Male", 0], ["Draw Small Balls", 1],
    ["Body Extension", 0], ["Face Extension", 0], ["Ear Extension", 100],
  ]) write(name, [rows(name)[0]?.[0] ?? fallback]);
  for (const name of ["Sounds", "Little one"]) write(name, sections[name.toLowerCase()] ?? []);
  const headEnlargement = rows("Head Enlargement");
  const feetEnlargement = rows("Feet Enlargement");
  write("Leg Extension", [0, 0]);
  write("Head Enlargement", headEnlargement.length === 2 ? headEnlargement.map(([v]) => v) : [100, 0]);
  write("Feet Enlargement", feetEnlargement.length === 2 ? feetEnlargement.map(([v]) => v) : [100, 0]);
  write("Default Scales", rows("Default Scales").map(([scale]) => scale));
  write("Head Rotation Limits");
  write("Head Tilt Limits");
  write("Head Shot");
  const [lid = 244, lower = -1] = rows("256 Eyelid Color")[0] ?? [];
  write("256 Eyelid Color", [[color(lid), lower]]);

  // The two literal zero columns replace the discarded speckle colors.
  write("Add Ball", rows("Add Ball").map(([base, x, y, z, fill, edge, , fuzz, group, outline,
                                         size, area, level, texture = -1, reference = -1]) =>
    [base, x, y, z, color(fill), color(edge), 0, fuzz, group, outline, size, area, level, texture, reference]));
  write("Thin/Fat", rows("Thin/Fat").filter(([, thin, fat]) => thin || fat).sort(byBall));
  write("Move", rows("Move").map(([ball, x, y, z, reference = ball]) => [ball, x, y, z, reference]));
  write("Project Ball");
  // 0x4bb449 delegates body areas, eyes and key balls to 0x4f0e8b.
  write("Head Balls", rows("Head Balls").sort(byBall));
  write("Eyes");
  write("Key Balls", keys);
  const omitted = new Set(rows("Omissions").flat());
  write("Omissions", [...omitted].sort((a, b) => a - b));
  write("Linez", rows("Linez").filter(([a, b]) => !omitted.has(a) && !omitted.has(b))
    .map(([a, b, fuzz = 0, fill = -1, left = 244, right = 244, start = 100, end = 100, outline = -2, after = -1]) =>
      [a, b, fuzz, color(fill), color(left), color(right), start, end,
        outline === -2 ? (left === -1 && right === -1 ? -1 : 0) : outline, after === -1 ? Number(!before) : after]));
  write("Polygons", rows("Polygons").map(([a, b, c, d, fill, left, right, fuzz, texture, outline = -2]) =>
    [a, b, c, d, color(fill), color(left === -1 ? fill : left), color(right === -1 ? fill : right), fuzz, texture,
      outline === -2 ? (left === -1 && right === -1 ? -1 : 0) : outline]));
  write("Ballz Info", rows("Ballz Info").map(([fill, edge, , fuzz, outline, size, group, texture = -1]) =>
    [color(fill), color(edge), 0, fuzz, outline, size, group, texture]));
  write("Eyelash Info");
  const paint = rows("Paint Ballz").sort(byBall).map(paintRow);
  write("Paint Ballz", paint);
  const text = lines.join("\n") + "\n";
  if (/[^\x20-\x7e\n]/.test(text)) throw new Error("Expected an ASCII stock appearance.");
  return {text, paint};
}

export function adoptionLinezFromSections(sections, seed) {
  // LnzInfo::StreamOut (0x5e89b9) calls Linez::StreamOutCache twice. Only use
  // identical copies here, for the same fresh form in both slots.
  const {text, paint} = cacheText(sections);
  const bytes = new TextEncoder().encode(text);
  const end = [0, 0xaa, 0xcc, 0xbb, 3];
  const size = bytes.length + end.length;
  // The first form's resolved seed follows the two caches (0x5e90b3, 0x5e8a20).
  // LnzInfo initializes 21 empty clothing slots and a separate empty list
  // (0x5e81a1–0x5e8231). nativeWardrobe fills the worn slots on the framed save.
  const record = new Uint8Array(2 * size + 4 + 21 * 196 + 4);
  record.set(bytes);
  record.set(end, bytes.length);
  record.copyWithin(size, 0, size);
  new DataView(record.buffer).setUint32(2 * size, seed, true);
  // SetChickenPoxLevel numbers negative-size paints in their final order, up to the first zero.
  const marks = [];
  for (const [i, [, diameter]] of paint.entries()) {
    if (diameter === 0) break;
    if (diameter < 0) marks.push([i, diameter]);
  }
  return {record, marks};
}

export function adoptionLinez(cache, appearance, seed) {
  return adoptionLinezFromSections(resolveAdoptionCache(cache, appearance, seed), seed);
}
