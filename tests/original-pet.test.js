import { ORIGINAL_SAVE_KEY, originalPetFromInspection, validateOriginalPet } from "/original-pet.js";
import { resourceBreed, loadIndividualModel, loadIndividualFrames } from "/individual-model.js";
import { createIndividualResourceFixture } from "/tests/native-individual-resources.test.js";

const results = [];
const catalog = { breeds: [
  { id: "cat-test", species: "cat", name: "Calico" },
  { id: "dog-test", species: "dog", name: "Scottie" },
], scenes: [{ id: "room", name: "Family Room" }] };
const inspection = () => ({
  scope: "pet-appearance", payloadChecksumVerified: true, formatVersion: "0x0acb0003",
  name: "Fixture", species: "cat", breedName: "Calico",
  biorhythms: [62, 13, 50, 0, 0, 0, 10, 0, 12].map((value, index) => ({ index, value })),
  appearance: { adult: { text: "[Ballz Info]\n; adult" }, juvenile: { text: "[Ballz Info]\n; child" } },
});
function assert(value, message) { if (!value) throw new Error(message); }
async function rejects(work, text) {
  let caught;
  try { await work(); } catch (cause) { caught = cause; }
  assert(caught && (!text || caught.message.includes(text)), `Expected rejection: ${text || ""}`);
}
async function test(name, work) {
  try { await work(); results.push(`PASS ${name}`); }
  catch (cause) { results.push(`FAIL ${name}: ${cause.message}`); }
}
async function loaderFixture(frameIds = null) {
  const result = await createIndividualResourceFixture(frameIds ?? [0, 1]);
  if (frameIds === null) {
    result.model.animation = 0;
    result.model.frameIds = null;
  }
  return result;
}

await test("separate slot, saved snapshots and explicit prototype happiness", () => {
  const source = inspection(), before = JSON.stringify(source);
  const pet = originalPetFromInspection(source, catalog, "room");
  assert(ORIGINAL_SAVE_KEY === "petz-online.original-copy.v1" &&
    ORIGINAL_SAVE_KEY !== "petz-online.prototype.v1", "Prototype slot reused");
  assert(pet.kind === "original-copy" && pet.energy === 62 && pet.fullness === 13 &&
    pet.happiness === 85 && pet.original.brainValues.join() === "62,13,50,0,0,0,10,0,12", "Snapshot mapping changed");
  pet.fullness = 99;
  assert(pet.original.brainValues[1] === 13 && JSON.stringify(source) === before, "Import mutated original snapshots");
  assert(validateOriginalPet(JSON.parse(JSON.stringify(pet)), catalog).name === "Fixture", "Roundtrip failed");
  assert(!("picture" in pet.original) && !("rawHeaderHex" in pet.original), "Unneeded file bytes retained");
});
await test("header-only and unverified appearances cannot create a playable copy", async () => {
  for (const patch of [{ scope: "load-info-header" }, { payloadChecksumVerified: false }, { appearance: null },
    { biorhythms: null }, { formatVersion: "old" }]) {
    await rejects(() => originalPetFromInspection({ ...inspection(), ...patch }, catalog, "room"));
  }
});
await test("resource matching is case-insensitive but never guesses or crosses species", async () => {
  assert(resourceBreed(catalog, "cat", "cALICO").id === "cat-test", "Case matching failed");
  for (const [species, name] of [["dog", "Calico"], ["cat", "Unknown"], ["cat", "Calico.cat"]]) {
    await rejects(() => resourceBreed(catalog, species, name), "No unique");
  }
  await rejects(() => resourceBreed({ ...catalog, breeds: [...catalog.breeds, catalog.breeds[0]] },
    "cat", "Calico"), "No unique");
});
await test("invalid persisted schema never falls back to a prototype pet", async () => {
  const good = originalPetFromInspection(inspection(), catalog, "room");
  for (const patch of [{ version: 2 }, { kind: undefined }, { species: "dog" }, { breedId: "missing" },
    { sceneId: "missing" }, { name: "" }, { name: " " }, { name: "x".repeat(256) },
    { x: NaN }, { x: 89 }, { x: 935 }, { y: 479 }, { y: 731 },
    { energy: -1 }, { fullness: 101 }, { happiness: Infinity }, { original: null }]) {
    await rejects(() => validateOriginalPet({ ...good, ...patch }, catalog), "invalid");
  }
  for (const patch of [{ adult: "" }, { adult: "x\0x" }, { juvenile: [] },
    { juvenile: "x".repeat(262145) }, { brainValues: [] }, { brainValues: Array(9).fill(12.5) },
    { brainValues: Array(9).fill(101) }]) {
    await rejects(() => validateOriginalPet({ ...good, original: { ...good.original, ...patch } }, catalog), "invalid");
  }
});
await test("exact schema bounds, long names and text limits remain supported", () => {
  const pet = originalPetFromInspection(inspection(), catalog, "room");
  for (const edge of [0, 100]) {
    validateOriginalPet({ ...pet, name: "x".repeat(255), x: edge ? 934 : 90, y: edge ? 730 : 480,
      fullness: edge, energy: edge, happiness: edge,
      original: { ...pet.original, adult: "x".repeat(262144), brainValues: Array(9).fill(edge) } }, catalog);
  }
});
await test("shared loader sends definitions, animation and resource mode, not pet state", async () => {
  const original = globalThis.fetch;
  const calls = [], fixture = await loaderFixture();
  try {
    globalThis.fetch = async (url, options) => {
      calls.push({ url, options });
      return new Response(JSON.stringify(fixture));
    };
    const loaded = await loadIndividualModel("cat-test", "adult", "child", 0);
    assert(loaded.base.baseBallCount === 2 && loaded.pixels.size === 0, "Wrong loader result");
    loaded.rawResources.assertBalanced();
    assert(calls.length === 1 && calls[0].url === "/api/individual-preview/cat-test" &&
      calls[0].options.body === '{"adult":"adult","juvenile":"child","animation":0,"rawResources":true}', "Unexpected transferred fields");
    const controller = new AbortController();
    controller.abort();
    await rejects(() => loadIndividualModel("cat-test", "a", "b", 1, controller.signal));
    assert(calls.length === 1, "Aborted load still made a request");
  } finally { globalThis.fetch = original; }
});
await test("shared loader surfaces HTTP, response shape and bad PNG errors", async () => {
  const original = globalThis.fetch, fixture = await loaderFixture();
  try {
    for (const response of [
      () => new Response('{"error":"Missing texture"}', { status: 422 }),
      () => new Response("{}"),
      () => new Response(JSON.stringify({ ...fixture, textures: [{ key: "0:65", png: "not base64!" }] })),
      () => new Response(JSON.stringify({ model: {}, textures: Array(65).fill({}) })),
    ]) {
      globalThis.fetch = async () => response();
      await rejects(() => loadIndividualModel("cat-test", "adult", "child", 0));
    }
  } finally { globalThis.fetch = original; }
});

await test("individual loading rejects absent resources and mismatched returned selections", async () => {
  const original = globalThis.fetch;
  try {
    for (const [model, packet, message] of [
      [{ animation: 0 }, {}, "requires original raw resources"],
      [{ animation: 1 }, { rawResources: {} }, "selection does not match"],
      [{ resourceFrameIds: [1, 0] }, { rawResources: {} }, "selection does not match"],
    ]) {
      globalThis.fetch = async () => new Response(JSON.stringify({ model, textures: [], ...packet }));
      await rejects(() => model.resourceFrameIds
        ? loadIndividualFrames("cat-test", "a", "b", [0, 1])
        : loadIndividualModel("cat-test", "a", "b", 0), message);
    }
  } finally { globalThis.fetch = original; }
});

await test("individual frame loader preserves order, bounds and definition-only transfer", async () => {
  const original = globalThis.fetch;
  const calls = [];
  try {
    globalThis.fetch = async (url, options) => {
      calls.push(JSON.parse(options.body));
      return new Response(JSON.stringify(await loaderFixture(calls.at(-1).frameIds)));
    };
    await loadIndividualFrames("cat-test", "adult", "child", [2, 0, 2]);
    assert(JSON.stringify(calls[0]) === '{"adult":"adult","juvenile":"child","frameIds":[2,0,2],"rawResources":true}',
      "Frame request changed order or included animation/pet state");
    await loadIndividualFrames("cat-test", "a", "b", Array(256).fill(1));
    for (const invalid of [[], Array(257).fill(1), [-1], [1.5], [true], [0x40000000], null]) {
      await rejects(() => loadIndividualFrames("cat-test", "a", "b", invalid), "256");
    }
    const controller = new AbortController();
    controller.abort();
    await rejects(() => loadIndividualFrames("cat-test", "a", "b", [1], controller.signal));
    assert(calls.length === 2, "Rejected frame load made a network request");
  } finally { globalThis.fetch = original; }
});

await test("decoded textures reject duplicates and excessive dimensions and always close bitmaps", async () => {
  const originalFetch = globalThis.fetch, originalBitmap = globalThis.createImageBitmap;
  const fixture = await loaderFixture();
  let closed = 0;
  const png = async width => {
    const canvas = new OffscreenCanvas(width, 1);
    canvas.getContext("2d").fillRect(0, 0, width, 1);
    return btoa(String.fromCharCode(...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())));
  };
  try {
    globalThis.createImageBitmap = async (...args) => {
      const image = await originalBitmap(...args), close = image.close;
      image.close = () => { closed++; close.call(image); };
      return image;
    };
    const tile = { key: "0:65", png: await png(2) };
    let textures = [tile];
    globalThis.fetch = async () => new Response(JSON.stringify({ ...fixture, textures }));
    const loaded = await loadIndividualModel("cat-test", "a", "b", 0);
    assert(loaded.pixels.get("0:65").width === 2 && closed === 1, "Decoded tile was not closed/retained as pixels");
    textures = [tile, tile];
    await rejects(() => loadIndividualModel("cat-test", "a", "b", 0), "duplicate");
    assert(closed === 2, "Duplicate failure leaked an earlier bitmap");
    textures = [{ key: "0:65", png: await png(257) }];
    await rejects(() => loadIndividualModel("cat-test", "a", "b", 0), "dimensions");
    assert(closed === 3, "Oversized bitmap was not closed");
    textures = [tile];
    const controller = new AbortController();
    const decode = globalThis.createImageBitmap;
    globalThis.createImageBitmap = async (...args) => {
      const image = await decode(...args);
      controller.abort();
      return image;
    };
    await rejects(() => loadIndividualModel("cat-test", "a", "b", 0, controller.signal));
    assert(closed === 4, "Cancelled decoding leaked a bitmap");
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.createImageBitmap = originalBitmap;
  }
});

const failed = results.filter(line => line.startsWith("FAIL")).length;
document.getElementById("results").textContent = `${results.join("\n")}\n\n${results.length - failed} passed; ${failed} failed`;
document.body.dataset.testStatus = failed ? "failed" : "passed";
