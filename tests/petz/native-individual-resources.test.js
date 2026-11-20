import { materializeNativeIndividualResources } from "/petz/native-individual-resources.js";

  async function payload(bytes, resource, metadata) {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return { species: "cat", source: { container: "Catz 5 Rez.dll", resource },
      encoded: btoa(String.fromCharCode(...bytes)),
      sha256: [...digest].map(value => value.toString(16).padStart(2, "0")).join(""), ...metadata };
  }
  async function fixture(ids = [2, 0, 2, 1]) {
    // Expected values are literal input records, not output of the native decoder.
    const records = [
      { points: [[-32768, 32767, -123], [45, -67, 89]],
        rotations: [[-128, 127, -1], [0, 17, -19]], trailers: [200, 201], flags: 0, changes: [] },
      { points: [[111, 222, 333], [-444, -555, -666]],
        rotations: [[1, 2, 3], [-4, -5, -6]], trailers: [202, 203], flags: 0x8001,
        changes: [{ ball: 1, delta: -32768 }] },
      { points: [[91, -92, 93], [94, -95, 96]],
        rotations: [[7, 8, 9], [-10, -11, -12]], trailers: [204, 205], flags: 65535,
        changes: [{ ball: 0, delta: 32767 }, { ball: 0, delta: -1 }] },
    ];
    function group(frames) {
      const offsets = [];
      let length = 84;
      for (const frame of frames) { offsets.push(length); length += 36 + frame.changes.length * 4; }
      const bytes = new Uint8Array(length), view = new DataView(bytes.buffer);
      view.setInt32(0, length, true); view.setInt16(4, 15, true);
      const signature = "PFM_[V4.015] (c) 1999 The Learning Company Properties, Inc. (Hi Mom, indeed!)";
      [...signature].forEach((character, i) => { bytes[6 + i] = character.charCodeAt(0); });
      frames.forEach((frame, index) => {
        const offset = offsets[index];
        view.setUint16(offset + 12, frame.flags, true);
        frame.points.forEach((point, ball) => {
          const start = offset + 14 + ball * 10;
          point.forEach((value, axis) => view.setInt16(start + axis * 2, value, true));
          frame.rotations[ball].forEach((value, axis) => view.setInt8(start + 6 + axis, value));
          view.setUint8(start + 9, frame.trailers[ball]);
        });
        view.setInt16(offset + 34, frame.changes.length, true);
        frame.changes.forEach((row, i) => {
          view.setInt16(offset + 36 + i * 4, row.ball, true);
          view.setInt16(offset + 38 + i * 4, row.delta, true);
        });
      });
      return { bytes, offsets };
    }
    const groups = [group(records.slice(0, 2)), group(records.slice(2))];
    const bytes = new Uint8Array(60), view = new DataView(bytes.buffer);
    [[0, 48], [2, 14], [4, 15], [6, 2], [12, 3], [38, 100], [40, 200],
      [42, 2], [44, 2], [46, 3]].forEach(([offset, value]) => view.setUint16(offset, value, true));
    groups.flatMap(group => group.offsets).forEach((value, i) => view.setUint32(48 + i * 4, value, true));
    const packet = {
      directory: await payload(bytes, "CAT", { ballCount: 2, frameCount: 3, groupCount: 2 }),
      groups: await Promise.all(groups.map((group, animation) => payload(group.bytes, `CAT${animation}`,
        { animation, ballCount: 2, frameOffsets: group.offsets }))),
    };
    const model = {
      species: "cat", baseBallCount: 2, resourceFrameIds: [...ids], frameIds: [...ids], animation: null,
      frames: ids.map(id => records[id].points.map(point => point.map(value => value + 100))),
      frameHeadings: ids.map(id => id * 13),
      sizing: { baseSizes: [100, 200], sizeOffsets: [-2, 3], drawSmallBalls: false,
        overrides: [{ ball: 1, size: 21 }], thinFat: { enabled: false } },
      breed: "synthetic", head: { extensions: [2, 3] }, moves: [{ ball: 0, x: 7 }],
      attachments: { balls: [{ radius: 9 }] }, limitations: ["retain me"],
    };
    return { model, packet, records };
  }

export async function createIndividualResourceFixture(frameIds = [0, 1, 2]) {
  const { model, packet } = await fixture(frameIds);
  return { model, rawResources: packet, textures: [] };
}

export default async function runNativeIndividualResourcesTests(test, equal) {
  async function rejects(work, text = "") {
    let error;
    try { await work(); } catch (caught) { error = caught; }
    equal(Boolean(error), true);
    equal(String(error.message).includes(text), true);
    return error;
  }
  function expected(input) {
    const model = structuredClone(input.model), frames = model.resourceFrameIds.map(id => input.records[id]);
    model.rawFrames = frames.map(frame => structuredClone(frame.points));
    model.frameRotations = frames.map(frame => structuredClone(frame.rotations));
    model.frameFlags = frames.map(frame => frame.flags);
    model.sizing.changes = frames.map(frame => structuredClone(frame.changes));
    return model;
  }
  await test("individual raw resources: exact reordered duplicate reconstruction and owned metadata", async () => {
    const input = await fixture(), before = structuredClone(input);
    const result = await materializeNativeIndividualResources(input.model, input.packet);
    equal(result.model, expected(input));
    equal(input, before);
    equal(result.model === input.model, false);
    equal(result.model.frames === input.model.frames, false);
    equal(result.model.rawFrames[0] === result.model.rawFrames[2], false);
    const state = result.resources.assertBalanced();
    equal([state.acquisitions, state.releases, state.loads, state.allocations], [4, 4, 2, 2]);
    equal(state.outstandingLeases, 0);
    equal(result.model.frameFlags, [65535, 0, 65535, 0x8001]);
    equal(result.model.sizing.changes[0], [{ ball: 0, delta: 32767 }, { ball: 0, delta: -1 }]);
    result.model.rawFrames[0][0][0] = 12345;
    result.model.frameRotations[0][0][0] = 42;
    result.model.sizing.changes[0][0].delta = 8;
    result.model.head.extensions[0] = 1000;
    equal(input, before);
    const host = result.resources, raw = host.acquire(host.actor, host.rootKey, 2);
    try {
      equal(raw.points, input.records[2].points);
      equal(raw.rotations, input.records[2].rotations);
      equal(raw.sizeChanges, input.records[2].changes);
    } finally { host.release(host.actor, host.rootKey, 2); }
    host.assertBalanced();
  });
  await test("individual raw resources: complete animation and maximal repeated selection budgets", async () => {
    const input = await fixture([0, 1]);
    input.model.frameIds = null; input.model.animation = 0;
    const animation = await materializeNativeIndividualResources(input.model, input.packet);
    equal(animation.model, expected(input));
    const repeated = await fixture(Array(256).fill(2));
    const result = await materializeNativeIndividualResources(repeated.model, repeated.packet);
    equal(result.model, expected(repeated));
    const state = result.resources.assertBalanced();
    equal([state.acquisitions, state.releases, state.loads], [256, 256, 1]);
  });
  await test("individual raw resources: original trailing bytes stay outside model JSON and never alias resources", async () => {
    const input = await fixture();
    const { model, resources, nativeAddedPoseMetadata } =
      await materializeNativeIndividualResources(input.model, input.packet);
    equal(nativeAddedPoseMetadata, { frameTrailingBytes: [[204, 205], [200, 201], [204, 205], [202, 203]] });
    equal(Object.hasOwn(model, "nativeAddedPoseMetadata"), false);
    equal(Object.hasOwn(model, "frameTrailingBytes"), false);
    nativeAddedPoseMetadata.frameTrailingBytes[0][0] = 1;
    equal(nativeAddedPoseMetadata.frameTrailingBytes[2], [204, 205]);
    const raw = resources.acquire(resources.actor, resources.rootKey, 2);
    try { equal([...raw.trailingBytes], [204, 205]); }
    finally { resources.release(resources.actor, resources.rootKey, 2); }
    resources.assertBalanced();
  });
  await test("individual raw resources: strict malformed selection and skeleton rejection", async () => {
    const mutations = [
      model => { model.resourceFrameIds = []; },
      model => { model.resourceFrameIds[0] = -1; },
      model => { model.resourceFrameIds[0] = 3; model.frameIds[0] = 3; },
      model => { model.resourceFrameIds[0] = 32767; },
      model => { model.resourceFrameIds[0] = 0.5; },
      model => { model.resourceFrameIds[0] = "2"; },
      model => { delete model.resourceFrameIds[0]; },
      model => { model.frameIds.reverse(); },
      model => { delete model.frameIds; },
      model => { model.frames.pop(); },
      model => { model.frames[0].pop(); },
      model => { model.frames[0][0][0] = NaN; },
      model => { model.frameHeadings.pop(); },
      model => { model.frameHeadings[0] = Infinity; },
      model => { model.baseBallCount = 3; },
      model => { model.baseBallCount = 257; },
      model => { model.sizing.baseSizes[0]++; },
      model => { delete model.sizing; },
      model => { model.frameIds = null; model.animation = 0; },
      model => { model.species = "dog"; },
    ];
    for (const mutate of mutations) {
      const input = await fixture(); mutate(input.model);
      await rejects(() => materializeNativeIndividualResources(input.model, input.packet));
    }
    const large = await fixture(Array(257).fill(0));
    await rejects(() => materializeNativeIndividualResources(large.model, large.packet), "256");
  });
  await test("individual raw resources: whole animations may exceed the explicit 256-frame request limit", async () => {
    const input = await fixture([0]), count = 257;
    const original = Uint8Array.from(atob(input.packet.groups[0].encoded), character => character.charCodeAt(0));
    const bytes = new Uint8Array(84 + count * 36), view = new DataView(bytes.buffer);
    bytes.set(original.subarray(0, 84));
    view.setInt32(0, bytes.length, true);
    const offsets = Array.from({ length: count }, (_, index) => 84 + index * 36);
    for (const offset of offsets) bytes.set(original.subarray(84, 120), offset);
    const directory = new Uint8Array(46 + count * 4), bhd = new DataView(directory.buffer);
    [[0, 46], [2, 14], [4, 15], [6, 2], [12, count], [38, 100], [40, 200],
      [42, 1], [44, count]].forEach(([offset, value]) => bhd.setUint16(offset, value, true));
    offsets.forEach((offset, index) => bhd.setUint32(46 + index * 4, offset, true));
    input.packet = {
      directory: await payload(directory, "CAT", { ballCount: 2, groupCount: 1, frameCount: count }),
      groups: [await payload(bytes, "CAT0", { animation: 0, ballCount: 2, frameOffsets: offsets })],
    };
    const first = input.model.frames[0];
    input.model.frames = offsets.map(() => structuredClone(first));
    input.model.resourceFrameIds = offsets.map((_, index) => index);
    input.model.frameIds = null;
    input.model.frameHeadings = offsets.map(() => null);
    input.model.animation = 0;
    const before = structuredClone(input);
    const result = await materializeNativeIndividualResources(input.model, input.packet);
    equal(result.model.rawFrames, offsets.map(() => input.records[0].points));
    equal(result.model.frameRotations, offsets.map(() => input.records[0].rotations));
    equal(result.model.frameFlags, offsets.map(() => input.records[0].flags));
    equal(result.model.sizing.changes, offsets.map(() => []));
    equal(input, before);
    const state = result.resources.assertBalanced();
    equal([state.acquisitions, state.releases, state.loads], [257, 257, 1]);
    input.model.frameIds = [...input.model.resourceFrameIds];
    await rejects(() => materializeNativeIndividualResources(input.model, input.packet), "256");
    input.model.frameIds = null;
    input.model.resourceFrameIds.pop(); input.model.frames.pop(); input.model.frameHeadings.pop();
    await rejects(() => materializeNativeIndividualResources(input.model, input.packet), "complete directory group");
  });
  await test("individual raw resources: packet owner, digest, directory and byte budgets fail closed", async () => {
    const mutations = [
      packet => { packet.groups.pop(); },
      packet => { packet.groups.push(packet.groups[0]); },
      packet => { packet.directory.ballCount++; },
      packet => { packet.groups[0].frameOffsets[0]++; },
      packet => { packet.groups[1].source.resource = "CAT0"; },
      packet => { packet.groups[0].sha256 = "0".repeat(64); },
      packet => { packet.directory.encoded = "!"; },
      packet => { packet.groups = Array(501).fill(packet.groups[0]); },
      packet => { packet.directory.encoded = "A".repeat(4 * Math.ceil(1024 * 1024 / 3) + 4); },
      packet => { packet.groups[0].encoded = "A".repeat(4 * Math.ceil(16 * 1024 * 1024 / 3) + 4); },
    ];
    for (const mutate of mutations) {
      const input = await fixture(); mutate(input.packet);
      await rejects(() => materializeNativeIndividualResources(input.model, input.packet));
    }
    const input = await fixture();
    for (const packet of [null, {}, { directory: {}, groups: [] }]) {
      await rejects(() => materializeNativeIndividualResources(input.model, packet));
    }
  });
  await test("individual raw resources: abort preserves reason before and during async materialization", async () => {
    const input = await fixture(), before = structuredClone(input);
    for (const immediate of [true, false]) {
      const controller = new AbortController(), reason = new Error("intentional materialization abort");
      if (immediate) controller.abort(reason);
      const work = materializeNativeIndividualResources(input.model, input.packet, { signal: controller.signal });
      if (!immediate) controller.abort(reason);
      equal(await rejects(() => work, reason.message) === reason, true);
    }
    equal(input, before);
  });
  await test("individual raw resources: native errors and extraction failure/abort propagate unchanged", async () => {
    const invalid = await fixture(), original = invalid.packet.groups[1];
    const bytes = Uint8Array.from(atob(original.encoded), character => character.charCodeAt(0));
    new DataView(bytes.buffer).setInt16(4, 14, true);
    invalid.packet.groups[1] = await payload(bytes, "CAT1", {
      animation: 1, ballCount: 2, frameOffsets: original.frameOffsets,
    });
    const native = await rejects(() => materializeNativeIndividualResources(invalid.model, invalid.packet));
    equal(native.name, "NativeRawFrameCacheError");
    equal(native.code, 10);
    for (const abort of [false, true]) {
      const input = await fixture(), before = structuredClone(input);
      const clone = globalThis.structuredClone, reason = new Error("owned extraction interrupted");
      const controller = new AbortController();
      let copies = 0, failure;
      globalThis.structuredClone = value => {
        if (Array.isArray(value)) {
          copies++;
          if (abort) controller.abort(reason);
          else throw reason;
        }
        return clone(value);
      };
      try {
        await materializeNativeIndividualResources(input.model, input.packet, { signal: controller.signal });
      } catch (error) {
        failure = error;
      } finally {
        globalThis.structuredClone = clone;
      }
      equal(failure === reason, true);
      equal(copies > 0, true);
      equal(input, before);
    }
  });
  async function read(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${path}`);
    return response.json();
  }
  for (const species of ["cat", "dog"]) {
    await test(`individual raw resources: original ${species} reconstruction matches independent legacy API`, async () => {
      const catalog = await read("/api/catalog"), breed = catalog.breeds.find(row => row.species === species);
      const directory = await read(`/api/raw-frame-directory/${breed.id}`);
      const groups = await Promise.all([0, 1].map(index => read(`/api/raw-frames/${breed.id}?animation=${index}`)));
      const legacy = await Promise.all([0, 1].map(index => read(`/api/texture-model/${breed.id}?animation=${index}`)));
      const ids = [legacy[1].resourceFrameIds.at(-1), legacy[0].resourceFrameIds[0],
        legacy[1].resourceFrameIds.at(-1), legacy[0].resourceFrameIds.at(-1)];
      const selections = [[1, legacy[1].frames.length - 1], [0, 0],
        [1, legacy[1].frames.length - 1], [0, legacy[0].frames.length - 1]];
      const reference = structuredClone(legacy[0]);
      for (const field of ["frames", "frameHeadings", "rawFrames", "frameRotations", "frameFlags"]) {
        reference[field] = selections.map(([group, local]) => structuredClone(legacy[group][field][local]));
      }
      reference.sizing.changes = selections.map(([group, local]) => structuredClone(legacy[group].sizing.changes[local]));
      reference.resourceFrameIds = [...ids]; reference.frameIds = [...ids]; reference.animation = null;
      const model = structuredClone(reference);
      delete model.rawFrames; delete model.frameRotations; delete model.frameFlags; delete model.sizing.changes;
      const packet = { directory, groups }, before = structuredClone({ model, packet });
      const result = await materializeNativeIndividualResources(model, packet);
      equal(Object.keys(result.model).sort(), Object.keys(reference).sort());
      for (const key of Object.keys(reference)) equal(result.model[key], reference[key]);
      equal({ model, packet }, before);
      const state = result.resources.assertBalanced();
      equal([state.acquisitions, state.releases, state.loads], [4, 4, 2]);
    });
  }
}
