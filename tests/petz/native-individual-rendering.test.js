import { loadIndividualModel, loadIndividualFrames, individualRenderer, resourceBreed } from "/petz/individual-model.js";
import { readPetAppearance } from "/petz/pet-save.js";
import { projectModel } from "/shared/renderer.js";
import { rawAttachmentModel } from "/petz/texture-body.js";
import { normalizePetzAngle } from "/petz/motion.js";

const decode = value => Uint8Array.from(atob(value), byte => byte.charCodeAt(0));
const canonical = value => {
  if (ArrayBuffer.isView(value)) return Array.from(value);
  if (Array.isArray(value)) return value.map(canonical);
  if (value instanceof Map) return [...value].map(([key, item]) => [key, canonical(item)]);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
};

export default async function runNativeIndividualRenderingTests(test, equal, assert) {
  const same = (actual, expected) => equal(canonical(actual), canonical(expected));
  async function read(url, options) {
    const response = await fetch(url, options);
    assert(response.ok, `HTTP ${response.status}: ${url}`);
    return response;
  }
  async function legacy(pet, selection) {
    const response = await read(`/api/individual-preview/${pet.breed.id}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adult: pet.adult, juvenile: pet.juvenile, ...selection }),
    });
    const packet = await response.json();
    assert(!Object.hasOwn(packet, "rawResources"), "Legacy oracle unexpectedly used native materialization");
    assert(Array.isArray(packet.model.rawFrames), "Legacy oracle omitted decoded frames");
    return packet;
  }
  // Decode oracle PNGs independently: never route a legacy response through the loader under test.
  async function textures(packet) {
    const pixels = new Map(), textureSources = new Map();
    for (const texture of packet.textures) {
      const image = await createImageBitmap(new Blob([decode(texture.png)], { type: "image/png" }));
      try {
        const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
        context.drawImage(image, 0, 0);
        pixels.set(texture.key, context.getImageData(0, 0, image.width, image.height));
      } finally { image.close(); }
      if (texture.source) {
        textureSources.set(Number(texture.key.split(":")[0]), {
          width: texture.source.width, height: texture.source.height,
          indices: decode(texture.source.indices), remaps: decode(texture.source.remaps),
        });
      }
    }
    return { pixels, textureSources };
  }
  function samePixels(actual, expected, label) {
    equal([actual.width, actual.height], [expected.width, expected.height]);
    assert(actual.data.length === expected.data.length &&
      actual.data.every((value, index) => value === expected.data[index]), `${label}: RGBA bytes differ`);
  }
  async function observe(work) {
    const original = globalThis.fetch, calls = [], packets = [];
    try {
      globalThis.fetch = async (url, options) => {
        calls.push({ url: String(url), method: options?.method, body: JSON.parse(options?.body || "null") });
        assert(String(url).startsWith("/api/individual-preview/"),
          `Unexpected secondary request (BHD/BDT must come from the packet): ${url}`);
        const response = await original(url, options);
        const packet = await response.clone().json();
        packets.push(packet);
        return response;
      };
      return { loaded: await work(), calls, packets };
    } finally { globalThis.fetch = original; }
  }
  async function rejection(work) {
    let error;
    try { await work(); } catch (caught) { error = caught; }
    assert(error instanceof Error, "Invalid/aborted native load silently succeeded");
    return error;
  }
  const pets = new Map();
  await test("individual native rendering: read-only original saved cat/dog definitions", async () => {
    const catalog = await (await read("/api/catalog")).json();
    const samples = await (await read("/api/pet-samples")).json();
    for (const sample of samples.pets) {
      const inspection = await readPetAppearance(await (await read(`/api/pet-samples/${encodeURIComponent(sample.id)}`)).blob());
      assert(inspection.payloadChecksumVerified, "Original sample checksum was not verified");
      if (pets.has(inspection.species)) continue;
      const breed = resourceBreed(catalog, inspection.species, inspection.breedName);
      pets.set(inspection.species, {
        breed, adult: inspection.appearance.adult.text, juvenile: inspection.appearance.juvenile.text,
      });
    }
    equal([...pets.keys()].sort(), ["cat", "dog"]);
  });

  for (const species of ["cat", "dog"]) {
    let pet, animation, explicit, oracleTextures;
    await test(`individual native rendering: ${species} actual animation fetch and exact legacy restoration`, async () => {
      pet = pets.get(species);
      assert(pet, `Missing saved ${species} sample`);
      const expected = await legacy(pet, { animation: 1 });
      const result = await observe(() => loadIndividualModel(pet.breed.id, pet.adult, pet.juvenile, 1));
      equal(result.calls, [{
        url: `/api/individual-preview/${pet.breed.id}`, method: "POST",
        body: { adult: pet.adult, juvenile: pet.juvenile, animation: 1, rawResources: true },
      }]);
      const packet = result.packets[0];
      assert(packet.rawResources?.directory && packet.rawResources.groups.length === 1, "Missing packed animation resources");
      for (const field of ["rawFrames", "frameRotations", "frameFlags"]) {
        assert(!Object.hasOwn(packet.model, field), `Compact response retained ${field}`);
      }
      assert(!Object.hasOwn(packet.model.sizing, "changes"), "Compact response retained decoded sizing changes");
      same(result.loaded.base, expected.model);
      same(packet.textures, expected.textures);
      oracleTextures = await textures(expected);
      equal([...result.loaded.pixels.keys()], [...oracleTextures.pixels.keys()]);
      for (const [key, image] of oracleTextures.pixels) samePixels(result.loaded.pixels.get(key), image, key);
      same(result.loaded.textureSources, oracleTextures.textureSources);
      const state = result.loaded.rawResources.assertBalanced();
      equal([state.loads, state.allocations, state.acquisitions, state.releases],
        [1, 1, expected.model.resourceFrameIds.length, expected.model.resourceFrameIds.length]);
      animation = { ...result, expected };
    });

    await test(`individual native rendering: ${species} repeated reordered cross-group frame fetch`, async () => {
      assert(animation, "Animation fixture did not load");
      const second = await legacy(pet, { animation: 2 });
      const firstIds = animation.expected.model.resourceFrameIds, secondIds = second.model.resourceFrameIds;
      assert(firstIds.length > 1 && secondIds.length > 0, "Original animation groups are empty");
      assert(!firstIds.includes(secondIds[0]), "Cross-group selection did not cross groups");
      const frameIds = [secondIds[0], firstIds[1], firstIds[0], secondIds[0], firstIds[1]];
      const expected = await legacy(pet, { frameIds });
      const result = await observe(() => loadIndividualFrames(pet.breed.id, pet.adult, pet.juvenile, frameIds));
      equal(result.calls, [{
        url: `/api/individual-preview/${pet.breed.id}`, method: "POST",
        body: { adult: pet.adult, juvenile: pet.juvenile, frameIds, rawResources: true },
      }]);
      equal(result.packets[0].rawResources.groups.length, 2);
      same(result.loaded.base, expected.model);
      equal(result.loaded.base.frameIds, frameIds);
      equal(result.loaded.base.resourceFrameIds, frameIds);
      for (const field of ["rawFrames", "frameRotations", "frameFlags"]) {
        assert(!Object.hasOwn(result.packets[0].model, field), `Compact trace retained ${field}`);
        same(result.loaded.base[field][0], result.loaded.base[field][3]);
      }
      assert(!Object.hasOwn(result.packets[0].model.sizing, "changes"), "Compact trace retained size records");
      same(result.loaded.base.sizing.changes[0], result.loaded.base.sizing.changes[3]);
      same(result.packets[0].textures, expected.textures);
      const state = result.loaded.rawResources.assertBalanced();
      equal([state.loads, state.allocations, state.acquisitions, state.releases],
        [2, 2, frameIds.length, frameIds.length]);
      explicit = { ...result, expected };
    });

    for (const [age, fatness] of [[0, 0], [12, 50], [56, 100], [100, 50]]) {
      for (const selection of ["animation", "trace"]) {
        await test(`individual native rendering: ${species} ${selection} age ${age} fatness ${fatness} exact draw parity`, () => {
          const fixture = selection === "animation" ? animation : explicit;
          assert(fixture && oracleTextures, "Native/oracle fixture did not load");
          const { loaded, expected } = fixture;
          const before = JSON.stringify(loaded.base), expectedBefore = JSON.stringify(expected.model);
          const trace = selection === "trace" ? {
            frameIds: loaded.base.frameIds.slice(),
            motionFrames: loaded.base.frameIds.map((_, index) => ({ yaw: index * 3, step: index ? 2 : 0 })),
            frameGlueBalls: loaded.base.frameIds.map((_, index) => index ? loaded.base.defaultGlueBall : null),
          } : null;
          const options = selection === "animation" ? {
            eyelids: { leftClosure: 20, rightClosure: 30, leftSlant: 10, rightSlant: -5 },
            gaze: { mode: 0 }, depthOrder: true, shading: true,
          } : {};
          const actual = individualRenderer(loaded.base, loaded.pixels, age, fatness, trace,
            { ...options, textureSources: loaded.textureSources });
          const reference = individualRenderer(expected.model, oracleTextures.pixels, age, fatness, trace,
            { ...options, textureSources: oracleTextures.textureSources });
          assert(actual.rawResources === loaded.rawResources, "Renderer dropped the native cache owner");
          assert(!Object.hasOwn(reference, "rawResources"), "Legacy oracle unexpectedly owns a native cache");
          equal(actual.preparedGeometryCache !== null, true);
          equal(reference.preparedGeometryCache, null);
          const sourceBeforeDraw = loaded.rawResources.diagnostics();
          const storedFrames = actual.model.frames, storedRows = storedFrames.slice();
          // Same-page lookup identity makes full fur/line pixels deterministic without seeding crypto.
          assert(actual.fur === reference.fur && actual.lineFur === reference.lineFur,
            "Pixel oracle must share the persistent native surface lookups");
          same(actual.model, reference.model);
          assert(actual.model.frameRadii.length === loaded.base.frames.length, "Actual renderer omitted native radii");
          same([...actual.traces].map(([id, value]) => [id, value.trace]),
            [...reference.traces].map(([id, value]) => [id, value.trace]));
          same(actual.eyelids, reference.eyelids);
          const context = new OffscreenCanvas(480, 400).getContext("2d");
          const readPixels = () => context.getImageData(0, 0, 480, 400);
          const last = actual.model.frames.length - 1;
          for (const frame of [0, last, Math.floor(last / 2), 0]) {
            same(projectModel(actual.model, 0, 0, 1, frame), projectModel(reference.model, 0, 0, 1, frame));
            for (const textured of [false, true]) {
              reference.draw(context, frame, textured, { viewScale: 0.75 });
              const pixels = readPixels();
              actual.draw(context, frame, textured, { viewScale: 0.75 });
              const rendered = readPixels();
              samePixels(rendered, pixels, `${species}/${selection}/${frame}/${textured}`);
              assert(rendered.data.some((value, index) => index % 4 === 3 && value > 0), "Draw produced an empty canvas");
              same(actual.paintballStats, reference.paintballStats);
            }
          }
          equal(JSON.stringify(loaded.base), before);
          equal(JSON.stringify(expected.model), expectedBefore);
          assert(actual.model.frames === storedFrames &&
            storedRows.every((row, index) => row === actual.model.frames[index]),
          "Drawing persisted borrowed cache rows into the model timeline");
          const sourceAfterDraw = loaded.rawResources.diagnostics();
          const cold = new Set([0, last, Math.floor(last / 2)].map(frame =>
            loaded.base.resourceFrameIds[frame])).size;
          equal(sourceAfterDraw.acquisitions - sourceBeforeDraw.acquisitions, cold);
          equal(sourceAfterDraw.releases - sourceBeforeDraw.releases, cold);
          if (actual.preparedGeometryCache) {
            const cache = actual.preparedGeometryCache.snapshot();
            equal([cache.cold, cache.hits], [cold, 8 - cold]);
          }
          actual.dispose();
          actual.dispose();
          reference.dispose();
          equal([actual.disposed, reference.disposed], [true, true]);
          if (actual.preparedGeometryCache) {
            const final = actual.preparedGeometryCache.snapshot();
            equal(final.disposal, "native-owned-storage");
            equal([final.lifecycle.allocations.liveVectors, final.lifecycle.allocations.liveGeometry], [0, 0]);
            equal(Object.keys(final.lifecycle.retained), []);
            same(final.lifecycle.teardown, {
              liveRetainedObjects: 0, liveFrames: 0, liveMemory: 0, liveScratch: 0, liveHandles: 0,
              freedRetainedObjects: 5, freedFrames: 4, freedMemories: 1, freedScratch: 1,
            });
          }
          let disposedError;
          try { actual.draw(context, 0); } catch (cause) { disposedError = cause; }
          assert(disposedError?.message.includes("disposed"), "Disposed renderer allowed another draw");
          loaded.rawResources.assertBalanced();
        });
      }
    }

    await test(`individual native rendering: ${species} traced cache eviction preserves yaw, glue and camera pixels`, async () => {
      const first = animation.loaded.base.resourceFrameIds;
      assert(first.length >= 4, "Original animation needs four distinct frames for eviction");
      const unique = [...first.slice(0, 4), explicit.loaded.base.resourceFrameIds[0]];
      equal(new Set(unique).size, 5);
      const frameIds = [...unique, unique[0], unique[4], unique[2]];
      const expected = await legacy(pet, { frameIds });
      const expectedPixels = await textures(expected);
      const { loaded } = await observe(() => loadIndividualFrames(pet.breed.id, pet.adult, pet.juvenile, frameIds));
      const trace = {
        frameIds: frameIds.slice(),
        motionFrames: frameIds.map((_, index) => ({ yaw: normalizePetzAngle(index * 37), step: index ? 37 : 0 })),
        frameGlueBalls: frameIds.map((_, index) => index % 3 ? loaded.base.defaultGlueBall : null),
      };
      const before = JSON.stringify(loaded.base), traceBefore = JSON.stringify(trace);
      const actual = individualRenderer(loaded.base, loaded.pixels, 56, 75, trace);
      const reference = individualRenderer(expected.model, expectedPixels.pixels, 56, 75, trace);
      const ownerBefore = loaded.rawResources.assertBalanced();
      const frames = actual.model.frames, rows = frames.slice();
      const originalFetch = globalThis.fetch;
      try {
        globalThis.fetch = () => { throw new Error("Traced cache drawing requested additional resources"); };
        const context = new OffscreenCanvas(480, 400).getContext("2d");
        for (let frame = 0; frame < frameIds.length; frame++) {
          for (const angle of [0, 35, -90]) {
            same(projectModel(actual.model, 0, angle, 1, frame),
              projectModel(reference.model, 0, angle, 1, frame));
            for (const textured of [false, true]) {
              reference.draw(context, frame, textured, { angle, viewScale: 0.75 });
              const pixels = context.getImageData(0, 0, 480, 400);
              actual.draw(context, frame, textured, { angle, viewScale: 0.75 });
              samePixels(context.getImageData(0, 0, 480, 400), pixels, `${species}/${frame}/${angle}/${textured}`);
              same(actual.paintballStats, reference.paintballStats);
            }
          }
        }
        const cache = actual.preparedGeometryCache.snapshot();
        equal([cache.cold, cache.hits], [6, 42]);
        const owner = loaded.rawResources.assertBalanced();
        equal([owner.acquisitions - ownerBefore.acquisitions, owner.releases - ownerBefore.releases], [6, 6]);
        assert(actual.model.frames === frames && rows.every((row, index) => row === frames[index]),
          "Traced drawing persisted borrowed cache rows");
        equal(JSON.stringify(loaded.base), before);
        equal(JSON.stringify(trace), traceBefore);
      } finally {
        globalThis.fetch = originalFetch;
        actual.dispose();
        reference.dispose();
      }
      const teardown = actual.preparedGeometryCache.snapshot().lifecycle.teardown;
      for (const field of ["liveRetainedObjects", "liveFrames", "liveMemory", "liveScratch", "liveHandles"]) {
        equal(teardown[field], 0);
      }
      loaded.rawResources.assertBalanced();
    });

    await test(`individual native rendering: ${species} malformed present trailer metadata rejects without legacy fallback`, async () => {
      const base = animation.loaded.base;
      for (const metadata of [{}, { frameTrailingBytes: [] },
        { frameTrailingBytes: base.frames.map(() => Array(base.baseBallCount).fill(256)) }]) {
        const error = await rejection(() => rawAttachmentModel(base, metadata));
        assert(error.message.includes("original trailing bytes"), "Invalid native metadata failed for the wrong reason");
      }
      equal(Object.hasOwn(base, "frameTrailingBytes"), false);
      equal(animation.loaded.nativeAddedPoseMetadata.frameTrailingBytes.length, base.frames.length);
    });

    await test(`individual native rendering: ${species} abort and malformed packet never fall back`, async () => {
      assert(animation, "Native packet fixture did not load");
      const original = globalThis.fetch;
      let requests = 0;
      try {
        globalThis.fetch = async () => { requests++; throw new Error("Unexpected fetch after pre-abort"); };
        const controller = new AbortController();
        controller.abort();
        for (const work of [
          () => loadIndividualModel(pet.breed.id, pet.adult, pet.juvenile, 1, controller.signal),
          () => loadIndividualFrames(pet.breed.id, pet.adult, pet.juvenile, [0], controller.signal),
        ]) equal((await rejection(work)).name, "AbortError");
        equal(requests, 0);
        for (const corrupt of [
          packet => { delete packet.rawResources; packet.model = structuredClone(animation.expected.model); },
          packet => { packet.rawResources = null; },
          packet => { packet.rawResources.groups = []; },
          packet => { packet.rawResources.directory.sha256 = "0".repeat(64); },
          packet => { packet.model.resourceFrameIds[0] = 0x3fffffff; },
        ]) {
          const packet = structuredClone(animation.packets[0]);
          corrupt(packet);
          requests = 0;
          globalThis.fetch = async () => { requests++; return Response.json(packet); };
          await rejection(() => loadIndividualModel(pet.breed.id, pet.adult, pet.juvenile, 1));
          equal(requests, 1);
        }
        const during = new AbortController();
        requests = 0;
        globalThis.fetch = async () => {
          requests++; during.abort();
          return Response.json(animation.packets[0]);
        };
        equal((await rejection(() =>
          loadIndividualModel(pet.breed.id, pet.adult, pet.juvenile, 1, during.signal))).name, "AbortError");
        equal(requests, 1);
      } finally { globalThis.fetch = original; }
    });
  }
}
