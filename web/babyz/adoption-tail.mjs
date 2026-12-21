// AssociationMatrix through the end of a solo adoption's PetzInfo. The caller adds pfmagic2.
import {validFamiliarToys} from "./storage.mjs";

const comments = new TextEncoder().encode("pfmagic3\0");

export function adoptionTail(uuid, rand15, adoptedTime, familiar = []) {
  if (!(uuid instanceof Uint8Array) || uuid.length !== 16 || !uuid.some(Boolean)) {
    throw new Error("The adoption needs a nonzero 16-byte identifier.");
  }
  if (!Number.isInteger(adoptedTime) || adoptedTime < 0 || adoptedTime > 0x7fffffff) {
    throw new Error("The adoption needs a valid adoption time.");
  }
  if (!validFamiliarToys(familiar)) throw new Error("Invalid familiar toy classes.");
  const draw = rand15();
  if (!Number.isInteger(draw) || draw < 0 || draw > 32767) throw new Error("Expected a 15-bit random draw.");

  // InitBabySprite learns self, then cursor (0x584d09, 0x584eb4). The third call
  // requires a shelf in the current area. A standalone adoption has no active area.
  const classes = [-1, 100, ...familiar.filter(id => id !== 100)];
  const count = classes.length;
  // Five counts and one goal key. Each sprite adds its 26-byte key, one goal
  // index, one neutral strength and one timestamp.
  const matrixSize = 5 * 4 + 6 + count * (26 + 3 * 4);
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
  integers(count);
  for (let i = 0; i < count; i++) integers(adoptedTime);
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
