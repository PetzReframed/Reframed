import assert from "node:assert/strict";
import test from "node:test";
import {adoptionTraits} from "../../web/babyz/adoption-traits.mjs";
import {savedBabyLayout} from "../../web/babyz/save-layout.mjs";
import {newBabyTraits} from "../../web/babyz/storage.mjs";
import {NativeRandom} from "../../web/shared/native-random.js";
import {fullBaby} from "./kept-baby-fixture.mjs";

const marker = new TextEncoder().encode("pfmagic1\0");

// Decode at the offsets in the original stream. A DataValue appends its adjustment and centring rate.
function read(draws) {
  let n = 0;
  const bytes = adoptionTraits(() => 4 * (draws[n++] ?? 99) + 3);
  assert.equal(bytes.length, 3600);
  assert.deepEqual(bytes.slice(2364, 2373), marker);
  const view = new DataView(bytes.buffer);
  const int = at => view.getInt32(at, true);
  function rows(start, count, size = 15) {
    assert.equal(int(start), count);
    return Array.from({length: count}, (_, i) => {
      const p = start + 4 + i * size;
      const gene = [int(p), int(p + 4), bytes[p + 8], int(p + 9), bytes[p + 13], bytes[p + 14]];
      return size === 15 ? gene : [...gene, int(p + 15), int(p + 19)];
    });
  }
  const side = at => ({sprites: rows(at, 43), goals: rows(at + 649, 10), looks: rows(at + 803, 25)});
  return {first: side(0), second: side(1182), sprites: rows(2373, 43, 23), goals: rows(3366, 10, 23)};
}

test("a newborn keeps the unknown, unweighted and fixed genes in both chromosomes and descriptors", () => {
  const {first, second, sprites, goals} = read([]);
  for (const side of [first, second]) {
    for (const row of side.looks) assert.deepEqual(row, [-1, 0, 0, 100, 1, 0]);
    for (const row of side.sprites.slice(0, 6)) assert.deepEqual(row, [-1, 0, 1, 100, 1, 0]);
    for (const i of [29, 38]) assert.deepEqual(side.sprites[i], [-1, 0, 0, 100, 1, 0]);
    for (const i of [8, 9, 10, 12, 14, 21, 22]) assert.deepEqual(side.sprites[i], [50, 0, 0, 0, 1, 0]);
    for (const row of side.goals.slice(0, 4)) assert.deepEqual(row, [50, 0, 0, 100, 0, 0]);
    // With every draw at 99 the two chromosomes agree on every entry.
    assert.deepEqual(sprites, side.sprites.map(row => [...row, 0, 60]));
    assert.deepEqual(goals, side.goals.map(row => [...row, 0, 60]));
  }
});

test("the saved state masks and the last numeric sprite trait use the draws before the goals", () => {
  for (const [choices, a, b] of [
    [[14, 49, 6, 49, 4, 0, 50], 7, 5],
    [[14, 50, 16, 49, 5, 0, 50], 24, 0],
    [[15, 50, 0, 50], 0, 0],
  ]) {
    const {first, second, sprites, goals} = read([...Array(62).fill(99), ...choices, 20, 2, 49]);
    const masks = [a, b, 0].map(bit => [1 << bit, 0, 1, 100, 1, 0]);
    assert.deepEqual(first.sprites.slice(39), [...masks, [100, 25, 0, 100, 1, 0]]);
    assert.deepEqual(second.sprites.slice(39), [...masks, [100, 75, 0, 100, 1, 0]]);
    assert.deepEqual(sprites.slice(39), [...masks, [100, 50, 0, 100, 1, 0]].map(row => [...row, 0, 60]));
    assert.deepEqual(first.goals[4], [100, 2, 0, 100, 0, 0]);
    assert.deepEqual(second.goals[4], [100, 49, 0, 100, 0, 0]);
    assert.deepEqual(goals[4], [100, 25, 0, 100, 0, 0, 0, 60]);
  }
});

test("the descriptor inherits distinct targets without changing either chromosome", () => {
  const draws = Array(121).fill(99);
  draws.splice(12, 9, 8, 89, 17, 90, 89, 23, 7, 6, 22);
  draws.push(50, 24, 67, 99, 99, 0, 17);
  const {first, second, sprites} = read(draws);
  assert.deepEqual(first.sprites.slice(18, 20), [[0, 8, 0, 100, 0, 0], [23, 7, 0, 100, 1, 0]]);
  assert.deepEqual(second.sprites.slice(18, 20), [[100, 17, 0, 100, 0, 0], [6, 22, 0, 100, 1, 0]]);
  assert.deepEqual(sprites.slice(18, 20), [[67, 12, 0, 100, 0, 0, 0, 60], [23, 14, 0, 100, 1, 0, 0, 60]]);
});

test("the original save reader sees the same toy and goal attitudes as the house", () => {
  for (const seed of [0, 1, 20, 0x7fffffff, 0xffffffff]) {
    const random = new NativeRandom(seed);
    const live = newBabyTraits(() => random.next()), state = random.state;
    random.reseed(seed);
    const bytes = adoptionTraits(() => random.next());
    assert.equal(random.state, state);
    const save = fullBaby({editBody(body) {
      const data = Buffer.from(body);
      let at = -1;
      for (let i = 0; i < 4; i++) {
        at = data.indexOf(marker, at + 1);
        assert.ok(at >= 0);
      }
      body.set(bytes, at - 2364);
      return body;
    }});
    const {sprites, goals} = savedBabyLayout(save).attitudes;
    assert.deepEqual(sprites.slice(0, 39), live.sprites);
    assert.deepEqual(goals, live.goals);
  }
});
