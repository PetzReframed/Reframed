import { decodeLnzText, encodeLnzText } from "./lnz-text.js";

// Tools > Editor (port addition): the numbers of an LNZ definition with their byte positions, for guided edits that
// change one number and keep every other byte. The runtime's own LNZ readers (native-lnz-*.js) build the original's
// records instead and keep no positions. [Color Info Override] codes 0, 255, 8 and 9 stand for palette entries 244,
// 245, 248 and 7 (overrideColorIndex).
const overrideColors = new Map([[0, 244], [255, 245], [8, 248], [9, 7]]);

export function overrideColorIndex(value) {
  return overrideColors.get(value) ?? value;
}

export function inspectLnzFields(bytes, { allowVariations = false } = {}) {
  if (!(bytes instanceof Uint8Array) || bytes.length > 262144) {
    throw new Error("Visual editing supports definitions up to 262144 bytes; larger resources remain available in Advanced.");
  }
  const text = decodeLnzText(bytes), sections = new Map(), conditionalSections = new Set();
  let section = null, sectionName = null, inVariation = false, hasVariations = false;
  for (const match of text.matchAll(/[^\r\n]+/g)) {
    const content = match[0].split(";")[0];
    if (!content.trim()) continue;
    if (content.trimStart().startsWith("#")) {
      if (!allowVariations) throw new Error("This definition contains random variation blocks. Visual editing needs a resolved definition; the advanced byte editor remains available.");
      hasVariations = true;
      if (sectionName) conditionalSections.add(sectionName);
      inVariation = content.trim() !== "##";
      continue;
    }
    const heading = content.trim().match(/^\[([^\]]+)\]/);
    if (heading) {
      inVariation = false;
      const name = heading[1].trim().toLowerCase();
      sectionName = name;
      if (sections.has(name)) throw new Error(`Repeated [${heading[1]}] sections are not supported by visual editing.`);
      section = [];
      sections.set(name, section);
    } else if (section && !inVariation) {
      const prefix = content.match(/^[\s,\d.+-]+/)?.[0] ?? "";
      const tokens = Array.from(prefix.matchAll(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g), token => ({
        start: match.index + token.index, end: match.index + token.index + token[0].length,
        value: Number(token[0]), text: token[0],
      }));
      section.push({ text: content.trim(), tokens, start: match.index, end: match.index + match[0].length,
        sourceText: match[0] });
    }
  }
  function token(name, row, column) {
    const value = sections.get(name)?.[row]?.tokens[column];
    if (!value || !Number.isFinite(value.value)) throw new Error(`No supported value at [${name}], row ${row + 1}, column ${column + 1}.`);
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
      throw new Error("Unsupported body-part field.");
    }
    const override = overrideToken(id, field);
    if (override) return override;
    const ball = balls[id];
    return ball ? sections.get(ball.section)?.[ball.row]?.tokens[ball[field]] : undefined;
  }
  function ballToken(id, field) {
    const value = findBallToken(id, field);
    if (!value || !Number.isFinite(value.value)) throw new Error("This body-part field is inherited or unavailable in the selected definition.");
    return value;
  }
  return { text, sections, balls, token, ballToken, findBallToken, overrideToken, hasVariations, conditionalSections };
}

export function lnzRecordAt(fields, normalizedOffset) {
  if (!Number.isSafeInteger(normalizedOffset) || normalizedOffset < 0) throw new Error("Invalid source position.");
  let position = 0, normalized = 0;
  while (position < fields.text.length && normalized < normalizedOffset) {
    if (fields.text[position] === "\r" && fields.text[position + 1] === "\n") position++;
    position++; normalized++;
  }
  for (const [section, rows] of fields.sections) {
    const index = rows.findIndex(row => position >= row.start && position <= row.end);
    if (index >= 0) return { section, index, row: rows[index] };
  }
  throw new Error("Choose a supported common numeric record, not a heading, comment or random branch.");
}

export function changeLnzNumber(bytes, token, value) {
  return changeLnzNumbers(bytes, [{ token, value }]);
}

export function changeLnzNumbers(bytes, changes) {
  const text = decodeLnzText(bytes);
  if (!Array.isArray(changes) || changes.length > 4096) throw new Error("A guided batch supports up to 4096 field changes.");
  const ordered = changes.map(change => {
    const { token, value } = change ?? {};
    if (!token || !Number.isSafeInteger(token.start) || !Number.isSafeInteger(token.end) ||
        token.start < 0 || token.end <= token.start || token.end > bytes.length ||
        !Number.isSafeInteger(value) || value < -2147483648 || value > 2147483647) {
      throw new Error("A guided field change requires a valid token and a signed 32-bit integer.");
    }
    if (text.slice(token.start, token.end) !== token.text) throw new Error("The selected field is stale; select it again.");
    if (!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(token.text)) throw new Error("The selected field is not a numeric token.");
    return { token, value };
  }).sort((a, b) => a.token.start - b.token.start);
  const chunks = [];
  let position = 0;
  for (const { token, value } of ordered) {
    if (token.start < position) throw new Error("Guided field changes overlap or repeat a token.");
    chunks.push(text.slice(position, token.start), Number(token.text) === value ? token.text : String(value));
    position = token.end;
  }
  chunks.push(text.slice(position));
  return encodeLnzText(chunks.join(""));
}
