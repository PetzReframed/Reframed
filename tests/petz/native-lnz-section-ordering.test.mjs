import test from "node:test";
import assert from "node:assert/strict";
import { sortNativeLnzSections as sort, searchNativeLnzSections as search } from "../../web/petz/native-lnz-section-ordering.js";
import { createNativeLnzSections } from "../../web/petz/native-lnz-sections.js";

const fixture = keys => keys.map((key, id) => ({
  field0: Uint8Array.of(key, 0), field4: [id], field8: id + 100,
  fieldc: id + 200, field10: id % 2,
}));
const compare = (a, b) => a.field0[0] - b.field0[0];
const ids = records => records.map(record => record.field4[0]);

test("zero/one counts touch no records; capacity beyond count remains unchanged", () => {
  const never = () => assert.fail("comparator must not run");
  assert.equal(sort(null, 0, 20, never), undefined);
  assert.equal(search(null, null, 0, 20, never), null);
  const slots = fixture([3, 1, 2, 99]), last = { ...slots[3] };
  sort(slots, 1, 20, never);
  sort(slots, 3, 20, compare);
  assert.deepEqual(ids(slots), [1, 2, 0, 3]);
  assert.deepEqual(slots[3], last);
  assert.equal(search(1, slots, 1, 20, (key, slot) => key - slot.field0[0]), slots[0]);
  assert.equal(search(2, slots, 1, 20, (key, slot) => key - slot.field0[0]), null);
});

test("shortsort takes the first maximum, swaps payloads, and preserves slot addresses", () => {
  const slots = fixture([2, 1, 2]), addresses = [...slots], payloads = slots.map(x => ({ ...x }));
  const calls = [];
  sort(slots, 3, 20, (a, b) => {
    calls.push([addresses.indexOf(a), addresses.indexOf(b), ...ids(slots)]);
    return compare(a, b);
  });
  assert.deepEqual(calls, [[1, 0, 0, 1, 2], [2, 0, 0, 1, 2], [1, 0, 2, 1, 0]]);
  assert.deepEqual(ids(slots), [1, 2, 0]);
  for (let i = 0; i < slots.length; i++) {
    assert.equal(slots[i], addresses[i]);
    const original = payloads[slots[i].field4[0]];
    for (const field of Object.keys(original)) assert.equal(slots[i][field], original[field]);
  }
});

test("native cutoff behavior: all-equal 2..8 rotate; 9 and larger stay in place", () => {
  for (const n of [2, 3, 7, 8, 9, 10, 16, 17, 33, 65]) {
    const slots = fixture(Array(n).fill(1)), calls = [];
    sort(slots, n, 20, (a, b) => { calls.push([slots.indexOf(a), slots.indexOf(b)]); return 0; });
    const expected = Array.from({ length: n }, (_, i) => n <= 8 ? (i + 1) % n : i);
    assert.deepEqual(ids(slots), expected, `count ${n}`);
    if (n <= 8) assert.equal(calls.length, n * (n - 1) / 2);
    else assert.deepEqual(calls.slice(0, 3), [[0, Math.floor(n / 2)], [0, n - 1], [Math.floor(n / 2), n - 1]]);
    assert.ok(calls.every(([a, b]) => a !== b), "pivot must not compare against itself");
  }
});

test("nine sorted records: midpoint scans, equal-pivot skip, right partition first on tie", () => {
  const slots = fixture([0, 1, 2, 3, 4, 5, 6, 7, 8]), calls = [];
  sort(slots, 9, 20, (a, b) => { calls.push([slots.indexOf(a), slots.indexOf(b)]); return compare(a, b); });
  assert.deepEqual(calls, [
    [0, 4], [0, 8], [4, 8],
    [1, 4], [2, 4], [3, 4], [5, 4],
    [7, 4], [6, 4], [5, 4], [3, 4],
    [6, 5], [7, 6], [8, 7], [6, 5], [7, 6], [6, 5],
    [1, 0], [2, 1], [3, 2], [1, 0], [2, 1], [1, 0],
  ]);
});

test("mixed duplicates retain the traced nonstable payload order beyond the cutoff", () => {
  const slots = fixture([2, 1, 2, 1, 2, 1, 2, 1, 2]);
  sort(slots, 9, 20, compare);
  assert.deepEqual(ids(slots), [1, 5, 3, 7, 4, 6, 2, 0, 8]);
  assert.equal(search(2, slots, 9, 20, (key, slot) => key - slot.field0[0]), slots[4]);
  assert.equal(slots[4].field4[0], 4);
});

test("pivot address follows a swap with higuy; subsequent callbacks see the moved payload", () => {
  const slots = fixture([0, 9, 8, 7, 4, 6, 5, 3, 10]), calls = [];
  sort(slots, 9, 20, (a, b) => {
    calls.push([slots.indexOf(a), slots.indexOf(b), a.field4[0], b.field4[0]]);
    return compare(a, b);
  });
  assert.deepEqual(calls.slice(0, 11), [
    [0, 4, 0, 4], [0, 8, 0, 8], [4, 8, 4, 8],
    [1, 4, 1, 4], [7, 4, 7, 4],
    [2, 4, 2, 4], [6, 4, 6, 4], [5, 4, 5, 4],
    [3, 2, 3, 4], [3, 2, 3, 4], [1, 2, 7, 4],
  ]);
  assert.deepEqual(ids(slots), [0, 7, 4, 6, 5, 3, 2, 1, 8]);
});

test("bsearch returns lower even midpoint immediately, not first duplicate", () => {
  for (const n of [1, 2, 3, 4, 7, 8, 9, 10, 31, 32]) {
    const slots = fixture(Array(n).fill(4)), seen = [];
    assert.equal(search(4, slots, n, 20, (key, record) => {
      seen.push(slots.indexOf(record)); return key - record.field0[0];
    }), slots[Math.floor((n - 1) / 2)]);
    assert.deepEqual(seen, [Math.floor((n - 1) / 2)]);
  }
  const slots = fixture([0, 1, 2, 3, 4, 5, 6, 7]), calls = [];
  assert.equal(search(8, slots, 8, 20, (key, record) => {
    calls.push(slots.indexOf(record)); return key - record.field0[0];
  }), null);
  assert.deepEqual(calls, [3, 5, 6, 7]);
  calls.length = 0;
  assert.equal(search(-1, slots, 8, 20, (key, record) => {
    calls.push(slots.indexOf(record)); return key - record.field0[0];
  }), null);
  assert.deepEqual(calls, [3, 1, 0]);
});

test("all completed swaps remain visible when a comparator throws", () => {
  const slots = fixture([2, 1, 2]), error = new Error("stop");
  let calls = 0;
  assert.throws(() => sort(slots, 3, 20, (a, b) => {
    if (++calls === 3) throw error;
    return compare(a, b);
  }), value => value === error);
  assert.deepEqual(ids(slots), [2, 1, 0]);
  assert.throws(() => search(2, slots, 3, 20, () => { throw error; }), value => value === error);
  assert.deepEqual(ids(slots), [2, 1, 0]);
});

test("comparator mutations and synchronous recursive sort/search use live slots", () => {
  const slots = fixture([3, 2, 1]), addresses = [...slots];
  let entered = false;
  sort(slots, 3, 20, (a, b) => {
    if (!entered) {
      entered = true;
      sort(slots, 3, 20, compare);
      assert.equal(search(2, slots, 3, 20, (key, slot) => key - slot.field0[0]), addresses[1]);
      a.field10 = 88;
    }
    return compare(a, b);
  });
  assert.deepEqual(slots.map(x => x.field0[0]), [1, 2, 3]);
  assert.equal(slots[1].field10, 88);
  assert.ok(slots.every((slot, i) => slot === addresses[i]));
});

test("live world overrides retain precedence, receiver, argument shape and failure timing", () => {
  const slots = fixture([2, 1]), owner = { field0: slots, field4: 2, fieldc: 0 };
  const world = {
    sortNativeLnzSections(backing, count, width, comparator) {
      assert.equal(this, world);
      assert.equal(owner.fieldc, 0);
      sort(backing, count, width, comparator);
    },
    searchNativeLnzSections(name, backing, count, width, comparator) {
      assert.equal(this, world);
      return search(name, backing, count, width, comparator);
    },
  };
  const api = createNativeLnzSections(world);
  api.sort(owner);
  assert.equal(owner.fieldc, 1);
  assert.equal(api.find(owner, Uint8Array.of(2, 0)), slots[1]);
  world.searchNativeLnzSections = () => slots[0];
  assert.equal(api.find(owner, Uint8Array.of(2, 0)), slots[0]);
  const failure = new Error("override failure");
  owner.fieldc = 0;
  world.sortNativeLnzSections = () => { throw failure; };
  assert.throws(() => api.sort(owner), error => error === failure);
  assert.equal(owner.fieldc, 0);
});

test("invalid model inputs and async/non-int comparators are explicit failures", () => {
  assert.throws(() => sort(null, -1, 20, compare), /unsigned DWORD/);
  assert.throws(() => sort(null, 0, 4, compare), /0x14/);
  assert.throws(() => search(null, null, 0, 20, null), /comparator/);
  assert.throws(() => sort([], 1, 20, compare), /allocated/);
  for (const result of [Promise.resolve(0), undefined, NaN, 0.5, 2147483648]) {
    assert.throws(() => sort(fixture([2, 1]), 2, 20, () => result), /comparator result/);
    assert.throws(() => search(2, fixture([2]), 1, 20, () => result), /comparator result/);
  }
});

test("deterministic duplicate-heavy matrix preserves complete payload permutation", () => {
  let rng = 0x12345678;
  for (let n = 0; n <= 150; n++) {
    const keys = Array.from({ length: n }, () => {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      return rng % 13;
    });
    const slots = fixture(keys), addresses = [...slots], payloads = slots.map(x => ({ ...x }));
    sort(slots, n, 20, compare);
    assert.deepEqual(slots.map(x => x.field0[0]), [...keys].sort((a, b) => a - b));
    assert.equal(new Set(ids(slots)).size, n);
    slots.forEach((slot, i) => {
      assert.equal(slot, addresses[i]);
      const payload = payloads[slot.field4[0]];
      for (const field of Object.keys(payload)) assert.equal(slot[field], payload[field]);
    });
  }
});
