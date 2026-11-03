// Pig and bunny sound rows (port addition, owner-approved 2026-11-03; only with the
// pigs and bunnies switch on, native-pigs-bunnies.js). XSoundPlay 48c040 plays a row
// of the pet's own sound list (Pig.dog PGSND, Bunny.cat BNSND).
// - Young rows: the newborn and infant rows and the puppy (543..721) and kitten
//   (483..608) bands point at sharedsnd\puppy, \kitten, \high and \med recordings.
//   For a pig or bunny each plays the closest adult row of its own list instead,
//   pitched up by NATIVE_PIG_BUNNY_YOUNG_PITCH.
// - Pig adult rows that name dog voices (sharedsnd\low bd_/gd_/ad recordings) play
//   the closest Pig.dog recording at its own pitch. Bunny.cat ships no recordings,
//   so its adult rows (shared cat sounds) are unchanged.
// Rows the original leaves silent (never-shipped names) are not in these tables.
// Each rule is [first row, last row, target rows]; source row k plays target k mod n.
export const NATIVE_PIG_BUNNY_YOUNG_PITCH = 1.3;
const span = (first, last) => Array.from({length: last - first + 1}, (_, i) => first + i);
const PIG = {
  burp: span(113, 117), oink: [...span(467, 472), 488, 489], sneeze: span(382, 384),
  angry: span(447, 451), happy: [...span(455, 460), ...span(479, 482)], sniff: span(386, 391),
  whimper: span(417, 422), lap: span(282, 287), ouch: span(503, 506), squeal: span(423, 427),
  hiccup: [...span(253, 257), 487], struggle: span(400, 404), play: [...span(429, 438), ...span(473, 478)],
  hello: [...span(461, 466), ...span(483, 486)], picked: span(521, 526), lick: span(290, 294),
};
const BUNNY = {
  coo: span(146, 161), whimper: span(358, 362), lap: span(227, 233), burp: span(116, 118),
  chomp: span(134, 139), hiccup: span(193, 195), grunt: span(465, 466),
};
const PIG_ADULT = [
  [106, 107, 'burp'], [108, 109, 'oink'], [198, 203, 'sneeze'], [208, 208, 'angry'], [210, 213, 'oink'],
  [229, 231, 'angry'], [233, 234, 'angry'], [237, 240, 'angry'], [243, 246, 'angry'], [247, 251, 'oink'],
  [341, 344, 'happy'], [347, 350, 'sniff'], [366, 369, 'oink'], [370, 373, 'whimper'], [378, 381, 'lap'],
  [392, 395, 'sniff'], [396, 399, 'oink'], [439, 440, 'oink'], [443, 444, 'ouch'],
];
const PIG_YOUNG = [
  [258, 266, 'squeal'], [295, 301, 'squeal'], [310, 319, 'whimper'], [322, 329, 'oink'], [330, 340, 'lap'],
  [543, 543, 'burp'], [545, 545, 'oink'], [547, 548, 'burp'], [549, 551, 'sneeze'], [552, 552, 'angry'],
  [554, 557, 'oink'], [559, 563, 'squeal'], [564, 565, 'angry'], [568, 570, 'angry'], [578, 580, 'angry'],
  [582, 587, 'oink'], [588, 590, 'hiccup'], [591, 593, 'happy'], [597, 599, 'happy'], [605, 608, 'whimper'],
  [609, 609, 'lap'], [610, 612, 'lick'], [613, 616, 'sneeze'], [617, 621, 'sniff'], [623, 624, 'sniff'],
  [627, 629, 'oink'], [631, 636, 'struggle'], [637, 645, 'whimper'], [649, 651, 'oink'], [653, 656, 'ouch'],
  [657, 660, 'angry'], [663, 664, 'play'], [665, 669, 'happy'], [671, 676, 'hello'], [677, 677, 'oink'],
  [678, 679, 'play'], [683, 688, 'play'], [689, 692, 'sniff'], [693, 695, 'squeal'], [697, 698, 'squeal'],
  [701, 702, 'squeal'], [711, 715, 'picked'], [717, 721, 'happy'],
];
const BUNNY_YOUNG = [
  [203, 213, 'coo'], [240, 266, 'whimper'], [267, 273, 'coo'], [275, 285, 'lap'], [483, 485, 'burp'],
  [486, 493, 'chomp'], [495, 497, 'hiccup'], [498, 501, 'lap'], [535, 538, 'grunt'], [601, 608, 'grunt'],
];
function table(rules, targets, pitch, into = new Map()) {
  for (const [first, last, name] of rules) {
    const to = targets[name];
    for (let row = first; row <= last; row++) into.set(row, {row: to[(row - first) % to.length], pitch});
  }
  return into;
}
export const NATIVE_PIG_BUNNY_SOUND_ROWS = Object.freeze({
  'Pig.dog': table(PIG_YOUNG, PIG, NATIVE_PIG_BUNNY_YOUNG_PITCH, table(PIG_ADULT, PIG, 1)),
  'Bunny.cat': table(BUNNY_YOUNG, BUNNY, NATIVE_PIG_BUNNY_YOUNG_PITCH),
});
// The row and pitch a pig's or bunny's sound plays, or null (every other pet, or the switch off).
export function nativePigBunnySoundRow(breed, row) {
  return breed === null ? null : NATIVE_PIG_BUNNY_SOUND_ROWS[breed]?.get(row) ?? null;
}
