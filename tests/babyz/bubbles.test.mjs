// The Playroom's Bubble Machine and its bubbles (web/babyz/bubbles.mjs, web/babyz/intercom.mjs,
// babyz/toys.md#the-bubble-machine): the machine takes its UsedA group again whenever it has no frame to come, makes a
// bubble and plays a pump each time, waits for the frames of a grab or a release, blows nothing while hidden and stops
// once it went back in a closet. A bubble wanders by its own speed and angle and by the wind all bubbles share, pops
// when its updates are spent or under the hand's point, and goes after its Pop group. No more than 40 exist. The bubble
// suit (babyz/clothing.md#the-bath-and-the-bubble-suit) makes a bubble about its draw point at a chance of 5 in 100 in
// each update, and goes away with a burst of 4 to 8 bubbles or without one. The tub's update
// (babyz/clothing.md#the-bath-on-the-pages) asks for a bubble above the tub, which draws its adjectives, its place and
// its speed after its own draws. The machine sends event 5 about a new bubble at a chance of 20 in 100, and in every
// 42nd update a bubble inside the shell's rectangle sends event 19 at a chance of 10.
import assert from "node:assert/strict";
import test from "node:test";
import {
  BUBBLE_LIMIT, BUBBLE_SPRITE, bindBubbleMachines, blowBubbles, bubbleClass, bubbleCursor, bubbleWind, roomBubbles,
  smoothPolarOffset, tubBubble, wander, wearBubbleSuit, wrapAngle,
} from "../../web/babyz/bubbles.mjs";
import {bindNurseryToy} from "../../web/babyz/intercom.mjs";

const INIT_BUBBLE = [300, 10, 11, 11, 5, 11, 11, 11, 11, 11];
const SUIT_BUBBLE = [...INIT_BUBBLE, 41, 41, 41, 21];

// A machine's body whose draw rectangle is 66 pixels square about `at`, with six UsedA frames as the installed
// filmstrip has. `pick` answers each draw from its range, 0 unless given. A bubble's view is 6 pixels square for size
// class 0 and two more for each class above, with four Used frames and one Pop frame. The shell's rectangle is 640 by
// 480 unless a case moves it, and `events` keeps the events about the bubbles, each with its sprite.
function machine({at = [300, 200], pick = () => 0} = {}) {
  const timers = new Set(), heard = [], shown = [], views = [], asked = [], events = [];
  const clock = {
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const used = Array.from({length: 6}, (_, index) => "UsedA " + index);
  const state = {away: false, hidden: false, busy: false, held: false, cursor: null, hooks: null,
                 rect: [at[0] - 33, at[1] - 33, at[0] + 33, at[1] + 33], shell: [0, 0, 640, 480]};
  const body = {
    clock, scene: {}, frames: group => group === "UsedA" ? used : [], show: frame => shown.push(frame),
    drawRect: () => state.rect,
    draw(range) {
      const value = pick(range);
      asked.push(range);
      assert.ok(Number.isInteger(value) && value >= 0 && value < range, `a draw of ${value} from ${range}`);
      return value;
    },
    cursor: () => state.cursor, away: () => state.away, hidden: () => state.hidden, busy: () => state.busy,
    held: () => state.held,
    dispatch: name => heard.push(name), attach: hooks => { state.hooks = hooks; },
    bubbles: {
      bubble(size) {
        const half = 3 + size;
        const view = {
          size, used: [0, 1, 2, 3].map(index => `Used${size} ${index}`), pop: [`Pop${size}`], at: null, shown: [],
          removed: false, place(point) { view.at = [...point]; },
          rect: ([x, y]) => [x - half, y - half, x + half, y + half], show(frame) { view.shown.push(frame); },
          remove() { view.removed = true; },
        };
        views.push(view);
        return view;
      },
      sound: name => heard.push(name),
      shell: () => state.shell,
      event: (event, sprite) => events.push([event, sprite]),
    },
  };
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  const run = updates => {
    for (let update = 0; update < updates; update++) advance();
  };
  // The machine goes back in a closet and the bubbles it made run out, so the next case starts with none.
  const drain = () => {
    state.away = true;
    state.cursor = null;
    for (let update = 0; update < 500 && timers.size; update++) advance();
    assert.equal(timers.size, 0);
    assert.equal(roomBubbles(body.scene).length, 0);
  };
  blowBubbles(body);
  return {body, state, heard, shown, views, asked, events, advance, run, drain, idle: () => timers.size === 0};
}

function still() {
  bubbleWind.speed = 0;
  bubbleWind.angle = 0;
}

test("the size class, the wrapped angle, the random step and the smooth offset follow the original's rules", () => {
  assert.equal(BUBBLE_LIMIT, 40);
  // The table at VA 0x6dc0b0: two draws of ten give each of the two smaller classes and three each of the larger.
  assert.deepEqual(Array.from({length: 10}, (_, value) => bubbleClass(() => value)), [0, 0, 1, 1, 2, 2, 2, 3, 3, 3]);
  assert.equal(wrapAngle(Math.PI), Math.PI);
  assert.ok(Math.abs(wrapAngle(Math.PI + 0.5) - (0.5 - Math.PI)) < 1e-12);
  assert.ok(Math.abs(wrapAngle(-Math.PI - 0.5) - (Math.PI - 0.5)) < 1e-12);
  assert.equal(wrapAngle(-Math.PI), -Math.PI);
  // A draw of 1 adds the step and a draw of 0 takes it away.
  assert.equal(wander(1, 0.25, () => 1), 1.25);
  assert.equal(wander(1, 0.25, () => 0), 0.75);
  // Parts of a pixel add up until they make a whole one, toward zero either way.
  const right = {at: [10, 20], rest: [0, 0]};
  smoothPolarOffset(right, 0.75, 0);
  assert.deepEqual([right.at, right.rest], [[10, 20], [0.75, 0]]);
  smoothPolarOffset(right, 0.75, 0);
  assert.deepEqual([right.at, right.rest], [[11, 20], [0.5, 0]]);
  const up = {at: [10, 20], rest: [0, 0]};
  for (let step = 0; step < 4; step++) smoothPolarOffset(up, 0.5, -Math.PI / 2);
  assert.equal(up.at[1], 18);
  assert.ok(Math.abs(up.rest[1]) < 1e-9 && Math.abs(up.at[0] - 10 + up.rest[0]) < 1e-9);
  // A whole speed moves whole pixels at once.
  const fast = {at: [0, 0], rest: [0, 0]};
  smoothPolarOffset(fast, 5, 0);
  assert.deepEqual(fast.at, [5, 0]);
});

test("the machine takes UsedA again each sixth update, with a bubble and a pump each time", () => {
  still();
  const {state, heard, shown, views, run, advance, drain} = machine();
  advance();
  // The bubble starts 10 pixels left of the machine's draw point and 18 above it, on the first frame of its class.
  assert.deepEqual(shown, ["UsedA 0"]);
  assert.deepEqual(heard, ["pump"]);
  assert.equal(views.length, 1);
  assert.deepEqual([views[0].size, views[0].at, views[0].shown], [0, [290, 182], ["Used0 0"]]);
  run(5);
  assert.deepEqual(shown, ["UsedA 0", "UsedA 1", "UsedA 2", "UsedA 3", "UsedA 4", "UsedA 5"]);
  assert.deepEqual([heard, views.length], [["pump"], 1]);
  advance();
  assert.deepEqual([shown.at(-1), heard, views.length], ["UsedA 0", ["pump", "pump"], 2]);
  // The frames of a grab or a release come first, and the machine then starts its group again.
  run(2);
  state.busy = true;
  state.hooks.reset();
  run(4);
  assert.deepEqual([shown.length, heard.length], [9, 2]);
  state.busy = false;
  advance();
  assert.deepEqual([shown.at(-1), heard.length, views.length], ["UsedA 0", 3, 3]);
  // A hidden machine blows nothing and keeps its place in the group.
  state.hidden = true;
  run(10);
  assert.deepEqual([shown.length, heard.length, views.length], [10, 3, 3]);
  state.hidden = false;
  advance();
  assert.equal(shown.at(-1), "UsedA 1");
  drain();
});

test("a bubble lasts the updates it drew, shows its Pop group with a pop and goes in the update after", () => {
  still();
  // A draw of 0 from 300 gives 100 updates, and a draw of 9 from ten the largest class.
  const {heard, views, run, advance, drain, state} = machine({pick: range => range === 10 ? 9 : 0});
  advance();
  state.away = true;
  const [view] = views;
  assert.equal(view.size, 3);
  run(100);
  // Each update shows the next frame of the Used group, which starts again after its fourth.
  assert.deepEqual(view.shown.slice(0, 7), ["Used3 0", "Used3 0", "Used3 1", "Used3 2", "Used3 3", "Used3 0",
                                            "Used3 1"]);
  assert.deepEqual([view.shown.length, view.removed, heard], [101, false, ["pump"]]);
  advance();
  assert.deepEqual([view.shown.at(-1), view.removed, heard], ["Pop3", false, ["pump", "pop"]]);
  advance();
  assert.deepEqual([view.removed, view.shown.length], [true, 102]);
  drain();
});

test("a bubble under the hand's point pops three times in four, the smaller classes with a small pop", () => {
  still();
  let chance = 75;
  const {heard, views, advance, drain, state, asked} = machine({pick: range => range === 100 ? chance : 0});
  advance();
  state.away = true;
  const [view] = views;
  // The view of class 0 covers (287, 179) to (293, 185), without its right and bottom edges. The machine drew its
  // chance of event 5 as it made the bubble.
  state.cursor = [293, 182];
  const made = asked.length;
  advance();
  assert.equal(asked.slice(made).includes(100), false);
  state.cursor = [287, 179];
  advance();
  assert.deepEqual([asked.at(-1), view.shown.at(-1)], [100, "Used0 1"]);
  chance = 74;
  advance();
  assert.deepEqual([view.shown.at(-1), heard], ["Pop0", ["pump", "small-pop"]]);
  // A popped bubble draws no more chances and goes.
  const draws = asked.length;
  advance();
  assert.equal(view.removed, true);
  assert.equal(asked.slice(draws).includes(100), false);
  drain();
});

test("a bubble wanders by its own speed and angle and by the wind the bubbles share", () => {
  still();
  // Every draw of two is 1: the speed and the wind's rise by their steps to their tops, and the angles turn.
  const {views, events, advance, drain, state} = machine({pick: range => range === 2 ? 1 : 0});
  advance();
  state.away = true;
  const [view] = views, sprite = events[0][1];
  let speed = 0, angle = 0, x = 290, y = 182;
  const wind = {speed: 0, angle: 0};
  for (let update = 1; update <= 60; update++) {
    advance();
    speed = Math.min(5, speed + 0.2);
    angle = wrapAngle(angle + 0.2);
    wind.speed = Math.min(3, wind.speed + 0.1);
    wind.angle = wrapAngle(wind.angle + 0.1);
    x += Math.cos(angle) * speed + Math.cos(wind.angle) * wind.speed;
    y += Math.sin(angle) * speed + Math.sin(wind.angle) * wind.speed;
    assert.ok(Number.isInteger(view.at[0]) && Number.isInteger(view.at[1]), `update ${update}`);
    assert.deepEqual(sprite.rect, view.rect(view.at));
    // The draw point stays within the parts of a pixel that the remainders keep.
    assert.ok(Math.abs(view.at[0] - x) < 2 && Math.abs(view.at[1] - y) < 2, `update ${update}`);
  }
  assert.ok(Math.abs(bubbleWind.speed - 3) < 1e-9);
  drain();
});

test("no more than 40 bubbles exist, and the machine still pumps", () => {
  still();
  // A draw of 299 from 300 gives 399 updates, longer than the 235 that 40 bubbles take.
  const {body, heard, views, run, drain} = machine({pick: range => range === 300 ? 299 : 0});
  run(6 * 45);
  assert.equal(views.length, BUBBLE_LIMIT);
  assert.equal(roomBubbles(body.scene).length, BUBBLE_LIMIT);
  assert.equal(heard.filter(name => name === "pump").length, 45);
  // The first bubble pops in its 400th update, and the pump after it makes the next one.
  run(401 - 6 * 45);
  assert.equal(views[0].removed, false);
  run(1);
  assert.equal(views[0].removed, true);
  run(6);
  assert.equal(views.length, BUBBLE_LIMIT + 1);
  drain();
});

test("Turn off bubbles lets the machine pump and its last bubble drift until the hand pops it", t => {
  still();
  const {body, state, asked, heard, events, views, advance, run, drain} = machine();
  t.after(drain);
  const dataset = {bubblesOff: "true"};
  body.scene.ownerDocument = {documentElement: {dataset}};
  advance();
  assert.deepEqual([heard, views.length, events, asked], [["pump"], 0, [], []]);
  delete dataset.bubblesOff;
  run(6);
  assert.equal(views.length, 1);
  assert.deepEqual(events.map(([id]) => id), [5]);
  dataset.bubblesOff = "true";
  run(6);
  const [bubble] = roomBubbles(body.scene);
  assert.equal(bubble.life, 94);
  assert.deepEqual(heard, ["pump", "pump", "pump"]);
  assert.equal(views.length, 1);
  state.cursor = [...views[0].at];
  advance();
  assert.equal(bubble.popped, true);
  advance();
  assert.equal(views[0].removed, true);
});

test("a machine that the baby holds pumps and makes no bubble", () => {
  still();
  const {heard, views, state, run, drain} = machine({pick: range => range === 300 ? 299 : 0});
  run(6);
  assert.deepEqual([views.length, heard.filter(name => name === "pump").length], [1, 1]);
  state.held = true;
  run(12);
  assert.deepEqual([views.length, heard.filter(name => name === "pump").length], [1, 3]);
  // The baby lets go, and the next pump makes a bubble again.
  state.held = false;
  run(6);
  assert.deepEqual([views.length, heard.filter(name => name === "pump").length], [2, 4]);
  drain();
});

test("leaving a room keeps four bubbles in depth order and removes the others without popping", t => {
  still();
  const doc = new EventTarget(), {body, run, state, views, heard, events, drain} = machine();
  body.scene.ownerDocument = doc;
  t.after(() => { state.hidden = false; drain(); });
  // Separated bubbles all have the same depth offset. The bottom of each draw
  // rectangle orders the room list, even if the machine blew a lower bubble first.
  for (const y of [330, 70, 110, 270, 150, 190]) {
    state.rect = [100, y - 33, 166, y + 33];
    run(6);
  }
  const before = [...roomBubbles(body.scene)];
  assert.equal(before.length, 6);
  const calls = [heard.length, events.length];
  state.hidden = true;
  doc.dispatchEvent(new CustomEvent("babyz-room-enter", {detail: {room: "Attic"}}));
  assert.equal(roomBubbles(body.scene).length, 4);
  assert.deepEqual(views.map(view => view.removed), [true, false, false, true, false, false]);
  assert.deepEqual(before.map(bubble => bubble.sprite.rect === null), views.map(view => view.removed));
  assert.deepEqual([heard.length, events.length], calls);
  const life = before[1].life;
  run(5);
  assert.equal(before[1].life, life);
  state.hidden = false;
  run(1);
  assert.equal(before[1].life, life - 1);
});

test("leaving a room while a baby stays in the crib releases bubble slots for the next room", t => {
  still();
  const doc = new EventTarget(), bath = tub(), next = machine({pick: range => range === 300 ? 299 : 0});
  bath.body.scene.ownerDocument = next.body.scene.ownerDocument = doc;
  t.after(() => { bath.state.hidden = false; bath.drain(); next.drain(); });
  for (let i = 0; i < BUBBLE_LIMIT; i++) bath.blow();
  assert.equal(bath.views.length, BUBBLE_LIMIT);
  bath.state.hidden = true;
  const visit = () => doc.dispatchEvent(new CustomEvent("babyz-house-visit", {
    detail: {room: "Playroom", babyRoom: "Nursery"},
  }));
  visit();
  assert.equal(roomBubbles(bath.body.scene).length, 4);
  next.run(6 * 12);
  visit();
  next.run(6 * 28);
  assert.equal(next.views.length, BUBBLE_LIMIT - 4);
  assert.equal(roomBubbles(next.body.scene).length, BUBBLE_LIMIT - 4);
  assert.equal(roomBubbles(bath.body.scene).length, 4);
});

test("a room that the page hides keeps its bubbles as they are", () => {
  still();
  const {views, run, advance, drain, state} = machine();
  advance();
  const [view] = views;
  run(3);
  const shown = view.shown.length;
  state.hidden = true;
  run(20);
  assert.equal(view.shown.length, shown);
  state.hidden = false;
  advance();
  assert.equal(view.shown.length, shown + 1);
  drain();
});

test("the machine sends event 5 about its new bubble at a draw below 20 in 100, after the bubble's draws", () => {
  // The bubble is a sprite of toy type 10, Flies 10 and Mouselike 20, which the hand cannot take.
  assert.deepEqual(BUBBLE_SPRITE, {type: 10, flies: 10, mouselike: 20, grabable: false});
  // The machine draws the launch angle after InitBubble and then the event chance (0x100015ae-0x1000160f).
  for (const [chance, events] of [[20, []], [19, [[5, {...BUBBLE_SPRITE, rect: [287, 179, 293, 185]}]]]]) {
    still();
    const fixture = machine({pick: range => range === 100 ? chance : 0});
    fixture.advance();
    assert.deepEqual([fixture.asked, fixture.events, fixture.heard], [[...INIT_BUBBLE, 3, 100], events, ["pump"]]);
    fixture.drain();
  }
});

test("a bubble inside the shell's rectangle sends event 19 at a draw below 10 in each 42nd update", () => {
  still();
  // A draw of 299 from 300 gives 399 updates, and every draw of two is 0: the bubble of class 0 stays still, covering
  // (287, 179) to (293, 185), and the wind stays still too.
  let chance = 50;
  const pick = range => range === 300 ? 299 : range === 100 ? chance : 0;
  const {state, asked, events, advance, run, drain} = machine({pick});
  advance();
  state.away = true;
  const made = asked.length;
  run(41);
  assert.deepEqual([asked.slice(made).includes(100), events], [false, []]);
  // The 42nd update draws the chance before the walks of its speed, its angle and the wind's.
  chance = 9;
  let before = asked.length;
  advance();
  const sprite = events[0][1];
  assert.deepEqual(sprite, {...BUBBLE_SPRITE, rect: [287, 179, 293, 185]});
  assert.deepEqual([asked.slice(before), events], [[100, 2, 2, 2, 2], [[19, sprite]]]);
  // A rectangle that only meets the shell's edge lies outside it, and a draw of 10 fails the chance.
  state.shell = [293, 0, 640, 480];
  before = asked.length;
  run(42);
  assert.deepEqual([asked.slice(before).filter(range => range === 100).length, events.length], [1, 1]);
  state.shell = [292, 0, 640, 480];
  chance = 10;
  run(42);
  assert.equal(events.length, 1);
  chance = 9;
  run(42);
  assert.deepEqual(events, [[19, sprite], [19, sprite]]);
  assert.equal(events[1][1], sprite);
  drain();
  assert.equal(sprite.rect, null);
});

// A bubble layer as the preparer writes it: a group that holds a hidden group for each size class, each with four Used
// frames and one Pop frame about (128, 89), `half` + class pixels to each side.
function layer() {
  const heard = [], sent = [];
  const element = attributes => ({
    attributes, getAttribute: key => attributes[key] ?? null,
    setAttribute(key, value) { attributes[key] = String(value); },
    removeAttribute(key) { delete attributes[key]; },
  });
  function group(size, attributes) {
    const half = 3 + size;
    const frames = ["Used", "Used", "Used", "Used", "Pop"].map((name, index) => element({
      "data-bubble-frame": name, x: String(128 - half), y: String(89 - half), width: String(2 * half),
      height: String(2 * half), ...(index ? {display: "none"} : {})}));
    const node = {
      ...element({...attributes}), frames,
      querySelectorAll: selector => frames.filter(
        frame => `[data-bubble-frame="${frame.attributes["data-bubble-frame"]}"]` === selector),
      cloneNode(deep) { assert.equal(deep, true); return group(size, node.attributes); },
    };
    return node;
  }
  const models = [0, 1, 2, 3].map(size => group(size, {"data-bubble-class": String(size), display: "none"}));
  const drawings = [];
  const root = {
    children: [...models],
    ownerSVGElement: {
      parentNode: {append(view) { drawings.push(view); }},
      cloneNode(deep) {
        assert.equal(deep, false);
        return {...element({id: "mirrored-1"}), append(node) { this.firstElementChild = node; },
                remove() { drawings.splice(drawings.indexOf(this), 1); }};
      },
    },
    querySelector: selector => models.find(
      model => `[data-bubble-class="${model.attributes["data-bubble-class"]}"]` === selector) ?? null,
    dispatchEvent(event) {
      heard.push([event.type, event.bubbles]);
      if (event.detail) sent.push(event.detail);
    },
  };
  return {root, models, heard, sent, drawings};
}

test("each bubble has its own drawing and follows the frame the hand sees", () => {
  still();
  const {root, models, heard, sent, drawings} = layer();
  const {body, advance, drain, state} = machine({pick: range => range === 10 ? 4 : 0});
  delete body.bubbles;
  body.layer = root;
  advance();
  state.away = true;
  // The copy of class 2's model is shown above the models, its first Used frame alone, its middle on the draw point.
  assert.equal(root.children.length, 4);
  assert.equal(drawings.length, 1);
  assert.deepEqual(drawings[0].attributes, {"aria-hidden": "true"});
  assert.equal(drawings[0].babyzBubble, sent[0].sprite);
  const copy = drawings[0].firstElementChild;
  assert.deepEqual([copy.attributes["data-bubble"], "display" in copy.attributes,
                    "data-bubble-class" in copy.attributes, copy.attributes.transform],
                   ["", false, false, "translate(162 93)"]);
  assert.deepEqual(copy.frames.map(frame => "display" in frame.attributes), [false, true, true, true, true]);
  assert.equal(models[2].attributes.display, "none");
  advance();
  advance();
  assert.deepEqual(copy.frames.map(frame => "display" in frame.attributes), [true, false, true, true, true]);
  // The hand's point pops it: its Pop frame shows, the layer raises the pop, and the copy goes. The layer raised the
  // machine's event 5 about the bubble before, at the machine's draw of 0 from 100.
  state.cursor = [290, 182];
  advance();
  assert.deepEqual(copy.frames.map(frame => "display" in frame.attributes), [true, true, true, true, false]);
  assert.deepEqual(heard, [["babyz-event-to-all", true], ["babyz-bubble-pop", true]]);
  assert.deepEqual(sent, [{event: 5, sprite: {...BUBBLE_SPRITE, rect: [285, 177, 295, 187]}}]);
  advance();
  assert.equal(sent[0].sprite.rect, null);
  assert.equal(drawings.length, 0);
  assert.equal(root.children.length, 4);
  drain();
});

test("the room's view box is the shell's rectangle of the page's bubbles", () => {
  still();
  // The bubble of class 0 starts at (90, 82) and covers (87, 79) to (93, 85), inside the room's 256 by 240 pixels.
  // Every draw from 100 is 9, which sends event 5 and, in the bubble's 42nd update, event 19.
  const {root, heard, sent} = layer();
  root.ownerSVGElement.viewBox = {baseVal: {x: 0, y: 0, width: 256, height: 240}};
  const {body, advance, run, drain, state} = machine({at: [100, 100], pick: range => range === 100 ? 9 : 0});
  delete body.bubbles;
  body.layer = root;
  advance();
  state.away = true;
  run(42);
  const sprite = sent[0].sprite;
  assert.deepEqual(sprite, {...BUBBLE_SPRITE, rect: [87, 79, 93, 85]});
  assert.deepEqual(sent, [{event: 5, sprite}, {event: 19, sprite}]);
  assert.equal(sent[1].sprite, sprite);
  assert.deepEqual(heard, [["babyz-event-to-all", true], ["babyz-event-to-all", true]]);
  // A room whose right edge meets the bubble's left one holds it no longer.
  root.ownerSVGElement.viewBox.baseVal.width = 87;
  run(42);
  assert.equal(sent.length, 2);
  drain();
});

test("a machine without a bubble layer pumps and makes no bubble", () => {
  still();
  const {body, heard, run, drain} = machine();
  delete body.bubbles;
  body.layer = null;
  run(7);
  assert.deepEqual(heard, ["pump", "pump"]);
  assert.equal(roomBubbles(body.scene).length, 0);
  drain();
});

test("each machine is blown once, whichever module is bound first", () => {
  const listeners = {}, events = [];
  const doc = {
    addEventListener(type, fn) { listeners[type] = fn; },
    dispatchEvent(event) { events.push(event.type); },
  };
  bindBubbleMachines(doc);
  assert.deepEqual(events, ["babyz-bubble-machine-ready"]);
  const {body, state, idle, advance} = machine();
  // The machine's own start is one update of its own, and a second bind starts no other.
  state.away = true;
  advance();
  assert.equal(idle(), true);
  state.away = false;
  const timers = [];
  body.clock = {setTimeout: fn => timers.push(fn)};
  listeners["babyz-bubble-machine-bind"]({detail: body});
  listeners["babyz-bubble-machine-bind"]({detail: body});
  assert.equal(timers.length, 1);
});

// The bubble suit worn at `point`, on the clock, the draws, the hand's point and the bubble views of a machine's
// fixture whose machine went back in a closet before its first update. Its drain sends the suit away first.
function suit({point = [300, 200], pick} = {}) {
  const fixture = machine({pick});
  fixture.state.away = true;
  fixture.advance();
  const {clock, scene, draw, cursor, hidden, bubbles} = fixture.body;
  const body = {clock, scene, draw, cursor, hidden, bubbles, point: () => point,
                attach: hooks => { fixture.state.hooks = hooks; }};
  wearBubbleSuit(body);
  return {...fixture, body, drain() {
    fixture.state.hooks.goAway(false);
    fixture.drain();
  }};
}

test("the bubble suit makes a bubble at a chance of 5 in 100 in each update, about the point it is worn at", () => {
  still();
  // A draw of 5 from 100 fails the chance and one of 4 passes it. The bubble draws its life and its class, and the
  // suit then its offsets, rand2(-20, 20) each: 40 puts it 20 pixels right of the point and 5 puts it 15 above.
  let chance = 5;
  const offsets = [40, 5, 20];
  const pick = range => range === 100 ? chance : range === 41 ? offsets.shift() : 0;
  const {views, asked, advance, drain} = suit({pick});
  advance();
  assert.deepEqual([asked, views.length], [[100], 0]);
  chance = 4;
  advance();
  assert.deepEqual(asked, [100, 100, ...SUIT_BUBBLE]);
  assert.deepEqual([views.length, views[0].size, views[0].at, views[0].shown], [1, 0, [320, 185], ["Used0 0"]]);
  // The next update draws the suit's chance, and then the bubble's update its random walks.
  chance = 5;
  advance();
  assert.deepEqual(asked.slice(2 + SUIT_BUBBLE.length), [100, 2, 2, 2, 2]);
  drain();
});

test("the bubble suit goes away with a burst of rand2(4, 8) bubbles or without one, and blows no more", () => {
  still();
  // Every chance fails, and a draw of 2 from five makes six bubbles, each with its own launch velocity.
  const {state, views, asked, advance, drain} = suit({pick: range => range === 100 ? 99 : range === 5 ? 2 : 0});
  advance();
  state.hooks.goAway(true);
  assert.deepEqual(asked, [100, 5, ...Array(6).fill(SUIT_BUBBLE).flat()]);
  assert.equal(views.length, 6);
  // The suit's update has ended, and only the bubbles draw.
  advance();
  assert.equal(asked.slice(2 + 6 * SUIT_BUBBLE.length).includes(100), false);
  drain();
  // Sent away without its burst, the suit draws nothing.
  const quiet = suit();
  quiet.state.hooks.goAway(false);
  quiet.advance();
  assert.deepEqual([quiet.asked, quiet.views.length, quiet.idle()], [[], 0, true]);
});

test("no more than 40 bubbles exist with the suit's, and a burst at the limit makes none", () => {
  still();
  // Every chance passes, a draw of 299 from 300 gives 399 updates, longer than these, and a draw of 4 from five a
  // burst of eight.
  const {state, views, asked, run, advance, drain} = suit({pick: range => range === 300 ? 299 : range === 5 ? 4 : 0});
  run(40);
  assert.equal(views.length, BUBBLE_LIMIT);
  // At the limit the suit draws its chance and makes nothing, and its burst draws its count alone.
  let before = asked.length;
  advance();
  assert.deepEqual([asked[before], asked.slice(before).includes(300), views.length], [100, false, BUBBLE_LIMIT]);
  before = asked.length;
  state.hooks.goAway(true);
  assert.deepEqual([asked.slice(before), views.length], [[5], BUBBLE_LIMIT]);
  drain();
});

test("the suit's bubbles lie in the room's bubble layer, where the pointer of the layer's document pops them", () => {
  still();
  const {root, heard, drawings} = layer();
  const listeners = {};
  root.ownerSVGElement = {...root.ownerSVGElement, getScreenCTM: () => ({inverse() {}}),
                          createSVGPoint: () => ({matrixTransform() { return this; }})};
  root.ownerDocument = {
    addEventListener(type, fn, options) {
      assert.deepEqual(options, {capture: true, passive: true});
      listeners[type] = fn;
    },
  };
  // The first update passes the chance, and the bubble, of class 0, starts on the point the suit is worn at.
  const {state, body, advance, drain} = suit({pick: range => range === 41 ? 20 : 0});
  delete body.bubbles;
  delete body.cursor;
  body.layer = root;
  advance();
  state.hooks.goAway(false);
  assert.equal(drawings[0].firstElementChild.attributes.transform, "translate(172 111)");
  // A touch that ends leaves no point. A mouse's point stays after its button comes up, and the bubble under it pops
  // at a draw below 75.
  listeners.pointermove({isPrimary: true, pointerType: "touch", clientX: 300, clientY: 200});
  listeners.pointerup({isPrimary: true, pointerType: "touch"});
  advance();
  assert.deepEqual(heard, []);
  listeners.pointerdown({isPrimary: true, pointerType: "mouse", clientX: 300, clientY: 200});
  listeners.pointerup({isPrimary: true, pointerType: "mouse"});
  advance();
  assert.deepEqual(heard, [["babyz-bubble-small-pop", true]]);
  drain();
});

test("each bubble suit is worn once, whichever module is bound first", () => {
  const listeners = {};
  bindBubbleMachines({addEventListener(type, fn) { listeners[type] = fn; }, dispatchEvent() {}});
  const timers = [];
  const body = {clock: {setTimeout: fn => timers.push(fn)}, attach() {}};
  listeners["babyz-bubble-suit-bind"]({detail: body});
  listeners["babyz-bubble-suit-bind"]({detail: body});
  assert.equal(timers.length, 1);
});

// The body that the tub's update gives for one bubble, with the tub's draw rectangle, (381, 545) to (619, 655), on the
// clock, the draws, the hand's point and the bubble views of a machine's fixture whose machine went back in a closet
// before its first update. blow() asks for a bubble.
function tub({pick} = {}) {
  const fixture = machine({pick});
  fixture.state.away = true;
  fixture.advance();
  const {clock, scene, draw, cursor, hidden, bubbles} = fixture.body;
  const body = {clock, scene, draw, cursor, hidden, bubbles, rect: [381, 545, 619, 655]};
  return {...fixture, body, blow: () => tubBubble({...body})};
}

test("Turn off bubbles blocks the tub and suit including its burst while keeping their chance draws", t => {
  const bath = tub(), worn = suit(), empty = emptyTub();
  t.after(bath.drain);
  t.after(worn.drain);
  t.after(empty.drain);
  const dataset = {bubblesOff: "true"}, doc = {documentElement: {dataset}};
  bath.body.scene.ownerDocument = worn.body.scene.ownerDocument = empty.scene.ownerDocument = doc;
  bath.blow();
  worn.advance();
  worn.state.hooks.goAway(true);
  empty.state.roll = 2;
  empty.run(3);
  assert.deepEqual([bath.asked, worn.asked, empty.state.draws], [[], [100, 5], 3]);
  assert.deepEqual([bath.views.length, worn.views.length, empty.bubbles.length], [0, 0, 0]);
  delete dataset.bubblesOff;
  bath.blow();
  empty.run(1);
  assert.deepEqual([bath.views.length, empty.bubbles.length], [1, 1]);
  empty.run(1);
  assert.equal(empty.bubbles.length, 2);
});

test("a bubble of the tub draws its adjectives, its place above the tub and its speed after its own draws", () => {
  still();
  // The bubble draws its life and its class, and InitBubble its eight adjectives. The tub then puts it at
  // rand2(391, 609) = 400 across for a draw of 9 and rand2(10, 40) = 25 above its draw point (500, 600) for a draw of
  // 15, and draws its speed, rand2(-20, 20) and rand2(10, 30).
  const {views, asked, blow, drain} = tub({pick: range => range === 219 ? 9 : range === 31 ? 15 : 0});
  blow();
  assert.deepEqual(asked, [...INIT_BUBBLE, 219, 31, 41, 21]);
  assert.deepEqual([views.length, views[0].size, views[0].at, views[0].shown], [1, 0, [400, 575], ["Used0 0"]]);
  drain();
});

test("only a visible tower gets the room's bubbles with their launch angles, once per update", t => {
  still();
  const pump = machine({pick: range => range === 3 ? 2 : 0});
  const worn = suit({pick: range => range === 41 ? 40 : 0});
  const bath = tub({pick: range => range === 21 ? 20 : 0});
  pump.advance();
  pump.state.away = true;
  worn.advance();
  worn.state.hooks.goAway(false);
  bath.blow();
  bath.blow();
  for (const [fixture, heading, count] of [[pump, Math.PI + 0.2, 1], [worn, Math.fround(Math.atan2(-10, 20)), 1],
                                          [bath, Math.fround(Math.atan2(-30, -20)), 2]]) {
    const {body: {scene}, state, advance, drain} = fixture;
    t.after(() => { state.hidden = false; drain(); });
    const hits = [];
    scene.dispatchEvent = event => hits.push([event.type, event.detail]);
    advance();
    scene.babyzHasBlockStructure = true;
    state.hidden = true;
    advance();
    assert.deepEqual(hits, []);
    state.hidden = false;
    advance();
    const bubbles = roomBubbles(scene);
    assert.equal(bubbles.length, count);
    assert.notEqual(bubbles[0].angle, heading);
    assert.deepEqual(hits, [["babyz-block-bump", {rolling: true,
      bubbles: bubbles.map(({sprite}) => ({rect: sprite.rect, heading}))}]]);
    state.cursor = bubbles[0].at;
    advance();
    assert.equal(hits.length, 2);  // Pop still draws.
    advance();
    assert.equal(hits.length, 2);
  }
});

test("the tub makes no bubble and draws nothing for one while 40 exist", () => {
  still();
  // A draw of 299 from 300 gives 399 updates, longer than these.
  const {views, asked, blow, drain} = tub({pick: range => range === 300 ? 299 : 0});
  for (let bubble = 0; bubble < BUBBLE_LIMIT; bubble++) blow();
  const before = asked.length;
  blow();
  assert.deepEqual([asked.length - before, views.length], [0, BUBBLE_LIMIT]);
  drain();
});

test("each bubble that the tub asks for is made once, whichever module is bound first", () => {
  const listeners = {};
  bindBubbleMachines({addEventListener(type, fn) { listeners[type] = fn; }, dispatchEvent() {}});
  const {body, views, drain} = tub();
  listeners["babyz-bubble-tub"]({detail: body});
  listeners["babyz-bubble-tub"]({detail: body});
  assert.equal(views.length, 1);
  drain();
});

// The clothes room on the house page, whose Playroom has a second copy of the bubble module.
function emptyTub() {
  still();
  const {root} = layer(), doc = new EventTarget(), timers = [];
  const state = {hidden: false, draws: 0, roll: 3}, pose = {dataset: {}}, guest = {dataset: {playmate: "playmate1-"}};
  doc.defaultView = {
    Math: {random() { state.draws++; return state.roll * 4 / 32768; }},
    setTimeout(fn, ms) { assert.equal(ms, 30); return timers.push(fn); },
  };
  root.dataset = {};
  root.ownerDocument = doc;
  root.ownerSVGElement.viewBox = {baseVal: {x: 0, y: 0, width: 1024, height: 768}};
  const scene = Object.assign(new EventTarget(), {
    dataset: {bathtubRect: "381,545,619,655", bathtubSlosh: "22,24,21"},
    closest: selector => selector === "[hidden]" && state.hidden,
    querySelector(selector) {
      if (selector === ".toy-bubbles [data-bubble-layer]") return root;
      assert.equal(selector, '[data-container="bathtub"]');
      return [pose, guest].find(place => place.dataset.container === "bathtub") ?? null;
    },
  });
  doc.querySelector = selector => selector === ".scene[data-bathtub-rect]" ? scene : null;
  bindBubbleMachines(doc);
  bindBubbleMachines(doc);
  function run(steps) {
    while (steps--) {
      assert.equal(timers.length, 1);
      timers.shift()();
    }
  }
  function drain() {
    pose.dataset.container = "bathtub";
    state.roll = 99;
    run(175);
    assert.equal(roomBubbles(scene).length, 0);
  }
  return {state, pose, guest, scene, run, drain, bubbles: roomBubbles(scene)};
}

test("the visible empty tub gets one chance every 30 ms and a draw below 3 makes one bubble", () => {
  const {state, pose, run, drain, bubbles} = emptyTub();
  // Three seconds on the 30 ms bubble clock. Both copies of the module see the same room.
  run(100);
  assert.deepEqual([state.draws, bubbles.length], [100, 0]);
  state.hidden = true;
  run(30);
  state.hidden = false;
  pose.dataset.container = "bathtub";
  run(30);
  assert.equal(state.draws, 100);
  // Picking the baby up returns the draw to the room on its very next update.
  delete pose.dataset.container;
  pose.dataset.held = "true";
  state.roll = 2;
  run(1);
  assert.deepEqual([state.draws, bubbles.length, bubbles[0].at, bubbles[0].life], [115, 1, [393, 588], 102]);
  state.hidden = true;
  run(30);
  assert.deepEqual([state.draws, bubbles[0].life], [115, 102]);
  state.hidden = false;
  drain();
});

test("a bubble starts at the moved waterline even when the tub is empty", () => {
  const {state, scene, run, drain, bubbles} = emptyTub();
  scene.dataset.bathtubRect = "283,410,521,520";
  state.roll = 2;
  run(1);
  assert.deepEqual(bubbles[0].at, [295, 453]);
  drain();
});

test("a guest in the tub takes over its bubble draws and the lift returns them to the room clock", () => {
  const {state, guest, scene, run, drain, bubbles} = emptyTub();
  guest.dataset.container = "bathtub";
  run(30);
  assert.equal(state.draws, 0);
  delete guest.dataset.container;
  let count = 8;
  const step = () => ++count <= 24 ? count : null;
  assert.equal(scene.dispatchEvent(new CustomEvent("babyz-tub-lift", {cancelable: true, detail: {step}})), false);
  state.hidden = true;
  run(30);
  assert.equal(count, 8);
  state.hidden = false;
  // Count 9 still takes 49. Counts 10 to 23 reject 20, count 24 takes 19, then the quiet tub rejects 3.
  state.roll = 49;
  run(1);
  assert.deepEqual([count, bubbles.length], [9, 1]);
  state.roll = 20;
  run(14);
  assert.deepEqual([count, bubbles.length], [23, 1]);
  state.roll = 19;
  run(1);
  assert.deepEqual([count, bubbles.length], [24, 2]);
  state.roll = 3;
  run(1);
  assert.deepEqual([count, bubbles.length], [25, 2]);
  run(3);
  assert.equal(count, 25);
  drain();
});

// The movable toy module's machine: a toy 66 pixels square with one frame for the hand's groups and two of UsedA, in a
// room 256 by 240 whose floor starts at row 90.
function boundMachine(random = () => 0, chest = null) {
  const element = (attributes = {}) => ({
    attributes, getAttribute: key => attributes[key] ?? null,
    setAttribute(key, value) { attributes[key] = String(value); },
    removeAttribute(key) { delete attributes[key]; },
  });
  const timers = new Set(), records = new Map(), bodies = [], heard = [], docListeners = {};
  const clock = {
    Math: {random},
    localStorage: {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value),
                   removeItem: key => records.delete(key)},
    addEventListener() {},
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const bubbleLayer = layer().root;
  const doc = {
    addEventListener(type, fn) { (docListeners[type] ??= []).push(fn); },
    dispatchEvent(event) { if (event.type === "babyz-bubble-machine-bind") bodies.push(event.detail); },
    getElementById: id => chest && (id === "babyz-chest" || id === "chest-picture-bubble-machine") ? chest : null,
  };
  bubbleLayer.ownerDocument = doc;
  bubbleLayer.ownerSVGElement = {...bubbleLayer.ownerSVGElement, viewBox: {baseVal: {x: 0, y: 0, width: 256, height: 240}},
    getScreenCTM: () => ({inverse() {}}), createSVGPoint: () => ({matrixTransform() { return this; }})};
  const surface = {dataset: {floorCell: "64", roomFloors: "90,90,90,90", roomMaterials: "dddd,dddd,dddd,dddd"}};
  const scene = {
    dataset: {room: "Playroom"}, addEventListener() {}, removeEventListener() {},
    dispatchEvent(event) { heard.push(event.type); },
    querySelector: selector => selector === "[data-room-floors]" ? surface
      : selector === ".toy-bubbles [data-bubble-layer]" ? bubbleLayer : null,
    querySelectorAll: () => [],
  };
  const frames = [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 2], ["UsedA", 2]].flatMap(([group, count]) => (
    Array.from({length: count}, (_, index) => ({
      name: group + " " + index,
      ...element({"data-toy-frame": group, x: "0", y: "0", width: "66", height: "66",
                  ...(group === "RestingA" ? {} : {display: "none"})})}))));
  const listeners = {};
  const toy = {
    ...element({transform: "translate(100 150)"}), id: "playroom-bubble-machine-closet-1",
    dataset: {toyKind: "bubble-machine", room: "Playroom", toySize: "100"}, ownerDocument: doc, closest: () => scene,
    setPointerCapture() {}, addEventListener(type, fn) { listeners[type] = fn; },
    dispatchEvent(event) {
      heard.push(event.type);
      if (event.type === "babyz-chest-drop" && chest?.accept) event.detail.slot = 0;
    },
    querySelectorAll(selector) {
      const [, key, value] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(selector);
      return frames.filter(({attributes}) => key in attributes && (value === undefined || attributes[key] === value));
    },
  };
  toy.ownerSVGElement = {
    ...element(), viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
    createSVGPoint: () => ({matrixTransform() { return this; }}), remove() {},
  };
  bindNurseryToy(toy, clock);
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  const shown = () => frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
  return {toy, listeners, docListeners, bodies, heard, records, advance, shown, scene, timers};
}

const HAND = {pointerId: 1, isPrimary: true, pointerType: "mouse", button: 0, timeStamp: 1, clientX: 0, clientY: 0};

test("the movable toy module gives the machine's body to the bubble module and tells it of the hand", () => {
  // Every draw is 8191 of its range: friction 21 + 8191 % 5 and bounce 25 + 8191 % 11.
  const {listeners, docListeners, bodies, heard, records, advance, shown} = boundMachine(() => 0.99997);
  assert.equal(bodies.length, 1);
  const [body] = bodies;
  assert.deepEqual(body.drawRect(), [100, 150, 166, 216]);
  assert.deepEqual(body.frames("UsedA").map(frame => frame.name), ["UsedA 0", "UsedA 1"]);
  const cursor = bubbleCursor(body.layer);
  assert.deepEqual([body.busy(), body.away(), body.hidden(), cursor()], [false, false, false, null]);
  // The machine asks again when the bubble module is bound after it, until that module attaches.
  docListeners["babyz-bubble-machine-ready"][0]();
  assert.equal(bodies.length, 2);
  let resets = 0;
  body.attach({reset() { resets++; }});
  docListeners["babyz-bubble-machine-ready"][0]();
  assert.equal(bodies.length, 2);
  // The hand's point is the pointer's, pressed or not, and a touch that ends leaves none.
  docListeners.pointermove.at(-1)({...HAND, clientX: 40, clientY: 50});
  assert.deepEqual(cursor(), [40, 50]);
  docListeners.pointerup.at(-1)({...HAND});
  assert.deepEqual(cursor(), [40, 50]);
  docListeners.pointerup.at(-1)({...HAND, pointerType: "touch"});
  assert.equal(cursor(), null);
  // The bubble module shows the machine's frames through the body.
  body.show(body.frames("UsedA")[1]);
  assert.deepEqual(shown(), ["UsedA 1"]);
  // A grab drops the frames the machine had left, shows GrabbedA and plays the pickup.
  listeners.pointerdown({...HAND, clientX: 130, clientY: 180});
  assert.deepEqual([resets, shown(), heard.at(-1), body.busy()],
                   [1, ["GrabbedA 0"], "babyz-bubble-machine-pickup", false]);
  // A slow release shows DroppedA and then RestingA, and the machine waits for them.
  listeners.pointermove({...HAND, clientX: 150, clientY: 60});
  listeners.pointerup({...HAND, clientX: 150, clientY: 60, timeStamp: 31});
  assert.deepEqual([resets, shown(), body.busy()], [2, ["DroppedA 0"], true]);
  assert.ok(heard.includes("babyz-bubble-machine-drop"));
  advance();
  assert.deepEqual([shown(), body.busy()], [["DroppedA 1"], true]);
  advance();
  assert.deepEqual([shown(), body.busy()], [["RestingA 0"], false]);
  for (let update = 0; update < 200; update++) advance();
  const record = JSON.parse(records.get("babyz:Playroom:toy:playroom-bubble-machine-closet-1"));
  assert.deepEqual([record.friction, record.elasticity], [22, 32]);
});

test("the machine leaves bubbles behind, reuses its models in the next room and stops pumping in storage", () => {
  still();
  const chest = {accept: true};
  const {toy, bodies, scene, heard, listeners, advance, timers} = boundMachine(() => 0, chest);
  const [body] = bodies, source = body.layer, remote = layer();
  const clone = source.ownerSVGElement.cloneNode;
  source.ownerSVGElement.cloneNode = deep => ({
    ...clone(deep), ...remote.root.ownerSVGElement, viewBox: source.ownerSVGElement.viewBox,
    append(node) { this.layer = node; node.ownerSVGElement = this; },
  });
  source.cloneNode = deep => {
    assert.equal(deep, false);  // No hidden models or live bubbles get copied into the other room.
    return Object.assign(remote.root, {
      ownerDocument: toy.ownerDocument, dataset: {}, children: [], removeAttribute() {},
      querySelector: () => assert.fail("use the Playroom models"),
    });
  };
  let hidden = false, mounted = null;
  scene.closest = () => hidden ? {} : null;
  const attic = {
    ...scene, dataset: {room: "Attic"}, closest: () => hidden ? null : {},
    append(node) { if (node !== toy.ownerSVGElement) mounted = node; },
    querySelector: selector => selector === ".toy-bubbles [data-bubble-layer]" ? mounted?.layer
      : scene.querySelector(selector),
  };
  blowBubbles(body);
  advance();
  const [first] = roomBubbles(scene);
  const press = {...HAND, clientX: 130, clientY: 180};
  listeners.pointerdown(press);
  listeners.pointermove(press);
  listeners.pointerup({...press, timeStamp: 31});
  assert.equal(toy.dataset.chestSlot, "0");
  assert.equal(timers.size, 1);  // Only the bubble updates, even with its maker hidden.
  advance();
  assert.equal(first.life, 99);
  hidden = true;
  const transfer = {scene: attic, pointer: press};
  listeners["babyz-chest-take"]({detail: transfer});
  assert.ok(transfer.taken);
  advance();
  assert.equal(first.life, 99);
  assert.equal(roomBubbles(scene).length, 1);
  assert.equal(roomBubbles(attic).length, 1);
  assert.equal(mounted.layer.dataset.room, "Attic");
  assert.equal(remote.drawings.length, 1);
  assert.equal(remote.sent[0].event, 5);
  assert.equal(remote.sent[0].sprite, roomBubbles(attic)[0].sprite);
  assert.equal(heard.filter(name => name === "babyz-bubble-machine-pump").length, 2);
  chest.accept = false;
  listeners.pointermove(press);
  listeners.pointerup({...press, timeStamp: 31});
  const clean = {scene: attic, count: 0};
  listeners["babyz-clean-up-toy"]({detail: clean});
  assert.equal(clean.count, 1);
  // The machine has no update left. Each room finishes the bubble it already had on its own visit.
  assert.equal(timers.size, 2);
  for (let i = 0; i < 110; i++) advance();
  assert.equal(roomBubbles(attic).length, 0);
  assert.equal(remote.drawings.length, 0);
  assert.equal(timers.size, 1);
  hidden = false;
  for (let i = 0; i < 110; i++) advance();
  assert.equal(roomBubbles(scene).length, 0);
  assert.equal(timers.size, 0);
  assert.equal(heard.filter(name => name === "babyz-bubble-machine-pump").length, 2);
});

test("the baby's hold reaches the machine's body, and the hand takes the machine from the baby", () => {
  const {toy, listeners, docListeners, bodies} = boundMachine();
  const [body] = bodies;
  const send = (type, detail) => docListeners["babyz-toy-" + type].forEach(fn => fn({detail}));
  assert.equal(body.held(), false);
  send("baby-hold", {toy: "playroom-star-ball"});
  assert.equal(body.held(), false);
  send("baby-hold", {toy: toy.id});
  assert.equal(body.held(), true);
  send("baby-drop", {toy: toy.id});
  assert.equal(body.held(), false);
  send("baby-hold", {toy: toy.id});
  listeners.pointerdown({...HAND, clientX: 130, clientY: 180});
  for (let i = 0; i < 9; i++) listeners["babyz-toy-tug"]({detail: {actor: "main"}});
  assert.equal(body.held(), true);
  const detail = {actor: "main"};
  listeners["babyz-toy-tug"]({detail});
  assert.equal(detail.taken, true);
  assert.equal(body.held(), false);
});
