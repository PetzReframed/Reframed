import { decodeLnzText, encodeLnzText } from "./lnz-text.js";

export function inspectLnzFields(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length > 262144) {
    throw new Error("Visual editing supports definitions up to 262144 bytes; larger resources remain available in Advanced.");
  }
  const text = decodeLnzText(bytes), sections = new Map();
  let section = null;
  for (const match of text.matchAll(/[^\r\n]+/g)) {
    const content = match[0].split(";")[0];
    if (!content.trim()) continue;
    if (content.trimStart().startsWith("#")) {
      throw new Error("This definition contains random variation blocks. Visual editing needs a resolved definition; the advanced byte editor remains available.");
    }
    const heading = content.trim().match(/^\[([^\]]+)\]$/);
    if (heading) {
      const name = heading[1].trim().toLowerCase();
      if (sections.has(name)) throw new Error(`Repeated [${heading[1]}] sections are not supported by visual editing.`);
      section = [];
      sections.set(name, section);
    } else if (section) {
      const prefix = content.match(/^[\s,\d.+-]+/)?.[0] ?? "";
      const tokens = Array.from(prefix.matchAll(/[-+]?(?:\d+(?:\.\d*)?|\.\d+)/g), token => ({
        start: match.index + token.index, end: match.index + token.index + token[0].length,
        value: Number(token[0]), text: token[0],
      }));
      section.push({ text: content.trim(), tokens });
    }
  }
  function token(name, row, column) {
    const value = sections.get(name)?.[row]?.tokens[column];
    if (!value || !Number.isFinite(value.value)) throw new Error(`No supported value at [${name}], row ${row + 1}, column ${column + 1}.`);
    return value;
  }
  const base = sections.get("ballz info") ?? [], added = sections.get("add ball") ?? [];
  const balls = [...base.map((row, index) => ({
    id: index, section: "ballz info", row: index, color: 0, outline: 1, size: 5, texture: 7,
  })), ...added.map((row, index) => ({
    id: base.length + index, section: "add ball", row: index, color: 4, outline: 5, size: 10, texture: 13,
  }))];
  function ballToken(id, field) {
    const ball = balls[id];
    if (!ball || !["color", "outline", "size", "texture"].includes(field)) throw new Error("Unsupported body-part field.");
    if (field === "size") {
      const overrides = sections.get("ball size override") ?? [];
      const row = overrides.findLastIndex(item => item.tokens[0]?.value === id);
      if (row >= 0) return token("ball size override", row, 1);
    }
    return token(ball.section, ball.row, ball[field]);
  }
  return { text, sections, balls, token, ballToken };
}

export function changeLnzNumber(bytes, token, value) {
  if (!token || !Number.isSafeInteger(token.start) || !Number.isSafeInteger(token.end) ||
      token.start < 0 || token.end <= token.start || token.end > bytes.length ||
      !Number.isSafeInteger(value) || value < -2147483648 || value > 2147483647) {
    throw new Error("A guided field change requires a valid token and a signed 32-bit integer.");
  }
  const text = decodeLnzText(bytes);
  if (text.slice(token.start, token.end) !== token.text) throw new Error("The selected field is stale; select it again.");
  return encodeLnzText(text.slice(0, token.start) + value + text.slice(token.end));
}
