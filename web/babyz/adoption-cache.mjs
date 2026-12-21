// Resolve the opt-in runs from tools/babyz/adoption_variants.py into the sections
// a future Linez writer needs. This does not serialize either cache or any save bytes.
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
