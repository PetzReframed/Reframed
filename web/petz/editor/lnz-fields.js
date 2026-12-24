import { decodeLnzText, encodeLnzText } from "./lnz-text.js";
import { PetEditorRefusal } from "./pet-editor-refusal.js";

// Tools > Editor (port addition): the numbers of an LNZ definition with their byte positions, for guided edits that
// change one number and keep every other byte. The runtime's own LNZ readers (native-lnz-*.js) build the original's
// records instead and keep no positions. [Color Info Override] codes 0, 255, 8 and 9 stand for palette entries 244,
// 245, 248 and 7 (overrideColorIndex). Its refusals are the catalog's (pet-editor-refusal.js).
const overrideColors = new Map([[0, 244], [255, 245], [8, 248], [9, 7]]);

export function overrideColorIndex(value) {
  return overrideColors.get(value) ?? value;
}

export function lnzNumberTokens(line, section) {
  if (section !== "paint ballz" || !/[\d.][eE]/.test(line)) {
    const prefix = line.match(/^[\s,\d.+-]+/)?.[0] ?? "";
    return prefix.matchAll(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g);
  }
  // Native saves can write e.g. 1e-005 for a normal. Only the three direction
  // fields use the double scanner, which fails at 28 bytes (native-lnz-float-stream.js).
  const row = line.split("//", 1)[0], tokens = [];
  if (/^\s*,|,\s*,/.test(row)) return [];
  for (const token of row.matchAll(/[^\s,]+/g)) {
    const text = token[0];
    if (tokens.length >= 2 && tokens.length < 5) {
      if (text.length >= 28 || !/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(text) ||
          !Number.isFinite(Number(text))) return [];
    } else if (tokens.length >= 12 || !/^[-+]?\d+$/.test(text)) return [];
    tokens.push(token);
  }
  return tokens;
}

export function inspectLnzFields(bytes, { allowVariations = false, loose = false } = {}) {
  if (!(bytes instanceof Uint8Array) || bytes.length > 262144) {
    throw new PetEditorRefusal("fields.size");
  }
  const text = decodeLnzText(bytes), sections = new Map(), conditionalSections = new Set();
  let section = null, sectionName = null, inVariation = false, hasVariations = false;
  for (const match of text.matchAll(/(?:^|\r\n|\r|\n)([^\r\n]*)/g)) {
    const raw = match[1], lineStart = match.index + match[0].length - raw.length;
    if (!/[^ \t]/.test(raw)) {
      if (loose) { section = null; sectionName = null; }
      continue;
    }
    const content = raw.split(loose ? /;|\/\// : ";")[0];
    if (!content.trim()) continue;
    if (content.trimStart().startsWith("#")) {
      if (!allowVariations && !loose) throw new PetEditorRefusal("fields.variations");
      hasVariations = true;
      if (sectionName) conditionalSections.add(sectionName);
      inVariation = content.trim() !== "##";
      continue;
    }
    const heading = content.trim().match(/^\[([^\]]+)\]/);
    if (heading) {
      inVariation = false;
      const name = (loose ? heading[1] : heading[1].trim()).toLowerCase();
      sectionName = name;
      if (sections.has(name)) {
        if (!loose) throw new PetEditorRefusal("fields.repeated", { section: heading[1] });
        section = null;
        continue;
      }
      section = [];
      sections.set(name, section);
    } else if (section && !inVariation) {
      const tokens = Array.from(lnzNumberTokens(content, sectionName), token => ({
        start: lineStart + token.index, end: lineStart + token.index + token[0].length,
        value: Number(token[0]), text: token[0],
      }));
      section.push({ text: content.trim(), tokens, start: lineStart, end: lineStart + raw.length,
        sourceText: raw });
    }
  }
  function token(name, row, column) {
    const value = sections.get(name)?.[row]?.tokens[column];
    if (!value || !Number.isFinite(value.value)) throw new PetEditorRefusal("fields.value", { section: name, row: row + 1, column: column + 1 });
    return value;
  }
  const base = sections.get("ballz info") ?? [], added = sections.get("add ball") ?? [];
  const balls = !base.length ? [] : [...base.map((row, index) => ({
    id: index, section: "ballz info", row: index, color: 0, outline: 1, size: 5, texture: 7,
  })), ...added.map((row, index) => ({
    id: base.length + index, section: "add ball", row: index, color: 4, outline: 5, size: 10, texture: 13,
  }))];
  function overrideToken(id, field) {
    const name = field === "size" ? "ball size override" : "color info override";
    if (!["color", "size", "texture"].includes(field)) return undefined;
    const column = field === "texture" ? 3 : 1;
    const overrides = sections.get(name) ?? [];
    const row = overrides.findLastIndex(item => item.tokens[0]?.value === id &&
      (field !== "texture" || item.tokens[column]?.value >= -1));
    return row >= 0 ? token(name, row, column) : undefined;
  }
  function findBallToken(id, field) {
    if (!Number.isInteger(id) || id < 0 || !["color", "outline", "size", "texture"].includes(field)) {
      throw new PetEditorRefusal("fields.partField");
    }
    const override = overrideToken(id, field);
    if (override) return override;
    const ball = balls[id];
    return ball ? sections.get(ball.section)?.[ball.row]?.tokens[ball[field]] : undefined;
  }
  function ballToken(id, field) {
    const value = findBallToken(id, field);
    if (!value || !Number.isFinite(value.value)) throw new PetEditorRefusal("fields.inherited");
    return value;
  }
  return { text, sections, balls, token, ballToken, findBallToken, overrideToken, hasVariations, conditionalSections };
}

export function lnzRecordAt(fields, normalizedOffset) {
  if (!Number.isSafeInteger(normalizedOffset) || normalizedOffset < 0) throw new PetEditorRefusal("fields.position");
  let position = 0, normalized = 0;
  while (position < fields.text.length && normalized < normalizedOffset) {
    if (fields.text[position] === "\r" && fields.text[position + 1] === "\n") position++;
    position++; normalized++;
  }
  for (const [section, rows] of fields.sections) {
    const index = rows.findIndex(row => position >= row.start && position <= row.end);
    if (index >= 0) return { section, index, row: rows[index] };
  }
  throw new PetEditorRefusal("fields.record");
}

export function changeLnzNumber(bytes, token, value) {
  return changeLnzNumbers(bytes, [{ token, value }]);
}

export function changeLnzNumbers(bytes, changes) {
  const text = decodeLnzText(bytes);
  if (!Array.isArray(changes) || changes.length > 4096) throw new PetEditorRefusal("fields.batch");
  const ordered = changes.map(change => {
    const { token, value } = change ?? {};
    if (!token || !Number.isSafeInteger(token.start) || !Number.isSafeInteger(token.end) ||
        token.start < 0 || token.end <= token.start || token.end > bytes.length ||
        !Number.isSafeInteger(value) || value < -2147483648 || value > 2147483647) {
      throw new PetEditorRefusal("fields.change");
    }
    if (text.slice(token.start, token.end) !== token.text) throw new PetEditorRefusal("fields.stale");
    if (!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(token.text)) throw new PetEditorRefusal("fields.numeric");
    return { token, value };
  }).sort((a, b) => a.token.start - b.token.start);
  const chunks = [];
  let position = 0;
  for (const { token, value } of ordered) {
    if (token.start < position) throw new PetEditorRefusal("fields.overlap");
    chunks.push(text.slice(position, token.start), Number(token.text) === value ? token.text : String(value));
    position = token.end;
  }
  chunks.push(text.slice(position));
  return encodeLnzText(chunks.join(""));
}
