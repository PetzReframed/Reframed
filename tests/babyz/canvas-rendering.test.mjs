// Direct RGBA <canvas> surface blitting for Babyz live frames (web/babyz/ball-model-drawing.mjs,
// web/babyz/live-models.mjs): pixel-for-pixel equality against the reference runPath SVG output across body balls,
// paint balls, polygons, lines, palette-244 outlines, clipped irises, eyelids, eyelashes and parted high-chair tray
// and held-toy frames, plus live <foreignObject><canvas> DOM updates, camera snapshot capture and SVG fallback.
import assert from "node:assert/strict";
import test from "node:test";
import {drawBallModel, drawClippedEye, drawModelSurfaces, drawPictureSurfaces, eyeBasis}
  from "../../web/babyz/ball-model-drawing.mjs";
import {capturePhoto} from "../../web/babyz/camera.mjs";
import {PHOTO_KINDS} from "../../web/babyz/camera-plan.mjs";
import {createEyes} from "../../web/babyz/eyes.mjs";
import {bindLiveModels, blitSurfaceToCanvas, drawBabyFrame, liveFrameAttributes, pathCovers, pictureMarkup}
  from "../../web/babyz/live-models.mjs";

const PALETTE = Array.from({length: 256}, (_, index) => {
  const r = (index * 37 + 17) & 255;
  const g = (index * 73 + 41) & 255;
  const b = (index * 109 + 83) & 255;
  return `#${[r, g, b].map(v => v.toString(16).padStart(2, "0")).join("")}`;
});
PALETTE[0xf4] = "#101418";

const at = (x, y, z = 0, rx = 0, ry = 0, rz = 0) => [x, y, z, rx, ry, rz];

function ball(fields = {}) {
  return {diameter: 24, shown: true, fill: 42, outline: -1, outlineColor: -1, fuzz: 0, texture: null, ...fields};
}

function line(start, end, fill, mode = -1, extra = {}) {
  return {start, end, fill, left: -1, right: -1, startWidth: 100, endWidth: 100, outline: -1, fuzz: 0, mode, ...extra};
}

function parseHexRgba(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255, 255];
}

// Rasterizes an SVG markup fragment made of <path fill="#rrggbb" d="..."/> elements (outside <clipPath>) onto an
// RGBA buffer covering [left, top, left + width, top + height) by evaluating pathCovers(d) in paint order.
function rasterizePathMarkup(markup, left, top, width, height) {
  const stripped = markup.replace(/<clipPath\b[^>]*>[\s\S]*?<\/clipPath>/g, "");
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [, fill, d] of stripped.matchAll(/<path\b[^>]*\bfill="(#[0-9a-fA-F]{6})"[^>]*\bd="([^"]*)"/g)) {
    const rgba = parseHexRgba(fill);
    const covers = pathCovers(d);
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        if (covers(left + col, top + row)) data.set(rgba, (row * width + col) * 4);
      }
    }
  }
  return data;
}

// Produces the exact SVG <path> markup that bindLiveModels writes in SVG fallback mode (including drawEyes eyelids).
function referenceSvgMarkup(form, number, {
  yaw = 0, roll = 0, overBall = null, inPlace = false,
  layers = "", lids = null, lidColors = null, lookAtUser = false,
  dx = 0, dy = 0,
} = {}) {
  let renderedMarkup = "";
  const group = createSvgTestNode("g", {id: "ref-pose", "data-live-frame": String(number)});
  if (typeof overBall === "number" && !inPlace) group.setAttribute("data-tray-ball", String(overBall));
  const placeAttrs = {href: "#ref-pose", "data-turn": String(yaw), "data-roll": String(roll)};
  if (layers) placeAttrs["data-layers"] = layers;
  if (inPlace && typeof overBall === "number") placeAttrs["data-held-ball"] = String(overBall);
  if (Array.isArray(overBall)) {
    placeAttrs["data-held-ball"] = String(overBall[0]);
    group.setAttribute("data-tray-ball", String(overBall[1]));
  }
  const place = createSvgTestNode("use", placeAttrs);
  const {lidColors: formLidColors, ...rawForm} = form;
  const resolvedLids = lidColors ?? formLidColors ?? null;
  const elements = {
    "entry-reference-0": group,
    "ref-pose": group,
    "room-entry-pose": place,
    "baby-live": {
      dataset: {render: "svg"},
      liveForm: {...rawForm, origin: [-dx, -dy]},
    },
  };
  if (resolvedLids) {
    elements["baby-eyes"] = {dataset: {...resolvedLids}};
  }
  if (lookAtUser) {
    elements["pose-gaze"] = {checked: true, addEventListener() {}};
  }
  const listeners = {};
  const timers = [];
  const doc = {
    getElementById: id => elements[id] ?? null,
    querySelectorAll: selector => selector.includes("#room-entry-pose") ? [place] : [],
    createElementNS: (_, tag) => createSvgTestNode(tag),
    addEventListener(type, fn) { listeners[type] = fn; },
    dispatchEvent() {},
  };
  const clock = {Math: {random: () => 0.5}, setTimeout(fn) { timers.push(fn); }};
  const savedObserver = globalThis.MutationObserver;
  globalThis.MutationObserver = class { observe() {} };
  try {
    bindLiveModels(doc, clock);
    if (lids && listeners["babyz-baby-eyes"]) {
      for (const [fudger, key] of [[15, "rightClosure"], [16, "leftClosure"], [17, "rightSlant"], [18, "leftSlant"]]) {
        listeners["babyz-baby-eyes"]({detail: {fudger, target: lids[key]}});
      }
      for (let i = 0; i < 40; i++) timers.shift()?.();
    }
    renderedMarkup = serializeMockSvgMarkup(group);
  } finally {
    if (savedObserver === undefined) delete globalThis.MutationObserver;
    else globalThis.MutationObserver = savedObserver;
  }
  return renderedMarkup;
}

// Minimal DOM node supporting both innerHTML path parsing for SVG fallback comparison and full tree operations for
// <foreignObject><canvas> and camera.mjs capturePhoto.
function createSvgTestNode(localName, initialAttributes = {}, {canvas2d = false} = {}) {
  const attrMap = new Map();
  const node = {
    localName,
    namespaceURI: localName === "canvas" ? "http://www.w3.org/1999/xhtml" : "http://www.w3.org/2000/svg",
    dataset: {},
    style: {},
    children: [],
    parentNode: null,
    ownerSVGElement: null,
    hidden: false,
    _innerHTML: "",
    get attributes() {
      return Array.from(attrMap, ([name, value]) => ({name, value}));
    },
    get firstElementChild() {
      return this.children[0] ?? null;
    },
    get previousSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.children.indexOf(this);
      return idx > 0 ? this.parentNode.children[idx - 1] : null;
    },
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.children.indexOf(this);
      return idx >= 0 && idx + 1 < this.parentNode.children.length ? this.parentNode.children[idx + 1] : null;
    },
    get previousElementSibling() {
      return this.previousSibling;
    },
    hasAttribute(name) {
      return attrMap.has(name);
    },
    getAttribute(name) {
      return attrMap.get(name) ?? null;
    },
    setAttribute(name, value) {
      const str = String(value);
      attrMap.set(name, str);
      if (name === "id") this.id = str;
      if (name.startsWith("data-")) {
        const camel = name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
        this.dataset[camel] = str;
      }
      this._notify?.("attributes", name);
    },
    removeAttribute(name) {
      attrMap.delete(name);
      if (name === "id") delete this.id;
      if (name.startsWith("data-")) {
        const camel = name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
        delete this.dataset[camel];
      }
      this._notify?.("attributes", name);
    },
    appendChild(child) {
      if (child.parentNode) child.remove();
      child.parentNode = this;
      child.ownerSVGElement = this.localName === "svg" ? this : this.ownerSVGElement;
      propagateOwnerSvg(child, child.ownerSVGElement);
      this.children.push(child);
      this._notify?.("childList");
      return child;
    },
    append(...items) {
      for (const item of items) this.appendChild(item);
    },
    prepend(...items) {
      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        if (item.parentNode) item.remove();
        item.parentNode = this;
        item.ownerSVGElement = this.localName === "svg" ? this : this.ownerSVGElement;
        propagateOwnerSvg(item, item.ownerSVGElement);
        this.children.unshift(item);
      }
      this._notify?.("childList");
    },
    insertBefore(child, reference) {
      if (!reference) return this.appendChild(child);
      if (child.parentNode) child.remove();
      child.parentNode = this;
      child.ownerSVGElement = this.localName === "svg" ? this : this.ownerSVGElement;
      propagateOwnerSvg(child, child.ownerSVGElement);
      const idx = this.children.indexOf(reference);
      this.children.splice(idx < 0 ? this.children.length : idx, 0, child);
      this._notify?.("childList");
      return child;
    },
    before(...items) {
      if (!this.parentNode) return;
      for (const item of items) this.parentNode.insertBefore(item, this);
    },
    after(...items) {
      if (!this.parentNode) return;
      let ref = this.nextSibling;
      for (const item of items) this.parentNode.insertBefore(item, ref);
    },
    remove() {
      if (!this.parentNode) return;
      const parent = this.parentNode;
      const idx = parent.children.indexOf(this);
      if (idx >= 0) parent.children.splice(idx, 1);
      this.parentNode = null;
      parent._notify?.("childList");
    },
    replaceChildren(...items) {
      for (const child of this.children) child.parentNode = null;
      this.children = [];
      this._innerHTML = "";
      for (const item of items) this.appendChild(item);
      this._notify?.("childList");
    },
    contains(other) {
      return other === this || this.children.some(child => child.contains?.(other));
    },
    cloneNode(deep = false) {
      const init = Object.fromEntries(attrMap);
      const copy = createSvgTestNode(localName, init, {canvas2d});
      Object.assign(copy.dataset, this.dataset);
      if (deep) {
        if (this.children.length) {
          for (const child of this.children) copy.appendChild(child.cloneNode(true));
        } else if (this._innerHTML) {
          copy.innerHTML = this._innerHTML;
        }
      }
      return copy;
    },
    querySelectorAll(selector) {
      const all = descendantsOf(this);
      if (selector === "*") return all;
      if (selector === "[id]") return all.filter(n => Boolean(n.id));
      if (selector === "[data-eye]") return all.filter(n => n.hasAttribute("data-eye"));
      if (selector === "path") return all.filter(n => n.localName === "path");
      if (selector === "path[d]") return all.filter(n => n.localName === "path" && n.hasAttribute("d"));
      if (selector === "foreignObject") return all.filter(n => n.localName === "foreignObject");
      if (selector === "canvas") return all.filter(n => n.localName === "canvas");
      if (selector.includes("data-baby-toy")) {
        const parts = ["data-baby-toy", "data-baby-over-toy", "data-baby-tray", "data-baby-over-tray"];
        return all.filter(n => parts.some(key => n.hasAttribute(key)));
      }
      const useAttr = /^use\[([^\]]+)\]$/.exec(selector);
      if (useAttr) return all.filter(n => n.localName === "use" && n.hasAttribute(useAttr[1]));
      const layerMatch = /^\[data-live-layer="([^"]+)"\]$/.exec(selector);
      if (layerMatch) return all.filter(n => n.getAttribute("data-live-layer") === layerMatch[1]);
      return [];
    },
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] ?? null;
    },
    get innerHTML() {
      return this.children.length ? serializeMockSvgChildren(this) : this._innerHTML;
    },
    set innerHTML(markup) {
      this._innerHTML = String(markup);
      this.children = parseSimpleSvgFragment(this._innerHTML, this, canvas2d);
    },
  };
  for (const [k, v] of Object.entries(initialAttributes)) node.setAttribute(k, v);
  if (localName === "canvas" && canvas2d) {
    node.width = 0;
    node.height = 0;
    node.putCount = 0;
    node.pixels = new Uint8ClampedArray(0);
    const ctx = {
      createImageData: (w, h) => ({width: w, height: h, data: new Uint8ClampedArray(w * h * 4)}),
      putImageData(img, ox = 0, oy = 0) {
        if (node.pixels.length !== node.width * node.height * 4) {
          node.pixels = new Uint8ClampedArray(node.width * node.height * 4);
        }
        for (let row = 0; row < img.height; row++) {
          const ty = oy + row;
          if (ty < 0 || ty >= node.height) continue;
          for (let col = 0; col < img.width; col++) {
            const tx = ox + col;
            if (tx < 0 || tx >= node.width) continue;
            const src = (row * img.width + col) * 4;
            const dst = (ty * node.width + tx) * 4;
            node.pixels.set(img.data.subarray(src, src + 4), dst);
          }
        }
        node.putCount++;
      },
      getImageData: (ox, oy, w, h) => {
        const out = new Uint8ClampedArray(w * h * 4);
        for (let row = 0; row < h; row++) {
          for (let col = 0; col < w; col++) {
            const src = ((oy + row) * node.width + (ox + col)) * 4;
            out.set(node.pixels.subarray(src, src + 4), (row * w + col) * 4);
          }
        }
        return {width: w, height: h, data: out};
      },
    };
    node.getContext = type => (type === "2d" ? ctx : null);
  }
  return node;
}

function propagateOwnerSvg(node, svg) {
  for (const child of node.children ?? []) {
    child.ownerSVGElement = child.localName === "svg" ? child : svg;
    propagateOwnerSvg(child, child.ownerSVGElement);
  }
}

function descendantsOf(root) {
  const out = [];
  for (const child of root.children ?? []) {
    out.push(child, ...descendantsOf(child));
  }
  return out;
}

function parseSimpleSvgFragment(markup, parent, canvas2d) {
  if (!markup) return [];
  const stack = [{children: []}];
  const tagRegex = /<\/([a-zA-Z0-9:-]+)>|<([a-zA-Z0-9:-]+)([^>]*?)(\/?)>/g;
  for (const match of markup.matchAll(tagRegex)) {
    if (match[1]) {
      stack.pop();
      continue;
    }
    const [, , tag, attrText, selfClose] = match;
    const attrs = {};
    for (const [, name, val] of attrText.matchAll(/([a-zA-Z0-9:_-]+)="([^"]*)"/g)) attrs[name] = val;
    const el = createSvgTestNode(tag, attrs, {canvas2d});
    const top = stack.at(-1);
    el.parentNode = top === stack[0] ? parent : top;
    el.ownerSVGElement = parent.localName === "svg" ? parent : parent.ownerSVGElement;
    top.children.push(el);
    if (!selfClose) stack.push(el);
  }
  return stack[0].children;
}

function serializeMockSvgNode(node) {
  const attrs = node.attributes.map(({name, value}) => ` ${name}="${value}"`).join("");
  if (!node.children.length && ["path", "circle", "rect"].includes(node.localName)) {
    return `<${node.localName}${attrs}/>`;
  }
  return `<${node.localName}${attrs}>${serializeMockSvgChildren(node)}</${node.localName}>`;
}

function serializeMockSvgChildren(node) {
  return node.children.map(serializeMockSvgNode).join("");
}

function serializeMockSvgMarkup(node) {
  return serializeMockSvgChildren(node);
}

// Rich authored model exercising textured balls, paint balls, polygons, lines, palette-244 outline, two eyes with
// ringed irises, eyelids and eyelashes.
function richBabyForm(extra = {}) {
  const texPixels = new Uint8Array(16 * 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) texPixels[y * 16 + x] = ((x + y) % 5) + 12;
  }
  const texture = {
    width: 16,
    height: 16,
    pixels: btoa(String.fromCharCode(...texPixels)),
    colors: Array.from({length: 256}, (_, i) => (i === 253 ? -1 : i)),
  };
  // Balls:
  // 0: back torso (deepest)
  // 1: head (skin fill 45, textured)
  // 2: right eye (fill 200), 3: right iris (fill 18, outline 2 ringColor 88)
  // 4: left eye (fill 200), 5: left iris (fill 18, outline 2 ringColor 88)
  // 6, 7, 8, 9: chest polygon corners
  // 10: near hand partially overlapping left eye (ball 4)
  const balls = [
    ball({diameter: 34, fill: 60}),
    ball({diameter: 56, fill: 45, texture: 0}),
    ball({diameter: 18, fill: 200}),
    ball({diameter: 8, fill: 18, outline: 2, outlineColor: 88}),
    ball({diameter: 18, fill: 200}),
    ball({diameter: 8, fill: 18, outline: 2, outlineColor: 88}),
    ball({diameter: 6, fill: 75}),
    ball({diameter: 6, fill: 75}),
    ball({diameter: 6, fill: 75}),
    ball({diameter: 6, fill: 75}),
    ball({diameter: 14, fill: 45}),
  ];
  const frame10 = [
    at(0, 22, 30),
    at(0, -6, 20),
    at(-11, -8, 8),
    at(-9, -8, 5),
    at(11, -8, 8),
    at(13, -7, 5),
    at(-10, 12, 18),
    at(10, 12, 18),
    at(12, 28, 17),
    at(-12, 28, 17),
    at(17, -3, -4),
  ];
  const frame11 = frame10.map((rec, i) => (i === 10 ? at(-16, -4, -6) : [...rec]));
  return {
    name: "CU",
    palette: PALETTE,
    roll: 0,
    scales: {points: 256, balls: 256},
    drawSmallBalls: true,
    drawLinesBeforeBalls: false,
    outline: true,
    balls,
    baseBallCount: balls.length,
    addedGroups: [],
    attached: {},
    tears: [],
    textures: [texture],
    paintBalls: [{ball: 1, size: 35, direction: [0, 0.3, -0.95], project: true, fill: 112, fuzz: 0, texture: null}],
    polygons: [{vertices: [6, 7, 8, 9], fill: 94}],
    lines: [
      line(0, 1, 60, 0),
      line(1, 10, 45, 1, {outline: 0, left: 32, right: 33}),
    ],
    eyes: [{eye: 2, iris: 3}, {eye: 4, iris: 5}],
    lidColors: {upper: PALETTE[70], skin: PALETTE[45], left: 4},
    eyelashes: {lengths: [4, 6, 5], angle: 16, spacing: 50, color: 220, brows: [[4], [2]]},
    head: {neck: 0, balls: [1, 2, 3, 4, 5], yaw: [-35, 35], pitch: [-20, 25]},
    origin: [2, 4],
    frames: {10: {frame: frame10}, 11: {frame: frame11}},
    groups: [["pose-10", 10, {}], ["pose-11", 11, {}]],
    ballPoints: {"data-grab-center": 0, "data-landing-ball": 8},
    ...extra,
  };
}

test("drawPictureSurfaces and drawModelSurfaces match reference runPath SVG output pixel-for-pixel", () => {
  const form = richBabyForm();
  const lidStates = [
    {leftClosure: 32, rightClosure: 32, leftSlant: 15, rightSlant: 15},
    {leftClosure: 100, rightClosure: 100, leftSlant: 15, rightSlant: 15},
    {leftClosure: 48, rightClosure: 22, leftSlant: -30, rightSlant: 26},
  ];
  for (const yaw of [0, 24, -32]) {
    for (const lids of lidStates) {
      const model = {...form, frame: form.frames[10].frame, yaw, lids};
      const {picture, whole, eyes} = drawModelSurfaces(model, {dx: -2, dy: -4});
      assert.equal(eyes.length, 2);

      // Build reference SVG paths using pictureMarkup for the body + drawClippedEye runs as drawEyes writes them.
      const bodyMarkup = pictureMarkup({...picture, irises: []}, {dx: -2, dy: -4});
      const referencePixels = rasterizePathMarkup(bodyMarkup, whole.x, whole.y, whole.width, whole.height);
      const basis = eyeBasis(model);
      for (const iris of picture.irises) {
        const clippedEye = drawClippedEye(picture, iris, {lids, lidColors: form.lidColors, basis, turn: yaw});
        for (let row = 0; row < clippedEye.height; row++) {
          for (let col = 0; col < clippedEye.width; col++) {
            const src = (row * clippedEye.width + col) * 4;
            if (!clippedEye.data[src + 3]) continue;
            const px = clippedEye.x - picture.bounds[0] + col;
            const py = clippedEye.y - picture.bounds[1] + row;
            referencePixels.set(clippedEye.data.subarray(src, src + 4), (py * whole.width + px) * 4);
          }
        }
      }
      assert.deepEqual(whole.data, referencePixels, `yaw=${yaw} closure=${lids.leftClosure}`);

      // Outline color 0xf4 (#101418 -> [16, 20, 24, 255]) must appear on boundary pixels and never be overwritten by irises.
      const outlineRgba = parseHexRgba(PALETTE[0xf4]);
      let outlineCount = 0;
      for (let p = 0; p < whole.width * whole.height; p++) {
        if (whole.data[p * 4] === outlineRgba[0] &&
            whole.data[p * 4 + 1] === outlineRgba[1] &&
            whole.data[p * 4 + 2] === outlineRgba[2] &&
            whole.data[p * 4 + 3] === 255) {
          outlineCount++;
          for (const iris of picture.irises) assert.equal(iris.clip[p], 0);
        }
      }
      assert.ok(outlineCount > 40);
    }
  }

  // Compare directly against bindLiveModels SVG fallback output (including SVG <path> eyelids and eyelashes).
  const rested = createEyes(() => 16384).lids;
  const svgMarkup = referenceSvgMarkup(form, 10, {dx: -2, dy: -4, lids: rested, lidColors: form.lidColors});
  const model = {...form, frame: form.frames[10].frame, yaw: 0, lids: rested};
  const {whole} = drawModelSurfaces(model, {dx: -2, dy: -4});
  const expectedFromDomSvg = rasterizePathMarkup(svgMarkup, whole.x, whole.y, whole.width, whole.height);
  assert.deepEqual(whole.data, expectedFromDomSvg);
});

test("parted high-chair tray and held-toy surfaces partition whole pixels and match reference split SVG", () => {
  // Ball 1 (head) is tray split, ball 6 (or omitted ball 11) is held-toy split.
  const base = richBabyForm();
  const balls = [...base.balls, ball({shown: false, diameter: 10})];
  for (const [heldDepth, expectedOrder] of [[25, [11, 1]], [2, [1, 11]]]) {
    const frame = [...base.frames[10].frame, at(0, 0, heldDepth)];
    const lids = {leftClosure: 30, rightClosure: 30, leftSlant: 10, rightSlant: 10};
    const model = {...base, balls, frame, lids};
    const overId = {1: "pose-over-tray", 11: "pose-over-toy"};
    const {picture, whole, parts} = drawModelSurfaces(model, {
      overBall: [11, 1], inPlace: true, dx: -2, dy: -4, overId,
    });
    assert.deepEqual(parts.over.map(p => p.ball), expectedOrder);

    // Disjoint slices (`parts.base` + each `part.slice`) must have zero overlapping opaque pixels and sum to `whole`.
    const recomposed = new Uint8ClampedArray(whole.data.length);
    const layers = [parts.base.data, ...parts.over.map(part => part.slice)];
    for (let p = 0; p < whole.width * whole.height; p++) {
      let hits = 0;
      for (const layer of layers) {
        if (layer[p * 4 + 3]) {
          hits++;
          recomposed.set(layer.subarray(p * 4, p * 4 + 4), p * 4);
        }
      }
      assert.ok(hits <= 1, `pixel ${p} appeared in ${hits} disjoint slices`);
    }
    assert.deepEqual(recomposed, whole.data);

    // Cumulative foreground surface `parts.over[0].data` equals union of `parts.over[0].slice` and `parts.over[1].slice`.
    const unionFront = new Uint8ClampedArray(parts.over[0].slice);
    for (let p = 0; p < whole.width * whole.height; p++) {
      if (parts.over[1].slice[p * 4 + 3]) {
        unionFront.set(parts.over[1].slice.subarray(p * 4, p * 4 + 4), p * 4);
      }
    }
    assert.deepEqual(parts.over[0].data, unionFront);
    assert.ok(picture.over?.next);
  }
});

// Creates a canvas-enabled live Babyz scene with MutationObserver delivery for testing bindLiveModels + camera.mjs.
function createLiveCanvasHarness(form, {withMirror = false, chair = false} = {}) {
  const observers = [];
  class MockMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.targets = [];
      observers.push(this);
    }
    observe(target, options) {
      this.targets.push({target, options});
    }
    disconnect() {
      this.targets = [];
    }
  }
  function notify(target, type, attributeName = null) {
    for (const obs of observers) {
      const matched = obs.targets.some(entry => {
        const hit = entry.target === target || (entry.options?.subtree && entry.target.contains?.(target));
        if (!hit) return false;
        if (type === "childList") return Boolean(entry.options?.childList);
        const filter = entry.options?.attributeFilter;
        return entry.options?.attributes !== false && (!filter || filter.includes(attributeName));
      });
      if (matched) obs.callback([{target, type, attributeName}]);
    }
  }

  const ids = new Map();
  function makeNode(tag, attrs = {}) {
    const node = createSvgTestNode(tag, attrs, {canvas2d: true});
    node._notify = (type, attr) => {
      if (attr === "id" && node.id) ids.set(node.id, node);
      notify(node, type, attr);
    };
    if (node.id) ids.set(node.id, node);
    return node;
  }

  const defs = makeNode("defs");
  const hiddenSvg = makeNode("svg", {width: "0", height: "0"});
  hiddenSvg.appendChild(defs);
  const entry0 = makeNode("g", {
    id: "entry-reference-0",
    "data-live-frame": "10",
    ...(chair ? {"data-tray-ball": "1"} : {}),
  });
  defs.appendChild(entry0);

  const sceneSvg = makeNode("svg", {id: "mirrored-0", viewBox: "0 0 320 240"});
  sceneSvg.style.zIndex = "2";
  const place = makeNode("use", {
    id: "room-entry-pose",
    "data-house-baby": "",
    href: "#entry-reference-0",
    transform: "translate(140 120)",
  });
  sceneSvg.appendChild(place);

  let mirrorImage = null;
  const sceneChildren = [sceneSvg];
  if (withMirror) {
    const mirrorSvg = makeNode("svg", {viewBox: "0 0 320 240"});
    mirrorImage = makeNode("g", {id: "mirror-image"});
    mirrorImage.appendChild(makeNode("use", {href: "#mirrored-0"}));
    mirrorSvg.appendChild(mirrorImage);
    sceneChildren.unshift(mirrorSvg);
  }

  const scene = {
    children: sceneChildren,
    getBoundingClientRect: () => ({left: 0, top: 0, right: 320, bottom: 240, width: 320, height: 240}),
    querySelector: selector => (selector === "#mirror-image" ? mirrorImage : null),
    querySelectorAll: selector => {
      if (selector === "use[data-house-baby]") return [place];
      return [];
    },
  };
  // Allow sceneSvg.parentNode.querySelector("#mirror-image") to locate the mirror glass.
  sceneSvg.parentNode = scene;

  const babyLive = {dataset: {}, liveForm: form};
  const babyEyes = makeNode("g", {
    id: "baby-eyes",
    "data-upper": form.lidColors.upper,
    "data-skin": form.lidColors.skin,
    "data-left": String(form.lidColors.left),
  });
  defs.appendChild(babyEyes);
  ids.set("baby-live", babyLive);

  const listeners = {};
  const timers = [];
  const doc = {
    getElementById: id => {
      if (ids.has(id)) return ids.get(id);
      return descendantsOf(hiddenSvg).find(n => n.id === id) ??
             descendantsOf(sceneSvg).find(n => n.id === id) ?? null;
    },
    querySelectorAll: selector => (selector.includes("#room-entry-pose") ? [place] : []),
    createElement: tag => makeNode(tag),
    createElementNS: (_, tag) => makeNode(tag),
    addEventListener(type, fn) { (listeners[type] ??= []).push(fn); },
    dispatchEvent(event) {
      for (const fn of listeners[event.type] ?? []) fn(event);
      return true;
    },
    defaultView: {
      getComputedStyle: node => ({
        display: node.getAttribute?.("display") === "none" ? "none" : "inline",
        visibility: "visible",
        imageRendering: "pixelated",
        shapeRendering: "crispEdges",
      }),
      Blob,
      URL: {createObjectURL: blob => blob, revokeObjectURL() {}},
      Image: class {
        async decode() { this.svgText = await this.src.text(); }
      },
    },
  };

  const clock = {Math: {random: () => 0.5}, setTimeout(fn) { timers.push(fn); }};
  const savedObserver = globalThis.MutationObserver;
  globalThis.MutationObserver = MockMutationObserver;
  try {
    bindLiveModels(doc, clock);
  } finally {
    // Keep MockMutationObserver active during caller interactions and restore it via cleanup().
  }
  return {
    doc, scene, sceneSvg, defs, place, mirrorImage, listeners, timers,
    stepTimer() { timers.shift()?.(); },
    send(type, detail) {
      for (const fn of listeners[type] ?? []) fn({detail});
      return detail;
    },
    cleanup() {
      if (savedObserver === undefined) delete globalThis.MutationObserver;
      else globalThis.MutationObserver = savedObserver;
    },
  };
}

test("bindLiveModels blits RGBA frames onto reusable <foreignObject><canvas> elements and updates blinks without innerHTML paths", t => {
  const form = richBabyForm();
  const harness = createLiveCanvasHarness(form, {withMirror: true});
  t.after(() => harness.cleanup());

  const bodyLayers = harness.sceneSvg.querySelectorAll('[data-live-layer="body"]');
  assert.equal(bodyLayers.length, 1);
  const bodyLayer = bodyLayers[0];
  assert.equal(bodyLayer.nextSibling, harness.place);
  assert.equal(bodyLayer.getAttribute("transform"), "translate(140 120)");
  assert.equal(bodyLayer.getAttribute("display"), null);

  const foreign = bodyLayer.querySelector("foreignObject");
  const canvas = bodyLayer.querySelector("canvas");
  assert.ok(foreign && canvas);
  assert.equal(foreign.getAttribute("pointer-events"), "none");
  assert.match(canvas.getAttribute("style"), /image-rendering:pixelated/);

  // In <defs>, the active group holds only the single transparent bounds <path fill="none"/> (satisfying hit/bounds
  // queries without generating dozens of per-color runPath strings).
  const entryGroup = harness.doc.getElementById("entry-reference-0");
  const defsPaths = entryGroup.querySelectorAll("path");
  assert.equal(defsPaths.length, 1);
  assert.equal(defsPaths[0].getAttribute("fill"), "none");

  // When form.lidColors is set, bindLiveModels centers origin on entry-reference-0's hold-center ([0, 2]).
  const [originX, originY] = liveFrameAttributes({...form, origin: [0, 0]}, 10)["data-hold-center"]
    .split(",").map(Number);
  assert.deepEqual([originX, originY], [0, 2]);

  // Canvas pixels and <foreignObject x, y> match reference SVG output pixel-for-pixel.
  const ownEyes = createEyes(() => 16384);
  const expected0 = drawModelSurfaces(
    {...form, frame: form.frames[10].frame, yaw: 0, lids: ownEyes.lids},
    {dx: -originX, dy: -originY},
  ).whole;
  assert.deepEqual([canvas.width, canvas.height], [expected0.width, expected0.height]);
  assert.deepEqual(
    [Number(foreign.getAttribute("x")), Number(foreign.getAttribute("y"))],
    [expected0.x, expected0.y],
  );
  assert.equal(defsPaths[0].getAttribute("d"), `M${expected0.x} ${expected0.y}h${expected0.width}v${expected0.height}h-${expected0.width}z`);
  assert.deepEqual(canvas.pixels, expected0.data);

  // Mirror reflection receives a synchronized canvas layer too.
  const mirrorCanvas = harness.mirrorImage.querySelector("canvas");
  assert.ok(mirrorCanvas);
  assert.deepEqual(mirrorCanvas.pixels, expected0.data);

  // Stepping a blink reuses the exact same <canvas> instance and updates pixels to match closed eyelids + lashes.
  const initialPuts = canvas.putCount;
  harness.stepTimer();
  ownEyes.step();
  const expectedBlink = drawModelSurfaces(
    {...form, frame: form.frames[10].frame, yaw: 0, lids: ownEyes.lids},
    {dx: -originX, dy: -originY},
  ).whole;
  assert.equal(harness.sceneSvg.querySelectorAll("canvas").length, 1);
  assert.equal(harness.sceneSvg.querySelector("canvas"), canvas);
  assert.ok(canvas.putCount > initialPuts);
  assert.deepEqual(canvas.pixels, expectedBlink.data);

  // Switching to pose-11 reuses the <canvas>, clears entry-reference-0 in <defs>, and updates pixels.
  harness.place.setAttribute("href", "#pose-11");
  harness.send("babyz-baby-frame", {place: harness.place, shift: [0, 0]});
  assert.equal(entryGroup.children.length, 0);
  assert.equal(harness.doc.getElementById("pose-11").querySelectorAll("path").length, 1);
  assert.equal(harness.sceneSvg.querySelector("canvas"), canvas);

  // Moving transform alone updates the layer transform without re-blitting pixels.
  const putsBeforeMove = canvas.putCount;
  harness.place.setAttribute("transform", "translate(180 135)");
  assert.equal(bodyLayer.getAttribute("transform"), "translate(180 135)");
  assert.equal(canvas.putCount, putsBeforeMove);
});

test("parted high-chair and held-toy frames mount foreground <canvas> layers and snapshot cleanly through camera.mjs", async t => {
  const form = richBabyForm();
  const harness = createLiveCanvasHarness(form, {chair: true});
  t.after(() => harness.cleanup());

  const {doc, scene, sceneSvg, place} = harness;
  // Add high-chair tray and held-toy <use> pairs after roomPose just as entry-playback.mjs drawParts() does.
  const trayDef = doc.createElementNS("http://www.w3.org/2000/svg", "g");
  trayDef.setAttribute("id", "chair-tray");
  trayDef.appendChild(createSvgTestNode("path", {fill: "#abcdef", d: "M120 110h40v12h-40z"}));
  const toyDef = doc.createElementNS("http://www.w3.org/2000/svg", "g");
  toyDef.setAttribute("id", "held-rattle");
  toyDef.appendChild(createSvgTestNode("path", {fill: "#fedcba", d: "M145 108h14v14h-14z"}));
  harness.defs.append(trayDef, toyDef);

  place.setAttribute("data-held-ball", "6");
  harness.send("babyz-baby-frame", {place, shift: [0, 0]});

  const trayUse = doc.createElementNS("http://www.w3.org/2000/svg", "use");
  trayUse.setAttribute("data-baby-tray", "");
  trayUse.setAttribute("href", "#chair-tray");
  const overTrayUse = doc.createElementNS("http://www.w3.org/2000/svg", "use");
  overTrayUse.setAttribute("data-baby-over-tray", "");
  overTrayUse.setAttribute("href", "#entry-reference-0-over-tray");
  overTrayUse.setAttribute("transform", "translate(140 120)");

  const toyUse = doc.createElementNS("http://www.w3.org/2000/svg", "use");
  toyUse.setAttribute("data-baby-toy", "");
  toyUse.setAttribute("href", "#held-rattle");
  const overToyUse = doc.createElementNS("http://www.w3.org/2000/svg", "use");
  overToyUse.setAttribute("data-baby-over-toy", "");
  overToyUse.setAttribute("href", "#entry-reference-0-over-toy");
  overToyUse.setAttribute("transform", "translate(140 120)");

  place.after(trayUse, overTrayUse, toyUse, overToyUse);

  const trayLayer = sceneSvg.querySelector('[data-live-layer="over-tray"]');
  const toyLayer = sceneSvg.querySelector('[data-live-layer="over-toy"]');
  assert.ok(trayLayer && toyLayer);
  assert.equal(overTrayUse.nextSibling, trayLayer);
  assert.equal(overToyUse.nextSibling, toyLayer);
  assert.equal(trayLayer.getAttribute("display"), null);
  assert.equal(toyLayer.getAttribute("display"), null);

  // Verify camera.mjs capturePhoto materializes the live baby's SVG paths via cloneNode(true) without losing the baby
  // or mutating the lightweight <defs> skeleton.
  const box = (l, top, r, b) => () => ({left: l, top, right: r, bottom: b, width: r - l, height: b - top});
  place.getBoundingClientRect = overTrayUse.getBoundingClientRect = overToyUse.getBoundingClientRect = box(95, 65, 185, 175);
  trayUse.getBoundingClientRect = box(120, 110, 160, 122);
  toyUse.getBoundingClientRect = box(145, 108, 159, 122);

  const capturedSvgs = [];
  const originalCreateElement = doc.createElement;
  doc.createElement = tag => {
    if (tag !== "canvas") return originalCreateElement(tag);
    return {
      width: 0,
      height: 0,
      getContext: () => ({
        imageSmoothingEnabled: true,
        fillStyle: "",
        fillRect() {},
        drawImage(source) {
          if (source.svgText) capturedSvgs.push(source.svgText);
        },
      }),
    };
  };

  const shot = capturePhoto(doc, scene, [320, 240], {
    background: false,
    kind: PHOTO_KINDS.another,
    last: null,
  });
  assert.ok(shot);
  await shot.canvas;
  assert.equal(capturedSvgs.length, 1);

  // The serialized snapshot SVG must hold the materialized colored <path> runs for the base body, the chair tray, the
  // held rattle and both foreground splits, while leaving the live <defs> group lightweight (only 3 fill="none" paths).
  assert.match(capturedSvgs[0], /id="entry-reference-0"/);
  assert.match(capturedSvgs[0], /id="entry-reference-0-over-tray"/);
  assert.match(capturedSvgs[0], /id="entry-reference-0-over-toy"/);
  assert.match(capturedSvgs[0], /fill="#abcdef"/);
  assert.match(capturedSvgs[0], /fill="#fedcba"/);
  assert.match(capturedSvgs[0], new RegExp(`fill="${PALETTE[0xf4]}"`));
  assert.doesNotMatch(capturedSvgs[0], /foreignObject/);

  // Standalone deep-cloning of a foreground split node (used by camera.mjs when a bitmap <image> toy separates paint
  // runs) also materializes colored <path> runs without mutating the live split node.
  for (const splitId of ["entry-reference-0-over-tray", "entry-reference-0-over-toy"]) {
    const liveSplit = doc.getElementById(splitId);
    const clonedSplit = liveSplit.cloneNode(true);
    const colored = clonedSplit.querySelectorAll("path").filter(p => p.getAttribute("fill") !== "none");
    assert.ok(colored.length > 0, `${splitId} clone materialized colored foreground paths`);
  }

  const liveDefsPaths = doc.getElementById("entry-reference-0").querySelectorAll("path");
  assert.equal(liveDefsPaths.length, 3);
  assert.ok(liveDefsPaths.every(p => p.getAttribute("fill") === "none"));
});

test("bindLiveModels falls back to SVG <path> markup when 2D canvas is unavailable or data-render=svg is requested", () => {
  const form = richBabyForm();
  for (const mode of ["no-canvas", "explicit-svg"]) {
    const group = createSvgTestNode("g", {id: "entry-reference-0", "data-live-frame": "10"});
    const sceneSvg = createSvgTestNode("svg", {viewBox: "0 0 320 240"});
    const place = createSvgTestNode("use", {id: "room-entry-pose", href: "#entry-reference-0"});
    sceneSvg.appendChild(place);
    const babyLive = {
      dataset: mode === "explicit-svg" ? {render: "svg"} : {},
      liveForm: form,
    };
    const babyEyes = createSvgTestNode("g", {
      id: "baby-eyes",
      "data-upper": form.lidColors.upper,
      "data-skin": form.lidColors.skin,
      "data-left": String(form.lidColors.left),
    });
    const elements = {"entry-reference-0": group, "room-entry-pose": place, "baby-live": babyLive, "baby-eyes": babyEyes};
    const doc = {
      getElementById: id => elements[id] ?? null,
      querySelectorAll: selector => (selector.includes("#room-entry-pose") ? [place] : []),
      createElement: tag => createSvgTestNode(tag, {}, {canvas2d: mode === "explicit-svg"}),
      createElementNS: (_, tag) => createSvgTestNode(tag, {}, {canvas2d: mode === "explicit-svg"}),
      addEventListener() {},
      dispatchEvent() {},
    };
    const savedObserver = globalThis.MutationObserver;
    globalThis.MutationObserver = class { observe() {} };
    try {
      bindLiveModels(doc, {Math: {random: () => 0.5}, setTimeout() {}});
    } finally {
      if (savedObserver === undefined) delete globalThis.MutationObserver;
      else globalThis.MutationObserver = savedObserver;
    }
    assert.equal(sceneSvg.querySelectorAll("foreignObject").length, 0);
    const coloredPaths = group.querySelectorAll("path").filter(p => {
      const fill = p.getAttribute("fill");
      return Boolean(fill && fill !== "none");
    });
    assert.ok(coloredPaths.length > 5, `${mode} wrote per-color SVG paths into <defs>`);
  }
});

test("blitSurfaceToCanvas reuses ImageData for same-size frames and resizes cleanly", () => {
  const canvas = createSvgTestNode("canvas", {}, {canvas2d: true});
  const first = {x: 0, y: 0, width: 2, height: 1, data: Uint8ClampedArray.of(10, 20, 30, 255, 40, 50, 60, 0)};
  const state = blitSurfaceToCanvas(canvas, first);
  assert.deepEqual([canvas.width, canvas.height], [2, 1]);
  assert.deepEqual(canvas.pixels, first.data);

  const firstImageData = state.imageData;
  const second = {x: 0, y: 0, width: 2, height: 1, data: Uint8ClampedArray.of(99, 88, 77, 255, 1, 2, 3, 255)};
  blitSurfaceToCanvas(canvas, second, state);
  assert.equal(state.imageData, firstImageData);
  assert.deepEqual(canvas.pixels, second.data);

  const third = {x: 0, y: 0, width: 1, height: 2, data: Uint8ClampedArray.of(5, 6, 7, 255, 8, 9, 10, 255)};
  blitSurfaceToCanvas(canvas, third, state);
  assert.notEqual(state.imageData, firstImageData);
  assert.deepEqual([canvas.width, canvas.height], [1, 2]);
  assert.deepEqual(canvas.pixels, third.data);
});
