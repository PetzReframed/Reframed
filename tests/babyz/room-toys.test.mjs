// The movable toys of the rooms beside the Nursery (web/babyz/intercom.mjs, babyz/toys.md): the Playroom's Rubber Star
// Ball and Firetruck, the Family Room's Train and Plane, the Clothes Closet's Rubber Ducky and the Kitchen's Sponge
// and Rag keep their places under their room's name, the Rag scrubs the baby it overlaps in the hand, a toy put back
// in a closet and a closet's copy stay so after a reload, a
// copy of a hidden model shows while the model stays hidden, a copy starts at rest whatever frame its model shows, a
// page that holds the module once per room binds each toy once, the Kitchen's Cracker Box gives the hand a cracker
// and takes one back, and its Cookie Jar opens and shuts its lid and gives and takes its cookie only while open.
import assert from "node:assert/strict";
import test from "node:test";
import {ballScene, ballToy, clockWith, keptIn} from "./toy-fixture.mjs";
import {roomFile, roomRecord} from "./room-placements-fixture.mjs";
import {roomToyPlan} from "../../web/babyz/room-restore.mjs";
import {bindDrawOrder} from "../../web/babyz/draw-order.mjs";
import {bindBlocks, roomBlocks} from "../../web/babyz/blocks.mjs";
import {bindMovableToys, bindNurseryToy, restoreMembership, takeFromCloset, tossGarment} from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1, clientX: 178, clientY: 80};

// Each draw of 2 gives these play traits and selects friction case 2 after the bounce.
const starBall = {elasticity: 92, friction: 33, adjectives: [42, 47, 57, 17, 92, 17, 52]};

test("the Playroom's ball keeps where it was left under the Playroom's name and comes back there on a reload", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 8 / 32768);
  const ball = ballToy("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, sounds);
  bindNurseryToy(ball, clock);
  ball.pointerdown({...HAND, clientX: 216, clientY: 244});
  ball.pointerup({...HAND, clientX: 208, clientY: 250});
  advance();
  // The page is left while the ball still rolls, so the roll runs to its end first and the record keeps its rest.
  pagehide();
  // The ball is the Nursery's module: its pickup and drop, and the same roll on the same floor.
  assert.deepEqual(sounds, ["babyz-star-ball-pickup", "babyz-star-ball-drop"]);
  assert.deepEqual([...records.keys()], ["babyz:Playroom:toy:playroom-star-ball"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:playroom-star-ball")),
                   {...starBall, rect: [58, 177, 94, 213]});
  const reopened = ballToy("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"});
  bindNurseryToy(reopened, clockWith(keptIn(records), () => assert.fail("a kept ball drew its physics again")).clock);
  assert.equal(reopened.transform, "translate(58 177)");
});

// Keep the real toy and its hand and motion listeners. The Frog chest accepts the drawn
// centre in (56,68)–(80,95) and confirms a restored slot, as the chest's document listeners do.
function travellingBall(records, acceptSlot = true, hasPicture = true, largerOnly = false) {
  const time = clockWith(keptIn(records), () => 8 / 32768), doc = new EventTarget();
  const ball = ballToy("playroom-star-ball", {toyKind: "star-ball", toySize: "50", room: "Playroom"});
  const frame = ball.querySelectorAll()[0], view = ball.ownerSVGElement;
  const home = ball.closest(), family = ballScene();
  home.dataset.room = "Playroom";
  home.sounds = [];
  home.dispatchEvent = event => home.sounds.push(event.type);
  family.dataset.room = "Family Room";
  // Only the Family Room has a ledge here. Falling to the Playroom floor would miss it.
  family.querySelector("[data-room-floors]").dataset.roomLedges = "72,60,160,66";
  const toys = [], byKind = '.movable-toy [data-toy-kind="star-ball"]';
  for (const scene of [home, family]) {
    scene.addEventListener = scene.removeEventListener = () => {};
    scene.append = node => { node.parentElement = scene; };
    const find = scene.querySelector;
    scene.querySelectorAll = selector => selector === byKind ? toys.filter(toy => toy.closest(".scene") === scene) : [];
    scene.querySelector = selector => selector === byKind ? scene.querySelectorAll(selector)[0] ?? null : find(selector);
  }
  const rooms = [home, family].map(scene => ({
    dataset: {room: scene.dataset.room}, querySelector: selector => selector === ".scene" ? scene : null,
  }));
  const chest = {}, picture = {firstElementChild: hasPicture ? frame : null};
  doc.querySelectorAll = selector => selector === "section.house-room" ? rooms :
    selector === byKind || selector === ".movable-toy [role=button]" ? [...toys] : [];
  doc.getElementById = id => id === "babyz-chest" ? chest : id === "chest-picture-star-ball" ? picture :
    toys.find(toy => toy.id === id) ?? null;
  function model(toy) {
    const svg = toy.ownerSVGElement;
    toys.push(toy);
    svg.setAttribute = (name, value) => { svg[name] = value; };
    svg.getAttribute = name => svg[name] ?? null;
    svg.removeAttribute = name => { delete svg[name]; };
    svg.querySelector = () => toy;
    svg.after = other => svg.parentElement.append(other);
    svg.cloneNode = () => {
      const copy = model(ballToy(toy.id, {...toy.dataset}));
      copy.display = svg.display;
      copy.opacity = svg.opacity;
      return copy;
    };
    toy.removeAttribute = name => { delete toy[name]; };
    toy.ownerDocument = doc;
    toy.closest = selector => selector === ".scene" ? svg.parentElement : null;
    toy.dispatchEvent = event => {
      toy[event.type]?.(event);
      if (event.bubbles) doc.dispatchEvent(event);
      return !event.defaultPrevented;
    };
    return svg;
  }
  home.append(model(ball));
  if (largerOnly) {
    ball.dataset.largerOnly = "";
    view.setAttribute("display", "none");
  }
  const drops = [], restores = [];
  doc.addEventListener("babyz-chest-drop", ({detail}) => {
    const {point, hand, slot} = detail, [x, y] = point;
    drops.push([detail.toy === ball, detail.frame === frame, point, hand, slot]);
    if (x >= 56 && x < 80 && y >= 68 && y < 95) detail.slot = 0;
  });
  doc.addEventListener("babyz-chest-restore", ({detail}) => {
    restores.push([detail.toy === ball, detail.frame === frame, detail.slot, detail.accepted]);
    detail.accepted = acceptSlot;
  });
  bindNurseryToy(ball, time.clock);
  restoreMembership(doc, time.clock);
  return {...time, ball, view, home, family, drops, restores, doc};
}

test("the smaller first fill restores a moved toy in its own room, another room and the Frog", () => {
  const records = new Map(), key = "babyz:Playroom:toy:playroom-star-ball";
  const small = () => travellingBall(records, true, true, true);
  const saved = {rect: [100, 30, 136, 66], elasticity: 92, friction: 33};
  // An untouched room has no record. An invalid placement cannot bring the omitted toy into play.
  assert.equal(small().view.display, "none");
  records.set(key, JSON.stringify({...saved, rect: [10, 15, 11, 16]}));
  assert.equal(small().view.display, "none");
  records.set(key, JSON.stringify(saved));
  const local = small();
  assert.equal(local.view.display, undefined);
  assert.equal(local.view.parentElement, local.home);
  assert.equal(local.ball.transform, "translate(100 30)");
  records.set(key, JSON.stringify({...saved, destination: "Family Room"}));
  const visitor = small();
  assert.equal(visitor.view.display, undefined);
  assert.equal(visitor.view.parentElement, visitor.family);
  assert.equal(visitor.ball.transform, "translate(100 30)");
  records.set(key, JSON.stringify({...saved, chest: 0}));
  const packed = small();
  assert.deepEqual(packed.restores, [[true, true, 0, false]]);
  assert.equal(packed.ball.dataset.chestSlot, "0");
  assert.equal(packed.view.display, "none");
  // A toy put away in the closet still has its old rectangle. A closet copy gets its own record.
  const copy = "playroom-star-ball-closet-1";
  records.set(key, JSON.stringify(saved));
  records.set(key + "-closet-1", JSON.stringify({...saved, destination: "Family Room"}));
  records.set("babyz:Playroom:toys", JSON.stringify({away: ["playroom-star-ball"], copies: [copy]}));
  const away = small();
  assert.equal(away.view.display, "none");
  const separate = away.doc.getElementById(copy);
  assert.equal(separate.dataset.largerOnly, undefined);
  assert.equal(separate.ownerSVGElement.display, undefined);
  assert.equal(separate.closest(".scene"), away.family);
});

test("the Frog chest moves the same ball to another room and back, including a reload inside the chest", () => {
  const records = new Map(), key = "babyz:Playroom:toy:playroom-star-ball";
  const saved = () => JSON.parse(records.get(key));
  // The ball's centre lies inside the chest while the pointer lies outside.
  const hand = {...HAND, clientX: 178, clientY: 152};
  const first = travellingBall(records);
  first.ball.pointerdown(hand);
  first.ball.pointerup(hand);
  assert.deepEqual(first.drops, [[true, true, [68, 80], [178, 152], null]]);
  assert.equal(first.home.dataset.heldToy, undefined);
  assert.equal(first.ball.dataset.chestSlot, "0");
  assert.equal(first.view.display, "none");
  first.pagehide();
  assert.equal(saved().chest, 0);

  const second = travellingBall(records);
  assert.deepEqual(second.restores, [[true, true, 0, false]]);
  assert.equal(second.view.display, "none");
  const press = {...HAND, pointerId: 2, clientX: 228, clientY: 109};
  const take = {scene: second.family, pointer: press};
  second.ball.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: take}));
  assert.equal(take.taken, true);
  assert.equal(second.view.parentElement, second.family);
  assert.equal(second.view.display, undefined);
  assert.equal(second.ball.dataset.chestSlot, undefined);
  assert.equal(second.ball.babyzSpecialHand, true);
  assert.equal(second.family.dataset.heldToy, second.ball.id);
  assert.deepEqual(second.home.sounds, ["babyz-star-ball-pickup"]);
  assert.equal(second.home.dataset.heldToy, undefined);
  assert.equal(second.ball.transform, "translate(100 19)");
  second.ball.pointerup(press);
  second.advance();
  second.pagehide();
  assert.equal(second.family.dataset.heldToy, undefined);
  assert.deepEqual(saved(), {...starBall, rect: [100, 30, 136, 66], destination: "Family Room"});
  assert.deepEqual([...records.keys()], [key]);

  const third = travellingBall(records);
  assert.deepEqual(third.restores, []);
  assert.equal(third.view.parentElement, third.family);
  assert.equal(third.ball.transform, "translate(100 30)");
  third.ball.pointerdown(hand);
  third.ball.pointerup(hand);
  assert.equal(saved().chest, 0);
  const back = {...HAND, pointerId: 3, clientX: 216, clientY: 244};
  third.ball.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: {scene: third.home, pointer: back}}));
  third.ball.pointerup(back);
  third.pagehide();
  assert.equal(third.view.parentElement, third.home);
  assert.deepEqual(saved(), {...starBall, rect: [88, 154, 124, 190]});
  assert.deepEqual([...records.keys()], [key]);
});

test("Clean Up Toyz skips the chest and both hands, then puts a visiting ball away under its original key", () => {
  const records = new Map(), {home, family, view, ball, doc, advance, pagehide} = travellingBall(records);
  const clean = scene => {
    const detail = {scene, count: 0};
    ball.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail}));
    return detail.count;
  };
  const hand = {...HAND, clientY: 152};
  ball.pointerdown(hand);
  assert.equal(clean(home), 0);
  ball.pointerup(hand);
  assert.equal(ball.dataset.chestSlot, "0");
  assert.equal(clean(home), 0);
  const pointer = {...HAND, pointerId: 2, clientX: 228, clientY: 109};
  ball.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: {scene: family, pointer}}));
  assert.equal(view.parentElement, family);
  ball.pointerup(pointer);
  advance();
  pagehide();
  const actor = {actor: "guest", toy: ball.id};
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: actor}));
  assert.equal(ball.dataset.babyHolder, "guest");
  assert.equal(clean(family), 0);
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-drop", {detail: actor}));
  assert.equal(clean(home), 0);
  assert.equal(clean(family), 1);
  assert.equal(clean(family), 0);
  assert.equal(view.display, "none");
  advance();
  pagehide();
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toys")), {away: [ball.id], copies: []});
  assert.equal(records.has("babyz:Family Room:toys"), false);
  const next = travellingBall(records);
  assert.deepEqual(next.restores, []);
  assert.equal(next.view.display, "none");
  assert.equal(next.view.parentElement, next.home);
});

function tugUpdate(toy, actor = "main") {
  const detail = {actor};
  toy.dispatchEvent(new CustomEvent("babyz-toy-tug", {detail}));
  return detail.taken;
}

test("only ten updates tug a ball from the holding baby and reserve the hand until release", () => {
  const {ball, doc, home} = travellingBall(new Map());
  const hand = {...HAND, clientX: 60, clientY: 30}, taken = [], tips = [];
  const tip = {text: "Hold the ball", ticks: 70};
  ball.dataset.banner = JSON.stringify(tip);
  doc.addEventListener("babyz-banner", event => tips.push(event.detail));
  ball.setAttribute("transform", "translate(50 20)");
  home.dispatchEvent = event => {
    if (event.type === "babyz-toy-taken") taken.push(event.detail.actor);
  };
  home.querySelector = s => s === '[data-held="true"]' && ball.dataset.held ? ball : null;
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: {toy: ball.id, actor: "guest"}}));
  ball.pointerdown({...hand, clientX: 86}); // the right edge is outside
  assert.equal(ball.dataset.held, undefined);
  ball.pointerdown(hand);
  assert.equal(ball.dataset.held, "true");
  assert.equal(home.dataset.heldToy, undefined);
  assert.equal(ball.dataset.babyHolder, "guest");
  ball.keydown({key: "Enter", preventDefault() {}});
  ball.pointerdown({...hand, pointerId: 2});
  ball.pointerup({...hand, pointerId: 2});
  tugUpdate(ball, "main");
  for (let i = 0; i < 5; i++) tugUpdate(ball, "guest");
  // Moving away pauses the original count. The baby's grip can also move between updates.
  ball.pointermove({...hand, clientX: 100});
  tugUpdate(ball, "guest");
  ball.pointermove(hand);
  tugUpdate(ball, "guest");
  ball.setAttribute("transform", "translate(110 100)");
  for (let i = 0; i < 3; i++) tugUpdate(ball, "guest");
  assert.deepEqual(taken, []);
  assert.equal(ball.getAttribute("transform"), "translate(110 100)");
  assert.deepEqual(tips, []);
  assert.equal(tugUpdate(ball, "guest"), true);
  assert.deepEqual(tips, [tip]);
  assert.deepEqual(taken, ["guest"]);
  assert.equal(home.dataset.heldToy, ball.id);
  assert.equal(ball.dataset.held, undefined);
  assert.equal(ball.dataset.babyHolder, undefined);
  ball.pointerup(hand);
  assert.equal(home.dataset.heldToy, undefined);
});

test("a short tug, lost capture, a drop and leaving the page each free the hand without taking the toy", () => {
  const {ball, doc, home, pagehide} = travellingBall(new Map());
  const hand = {...HAND, clientX: 60, clientY: 30};
  ball.setAttribute("transform", "translate(50 20)");
  const detail = {toy: ball.id, actor: "main"};
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail}));
  for (const cancel of [ball.pointerup, ball.pointercancel, ball.lostpointercapture, pagehide]) {
    ball.pointerdown(hand);
    for (let i = 0; i < 9; i++) tugUpdate(ball);
    cancel(hand);
    tugUpdate(ball);
    assert.equal(home.dataset.heldToy, undefined);
    assert.equal(ball.dataset.held, undefined);
    assert.equal(ball.dataset.babyHolder, "main");
  }
  ball.pointerdown(hand);
  tugUpdate(ball);
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-drop", {detail}));
  assert.equal(ball.dataset.held, undefined);
  assert.equal(ball.dataset.babyHolder, undefined);
  assert.equal(home.dataset.heldToy, undefined);
  ball.pointerdown(hand);
  assert.equal(home.dataset.heldToy, ball.id);
});

function waveBall() {
  const room = travellingBall(new Map()), {ball, advance, doc} = room, waves = [];
  doc.addEventListener("babyz-event-to-all", ({detail}) => {
    if (detail.event === 4) waves.push(detail);
  });
  let x = HAND.clientX;
  ball.pointerdown(HAND);
  function move(dx) {
    x += dx;
    ball.pointermove({...HAND, type: "pointermove", clientX: x});
  }
  function step(dx) {
    move(dx);
    advance();
  }
  return {...room, move, step, waves};
}

test("a stationary ball in the hand gets a new grip on every grab", () => {
  const {ball} = travellingBall(new Map());
  ball.pointerdown(HAND);
  const first = ball.babyzGrip;
  assert.ok(first.held);
  ball.pointercancel(HAND);
  assert.equal(first.held, false);
  assert.equal(ball.babyzGrip, undefined);
  ball.pointerdown(HAND);
  const second = ball.babyzGrip;
  assert.ok(second.held);
  assert.notEqual(second, first);
  ball.pointerup(HAND);
  assert.equal(second.held, false);
});

test("waving a ball counts updates, ignores intermediate pointer events and clears on handoff", () => {
  const {ball, home, doc, step, move, waves, advance, pending} = waveBall();
  const grip = ball.babyzGrip;
  for (let i = 0; i < 40; i++) move(i % 2 ? -1 : 1);
  assert.equal(waves.length, 0);
  // Exactly ten changes. The cursor checks the preceding twenty samples before adding another.
  for (let i = 0; i < 11; i++) step(i % 2 ? -1 : 1);
  for (let i = 0; i < 9; i++) advance();
  assert.equal(waves.length, 0);
  advance();
  assert.equal(waves.length, 1);
  assert.equal(waves[0].toy, ball);
  assert.equal(waves[0].wave, grip);
  assert.ok(waves[0].fromHand && waves[0].wave.held);
  let capture = HAND.pointerId;
  ball.hasPointerCapture = id => capture === id;
  ball.releasePointerCapture = () => { capture = null; };
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: {actor: "main", toy: ball.id, offered: true}}));
  assert.equal(capture, null);
  assert.equal(home.dataset.heldToy, undefined);
  assert.equal(waves[0].wave.held, false);
  ball.pointerup(HAND);
  assert.equal(ball.dataset.babyHolder, "main");
  assert.equal(pending(), 0);
});

test("a long run contributes no change and five more updates can complete a wave", () => {
  const {ball, step, waves, advance, pending} = waveBall();
  for (let i = 0; i < 5; i++) step(1);
  for (let i = 0; i < 10; i++) step(i % 2 ? 1 : -1);
  for (let i = 0; i < 5; i++) step(1);
  // The first change follows five identical directions, leaving only nine.
  for (let i = 0; i < 5; i++) step(i % 2 ? 1 : -1);
  assert.equal(waves.length, 0);
  advance();
  assert.equal(waves.length, 1);
  ball.pointercancel(HAND);
  assert.equal(waves[0].wave.held, false);
  assert.equal(pending(), 0);
});

test("a hidden room and a cancelled drag discard unfinished waves", () => {
  for (const hidden of [false, true]) {
    const {ball, home, step, waves, advance, pending} = waveBall();
    for (let i = 0; i < 20; i++) step(i % 2 ? 1 : -1);
    if (hidden) home.closest = selector => selector === "[hidden]" ? home : null;
    else ball.pointercancel(HAND);
    advance();
    assert.deepEqual(waves, []);
    assert.equal(pending(), 0);
  }
});

test("only one baby gets the offered ball and a late drop cannot move it in another baby's hands", () => {
  const {ball, doc, home, advance} = travellingBall(new Map()), sounds = [];
  for (const type of ["babyz-star-ball-pickup", "babyz-star-ball-drop"]) {
    doc.addEventListener(type, () => sounds.push(type));
  }
  const tell = (type, actor, fields = {}) => {
    const detail = {actor, toy: ball.id, ...fields};
    doc.dispatchEvent(new CustomEvent("babyz-toy-" + type, {detail}));
    return detail.accepted;
  };
  const hand = {...HAND, clientY: 110};
  ball.pointerdown(hand);
  assert.equal(tell("baby-hold", "main"), false);
  assert.equal(tell("baby-hold", "guest", {offered: true}), true);
  assert.equal(home.dataset.heldToy, undefined);
  assert.equal(ball.dataset.babyHolder, "guest");
  assert.equal(tell("baby-hold", "main", {offered: true}), false);
  assert.equal(tell("baby-hold", "main"), false);
  assert.equal(tell("baby-drop", "main"), false);
  tell("used", "main");
  for (const type of ["swat", "nudge"]) tell(type, "main", {dx: 10, dy: -20});
  advance();
  assert.equal(ball.transform, "translate(50 20)");
  assert.deepEqual(sounds, ["babyz-star-ball-pickup"]);
  // The keyboard can still take the toy and hand it to another baby before the old holder's next update.
  const taken = [];
  home.dispatchEvent = event => {
    if (event.type === "babyz-toy-taken") taken.push([event.detail.toy === ball, event.detail.actor]);
  };
  ball.keydown({key: "Enter", preventDefault() {}});
  assert.deepEqual(taken, [[true, "guest"]]);
  assert.equal(ball.dataset.babyHolder, undefined);
  assert.equal(tell("baby-hold", "main", {offered: true}), true);
  assert.equal(tell("baby-drop", "guest"), false);
  assert.equal(ball.dataset.babyHolder, "main");
  assert.equal(tell("baby-drop", "main"), true);
  assert.equal(ball.dataset.babyHolder, undefined);
  assert.equal(tell("baby-drop", "main"), false);
  assert.equal(tell("baby-hold", "guest", {offered: true}), false);
  advance();
  assert.equal(ball.transform, "translate(50 28)");
});

test("a ball rebounding off a playmate gets a single drop sound and starts moving upwards", () => {
  const {ball, doc, advance} = travellingBall(new Map());
  const sounds = [];
  doc.addEventListener("babyz-star-ball-drop", () => sounds.push("drop"));
  const detail = {actor: "guest", toy: ball.id};
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail}));
  ball.setAttribute("transform", "translate(100 48)");
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-drop", {detail}));
  doc.dispatchEvent(new CustomEvent("babyz-toy-swat", {detail: {...detail, dx: 0, dy: -40}}));
  assert.equal(ball.dataset.babyHolder, undefined);
  advance();
  const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(ball.transform).map(Number);
  assert.equal(x, 100);
  assert.ok(y < 48);
  assert.deepEqual(sounds, ["drop"]);
});

test("a closet copy of a ball held by a baby is visible and free for the other baby", () => {
  const {ball, doc, home, view, clock} = travellingBall(new Map());
  const hold = detail => doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail}));
  hold({actor: "main", toy: ball.id});
  view.setAttribute("opacity", "0");
  const pointer = {...HAND, target: {closest: () => home}};
  assert.equal(takeFromCloset(doc, {toy: "star-ball", pointer}, clock), true);
  const copy = doc.getElementById(ball.id + "-closet-1");
  assert.equal(home.dataset.heldToy, copy.id);
  assert.equal(copy.ownerSVGElement.getAttribute("opacity"), null);
  assert.equal(home.sounds.includes("babyz-toy-taken"), false);
  hold({actor: "guest", toy: copy.id, offered: true});
  assert.equal(copy.dataset.babyHolder, "guest");
  assert.equal(ball.dataset.babyHolder, "main");
  assert.equal(view.getAttribute("opacity"), "0");
});

test("an accepted chest offer frees the saved slot before the baby drops the toy", () => {
  const records = new Map(), key = "babyz:Playroom:toy:playroom-star-ball";
  const stow = {...HAND, clientY: 152};
  const first = travellingBall(records);
  first.ball.pointerdown(stow);
  first.ball.pointerup(stow);
  assert.equal(JSON.parse(records.get(key)).chest, 0);

  const {ball, family, home, doc, clock, pagehide} = travellingBall(records);
  const pointer = {...HAND, pointerId: 2, clientX: 228, clientY: 109};
  ball.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: {scene: family, pointer}}));
  const offer = {actor: "guest", toy: ball.id, offered: true};
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: offer}));
  assert.equal(offer.accepted, true);
  assert.equal(family.dataset.heldToy, undefined);
  assert.equal(ball.dataset.babyHolder, "guest");
  assert.equal(ball.transform, "translate(100 19)");
  // A quick backup has no held pose. The 36-pixel ball fits at the destination's 130-pixel floor.
  const saved = JSON.parse(records.get(key));
  assert.deepEqual(saved, {...starBall, rect: [100, 94, 136, 130], destination: "Family Room"});
  const quick = travellingBall(new Map(records));
  assert.deepEqual(quick.restores, []);
  assert.equal(quick.view.parentElement, quick.family);
  assert.equal(quick.ball.transform, "translate(100 94)");

  // A second toy can occupy the old place during the very same hold.
  const hand = {...stow, pointerId: 3, target: {closest: () => home}};
  assert.equal(takeFromCloset(doc, {toy: "star-ball", pointer: hand}, clock), true);
  const copy = doc.getElementById(ball.id + "-closet-1");
  copy.pointerup(hand);
  assert.equal(copy.dataset.chestSlot, "0");
  pagehide();
  const next = travellingBall(records);
  assert.equal(next.view.parentElement, next.family);
  assert.equal(next.ball.dataset.chestSlot, undefined);
  assert.equal(next.doc.getElementById(copy.id).dataset.chestSlot, "0");
  assert.equal(next.restores.length, 1);
});

test("a toy offered at the edge of its own room reloads fully on screen even with a low floor", () => {
  const records = new Map(), key = "babyz:Playroom:toy:playroom-star-ball";
  const {ball, doc, home} = travellingBall(records);
  const hand = {...HAND, clientY: 152};
  ball.pointerdown(hand);
  ball.pointerup(hand);
  // The cursor is inside the room, but the grab offset puts the ball beyond the left edge.
  const pointer = {...HAND, pointerId: 2, clientX: 110, clientY: 120};
  ball.dataset.floorOffset = "200";
  ball.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: {scene: home, pointer}}));
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: {toy: ball.id, actor: "main", offered: true}}));
  // The original floor calculation leaves four pixels at the bottom of the 240-pixel room.
  assert.deepEqual(JSON.parse(records.get(key)), {...starBall, rect: [0, 200, 36, 236]});
  const next = travellingBall(records);
  assert.equal(next.view.parentElement, next.home);
  assert.equal(next.ball.transform, "translate(0 200)");
  assert.deepEqual(next.restores, []);
});

test("a busy hand cannot take the ball from the chest and cancelling a pickup restores its slot", () => {
  const key = "babyz:Playroom:toy:playroom-star-ball", records = new Map();
  const {ball, view, home, family, restores, pagehide, doc} = travellingBall(records);
  const hand = {...HAND, clientY: 152};
  ball.pointerdown(hand);
  ball.pointerup(hand);
  assert.equal(ball.dataset.chestSlot, "0");

  family.dataset.heldToy = "family-room-train";
  const busy = {scene: family, pointer: HAND, taken: false};
  ball.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: busy}));
  assert.equal(busy.taken, false);
  assert.equal(family.dataset.heldToy, "family-room-train");
  assert.equal(view.parentElement, home);
  assert.equal(view.display, "none");
  assert.equal(ball.dataset.chestSlot, "0");
  assert.deepEqual(restores, []);

  delete family.dataset.heldToy;
  const take = {scene: family, pointer: HAND, taken: false};
  ball.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: take}));
  assert.equal(take.taken, true);
  assert.equal(family.dataset.heldToy, ball.id);
  const refused = {actor: "guest", toy: ball.id};
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: refused}));
  assert.equal(refused.accepted, false);
  assert.equal(JSON.parse(records.get(key)).chest, 0);
  ball.pointercancel(HAND);
  ball.lostpointercapture(HAND);
  assert.equal(family.dataset.heldToy, undefined);
  assert.equal(view.display, "none");
  assert.equal(ball.dataset.chestSlot, "0");
  assert.deepEqual(restores, [[true, true, 0, false]]);
  pagehide();
  assert.deepEqual([...records.keys()], [key]);
  assert.equal(JSON.parse(records.get(key)).chest, 0);
});

for (const moved of [false, true]) {
  const where = moved ? "in the Family Room" : "inside the Frog chest";
  test(`the Playroom shelf still gives a second ball when the original is ${where}`, () => {
    const records = new Map();
    const {ball, doc, home, family, clock, advance, pagehide} = travellingBall(records);
    const hand = {...HAND, clientY: 152};
    ball.pointerdown(hand);
    ball.pointerup(hand);
    assert.equal(ball.dataset.chestSlot, "0");
    if (moved) {
      const press = {...HAND, pointerId: 2, clientX: 228, clientY: 109};
      ball.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: {scene: family, pointer: press}}));
      ball.pointerup(press);
      advance();
      assert.equal(ball.closest(".scene"), family);
    }

    const pointer = {...HAND, pointerId: 3, clientX: 216, clientY: 244, target: {closest: () => home}};
    assert.equal(takeFromCloset(doc, {toy: "star-ball", pointer}, clock), true);
    const id = "playroom-star-ball-closet-1", copy = doc.getElementById(id);
    assert.equal(home.dataset.heldToy, id);
    assert.equal(family.dataset.heldToy, undefined);
    assert.equal(copy.closest(".scene"), home);
    assert.equal(copy.dataset.chestSlot, undefined);
    assert.equal(copy.ownerSVGElement.display, undefined);
    copy.pointerup(pointer);
    advance();
    pagehide();
    assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toys")), {away: [], copies: [id]});
    const kept = JSON.parse(records.get("babyz:Playroom:toy:" + id));
    assert.deepEqual(kept.rect, [88, 154, 124, 190]);
    assert.equal(kept.chest, undefined);
    assert.equal(kept.destination, undefined);

    const next = travellingBall(records);
    const restored = next.doc.getElementById(id);
    assert.equal(restored.closest(".scene"), next.home);
    assert.equal(restored.transform, "translate(88 154)");
    assert.equal(restored.dataset.chestSlot, undefined);
    assert.equal(restored.ownerSVGElement.display, undefined);
    assert.equal(next.view.parentElement, moved ? next.family : next.home);
    assert.equal(next.ball.dataset.chestSlot, moved ? undefined : "0");
    assert.equal(next.view.display, moved ? undefined : "none");
  });
}

test("the Star Ball leaves a smaller chest at its old picture centre, clipped to the new room", () => {
  const key = "babyz:Playroom:toy:playroom-star-ball";
  for (const [point, rect] of [[[116, 50], [98, 32, 134, 68]], [[5, 7], [0, 0, 36, 36]],
                               [[251, 237], [220, 204, 256, 240]]]) {
    const saved = {rect: [100, 30, 136, 66], elasticity: 92, friction: 33, chest: 5};
    const records = new Map([[key, JSON.stringify(saved)]]);
    const {ball, view, family} = travellingBall(records);
    ball.dispatchEvent(new CustomEvent("babyz-chest-transfer", {detail: {scene: family, slot: null, point}}));
    assert.equal(view.parentElement, family);
    assert.equal(ball.transform, `translate(${rect[0]} ${rect[1]})`);
    assert.equal(ball.dataset.chestSlot, undefined);
    assert.equal(view.display, undefined);
    // Even before the first fall update, reloading must not reclaim a slot in the replacement chest.
    assert.deepEqual(JSON.parse(records.get(key)), {...starBall, rect, destination: "Family Room"});
    const next = travellingBall(records);
    assert.deepEqual(next.restores, []);
    assert.equal(next.view.parentElement, next.family);
    assert.equal(next.ball.transform, ball.transform);
  }
});

test("a toy without an AwayA picture keeps the closed chest release when the case shrinks", () => {
  const key = "babyz:Playroom:toy:playroom-star-ball";
  function transfer(point) {
    const saved = {rect: [100, 30, 136, 66], elasticity: 92, friction: 33, chest: 5};
    const records = new Map([[key, JSON.stringify(saved)]]);
    const {ball, family} = travellingBall(records, true, false);
    ball.dispatchEvent(new CustomEvent("babyz-chest-transfer", {detail: {scene: family, slot: null, point}}));
    return JSON.parse(records.get(key));
  }
  const closed = transfer();
  assert.equal(closed.chest, undefined);
  assert.equal(closed.destination, "Family Room");
  assert.deepEqual(transfer([116, 50]), closed);
});

test("switching chests reassigns stored toys and releases excess toys into the active room", () => {
  const records = new Map(), key = "babyz:Playroom:toy:playroom-star-ball";
  const hand = {...HAND, clientX: 178, clientY: 152};
  const first = travellingBall(records);
  first.ball.pointerdown(hand);
  first.ball.pointerup(hand);
  const moved = travellingBall(records);
  moved.ball.dispatchEvent(new CustomEvent("babyz-chest-transfer", {detail: {scene: moved.family, slot: 3}}));
  assert.equal(moved.ball.dataset.chestSlot, "3");
  assert.equal(JSON.parse(records.get(key)).chest, 3);
  const smaller = travellingBall(records);
  smaller.ball.dispatchEvent(new CustomEvent("babyz-chest-transfer", {detail: {scene: smaller.family, slot: null}}));
  assert.equal(smaller.ball.dataset.chestSlot, undefined);
  assert.equal(smaller.view.display, undefined);
  assert.equal(smaller.view.parentElement, smaller.family);
  smaller.pagehide();
  assert.equal(JSON.parse(records.get(key)).destination, "Family Room");
  assert.equal(JSON.parse(records.get(key)).chest, undefined);
  const next = travellingBall(records);
  assert.equal(next.view.parentElement, next.family);
  assert.equal(next.ball.transform, smaller.ball.transform);
  assert.deepEqual(next.restores, []);
});

test("a toy refused by the ready chest stays out on reload even if its old slot is free", () => {
  const key = "babyz:Playroom:toy:playroom-star-ball";
  const free = {rect: [100, 30, 136, 66], elasticity: 92, friction: 33};
  const records = new Map([[key, JSON.stringify({...free, chest: 5})]]);
  const {ball, view, doc} = travellingBall(records, false);
  // A toy can register before the chest binds its listeners. Only a final refusal can vacate its slot.
  assert.equal(JSON.parse(records.get(key)).chest, 5);
  assert.equal(view.display, "none");
  doc.getElementById("babyz-chest").dataset = {ready: ""};
  ball.dispatchEvent(new Event("babyz-chest-sync"));
  assert.equal(ball.dataset.chestSlot, undefined);
  assert.equal(view.display, undefined);
  assert.deepEqual(JSON.parse(records.get(key)), free);
  const next = travellingBall(records);
  assert.deepEqual(next.restores, []);
  assert.equal(next.view.display, undefined);
  assert.equal(next.ball.transform, ball.transform);
});

test("a rejected chest claim leaves a different slot saved in another tab alone", () => {
  const key = "babyz:Playroom:toy:playroom-star-ball";
  const free = {rect: [100, 30, 136, 66], elasticity: 92, friction: 33};
  const records = new Map([[key, JSON.stringify({...free, chest: 5})]]);
  const {ball, doc} = travellingBall(records, false);
  records.set(key, JSON.stringify({...free, chest: 1}));
  doc.getElementById("babyz-chest").dataset = {ready: ""};
  ball.dispatchEvent(new Event("babyz-chest-sync"));
  assert.equal(JSON.parse(records.get(key)).chest, 1);
});

test("an unknown chest destination keeps the ball in its prepared room", () => {
  const records = new Map([["babyz:Playroom:toy:playroom-star-ball",
    JSON.stringify({rect: [100, 30, 136, 66], elasticity: 92, friction: 33, destination: "Missing room"})]]);
  const {home, view, ball, restores} = travellingBall(records);
  assert.equal(view.parentElement, home);
  assert.equal(view.display, undefined);
  assert.equal(ball.dataset.chestSlot, undefined);
  assert.deepEqual(restores, []);
});

test("a hand pickup reports its toy and a release at exactly 30 pixels per update is a throw", () => {
  for (const [dx, dy, release] of [[18, 23, 3], [18, 24, 5], [30, 0, 5]]) {
    const events = [], sounds = [];
    const toy = ballToy("playroom-firetruck", {toyKind: "firetruck", room: "Playroom"}, sounds);
    const scene = toy.closest();
    toy.ownerDocument.dispatchEvent = ({type, detail}) => {
      if (type !== "babyz-event-to-all") return;
      assert.equal(detail.toy, toy);
      assert.equal(detail.fromHand, true);
      events.push([detail.event, scene.dataset.heldToy, sounds.at(-1)]);
    };
    bindNurseryToy(toy, clockWith(keptIn(new Map()), () => 0).clock);
    const hand = {...HAND, clientX: 180, clientY: 200};
    toy.pointerdown(hand);
    toy.pointerup({...hand, clientX: hand.clientX + dx, clientY: hand.clientY + dy});
    assert.deepEqual(events, [[2, toy.id, "babyz-firetruck-pickup"],
                              [release, undefined, release === 3 ? "babyz-firetruck-drop" : "babyz-firetruck-pickup"]]);
    // Cancelling restores the old position. Taking a copy from a shelf skips the room pickup.
    toy.pointerdown(hand);
    toy.pointercancel(hand);
    toy["babyz-closet-grab"]({detail: hand});
    toy.pointerup(hand);
    assert.deepEqual(events.map(([event]) => event), [2, release, 2, 3]);
    const key = {key: "Enter", preventDefault() {}};
    toy.keydown(key);
    toy.keydown(key);
    assert.deepEqual(events.slice(-2).map(([event]) => event), [2, 3]);
  }
});

test("a Train sounds the ground once on release, a Cracker Box again at each impact and a throw skips the drop", () => {
  for (const kind of ["train", "cracker-box"]) for (const dx of [0, 30]) {
    const sounds = [], {clock, advance} = clockWith(keptIn(new Map()), () => 0);
    const toy = ballToy(kind, {toyKind: kind}, sounds);
    toy.transform = "translate(100 20)";
    const scene = toy.closest();
    scene.addEventListener = () => {};
    scene.querySelector("[data-room-floors]").dataset.roomMaterials = "cccc,cccc,cccc,cccc";
    bindNurseryToy(toy, clock);
    const press = {...HAND, clientX: 400, clientY: 320};
    toy.pointerdown(press);
    toy.pointerup({...press, clientX: press.clientX + dx});
    assert.deepEqual(sounds, ["babyz-" + kind + "-pickup",
                             ...dx ? [] : ["babyz-surface-wet", "babyz-" + kind + "-drop"]]);
    sounds.length = 0;
    for (let update = 0; update < 20; update++) advance();
    const contact = "babyz-" + kind + "-contact";
    const impacts = sounds.filter(sound => sound === contact);
    assert.ok(impacts.length);
    assert.deepEqual(sounds, kind === "train" ? impacts : impacts.flatMap(hit => ["babyz-surface-wet", hit]));
  }
});

test("the Firetruck, Rubber Ducky and Sponge handle a slow drop without adding the sound of the sand", () => {
  for (const kind of ["firetruck", "ducky", "sponge"]) {
    const sounds = [], {clock} = clockWith(keptIn(new Map()), () => 0);
    const toy = ballToy(kind, {toyKind: kind}, sounds);
    toy.closest().querySelector("[data-room-floors]").dataset.roomMaterials = "2222,2222,2222,2222";
    bindNurseryToy(toy, clock);
    toy.pointerdown(HAND);
    toy.pointerup(HAND);
    assert.deepEqual(sounds, ["babyz-" + kind + "-pickup", "babyz-" + kind + "-drop"]);
  }
});

test("a new toy fills in its per-copy attributes and a saved room import keeps the entire original set", () => {
  const values = Array(39).fill(-1);
  values[2] = 2;
  values[6] = 6;
  values[7] = 9;
  const toy = ballToy("playroom-duo-ball-closet-1", {toyKind: "duo-ball", room: "Playroom", toyAdjectives: values.join()});
  const words = [12, 4, 8, 12, 16, 20, 8, 24, 28, 8];
  bindNurseryToy(toy, clockWith(keptIn(new Map()), () => words.shift() / 32768).clock);
  // Size, mass, adjective 11, chew, soft, 25, bounce, 27 and 36, then the friction lottery.
  for (const [index, value] of [[8, 38], [9, 36], [11, 47], [19, 58], [23, 19], [25, 95], [27, 21], [36, 57]]) {
    values[index] = value;
  }
  values[10] = 33;
  values[26] = 92;
  assert.equal(toy.dataset.toyAdjectives, values.join());
  assert.deepEqual(words, []);

  values[10] = 24;
  values[19] = 58;
  values[26] = 77;
  const imported = ballToy("playroom-duo-ball-4", {toyKind: "duo-ball", room: "Playroom", toyAdjectives: values.join(),
    placement: "12,26,48,62,24,77", friction: "24", elasticity: "77", toySize: "38"});
  bindNurseryToy(imported, clockWith(keptIn(new Map()), () => assert.fail("an imported ball drew new values")).clock);
  assert.equal(imported.dataset.toyAdjectives, values.join());
});

test("the Playroom's Firetruck hangs from the ball's anchor and keeps the friction and bounce its module draws", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0);
  const truck = ballToy("playroom-firetruck", {toyKind: "firetruck", room: "Playroom"}, sounds);
  bindNurseryToy(truck, clock);
  truck.pointerdown({...HAND, clientX: 216, clientY: 244});
  // ToySprite's hold anchor, (128, 90), which the Intercom's (300, 300) replaces.
  assert.equal(truck.transform, "translate(88 154)");
  truck.pointerup({...HAND, clientX: 216, clientY: 244});
  advance();
  pagehide();
  assert.deepEqual(sounds, ["babyz-firetruck-pickup", "babyz-firetruck-drop"]);
  // Sprite_Truk_F1::InitToyExtraCode draws friction 28 to 32 and elasticity 15 to 25, the lowest with this draw.
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:playroom-firetruck")),
                   {rect: [88, 154, 124, 190], friction: 28, elasticity: 15, adjectives: [35, 90, 15, 35]});
  const reopened = ballToy("playroom-firetruck", {toyKind: "firetruck", room: "Playroom"});
  bindNurseryToy(reopened, clockWith(keptIn(records), () => assert.fail("a kept truck drew its physics again")).clock);
  assert.equal(reopened.transform, "translate(88 154)");
});

test("the Intercom and Block Bucket keep their own play traits across reloads", () => {
  for (const [room, kind] of [["Nursery", "intercom"], ["Playroom", "block-bucket"]]) {
    const records = new Map(), key = `babyz:${room}:toy:${kind}`;
    function open(draws) {
      const {clock, advance, pagehide} = clockWith(keptIn(records), () => {
        assert.ok(draws.length, "redrew a saved toy trait");
        return draws.shift() / 8192;
      });
      const toy = ballToy(kind, {toyKind: kind, room, toyAdjectives: Array(39).fill(-1).join()});
      toy.closest().addEventListener = () => {};
      toy.transform = "translate(0 0)";
      bindNurseryToy(toy, clock);
      assert.deepEqual(draws, []);
      const fields = toy.dataset.toyAdjectives.split(",").map(Number);
      return {toy, traits: [9, 10, 19, 23, 24, 26].map(i => fields[i]), advance, pagehide};
    }
    const {toy, traits, advance, pagehide} = open([10, 9, 8, 7, 6, 5]);
    assert.deepEqual(traits, [70, 64, 58, 22, 26, 55]);
    toy.pointerdown({...HAND, clientX: 400, clientY: 400});
    toy.pointerup({...HAND, clientX: 400, clientY: 400});
    advance();
    pagehide();
    assert.deepEqual(open([]).traits, traits);
    // Earlier records saved only friction and bounce. Draw just the four missing values.
    records.set(key, JSON.stringify({rect: [40, 90, 76, 126], friction: 62, elasticity: 54}));
    assert.deepEqual(open([1, 2, 3, 4]).traits, [61, 62, 52, 18, 24, 54]);
  }
});

test("a restored room's original 39 fields supply the right ratings, then save in compact order", () => {
  const adjectives = Array(39).fill(-1);
  const fields = [9, 10, 19, 23, 24, 26], expected = [68, 62, 53, 22, 24, 55];
  fields.forEach((index, i) => { adjectives[index] = expected[i]; });
  const id = "family-room-train", key = "babyz:Family Room:toy:" + id;
  const records = new Map([[key, JSON.stringify({rect: [100, 100, 136, 136], friction: 62, elasticity: 55, adjectives})]]);
  const {clock, pagehide} = clockWith(keptIn(records), () => assert.fail("redrew a restored rating"));
  const train = ballToy(id, {toyKind: "train", room: "Family Room", toyAdjectives: Array(39).fill(-1).join()});
  bindNurseryToy(train, clock);
  assert.deepEqual(fields.map(i => Number(train.dataset.toyAdjectives.split(",")[i])), expected);
  train.pointerdown({...HAND, clientX: 112, clientY: 112});
  train.pointerup({...HAND, clientX: 96, clientY: 102});
  pagehide();
  assert.deepEqual(JSON.parse(records.get(key)).adjectives, [68, 53, 22, 24]);
});

test("the Family Room's Train and Plane hang from their own (300, 300) and keep the friction and bounce they draw", () => {
  for (const kind of ["train", "plane"]) {
    const records = new Map(), sounds = [];
    const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0);
    const attributes = {toyKind: kind, room: "Family Room", toyAdjectives: Array(39).fill(-1).join()};
    const toy = ballToy("family-room-" + kind, {...attributes}, sounds);
    bindNurseryToy(toy, clock);
    const fields = toy.dataset.toyAdjectives.split(",").map(Number);
    assert.deepEqual([9, 10, 19, 23, 24, 26].map(i => fields[i]), [60, 60, 50, 15, 20, 50]);
    toy.pointerdown({...HAND, clientX: 400, clientY: 400});
    // Their GetHoldMagic answers (300, 300), as the Drum's does, where the Firetruck keeps ToySprite's (128, 90).
    assert.equal(toy.transform, "translate(100 100)");
    toy.pointerup({...HAND, clientX: 400, clientY: 400});
    advance();
    pagehide();
    // Without a foley of their own the page plays flavor 8's pickup and slow drop for these events.
    assert.deepEqual(sounds, [`babyz-${kind}-pickup`, `babyz-${kind}-drop`]);
    // InitToyExtraCode draws friction 60 to 64 and bounce 50 to 60, the lowest with this draw.
    assert.deepEqual(JSON.parse(records.get(`babyz:Family Room:toy:family-room-${kind}`)),
                     {rect: [100, 100, 136, 136], friction: 60, elasticity: 50, adjectives: [60, 50, 15, 20]});
    const restored = ballToy(toy.id, attributes);
    bindNurseryToy(restored, clockWith(keptIn(records), () => assert.fail("redrew the saved toy")).clock);
    assert.equal(restored.dataset.toyAdjectives, toy.dataset.toyAdjectives);
  }
});

test("a potted plant hangs from (300, 300), sounds on pickup and keeps its own position and physics", () => {
  for (const [room, kind] of [["Family Room", "tall-green-plant"], ["Kitchen", "yellow-flowers-plant"]]) {
    const records = new Map(), sounds = [];
    const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0);
    const id = room.toLowerCase().replace(" ", "-") + "-" + kind;
    const toy = ballToy(id, {toyKind: kind, room}, sounds);
    bindNurseryToy(toy, clock);
    toy.pointerdown({...HAND, clientX: 400, clientY: 400});
    assert.equal(toy.transform, "translate(100 100)");
    toy.pointerup({...HAND, clientX: 400, clientY: 400});
    advance();
    pagehide();
    assert.deepEqual(sounds, [`babyz-${kind}-pickup`, `babyz-${kind}-drop`]);
    assert.deepEqual(JSON.parse(records.get(`babyz:${room}:toy:${id}`)),
                     {rect: [100, 100, 136, 136], friction: 70, elasticity: 5});
    const restored = ballToy(id, {toyKind: kind, room});
    bindNurseryToy(restored, clock);
    assert.equal(restored.transform, "translate(100 100)");
  }
});

// Watch a saved ball through the room's own sort, including updates with no change in drawing order.
function restingBall(top, {ledge, ...dataset} = {}) {
  const key = "babyz:Playroom:toy:playroom-star-ball";
  const records = new Map([[key, JSON.stringify({rect: [100, top, 136, top + 36], elasticity: 92, friction: 33})]]);
  const ticks = clockWith(keptIn(records), () => 0);
  const toy = ballToy("playroom-star-ball", {toyKind: "star-ball", room: "Playroom", ...dataset});
  const view = toy.ownerSVGElement, scene = toy.closest();
  if (ledge) scene.querySelector("[data-room-floors]").dataset.roomLedges = ledge;
  bindNurseryToy(toy, ticks.clock);
  const baby = {style: {}, matches: selector => selector === ".entry-centers"};
  const figure = {rect: [0, 10, 50, 90], offset: 0};
  const frame = toy.querySelectorAll()[0];
  toy.querySelector = () => frame;
  Object.assign(view, {firstElementChild: toy, style: {}, getAttribute: () => null,
                       matches: selector => selector.includes(".movable-toy")});
  scene.closest = () => scene.hidden ? scene : null;
  scene.querySelectorAll = () => [baby, view];
  scene.dispatchEvent = event => {
    if (event.type === "babyz-draw-order") event.detail.babies = new Map([[baby, figure]]);
  };
  let draw;
  bindDrawOrder({querySelectorAll: () => [scene]}, {setInterval(update) { draw = update; }});
  return {...ticks, draw, scene, figure, toy, saved: () => JSON.parse(records.get(key)).rect};
}

test("a resting ball falls in front when the baby moves behind it without a re-sort", () => {
  const ball = restingBall(100);
  ball.draw();
  assert.equal(ball.pending(), 0);
  ball.figure.rect = [90, 70, 150, 145];
  ball.draw();
  assert.equal(ball.pending(), 0, "the baby reaches only nine pixels below the ball");
  ball.figure.rect[3]++;
  ball.draw();
  assert.equal(ball.pending(), 1);
  ball.draw();
  assert.equal(ball.pending(), 1, "the next draw leaves the ongoing fall alone");
  for (let i = 0; i < 30 && ball.pending(); i++) ball.advance();
  assert.equal(ball.pending(), 0);
  assert.ok(ball.saved()[1] > 100);
  ball.draw();
  assert.equal(ball.pending(), 0);
});

test("a resting toy stays on the floor line and a high chair can bring it forward below that line", () => {
  const onFloor = restingBall(94);
  onFloor.scene.dataset.chairRect = "90,70,150,190";
  onFloor.draw();
  assert.equal(onFloor.pending(), 0, "the bottom is exactly on the highest floor column");
  const besideChair = restingBall(95);
  besideChair.scene.dataset.chairRect = "90,70,150,190";
  besideChair.draw();
  assert.equal(besideChair.pending(), 1);
  besideChair.pagehide();
  assert.ok(besideChair.saved()[1] > 95);
});

test("only an unsupported, free ball falls again after two matching draws", () => {
  const ball = restingBall(30);
  assert.equal(ball.pending(), 0);
  ball.scene.hidden = true;
  ball.draw();
  assert.equal(ball.pending(), 0);
  ball.scene.hidden = false;
  ball.draw();
  assert.equal(ball.pending(), 0, "the first draw back has no earlier rectangle to compare");
  ball.draw();
  assert.equal(ball.pending(), 1);
  ball.pagehide();
  assert.ok(ball.saved()[3] >= 130);
  for (const options of [{ledge: "72,60,160,66"}, {gravity: "0"}, {friction: "0", elasticity: "20"},
                         {chestSlot: "1"}, {chairSlot: "0"},
                         {cabinetSlot: "0"}, {babyHolder: "1"}, {blockStructure: "host"}]) {
    const kept = restingBall(30, options);
    kept.draw();
    kept.draw();
    assert.equal(kept.pending(), 0, JSON.stringify(options));
  }
});

test("a Yellow Flowers Plant set down above the counter stays on it with the saved friction and bounce", () => {
  const records = new Map();
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0);
  const plant = ballToy("kitchen-yellow-flowers-plant-7",
    {toyKind: "yellow-flowers-plant", room: "Kitchen", placement: "3,4,39,40,73,12", friction: "73", elasticity: "12"});
  plant.closest().querySelector("[data-room-floors]").dataset.roomLedges = "72,60,160,66";
  bindNurseryToy(plant, clock);
  plant.pointerdown({...HAND, clientX: 400, clientY: 319});
  plant.pointerup({...HAND, clientX: 400, clientY: 319});
  advance();
  pagehide();
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:toy:kitchen-yellow-flowers-plant-7:3,4,39,40,73,12")),
                   {rect: [100, 30, 136, 66], friction: 73, elasticity: 12});
});

test("the Clothes Closet's Rubber Ducky hangs from (300, 300) and keeps the friction and bounce it draws", () => {
  const records = new Map(), sounds = [];
  // (rand() >> 2) gives 8183: 3 of 5 and 10 of 11, the Ducky's highest bounce.
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0.999);
  const ducky = ballToy("clothes-closet-ducky", {toyKind: "ducky", room: "Clothes Closet"}, sounds);
  bindNurseryToy(ducky, clock);
  ducky.pointerdown({...HAND, clientX: 400, clientY: 400});
  // Its own GetHoldMagic answers (300, 300) (babyz/toys.md#the-rubber-ducky).
  assert.equal(ducky.transform, "translate(100 100)");
  ducky.pointerup({...HAND, clientX: 400, clientY: 400});
  advance();
  pagehide();
  // The page answers each of these events with one of the Ducky's five squeaks.
  assert.deepEqual(sounds, ["babyz-ducky-pickup", "babyz-ducky-drop"]);
  // InitToyExtraCode draws friction 28 to 32 and bounce 15 to 25, as the Firetruck's does.
  assert.deepEqual(JSON.parse(records.get("babyz:Clothes Closet:toy:clothes-closet-ducky")),
                   {rect: [100, 100, 136, 136], friction: 31, elasticity: 25, adjectives: [45, 75, 100, 25, 45]});
  const reopened = ballToy("clothes-closet-ducky", {toyKind: "ducky", room: "Clothes Closet"});
  bindNurseryToy(reopened, clockWith(keptIn(records), () => assert.fail("a kept Ducky drew its physics again")).clock);
  assert.equal(reopened.transform, "translate(100 100)");
});

// The tub's two places are (105,80) and (213,80). Give the Ducky its actual odd width and its
// different grabbed and resting origins, so the draw point and the pointer cannot be confused.
function bathRoom(records = new Map(), random = () => 0) {
  const toys = [], time = clockWith(keptIn(records), random);
  const scene = ballToy("fixture", {}).closest();
  scene.dataset.bathtubRect = "40,50,278,160";
  scene.dataset.bathtub = "159,115";
  scene.closest = () => scene.hidden ? scene : null;
  const query = scene.querySelector;
  scene.querySelector = selector => toys.find(t => t.dataset.tubSlot !== undefined &&
    selector === `[data-tub-slot="${t.dataset.tubSlot}"]`) ?? query(selector);
  function add(id, toyKind = "ducky", toySize = "35", sounds) {
    const toy = ballToy(id, {toyKind, toySize, room: "Clothes Closet"}, sounds);
    toy.closest = () => scene;
    toy.ownerSVGElement.viewBox.baseVal.width = 320;
    toy.querySelectorAll = selector => [{
      getAttribute: key => ({x: 269, y: selector.includes("Resting") ? 293 : 284, width: 45, height: 44})[key],
      setAttribute() {}, removeAttribute() {},
    }];
    toys.push(toy);
    bindNurseryToy(toy, time.clock);
    return toy;
  }
  function drop(toy, x, y, speed = 0) {
    const hand = {...HAND, clientX: x + 9, clientY: y - 6};
    toy.pointerdown({...hand, clientX: hand.clientX - speed});
    toy.pointerup(hand);
  }
  function addTub(width = 320) {
    // The prepared fixture lies in a nursery-prop SVG, outside the room's movable-toy list.
    const doc = Object.assign(new EventTarget(), {
      documentElement: {dataset: {}}, querySelectorAll: () => [],
      getElementById: id => id === "bathtub" ? tub : null,
    });
    const water = {setAttribute(name, value) { this[name] = value; }}, slosh = [];
    const tub = ballToy("bathtub", {room: "Clothes Closet", unsaved: "", toySize: "100"});
    Object.assign(tub, {closest: () => scene, ownerDocument: doc, transform: "translate(-140 -195)"});
    tub.ownerSVGElement.viewBox.baseVal.width = width;
    tub.ownerSVGElement.getAttribute = () => null;
    tub.querySelectorAll = selector => selector === '[data-toy-frame="Back"]' ? [{
      getAttribute: key => ({x: 180, y: 245, width: 238, height: 110})[key], setAttribute() {}, removeAttribute() {},
    }] : [];
    const find = scene.querySelector;
    scene.querySelector = selector => selector === "#bathtub-water" ? water :
      selector === '[data-container="bathtub"]' ? scene.occupant : find(selector);
    scene.querySelectorAll = selector => selector === "[data-tub-slot]" ?
      toys.filter(toy => toy.dataset.tubSlot !== undefined) : [];
    scene.dispatchEvent = event => {
      if (event.type === "babyz-tub-slosh") slosh.push(tub["aria-pressed"]);
      if (event.type === "babyz-tub-move") water.place = event.detail;
    };
    bindMovableToys(doc, time.clock);
    bindMovableToys(doc, time.clock);
    assert.equal(tub.listeners.pointerdown, 1);
    return {tub, water, slosh};
  }
  return {...time, add, addTub, drop, scene};
}

test("the car finds the bathtub's current back frame before and after a drag", () => {
  const bath = bathRoom(), {scene} = bath, query = scene.querySelector;
  const events = new EventTarget(), car = {};
  scene.addEventListener = events.addEventListener.bind(events);
  scene.querySelector = selector => selector === '.movable-toy [data-toy-kind="toy-car"]' ? car : query(selector);
  const {tub} = bath.addTub();
  function bump(left) {
    const hits = [];
    const detail = {toy: car, rect: [left, 110, left + 40, 130], hits};
    events.dispatchEvent(new CustomEvent("babyz-toy-bump", {detail}));
    return hits.map(hit => [hit.toy.id, hit.size, hit.free]);
  }
  assert.deepEqual(bump(278), []);
  assert.deepEqual(bump(277), [["bathtub", 100, true]]);
  const drag = {...HAND, clientX: 190, clientY: 135, timeStamp: 31};
  tub.pointerdown({...HAND, clientX: 160, clientY: 105});
  tub.pointermove(drag);
  assert.deepEqual(bump(278), [["bathtub", 100, false]]);
  tub.pointerup({...drag, timeStamp: 61});
  assert.deepEqual(bump(278), [["bathtub", 100, true]]);
  assert.deepEqual(bump(30), []);
});

test("only a baby locks the bathtub and two toys keep bobbing on a drag, cancel and release", () => {
  const records = new Map(), bath = bathRoom(records), {scene} = bath;
  const left = bath.add("ducky"), right = bath.add("ducky-closet-1");
  bath.drop(left, 105, 80);
  bath.drop(right, 213, 80);
  bath.advance();
  bath.advance();
  const {tub, water, slosh} = bath.addTub();
  const press = {...HAND, clientX: 160, clientY: 105}, drag = {...HAND, clientX: 190, clientY: 135, timeStamp: 31};
  scene.occupant = {};
  tub.pointerdown(press);
  tub.keydown({key: "Enter", preventDefault() {}});
  assert.deepEqual([scene.dataset.heldToy, slosh], [undefined, []]);
  delete scene.occupant;
  tub.pointerdown(press);
  tub.pointermove(drag);
  assert.equal(scene.dataset.heldToy, "bathtub");
  assert.deepEqual(water.place, {rect: [70, 80, 308, 190], seat: [189, 145]});
  assert.deepEqual([tub.transform, water.transform, left.transform, right.transform],
    ["translate(-110 -165)", "translate(30 30)", "translate(-156 -206)", "translate(-48 -206)"]);
  tub.pointercancel(drag);
  assert.deepEqual([scene.dataset.bathtubRect, scene.dataset.bathtub, water.transform, left.transform],
    ["40,50,278,160", "159,115", "translate(0 0)", "translate(-186 -236)"]);
  tub.pointerdown(press);
  tub.pointermove(drag);
  tub.pointerup({...drag, timeStamp: 61});
  assert.deepEqual([scene.dataset.heldToy, slosh], [undefined, ["true", "true", "false"]]);
  const clean = {scene, count: 0};
  tub["babyz-clean-up-toy"]({detail: clean});
  assert.equal(clean.count, 0);
  scene.hidden = true;
  bath.advance();
  scene.hidden = false;
  assert.equal(scene.dataset.bathtub, "189,145");
  bath.advance();
  bath.advance();
  assert.equal(right.transform, "translate(-48 -207)");
  bath.pagehide();
  assert.equal(records.has("babyz:Clothes Closet:toy:bathtub"), false);
  const reopened = bathRoom(records);
  reopened.addTub();
  assert.equal(reopened.scene.dataset.bathtub, "159,115");
  assert.deepEqual(["ducky", "ducky-closet-1"].map(id => reopened.add(id).dataset.tubSlot), ["0", "1"]);
});

test("a thrown tub rolls with its guest at speed 40 then slows by its own friction", () => {
  const bath = bathRoom(), guest = bath.add("ducky");
  bath.drop(guest, 105, 80);
  const {tub, water} = bath.addTub(1024);
  tub.pointerdown({...HAND, clientX: 160, clientY: 105});
  tub.pointerup({...HAND, clientX: 400, clientY: 105});
  assert.deepEqual(water.place.rect, [280, 50, 518, 160]);
  bath.advance();
  assert.deepEqual(water.place.rect, [320, 50, 558, 160]);
  assert.equal(guest.transform, "translate(94 -235)");
  bath.advance();
  assert.deepEqual(water.place.rect, [332, 50, 570, 160]);
  assert.equal(guest.transform, "translate(106 -236)");
  assert.equal(water.transform, "translate(292 0)");
});

test("a tub clipped at the room edge takes the held toy before a closet and only in its new drop rectangle", () => {
  const bath = bathRoom(), {scene} = bath, {tub, water} = bath.addTub();
  const beyond = {...HAND, clientX: 350, clientY: 250};
  tub.pointerdown(beyond);
  tub.pointerup(beyond);
  assert.deepEqual(water.place, {rect: [82, 130, 320, 240], seat: [201, 195]});
  assert.equal(water.transform, "translate(42 80)");
  const find = scene.querySelector;
  scene.querySelector = selector => selector === ".closet-contents[data-keeps]" ? {} : find(selector);
  const sounds = [], guest = bath.add("ducky", "ducky", "35", sounds);
  bath.drop(guest, 255, 160);
  assert.equal(guest.dataset.tubSlot, "1");
  const other = bath.add("ducky-closet-1", "ducky", "35", sounds);
  bath.drop(other, 255, 160);
  assert.equal(other.dataset.tubSlot, undefined);
  assert.ok(!sounds.includes("babyz-closet-drop"));
  bath.drop(guest, 105, 80);
  assert.equal(guest.dataset.tubSlot, undefined);
  assert.ok(sounds.includes("babyz-closet-drop"));
  // Clipping the Ducky first would move its centre inside the right edge.
  bath.drop(guest, 320, 160);
  assert.equal(guest.dataset.tubSlot, undefined);
});

test("a Ducky floats at the waterline through a frame change, a room visit, a cancelled lift and a reload", () => {
  const records = new Map(), bath = bathRoom(records);
  const duck = bath.add("ducky");
  bath.drop(duck, 40, 40); // Inclusive left and top edges of GetDropTest.
  assert.equal(duck.dataset.tubSlot, "0");
  assert.equal(duck.transform, "translate(-186 -226)");
  bath.advance();
  assert.equal(duck.transform, "translate(-186 -235)");
  bath.advance();
  assert.equal(duck.transform, "translate(-186 -236)");
  bath.scene.hidden = true;
  for (let i = 0; i < 10; i++) bath.advance();
  assert.equal(duck.transform, "translate(-186 -236)");
  bath.scene.hidden = false;
  duck.pointerdown(HAND);
  assert.equal(duck.dataset.tubSlot, undefined);
  assert.equal(bath.pending(), 0);
  duck.pointercancel(HAND);
  assert.equal(duck.dataset.tubSlot, "0");
  for (let i = 0; i < 8; i++) bath.advance();
  assert.equal(duck.transform, "translate(-186 -239)");
  // At four pixels the next 5 percent draw succeeds. After two inward steps the visible offset is three.
  for (let i = 0; i < 3; i++) bath.advance();
  assert.equal(duck.transform, "translate(-186 -238)");
  bath.pagehide();
  const key = "babyz:Clothes Closet:toy:ducky";
  assert.deepEqual(JSON.parse(records.get(key)), {rect: [83, 58, 128, 102], tub: 0, friction: 28, elasticity: 15, adjectives: [35, 65, 90, 15, 35]});
  const again = bathRoom(records, () => 200 / 32768);
  const back = again.add("ducky");
  assert.equal(back.dataset.tubSlot, "0");
  again.advance();
  again.advance();
  assert.equal(back.transform, "translate(-186 -234)");
  again.drop(back, 100, 180);
  assert.equal(back.dataset.tubSlot, undefined);
  again.pagehide();
  assert.equal(JSON.parse(records.get(key)).tub, undefined);
});

test("the tub chooses the nearer free place only, with ties on the right, and a lifted toy frees its place", () => {
  const {add, drop} = bathRoom();
  const right = add("ducky"), other = add("ducky-closet-1");
  drop(right, 159, 80);
  assert.equal(right.dataset.tubSlot, "1");
  assert.equal(right.transform, "translate(-78 -226)");
  drop(other, 220, 80);
  assert.equal(other.dataset.tubSlot, undefined);
  drop(other, 158, 80);
  assert.equal(other.dataset.tubSlot, "0");
  drop(right, 200, 160);
  drop(other, 200, 80);
  assert.equal(right.dataset.tubSlot, undefined);
  assert.equal(other.dataset.tubSlot, "1");
});

test("a throw, a release outside the tub, a large toy or one without both flags falls normally", () => {
  for (const [kind, size, x, y, speed] of [
    ["ducky", "35", 100, 80, 30], ["ducky", "35", 100, 130], ["ducky", "35", 278, 80],
    ["ducky", "100", 105, 80], ["sponge", "35", 105, 80],
  ]) {
    const {add, drop, advance} = bathRoom();
    const toy = add("toy", kind, size);
    drop(toy, x, y, speed);
    assert.equal(toy.dataset.tubSlot, undefined);
    advance();
    assert.equal(toy.dataset.tubSlot, undefined);
  }
});

test("a duplicated, invalid or unmarked bath place leaves the stored toy at its ordinary position", () => {
  const ids = ["first", "second", "invalid", "old"];
  const records = new Map(ids.map((id, i) => ["babyz:Clothes Closet:toy:" + id,
    JSON.stringify({rect: [50, 150, 95, 194], tub: [0, 0, 2, undefined][i]})]));
  const {add, pending} = bathRoom(records);
  const toys = ids.map(id => add(id));
  assert.deepEqual(toys.map(toy => toy.dataset.tubSlot), ["0", undefined, undefined, undefined]);
  assert.equal(pending(), 1);
  assert.ok(toys.slice(1).every(toy => toy.transform === "translate(-219 -143)"));
});

test("the Kitchen's Sponge from the food closet hangs from (300, 300) and keeps the friction and bounce it draws", () => {
  const records = new Map(), sounds = [];
  // (rand() >> 2) gives 8183: 3 of 5 and 10 of 11, the Sponge's highest bounce.
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0.999);
  const sponge = ballToy("kitchen-sponge-closet-1", {toyKind: "sponge", room: "Kitchen"}, sounds);
  bindNurseryToy(sponge, clock);
  sponge.pointerdown({...HAND, clientX: 400, clientY: 400});
  // Its own GetHoldMagic answers (300, 300) (babyz/toys.md#the-sponge).
  assert.equal(sponge.transform, "translate(100 100)");
  sponge.pointerup({...HAND, clientX: 400, clientY: 400});
  advance();
  pagehide();
  // The page answers a pickup and a slow drop with one of the Sponge's five drops.
  assert.deepEqual(sounds, ["babyz-sponge-pickup", "babyz-sponge-drop"]);
  // InitToyExtraCode draws friction 80 to 84 and bounce 10 to 20.
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:toy:kitchen-sponge-closet-1")),
                   {rect: [100, 100, 136, 136], friction: 83, elasticity: 20, adjectives: [14, 100, 90, 50]});
  const reopened = ballToy("kitchen-sponge-closet-1", {toyKind: "sponge", room: "Kitchen"});
  bindNurseryToy(reopened, clockWith(keptIn(records), () => assert.fail("a kept Sponge drew its physics again")).clock);
  assert.equal(reopened.transform, "translate(100 100)");
});

// A Rag from the Kitchen's food closet with one frame of RestingA, GrabbedA and DroppedA and three of Scrubbing, each 36
// pixels square, in a room whose baby shows a frame with one ball of radius 20 at (200, 100): the baby's draw rectangle,
// its balls plus 5 pixels, is (175, 75)-(225, 125).
function kitchenRag(sounds) {
  const element = attributes => ({attributes, getAttribute: key => attributes[key] ?? null,
                                  setAttribute: (key, value) => { attributes[key] = String(value); },
                                  removeAttribute: key => { delete attributes[key]; }});
  const pose = element({href: "#entry-reference-3", transform: "translate(200 100)"});
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials: "dddd,d55d,dddd,dddd"}};
  const scene = {dataset: {}, querySelectorAll: () => [],
                 querySelector: s => s === "[data-room-floors]" ? surface : s === "#room-entry-pose" ? pose : null};
  const babyFrame = {dataset: {hitBalls: "[[0,0,0,20]]"}};
  const groups = [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["Scrubbing", 3]];
  const frames = groups.flatMap(([group, count]) => Array.from({length: count}, (_, index) => ({
    name: group + " " + index,
    ...element({"data-toy-frame": group, x: "0", y: "0", width: "36", height: "36",
                ...(group === "RestingA" ? {} : {display: "none"})})})));
  const listeners = {};
  const rag = {
    ...element({transform: "translate(0 0)"}), id: "kitchen-rag-closet-1", dataset: {toyKind: "rag", room: "Kitchen"},
    listeners, ownerDocument: {addEventListener() {}, getElementById: id => id === "entry-reference-3" ? babyFrame : null},
    closest: () => scene, setPointerCapture() {}, addEventListener(type, fn) { listeners[type] = fn; },
    dispatchEvent(event) { sounds.push(event.type); },
    querySelectorAll(selector) {
      const [, key, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
      return frames.filter(({attributes}) => key in attributes && (value === undefined || attributes[key] === value));
    },
    ownerSVGElement: {viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
                      createSVGPoint: () => ({matrixTransform() { return this; }})},
  };
  const shown = () => frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
  return {rag, pose, shown, scene};
}

test("a held Sponge checks visible stain centres inside its frame inset by five every 30 ms", () => {
  const sounds = [], draws = [], wiped = [];
  const {clock, advance} = clockWith(keptIn(new Map()), () => (draws.shift() ?? 0) * 4 / 32768);
  const {rag: sponge, scene, shown} = kitchenRag(sounds);
  sponge.id = "kitchen-sponge-closet-1";
  sponge.dataset.toyKind = "sponge";
  const find = scene.querySelector;
  scene.dataset.room = "Nursery";
  scene.querySelector = selector => selector === ".food-stains" ? {} : find(selector);
  const mark = (x, y, hidden = false) => ({
    dataset: {foodStain: `${x},${y}`}, getAttribute: () => hidden ? "none" : null,
    dispatchEvent(event) {
      assert.equal(event.type, "babyz-wipe");
      wiped.push([x, y]);
      hidden = true;
    },
  });
  // GrabbedA and Scrubbing here are 36 pixels square. The inset covers [105,131) on both axes.
  const marks = [mark(104, 120), mark(131, 105), mark(105, 131), mark(120, 104), mark(117, 117, true),
                 mark(105, 105), mark(130, 130)];
  scene.querySelectorAll = selector => selector === "[data-food-stain]" ? marks : [];
  bindNurseryToy(sponge, clock);
  sponge.listeners.pointerdown({...HAND, clientX: 400, clientY: 400});
  draws.push(25, 24, 24);
  advance();
  assert.deepEqual(sounds, ["babyz-sponge-pickup", "babyz-sponge-scrub"]);
  assert.deepEqual(wiped, [[130, 130]]);
  assert.deepEqual(shown(), ["GrabbedA 0"]);
  // The other mark can disappear on the next update, before the filmstrip runs out.
  advance();
  assert.deepEqual(wiped, [[130, 130], [105, 105]]);
  assert.deepEqual(draws, []);
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(shown(), ["Scrubbing " + i]);
    advance();
  }
  assert.equal(sounds.length, 2);
  assert.equal(wiped.length, 2);
  sponge.listeners.pointercancel({...HAND});
  advance();
  assert.equal(wiped.length, 2);
});

test("the Kitchen's Rag scrubs the baby it overlaps in the hand, once each time its Scrubbing frames end", () => {
  const records = new Map(), sounds = [];
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0);
  const {rag, pose, shown} = kitchenRag(sounds);
  bindNurseryToy(rag, clock);
  // A new Rag draws its size, 10 to 20, which the offer test reads (babyz/toys.md#the-rag).
  assert.equal(rag.dataset.toySize, "10");
  // The hand holds it by (300, 300), the Sponge's anchor. Its drawn rectangle (100, 100)-(136, 136) lies left of the
  // baby, so its update scrubs nothing.
  rag.listeners.pointerdown({...HAND, clientX: 400, clientY: 400});
  assert.deepEqual([rag.attributes.transform, shown()], ["translate(100 100)", ["GrabbedA 0"]]);
  advance();
  assert.deepEqual(sounds, ["babyz-rag-pickup"]);
  // Over the baby, (190, 100)-(226, 136) overlaps the baby's rectangle less 5, (180, 80)-(220, 120): the update pushes
  // Scrubbing and plays a wipe, and its frames show in the next three updates. The update that shows the last tests
  // again and scrubs again.
  rag.listeners.pointermove({...HAND, clientX: 490, clientY: 400});
  advance();
  assert.deepEqual([sounds.length, shown()], [2, ["GrabbedA 0"]]);
  advance();
  advance();
  assert.deepEqual([sounds.length, shown()], [2, ["Scrubbing 1"]]);
  advance();
  assert.deepEqual([sounds.at(-1), sounds.length, shown()], ["babyz-rag-scrub", 3, ["Scrubbing 2"]]);
  // With its left edge on the rectangle's right edge, (220, 100)-(256, 136), the Rag ends its frames and keeps the
  // last.
  rag.listeners.pointermove({...HAND, clientX: 520, clientY: 400});
  for (let update = 0; update < 4; update++) advance();
  assert.deepEqual([sounds.length, shown()], [3, ["Scrubbing 2"]]);
  // A baby out of sight is scrubbed by nothing, and one in sight again is.
  rag.listeners.pointermove({...HAND, clientX: 490, clientY: 400});
  pose.setAttribute("display", "none");
  advance();
  assert.equal(sounds.length, 3);
  pose.removeAttribute("display");
  advance();
  assert.equal(sounds.length, 4);
  // A slow release, in a later 30 ms tick than the last move, ends the scrubbing: the Rag shows its dropped and
  // resting frames, and keeps its place, its size and the friction 80 to 84 and bounce 10 to 20 it draws.
  rag.listeners.pointerup({...HAND, timeStamp: 1000, clientX: 490, clientY: 400});
  advance();
  advance();
  pagehide();
  assert.deepEqual(sounds, ["pickup", "scrub", "scrub", "scrub", "drop"].map(event => "babyz-rag-" + event));
  assert.deepEqual(shown(), ["RestingA 0"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:toy:kitchen-rag-closet-1")),
                   {rect: [190, 100, 226, 136], friction: 80, elasticity: 10, size: 10, adjectives: [4, 90, 80, 40]});
});

test("the Rag queues one wipe per overlapping baby before checking again", () => {
  const sounds = [], {clock, advance} = clockWith(keptIn(new Map()), () => 0);
  const {rag, scene, shown} = kitchenRag(sounds);
  const babies = new Map([[{}, {rect: [175, 75, 225, 125]}], [{}, {rect: [75, 75, 125, 125]}],
                          [{}, {rect: [90, 90, 140, 140]}]]);
  scene.dispatchEvent = ({detail}) => { if (detail?.toyTargets) detail.babies = babies; };
  bindNurseryToy(rag, clock);
  rag.listeners.pointerdown({...HAND, clientX: 400, clientY: 400});
  advance();
  assert.deepEqual(sounds, ["babyz-rag-pickup", "babyz-rag-scrub", "babyz-rag-scrub"]);
  for (let i = 0; i < 5; i++) {
    advance();
    assert.deepEqual(shown(), ["Scrubbing " + (i % 3)]);
    assert.equal(sounds.length, 3);
  }
  advance();
  assert.equal(sounds.length, 5);
});

test("a plush plays its own recordings now and then, each with event 13, and keeps quiet as the recording asks", () => {
  // Slot 0 keeps the Dogz Plush quiet for 65 updates and the Catz Plush for 50.
  for (const [kind, quiet] of [["dogz-plush", 65], ["catz-plush", 50]]) {
    const records = new Map(), sounds = [];
    // Each value gives (rand() >> 2) the value named: seven toy attributes including the highest bounce, then the plays below.
    const draws = [0, 0, 0, 0, 0, 0, 10, 19, 0, 0, 20, 5, 5].map(value => value * 4 / 32768);
    const {clock, advance, pending, pagehide} = clockWith(keptIn(records), () => draws.shift());
    const events = [];
    const toy = ballToy("playroom-" + kind, {toyKind: kind, room: "Playroom"}, sounds, events);
    bindNurseryToy(toy, clock);
    // With no Blue Brush and no recording, an idle plush schedules nothing.
    assert.equal(pending(), 0);
    // A pickup within the 20 percent chance plays slot 0 and counts quiet updates only in the active room.
    toy.pointerdown({...HAND, clientX: 216, clientY: 244});
    // ToySprite's hold anchor, (128, 90).
    assert.equal(toy.transform, "translate(88 154)");
    let hidden = true;
    toy.closest().closest = selector => selector === "[hidden]" && hidden ? toy.closest() : null;
    for (let i = 0; i < quiet; i++) advance();
    hidden = false;
    for (let i = 1; i < quiet; i++) advance();
    // A slow drop inside the chance but before the count is spent plays only flavor 10's drop.
    toy.pointerup({...HAND, clientX: 216, clientY: 244});
    advance();
    // Outside the chance a pickup plays nothing of its own, and the next slow drop plays slot 5.
    toy.pointerdown({...HAND, clientX: 216, clientY: 244});
    toy.pointerup({...HAND, clientX: 216, clientY: 244});
    advance();
    pagehide();
    assert.deepEqual(sounds, ["own0", "pickup", "drop", "pickup", "own5", "drop"].map(event => `babyz-${kind}-${event}`));
    // Each of its own recordings sends event 13 about the plush to every character, with the plush as the event's
    // sprite: toy type 23 for the Dogz Plush and 13 for the Catz Plush, and adjective 0 of 6.
    const sprite = {type: kind === "dogz-plush" ? 23 : 13, kind: 6, toy};
    assert.deepEqual(events, [[13, "playroom-" + kind, sprite], [13, "playroom-" + kind, sprite]]);
    const look = {detail: {}};
    toy["babyz-toy-sprite"](look);
    assert.equal(look.detail.sprite, events[0][2]);
    assert.equal(draws.length, 0);
    // InitToyExtraCode draws friction 28 to 32 and bounce 25 to 35.
    assert.deepEqual(JSON.parse(records.get(`babyz:Playroom:toy:playroom-${kind}`)),
                     {rect: [88, 154, 124, 190], friction: 28, elasticity: 35, adjectives: [65, 65, 90, 55, 55]});
  }
});

test("a Blue Brush sounds each plush on update 15 and again after that plush's quiet count", () => {
  for (const [kind, quiet] of [["dogz-plush", 45], ["catz-plush", 20]]) {
    const {clock, advance, pending} = clockWith(keptIn(new Map()), () => 0);
    const sounds = [], events = [];
    const toy = ballToy(kind, {toyKind: kind, room: "Playroom"}, sounds, events);
    toy.transform = "translate(100 20)";
    const brush = ballToy("brush", {toyKind: "blue-brush", room: "Playroom", drawRect: "0,0,30,12"});
    brush.transform = "translate(135 20)";
    const scene = toy.closest(), query = scene.querySelector;
    const brushes = kind === "dogz-plush" ? [brush] : [];
    let hidden = false;
    scene.closest = selector => selector === "[hidden]" && hidden ? scene : null;
    scene.querySelector = selector => selector.includes("blue-brush") ? brushes[0] : query(selector);
    scene.querySelectorAll = selector => selector.includes("blue-brush") ? brushes :
      selector.includes("-plush") ? [toy] : [];
    bindNurseryToy(toy, clock);
    if (!brushes.length) {
      // A brush taken out after the plush also starts the count.
      assert.equal(pending(), 0);
      const send = toy.dispatchEvent;
      toy.dispatchEvent = event => event.type === "babyz-brush-present" ? toy[event.type](event) : send(event);
      brush.closest = () => scene;
      brushes.push(brush);
      bindNurseryToy(brush, clock);
    }
    assert.equal(pending(), 1);
    const run = count => { for (let i = 0; i < count; i++) advance(); };
    run(14);
    // Touching edges breaks contact just before the sound.
    brush.transform = "translate(136 20)";
    advance();
    brush.transform = "translate(135 20)";
    run(14);
    assert.deepEqual(sounds, []);
    advance();
    assert.deepEqual(sounds, [`babyz-${kind}-own5`]);
    hidden = true;
    run(quiet + 1);
    hidden = false;
    run(quiet);
    assert.equal(events.length, 1);
    advance();
    assert.deepEqual(sounds, Array(2).fill(`babyz-${kind}-own5`));
    assert.deepEqual(events.map(([event, id, sprite]) => [event, id, sprite.toy]), [[13, kind, toy], [13, kind, toy]]);
    brushes.pop();
    run(quiet);
    assert.equal(pending(), 0);
  }
});

test("each room keeps its own ball, even under one id", () => {
  const records = new Map();
  const {clock, advance, pagehide} = clockWith(keptIn(records), () => 0);
  const nursery = ballToy("star-ball", {toyKind: "star-ball"});
  const playroom = ballToy("star-ball", {toyKind: "star-ball", room: "Playroom"});
  bindNurseryToy(nursery, clock);
  bindNurseryToy(playroom, clock);
  playroom.pointerdown({...HAND, clientX: 200, clientY: 250});
  playroom.pointerup({...HAND, clientX: 200, clientY: 250});
  advance();
  pagehide();
  assert.deepEqual([...records.keys()], ["babyz:Playroom:toy:star-ball"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:star-ball")).rect, [72, 160, 108, 196]);
  nursery.pointerdown({...HAND, clientX: 220, clientY: 250});
  nursery.pointerup({...HAND, clientX: 220, clientY: 250});
  advance();
  pagehide();
  assert.deepEqual(JSON.parse(records.get("babyz:Nursery:toy:star-ball")).rect, [92, 160, 128, 196]);
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:star-ball")).rect, [72, 160, 108, 196]);
});

test("a gentle release over a closet that keeps the toy puts it back, and a copy goes with its place", () => {
  for (const id of ["playroom-firetruck", "playroom-firetruck-closet-1"]) {
    const records = new Map([["babyz:Playroom:toy:" + id, JSON.stringify({rect: [0, 0, 36, 36], friction: 28,
                                                                          elasticity: 15})]]);
    const store = {...keptIn(records), removeItem: key => records.delete(key)};
    const sounds = [], asked = [];
    const {clock, advance, pagehide} = clockWith(store, () => 0);
    const truck = ballToy(id, {toyKind: "firetruck", room: "Playroom"}, sounds);
    const events = [];
    truck.ownerDocument.dispatchEvent = ({type, detail}) => {
      if (type === "babyz-event-to-all") events.push(detail.event);
    };
    // The room holds a closet that keeps toys, and this one takes the toy: it cancels the toy's question.
    const scene = truck.closest(), floors = scene.querySelector("[data-room-floors]");
    scene.querySelector = s => s === "[data-room-floors]" ? floors : s === ".closet-contents[data-keeps]" ? {} : null;
    truck.dispatchEvent = event => {
      sounds.push(event.type);
      if (event.type !== "babyz-closet-drop") return;
      asked.push([event.detail.kind, event.detail.point, event.detail.scene === scene]);
      event.preventDefault();
    };
    const view = truck.ownerSVGElement;
    view.setAttribute = (key, value) => { view[key] = value; };
    view.remove = () => { view.removed = true; };
    bindNurseryToy(truck, clock);
    truck.pointerdown({...HAND, clientX: 216, clientY: 244});
    truck.pointerup({...HAND, clientX: 216, clientY: 244});
    advance();
    pagehide();
    // The closet takes the draw point, the middle of the drawn rectangle (88, 154)-(124, 190), and the toy plays its
    // slow drop. It keeps no place: the room's own toy is hidden and a copy goes with its record.
    assert.deepEqual(asked, [["firetruck", [106, 172], true]]);
    assert.deepEqual(events, [2]);
    assert.deepEqual(sounds, ["babyz-firetruck-pickup", "babyz-closet-drop", "babyz-firetruck-drop"]);
    if (id === "playroom-firetruck") {
      assert.deepEqual([view.display, view.removed, records.get("babyz:Playroom:toy:" + id)],
                       ["none", undefined, JSON.stringify({rect: [0, 0, 36, 36], friction: 28, elasticity: 15})]);
    } else assert.deepEqual([view.display, view.removed, records.size], [undefined, true, 0]);
  }
});

// A Playroom page whose document lists its toys in page order, the room's own toy of `kind` first. A toy's view clones
// it as the browser clones the toy's svg, and puts the clone after itself or leaves the page. With `garment`, the name
// of a garment's module, the toy is that garment's model, which lies in a template after the toys instead. With
// `drawn`, an object, it is an added garment's, which the document draws while `drawn.ready` is set.
function playroomPage(kind = "firetruck", garment, drawn) {
  const toys = [], listeners = {};
  const doc = {
    documentElement: {dataset: {}}, listeners,
    addEventListener(type, listener) { listeners[type] = listener; },
    dispatchEvent(event) {
      if (event.type === "babyz-garment-frame" && drawn.ready) event.detail.frame = turn(event.detail.roll);
      listeners[event.type]?.(event);
    },
    getElementById: id => toys.find(toy => toy.id === id) ?? null,
    querySelectorAll: selector => selector === "template[data-toy-models]" ? (garment ? [template] : [])
      : selector.endsWith(":not([data-bound])") ? toys.filter(toy => !("bound" in toy.dataset)) : [...toys],
  };
  const template = {
    content: {querySelector: selector => selector.includes(`"${kind}"`) ? own : null, querySelectorAll: () => [own]},
    after: view => toys.push(view.querySelector()),
  };
  function viewed(toy) {
    toy.removeAttribute = key => { delete toy[key]; };
    if (drawn) {
      const frames = [];
      Object.assign(toy, {
        transform: "translate(128 120)",
        dispatchEvent(event) {
          toy[event.type]?.(event);
          if (event.bubbles) doc.dispatchEvent(event);
        },
        querySelectorAll: selector => selector === '[data-toy-frame="Turn"]' ? frames : [],
        append(frame) {
          frame.remove = () => frames.splice(frames.indexOf(frame), 1);
          frames.push(frame);
        },
      });
    }
    Object.assign(toy.ownerSVGElement, {
      querySelector: () => toy,
      getAttribute(key) { return this[key] ?? null; },
      setAttribute(key, value) { this[key] = value; },
      removeAttribute(key) { delete this[key]; },
      cloneNode() {
        const {bound, ...dataset} = toy.dataset;
        return viewed(ballToy(toy.id, dataset)).ownerSVGElement;
      },
      after(view) { toys.splice(toys.indexOf(toy) + 1, 0, view.querySelector()); },
      remove() { toys.splice(toys.indexOf(toy), 1); },
    });
    return toy;
  }
  const turn = roll => {
    const attributes = {"data-toy-frame": "Turn", "data-roll": String(roll), "data-hold": "0,0", x: "-18", y: "-18",
                        width: "36", height: "36", display: "none"};
    return {getAttribute: key => attributes[key] ?? null, removeAttribute: key => { delete attributes[key]; },
            setAttribute: (key, value) => { attributes[key] = value; }};
  };
  const own = viewed(ballToy("playroom-" + kind, {toyKind: kind, room: "Playroom", ...(garment ? {garment} : {}),
                                                  ...(drawn ? {model: ""} : {})}));
  if (!garment) toys.push(own);
  return {doc, own, toys};
}

test("a closet's toy that the first fill does not place is copied from a hidden model, which stays hidden", () => {
  const records = new Map();
  const store = {...keptIn(records), removeItem: key => records.delete(key)};
  const {clock, advance, pagehide} = clockWith(store, () => 0);
  // The preparer gives the Playroom a hidden Train as the model of the closet's copies.
  const first = playroomPage("train");
  first.own.ownerSVGElement.display = "none";
  bindMovableToys(first.doc, clock);
  const pointer = {...HAND, clientX: 400, clientY: 400, target: {closest: () => ({querySelector: () => first.own})}};
  assert.equal(takeFromCloset(first.doc, {toy: "train", pointer}, clock), true);
  const copy = first.doc.getElementById("playroom-train-closet-1");
  copy.pointerdown({...HAND, clientX: 400, clientY: 400});
  // The copy shows and the hand holds it by (300, 300). The model stays hidden.
  assert.deepEqual([copy.ownerSVGElement.display, first.own.ownerSVGElement.display, copy.transform],
                   [undefined, "none", "translate(100 100)"]);
  copy.pointerup({...HAND, clientX: 400, clientY: 400});
  advance();
  pagehide();
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toys")), {away: [], copies: ["playroom-train-closet-1"]});
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:playroom-train-closet-1")),
                   {rect: [100, 100, 136, 136], friction: 60, elasticity: 50, adjectives: [60, 50, 15, 20]});
  // After a reload the copy comes back after the hidden model, at its place.
  const second = playroomPage("train");
  second.own.ownerSVGElement.display = "none";
  bindMovableToys(second.doc, clockWith(store, () => 0).clock);
  assert.deepEqual(second.toys.map(toy => [toy.id, toy.ownerSVGElement.display, toy.transform]),
                   [["playroom-train", "none", undefined], ["playroom-train-closet-1", undefined, "translate(100 100)"]]);
});

test("Clean Up Toyz removes a lost closet copy and keeps its hidden model available", () => {
  const records = new Map(), store = {...keptIn(records), removeItem: key => records.delete(key)};
  const {clock, advance, pagehide} = clockWith(store, () => 0);
  const page = playroomPage("train");
  page.own.ownerSVGElement.display = "none";
  bindMovableToys(page.doc, clock);
  const copy = takeCopy(page, clock);
  const pointer = {...HAND, clientX: 400, clientY: 400};
  copy.pointerdown(pointer);
  copy.pointerup(pointer);
  advance();
  pagehide();
  const key = "babyz:Playroom:toy:" + copy.id;
  assert.ok(records.has(key));
  copy.setAttribute("transform", "translate(-600 120)");
  for (const toy of [...page.toys]) toy["babyz-clean-up-toy"]({detail: {scene: toy.closest(".scene"), count: 0}});
  pagehide();
  assert.deepEqual(page.toys, [page.own]);
  assert.equal(records.has(key), false);
  assert.equal(records.has("babyz:Playroom:toys"), false);
  assert.ok(takeCopy(page, clock));
});

test("Clean Up Toyz leaves potted plants and toys resting on the tray or floating in the tub", () => {
  for (const [kind, host] of [["tall-green-plant", {}], ["yellow-flowers-plant", {}],
                              ["rag", {chairSlot: "0"}], ["ducky", {tubSlot: "1"}]]) {
    const records = new Map(), {clock} = clockWith(keptIn(records), () => 0);
    const {own, doc} = playroomPage(kind);
    bindMovableToys(doc, clock);
    Object.assign(own.dataset, host);
    const detail = {scene: own.closest(".scene"), count: 0};
    own["babyz-clean-up-toy"]({detail});
    assert.equal(detail.count, 0);
    assert.equal(own.ownerSVGElement.display, undefined);
    assert.equal(records.has("babyz:Playroom:toys"), false);
  }
});

test("a garment is copied from its model in the room's template, also on the next page", () => {
  const records = new Map();
  const store = {...keptIn(records), removeItem: key => records.delete(key)};
  const {clock, advance, pagehide} = clockWith(store, () => 0);
  const first = playroomPage("plaid-shirt", "Plaid Shirt");
  bindMovableToys(first.doc, clock);
  assert.equal(first.own.dataset.bound, undefined);
  const scene = {querySelector: () => null, querySelectorAll: first.doc.querySelectorAll};
  const take = toy => takeFromCloset(first.doc, {toy, pointer: {...HAND, clientX: 400, clientY: 400,
                                                                target: {closest: () => scene}}}, clock);
  assert.deepEqual([take("train"), take("plaid-shirt"), take("plaid-shirt")], [false, true, true]);
  // Each copy is a toy of the room of its own, and the model stays in the template.
  const names = ["playroom-plaid-shirt-closet-1", "playroom-plaid-shirt-closet-2"];
  assert.deepEqual(first.toys.map(toy => toy.id), names);
  assert.deepEqual(first.toys.map(toy => toy.dataset.garment), ["Plaid Shirt", "Plaid Shirt"]);
  first.toys[0].pointerdown({...HAND, clientX: 400, clientY: 400});
  first.toys[0].pointerup({...HAND, clientX: 400, clientY: 400});
  advance();
  pagehide();
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toys")), {away: [], copies: names});
  const second = playroomPage("plaid-shirt", "Plaid Shirt");
  bindMovableToys(second.doc, clockWith(store, () => 0).clock);
  assert.deepEqual(second.toys.map(toy => [toy.id, toy.transform]),
                   [[names[0], "translate(100 100)"], [names[1], undefined]]);
});

test("the closet gives an added garment once the page draws it, and a kept one comes back then", () => {
  const records = new Map();
  const store = {...keptIn(records), removeItem: key => records.delete(key)};
  const open = ready => {
    const page = playroomPage("hat", "Hat", {ready}), {clock} = clockWith(store, () => 0);
    bindMovableToys(page.doc, clock);
    const scene = {querySelector: () => null, querySelectorAll: page.doc.querySelectorAll};
    const pointer = {...HAND, clientX: 400, clientY: 400, target: {closest: () => scene}};
    return {...page, take: () => takeFromCloset(page.doc, {toy: "hat", pointer}, clock)};
  };
  // A page that draws no baby live has no picture of it.
  const still = open(false);
  assert.equal(still.take(), false);
  assert.deepEqual([still.toys, records.size], [[], 0]);
  const first = open(true);
  assert.equal(first.take(), true);
  assert.deepEqual(first.toys.map(toy => toy.id), ["playroom-hat-closet-1"]);
  // The toys are bound before the live drawing starts, which tells them when it draws.
  const drawn = {ready: false}, second = playroomPage("hat", "Hat", drawn);
  bindMovableToys(second.doc, clockWith(store, () => 0).clock);
  assert.deepEqual(second.toys, []);
  drawn.ready = true;
  second.doc.listeners["babyz-garments-ready"]();
  assert.deepEqual(second.toys.map(toy => toy.id), ["playroom-hat-closet-1"]);
  second.doc.listeners["babyz-garments-ready"]();
  assert.equal(second.toys.length, 1);
});

// The toy goes back in the room's closet at a gentle release: the room holds a closet that keeps toys, and it takes
// this one.
function putBack(toy, clock, advance) {
  const scene = toy.closest(), floors = scene.querySelector("[data-room-floors]");
  scene.querySelector = s => s === "[data-room-floors]" ? floors : s === ".closet-contents[data-keeps]" ? {} : null;
  toy.dispatchEvent = event => { if (event.type === "babyz-closet-drop") event.preventDefault(); };
  toy.pointerdown({...HAND, clientX: 216, clientY: 244});
  toy.pointerup({...HAND, clientX: 216, clientY: 244});
  advance();
}

test("moving a plush keeps its brush count through a cancel and a drop, and putting it away stops its timer", () => {
  const records = new Map(), timers = new Map(), sounds = [];
  const clock = {
    localStorage: {...keptIn(records), removeItem: key => records.delete(key)},
    Math: {random: () => 0.5},  // No pickup or drop plays a recording of its own.
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout: fn => timers.delete(fn),
  };
  const advance = (ms = 30) => {
    for (const [fn, delay] of [...timers]) if (delay === ms) { timers.delete(fn); fn(); }
  };
  const run = count => { for (let i = 0; i < count; i++) advance(); };
  const brush = {dataset: {hitRect: "100,160,130,175"}};
  function withBrush(view) {
    const toy = view.querySelector("[role=button]"), scene = toy.closest(), query = scene.querySelector;
    view.getAttribute = name => view[name] ?? null;
    scene.querySelector = selector => selector.includes("blue-brush") ? brush : query(selector);
    scene.querySelectorAll = selector => selector.includes("blue-brush") ? [brush] : [];
    toy.transform = "translate(88 154)";
    toy.dispatchEvent = event => { if (event.type === "babyz-dogz-plush-own5") sounds.push(toy.id); };
    return view;
  }
  const page = playroomPage("dogz-plush"), toy = page.own;
  const view = withBrush(toy.ownerSVGElement), clone = view.cloneNode;
  view.cloneNode = () => withBrush(clone());
  const pointer = {...HAND, clientX: 216, clientY: 244, target: {closest: () => ({querySelector: () => toy})}};
  bindMovableToys(page.doc, clock);
  run(4);
  toy.pointerdown(pointer);
  run(5);
  toy.pointercancel(pointer);
  assert.equal(timers.size, 1);
  toy.pointerdown(pointer);
  run(4);
  toy.pointerup(pointer);
  advance();
  assert.deepEqual(sounds, []);
  run(1);
  assert.deepEqual(sounds, [toy.id]);
  putBack(toy, clock, advance);
  assert.equal(timers.size, 0);
  assert.equal(view.display, "none");
  assert.ok(takeFromCloset(page.doc, {toy: "dogz-plush", pointer}, clock));
  const copy = page.toys[1];
  assert.equal(timers.size, 1);
  run(15);
  assert.deepEqual(sounds, [toy.id, copy.id]);
  putBack(copy, clock, advance);
  assert.equal(timers.size, 0);
});

test("a reload keeps a closet's copy where it was left and a toy put back in the closet", () => {
  const records = new Map();
  const store = {...keptIn(records), removeItem: key => records.delete(key)};
  const {clock, advance, pagehide} = clockWith(store, () => 0);
  const first = playroomPage();
  bindMovableToys(first.doc, clock);
  // The closet's slot copies the room's Firetruck, which the hand carries and lets go of.
  const pointer = {...HAND, target: {closest: () => ({querySelector: () => first.own})}};
  assert.equal(takeFromCloset(first.doc, {toy: "firetruck", pointer}, clock), true);
  const copy = first.doc.getElementById("playroom-firetruck-closet-1");
  copy.pointerdown({...HAND, clientX: 216, clientY: 244});
  copy.pointerup({...HAND, clientX: 200, clientY: 230});
  advance();
  pagehide();
  putBack(first.own, clock, advance);
  assert.equal(first.own.ownerSVGElement.display, "none");
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toys")),
                   {away: ["playroom-firetruck"], copies: ["playroom-firetruck-closet-1"]});
  const kept = JSON.parse(records.get("babyz:Playroom:toy:playroom-firetruck-closet-1")).rect;

  // After a reload the room's own Firetruck stays in the closet, and the copy comes back after it at its place.
  const second = playroomPage();
  const reload = clockWith(store, () => 0);
  bindMovableToys(second.doc, reload.clock);
  assert.equal(second.own.ownerSVGElement.display, "none");
  assert.deepEqual(second.toys.map(toy => toy.id), ["playroom-firetruck", "playroom-firetruck-closet-1"]);
  const restored = second.toys[1];
  assert.deepEqual([restored.transform, restored.ownerSVGElement.display, restored.dataset.room],
                   [`translate(${kept[0]} ${kept[1]})`, undefined, "Playroom"]);
  // Put back, the copy leaves the room and its record.
  putBack(restored, reload.clock, reload.advance);
  assert.deepEqual(second.toys.map(toy => toy.id), ["playroom-firetruck"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toys")), {away: ["playroom-firetruck"], copies: []});
  assert.equal(records.has("babyz:Playroom:toy:playroom-firetruck-closet-1"), false);
});

// A Playroom page holding the room's own toy of `kind` at (100, 154) on the floor, with `frames` as [name, attributes],
// each 36 pixels square, and only the frames that `shows` names shown, as the preparer gives them. The toy's svg clones
// it as the browser clones it, with its dataset, its attributes and every frame's attributes, and puts the clone after
// itself. `shown` names the frames of a toy that are not hidden.
function framedPlayroom(kind, frames, shows) {
  const toys = [], events = [];
  const doc = new EventTarget();
  doc.getElementById = id => toys.find(toy => toy.id === id) ?? null;
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials: "dddd,d55d,dddd,dddd"}};
  const scene = {dataset: {}, querySelector: s => s === "[data-room-floors]" ? surface : null,
                 querySelectorAll: () => []};
  const element = attributes => ({attributes, getAttribute: key => attributes[key] ?? null,
                                  setAttribute: (key, value) => { attributes[key] = String(value); },
                                  removeAttribute: key => { delete attributes[key]; }});
  const frame = (name, attributes) => ({...element(attributes), name});
  function view(id, dataset, attributes, frames) {
    const listeners = {};
    const toy = {
      ...element(attributes), id, dataset, frames, listeners, ownerDocument: doc,
      closest: () => scene, setPointerCapture() {}, addEventListener(type, fn) { listeners[type] = fn; },
      dispatchEvent(event) { events.push(event); listeners[event.type]?.(event); },
      // The frames that carry the attribute, with the value given if any.
      querySelectorAll(selector) {
        const [, key, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
        return frames.filter(({attributes}) => key in attributes && (value === undefined || attributes[key] === value));
      },
    };
    toy.ownerSVGElement = {
      ...element({}), viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
      createSVGPoint: () => ({matrixTransform() { return this; }}), querySelector: () => toy,
      cloneNode: () => view(toy.id, {...dataset}, {...attributes},
                            frames.map(({name, attributes}) => frame(name, {...attributes}))).ownerSVGElement,
      after(other) { toys.splice(toys.indexOf(toy) + 1, 0, other.querySelector()); },
    };
    return toy;
  }
  function add(id, toyKind, groups, visible) {
    const toy = view(id, {toyKind, room: "Playroom"}, {transform: "translate(100 154)"},
                     groups.map(([name, attributes]) => frame(name, {x: "0", y: "0", width: "36", height: "36",
                                                                     ...attributes,
                                                                     ...(name === visible ? {} : {display: "none"})})));
    toys.push(toy);
    return toy;
  }
  const own = add("playroom-" + kind, kind, frames, shows);
  const shown = toy => toy.frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
  return {doc, own, shown, events, add};
}

// The closet's slot copies the room's toy into the hand at (400, 400).
function takeCopy({doc, own}, clock) {
  const pointer = {...HAND, clientX: 400, clientY: 400, target: {closest: () => ({querySelector: () => own})}};
  assert.equal(takeFromCloset(doc, {toy: own.dataset.toyKind, pointer}, clock), true);
  return doc.getElementById(own.id + "-closet-1");
}

const toyGroups = (...groups) => groups.flatMap(([group, count]) =>
  Array.from({length: count}, (_, index) => [group + " " + index, {"data-toy-frame": group}]));

function blockBucket(records) {
  const {doc, own: bucket, add} = framedPlayroom("block-bucket", toyGroups(["RestingA", 1]), "RestingA 0");
  const scene = bucket.closest(".scene"), draws = [];
  const {clock} = clockWith(keptIn(records), () => (draws.shift() ?? 0) / 32768);
  const models = [1, 2].map(n => {
    const frames = toyGroups(["StackNeutral", 1], ["ShortRollB29", 1]);
    frames[1][1]["data-neutral"] = "";
    const model = add("playroom-block-" + n, "block", frames, "StackNeutral 0");
    model.ownerSVGElement.setAttribute("display", "none");
    return model;
  });
  scene.addEventListener = () => {};
  scene.querySelectorAll = selector => selector.includes('[data-toy-kind="block"]') ? models : [];
  doc.querySelectorAll = selector => selector === ".movable-toy [role=button]" ? [bucket, ...models] : [];
  bindBlocks(doc);
  for (const toy of [bucket, ...models]) bindNurseryToy(toy, clock);
  restoreMembership(doc, clock);
  function reach() {
    const detail = {block: null};
    bucket.dispatchEvent(new CustomEvent("babyz-bucket-reach", {detail}));
    return detail.block;
  }
  return {bucket, scene, doc, draws, reach};
}

test("a baby's reach gives a fresh loose block without taking the Block Bucket's next block for the hand", () => {
  const records = new Map();
  const {bucket, scene, doc, draws, reach} = blockBucket(records);
  // The hand's block is class 1. Both reaches draw class 2 independently, after the bucket moves.
  bucket.setAttribute("transform", "translate(50 110)");
  draws.push(4, 8);
  const piece = reach();
  assert.equal(piece?.id, "playroom-block-2-closet-1");
  assert.equal(piece.dataset.toySize, "37");
  assert.equal(piece.ownerSVGElement.getAttribute("display"), null);
  assert.equal(scene.dataset.heldToy, undefined);
  const hold = {toy: piece.id, actor: "playmate1-"};
  doc.dispatchEvent(new CustomEvent("babyz-toy-baby-hold", {detail: hold}));
  assert.equal(hold.accepted, true);
  assert.equal(piece.dataset.babyHolder, hold.actor);
  draws.push(4);
  const other = reach();
  assert.equal(other.id, "playroom-block-2-closet-2");
  assert.deepEqual(roomBlocks(scene).map(block => block.body.toy.id), [piece.id, other.id]);
  bucket.listeners.pointerdown({...HAND, clientX: 55, clientY: 115});
  assert.equal(scene.dataset.heldToy, "playroom-block-1-closet-1");
});

test("a block taken from the Block Bucket reloads at the bucket's last position while its model stays hidden", () => {
  const records = new Map(), page = blockBucket(records);
  page.bucket.setAttribute("transform", "translate(60 120)");
  const piece = page.reach();
  assert.equal(piece?.id, "playroom-block-1-closet-1");
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toys")).copies, [piece.id]);
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:" + piece.id)).rect, [60, 120, 96, 156]);
  const {scene, doc, bucket, reach} = blockBucket(records);
  const restored = doc.getElementById(piece.id);
  assert.equal(restored.getAttribute("transform"), "translate(60 120)");
  assert.equal(restored.dataset.toySize, piece.dataset.toySize);
  assert.equal(doc.getElementById("playroom-block-1").ownerSVGElement.getAttribute("display"), "none");
  bucket.ownerSVGElement.setAttribute("display", "none");
  assert.equal(reach(), null);
  assert.deepEqual(roomBlocks(scene).map(block => block.body.toy.id), [piece.id]);
});

test("the medicine cabinet gives a separate Intercom and accepts its return without moving the Nursery toy", () => {
  const key = "babyz:Nursery:toy:intercom", original = JSON.stringify({rect: [40, 90, 76, 126], friction: 62, elasticity: 54});
  const records = new Map([[key, original]]);
  const store = {...keptIn(records), removeItem: key => records.delete(key)};
  const {clock, advance, pagehide} = clockWith(store, () => 0);
  const page = playroomPage("intercom");
  page.own.id = "clothes-closet-intercom";
  page.own.dataset.room = "Clothes Closet";
  page.own.ownerSVGElement.display = "none";
  bindMovableToys(page.doc, clock);
  const pointer = {...HAND, clientX: 400, clientY: 400, target: {closest: () => ({querySelector: () => page.own})}};
  assert.equal(takeFromCloset(page.doc, {toy: "intercom", pointer}, clock), true);
  const copy = page.doc.getElementById("clothes-closet-intercom-closet-1");
  copy["babyz-closet-grab"]({detail: pointer});
  assert.deepEqual([page.own.ownerSVGElement.display, copy.transform], ["none", "translate(100 100)"]);
  copy.pointerup(pointer);
  advance();
  pagehide();
  assert.deepEqual(JSON.parse(records.get("babyz:Clothes Closet:toys")), {away: [], copies: [copy.id]});
  assert.equal(records.get(key), original);
  putBack(copy, clock, advance);
  assert.deepEqual(page.toys, [page.own]);
  assert.deepEqual([...records], [[key, original]]);
});

test("new cabinet toys draw their own size even when their model is a toy in the room", () => {
  for (const [kind, original, low, roll] of [["ducky", 35, 35, 5], ["ducky", 35, 35, 6], ["rag", 13, 10, 0],
                                           ["blue-brush", 46, 40, 10], ["duo-ball", 39, 35, 10],
                                           ["star-ball", 50, 40, 0], ["rattle", 41, 40, 9]]) {
    const records = new Map();
    const rest = kind === "rattle" ? "Turn" : "RestingA";
    const frames = toyGroups([rest, 1], ["GrabbedA", 1]);
    if (rest === "Turn") Object.assign(frames[0][1], {"data-hold": "0,0", "data-roll": "0"});
    const page = framedPlayroom(kind, frames, rest + " 0");
    const model = page.own;
    const draws = [];
    Object.assign(model.dataset, {toySize: String(original), toyAdjectives: Array(39).fill(-1).join(",")});
    const {clock} = clockWith(keptIn(records), () => (draws.shift() ?? 0) / 32768);
    bindNurseryToy(model, clock);
    draws.push(roll * 4);
    const copy = takeCopy(page, clock);
    const size = toy => [toy.dataset.toySize, toy.dataset.toyAdjectives.split(",")[8]];
    assert.deepEqual(size(model), [String(original), String(original)]);
    assert.deepEqual(size(copy), [String(low + roll), String(low + roll)], kind);
    assert.deepEqual(draws, []);
  }
});

test("a variable-size room toy and its shelf copies reload their own sizes without changing the original placement", () => {
  const record = {rect: [40, 90, 76, 126], friction: 28, elasticity: 15};
  const id = "playroom-ducky", copy = id + "-closet-1";
  for (const [saved, expected] of [[{size: 45}, "45"], [{}, "35"], [{size: 140}, "35"]]) {
    const page = playroomPage("ducky");
    page.own.dataset.toySize = "35";
    const records = new Map([
      ["babyz:Playroom:toys", JSON.stringify({away: [], copies: [copy]})],
      ["babyz:Playroom:toy:" + copy, JSON.stringify({...record, ...saved})],
    ]);
    const {clock} = clockWith(keptIn(records), () => 24 / 32768);
    bindMovableToys(page.doc, clock);
    assert.equal(page.doc.getElementById(copy).dataset.toySize, expected);
    assert.equal(page.own.dataset.toySize, "35");
  }
  const page = playroomPage("ducky");
  page.own.dataset.toySize = "35";
  const records = new Map([["babyz:Playroom:toy:" + id, JSON.stringify({...record, size: 41, adjectives: [35, 65, 90, 15, 35]})]]);
  bindMovableToys(page.doc, clockWith(keptIn(records), () => assert.fail("a saved size drew again")).clock);
  assert.equal(page.own.dataset.toySize, "41");
});

test("a restored Beach Ball gives fresh closet copies the stock gravity and floor offset", () => {
  const frames = toyGroups(["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1]);
  const page = framedPlayroom("beach-ball", frames, "RestingA 0");
  const values = Array(39).fill(-1);
  values[21] = 30;
  values[22] = 0;
  Object.assign(page.own.dataset, {gravity: "30", toyAdjectives: values.join()});
  const saved = JSON.stringify({rect: [20, 80, 56, 116], gravity: 25, floorOffset: -2});
  const {clock} = clockWith(keptIn(new Map([["babyz:Playroom:toy:" + page.own.id, saved]])), () => 0);
  bindNurseryToy(page.own, clock);
  const motion = ({dataset}) => [dataset.gravity, dataset.floorOffset, ...dataset.toyAdjectives.split(",").slice(21, 23)];
  const copy = takeCopy(page, clock);
  assert.deepEqual(motion(page.own), ["25", "-2", "25", "-2"]);
  assert.deepEqual(motion(copy), ["30", "0", "30", "0"]);
});

test("a Beach Ball from the Playroom closet keeps its bounce and goes back without moving the Back Yard's ball", () => {
  const yard = "babyz:Back Yard:toy:back-yard-beach-ball";
  const saved = JSON.stringify({rect: [12, 26, 48, 62], friction: 10, elasticity: 98});
  const records = new Map([[yard, saved]]);
  const store = {...keptIn(records), removeItem: key => records.delete(key)};
  let word = 0;
  const {clock, pagehide} = clockWith(store, () => word / 32768);
  const frames = toyGroups(["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["UsedG", 2], ["UsedH", 1], ["UsedA", 1]);
  const page = framedPlayroom("beach-ball", frames, "RestingA 0");
  page.own.ownerSVGElement.setAttribute("display", "none");
  const initial = {toySize: "100", gravity: "30", toyAdjectives: Array(39).fill(-1).join()};
  Object.assign(page.own.dataset, initial);
  bindNurseryToy(page.own, clock);
  word = 8;
  const copy = takeCopy(page, clock);
  assert.equal(page.own.dataset.toyAdjectives.split(",")[26], "90");
  assert.equal(copy.dataset.toyAdjectives.split(",")[26], "92");
  assert.deepEqual(page.shown(copy), ["GrabbedA 0"]);
  assert.deepEqual([copy.dataset.toySize, copy.dataset.gravity], ["100", "30"]);
  const hand = {...HAND, clientX: 216, clientY: 244};
  copy.listeners.pointermove(hand);
  copy.listeners.pointerup({...hand, timeStamp: 31});
  pagehide();
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toys")), {away: [], copies: [copy.id]});
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:" + copy.id)),
                   {rect: [88, 154, 124, 190], friction: 10, elasticity: 92, adjectives: [17, 47, 47, 92, 92, 92]});

  const second = playroomPage("beach-ball"), reload = clockWith(store, () => 0);
  second.own.ownerSVGElement.display = "none";
  Object.assign(second.own.dataset, initial);
  bindMovableToys(second.doc, reload.clock);
  const restored = second.doc.getElementById(copy.id);
  assert.equal(restored.dataset.toyAdjectives, copy.dataset.toyAdjectives);
  assert.equal(restored.transform, "translate(88 154)");
  putBack(restored, reload.clock, reload.advance);
  assert.deepEqual(second.toys, [second.own]);
  assert.deepEqual([...records], [[yard, saved]]);
});

test("a toy from the closet shows only its own frames, whatever frame the room's toy was left on", () => {
  // A gentle drop on the floor leaves the room's ball on DroppedA, and a beat leaves the Drum on its last Beats frame.
  const used = Array.from("ABCDEFGH", letter => ["Used" + letter, 1]);
  for (const [kind, frames, play, left] of [
    ["star-ball", toyGroups(["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ...used), own => {
      own.listeners.pointerdown({...HAND, clientX: 228, clientY: 244});
      own.listeners.pointerup({...HAND, clientX: 228, clientY: 244});
    }, ["DroppedA 0"]],
    // A press on the Drum's head, the top of its draw rectangle (100, 154)-(136, 190), beats it without a lift.
    ["drum", toyGroups(["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["Beats", 2]), (own, advance) => {
      own.listeners.pointerdown({...HAND, clientX: 110, clientY: 160});
      advance();
    }, ["Beats 1"]],
  ]) {
    const {clock, advance} = clockWith(keptIn(new Map()), () => 0);
    const page = framedPlayroom(kind, frames, "RestingA 0");
    bindNurseryToy(page.own, clock);
    play(page.own, advance);
    assert.deepEqual(page.shown(page.own), left, kind);
    // The copy in the hand shows its grabbed frame alone, as a toy picked up from its rest does.
    const copy = takeCopy(page, clock);
    assert.deepEqual([page.shown(copy), page.shown(page.own)], [["GrabbedA 0"], left], kind);
  }
});

test("a Rattle from the closet starts at the resting roll the page prepared, not at the roll the room's Rattle shows", () => {
  const {clock, advance} = clockWith(keptIn(new Map()), () => 0);
  const turns = Array.from({length: 256}, (_, index) => index - 128).map(roll =>
    [roll, {"data-toy-frame": "Turn", "data-roll": String(roll), "data-hold": "0,0"}]);
  const page = framedPlayroom("rattle", turns, -64);
  bindNurseryToy(page.own, clock);
  // Enter lifts the room's Rattle, which swings in the next update, and Enter puts it down still turning.
  const enter = {key: "Enter", repeat: false, preventDefault() {}};
  page.own.listeners.keydown(enter);
  advance();
  page.own.listeners.keydown(enter);
  assert.deepEqual(page.shown(page.own), [-63]);
  // The grab keeps the copy's roll: the resting roll of -64 that the page prepared.
  const copy = takeCopy(page, clock);
  assert.deepEqual([page.shown(copy), page.shown(page.own)], [[-64], [-63]]);
});

// Each template holds only the groups used by that copy. The model itself has no visible frame.
function tossDiaper(dirty, dy, y = 50) {
  const {clock, advance, pending} = clockWith(keptIn(new Map()), () => 0);
  const toy = dirty ? "dirty-white-diaper" : "white-diaper", suffix = dirty ? "Dirty" : "A";
  const page = framedPlayroom(toy, toyGroups(["Dropped" + suffix, 2], ["Grabbed" + suffix, 1],
                                           ["Resting" + suffix, 1]), null);
  page.own.dataset.garment = "White Diaper";
  const template = {content: {querySelector: () => page.own}, after: view => page.own.ownerSVGElement.after(view)};
  const scene = {querySelectorAll: selector => selector === "template[data-toy-models]" ? [template] : []};
  assert.equal(tossGarment(page.doc, {scene, toy, point: [150, y], dx: 0, dy}, clock), true);
  const copy = page.doc.getElementById(page.own.id + "-closet-1");
  assert.deepEqual(page.shown(page.own), []);
  const sounds = () => page.events.map(event => event.type).filter(type => /-(pickup|drop|contact)$/.test(type));
  const releases = () => page.events.filter(event => event.type === "babyz-event-to-all").map(event => event.detail.event);
  return {copy, advance, pending, sounds, releases, shown: () => page.shown(copy)};
}

test("the tub plays the pickup and the flat garment's drop frames without a hand release", () => {
  const {copy, advance, pending, sounds, releases, shown} = tossDiaper(false, 25, 120);
  assert.deepEqual([copy.attributes.transform, shown()], ["translate(132 102)", ["DroppedA 0"]]);
  advance();
  assert.deepEqual(shown(), ["DroppedA 1"]);
  for (let update = 1; update < 20; update++) advance();
  assert.deepEqual([copy.attributes.transform, shown(), pending()], ["translate(132 163)", ["RestingA 0"], 0]);
  assert.deepEqual([sounds(), releases()], [["babyz-garment-pickup"], []]);
});

test("a dirty diaper from the tub plays its dirty frames and only a slow release adds a drop sound", () => {
  for (const speed of [29, 30]) {
    const {advance, sounds, releases, shown} = tossDiaper(true, speed);
    const start = speed < 30 ? ["babyz-garment-pickup", "babyz-garment-drop"] : ["babyz-garment-pickup"];
    assert.deepEqual([shown(), sounds(), releases()], [["DroppedDirty 0"], start, [speed < 30 ? 3 : 5]]);
    advance();
    assert.deepEqual(shown(), ["DroppedDirty 1"]);
    advance();
    assert.deepEqual(shown(), ["RestingDirty 0"]);
    advance();
    assert.deepEqual(sounds(), [...start, "babyz-garment-contact"]);
  }
});

test("a model the tub tosses out starts upright and turns on a fast bounce", () => {
  const page = playroomPage("hat", "Hat", {ready: true}), sounds = [];
  page.doc.addEventListener("babyz-garment-pickup", event => sounds.push(event.type));
  const {clock, advance} = clockWith(keptIn(new Map()), () => 0);
  const scene = {querySelectorAll: page.doc.querySelectorAll};
  assert.equal(tossGarment(page.doc, {scene, toy: "hat", point: [168, 50], dx: 38, dy: 25}, clock), true);
  const roll = () => page.toys[0].querySelectorAll('[data-toy-frame="Turn"]')
    .filter(frame => !frame.getAttribute("display")).map(frame => Number(frame.getAttribute("data-roll")));
  assert.deepEqual([roll(), sounds], [[0], ["babyz-garment-pickup"]]);
  advance();
  assert.deepEqual(roll(), [0]);
  advance();
  assert.deepEqual(roll(), [-16]);
});

test("the module's copies on one page bind each movable toy once", () => {
  const toys = [ballToy("star-ball", {toyKind: "star-ball"}),
                ballToy("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"})];
  const doc = {
    querySelectorAll(selector) {
      assert.equal(selector, ".movable-toy [role=button]:not([data-bound])");
      return toys.filter(toy => !("bound" in toy.dataset));
    },
  };
  const {clock} = clockWith(undefined, () => 0);
  bindMovableToys(doc, clock);
  bindMovableToys(doc, clock);
  assert.deepEqual(toys.map(toy => [toy.dataset.bound, toy.listeners.pointerdown]), [["", 1], ["", 1]]);
});

// A Kitchen whose Cracker Box rests at (100, 100) with the hidden models of its four crackers, and whose Cookie Jar
// rests there too with the hidden model of its cookie, in page order. A toy's view clones as in playroomPage. An
// event a toy raises runs the toy's own listener and bubbles to the room's scene, where a box listens for a treat let
// go over it. The jar's RestingA, GrabbedA and DroppedA frames span (0, 34)-(36, 100), and its FloorLidOpen frame, the
// raised lid, (0, 0)-(36, 100).
function kitchenBoxPage(sounds, travelling = false) {
  const toys = [], doc = new EventTarget();
  function room(name) {
    return Object.assign(new EventTarget(), ballScene(), {
      dataset: {room: name}, append(view) { view.parentElement = this; },
      querySelectorAll(selector) {
        const [, kind] = /data-toy-kind="([\w-]+)"/.exec(selector) ?? [];
        return toys.filter(each => each.closest(".scene") === this && each.dataset.toyKind === kind &&
                            !each.id.includes("-closet-"));
      },
    });
  }
  const scene = room("Kitchen"), family = room("Family Room");
  const rooms = [scene, family].map(area => ({dataset: area.dataset, querySelector: () => area}));
  const chest = ["babyz-chest", "chest-picture-cracker-box", "chest-picture-cookie-jar"];
  doc.getElementById = id => travelling && chest.includes(id) ? {} : toys.find(toy => toy.id === id) ?? null;
  doc.querySelectorAll = selector => selector === "section.house-room" ? rooms :
    selector === ".movable-toy [role=button]" ? [...toys] : [];
  function made(id, dataset) {
    const toy = ballToy(id, dataset);
    scene.append(toy.ownerSVGElement);
    Object.assign(toy, {
      ownerDocument: doc, closest: () => toy.ownerSVGElement.parentElement, removeAttribute(key) { delete this[key]; },
      dispatchEvent(event) {
        sounds.push(event.type);
        if (typeof this[event.type] === "function") this[event.type](event);
        if (event.bubbles) {
          this.closest(".scene").dispatchEvent(event);
          doc.dispatchEvent(event);
        }
      },
    });
    Object.assign(toy.ownerSVGElement, {
      querySelector: () => toy,
      setAttribute(key, value) { this[key] = value; },
      getAttribute(key) { return this[key]; },
      removeAttribute(key) { delete this[key]; },
      cloneNode() {
        const {bound, ...rest} = toy.dataset;
        return made(toy.id, rest).ownerSVGElement;
      },
      after(view) { toys.splice(toys.indexOf(toy) + 1, 0, view.querySelector()); },
      remove() { toys.splice(toys.indexOf(toy), 1); },
    });
    return toy;
  }
  const box = made("kitchen-cracker-box", {toyKind: "cracker-box", room: "Kitchen"});
  box.transform = "translate(100 100)";
  const crackers = [1, 2, 3, 4].map(n => made("kitchen-cracker-" + n,
                                             {toyKind: "cracker", room: "Kitchen", edible: "100"}));
  for (const cracker of crackers) cracker.ownerSVGElement.display = "none";
  const jar = made("kitchen-cookie-jar", {toyKind: "cookie-jar", room: "Kitchen"});
  jar.transform = "translate(100 100)";
  const jarFrames = [["RestingA", 34], ["GrabbedA", 34], ["DroppedA", 34], ["FloorLidOpen", 0]].map(([group, y]) => ({
    group, attributes: {x: "0", y: String(y), width: "36", height: String(100 - y),
                        ...(group === "RestingA" ? {} : {display: "none"})},
    getAttribute(key) { return this.attributes[key] ?? null; },
    setAttribute(key, value) { this.attributes[key] = String(value); },
    removeAttribute(key) { delete this.attributes[key]; },
  }));
  jar.querySelectorAll = selector => jarFrames.filter(({group}) => selector === `[data-toy-frame="${group}"]`);
  const lid = () => jarFrames.filter(({attributes}) => !("display" in attributes)).map(({group}) => group);
  const cookie = made("kitchen-cookie", {toyKind: "cookie", room: "Kitchen", edible: "100"});
  cookie.ownerSVGElement.display = "none";
  toys.push(box, ...crackers, jar, cookie);
  return {doc, box, crackers, jar, lid, cookie, scene, family};
}

function snackModels(travelling = true) {
  const {doc, box, crackers, jar, cookie} = kitchenBoxPage([], travelling);
  const find = doc.querySelectorAll;
  doc.querySelectorAll = selector => selector === "[data-toy-module]" ? [box, jar] : find(selector);
  box.dataset.toyModule = "Cracker Box";
  Object.assign(jar.dataset, {toyModule: "Cookie Jar", closetModel: ""});
  for (const toy of [box, ...crackers, jar, cookie]) {
    toy.querySelector = selector => selector === "[data-toy-rest]" ? toy.querySelectorAll('[data-toy-frame="RestingA"]')[0] : null;
  }
  return doc;
}

function snackRecord(name, number, x, type = 55) {
  const record = roomRecord(name, [x, 160, x + 36, 196], {type: number, friction: 31, elasticity: 17, gravity: 45});
  record.setInt32(0x228, type, true);
  record.setInt32(0x240, type === 55 ? 8 : 100, true);
  return record;
}

test("Restore keeps loose crackers and cookies as separate edible copies in their saved rooms", async () => {
  const kitchen = roomFile("Kitchen", snackRecord("Cracker Box", 3, 20), snackRecord("Cracker Box", 3, 90),
    snackRecord("Cookie Jar", 1, 160));
  const family = roomFile("Family Room", snackRecord("Cracker Box", 3, 60));
  const {changes, skipped} = await roomToyPlan(snackModels(), [kitchen, family], new Map());
  assert.equal(skipped, 0);
  const ids = JSON.parse(changes.get("babyz:Kitchen:toys")).copies;
  assert.deepEqual(ids, ["kitchen-cracker-3-closet-1", "kitchen-cracker-3-closet-2", "kitchen-cookie-closet-1",
    "kitchen-cracker-3-closet-3"]);
  await assert.rejects(roomToyPlan(snackModels(), [family, kitchen], new Map(changes)), /No new toys/);
  const store = {...keptIn(changes), removeItem: key => changes.delete(key)};
  const {clock} = clockWith(store, () => 0);
  const page = kitchenBoxPage([], true);
  for (const toy of [...page.crackers, page.cookie, page.box]) bindNurseryToy(toy, clock);
  restoreMembership(page.doc, clock);
  const copies = ids.map(id => page.doc.getElementById(id));
  assert.deepEqual(copies.map(toy => toy.transform), [20, 90, 160, 60].map(x => `translate(${x} 160)`));
  assert.deepEqual(copies.map(toy => toy.closest(".scene").dataset.room), ["Kitchen", "Kitchen", "Kitchen", "Family Room"]);
  for (const toy of copies) {
    assert.notEqual(toy.ownerSVGElement.display, "none");
    assert.deepEqual([toy.dataset.toySize, toy.dataset.edible, toy.dataset.gravity], ["8", "100", "45"]);
  }
  assert.equal(page.crackers[2].ownerSVGElement.display, "none");
  copies[0].pointerdown({...HAND, clientX: 32, clientY: 172});
  assert.equal(page.scene.dataset.heldToy, ids[0]);
  letGo(copies[0], 400, 392);
  assert.equal(page.doc.getElementById(ids[0]), null);
  copies[2].pointerdown({...HAND, clientX: 172, clientY: 172});
  page.doc.dispatchEvent(new CustomEvent("babyz-treat-eaten", {detail: {toy: ids[2]}}));
  assert.equal(page.doc.getElementById(ids[2]), null);
  assert.deepEqual(JSON.parse(changes.get("babyz:Kitchen:toys")).copies, [ids[1], ids[3]]);
});

test("Restore distinguishes class-zero containers from loose treats and skips mismatched records", async () => {
  const kitchen = roomFile("Kitchen", snackRecord("Cracker Box", 0, 10, 53), snackRecord("Cookie Jar", 0, 50, 53),
    snackRecord("Cracker Box", 1, 90), snackRecord("Cracker Box", 4, 130), snackRecord("Cracker Box", 5, 150),
    snackRecord("Cookie Jar", 2, 90), snackRecord("Cracker Box", 2, 10, 53), snackRecord("Cookie Jar", 0, 110),
    snackRecord("Rattle", 1, 90));
  const {changes, skipped} = await roomToyPlan(snackModels(), [kitchen], new Map());
  assert.equal(skipped, 5);
  assert.ok(changes.has("babyz:Kitchen:toy:kitchen-cracker-box"));
  assert.deepEqual(JSON.parse(changes.get("babyz:Kitchen:toys")).copies,
    ["kitchen-cookie-jar-closet-1", "kitchen-cracker-1-closet-1", "kitchen-cracker-4-closet-1"]);
  const family = roomFile("Family Room", snackRecord("Cookie Jar", 1, 100));
  await assert.rejects(roomToyPlan(snackModels(false), [family], new Map()), /No new toys/);
});

test("a press on the Cracker Box's top gives the hand a cracker of the class it drew, and the box makes the next", () => {
  const records = new Map(), sounds = [], draws = [];
  const store = {...keptIn(records), removeItem: key => records.delete(key)};
  const {clock, advance} = clockWith(store, () => (draws.shift() ?? 0) / 32768);
  const page = kitchenBoxPage(sounds);
  for (const cracker of page.crackers) bindNurseryToy(cracker, clock);
  // The box draws its friction, 28 + 1, and its bounce, 5 + 2, and then the class of its first treat: rand2(1, 4) with
  // (8 >> 2) % 4 = 2 gives the third cracker.
  draws.push(0, 4, 0, 0, 8, 8);
  bindNurseryToy(page.box, clock);
  // Its band is the top 25 rows. After all seven treat draws, the box draws the next class.
  assert.ok(page.crackers.every(toy => toy.dataset.toySize === undefined));
  draws.push(20, 0, 0, 0, 0, 0, 0, 4);
  page.box.pointerdown({...HAND, clientX: 110, clientY: 124});
  const cracker = page.doc.getElementById("kitchen-cracker-3-closet-1");
  assert.equal(cracker.dataset.toySize, "10");
  // The hand holds the cracker by (300, 300), and the box stays where it is.
  assert.deepEqual([page.scene.dataset.heldToy, cracker.transform, cracker.dataset.edible, page.box.transform],
                   ["kitchen-cracker-3-closet-1", "translate(-190 -176)", "100", "translate(100 100)"]);
  assert.notEqual(page.box["aria-pressed"], "true");
  assert.deepEqual(sounds, ["babyz-closet-grab", "babyz-cracker-pickup", "babyz-cracker-box-drop"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:toys")), {away: [], copies: ["kitchen-cracker-3-closet-1"]});
  // Let go slowly away from the band, where the hand took it, the cracker stays in the room, clipped to its left top
  // corner, with the friction and bounce it drew.
  sounds.length = 0;
  cracker.pointerup({...HAND, clientX: 110, clientY: 124});
  assert.deepEqual(sounds, ["babyz-treat-drop", "babyz-cracker-drop"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:toy:kitchen-cracker-3-closet-1")),
                   {rect: [0, 0, 36, 36], size: 10, friction: 28, elasticity: 15, adjectives: [5, 90, 90, 15]});
  advance();
  // Let go slowly with its draw point, (118, 110), in the band, it goes inside: the box deletes it, and the room keeps
  // neither the copy nor its place.
  cracker.pointerdown({...HAND, clientX: 400, clientY: 392});
  sounds.length = 0;
  cracker.pointerup({...HAND, clientX: 400, clientY: 392});
  assert.deepEqual(sounds, ["babyz-treat-drop", "babyz-cracker-drop"]);
  assert.equal(page.doc.getElementById("kitchen-cracker-3-closet-1"), null);
  assert.deepEqual([records.has("babyz:Kitchen:toys"), records.has("babyz:Kitchen:toy:kitchen-cracker-3-closet-1")],
                   [false, false]);
  // The next press on the band gives the second cracker.
  page.box.pointerdown({...HAND, clientX: 135, clientY: 100});
  assert.equal(page.scene.dataset.heldToy, "kitchen-cracker-2-closet-1");
});

test("a press on the Cracker Box below its top lifts the box by (300, 300) with the friction and bounce it drew", () => {
  const records = new Map(), sounds = [], draws = [];
  const {clock} = clockWith(keptIn(records), () => (draws.shift() ?? 0) / 32768);
  const page = kitchenBoxPage(sounds);
  for (const cracker of page.crackers) bindNurseryToy(cracker, clock);
  draws.push(0, 4, 0, 0, 8, 8);
  bindNurseryToy(page.box, clock);
  page.box.pointerdown({...HAND, clientX: 110, clientY: 125});
  assert.deepEqual([page.scene.dataset.heldToy, page.box.transform], ["kitchen-cracker-box", "translate(-190 -175)"]);
  page.box.pointerup({...HAND, clientX: 110, clientY: 125});
  // A treat box cannot take itself back.
  assert.deepEqual(sounds, ["babyz-cracker-box-pickup", "babyz-cracker-box-drop"]);
  const {friction, elasticity} = JSON.parse(records.get("babyz:Kitchen:toy:kitchen-cracker-box"));
  assert.deepEqual([friction, elasticity], [29, 7]);
});

// A slow release where the hand moved to: the release comes an update after the hand's last move there.
function letGo(toy, x, y) {
  toy.pointermove({...HAND, clientX: x, clientY: y});
  toy.pointerup({...HAND, clientX: x, clientY: y, timeStamp: 31});
}

test("only the open Cookie Jar on the floor can stop a Cracker Box from going back into the closet", () => {
  for (const state of ["open", "closed", "hidden", "held", "tray"]) {
    const {clock} = clockWith(keptIn(new Map()), () => 0);
    const {doc, scene, box, jar} = kitchenBoxPage([]);
    const find = scene.querySelector;
    scene.querySelector = selector => selector === ".closet-contents[data-keeps]" ? {} : find(selector);
    let asked = false;
    doc.addEventListener("babyz-closet-drop", event => { asked = true; event.preventDefault(); });
    for (const toy of [box, jar]) bindNurseryToy(toy, clock);
    if (state !== "closed") jar.pointerdown({...HAND, clientX: 110, clientY: 166});
    if (state === "hidden") jar.ownerSVGElement.display = "none";
    if (state === "held") jar.dataset.babyHolder = "1";
    if (state === "tray") jar.dataset.chairSlot = "1";
    box.pointerdown({...HAND, clientX: 110, clientY: 125});
    // (118, 150) lies in the open jar's band and the dropped box's own band.
    letGo(box, 400, 432);
    assert.equal(asked, state !== "open", state);
    assert.equal(box.ownerSVGElement.display === "none", state !== "open", state);
  }
});

for (const [kind, lift, take, x, y] of [["box", 125, 124, 400, 392], ["jar", 180, 140, 415, 440]]) {
  test(`the Kitchen's ${kind} gives and takes snacks where the chest left it, including after a reload`, () => {
    const records = new Map();
    const open = () => {
      const store = {...keptIn(records), removeItem: key => records.delete(key)};
      const time = clockWith(store, () => 0);
      const page = kitchenBoxPage([], true);
      page.doc.addEventListener("babyz-chest-drop", ({detail}) => {
        assert.equal(detail.toy, page[kind]);
        if (detail.point[0] < 80) detail.slot = 0;
      });
      for (const toy of [...page.crackers, page.cookie, page[kind]]) bindNurseryToy(toy, time.clock);
      restoreMembership(page.doc, time.clock);
      return {...page, ...time};
    };
    const page = open(), container = page[kind];
    container.pointerdown({...HAND, clientX: 110, clientY: lift});
    letGo(container, 340, 400);
    assert.equal(container.dataset.chestSlot, "0");
    const hand = {...HAND, clientX: 400, clientY: 400};
    container.dispatchEvent(new CustomEvent("babyz-chest-take", {detail: {scene: page.family, pointer: hand}}));
    letGo(container, 400, 400);
    assert.equal(container.closest(".scene"), page.family);
    const snack = room => {
      const bin = room[kind];
      const press = {...HAND, clientX: 110, clientY: take, target: bin};
      if (kind === "jar" && !room.lid().includes("FloorLidOpen")) bin.pointerdown(press);
      bin.pointerdown(press);
      assert.equal(room.scene.dataset.heldToy, undefined);
      const toy = room.doc.getElementById(room.family.dataset.heldToy);
      assert.equal(toy.dataset.toyKind, kind === "jar" ? "cookie" : "cracker");
      assert.equal(toy.closest(".scene"), room.family);
      return toy;
    };
    const returned = snack(page);
    letGo(returned, x, y);
    assert.equal(page.doc.getElementById(returned.id), null);
    const loose = snack(page);
    letGo(loose, 450, 450);
    page.pagehide();
    const again = open();
    assert.equal(again[kind].closest(".scene"), again.family);
    assert.equal(again.doc.getElementById(loose.id).closest(".scene"), again.family);
    const eaten = snack(again);
    again.doc.dispatchEvent(new CustomEvent("babyz-treat-eaten", {detail: {toy: eaten.id}}));
    assert.equal(again.family.dataset.heldToy, undefined);
    assert.equal(again.doc.getElementById(eaten.id), null);
    assert.deepEqual(JSON.parse(records.get("babyz:Kitchen:toys")).copies, [loose.id]);
  });
}

test("the Cookie Jar's top opens and shuts its lid, and only the open jar gives the hand its cookie", () => {
  const records = new Map(), sounds = [], draws = [];
  const store = {...keptIn(records), removeItem: key => records.delete(key)};
  const {clock} = clockWith(store, () => (draws.shift() ?? 0) / 32768);
  const page = kitchenBoxPage(sounds);
  bindNurseryToy(page.cookie, clock);
  // The jar draws its friction, 28 + 1, and its bounce, 5 + 2, and no class for its one cookie.
  draws.push(0, 4, 0, 0, 8, 12);
  bindNurseryToy(page.jar, clock);
  assert.deepEqual(draws, [12]);
  draws.length = 0;
  // Shut, the jar's draw rectangle is (100, 134)-(136, 200), and a press in its upper half, above row 167, opens the
  // lid without a sound. Open, the rectangle is (100, 100)-(136, 200).
  page.jar.pointerdown({...HAND, clientX: 110, clientY: 166});
  assert.deepEqual([page.lid(), sounds, page.scene.dataset.heldToy], [["FloorLidOpen"], [], undefined]);
  // Below the top third, from row 133 for 30 rows, a press takes the cookie out by its hold anchor (315, 308). The jar
  // makes the next cookie with a drop's foley and keeps its lid open.
  page.jar.pointerdown({...HAND, clientX: 110, clientY: 140});
  const cookie = page.doc.getElementById("kitchen-cookie-closet-1");
  assert.equal(cookie.dataset.toySize, "5");
  assert.deepEqual([page.scene.dataset.heldToy, cookie.transform, page.lid()],
                   ["kitchen-cookie-closet-1", "translate(-205 -168)", ["FloorLidOpen"]]);
  assert.deepEqual(sounds, ["babyz-closet-grab", "babyz-cookie-pickup", "babyz-cookie-jar-drop"]);
  // Let go slowly with its draw point, (118, 150), in the open jar's band, the cookie goes back in.
  sounds.length = 0;
  letGo(cookie, 415, 440);
  assert.deepEqual(sounds, ["babyz-treat-drop", "babyz-cookie-drop"]);
  assert.equal(page.doc.getElementById("kitchen-cookie-closet-1"), null);
  assert.equal(records.has("babyz:Kitchen:toys"), false);
  // The next cookie, let go where the hand took it, stays in the room at its left top corner.
  page.jar.pointerdown({...HAND, clientX: 110, clientY: 140});
  const second = page.doc.getElementById("kitchen-cookie-closet-1");
  second.pointerup({...HAND, clientX: 110, clientY: 140});
  assert.equal(second.transform, "translate(0 0)");
  // A press in the top third shuts the lid without a sound, and a shut jar takes no treat: the cookie let go where the
  // open jar took the first one stays in the room.
  sounds.length = 0;
  page.jar.pointerdown({...HAND, clientX: 110, clientY: 132});
  assert.deepEqual([page.lid(), sounds], [["RestingA"], []]);
  second.pointerdown({...HAND, clientX: 415, clientY: 440});
  second.pointerup({...HAND, clientX: 415, clientY: 440});
  assert.equal(page.doc.getElementById("kitchen-cookie-closet-1"), second);
  assert.equal(second.transform, "translate(100 132)");
});

test("the Cookie Jar is lifted by its lower half while shut and anywhere below the lid's third while open", () => {
  const sounds = [];
  const {clock, advance} = clockWith(keptIn(new Map()), () => 0);
  const page = kitchenBoxPage(sounds);
  bindNurseryToy(page.cookie, clock);
  bindNurseryToy(page.jar, clock);
  // Shut, the grab rectangle is the lower half, (100, 167)-(136, 200), so a press on row 167 lifts the jar by
  // (300, 300).
  page.jar.pointerdown({...HAND, clientX: 110, clientY: 167});
  assert.deepEqual([page.scene.dataset.heldToy, page.jar.transform, page.lid()],
                   ["kitchen-cookie-jar", "translate(-190 -133)", ["GrabbedA"]]);
  page.jar.pointercancel({...HAND});
  assert.deepEqual([page.scene.dataset.heldToy, page.jar.transform, page.lid()],
                   [undefined, "translate(100 100)", ["RestingA"]]);
  // Open, the grab rectangle is the whole draw rectangle: a press below the band, on row 170, lifts the jar. The jar
  // in the hand has its lid shut, so it drops to RestingA.
  page.jar.pointerdown({...HAND, clientX: 110, clientY: 166});
  page.jar.pointerdown({...HAND, clientX: 110, clientY: 170});
  assert.deepEqual([page.scene.dataset.heldToy, page.jar.transform, page.lid()],
                   ["kitchen-cookie-jar", "translate(-190 -130)", ["GrabbedA"]]);
  page.jar.pointerup({...HAND, clientX: 110, clientY: 170});
  advance();
  assert.deepEqual([page.lid(), sounds],
                   [["RestingA"], ["babyz-cookie-jar-pickup", "babyz-cookie-jar-pickup", "babyz-cookie-jar-drop"]]);
});
