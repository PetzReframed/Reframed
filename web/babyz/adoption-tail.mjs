// AssociationMatrix through the end of a solo newborn's PetzInfo. The caller adds pfmagic2.
const comments = new TextEncoder().encode("pfmagic3\0");

export function adoptionTail(uuid, rand15, adoptedTime) {
  if (!(uuid instanceof Uint8Array) || uuid.length !== 16 || !uuid.some(Boolean)) {
    throw new Error("The adoption needs a nonzero 16-byte identifier.");
  }
  if (!Number.isInteger(adoptedTime) || adoptedTime < 0 || adoptedTime > 0x7fffffff) {
    throw new Error("The adoption needs a valid adoption time.");
  }
  const draw = rand15();
  if (!Number.isInteger(draw) || draw < 0 || draw > 32767) throw new Error("Expected a 15-bit random draw.");

  const matrixSize = 4 + 2 * 26 + 4 + 14 + 2 * 12 + 4;
  const bytes = new Uint8Array(matrixSize + comments.length + 5 * 4 + 1 + 13 + 3 * 4);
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

  // InitBabySprite learns self, then cursor (0x584d09, 0x584eb4). The third call
  // requires a shelf in the current area. A standalone adoption has no active area.
  integers(2);
  integers(1, 0);
  bytes.set(uuid, at);
  at += 16;
  short(-1); // AlpoSprite's class at +0x3e0c, separate from the session ID at +0x3e10.
  integers(1, 1);
  at += 16; // The cursor uses only its class.
  short(100);
  integers(1, 2, 0, 1);
  short(20000); // LearnAboutSprite creates both associations with this goal and zero strength.
  integers(2, 0, 0);
  integers(2, adoptedTime, adoptedTime);
  integers(0); // One2OneDescriptor count.

  bytes.set(comments, at);
  at += comments.length;
  // +0x95424, empty shell and comment texts, CommentInfo time, no further comments.
  integers(0, 0, 0, adoptedTime, 0);
  at++; // No dependent.
  // InitNewBabySprite calls rand2(100000, 999999). The 15-bit draw shifted by two
  // always fits inside the interval, so the remainder operation has no effect.
  integers(100000 + (draw >> 2), adoptedTime, adoptedTime);
  at++; // +0x953fc
  integers(0, 0, 0); // The last three lists of 24-byte records start empty.
  return bytes;
}
