// The glance (babyz/live-drawing.md#the-glance): how the baby notices the player, other babies and the toys
// near it, and how long it looks at them (web/babyz/entry-playback.mjs attend), on a document model of the pose view
// that tools/babyz/pose_preview.py prepares.
import assert from "node:assert/strict";
import test from "node:test";
import {bindBabyPicking, createBabyState} from "../../web/babyz/entry-playback.mjs";
import {lookList} from "./looks-fixture.mjs";

// The pose view's groups, each with its frames and the states it plays between: the landing, the frames of the goal
// drawn after it, action 2 in state 24 and the reach, with which the baby stays on the floor.
const GROUPS = {"landing-": [2, "6,3"], "planner-": [2, "3,24"], "crib-sit-": [1, "24,24"], "reach-": [1, "30,30"],
                "reach-24-3-": [1, "24,3"], "reach-3-30-": [1, "3,30"], "reach-30-3-": [1, "30,3"]};
// Word 396, a 99, fails every chance. The glance draws its span with it, rand2(28, 56) giving 40 updates, and then the
// wait, 70 + rand2(-1, 4) x 14 giving 98.
const NO = 396, YES = 0;

// A room 1024 by 768 with its floor at y 600. Every frame has ball 81 at its origin, 24 pixels wide. Let go at
// (500, 590) the baby lands where it is, so its draw rectangle is (483, 573) to (517, 607). Each draw takes the next of
// `words`, and NO once they are used up. The toys are 20 pixels square, each with the middle of its rectangle at the
// point given for it. `eyes` is false on a page whose pose view does not give the lids' colors.
function room({toys = {}, eyes = true, voice = false, shared} = {}) {
  const handlers = {}, words = [];
  const random = () => words.shift() ?? NO;
  const toy = (id, [x, y]) => {
    const image = {getAttribute: key => ({x: "-10", y: "-10", width: "20", height: "20"})[key] ?? null};
    return {id, dataset: {toyKind: "ball", toySize: "50"}, hidden: false, place: [x, y],
            getAttribute(key) { return key === "transform" ? `translate(${this.place.join(" ")})` : null; },
            closest(selector) { return selector === '[display="none"]' && this.hidden ? this : null; },
            querySelectorAll: () => [image]};
  };
  const shelf = Object.entries(toys).map(([id, at]) => toy(id, at));
  const scene = shared ?? {
    dataset: {}, addEventListener: (type, handler) => { handlers[type] = handler; }, querySelector: () => null,
    querySelectorAll: selector => selector.startsWith(".movable-toy") ? shelf.filter(each => !each.hidden) : [],
    setPointerCapture() {},
  };
  const overlay = {
    getScreenCTM: () => ({inverse: () => ({left: 0, top: 0})}),
    viewBox: {baseVal: {x: 0, y: 0, width: 1024, height: 768}},
    createSVGPoint: () => ({matrixTransform({left, top}) { return {x: this.x - left, y: this.y - top}; }}),
  };
  const attributes = new Map([["href", "#entry-reference-0"], ["transform", "translate(500 300)"]]);
  const place = {
    dataset: {floorCell: "1024", roomFloors: "600"}, closest: () => scene, ownerSVGElement: overlay,
    getAttribute: name => attributes.get(name) ?? null,
    setAttribute: (name, value) => attributes.set(name, String(value)),
    removeAttribute: name => attributes.delete(name),
    getScreenCTM: () => ({inverse: () => {
      const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(attributes.get("transform")).map(Number);
      return {left: x, top: y};
    }}),
  };
  const frame = extra => ({dataset: {hitBalls: "[[81,0,0,12]]", grabCenter: "0,0", holdCenter: "0,0",
                                     landingBall: "0,5", frameHeight: "24", headBall: "0,-30", handBall: "0,20",
                                     pickupSequence: "held-reference-", ...extra}});
  const nodes = {"baby-touch": {}, ...(eyes ? {"baby-eyes": {}} : {}),
                 ...Object.fromEntries(shelf.map(each => [each.id, each])),
                 ...(voice ? {"baby-voice": {dataset: {babble: Array(22).fill(27).join(",")}}} : {})};
  for (const id of ["entry-reference-0", "held-reference-0", "held-still-0", "held-moving-0"]) nodes[id] = frame({});
  for (const [prefix, [count, states]] of Object.entries(GROUPS)) {
    for (let i = 0; i < count; i++) nodes[prefix + i] = frame(i ? {} : {states});
  }
  const timers = [], {hear, looks} = lookList();
  const clock = {
    matchMedia: () => ({matches: false}),
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    Math: {random: () => random() / 32768},
  };
  const doc = {getElementById: id => nodes[id] ?? null, addEventListener() {}, dispatchEvent: hear};
  const state = createBabyState(doc, () => 0, () => null);
  if (voice) state.voice.wait = 1000;
  const binding = bindBabyPicking(doc, place, () => {}, clock, () => {}, () => {}, () => {}, () => {}, state);
  const event = (type, clientX, clientY) => ({type, clientX, clientY, pointerId: 1, isPrimary: true, button: 0,
                                              buttons: 1, target: {closest: () => null}});
  const baby = {
    state, words, looks, scene, place, binding, toy: id => nodes[id],
    point: (x, y) => handlers.pointermove(event("pointermove", x, y)),
    update() {
      assert.equal(timers.length, 1);
      timers.shift()();
    },
    // The looks of so many updates, each with the number of its update, counted from 1 after the last call.
    watch(count) {
      const seen = [];
      for (let i = 1; i <= count; i++) {
        baby.update();
        seen.push(...looks().map(each => [i, ...each]));
      }
      return seen;
    },
    lift() {
      const [, y] = /^translate\(\S+ (\S+)\)$/.exec(attributes.get("transform"));
      handlers.pointerdown(event("pointerdown", 500, Number(y)));
    },
    letGo() {
      baby.point(500, 590);
      handlers.pointerup(event("pointerup", 500, 590));
    },
    // A baby lifted and let go, whose landing has ended, and which noticed the player `since` updates ago.
    land(since = null) {
      baby.lift();
      baby.letGo();
      baby.update();
      baby.update();
      Object.assign(state.attention, {to: null, before: null, wait: 98});
      if (since === null) state.attention.noticed.clear();
      else state.attention.noticed.set("player", state.attention.clock - since);
      words.length = 0;
      looks();
    },
  };
  return baby;
}

test("with the cursor near, the baby looks at the player, then forward, and at the player again after the wait", () => {
  const baby = room();
  baby.land();
  baby.point(600, 500);
  // The glance of update 1 lasts 40 updates, and the player goes unnoticed again once more than 98 have passed.
  assert.deepEqual(baby.watch(150), [[1, "user"], [42, "forward"], [100, "user"], [141, "forward"]]);
});

test("a cursor more than 300 pixels off is noticed at a 10 percent chance", () => {
  const baby = room();
  baby.land();
  // The baby's rectangle ends at x 517, and the cursor lies at the first pixel past the margin, then at the last in it.
  baby.point(817, 590);
  assert.deepEqual(baby.watch(20), []);
  baby.words.push(YES);
  assert.deepEqual(baby.watch(1), [[1, "user"]]);
  const other = room();
  other.land();
  other.point(816, 590);
  assert.deepEqual(other.watch(1), [[1, "user"]]);
});

function playmate(baby, x) {
  const {place} = room({shared: baby.scene});
  place.setAttribute("transform", `translate(${x} 590)`);
  return place;
}

test("the player's chance comes before another baby, and the nearby cursor after it", () => {
  for (const chance of [YES, NO]) {
    const baby = room();
    baby.land();
    baby.point(600, 500);
    playmate(baby, 610);
    baby.words.push(chance);
    assert.deepEqual(baby.watch(1), chance === YES ? [[1, "user"]] : [[1, "follow", [610, 590]]]);
  }
});

test("the first baby inside the 300-pixel margin wins but the glance needs 150 pixels", () => {
  // The baby's right edge is at 517. The other baby's left edge is 17 pixels left of its centre.
  for (const [x, result] of [[834, [[1, "follow", [520, 590]]]], [833, []], [684, []],
                            [683, [[1, "follow", [683, 590]]]]]) {
    const baby = room({toys: {near: [520, 590]}});
    baby.land(0);
    playmate(baby, x);
    baby.state.ticks = 41;
    assert.deepEqual(baby.watch(1), result, String(x));
  }
});

test("the glance follows a moving playmate for a span up to 70 and remembers each baby separately", () => {
  const baby = room();
  baby.land(0);
  const first = playmate(baby, 600), next = playmate(baby, 550);
  // The first in the room wins over a closer playmate. Word 168 draws 70 from 28 through 70.
  baby.words.push(168, 20);
  baby.update();
  assert.equal(baby.state.follows, first);
  assert.deepEqual([baby.state.attention.span, baby.state.attention.wait], [70, 126]);
  first.setAttribute("transform", "translate(650 570)");
  assert.deepEqual(baby.looks(), [["follow", [650, 570]]]);
  assert.deepEqual(baby.watch(70), []);
  assert.deepEqual(baby.watch(1), [[1, "follow", [550, 590]]]);
  assert.equal(baby.state.follows, next);
  // When the second one disappears the first is still there, so its look comes back.
  next.setAttribute("display", "none");
  assert.deepEqual(baby.watch(1), [[1, "follow", [650, 570]]]);
  assert.equal(baby.state.follows, first);
});

test("hidden playmates are skipped even when they have never been noticed", () => {
  const baby = room();
  baby.land(0);
  playmate(baby, 600).setAttribute("display", "none");
  playmate(baby, 550);
  assert.deepEqual(baby.watch(1), [[1, "follow", [550, 590]]]);
});

test("a glance draws its span and then the wait", () => {
  const baby = room();
  baby.land();
  // Word 4, a 1, passes the chance of 10. Then words 0 and 0 give the shortest glance, 28, and the shortest wait, 56.
  baby.words.push(4, 0, 0);
  assert.deepEqual(baby.watch(29), [[1, "user"]]);
  assert.deepEqual([baby.state.attention.span, baby.state.attention.wait], [28, 56]);
  assert.deepEqual(baby.watch(1), [[1, "forward"]]);
});

test("in every 42nd update the baby looks at the first toy within 150 pixels, and goes on looking at it", () => {
  // The margin ends before x 667.
  const baby = room({toys: {far: [667, 590], near: [666, 590], later: [900, 590]}});
  baby.land(0);
  baby.state.ticks = 40;
  baby.toy("later").place = [520, 590];
  assert.deepEqual(baby.watch(2), [[2, "follow", [666, 590]]]);
  baby.toy("later").place = [900, 590];
  assert.equal(baby.state.follows, baby.toy("near"));
  // The end of the glance asks for no look, since the baby still follows the toy.
  assert.deepEqual(baby.watch(60), []);
  assert.equal(baby.state.attention.to, null);
  assert.equal(baby.state.follows, baby.toy("near"));
  // The next look at something else ends it, the player's once it is unnoticed.
  baby.point(600, 500);
  assert.deepEqual(baby.watch(60).slice(0, 1).map(([, kind]) => kind), ["user"]);
  assert.equal(baby.state.follows, null);
});

test("a toy noticed goes unnoticed for the wait, so the baby looks at the next one near it", () => {
  const baby = room({toys: {one: [540, 590], two: [460, 590]}});
  baby.land(0);
  baby.state.ticks = 41;
  baby.words.push(0, 20);
  // The glance lasts 28 updates and the wait is 126: at tick 84 only the second toy is unnoticed.
  assert.deepEqual(baby.watch(1), [[1, "follow", [540, 590]]]);
  assert.deepEqual([baby.state.attention.span, baby.state.attention.wait], [28, 126]);
  assert.deepEqual(baby.watch(42), [[42, "follow", [460, 590]]]);
});

test("the toy in the hand near the baby draws its look in every 5th update, noticed or not", () => {
  const baby = room({toys: {held: [560, 590]}});
  baby.land(0);
  baby.state.ticks = 1;
  baby.scene.dataset.heldToy = "held";
  baby.state.attention.noticed.set(baby.toy("held"), baby.state.attention.clock);
  assert.deepEqual(baby.watch(4), [[4, "follow", [560, 590]]]);
  baby.toy("held").place = [900, 590];
  // The glance at tick 5 lasts 40 updates. From then on the toy is too far off.
  assert.deepEqual(baby.watch(60), []);
});

test("a glance ends once the baby follows something else with its look, and before the look it had comes back", () => {
  const baby = room({toys: {mine: [300, 590]}});
  baby.land();
  baby.state.follows = baby.toy("mine");
  baby.point(600, 500);
  assert.deepEqual(baby.watch(41), [[1, "user"]]);
  // The glance over, the baby looks at the toy it followed before.
  assert.deepEqual(baby.watch(1), [[1, "follow", [300, 590]]]);
  // A baby that follows a sprite of its state's choice while it glances has ended the glance.
  baby.state.attention.noticed.clear();
  assert.deepEqual(baby.watch(1), [[1, "user"]]);
  baby.state.follows = baby.toy("mine");
  assert.deepEqual(baby.watch(1), []);
  assert.equal(baby.state.attention.to, null);
});

test("a toy that is gone ends the look at it", () => {
  const baby = room({toys: {near: [540, 590]}});
  baby.land(0);
  baby.state.ticks = 41;
  assert.deepEqual(baby.watch(1), [[1, "follow", [540, 590]]]);
  baby.toy("near").hidden = true;
  assert.deepEqual(baby.watch(1), [[1, "forward"]]);
  assert.equal(baby.state.follows, null);
});

test("a baby let go looks round at a toy near it in its first update, and one in the hand glances at nothing", () => {
  const baby = room({toys: {near: [540, 590]}});
  baby.land();
  baby.point(600, 500);
  baby.lift();
  baby.looks();
  // The hand turns the look off, and the state looks at the player only while the baby turns.
  for (let i = 0; i < 80; i++) baby.update();
  assert.equal(baby.state.attention.to, null);
  baby.state.attention.noticed.set("player", baby.state.attention.clock);
  baby.looks();
  baby.letGo();
  // The landing's frames come with a look at the player, so the toy shows only in what the baby noticed.
  baby.update();
  assert.equal(baby.state.attention.to, baby.toy("near"));
  assert.equal(baby.state.follows, null);
});

test("a heard word turns the baby to the player with its head cocked, and a no without", () => {
  const baby = room({voice: true});
  baby.land(0);
  // An unrecognized phrase: the baby is not soothed, and its sound draws follow. The head's turn, nod and tilt are
  // drawn between the glance's span and its wait.
  baby.binding.hear(0);
  const [[kind, aims]] = baby.looks();
  assert.deepEqual([kind, aims.length], ["earCock", 3]);
  assert.equal(baby.state.attention.to, "player");
  // The first no, at a percentChance(90), looks at the player. The sound that follows comes with the head cocked again.
  const told = room({voice: true});
  told.land(0);
  told.words.push(YES);
  told.binding.hear(4);
  assert.equal(told.looks()[0][0], "user");
  // It also gives the baby emotion 7 of strength 25 about nothing, in place of the one it felt.
  assert.deepEqual(told.state.emotions.map(({emotion, about, strength}) => [emotion, about, strength]),
                   [[7, null, 25]]);
});

test("an event 13 or 17 that a sprite sends turns the baby's look to the sprite's draw point", () => {
  const baby = room();
  baby.land();
  // The Back Yard's DistantDog, which lies at the room's point (0, 0), barks.
  baby.binding.pushed({event: 13, at: [0, 0]});
  assert.deepEqual(baby.looks(), [["follow", [0, 0]]]);
  baby.binding.pushed({event: 17, at: [300, 200]});
  assert.deepEqual(baby.looks(), [["follow", [300, 200]]]);
  // Other events leave the look as it is.
  baby.binding.pushed({event: 5, at: [300, 200]});
  assert.deepEqual(baby.looks(), []);
  // A toy's event, as the Floor Piano's, the Drum's and a plush's, turns the look to the toy, which it follows.
  const toys = room({toys: {piano: [700, 560]}});
  toys.land();
  toys.binding.pushed({event: 17, toy: toys.toy("piano")});
  assert.deepEqual(toys.looks(), [["follow", [700, 560]]]);
  assert.equal(toys.state.follows, toys.toy("piano"));
});

test("a page without the dance only looks at the Record Player that sends its events, and searches no goal", () => {
  // The player sends itself as the event's sprite (web/babyz/records.mjs). Without the walk and metascript 382 the
  // page neither deletes the baby's goals nor draws one for the event, so the word stays.
  const baby = room();
  baby.land();
  const player = {type: 47, rect: [280, 180, 320, 220], playing: () => true, style: () => 1};
  baby.words.push(YES);
  baby.binding.pushed({event: 17, at: [300, 200], sprite: player});
  player.rect = [310, 180, 350, 220];
  assert.deepEqual(baby.looks(), [["follow", [330, 200]]]);
  assert.equal(baby.state.follows, player);
  assert.deepEqual(baby.words, [YES]);
});

test("the baby of the room the player is in hears the events sent to every character", () => {
  const listeners = {}, heard = [];
  const doc = {getElementById: () => null, addEventListener: (type, listener) => { listeners[type] = listener; }};
  createBabyState(doc, () => 0, () => ({pushed: detail => heard.push(detail)}));
  listeners["babyz-event-to-all"]({detail: {event: 13, at: [0, 0]}});
  assert.deepEqual(heard, [{event: 13, at: [0, 0]}]);
});

test("a page that does not draw the eyes draws nothing for the glance", () => {
  const baby = room({eyes: false, toys: {near: [540, 590]}});
  baby.land();
  baby.point(600, 500);
  assert.deepEqual(baby.watch(100), []);
});
