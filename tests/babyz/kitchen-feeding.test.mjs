import assert from "node:assert/strict";
import test from "node:test";
import { bindBabyPicking, chairNearby, createBabyState, descentPositions, drawPoint, feedingTrait, fullChance,
         nextSuckleAction } from "../../web/babyz/entry-playback.mjs";
import { bindToyMotion } from "../../web/babyz/intercom.mjs";
import { babyJustAteSomething, bindMeals } from "../../web/babyz/meals.mjs";
import { holdTranslation } from "../../web/babyz/milk-bottle.mjs";
import { lookList } from "./looks-fixture.mjs";

test("a meal adds 4 to fullness and 3 to fatness, or for flavor 5 one at a 50 percent chance", () => {
  const care = {fullness: 47, fatness: 50, lastMealTime: 0};
  assert.deepEqual(babyJustAteSomething(care, 2, () => assert.fail("no draw for another flavor"), 7),
                   {fullness: 51, fatness: 53, lastMealTime: 7});
  // (word >> 2) % 100: 196 draws 49, which passes percentChance(50), and 200 draws 50, which does not.
  assert.equal(babyJustAteSomething(care, 5, () => 196, 7).fatness, 51);
  assert.equal(babyJustAteSomething(care, 5, () => 200, 7).fatness, 50);
  assert.deepEqual(babyJustAteSomething({fullness: 98, fatness: 99, lastMealTime: 0}, 0, () => 0, 9),
                   {fullness: 100, fatness: 100, lastMealTime: 9});
});

test("each meal updates the page's care fields and hands them to the storage as a babyz-care-fields event", () => {
  const doc = new EventTarget();
  const output = {dataset: {fullness: "47", fatness: "50", lastMealTime: "0"}, textContent: ""};
  doc.getElementById = id => id === "baby-care" ? output : null;
  const words = [196, 200];
  bindMeals(doc, {Math: {random: () => words.shift() / 32768}, Date: {now: () => 1800000000999}});
  assert.equal(output.textContent, "Fullness: 47");
  const kept = [];
  doc.addEventListener("babyz-care-fields", event => kept.push(event.detail));
  doc.dispatchEvent(new CustomEvent("babyz-meal", {detail: {flavor: 5}}));
  assert.deepEqual(kept, [{fullness: 51, fatness: 51, lastMealTime: 1800000000}]);
  assert.deepEqual(output.dataset, {fullness: "51", fatness: "51", lastMealTime: "1800000000"});
  assert.equal(output.textContent, "Fullness: 51");
  // A value written there in between, as by the page's storage, is what the next meal starts from.
  output.dataset.fullness = "98";
  doc.dispatchEvent(new CustomEvent("babyz-meal", {detail: {flavor: 5}}));
  assert.deepEqual(kept.at(-1), {fullness: 100, fatness: 51, lastMealTime: 1800000000});
  assert.equal(output.textContent, "Fullness: 100");
  assert.deepEqual(words, []);
});

test("meals change only the care and save event of the baby eating, including both playmates", () => {
  function baby(fullness) {
    const doc = new EventTarget(), changes = [];
    const care = {dataset: {fullness: String(fullness), fatness: "50", lastMealTime: "0"}};
    doc.getElementById = id => id === "baby-care" ? care : null;
    doc.addEventListener("babyz-care-fields", event => changes.push(event.detail));
    const eat = flavor => doc.dispatchEvent(new CustomEvent("babyz-meal", {detail: {flavor}}));
    return {doc, care, changes, eat};
  }
  const home = baby(10), first = baby(20), second = baby(30);
  bindMeals(home.doc, {Math: {random: () => 0}, Date: {now: () => 42000}});
  for (const guest of [first, second]) {
    guest.doc.mainDocument = home.doc;
    home.doc.dispatchEvent(new CustomEvent("babyz-bind-playmate", {detail: {doc: guest.doc}}));
  }
  second.eat(13);
  first.eat(5);
  second.eat(-1);
  assert.deepEqual(home.changes, []);
  assert.deepEqual(first.changes, [{fullness: 24, fatness: 51, lastMealTime: 42}]);
  assert.deepEqual(second.changes, [{fullness: 34, fatness: 53, lastMealTime: 42},
                                    {fullness: 38, fatness: 56, lastMealTime: 42}]);
  home.eat(13);
  assert.deepEqual([home, first, second].map(actor => actor.care.dataset.fullness), ["14", "24", "38"]);
});

test("a chair is near when the baby's draw point lies inside the seat's region, edges as in GetChairNearby", () => {
  const seat = [150, 100];
  for (const [point, near] of [[[50, -100], true], [[249, 109], true], [[49, 0], false], [[250, 0], false],
                               [[150, -101], false], [[150, 110], false]]) {
    assert.equal(chairNearby(point, seat), near, String(point));
  }
  assert.deepEqual(drawPoint([-17, -3, 2, 8]), [-7, 2]);
});

test("the suckle state's draws: the next action and the full chance", () => {
  // (word >> 2) % 100: 376 draws 94, 380 draws 95, 296 draws 74 and 300 draws 75.
  assert.equal(nextSuckleAction("suckle-a-", () => 376), "suckle-a-");
  assert.equal(nextSuckleAction("suckle-a-", () => 380), "suckle-b-");
  assert.equal(nextSuckleAction("suckle-b-", () => 296), "suckle-a-");
  assert.equal(nextSuckleAction("suckle-b-", () => 300), "suckle-b-");
  assert.equal(fullChance(95, 50, () => assert.fail("no draw at 95")), false);
  assert.equal(fullChance(96, 30, () => 76), true);
  assert.equal(fullChance(96, 30, () => 80), false);
  assert.equal(fullChance(96, 29, () => 16), true);
  assert.equal(fullChance(96, 29, () => 20), false);
});

test("feeding updates the saved attitude and a fresh copy with separate deadlines", () => {
  const period = 60 * 2, ms = period * 17;
  for (const sign of [-1, 1]) {
    const stored = {traitZero: `30,${sign * 6},2`};
    const doc = {getElementById: id => id === "babyz-storage" ? {dataset: stored} : null};
    // StreamIn updates the temporary it assigns from, leaving the baby's own deadline at zero.
    const loaded = createBabyState(doc, () => 0, () => null, ms * 2);
    assert.deepEqual(loaded.traitZero, {value: 30, drift: sign * 4, rate: 2, deadline: 0});
    const {traitZero} = createBabyState(doc, () => 0, () => null);
    assert.equal(feedingTrait(traitZero, ms), 30 + sign * 4);
    assert.equal(traitZero.drift, sign * 5);
    assert.equal(traitZero.deadline, 2 * period);
    assert.equal(feedingTrait(traitZero, ms * 2), 30 + sign * 3);
    assert.equal(traitZero.deadline, 2 * period);
    assert.equal(feedingTrait(traitZero, ms * 3), 30 + sign);
    assert.equal(traitZero.drift, sign * 4);
    assert.equal(feedingTrait(traitZero, ms * 9), 30);
    assert.equal(traitZero.drift, 0);
    assert.equal(stored.traitZero, `30,${sign * 6},2`);
  }
  assert.equal(feedingTrait({value: 29, drift: 1, rate: 0}, ms * 9), 30);
});

test("the hand holds the bottle at its hold ball", () => {
  assert.deepEqual(holdTranslation([100, 80], [3, -4]), [97, 84]);
});

// The places of a 3D toy, which names no friction of its own, on each update of its motion: from `from` with the hand's
// last move (dx, dy), in a room 1000 wide whose floor lies at y 200. The toy reaches 10 to each side of its place.
function moved(from, dx, dy) {
  const timers = [], listeners = {}, path = [];
  const doc = {addEventListener: (type, listener) => { listeners[type] = listener; }};
  bindToyMotion(doc, {setTimeout: callback => timers.push(callback), clearTimeout() {}});
  const toy = {transform: `translate(${from.join(" ")})`, getAttribute() { return this.transform; },
               setAttribute(name, value) { this.transform = value; }};
  const scene = {querySelector: selector => selector === "[data-room-floors]" ?
    {dataset: {roomFloors: "200,200,200,200,200", floorCell: "200", roomMaterials: "00000,00000"}} : null};
  listeners["babyz-toy-motion"]({detail: {
    toy, scene, width: 1000, height: 300, dx, dy, elasticity: 80, contact() {}, rest() {},
    bounds: () => ({left: -10, top: -10, right: 10, bottom: 10})}});
  while (timers.length) {
    timers.shift()();
    path.push(/^translate\((\S+) (\S+)\)$/.exec(toy.transform).slice(1).map(Number));
  }
  return path;
}

test("a 3D toy slides with friction 40, or 3 while it moves faster than 30 from a throw or after a bounce", () => {
  const columns = (...motion) => moved(...motion).map(([x]) => x);
  // ToySprite3D::RunClicksDropped rests a toy that the hand moved by 30 or less. On the floor it loses 40 percent of
  // its speed with each update: 30, 18, 10.8 and so on.
  assert.deepEqual(columns([100, 191], 30, 0), [130, 148, 158, 165, 169, 171, 172, 173]);
  // It tosses a faster one, which loses 3 percent until ToySprite3D::RunUpdate finds it at 30 or less.
  assert.deepEqual(columns([100, 191], 40, 0), [140, 178, 216, 252, 288, 322, 356, 388, 419, 450, 479, 497, 507, 514,
                                                518, 520, 521, 522]);
  // A toy that the fall speeds up past 30 keeps its friction of 40 until it has bounced. This one lands before that:
  // its slide starts with 18 and goes on with 12.
  assert.deepEqual(columns([100, 180], 28, 5), [128, 146, 158, 164, 168, 171, 172, 173]);
  // From ten pixels higher it bounces on the third update, but its rebound speed (29.25) is not above 30, and
  // clearing GetBounced after that update prevents a later soft landing from tossing it.
  assert.deepEqual(columns([100, 170], 28, 5), [128, 154, 179, 207, 235, 260, 281, 294, 302, 307, 310, 311, 313, 313]);
  // Dropped from higher up, its rebound exceeds 30 on the bounce update itself, lowering friction to 3 until <= 30.
  const highBounce = columns([100, 100], 28, 5);
  assert.ok(highBounce.at(-1) > 650, highBounce.join(", "));
});

const GROUPS = {
  "chair-drop-": [3, "6,42", "chair-lift-"], "chair-sit-": [2, "42,42", "chair-lift-"],
  "suckle-start-": [1, "42,16", "held-reference-"], "suckle-a-": [2, "16,16", "held-reference-"],
  "suckle-b-": [2, "16,16", "held-reference-"], "suckle-end-": [1, "16,42", "chair-lift-"],
  "chair-lift-": [2, "42,6", "held-reference-"],
};

function kitchenBaby({words = [], fullness, stored, state, chair = false, live = false, tray = false, reach = false,
                      second = null, shared = null} = {}) {
  const handlers = shared?.handlers ?? {};
  const scene = shared?.scene ?? {
    dataset: {chairSit: "150,100"}, querySelectorAll: () => [], closest: () => null, setPointerCapture() {},
    addEventListener(type, handler) {
      const earlier = handlers[type];
      handlers[type] = earlier ? event => { earlier(event); handler(event); } : handler;
    },
  };
  const nodes = {"baby-touch": {}};
  if (second !== null) {
    Object.assign(scene.dataset, {secondChairSit: "280,100", secondChairTray: "200,0,320,60"});
    nodes["second-chair"] = {getAttribute: key => key === "display" && !second ? "none" : null,
      removeAttribute(key) { if (key === "display") second = true; }};
    nodes["second-chair-tray-frames"] = {};
  }
  const frame = extra => ({dataset: {hitBalls: "[[81,0,0,12]]", grabCenter: "0,0", holdCenter: "0,0",
                                     landingBall: "0,5", frameHeight: "24", ...extra}});
  for (const id of ["entry-reference-0", "held-reference-0", "landing-0", "landing-1"]) nodes[id] = frame({});
  for (const [prefix, [count, states, pickupSequence]] of Object.entries(GROUPS)) {
    const length = live && prefix === "chair-drop-" ? 26 : count;
    for (let i = 0; i < length; i++) {
      nodes[prefix + i] = frame({suckleBall: "0,-10", pickupSequence, ...(i ? {} : {states}),
                                 ...(live ? {liveFrame: String(i)} : {})});
    }
  }
  if (chair) {
    const variants = {433: ["chair-sit-"], 436: ["chair-436-0-", "chair-436-1-", "chair-436-2-"],
                      438: ["chair-438-0-", "chair-438-1-"]};
    const actions = {
      630: [112, 113].map(id => [["playLayeredVocalAction3", id, 1, 0]]),
      631: [0, 1, 2, 3].map(i => [[i % 2 ? "lookAtRandomPt0" : "lookAtUser0"], ["playAction2", 630, 1],
                                  i < 2 ? ["playAction2", 433, ["rand2", 2, 4]] : ["playAction2", 632, 1]]),
      632: [438, 436].map(id => [["playAction2", id, 1]]),
    };
    const scripts = {variants, actions};
    const pose = states => frame({states, suckleBall: "0,-10", pickupSequence: "chair-lift-"});
    if (reach) {
      Object.assign(scripts, {holdBall: 119, pivotBalls: [119]});
      function group(prefix, states, cues = [0]) {
        cues.forEach((cue, index) => {
          const node = nodes[prefix + index] = pose(states);
          Object.assign(node.dataset, {pivots: "4,8", cueMask: String(cue)});
        });
        return prefix;
      }
      for (const id of [446, 447, 448]) variants[id] = [group(`chair-${id}-`, "42,44", [4, 1, 8])];
      for (const id of [506, 507, 508]) variants[id] = [group(`chair-${id}-`, "42,44", [0, 4, 8])];
      variants[449] = [group("chair-449-", "44,44")];
      for (const id of [450, 451, 452, 453, 454]) variants[id] = [group(`chair-${id}-`, "44,42", [0, 8])];
      variants[451].push(variants[451][0]);
      variants[457] = [0, 1].map(i => group(`chair-457-${i}-`, "45,45", [0, 64]));
      variants[457].push(variants[457][1]);
      group("chair-eat-held-44-42-", "44,42");
      group("chair-44-45-", "44,45");
      group("chair-45-44-", "45,44");
      group("chair-42-46-", "42,46", [1 << 24]);
      group("chair-46-42-", "46,42");
      variants[460] = [group("chair-460-", "46,46", Array(8).fill(0))];
      variants[462] = [group("chair-462-", "46,44", [0, 4, 0])];
      for (let i = 0; i < 8; i++) nodes["chair-460-" + i].dataset.handBall = "0,10";
      nodes["events-452-0"] = {children: [{dataset: {at: "1", layeredAction: "109", count: "0,1"}}]};
      nodes["layered-109"] = {dataset: {frames: "2"}, children: []};
      nodes["layered-hand-bite"] = {dataset: {frames: "0"}, children: [
        {dataset: {layerFrame: "0", sound: "chomp"}},
      ]};
    }
    nodes["chair-scripts"] = {dataset: {scripts: JSON.stringify(scripts)}};
    nodes["chair-42-43-0"] = pose("42,43");
    nodes["chair-43-42-0"] = pose("43,42");
    for (const prefix of variants[436]) nodes[prefix + 0] = pose("42,42");
    for (const prefix of variants[438]) {
      nodes[prefix + 0] = pose("43,43");
      nodes[prefix + 0].dataset.cueMask = String(1 << 24);
      nodes[prefix + 1] = pose();
      nodes[prefix + 1].dataset.cueMask = String(1 << 6);
    }
    for (const id of [112, 113]) {
      nodes["layered-" + id] = {dataset: {frames: "2", voice: ""}, children: [
        {dataset: {layerFrame: "1", sound: "voice-" + id}},
      ]};
    }
  }
  nodes["suckle-a-1"].dataset.sound = "2395,2396";
  nodes["chair-drop-1"].dataset.cueMask = String(1 << 24);
  const bottle = {dataset: {nippleBall: "4,-6", holdBall: "0,0", flavor: "5", medicine: "-1"}};
  nodes["milk-bottle"] = bottle;
  if (fullness !== undefined) nodes["baby-care"] = {dataset: {fullness: String(fullness)}};
  if (stored) nodes["babyz-storage"] = {dataset: stored};
  const screen = (left, top) => () => ({inverse: () => ({left, top})});
  const room = {
    href: "#entry-reference-0", transform: "translate(60 90)", dataset: {floorCell: "320", roomFloors: "100"},
    removeAttribute(key) { assert.equal(key, "display"); },
    closest: () => scene, getAttribute(name) { return name === "href" ? this.href : this.transform; },
    setAttribute(name, value) {
      if (name === "data-turn") this.dataset.turn = value;
      else if (name === "href") this.href = value;
      else this.transform = value;
    },
    getScreenCTM: screen(0, 0),
    ownerSVGElement: {getScreenCTM: screen(0, 0), viewBox: {baseVal: {x: 0, y: 0, width: 320, height: 160}},
                      createSVGPoint: () => ({matrixTransform({left, top}) { return {x: this.x - left, y: this.y - top}; }})},
  };
  // The pose sits at its own translation: map the pointer into the pose's coordinates for the ball hit test.
  room.getScreenCTM = () => ({inverse: () => {
    const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(room.transform).map(Number);
    return {left: x, top: y};
  }});
  const timers = [];
  let elapsed = 0;
  const clock = {
    performance: {now: () => elapsed},
    matchMedia: () => ({matches: false}),
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    Math: {random() { assert.ok(words.length, "unexpected random draw"); return words.shift() / 32768; }},
  };
  const {hear: hearLook, looks} = lookList();
  const baby = {room, scene, handlers, bottle, nodes, timers, words, looks, events: [], cues: 0};
  const doc = {getElementById: id => nodes[id], dispatchEvent(event) {
    hearLook(event);
    if (event.type === "babyz-baby-frame" && !event.detail.read) baby.torsoTarget = event.detail.torsoTarget;
    if (!live || event.type !== "babyz-baby-frame") return;
    // The live drawing updates both points synchronously, here moving the mouth twice as far as ball 70.
    const turn = Number(room.dataset.turn ?? 0), pose = nodes[room.href.slice(1)];
    pose.dataset.landingBall = `${turn},5`;
    pose.dataset.suckleBall = `${turn * 2},-10`;
  }};
  if (tray) {
    // The Kitchen's tray frames, and for each frame of the chair's groups but the last of the drop the part it draws
    // after the ball the tray follows (babyz/kitchen.md#the-prepared-kitchen). The playback puts its two <use> after
    // the baby's.
    nodes["chair-tray-frames"] = {};
    const chairFrames = Object.keys(nodes).filter(name => Object.keys(GROUPS).some(prefix => name.startsWith(prefix)));
    for (const id of chairFrames) if (id !== "chair-drop-2") nodes[`${id}-over-tray`] = {id: `${id}-over-tray`};
    room.namespaceURI = "http://www.w3.org/2000/svg";
    if (reach) {
      const place = new EventTarget();
      room.addEventListener = place.addEventListener.bind(place);
      room.dispatchEvent = place.dispatchEvent.bind(place);
      for (const id of Object.keys(nodes).filter(id => /^chair-44[6-9]-[0-9]+$/.test(id))) {
        nodes[id].dataset.liveFrame = "10";
        nodes[id + "-over-tray"] = {};
      }
    }
    room.after = (...uses) => {
      if (!reach) assert.equal(baby.overlays, undefined);
      baby.overlays = uses;
    };
    doc.createElementNS = (namespace, name) => {
      assert.deepEqual([namespace, name], [room.namespaceURI, "use"]);
      return {attributes: {}, setAttribute(key, value) { this.attributes[key] = value; },
              removeAttribute(key) { delete this.attributes[key]; }};
    };
  }
  baby.binding = bindBabyPicking(doc, room, () => {}, clock, () => { baby.cues++; }, () => {},
                  goal => baby.events.push(["resume", goal]), (type, detail) => {
                    if (type === "toy-baby-hold") delete nodes[detail.toy].dataset.chairSlot;
                    if (type === "toy-fumble" || (type === "toy-baby-hold" && detail.offered)) {
                      delete scene.dataset.heldToy;
                      delete nodes[detail.toy].dataset.held;
                    }
                    if (type === "suckle-sprite-dose") nodes[detail.toy].dataset.dose = "0";
                    baby.events.push([type, detail]);
                  }, state);
  const event = (type, clientX, clientY) => ({type, clientX, clientY, pointerId: 1, isPrimary: true, button: 0,
                                              buttons: type === "pointerup" ? 0 : 1, target: scene, stopImmediatePropagation() {}});
  baby.press = (x, y) => handlers.pointerdown(event("pointerdown", x, y));
  baby.move = (x, y) => handlers.pointermove(event("pointermove", x, y));
  baby.release = (x, y) => handlers.pointerup(event("pointerup", x, y));
  // What the baby answers the room's draw order (web/babyz/draw-order.mjs).
  baby.drawn = (detail = {}) => {
    handlers["babyz-draw-order"]({detail});
    return detail;
  };
  baby.carry = (x, y) => { baby.press(60, 90); baby.move(x, y); baby.release(x, y); };
  baby.tick = (time = elapsed) => {
    elapsed = time;
    assert.equal(timers.length, 1);
    timers.shift()();
    return room.href.slice(1);
  };
  baby.hold = hand => {
    if (hand) {
      scene.dataset.heldToy = "milk-bottle";
      bottle.dataset.hand = hand.join(",");
    } else {
      delete scene.dataset.heldToy;
      delete bottle.dataset.hand;
    }
  };
  return baby;
}

test("energy and fullness drift together only after the deadline, once even after a long delay", () => {
  const baby = kitchenBaby({words: [0], fullness: 3, stored: {energy: "2"}});
  const changes = () => baby.events.filter(([type]) => type === "care-fields").map(([, detail]) => detail);
  baby.carry(150, 60);
  baby.tick(16);
  assert.deepEqual(changes(), []);
  baby.tick(17);
  assert.deepEqual(changes(), [{energy: 1, fullness: 2}]);
  assert.equal(baby.nodes["baby-care"].textContent, "Fullness: 2");
  assert.equal(baby.nodes["babyz-storage"].dataset.energy, "1");
  // The first deadline is unit 1 + 1800. Even its last millisecond is too early.
  baby.tick(1802 * 17 - 1);
  assert.equal(changes().length, 1);
  baby.tick(1802 * 17);
  assert.deepEqual(changes().at(-1), {energy: 0, fullness: 1});
  // A meal changes what the next update reads. A delayed update starts a fresh interval.
  baby.nodes["baby-care"].dataset.fullness = "5";
  baby.tick(9000 * 17);
  assert.deepEqual(changes().at(-1), {fullness: 4});
  baby.tick(10800 * 17);
  assert.equal(changes().length, 3);
  baby.tick(10801 * 17);
  assert.deepEqual(changes().at(-1), {fullness: 3});
  baby.nodes["baby-care"].dataset.fullness = "0";
  baby.tick(13000 * 17);
  assert.equal(changes().length, 4);
  baby.nodes["baby-care"].dataset.fullness = "4";
  baby.tick(13001 * 17);
  assert.equal(changes().length, 4);
});

// The medicine, brain value 4, is a type 2 brain with the same centre, rate and first deadline (babyz/illness.md).
test("the medicine wears off by 1 at the deadlines of energy and fullness, and the storage keeps it", () => {
  const baby = kitchenBaby({words: [0], fullness: 3, stored: {energy: "2", brain4: "1"}});
  const changes = () => baby.events.filter(([type]) => type === "care-fields").map(([, detail]) => detail);
  baby.carry(150, 60);
  baby.tick(16);
  assert.deepEqual(changes(), []);
  baby.tick(17);
  assert.deepEqual(changes(), [{energy: 1, fullness: 2, medicine: 0}]);
  assert.equal(baby.nodes["babyz-storage"].dataset.brain4, "0");
  baby.tick(1802 * 17);
  assert.deepEqual(changes().at(-1), {energy: 0, fullness: 1});
});

test("a long absence with chicken pox at its peak caps energy after the first Kitchen deadline", () => {
  const stored = {energy: "100", brain3: "3", brain4: "0", brain5: "0", brain6: "50", sick: "0"};
  const baby = kitchenBaby({words: Array(13).fill(0), fullness: 50, stored});
  baby.carry(150, 60);
  baby.tick(30);
  assert.deepEqual(baby.events.filter(([type]) => type === "care-fields"),
    [["care-fields", {energy: 99, fullness: 49}], ["care-fields", {sickness: 100, energy: 0}]]);
  assert.equal(stored.energy, "0");
  assert.equal(stored.brain3, "100");
});

test("the baby's deadline follows it to another place in the house", () => {
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  const stored = {energy: "36", fullness: "50"};
  const first = kitchenBaby({state, stored});
  first.carry(150, 60);
  first.tick(34);
  assert.deepEqual(first.events, [["care-fields", {energy: 35, fullness: 49}]]);
  const next = kitchenBaby({state, stored});
  next.carry(150, 60);
  next.tick(51);
  assert.deepEqual(next.events, []);
  next.tick(1803 * 17);
  assert.deepEqual(next.events, [["care-fields", {energy: 34, fullness: 48}]]);
  assert.deepEqual(stored, {energy: "34", fullness: "48"});
});

test("rebuilding the house cannot take another point of fullness, energy or medicine before the same deadline", () => {
  const stored = {energy: "36", fullness: "50", brain4: "3"};
  function rebuild(timeOrigin, resumeCareAt) {
    const section = {dataset: stored, resumeCareAt};
    const doc = {defaultView: {performance: {timeOrigin}}, getElementById: id => id === "babyz-storage" ? section : null};
    const state = createBabyState(doc, () => 0, () => null);
    const baby = kitchenBaby({state, stored});
    baby.carry(150, 60);
    return {baby, next: section.nextCareAt};
  }
  const first = rebuild(1000);
  first.baby.tick(17);
  assert.deepEqual(first.baby.events, [["care-fields", {energy: 35, fullness: 49, medicine: 2}]]);
  const due = first.next();
  assert.equal(due, 1000 + 1802 * 17);
  const second = rebuild(1100, due);
  second.baby.tick(17);
  assert.deepEqual(second.baby.events, []);
  // A switch between units must not push the next deadline back with each rebuild.
  assert.equal(second.next(), due);
  const third = rebuild(1000 + 100 * 17, second.next());
  third.baby.tick(1702 * 17 - 1);
  assert.deepEqual(third.baby.events, []);
  third.baby.tick(1702 * 17);
  assert.deepEqual(third.baby.events, [["care-fields", {energy: 34, fullness: 48, medicine: 1}]]);
  assert.equal(third.next(), due + 1801 * 17);
  const expired = rebuild(third.next() + 2000, third.next());
  expired.baby.tick(17);
  assert.deepEqual(expired.baby.events, [["care-fields", {energy: 33, fullness: 47, medicine: 0}]]);
  for (const invalid of [String(due), Infinity, due + 1000]) {
    const fresh = rebuild(1000, invalid);
    fresh.baby.tick(17);
    assert.equal(fresh.baby.events.length, 1);
  }
});

test("a change of playmates keeps both high chairs and the time each child has spent seated", () => {
  const current = kitchenBaby({stored: {}, words: [4], tray: true, second: true});
  current.carry(280, 60);
  const section = current.nodes["babyz-storage"];
  assert.deepEqual(section.chairStay(), {index: 1});
  for (let i = 0; i < 4; i++) current.tick();
  const saved = section.chairStay();
  assert.deepEqual(saved, {index: 1, counter: 2, wait: 31, wantsOut: false});
  current.binding.stop();
  assert.equal(section.chairStay(), undefined);

  const host = kitchenBaby({stored: {}, tray: true, second: false});
  const resume = (baby, data) => {
    baby.nodes["babyz-storage"].resumeChair = data;
    return baby.binding.restoreChair();
  };
  assert.equal(resume(host, saved), true);
  assert.equal(host.nodes["second-chair"].getAttribute("display"), null);
  assert.equal(host.room.href, "#chair-sit-0");
  assert.equal(host.room.transform, "translate(280 95)");
  assert.equal(host.overlays[1].attributes.transform, host.room.transform);
  assert.deepEqual(host.nodes["babyz-storage"].chairStay(), saved);
  assert.equal(host.cues, 0);
  assert.deepEqual(host.events, [["resume", "highchair"]]);
  assert.equal(host.tick(), "chair-sit-1");
  assert.equal(host.nodes["babyz-storage"].chairStay().counter, 3);
  const guest = kitchenBaby({stored: {}, tray: true, second: true, shared: host});
  assert.equal(resume(guest, saved), false);
  assert.equal(guest.timers.length, 0);
  assert.equal(resume(guest, {...saved, index: 0}), true);
  assert.equal(guest.room.transform, "translate(150 95)");
  const detail = {chair: 1, point: [245, 110]};
  host.handlers["babyz-chair-move"]({detail});
  assert.equal(detail.occupied, true);
  assert.equal(host.room.transform, "translate(245 105)");
  assert.equal(guest.room.transform, "translate(150 95)");
  host.press(245, 105);
  assert.equal(host.nodes["babyz-storage"].chairStay(), undefined);
  assert.equal(guest.tick(), "chair-sit-1");
});

test("a returning baby needs a real free chair and a valid seat timer", () => {
  const saved = {index: 0, counter: 25, wait: 42, wantsOut: false};
  for (const invalid of [{index: 1}, {index: -1}, {index: "0"}, {counter: -1}, {counter: 0.5}, {wait: 501},
                         {wait: "30"}, {wantsOut: 1}]) {
    const baby = kitchenBaby({stored: {}});
    baby.nodes["babyz-storage"].resumeChair = {...saved, ...invalid};
    assert.equal(baby.binding.restoreChair(), false);
    assert.equal(baby.timers.length, 0);
    assert.equal(baby.room.href, "#entry-reference-0");
  }
  const drop = kitchenBaby({stored: {}, words: [0]});
  drop.nodes["babyz-storage"].resumeChair = {index: 0};
  assert.equal(drop.binding.restoreChair(), true);
  assert.deepEqual(drop.nodes["babyz-storage"].chairStay(), {index: 0, wait: 30, counter: 0, wantsOut: false});
});

test("a baby released near the high chair glides onto the seat during action 435, then sits", () => {
  const baby = kitchenBaby({words: [0]});
  baby.carry(150, 60);
  assert.equal(baby.room.href, "#chair-drop-0");
  assert.equal(baby.room.transform, "translate(150 60)");
  // Ball 70 (local y 5) moves from y 65 toward the seat at y 100 over 18 updates.
  const glide = [...descentPositions([150, 60], [150, 95], 18)];
  assert.equal(baby.tick(), "chair-drop-1");
  assert.equal(baby.room.transform, `translate(${glide[0][0]} ${glide[0][1]})`);
  assert.equal(baby.cues, 1);
  assert.equal(baby.tick(), "chair-drop-2");
  assert.equal(baby.room.transform, `translate(${glide[1][0]} ${glide[1][1]})`);
  assert.deepEqual(baby.events, []);
  // The update that finds action 435 finished resumes the planner and shows action 433 on the seat.
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(baby.events, [["resume", "highchair"]]);
  assert.equal(baby.room.transform, "translate(150 95)");
  assert.equal(baby.tick(), "chair-sit-1");
  // Without the optional later chair groups the last pose stays on the seat.
  assert.equal(baby.tick(), "chair-sit-1");
  assert.deepEqual(baby.words, []);
});

test("moving a high chair carries the landing baby and tray together and shifts the next seat target", () => {
  const baby = kitchenBaby({words: [0], tray: true});
  const move = point => {
    const detail = {chair: 0, point};
    baby.handlers["babyz-chair-move"]({detail});
    return detail.occupied;
  };
  assert.equal(move([240, 100]), undefined);
  baby.carry(240, 60);
  assert.equal(baby.room.href, "#chair-drop-0");
  assert.equal(move([200, 110]), true);
  assert.equal(baby.room.transform, "translate(200 70)");
  assert.equal(baby.overlays[1].attributes.transform, baby.room.transform);
  const glide = [...descentPositions([240, 60], [240, 95], 18)];
  assert.equal(baby.tick(), "chair-drop-1");
  assert.equal(baby.room.transform, `translate(200 ${glide[0][1] + 10})`);
  baby.tick();
  assert.equal(baby.tick(), "chair-sit-0");
  assert.equal(baby.room.transform, "translate(200 105)");
  assert.equal(move([165, 120]), true);
  assert.equal(baby.tick(), "chair-sit-1");
  assert.equal(baby.room.transform, "translate(165 115)");
  assert.equal(baby.overlays[1].attributes.transform, baby.room.transform);
  baby.press(165, 115);
  assert.equal(baby.room.href, "#chair-lift-0");
  assert.equal(move([150, 100]), undefined);
});

test("the high chair reads an alignment cue without showing an extra frame on the seat", () => {
  const baby = kitchenBaby({words: [0]});
  // The drop starts with an empty stack. Action 433 follows it on the same stack.
  baby.nodes["chair-drop-0"].dataset.align = "";
  Object.assign(baby.nodes["chair-sit-0"].dataset, {align: "", cueMask: String(1 << 24)});
  baby.nodes["chair-sit-1"].dataset.landingBall = "2,7";
  baby.carry(150, 60);
  assert.equal(baby.room.href, "#chair-drop-0");
  assert.equal(baby.tick(), "chair-drop-1");
  assert.equal(baby.tick(), "chair-drop-2");
  assert.equal(baby.cues, 1);
  assert.equal(baby.tick(), "chair-sit-1");
  assert.equal(baby.room.transform, "translate(148 93)");
  assert.equal(baby.cues, 2);
  assert.equal(baby.tick(), "chair-sit-1");
  assert.equal(baby.cues, 2);
});

test("a live baby turns during the drop and measures the bottle from the turned mouth until lifted", () => {
  const baby = kitchenBaby({words: [0], live: true});
  baby.carry(150, 60);
  const turns = [Number(baby.room.dataset.turn)];
  for (let frame = 1; frame < 26; frame++) {
    assert.equal(baby.tick(), "chair-drop-" + frame);
    turns.push(Number(baby.room.dataset.turn));
  }
  assert.deepEqual(turns.slice(0, 5), [-2, -2, -1, 1, 4]);
  assert.equal(turns.at(-1), 30);
  assert.equal(baby.tick(), "chair-sit-0");
  assert.equal(baby.room.transform, "translate(120 95)");
  baby.hold([146, 91]);
  for (let update = 0; update < 3; update++) assert.equal(baby.tick(), "chair-sit-1");
  // The old mouth was (150, 85). With the seat fixed the turned mouth is now at (180, 85).
  baby.hold([176, 91]);
  assert.equal(baby.tick(), "suckle-start-0");
  assert.equal(baby.tick(), "suckle-a-0");
  assert.deepEqual(baby.events.at(-1), ["suckle-mouth", [180, 85]]);
  assert.equal(baby.room.dataset.turn, "30");
  baby.hold(null);
  baby.press(120, 95);
  assert.equal(baby.room.dataset.turn, "0");
});

test("a baby released away from the chair lands on the floor", () => {
  // The drop draws the turn it lands at and whether the baby looks at a block.
  const baby = kitchenBaby({words: [40, 0]});
  baby.carry(30, 95);
  assert.equal(baby.room.href, "#landing-0");
  assert.deepEqual(baby.words, []);
});

test("Record Player events reach the Kitchen floor but neither high chair from the first drop frame", () => {
  const player = {type: 47, rect: [220, 80, 260, 120], playing: () => true, style: () => 1};
  function musicLooks(baby) {
    baby.looks();
    // The player announces the start and sends event 13 while a song plays.
    for (const event of [17, 13]) baby.binding.pushed({event, at: [240, 100], sprite: player});
    return baby.looks();
  }
  for (const x of [150, 280]) {
    const baby = kitchenBaby({words: [0], second: true});
    baby.carry(x, 60);
    assert.equal(baby.room.href, "#chair-drop-0");
    assert.deepEqual(musicLooks(baby), []);
    for (let i = 0; i < 3; i++) baby.tick();
    assert.equal(baby.room.href, "#chair-sit-0");
    assert.equal(baby.room.transform, `translate(${x} 95)`);
    assert.deepEqual(musicLooks(baby), []);
    assert.deepEqual(baby.words, []);
  }
  const floor = kitchenBaby({words: [40, 0], second: false});
  floor.carry(280, 95);
  assert.equal(floor.room.href, "#landing-0");
  assert.deepEqual(musicLooks(floor), [["follow", [240, 100]], ["follow", [240, 100]]]);
});

test("the tray is drawn again after a baby the chair holds, under the part of each frame drawn after it", () => {
  const baby = kitchenBaby({words: [0], tray: true});
  const hidden = () => baby.overlays.map(use => use.attributes.display);
  // The chair takes the baby as the drop starts, so its first frame is already drawn around the tray: the tray's
  // frames after the baby, then the frame's part at the baby's place.
  baby.carry(150, 60);
  const [again, over] = baby.overlays;
  assert.deepEqual(again.attributes, {"data-baby-tray": "", href: "#chair-tray-frames"});
  assert.deepEqual(over.attributes, {"data-baby-over-tray": "", href: "#chair-drop-0-over-tray",
                                     transform: "translate(150 60)"});
  // Each update shows the part of the frame it shows.
  assert.equal(baby.tick(), "chair-drop-1");
  assert.deepEqual(over.attributes, {"data-baby-over-tray": "", href: "#chair-drop-1-over-tray",
                                     transform: baby.room.transform});
  // A frame without that part is drawn whole over the tray below the baby.
  assert.equal(baby.tick(), "chair-drop-2");
  assert.deepEqual(hidden(), ["none", "none"]);
  // The part lies where the update moved the baby: on the seat.
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(hidden(), [undefined, undefined]);
  assert.deepEqual(over.attributes, {"data-baby-over-tray": "", href: "#chair-sit-0-over-tray",
                                     transform: "translate(150 95)"});
  assert.equal(baby.tick(), "chair-sit-1");
  assert.equal(over.attributes.href, "#chair-sit-1-over-tray");
  // The hand lifts the baby out of the chair, which no longer draws its tray inside the baby: the frames of the lift
  // have such a part and are drawn whole.
  baby.press(150, 95);
  assert.equal(baby.room.href, "#chair-lift-0");
  assert.deepEqual(hidden(), ["none", "none"]);
  assert.equal(baby.tick(), "chair-lift-1");
  assert.deepEqual(hidden(), ["none", "none"]);
});

test("the baby answers the room's draw order with its rectangle and offset, and in the high chair with neither", () => {
  const baby = kitchenBaby({words: [0]});
  // The baby's ball has a radius of 12 about its place, and the rectangle is five pixels larger. A baby that nobody
  // has lifted has the offset 50.
  const drawn = (offset, x, y) => ({rect: [x - 17, y - 17, x + 17, y + 17], offset, holds: null});
  assert.deepEqual(baby.drawn(), drawn(50, 60, 90));
  baby.press(60, 90);
  assert.deepEqual(baby.drawn(), drawn(20000, 60, 90));
  baby.release(60, 90);
  // The chair draws the baby it holds.
  const seated = kitchenBaby({words: [0]});
  seated.carry(150, 60);
  assert.deepEqual(seated.drawn(), {});
});

test("a page without the tray's frames draws no tray after the baby", () => {
  // The other rooms' pages, and a Kitchen whose scene has no chair, have no #chair-tray-frames.
  const baby = kitchenBaby({words: [0]});
  baby.nodes["chair-drop-0-over-tray"] = {id: "chair-drop-0-over-tray"};
  baby.carry(150, 60);
  assert.equal(baby.room.href, "#chair-drop-0");
  assert.equal(baby.overlays, undefined);
});

function seated(words = [], chair = false) {
  const baby = kitchenBaby({words: [0, ...words], chair});
  baby.carry(150, 60);
  for (let i = 0; i < 4; i++) baby.tick();
  assert.equal(baby.room.href, "#chair-sit-1");
  return baby;
}

test("a food hit makes just the seated baby follow the thrower and ask for one sound", () => {
  for (const [draws, action] of [[[49], 111], [[50, 0], 118], [[50, 1], 108], [[50, 2], 109]]) {
    const state = createBabyState({
      getElementById: id => id === "baby-voice" ? {dataset: {babble: "27"}} : null,
      addEventListener() {},
    }, () => 0, () => null);
    const target = kitchenBaby({state, words: [0]});
    target.carry(150, 60);
    for (let i = 0; i < 3; i++) target.tick();
    target.looks();
    const from = createBabyState({getElementById: () => null}, () => 0, () => null);
    const other = kitchenBaby({shared: target, state: from});
    const {babies} = target.drawn({toyTargets: true, food: true});
    const thrower = other.room.ownerSVGElement;
    assert.deepEqual([babies.get(target.room.ownerSVGElement).inChair, babies.get(thrower).inChair], [true, false]);
    babies.get(thrower).foodHit(thrower);
    assert.ok(!from.throwHit);
    babies.get(target.room.ownerSVGElement).foodHit(thrower);
    assert.equal(from.throwHit, true);
    state.emotions = [];
    state.expression = [13, 10];
    target.words.push(...draws.map(n => n * 4));
    target.tick();
    assert.deepEqual(target.looks(), [["follow", [60, 90]]]);
    assert.equal(state.follows, other.room);
    assert.deepEqual(state.emotions, [{emotion: 2, about: null, priority: 75, strength: 50, updates: 14}]);
    assert.deepEqual([state.voice.token, state.voice.drama, target.words], [action, 1, []]);
    // The next update expresses emotion 2 and starts the voice, without another hit draw.
    target.words.push(0, 0, 0);
    target.tick();
    assert.deepEqual(state.expression, [2, 50]);
    assert.equal(state.emotions[0].updates, 13);
    assert.deepEqual([state.voice.token, target.words, target.looks()], [-1, [], []]);
  }
});

test("a bare stroke in the high chair counts as a touch on an upper-half ball and keeps state 25", () => {
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  const baby = kitchenBaby({words: [0], state});
  baby.carry(150, 60);
  for (let i = 0; i < 4; i++) baby.tick();
  // Ball 81 sits at (150, 95) with a radius of 12. The top half ends before row 95.
  baby.press(180, 95);
  baby.move(150, 95);
  baby.tick();
  baby.move(162, 94);
  baby.tick();
  assert.equal(state.touchedAt, -Infinity);
  baby.move(150, 94);
  baby.tick();
  assert.equal(state.touchedAt, state.ticks);
  baby.release(150, 94);
  baby.tick();
  assert.equal(state.touchedAt, state.ticks - 1);
  assert.equal(baby.room.href, "#chair-sit-1");
  baby.press(150, 94);
  assert.equal(baby.room.href, "#chair-lift-0");
});

test("an empty chair tray allows all three actions, their transitions, cues and pickup in state 43", () => {
  // Draws after shifting the random word. A random look takes two draws, a look at the user none.
  const baby = seated([
    49, 70, 0, 0, 30, 89, 75,  // 433 at the lower edge of its range
    49, 69, 30, 90, 74, 0, 2,  // 436, emotion and third script
    50, 29, 75, 1,              // 438, second script
    50, 30, 90, 75, 0,          // back to 436
    50, 0, 75, 0,               // 438, first script
  ].map(draw => draw * 4), true);
  for (const id of ["chair-sit-0", "chair-sit-1", "chair-436-2-0", "chair-42-43-0", "chair-438-1-0",
                    "chair-438-1-1", "chair-43-42-0", "chair-436-0-0", "chair-42-43-0", "chair-438-0-0"]) {
    assert.equal(baby.tick(), id);
    assert.equal(baby.room.transform, "translate(150 95)");
  }
  assert.equal(baby.cues, 3);
  assert.deepEqual(baby.events.slice(1), [["chair-tray", undefined]]);
  baby.press(150, 95);
  assert.equal(baby.room.href, "#chair-lift-0");
  assert.deepEqual(baby.words, []);
});

function trayBaby(slot = 1, stage = 7, kind = "cracker", tray = false) {
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  state.development[3] = stage;
  const second = slot >= 3;
  const baby = kitchenBaby({state, words: [0], chair: true, reach: true, tray, second});
  baby.carry(second ? 280 : 150, 60);
  for (let i = 0; i < 4; i++) baby.tick();
  assert.equal(baby.room.href, "#chair-sit-1");
  const toy = baby.nodes[kind] = new EventTarget();
  toy.id = kind;
  toy.dataset = {chairSlot: String(slot), toyKind: kind, drawRect: "-5,-5,5,5"};
  if (kind === "rag" || kind === "ducky") toy.dataset.toySize = "20";
  else if (kind === "spoon" || kind === "milk-bottle") {
    // The Kitchen draws these in their own modules, outside the movable toy list.
    delete toy.dataset.toyKind;
    toy.dataset.holdBall = "3,-2";
    if (kind === "spoon") Object.assign(toy.dataset, {mouthBall: "0,14", food: "banana-food-jar"});
    else toy.dataset.nippleBall = "0,-6";
  } else Object.assign(toy.dataset, {edible: "100", flavor: "-1"});
  toy.position = "translate(100 120)";
  toy.getAttribute = () => toy.position;
  toy.setAttribute = (name, value) => { if (name === "transform") toy.position = value; };
  baby.scene.dataset.chairTray = "0,0,190,60";
  baby.scene.querySelectorAll = selector => selector === "[data-chair-slot]" ? (toy.dataset.chairSlot ? [toy] : [])
    : selector.includes(".movable-toy") && toy.dataset.toyKind ? [toy] : [];
  baby.draw = (...draws) => baby.words.push(...draws.map(value => value * 4));
  return Object.assign(baby, {state, toy});
}

function offerChairToy(stage, size = 20) {
  const baby = trayBaby(1, stage, "rag");
  delete baby.toy.dataset.chairSlot;
  Object.assign(baby.toy.dataset, {held: "", toySize: String(size)});
  baby.scene.dataset.heldToy = baby.toy.id;
  baby.toy.position = "translate(150 105)";
  baby.draw(...Array(300).fill(80));
  return baby;
}

test("a long visit adds six to the age once per 1,209,600 biorhythm updates", () => {
  const baby = offerChairToy(0);
  baby.state.ticks = 1_209_598;
  const ages = () => baby.events.filter(([kind]) => kind === "age").length;
  baby.tick();
  assert.equal(ages(), 0);
  baby.tick();
  assert.equal(ages(), 1);
  baby.tick();
  assert.equal(ages(), 1);
});

test("a playmate arriving just before the fifth minute can learn to grasp on the next update", () => {
  const baby = offerChairToy(0);
  Object.assign(baby.state, {minutesOut: 4, minuteOffset: 839, developmentTicks: 0});
  baby.tick();
  assert.deepEqual(baby.events.at(-1), ["development", {minutes: 5, days: 1, stages: [0, 0, 0, 1]}]);
  assert.equal(baby.state.developmentTicks, 1);
  for (let i = 0; i < 10; i++) baby.tick();
  assert.equal(baby.room.dataset.heldBall, "119");
  assert.equal(baby.events.filter(([event]) => event === "development").length, 1);
});

test("the fifth minute out lets a baby learn to take the offered toy during play", () => {
  const baby = offerChairToy(0);
  Object.assign(baby.state, {minutesOut: 4, developmentTicks: 838});
  assert.equal(baby.tick(), "chair-sit-0");
  assert.equal(baby.state.development[3], 0);
  assert.equal(baby.tick(), "chair-sit-1");
  assert.deepEqual(baby.events.at(-1), ["development", {minutes: 5, days: 1, stages: [0, 0, 0, 1]}]);
  assert.equal(baby.tick(), "chair-42-46-0");
  for (let i = 0; i < 7; i++) baby.tick();
  assert.equal(baby.room.dataset.heldBall, "119");
  baby.state.developmentTicks = 1679;
  baby.tick();
  assert.deepEqual(baby.events.at(-1), ["development", {minutes: 6, days: 1, stages: [0, 0, 0, 1]}]);
});

test("daily practice draws movement then speech thresholds, leaving music alone", () => {
  for (const [stages, days, draws, next] of [
    [[0, 0, 1, 1], 2, [0, 1], [1, 0, 1, 4]],
    [[0, 0, 4, 4], 2, [1, 0], [0, 1, 4, 4]],
    [[0, 0, 4, 4], 3, [1, 1], [1, 1, 4, 7]],
    [[0, 1, 0, 7], 4, [1, 1], [1, 1, 0, 7]],
    [[1, 1, 7, 4], 5, [2, 1], [1, 4, 7, 7]],
    [[1, 4, 1, 7], 6, [0, 1], [1, 4, 1, 7]],
    [[1, 4, 1, 7], 8, [0, 1], [4, 7, 1, 7]],
    [[1, 7, 1, 0], 9, [2], [1, 7, 1, 1]],
    [[1, 7, 1, 0], 10, [2], [4, 7, 1, 1]],
    [[2, 2, 2, 2], 10, [], [2, 2, 2, 2]],
  ]) {
    const baby = offerChairToy(0);
    Object.assign(baby.state, {development: stages, minutesOut: 4, daysOut: days - 1, developmentTicks: 839});
    baby.words.unshift(...draws.map(word => word * 4));
    baby.tick();
    assert.deepEqual(baby.events.at(-1), ["development", {minutes: 5, days, stages: next}]);
  }
});

test("a seated baby takes an offered toy after six updates of reaching and keeps it on ball 119", () => {
  const baby = offerChairToy(7);
  // The seventh update offers the Rag to the baby. The toy never occupied a place on the tray.
  assert.deepEqual([baby.tick(), baby.tick(), baby.tick()], ["chair-sit-0", "chair-sit-1", "chair-42-46-0"]);
  for (let i = 0; i < 6; i++) assert.equal(baby.tick(), "chair-460-" + i);
  assert.equal(baby.scene.dataset.heldToy, "rag");
  assert.equal(baby.tick(), "chair-462-0");
  assert.deepEqual(baby.events.at(-1), ["toy-baby-hold", {toy: "rag", offered: true}]);
  assert.equal(baby.scene.dataset.heldToy, undefined);
  assert.equal(baby.room.dataset.heldBall, "119");
  assert.equal(baby.toy.position, "translate(154 103)");
  assert.equal(baby.state.tickleLock, true);
  assert.deepEqual([baby.tick(), baby.tick(), baby.tick()], ["chair-462-1", "chair-462-2", "chair-449-0"]);
  assert.equal(baby.toy.position, "translate(154 103)");
  baby.press(150, 95);
  assert.deepEqual(baby.events.at(-1), ["toy-baby-drop", {toy: "rag"}]);
});

test("the chair checks grasping skill both before reaching and on contact", () => {
  for (const baby of [offerChairToy(0), offerChairToy(7, 100)]) {
    assert.ok(Array.from({length: 16}, () => baby.tick()).every(id => id.startsWith("chair-sit-")));
    assert.equal(baby.scene.dataset.heldToy, "rag");
  }
  const baby = offerChairToy(4);
  // An 80 passes the first fumble check. At the hand a draw of 19 fails the 20 percent check.
  assert.equal(Array.from({length: 9}, () => baby.tick()).at(-1), "chair-460-5");
  baby.words.fill(19 * 4);
  assert.equal(baby.tick(), "chair-460-6");
  assert.deepEqual(baby.events.at(-1), ["toy-fumble", {toy: "rag"}]);
  assert.equal(baby.scene.dataset.heldToy, undefined);
  assert.equal(baby.room.dataset.heldBall, undefined);
  assert.deepEqual([baby.tick(), baby.tick(), baby.tick()], ["chair-460-7", "chair-46-42-0", "chair-sit-0"]);
});

test("moving the offered toy over 400 pixels away brings the chair reach back to sitting", () => {
  const baby = offerChairToy(7);
  assert.equal(Array.from({length: 4}, () => baby.tick()).at(-1), "chair-460-0");
  baby.toy.position = "translate(551 95)";
  assert.deepEqual(Array.from({length: 9}, () => baby.tick()).slice(-2), ["chair-46-42-0", "chair-sit-0"]);
  assert.equal(baby.scene.dataset.heldToy, "rag");
  assert.equal(baby.room.dataset.heldBall, undefined);
});

test("a folded second chair leaves the same floor open for a drop", () => {
  const baby = kitchenBaby({words: [40, 0], second: false});
  baby.carry(280, 95);
  assert.equal(baby.room.href, "#landing-0");
});

test("the second chair uses its own seat, tray drawing and three local reaches", () => {
  for (const [slot, action] of [448, 446, 447].entries()) {
    const baby = trayBaby(3 + slot, 7, "cracker", true);
    assert.equal(baby.room.transform, "translate(280 95)");
    assert.equal(baby.overlays[0].attributes.href, "#second-chair-tray-frames");
    const other = {dataset: {chairSlot: String(slot), held: false}};
    const find = baby.scene.querySelectorAll;
    baby.scene.querySelectorAll = selector => selector === "[data-chair-slot]" ? [other, baby.toy] : find(selector);
    baby.draw(2, 50, 0);
    assert.equal(baby.tick(), "chair-" + action + "-0");
    assert.equal(baby.tick(), "chair-" + action + "-1");
    assert.equal(baby.toy.dataset.chairSlot, undefined);
    assert.equal(baby.toy.position, "translate(284 103)");
    assert.equal(other.dataset.chairSlot, String(slot));
  }
});

test("the reversed chair carries a seated playmate and a held Spoon without moving the other baby", () => {
  const baby = holdingFromTray("spoon", 4);
  const other = kitchenBaby({shared: baby, second: true, words: [0]});
  other.carry(150, 60);
  for (let i = 0; i < 3; i++) other.tick();
  assert.equal(other.room.transform, "translate(150 95)");
  const detail = {chair: 1, point: [235, 110]};
  baby.handlers["babyz-chair-move"]({detail});
  assert.equal(detail.occupied, true);
  assert.equal(other.room.transform, "translate(150 95)");
  assert.equal(baby.room.transform, "translate(235 105)");
  assert.equal(baby.toy.position, "translate(236 115)");
  assert.equal(baby.toy.dataset.food, "banana-food-jar");
  baby.scene.babyzChairs = [{}, {}];
  const {chairBabies} = baby.drawn();
  assert.equal(chairBabies[0].view, other.room.ownerSVGElement);
  assert.equal(chairBabies[1].view, baby.room.ownerSVGElement);
  assert.equal(chairBabies[1].holds, baby.toy);
});

test("the second chair receives its own tap and returned toy", () => {
  const baby = holdingFromTray("rag", 4);
  baby.draw(50, 50, 29, 75, 2);
  for (let i = 0; i < 3; i++) baby.tick();
  assert.deepEqual(baby.events.at(-1), ["chair-tray", {chair: 1}]);
  baby.draw(50, 49, 0, 75);
  for (let i = 0; i < 3; i++) baby.tick();
  assert.deepEqual(baby.events.at(-1), ["toy-baby-drop", {toy: "rag", tray: true, chair: 1}]);
});

test("the three tray places choose different reaches and attach one update after cue 2", () => {
  for (const [slot, action] of [448, 446, 447].entries()) {
    const baby = trayBaby(slot);
    baby.draw(2, 50, 0);  // 3 percent for a cracker, skip the emotion, new chair wait
    assert.equal(baby.tick(), `chair-${action}-0`);
    assert.equal(baby.toy.dataset.chairSlot, String(slot));
    assert.equal(baby.tick(), `chair-${action}-1`);
    assert.equal(baby.toy.dataset.chairSlot, undefined);
    assert.equal(baby.room.dataset.heldBall, "119");
    assert.equal(baby.toy.position, "translate(154 103)");
    assert.equal(baby.tick(), `chair-${action}-2`);
    assert.equal(baby.tick(), "chair-449-0");
    assert.deepEqual(baby.events.slice(1), [["toy-baby-hold", {toy: "cracker"}]]);
    assert.deepEqual(baby.words, []);
    baby.press(150, 95);
    assert.equal(baby.room.dataset.heldBall, undefined);
    assert.deepEqual(baby.events.at(-1), ["toy-baby-drop", {toy: "cracker"}]);
  }
});

test("the tray and a held cracker stay between the right parts of the seated baby's frame", () => {
  const baby = trayBaby(1, 7, "cracker", true);
  const order = () => baby.overlays.filter(use => !use.attributes.display).map(use => use.attributes.href);
  const moveHand = toyFirst => baby.room.dispatchEvent(new CustomEvent("babyz-tray-order", {detail: {toyFirst}}));
  baby.draw(2, 50, 0);
  assert.equal(baby.tick(), "chair-446-0");
  assert.deepEqual(order(), ["#chair-tray-frames", "#chair-446-0-over-tray"]);
  assert.equal(baby.tick(), "chair-446-1");
  assert.deepEqual(order(), ["#chair-tray-frames", "#chair-446-1-over-tray", "#cracker", "#chair-446-1-over-toy"]);
  // The renderer reports the hand behind the tray, then in front of it in the hold.
  moveHand(true);
  assert.equal(baby.tick(), "chair-446-2");
  assert.deepEqual(order(), ["#cracker", "#chair-446-2-over-toy", "#chair-tray-frames", "#chair-446-2-over-tray"]);
  assert.equal(baby.tick(), "chair-449-0");
  moveHand(false);
  assert.deepEqual(order(), ["#chair-tray-frames", "#chair-449-0-over-tray", "#cracker", "#chair-449-0-over-toy"]);
  for (const index of [1, 3]) assert.equal(baby.overlays[index].attributes.transform, baby.room.transform);
  baby.press(150, 95);
  assert.deepEqual(order(), []);
});

test("skill 3 opens the tray reach at stage four and a fumble keeps the target for another try", () => {
  const early = trayBaby(1, 3);
  early.draw(10, 50, 30, 89, 75);
  assert.equal(early.tick(), "chair-sit-0");
  assert.deepEqual(early.words, []);
  const baby = trayBaby(1, 4);
  baby.draw(2, 19, 10, 50, 30, 89, 75);  // fumble, finish the chair action
  assert.equal(baby.tick(), "chair-sit-0");
  baby.draw(3, 20);
  assert.equal(baby.tick(), "chair-sit-1");  // finish the shown action before reaching
  assert.equal(baby.tick(), "chair-446-0");
  delete baby.toy.dataset.chairSlot;
  baby.scene.dataset.heldToy = baby.toy.id;
  assert.equal(baby.tick(), "chair-446-1");
  assert.equal(baby.tick(), "chair-446-2");
  baby.draw(0);
  assert.equal(baby.tick(), "chair-eat-held-44-42-0");
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(baby.events.slice(1), []);
  assert.deepEqual(baby.words, []);
});

function containerOnTray(slot, taken = 0) {
  const baby = trayBaby(slot, 7, "veggies-food-bowl");
  const bowl = baby.toy;
  delete bowl.dataset.toyKind;
  delete bowl.dataset.edible;
  Object.assign(bowl.dataset, {foodKind: bowl.id, capacity: "10", taken: String(taken), flavor: "2"});
  bowl.position = "translate(154 103)";
  bowl.addEventListener("babyz-food-scoop", event => {
    const portion = baby.nodes.portion = new EventTarget();
    portion.id = "portion";
    portion.dataset = {toyKind: "food-blob", edible: "100", flavor: bowl.dataset.flavor, drawRect: "-6,-8,6,8"};
    portion.position = "translate(0 0)";
    portion.getAttribute = () => portion.position;
    portion.setAttribute = (name, value) => { if (name === "transform") portion.position = value; };
    event.detail.portion = portion;
    bowl.dataset.taken = String(Number(bowl.dataset.taken) + 1);
  });
  const select = baby.scene.querySelectorAll;
  baby.scene.querySelectorAll = selector => selector.includes(".movable-toy") && baby.nodes.portion ?
    [baby.nodes.portion] : select(selector);
  return baby;
}

test("each chair scoop creates one edible portion at cue 2, leaving its container in place", () => {
  for (const [slot, action] of [508, 506, 507].entries()) {
    const baby = containerOnTray(slot, 9);
    baby.draw(0, 50, 0);
    assert.equal(baby.tick(), `chair-${action}-0`);
    assert.equal(baby.toy.dataset.taken, "9");
    assert.equal(baby.tick(), `chair-${action}-1`);
    assert.equal(baby.nodes.portion.position, "translate(154 103)");
    assert.equal(baby.toy.dataset.taken, "10");
    assert.equal(baby.toy.dataset.chairSlot, String(slot));
    assert.equal(baby.tick(), `chair-${action}-2`);
    assert.equal(baby.tick(), "chair-449-0");
    assert.deepEqual(baby.events.at(-1), ["toy-baby-hold", {toy: "portion"}]);
  }
});

test("the hand misses a removed, empty or distant bowl without taking food", () => {
  for (const change of [bowl => delete bowl.dataset.chairSlot, bowl => bowl.dataset.taken = "10",
                        bowl => bowl.position = "translate(205 103)", bowl => bowl.dataset.held = "true"]) {
    const baby = containerOnTray(1);
    baby.draw(0);
    assert.equal(baby.tick(), "chair-506-0");
    change(baby.toy);
    assert.equal(baby.tick(), "chair-506-1");
    assert.equal(baby.nodes.portion, undefined);
    assert.equal(baby.room.dataset.heldBall, undefined);
  }
});

test("a hand scoop keeps the container flavor at the bite and never goes back through action 450", () => {
  for (const release of [true, false]) {
    const baby = containerOnTray(1);
    baby.draw(0, 50, 0);
    for (let i = 0; i < 4; i++) baby.tick();
    baby.draw(10, 50, 50, release ? 49 : 50, 0, 75, 0);
    assert.equal(baby.tick(), release ? "chair-452-0" : "chair-451-0");
    baby.draw(0, 0);
    baby.tick();
    if (release) {
      const [type, detail] = baby.events.at(-1);
      assert.equal(type, "toy-baby-drop");
      assert.equal(detail.toy, "portion");
      assert.ok(detail.dy < 0);
    } else {
      assert.equal(baby.state.bite.flavor, 2);
      assert.deepEqual(baby.events.at(-1), ["treat-eaten", {toy: "portion"}]);
    }
  }
});

function readyChairThrow() {
  const baby = containerOnTray(1, 9);
  baby.draw(0, 50, 0);
  for (let i = 0; i < 4; i++) baby.tick();
  baby.draw(10, 50, 49, 1, 75);
  assert.equal(baby.tick(), "chair-453-0");
  assert.equal(baby.toy.dataset.taken, "10");
  assert.deepEqual(baby.words, []);
  return baby;
}

test("a high-chair food fight aims at the other seated baby's head or belly on cue 3", () => {
  for (const [draw, halfway, end] of [[49, "215 35", "276 87"], [50, "219 43", "284 103"]]) {
    const baby = readyChairThrow();
    const other = kitchenBaby({shared: baby, second: true, words: [0]});
    other.carry(280, 60);
    for (let i = 0; i < 3; i++) other.tick();
    assert.equal(other.room.transform, "translate(280 95)");
    other.nodes["chair-sit-0"].dataset.hitBalls = "[[63,-4,-8,9],[4,4,8,9]]";
    baby.draw(draw, 49);
    assert.equal(baby.tick(), "chair-453-1");
    assert.equal(baby.room.dataset.heldBall, undefined);
    assert.equal(baby.events.at(-1)[0], "toy-baby-hold");
    assert.equal(baby.state.follows, other.room);
    assert.deepEqual(baby.words, []);
    // The arc has a fixed destination. Looking at the playmate still tracks the living sprite.
    baby.draw(...Array(24).fill(80));
    baby.tick();
    assert.equal(baby.nodes.portion.position, `translate(${halfway})`);
    assert.equal(baby.events.at(-1)[0], "toy-baby-hold");
    baby.tick();
    assert.equal(baby.nodes.portion.position, `translate(${end})`);
    assert.deepEqual(baby.events.at(-1), ["toy-baby-drop", {
      toy: "portion", dx: 0, dy: 0, aimed: true, thrower: baby.room.ownerSVGElement,
    }]);
    assert.equal(baby.state.bite, null);
  }
});

test("a high-chair food fight keeps the last playmate that passes both draws in drawing order", () => {
  const baby = readyChairThrow();
  const front = kitchenBaby({shared: baby}), back = kitchenBaby({shared: baby});
  for (const [peer, x, z] of [[front, 35, 2], [back, 295, 1]]) {
    peer.room.ownerSVGElement.style = {zIndex: z};
    peer.room.transform = `translate(${x} 90)`;
    peer.nodes["entry-reference-0"].dataset.hitBalls = "[[63,0,-10,10],[4,0,5,9]]";
  }
  baby.draw(49, 49, 50, 49);
  assert.equal(baby.tick(), "chair-453-1");
  assert.equal(baby.state.follows, front.room);
  assert.deepEqual(baby.words, []);
  baby.draw(...Array(24).fill(80));
  baby.tick();
  baby.tick();
  assert.equal(baby.nodes.portion.position, "translate(35 95)");
});

test("a high-chair food fight skips a close baby and delays a missed serving's first collision", () => {
  for (const [x, draws] of [[250, [0]], [251, [0, 50]]]) {
    const baby = readyChairThrow();
    const other = kitchenBaby({shared: baby});
    other.room.transform = `translate(${x} 90)`;
    other.nodes["entry-reference-0"].dataset.hitBalls = "[[63,0,-10,10]]";
    baby.draw(...draws, 0);
    assert.equal(baby.tick(), "chair-453-1");
    assert.deepEqual(baby.events.at(-1), ["toy-baby-drop", {toy: "portion", dx: 35, dy: -35, delay: 5}]);
    assert.deepEqual(baby.words, []);
  }
});

test("a high-chair food fight can aim at a wall after missing a playmate", () => {
  const baby = readyChairThrow();
  const other = kitchenBaby({shared: baby});
  other.room.transform = "translate(35 90)";
  other.nodes["entry-reference-0"].dataset.hitBalls = "[[63,0,-10,10]]";
  baby.scene.babyzFoodWalls = [[303, 228, 400, 360], [96, 15, 238, 362]];
  // The first rectangle fails but still draws a row. The second ends before 150 + 150.
  // The original's reversed right-side range gives 300 without another draw.
  baby.draw(0, 50, 49, 0, 40, 1, 30);
  assert.equal(baby.tick(), "chair-453-1");
  assert.equal(baby.events.at(-1)[0], "toy-baby-hold");
  assert.deepEqual(baby.words, []);
  baby.draw(...Array(32).fill(80));
  for (let i = 0; i < 3; i++) baby.tick();
  assert.equal(baby.nodes.portion.position, "translate(300 45)");
  const [type, drop] = baby.events.at(-1);
  assert.equal(type, "toy-baby-drop");
  assert.deepEqual([drop.toy, drop.dx, drop.dy, drop.aimed, drop.thrower], ["portion", 0, 0, true, undefined]);
});

test("a high-chair food fight can decline the wall or exhaust ten attempts before a free throw", () => {
  for (const draws of [[50], [49, ...Array(20).fill(0)]]) {
    const baby = readyChairThrow();
    baby.scene.babyzFoodWalls = [[303, 228, 400, 360]];
    baby.draw(...draws, 0);
    assert.equal(baby.tick(), "chair-453-1");
    assert.deepEqual(baby.events.at(-1), ["toy-baby-drop", {toy: "portion", dx: 35, dy: -35, delay: 5}]);
    assert.deepEqual(baby.words, []);
  }
});

function holdingFromTray(kind, slot = 1) {
  const baby = trayBaby(slot, 7, kind);
  baby.draw(0, 50, 0);
  for (let i = 0; i < 4; i++) baby.tick();
  assert.equal(baby.room.href, "#chair-449-0");
  return baby;
}

test("a seated baby returns a small Rubber Ducky but leaves a full-sized toy on the tray", () => {
  const baby = holdingFromTray("ducky");
  assert.deepEqual(baby.events.at(-1), ["toy-baby-hold", {toy: "ducky"}]);
  baby.draw(50, 49, 0, 75);
  assert.equal(baby.tick(), "chair-450-0");
  assert.equal(baby.tick(), "chair-450-1");
  assert.deepEqual(baby.events.at(-1), ["toy-baby-drop", {toy: "ducky", tray: true}]);
  const large = trayBaby(1, 7, "ducky");
  large.toy.dataset.toySize = "100";
  large.draw(0, 50, 30, 89, 75);
  assert.equal(large.tick(), "chair-sit-0");
  assert.equal(large.toy.dataset.chairSlot, "1");
});

test("a spoonful and a bottle each have a one percent tray reach and follow the baby's hand by the grip", () => {
  for (const kind of ["spoon", "milk-bottle"]) {
    const miss = trayBaby(1, 7, kind);
    miss.draw(1, 10, 50, 30, 89, 75);
    assert.equal(miss.tick(), "chair-sit-0");
    assert.deepEqual(miss.words, []);

    const baby = holdingFromTray(kind);
    assert.equal(baby.toy.position, "translate(151 105)");
    assert.equal(baby.toy.dataset.chairSlot, undefined);
    assert.deepEqual(baby.events.at(-1), ["toy-baby-hold", {toy: kind}]);
    baby.draw(50, 49, 0, 75);
    assert.equal(baby.tick(), "chair-450-0");
    assert.equal(baby.tick(), "chair-450-1");
    assert.deepEqual(baby.events.at(-1), ["toy-baby-drop", {toy: kind, tray: true}]);
    assert.equal(baby.room.dataset.heldBall, undefined);
    if (kind === "spoon") assert.equal(baby.toy.dataset.food, "banana-food-jar");
  }
});

test("a seated baby keeps the Spoon or Milk Bottle until the hand completes a tug", () => {
  for (const kind of ["spoon", "milk-bottle"]) {
    const baby = holdingFromTray(kind);
    const {toy} = baby;
    Object.assign(toy.dataset, {held: "true", babyHolder: "main"});
    let count = 0;
    toy.addEventListener("babyz-toy-tug", ({detail}) => {
      assert.equal(detail.actor, "main");
      if (++count !== 10) return;
      // The utensil module transfers the grip synchronously before the baby's update continues.
      delete toy.dataset.babyHolder;
      baby.handlers["babyz-toy-taken"]({detail: {toy, actor: detail.actor}});
      baby.scene.dataset.heldToy = toy.id;
      toy.position = "translate(20 60)";
      detail.taken = true;
    });
    baby.draw(...Array(80).fill(74)); // Keep choosing 449 while the hand tugs.
    for (let i = 1; i <= 9; i++) {
      baby.tick();
      assert.equal(count, i);
      assert.equal(baby.room.dataset.heldBall, "119");
    }
    baby.tick();
    assert.equal(baby.room.dataset.heldBall, undefined);
    delete baby.scene.dataset.heldToy;
    delete toy.dataset.held;
    baby.tick();
    assert.equal(count, 10);
    assert.equal(toy.position, "translate(20 60)");
    assert.equal(baby.events.some(([type]) => type === "toy-baby-drop"), false);
  }
});

test("a seated baby can eat its own cookie with 451 and finish chewing through later chair actions", () => {
  const baby = holdingFromTray("cookie");
  baby.draw(50, 50, 49, 75, 1);
  assert.equal(baby.tick(), "chair-451-0");
  baby.draw(0);  // The bite sets the count. The first chew waits until the next update.
  assert.equal(baby.tick(), "chair-451-1");
  assert.deepEqual(baby.events.slice(-2), [["script-sound", "chomp"], ["treat-eaten", {toy: "cookie"}]]);
  assert.equal(baby.room.dataset.heldBall, undefined);
  assert.equal(baby.state.bite.chews, 4);
  assert.equal(baby.state.bite.food, "cookie");
  baby.draw(0, 50, 30, 89, 75, 0, 0, 50, 30, 89, 75, 0);
  for (const chews of [3, 2, 1]) {
    baby.tick();
    assert.equal(baby.state.bite.chews, chews);
  }
  baby.tick();
  assert.equal(baby.state.bite, null);
  assert.deepEqual(baby.events.at(-1), ["meal", {flavor: -1}]);
  assert.deepEqual(baby.words, []);
});

test("a held tray toy can tap with 457 and return to the tray on cue 3 of 450", () => {
  const baby = holdingFromTray("rag");
  baby.draw(50, 50, 29, 75, 2);
  assert.equal(baby.tick(), "chair-44-45-0");
  assert.equal(baby.tick(), "chair-457-1-0");
  assert.equal(baby.tick(), "chair-457-1-1");
  assert.deepEqual(baby.events.at(-1), ["chair-tray", undefined]);
  baby.draw(50, 49, 0, 75);
  assert.equal(baby.tick(), "chair-45-44-0");
  assert.equal(baby.tick(), "chair-450-0");
  assert.equal(baby.room.dataset.heldBall, "119");
  assert.equal(baby.tick(), "chair-450-1");
  assert.deepEqual(baby.events.at(-1), ["toy-baby-drop", {toy: "rag", tray: true}]);
  assert.deepEqual(baby.words, []);
});

test("a tray throw uses the script's layer and the chair's own velocity on cue 3", () => {
  const baby = holdingFromTray("cracker");
  baby.draw(50, 49, 1, 75);
  assert.equal(baby.tick(), "chair-452-0");
  baby.draw(1, 0);
  assert.equal(baby.tick(), "chair-452-1");
  assert.equal(baby.state.layer.name, "109");
  const [name, drop] = baby.events.at(-1);
  assert.equal(name, "toy-baby-drop");
  assert.deepEqual([drop.toy, Math.abs(drop.dx), drop.dy], ["cracker", 35, -35]);
  assert.deepEqual(baby.words, []);
});

test("the seated baby looks at occupied places and taps each toy in tray order, skipping the hand", () => {
  const baby = seated([
    10, 9, 30, 89, 75,             // middle wins the look, then 433
    10, 10, 10, 89, 70, 0, 0,      // miss all three, look away from the tray to a random point
    29, 75, 1,                      // 438
    74, 75,                         // tap left, miss right while the hand holds the middle toy
    10, 10, 50, 30, 89, 75,        // miss both, ordinary 50 percent look again, then 433
  ].map(draw => draw * 4), true);
  const toys = [0, 1, 2].map(slot => {
    const toy = new EventTarget();
    toy.dataset = {chairSlot: String(slot), drawRect: "-5,-5,5,5"};
    toy.getAttribute = () => `translate(${120 + 30 * slot} 60)`;
    toy.addEventListener("babyz-chair-tap", () => baby.events.push(["tap", slot]));
    return toy;
  });
  baby.scene.dataset.chairTray = "0,0,190,60";
  baby.scene.querySelectorAll = selector => selector === "[data-chair-slot]" ? [toys[2], toys[0], toys[1]] : [];
  // The hand, twice in its first update, the drop into the chair and the seat each have the baby look at the player.
  assert.deepEqual(baby.looks(), Array(4).fill(["user"]));
  for (const id of ["chair-sit-0", "chair-sit-1", "chair-42-43-0", "chair-438-1-0"]) assert.equal(baby.tick(), id);
  // The middle toy's draw point, then the corner of the baby's rectangle for the draws of 0.
  const [[kind, at], ...others] = baby.looks();
  assert.deepEqual([kind, at, others], ["follow", [150, 60], [["point", [133, 78]]]]);
  toys[1].dataset.held = "true";
  assert.equal(baby.tick(), "chair-438-1-1");
  assert.deepEqual(baby.events.slice(1), [["tap", 0], ["chair-tray", undefined]]);
  assert.equal(baby.tick(), "chair-43-42-0");
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(baby.words, []);
});

test("a bottle during or just after 438 keeps its remaining frames and returns through states 42 and 16", () => {
  for (const last of [false, true]) {
    const baby = seated([200, 0, 300, 0], true);
    assert.equal(baby.tick(), "chair-42-43-0");
    assert.equal(baby.tick(), "chair-438-0-0");
    if (last) assert.equal(baby.tick(), "chair-438-0-1");
    baby.hold([146, 91]);
    if (!last) assert.equal(baby.tick(), "chair-438-0-1");
    assert.equal(baby.tick(), "chair-43-42-0");
    assert.equal(baby.tick(), "suckle-start-0");
    assert.equal(baby.tick(), "suckle-a-0");
    // The second frame taps the tray only if state 25 still plays it.
    const actions = baby.events.slice(1).map(([type]) => type).filter(type => type !== "suckle-mouth");
    assert.deepEqual(actions, last ? ["chair-tray", "suckle-start"] : ["suckle-start"]);
    assert.deepEqual(baby.words, []);
  }
});

test("after the chair wait, 631 can replace a choice with a vocal and repeated sits or a 632 action", () => {
  // One-frame actions through update 420. The strict 30 * 14 wait first passes on update 421.
  const baby = seated([
    ...Array(418).fill([50, 30, 90, 75, 1]).flat(),
    50, 49, 89, 74, 0, 0, 1, 0, 0, 1, 0, // pre-wait chance, cry, random look, 113 and two sits
    50, 49, 74, 0, 0, 2, 0, 1, 2,        // raised chance, cry, 112 and 632's second action
    50, 49, 75, 75, 0,                    // keep 438 at the 75 percent boundary
  ].map(draw => draw * 4), true);
  for (let i = 3; i <= 420; i++) assert.equal(baby.tick(), "chair-436-1-0");
  for (const id of ["chair-sit-0", "chair-sit-1", "chair-sit-0", "chair-sit-1", "chair-436-2-0",
                    "chair-42-43-0", "chair-438-0-0"]) assert.equal(baby.tick(), id);
  assert.deepEqual(baby.events.slice(1), [["baby-voice", "voice-113"], ["baby-voice", "voice-112"]]);
  assert.deepEqual(baby.words, []);
});

test("the held Milk Bottle turns from the mouth to the hand while its auxiliary angles approach 64 and 12", () => {
  const baby = seated();
  baby.nodes["bottle-live"] = {};
  const turns = () => baby.events.filter(([type]) => type === "bottle-turn").map(([, detail]) => detail);
  baby.hold([200, 85]);
  baby.tick();
  baby.hold([150, 125]);
  baby.tick();
  assert.deepEqual(turns(), [
    {roll: 64, preRoll: 0, preTilt: 0, distance: 50},
    {roll: 0, preRoll: 3, preTilt: 3, distance: 40},
  ]);
  // The hand is on the mouth. The first point stays on the mouth as state 46 begins, keeping the last angle.
  baby.hold([150, 85]);
  baby.tick();
  assert.deepEqual(baby.events.slice(-3), [["suckle-start", undefined], ["suckle-mouth", [150, 85]],
    ["bottle-turn", {roll: 0, preRoll: 9, preTilt: 9, distance: 0}]]);
  baby.hold([130, 85]);
  baby.tick();
  assert.equal(turns().at(-1).roll, -64);
  assert.equal(turns().at(-1).preTilt, 11);
  baby.tick();
  assert.equal(turns().at(-1).preTilt, 12);
  assert.deepEqual(baby.words, []);
});

test("the bottle held at the seated baby's mouth starts the suckle actions and feeds every other action", () => {
  // The eyes and the next action at the first completed action, then the same at the second.
  const baby = seated([0, 0, 0, 384]);
  // Seated at (150, 95), the suckle ball lies at (150, 85). Ball 3, at the hand plus (4, -6), is 20 away here.
  baby.hold([146, 111]);
  assert.equal(baby.tick(), "chair-sit-1");
  assert.equal(baby.tick(), "chair-sit-1");
  // At 19 the state 25 update ends it, and state 46 starts action 62 behind the transition from state 42.
  baby.hold([146, 110]);
  assert.equal(baby.tick(), "suckle-start-0");
  assert.deepEqual(baby.events.slice(1), [["suckle-start", undefined], ["suckle-mouth", [150, 85]]]);
  // The hand, twice in its first update, the drop, the seat and the bottle each have the baby look at the player.
  assert.deepEqual(baby.looks(), Array(5).fill(["user"]));
  baby.nodes["suckle-a-1"].dataset.suckleBall = "4,-13";
  assert.equal(baby.room.transform, "translate(150 95)");
  assert.equal(baby.tick(), "suckle-a-0");
  assert.equal(baby.tick(), "suckle-a-1");
  assert.deepEqual(baby.events.slice(-2), [["script-sound", "2395,2396"], ["suckle-mouth", [154, 82]]]);
  // The first completed action is a meal, and word 0 keeps action 62.
  assert.equal(baby.tick(), "suckle-a-0");
  assert.deepEqual(baby.events.slice(-2), [["meal", {flavor: 5}], ["suckle-mouth", [150, 85]]]);
  assert.equal(baby.tick(), "suckle-a-1");
  // The second is not, and word 384 draws 96, which picks action 651.
  assert.equal(baby.tick(), "suckle-b-0");
  assert.equal(baby.events.filter(([type]) => type === "meal").length, 1);
  assert.deepEqual(baby.words, []);
  // Taking the bottle away ends state 46: the bottle's foley 5, the rest of action 651, then 467 and 433.
  baby.words.push(0);
  baby.hold([300, 150]);
  assert.equal(baby.tick(), "suckle-b-1");
  assert.deepEqual(baby.events.at(-1), ["suckle-end", undefined]);
  assert.equal(baby.tick(), "suckle-end-0");
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(baby.words, []);
  // Lifting the seated baby out starts action 442 and stops the chair's updates.
  baby.hold(null);
  baby.press(150, 95);
  assert.equal(baby.room.href, "#chair-lift-0");
  assert.equal(baby.room.dataset.held, "true");
  assert.equal(baby.tick(), "chair-lift-1");
  assert.deepEqual(baby.timers, []);
});

// The dropper's tip is 14 below the frame origin and the hand is 14 above. The seated mouth is at (150, 85).
function medicineInChair(sickness, medicine, illness = {}) {
  const stored = {brain3: String(sickness), brain4: String(medicine), fullness: "50", energy: "50", ...illness};
  const state = createBabyState({getElementById: () => null}, () => 0, () => null);
  const baby = kitchenBaby({words: [0], stored, state});
  baby.carry(150, 60);
  for (let i = 0; i < 4; i++) baby.tick();
  const frame = {getAttribute: name => ({"data-tip": "0,14", "data-hold": "0,-14"})[name] ?? null};
  const dropper = baby.nodes.dropper = {
    id: "dropper", dataset: {toyKind: "medicine-dropper", suckle: "", medicine: "100", dose: "1"},
    querySelectorAll: selector => selector === "[data-toy-frame]" ? [frame] : [],
    getAttribute: name => name === "transform" ? dropper.position : null,
    position: "translate(150 71)",
  };
  baby.scene.dataset.heldToy = dropper.id;
  return {baby, stored, dropper, state};
}

test("a held dropper aims at the closer bottle on a tie and follows the mouth through a dose", () => {
  const {baby, dropper} = medicineInChair(1, 50);
  const aims = [];
  Object.assign(dropper.dataset, {dropperModel: "{}", hand: "190,57", drawRect: "-5,-20,5,20"});
  dropper.position = "translate(190 71)";
  dropper.dispatchEvent = ({type, detail}) => { if (type === "babyz-dropper-turn") aims.push(detail); };
  const bottle = {dataset: {drawRect: "-8,-15,8,15"}, ownerSVGElement: {getAttribute: () => null},
                  getAttribute: name => name === "transform" ? "translate(230 71)" : null};
  const all = baby.scene.querySelectorAll;
  baby.scene.querySelectorAll = selector => selector === '[data-toy-kind="medicine-bottle"]' ? [bottle] : all(selector);
  // The bottle and the mouth tie at 40. From the hand to the bottle is 42, to the mouth 49.
  baby.tick();
  assert.equal(aims.at(-1).distance, 42);
  bottle.ownerSVGElement.getAttribute = () => "none";
  baby.tick();
  assert.equal(aims.at(-1).distance, 49);
  assert.ok(aims.at(-1).yaw > 0);
  dropper.position = "translate(150 71)";
  dropper.dataset.hand = "150,57";
  assert.equal(baby.tick(), "suckle-start-0");
  assert.deepEqual(aims.at(-1).mouth, [150, 85]);
  baby.words.push(0, 0); // Next suckle action and a fresh chair wait on release.
  for (let i = 0; i < 3; i++) baby.tick();
  assert.equal(dropper.dataset.dose, "0");
  // The tip stays at the mouth. The actual pointer ends suckling once it passes 100 pixels.
  dropper.dataset.hand = "250,85";
  assert.equal(baby.tick(), "suckle-a-1");
  assert.deepEqual(baby.torsoTarget, [250, 85]);
  assert.deepEqual(aims.at(-1).mouth, [150, 85]);
  dropper.dataset.hand = "251,85";
  assert.equal(baby.tick(), "suckle-end-0");
  assert.equal(aims.at(-1).mouth, null);
});

test("a sick baby in the chair takes one dose from the dropper and keeps suckling until the hand moves away", () => {
  const {baby, stored, dropper} = medicineInChair(1, 50);
  // State 25 needs more than three updates, then a distance below 20 from the tip.
  assert.equal(baby.tick(), "chair-sit-1");
  dropper.position = "translate(150 91)";
  assert.equal(baby.tick(), "chair-sit-1");
  dropper.position = "translate(150 90)";
  assert.equal(baby.tick(), "suckle-start-0");
  assert.deepEqual(baby.torsoTarget, [150, 76]);
  assert.equal(baby.tick(), "suckle-a-0");
  assert.equal(baby.tick(), "suckle-a-1");
  assert.equal(dropper.dataset.dose, "1");
  // Draw the next action twice, then a new chair wait. There is no draw for milk, fullness or eyes.
  baby.words.push(0, 0, 0);
  assert.equal(baby.tick(), "suckle-a-0");
  assert.equal(dropper.dataset.dose, "0");
  assert.equal(stored.brain4, "75");
  assert.equal(baby.tick(), "suckle-a-1");
  assert.equal(baby.tick(), "suckle-a-0");
  // At exactly 100 the hand still holds the dropper to the mouth, even though the tip is further away.
  dropper.position = "translate(250 99)";
  assert.equal(baby.tick(), "suckle-a-1");
  assert.deepEqual(baby.torsoTarget, [250, 85]);
  dropper.position = "translate(251 99)";
  assert.equal(baby.tick(), "suckle-end-0");
  assert.equal(baby.torsoTarget, undefined);
  assert.equal(baby.tick(), "chair-sit-0");
  assert.deepEqual(baby.events.filter(([type]) => type.startsWith("suckle") || type === "meal" || type === "care-fields"),
                   [["care-fields", {medicine: 75}], ["suckle-sprite-dose", {toy: "dropper"}],
                    ["suckle-sprite-end", {toy: "dropper"}]]);
  assert.deepEqual(baby.words, []);
});

test("medicine relieves sickness on the standalone Kitchen's next care update as the illness counts down", () => {
  const {baby, stored, state} = medicineInChair(31, 0, {brain5: "31", brain6: "0", sick: "0", spots: "0".repeat(17)});
  assert.deepEqual([stored.brain5, stored.brain3], ["30", "30"]);
  baby.words.push(0, 0);
  for (let i = 0; i < 5; i++) baby.tick();
  assert.equal(stored.brain4, "25");
  baby.hold(null);
  // Changing from suckling to sitting keeps the block's deadline. Its first pass was update 1.
  for (let i = state.ticks; i < 141; i++) baby.tick();
  assert.equal(state.ticks, 141);
  assert.deepEqual([stored.brain5, stored.brain3], ["30", "30"]);
  baby.tick();
  // Illness falls by one. Sickness also loses half the dose, rounded down.
  assert.deepEqual([stored.brain5, stored.brain3, stored.brain4], ["29", "17", "25"]);
  assert.deepEqual(baby.events.at(-1), ["care-fields", {illness: 29, sickness: 17}]);
});

test("a well baby or a baby above 50 medicine stays seated with a full dropper at the mouth", () => {
  for (const [sickness, medicine] of [[0, 0], [1, 51]]) {
    const {baby, dropper} = medicineInChair(sickness, medicine);
    for (let i = 0; i < 8; i++) assert.equal(baby.tick(), "chair-sit-1");
    assert.equal(dropper.dataset.dose, "1");
    assert.deepEqual(baby.events.slice(1), []);
  }
});

test("lifting the seated baby before finishing the medicine leaves the dose in the dropper", () => {
  const {baby, stored, dropper} = medicineInChair(10, 51);
  baby.tick();
  assert.equal(baby.tick(), "chair-sit-1");
  // The next care deadline lowers medicine to 50, allowing the same dropper to start the suckle.
  assert.equal(baby.tick(17), "suckle-start-0");
  assert.equal(baby.tick(), "suckle-a-0");
  // The hand must put the dropper down before it can lift the baby, here before the next update.
  baby.hold(null);
  baby.press(150, 95);
  assert.equal(baby.room.dataset.held, "true");
  assert.deepEqual(baby.events.slice(1), [["care-fields", {energy: 49, fullness: 49, medicine: 50}],
                                         ["suckle-sprite-end", {toy: "dropper"}]]);
  assert.equal(dropper.dataset.dose, "1");
  assert.equal(stored.brain4, "50");
});

test("the same bottle draw keeps a full baby drinking only below the saved trait threshold", () => {
  for (const value of [29, 30]) {
    const baby = kitchenBaby({words: Array(200).fill(0), fullness: 100, stored: {traitZero: `${value},0,0`}});
    baby.carry(150, 60);
    for (let i = 0; i < 4; i++) baby.tick();
    baby.hold([146, 91]);
    baby.tick();
    assert.equal(baby.tick(), "suckle-start-0");
    baby.words.fill(40); // Draw 10 passes a 20 percent chance and misses a 5 percent chance.
    const meals = () => baby.events.filter(([type]) => type === "meal").length;
    for (let i = 0; i < 30 && meals() < 6; i++) baby.tick();
    assert.equal(meals(), 6);
    assert.equal(baby.room.href, value === 29 ? "#suckle-a-0" : "#suckle-end-0");
  }
});

test("a full baby stops suckling after more than ten completed actions", () => {
  const baby = kitchenBaby({words: Array(200).fill(0), fullness: 100});
  baby.carry(150, 60);
  for (let i = 0; i < 4; i++) baby.tick();
  baby.hold([146, 91]);
  baby.tick();
  assert.equal(baby.tick(), "suckle-start-0");
  assert.equal(baby.tick(), "suckle-a-0");
  const ends = () => baby.events.filter(([type]) => type === "suckle-end").length;
  let completions = 0;
  while (!ends() && completions < 20) {
    baby.tick();
    if (baby.room.href === "#suckle-a-0") completions++;
  }
  // Word 0 makes the baby full at every completed action. The first ten go on to action 62, the eleventh ends the
  // state with six meals, on the first, third and every other completed action.
  assert.equal(ends(), 1);
  assert.equal(completions, 10);
  assert.equal(baby.events.filter(([type]) => type === "meal").length, 6);
  assert.equal(baby.room.href, "#suckle-end-0");
});
