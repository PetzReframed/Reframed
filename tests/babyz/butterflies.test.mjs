// The butterflies in the Back Yard and at windows (web/babyz/butterflies.mjs, babyz/toys.md#the-flowers-and-the-butterflies):
// the room looks on every 14th update once 840 have passed since the page started, and sends for a butterfly with
// its draws. A new butterfly starts on the window's edge, shows its first frame about its draw point and is kept
// inside the window. It flutters with the wind toward its point on the sill, keeps still once its wait is spent, waits
// while the house page hides its room, and is a copy of its kind's model in the room's layer.
import assert from "node:assert/strict";
import test from "node:test";
import {bindButterflies, butterflyWind, flyButterflies} from "../../web/babyz/butterflies.mjs";

// The Attic's window and the points of its sill (Attic RVA 0x1737-0x18aa).
const WINDOW = [395, 18, 631, 180], SILL = [[465, 176], [512, 176], [565, 176]];
// A kind's groups: 20 FlyA frames, every second one a pixel smaller on each side, and 20 FlyB frames.
const groups = () => [
  Array.from({length: 20}, (_, index) => ({name: `FlyA ${index}`,
                                           rect: index % 2 ? [-4, 1, 24, 29] : [-5, 0, 25, 30]})),
  Array.from({length: 20}, (_, index) => ({name: `FlyB ${index}`, rect: [-10, 5, 30, 25]})),
];

function pageClock() {
  let elapsed = 0;
  const timers = new Set();
  const clock = Object.assign(new EventTarget(), {
    Math: {random: () => 0},
    setTimeout(fn, ms) {
      assert.equal(ms, 30);
      const timer = () => { elapsed += ms; fn(); };
      timers.add(timer);
      return timer;
    },
    clearTimeout(timer) { timers.delete(timer); },
  });
  function advance(count = 1) {
    while (count--) {
      assert.equal(timers.size, 1);
      const [timer] = timers;
      timers.delete(timer);
      timer();
    }
  }
  return {clock, timers, advance, now: () => elapsed};
}

// A room under an injected clock, with a still wind. `pick` answers each draw from its range, 0 unless given. Each
// butterfly's view keeps the frames it drew with their offsets.
function room({pick = () => 0, width = 1024, height = 768, outdoors = false, window = WINDOW, sill = SILL,
               windows} = {}) {
  Object.assign(butterflyWind, {speed: 0, angle: 0, tick: 0});
  const {clock, advance, now} = pageClock();
  const asked = [], views = [], events = [];
  const state = {hidden: false, open: false, startled: false, perches: []};
  const butterflies = flyButterflies({
    width, height, windows: windows ?? (outdoors ? [] : [{rect: window, sill, open: () => state.open}]),
    hidden: () => state.hidden, event: (event, sprite) => events.push([event, sprite, [...sprite.rect]]),
    startled: () => state.startled, perches: () => state.perches,
    draw(range) {
      const value = pick(range);
      assert.ok(Number.isInteger(value) && value >= 0 && value < range, `a draw of ${value} from ${range}`);
      asked.push(range);
      return value;
    },
    butterfly(variety) {
      const view = {variety, groups: groups(), drawn: [],
                    resting: ["RestingA", "RestingB"].map(name => [{name, rect: [-5, 0, 25, 30]}]),
                    foreground() { this.inFront = true; }, remove() { this.removed = true; },
                    draw: (frame, offset) => view.drawn.push([frame.name, ...offset])};
      views.push(view);
      return view;
    },
  }, clock);
  // One update of the page, which answers the ranges of the draws it asked for.
  const update = () => {
    const start = asked.length;
    advance();
    return asked.slice(start);
  };
  const run = updates => Array.from({length: updates}, update).flat();
  return {butterflies, views, events, state, update, run, now};
}

test("the room looks on every 14th update from the 840th after the start and lets in 2 or 3 butterflies", () => {
  const {butterflies, views, update, run, now} = room();
  // The page's start stands for the game's, whose loading of the room chooses the 840th update for the first look:
  // the 854th update is the first 14th one after it.
  assert.deepEqual(run(853), []);
  // The look draws the next look, 30 times 14 updates later, its 5 in a hundred and the 2 or 3 butterflies the room
  // lets in. The new butterfly draws its kind, its life, its wait, FlyA, its point, the window's left edge and its height.
  assert.deepEqual(update(), [171, 100, 2, 2, 840, 210, 2, 3, 2, 163]);
  assert.equal(now(), 25620);
  const [fly] = butterflies;
  assert.deepEqual([butterflies.length, views[0].variety, fly.rect, fly.wait, fly.point, fly.queue.length],
                   [1, 0, [395, 18, 395, 18], 210, 0, 20]);
  // It is drawn from its first update.
  assert.deepEqual(views[0].drawn, []);
  // Until the next look only the butterfly draws: the wind, its flutter, its waits and its groups. The look chose the
  // 1274th update, a 14th one, but the room looks only once the chosen update has passed (0x689d0f).
  assert.ok(!run(433).includes(171));
  // On the 1288th update the butterfly updates first, and the room, with one butterfly, lets in a second one.
  assert.deepEqual(update().slice(-10), [171, 100, 2, 2, 840, 210, 2, 3, 2, 163]);
  assert.equal(butterflies.length, 2);
  // With two in it, the next look, on the 1722nd update, lets in none.
  run(433);
  assert.deepEqual(update().slice(-3), [171, 100, 2]);
  assert.equal(butterflies.length, 2);
});

test("a new butterfly shows FlyA from its first update with its middle on its draw point, inside the window", () => {
  const {butterflies, views, update, run} = room();
  run(854);
  // The first update turns the wind 0.1 slower and lower, and its speed stays at least 0.5. The butterfly's own speed
  // and angle go 0.2 lower, it moves by them and by the wind's, and the pull of 0.1 takes it toward (465, 176). Its
  // draw point ends at (396, 17), where the middle of FlyA's first frame, (10, 15), goes.
  assert.deepEqual(update(), [2, 2, 2, 2]);
  assert.deepEqual(views[0].drawn, [["FlyA 0", 386, 2]]);
  assert.deepEqual(butterflyWind, {speed: 0.5, angle: -0.1, tick: 855});
  const [fly] = butterflies;
  assert.deepEqual([fly.speed, fly.angle, fly.pull, fly.wait, fly.rect], [0.5, -0.2, 0.1, 209, [381, 2, 411, 32]]);
  // That frame reaches 14 columns left of the window and 16 rows above it, which the next update puts right first.
  // The butterfly then flies one column right, and the next frame keeps the place of the one before it.
  update();
  assert.deepEqual(views[0].drawn[1], ["FlyA 1", 401, 18]);
  assert.deepEqual(fly.rect, [397, 19, 425, 47]);
});

test("the other draws give the other kind, FlyB, the second point and the window's right edge", () => {
  const {butterflies, views, update, run} = room({pick: () => 1});
  run(853);
  assert.deepEqual(update(), [171, 100, 2, 2, 840, 210, 2, 3, 2, 163]);
  const [fly] = butterflies;
  assert.deepEqual([views[0].variety, fly.rect, fly.wait, fly.point, fly.queue[0].name],
                   [1, [631, 19, 631, 19], 211, 1, "FlyB 0"]);
  update();
  assert.deepEqual(views[0].drawn, [["FlyB 0", 621, 4]]);
  assert.deepEqual(butterflyWind, {speed: 0.5, angle: 0.1, tick: 855});
  // FlyB's first frame reaches 20 columns right of the window and 9 rows above it.
  update();
  assert.deepEqual(views[0].drawn[1], ["FlyB 1", 603, 13]);
});

test("a butterfly whose wait is spent keeps still for an update, waits 70 to 139 updates and loses its pull", () => {
  // A point in the middle of the window keeps the butterfly clear of the window's edges.
  const {butterflies, views, update, run} = room({sill: [[513, 99]]});
  run(854 + 210);
  const [fly] = butterflies;
  assert.deepEqual([fly.wait, fly.pull > 4, views[0].drawn.at(-1)], [0, true, ["FlyA 9", 501, 85]]);
  // It draws the wind and its new wait, and only its frame changes.
  assert.deepEqual(update(), [2, 2, 70]);
  assert.deepEqual([fly.wait, fly.pull, views[0].drawn.at(-1)], [70, 0, ["FlyA 10", 501, 85]]);
  // It flutters again, pulled by 0.1, and draws its chance in ten at the shut window.
  assert.deepEqual(update(), [2, 2, 2, 2, 100]);
  assert.deepEqual([fly.wait, fly.pull], [69, 0.1]);
});

// The butterfly is exactly 15 pixels from its point at the open window. One FlyA frame is still queued.
function atSill(pick = range => range === 100 ? 4 : 0) {
  const attic = room({pick});
  attic.run(854);
  attic.state.open = true;
  const [fly] = attic.butterflies;
  Object.assign(fly, {rect: [450, 146, 480, 176], aim: SILL[0]});
  fly.queue.length = 1;
  return {...attic, fly};
}

test("the open window lets a butterfly rest on its sill until the player shuts it", () => {
  const {fly, state, update} = atSill();
  assert.equal(fly.life, 1680);
  assert.deepEqual(update(), [2, 2, 140, 2]);
  assert.deepEqual([fly.resting, fly.wait, fly.life, fly.frame.name, fly.view.inFront], [0, 140, 1679, "FlyA 0", true]);
  assert.equal(fly.rect[3], 176);
  assert.deepEqual(update(), [2, 2, 100]);
  assert.deepEqual([fly.frame.name, fly.wait, fly.inside], ["RestingA", 139, false]);
  state.open = false;
  assert.deepEqual(update(), [2, 2, 70, 2, 3]);
  assert.deepEqual([fly.resting, fly.frame.name, fly.wait, fly.pull], [null, "FlyA 0", 70, 0]);
});

test("a Kitchen visitor picks its window before its sill and can return by the other window", () => {
  const windows = [
    {rect: [912, 0, 1075, 145], sill: [[995, 139]], open: () => true},
    {rect: [310, 0, 721, 126], sill: [[550, 125], [590, 125]], open: () => true},
  ];
  for (const index of [0, 1]) {
    const pane = windows[index], [x, y] = pane.sill[index];
    const draws = [0, 0, 0, 0, 0, 0, 0, index, index, 1, 0];
    const {butterflies, run, update} = room({windows, pick: () => draws.shift() ?? 0});
    assert.deepEqual(run(854), [171, 100, 2, 2, 840, 210, 2, 2, pane.sill.length, 2, pane.rect[3] + 1]);
    const [fly] = butterflies;
    assert.deepEqual(fly.rect, [pane.rect[2], 0, pane.rect[2], 0]);
    update();
    assert.deepEqual(fly.aim, [x, y]);
    fly.rect = [x - 15, y - 30, x + 15, y];
    fly.queue = [fly.frame];
    update();
    assert.equal(fly.resting, 0);
    update();
    assert.deepEqual([fly.inside, fly.point], [true, null]);
    // The two wind draws precede ChooseWindow when its time inside runs out.
    fly.life = 1;
    draws.push(0, 0, 1 - index, 0);
    update();
    assert.deepEqual(fly.aim, windows[1 - index].sill[0]);
  }
});

test("Family Room and Playroom visitors can start off screen and land on the only sill", () => {
  for (const [window, point, side] of [
    [[-50, 49, 91, 176], [43, 176], 0],
    [[927, 47, 1075, 192], [976, 192], 1],
  ]) {
    const draws = [0, 0, 0, 0, 0, 0, 0, 0, side, 0];
    const {butterflies, state, run, update} = room({window, sill: [point], pick: () => draws.shift() ?? 0});
    run(854);
    const [fly] = butterflies;
    const edge = side ? 1075 : -50;
    assert.deepEqual(fly.rect, [edge, window[1], edge, window[1]]);
    update();
    assert.deepEqual(fly.aim, point);
    // Place the flight frame exactly over the landing point, 15 pixels above it. Open, then shut this window.
    const [x, y] = point;
    fly.rect = [x - 15, y - 30, x + 15, y];
    fly.queue = [fly.frame];
    state.open = true;
    update();
    assert.deepEqual([fly.resting, fly.rect[3], fly.view.inFront], [0, y, true]);
    state.open = false;
    update();
    assert.deepEqual([fly.resting, fly.point], [null, 0]);
  }
});

test("a new aim or a distance over 15 stops a landing, and a nearby hand startles it on every fifth update", () => {
  const {fly, state, run, update} = atSill();
  fly.aim = SILL[1];
  update();
  assert.equal(fly.resting, null);
  fly.rect = [450, 145, 480, 175];
  update();
  assert.equal(fly.resting, null);
  fly.rect = [450, 146, 480, 176];
  update();
  assert.equal(fly.resting, 0);
  state.startled = true;
  run(2);
  assert.equal(fly.resting, 0);
  update(); // Update 860.
  assert.equal(fly.resting, null);
});

test("a butterfly whose life ends at a shut window leaves only once it can land", () => {
  const {butterflies, fly, state, update} = atSill();
  state.open = false;
  update();
  assert.deepEqual([fly.life, fly.leaving, fly.resting], [0, false, null]);
  update();
  assert.equal(fly.leaving, false);
  state.open = true;
  fly.rect = [450, 146, 480, 176];
  update();
  assert.equal(fly.resting, 0);
  update();
  assert.equal(fly.leaving, true);
  fly.rect = [395, 60, 425, 90];
  update();
  assert.equal(fly.view.removed, true);
  assert.equal(butterflies.length, 0);
});

test("a butterfly can fly in, rest on a stationary toy and return to the sill", () => {
  const {fly, state, update, run} = atSill(() => 0);
  update();
  assert.deepEqual(update(), [2, 2, 100, 840, 70, 2]);
  assert.deepEqual([fly.point, fly.inside, fly.life, fly.wait], [null, true, 1680, 70]);
  state.open = false;
  fly.rect = [300, 300, 330, 330];
  update();
  assert.ok(fly.rect[0] < WINDOW[0] && fly.rect[1] > WINDOW[3]);
  run(69);
  const point = [320, 340];
  state.perches = [() => point];
  assert.deepEqual(update(), [2, 2, 350, 1]);
  update();
  fly.rect = [305, 325, 335, 355];
  update();
  assert.equal(fly.resting, 0);
  state.perches.length = 0;
  point[0]++;
  update();
  assert.equal(fly.resting, null);
  fly.life = 1;
  update();
  assert.deepEqual([fly.point, fly.inside, fly.leaving], [0, true, false]);
});

test("a hidden room keeps its butterflies as they are and makes no look, and a look due meanwhile comes later", () => {
  const {views, state, update, run} = room();
  state.hidden = true;
  assert.deepEqual(run(900), []);
  // Entered on the 901st update, the room looks on the 910th, the first 14th update since its look came due.
  state.hidden = false;
  assert.deepEqual(run(9), []);
  assert.deepEqual(update(), [171, 100, 2, 2, 840, 210, 2, 3, 2, 163]);
  update();
  assert.equal(views[0].drawn.length, 1);
  state.hidden = true;
  assert.deepEqual(run(30), []);
  assert.equal(views[0].drawn.length, 1);
  // Entered again on the 942nd update, the butterfly goes on and the room keeps the look it chose for after the 1330th
  // update: it looks on the 1344th.
  state.hidden = false;
  assert.deepEqual(update(), [2, 2, 2, 2]);
  assert.equal(views[0].drawn.length, 2);
  assert.ok(!run(1343 - 942).includes(171));
  assert.ok(update().includes(171));
});

test("an indoor room no wider than 950 pixels lets in no butterfly", () => {
  const {butterflies, run} = room({width: 950});
  assert.deepEqual(run(854), [171]);
  assert.deepEqual(run(434), [171]);
  assert.equal(butterflies.length, 0);
});

test("the Back Yard admits butterflies past each edge, even in a narrow shell", () => {
  for (const [axis, first, second, x, y] of [[49, 0, 567, 810, 567], [0, 1, 0, -10, 0],
                                            [50, 123, 0, 123, 610], [99, 799, 1, 799, -10]]) {
    const draws = [0, 4, 0, 0, 0, 0, 0, axis, first, second];
    const {butterflies, run, update} = room({width: 800, height: 600, outdoors: true, pick: () => draws.shift() ?? 0});
    assert.deepEqual(run(854), [171, 100, 2, 2, 840, 210, 2, 100, ...(axis < 50 ? [2, 600] : [800, 2])]);
    const [fly] = butterflies;
    assert.deepEqual([fly.rect, fly.point], [[x, y, x, y], null]);
    update();
    assert.deepEqual([fly.wait, fly.pull, fly.frame.name], [209, 0, "FlyA 0"]);
  }
  const absent = room({outdoors: true, pick: range => range === 100 ? 5 : 0});
  assert.deepEqual(absent.run(854), [171, 100]);
  assert.equal(absent.butterflies.length, 0);
});

test("a Back Yard visitor can rest on a toy, take off and leave without a window", () => {
  const {butterflies, state, run, update} = room({outdoors: true});
  state.perches = [() => [250, 250]];
  run(854 + 210);
  const [fly] = butterflies;
  assert.deepEqual(update(), [2, 2, 350, 1]);
  update();
  fly.rect = [235, 235, 265, 265];
  update();
  assert.equal(fly.resting, 0);
  fly.life = 1;
  update();
  assert.deepEqual([fly.resting, fly.leaving], [null, true]);
  fly.rect = [-29, 230, 1, 260];
  update();
  assert.equal(butterflies.length, 1);
  fly.rect = [235, 768, 265, 798];
  update();
  assert.equal(butterflies.length, 0);
  assert.deepEqual([fly.rect, fly.view.removed], [null, true]);
});

test("event 19 follows one live sprite every 56 updates while it overlaps the screen, even behind glass", () => {
  const attic = room();
  attic.run(895);
  assert.deepEqual(attic.events, []);
  attic.update();
  const [fly] = attic.butterflies;
  assert.equal(attic.events[0][0], 19);
  assert.equal(attic.events[0][1], fly);
  assert.deepEqual([fly.type, fly.kind, fly.flies, fly.concept, fly.grabable, fly.nonGrabbableFlyingSprite],
                   [5, 6, 10, 101, false, true]);
  const first = attic.now();
  attic.run(56);
  assert.equal(attic.now() - first, 1680);
  assert.equal(attic.events[1][1], fly);

  const yard = room({outdoors: true});
  yard.run(895);
  const [visitor] = yard.butterflies;
  visitor.rect = [-30, 100, 0, 130];
  yard.update();
  assert.deepEqual(yard.events, []);
  yard.run(55);
  visitor.rect = [-29, 100, 1, 130];
  visitor.life = 1;
  yard.update();
  assert.deepEqual(yard.events, [[19, visitor, [-29, 100, 1, 130]]]);
  assert.equal(visitor.leaving, true);
  visitor.rect = [320, 300, 350, 330];
  yard.run(56);
  assert.equal(yard.events.length, 1);
  visitor.rect = [1024, 300, 1054, 330];
  yard.update();
  assert.equal(yard.events[0][1].rect, null);
});

// A butterfly layer as the preparer writes it in a room 1024 pixels wide: the window, the points of its sill and a
// hidden model of each kind with both flying and resting groups.
function layerDocument() {
  Object.assign(butterflyWind, {speed: 0, angle: 0, tick: 0});
  const element = attributes => ({
    attributes, getAttribute: key => attributes[key] ?? null,
    setAttribute(key, value) { attributes[key] = String(value); },
    removeAttribute(key) { delete attributes[key]; },
  });
  const images = () => [["FlyA", -5, 0, 30, 30], ["FlyA", -4, 1, 28, 28], ["FlyB", -10, 5, 40, 20],
                        ["RestingA", -5, 0, 30, 30], ["RestingB", -5, 0, 30, 30]].map(
    ([group, x, y, width, height]) => element({"data-butterfly-frame": group, x: String(x), y: String(y),
                                               width: String(width), height: String(height), display: "none"}));
  const copies = [0, 0];
  function model(variety, attributes) {
    const frames = images();
    const node = {
      ...element({...attributes}), frames,
      querySelectorAll: selector => frames.filter(
        frame => `[data-butterfly-frame="${frame.attributes["data-butterfly-frame"]}"]` === selector),
      cloneNode(deep) {
        assert.equal(deep, true);
        copies[variety]++;
        return model(variety, node.attributes);
      },
    };
    return node;
  }
  const models = [0, 1].map(variety => model(variety, {"data-butterfly-variety": String(variety), display: "none"}));
  const control = {checked: false};
  const foreground = {children: [], append(node) { this.children.push(node); }};
  const scene = new EventTarget();
  scene.querySelector = selector => selector === "[data-nursery-window]" ? control : foreground;
  const layer = {
    ...element({"data-butterfly-layer": "", "data-window": WINDOW.join(","),
                "data-sill": SILL.map(point => point.join(",")).join(" ")}),
    children: [...models], ownerSVGElement: {viewBox: {baseVal: {width: 1024, height: 768}}},
    querySelector: selector => models.find(
      node => `[data-butterfly-variety="${node.attributes["data-butterfly-variety"]}"]` === selector) ?? null,
    append(node) { layer.children.push(node); },
    closest: selector => selector === ".scene" ? scene : selector === "[hidden]" && layer.hidden ? layer : null,
  };
  const doc = {querySelectorAll: selector => (selector === "[data-butterfly-layer]" ? [layer] : [])};
  return {doc, layer, models, copies, control, foreground};
}

test("a lesson can point to the live butterfly behind glass only while it is drawn in this room", () => {
  const {doc, layer} = layerDocument();
  const scene = layer.closest(".scene");
  const {clock, advance} = pageClock();
  let draws = 0, signalled;
  clock.Math.random = () => { draws++; return 0; };
  layer.dispatchEvent = event => { signalled = event.detail.sprite; };
  bindButterflies(doc, clock);
  function visitors() {
    const sprites = [], before = draws;
    scene.dispatchEvent(new CustomEvent("babyz-lesson-visitors", {detail: {sprites}}));
    assert.equal(draws, before);
    return sprites;
  }
  advance(854);
  assert.deepEqual(visitors(), []); // The new sprite has no frame yet.
  advance();
  const [fly] = visitors();
  assert.equal(fly?.concept, 101);
  assert.equal(fly.inside, false);
  assert.deepEqual(fly.rect, [381, 2, 411, 32]);
  layer.hidden = true;
  assert.deepEqual(visitors(), []);
  layer.hidden = false;
  advance(41);
  assert.equal(signalled, fly);
  assert.equal(visitors()[0], fly);
  fly.rect = [-30, 50, 0, 80];
  assert.deepEqual(visitors(), []);
  fly.rect = [-29, 50, 1, 80];
  assert.equal(visitors()[0], fly);
  layer.children[2].remove = () => layer.children.pop();
  fly.leaving = true;
  advance();
  assert.equal(fly.rect, null);
  assert.deepEqual(visitors(), []);
});

test("one frame counter serves five rooms without moving a hidden visitor or delaying an overdue visit", () => {
  const layers = Array.from({length: 5}, () => layerDocument().layer);
  const [first, second] = layers;
  for (const layer of layers) layer.hidden = layer !== first;
  const {clock, timers, advance, now} = pageClock();
  let draws = 0;
  clock.Math.random = () => { draws++; return 0; };
  bindButterflies({querySelectorAll: () => layers}, clock);
  advance(855);
  assert.deepEqual(layers.map(layer => layer.children.length), [3, 2, 2, 2, 2]);
  const visitor = first.children[2], before = draws;
  first.hidden = true;
  second.hidden = false;
  advance(12);
  assert.equal(draws, before);
  assert.equal(second.children.length, 2);
  advance(); // Frame 868 is the next multiple of 14. The second room's initial wait has passed.
  assert.equal(now(), 26040);
  assert.equal(second.children.length, 3);
  advance();
  assert.equal(visitor.frames[0].attributes.display, undefined);
  first.hidden = false;
  second.hidden = true;
  advance();
  assert.equal(visitor.frames[1].attributes.display, undefined);
  assert.equal(second.children[2].frames[0].attributes.display, undefined);
  clock.dispatchEvent(new Event("pagehide"));
  assert.equal(timers.size, 0);
});

test("the house supplies the butterfly count across travel and browser history", () => {
  const {clock, timers} = pageClock();
  clock.Math.random = () => 0;
  const [first, second] = [layerDocument().layer, layerDocument().layer];
  const storage = {};
  bindButterflies({
    querySelectorAll: () => [first, second],
    getElementById: id => id === "babyz-house" ? {} : id === "babyz-storage" ? storage : null,
  }, clock);
  assert.equal(timers.size, 0);
  second.hidden = true;
  storage.updateButterflies(854);
  assert.deepEqual([first.children.length, second.children.length], [3, 2]);
  clock.dispatchEvent(Object.assign(new Event("pagehide"), {persisted: true}));
  first.hidden = true;
  second.hidden = false;
  storage.updateButterflies(867);
  assert.equal(second.children.length, 2);
  storage.updateButterflies(868);
  assert.equal(second.children.length, 3);
  clock.dispatchEvent(new Event("pagehide"));
  assert.equal(storage.updateButterflies, undefined);
});

test("the Back Yard layer needs no window and sends the butterfly to the baby's event listener", () => {
  const {doc, layer} = layerDocument();
  layer.removeAttribute("data-window");
  layer.removeAttribute("data-sill");
  layer.setAttribute("data-toy-class", "10009");
  const events = [];
  layer.dispatchEvent = event => events.push(event);
  let update;
  // Starting just left of the scene and a little way down lets the visitor move on screen by update 896.
  const draws = [0, 0, 0, 0, 0, 0, 0, 0, 1, 200];
  bindButterflies(doc, {Math: {random: () => (draws.shift() ?? 0) / 8192}, setTimeout(fn) { update = fn; }});
  for (let count = 0; count < 896; count++) update();
  assert.equal(layer.children.length, 3);
  assert.equal(events.length, 1);
  assert.deepEqual([events[0].type, events[0].bubbles, events[0].detail.event, events[0].detail.sprite.type],
                   ["babyz-event-to-all", true, 19, 5]);
  assert.equal(events[0].detail.sprite.toyClass, 10009);
});

function yardVisit() {
  const {doc, layer} = layerDocument();
  layer.removeAttribute("data-window");
  layer.removeAttribute("data-sill");
  const yard = layer.closest(".scene");
  let visitor, update;
  yard.dataset = {};
  yard.getBoundingClientRect = () => ({left: 0, top: 0, width: 1024});
  yard.querySelectorAll = () => [];
  layer.dispatchEvent = event => { visitor = event.detail.sprite; };
  const draws = [0, 0, 0, 0, 0, 0, 0, 0, 1, 200];
  bindButterflies(doc, {Math: {random: () => (draws.shift() ?? 0) / 8192}, setTimeout(fn) { update = fn; }});
  for (let count = 0; count < 896; count++) update();
  visitor.wait = 0;
  return {yard, visitor, update};
}

test("a butterfly follows the hand, lands and takes off at the next fifth update", () => {
  const {yard, visitor, update} = yardVisit();
  yard.getBoundingClientRect = () => ({left: 20, top: 40, width: 512});
  const point = (type, x, y) => yard.dispatchEvent(Object.assign(new Event(type),
    {isPrimary: true, pointerType: "mouse", clientX: x, clientY: y}));
  point("pointermove", 120, 140);
  update();
  assert.deepEqual(visitor.perch(), [200, 200]);
  point("pointermove", 140, 160);
  point("pointerup", 140, 160);
  // A pointerleave from a child reaches the scene's capture listener while crossing drawings.
  const crossing = new Event("pointerleave");
  Object.defineProperty(crossing, "target", {value: {}});
  yard.dispatchEvent(crossing);
  assert.deepEqual(visitor.perch(), [240, 240]);
  visitor.rect = [225, 225, 255, 255];
  update();
  assert.deepEqual(visitor.aim, [240, 240]);
  assert.equal(visitor.resting, null);
  update();
  assert.equal(visitor.resting, 0);
  update();
  assert.equal(visitor.resting, null);
  assert.equal(visitor.perch, null);
});

test("a lifted finger or a pointer leaving the yard releases the butterfly's target", () => {
  for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
    const {yard, visitor, update} = yardVisit();
    const touch = (type, isPrimary) => yard.dispatchEvent(Object.assign(new Event(type),
      {isPrimary, pointerType: "touch", clientX: 270, clientY: 190}));
    touch("pointerdown", true);
    touch(type, false);
    update();
    assert.deepEqual(visitor.perch(), [270, 190]);
    touch(type, true);
    update();
    assert.equal(visitor.perch, null);
  }
});

test("a butterfly can visit a loose record or its player until the disc is mounted or the player moves", () => {
  for (const dataset of [{record: "0"}, {recordPlayer: ""}]) {
    const {yard, visitor, update} = yardVisit();
    const toy = {id: "", dataset, isConnected: true, closest: selector => selector === ".scene" ? yard : null};
    toy.ownerSVGElement = {firstElementChild: toy, babyzRecordRect: () => [200, 150, 243, 177]};
    yard.querySelectorAll = selector => selector.includes("[data-record-layer]") ? [toy] : [];
    update();
    assert.deepEqual(visitor.perch(), [221, 156]);
    if (dataset.record) toy.ownerSVGElement.firstElementChild = {};
    else dataset.moving = "";
    update();
    assert.equal(visitor.perch, null);
  }
});

test("the car, moving toys and toys inside a fixture cannot give a butterfly a perch", () => {
  const {yard, visitor, update} = yardVisit();
  const unavailable = [{toyKind: "toy-car"}, {moving: ""}, {fall: "12"}, {chairSlot: "0"}, {cribX: "300"},
                       {chestSlot: "0"}, {shelfSlot: "1"}, {blockStructure: "member"}, {babyHolder: "1"}];
  yard.querySelectorAll = () => unavailable.map(dataset => ({
    id: "toy", dataset, isConnected: true, closest: selector => selector === ".scene" ? yard : null,
    getBoundingClientRect() { assert.fail("unexpected perch"); },
  }));
  update();
  assert.equal(visitor.perch, null);
});

test("a butterfly in the Back Yard loses the Flowers bowl when the chest takes it to another room", () => {
  const {yard, visitor, update} = yardVisit();
  let room = yard;
  const bowl = {
    id: "attic-flowers-closet-1", isConnected: true, dataset: {toyKind: "flowers"},
    closest: selector => selector === ".scene" ? room : null,
    getBoundingClientRect: () => ({left: 200, top: 220, width: 40, height: 60}),
  };
  yard.querySelectorAll = () => [bowl];
  update();
  assert.deepEqual(visitor.perch(), [220, 235]);
  // While the yard is hidden its butterfly stays still. The bowl is visible elsewhere on return.
  room = {};
  update();
  assert.equal(visitor.perch, null);
});

test("the Kitchen visitor waits for the particular window it chose to open", () => {
  const {doc, layer, control, foreground} = layerDocument();
  layer.removeAttribute("data-window");
  layer.removeAttribute("data-sill");
  const far = {checked: true}, middle = {checked: false};
  control.checked = true;
  const scene = layer.closest(".scene"), find = scene.querySelector;
  scene.querySelector = selector => {
    if (selector === '[data-nursery-window="KITCHEN_FR_WIND"]') return far;
    if (selector === '[data-nursery-window="KITCHEN_R_WIND"]') return middle;
    return find(selector);
  };
  layer.setAttribute("data-windows", JSON.stringify([
    ["KITCHEN_FR_WIND", WINDOW, [[410, 33]]], ["KITCHEN_R_WIND", WINDOW, [[410, 33]]],
  ]));
  const draws = [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0];
  let update;
  bindButterflies(doc, {Math: {random: () => (draws.shift() ?? 0) / 8192}, setTimeout(fn) { update = fn; }});
  for (let count = 0; count < 856; count++) update();
  assert.deepEqual(foreground.children, []);
  far.checked = false;
  middle.checked = true;
  update();
  assert.deepEqual(foreground.children, [layer.children[2]]);
  assert.equal(layer.children[2].frames[3].attributes.display, undefined);
});

test("only the open window moves a butterfly out from behind the glass", () => {
  const {doc, layer, control, foreground} = layerDocument();
  layer.setAttribute("data-sill", "410,33");
  let update;
  bindButterflies(doc, {Math: {random: () => 0}, setTimeout(fn) { update = fn; }});
  for (let count = 0; count < 855; count++) update();
  assert.deepEqual(foreground.children, []);
  control.checked = true;
  update();
  assert.deepEqual(foreground.children, [layer.children[2]]);
});

test("a playmate near the window startles the butterfly while the first baby is far away", () => {
  const {doc, layer, control} = layerDocument();
  layer.setAttribute("data-sill", "410,33");
  let update, draw = 0, checks = 0;
  const far = {rect: [700, 300, 740, 340]}, near = {rect: [425, 90, 465, 130]};
  layer.closest(".scene").dispatchEvent = ({type, detail}) => {
    assert.equal(type, "babyz-draw-order");
    detail.rect = far.rect;
    detail.babies = new Map([[{}, far], [{}, near]]);
    checks++;
  };
  bindButterflies(doc, {Math: {random: () => draw / 8192}, setTimeout(fn) { update = fn; }});
  for (let count = 0; count < 855; count++) update();
  control.checked = true;
  update();
  draw = 98; // Stay on the sill until startled.
  for (let count = 857; count < 860; count++) update();
  const frames = layer.children[2].frames;
  assert.equal(frames[3].attributes.display, undefined);
  assert.equal(checks, 0);
  update();
  assert.equal(checks, 1);
  assert.equal(frames[3].attributes.display, "none");
  assert.equal(frames[0].attributes.display, undefined);
});

test("a butterfly of the page is a copy of its kind's model in the room's layer, shown from its first update", () => {
  const {doc, layer, models, copies} = layerDocument();
  const {clock, timers, advance} = pageClock();
  bindButterflies({querySelectorAll: () => []}, clock);
  assert.equal(timers.size, 0);
  bindButterflies(doc, clock);
  advance(854);
  assert.deepEqual([copies, layer.children.length], [[1, 0], 3]);
  const copy = layer.children[2];
  assert.deepEqual([copy.attributes["data-butterfly"], copy.attributes.display,
                    "data-butterfly-variety" in copy.attributes], ["", "none", false]);
  advance();
  assert.deepEqual([copy.attributes.display, copy.attributes.transform], [undefined, "translate(386 2)"]);
  assert.deepEqual(copy.frames.map(frame => frame.attributes.display), [undefined, "none", "none", "none", "none"]);
  // A cached standalone page keeps its visitor and resumes with just one timer.
  clock.dispatchEvent(new Event("pagehide"));
  assert.equal(timers.size, 0);
  clock.dispatchEvent(new Event("pageshow"));
  clock.dispatchEvent(new Event("pageshow"));
  advance();
  assert.equal(copy.attributes.transform, "translate(401 18)");
  assert.deepEqual(copy.frames.map(frame => frame.attributes.display), ["none", undefined, "none", "none", "none"]);
  assert.deepEqual(models.map(node => node.attributes.display), ["none", "none"]);
});
