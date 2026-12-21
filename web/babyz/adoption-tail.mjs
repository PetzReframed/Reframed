// AssociationMatrix through the end of a solo adoption's PetzInfo. The caller adds pfmagic2.
const comments = new TextEncoder().encode("pfmagic3\0");
const validId = uuid => uuid instanceof Uint8Array && uuid.length === 16 && uuid.some(Boolean);
const validTime = time => Number.isInteger(time) && time >= 0 && time <= 0x7fffffff;

// Toy classes are signed shorts. Keep the house's neutral introductions separate from saved scores.
export function validFamiliarToys(values) {
  return Array.isArray(values) && values.length <= 512 && [...values].every(id =>
    Number.isInteger(id) && id !== 0 && id >= -32768 && id <= 32767) && new Set(values).size === values.length;
}

// Only this exact shape is expandable. Older keys retain their own timestamps.
export function neutralToyMatrix(uuid, familiar, times) {
  if (!validId(uuid) || !validFamiliarToys(familiar) || familiar.includes(100) ||
      !Array.isArray(times) || times.length !== familiar.length + 2 || ![...times].every(validTime)) return null;
  // InitBabySprite learns self, then cursor (0x584d09, 0x584eb4). The third call
  // requires a shelf in the current area. A standalone adoption has no active area.
  const classes = [-1, 100, ...familiar];
  const count = classes.length;
  // Five counts and one goal key. Each sprite adds its 26-byte key, one goal
  // index, one neutral strength and one timestamp.
  const bytes = new Uint8Array(5 * 4 + 6 + count * (26 + 3 * 4));
  const view = new DataView(bytes.buffer);
  let at = 0;
  function integers(...values) {
    for (const value of values) {
      view.setInt32(at, value, true);
      at += 4;
    }
  }
  function short(value) {
    view.setInt16(at, value, true);
    at += 2;
  }

  integers(count);
  for (const [index, kind] of classes.entries()) {
    integers(1, index);
    // The baby's class is separate from the session ID. Only its key has a UUID.
    if (index === 0) bytes.set(uuid, at);
    at += 16;
    short(kind);
  }
  // LearnAboutSprite (0x5b56bb) records introductions under one goal at strength zero.
  integers(1, count);
  for (let index = 0; index < count; index++) integers(index);
  short(20000);
  integers(count);
  at += count * 4;
  integers(count, ...times);
  integers(0); // One2OneDescriptor count.
  return bytes;
}

export function adoptionTail(uuid, rand15, adoptedTime, familiar = []) {
  if (!validId(uuid)) throw new Error("The adoption needs a nonzero 16-byte identifier.");
  if (!validTime(adoptedTime)) throw new Error("The adoption needs a valid adoption time.");
  if (!validFamiliarToys(familiar)) throw new Error("Invalid familiar toy classes.");
  const draw = rand15();
  if (!Number.isInteger(draw) || draw < 0 || draw > 32767) throw new Error("Expected a 15-bit random draw.");

  const toys = familiar.filter(id => id !== 100);
  const matrix = neutralToyMatrix(uuid, toys, Array(toys.length + 2).fill(adoptedTime));
  const end = matrix.length + comments.length;
  const bytes = new Uint8Array(end + 5 * 4 + 1 + 13 + 3 * 4);
  bytes.set(matrix);
  bytes.set(comments, matrix.length);
  const view = new DataView(bytes.buffer, end);
  // +0x95424, empty shell and comment texts, CommentInfo time, no further comments or dependent.
  view.setInt32(12, adoptedTime, true);
  // InitNewBabySprite calls rand2(100000, 999999). The 15-bit draw shifted by two
  // always fits inside the interval, so the remainder operation has no effect.
  view.setInt32(21, 100000 + (draw >> 2), true);
  view.setInt32(25, adoptedTime, true);
  view.setInt32(29, adoptedTime, true);
  // +0x953fc and the last three counts stay zero.
  return bytes;
}
