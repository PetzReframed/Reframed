// The first four bytes of a house identity seed the same MSVCRT stream in play and in a transfer.
export function adoptionDraws(seed) {
  return () => {
    seed = (Math.imul(seed, 214013) + 2531011) >>> 0;
    return (seed >>> 16) & 32767;
  };
}

// Both chromosomes keep their own ranges. The descriptor stores the mean range and, on
// rows 18 and 19, a target chosen from two values after construction (Allele::Combine).
function pair(value, first, second, {other = value, mask = false, weight = 100, mode = 1} = {}) {
  return {values: [value, other], ranges: [first, second], value, range: Math.trunc((first + second) / 2),
          mask, weight, mode};
}

// BabySprite::ConstructGenome (0x540937). Adjective 1 is 3 for a baby. Use the
// same draws for the running house and the saved chromosomes and descriptors.
function newborn(rand15) {
  const draw = count => (rand15() >> 2) % count;
  const chance = percent => draw(100) < percent;
  // SpriteChromosome starts with eight state masks. Seven numeric rows have a
  // known target but no weight, so they take draws in Combine and never match a toy.
  const sprites = Array.from({length: 43}, (_, i) => pair(-1, 0, 0, {mask: i < 8}));
  for (const i of [8, 9, 10, 12, 14, 21, 22]) sprites[i] = pair(50, 0, 0, {weight: 0});
  function set(i, value) {
    sprites[i] = pair(value, draw(51), draw(51));
  }
  set(11, 100);
  set(13, 100);
  set(15, chance(50) ? 0 : 100);
  set(16, 0);
  set(17, draw(101));

  const rangeA = draw(26), a = chance(90) ? 0 : 100;
  const rangeB = draw(26), b = chance(90) ? 0 : 100;
  sprites[18] = pair(a, rangeA, rangeB, {other: b, mode: 0});
  const low = chance(90) ? 0 : 75;
  const c = low + draw(26), rangeC = draw(26);
  const d = low + draw(26), rangeD = draw(26);
  sprites[19] = pair(c, rangeC, rangeD, {other: d});
  chance(90); // Both branches for row 20 give a baby zero (0x541438).
  sprites[20] = pair(0, draw(26), draw(26));

  set(23, 100);
  set(24, draw(21));
  set(25, 100);
  set(26, 100);
  set(27, draw(21));
  set(30, 0);
  set(28, 30 + draw(41));
  set(31, 0);
  set(32, draw(21));
  set(33, chance(20) ? 0 : 100);
  set(34, 100);
  set(35, 100);
  set(36, (chance(50) ? 80 : 0) + draw(21));
  set(37, chance(75) ? 100 : 0);
  function state(i, bit) {
    sprites[i] = pair(1 << bit, 0, 0, {mask: true});
  }
  const states = chance(95) ? [4, 5, 2, 3] : [7, 9, 0, 1, 8, 11];
  state(6, states[draw(states.length)]);
  state(7, 0);

  // Rows 39 through 42 are saved even though a toy supplies only 39 adjectives.
  // Adjective 1 sends state 6 on row 40 back to state 0 (0x541cdb–0x541d18).
  state(39, chance(15) ? (chance(50) ? 1 + draw(7) : 8 + draw(17)) : 0);
  const bit = chance(50) ? 1 + draw(6) : 0;
  state(40, bit === 6 ? 0 : bit);
  state(41, 0);
  sprites[42] = pair(100, 25 + draw(51), 25 + draw(51));

  // EZSetGeneGoalTrait uses weight mode 0. Rows 0 through 3 have fixed ranges.
  const goals = Array.from({length: 4}, () => pair(50, 0, 0, {mode: 0}));
  function goal(value) {
    goals.push(pair(value, draw(51), draw(51), {mode: 0}));
  }
  goal(80 + draw(21));
  goal(0);
  goal(30 + draw(41));
  goal(draw(21));
  goal(chance(15) ? draw(21) : 0);
  goal(30 + draw(41));

  // Allele::Combine (0x5e1b5e) chooses a mode for every pair and makes two
  // more draws for known numeric pairs. Rand2 skips a singleton interval.
  function combine([first, second]) {
    if (chance(50)) return chance(50) ? first : second;
    if (!chance(25) || first === second) return Math.trunc((first + second) / 2);
    return Math.min(first, second) + draw(1 + Math.abs(first - second));
  }
  // Only rows 18 and 19 can inherit different targets. Later choices cannot
  // affect either descriptor since both modes and both targets agree.
  for (let i = 0; i < 8 + 10 * 3; i++) rand15();
  sprites[18].value = combine(sprites[18].values);
  chance(50); // Mode of row 18.
  sprites[19].value = combine(sprites[19].values);
  return {sprites, goals};
}

// The house reads the ten goals and the weighted, known toy rows in savedBabyLayout's form.
export function newBabyTraits(rand15) {
  const {sprites, goals} = newborn(rand15);
  const attitude = ({value, range, mask}) => ({value, range, mask, drift: 0, rate: 0});
  const rows = Array(39);
  for (let i = 0; i < rows.length; i++) {
    const {value, weight, mode} = sprites[i];
    if (value !== -1 && weight) rows[i] = {...attitude(sprites[i]), weight, mode};
  }
  return {sprites: rows, goals: goals.map(attitude)};
}

// Genome::StreamOut (0x5e0d15) through the end of the two descriptors. The caller
// starts the same per-adoption random sequence as newBabyTraits, independent of care.
export function adoptionTraits(rand15) {
  const {sprites, goals} = newborn(rand15);
  // Both virtual calls in the condition at 0x5422ce–0x5422f2 return false for a baby.
  // Its LooksChromosome therefore retains all 25 default numeric alleles.
  const looks = Array(25).fill(pair(-1, 0, 0));
  const marker = new TextEncoder().encode("pfmagic1\0");
  const chromosomeSize = 3 * 4 + (43 + 10 + 25) * 15;
  const bytes = new Uint8Array(2 * chromosomeSize + marker.length + 2 * 4 + (43 + 10) * 23);
  const view = new DataView(bytes.buffer);
  let at = 0;
  function table(rows, side) {
    view.setUint32(at, rows.length, true);
    at += 4;
    for (const row of rows) {
      // Allele::StreamOut (0x5e1ebb) omits the object padding. The last byte,
      // the combine type, stays zero on all newborn alleles and attitudes.
      const descriptor = side === undefined;
      view.setInt32(at, descriptor ? row.value : row.values[side], true);
      view.setInt32(at + 4, descriptor ? row.range : row.ranges[side], true);
      bytes[at + 8] = Number(row.mask);
      view.setInt32(at + 9, row.weight, true);
      bytes[at + 13] = row.mode;
      at += 15;
      if (descriptor) {
        // DataValue starts with no adjustment and the default centring rate (0x5e207b).
        view.setInt32(at + 4, 60, true);
        at += 8;
      }
    }
  }
  for (const side of [0, 1]) {
    table(sprites, side);
    table(goals, side);
    table(looks, side);
  }
  bytes.set(marker, at);
  at += marker.length;
  table(sprites);
  table(goals);
  return bytes;
}
