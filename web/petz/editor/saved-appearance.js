import { nativeCircleColor } from "../color-state.js";
import { inspectLnzFields } from "./lnz-fields.js";
import { encodeLnzText } from "./lnz-text.js";

// PetSavedColorInfo applies after LNZ parsing. Use the final palette entry
// so the preview's definition aliases cannot change an already resolved color.
function paletteEntry(color) {
  if (color < 0 || color > 255) throw RangeError("Saved paint is outside the palette.");
  return nativeCircleColor(color);
}

export function previewDefinitions({ appearance }) {
  const { ballColors, groupColors, eyelidOverride } = appearance;
  function painted({ text }) {
    if (!ballColors?.size && !groupColors?.some(color => color >= 0) && eyelidOverride === null && !/\[(?:Color Info|Outline Color|Fuzz|Add Ball) Override\]/i.test(text)) {
      return text;
    }
    const fields = inspectLnzFields(encodeLnzText(text)), changes = new Map();
    const set = (token, value) => changes.set(token.start, { end: token.end, value });
    // The game applies these rows after [Ballz Info] and [Add Ball]. The
    // preview reads the resulting columns. Later rows win for each field.
    for (const section of ["color info override", "outline color override", "fuzz override", "add ball override"]) {
      for (const { tokens } of fields.sections.get(section) ?? []) {
        const [index, value, y, z] = tokens.map(token => token.value);
        const ball = fields.balls[index];
        if (!ball || !Number.isInteger(value)) throw RangeError("Invalid ball override.");
        const column = n => fields.token(ball.section, ball.row, n);
        if (section === "color info override") {
          set(column(ball.color), value);
          if (z >= -1) {
            // An added ball may omit its final texture column.
            const row = fields.sections.get(ball.section)[ball.row].tokens;
            if (row.length === ball.texture) {
              const end = row.at(-1).end;
              set({ start: end, end }, " " + z);
            } else set(column(ball.texture), z);
          }
        } else if (section === "outline color override") {
          set(column(ball.outline), nativeCircleColor(value));
        } else if (section === "fuzz override") {
          set(column(ball.section === "add ball" ? 7 : 3), value);
        } else {
          if (ball.section !== "add ball" || !Number.isInteger(y) || !Number.isInteger(z)) throw RangeError("Invalid added ball override.");
          set(column(1), value);
          set(column(2), y);
          set(column(3), z);
        }
      }
    }
    // Whisker ink comes from the definition, before the save paints the body.
    const tips = new Set();
    for (const { tokens } of fields.sections.get("whiskers") ?? []) {
      const [start, end] = tokens;
      if (start?.value === end?.value) break;
      tips.add(end?.value);
    }
    for (const [index, color] of ballColors ?? []) {
      if (tips.has(index)) continue;
      const ball = fields.balls[index];
      if (ball) set(fields.token(ball.section, ball.row, ball.color), paletteEntry(color));
    }
    // A painted endpoint makes a flat line inherit the second ball's coat.
    // Explicit first/second-ball fills already select the correct endpoint.
    for (const { tokens } of fields.sections.get("linez") ?? []) {
      const [start, end, , fill] = tokens;
      if (fill?.value >= 0 && (ballColors?.has(start.value) || ballColors?.has(end.value))) set(fill, -2);
    }
    for (const { tokens } of fields.sections.get("paint ballz") ?? []) {
      const color = groupColors?.[tokens[9]?.value];
      if (color >= 0) set(tokens[5], paletteEntry(color));
    }
    const lid = "256 eyelid color";
    let suffix = "";
    if (eyelidOverride !== null) {
      const value = paletteEntry(eyelidOverride);
      if (fields.sections.has(lid)) set(fields.token(lid, 0, 0), value);
      else suffix = `\r\n[256 Eyelid Color]\r\n${value}\r\n`;
    }
    let result = "", position = 0;
    for (const [start, { end, value }] of [...changes].sort(([a], [b]) => a - b)) {
      result += text.slice(position, start) + value;
      position = end;
    }
    return result + text.slice(position) + suffix;
  }
  return { adult: painted(appearance.adult), juvenile: painted(appearance.juvenile) };
}
