import { createNativeLiveCartesianCache } from "/petz/native-live-cartesian-cache.js";
import { loadIndividualModel, loadIndividualFrames, individualRenderer, resourceBreed } from "/petz/individual-model.js";
import { readPetAppearance } from "/petz/pet-save.js";
import { nativeFrameBounds } from "/petz/texture-body.js";

function fixture() {
  const ids = [10, 11, 12, 13, 14, 10];
  const model = {
    species: "cat", baseBallCount: 2, resourceFrameIds: ids,
    balls: [{ omitted: false }, { omitted: true }, { omitted: false, addGroup: 0 },
      { omitted: false, addGroup: 1 }],
    frames: ids.map(id => Array.from({ length: 4 }, (_, ball) => [id * 10 + ball, -ball, id * 2 - ball])),
    frameRotations: ids.map(id => Array.from({ length: 4 }, (_, ball) => [id, ball, -128])),
    frameRadii: ids.map(() => [0, 3, 2, 1]),
    motionFrames: ids.map((_, index) => ({ yaw: index, step: 2 })),
    material: { unchanged: true },
  };
  let acquisitions = 0, releases = 0, leased = null;
  const calls = [];
  const owner = {
    actor: {}, rootKey: "original", owner: { species: "cat" },
    directory: () => ({ ballCount: 2, frameCount: 100 }),
    acquire(actor, key, id) {
      if (actor !== owner.actor || key !== owner.rootKey || leased !== null) throw new Error("Invalid acquire");
      acquisitions++; leased = id; calls.push(["acquire", id]);
      return { points: [] };
    },
    release(actor, key, id) {
      if (actor !== owner.actor || key !== owner.rootKey || leased !== id) throw new Error("Invalid release");
      releases++; leased = null; calls.push(["release", id]);
    },
    diagnostics: () => ({ acquisitions, releases, outstandingLeases: Number(leased !== null) }),
    assertBalanced() {
      if (leased !== null || acquisitions !== releases) throw new Error("Unbalanced");
      return owner.diagnostics();
    },
  };
  return { model, owner, calls };
}

export default async function (test, equal, assert) {
  const same = (actual, expected) => equal(JSON.stringify(actual), JSON.stringify(expected));
  const rejects = (work, text) => {
    let message = "";
    try { work(); } catch (error) { message = error.message; }
    assert(message.includes(text), message || `Expected ${text}`);
  };
  const released = snapshot => {
    equal(snapshot.disposed, true);
    equal(snapshot.disposal, "native-owned-storage");
    same(snapshot.lifecycle.allocations, {
      liveVectors: 0, liveGeometry: 0, freedVectors: 5, freedGeometry: 4,
    });
    same(Object.keys(snapshot.lifecycle.retained), []);
    same(snapshot.lifecycle.teardown, {
      liveRetainedObjects: 0, liveFrames: 0, liveMemory: 0, liveScratch: 0, liveHandles: 0,
      freedRetainedObjects: 5, freedFrames: 4, freedMemories: 1, freedScratch: 1,
    });
    equal(snapshot.stateWords[0xe4 / 4], 0);
  };
  await test("prepared Cartesian cache: genuine constructor, native four allocations and isolated empty retained ownership", () => {
    const { model, owner } = fixture(), cache = createNativeLiveCartesianCache(model, owner);
    const snapshot = cache.snapshot(), expected = Array(77).fill(0);
    expected[0xa0 / 4] = 0xfffffffe;
    expected[0xe4 / 4] = 1;
    same(snapshot.stateWords, expected);
    const native = snapshot.lifecycle.nativeFrameCache;
    same(native.allocations, {
      frameCount: 4, frameBytes: 4 * 0x550, retainedCount: 4, retainedBytes: 4 * 28,
      memoryCount: 1, memoryBytes: 32, scratchCount: 1, scratchBytes: 954,
    });
    same(native.frames.map(frame => [frame.count, frame.capacity, frame.geometryAllZero]),
      Array.from({ length: 4 }, () => [447, 447, true]));
    equal(native.storage, "bounded-host");
    for (const retained of Object.values(snapshot.lifecycle.retained)) {
      same([retained.size, retained.records, retained.resource], [0, [], null]);
    }
    same(owner.assertBalanced(), { acquisitions: 0, releases: 0, outstandingLeases: 0 });
    cache.dispose();
    cache.dispose();
    released(cache.snapshot());
    rejects(() => cache.get(0), "disposed");
    same(owner.assertBalanced(), { acquisitions: 0, releases: 0, outstandingLeases: 0 });
  });

  await test("prepared Cartesian cache: actual IDs, ordered repeats, warm hits, eviction and cold-only raw leases", () => {
    const { model, owner, calls } = fixture(), before = JSON.stringify(model);
    const cache = createNativeLiveCartesianCache(model, owner);
    const results = [];
    for (const index of [0, 1, 2, 3, 0, 4, 0, 5]) {
      const result = cache.get(index);
      same(result.points, model.frames[index]);
      same(result.rotations, model.frameRotations[index]);
      same(Array.from(result.radii), model.frameRadii[index]);
      equal(result.resourceFrameId, model.resourceFrameIds[index]);
      results.push([result.slot, result.hit]);
      owner.assertBalanced();
    }
    same(results, [[1, false], [2, false], [3, false], [0, false], [1, true], [1, false], [2, false], [2, true]]);
    same(calls, [10, 11, 12, 13, 14, 10].flatMap(id => [["acquire", id], ["release", id]]));
    same([cache.snapshot().cold, cache.snapshot().hits], [6, 2]);
    equal(JSON.stringify(model), before);
    const words = cache.snapshot().stateWords.slice(0, 57);
    same(words.filter((_, index) => index !== 0 && index !== 0xa0 / 4), Array(55).fill(0));
    equal(words[0], 10);
    equal(words[0xa0 / 4], 0xfffffffe);
  });

  await test("prepared Cartesian cache: native cold i32/warm i16 rect and warm depth retention", () => {
    const { model, owner } = fixture();
    model.frames[0][0] = [32767, -32768, -30000];
    model.frames[5] = structuredClone(model.frames[0]);
    model.frameRadii[0][0] = model.frameRadii[5][0] = 64;
    const cache = createNativeLiveCartesianCache(model, owner), cold = cache.get(0);
    equal(cold.rect.right, 32836);
    equal(cold.rect.top, -32837);
    equal(cold.depth.near, -30064);
    const other = cache.get(1), warm = cache.get(5);
    equal(warm.hit, true);
    equal(warm.rect.right, -32700);
    equal(warm.rect.top, 32699);
    same(warm.depth, other.depth);
    equal(warm.bounds[2], -30064);
    owner.assertBalanced();
  });

  await test("prepared Cartesian cache: 257-frame whole animation follows the genuine directory selection", () => {
    const { model, owner } = fixture(), count = 257;
    model.frameIds = null;
    model.animation = 1;
    model.resourceFrameIds = Array.from({ length: count }, (_, index) => index + 3);
    model.frames = model.resourceFrameIds.map(id =>
      Array.from({ length: 4 }, (_, ball) => [id, ball, -id]));
    model.frameRotations = model.frames.map(() => Array.from({ length: 4 }, () => [0, 0, 0]));
    model.frameRadii = model.frames.map(() => [0, 3, 2, 1]);
    const directory = { ballCount: 2, frameCount: 260,
      groups: [[0, 1, 2], Array.from({ length: count }, (_, index) => index)],
      groupEnds: [3, 260] };
    owner.directory = () => structuredClone(directory);
    const cache = createNativeLiveCartesianCache(model, owner);
    for (let index = 0; index < count; index++) {
      const frame = cache.get(index);
      equal(frame.resourceFrameId, index + 3);
      same(frame.points, model.frames[index]);
      equal(frame.hit, false);
    }
    equal(cache.get(256).hit, true);
    same([cache.snapshot().cold, cache.snapshot().hits], [257, 1]);
    equal(owner.assertBalanced().acquisitions, 257);
    cache.dispose();
    model.frameIds = [...model.resourceFrameIds];
    rejects(() => createNativeLiveCartesianCache(model, owner), "complete bounded");
    model.frameIds = null;
    directory.frameCount = 259;
    rejects(() => createNativeLiveCartesianCache(model, owner), "raw owner");
    directory.frameCount = 260;
    directory.groupEnds[0] = 2;
    rejects(() => createNativeLiveCartesianCache(model, owner), "complete directory group");
    equal(owner.assertBalanced().acquisitions, 257);
  });

  await test("prepared Cartesian cache: native disposal frees owned storage and preserves shared source diagnostics", () => {
    const { model, owner, calls } = fixture(), source = JSON.stringify(model);
    const fetch = globalThis.fetch;
    let requests = 0;
    try {
      globalThis.fetch = () => { requests++; throw new Error("Unexpected API request"); };
      const cache = createNativeLiveCartesianCache(model, owner);
      for (const index of [0, 1, 2, 3, 0, 4, 0, 5]) cache.get(index);
      const before = cache.snapshot(), rawBefore = owner.assertBalanced(), callCount = calls.length;
      cache.dispose();
      const disposed = cache.snapshot();
      released(disposed);
      const destroyedWords = before.stateWords.slice();
      destroyedWords[0xe4 / 4] = 0;
      same(disposed.stateWords, destroyedWords);
      same([disposed.cold, disposed.hits], [6, 2]);
      cache.dispose();
      same(cache.snapshot(), disposed);
      disposed.lifecycle.allocations.liveGeometry = 100;
      equal(cache.snapshot().lifecycle.allocations.liveGeometry, 0);
      rejects(() => cache.get(0), "disposed");
      same(owner.assertBalanced(), rawBefore);
      equal(calls.length, callCount);
      const replacement = createNativeLiveCartesianCache(model, owner);
      equal(replacement.get(0).hit, false);
      replacement.dispose();
      owner.assertBalanced();
      equal(JSON.stringify(model), source);
      equal(requests, 0);
    } finally { globalThis.fetch = fetch; }
  });

  await test("prepared Cartesian cache: failed cold geometry releases only its lease and cannot serve a partial warm slot", () => {
    const { model, owner, calls } = fixture(), cache = createNativeLiveCartesianCache(model, owner);
    for (const index of [0, 1, 2, 3]) cache.get(index);
    const store = DataView.prototype.setInt16;
    try {
      // Geometry's first short store follows acquisition and the native
      // cache-key/retained-pointer/valid prefix publication.
      DataView.prototype.setInt16 = () => { throw new Error("Injected geometry failure"); };
      rejects(() => cache.get(4), "Injected geometry failure");
    } finally { DataView.prototype.setInt16 = store; }
    same(calls, [10, 11, 12, 13, 14].flatMap(id => [["acquire", id], ["release", id]]));
    same(owner.assertBalanced(), { acquisitions: 5, releases: 5, outstandingLeases: 0 });
    const snapshot = cache.snapshot();
    same([snapshot.current, snapshot.next, snapshot.cold, snapshot.hits], [1, 1, 4, 0]);
    equal(snapshot.stateWords[0], 14);
    assert(snapshot.failure.includes("Injected geometry failure"));
    rejects(() => cache.get(4), "cache failed");
    equal(calls.length, 10);
    cache.dispose();
    cache.dispose();
    released(cache.snapshot());
    equal(owner.assertBalanced().acquisitions, 5);
  });

  await test("prepared Cartesian cache: rejected acquisition cannot release another owner's lease", () => {
    const { model, owner } = fixture(), cache = createNativeLiveCartesianCache(model, owner);
    owner.acquire(owner.actor, owner.rootKey, 11);
    rejects(() => cache.get(0), "Invalid acquire");
    same(owner.diagnostics(), { acquisitions: 1, releases: 0, outstandingLeases: 1 });
    cache.dispose();
    same(owner.diagnostics(), { acquisitions: 1, releases: 0, outstandingLeases: 1 });
    owner.release(owner.actor, owner.rootKey, 11);
    owner.assertBalanced();
  });

  await test("prepared Cartesian cache: partial native disposal is observable and never retried", () => {
    const { model, owner } = fixture(), cache = createNativeLiveCartesianCache(model, owner);
    cache.get(0);
    const remove = Set.prototype.delete;
    let deletions = 0;
    try {
      Set.prototype.delete = function(value) {
        if (++deletions === 2) throw new Error("Injected retained disposal failure");
        return remove.call(this, value);
      };
      rejects(() => cache.dispose(), "Injected retained disposal failure");
    } finally { Set.prototype.delete = remove; }
    const snapshot = cache.snapshot();
    assert(snapshot.failure.includes("Injected retained disposal failure"));
    equal(snapshot.disposed, false);
    same(snapshot.lifecycle.allocations, {
      liveVectors: 5, liveGeometry: 3, freedVectors: 0, freedGeometry: 1,
    });
    rejects(() => cache.get(0), "cache failed");
    rejects(() => cache.dispose(), "retry is not supported");
    same(cache.snapshot(), snapshot);
    same(owner.assertBalanced(), { acquisitions: 1, releases: 1, outstandingLeases: 0 });
  });

  await test("prepared Cartesian cache: omission, zero-radius inclusion and added activity use native bounds", () => {
    const { model, owner } = fixture();
    model.frames[0][1] = [30000, 30000, 30000];
    model.frames[0][3] = [-30000, -30000, -30000];
    model.frames[5] = structuredClone(model.frames[0]);
    const cache = createNativeLiveCartesianCache(model, owner), frame = cache.get(0);
    same(frame.bounds, [95, -9, 16, 109, 5, 20]);
    same(frame.rect, { left: 95, top: -9, right: 109, bottom: 5 });
  });

  await test("prepared Cartesian cache: reject every ambiguous original-ID geometry/activity collision", () => {
    for (const mutate of [
      model => { model.frames[5][0][0]++; },
      model => { model.frameRadii[5][0]++; },
      model => { model.frameRotations[5][0][0]++; },
      model => {
        model.frameAddedActivity = model.frames.map(() => [1, 0]);
        model.frameAddedActivity[5][1] = 1;
      },
    ]) {
      const { model, owner } = fixture();
      mutate(model);
      rejects(() => createNativeLiveCartesianCache(model, owner), "original frame ID 10");
      equal(owner.diagnostics().acquisitions, 0);
    }
  });

  await test("prepared Cartesian cache: snapshot isolation and native integer validation, no fetch work", () => {
    const { model, owner } = fixture(), original = structuredClone(model);
    const fetch = globalThis.fetch;
    let requests = 0;
    try {
      globalThis.fetch = () => { requests++; throw new Error("Unexpected API request"); };
      const cache = createNativeLiveCartesianCache(model, owner);
      model.frames[0][0][0] = -200;
      model.frameRotations[0][0][0] = 100;
      model.frameRadii[0][0] = 64;
      same(cache.get(0).points, original.frames[0]);
      same(cache.get(5).rotations, original.frameRotations[5]);
      same(Array.from(cache.get(0).radii), original.frameRadii[0]);
      for (const index of [-1, 6, 0.1]) rejects(() => cache.get(index), "frame index");
      equal(requests, 0);
    } finally { globalThis.fetch = fetch; }
    for (const mutate of [
      model => { model.frames[0][0][0] = 0.5; },
      model => { model.frames[0][0][0] = 32768; },
      model => { delete model.frames[0][0][0]; },
      model => { model.frameRotations[0][0][0] = 128; },
    ]) {
      const f = fixture(); mutate(f.model);
      rejects(() => createNativeLiveCartesianCache(f.model, f.owner), "native integer triples");
    }
    const missing = fixture();
    delete missing.model.balls[0].omitted;
    rejects(() => createNativeLiveCartesianCache(missing.model, missing.owner), "complete bounded");
    const excessive = fixture();
    excessive.model.balls = Array.from({ length: 448 }, () => ({ omitted: false }));
    rejects(() => createNativeLiveCartesianCache(excessive.model, excessive.owner), "complete bounded");
    const mismatched = fixture();
    mismatched.model.frameIds = [...mismatched.model.resourceFrameIds].reverse();
    rejects(() => createNativeLiveCartesianCache(mismatched.model, mismatched.owner), "requested order");
  });

  await test("prepared Cartesian cache: original saved cat/dog models, unmodified source/materials and zero extra API requests", async () => {
    const read = async url => {
      const response = await fetch(url);
      assert(response.ok, `${url}: ${response.status}`);
      return response;
    };
    const catalog = await (await read("/api/catalog")).json();
    const samples = await (await read("/api/pet-samples")).json(), seen = new Set();
    for (const sample of samples.pets) {
      const inspection = await readPetAppearance(await (await read(`/api/pet-samples/${encodeURIComponent(sample.id)}`)).blob());
      if (seen.has(inspection.species)) continue;
      seen.add(inspection.species);
      const breed = resourceBreed(catalog, inspection.species, inspection.breedName);
      const animation = await loadIndividualModel(breed.id, inspection.appearance.adult.text,
        inspection.appearance.juvenile.text, 1);
      const ids = animation.base.resourceFrameIds;
      assert(ids.length >= 5, "Original animation needs five distinct frames for eviction");
      const reordered = await loadIndividualFrames(breed.id, inspection.appearance.adult.text,
        inspection.appearance.juvenile.text, [ids[4], ids[0], ids[3], ids[1], ids[2], ids[4], ids[0]]);
      for (const loaded of [animation, reordered]) for (const [age, fatness] of [[0, 25], [100, 75]]) {
        const renderer = individualRenderer(loaded.base, loaded.pixels, age, fatness);
        const source = renderer.model, before = JSON.stringify(source);
        const initial = loaded.rawResources.assertBalanced(), fetch = globalThis.fetch;
        let requests = 0;
        try {
          globalThis.fetch = () => { requests++; throw new Error("Unexpected cache API request"); };
          const cache = createNativeLiveCartesianCache(source, loaded.rawResources);
          for (const index of [0, 1, 2, 3, 0, 4, 0, 0]) {
            const actual = cache.get(index), expected = nativeFrameBounds(source, index);
            same(actual.points, source.frames[index]);
            same(actual.rotations, source.frameRotations[index]);
            same(Array.from(actual.radii), source.frameRadii[index]);
            same(actual.rect, actual.hit ? expected.cached : expected.computed);
            if (!actual.hit) same(actual.depth, expected.depth);
            loaded.rawResources.assertBalanced();
          }
          const state = cache.snapshot(), owner = loaded.rawResources.assertBalanced();
          equal(state.cold, 6);
          equal(state.hits, 2);
          equal(owner.acquisitions - initial.acquisitions, 6);
          equal(owner.releases - initial.releases, 6);
          equal(owner.loads, initial.loads);
          if (loaded === reordered) {
            const repeated = cache.get(5);
            equal(repeated.hit, true);
            equal(repeated.resourceFrameId, ids[4]);
            same(repeated.points, source.frames[5]);
            equal(loaded.rawResources.assertBalanced().acquisitions, owner.acquisitions);
          }
          cache.dispose();
          cache.dispose();
          rejects(() => cache.get(0), "disposed");
          equal(loaded.rawResources.assertBalanced().acquisitions, owner.acquisitions);
          equal(requests, 0);
        } finally { globalThis.fetch = fetch; }
        equal(JSON.stringify(source), before);
        assert(renderer.rawResources === loaded.rawResources);
      }
    }
    same([...seen].sort(), ["cat", "dog"]);
  });
}
