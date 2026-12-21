import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { playerPackage } from "../../web/petz/player/package.js";
import { playerHex, HexFileError } from "../../web/petz/player/hex.js";
import { playerDefinitions } from "../../web/petz/player/saved-colors.js";
import { CHECK_PALETTE, paletteBitmap, makeHexedBreed } from "./custom-breed-fixture.mjs";
import { gameFilesAvailable, gameFile } from "./game-files.mjs";

const image = "data:image/png;base64,AA==";
const wallpaper = "data:image/jpeg;base64,AQ==";
const keys = ["turn", "turnBack", "idle", "walk", "rest", "pet", "play", "drink"]
  .flatMap(key => [key, key + "Left"]).concat("walkUp", "walkDown", "carry");
function fixture() {
  const frame = { width: 120, height: 104, anchor: 60, columns: 3, count: 8, image, model: "private-model" };
  const clips = Object.fromEntries(keys.map(key => [key, { ...frame, travel: "private-motion" }]));
  for (const side of ["", "Left"]) {
    clips["turn" + side].count = 9;
    clips["turnBack" + side].count = 9;
    clips["idle" + side].count = 17;
    Object.assign(clips["walk" + side], { travel: [0, 2, 6, 10, 20, 26, 29, 30], entry: 2, exit: 5 });
    Object.assign(clips["play" + side], { reach: 30, contact: 4 });
    Object.assign(clips["drink" + side], { reach: 24, count: 22 });
  }
  clips.walkUp = { ...clips.walk };
  clips.walkDown = { ...clips.walk };
  Object.assign(clips.carry, { grip: [45, 52, 60, 62, 61, 60, 52, 45], entry: 2, exit: 5 });
  return { clips: { ...clips, extra: "private-clip" }, toys: [image, image, image, "private-toy"],
    file: "private-save", name: "private-name", appearance: { adult: "private-layers" },
    notices: ["private-texture.bmp"], custom: { bytes: "private-breed" }, paletteOverride: ["private-palette"] };
}

test("the sandboxed block contains the whole offline document with only selected pictures and playback cues", () => {
  for (const size of [400, 500, 600]) {
    const { html, block } = playerPackage(fixture(), size === 400 ? null : wallpaper, size);
    assert.ok(block.startsWith('<iframe title="Petz Player" sandbox="allow-scripts"'));
    assert.ok(block.includes(`width="${size}" height="${size}"`));
    const encoded = block.match(/srcdoc="([^"]*)"><\/iframe>$/)[1];
    assert.doesNotMatch(block, /[^ -~]/);
    const decoded = encoded.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
    assert.equal(decoded, html);
    assert.equal(html.includes(wallpaper), size !== 400);
    assert.equal(html.split(image).length - 1, keys.length + 3);
    assert.doesNotMatch(html, /private-|[.]pet\b|https?:|fetch\(|XMLHttpRequest|localStorage|indexedDB/);
    assert.match(html, /default-src 'none'/);
  }
});

test("player packages reject private data and unusable movement cues", () => {
  for (const [key, fields] of [
    ["turnLeft", { anchor: "private-model" }],
    ["walk", { travel: [0, 2, 6, "private-motion", 20, 26, 29, 30] }],
    ["walkLeft", { travel: [0, 2, 6] }],
    ["walk", { entry: 5, exit: 5 }],
    ["walk", { travel: [0, 0, 0, 10, 20, 30, 30, 30] }],
    ["playLeft", { contact: 8 }],
    ["drink", { reach: Infinity }],
    ["carry", { grip: [1, 2, 3, 4, 5, 6, 7, "private-motion"] }],
  ]) {
    const source = fixture();
    Object.assign(source.clips[key], fields);
    assert.throws(() => playerPackage(source, null, 400), RangeError);
  }
});

async function widget(alpha = 255) {
  const source = fixture();
  for (const key of keys) source.clips[key].image = "data:image/png;base64," + btoa(key);
  const { html } = playerPackage(source, null, 400);
  const poses = [];
  const ctx = {
    scale() {}, clearRect() {}, fillText() {}, beginPath() {}, ellipse() {}, fill() {},
    getImageData() { return { data: [0, 0, 0, alpha] }; },
    drawImage(key, sx, sy, width, height, x, y, w) {
      if (w > 1) poses.push({ key, index: sx / width + 3 * sy / height, center: x + w / 2, y });
    },
  };
  let stage, frame;
  const root = { style: {}, replaceChildren(canvas) { stage = canvas; } };
  await runInNewContext(html.match(/<script>([\s\S]+)<\/script>/)[1], {
    atob, Blob, createImageBitmap: blob => blob.text(),
    Math: Object.assign(Object.create(Math), { random: () => 0.5 }),
    document: { querySelector: () => root, createElement: () => ({
      style: {}, setAttribute() {}, append() {}, getContext: () => ctx, setPointerCapture() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }),
    }) },
    performance: { now: () => 0 }, requestAnimationFrame(callback) { frame = callback; },
  });
  let now = 0;
  function advance(ms) {
    for (let time = 0; time < ms; time += 25) frame(now += 25);
  }
  return { stage, poses, advance };
}

test("the exported player turns through the front and repeats only the middle of a walk", async () => {
  const { stage, poses, advance } = await widget();
  stage.onkeydown({ key: "ArrowLeft", preventDefault() {} });
  advance(1750);
  const actions = poses.map(p => p.key).filter((key, i) => key !== poses[i - 1]?.key);
  assert.deepEqual(actions, ["idle", "turn", "turnLeft", "walkLeft", "turnLeft", "idleLeft"]);
  assert.ok(poses.some(p => p.key === "turn" && p.index === 0));
  const walk = poses.filter(p => p.key === "walkLeft");
  const indices = walk.map(p => p.index).filter((index, i) => index !== walk[i - 1]?.index);
  assert.deepEqual(indices.slice(0, 10), [0, 1, 2, 3, 4, 2, 3, 4, 5, 6]);
  assert.ok(walk.every((p, i) => !i || p.center <= walk[i - 1].center));
  assert.equal(poses.at(-1).center, 120);
});

test("a stroke keeps petting while a still press lifts, loops and lands even on lost capture", async () => {
  const { stage, poses, advance } = await widget();
  const press = { pointerId: 1, button: 0, isPrimary: true, clientX: 200, clientY: 222 };
  stage.onpointerdown(press);
  for (let i = 0; i < 9; i++) {
    stage.onpointermove({ ...press, clientX: i % 2 ? 180 : 220 });
    advance(125);
  }
  assert.equal(poses.at(-1).key, "pet");
  assert.ok(!poses.some(p => p.key === "carry"));
  stage.onpointerup(press);
  stage.onpointerdown(press);
  advance(450);
  assert.equal(poses.at(-1).key, "pet");
  advance(100);
  assert.equal(poses.at(-1).key, "carry");
  stage.onpointermove({ ...press, clientX: 290, clientY: 42 });
  advance(800);
  const held = poses.slice(-12);
  assert.ok(held.every(p => p.center === 290 && p.index >= 2 && p.index < 5));
  stage.onlostpointercapture(press);
  advance(500);
  const landed = poses.at(-1);
  assert.equal(landed.key, "idle");
  assert.ok(landed.y > held.at(-1).y);
  assert.ok(poses.some(p => p.key === "carry" && p.index === 7));
});

test("right-drag picks up immediately and an early release reverses the lift", async () => {
  const { stage, poses, advance } = await widget();
  const press = { pointerId: 2, button: 2, isPrimary: true, clientX: 200, clientY: 222 };
  stage.onpointerdown(press);
  advance(75);
  assert.equal(poses.at(-1).key, "carry");
  stage.onpointerup(press);
  advance(500);
  assert.ok(poses.filter(p => p.key === "carry").every(p => p.index < 2));
  assert.equal(poses.at(-1).key, "idle");
});

test("a tap through transparent padding calls the pet and the walk faces the destination", async () => {
  const { stage, poses, advance } = await widget(0);
  stage.onpointerdown({ button: 0, isPrimary: true, clientX: 200, clientY: 210 });
  advance(900);
  assert.ok(poses.some(p => p.key === "turnBack" && p.index === 6));
  assert.ok(poses.some(p => p.key === "walkUp"));
  assert.ok(poses.every(p => p.key !== "pet" && p.key !== "carry"));
});

test("a curious pet can follow recent pointer movement and rest when left alone", async () => {
  const { stage, poses, advance } = await widget();
  advance(2300);
  stage.onpointermove({ isPrimary: true, clientX: 287, clientY: 230 });
  advance(1700);
  assert.ok(poses.some(p => p.key === "walk"));
  assert.equal(poses.at(-1).center, 287);
  advance(3200);
  assert.ok(poses.some(p => p.key === "rest"));
});

test("arbitrary markup and file references cannot become player assets", () => {
  assert.throws(() => playerPackage(fixture(), null, '400"><script>'));
  for (const invalid of ["data:image/svg+xml;base64,AA==", image + "</script>", "file.pet", "blob:photo"]) {
    const source = fixture();
    assert.throws(() => playerPackage(source, invalid, 400));
    source.clips.walk.image = invalid;
    assert.throws(() => playerPackage(source, null, 400));
  }
});

const pet = { species: "cat", adult: "[Species]\n1\n[Palette]\nCool\n[Texture List]\n\\Art\\Textures\\Coat.bmp 1\nEye.bmp 0 256 256" };
const bitmap = name => new File([paletteBitmap(CHECK_PALETTE)], name);

test("Petz Player resolves a palette separately from texture names, without fetching missing files", async () => {
  const textures = [bitmap("COAT.BMP"), bitmap("eye.bmp"), bitmap("extra.bmp")];
  const hex = await playerHex(pet, { palette: bitmap("Other.bmp"), textures, enableTransparency: true, texturedIrises: true });
  assert.equal(hex.paletteOverride.length, 256);
  assert.equal(hex.paletteOverride[140], "#ff00c8");
  assert.equal(hex.texturedIrises && hex.enableTransparency, true);
  assert.deepEqual([...hex.pictures.keys()], ["COAT", "EYE"]);
  assert.deepEqual(hex.pictures.get("EYE"), paletteBitmap(CHECK_PALETTE));
  assert.equal(hex.notices.length, 1);
  assert.match(hex.notices[0], /extra\.bmp/);
  const missing = await playerHex(pet, {});
  assert.match(missing.notices[0], /Cool\.bmp/);
  assert.equal(missing.pictures.size, 0);
});

test("Petz Player checks the companion file bounds and rejects ambiguous or damaged bitmaps", async () => {
  const damaged = new File(["bad"], "coat.bmp");
  const large = { size: 8 * 1024 * 1024 + 1, name: "Large.bmp", arrayBuffer: () => assert.fail("oversize file read") };
  for (const options of [{ palette: damaged }, { textures: [damaged] }, { palette: large }, { breed: damaged },
    { textures: [bitmap("coat.bmp"), bitmap("COAT.bmp")] }, { textures: Array(65).fill(damaged) },
    { textures: Array(4).fill(large) }]) await assert.rejects(playerHex(pet, options), HexFileError);
});

test("Petz Player uses a breed's embedded bitmaps and declaration, with explicit files and the save taking priority",
  { skip: !gameFilesAvailable && "Imported resources unavailable" }, async () => {
    const bytes = makeHexedBreed(gameFile("Resource/Catz/Calico.cat"), {
      parentName: "Calico", name: "Hexcat", id: 21001, lnz: { CA: text => text + "\r\n[Palette]\r\nWarm\r\n" },
    });
    const breed = new File([bytes], "Hexcat.cat");
    const hex = await playerHex(pet, { breed });
    assert.equal(hex.custom.parent, "Calico");
    assert.ok(hex.pictures.has("JESTER"));
    assert.match(hex.notices[0], /Cool\.bmp/);
    const override = await playerHex({ species: "cat", adult: "[Species]\n1\n[Texture List]\nJester.bmp 0" },
      { breed, textures: [bitmap("jester.bmp")] });
    assert.deepEqual(override.pictures.get("JESTER"), paletteBitmap(CHECK_PALETTE));
    assert.match(override.notices[0], /Warm\.bmp/);
    await assert.rejects(playerHex({ species: "dog", adult: "[Species]\n2" }, { breed }), /breed file for this dog/);
  });

test("player definition overrides apply to base and added balls before saved paint", () => {
  const text = ["[Ballz Info]", "15 1 0 0 1 0 0 -1", "[Add Ball]", "0 1 2 3 25 1 0 1 0 0 9 0 0",
    "[Color Info Override]", "0 60 0 1", "1 30 0 0", "1 40", "[Outline Color Override]", "1 9",
    "[Add Ball Override]", "1 -5 6 7", "[Fuzz Override]", "0 3"].join("\n");
  const { adult, juvenile } = playerDefinitions({ appearance: { adult: { text }, juvenile: { text },
    ballColors: new Map([[0, 75]]), eyelidOverride: null } });
  assert.equal(adult, juvenile);
  assert.match(adult, /75 1 0 3 1 0 0 1\n/);
  assert.match(adult, /0 -5 6 7 40 248 0 1 0 0 9 0 0 0\n/);
});
