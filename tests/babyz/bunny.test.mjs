// An authored bunny with a short hop, a watch that needs a transition, and a run long enough to cross the yard.
// The same live model renderer and script commands draw the Back Yard's visitor (babyz/toys.md#the-bunny).
import assert from "node:assert/strict";
import test from "node:test";
import {bindBackYard} from "../../web/babyz/back-yard.mjs";
import {bunnyTurn, bunnyVisit, inReach, nearBunny} from "../../web/babyz/bunny.mjs";
import {drawGazingFrame, pictureMarkup} from "../../web/babyz/live-models.mjs";
import {aimFudger, bindEntryPlayback, pointAngle, runMetascript, scriptChoices, transitionPath}
  from "../../web/babyz/entry-playback.mjs";

const player = {aimFudger, pointAngle, runMetascript, scriptChoices, transitionPath};
// The table, starting index, entry side and two target coordinates, all after the shift by two.
const visitDraws = (side, ...words) => [...words, ...Array(150 - words.length).fill(0), 0, side, 50, 0];
const middle = ([left, top, right, bottom]) => [(left + right) / 2, (top + bottom) / 2];

test("the bunny stops turning at a half turn but keeps its speed when it turns past one", () => {
  for (const sign of [-1, 1]) {
    const turn = {target: -50 * sign, top: 10, step: 10 / 3, velocity: 0};
    assert.equal(bunnyTurn(aimFudger, turn, 125 * sign), 128 * sign);
    assert.equal(turn.velocity, 0);
    assert.equal(bunnyTurn(aimFudger, turn, 128 * sign), -125 * sign);
    assert.equal(turn.velocity, 3 * sign);
  }
});

function form() {
  const ball = {diameter: 10, shown: true, fill: 0, outline: -1, outlineColor: -1, fuzz: 0, texture: null};
  const pose = (z, y = 0) => ({frame: [[0, y, z, 0, 0, 0]]});
  return {
    palette: ["#ac8765"], roll: 0, scales: {points: 256, balls: 256}, balls: [ball], lines: [], paintBalls: [],
    textures: [], baseBallCount: 1, addedGroups: [], attached: {}, tears: [], glue: 0, belly: 0, head: null,
    frames: {9: pose(0), 21: pose(-320), 22: pose(0), 23: pose(0, -5), 24: pose(0), 25: pose(0, 5),
             328: pose(0), 334: pose(-760)},
    start: 79, transitions: [[3, 60, 130]], actions: {2: [60, 60], 3: [60, 130], 7: [130, 130], 69: [189, 189]},
    scripts: {2: [[9, 21]], 3: [[22, 23]], 7: [[24, 25]], 69: [[328, 334]],
              42: [[["setFudgerRate2", 3, 2000], ["setFudgerTarget2", 3, ["rand2", -30, 30]], ["playAction2", 7, 1]]],
              66: [[["playAction2", 42, 1]]], 67: [[["lookForward0"], ["playAction2", 7, 2]]]},
  };
}

test("the bunny opens with level lids and aims them on every update without a baby's random blink", () => {
  const model = form();
  model.palette.push("#ffffff", "#2654ab");
  model.lidColors = {upper: "#df9523", skin: "#674900", left: 2};
  model.eyes = [{eye: 1, iris: 3}, {eye: 2, iris: 4}];
  model.baseBallCount = 5;
  for (const [fill, diameter] of [[1, 32], [2, 10]]) {
    for (const z of [-24, 24]) {
      model.balls.push({...model.balls[0], fill, diameter});
      model.frames[9].frame.push([0, 0, z, 0, 0, 0]);
    }
  }
  // Hold one pose so only the lids change. The initial script draw happens before RunUpdate.
  model.scripts[2] = [Array(11).fill(9)];
  const shown = [], draws = visitDraws(0);
  const room = {form: model, width: 640, height: 600, floor: () => 0, points: () => ({}),
                show: picture => shown.push(picture)};
  const visit = bunnyVisit(room, player, () => {
    assert.ok(draws.length);
    return draws.shift() << 2;
  });
  for (let tick = 141; tick <= 150; tick++) visit.update(tick);
  const pose = (closure, slant) => drawGazingFrame(model, 9, null, -64, null,
    {leftClosure: closure, rightClosure: closure, leftSlant: slant, rightSlant: slant}, from => from).data;
  assert.deepEqual(shown[0].data, pose(30, 0));
  assert.deepEqual(shown[1].data, pose(32, 3));
  assert.deepEqual(shown.at(-1).data, pose(32, 15));
  assert.notDeepEqual(shown[0].data, shown.at(-1).data);
  const markup = pictureMarkup(shown.at(-1));
  assert.match(markup, /#df9523/);
  assert.match(markup, /#674900/);
  assert.match(markup, /#2654ab/);
  assert.doesNotMatch(markup, /data-eye|<circle/);
});

test("the Watering Can takes precedence, then the nearest baby or hand, with the baby first in a tie", () => {
  const point = [0, 0], find = points => nearBunny(point, points);
  assert.deepEqual(find({can: [299, 0], hand: [1, 0], baby: [0, 0]}), {at: [299, 0], flee: true});
  assert.deepEqual(find({can: [300, 0], baby: [90, 0], hand: [0, 90]}), {at: [90, 0], flee: true});
  assert.deepEqual(find({baby: [90, 0], hand: [0, 89]}), {at: [0, 89], flee: true});
  assert.deepEqual(find({baby: [199, 0]}), {at: [199, 0], flee: true});
  assert.deepEqual(find({baby: [200, 0], hand: [100, 0]}), {at: [200, 0], flee: false});
  assert.deepEqual(find({baby: [499, 0]}), {at: [499, 0], flee: false});
  assert.equal(find({baby: [500, 0], can: [300, 0], hand: [99.5, 0]}), null);
});

test("the bunny watches the nearest playmate and flees when any baby gets close enough", () => {
  const point = [100, 400], babies = [[550, 400], [100, 180], [320, 400]];
  assert.deepEqual(nearBunny(point, {babies}), {at: [100, 180], flee: false});
  babies[2] = [150, 400];
  assert.deepEqual(nearBunny(point, {babies, hand: [100, 450]}), {at: [150, 400], flee: true});
  assert.deepEqual(nearBunny(point, {babies, can: [100, 130]}), {at: [100, 130], flee: true});
});

test("the reach depends on the body's turn, including its change at 70", () => {
  for (const [turn, reach] of [[0, 100], [-64, 200], [64, 200], [69, 185], [-70, 128], [128, 28]]) {
    assert.equal(inReach([0, 0], [reach, 0], turn), true);
    assert.equal(inReach([0, 0], [reach + 1, 0], turn), false);
  }
});

test("the left and right starts differ in height and the hop travels by the frame's own depth", () => {
  for (const [side, x, y, end] of [[49, -200, 470, 120], [50, 840, 400, 520]]) {
    const shown = [], draws = visitDraws(side);
    const room = {form: form(), width: 640, height: 600, floor: () => 0,
                  show: (_, origin, rect) => shown.push(middle(rect))};
    const visit = bunnyVisit(room, player, () => (draws.shift() ?? 0) << 2);
    assert.deepEqual(shown, [[x, y]]);
    visit.update(141);
    assert.deepEqual(shown.at(-1), [end, y]);
    visit.update(142); // The target is within reach. The transition is glued at the chest.
    assert.deepEqual(shown.at(-1), [end, y]);
    visit.update(143);
    assert.deepEqual(shown.at(-1), [end, y - 5]);
    visit.update(144); // The first watching frame keeps the last frame's chest in place.
    assert.deepEqual(shown.at(-1), [end, y - 5]);
    assert.deepEqual(middle(visit.sprite.rect), [end, y - 5]);
  }
});

test("each visit picks its own watching motions without drawing again from the yard", () => {
  const model = form();
  model.scripts[66] = [[["playAction2", 43, 1]]];
  model.scripts[43] = [[["playAction2", 7, 1]], [["playAction2", 7, 1]], [["playAction2", 5, 2]]];
  model.actions[5] = [130, 130];
  model.scripts[5] = [[22, 23], [24, 25]];
  for (const first of [1, 0]) {
    // Hop 2, watch 66, the third script of 43, first motion 5, transition 3, second motion 5.
    const draws = [...visitDraws(0, 0, 0, 2, first, first, 1 - first), 0]; // The yard picks 66 over 42.
    const heights = [];
    const room = {form: model, width: 640, height: 600, floor: () => 0, points: () => ({}),
                  show: (_, origin, rect) => heights.push(middle(rect)[1])};
    const visit = bunnyVisit(room, player, () => {
      assert.ok(draws.length);
      return draws.shift() << 2;
    });
    for (let tick = 141; tick <= 147; tick++) visit.update(tick);
    assert.equal(draws.length, 0);
    const y = first ? 470 : 460;
    assert.deepEqual(heights, [470, 470, 470, 465, 465, y, y, 465]);
  }
});

test("a watching bunny sends event 19 every 28th update, then flees and clears the very same sprite", () => {
  const received = [], points = {};
  let removed = false;
  const room = {
    form: form(), width: 640, height: 600, floor: () => 0, points: () => points,
    show() {}, event: (event, sprite) => received.push([event, sprite]), remove() { removed = true; },
  };
  const {update, sprite} = bunnyVisit(room, player, () => 4);
  points.baby = [350, 470];
  for (let tick = 141; tick < 168; tick++) assert.equal(update(tick), true);
  assert.deepEqual(received, []);
  update(168);
  assert.equal(received[0][0], 19);
  assert.equal(received[0][1], sprite);
  assert.deepEqual([sprite.type, sprite.kind, sprite.concept, sprite.comforting, sprite.grabable],
                   [12, 6, 102, 100, false]);
  assert.equal(removed, false);
  points.hand = middle(sprite.rect);
  assert.equal(update(169), true); // The check is on every fifth update.
  assert.equal(update(170), true);
  assert.equal(update(171), false);
  assert.equal(removed, true);
  assert.equal(received[0][1].rect, null);
});

test("the yard shares the baby's script functions once, draws on tick 140 and deletes the visitor on exit", () => {
  const doc = new EventTarget(), scene = new EventTarget();
  const bunny = {
    ownerSVGElement: {viewBox: {baseVal: {width: 640, height: 600}}}, dataset: {}, attributes: {display: "none"},
    setAttribute(key, value) { this.attributes[key] = value; },
    removeAttribute(key) { delete this.attributes[key]; }, replaceChildren() { this.innerHTML = ""; },
  };
  doc.getElementById = id => id === "yard-bunny-model" ? {textContent: JSON.stringify(form())} : null;
  doc.querySelectorAll = () => [];
  bindEntryPlayback(doc);
  const requests = [], draws = [];
  doc.addEventListener("babyz-script-player", event => requests.push(event.detail));
  scene.ownerDocument = doc;
  scene.dataset = {};
  scene.querySelector = selector => selector === "#yard-bunny" ? bunny : {dataset: {roomFloors: "0", floorCell: "640"}};
  let hidden = false, tick, elapsed = 0;
  const signals = [];
  let signalled;
  scene.addEventListener("babyz-event-to-all", event => {
    signals.push([event.detail.event, elapsed]);
    signalled = event.detail.sprite;
  });
  const visitors = () => {
    const sprites = [];
    scene.dispatchEvent(new CustomEvent("babyz-lesson-visitors", {detail: {sprites}}));
    return sprites;
  };
  scene.closest = () => hidden ? {} : null;
  const clock = {
    Math: {random: () => (draws.shift() ?? 99) / 8192},
    setTimeout(fn, ms) {
      assert.equal(ms, 30);
      tick = () => { elapsed += ms; fn(); };
    },
  };
  bindBackYard(scene, clock);
  assert.deepEqual(requests, [player]);
  const run = count => { while (count-- > 0) tick(); };
  run(139);
  assert.equal(bunny.attributes.display, "none");
  draws.push(4, ...visitDraws(0)); // The visit draw precedes the birds and machines.
  tick();
  assert.equal(elapsed, 4200);
  assert.deepEqual(middle(bunny.dataset.hitRect.split(",").map(Number)), [-200, 470]);
  assert.match(bunny.innerHTML, /<path fill="#ac8765"/);
  assert.deepEqual(visitors(), []); // Still entirely to the left of the yard.
  tick();
  assert.equal(elapsed, 4230);
  assert.deepEqual(middle(bunny.dataset.hitRect.split(",").map(Number)), [120, 470]);
  const [visitor] = visitors();
  assert.equal(visitor?.concept, 102);
  assert.deepEqual(visitor.rect, bunny.dataset.hitRect.split(",").map(Number));
  hidden = true;
  assert.deepEqual(visitors(), []);
  hidden = false;
  // The bunny starts after the sprites have updated on frame 140. Its first signal comes on frame 168.
  run(27);
  assert.deepEqual(signals, [[19, 5040]]);
  assert.equal(signalled, visitor);
  doc.dispatchEvent(new Event("babyz-baby-leave"));
  assert.deepEqual(visitors(), []);
  assert.equal(visitor.rect, null);
  assert.equal(bunny.attributes.display, "none");
  assert.equal(bunny.dataset.hitRect, undefined);
  hidden = true;
  draws.push(5);
  run(252); // Tick 420 while away. No visit draw.
  assert.deepEqual(signals, [[19, 5040]]);
  assert.deepEqual(draws, [5]);
  hidden = false;
  run(140);
  assert.equal(bunny.attributes.display, "none");
  run(139);
  draws.push(0);
  tick();
  assert.equal(bunny.attributes.display, undefined);
  assert.equal(requests.length, 1);
});
