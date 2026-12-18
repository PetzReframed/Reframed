// The glass of the Clothes Closet's mirror (web/babyz/mirror.mjs, babyz/rooms.md#the-mirror-on-the-pages) on a model of
// the scene: a <use> of each drawing that can reach the strip, x 721 to 791, in the order the scene draws them.
import assert from "node:assert/strict";
import test from "node:test";
import {bindMirror} from "../../web/babyz/mirror.mjs";

const drawing = (id, drop) => ({localName: "svg", id, dataset: drop ? {drop} : {}, style: {zIndex: ""}});

// The scene with its mirror and `drawings` after it. `changed` runs the module's answer to a change of the scene, and
// `ordered` its answer to a new draw order.
function closet(drawings) {
  let ordered = null;
  const scene = {addEventListener(type, answer) {
    assert.equal(type, "babyz-draw-order-changed");
    ordered = answer;
  }};
  const image = {dataset: {strip: "721,791"}, children: [], replaced: 0,
    replaceChildren(...children) { this.children = children; this.replaced++; }};
  const glass = {...drawing(""), parentNode: scene};
  image.ownerSVGElement = glass;
  scene.children = [{localName: "img", id: "", dataset: {}}, glass, ...drawings];
  let changed = null;
  const before = globalThis.MutationObserver;
  globalThis.MutationObserver = class {
    constructor(answer) { changed = answer; }
    observe(target, options) { assert.deepEqual([target, options], [scene, {childList: true}]); }
  };
  try {
    bindMirror({getElementById: id => id === "mirror-image" ? image : null, createElementNS: () => ({
      setAttribute(name, value) { this[name] = value; }})});
  } finally { globalThis.MutationObserver = before; }
  const shown = () => image.children.map(use => use.href);
  return {scene, glass, image, shown, changed: () => changed(), ordered: () => ordered()};
}

test("the glass shows the drawings that can reach the strip, and no closet away from it", () => {
  const toy = drawing(""), baby = drawing("");
  const {shown, glass} = closet([drawing("clothes-closet", "259,0,577,127"), drawing("misc-closet", "600,0,774,354"),
                                 toy, baby]);
  assert.deepEqual(shown(), ["#misc-closet", "#mirrored-0", "#mirrored-1"]);
  assert.deepEqual([toy.id, baby.id, glass.id], ["mirrored-0", "mirrored-1", ""]);
});

test("the glass keeps the scene's order, and a toy's copy gets a name of its own", () => {
  const toy = drawing(""), baby = drawing("");
  const {scene, image, shown, changed, ordered} = closet([toy, baby]);
  const [first, second] = image.children;
  // A copy of the toy joins before it, with the toy's name until the module answers.
  const copy = drawing(toy.id);
  scene.children = [...scene.children.slice(0, 2), copy, toy, baby];
  changed();
  assert.deepEqual([copy.id, shown()], ["mirrored-2", ["#mirrored-2", "#mirrored-0", "#mirrored-1"]]);
  // The copy goes, and the toy is picked up and drawn over the baby.
  scene.children = [...scene.children.slice(0, 2), toy, baby];
  changed();
  assert.deepEqual(image.children, [first, second]);
  [toy.style.zIndex, baby.style.zIndex] = ["10", "9"];
  ordered();
  assert.deepEqual(image.children, [second, first]);
  // A change that leaves the order as it was leaves the glass alone.
  const {replaced} = image;
  changed();
  assert.equal(image.replaced, replaced);
});

test("a room without a mirror is left alone", () => {
  bindMirror({getElementById: () => null});
});
