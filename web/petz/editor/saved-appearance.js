import { nativeCircleColor } from "../color-state.js";
import { lnzSections } from "../custom-breed-file.js";
import { inspectLnzFields } from "./lnz-fields.js";
import { encodeLnzText } from "./lnz-text.js";
import { previewTextureList, looseColorTableIndex, looseLnzSections } from "./preview-model.js";

// PetSavedColorInfo applies after LNZ parsing. Use the final palette entry
// so the preview's definition aliases cannot change an already resolved color.
function paletteEntry(color, loose = false) {
  if (color < 0 || color > 255) {
    if (!loose) throw RangeError("Saved paint is outside the palette.");
    return looseColorTableIndex(color);
  }
  return nativeCircleColor(color);
}

export function previewDefinitions({ appearance }, { loose = false, looseTextures = loose, seed } = {}) {
  const { ballColors, groupColors, eyelidOverride } = appearance;
  // The adult definition supplies the coat textures at both ages.
  let textures;
  function painted({ text }) {
    if (!ballColors?.size && !groupColors?.some(color => color >= 0) && eyelidOverride === null && !/\[(?:Color Info|Outline Color|Fuzz|Add Ball) Override\]/i.test(text)) {
      return text;
    }
    const bytes = encodeLnzText(text), fields = inspectLnzFields(bytes, { loose, seed }), changes = new Map();
    const set = (token, value) => changes.set(token.start, { end: token.end, value });
    function setTexture(ball, value) {
      const row = fields.sections.get(ball.section)[ball.row].tokens;
      if (row.length <= ball.texture) {
        // An added ball may omit its final texture column.
        const end = row.at(-1).end;
        const pad = " 0".repeat(ball.texture - row.length);
        set({ start: end, end }, `${pad} ${value}`);
      } else set(fields.token(ball.section, ball.row, ball.texture), value);
    }
    // loadAddBall resolves nested offsets before loadAddBallOverride replaces
    // individual positions. Moving a parent here must leave its children alone.
    if (fields.sections.get("add ball override")?.length) {
      const base = fields.sections.get("ballz info")?.length, positions = [];
      for (const { tokens } of fields.sections.get("add ball") ?? []) {
        const position = [0, 1, 2, 3].map(i => tokens[i]?.value ?? (i === 0 ? -1 : 0));
        if (position[0] >= base) {
          const parent = positions[position[0] - base];
          if (!parent) {
            if (!loose) throw RangeError("Invalid added ball parent.");
          } else {
            position[0] = parent[0];
            for (let i = 1; i <= 3; i++) position[i] = (position[i] + parent[i]) | 0;
            position.forEach((value, i) => { if (tokens[i]) set(tokens[i], value); });
          }
        }
        positions.push(position);
      }
    }
    // The game applies these rows after [Ballz Info] and [Add Ball]. The
    // preview reads the resulting columns. Later rows win for each field.
    for (const section of ["color info override", "outline color override", "fuzz override", "add ball override"]) {
      for (const { tokens } of fields.sections.get(section) ?? []) {
        const [index, value, y, z] = tokens.map(token => token.value);
        const ball = fields.balls[index];
        if (!ball || !Number.isInteger(value)) {
          if (loose) continue;
          throw RangeError("Invalid ball override.");
        }
        const rowTokens = fields.sections.get(ball.section)[ball.row].tokens;
        const column = n => fields.token(ball.section, ball.row, n);
        if (section === "color info override") {
          if (loose && rowTokens.length <= ball.color) continue;
          set(column(ball.color), value);
          if (z >= -1 && (!loose || rowTokens.length > 0)) setTexture(ball, z);
        } else if (section === "outline color override") {
          if (loose && rowTokens.length <= ball.outline) continue;
          set(column(ball.outline), nativeCircleColor(value));
        } else if (section === "fuzz override") {
          const fuzzColumn = ball.section === "add ball" ? 7 : 3;
          if (loose && rowTokens.length <= fuzzColumn) continue;
          set(column(fuzzColumn), value);
        } else {
          if (ball.section !== "add ball" || !Number.isInteger(y) || !Number.isInteger(z)) {
            if (loose) continue;
            throw RangeError("Invalid added ball override.");
          }
          if (loose && rowTokens.length < 4) continue;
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
    if (ballColors?.size) textures ??= previewTextureList(loose ? looseLnzSections(bytes, seed) : lnzSections(bytes), { looseTextures, loose });
    for (const [index, color] of ballColors ?? []) {
      if (tips.has(index)) continue;
      const ball = fields.balls[index];
      if (!ball) continue;
      if (loose && fields.sections.get(ball.section)[ball.row].tokens.length <= ball.color) continue;
      set(fields.token(ball.section, ball.row, ball.color), paletteEntry(color, loose));
      // native-ballz-appearance.js keeps bare balls and mode 1 textures.
      // Other coats switch to slot zero only if it supports remapping.
      const texture = textures[fields.findBallToken(index, "texture")?.value];
      if (texture && texture.mode !== 1) setTexture(ball, textures[0].mode > 0 ? 0 : -1);
    }
    // A painted endpoint makes a flat line inherit the second ball's coat.
    // Explicit first/second-ball fills already select the correct endpoint.
    for (const { tokens } of fields.sections.get("linez") ?? []) {
      const [start, end, , fill] = tokens;
      if (fill?.value >= 0 && (ballColors?.has(start.value) || ballColors?.has(end.value))) set(fill, -2);
    }
    for (const { tokens } of fields.sections.get("paint ballz") ?? []) {
      const color = groupColors?.[tokens[9]?.value];
      if (color >= 0 && tokens[5]) set(tokens[5], paletteEntry(color, loose));
    }
    const lid = "256 eyelid color";
    let suffix = "";
    if (eyelidOverride !== null) {
      const value = paletteEntry(eyelidOverride, loose);
      if (fields.sections.has(lid)) {
        if (!loose || fields.sections.get(lid)[0]?.tokens[0]) set(fields.token(lid, 0, 0), value);
        else {
          const header = /\[256 eyelid color\][^\r\n]*/i.exec(text);
          if (header) set({ start: header.index + header[0].length, end: header.index + header[0].length }, `\r\n${value}`);
        }
      } else suffix = `\r\n[256 Eyelid Color]\r\n${value}\r\n`;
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
