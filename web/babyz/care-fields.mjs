// The care fields that eating changes in a Babyz save, read and written as tools/babyz/care_fields.py does
// (babyz/feeding.md#care-fields-in-the-save). PetzInfoPOD::StreamOut (Babyz.exe VA 0x603b72) writes the 9-byte marker
// pfmagic1 at the body's start, file offset 0x435, then 20 packed fields in 74 bytes, a 0x960-byte block and nine
// XBrain values of four bytes each (XBrain::StreamOut, 0x493426). The offsets below follow from that field table.
import {babySaveHeaderSum, readBabySaveParts} from "./save-copy.mjs";

const BODY = 0x435;
const LAST_MEAL_TIME = 0x470; // POD field 0x40: BabySprite::BabyJustAteSomething stores time() (0x5a1abd).
const SAVED_TIME = 0x480; // POD field 0x50: BabySprite::SavePetzInfo stores time() (0x59119f).
const BRAINS = 0xde8;
const BRAIN_COUNT = 9;
// Energy, fullness and fatness, which locomotion and a meal change, and values 3 to 6, which the illness changes
// (babyz/illness.md); value 7 and the age (value 8) are read only.
const WRITABLE_BRAINS = {energy: 0, fullness: 1, fatness: 2, sickness: 3, medicine: 4, illness: 5, chickenPox: 6};

// A prepared page has the appearance and script of one save. Accept a downloaded copy only if the
// care writer can reproduce it from that save, including both checksums and every portrait byte.
export function checkBabyCopy(original, copy) {
  const before = readCareFields(original), after = readCareFields(copy);
  const fields = {};
  for (const [name, i] of Object.entries(WRITABLE_BRAINS)) {
    if (after.brains[i] !== before.brains[i]) fields[name] = after.brains[i];
  }
  for (const name of ["lastMealTime", "savedTime"]) {
    if (after[name] !== before[name]) fields[name] = after[name];
  }
  const expected = editCareFields(original, fields);
  if (expected.length !== copy.length || expected.some((byte, i) => copy[i] !== byte)) {
    throw new Error("This file belongs to a different baby or has other edits. Choose a copy downloaded from this page.");
  }
}

function checkedBody(bytes) {
  const {bodyEnd} = readBabySaveParts(bytes);
  if (bodyEnd < BRAINS + 4 * BRAIN_COUNT) throw new Error("The Babyz body ends before its brain values.");
  return bodyEnd;
}

export function readCareFields(bytes) {
  checkedBody(bytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const brains = Array.from({length: BRAIN_COUNT}, (_, index) => view.getInt32(BRAINS + 4 * index, true));
  return {energy: brains[0], fullness: brains[1], fatness: brains[2], age: brains[8], brains,
    lastMealTime: view.getInt32(LAST_MEAL_TIME, true), savedTime: view.getInt32(SAVED_TIME, true)};
}

function checkChanges(changes) {
  for (const [name, value] of Object.entries(changes)) {
    if (value === undefined) continue;
    if (name === "lastMealTime" || name === "savedTime") {
      if (!Number.isInteger(value) || value < 0 || value > 0x7fffffff) {
        throw new Error(`The ${name === "savedTime" ? "save time" : "last meal time"} must be a whole number of seconds from 0 to 2147483647.`);
      }
    } else if (Object.hasOwn(WRITABLE_BRAINS, name)) {
      // XBrain::SetVal keeps 0-100 (0x492f8a-0x492f9d); the stream reader copies any value unchecked.
      if (!Number.isInteger(value) || value < 0 || value > 100) {
        throw new Error(`The ${name} must be a whole number from 0 to 100.`);
      }
    } else {
      throw new Error(`The ${name} is not a care field of the save.`);
    }
  }
}

// Code adoptions keep the same editable values without manufacturing a .baby body or portraits.
export function adoptionFields(care) {
  if (!care || !["savedTime", "lastMealTime", ...Object.keys(WRITABLE_BRAINS)].every(key => Number.isInteger(care[key]))) {
    throw new Error("The adoption has incomplete care fields.");
  }
  checkChanges(care);
  const brains = [];
  for (const [name, index] of Object.entries(WRITABLE_BRAINS)) brains[index] = care[name];
  return {...care, brains};
}

// A copy with the given fields ({energy, fullness, fatness, sickness, medicine, illness, chickenPox, lastMealTime,
// savedTime}, each optional) and both checksums updated; every other byte is kept.
export function editCareFields(bytes, changes) {
  const bodyEnd = checkedBody(bytes);
  const copy = new Uint8Array(bytes);
  const view = new DataView(copy.buffer);
  checkChanges(changes);
  for (const [name, value] of Object.entries(changes)) {
    if (value === undefined) continue;
    const at = name === "savedTime" ? SAVED_TIME : name === "lastMealTime" ? LAST_MEAL_TIME : BRAINS + 4 * WRITABLE_BRAINS[name];
    view.setInt32(at, value, true);
  }
  let sum = 0;
  for (let at = BODY; at < bodyEnd; at++) sum += copy[at];
  view.setUint16(0x31e, sum & 0xffff, true);
  view.setUint16(0x31c, babySaveHeaderSum(copy), true);
  // A pfmagic2 inside the body could now meet the new checksum first and cut the body short.
  if (readBabySaveParts(copy).bodyEnd !== bodyEnd) throw new Error("The edited Babyz body no longer frames its portraits.");
  return copy;
}
