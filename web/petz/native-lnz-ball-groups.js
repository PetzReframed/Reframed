import { NATIVE_HEAD_FLAGS } from "./native-base-ball-sizes.js";

// 46e720..46e81d, including48afb0,46e820 and48b180. These are body
// categories (field74), not the fifteen palette groups at fieldf7d4.
// Source tables5aab44/5aad5c contain67 eight-byte records, category at+0.
// field15110 uses14 signed DWORDs per added definition: parent at0,
// body category at10 (NOT morph group11). Line records at37d4 and adjacency
// records at87d4 each occupy10 DWORDs. Adjacency stores a signed count,
// followed by packed BYTE line indices, read in reverse in little-endian order.
// Whisker triples at10014 end at equal endpoints or16 records.
// Reads/writes are checked when reached; no preflight, rollback or allocation.
const cat = Object.freeze([
  3, 2, 1, 1, 15, 15, 1, 15, 12, 12, 11, 11, 10, 9, 8, 8, 5, 5, 5, 4, 4, 4, 5, 4,
  8, 3, 2, 8, 8, 15, 15, 15, 3, 2, 7, 6, 8, 15, 10, 9, 15, 7, 6, 13, 13, 13, 13, 13,
  13, 7, 7, 7, 6, 6, 6, 16, 16, 14, 14, 14, 14, 14, 14, 10, 9, 0, 0,
]);
const dog = Object.freeze([
  3, 18, 18, 18, 12, 12, 12, 10, 8, 5, 5, 5, 7, 5, 8, 15, 3, 15, 10, 3, 7, 7, 7, 10,
  2, 17, 17, 17, 11, 11, 11, 9, 8, 4, 4, 4, 6, 4, 8, 15, 2, 15, 9, 2, 6, 6, 6, 9,
  1, 1, 1, 15, 8, 15, 8, 15, 15, 13, 13, 13, 13, 13, 13, 16, 16, 0, 0,
]);
// The same tables by species, for readers outside a live LnZ (the pet editor's preview, editor/preview-model.js).
export const NATIVE_BASE_BODY_AREAS = Object.freeze({ cat, dog, horse: cat });
const fail = name => { throw new Error(`Native LnZ ball groups require ${name}.`); };
const record = value => {
  if (!value || typeof value !== "object" || Array.isArray(value) || ArrayBuffer.isView(value)) fail("live LnZ record");
  return value;
};
const signed = value => {
  if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) fail("signed DWORD");
  return value;
};
const slot = (values, index, name, Type = Int32Array) => {
  if (!(values instanceof Type) || !Number.isInteger(index) || index < 0 || index >= values.length) {
    fail(`allocated ${name}[${index}]`);
  }
  return values;
};
const read = (values, index, name) => slot(values, index, name)[index];
const write = (values, index, value, name) => { slot(values, index, name)[index] = value; };
const key = offset => `field${offset.toString(16)}`;
const total = lnz => (signed(lnz.field8) + signed(lnz.fieldc)) | 0;

export function countNativeLnzBodyAreas(lnz) {
  record(lnz);
  for (let category = 0; category < 21; category++) lnz[key(0x1c + category * 4)] = 0;
  for (let ball = 0; ball < total(lnz); ball++) {
    const category = read(lnz.field74, ball, "body categories");
    if (category < 0 || category >= 21) fail("body category within the21 counters");
    const field = key(0x1c + category * 4);
    lnz[field] = (signed(lnz[field]) + 1) | 0;
  }
  let head = 0;
  for (let category = 20; category >= 0; category--) {
    if (NATIVE_HEAD_FLAGS[category]) head = (head + signed(lnz[key(0x1c + category * 4)])) | 0;
  }
  lnz.field70 = head;
}

export function updateNativeLnzBallGroups(lnz) {
  record(lnz);
  const species = signed(lnz.field18), initial = species === 1 || species === 3 ? cat : species === 2 ? dog : null;
  if (initial !== null) {
    for (let i = 0; i < initial.length; i++) write(lnz.field74, i, initial[i], "body categories");
  }
  for (let added = 0; added < signed(lnz.fieldc); added++) {
    const offset = added * 14;
    let category = read(lnz.field15110, offset + 10, "added definitions");
    if (category === 0) {
      const parent = read(lnz.field15110, offset, "added definitions");
      category = read(lnz.field74, parent, "body categories");
    }
    const ball = (signed(lnz.field8) + added) | 0;
    if (slot(lnz.field35cc, ball, "omissions", Uint8Array)[ball] !== 0) category = 0;
    write(lnz.field74, ball, category, "body categories");
    write(lnz.field15110, offset + 10, category, "added definitions");
  }
  for (let added = 0; added < signed(lnz.fieldc); added++) {
    const ball = (signed(lnz.field8) + added) | 0;
    let category = read(lnz.field74, ball, "body categories");
    if (category !== 8) continue;
    const last = (read(lnz.field87d4, ball * 10, "adjacency") - 1) | 0;
    for (let entry = last; entry >= 0; entry--) {
      const byte = ball * 40 + 4 + entry;
      const word = read(lnz.field87d4, Math.floor(byte / 4), "adjacency");
      const line = (word >>> ((byte % 4) * 8)) & 255;
      const first = read(lnz.field37d4, line * 10, "line definitions");
      const other = first === ball ? read(lnz.field37d4, line * 10 + 1, "line definitions") : first;
      const candidate = read(lnz.field74, other, "body categories");
      if (candidate !== 8 && candidate !== 1) category = candidate;
    }
    write(lnz.field74, ball, category, "body categories");
    write(lnz.field15110, added * 14 + 10, category, "added definitions");
  }
  for (let whisker = 0; whisker < 16; whisker++) {
    const second = read(lnz.field10014, whisker * 3 + 1, "whiskers");
    const first = read(lnz.field10014, whisker * 3, "whiskers");
    if (first === second) break;
    write(lnz.field74, second, 14, "body categories");
    const destination = read(lnz.field10014, whisker * 3 + 1, "whiskers"), base = signed(lnz.field8);
    if (destination >= base) {
      const category = read(lnz.field74, destination, "body categories");
      write(lnz.field15110, ((destination - base) | 0) * 14 + 10, category, "added definitions");
    }
  }
  countNativeLnzBodyAreas(lnz);
}
