// Surprise Box, Empty Surprise Box and Surprise Lid interactions (web/babyz/surprise.mjs, web/babyz/intercom.mjs,
// web/babyz/draw-order.mjs, babyz/toys.md).
import assert from "node:assert/strict";
import test from "node:test";
import {bindDrawOrder} from "../../web/babyz/draw-order.mjs";
import {bindMovableToys, takeFromCloset} from "../../web/babyz/intercom.mjs";
import {SURPRISE_LID_BAND, bindSurpriseBoxes, containedPlace, inBoxOpening, inLidBand} from "../../web/babyz/surprise.mjs";
import {clockWith, keptIn} from "./toy-fixture.mjs";

class Node {
  constructor(tag, {id = "", dataset = {}, attributes = {}, children = []} = {}) {
    Object.assign(this, {
      tagName: tag.toUpperCase(),
      id,
      dataset: {...dataset},
      attributes: {...attributes},
      children: [],
      style: {},
      parentNode: null,
      listeners: {},
      ownerDocument: null,
      ownerSVGElement: null,
    });
    for (const child of children) this.append(child);
  }
  get parentElement() { return this.parentNode; }
  get firstElementChild() { return this.children[0] ?? null; }
  getAttribute(name) {
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());
      if (key in this.dataset) return this.dataset[key];
    }
    return name in this.attributes ? this.attributes[name] : null;
  }
  setAttribute(name, value) {
    const text = String(value);
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());
      this.dataset[key] = text;
    } else {
      this.attributes[name] = text;
    }
  }
  removeAttribute(name) {
    if (name.startsWith("data-")) {
      const key = name.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());
      delete this.dataset[key];
    } else {
      delete this.attributes[name];
    }
  }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  removeEventListener(type, listener) {
    this.listeners[type] = (this.listeners[type] ?? []).filter(fn => fn !== listener);
  }
  dispatchEvent(event) {
    for (let node = this; node; node = event.bubbles ? node.parentNode : null) {
      for (const listener of [...(node.listeners[event.type] ?? [])]) listener(event);
    }
    return !event.defaultPrevented;
  }
  append(child) {
    if (child.parentNode) child.remove();
    this.children.push(child);
    child.parentNode = this;
    child.propagateContext(this.ownerDocument, this.tagName === "SVG" ? this : this.ownerSVGElement);
  }
  remove() {
    if (!this.parentNode) return;
    const list = this.parentNode.children;
    const idx = list.indexOf(this);
    if (idx >= 0) list.splice(idx, 1);
    this.parentNode = null;
  }
  after(node) {
    if (!this.parentNode) return;
    if (node.parentNode) node.remove();
    const list = this.parentNode.children;
    const idx = list.indexOf(this);
    list.splice(idx + 1, 0, node);
    node.parentNode = this.parentNode;
    node.propagateContext(this.ownerDocument, this.parentNode.tagName === "SVG" ? this.parentNode : this.parentNode.ownerSVGElement);
  }
  propagateContext(doc, svg) {
    this.ownerDocument = doc;
    this.ownerSVGElement = this.tagName === "SVG" ? null : svg;
    const childSvg = this.tagName === "SVG" ? this : svg;
    for (const child of this.children) child.propagateContext(doc, childSvg);
  }
  cloneNode(deep = false) {
    const copy = new Node(this.tagName, {id: this.id, dataset: this.dataset, attributes: this.attributes});
    if (this.viewBox) {
      Object.assign(copy, {viewBox: this.viewBox, getScreenCTM: this.getScreenCTM, createSVGPoint: this.createSVGPoint});
    }
    if (deep) {
      for (const child of this.children) copy.append(child.cloneNode(true));
    }
    return copy;
  }
  descendants() { return this.children.flatMap(child => [child, ...child.descendants()]); }
  matches(selector) {
    const splitTop = text => {
      const out = [];
      let depth = 0, start = 0;
      for (let i = 0; i < text.length; i++) {
        if (text[i] === "(") depth++;
        else if (text[i] === ")") depth--;
        else if (text[i] === "," && depth === 0) {
          out.push(text.slice(start, i));
          start = i + 1;
        }
      }
      out.push(text.slice(start));
      return out;
    };
    return splitTop(selector).some(raw => {
      let part = raw.trim();
      if (part.startsWith(":scope > ")) part = part.slice(9).trim();
      const notMatch = part.match(/^(.*):not\(([^)]+)\)$/);
      if (notMatch) return this.matches(notMatch[1]) && !this.matches(notMatch[2]);
      const isMatch = part.match(/^:is\(([^)]+)\)$/);
      if (isMatch) return splitTop(isMatch[1]).some(sub => this.matches(sub.trim()));
      const tokens = part.match(/(?:\[[^\]]+\]|\.[^.[\s]+|#[^.[\s]+|[a-zA-Z][\w-]*)/g);
      if (!tokens || tokens.join("") !== part) return false;
      return tokens.every(token => {
        if (token.startsWith(".")) return (this.attributes.class ?? "").split(" ").includes(token.slice(1));
        if (token.startsWith("#")) return this.id === token.slice(1);
        if (token.startsWith("[")) {
          const m = /^\[([\w-]+)(?:=(?:"([^"]*)"|([^\]]*)))?\]$/.exec(token);
          if (!m) return false;
          const val = this.getAttribute(m[1]);
          const expected = m[2] ?? m[3];
          return expected === undefined ? val !== null : val === expected;
        }
        return this.tagName === token.toUpperCase();
      });
    });
  }
  querySelectorAll(selector) {
    if (selector.trim().startsWith(":scope > ")) {
      const rest = selector.trim().slice(9).trim();
      return this.children.filter(child => child.matches(rest));
    }
    const splitTop = (text, sep) => {
      const out = [];
      let depth = 0, start = 0;
      for (let i = 0; i < text.length; i++) {
        if (text[i] === "(") depth++;
        else if (text[i] === ")") depth--;
        else if (text[i] === sep && depth === 0) {
          out.push(text.slice(start, i));
          start = i + 1;
        }
      }
      out.push(text.slice(start));
      return out.map(s => s.trim()).filter(Boolean);
    };
    const parts = splitTop(selector, ",");
    const found = [];
    for (const node of this.descendants()) {
      const ok = parts.some(part => {
        const steps = splitTop(part, " ");
        if (steps.length === 2) return node.matches(steps[1]) && Boolean(node.parentNode?.closest(steps[0]));
        return node.matches(part);
      });
      if (ok) found.push(node);
    }
    return found;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector) {
    for (let node = this; node; node = node.parentNode) if (node.matches(selector)) return node;
    return null;
  }
  setPointerCapture(pointerId) { this.captured = pointerId; }
  hasPointerCapture(pointerId) { return this.captured === pointerId; }
  releasePointerCapture() { this.captured = null; }
}

function makeSvg(children, hidden = false) {
  const svg = new Node("svg", {attributes: {class: "movable-toy", ...(hidden ? {display: "none"} : {})}, children});
  svg.viewBox = {baseVal: {width: 600, height: 400}};
  svg.getScreenCTM = () => ({inverse: () => ({})});
  svg.createSVGPoint = () => ({matrixTransform() { return {x: this.x, y: this.y}; }});
  return svg;
}

function frame(group, [x, y, width, height], visible = false) {
  return new Node("image", {
    dataset: {toyFrame: group},
    attributes: {x, y, width, height, ...(visible ? {} : {display: "none"})},
  });
}

function surpriseBoxSvg(id, {kind = "surprise-box", open = false, at = [200, 180], hidden = false} = {}) {
  const g = new Node("g", {
    id,
    dataset: {
      room: "Playroom",
      toyKind: kind,
      surpriseBox: "",
      ...(open ? {surpriseOpen: "true"} : {}),
      toySize: "100",
    },
    attributes: {role: "button", transform: `translate(${at[0]} ${at[1]})`},
    children: [
      frame("RestingA", [56, 54, 145, 90], !open),
      frame("GrabbedA", [56, 54, 145, 90]),
      frame("DroppedA", [56, 54, 145, 90]),
      frame("TakeOutA", [56, 54, 145, 90]),
      frame("UsedA", [56, 54, 145, 90]),
      frame("RestingB", [59, 68, 139, 76], open),
      frame("GrabbedB", [59, 68, 139, 76]),
      frame("DroppedB", [59, 68, 139, 76]),
      frame("TakeOutB", [59, 68, 139, 76]),
      frame("UsedB", [59, 68, 139, 76]),
      frame("RestingC", [59, 83, 139, 61]),
      frame("GrabbedC", [59, 83, 139, 61]),
      frame("DroppedC", [59, 83, 139, 61]),
      frame("UsedC", [59, 83, 139, 61]),
    ],
  });
  return makeSvg([g], hidden);
}

function surpriseLidSvg(id, {at = [100, 100], hidden = true} = {}) {
  const g = new Node("g", {
    id,
    dataset: {room: "Playroom", toyKind: "surprise-lid", surpriseLid: "", toySize: "75"},
    attributes: {role: "button", transform: `translate(${at[0]} ${at[1]})`},
    children: [
      frame("RestingA", [59, 81, 143, 53], true),
      frame("GrabbedA", [59, 81, 143, 53]),
      frame("DroppedA", [59, 81, 143, 53]),
      frame("TakeOutA", [59, 81, 143, 53]),
      frame("UsedA", [59, 81, 143, 53]),
    ],
  });
  return makeSvg([g], hidden);
}

function ballSvg(id, {at = [0, 232], hidden = false} = {}) {
  const g = new Node("g", {
    id,
    dataset: {room: "Playroom", toyKind: "star-ball", toySize: "50"},
    attributes: {role: "button", transform: `translate(${at[0]} ${at[1]})`},
    children: [
      frame("RestingA", [110, 72, 36, 36], true),
      frame("GrabbedA", [110, 72, 36, 36]),
      frame("DroppedA", [110, 72, 36, 36]),
    ],
  });
  return makeSvg([g], hidden);
}

function playroom(records, {surpriseFirst = false, visibleClosed = true, visibleOpen = false} = {}) {
  const doc = new Node("document");
  doc.ownerDocument = doc;
  doc.documentElement = new Node("html");
  doc.createElementNS = (_, tag) => new Node(tag);
  doc.getElementById = id => doc.descendants().find(node => node.id === id) ?? null;
  const floor = new Node("use", {dataset: {roomFloors: "340,340,340,340", floorCell: "200"}});
  const scene = new Node("div", {
    dataset: {room: "Playroom"},
    attributes: {class: "scene"},
    children: [
      floor,
      surpriseBoxSvg("playroom-surprise-box", {kind: "surprise-box", open: false, at: [200, 196], hidden: !visibleClosed}),
      surpriseBoxSvg("playroom-surprise-box-open", {kind: "surprise-box-open", open: true, at: [20, 196], hidden: !visibleOpen}),
      surpriseLidSvg("playroom-surprise-lid", {hidden: true}),
      ballSvg("playroom-star-ball", {at: [-30, 232], hidden: false}),
    ],
  });
  doc.append(scene);
  const sounds = [];
  for (const type of [
    "babyz-surprise-box-pickup", "babyz-surprise-box-drop", "babyz-surprise-box-lid-off",
    "babyz-surprise-box-lid-on", "babyz-surprise-box-insert",
    "babyz-surprise-box-open-lid-off", "babyz-surprise-box-open-lid-on", "babyz-surprise-box-open-insert",
    "babyz-surprise-lid-pickup", "babyz-surprise-lid-drop",
  ]) {
    scene.addEventListener(type, () => sounds.push(type));
  }
  const time = clockWith(keptIn(records), () => 0);
  let drawUpdate = null;
  if (surpriseFirst) {
    bindSurpriseBoxes(doc);
    bindMovableToys(doc, time.clock);
  } else {
    bindMovableToys(doc, time.clock);
    bindSurpriseBoxes(doc);
  }
  bindDrawOrder(doc, {setInterval(fn) { drawUpdate = fn; }});
  const pointer = (type, target, x, y, pointerId = 1, timeStamp = 10) => ({
    type, target, clientX: x, clientY: y, pointerId, isPrimary: true, pointerType: "mouse", button: 0, timeStamp,
  });
  return {
    doc, scene, sounds, ...time,
    drawUpdate: () => drawUpdate(),
    press: (target, x, y, id = 1, t = 10) => target.dispatchEvent(pointer("pointerdown", target, x, y, id, t)),
    move: (target, x, y, id = 1, t = 40) => target.dispatchEvent(pointer("pointermove", target, x, y, id, t)),
    up: (target, x, y, id = 1, t = 70) => target.dispatchEvent(pointer("pointerup", target, x, y, id, t)),
    cancel: (target, id = 1) => target.dispatchEvent(pointer("pointercancel", target, 0, 0, id, 70)),
  };
}

test("lid band, box opening and contained placement geometry", () => {
  const box = [100, 100, 240, 190];
  assert.equal(inLidBand(box, [150, 100]), true);
  assert.equal(inLidBand(box, [150, 100 + SURPRISE_LID_BAND - 1]), true);
  assert.equal(inLidBand(box, [150, 100 + SURPRISE_LID_BAND]), false);
  assert.equal(inLidBand(box, [99, 110]), false);

  assert.equal(inBoxOpening(box, [95, 90], true), true);
  assert.equal(inBoxOpening(box, [95, 90], false), false);
  assert.equal(inBoxOpening(box, [170, 150], false), true);
  assert.equal(inBoxOpening(box, [170, 185], false), false);

  const [tx, ty] = containedPlace(box, [0, 0, 36, 36], [0, 0], [170, 130]);
  assert.equal(tx, 152);
  assert.equal(ty, 113);
});

test("pulling a closed Surprise Box's lid opens it, spawns a quiet lid, hides a toy behind the front rim and closes again", () => {
  const records = new Map();
  const env = playroom(records);
  const box = env.doc.getElementById("playroom-surprise-box");
  const ball = env.doc.getElementById("playroom-star-ball");
  const frontSvg = env.scene.querySelector('[data-surprise-front="playroom-surprise-box"]');
  assert.ok(frontSvg);
  assert.equal(frontSvg.getAttribute("display"), "none");

  // Pressing the lower body drags the closed box without opening it.
  // RestingA rect at translate(200 196) is [256, 250, 401, 340]; lid band ends at y = 295.
  env.press(box, 320, 320);
  assert.equal(env.scene.dataset.heldToy, box.id);
  assert.equal(env.sounds.includes("babyz-surprise-box-lid-off"), false);
  env.up(box, 320, 320);
  env.advance();
  assert.equal(env.scene.dataset.heldToy, undefined);

  // Pressing the top lid band opens the box, reveals its C front rim and puts a Surprise Lid in hand quietly.
  env.sounds.length = 0;
  const [, boxX, boxY] = /^translate\((\S+) (\S+)\)$/.exec(box.getAttribute("transform")).map(Number);
  env.press(box, boxX + 128, boxY + 64, 2);
  assert.deepEqual(env.sounds, ["babyz-surprise-box-lid-off"]);
  assert.equal(box.querySelector('[data-toy-frame="RestingB"]').getAttribute("display"), null);
  assert.equal(frontSvg.getAttribute("display"), null);
  const lid = env.doc.getElementById("playroom-surprise-lid-closet-1");
  assert.ok(lid);
  assert.equal(env.scene.dataset.heldToy, lid.id);
  // Drop the lid off to the side so it does not immediately close the box.
  env.move(lid, 120, 260, 2, 40);
  env.up(lid, 120, 260, 2, 70);
  env.advance();

  // Drop the Star Ball into the open Surprise Box.
  env.sounds.length = 0;
  env.press(ball, 98, 322, 3, 100);
  env.move(ball, boxX + 128, boxY + 95, 3, 130);
  env.up(ball, boxX + 128, boxY + 95, 3, 160);
  assert.equal(ball.dataset.surpriseHost, box.id);
  assert.deepEqual(env.sounds, ["babyz-surprise-box-insert"]);

  // Draw order places box back, then contained ball, then box C front rim.
  env.drawUpdate();
  const z = node => Number(node.style.zIndex);
  assert.ok(z(box.ownerSVGElement) < z(ball.ownerSVGElement));
  assert.ok(z(ball.ownerSVGElement) < z(frontSvg));

  // Dragging the open box carries the hidden ball and the front rim with it.
  const ballBefore = ball.getAttribute("transform");
  env.press(box, 325, 320, 4, 200);
  env.move(box, 355, 320, 4, 230);
  env.up(box, 355, 320, 4, 260);
  env.advance();
  assert.notEqual(ball.getAttribute("transform"), ballBefore);
  assert.equal(frontSvg.firstElementChild.getAttribute("transform"), box.getAttribute("transform"));

  // Dropping the Surprise Lid back onto the open box closes it, consumes the lid and hides the ball + front rim.
  env.sounds.length = 0;
  const [, bx, by] = /^translate\((\S+) (\S+)\)$/.exec(box.getAttribute("transform")).map(Number);
  const lidCenter = [bx + 128, by + 72];
  env.press(lid, 120, 310, 5, 300);
  env.move(lid, lidCenter[0], lidCenter[1], 5, 330);
  env.up(lid, lidCenter[0], lidCenter[1], 5, 360);
  assert.deepEqual(env.sounds, ["babyz-surprise-lid-pickup", "babyz-surprise-box-lid-on"]);
  assert.equal(box.querySelector('[data-toy-frame="RestingA"]').getAttribute("display"), null);
  assert.equal(frontSvg.getAttribute("display"), "none");
  assert.equal(ball.ownerSVGElement.getAttribute("display"), "none");
  assert.equal(env.doc.getElementById(lid.id), null);

  // Pulling the lid back off reveals the hidden ball behind the front rim again.
  env.press(box, bx + 128, by + 70, 6, 400);
  assert.equal(frontSvg.getAttribute("display"), null);
  assert.equal(ball.ownerSVGElement.getAttribute("display"), null);
  const lid2 = env.doc.getElementById("playroom-surprise-lid-closet-1");
  env.move(lid2, 80, 260, 6, 430);
  env.up(lid2, 80, 260, 6, 460);
  env.advance();

  // Picking up the ball detaches it; cancelling puts it right back inside the box.
  const [, gx, gy] = /^translate\((\S+) (\S+)\)$/.exec(ball.getAttribute("transform")).map(Number);
  env.press(ball, gx + 128, gy + 90, 7, 500);
  assert.equal(ball.dataset.surpriseHost, undefined);
  env.cancel(ball, 7);
  assert.equal(ball.dataset.surpriseHost, box.id);
});

for (const surpriseFirst of [false, true]) {
  test(`reloading preserves an opened Surprise Box, a closed Empty Surprise Box and contained toys (surpriseFirst=${surpriseFirst})`, () => {
    const records = new Map();
    const first = playroom(records, {surpriseFirst, visibleClosed: false, visibleOpen: false});
    const fakeEvent = (x, y, id) => ({
      pointerId: id, isPrimary: true, pointerType: "mouse", button: 0, clientX: x, clientY: y, timeStamp: 10,
      target: {closest: () => first.scene},
    });

    // Take both Surprise (closed) and Empty Surprise Box (open) from the Playroom closet.
    assert.equal(takeFromCloset(first.doc, {toy: "surprise-box", pointer: fakeEvent(320, 290, 1)}, first.clock, first.scene), true);
    const closedCopy = first.doc.getElementById("playroom-surprise-box-closet-1");
    first.up(closedCopy, 320, 290, 1, 40);
    first.advance();

    assert.equal(takeFromCloset(first.doc, {toy: "surprise-box-open", pointer: fakeEvent(120, 290, 2)}, first.clock, first.scene), true);
    const openCopy = first.doc.getElementById("playroom-surprise-box-open-closet-1");
    first.up(openCopy, 120, 290, 2, 80);
    first.advance();
    assert.equal(first.scene.querySelector(`[data-surprise-front="${openCopy.id}"]`).getAttribute("display"), null);

    // Pop the lid off the closed copy and hide the Star Ball inside it.
    const [, cx, cy] = /^translate\((\S+) (\S+)\)$/.exec(closedCopy.getAttribute("transform")).map(Number);
    first.press(closedCopy, cx + 128, cy + 70, 3, 100);
    const lid = first.doc.getElementById("playroom-surprise-lid-closet-1");
    // Drop the lid onto the Empty Surprise Box to close it!
    const [, ox, oy] = /^translate\((\S+) (\S+)\)$/.exec(openCopy.getAttribute("transform")).map(Number);
    first.move(lid, ox + 128, oy + 76, 3, 130);
    first.up(lid, ox + 128, oy + 76, 3, 160);
    first.advance();

    const ball = first.doc.getElementById("playroom-star-ball");
    first.press(ball, 98, 322, 4, 200);
    first.move(ball, cx + 128, cy + 95, 4, 230);
    first.up(ball, cx + 128, cy + 95, 4, 260);
    assert.equal(ball.dataset.surpriseHost, closedCopy.id);
    first.pagehide();

    // Reload in the requested script order.
    const reloaded = playroom(records, {surpriseFirst, visibleClosed: false, visibleOpen: false});
    const rClosed = reloaded.doc.getElementById("playroom-surprise-box-closet-1");
    const rOpen = reloaded.doc.getElementById("playroom-surprise-box-open-closet-1");
    const rBall = reloaded.doc.getElementById("playroom-star-ball");
    assert.ok(rClosed && rOpen && rBall);
    // The originally closed Surprise copy stayed open: RestingB visible, RestingA hidden, C rim visible, ball attached.
    assert.equal(rClosed.querySelector('[data-toy-frame="RestingB"]').getAttribute("display"), null);
    assert.equal(rClosed.querySelector('[data-toy-frame="RestingA"]').getAttribute("display"), "none");
    assert.equal(reloaded.scene.querySelector(`[data-surprise-front="${rClosed.id}"]`).getAttribute("display"), null);
    assert.equal(rBall.dataset.surpriseHost, rClosed.id);
    assert.equal(rBall.ownerSVGElement.getAttribute("display"), null);

    // The originally open Empty Surprise Box stayed closed: RestingA visible, RestingB hidden, C rim hidden.
    assert.equal(rOpen.querySelector('[data-toy-frame="RestingA"]').getAttribute("display"), null);
    assert.equal(rOpen.querySelector('[data-toy-frame="RestingB"]').getAttribute("display"), "none");
    assert.equal(reloaded.scene.querySelector(`[data-surprise-front="${rOpen.id}"]`).getAttribute("display"), "none");
  });
}

test("throwing an open Surprise Box carries its contained toy above the room without midair saves and isolates it from floor pushes", () => {
  const records = new Map();
  const env = playroom(records);
  const box = env.doc.getElementById("playroom-surprise-box");
  const ball = env.doc.getElementById("playroom-star-ball");
  const frontSvg = env.scene.querySelector('[data-surprise-front="playroom-surprise-box"]');

  // Open the Surprise Box and park the lid aside.
  const [, bx, by] = /^translate\((\S+) (\S+)\)$/.exec(box.getAttribute("transform")).map(Number);
  env.press(box, bx + 128, by + 64, 1, 10);
  const lid = env.doc.getElementById("playroom-surprise-lid-closet-1");
  env.move(lid, 60, 260, 1, 40);
  env.up(lid, 60, 260, 1, 70);
  env.advance();

  // Drop the room's Star Ball into the open box.
  env.press(ball, 98, 322, 2, 100);
  env.move(ball, bx + 128, by + 95, 2, 130);
  env.up(ball, bx + 128, by + 95, 2, 160);
  assert.equal(ball.dataset.surpriseHost, box.id);

  // Cloning a fresh Star Ball from the closet must not inherit data-surprise-host from the model in the box.
  const fakePress = {pointerId: 3, isPrimary: true, pointerType: "mouse", button: 0, clientX: 500, clientY: 280,
                     timeStamp: 190, target: {closest: () => env.scene}};
  assert.equal(takeFromCloset(env.doc, {toy: "star-ball", pointer: fakePress}, env.clock, env.scene), true);
  const extraBall = env.doc.getElementById("playroom-star-ball-closet-1");
  assert.equal(extraBall.dataset.surpriseHost, undefined);
  env.up(extraBall, 500, 280, 3, 220);
  env.advance();
  env.drawUpdate();
  assert.notEqual(extraBall.ownerSVGElement.style.zIndex, "");

  // Hosted toys inside the open box ignore loose floor pickups, swats and nudges.
  const beforeBallTransform = ball.getAttribute("transform");
  const holdAttempt = {toy: ball.id, actor: "main"};
  env.doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: holdAttempt}));
  assert.equal(holdAttempt.accepted, false);
  env.doc.dispatchEvent(new CustomEvent("babyz-toy-nudge", {detail: {toy: ball.id, dx: 40, dy: -20}}));
  env.doc.dispatchEvent(new CustomEvent("babyz-toy-swat", {detail: {toy: ball.id, dx: 60, dy: -40, use: true}}));
  assert.equal(ball.dataset.surpriseHost, box.id);
  assert.equal(ball.getAttribute("transform"), beforeBallTransform);

  // Throw the open Surprise Box upward across a 30 ms boundary and track intermediate storage writes.
  let ballWrites = 0;
  const ballKey = "babyz:Playroom:toy:playroom-star-ball";
  const origSet = env.clock.localStorage.setItem.bind(env.clock.localStorage);
  env.clock.localStorage.setItem = (key, value) => {
    if (key === ballKey) ballWrites++;
    origSet(key, value);
  };
  env.press(box, 325, 320, 4, 299);
  env.move(box, 325, 140, 4, 301);
  env.up(box, 325, 140, 4, 302);
  const writesOnRelease = ballWrites;

  env.advance();
  env.advance();
  assert.equal(ballWrites, writesOnRelease, "contained guest should not write localStorage on airborne ticks");
  const [, , airBoxY] = /^translate\((\S+) (\S+)\)$/.exec(box.getAttribute("transform")).map(Number);
  const [, , airBallY] = /^translate\((\S+) (\S+)\)$/.exec(ball.getAttribute("transform")).map(Number);
  assert.ok(airBoxY + 68 < 0, `expected thrown open Surprise Box to rise above y = 0, got ${airBoxY + 68}`);
  assert.ok(airBallY + 72 < 0, `expected contained ball to travel above y = 0 with the box, got ${airBallY + 72}`);
  assert.equal(frontSvg.firstElementChild.getAttribute("transform"), box.getAttribute("transform"));

  while (env.pending()) env.advance();
  assert.ok(ballWrites > writesOnRelease, "contained guest should save its resting position once the box lands");
  const savedBall = JSON.parse(records.get(ballKey));
  const [, restBallX, restBallY] = /^translate\((\S+) (\S+)\)$/.exec(ball.getAttribute("transform")).map(Number);
  assert.deepEqual(savedBall.rect, [restBallX + 110, restBallY + 72, restBallX + 146, restBallY + 108]);
  assert.deepEqual(savedBall.surpriseBox, ["Playroom", "playroom-surprise-box"]);
});
