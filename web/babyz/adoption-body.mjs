// Fixed part of a new PetzInfo stream, including both markers up to the first Linez cache.
// The caller supplies the adoption time and low 32 bits of the performance counter independently
// of the care record's last save time (CreateBaby, 0x6101a3 and SaveAnAdoptedPet, 0x5ff692).
import {adoptionFields, validAge, validDevelopment} from "./care-fields.mjs";

const marker = new TextEncoder().encode("pfmagic1\0");

export function adoptionBody({baby, development}, seed, rand15, {adoptedTime, counter}) {
  const {brains, lastMealTime, savedTime} = adoptionFields(baby.care);
  if (!validDevelopment(development) || !validAge(development.age)) {
    throw new Error("The adoption needs valid development and age records.");
  }
  if (!Number.isInteger(seed) || seed <= 0 || seed > 0xffffffff ||
      !Number.isInteger(counter) || counter < 0 || counter > 0xffffffff ||
      !Number.isInteger(adoptedTime) || adoptedTime < 0 || adoptedTime > 0x7fffffff) {
    throw new Error("The adoption needs a resolved appearance seed, counter and adoption time.");
  }
  const {playedAt} = baby;
  if (playedAt !== undefined && (!Number.isInteger(playedAt) || playedAt < 0 || playedAt > 0x7fffffff)) {
    throw new Error("Invalid play time.");
  }
  function rand2(low, high) {
    const value = rand15();
    if (!Number.isInteger(value) || value < 0 || value > 32767) throw new Error("Expected a 15-bit random draw.");
    return low + (value >> 2) % (high - low + 1);
  }

  const bytes = new Uint8Array(0x1b04 - 0x435), view = new DataView(bytes.buffer);
  bytes.set(marker);
  // InitNewBabySprite clears the constructor's flag at +4 (0x58f21f).
  let at = marker.length + 1;
  function integers(...values) {
    for (const value of values) {
      view.setUint32(at, value, true);
      at += 4;
    }
  }

  // InitNewBabySprite (0x58efed–0x58f0fd). StreamOut omits +0x28 and the padding after +0x34.
  integers(development.minutes, development.days, rand2(1, 3), 10, 10, 1, 10, rand2(30, 50), 101, rand2(80, 100));
  at++; // +0x34
  // GotPlayedWith dates +0x38 and +0x4c together (0x560d33 and 0x560d56).
  integers(playedAt ?? adoptedTime, adoptedTime, lastMealTime, adoptedTime, 0, playedAt ?? 0, savedTime, seed);
  at += 0x960; // PetzInfoPOD clears the block at +0x58 (0x5fb8f7).
  integers(...brains, 0, development.age, counter);

  // No colour overrides. LoadChangedColors restores the Linez colours then skips these arrays
  // when the first flag is clear (0x489a30–0x489a4e). StreamOut still writes all three arrays.
  at += 6;
  integers(645);
  at += 645;
  integers(15);
  at += 15 * 4;
  integers(645);
  at += 645 * 4;
  at += 4; // SaveAPet clears the thumbnail pointer (0x5fd90e).
  bytes.set(marker, at);
  return bytes;
}
