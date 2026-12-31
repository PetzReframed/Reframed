// The Rattle of the Nursery and the Playroom (web/babyz/intercom.mjs, babyz/toys.md#the-rattle): its roll turns
// through a frame for each roll as Fudger::InternalUpdate aims, drifts or swings it, the hand holds it by ball 0, a
// fast move shakes it, and a release rests or tosses it. A hat or another added garment turns the same way
// (babyz/clothing.md#a-garment-in-the-hand), and the page draws each of its frames as it turns there.
import assert from "node:assert/strict";
import test from "node:test";
import {bindLiveModels} from "../../web/babyz/live-models.mjs";
import {aimRoll, bindNurseryToy, driftRoll, normalizeAngle, roundAway, swingRoll, updateRoll}
  from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1};
const KEY = "babyz:Playroom:toy:playroom-rattle";
// Ball 0 lies 11 pixels left of the middle of the resting frame and turns with the roll.
const BALL_0 = turn => [Math.round(-11 * Math.cos(turn)), Math.round(-11 * Math.sin(turn))];

// A Rattle-like toy at (100, 150) in a 256 by 240 room over four 64-pixel floor columns, as in room-toys.test.mjs.
// Each roll has its frame, centred on the element's point: 40 by 22 pixels at the resting roll of -64, narrower and
// taller the further the roll is from it. Each frame carries the point of ball 0.
function rattleToy({sounds = [], hold = BALL_0} = {}) {
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials: "dddd,d55d,dddd,dddd"}};
  const scene = {dataset: {}, querySelector: s => s === "[data-room-floors]" ? surface : null,
                 querySelectorAll: () => []};
  const frames = [];
  for (let roll = -128; roll < 128; roll++) {
    const away = Math.abs(((roll + 192) & 255) - 128);
    const width = 40 - 2 * Math.floor(away / 8), height = 22 + 2 * Math.floor(away / 4);
    const attributes = {"data-toy-frame": "Turn", "data-roll": String(roll), x: String(-width / 2),
                        y: String(-height / 2), width: String(width), height: String(height),
                        "data-hold": hold((roll + 64) * 2 * Math.PI / 256).join(",")};
    if (roll !== -64) attributes.display = "none";
    frames.push({attributes, getAttribute: key => attributes[key] ?? null,
                 setAttribute: (key, value) => { attributes[key] = String(value); },
                 removeAttribute: key => { delete attributes[key]; }});
  }
  return {
    id: "playroom-rattle", dataset: {toyKind: "rattle", room: "Playroom"}, frames, transform: "translate(100 150)",
    ownerDocument: {addEventListener() {}}, closest: () => scene,
    ownerSVGElement: {viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
                      createSVGPoint: () => ({matrixTransform() { return this; }})},
    querySelectorAll: selector => selector === '[data-toy-frame="Turn"]' ? frames : [],
    setPointerCapture() {}, dispatchEvent(event) { sounds.push(event.type); },
    setAttribute(key, value) { this[key] = value; }, getAttribute(key) { return this[key]; },
    addEventListener(type, fn) { this[type] = fn; },
  };
}

function shown(rattle) {
  return rattle.frames.filter(frame => frame.attributes.display !== "none")
    .map(frame => Number(frame.attributes["data-roll"]));
}

function clockWith(storage, random) {
  const timers = new Set(), hides = [];
  const clock = {
    Math: {random}, localStorage: storage,
    addEventListener(type, fn) { if (type === "pagehide") hides.push(fn); },
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  return {clock, advance, pending: () => timers.size, pagehide: () => hides.forEach(fn => fn())};
}

function keptIn(records) {
  return {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
}

function fudger() {
  return {mode: "none", target: 0, velocity: 0, drift: 0, anchor: 0, omega: 0};
}

test("the roll's fudger aims, drifts and swings as Fudger::InternalUpdate moves an angle", () => {
  // NormalizeAngleFunc keeps both -128 and 128, and the fudgers round a half away from zero.
  assert.deepEqual([128, -128, 129, -129, 300, -300].map(normalizeAngle), [128, -128, -127, 127, 44, -44]);
  assert.deepEqual([2.5, 2.49, -2.5, -2.49, 0].map(roundAway), [3, 2, -3, -2, 0]);
  assert.ok(Object.is(roundAway(-0.4), 0));
  // An aim speeds up by a third of its top speed of 10 on each update and keeps 90 percent of the speed. It slows down
  // once the distance it needs to stop reaches the target. From upright it passes the resting roll by two units before
  // it settles there.
  const aim = fudger();
  aimRoll(aim, -64);
  const rolls = [];
  for (let roll = 0, update = 0; update < 12; update++) rolls.push(roll = updateRoll(aim, roll));
  assert.deepEqual(rolls, [-3, -9, -18, -28, -38, -48, -54, -62, -66, -66, -64, -64]);
  assert.equal(aim.velocity, 0);
  // It takes the shorter way round, here over the end of a turn.
  aimRoll(aim, -120);
  const over = [];
  for (let roll = 120, update = 0; update < 4; update++) over.push(roll = updateRoll(aim, roll));
  assert.deepEqual(over, [123, -127, -125, -120]);
  // A drift adds its step on each update and wraps at the end of a turn.
  const drift = fudger();
  driftRoll(drift, -16);
  assert.deepEqual([-120, -128, 120].map(roll => updateRoll(drift, roll)), [120, 112, 104]);
  // A swing starts still. Under a still hand the Rattle falls from its resting roll toward upright, a pendulum 147
  // long with the damping 0.2 ...
  const swing = fudger(), swung = [];
  for (let roll = -64, update = 0; update < 6; update++) {
    swingRoll(swing, 100);
    swung.push(roll = updateRoll(swing, roll));
  }
  assert.deepEqual(swung, [-63, -59, -53, -46, -37, -28]);
  // ... and the hand's move since the last update tips it: 20 pixels to either side turn an upright Rattle by 5 units.
  for (const [moved, roll] of [[20, 5], [-20, -5]]) {
    const tipped = fudger();
    swingRoll(tipped, 0);
    swingRoll(tipped, moved);
    assert.equal(updateRoll(tipped, 0), roll);
  }
});

test("the hand holds the Rattle by ball 0 of the frame it shows and swings it from the roll it lay at", () => {
  const sounds = [];
  const {clock, advance} = clockWith(keptIn(new Map()), () => 0);
  const rattle = rattleToy({sounds});
  bindNurseryToy(rattle, clock);
  assert.deepEqual(shown(rattle), [-64]);
  // The grab keeps the roll, so a press on ball 0 leaves the Rattle where it lies.
  rattle.pointerdown({...HAND, clientX: 89, clientY: 150});
  assert.equal(rattle.transform, "translate(100 150)");
  assert.deepEqual(shown(rattle), [-64]);
  // Under the still hand it swings toward upright, and the hand keeps ball 0 of each frame, which turns with the roll.
  const rolls = [], places = [];
  for (let update = 0; update < 3; update++) {
    advance();
    rolls.push(...shown(rattle));
    places.push(rattle.transform);
  }
  assert.deepEqual(rolls, [-63, -59, -53]);
  assert.deepEqual(places, ["translate(100 150)", "translate(100 151)", "translate(100 153)"]);
  assert.deepEqual(sounds, ["babyz-rattle-pickup"]);
});

test("a move of more than 25 pixels between two updates shakes the Rattle", () => {
  // Held by its middle, the Rattle's draw point follows the hand exactly.
  const sounds = [];
  const {clock, advance} = clockWith(keptIn(new Map()), () => 0);
  const rattle = rattleToy({sounds, hold: () => [0, 0]});
  bindNurseryToy(rattle, clock);
  rattle.pointerdown({...HAND, clientX: 100, clientY: 150});
  advance();
  const shakes = () => sounds.filter(sound => sound === "babyz-rattle-shake").length;
  // 25 pixels do not shake it ...
  rattle.pointermove({...HAND, clientX: 125, clientY: 150});
  advance();
  assert.equal(shakes(), 0);
  // ... 26 do, also in two moves within one update ...
  rattle.pointermove({...HAND, clientX: 138, clientY: 150});
  rattle.pointermove({...HAND, clientX: 151, clientY: 150});
  advance();
  assert.equal(shakes(), 1);
  // ... and the distance is rounded: 25.46 pixels do not, 26.17 do.
  rattle.pointermove({...HAND, clientX: 169, clientY: 168});
  advance();
  assert.equal(shakes(), 1);
  rattle.pointermove({...HAND, clientX: 187, clientY: 187});
  advance();
  assert.equal(shakes(), 2);
  assert.deepEqual(sounds, ["babyz-rattle-pickup", "babyz-rattle-shake", "babyz-rattle-shake"]);
});

test("a baby can shake a Rattle picked up from rest or offered by the hand", () => {
  for (const offered of [false, true]) {
    const sounds = [], rattle = rattleToy({sounds});
    rattle.ownerDocument = new EventTarget();
    const {clock, advance, pending} = clockWith(keptIn(new Map()), () => 0);
    bindNurseryToy(rattle, clock);
    if (offered) {
      rattle.pointerdown({...HAND, clientX: 89, clientY: 150});
      for (let update = 0; update < 3; update++) advance();
    }
    const detail = {toy: rattle.id, actor: "main", offered};
    rattle.ownerDocument.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail}));
    assert.equal(detail.accepted, true);
    // carryToy places it at the baby's hand. The cursor's old swing must not move it away.
    rattle.setAttribute("transform", "translate(100 150)");
    for (let update = 0; update < 30; update++) advance();
    assert.equal(rattle.transform, "translate(100 150)");
    const shakes = () => sounds.filter(sound => sound === "babyz-rattle-shake").length;
    assert.equal(shakes(), 0);
    rattle.setAttribute("transform", "translate(118 168)");
    advance();
    assert.equal(shakes(), 0); // 25.46 rounds to 25.
    rattle.setAttribute("transform", "translate(136 187)");
    advance();
    assert.equal(shakes(), 1); // 26.17 rounds to 26.
    advance();
    assert.equal(shakes(), 1);
    rattle.ownerDocument.dispatchEvent(new CustomEvent("babyz-toy-baby-drop", {detail}));
    for (let update = 0; update < 100 && pending(); update++) advance();
    assert.equal(pending(), 0);
  }
});

function liveRattle() {
  const toy = rattleToy(), doc = toy.ownerDocument = new EventTarget();
  doc.getElementById = () => null;
  doc.createElementNS = () => {
    const attributes = {};
    return {attributes, getAttribute: key => attributes[key] ?? null,
            setAttribute: (key, value) => { attributes[key] = String(value); },
            removeAttribute: key => { delete attributes[key]; }};
  };
  toy.append = frame => {
    toy.frames.push(frame);
    frame.remove = () => toy.frames.splice(toy.frames.indexOf(frame), 1);
  };
  // Two balls 20 pixels apart on the depth axis. Turn them to expose the separation on each axis.
  const frame = [[0, 0, 0, 0, 0, 0], [0, 0, 20, 0, 0, 0]];
  toy.dataset.rattleModel = JSON.stringify({
    palette: Array(256).fill("#336699"), roll: -64, scales: {points: 256, balls: 256}, drawSmallBalls: false,
    frame, balls: frame.map(() => ({diameter: 4, shown: true, fill: 40, outline: -1, outlineColor: -1,
                                    fuzz: 0, texture: null})), lines: [], paintBalls: [], textures: [],
  });
  const {clock, advance} = clockWith(keptIn(new Map()), () => 0);
  bindLiveModels(doc, clock);
  bindNurseryToy(toy, clock);
  return {toy, doc, advance};
}

test("vertical hand movement swings a held Rattle in depth and keeps the grip under the pointer", () => {
  for (const cancel of [false, true]) {
    const {toy, doc, advance} = liveRattle(), poses = [];
    doc.addEventListener("babyz-rattle-frame", ({detail}) => poses.push(detail));
    toy.pointerdown({...HAND, clientX: 89, clientY: 150});
    const move = y => {
      toy.pointermove({...HAND, clientX: 89, clientY: y});
      advance();
    };
    advance();
    // Both targets truncate to 25. Moving to 12 changes it to 2, tipping the pendulum by -6.
    move(155);
    assert.deepEqual(shown(toy), [-59]);
    move(12);
    assert.equal(poses.at(-1)?.rotationYZ, -6);
    assert.deepEqual(shown(toy), [-53]);
    const [hx, hy] = poses.at(-1).frame.getAttribute("data-hold").split(",").map(Number);
    assert.equal(toy.transform, `translate(${89 - hx} ${12 - hy})`);
    if (cancel) toy.pointercancel(HAND);
    else toy.pointerup({...HAND, clientX: 89, clientY: 12});
    assert.equal(toy.frames.length, 256);
    assert.deepEqual(shown(toy), [cancel ? -64 : -53]);
    if (cancel) assert.equal(toy.transform, "translate(100 150)");
  }
});

test("the baby's wrist turns the Rattle in three dimensions until the hand takes or drops it", () => {
  for (const take of [false, true]) {
    const {toy, doc, advance} = liveRattle();
    const detail = {toy: toy.id, actor: "main"};
    doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail}));
    const align = (point, yaw, roll, rotationYZ) => {
      toy["babyz-rattle-align"]({detail: {point, yaw, roll, rotationYZ}});
      advance();
      const visible = toy.frames.filter(f => f.getAttribute("display") !== "none");
      assert.equal(visible.length, 1);
      assert.equal(toy.frames.length, 257);
      const [hx, hy] = visible[0].getAttribute("data-hold").split(",").map(Number);
      assert.equal(toy.transform, `translate(${point[0] - hx} ${point[1] - hy})`);
      return visible[0];
    };
    const first = align([90, 150], 64, 0, 0);
    assert.equal(Number(first.attributes.width) - Number(first.attributes.height), 20);
    assert.equal(align([95, 150], 64, 0, 0), first);
    const second = align([95, 150], 0, 0, 64);
    assert.equal(Number(second.attributes.height) - Number(second.attributes.width), 20);
    const last = align([95, 150], 64, -64, 0);
    assert.equal(Number(last.attributes.height) - Number(last.attributes.width), 20);
    if (take) toy.keydown({key: "Enter", preventDefault() {}});
    else doc.dispatchEvent(new CustomEvent("babyz-toy-baby-drop", {detail}));
    assert.equal(toy.frames.length, 256);
    assert.deepEqual(shown(toy), [-64]);
  }
});

test("a slow release rests the Rattle, which turns back to its resting roll on its bottom and comes back there", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(records), () => 0);
  const rattle = rattleToy({sounds});
  bindNurseryToy(rattle, clock);
  rattle.pointerdown({...HAND, clientX: 89, clientY: 150});
  advance();
  advance();
  advance();
  assert.deepEqual(shown(rattle), [-53]);
  // Let go where it was taken, it leaves the hand at the roll the swing gave it. Its next updates aim it at the
  // resting roll, and each frame it turns through keeps the bottom of the one before.
  rattle.pointerup({...HAND, clientX: 89, clientY: 150});
  const rolls = [];
  for (let update = 0; update < 4; update++) {
    advance();
    rolls.push(...shown(rattle));
  }
  // The first frame uses the old rate. GetDropped doubles it before the next frame.
  assert.deepEqual(rolls, [-56, -64, -64, -64]);
  assert.equal(pending(), 0);
  assert.equal(rattle.transform, "translate(100 155)");
  assert.deepEqual(sounds, ["babyz-rattle-pickup", "babyz-rattle-drop", "babyz-rattle-plastic"]);
  // The Rattle's initializer sets the friction 40 and draws a bounce of 45 to 55.
  assert.deepEqual(JSON.parse(records.get(KEY)), {rect: [80, 144, 120, 166], friction: 40, elasticity: 45,
                                                  adjectives: [55, 70, 90, 75]});
  const reopened = rattleToy();
  bindNurseryToy(reopened, clockWith(keptIn(records), () => assert.fail("a kept Rattle drew its bounce again")).clock);
  assert.equal(reopened.transform, "translate(100 155)");
  assert.deepEqual(shown(reopened), [-64]);
});

test("a Rattle left in the Back Yard sounds the sand between its own drop and the plastic sound", () => {
  const sounds = [], rattle = rattleToy({sounds}), home = rattle.closest(".scene");
  const yard = rattleToy().closest(".scene");
  yard.dataset.room = "Back Yard";
  yard.querySelector("[data-room-floors]").dataset.roomMaterials = "dddd,dddd,d2dd,dddd";
  yard.append = view => { view.parentElement = yard; };
  yard.addEventListener = () => {};
  // The chest moved the Rattle. Its own recordings still come from the Playroom.
  home.dispatchEvent = event => sounds.push("home-" + event.type);
  rattle.ownerSVGElement.getAttribute = () => null;
  rattle.ownerDocument.getElementById = id => ["babyz-chest", "chest-picture-rattle"].includes(id) ? {} : null;
  rattle.ownerDocument.querySelectorAll = () => [{dataset: yard.dataset, querySelector: () => yard}];
  const saved = {rect: [80, 139, 120, 161], destination: "Back Yard", friction: 40, elasticity: 45};
  bindNurseryToy(rattle, clockWith(keptIn(new Map([[KEY, JSON.stringify(saved)]])), () => 0).clock);
  assert.equal(rattle.ownerSVGElement.parentElement, yard);
  const press = {...HAND, clientX: 89, clientY: 150};
  rattle.pointerdown(press);
  rattle.pointerup(press);
  assert.deepEqual(sounds, ["home-babyz-rattle-pickup", "babyz-chest-drop", "home-babyz-rattle-drop",
                            "babyz-surface-sandy", "home-babyz-rattle-plastic"]);
});

test("a throw that turns the Rattle past upright aims it at positive 64 after the first frame", () => {
  const {clock, advance} = clockWith(keptIn(new Map()), () => 60 / 32768);
  const rattle = rattleToy();
  bindNurseryToy(rattle, clock);
  rattle.pointerdown({...HAND, clientX: 89, clientY: 150});
  for (let update = 0; update < 6; update++) advance();
  assert.deepEqual(shown(rattle), [-28]);
  // The two toss draws give a positive drift of 31. The release update sees +3, so the next
  // step moves toward +64 at 20 / 3 units per update.
  rattle.pointerup({...HAND, clientX: 139, clientY: 150});
  advance();
  assert.deepEqual(shown(rattle), [3]);
  advance();
  assert.deepEqual(shown(rattle), [10]);
});

test("a throw starts with a spin and then aims the Rattle at negative 64 while it slides", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(records), () => 0);
  const rattle = rattleToy({sounds});
  bindNurseryToy(rattle, clock);
  rattle.pointerdown({...HAND, clientX: 89, clientY: 150});
  rattle.pointerup({...HAND, clientX: 139, clientY: 150});
  // ToySprite3D::Toss lowers the friction to 3 and spins the roll by 16 to 31 units on each update, against the roll
  // when its first draw is even.
  const rolls = [];
  for (let update = 0; update < 5; update++) {
    advance();
    rolls.push(...shown(rattle));
  }
  assert.deepEqual(rolls, [-80, -73, -64, -64, -64]);
  // It slides past the right edge, reflects at the 100-pixel outer margin, slows to 30 to take friction 40, and stops.
  for (let update = 0; update < 500 && pending(); update++) advance();
  assert.equal(pending(), 0);
  assert.deepEqual(shown(rattle), [-64]);
  // The record keeps the friction it rests with.
  assert.deepEqual(JSON.parse(records.get(KEY)), {rect: [0, 139, 40, 161], friction: 40, elasticity: 45,
                                                  adjectives: [55, 70, 90, 75]});
  // A throw plays no drop. It shakes on the release move and each friction-3 slide update above 25 pixels per tick.
  assert.equal(sounds[0], "babyz-rattle-pickup");
  assert.ok(!sounds.includes("babyz-rattle-drop"));
  assert.equal(sounds.slice(1).filter(sound => sound === "babyz-rattle-shake").length, 20);
  assert.equal(sounds.length, 21);
});

test("a cancelled grab puts the Rattle back at its roll and place and keeps nothing", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pending} = clockWith(keptIn(records), () => 0);
  const rattle = rattleToy({sounds});
  bindNurseryToy(rattle, clock);
  rattle.pointerdown({...HAND, clientX: 89, clientY: 150});
  advance();
  advance();
  rattle.pointercancel({...HAND});
  assert.equal(rattle.transform, "translate(100 150)");
  assert.deepEqual(shown(rattle), [-64]);
  advance();
  assert.equal(pending(), 0);
  assert.deepEqual(shown(rattle), [-64]);
  assert.equal(records.size, 0);
  assert.deepEqual(sounds, ["babyz-rattle-pickup"]);
});

test("a new Rattle draws its bounce, and a kept bounce outside 45 to 55 is drawn again", () => {
  const records = new Map();
  // A draw of 10 gives the highest bounce.
  const {clock} = clockWith(keptIn(records), () => 40 / 32768);
  const rattle = rattleToy();
  bindNurseryToy(rattle, clock);
  rattle.pointerdown({...HAND, clientX: 89, clientY: 150});
  rattle.pointerup({...HAND, clientX: 89, clientY: 150});
  const saved = JSON.parse(records.get(KEY));
  assert.deepEqual(saved, {rect: [80, 139, 120, 161], friction: 40, elasticity: 55, adjectives: [65, 80, 100, 85]});
  records.set(KEY, JSON.stringify({...saved, elasticity: 60}));
  const redrawn = rattleToy();
  let draws = 0;
  bindNurseryToy(redrawn, clockWith(keptIn(records), () => { draws++; return 0; }).clock);
  assert.equal(draws, 1);
  redrawn.pointerdown({...HAND, clientX: 89, clientY: 150});
  redrawn.pointerup({...HAND, clientX: 89, clientY: 150});
  assert.deepEqual(JSON.parse(records.get(KEY)), {...saved, elasticity: 45});
});

// The copy of an added garment's model, like rattleToy but without a frame: the page's live drawing answers the
// garment's question for each roll with a new frame, which the garment puts in itself and takes out again. `drawn`
// keeps the rolls asked for.
function garmentToy({sounds = [], drawn = [], tilts = []} = {}) {
  const toy = rattleToy({sounds, hold: () => [0, 0]}), made = toy.frames.splice(0);
  Object.assign(toy, {
    id: "playroom-hat", dataset: {toyKind: "hat", garment: "Hat", model: "", gravity: "15", room: "Playroom"},
    append(frame) {
      if (toy.frames.includes(frame)) toy.frames.splice(toy.frames.indexOf(frame), 1);
      toy.frames.push(frame);
    },
    dispatchEvent(event) {
      if (event.type !== "babyz-garment-frame") return sounds.push(event.type);
      assert.equal(event.detail.garment, "Hat");
      drawn.push(event.detail.roll);
      tilts.push(event.detail.rotationYZ);
      const [{attributes}] = made.filter(frame => frame.attributes["data-roll"] === String(event.detail.roll));
      const own = {...attributes, display: "none"};
      event.detail.frame = {attributes: own, getAttribute: key => own[key] ?? null,
                            setAttribute: (key, value) => { own[key] = String(value); },
                            removeAttribute: key => { delete own[key]; },
                            remove() { toy.frames.splice(toy.frames.indexOf(this), 1); }};
    },
  });
  return toy;
}

test("vertical hand movement tips a hat in depth without changing its roll or center grip", () => {
  // The target starts at -25. The upward move takes it to -2, the downward one to -34
  // (signed division of -209 by 6 truncates toward zero).
  for (const [y, tilt] of [[12, 6], [209, -2]]) {
    for (const cancel of [false, true]) {
      const {clock, advance} = clockWith(keptIn(new Map()), () => 0);
      const sounds = [], tilts = [], hat = garmentToy({sounds, tilts});
      bindNurseryToy(hat, clock);
      const upright = hat.frames[0];
      hat.pointerdown({...HAND, clientX: 100, clientY: 150});
      advance();
      hat.pointermove({...HAND, clientX: 100, clientY: y});
      advance();
      assert.deepEqual(tilts, [0, tilt]);
      assert.deepEqual(shown(hat), [0]);
      assert.equal(hat.transform, `translate(100 ${y})`);
      assert.equal(hat.frames.length, 2);
      assert.equal(upright.getAttribute("display"), "none");
      assert.deepEqual(sounds, ["babyz-garment-pickup"]);
      if (cancel) hat.pointercancel(HAND);
      else hat.pointerup({...HAND, clientX: 100, clientY: y});
      assert.deepEqual(shown(hat), [0]);
      assert.deepEqual(hat.frames, [upright]);
      if (cancel) assert.equal(hat.transform, "translate(100 150)");
    }
  }
});

test("a hat hangs from its middle, swings against the Rattle's way and rests near upright", () => {
  const records = new Map(), sounds = [], drawn = [];
  const {clock, advance, pending} = clockWith(keptIn(records), () => 0);
  const hat = garmentToy({sounds, drawn});
  bindNurseryToy(hat, clock);
  assert.deepEqual([shown(hat), drawn], [[0], [0]]);
  hat.pointerdown({...HAND, clientX: 100, clientY: 150});
  advance();
  // 20 pixels to the right turn the upright hat by -5 units, where they turn the Rattle by 5, and no move shakes it.
  hat.pointermove({...HAND, clientX: 120, clientY: 150});
  advance();
  assert.deepEqual([shown(hat), hat.transform], [[-5], "translate(120 150)"]);
  hat.pointermove({...HAND, clientX: 60, clientY: 150});
  advance();
  // Of its frames the page holds the upright one, hidden, and the one shown.
  assert.deepEqual(hat.frames.map(frame => Number(frame.attributes["data-roll"])).toSorted((a, b) => a - b),
                   [0, ...shown(hat)]);
  assert.deepEqual(sounds, ["babyz-garment-pickup"]);
  // Let go gently, it turns to a roll drawn from -8 to 8, here -8, and stays there.
  hat.pointerup({...HAND, clientX: 60, clientY: 150, timeStamp: 100});
  for (let update = 0; update < 100 && pending(); update++) advance();
  assert.equal(pending(), 0);
  assert.deepEqual(shown(hat), [-8]);
  assert.deepEqual(sounds, ["babyz-garment-pickup", "babyz-clothes-drop", "babyz-garment-drop"]);
  const kept = JSON.parse(records.get("babyz:Playroom:toy:playroom-hat"));
  assert.deepEqual([kept.friction, kept.elasticity], [40, 20]);
  // The next page shows it upright where it lay.
  const reopened = garmentToy();
  bindNurseryToy(reopened, clockWith(keptIn(records), () => 0).clock);
  assert.deepEqual(shown(reopened), [0]);
});

test("a thrown hat scales its speed by mass, spins, and then rests near upright, and a cancelled grab turns it back", () => {
  const {clock, advance, pending} = clockWith(keptIn(new Map()), () => 0);
  const hat = garmentToy();
  bindNurseryToy(hat, clock);
  // Mass 15 scales dx=120 to 36 (> 30), keeping Toss drift for the first three updates.
  hat.pointerdown({...HAND, clientX: 100, clientY: 150});
  hat.pointerup({...HAND, clientX: 220, clientY: 150});
  const rolls = [];
  for (let update = 0; update < 3; update++) {
    advance();
    rolls.push(...shown(hat));
  }
  assert.deepEqual(rolls, [-16, -32, -48]);
  for (let update = 0; update < 500 && pending(); update++) advance();
  assert.equal(pending(), 0);
  assert.deepEqual(shown(hat), [-8]);
  const place = hat.transform, [left, top] = place.match(/-?\d+/g).map(Number);
  hat.pointerdown({...HAND, clientX: left, clientY: top});
  advance();
  hat.pointermove({...HAND, clientX: left - 60, clientY: top});
  advance();
  assert.notDeepEqual(shown(hat), [-8]);
  hat.pointercancel({...HAND});
  assert.deepEqual([shown(hat), hat.transform], [[-8], place]);
  assert.equal(hat.frames.length, 2);

  // A lighter throw (dx=50) scales to 15 (<= 30) on the first physics tick and immediately aims back toward rest.
  const {clock: gentleClock, advance: stepGentle} = clockWith(keptIn(new Map()), () => 0);
  const gentleHat = garmentToy();
  bindNurseryToy(gentleHat, gentleClock);
  gentleHat.pointerdown({...HAND, clientX: 100, clientY: 150});
  gentleHat.pointerup({...HAND, clientX: 150, clientY: 150});
  const gentleRolls = [];
  for (let update = 0; update < 3; update++) {
    stepGentle();
    gentleRolls.push(...shown(gentleHat));
  }
  assert.deepEqual(gentleRolls, [-16, -13, -8]);
});
