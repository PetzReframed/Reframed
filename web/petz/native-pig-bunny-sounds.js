// Pig and bunny sound rows (port addition; only with the
// pigs and bunnies switch on, native-pigs-bunnies.js). XSoundPlay 48c040 plays a row
// of the pet's own sound list (Pig.dog PGSND, Bunny.cat BNSND).
// - Young rows: the newborn and infant rows and the puppy (543..721) and kitten
//   (483..608) bands point at sharedsnd\puppy, \kitten, \high and \med recordings.
//   For a pig or bunny each plays the closest adult row of its own list instead,
//   pitched up by NATIVE_PIG_BUNNY_YOUNG_PITCH.
// - Pig adult rows that name dog voices (sharedsnd\low bd_/gd_/ad recordings) play
//   the closest Pig.dog recording at its own pitch.
// - Bunny.cat ships no recordings (nor does Petz 4's). Port addition: real
//   CC0 rabbit recordings (resources/petz/sounds/bunnyz/LICENSE.md, server/petz/native_bunny_sounds.py)
//   travel as pinned port WAV rows of its startup packet (native-texture-resources.js).
//   Its cat-voice rows and its eating, drinking and sneezing rows play the closest one
//   ({file}: the row's own name with that recording's file stem, which XLoad's
//   FindResource 442300 finds in Bunny.cat); adult rows at their own pitch, young rows
//   pitched up. Burp and hiccup have no rabbit recording: the young rows keep playing the
//   adult cat rows pitched up, and the other body sounds (grooming, footsteps, landing,
//   scuffle, hairball, cough, heave, snore, swallow, suckle, claw) stay cat recordings.
// Rows the original leaves silent (never-shipped names) are not in these tables.
// Each rule is [first row, last row, target rows]; source row k plays target k mod n.
export const NATIVE_PIG_BUNNY_YOUNG_PITCH = 1.3;
export const NATIVE_HORSE_YOUNG_PITCH = 1.28;
const span = (first, last) => Array.from({length: last - first + 1}, (_, i) => first + i);
const PIG = {
  burp: span(113, 117), oink: [...span(467, 472), 488, 489], sneeze: span(382, 384),
  angry: span(447, 451), happy: [...span(455, 460), ...span(479, 482)], sniff: span(386, 391),
  whimper: span(417, 422), lap: span(282, 287), ouch: span(503, 506), squeal: span(423, 427),
  hiccup: [...span(253, 257), 487], struggle: span(400, 404), play: [...span(429, 438), ...span(473, 478)],
  hello: [...span(461, 466), ...span(483, 486)], picked: span(521, 526), lick: span(290, 294),
};
const BUNNY = {burp: span(116, 118), hiccup: span(193, 195)};
// Bunny.cat's port recordings: resource name -> [size, SHA-256] (16-bit PCM mono 22,050 Hz).
export const NATIVE_BUNNY_SOUND_FILES = Object.freeze({
  "8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a": ["Catz/Bunny.cat", Object.freeze({
    BN_CHEW01: [18964, "3de5ff6d3b9269877e99e131f4e4f548fd6b04934782631f63d8867ac6f97e4a"],
    BN_CHEW02: [22094, "25723b91a4b80c2bba3e3b617c74989ee842b39a36879eecd29af58feb496399"],
    BN_CHEW03: [19890, "69519ea93500047166b1fc38a5efc553fca3d4343d763d36624b63dd443c8dd6"],
    BN_CHEW04: [28710, "7d7eba1532de13e409d15a7eceb8b481995e100914f53a2af8976fc0c8a34eee"],
    BN_DRINK01: [22094, "19c2773eec8172b0190f90ce96805865dfba1dc6c6e9d248681ca00da14779f7"],
    BN_DRINK02: [11070, "3adce1109538b184016ba49b85c645946f9eb64ed8dbf28bd7708aa5c1cd375c"],
    BN_DRINK03: [11068, "d48d84fc8291ef091a8ee6db29f90f65fb6d538f893b3a84d459f14e5312a36f"],
    BN_DRINK04: [8864, "772511aede8f25d2afeaf7828e0127ef3de5df490de27be601676e91f303346d"],
    BN_GRUNT01: [22976, "5123c3c94e59d401b865223e207b672d151b0abefb23bd09b8a474d2d49b2c1e"],
    BN_GRUNT02: [7980, "52764884100b9b82c3d5c50a89e19604f4cf202b4591710cdee11acbe128d3ae"],
    BN_OINK01: [33120, "e91d97317f53294b4770e1059b0f3d67057cc7463eea2c7e7efa1579e4b295de"],
    BN_OINK02: [17684, "99efedf63e87ffef03dfcb76119f5279c7946afc0d26ea5d27d0a955ae7b52a3"],
    BN_OINK03: [19888, "3a20971922d28ffcc5958bf185bdfe5a61c9acdd3a7f8b614a0bc852d1b6c4c3"],
    BN_OINK04: [22094, "72622f9fc1ddf30112d4fab98fbcec9c6cc53dd0511ee1aedda10f8de18e0650"],
    BN_PURR01: [26504, "5875806f1c186ea6b484ff5b94aeecf1539ec0380afc673304661aa414b255eb"],
    BN_PURR02: [26502, "be16a6a297ff0ffb971001dfc541fd156ef056f682c2eae786fa4e6d019ff6af"],
    BN_PURR03: [24298, "32f646ae37f7b0f48052aa465691c598558bf5795023782788a6cea167b86dff"],
    BN_PURR04: [22094, "d59534926cbd92aee8cdbc0b88e7078cfcf80223060b4dbe80cb91fef46d34fb"],
    BN_SNEEZE01: [17684, "97d3e5ef97d56fe2bd88418e2ade8cab34920b93db44f0838e0507561796e51e"],
    BN_SQUEAK01: [19890, "7bc9313557e129ac8d26f4a20725e21059aa1c95c38c5a3ccafcc2ccb9eb1795"],
    BN_SQUEAK02: [13904, "555bcd0a9d1f6b8ac8968de4e6450e877233a82c1ebd642dd299ef224d0261a9"],
    BN_SQUEAK03: [23584, "024211d080cea76011666497b4bf60c58d766ba9b732df0595e771eaa2589e22"],
    BN_SQUEAK04: [18964, "d2bf14ec7cabdb21974b49e2c79d3959787d6021fa56105f68f5e15e1237c71a"],
    BN_THUMP01: [15004, "e921516f6234b1e29fa4d8f7064898f4b4c14f3fb158494e33959401645b8ced"],
    BN_THUMP02: [18964, "50c7ad58abef13663cebd4823d16db5c895c60e2902c69de553594d5a1f113e4"],
  })],
});
const bn = (name, count) => Array.from({length: count}, (_, i) => `BN_${name}${String(i + 1).padStart(2, '0')}`);
const RABBIT = {
  oink: bn('OINK', 4), squeak: bn('SQUEAK', 4), grunt: bn('GRUNT', 2), purr: bn('PURR', 4),
  sneeze: bn('SNEEZE', 1), thump: bn('THUMP', 2), drink: bn('DRINK', 4), chew: bn('CHEW', 4),
};
// Honking (oink) for cooing and the catnip and coaxing calls, squeaks for whimpers and
// surprise, grunts for growls, sighs and yawns, the alarm thump for hisses, tooth purring.
const BUNNY_ADULT = [
  [100, 104, 'oink'], [119, 139, 'chew'], [144, 161, 'oink'], [175, 179, 'grunt'], [196, 202, 'thump'],
  [227, 233, 'drink'], [290, 297, 'purr'], [313, 316, 'grunt'], [321, 326, 'sneeze'], [337, 342, 'squeak'],
  [358, 362, 'squeak'], [363, 368, 'grunt'], [465, 466, 'grunt'],
];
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
  [203, 213, 'oink'], [240, 266, 'squeak'], [267, 273, 'oink'], [275, 285, 'drink'], [483, 485, 'burp'],
  [486, 493, 'chew'], [495, 497, 'hiccup'], [498, 501, 'drink'], [535, 538, 'grunt'], [601, 608, 'grunt'],
];
function table(rules, targets, pitch, into = new Map()) {
  for (const [first, last, name] of rules) {
    const to = targets[name] ?? RABBIT[name];
    for (let row = first; row <= last; row++) {
      const target = to[(row - first) % to.length];
      into.set(row, typeof target === 'string' ? {row, pitch, file: target} : {row: target, pitch});
    }
  }
  return into;
}
export const NATIVE_PIG_BUNNY_SOUND_ROWS = Object.freeze({
  'Pig.dog': table(PIG_YOUNG, PIG, NATIVE_PIG_BUNNY_YOUNG_PITCH, table(PIG_ADULT, PIG, 1)),
  'Bunny.cat': table(BUNNY_YOUNG, BUNNY, NATIVE_PIG_BUNNY_YOUNG_PITCH, table(BUNNY_ADULT, BUNNY, 1)),
});
// The row, pitch and (bunny) recording a pig's or bunny's sound plays, or null (every
// other pet, or the switch off).
export function nativePigBunnySoundRow(breed, row) {
  return breed === null ? null : NATIVE_PIG_BUNNY_SOUND_ROWS[breed]?.get(row) ?? null;
}
