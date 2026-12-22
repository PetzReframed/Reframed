import test from "node:test";
import assert from "node:assert/strict";
import { mountPlayer } from "../../web/petz/player/player.js";
import { headingTo, turnPlan, walkYaws } from "../../web/petz/player/heading.js";
import { normalizePetzAngle, setNativeFudgerSwing, stepNativeFudger } from "../../web/petz/motion.js";
import { runInNewContext } from "node:vm";
import { playerPackage } from "../../web/petz/player/package.js";
import { playerHex, HexFileError } from "../../web/petz/player/hex.js";
import { playerDefinitions } from "../../web/petz/player/saved-colors.js";
import { CHECK_PALETTE, paletteBitmap, makeHexedBreed } from "./custom-breed-fixture.mjs";
import { gameFilesAvailable, gameFile } from "./game-files.mjs";

const image = "data:image/png;base64,AA==";
const wallpaper = "data:image/jpeg;base64,AQ==";
function fixture() {
  return { data: "H4sIAAAA", program: "H4sIBBBB", toys: [image, image, image, "private-toy"],
    hand: { image, hotspotX: 13, hotspotY: 25, name: "private-file" },
    file: "private-save", name: "private-name", appearance: { adult: "private-layers" },
    notices: ["private-texture.bmp"], custom: { bytes: "private-breed" }, paletteOverride: ["private-palette"] };
}

test("the sandboxed block contains the same offline program, visual data and selected pictures", () => {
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
    assert.equal(html.split(image).length - 1, 4);
    assert.doesNotMatch(html, /private-|[.]pet\b|https?:|fetch\(|XMLHttpRequest|localStorage|indexedDB/);
    assert.match(html, /default-src 'none'/);
  }
});

test("only compressed program and media strings and numeric cursor offsets enter the document", () => {
  for (const fields of [{ hand: { image, hotspotX: "private", hotspotY: 1 } },
    { data: "H4sI</script>" }, { program: "https://example.invalid/player.js" }, { data: new Uint8Array(3) }]) {
    assert.throws(() => playerPackage({ ...fixture(), ...fields }, null, 400), /Invalid player package/);
  }
});

function widget(alpha = 255) {
  const poses = [], grips = [], glove = {};
  const actor = {
    fit: 1.6, margin: 80, species: "cat", scruff: 36, hit: () => alpha > 48,
    clips: { idle: { count: 21 }, rest: { count: 44 }, pet: { count: 40 },
      walk: { count: 8, travel: [0, 2, 6, 10, 20, 26, 29, 30], entry: 2, exit: 5 },
      carry: { count: 8, entry: 2, exit: 5 },
      turn37: { count: 10 }, turn38: { count: 13 }, turn39: { count: 10 }, turn40: { count: 13 } },
    pose(key, index, yaw, pitch, watch) {
      const points = Array.from({ length: 67 }, () => [0, 0, 0]);
      points[36] = [index, -45, 0];
      points[50] = [Math.round(yaw / 8), 0, 0];
      return { points, gripY: -50, bottom: 0, left: -30, right: 30, top: -70, anchor: 30, baseline: 70,
        image: { width: 60, height: 70, key, index, yaw, pitch, watch } };
    },
  };
  const ctx = {
    scale() {}, clearRect() {}, fillText() {}, beginPath() {}, ellipse() {}, fill() {},
    drawImage(picture, x, y) {
      if (picture === glove) grips.push([x + 13, y + 25]);
      else if (picture.key) poses.push({ ...picture, center: x + 48, y: y + 112 });
    },
  };
  let stage, frame;
  const root = { style: {}, replaceChildren(canvas) { stage = canvas; } };
  runInNewContext("(" + mountPlayer.toString() + ")(root, actor, media)", {
    root, actor, media: { glove, icons: [image, image, image], cursor: fixture().hand },
    headingTo, turnPlan, walkYaws, normalizePetzAngle, stepNativeFudger, setNativeFudgerSwing,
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
  return { stage, poses, grips, advance };
}

test("a stationary player only paints new poses and responds immediately to a press", () => {
  const { stage, poses, advance } = widget();
  advance(225);
  assert.equal(poses.length, 5);
  stage.onpointerdown({ isPrimary: true, button: 2, pointerId: 1, clientX: 200, clientY: 230 });
  advance(25);
  assert.equal(poses.at(-1).key, "carry");
});

test("the pointer target is relative to the neck and clears on leaving the stage", () => {
  const { stage, poses, advance } = widget();
  stage.onpointermove({ isPrimary: true, clientX: 200, clientY: 173 });
  advance(50);
  assert.equal(poses.at(-1).watch.x, 0);
  assert.ok(poses.at(-1).watch.y < 0);
  stage.onpointermove({ isPrimary: true, clientX: 240, clientY: 220 });
  advance(50);
  assert.ok(poses.at(-1).watch.x > 0 && poses.at(-1).watch.y > 0);
  stage.onpointerleave();
  advance(50);
  assert.equal(poses.at(-1).watch, null);
});

test("a reversal plants the rear paw and steps before walking to the requested point", () => {
  const { stage, poses, advance } = widget();
  stage.onkeydown({ key: "ArrowLeft", preventDefault() {} });
  advance(1850);
  const turn = poses.filter(p => p.key === "turn40");
  assert.equal(new Set(turn.map(p => p.index)).size, 13);
  assert.ok(new Set(turn.map(p => p.center)).size > 3);
  const foot = p => p.center + Math.round(p.yaw / 8) * 1.6;
  assert.ok(turn.every(p => Math.abs(foot(p) - foot(poses[0])) < 0.001));
  const walk = poses.filter(p => p.key === "walk");
  assert.ok(walk.length && walk.every((p, i) => !i || p.center <= walk[i - 1].center));
  assert.equal(poses.at(-1).center, 120);
});

test("a low grip follows the hand through release and stays on the scruff at the edge", () => {
  const { stage, poses, grips, advance } = widget();
  const event = { pointerId: 3, button: 2, isPrimary: true, clientX: 200, clientY: 245 };
  stage.onpointerdown(event);
  advance(350);
  const check = (cx, cy) => {
    const p = poses.at(-1);
    assert.deepEqual(grips.at(-1), [cx, cy]);
    assert.ok(Math.abs(p.center + p.index * 1.6 - cx) < 0.001);
    assert.equal(p.y - 80, cy);
  };
  check(200, 245);
  stage.onpointermove({ ...event, clientX: 10, clientY: 72 });
  advance(50);
  assert.ok(poses.at(-1).pitch > 0, "the lower body trails a leftward pull");
  check(48 + poses.at(-1).index * 1.6, 72);
  stage.onpointerup({ ...event, type: "pointerup", clientX: 250, clientY: 120 });
  advance(25);
  assert.ok(poses.at(-1).center > 240);
  assert.equal(poses.at(-1).y, 200);
});

test("a stroke keeps petting while a still press lifts, loops and lands even on lost capture", async () => {
  const { stage, poses, advance } = widget();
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
  assert.ok(held.every(p => Math.abs(p.center + p.index * 1.6 - 290) < 0.001 && p.index >= 2 && p.index < 5));
  stage.onlostpointercapture(press);
  advance(500);
  const landed = poses.at(-1);
  assert.equal(landed.key, "idle");
  assert.ok(landed.y > held.at(-1).y);
  assert.ok(poses.some(p => p.key === "carry" && p.index === 7));
});

test("right-drag picks up immediately and an early release reverses the lift", async () => {
  const { stage, poses, advance } = widget();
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
  const { stage, poses, advance } = widget(0);
  stage.onpointerdown({ button: 0, isPrimary: true, clientX: 200, clientY: 210 });
  advance(900);
  assert.ok(poses.some(p => p.key === "turn38" && p.index === 6));
  assert.ok(poses.some(p => p.key === "walk" && Math.abs(p.yaw) === 128));
  assert.ok(poses.every(p => p.key !== "pet" && p.key !== "carry"));
  advance(2850);
  assert.equal(poses.at(-1).key, "idle");
  assert.equal(Math.abs(poses.at(-1).yaw), 32);
});

test("a curious pet can follow recent pointer movement and rest when left alone", async () => {
  const { stage, poses, advance } = widget();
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
    source.hand.image = invalid;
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
