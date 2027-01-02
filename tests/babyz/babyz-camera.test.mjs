// The house page's camera (web/babyz/camera.mjs, camera-plan.mjs): the rectangle and the layers a photo takes, the
// photo dialog's choices, Save into the photo store with the room, Auto Save, the limit's warnings, and the camera's
// absence where the page keeps no photos. The page is a model of the elements the camera uses, the photo a canvas
// model, and the store Babyz's gallery on a model of IndexedDB with the JPEG XL codec in Node
// (babyz/photos-and-baby-book.md).
import assert from "node:assert/strict";
import test from "node:test";
import {bindBabyzCamera, capturePhoto} from "../../web/babyz/camera.mjs";
import {AUTO_SAVE_HINT, autoSaveFull, clipShapes, covered, dialogPixels, drawingText, keepPlace, keptKind, multiply,
  NO_BABY, paintItems, paintRuns, PHOTO_DIALOG, PHOTO_KINDS, photoLayers, photoMatrix, photoNote, photoRect,
  photoSubjects, previewPlace, referencedIds, rgbOf, roomBox, saveFull,
  takeButtons} from "../../web/babyz/camera-plan.mjs";
import {BABYZ_PHOTO_LIMIT, createBabyzPhotoGallery} from "../../web/babyz/photos.mjs";
import {gameBitmap, gamePalette} from "../../web/babyz/local-files-plan.mjs";
import {bindBabyzStorage} from "../../web/babyz/storage-page.mjs";
import {BABYZ_GALLERY_DATABASE} from "../../web/babyz/storage.mjs";
import * as gameGallery from "../../web/shared/browser-game-photo-gallery.js";
import * as nativePhotos from "../../web/shared/browser-native-photo-storage.js";
import {createBrowserPictureKeeper} from "../../web/shared/browser-picture-keep.js";
import {browserPictureGalleryBmp} from "../../web/shared/browser-picture-gallery.js";
import {loadBrowserPictureJxl} from "../../web/shared/browser-picture-jxl.js";
import {sharedIndexedDB} from "../shared/shared-tab-idb-model.mjs";
import {authoredBaby, memoryStorage, sha256} from "./kept-baby-fixture.mjs";

const keeper = createBrowserPictureKeeper({Worker: null, quiet: 0});
const {another: ANOTHER, other: OTHER, all: ALL} = PHOTO_KINDS;

test("a photo covers the baby and what overlaps it, its right edge rounded up to a multiple of 4", () => {
  // A toy that overlaps the baby joins and widens the photo; one that only touches its edge, or overlaps only the
  // rectangle the first toy added, stays out.
  const baby = [100, 200, 150, 260];
  const toys = [{rect: [140, 250, 171, 280]}, {rect: [150, 200, 160, 210]}, {rect: [165, 270, 175, 290]}];
  assert.deepEqual(photoRect([baby], toys), {rect: [100, 200, 172, 280], joined: [toys[0]]});
  // A right edge on a multiple of 4 stays.
  assert.deepEqual(photoRect([[0, 0, 8, 8]], []).rect, [0, 0, 8, 8]);
  // Every baby at once: the rectangle around them.
  assert.deepEqual(photoRect([[10, 10, 20, 20], [30, 5, 41, 15]], []).rect, [10, 5, 44, 20]);
  // A toy between the babies joins. A toy overlapping only a held toy stays out.
  const between = {rect: [22, 8, 28, 24]}, outside = {rect: [0, 4, 8, 18]};
  assert.deepEqual(photoRect([[10, 10, 20, 20], [30, 5, 41, 15]], [between, outside],
    [[5, 12, 14, 17], [39, 4, 47, 14]]), {rect: [5, 4, 48, 24], joined: [between]});
});

test("the page's boxes map to room pixels, a sprite's to the whole pixels it touches", () => {
  // The scene shown at half the room's size, 20 pixels in.
  const scene = {left: 20, top: 30, width: 512, height: 384};
  const box = roomBox({left: 70, top: 130, right: 95.25, bottom: 150}, scene, [1024, 768]);
  assert.deepEqual(box, [100, 200, 150.5, 240]);
  assert.deepEqual(covered(box), [100, 200, 151, 240]);
  // A computed edge a hair off a whole pixel stays on it.
  assert.deepEqual(covered([99.9999999, 0, 151.0000001, 1]), [100, 0, 151, 1]);
});

test("the photo draws the scene's pictures, canvases and drawings in order, without the bar and what is hidden", () => {
  const node = (localName, id = "", {shown = true, level = "", opacity = null} = {}) =>
    ({localName, id, shown, style: {zIndex: level}, getAttribute: name => name === "opacity" ? opacity : null});
  const children = [node("img"), node("input"), node("img", "", {shown: false}), node("canvas"), node("button"),
    node("svg", "", {level: "2"}), node("script"), node("div", "house-controls"), node("svg", "", {shown: false}),
    node("svg", "", {level: "1"}), node("svg"), node("svg", "", {level: "3", opacity: "0"})];
  // The toys and the baby come after the other layers, by their levels, without the own drawing of a toy that the
  // baby's drawing shows.
  assert.deepEqual(photoLayers({children}, element => element.shown),
                   [0, 3, 10, 9, 5].map(index => children[index]));
  // A drawing's references: the baby's pose, and paints and clips by url().
  assert.deepEqual(referencedIds([{name: "href", value: "#entry-reference-2"}, {name: "fill", value: "url(#shade)"},
    {name: "clip-path", value: "url('#edge')"}, {name: "href", value: "./assets/toy.png"}]),
  ["entry-reference-2", "shade", "edge"]);
  assert.deepEqual(Array.from(rgbOf(Uint8ClampedArray.of(1, 2, 3, 255, 4, 5, 6, 0))), [1, 2, 3, 4, 5, 6]);
});

// An element of a drawing as camera-plan.mjs reads it: its name, attributes, children and what it contains. A
// display attribute of none stands for a part the page hides.
function svgNode(localName, attributes = {}, children = []) {
  const node = {localName, children, parentNode: null, shown: attributes.display !== "none",
    attributes: Object.entries(attributes).map(([name, value]) => ({name, value})),
    getAttribute: name => attributes[name] ?? null,
    contains: other => other === node || children.some(child => child.contains(other))};
  for (const child of children) child.parentNode = node;
  return node;
}

// The SVG operations the camera uses to snapshot a pose from outside the room.
function photoNode(name, attributes = {}, children = []) {
  const node = svgNode(name, attributes, children);
  const contents = root => root.children.flatMap(child => [child, ...contents(child)]);
  for (const child of children) if (name === "svg") child.ownerSVGElement = node;
  return Object.assign(node, {
    id: attributes.id, style: {},
    hasAttribute: key => Object.hasOwn(attributes, key),
    append(child) { children.push(child); },
    prepend(child) { children.unshift(child); },
    remove() { this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1); },
    cloneNode() { return photoNode(name, attributes, children.map(child => child.cloneNode(true))); },
    querySelectorAll(selector) {
      const all = contents(node);
      if (selector === "*") return all;
      if (selector === "[id]") return all.filter(child => child.id);
      const parts = ["data-baby-toy", "data-baby-over-toy", "data-baby-tray", "data-baby-over-tray"];
      assert.equal(selector, parts.map(key => `use[${key}]`).join(", "));
      return all.filter(child => parts.some(key => child.hasAttribute(key)));
    },
  });
}

test("portraits keep each baby's own toy and the group photo follows both live poses in drawing order", async () => {
  const box = (left, top, right, bottom) => () => ({left, top, right, bottom, width: right - left, height: bottom - top});
  const primaryId = await sha256(authoredBaby()), guestId = await sha256(authoredBaby({role: "other"}));
  const ids = {"babyz-storage": {dataset: {adoptionId: primaryId}}};
  function actor(prefix, level, body, toy) {
    const id = prefix + "crawl-0", over = id + "-over-toy", held = prefix + "ball";
    ids[over] = photoNode("g", {id: over}, [photoNode("path")]);
    ids[id] = photoNode("g", {id}, [photoNode("path"), ids[over]]);
    const source = ids[held] = photoNode("g", {id: held}, [photoNode("circle")]);
    const original = photoNode("svg", {opacity: "0"}, [source]);
    const pose = photoNode("use", {href: "#" + id, "data-house-baby": prefix,
      ...prefix && {"data-playmate": prefix, "data-adoption-id": guestId}});
    const grip = photoNode("use", {href: "#" + held, "data-baby-toy": ""});
    const hand = photoNode("use", {href: "#" + over, "data-baby-over-toy": ""});
    pose.getBoundingClientRect = hand.getBoundingClientRect = body;
    grip.getBoundingClientRect = source.getBoundingClientRect = toy;
    const view = photoNode("svg", {}, [pose, grip, hand]);
    view.style.zIndex = String(level);
    return {view, pose, source, original};
  }
  // The first baby is in front. Its held toy lies beyond its body. The other toy
  // crosses the first baby's right edge but belongs only to the second portrait.
  const first = actor("", 2, box(12, 10, 28, 38), box(5, 24, 10, 30));
  const next = actor("playmate1-", 1, box(21, 14, 37, 34), box(25, 27, 48, 32));
  const scene = {
    children: [first.view, next.view, first.original, next.original],
    getBoundingClientRect: box(0, 0, 100, 70),
    querySelector: selector => selector === "img[data-crib-front]" ?
      scene.children.find(node => node.hasAttribute("data-crib-front")) ?? null : null,
    querySelectorAll: selector => selector === "use[data-house-baby]" ? [first.pose, next.pose] :
      selector.startsWith("svg.movable-toy") ? [first.source, next.source] : [],
  };
  // Read the actual SVG snapshots in the order the camera sends them to the canvas.
  const doc = {
    getElementById: id => ids[id], createElementNS: (_, name) => photoNode(name),
    defaultView: {
      getComputedStyle: () => ({imageRendering: "pixelated", shapeRendering: "crispEdges"}),
      Blob, URL: {createObjectURL: blob => blob, revokeObjectURL() {}},
      Image: class { async decode() { this.text = await this.src.text(); } },
    },
    createElement() {
      const images = [];
      return {images, getContext: () => ({fillRect() {}, drawImage(image) { images.push(image.text); }})};
    },
  };
  async function take(kind, last = null, background = false) {
    const shot = capturePhoto(doc, scene, [100, 70], {kind, last, background});
    assert.equal(shot.count, 2);
    const {width, height, images} = await shot.canvas;
    return {subject: shot.subject, adoptions: shot.adoptions, size: [width, height], images};
  }
  const one = await take(ANOTHER);
  assert.equal(one.subject, first.pose);
  assert.equal(one.adoptions, null);
  assert.deepEqual(one.size, [23, 28]);
  assert.equal(one.images.length, 1);
  assert.doesNotMatch(one.images[0], /playmate1-/);
  const other = await take(OTHER, one.subject);
  assert.equal(other.subject, next.pose);
  assert.deepEqual(other.adoptions, [guestId]);
  assert.deepEqual(other.size, [27, 20]);
  assert.equal(other.images.length, 1);
  assert.match(other.images[0], /id="playmate1-crawl-0"/);
  assert.match(other.images[0], /href="#playmate1-ball"/);
  assert.match(other.images[0], /href="#playmate1-crawl-0-over-toy"/);
  assert.equal(other.images[0].match(/id="playmate1-crawl-0-over-toy"/g).length, 1);
  // The same playmate in another room has a different pose. A slot alone
  // cannot identify the baby after the player chooses a different group.
  const visiting = (slot, id) => photoNode("use", {"data-playmate": slot, "data-adoption-id": id});
  const previous = visiting("playmate2-", guestId);
  const again = await take(ANOTHER, previous);
  assert.equal(again.subject, next.pose);
  assert.deepEqual(again.adoptions, [guestId]);
  assert.deepEqual(again.images, other.images);
  assert.equal((await take(ANOTHER, guestId)).subject, next.pose);
  assert.equal((await take(OTHER, previous)).subject, first.pose);
  const absent = visiting("playmate1-", await sha256(authoredBaby({role: "source"})));
  assert.equal((await take(ANOTHER, absent)).subject, first.pose);
  assert.equal((await take(OTHER, absent)).subject, next.pose);
  const all = await take(ALL, other.subject);
  assert.deepEqual(all.size, [43, 28]);
  assert.deepEqual(all.adoptions, [primaryId, guestId]);
  assert.deepEqual(all.images, [...other.images, ...one.images]);
  const room = await take(ANOTHER, one.subject, true);
  assert.deepEqual(room.size, one.size);
  assert.deepEqual(room.images, all.images);

  const crib = photoNode("img", {"data-crib-front": ""});
  crib.getBoundingClientRect = box(25, 2, 58, 49);
  crib.text = "crib front";
  crib.style.zIndex = "3";
  scene.children.push(crib);
  // The held toy extends left to x 5. The crib takes the right edge to 58, rounded to 60.
  const nursery = await take(ANOTHER, one.subject, true);
  assert.deepEqual(nursery.size, [55, 47]);
  assert.deepEqual(nursery.images, [...room.images, "crib front"]);
  const portrait = await take(ANOTHER, one.subject);
  assert.deepEqual(portrait.size, one.size);
  assert.deepEqual(portrait.images, one.images);
  crib.hidden = true;
  assert.deepEqual((await take(ANOTHER, one.subject, true)).size, room.size);
  crib.hidden = false;
  crib.getBoundingClientRect = box(28, 2, 58, 49);
  assert.deepEqual((await take(ANOTHER, one.subject, true)).size, room.size);
});

// Follow the camera's actual <image> and <use> paths, including the source of each draw and any clip.
function photoSprites(held) {
  const scene = {children: [], querySelector: () => null};
  const ids = {}, layers = [], sprites = [], stains = [];
  const box = ([left, top, right, bottom]) => () => ({left, top, right, bottom, width: right - left, height: bottom - top});
  const matrix = () => ({a: 1, b: 0, c: 0, d: 1, e: 0, f: 0});
  function picture(id, rect, attributes = {}) {
    const image = photoNode("image", {href: id + ".png", ...attributes});
    const [x, y, r, b] = rect;
    for (const [name, value] of Object.entries({x, y, width: r - x, height: b - y})) image[name] = {baseVal: {value}};
    return Object.assign(image, {baseURI: import.meta.url, getScreenCTM: matrix, getBoundingClientRect: box(rect)});
  }
  function use(id, rect, attributes = {}) {
    ids[id] = picture(id, rect);
    const node = photoNode("use", {href: "#" + id, ...attributes});
    node.x = node.y = {baseVal: {value: 0}};
    return Object.assign(node, {getScreenCTM: matrix, getBoundingClientRect: box(rect)});
  }
  function layer(level, ...children) {
    const view = photoNode("svg", {}, children);
    view.style.zIndex = String(level);
    view.firstElementChild = children[0];
    scene.children.push(view);
    return view;
  }
  const baby = use("baby", [12, 10, 28, 38], {"data-house-baby": ""});
  if (held) layer(2, baby, use("held", held, {"data-baby-toy": ""}));
  else layer(2, baby);
  scene.getBoundingClientRect = box([0, 0, 100, 70]);
  scene.querySelectorAll = selector => selector === "use[data-house-baby]" ? [baby] :
    selector === "svg[data-record-layer]" ? layers : selector.includes("image[data-food-stain]") ? stains :
      selector.includes("g[data-butterfly]") ? sprites : [];
  const doc = {
    getElementById: id => ids[id],
    defaultView: {URL, Image: class { async decode() {} }, Path2D: class { rect(...args) { this.box = args; } },
      getComputedStyle: node => ({display: node.shown ? "inline" : "none"})},
    createElement() {
      const images = [], clips = [];
      return {images, clips, getContext: () => ({fillRect() {}, setTransform() {}, save() {}, restore() {},
        clip(path) { clips.push(path.box); }, drawImage(image) { images.push(image.src.split("/").at(-1)); }})};
    },
  };
  const take = (background = false) => capturePhoto(doc, scene, [100, 70], {kind: ANOTHER, background}).canvas;
  return {picture, use, layer, ids, layers, stains, sprites, box, take, pose: baby.ownerSVGElement};
}

test("a seated baby's portrait draws the moved chair, the tray over the belly and the baby above the tray", async () => {
  const {picture, use, layer, sprites, pose, box, take} = photoSprites();
  const rect = [8, 20, 34, 54], top = [8, 25, 34, 30];
  const chair = photoNode("g", {id: "second-chair-body"}, [
    picture("rest", rect), picture("grab", rect, {display: "none"}), use("tray", top)]);
  chair.getBoundingClientRect = box(rect);
  layer(1, chair);
  sprites.push(chair);
  const tray = use("tray", top, {"data-baby-tray": ""});
  const over = use("over", [12, 10, 28, 38], {"data-baby-over-tray": ""});
  pose.append(tray);
  pose.append(over);
  const portrait = await take();
  assert.deepEqual([portrait.width, portrait.height], [28, 44]);
  assert.deepEqual(portrait.images, ["rest.png", "tray.png", "baby.png", "tray.png", "over.png"]);
  assert.deepEqual((await take(true)).images, portrait.images);
  tray.shown = over.shown = false;
  assert.deepEqual((await take()).images, ["rest.png", "tray.png", "baby.png"]);
});

test("a held toy widens the shot without pulling a nearby room sprite into the portrait", async () => {
  const {use, layer, layers, take} = photoSprites([5, 24, 14, 30]);
  // The loose record overlaps the toy and just touches the baby's left edge.
  const rect = [0, 5, 12, 28];
  const record = layer(1, use("loose", rect));
  record.babyzRecordRect = () => rect;
  layers.push(record);
  const portrait = await take();
  assert.deepEqual([portrait.width, portrait.height], [23, 28]);
  assert.deepEqual(portrait.images, ["baby.png", "held.png"]);
  const room = await take(true);
  assert.deepEqual([room.width, room.height], [23, 28]);
  assert.deepEqual(room.images, ["loose.png", ...portrait.images]);
});

test("a portrait takes a whole player and each overlapping loose record in room order", async () => {
  const {use, layer, ids, layers, take} = photoSprites();
  function record(level, name, rect, ...parts) {
    const view = layer(level, use(name, rect), ...parts);
    view.babyzRecordRect = () => rect;
    layers.push(view);
    return view;
  }
  ids.cover = photoNode("clipPath", {}, [photoNode("rect", {x: "29", y: "24", width: "10", height: "5"})]);
  record(1, "player", [27, 23, 50, 39], use("mounted", [29, 24, 39, 29], {"clip-path": "url(#cover)"}),
         use("needle", [36, 24, 43, 28]));
  record(3, "loose", [4, 24, 16, 36]);
  record(4, "packed", [0, 0, 19, 45]).firstElementChild.shown = false;
  record(5, "beyond", [45, 21, 66, 29]);  // Overlaps only the player.
  const portrait = await take();
  assert.deepEqual([portrait.width, portrait.height], [48, 29]);
  assert.deepEqual(portrait.images, ["player.png", "mounted.png", "needle.png", "baby.png", "loose.png"]);
  assert.deepEqual(portrait.clips, [[29, 24, 10, 5]]);
  const room = await take(true);
  assert.deepEqual([room.width, room.height], [48, 29]);
  assert.deepEqual(room.images, [...portrait.images, "beyond.png"]);
});

test("the current butterfly frame and food stain join a portrait, a door hides the stain but keeps the crop", async () => {
  const {picture, layer, sprites, stains, box, take} = photoSprites();
  const stain = picture("stain", [8, 3, 16, 15]);
  layer(0, stain);
  stains.push(stain);
  const rect = [26, 26, 39, 48];
  const fly = photoNode("g", {"data-butterfly": ""}, [picture("earlier", rect, {display: "none"}), picture("fly", rect)]);
  fly.getBoundingClientRect = box(rect);
  layer(3, fly);
  sprites.push(fly);
  const portrait = await take();
  assert.deepEqual([portrait.width, portrait.height], [32, 45]);
  assert.deepEqual(portrait.images, ["stain.png", "baby.png", "fly.png"]);
  stain.shown = fly.shown = false;
  const covered = await take();
  assert.deepEqual([covered.width, covered.height], [20, 35]);
  assert.deepEqual(covered.images, ["baby.png"]);
});

test("a drawing paints its pictures one by one and its shapes in runs between them, in the page's order", () => {
  const picture = svgNode("image", {href: "./assets/toy.png", width: "4", height: "4"});
  const frame = svgNode("image", {id: "frame", href: "./assets/frame.png"});
  const pose = svgNode("g", {id: "pose"}, [svgNode("circle", {r: "3", fill: "teal"})]);
  const floor = svgNode("rect", {width: "64", height: "8"}), wall = svgNode("path", {d: "M0 0h64"});
  const toy = svgNode("g", {id: "toy", transform: "translate(30 10)"}, [picture, svgNode("rect", {display: "none"})]);
  const placed = svgNode("use", {href: "#frame"}), baby = svgNode("use", {href: "#pose"});
  const hidden = svgNode("g", {display: "none"}, [svgNode("rect", {fill: "red"})]);
  const layer = svgNode("svg", {viewBox: "0 0 64 32"},
    [svgNode("defs", {}, [frame]), floor, toy, wall, placed, baby, hidden]);
  const ids = {frame, pose}, visible = node => node.shown;
  const resolve = use => ids[use.getAttribute("href").slice(1)] ?? null;
  // The library of pictures draws nothing itself; a <use> of a picture draws it as a picture.
  assert.deepEqual(paintRuns(paintItems(layer, {visible, resolve})), [{vectors: [floor]}, {image: picture, uses: []},
    {vectors: [wall]}, {image: frame, uses: [placed]}, {vectors: [baby]}]);
  // Without the background, only the baby and the toy that joined it.
  assert.deepEqual(paintRuns(paintItems(layer, {visible, resolve, place: keepPlace([baby, toy])})),
    [{image: picture, uses: []}, {vectors: [baby]}]);
});

test("a mirror photo keeps the baby behind a held picture, the hand in front and the baby after release", () => {
  const image = svgNode("image", {href: "./assets/toy.png"});
  const toy = svgNode("g", {id: "toy"}, [image]);
  const grip = svgNode("use", {href: "#toy", "data-baby-toy": ""});
  const pose = svgNode("use", {href: "#body", "data-house-baby": ""});
  const hand = svgNode("use", {href: "#front", "data-baby-over-toy": ""});
  const actor = svgNode("svg", {id: "actor"}, [pose, grip, hand]);
  const hit = svgNode("svg", {id: "hit", opacity: "0"}, [toy]);
  const reflection = svgNode("use", {href: "#actor"});
  const mirror = svgNode("svg", {}, [reflection, svgNode("use", {href: "#hit"})]);
  const ids = {actor, hit, toy, body: svgNode("circle"), front: svgNode("path")};
  const resolve = use => ids[use.getAttribute("href").slice(1)];
  const runs = () => paintRuns(paintItems(mirror, {visible: node => node.shown, resolve}));
  assert.deepEqual(runs(), [{vectors: [pose], uses: [reflection]}, {image, uses: [reflection, grip]},
    {vectors: [hand], uses: [reflection]}]);
  grip.shown = hand.shown = false;
  assert.deepEqual(runs(), [{vectors: [pose], uses: [reflection]}]);
});

test("a drawing's image text holds no picture, style, data or reference out of the drawing", () => {
  const layer = svgNode("svg", {viewBox: "0 0 64 32", style: "width:128px", class: "movable-toy"}, [
    svgNode("defs", {}, [svgNode("image", {id: "frame", href: "data:image/png;base64,AAAA"}),
      svgNode("clipPath", {id: "edge"}, [svgNode("rect", {width: "8", height: "8"})])]),
    svgNode("g", {"clip-path": "url(#edge)", style: "display:block", onclick: "go()"}, [
      svgNode("image", {href: "./assets/toy.png"}), svgNode("use", {href: "#pose"}),
      svgNode("use", {"xlink:href": "./assets/sheet.svg#part"}), svgNode("rect", {fill: 'a&b"<>'}),
      svgNode("style"), svgNode("rect", {"data-source": "data:text/plain,x"})])]);
  const text = drawingText(layer, {xmlns: "http://www.w3.org/2000/svg", width: 64, height: 32,
    "image-rendering": "pixelated"});
  assert.equal(text, '<svg viewBox="0 0 64 32" class="movable-toy" xmlns="http://www.w3.org/2000/svg" width="64" ' +
    'height="32" image-rendering="pixelated"><defs><clipPath id="edge"><rect width="8" height="8"></rect></clipPath>' +
    '</defs><g clip-path="url(#edge)"><use href="#pose"></use><use></use><rect fill="a&amp;b&quot;&lt;&gt;"></rect>' +
    "<rect></rect></g></svg>");
  assert.doesNotMatch(text, /data:|style|<image|href="[^#]/);
});

test("a picture's place in the photo follows the page's matrix, and a clip keeps its rectangles and paths", () => {
  // The scene shown at twice the room's size, 20 by 30 pixels in, and a photo from (24, 8) of the room.
  const scene = {left: 20, top: 30, width: 128, height: 64};
  // A picture at (30, 10) of the room lies at (80, 50) of the page, twice its size.
  assert.deepEqual(photoMatrix([2, 0, 0, 2, 80, 50], scene, [64, 32], [24, 8, 36, 16]), [1, 0, 0, 1, 6, 2]);
  assert.deepEqual(multiply([2, 0, 0, 2, 5, 6], [1, 0, 0, 1, 3, 4]), [2, 0, 0, 2, 11, 14]);
  const clip = svgNode("clipPath", {}, [svgNode("rect", {x: "1", y: "2", width: "3", height: "4"}),
    svgNode("path", {d: "M0 0h1v1z"}), svgNode("circle", {r: "2"})]);
  assert.deepEqual(clipShapes(clip), [{rect: [1, 2, 3, 4]}, {path: "M0 0h1v1z"}]);
});

test("the dialog follows dialog 135 and shows a large photo scaled to fit its place", () => {
  assert.equal(PHOTO_DIALOG.caption, "Babyz Photo Shoot");
  assert.deepEqual(PHOTO_DIALOG.controls.filter(control => control.text).map(control => control.text), [
    "Take Another Photo", "Save", "Put in Babybook", "Take Other Babyz Photos", "Cancel", "Put in new picture frame",
    "Take All Babyz Photos", "Help", "Include background in photo", "Auto Save Photos"]);
  // MS Sans Serif 8's base units are 6 by 13 pixels.
  assert.deepEqual(dialogPixels([4, 8, 8, 16]), [6, 13, 12, 26]);
  // A small photo at its own size in the middle, a large one scaled with its proportions kept.
  assert.deepEqual(previewPlace(100, 50, 332, 226), [116, 88, 100, 50]);
  assert.deepEqual(previewPlace(664, 226, 332, 226), [0, 56, 332, 113]);
  // The size line names the 8-bit bitmap the original makes: 1064 bytes of header and palette and the rows.
  assert.equal(photoNote(100, 50), "Do you want to save this photo?\n  It will take 6K of disk space.");
});

test("with one baby only Take Another Photo is enabled, and the other kinds photograph that baby", () => {
  assert.deepEqual(takeButtons(1), {another: true, other: false, all: false});
  assert.deepEqual(takeButtons(2), {another: true, other: true, all: true});
  assert.deepEqual(takeButtons(0), {another: false, other: false, all: false});
  const baby = {};
  for (const kind of [ANOTHER, OTHER, ALL]) {
    assert.deepEqual(photoSubjects([baby], null, kind), {subject: baby, babies: [baby]});
  }
  assert.equal(photoSubjects([], null, ANOTHER), null);
  // With two, Other moves on and wraps, and All holds both.
  const second = {};
  assert.equal(photoSubjects([baby, second], baby, OTHER).subject, second);
  assert.equal(photoSubjects([baby, second], second, OTHER).subject, baby);
  assert.deepEqual(photoSubjects([baby, second], second, ALL).babies, [baby, second]);
  // Only Take All keeps its kind for the camera button.
  assert.deepEqual([ANOTHER, OTHER, ALL].map(keptKind), [ANOTHER, ANOTHER, ALL]);
});

test("the limit's warnings name the limit itself", () => {
  assert.equal(autoSaveFull(256),
    "You cannot Auto Save more than 256 Babyz photos.  Please delete some to make more room.");
  assert.equal(saveFull(256),
    "The Picture Gallery already keeps 256 Babyz photos. Please delete some to make more room.");
});

// A browser's IndexedDB with named databases (as tests/babyz/babyz-photos.test.mjs models it, without deletion).
function browserDatabases() {
  const databases = new Map();
  return {
    model: name => databases.get(name),
    indexedDB: {
      open(name, version) {
        const model = databases.get(name) ?? sharedIndexedDB(), inner = model.indexedDB("tab").open(name, version);
        let aborted = false;
        const outer = {transaction: {abort() { aborted = true; }}};
        inner.onupgradeneeded = event => {
          outer.result = inner.result;
          outer.onupgradeneeded?.(event);
        };
        inner.onsuccess = () => {
          if (aborted) return outer.onerror?.({preventDefault() {}});
          databases.set(name, model);
          outer.result = inner.result;
          outer.onsuccess?.();
        };
        return outer;
      },
    },
  };
}

const MODULES = {
  "browser-native-photo-storage.js": {...nativePhotos,
    openBrowserNativePhotoStorage: options => nativePhotos.openBrowserNativePhotoStorage({...options, keeper})},
  "browser-game-photo-gallery.js": {createGamePhotoGallery: options =>
    gameGallery.createGamePhotoGallery({...options, keeper, BroadcastChannel: null})},
};
const load = async name => MODULES[name] ?? import("../../web/shared/" + name);

// The elements the camera makes and finds: their children, attributes, listeners and the dialog's open state.
function element(localName) {
  const node = {localName, style: {}, dataset: {}, children: [], attributes: new Map(), listeners: {}, hidden: false,
    disabled: false, checked: false, textContent: "", open: false, title: "",
    append(...items) {
      for (const item of items) {
        if (typeof item === "string") node.textContent += item;
        else {
          item.parent = node;
          node.children.push(item);
        }
      }
    },
    after(item) {
      item.parent = node.parent;
      node.parent.children.splice(node.parent.children.indexOf(node) + 1, 0, item);
    },
    setAttribute(name, value) { node.attributes.set(name, String(value)); },
    addEventListener(type, handler) { (node.listeners[type] ??= []).push(handler); },
    fire(type, event = {}) { return Promise.all((node.listeners[type] ?? []).map(handler => handler(event))); },
    show() { node.open = true; },
    showModal() { node.open = true; },
    close() { node.open = false; node.fire("close"); },
    remove() { node.parent.children.splice(node.parent.children.indexOf(node), 1); },
    focus() { node.focused = true; },
    select() { node.selected = true; },
    descendants() { return node.children.flatMap(child => [child, ...child.descendants()]); },
  };
  if (localName === "canvas") node.getContext = () => ({clearRect() {}, drawImage() {}});
  return node;
}

// A photo of 2 by 1 pixels as the capture draws it.
function photoCanvas() {
  return {width: 2, height: 1,
    getContext: () => ({getImageData: () => ({data: Uint8ClampedArray.of(255, 0, 0, 255, 0, 0, 255, 255)})})};
}

// The house page in the Nursery with its camera button and the Picture Gallery button. capture answers a photo while
// the room has its baby.
function housePage({baby = true, frame = false, palette} = {}) {
  const cameraButton = element("button"), controls = element("div"), opener = element("button"), panel = element("p");
  cameraButton.hidden = true;
  controls.dataset.size = "1024,768";
  panel.append(opener);
  const scene = element("div"), section = element("section");
  section.dataset.room = "Nursery";
  section.querySelector = selector => selector === ".scene" ? scene : null;
  const listeners = {}, events = [], said = [], captures = [];
  const ids = {"house-camera-button": cameraButton, "house-controls": controls, "babyz-photos-open": opener};
  if (frame) ids["babyz-photo-frame"] = element("template");
  if (palette) ids["babyz-photo-palette"] = {dataset: {palette}};
  const doc = {
    body: element("body"),
    getElementById: id => ids[id] ?? null,
    querySelector: selector => selector === "section.house-room:not([hidden])" ? section : null,
    createElement: element,
    addEventListener: (type, handler) => { (listeners[type] ??= []).push(handler); },
    dispatchEvent: event => {
      events.push(event.type);
      return Promise.all((listeners[event.type] ?? []).map(handler => handler(event)));
    },
  };
  const subject = {};
  function capture(page, room, size, options) {
    assert.equal(page, doc);
    assert.equal(room, scene);
    assert.deepEqual(size, [1024, 768]);
    captures.push(options);
    return baby ? {subject, count: 1, canvas: Promise.resolve(photoCanvas())} : null;
  }
  const dialog = () => doc.body.children.find(node => node.localName === "dialog");
  const part = text => dialog().descendants().find(node => node.textContent === text);
  return {doc, cameraButton, opener, panel, events, said, captures, capture, dialog, part, subject,
    say: text => said.push(text),
    press: () => doc.dispatchEvent(new CustomEvent("babyz-house-camera-press")),
    box: name => dialog().descendants().find(node => node.localName === "label" &&
      node.textContent.startsWith(" " + name)).children[0],
    autoSave: () => panel.children.find(node => node.localName === "label").children[0]};
}

const settle = async until => {
  for (let turn = 0; turn < 200 && !until(); turn++) await new Promise(resolve => setImmediate(resolve));
};

test("a frame centres a small photo and leaves six pixels per edge when scaling a larger one", async () => {
  const {framePlace} = await import("../../web/babyz/camera-plan.mjs");
  assert.deepEqual(framePlace(31, 43, 100, 70), [35, 14, 31, 43]);
  assert.deepEqual(framePlace(300, 100, 100, 70), [6, 21, 88, 29]);
  assert.deepEqual(framePlace(100, 300, 100, 70), [41, 6, 19, 58]);
});

test("a frame draws a saved bitmap from its original bytes with the camera's border and placement", async () => {
  const page = housePage({frame: true}), {doc} = page;
  const bytes = browserPictureGalleryBmp(2, 1, Uint8Array.of(255, 0, 0, 255, 0, 0, 255, 255));
  const reference = {key: "garden.bmp", id: "first"};
  const shelf = {
    watch() {},
    items: async () => [{...reference, format: "bmp"}],
    file: async () => bytes,
  };
  let closed = false, drawn, backing;
  const source = {width: 2, height: 1, close() { closed = true; }};
  doc.defaultView = {Blob, URL: {createObjectURL: () => "blob:frame"}, async createImageBitmap(file) {
    assert.equal(file.type, "image/bmp");
    assert.deepEqual(new Uint8Array(await file.arrayBuffer()), bytes);
    return source;
  }};
  const get = doc.getElementById;
  const palette = Array(256).fill("#111111");
  palette[96] = "#222222";
  doc.getElementById = id => id === "babyz-photo-palette" ? {dataset: {palette: palette.join(",")}} : get(id);
  const context = {
    createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}),
    putImageData({data}) { backing = data; },
    drawImage(...args) { drawn = args; },
  };
  doc.createElement = name => name === "canvas" ? {getContext: () => context, toBlob: done => done({})} : element(name);
  bindBabyzCamera(doc, {storage: memoryStorage(), say: page.say,
    load: name => name === "browser-game-photo-gallery.js" ? {createGamePhotoGallery: () => shelf} : load(name)});
  const image = element("image");
  image.isConnected = true;
  image.removeAttribute = name => image.attributes.delete(name);
  await doc.dispatchEvent(new CustomEvent("babyz-frame-inset",
    {detail: {image, photo: reference, width: 20, height: 20}}));
  assert.deepEqual(page.said, []);
  assert.deepEqual(drawn, [source, 9, 10, 2, 1]);
  assert.equal(context.imageSmoothingEnabled, false);
  assert.equal(backing[0], 0x11);
  assert.equal(backing[(10 * 20 + 8) * 4], 0x22);
  assert.equal(closed, true);
  assert.equal(image.attributes.get("href"), "blob:frame");
});

test("removing a gallery photo clears its frames and cancels a pending draw even when its name is reused", async () => {
  const page = housePage({frame: true});
  const {doc} = page;
  const reference = {key: "photo", id: "first"};
  const shown = [], revoked = [], loading = [];
  let changed, items = [{...reference, format: "jxl"}];
  const shelf = {
    watch(listener) { changed = listener; },
    items: async () => items,
    pixels: async () => ({width: 1, height: 1, rgba: new Uint8ClampedArray(4)}),
  };
  doc.defaultView = {URL: {createObjectURL: () => "blob:frame", revokeObjectURL: url => revoked.push(url)}};
  const get = doc.getElementById;
  doc.getElementById = id => id === "babyz-photo-palette" ?
    {dataset: {palette: Array(256).fill("#222222").join(",")}} : get(id);
  doc.createElement = name => name === "canvas" ? {
    getContext: () => ({createImageData: () => ({data: new Uint8ClampedArray(20 * 20 * 4)}), putImageData() {}}),
    toBlob: done => loading.push(done),
  } : element(name);
  doc.querySelectorAll = () => shown;
  bindBabyzCamera(doc, {storage: memoryStorage(), say: page.say,
    load: name => name === "browser-game-photo-gallery.js" ? {createGamePhotoGallery: () => shelf} : load(name)});
  const frame = () => {
    const image = element("image");
    image.isConnected = true;
    image.getAttribute = name => image.attributes.get(name);
    image.removeAttribute = name => image.attributes.delete(name);
    shown.push(image);
    return doc.dispatchEvent(new CustomEvent("babyz-frame-inset",
      {detail: {image, photo: reference, width: 20, height: 20}}));
  };
  const first = frame();
  await settle(() => loading.length);
  loading.shift()({});
  await first;
  assert.equal(shown[0].getAttribute("href"), "blob:frame");
  const next = frame();
  await settle(() => loading.length);
  items = [{key: reference.key, id: "second"}];
  await changed();
  loading.shift()({});
  await next;
  assert.deepEqual(shown.map(image => image.getAttribute("href")), [undefined, undefined]);
  assert.deepEqual(revoked, ["blob:frame"]);
  assert.deepEqual(page.said, []);
});

test("Auto Save Photos in General Options hot-loads live and rolls back on Cancel", async () => {
  const {indexedDB} = browserDatabases(), storage = memoryStorage(), page = housePage();
  const form = element("form"), field = element("div"), get = page.doc.getElementById;
  page.doc.getElementById = id => id === "house-options-form" ? form : id === "house-options-camera" ? field : get(id);
  bindBabyzCamera(page.doc, {storage, indexedDB, say: page.say, load, capture: page.capture});
  const box = field.descendants().find(node => node.id === "babyz-auto-save");
  await settle(() => !box.disabled);
  await form.fire("babyz-options-open");
  box.checked = true;
  await box.fire("change");
  assert.equal(storage.getItem("babyz:petz-port.photo-auto-save"), "true");
  await form.fire("babyz-options-cancel");
  assert.equal(box.checked, false);
  assert.equal(storage.getItem("babyz:petz-port.photo-auto-save"), "false");
  await form.fire("babyz-options-open");
  box.checked = true;
  await box.fire("change");
  await form.fire("submit");
  assert.equal(storage.getItem("babyz:petz-port.photo-auto-save"), "true");
  box.checked = false;
  await box.fire("change");
  await form.fire("submit");
  await page.press();
  assert.equal(page.dialog().open, true);
  assert.match(page.box("Auto Save Photos").parent.title, /General Options/);
});

test("putting a photo in a new frame keeps both options and places the saved gallery item in the current room", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const {indexedDB} = browserDatabases(), storage = memoryStorage(), page = housePage({frame: true});
  const frames = [];
  page.doc.addEventListener("babyz-frame-photo", ({detail}) => {
    frames.push(detail);
    detail.placed = true;
    detail.saved = false;
  });
  bindBabyzCamera(page.doc, {storage, indexedDB, say: page.say, load, capture: page.capture});
  await page.press();
  const frame = page.part("Put in new picture frame");
  assert.equal(frame.disabled, false);
  const background = page.box("Include background");
  background.checked = true;
  page.box("Auto Save Photos").checked = true;
  await frame.fire("click");
  assert.equal(page.dialog().open, false);
  assert.match(page.said.at(-1), /this visit only/);
  assert.equal(storage.getItem("babyz:petz-port.photo-background"), "true");
  assert.equal(storage.getItem("babyz:petz-port.photo-auto-save"), "true");
  assert.equal(frames.length, 1);
  assert.equal(frames[0].scene, page.doc.querySelector("section.house-room:not([hidden])").querySelector(".scene"));
  const gallery = await createBabyzPhotoGallery({indexedDB, load});
  const [item] = await gallery.items();
  assert.deepEqual(frames[0].photo, {key: item.key, id: item.id});
  assert.equal(item.name, "babyz0.jxl");
  gallery.close();
});

test("a frame uses the room at the button press and skips placement if the player travels during the save", async () => {
  await loadBrowserPictureJxl({encoder: true});
  for (const duringSave of [false, true]) {
    const {indexedDB} = browserDatabases(), page = housePage({frame: true});
    const room = page.doc.querySelector("section.house-room:not([hidden])"), kitchen = element("div");
    function travel() {
      room.dataset.room = "Kitchen";
      room.querySelector = selector => selector === ".scene" ? kitchen : null;
    }
    const frames = [];
    page.doc.addEventListener("babyz-frame-photo", ({detail}) => {
      frames.push(detail.scene);
      detail.placed = detail.saved = true;
    });
    bindBabyzCamera(page.doc, {storage: memoryStorage(), indexedDB, say: page.say, load, capture: page.capture});
    await page.press();
    if (!duringSave) travel();
    const saving = page.part("Put in new picture frame").fire("click");
    if (duringSave) travel();
    await saving;
    assert.equal(page.dialog().open, false);
    assert.deepEqual(frames, duringSave ? [] : [kitchen]);
    const gallery = await createBabyzPhotoGallery({indexedDB, load});
    const items = await gallery.items();
    assert.equal(items.length, 1);
    assert.equal(items[0].room, "Nursery");
    assert.ok(page.said.at(-1).includes(items[0].name));
    if (duringSave) assert.match(page.said.at(-1), /No frame was placed/);
    gallery.close();
  }
});

test("a camera press plays the shutter and opens the photo dialog, and Save keeps the photo and its room", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const {indexedDB} = browserDatabases(), storage = memoryStorage(), page = housePage();
  const camera = bindBabyzCamera(page.doc, {storage, indexedDB, say: page.say, load, capture: page.capture});
  assert.ok(camera);
  assert.equal(page.cameraButton.hidden, false);
  // A press resolves once the photo is taken.
  await page.press();
  assert.equal(page.dialog().open, true);
  assert.deepEqual(page.events, ["babyz-house-camera-press", "babyz-camera-shutter"]);
  // The first photo is of one baby, with the background off as the original starts.
  assert.deepEqual(page.captures, [{background: false, kind: ANOTHER, last: null}]);
  const dialog = page.dialog();
  assert.equal(dialog.attributes.get("aria-label"), "Babyz Photo Shoot");
  const note = dialog.descendants().find(node => node.attributes.get("role") === "status");
  assert.equal(note.textContent, photoNote(2, 1));
  // Help works even on a page without the Baby Book or the Red Picture Frame.
  const disabled = text => page.part(text).disabled;
  assert.deepEqual(["Take Another Photo", "Take Other Babyz Photos", "Take All Babyz Photos"].map(disabled),
    [false, true, true]);
  assert.deepEqual(["Put in Babybook", "Put in new picture frame", "Help", "Save", "Cancel"].map(disabled),
    [true, true, false, false, false]);
  await page.part("Help").fire("click");
  const help = page.doc.body.descendants().find(node => node.id === "babyz-camera-help");
  assert.equal(help.open, true);
  await page.press();
  assert.equal(page.captures.length, 1);
  assert.ok(help.children.some(node => node.textContent.includes("Take All Babyz Photos")));
  assert.ok(help.children.every(node => !/Put in Babybook|new picture frame/.test(node.textContent)));
  await help.children.find(node => node.textContent === "Back to photo").fire("click");
  assert.equal(help.open, false);
  assert.equal(dialog.open, true);
  assert.equal(page.captures.length, 1);
  // The Auto Save box names the page's own box in its tooltip.
  assert.equal(page.box("Auto Save Photos").parent.title, AUTO_SAVE_HINT);
  // The background box applies to the next photo at once, and is kept.
  const background = page.box("Include background");
  background.checked = true;
  await background.fire("change");
  assert.equal(storage.getItem("babyz:petz-port.photo-background"), "true");
  page.box("Auto Save Photos").checked = true;
  await page.part("Take Another Photo").fire("click");
  assert.deepEqual(page.captures[1], {background: true, kind: ANOTHER, last: page.subject});
  assert.equal(page.box("Auto Save Photos").checked, true);
  assert.equal(dialog.open, true);
  // Save keeps the photo as babyz0.jxl taken in the Nursery, keeps the Auto Save box and closes the dialog.
  await page.part("Save").fire("click");
  assert.equal(dialog.open, false);
  assert.deepEqual(page.said, ["The photo is kept in the Picture Gallery as babyz0.jxl."]);
  assert.equal(storage.getItem("babyz:petz-port.photo-auto-save"), "true");
  const gallery = await createBabyzPhotoGallery({indexedDB, load});
  assert.deepEqual((await gallery.items()).map(item => [item.name, item.room]), [["babyz0.jxl", "Nursery"]]);
});

async function pressSpace(page, options = {}) {
  const event = {type: "keydown", key: " ", target: page.doc.body, defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; }, ...options};
  await page.doc.dispatchEvent(event);
  return event.defaultPrevented;
}

test("Space takes a photo with a toy in hand and repeats the open preview's take button", async () => {
  const {indexedDB} = browserDatabases(), page = housePage();
  const scene = page.doc.querySelector("section.house-room:not([hidden])").querySelector(".scene");
  scene.dataset.heldToy = "ball";
  const capture = (...args) => ({...page.capture(...args), count: 2});
  bindBabyzCamera(page.doc, {storage: memoryStorage(), indexedDB, say: page.say, load, capture});
  assert.ok(await pressSpace(page));
  assert.equal(scene.dataset.heldToy, "ball");
  assert.equal(page.dialog().open, true);
  assert.deepEqual(page.events, ["keydown", "babyz-camera-shutter"]);
  await page.part("Take Other Babyz Photos").fire("click");
  await pressSpace(page);
  await page.part("Cancel").fire("click");
  await pressSpace(page);
  assert.deepEqual(page.captures.map(item => item.kind), [ANOTHER, OTHER, OTHER, ANOTHER]);
});

test("Space leaves controls and menus alone and holding it down takes just one photo", async () => {
  const {indexedDB} = browserDatabases(), page = housePage();
  bindBabyzCamera(page.doc, {storage: memoryStorage(), indexedDB, say: page.say, load, capture: page.capture});
  for (const options of [{key: "Enter"}, {ctrlKey: true}, {altKey: true}, {shiftKey: true}, {metaKey: true},
    {isComposing: true}, {target: element("textarea")}, {target: element("input")}, {target: element("g")},
    {target: page.cameraButton}]) assert.equal(await pressSpace(page, options), false);
  await pressSpace(page, {defaultPrevented: true});
  const query = page.doc.querySelector;
  page.doc.querySelector = selector => query(selector) ?? element("dialog");
  assert.equal(await pressSpace(page), false);
  page.doc.querySelector = query;
  assert.equal(page.captures.length, 0);
  await pressSpace(page);
  assert.ok(await pressSpace(page, {repeat: true}));
  assert.equal(page.captures.length, 1);
});

test("a press while the dialog is open takes the next photo into it, and Cancel keeps nothing", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const {indexedDB} = browserDatabases(), storage = memoryStorage(), page = housePage();
  bindBabyzCamera(page.doc, {storage, indexedDB, say: page.say, load, capture: page.capture});
  await page.press();
  await page.press();
  assert.equal(page.captures.length, 2);
  assert.equal(page.dialog().open, true);
  await page.part("Cancel").fire("click");
  assert.equal(page.dialog().open, false);
  assert.deepEqual(await (await createBabyzPhotoGallery({indexedDB, load})).items(), []);
});

async function bitmapPicker(page) {
  const done = page.part("Save Bitmap...").fire("click");
  const find = () => page.doc.body.children.find(node => node.id === "babyz-save-bitmap");
  await settle(() => find()?.open);
  const dialog = find();
  assert.equal(dialog.attributes.get("aria-label"), "Select Photo Destination");
  const form = dialog.children.find(node => node.localName === "form");
  const input = form.descendants().find(node => node.localName === "input");
  const submit = () => form.fire("submit", {preventDefault() {}});
  const cancel = () => form.children.find(node => node.textContent === "Cancel").fire("click");
  return {dialog, form, input, submit, cancel, done};
}

test("Save Bitmap keeps the preview during naming, cancel and retry, then downloads an indexed camera photo", async () => {
  const colors = Array(256).fill("#000000");
  colors[3] = "#ff0000";
  colors[9] = "#0000ff";
  const palette = colors.join(","), page = housePage({palette}), storage = memoryStorage();
  const downloads = [];
  const download = file => {
    if (!downloads.length) {
      downloads.push(null);
      throw new Error("Download blocked.");
    }
    downloads.push(file);
  };
  const {indexedDB, model} = browserDatabases();
  bindBabyzCamera(page.doc, {storage, indexedDB, say: page.say, load, capture: page.capture, download});
  await page.press();
  const first = await bitmapPicker(page);
  assert.equal(first.input.value, "babyz0.bmp");
  await page.press();
  assert.equal(page.captures.length, 1);
  await first.cancel();
  await first.done;
  assert.equal(page.dialog().open, true);
  assert.equal(first.dialog.parent.children.includes(first.dialog), false);
  page.box("Auto Save Photos").checked = true;
  const next = await bitmapPicker(page);
  for (const invalid of ["", "../away", "CON.bmp", "lpt2.one", "A".repeat(237), "\u65e5"]) {
    next.input.value = invalid;
    await next.submit();
    assert.equal(next.dialog.open, true);
    assert.equal(next.input.focused, true);
    assert.deepEqual(downloads, []);
  }
  next.input.value = "Café";
  await next.submit();
  assert.equal(next.dialog.open, true);
  assert.ok(next.form.children.some(node => node.textContent.includes("Download blocked")));
  await next.submit();
  await next.done;
  assert.equal(page.dialog().open, false);
  assert.equal(storage.getItem("babyz:petz-port.photo-auto-save"), "true");
  const file = downloads[1];
  assert.deepEqual([file.name, file.type], ["Café.bmp", "image/bmp"]);
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()),
    gameBitmap(2, 1, photoCanvas().getContext().getImageData().data, gamePalette(palette)));
  assert.equal(model(BABYZ_GALLERY_DATABASE), undefined);
});

test("a failed Auto Save still offers the off-palette pixels as a 24-bit bitmap", async () => {
  const page = housePage({palette: Array(256).fill("#000000").join(",")});
  const storage = memoryStorage([["babyz:petz-port.photo-auto-save", "true"]]);
  const indexedDB = {open() { throw new Error("Storage blocked."); }};
  const downloads = [];
  bindBabyzCamera(page.doc, {storage, indexedDB, say: page.say, load, capture: page.capture,
    download: file => downloads.push(file)});
  await page.press();
  assert.match(page.said[0], /Auto Save could not keep/);
  assert.equal(page.dialog().open, true);
  for (const name of ["babyz0.bmp", "babyz1.bmp"]) {
    if (downloads.length) await page.press();
    const picker = await bitmapPicker(page);
    assert.equal(picker.input.value, name);
    await picker.submit();
    await picker.done;
    assert.equal(downloads.at(-1).name, name);
    assert.deepEqual(new Uint8Array(await downloads.at(-1).arrayBuffer()),
      browserPictureGalleryBmp(2, 1, photoCanvas().getContext().getImageData().data));
  }
});

test("a hosted camera without IndexedDB can download the preview without changing Auto Save", async () => {
  const page = housePage({frame: true}), downloads = [];
  const storage = memoryStorage([["babyz:petz-port.photo-auto-save", "true"]]);
  bindBabyzCamera(page.doc, {storage, indexedDB: null, say: page.say, load, capture: page.capture,
    download: file => downloads.push(file)});
  await page.press();
  assert.ok(page.part("Save").disabled);
  assert.ok(page.part("Put in new picture frame").disabled);
  assert.ok(page.box("Auto Save Photos").disabled);
  const picker = await bitmapPicker(page);
  await picker.submit();
  await picker.done;
  assert.equal(downloads[0].name, "babyz0.bmp");
  assert.equal(storage.getItem("babyz:petz-port.photo-auto-save"), "true");
});

test("a slow gallery cannot block a download or replace the typed bitmap name", async () => {
  const page = housePage(), requests = [], downloads = [];
  const indexedDB = {open() {
    const request = {result: {close() {}}};
    requests.push(request);
    return request;
  }};
  const shelf = {items: async () => [{name: "babyz0.jxl"}]};
  bindBabyzCamera(page.doc, {storage: memoryStorage(), indexedDB, say: page.say, capture: page.capture,
    load: name => name === "browser-game-photo-gallery.js" ? {createGamePhotoGallery: () => shelf} : load(name),
    download: file => downloads.push(file.name)});
  await page.press();
  const first = await bitmapPicker(page);
  await first.submit();
  await first.done;
  assert.deepEqual(downloads, ["babyz0.bmp"]);
  await page.press();
  const next = await bitmapPicker(page);
  next.input.value = "Park.bmp";
  await next.input.fire("input");
  for (const request of requests) request.onsuccess();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(next.input.value, "Park.bmp");
  await next.submit();
  await next.done;
  assert.deepEqual(downloads, ["babyz0.bmp", "Park.bmp"]);
});

test("with Auto Save on a press keeps the photo at once, and a full gallery still allows a bitmap download", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const {indexedDB, model} = browserDatabases(), page = housePage();
  const storage = memoryStorage([["babyz:petz-port.photo-auto-save", "true"]]);
  const downloads = [];
  bindBabyzCamera(page.doc, {storage, indexedDB, say: page.say, load, capture: page.capture,
    download: file => downloads.push(file)});
  // The page's own Auto Save Photos box beside the Picture Gallery button shows the kept choice.
  const box = page.autoSave();
  await settle(() => !box.disabled);
  assert.equal(box.checked, true);
  await page.press();
  assert.deepEqual(page.events, ["babyz-house-camera-press", "babyz-camera-shutter"]);
  const gallery = await createBabyzPhotoGallery({indexedDB, load});
  const originals = await gallery.items();
  assert.deepEqual(originals.map(item => item.name), ["babyz0.jxl"]);
  assert.equal(page.dialog(), undefined);
  // Fill every other name below the limit, then press again.
  const files = model(BABYZ_GALLERY_DATABASE), [first] = files.rows("files");
  for (let n = 1; n < BABYZ_PHOTO_LIMIT; n++) {
    const name = "babyz" + n + ".jxl";
    files.put("files", {...first, ordinal: 1000 + n, key: name, name});
  }
  await page.press();
  assert.equal(page.dialog().open, true);
  assert.deepEqual(page.said, [autoSaveFull(BABYZ_PHOTO_LIMIT)]);
  // Save at the limit keeps nothing and leaves the dialog open.
  await page.part("Save").fire("click");
  assert.deepEqual(page.said, [autoSaveFull(BABYZ_PHOTO_LIMIT), saveFull(BABYZ_PHOTO_LIMIT)]);
  assert.equal(page.dialog().open, true);
  // Free one slot with the preview still open. A retake fills it and dismisses the old preview.
  assert.equal((await gallery.remove(originals[0])).ok, true);
  await page.part("Take Another Photo").fire("click");
  assert.equal(page.dialog().open, false);
  assert.equal((await gallery.items()).length, BABYZ_PHOTO_LIMIT);
  await page.press();
  assert.equal(page.dialog().open, true);
  assert.equal(page.said.at(-1), autoSaveFull(BABYZ_PHOTO_LIMIT));
  const picker = await bitmapPicker(page);
  await settle(() => picker.input.value === "babyz256.bmp");
  assert.equal(picker.input.value, "babyz256.bmp");
  await picker.submit();
  await picker.done;
  assert.equal(downloads[0].name, "babyz256.bmp");
  assert.equal(page.dialog().open, false);
  assert.equal((await gallery.items()).length, BABYZ_PHOTO_LIMIT);
  // Unticking the page's box turns Auto Save off.
  box.checked = false;
  await box.fire("change");
  assert.equal(storage.getItem("babyz:petz-port.photo-auto-save"), "false");
});

test("with the page's Baby Book, Put in Babybook keeps the photo for the book and closes the dialog", async () => {
  await loadBrowserPictureJxl({encoder: true});
  const {indexedDB} = browserDatabases(), page = housePage();
  // The book (book.mjs) is given the camera's way to keep the photo, and answers what the gallery kept.
  const kept = [];
  const book = {putPhoto: async keep => { kept.push(await keep()); }};
  bindBabyzCamera(page.doc, {storage: memoryStorage(), indexedDB, say: page.say, load, capture: page.capture, book});
  await page.press();
  const put = page.part("Put in Babybook");
  assert.equal(put.disabled, false);
  await put.fire("click");
  await settle(() => kept.length);
  assert.deepEqual(Object.keys(kept[0]).sort(), ["file", "id", "key", "name"]);
  assert.equal(kept[0].key, "babyz0.jxl");
  assert.equal(page.dialog().open, false);
});

test("a new group cannot change the camera's last subject by reusing a guest's drawing", async () => {
  const {indexedDB} = browserDatabases(), page = housePage();
  const pictured = await sha256(authoredBaby({role: "other"}));
  const replacement = await sha256(authoredBaby({role: "source"}));
  let id = pictured;
  page.subject.getAttribute = name => name === "data-adoption-id" ? id : null;
  page.doc.addEventListener("babyz-camera-shutter", () => { id = replacement; });
  bindBabyzCamera(page.doc, {storage: memoryStorage(), indexedDB, say: page.say, load, capture: page.capture});
  await page.press();
  await page.press();
  assert.equal(page.captures[1].last, pictured);
});

test("a press during the book chooser leaves the pictured group and its preview in place", async () => {
  const {indexedDB} = browserDatabases(), page = housePage();
  const adoptions = [await sha256(authoredBaby()), await sha256(authoredBaby({role: "other"}))];
  let cancel, chosen;
  const book = {putPhoto(keep, ids) {
    chosen = ids;
    return new Promise(resolve => { cancel = resolve; });
  }};
  const capture = (...args) => ({...page.capture(...args), count: 2,
    adoptions: args.at(-1).kind === ALL ? adoptions : null});
  bindBabyzCamera(page.doc, {storage: memoryStorage(), indexedDB, say: page.say, load, capture, book});
  await page.press();
  await page.part("Take All Babyz Photos").fire("click");
  const choosing = page.part("Put in Babybook").fire("click");
  assert.deepEqual(chosen, adoptions);
  await page.press();
  await page.part("Take Other Babyz Photos").fire("click");
  assert.deepEqual(page.captures.map(item => item.kind), [ANOTHER, ALL]);
  cancel();
  await choosing;
  assert.equal(page.dialog().open, true);
  await page.press();
  assert.deepEqual(page.captures.map(item => item.kind), [ANOTHER, ALL, ALL]);
});

test("without a baby in the room the camera says so and plays no shutter", async () => {
  const {indexedDB} = browserDatabases(), page = housePage({baby: false});
  bindBabyzCamera(page.doc, {storage: memoryStorage(), indexedDB, say: page.say, load, capture: page.capture});
  await page.press();
  assert.deepEqual(page.said, [NO_BABY]);
  assert.deepEqual(page.events, ["babyz-house-camera-press"]);
  assert.equal(page.dialog(), undefined);
});

test("a hosted house binds the camera even if browser storage blocks the gallery", async () => {
  // A page opened from disk keeps no photos: its camera button stays hidden and no Auto Save box is added.
  for (const [protocol, shown, gallery] of [["file:", false, false], ["http:", true, true], ["https:", true, false]]) {
    const page = housePage(), {indexedDB} = browserDatabases();
    const on = node => Object.assign(node, {addEventListener() {}});
    const nodes = {"babyz-storage": {dataset: {room: "Nursery"}}, "babyz-storage-status": {textContent: ""},
      "babyz-back-up": on({}), "babyz-restore": on({}), "babyz-restore-file": on({})};
    const doc = Object.assign(page.doc, {location: {protocol}});
    const ownIds = doc.getElementById;
    doc.getElementById = id => nodes[id] ?? ownIds(id);
    bindBabyzStorage(doc, {getStorage: () => memoryStorage(), getSession: () => memoryStorage(),
      getIndexedDB() {
        if (protocol === "https:") throw new Error("Storage blocked.");
        return indexedDB;
      }, loadShared: load});
    assert.equal(page.cameraButton.hidden, !shown, protocol);
    assert.equal(page.panel.children.some(node => node.localName === "label"), gallery, protocol);
  }
  // A page without the bar's camera button has no camera.
  const page = housePage();
  page.doc.getElementById = () => null;
  assert.equal(bindBabyzCamera(page.doc, {storage: memoryStorage(), indexedDB: null, say: page.say, load}), null);
});
