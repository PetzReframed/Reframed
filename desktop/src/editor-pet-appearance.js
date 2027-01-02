import { NATIVE_BASE_BODY_AREAS } from "../../web/petz/native-lnz-ball-groups.js";
import { BODY_GROUPS } from "../../web/petz/editor/preview-model.js";
import { nativeDefinitionColor } from "../../web/petz/color-state.js";
import { appendRows, omitBalls, setNoTextureRotate } from "../../web/petz/editor/ball-editor.js";
import { inspectLnzFields, changeLnzNumbers } from "../../web/petz/editor/lnz-fields.js";
import { encodeLnzText } from "../../web/petz/editor/lnz-text.js";

const integer = (minimum, maximum) => ({ type: "integer", minimum, maximum });
const object = (properties, required = []) => ({ type: "object", additionalProperties: false, properties, required, minProperties: 1 });
const array = (items, description, maxItems = 256) => ({ type: "array", items, description, maxItems, minItems: 1 });
const index = integer(0, 511), offset = integer(-32768, 32767), color = integer(0, 255), outline = integer(-1, 255);
const material = { color, outline, fuzz: integer(0, 7), outlineWidth: integer(-1, 64), colorGroup: integer(-1, 14), texture: integer(-1, 255) };
const direction = { type: "number", minimum: -32768, maximum: 32767 };
const row = { index, remove: { type: "boolean" } };
export const appearanceSchema = {
  ...object({
    stage: { type: "string", enum: ["both", "adult", "juvenile"] },
    remap: array(object({ from: color, to: color }, ["from", "to"]),
      "One simultaneous swap of existing coat, outlines, paint, lines and blinking lids. Skips eye and iris balls. Use palette indices (0/8/9/255 are aliases for 244/248/7/245)."),
    irises: { ...object({ left: color, right: color }), description: "Set the iris pigment on either side, preserving the pupil and eye white." },
    textures: array(object({ index: integer(0, 255), assetId: { type: "string" }, mode: integer(0, 149) }, ["assetId"]),
      "Attach a staged BMP by assetId. Append at textures.length or replace index. Mode 0 preserves hues, 1 remaps all bands, 10–149 remaps one band. The Test Pen loads this texture automatically.", 32),
    addBalls: array(object({ ball: index, parent: index, x: offset, y: offset, z: offset, size: integer(1, 255), sizeReference: integer(-1, 255), ...material }),
      "Attach to a lower-numbered parent. Omit ball to append at total, requiring parent, size and color. Offsets default to 0. Use ball to edit an existing Add Ball. sizeReference adds a base ball diameter. Hide unused attachments to preserve numbering."),
    moves: array(object({ ...row, ball: index, reference: index, x: offset, y: offset, z: offset }),
      "Move a skeleton ball in the axes of another base ball (reference defaults to ball). Shifts accumulate. Supply ball when appending."),
    projections: array(object({ ...row, anchor: index, target: index, percent: integer(-512, 512) }),
      "Project a target along the line from anchor to target. Supply both balls and percent to append. 100 keeps the distance."),
    whiskers: array(object({ ...row, start: index, end: index }),
      "Join start to a whisker tip end. The tip becomes a whisker instead of a drawn ball. Up to 16 whiskers, 8 per start.", 16),
    lines: array(object({ ...row, start: index, end: index, fuzz: integer(0, 7), color: integer(-2, 255), leftColor: outline, rightColor: outline,
      startWidth: integer(0, 512), endWidth: integer(0, 512), outlineMode: integer(-2, 1), drawAfter: integer(-1, 1) }),
      "Join two distinct balls. Supply start and end when appending. Color -1/-2 inherits start/end. Widths are percentages, default 100."),
    paint: array(object({ ...row, ball: index, size: integer(1, 100), x: direction, y: direction, z: direction,
      ...material, project: integer(0, 1) }),
      "Supply ball, size (%), color and a nonzero direction x/y/z to append a surface marking. Use outlineWidth -1 for no outline, 0 or 1 for the original thin edge, or 2 and up for a thicker edge."),
    hide: array(index, "Add existing or newly attached ball IDs to Omissions."),
    show: array(index, "Restore omitted ball IDs."),
    noTextureRotate: array(integer(-1, 511), "Lock textures on these ball IDs against rotation in [No Texture Rotate]. Pass [-1] to lock all balls."),
    textureRotate: array(integer(-1, 511), "Unlock textures on these ball IDs so they rotate normally. Pass [-1] to unlock all balls."),
  }),
  description: "Edit both stages by default. Check each stage's IDs first. Moves, projections, whiskers, lines and paint append unless index names an existing row to update or remove. Indices refer to the source draft. Explicit edits follow the color swap.",
};

// These are the columns of materialized saved definitions, including optional trailing fields.
// The ignored Add Ball column and existing group assignments survive row edits.
const tables = {
  addBalls: { section: "Add Ball", fields: ["parent", "x", "y", "z", "color", "outline", null, "fuzz", "colorGroup", "outlineWidth", "size", null, null, "texture", "sizeReference"],
    defaults: [null, 0, 0, 0, null, -1, 0, 0, -1, -1, null, 0, 0, -1, -1] },
  moves: { section: "Move", fields: ["ball", "x", "y", "z", "reference"], defaults: [null, 0, 0, 0] },
  projections: { section: "Project Ball", fields: ["anchor", "target", "percent"], defaults: [null, null, null] },
  whiskers: { section: "Whiskers", fields: ["start", "end"], defaults: [null, null] },
  lines: { section: "Linez", fields: ["start", "end", "fuzz", "color", "leftColor", "rightColor", "startWidth", "endWidth", "outlineMode", "drawAfter"],
    defaults: [null, null, 0, -1, -1, -1, 100, 100, -2, -1] },
  paint: { section: "Paint Ballz", fields: ["ball", "size", "x", "y", "z", "color", "outline", "fuzz", "outlineWidth", "colorGroup", "texture", "project"],
    defaults: [null, null, 0, 0, 0, null, -1, 0, -1, -1, -1, 1] },
};
const rows = (lnz, key) => lnz.sections.get(tables[key].section.toLowerCase()) ?? [];
const pigment = key => ["color", "outline", "leftColor", "rightColor"].includes(key);
const eyeSides = ["right", "left"];

export function checkAppearance(value, schema = appearanceSchema, path = "appearance") {
  const bad = () => { throw new Error("Invalid " + path + ". Check the tool schema."); };
  if (schema.type === "object") {
    if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length < (schema.minProperties ?? 0) ||
        schema.required.some(key => !Object.hasOwn(value, key))) bad();
    for (const [key, entry] of Object.entries(value)) {
      if (!Object.hasOwn(schema.properties, key)) bad();
      checkAppearance(entry, schema.properties[key], path + "." + key);
    }
  } else if (schema.type === "array") {
    if (!Array.isArray(value) || value.length < (schema.minItems ?? 1) || value.length > schema.maxItems) bad();
    value.forEach((entry, i) => checkAppearance(entry, schema.items, path + "[" + i + "]"));
  } else if (schema.type === "integer" || schema.type === "number") {
    if (!Number.isFinite(value) || value < schema.minimum || value > schema.maximum ||
        (schema.type === "integer" ? !Number.isInteger(value) : String(value).includes("e"))) bad();
  } else if (typeof value !== schema.type || (schema.enum && !schema.enum.includes(value))) bad();
}

export function outlineToken(lnz, ball) {
  return lnz.sections.get("outline color override")?.findLast(r => r.tokens[0]?.value === ball)?.tokens[1] ??
    lnz.findBallToken(ball, "outline");
}

function eyePairs(lnz) {
  const pairs = lnz.sections.get("eyes")?.map(row => row.tokens.map(t => t.value));
  if (pairs?.length !== 2 || pairs.some(pair => pair.length !== 2) || new Set(pairs.flat()).size !== 4 ||
      pairs.flat().some(id => !Number.isInteger(id) || !lnz.balls[id])) return null;
  return pairs;
}

// Eye pigment is the iris outline. The fill is the pupil. Keep both eyes and
// any markings on them intact when the same palette index occurs in the coat.
function coatTokens(lnz) {
  const result = [], eyes = new Set(eyePairs(lnz)?.flat());
  function add(row, columns) {
    for (const column of columns) {
      const token = row.tokens[column];
      if (token?.value >= 0) result.push(token);
    }
  }
  for (const { id, section, row, color, outline } of lnz.balls) {
    if (!eyes.has(id)) add(lnz.sections.get(section)[row], [color, outline]);
  }
  for (const section of ["color info override", "outline color override"]) {
    for (const row of lnz.sections.get(section) ?? []) if (!eyes.has(row.tokens[0]?.value)) add(row, [1]);
  }
  for (const row of rows(lnz, "paint")) if (!eyes.has(row.tokens[0]?.value)) add(row, [5, 6]);
  for (const row of rows(lnz, "lines")) {
    if (!eyes.has(row.tokens[0]?.value) && !eyes.has(row.tokens[1]?.value)) add(row, [3, 4, 5]);
  }
  return result;
}

// Materialized pets normally use the species skeleton. LNZ v2 can override
// membership in named sections. Whisker tips are assigned after those groups.
function anatomy(lnz, count) {
  const species = lnz.sections.get("species")?.[0]?.tokens[0]?.value;
  const areas = NATIVE_BASE_BODY_AREAS[species === 1 ? "cat" : "dog"].slice(0, count);
  if (lnz.sections.get("lnz version")?.[0]?.tokens[0]?.value > 1) {
    BODY_GROUPS.forEach((name, i) => {
      for (const row of lnz.sections.get(name) ?? []) {
        const ball = row.tokens[0]?.value;
        if (ball >= 0 && ball < count) areas[ball] = i + 1;
      }
    });
  }
  for (const { tokens } of rows(lnz, "whiskers")) {
    const tip = tokens[1]?.value;
    if (tip === tokens[0]?.value) break;
    if (tip >= 0 && tip < count) areas[tip] = 14;
  }
  const groups = {};
  areas.forEach((area, id) => {
    const name = BODY_GROUPS[area - 1]?.replace(/ balls$/, "") ?? "other";
    (groups[name] ??= []).push(id);
  });
  return groups;
}

export const sections = ["balls", ...Object.keys(tables), "colors", "anatomy"];
export function inspectAppearance(lnz, section, offset, limit, lid) {
  if (!sections.includes(section)) throw new Error("Choose an appearance section from pet_inspect.");
  const pairs = eyePairs(lnz);
  const eyes = pairs && Object.fromEntries(eyeSides.map((side, i) => {
    const ball = pairs[0][i], iris = pairs[1][i], edge = outlineToken(lnz, iris), fill = lnz.findBallToken(iris, "color");
    return [side, { ball, iris, color: edge ? nativeDefinitionColor(edge.value) : null, pupil: fill ? nativeDefinitionColor(fill.value) : null }];
  }));
  const baseCount = lnz.sections.get("ballz info")?.length ?? 0;
  const counts = Object.fromEntries(Object.keys(tables).map(key => [key, rows(lnz, key).length]));
  const omitted = (lnz.sections.get("omissions") ?? []).map(r => r.tokens[0]?.value);
  const noTextureRotateRows = (lnz.sections.get("no texture rotate") ?? []).map(r => r.tokens[0]?.value).filter(Number.isInteger);
  const noTextureRotate = noTextureRotateRows[0] === -1 ? [-1] : noTextureRotateRows;
  const result = { baseCount, counts, eyes, omitted, noTextureRotate };
  if (section === "anatomy") result.anatomy = anatomy(lnz, baseCount);
  else if (section === "colors") {
    const colors = new Set(coatTokens(lnz).map(t => nativeDefinitionColor(t.value)));
    if (lid !== null) colors.add(lid);
    result.colors = [...colors].sort((a, b) => a - b);
  } else if (section !== "balls") {
    result[section] = rows(lnz, section).slice(offset, offset + limit).map(({ tokens }, i) => {
      const entry = section === "addBalls" ? { ball: baseCount + offset + i } : { index: offset + i };
      tables[section].fields.forEach((key, j) => {
        if (key && tokens[j]) entry[key] = pigment(key) ? nativeDefinitionColor(tokens[j].value) : tokens[j].value;
      });
      return entry;
    });
  }
  return result;
}

export function remapColors(options) {
  const map = new Map();
  for (const { from, to } of options.remap ?? []) {
    const key = nativeDefinitionColor(from);
    if (map.has(key)) throw new Error("Supply one destination per coat color.");
    map.set(key, nativeDefinitionColor(to));
  }
  return map;
}

function recolor(before, lnz, options, map) {
  const changes = [];
  if (map.size) {
    for (const token of coatTokens(lnz)) {
      const value = map.get(nativeDefinitionColor(token.value));
      if (value !== undefined && value !== nativeDefinitionColor(token.value)) changes.push({ token, value });
    }
  }
  if (options.irises) {
    const pairs = eyePairs(lnz);
    if (!pairs) throw new Error("This stage has no valid [Eyes] pair.");
    for (const [side, value] of Object.entries(options.irises)) {
      const token = outlineToken(lnz, pairs[1][eyeSides.indexOf(side)]);
      if (!token) throw new Error("This stage has no iris outline for " + side + ".");
      changes.push({ token, value: nativeDefinitionColor(value) });
    }
  }
  return changes.length ? inspectLnzFields(changeLnzNumbers(before, changes)) : lnz;
}

export async function linkedTextures(options, get) {
  const files = [];
  for (const { assetId, index, mode = 0 } of options.textures ?? []) {
    const draft = await get(assetId, "texture");
    if (draft?.kind !== "texture" || !/^[a-zA-Z0-9_-]{1,96}\.bmp$/i.test(draft.name)) {
      throw new Error("Choose a staged BMP with a simple filename without spaces.");
    }
    if ((mode > 1 && mode < 10) || (mode === 1 && draft.transparentIndex === 253)) {
      throw new Error("Use texture mode 0 or 10–149 for transparent textures. Solid textures also support mode 1.");
    }
    const base = draft.name.slice(0, -4).toUpperCase();
    if (files.some(file => file.base === base && file.assetId !== assetId)) throw new Error("Use distinct texture filenames.");
    files.push({ base, assetId, index, text: "\\art\\textures\\" + draft.name + " " + mode + " 256 256" });
  }
  return files;
}

function reviseRows(text, table, source, edits, baseCount) {
  const { section, fields, defaults } = table;
  const replacements = new Map(), additions = [], key = section === "Add Ball" ? "ball" : "index";
  for (const edit of edits) {
    const index = edit[key] === undefined ? undefined : edit[key] - (key === "ball" ? baseCount : 0);
    const previous = index === undefined ? null : source[index];
    if (index !== undefined && (!previous || replacements.has(index))) throw new Error("Invalid or repeated " + section + " reference.");
    const props = Object.keys(edit).filter(k => k !== key && k !== "remove");
    if (edit.remove) {
      if (!previous || props.length) throw new Error("Supply just index and remove to delete a row.");
      replacements.set(index, "; " + previous.sourceText);
      continue;
    }
    if (!props.length) throw new Error("Supply fields to change in " + section + ".");
    if (section === "Texture List") {
      if (previous) replacements.set(index, edit.text);
      else additions.push(edit.text);
      continue;
    }
    const values = previous ? previous.tokens.map(t => t.text) : [...defaults];
    for (const prop of props) {
      const column = fields.indexOf(prop);
      while (values.length < column) values.push(defaults[values.length]);
      values[column] = pigment(prop) ? nativeDefinitionColor(edit[prop]) : edit[prop];
    }
    if (values.includes(null)) throw new Error("Missing " + section + " field " + fields[values.indexOf(null)] + ".");
    if (section === "Move" && values.length === 4) values.push(values[0]);
    if (previous) {
      const tail = previous.sourceText.slice(previous.tokens.at(-1).end - previous.start);
      replacements.set(index, values.join(" ") + tail);
    } else additions.push(values.join(" "));
  }
  // Row references always address the original stage, even for a mixed batch of edits and appends.
  const chunks = [];
  let start = 0;
  for (const [index, value] of [...replacements].sort(([i], [j]) => i - j)) {
    chunks.push(text.slice(start, source[index].start), value);
    start = source[index].end;
  }
  chunks.push(text.slice(start));
  return appendRows(chunks.join(""), section, additions);
}

function checkStructure(lnz, options, baseCount) {
  const total = lnz.balls.length, textureCount = lnz.sections.get("texture list")?.length ?? 0;
  if (!baseCount || baseCount > 256 || total > 512 || textureCount > 256 ||
      Object.keys(tables).some(key => rows(lnz, key).length > 512)) throw new Error("Appearance exceeds the game's table limits.");
  const valid = (id, max) => Number.isInteger(id) && id >= 0 && id < max;
  const texture = id => id === undefined || id === -1 || valid(id, textureCount);
  if (options.addBalls) {
    const offsets = [];
    for (const { tokens } of rows(lnz, "addBalls")) {
      const values = tokens.map(t => t.value), parent = values[0];
      if (!valid(parent, baseCount + offsets.length)) throw new Error("An Add Ball parent must precede its child.");
      const point = values.slice(1, 4).map((v, i) => v + (offsets[parent - baseCount]?.[i] ?? 0));
      if (point.some(v => !Number.isInteger(v) || v < -32768 || v > 32767)) throw new Error("Combined Add Ball offset is out of range.");
      if (!texture(values[13])) throw new Error("Unknown Add Ball texture index.");
      if (values[14] !== undefined && values[14] !== -1 && !valid(values[14], baseCount)) {
        throw new Error("The Add Ball size reference must be a base ball or -1.");
      }
      offsets.push(point);
    }
  }
  if (options.moves) for (const { tokens } of rows(lnz, "moves")) {
    if (!valid(tokens[0]?.value, baseCount) || (tokens[4] && !valid(tokens[4].value, baseCount))) {
      throw new Error("Move requires a base ball and a base reference. Use addBalls for attachments.");
    }
  }
  if (options.paint) for (const { tokens } of rows(lnz, "paint")) {
    if (!valid(tokens[0]?.value, total) || !Math.hypot(...tokens.slice(2, 5).map(t => t.value)) || !texture(tokens[10]?.value)) {
      throw new Error("Paint needs a valid ball, nonzero direction and available texture.");
    }
  }
  if (options.projections || options.whiskers) for (const key of ["projections", "whiskers"]) {
    if (!options[key]) continue;
    const whiskers = key === "whiskers", starts = new Uint8Array(total);
    if (whiskers && rows(lnz, key).length > 16) throw new Error("At most 16 whiskers.");
    for (const { tokens } of rows(lnz, key)) {
      const a = tokens[0]?.value, b = tokens[1]?.value;
      if (!valid(a, total) || !valid(b, total) || a === b) throw new Error("Use two distinct balls for " + key + ".");
      if (whiskers && ++starts[a] > 8) throw new Error("At most 8 whiskers can start on one ball.");
    }
  }
  if (options.lines) {
    if (lnz.sections.has("default linez file")) throw new Error("Edit a pet with its own Linez.");
    // Native line IDs occupy one byte, with 32 adjacent IDs before each ball's flags.
    if (rows(lnz, "lines").length > 256) throw new Error("Too many lines for native line references.");
    const degree = new Uint8Array(total);
    for (const { tokens } of rows(lnz, "lines")) {
      const a = tokens[0]?.value, b = tokens[1]?.value;
      if (!valid(a, total) || !valid(b, total) || a === b) throw new Error("A line connects two distinct existing balls.");
      if (++degree[a] > 32 || ++degree[b] > 32) throw new Error("Too many lines on one ball.");
    }
  }
}

export function editAppearance(before, lnz, options, map, textures) {
  let fields = recolor(before, lnz, options, map);
  const baseCount = fields.sections.get("ballz info")?.length ?? 0;
  function revise(table, source, edits) {
    fields = inspectLnzFields(encodeLnzText(reviseRows(fields.text, table, source, edits, baseCount)));
  }
  if (textures.length) revise({ section: "Texture List" }, fields.sections.get("texture list") ?? [], textures);
  for (const key of Object.keys(tables)) if (options[key]) revise(tables[key], rows(fields, key), options[key]);
  checkStructure(fields, options, baseCount);
  let after = encodeLnzText(fields.text);
  if (options.hide) after = omitBalls(after, baseCount, fields.balls.length, options.hide, true);
  if (options.show) after = omitBalls(after, baseCount, fields.balls.length, options.show, false);
  if (options.noTextureRotate) after = setNoTextureRotate(after, baseCount, fields.balls.length, options.noTextureRotate, true);
  if (options.textureRotate) after = setNoTextureRotate(after, baseCount, fields.balls.length, options.textureRotate, false);
  return after;
}
