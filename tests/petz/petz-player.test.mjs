import test from "node:test";
import assert from "node:assert/strict";
import { chooseGoalRequest } from "../../web/petz/goal-selection.js";
import { createPlayerHand, handFrames } from "../../web/petz/player/hand.js";
import { mountPlayer } from "../../web/petz/player/player.js";
import { createYarnStrand } from "../../web/petz/player/yarn.js";
import { createPlayerToy, playerToys } from "../../web/petz/player/ball.js";
import { nativeMouthDistance } from "../../web/petz/native-toy-mouth-distance.js";
import { headingTo, turnPlan, walkYaws } from "../../web/petz/player/heading.js";
import { normalizePetzAngle, setNativeFudgerSwing, stepNativeFudger } from "../../web/petz/motion.js";
import { runInNewContext } from "node:vm";
import { once } from "node:events";
import { playerPackage } from "../../web/petz/player/package.js";
import { dailyIndex, labelShadow, playerDesign } from "../../web/petz/player/frame.js";
import { playerHex, HexFileError } from "../../web/petz/player/hex.js";
import { previewDefinitions } from "../../web/petz/editor/saved-appearance.js";
import { createPreviewModels } from "../../web/petz/editor/preview-model.js";
import { prepareBodyModel } from "../../web/petz/texture-body.js";
import { visibleModel } from "../../web/petz/player/appearance.js";
import { createPlayerActor } from "../../web/petz/player/scene.js";
import { NATIVE_RAW_FRAME_SIGNATURE } from "../../web/petz/native-raw-frame-cache.js";
import { CHECK_PALETTE, paletteBitmap, makeHexedBreed } from "./custom-breed-fixture.mjs";
import { gameFilesAvailable, gameFile } from "./game-files.mjs";

test("the draw worker handles only the first selection queued on its private port", { timeout: 5000 }, async t => {
  const messages = [];
  const previous = Object.getOwnPropertyDescriptor(globalThis, "postMessage");
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, "postMessage", previous);
    else delete globalThis.postMessage;
  });
  globalThis.postMessage = (message, transfer) => messages.push(structuredClone(message, { transfer }));
  await import("../../web/petz/player/draw-worker.js");
  const { request } = messages.shift();
  t.after(() => request.close());
  const closed = once(request, "close");
  request.postMessage({ file: null, options: {} });
  request.postMessage({ file: null, options: {} });
  await closed;
  assert.equal(messages.length, 1);
  assert.match(messages[0].error, /open this pet/);
});

const packet = "H4sICCCC";
const image = "data:image/png;base64,AA==";
const wallpaper = "data:image/jpeg;base64,AQ==";
function fixture() {
  return { data: "H4sIAAAA", program: "H4sIBBBB", toys: [packet, packet, packet, ...Array(6).fill(null), "private-toy"],
    hand: handFrames.map(id => ({ image, hotspotX: id % 32, hotspotY: (id + 3) % 32, name: "private-file" })),
    file: "private-save", name: "private-name", appearance: { adult: "private-layers" },
    notices: ["private-texture.bmp"], custom: { bytes: "private-breed" }, paletteOverride: ["private-palette"] };
}

function blockPage(block) {
  const encoded = block.match(/srcdoc="([^"]*)"><\/iframe>$/)[1];
  assert.doesNotMatch(block, /[^ -~]/);
  return encoded.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
}

function exportedDesign(html) {
  return JSON.parse(html.split(',"H4sIBBBB",')[1].split(");</script>")[0]).design;
}

test("the sandboxed block contains the same offline program, visual data and selected toy packets", () => {
  for (const size of [200, 300, 400, 500, 600]) {
    const { html, block } = playerPackage(fixture(), size === 400 ? null : wallpaper, size);
    assert.ok(block.startsWith('<iframe title="Petz Player" sandbox="allow-scripts"'));
    assert.ok(block.includes(`width="${size}" height="${size}"`));
    assert.ok(html.includes(`width:min(100%,${size}px)`));
    assert.equal(blockPage(block), html);
    assert.equal(html.includes(wallpaper), size !== 400);
    assert.equal(html.split(image).length - 1, handFrames.length);
    assert.match(html, /img-src blob:;/);
    assert.equal(html.split(packet).length - 1, 3);
    assert.doesNotMatch(html, /private-|[.]pet\b|https?:|fetch\(|XMLHttpRequest|localStorage|indexedDB/);
    assert.match(html, /default-src 'none'/);
  }
});

test("only players with a website link can open a new tab from the embedded pen", () => {
  assert.equal(playerDesign().link, "");
  for (const link of ["", "http://EXAMPLE.invalid:80", "https://EXAMPLE.invalid:443/pen?toy=star%20ball&credit=a%26b"]) {
    const { html, block } = playerPackage(fixture(), null, 300, { link });
    const expected = link ? new URL(link).href : "";
    assert.equal(playerDesign({ link }).link, expected);
    assert.equal(exportedDesign(html).link, expected);
    assert.equal(blockPage(block), html);
    if (link.includes("&")) assert.ok(block.includes("&amp;credit=a%26b"));
    assert.equal(block.match(/sandbox="([^"]*)"/)[1], link ?
      "allow-scripts allow-popups allow-popups-to-escape-sandbox" : "allow-scripts");
  }
});

test("player links require an absolute HTTP or HTTPS address without credentials", () => {
  for (const link of [null, 1, ["https://example.invalid"], "/pen", "//example.invalid", "https://",
    "javascript:void(0)", "file:///pen.html", "https://user@example.invalid", "http://:pass@example.invalid"]) {
    assert.throws(() => playerPackage(fixture(), null, 300, { link }), /Invalid player link/);
  }
});

test("the pause button is optional in both exports with or without a website link", () => {
  assert.equal(playerDesign().showPause, true);
  assert.throws(() => playerDesign({ showPause: "false" }), /Invalid player style/);
  for (const link of ["", "https://example.invalid/"]) {
    const { html, block } = playerPackage(fixture(), null, 200, { link, showPause: false });
    assert.equal(blockPage(block), html);
    assert.equal(exportedDesign(html).showPause, false);
    assert.equal(exportedDesign(html).link, link);
  }
});

test("Windows frames start with their own colors and keep custom caption and title bar colors", () => {
  const solid = playerDesign({ frame: "95" });
  assert.equal(solid.left, solid.right);
  const gradient = playerDesign({ frame: "98" });
  assert.notEqual(gradient.left, gradient.right);
  assert.equal(playerDesign({ frame: "vista" }).text, "#ffffff");
  assert.equal(playerDesign({ frame: "7" }).outline, "#ffffff");
  const colors = { left: "#104080", right: "#ff7777", text: "#ffaa00", outline: "#000011" };
  for (const frame of ["95", "98", "vista", "7"]) {
    const design = exportedDesign(playerPackage(fixture(), null, 200, { frame, ...colors }).html);
    for (const [field, value] of Object.entries(colors)) assert.equal(design[field], value);
  }
});

test("only Windows frames add a title bar and captions stay plain text inside the offline script", () => {
  const caption = 'A walk & a ball 🐾 </script><img src="x">';
  for (const frame of ["none", "line", "3.1", "95", "98", "xp", "vista", "7"]) {
    for (const size of [200, 300, 400, 500, 600]) {
      const options = { frame, caption };
      const { html, block } = playerPackage(fixture(), null, size, { ...options, name: "private-name" });
      const height = ["none", "line"].includes(frame) ? size : size + 28;
      assert.ok(block.includes(`width="${size}" height="${height}"`));
      assert.ok(block.includes(`aspect-ratio:${size}/${height}`));
      assert.equal(html.split("</script>").length, 2);
      assert.doesNotMatch(html, /<img|private-/);
      assert.equal(blockPage(block), html);
      assert.deepEqual(exportedDesign(html), playerDesign(options));
    }
  }
});

test("the label starts blank even when the save contains a name", () => {
  const { html, block } = playerPackage(fixture(), null, 200);
  const design = exportedDesign(html);
  assert.equal(design.petName, "");
  assert.equal(design.credit, "");
  assert.equal(design.position, "bottom center");
  assert.equal(design.font, "Tahoma");
  assert.doesNotMatch(html, /private-/);
  assert.equal(blockPage(block), html);
});

test("the pet label and credit keep literal markup and their formatting in both exports", () => {
  const options = {
    petName: '🐾 " & </script><img src=x>'.padEnd(64, "!"),
    credit: '&quot; </iframe><script>alert(1)</script>'.padEnd(96, "!"),
    nameSize: 36, creditSize: 8, nameColor: "#abc123", creditColor: "#234567", labelOutline: "#010203",
    stroke: 0, font: "Georgia", bold: true, italic: true, position: "top left",
  };
  const { html, block } = playerPackage(fixture(), null, 200, options);
  assert.equal(blockPage(block), html);
  assert.equal(block.split("</iframe>").length, 2);
  assert.equal(html.split("</script>").length, 2);
  assert.doesNotMatch(html, /<img|<\/iframe>|private-/);
  const design = exportedDesign(html);
  for (const [key, value] of Object.entries(options)) assert.equal(design[key], value, key);
});

test("pet label outlines reach the selected width on each side and round off the corners", () => {
  const color = "#142c64";
  assert.equal(labelShadow(0, color), "none");
  for (const width of [1, 2, 3]) {
    const shadows = labelShadow(width, color).split(",");
    for (const [x, y] of [[width, 0], [-width, 0], [0, width], [0, -width]]) {
      assert.ok(shadows.includes(`${x}px ${y}px ${color}`));
    }
    for (const shadow of shadows) {
      const [, x, y] = shadow.match(/^(-?\d+)px (-?\d+)px #142c64$/);
      assert.ok(Math.hypot(x, y) < width + 0.5, shadow);
    }
  }
});

test("the player rejects oversized labels and invalid text styles", () => {
  for (const style of [
    { petName: "x".repeat(65) }, { credit: "x".repeat(97) }, { petName: 1 }, { credit: [] },
    { nameSize: 37 }, { creditSize: 7 }, { nameSize: 12.5 }, { stroke: -1 }, { stroke: 4 }, { stroke: 1.5 },
    { nameColor: "red" }, { creditColor: "#fff" }, { labelOutline: "url(x)" }, { font: "url(x)" },
    { position: "outside" }, { bold: "yes" }, { italic: 1 },
  ]) assert.throws(() => playerDesign(style), /Invalid player style/);
});

test("a fixed wallpaper adds one image and only daily rotation includes the collection", () => {
  const pack = (background, selection) => playerPackage(fixture(), selection, 200, { background }).html;
  const tiles = [wallpaper, "data:image/png;base64,Ag=="];
  for (const background of ["clear", "solid", "sky"]) assert.ok(pack(background, tiles).includes('"wallpaper":null'));
  for (const background of ["tile", "photo"]) assert.ok(pack(background, wallpaper).includes('"wallpaper":"' + wallpaper + '"'));
  assert.ok(pack("daily", tiles).includes('"wallpaper":' + JSON.stringify(tiles)));
  for (const selection of [null, [], wallpaper, Array(65).fill(wallpaper), [wallpaper, "https://example.invalid/image"]]) {
    assert.throws(() => pack("daily", selection));
  }
  for (const style of [{ frame: "other" }, { background: "url" }, { text: "red" }, { left: "url(x)" }, { caption: "x".repeat(65) }]) {
    assert.throws(() => playerPackage(fixture(), null, 200, style), /Invalid player style/);
  }
});

test("the wallpaper changes at local midnight, including across month and year boundaries", () => {
  for (const [month, day] of [[1, 29], [2, 10], [10, 3], [11, 31]]) {
    const index = dailyIndex(61, new Date(2024, month, day));
    assert.equal(dailyIndex(61, new Date(2024, month, day, 23, 59, 59)), index);
    assert.equal(dailyIndex(61, new Date(2024, month, day + 1)), (index + 1) % 61);
    assert.equal(dailyIndex(61, new Date(2024, month, day + 61)), index);
  }
});

test("the exported pet interactions default to enabled and contain only boolean settings", () => {
  const pack = settings => playerPackage({ ...fixture(), ...settings }, null, 400).html;
  assert.match(pack({}), /"petting":true,"pickup":true/);
  for (const petting of [false, true]) {
    for (const pickup of [false, true]) {
      assert.ok(pack({ petting, pickup }).includes(`"petting":${petting},"pickup":${pickup}`));
    }
  }
  assert.doesNotMatch(pack({ petting: "private-save", pickup: "</script>private-name" }), /private-/);
});

test("only compressed program and media strings and numeric cursor offsets enter the document", () => {
  const { hand } = fixture();
  hand.at(-1).hotspotX = "private";
  for (const fields of [{ hand },
    { toys: [null, "private", null] }, { data: "H4sI</script>" }, { program: "https://example.invalid/player.js" }, { data: new Uint8Array(3) }]) {
    assert.throws(() => playerPackage({ ...fixture(), ...fields }, null, 400), /Invalid player package/);
  }
});

test("disabled toys leave no media in the offline player or its toolbar", () => {
  const media = fixture();
  media.toys = [null, packet, null];
  const { html } = playerPackage(media, null, 400);
  assert.equal(html.split(packet).length - 1, 1);
  assert.ok(html.includes('"toys":' + JSON.stringify([null, packet, ...Array(7).fill(null)])));
  const { buttons } = widget(0, media.toys);
  assert.deepEqual(buttons.map(b => b.title), ["Roll the yarn ball", "Pause"]);
  buttons[1].onclick();
  assert.equal(buttons[1].title, "Resume");
  assert.equal(buttons[1].paused, true);
  buttons[1].onclick();
  assert.equal(buttons[1].title, "Pause");
  assert.equal(buttons[1].paused, false);
  assert.deepEqual(widget(0, [null, null, null]).buttons.map(b => b.title), ["Pause"]);
});

test("each of the nine Toyz can be exported alone, with the mouth animation only for the bone and doll", () => {
  assert.equal(playerToys.length, 9);
  for (let i = 0; i < 9; i++) {
    const toys = playerToys.map((_, j) => i === j ? packet : null);
    const { html } = playerPackage({ ...fixture(), toys, chew: "H4sIDDDD" }, null, 400);
    assert.ok(html.includes('"toys":' + JSON.stringify(toys)));
    assert.equal(html.includes("H4sIDDDD"), i === 3 || i === 8);
  }
  const toys = Array(9).fill(packet);
  assert.throws(() => playerPackage({ ...fixture(), toys, chew: "private" }, null, 400));
  assert.throws(() => playerPackage({ ...fixture(), toys: [...toys.slice(0, 8), "private"], chew: packet }, null, 400));
});

test("Playpen motion predicts the actual path across all four edges and preserves a placed ball", () => {
  for (const [i, x, y, vx, vy] of [[0, 370, 365, 11, 10], [1, 23, 122, -12, -10], [0, 150, 141, 0, 0]]) {
    const ball = createPlayerToy(i, x, y, vx, vy, 120);
    const forecast = ball.predict(15);
    assert.deepEqual([ball.x, ball.y], [x, y]);
    const path = [];
    for (let tick = 1; tick <= 180; tick++) {
      ball.step();
      const { x, y, height, speed } = ball;
      assert.ok(x >= 10 && x <= 390 && y >= 110 && y <= 394);
      path.push({ x, y, height, speed });
    }
    const { x: tx, y: ty, speed, height } = forecast;
    assert.deepEqual(path[14], { x: tx, y: ty, speed, height });
    assert.equal(ball.speed, 0);
    if (vx) {
      assert.ok(path.some((p, i) => i && (p.x - path[i - 1].x) * vx < 0));
      assert.ok(path.some((p, i) => i && (p.y - path[i - 1].y) * vy < 0));
    } else assert.deepEqual([ball.x, ball.y], [x, y]);
  }
});

test("a tap settles in the pen, with less travel for yarn and a shorter second bounce for rubber", () => {
  function tap(index) {
    const b = createPlayerToy(index, 65, 332, 11, -4, 120, 0, index ? 0 : 12);
    let ticks = 0, arc = 0;
    const peaks = [];
    while (b.speed && ticks++ < 40) {
      b.step();
      assert.ok(b.height >= 0);
      if (b.height) arc = Math.max(arc, b.height);
      else if (arc) { peaks.push(arc); arc = 0; }
    }
    assert.equal(b.speed, 0);
    assert.ok(ticks <= 30 && b.x > 95 && b.x < 265);
    return { x: b.x, peaks };
  }
  const rubber = tap(0), yarn = tap(1);
  assert.ok(rubber.peaks.length >= 2 && rubber.peaks[0] > rubber.peaks[1]);
  assert.ok(yarn.x < rubber.x);
  assert.deepEqual(yarn.peaks, []);
});

test("a vertical drop falls to the chosen ground point and a wall takes speed out of a throw", () => {
  const drop = createPlayerToy(0, 200, 145, 0, 0, 145, 100);
  const next = drop.predict(5);
  assert.ok(next.height > 0 && next.height < drop.height);
  for (let tick = 0; tick < 35; tick++) drop.step();
  assert.deepEqual([drop.x, drop.y, drop.height, drop.speed], [200, 145, 0, 0]);
  const strike = createPlayerToy(0, 376, 200, 12, 0, 110);
  strike.step();
  strike.step();
  assert.ok(strike.speed > 0 && strike.speed < 8);
});

test("both rolling speeds select the game strip for each direction and advance its frames", () => {
  const strips = { RestingA: [0] };
  for (const [vx, vy, name] of [[-1, 1, "AB"], [1, 1, "CD"], [1, -1, "EF"], [-1, -1, "GH"]]) {
    for (const [i, speed] of [3, 7].entries()) {
      const ball = createPlayerToy(i, 200, 200, speed * vx, speed * vy, 100);
      const strip = "Used" + name[i];
      strips[strip] = [3, 4, 5];
      ball.step(strips);
      assert.deepEqual([ball.strip, ball.frame], [strip, 0]);
      ball.step(strips);
      assert.equal(ball.frame, 1);
    }
  }
});

test("a thrown bone spins with forward momentum, then stops quickly on the floor", () => {
  const bone = createPlayerToy(3, 90, 300, 12, 0, 120, 0, 10, 28);
  bone.step();
  assert.notEqual(bone.angle, 0);
  assert.ok(bone.speed > 11);
  for (let i = 0; i < 15; i++) bone.step();
  assert.equal(bone.angle, 0);
  assert.equal(bone.speed, 0);
  assert.ok(bone.x > 160 && bone.x < 195);
});

test("a flying disk clears the wall, waits 14 ticks, returns through the same edge and lands", () => {
  const strips = { UsedA: Array(10), UsedB: Array(10), DroppedA: Array(12), RestingA: [0] };
  for (const direction of [-1, 1]) {
    const disk = createPlayerToy(6, 200, 220, direction * 16, 0, 120, 0, 0, 18, 26);
    assert.equal(disk.strip, "UsedB");
    const forecast = disk.predict(80);
    for (let i = 0; i < 30 && !disk.outside; i++) disk.step(strips);
    const edge = direction > 0 ? 425 : -25;
    assert.equal(disk.x, edge);
    for (let i = 0; i < 14; i++) {
      disk.step(strips);
      assert.equal(disk.x, edge);
      assert.ok(disk.outside);
    }
    disk.step(strips);
    assert.equal(disk.x, edge - 10 * direction);
    assert.equal(disk.outside, false);
    assert.ok(disk.returning);
    for (let i = 0; i < 40 && disk.flying; i++) disk.step(strips);
    assert.equal(disk.strip, "DroppedA");
    for (let i = 0; i < 30; i++) disk.step(strips);
    assert.equal(disk.strip, "RestingA");
    assert.deepEqual([disk.x, disk.y, disk.speed], [forecast.x, forecast.y, 0]);
    assert.ok(disk.x >= 26 && disk.x <= 374 && disk.y <= 384);
  }
});

test("stronger disk throws make multiple passes and slow releases stay in the pen", () => {
  for (const [vx, vy, expected] of [[14, 0, 0], [0, -16, 1], [30, 0, 2], [-38, 14, 3]]) {
    const disk = createPlayerToy(6, 180, 265, vx, vy, 120, 0, 0, 18, 26);
    let exits = 0;
    for (let i = 0; i < 240 && disk.speed; i++) {
      const hidden = disk.outside;
      disk.step();
      if (disk.outside && !hidden) exits++;
    }
    assert.equal(exits, expected);
    assert.equal(disk.speed, 0);
  }
});

test("yarn trails the moving ball and winds in over ten stationary ticks", () => {
  const strand = createYarnStrand(["light", "dark"]);
  const pixels = [];
  const ctx = { save() {}, restore() {}, fillRect(x) { pixels.push([x, this.fillStyle]); } };
  strand.step(130, 200);
  strand.step(170, 200);
  strand.draw(ctx, 170, 200);
  assert.ok(pixels.some(([x]) => x === 130));
  assert.deepEqual(new Set(pixels.map(([, color]) => color)), new Set(["light", "dark"]));
  pixels.length = 0;
  for (let tick = 0; tick < 10; tick++) strand.step(170, 200);
  strand.draw(ctx, 170, 200);
  assert.equal(pixels.length, 0);
});

test("a high throw stays inside the pen and a bottle settles without bouncing", () => {
  for (const [i, size] of [36, 32, 69].entries()) {
    const item = createPlayerToy(i, 140, 132, 8, -5, 132, 128, 15, size);
    let contacts = 0;
    for (let tick = 0; tick < 40 && item.speed; tick++) {
      item.step();
      if (item.landed) contacts++;
      assert.ok(item.y - item.height >= size);
    }
    assert.equal(item.speed, 0);
    assert.equal(item.height, 0);
    if (i === 0) assert.ok(contacts >= 2);
    else assert.equal(contacts, 1);
  }
});

function widget(alpha = 255, selection = fixture().toys.slice(0, 3), species = "cat", interactions = {}) {
  const poses = [], grips = [], handImages = [];
  const buttons = [], toys = [], bottleFrames = [];
  const strips = Object.fromEntries(["RestingA", "GrabbedA", "DroppedA",
    ...Array.from("ABCDEFGH", letter => "Used" + letter)].map(name => [name, [0]]));
  const icons = selection.map((src, index) => {
    if (!src) return null;
    if (index === 2) return { image: { index, width: 56, height: 69 }, width: 28, tip: 5, grip: 55 };
    if (index === 3) return { image: { index }, width: 56, height: 18 };
    if (index >= 6) {
      const [width, height] = [[48, 18], [74, 14], [43, 45]][index - 6];
      return { image: { index, width: width * 8 }, width, height: height + 100,
        bounds: [[0, 100, width, height], [0, 0, width, height]],
        strips: { ...strips, DroppedA: [1, 0], Blown: [1, 0], UsedA: Array(10).fill(0), UsedB: Array(10).fill(0) } };
    }
    const size = [36, 32, null, null, 23, 54][index];
    return { image: { index, width: size * 8 }, size, strips, colors: [] };
  });
  const actor = {
    fit: 1.6, margin: 80, species, scruff: 36, tongue: 55, mouth: 51, hit: () => alpha > 48,
    contact: x => x > 0 ? 36 : 2,
    clips: { idle: { count: 21 }, rest: { count: 44 }, pet: { count: 40 },
      play: { count: 18, reach: 56, contact: 6 }, drink: { count: 22, reach: 45 },
      nurse: { count: 36 }, pull: { count: 14 },
      chew: { count: 38, reach: 54, contact: species === "dog" ? 5 : 10 },
      fetch: { count: 13, reach: 54, contact: 6 }, give: { count: 18, reach: 54, contact: 8 },
      walk: { count: 8, travel: [0, 2, 6, 10, 20, 26, 29, 30], entry: 2, exit: 5 },
      carry: { count: 8, entry: 2, exit: 5 },
      turn37: { count: 10 }, turn38: { count: 13 }, turn39: { count: 10 }, turn40: { count: 13 } },
    pose(key, index, yaw, pitch, watch) {
      const points = Array.from({ length: 67 }, () => [0, 0, 0]);
      points[36] = [index, -45, 0];
      points[55] = [26, -39, 0];
      points[51] = [Math.round(-yaw * 54 / 64), -24, 0];
      points[50] = [Math.round(yaw / 8), 0, 0];
      return { points, gripY: -50, bottom: 0, left: -30, right: 30, top: -70, anchor: 30, baseline: 70,
        image: { width: 60, height: 70, key, index, yaw, pitch, watch } };
    },
  };
  let position;
  const ctx = {
    save() {}, restore() {}, rotate() {}, translate(x, y) { position = { x, y }; },
    scale() {}, clearRect() {}, fillRect() {}, beginPath() {}, ellipse() {}, fill() {},
    drawImage(picture, x, y, w, h, dx, dy) {
      if (picture.cursor !== undefined) {
        handImages.push(picture.cursor);
        grips.push([x + picture.hotspotX, y + picture.hotspotY]);
      }
      else if (picture.key) poses.push({ ...picture, center: x + 48, y: y + 112 });
      else if (picture.index === 2 || picture.index === 3) {
        toys.push({ index: picture.index, ...position });
        if (picture.index === 2) bottleFrames.push(x / w);
      } else if (picture.index !== undefined) toys.push({ index: picture.index, x: dx + w / 2, y: dy + h / 2 });
    },
  };
  let stage, frame;
  const root = { style: {}, replaceChildren(canvas) { stage = canvas; } };
  const cursors = fixture().hand.map(({ hotspotX, hotspotY }, i) => ({
    hotspotX, hotspotY, css: String(handFrames[i]), image: { cursor: handFrames[i], hotspotX, hotspotY },
  }));
  const controls = {
    addPause(button, cursor) {
      assert.equal(cursor, "0");
      buttons.push(button);
    },
    showPaused(button, paused) { button.paused = paused; },
  };
  const player = runInNewContext("(" + mountPlayer.toString() + ")(root, actor, media)", {
    root, actor, media: { icons, cursors, controls, ...interactions }, createPlayerHand, createPlayerToy, playerToys,
    createYarnStrand, nativeMouthDistance, chooseGoalRequest,
    headingTo, turnPlan, walkYaws, normalizePetzAngle, stepNativeFudger, setNativeFudgerSwing,
    Math: Object.assign(Object.create(Math), { random: () => 0.5 }),
    document: { querySelector: () => root, createElement: () => ({
      style: {}, setAttribute(key, value) { this[key] = value; }, append(child) { if (child.type === "button") buttons.push(child); },
      getContext: () => ctx, setPointerCapture() {}, hasPointerCapture: () => true,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }),
    }) },
    performance: { now: () => 0 }, requestAnimationFrame(callback) { frame = callback; }, cancelAnimationFrame() {},
  });
  let now = 0;
  function advance(ms) {
    for (let time = 0; time < ms; time += 25) frame(now += 25);
  }
  function frames(count) {
    return Array.from({ length: count }, () => {
      const id = root.style.cursor === "none" ? handImages.at(-1) : Number(root.style.cursor);
      advance(50);
      return id;
    });
  }
  return { root, stage, poses, grips, advance, toys, buttons, bottleFrames, frames, player };
}

const pointer = (clientX, clientY, timeStamp = 0) => ({ pointerId: 1, isPrimary: true, button: 0,
  type: "pointerup", clientX, clientY, timeStamp });

test("the pen exposes its controls to screen readers without a hover tooltip", () => {
  const { stage } = widget();
  assert.ok(!stage.title);
  assert.match(stage["aria-label"], /stroke.*pick up.*call your pet.*arrow keys/i);
});

test("hiding Pause resumes the preview and leaves the toys available", () => {
  const { buttons: [toy, pause], player } = widget(0, [packet], "cat", { showPause: false });
  assert.equal(pause.style.display, "none");
  assert.equal(pause.disabled, true);
  player.setPauseVisible(true);
  assert.equal(pause.disabled, false);
  pause.onclick();
  player.setPauseVisible(true);
  assert.equal(pause.paused, true);
  player.setPauseVisible(false);
  assert.equal(pause.paused, false);
  assert.equal(pause.style.display, "none");
  assert.ok(!toy.disabled);
  player.setPauseVisible(true);
  assert.equal(pause.title, "Pause");
  assert.equal(pause.style.display, "grid");
});

test("turning off pickup keeps strokes but blocks a hold, a long drag and a right press", () => {
  const { stage, poses, grips, advance } = widget(255, undefined, "cat", { pickup: false });
  const press = pointer(200, 222);
  assert.match(stage["aria-label"], /stroke/i);
  assert.doesNotMatch(stage["aria-label"], /pick up|right-click/i);
  stage.onpointerdown({ ...press, button: 2 });
  advance(100);
  assert.equal(poses.at(-1).key, "idle");
  stage.onpointerdown(press);
  advance(700);
  stage.onpointermove(pointer(200, 120));
  advance(100);
  stage.onpointerup(press);
  assert.equal(poses.at(-1).key, "pet");
  assert.equal(grips.length, 0);
});

test("without petting, taps, rubs and keyboard shortcuts never stroke the pet and pickup still works", () => {
  const { stage, poses, frames, advance } = widget(255, undefined, "cat", { petting: false });
  const press = pointer(200, 222);
  assert.match(stage["aria-label"], /pick up/i);
  assert.doesNotMatch(stage["aria-label"], /stroke|Space|Enter/i);
  for (const key of [" ", "Enter"]) stage.onkeydown({ key, preventDefault: assert.fail });
  stage.onpointerdown(press);
  stage.onpointerup(press);
  assert.ok(frames(6).every(id => id === 0));
  stage.onpointerdown(press);
  stage.onpointermove(pointer(180, 222));
  assert.ok(frames(12).every(id => id === 0));
  stage.onpointerup(press);
  assert.ok(frames(6).every(id => id === 0));
  stage.onpointerdown(press);
  advance(550);
  assert.equal(poses.at(-1).key, "carry");
  stage.onpointerup(press);
  advance(500);
  stage.onpointerdown(press);
  stage.onpointermove(pointer(200, 120));
  advance(50);
  assert.equal(poses.at(-1).key, "carry");
  assert.ok(poses.every(p => p.key !== "pet"));
});

test("disabling both pet interactions leaves the toys and ground call active", () => {
  const off = { petting: false, pickup: false };
  const { stage, buttons, frames, poses } = widget(255, undefined, "dog", off);
  stage.onpointerdown(pointer(200, 222));
  stage.onpointermove(pointer(200, 120));
  assert.ok(frames(12).every(id => id === 0));
  assert.ok(poses.every(p => p.key === "idle"));
  buttons[0].onpointerdown(pointer(65, 314));
  assert.notEqual(frames(1)[0], 0);
  const pen = widget(0, undefined, "dog", off);
  pen.stage.onpointerdown(pointer(90, 224));
  assert.equal(pen.frames(1)[0], 20);
});

test("the hand opens, strokes and scratches while the pet responds to a rub", () => {
  const { root, stage, buttons, poses, advance, frames } = widget();
  const press = pointer(200, 222);
  assert.equal(root.style.cursor, "0");
  assert.ok(buttons.every(button => button.style.cursor === "inherit"));
  stage.onpointerdown(press);
  stage.onpointermove(pointer(180, 222));
  advance(25);
  assert.equal(poses.at(-1).key, "pet");
  assert.deepEqual(frames(5), [120, 121, 122, 123, 2]);
  assert.deepEqual(frames(14), [140, 141, 142, 143, 144, 145, 146, 145, 144, 143, 142, 141, 140, 2]);
  stage.onpointermove(pointer(220, 222));
  advance(700);
  assert.deepEqual(frames(10), [240, 241, 242, 243, 3, 260, 261, 262, 263, 262]);
  stage.onpointerup(press);
  advance(25);
  assert.deepEqual(frames(10), [243, 242, 241, 240, 2, 123, 122, 121, 120, 0]);
});

test("the hand keeps repeated pickup frames at the scruff and opens again on release", () => {
  const { root, stage, advance, frames, grips } = widget();
  const press = { ...pointer(200, 222), button: 2 };
  stage.onpointerdown(press);
  advance(25);
  assert.equal(root.style.cursor, "none");
  assert.deepEqual(frames(7), [160, 160, 161, 161, 162, 162, 1]);
  assert.ok(grips.every(([x, y]) => x === 200 && y === 222));
  stage.onpointerup(press);
  advance(25);
  assert.deepEqual(frames(4), [180, 181, 182, 0]);
});

test("a quick toy tap completes its grip and release, and cancellation resets to pointing", () => {
  const { root, buttons, advance, frames } = widget();
  const press = pointer(65, 314);
  buttons[0].onpointerdown(press);
  buttons[0].onpointerup(press);
  advance(25);
  assert.deepEqual(frames(10), [40, 41, 42, 43, 44, 5, 60, 61, 62, 0]);
  buttons[0].onpointerdown(press);
  buttons[0].onpointercancel({ ...press, type: "pointercancel" });
  assert.equal(root.style.cursor, "0");
});

test("calling the pet plays the finger animation and a new press interrupts it", () => {
  const { stage, advance, frames, buttons, root } = widget(0);
  stage.onpointerdown(pointer(90, 224));
  advance(25);
  assert.deepEqual(frames(9), [20, 21, 22, 22, 23, 23, 24, 24, 25]);
  buttons[0].onpointerdown(pointer(65, 314));
  assert.equal(root.style.cursor, "40");
  buttons.at(-1).onclick();
  assert.equal(root.style.cursor, "0");
});

test("a chased ball stays in play and can be picked up and tossed again", () => {
  const { stage, poses, advance, toys, buttons } = widget(0, [packet, null, null]);
  buttons[0].onclick({ detail: 0 });
  advance(7000);
  assert.ok(poses.some(p => p.key === "play" && p.index === 6));
  assert.ok(poses.some(p => p.watch));
  assert.ok(toys.length > 100 && toys.at(-1).index === 0);
  const { x, y } = toys.at(-1);
  stage.onpointerdown(pointer(x, y));
  stage.onpointermove(pointer(125, 130, 90));
  advance(50);
  assert.deepEqual(toys.at(-1), { index: 0, x: 125, y: 130 });
  stage.onpointerup(pointer(125, 130, 260));
  advance(400);
  assert.equal(toys.at(-1).x, 125);
  assert.equal(toys.at(-1).y, 130);
});

test("toys share a persistent room and a dog retrieves the star ball", () => {
  const { buttons, poses, advance, toys } = widget(0, undefined, "dog");
  const start = toys.slice(-3);
  assert.deepEqual(start.map(t => t.index), [2, 0, 1]);
  buttons[0].onclick({ detail: 0 });
  advance(8200);
  assert.ok(poses.some(p => p.key === "fetch" && p.index === 6));
  assert.ok(poses.some(p => p.key === "give" && p.index === 8));
  for (const item of start.filter(t => t.index !== 0)) {
    assert.deepEqual(toys.findLast(t => t.index === item.index), item);
  }
});

test("all nine toys can be picked up and released, and pause remains separate", () => {
  const { buttons, toys, advance } = widget(0, Array(9).fill(packet));
  assert.deepEqual(buttons.map(b => b.title), [...playerToys.map(t => t.title), "Pause"]);
  for (const [i, button] of buttons.slice(0, 9).entries()) {
    const at = toys.findLast(t => t.index === i);
    button.onpointerdown(pointer(at.x, at.y));
    button.onpointermove(pointer(155, 180, 100));
    advance(50);
    if (i !== 2) assert.deepEqual(toys.at(-1), { index: i, x: 155, y: 180 });
    button.onpointerup(pointer(155, 180, 250));
    advance(75);
    assert.ok(toys.slice(-9).every(t => Number.isFinite(t.x) && Number.isFinite(t.y)));
  }
  buttons.at(-1).onclick();
  assert.equal(buttons.at(-1).title, "Resume");
});

test("a disk flick leaves the canvas, hides its button and can be caught on the way back", () => {
  const { buttons, toys, advance } = widget(0, playerToys.map((_, i) => i === 6 ? packet : null));
  const disk = buttons[0];
  disk.onpointerdown(pointer(128, 287));
  disk.onpointermove(pointer(173, 287, 90));
  disk.onpointerup(pointer(173, 287, 100));
  advance(150);
  assert.ok(toys.at(-1).x > 180);
  for (let i = 0; i < 30 && !disk.hidden; i++) advance(50);
  assert.equal(disk.hidden, true);
  advance(750);
  assert.equal(disk.hidden, false);
  assert.ok(toys.at(-1).x > 390);
  advance(250);
  const { x, y } = toys.at(-1);
  disk.onpointerdown(pointer(x, y, 3000));
  disk.onpointermove(pointer(195, 215, 3100));
  disk.onpointerup(pointer(195, 215, 3300));
  advance(600);
  assert.deepEqual(toys.at(-1), { index: 6, x: 195, y: 215 });
  assert.ok(toys.every(t => Number.isFinite(t.x) && Number.isFinite(t.y)));
});

test("dogs chew and return a bone or doll, fetch a tennis ball or disk, and swat a soccer ball", () => {
  for (const [index, action] of [[3, "chew"], [4, "fetch"], [5, "play"], [6, "fetch"], [8, "chew"]]) {
    const { buttons, poses, advance } = widget(0, playerToys.map((_, i) => i === index ? packet : null), "dog");
    buttons[0].onclick({ detail: 0 });
    advance(11000);
    assert.ok(poses.some(p => p.key === action), playerToys[index].title);
    assert.equal(poses.some(p => p.key === "give" && p.index === 8), action !== "play", playerToys[index].title);
  }
});

test("a cat investigates the bone and doll and the feather's hit target follows its flutter", () => {
  for (const index of [3, 8]) {
    const { buttons, poses, advance } = widget(0, playerToys.map((_, i) => i === index ? packet : null));
    buttons[0].onclick({ detail: 0 });
    advance(8000);
    assert.ok(poses.some(p => p.key === "chew" && p.index === 10));
    assert.ok(!poses.some(p => p.key === "give"));
  }
  const { buttons, stage, toys, advance } = widget(0, playerToys.map((_, i) => i === 7 ? packet : null));
  const rest = toys.at(-1);
  buttons[0].onclick({ detail: 0 });
  advance(25);
  const up = toys.at(-1);
  assert.equal(up.y, rest.y - 100);
  stage.onpointerdown(pointer(up.x, up.y));
  stage.onpointermove(pointer(180, 120, 90));
  stage.onpointerup(pointer(180, 120, 210));
  advance(25);
  assert.equal(toys.at(-1).y, 120);
  advance(125);
  assert.equal(toys.at(-1).y, 220);
});

test("interrupting fetch drops the star ball from the dog's mouth", () => {
  const { stage, buttons, advance, toys, poses } = widget(255, [packet, null, null], "dog");
  buttons[0].onclick({ detail: 0 });
  for (let i = 0; i < 100 && !poses.some(p => p.key === "fetch" && p.index === 6); i++) advance(50);
  assert.equal(poses.at(-1).key, "fetch");
  const carried = toys.at(-1);
  stage.onkeydown({ key: " ", preventDefault() {} });
  advance(600);
  assert.equal(toys.at(-1).x, carried.x);
  assert.ok(toys.at(-1).y > carried.y + 15);
});

test("the bottle can be grabbed by its tip and falls when released above the pen", () => {
  const { stage, advance, toys } = widget(0, [null, null, packet]);
  const { x, y } = toys.at(-1);
  stage.onpointerdown(pointer(x, y - 48));
  stage.onpointermove(pointer(95, 40, 90));
  stage.onpointerup(pointer(95, 40, 215));
  advance(25);
  const start = toys.at(-1);
  advance(425);
  assert.equal(start.x, 95);
  const half = 69 * 1.6 / 2;
  assert.equal(start.y, half);
  assert.equal(toys.at(-1).y + half, 120);
});

test("a pet can find a loose ball by itself and follow a toy across the pen", () => {
  const { buttons, poses, advance, toys } = widget(0);
  advance(5100);
  assert.ok(poses.some(p => p.key === "play"));
  const ball = buttons[0], at = toys.findLast(t => t.index === 0);
  ball.onpointerdown(pointer(at.x, at.y));
  ball.onpointermove(pointer(50, 102, 100));
  advance(2600);
  assert.ok(poses.some(p => p.key === "walk" && p.y < 180));
  ball.onpointercancel({ ...pointer(50, 102), type: "pointercancel" });
  advance(100);
  assert.deepEqual(toys.findLast(t => t.index === 0), at);
});

test("holding milk at the mouth sustains a drink, with a hands-free finish for a cat", () => {
  for (const species of ["cat", "dog"]) {
    const { buttons, poses, advance, bottleFrames } = widget(0, undefined, species);
    const bottle = buttons[2];
    bottle.onpointerdown(pointer(215, 360));
    bottle.onpointermove(pointer(274, 196, 80));
    advance(3600);
    assert.equal(poses.at(-1).key, "drink");
    assert.equal(bottleFrames.at(-1), 1);
    bottle.onpointerup(pointer(274, 196, 3700));
    advance(500);
    assert.equal(poses.at(-1).key, species === "cat" ? "nurse" : "idle");
    assert.equal(bottleFrames.at(-1), species === "cat" ? 1 : 0);
    advance(3500);
    assert.ok(poses.at(-1).key !== "drink" && poses.at(-1).key !== "nurse");
    assert.equal(bottleFrames.at(-1), 0);
  }
});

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
    source.hand[0].image = invalid;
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

test("a player uses saved dye groups and inherited line fills on both ages", () => {
  const text = ["[Ballz Info]", "15 1 0 0 1 0 0 -1", "18 1 0 0 1 0 0 -1",
    "[Linez]", "0 1 0 35 -1 -1 100 100", "[Paint Ballz]", "1 40 1 0 0 60 -1 0 -1 0 -1"].join("\n");
  for (const ballColors of [new Map(), new Map([[0, 25]])]) {
    const { adult, juvenile } = previewDefinitions({ appearance: { adult: { text }, juvenile: { text },
      ballColors, groupColors: [8], eyelidOverride: null } });
    assert.equal(adult, juvenile);
    assert.ok(adult.includes(ballColors.size ? "0 1 0 -2 " : "0 1 0 35 "));
    assert.match(adult, /1 40 1 0 0 7 -1 0 -1 0 -1/);
  }
});

test("player definition overrides apply to base and added balls before saved paint", () => {
  const text = ["[Ballz Info]", "15 1 0 0 1 0 0 -1", "[Add Ball]", "0 1 2 3 25 1 0 1 0 0 9 0 0",
    "[Color Info Override]", "0 60 0 1", "1 30 0 0", "1 40", "[Outline Color Override]", "1 9",
    "[Add Ball Override]", "1 -5 6 7", "[Fuzz Override]", "0 3", "[Whiskers]", "0 1", "0 0", "1 0"].join("\n");
  const { adult, juvenile } = previewDefinitions({ appearance: { adult: { text }, juvenile: { text },
    ballColors: new Map([[0, 75], [1, 76]]), eyelidOverride: null } });
  assert.equal(adult, juvenile);
  assert.match(adult, /75 1 0 3 1 0 0 1\n/);
  assert.match(adult, /0 -5 6 7 40 248 0 1 0 0 9 0 0 0\n/);
});

test("loose saved appearance edits tolerate // comments, blank-line notes, duplicate sections and trimmed overrides", () => {
  const text = [
    "[Texture List]",
    "\\art\\textures\\hair3.bmp, 244",
    "",
    "hexing notes outside any section",
    "[Ballz Info]",
    "// comment before ball 0",
    "15 1 0 0 1 0 0 0 // base coat",
    "[Add Ball]",
    "0 1 2 3 25 1 0 1 0 0 9 -1 -1",
    "[Add Ball]",
    "0 9 9 9 99 1 0 1 0 0 9 0 0",
    "[Color Info Override]",
    "0 45 0 0",
    "99 50 0 0",
    "[256 Eyelid Color]",
    "// empty eyelid section",
  ].join("\r\n");
  const { adult } = previewDefinitions({ appearance: {
    adult: { text }, juvenile: { text },
    ballColors: new Map([[0, 65], [99, 75]]),
    groupColors: [35],
    eyelidOverride: 8,
  } }, { loose: true });
  assert.match(adult, /65 1 0 0 1 0 0 0 \/\/ base coat/);
  assert.match(adult, /\[256 Eyelid Color\]\r\n7\r\n/);
});

test("Petz Player draws a bred cat with oversized markings and a hexed cat across poses", async () => {
  const previousImageData = globalThis.ImageData;
  const previousCanvas = globalThis.OffscreenCanvas;
  globalThis.ImageData ??= class {
    constructor(a, b, c) {
      if (typeof a === "number") Object.assign(this, { width: a, height: b, data: new Uint8ClampedArray(a * b * 4) });
      else Object.assign(this, { data: a, width: b, height: c });
    }
  };
  globalThis.OffscreenCanvas ??= class {
    constructor(width, height) { this.width = width; this.height = height; }
    getContext() { return { putImageData() {} }; }
  };
  try {
    const balls = 67, sizes = Array.from({ length: balls }, (_, i) => 18 + (i % 6));
    const points = Array.from({ length: balls }, (_, i) => [(i % 7) * 4 - 12, (i % 9) * 5 - 20, (i % 5) * 4 - 8]);
    const rotations = Array.from({ length: balls }, (_, i) => [0, i % 5, 0]);
    const frameBytes = 14 + balls * 10 + 2, headerTable = 40 + balls * 2 + 2;
    const bhd = new Uint8Array(headerTable + 4), bhdView = new DataView(bhd.buffer);
    bhdView.setUint16(0, headerTable, true); bhdView.setUint16(2, 14, true); bhdView.setUint16(4, 15, true);
    bhdView.setUint16(6, balls, true); bhdView.setUint16(12, 1, true);
    sizes.forEach((s, i) => bhdView.setUint16(38 + i * 2, s, true));
    bhdView.setUint16(38 + balls * 2, 1, true); bhdView.setUint16(40 + balls * 2, 1, true);
    bhdView.setUint32(headerTable, 84, true);
    const bdt = new Uint8Array(84 + frameBytes), bdtView = new DataView(bdt.buffer);
    bdtView.setInt32(0, bdt.length, true); bdtView.setInt16(4, 15, true);
    for (let i = 0; i < NATIVE_RAW_FRAME_SIGNATURE.length; i++) bdt[6 + i] = NATIVE_RAW_FRAME_SIGNATURE.charCodeAt(i);
    points.forEach((pt, i) => {
      const p = 98 + i * 10;
      pt.forEach((v, axis) => bdtView.setInt16(p + axis * 2, v, true));
      rotations[i].forEach((v, axis) => bdtView.setInt8(p + 6 + axis, v));
    });
    const coat = paletteBitmap(CHECK_PALETTE);
    const master = "[Eyes]\r\n40 41\r\n42 43\r\n[256 Eyelid Color]\r\n9\r\n[Key Balls]\r\n24\r\n6\r\n36\r\n7\r\n55\r\n56\r\n31\r\n-1\r\n3\r\n";
    const adult = [
      "[Species]", "1", "[Texture List]", "\\art\\textures\\coat.bmp, 244",
      "[Ballz Info]", ...sizes.map((_, i) => `${10 + (i % 14) * 10} -1 0 1 ${i === 2 ? -4 : -1} 0 -1 0`),
      "[Add Ball]",
      "24 0 -8 4 35 -1 -1 1 0 -1 12 -1 -1",
      "67 3 -4 -2 45 -1 -1 1 0 -1 14 8 0 0 -1",
      "24 4 -2 -4 -1 -1 0 0 6 -1 7 0 0 0 -1",
      "[Linez]", "24 68", "6 68 1 -3 -1 -1 100 -1 0", "0 1 0 -1 -1 -1 100 100 2",
      "[Project Ball]", "24 67 50",
      "[Paint Ballz]",
      "6 175 0 0 -1 55 -1 2 -1 20 0 1",
      "68 140 0 0 -1 75 -1 1 -5 0 0 1",
      "68 80 0 0 -1 -1 -1 0 -1 -1 0 1",
      "95 120 0 0 -1 65 -1 0 -1 -1 0 1",
    ].join("\r\n");
    const juvenile = [
      "[Species]", "1",
      "[Ballz Info]", ...sizes.map(() => "25 -1 0 1 -1 0 -1 -1"),
      "[Add Ball]",
      "24 0 -4 2 35 -1 -1 1 0 -1 8 0 0 -1 -1",
      "24 0 -6 3 35 -1 -1 1 0 -1 8 0 0 -1 -1",
      "24 0 -9 5 35 -1 -1 1 0 -1 8 0 0 -1 -1",
      "[Project Ball]", "24 69 40",
      "[Thin/Fat]", "69 -3 4",
      "[Paint Ballz]", "6 150 0 0 -1 55 -1 1 -1 0 -1 1",
    ].join("\r\n");
    const masterBytes = Uint8Array.from(master, c => c.charCodeAt(0));
    // Build a minimal valid PE breed module containing only a 24-bit BMP to verify defaultPalette fallback.
    const rgb24 = new Uint8Array(14 + 40 + 4), rgbView = new DataView(rgb24.buffer);
    rgb24[0] = 0x42; rgb24[1] = 0x4d; rgbView.setUint32(2, rgb24.length, true); rgbView.setUint32(10, 54, true);
    rgbView.setUint32(14, 40, true); rgbView.setInt32(18, 1, true); rgbView.setInt32(22, 1, true);
    rgbView.setUint16(26, 1, true); rgbView.setUint16(28, 24, true);
    const pe = new Uint8Array(1024), pv = new DataView(pe.buffer);
    pv.setUint16(0, 0x5a4d, true); pv.setUint32(60, 64, true); pv.setUint32(64, 0x4550, true);
    pv.setUint16(68, 0x14c, true); pv.setUint16(70, 1, true); pv.setUint16(84, 224, true);
    pv.setUint16(88, 0x10b, true); pv.setUint32(180, 16, true); pv.setUint32(200, 0x1000, true); pv.setUint32(204, 170, true);
    [...".rsrc"].forEach((c, i) => { pe[312 + i] = c.charCodeAt(0); });
    pv.setUint32(320, 170, true); pv.setUint32(324, 0x1000, true); pv.setUint32(328, 512, true);
    pv.setUint32(332, 512, true); pv.setUint32(348, 0x40000040, true);
    pv.setUint16(524, 1, true); pv.setUint32(528, 0x80000058, true); pv.setUint32(532, 0x80000018, true);
    pv.setUint16(550, 1, true); pv.setUint32(552, 0x80000060, true); pv.setUint32(556, 0x80000030, true);
    pv.setUint16(574, 1, true); pv.setUint32(576, 1033, true); pv.setUint32(580, 72, true);
    pv.setUint32(584, 0x1000 + 112, true); pv.setUint32(588, rgb24.length, true);
    pv.setUint16(600, 3, true); [..."BMP"].forEach((c, i) => pv.setUint16(602 + i * 2, c.charCodeAt(0), true));
    pv.setUint16(608, 1, true); pv.setUint16(610, 65, true);
    pe.set(rgb24, 512 + 112);

    const defaultPalette = CHECK_PALETTE.map(([r, g, b]) =>
      "#" + [r, g, b].map(c => c.toString(16).padStart(2, "0")).join(""));
    const playerModels = createPreviewModels(request => ({
      ready: true, module: pe,
      resources: request.resources.map(({ type, name }) => ({
        type, name,
        bytes: type === "BMP" ? [coat] : [null, type === "BHD" ? bhd : type === "BDT" ? bdt : masterBytes],
      })),
    }), { missingTextures: "undrawn", looseTextures: true, loose: true, defaultPalette });
    const loaded = await playerModels.load({ breed: { id: "cat", species: "cat", container: "Catz/Calico.cat" },
      adult, juvenile, animation: 0 });
    const body = prepareBodyModel({ ...loaded.base, ...loaded.nativePasses() }, {
      attachments: true, projections: true, moves: true, head: true, extensions: true,
      legs: true, ears: true, feet: true, sizes: true, scales: true, ageAnatomy: true,
      age: 56, fatness: 60, retainUnscaledFrames: true, allowInactiveProjections: true,
    });
    const model = visibleModel(body);
    const textures = [...loaded.textureSources].map(([index, { width, height, indices, remaps }]) =>
      [index, width, height, Array.from(indices), Array.from(remaps)]);
    const clip = { frames: Array(31).fill(body.unscaledFrames[0]), pointScale: body.scaleStats.points,
      frameRotations: Array(31).fill(body.frameRotations[0]), frameRadii: Array(31).fill(body.frameRadii[0]) };
    const clips = Object.fromEntries(["idle", "walk", "rest", "pet", "play", "chew", "drink", "nurse", "pull", "carry"]
      .map(name => [name, structuredClone(clip)]));
    const actor = createPlayerActor({ model, clips, textures, texturedIrises: false, enableTransparency: false, furSeed: 7 });
    try {
      const drawn = actor.pose("idle", 0, 0, 0, null, 0);
      assert.ok(drawn.right >= drawn.left && drawn.bottom >= drawn.top);
    } finally {
      actor.dispose();
    }
  } finally {
    if (previousImageData) globalThis.ImageData = previousImageData; else delete globalThis.ImageData;
    if (previousCanvas) globalThis.OffscreenCanvas = previousCanvas; else delete globalThis.OffscreenCanvas;
  }
});

test("playerHex accepts top-down, short-palette and trailing-padded BMP textures and loose saved paint handles out-of-range indices", async () => {
  const adult = [
    "[Species]", "1",
    "[Texture List]", "transparent 0", "\\art\\textures\\topdown.bmp 1", "\\art\\textures\\shortpal.bmp 1",
    "[Ballz Info]", ...Array.from({ length: 67 }, () => "15 -1 0 0 -1 0 -1 1"),
  ].join("\r\n");
  // Top-down 24-bit BMP with trailing padding bytes.
  const topDown = new Uint8Array(54 + 4 + 16);
  const tdv = new DataView(topDown.buffer);
  topDown[0] = 0x42; topDown[1] = 0x4d;
  tdv.setUint32(2, topDown.length, true); tdv.setUint32(10, 54, true);
  tdv.setUint32(14, 40, true); tdv.setInt32(18, 1, true); tdv.setInt32(22, -1, true);
  tdv.setUint16(26, 1, true); tdv.setUint16(28, 24, true);
  // Short-palette (4-colour) 8-bit BMP with trailing padding bytes.
  const shortPal = new Uint8Array(54 + 16 + 4 + 8);
  const spv = new DataView(shortPal.buffer);
  shortPal[0] = 0x42; shortPal[1] = 0x4d;
  spv.setUint32(2, shortPal.length, true); spv.setUint32(10, 54 + 16, true);
  spv.setUint32(14, 40, true); spv.setInt32(18, 1, true); spv.setInt32(22, 1, true);
  spv.setUint16(26, 1, true); spv.setUint16(28, 8, true); spv.setUint32(46, 4, true);
  shortPal[54 + 16] = 2;
  const asFile = (name, bytes) => ({ name, size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
  const hex = await playerHex({ adult, species: "cat", furSeed: 1 }, {
    textures: [asFile("topdown.bmp", topDown), asFile("shortpal.bmp", shortPal)],
  });
  assert.deepEqual([...hex.names], ["TOPDOWN", "SHORTPAL"]);
  assert.equal(hex.pictures.get("TOPDOWN").length, topDown.length);
  assert.equal(hex.pictures.get("SHORTPAL").length, shortPal.length);
  assert.deepEqual(hex.notices, []);
  const { previewDefinitions } = await import("../../web/petz/editor/saved-appearance.js");
  const strictAdult = [
    "[Species]", "1",
    "[Texture List]", "\\art\\textures\\topdown.bmp 1 256 256",
    "[Ballz Info]", ...Array.from({ length: 67 }, () => "15 -1 0 0 -1 0 -1 0"),
  ].join("\r\n");
  const outOfRangePaint = {
    appearance: {
      adult: { text: strictAdult },
      juvenile: { text: strictAdult },
      ballColors: new Map([[0, -1], [1, 300]]),
      groupColors: Array(15).fill(-1),
      eyelidOverride: 300,
    },
  };
  assert.throws(() => previewDefinitions(outOfRangePaint), RangeError);
  const painted = previewDefinitions(outOfRangePaint, { loose: true, seed: 1 });
  assert.match(painted.adult, /\[256 Eyelid Color\]\r\n0\r\n/);
});
