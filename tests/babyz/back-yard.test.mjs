// The Back Yard's outdoor recordings (web/babyz/back-yard.mjs, babyz/rooms.md#the-outdoor-recordings): the draws that
// RealInitArea makes as the page opens, each part of RunUpdate's look with chosen draws, the pans in DirectSound's
// hundredths of a decibel and the channels' gains, the dog's event 13, and the yard of a page on a model of its scene:
// the first look at update 14, a recording at the same pan that plays on, the event that reaches the baby with the
// DistantDog as its sprite, and leaving and coming back on the house page.
import assert from "node:assert/strict";
import test from "node:test";
import {
  backYard, bindBackYard, DISTANT_DOG, DISTANT_DOG_SPRITE, directSoundPan, lookAround, panGains,
} from "../../web/babyz/back-yard.mjs";

// The value of random() whose draw, rand() >> 2, is `value`.
const roll = value => (value * 4 + 1) / 32768;
// Whether a gain is the expected one, but for rounding.
const near = (actual, expected) => Math.abs(actual - expected) < 1e-12;

// A draw that answers `values` in order and keeps the range of each draw.
function scripted(values) {
  const ranges = [];
  const draw = range => {
    assert.ok(values.length, `no draw left for the range ${range}`);
    const value = values.shift();
    assert.ok(value < range, `${value} is no draw of ${range}`);
    ranges.push(range);
    return value;
  };
  return {draw, ranges, values};
}

// A yard whose birds, machines, hammering and dog are all off.
const quietYard = () => ({
  birds: false, sprinkler: {on: false, next: 0, pan: 60}, lawnmower: {on: false, next: 0, pan: 80},
  chainsaw: {on: false, next: 0, pan: -70}, hammering: {on: false}, barks: {on: false, pan: -60},
});

// One look at update `now` with the draws `values`, which it must take all: the recordings it plays, with each event
// it sends as ["event", event, point], and the ranges of its draws.
function look(yard, now, values) {
  const draws = scripted([...values]), played = [];
  lookAround(yard, now, draws.draw, (action, index, pan) => played.push([action, index, pan]),
             (event, at) => played.push(["event", event, at]));
  assert.deepEqual(draws.values, []);
  return {played, ranges: draws.ranges};
}

// The draws of a look at a quiet yard that keep it quiet: the birds, the three machines, the hammering, the dog and
// the chance of 25 for the rare recordings.
const STAY_QUIET = [3, 2, 2, 2, 2, 2, 25];

test("the yard draws its birds, its machines, the hammering and the dog in RealInitArea's order", () => {
  // The birds sing at 24, the chainsaw is on at 4 on the left at -90 + 0, the lawnmower off at 5 on the right at
  // 50 + 40, the sprinkler on at 3 on the right at 50 + 0, the hammering on at 4 and the dog off at 99 on the left at
  // -90 + 20.
  const draws = scripted([24, 4, 49, 0, 5, 50, 40, 3, 50, 0, 4, 99, 10, 20]);
  assert.deepEqual(backYard(draws.draw), {
    birds: true, sprinkler: {on: true, next: 0, pan: 50}, lawnmower: {on: false, next: 0, pan: 90},
    chainsaw: {on: true, next: 0, pan: -90}, hammering: {on: true}, barks: {on: false, pan: -70},
  });
  assert.deepEqual(draws.ranges, [100, 100, 100, 41, 100, 100, 41, 100, 100, 41, 100, 100, 100, 41]);
  assert.deepEqual(draws.values, []);
  // The birds are quiet at 25, the others off at 5 and on at 4.
  assert.deepEqual(backYard(scripted([25, 5, 0, 0, 4, 0, 0, 5, 0, 0, 5, 4, 0, 0]).draw), {
    birds: false, sprinkler: {on: false, next: 0, pan: -90}, lawnmower: {on: true, next: 0, pan: -90},
    chainsaw: {on: false, next: 0, pan: -90}, hammering: {on: false}, barks: {on: true, pan: -90},
  });
});

test("the pan becomes DirectSound's in hundredths of a decibel, truncated toward zero, and lowers one channel", () => {
  assert.deepEqual([100, -100, -90, 50, 5, 4, 0, -4, -5, -51].map(directSoundPan),
                   [10000, -10000, -7290, 1250, 1, 0, 0, 0, -1, -1326]);
  assert.deepEqual(panGains(0), [1, 1]);
  // A pan of 2000 to the right leaves the left channel 20 decibels lower, and one to the left the right channel.
  const toRight = panGains(2000), toLeft = panGains(-2000);
  assert.ok(near(toRight[0], 0.1) && toRight[1] === 1 && toLeft[0] === 1 && near(toLeft[1], 0.1));
  // The hammering's pan, -90, leaves the right channel 72.9 decibels lower.
  const [hammerLeft, hammerRight] = panGains(directSoundPan(-90));
  assert.ok(hammerLeft === 1 && near(hammerRight, 10 ** -3.645));
});

test("the yard looks only on every 14th update", () => {
  for (const now of [1, 13, 15, 27]) assert.deepEqual(look(quietYard(), now, []).played, []);
  const {played, ranges} = look(quietYard(), 28, STAY_QUIET);
  assert.deepEqual([played, ranges], [[], [100, 100, 100, 100, 100, 100, 100]]);
});

test("birds that sing chirp from either list at a pan of -100 to 100 and go quiet at a chance of 10", () => {
  const yard = {...quietYard(), birds: true};
  // A chirp at 29: recording 12 of the first list, the pan -100 + 200, and the birds sing on at 89.
  let {played, ranges} = look(yard, 14, [29, 12, 200, 89, 2, 2, 2, 2, 2, 25]);
  assert.deepEqual(played, [["birds", 12, 100]]);
  assert.deepEqual(ranges, [100, 13, 201, 100, 100, 100, 100, 100, 100, 100]);
  assert.equal(yard.birds, true);
  // At 30 no chirp, at 9 recording 4 of the other list at -100, and the birds go quiet at 90.
  ({played, ranges} = look(yard, 28, [30, 9, 4, 0, 90, 2, 2, 2, 2, 2, 25]));
  assert.deepEqual(played, [["other-birds", 4, -100]]);
  assert.deepEqual(ranges.slice(0, 5), [100, 100, 5, 201, 100]);
  assert.equal(yard.birds, false);
  // Quiet birds start at 2, birds that sing may stay silent at 30 and 10, and quiet birds stay quiet at 3.
  look(yard, 42, [2, 2, 2, 2, 2, 2, 25]);
  assert.equal(yard.birds, true);
  assert.deepEqual(look(yard, 56, [30, 10, 90, 2, 2, 2, 2, 2, 25]).played, []);
  assert.equal(yard.birds, false);
  look(yard, 70, STAY_QUIET);
  assert.equal(yard.birds, false);
});

test("a machine plays at its pan once its update has passed, and one that is off starts at 2 and 2 again", () => {
  const yard = quietYard();
  yard.sprinkler.on = true;
  Object.assign(yard.chainsaw, {on: true, next: 100});
  // Update 98: the sprinkler plays and stays on at 89, the lawnmower starts at 1 and 1, and the chainsaw's update,
  // 100, has not passed.
  let {played, ranges} = look(yard, 98, [3, 89, 1, 1, 2, 2, 25]);
  assert.deepEqual(played, [["sprinkler", 0, 60]]);
  assert.equal(ranges.length, 7);
  assert.deepEqual([yard.sprinkler, yard.lawnmower.on, yard.chainsaw.next],
    [{on: true, next: 210, pan: 60}, true, 100]);
  // Update 112: the lawnmower plays and stops at 90, 154 updates on, and the chainsaw plays and stays on at 0, 112 on.
  ({played} = look(yard, 112, [3, 90, 0, 2, 2, 25]));
  assert.deepEqual(played, [["lawnmower", 0, 80], ["chainsaw", 0, -70]]);
  assert.deepEqual([yard.lawnmower, yard.chainsaw.next], [{on: false, next: 266, pan: 80}, 224]);
  // A machine plays only after its update: the sprinkler's, 210, holds at 210 and has passed at 224, and the
  // chainsaw's, 224, holds at 224 and has passed at 238.
  assert.deepEqual(look(yard, 210, [3, 2, 2, 2, 25]).played, []);
  assert.deepEqual(look(yard, 224, [3, 0, 2, 2, 2, 25]).played, [["sprinkler", 0, 60]]);
  assert.deepEqual(look(yard, 238, [3, 2, 0, 2, 2, 25]).played, [["chainsaw", 0, -70]]);
  // A machine that is off stays off at 1 and then 2, and at 2 without a second draw.
  const off = quietYard();
  look(off, 14, [3, 1, 2, 2, 2, 2, 2, 25]);
  assert.deepEqual([off.sprinkler.on, off.lawnmower.on, off.chainsaw.on], [false, false, false]);
});

test("the hammering plays on the left and the dog at its pan at a chance of 20, and they go on at 95", () => {
  const yard = quietYard();
  yard.hammering.on = yard.barks.on = true;
  // The hammering at 19 goes on at 94 with recording 2, and the dog at 19 stops at 95 after recording 5 and sends no
  // event at 50.
  let {played, ranges} = look(yard, 14, [3, 2, 2, 2, 19, 94, 2, 19, 95, 5, 50, 25]);
  assert.deepEqual(played, [["hammering", 2, -90], ["barks", 5, -60]]);
  assert.deepEqual(ranges, [100, 100, 100, 100, 100, 100, 3, 100, 100, 6, 100, 100]);
  assert.deepEqual([yard.hammering.on, yard.barks.on], [true, false]);
  // At 20 the hammering is silent and stays on, and the dog that is off stays off at 1 and then 2.
  ({played} = look(yard, 28, [3, 2, 2, 2, 20, 1, 2, 25]));
  assert.deepEqual([played, yard.hammering.on, yard.barks.on], [[], true, false]);
  // The dog starts at 1 and 1.
  look(yard, 42, [3, 2, 2, 2, 20, 1, 1, 25]);
  assert.equal(yard.barks.on, true);
});

test("half the dog's barks send event 13 about the DistantDog, which lies at the room's point (0, 0)", () => {
  const yard = quietYard();
  yard.barks.on = true;
  // The dog at 0 goes on at 0 with recording 0, and at 49 it sends event 13 before the chance of the rare recordings.
  const {played, ranges} = look(yard, 14, [3, 2, 2, 2, 2, 0, 0, 0, 49, 25]);
  assert.deepEqual(played, [["barks", 0, -60], ["event", 13, [0, 0]]]);
  assert.deepEqual(ranges, [100, 100, 100, 100, 100, 100, 100, 6, 100, 100]);
  assert.deepEqual(DISTANT_DOG, [0, 0]);
  // A dog that does not bark draws no chance for the event.
  assert.deepEqual(look(yard, 28, [3, 2, 2, 2, 2, 20, 25]).played, []);
});

test("now and then the wind blows in the middle, or insects, frogs or a plane sound at a pan of -100 to 100", () => {
  const rare = values => look(quietYard(), 14, [3, 2, 2, 2, 2, 2, ...values]).played;
  assert.deepEqual(rare([24, 0, 1]), [["wind", 1, 0]]);
  assert.deepEqual(rare([24, 1, 0, 1, 150]), [["insects", 1, 50]]);
  assert.deepEqual(rare([24, 1, 1, 0, 100]), [["frogs", 0, 0]]);
  assert.deepEqual(rare([24, 1, 1, 1, 1, 1, 3]), [["plane", 0, -97]]);
  assert.deepEqual(rare([24, 1, 1, 1, 1, 2]), []);
  assert.deepEqual(rare([24, 1, 1, 1, 2]), []);
  assert.deepEqual(rare([25]), []);
});

// The Back Yard's scene, in a house section with `house`. The page's draws take `draws` in order, then 99. `events`
// keeps the recordings the yard asks for, [action, index, gains], the events it sends to the characters, [type,
// event, point], and its other events by type. Each recording it
// asks for is answered with a model of a playing one.
function backYardPage({house = false, hidden = false, draws = []} = {}) {
  const events = [], timers = new Set(), recordings = [];
  let elapsed = 0;
  const section = {hidden}, doc = new EventTarget(), storage = {};
  doc.getElementById = id => id === "babyz-storage" ? storage : id === "babyz-house" && house ? {} : null;
  const scene = {
    ownerDocument: doc,
    closest: selector => selector === "[hidden]" && house && section.hidden ? section : null,
    dispatchEvent(event) {
      assert.equal(event.bubbles, true);
      if (event.type === "babyz-back-yard-sound") {
        const recording = {ended: false, paused: false};
        event.detail.recording = recording;
        recordings.push(recording);
        events.push([event.detail.action, event.detail.index, event.detail.gains]);
      } else if (event.type === "babyz-event-to-all") {
        events.push([event.type, event.detail.event, event.detail.at, event.detail.sprite]);
      } else events.push(event.type);
      return true;
    },
  };
  const clock = Object.assign(new EventTarget(), {
    Math: {random: () => roll(draws.length ? draws.shift() : 99)},
    setTimeout(listener, ms) {
      assert.equal(ms, 30);
      const timer = () => { elapsed += ms; listener(); };
      timers.add(timer);
      return timer;
    },
    clearTimeout(timer) { timers.delete(timer); },
  });
  const yard = bindBackYard(scene, clock);
  let update = 0;
  return {
    yard, events, draws, recordings, timers, storage, get elapsed() { return elapsed; },
    advanceTo(last) {
      for (; update < last; update++) {
        for (const listener of [...timers]) {
          timers.delete(listener);
          listener();
        }
      }
    },
    // The travel hides or shows the room's section.
    hide(hidden, event) {
      section.hidden = hidden;
      doc.dispatchEvent(new Event(event));
    },
    pagehide(persisted) {
      clock.dispatchEvent(Object.assign(new Event("pagehide"), {persisted}));
    },
  };
}

// The page's opening draws: the birds and the other machines off, and the sprinkler on at the pan 50 + 0.
const OPENING = [99, 99, 0, 40, 99, 0, 0, 0, 50, 0, 99, 99, 0, 0];
const SPRINKLER = ["sprinkler", 0, panGains(1250)];

test("the page draws the yard as it opens and plays a machine at its first look, at its pan", () => {
  const page = backYardPage({draws: [...OPENING]});
  assert.deepEqual(page.yard.sprinkler, {on: true, next: 0, pan: 50});
  assert.deepEqual(page.draws, []);
  // Update 14: the birds stay quiet at 99 and the sprinkler stays on at 0.
  page.draws.push(99, 0);
  page.advanceTo(13);
  assert.deepEqual([page.events, page.draws], [[], [99, 0]]);
  page.advanceTo(14);
  assert.equal(page.elapsed, 420);
  assert.deepEqual([page.events, page.draws, page.yard.sprinkler.next], [[SPRINKLER], [], 126]);
  const [left, right] = SPRINKLER[2];
  assert.ok(near(left, 10 ** -0.625) && right === 1);
});

test("a recording that plays at the same pan plays on, and one that has ended or stopped plays again", () => {
  const page = backYardPage({draws: [...OPENING, 99, 0]});
  page.advanceTo(14);
  const started = page.elapsed;
  page.events.splice(0);
  // At update 140 the sprinkler's update, 126, has passed and it stays on at 0, but its recording still plays.
  page.advanceTo(139);
  page.draws.push(99, 0);
  page.advanceTo(140);
  assert.equal(page.elapsed - started, 3780);
  assert.deepEqual([page.events, page.draws, page.yard.sprinkler.next], [[], [], 252]);
  // At update 252 its update holds, and at 266 the ended recording plays again.
  page.recordings[0].ended = true;
  page.advanceTo(252);
  assert.deepEqual([page.events, page.yard.sprinkler.next], [[], 252]);
  page.advanceTo(265);
  page.draws.push(99, 0);
  page.advanceTo(266);
  assert.deepEqual([page.events, page.yard.sprinkler.next], [[SPRINKLER], 378]);
  // A recording that was stopped plays again too, at update 392.
  page.recordings[1].paused = true;
  page.advanceTo(391);
  page.draws.push(99, 0);
  page.advanceTo(392);
  assert.deepEqual(page.events, [SPRINKLER, SPRINKLER]);
});

test("the page sends the dog's event 13 to the characters with the DistantDog's draw point", () => {
  // The opening draws with the dog on at the pan 50 + 0, and the first look's: the dog barks recording 3 and sends
  // the event at 0. The DistantDog is the event's sprite, a fixture by its adjective 0 of 5.
  const opening = [99, 99, 0, 0, 99, 0, 0, 99, 0, 0, 99, 0, 50, 0];
  const page = backYardPage({draws: [...opening, 99, 99, 99, 99, 99, 0, 0, 3, 0, 99]});
  assert.deepEqual(page.yard.barks, {on: true, pan: 50});
  page.advanceTo(14);
  assert.deepEqual(page.events, [["barks", 3, panGains(1250)], ["babyz-event-to-all", 13, [0, 0], {kind: 5}]]);
  assert.equal(page.events[1][3], DISTANT_DOG_SPRITE);
  assert.deepEqual(page.draws, []);
});

for (const travel of ["babyz-room-enter", "babyz-house-visit"]) {
  test(`the Back Yard follows the house clock and keeps its machines across ${travel}`, () => {
    const page = backYardPage({house: true, hidden: true, draws: [...OPENING, 99, 0]});
    assert.equal(page.timers.size, 0);
    // The house can resume partway through the shell count. A hidden yard draws nothing.
    page.storage.updateBackYard(126);
    page.hide(false, travel);
    page.storage.updateBackYard(139);
    assert.deepEqual([page.events, page.draws], [[], [99, 0]]);
    page.storage.updateBackYard(140);
    assert.deepEqual([page.events.splice(0), page.draws, page.yard.sprinkler.next], [[SPRINKLER], [], 252]);
    // Travel stops the recording immediately, before another frame arrives.
    page.hide(true, travel);
    assert.deepEqual(page.events.splice(0), ["babyz-back-yard-quiet"]);
    page.draws.push(99, 0);
    page.storage.updateBackYard(266);
    page.hide(false, travel);
    page.storage.updateBackYard(279);
    assert.deepEqual([page.events, page.draws], [[], [99, 0]]);
    page.storage.updateBackYard(280);
    assert.deepEqual([page.events, page.draws, page.yard.sprinkler.next], [[SPRINKLER], [], 392]);
  });
}

test("a cached house keeps its yard clock until the page closes", () => {
  const page = backYardPage({house: true, draws: [...OPENING, 99, 0]});
  page.storage.updateBackYard(14);
  page.pagehide(true);
  assert.deepEqual(page.events.splice(0), [SPRINKLER, "babyz-back-yard-quiet"]);
  page.storage.updateBackYard(140);
  page.pagehide(false);
  assert.equal(page.storage.updateBackYard, undefined);
  page.hide(true, "babyz-room-enter");
  assert.deepEqual(page.events, [SPRINKLER, "babyz-back-yard-quiet"]);
});

test("a standalone yard keeps one timer across a cached visit and clears it on close", () => {
  const page = backYardPage({draws: [...OPENING]});
  assert.equal(page.storage.updateBackYard, undefined);
  page.advanceTo(13);
  page.pagehide(true);
  assert.equal(page.timers.size, 1);
  page.advanceTo(14);
  page.pagehide(false);
  assert.equal(page.timers.size, 0);
  assert.deepEqual(page.events, [SPRINKLER, "babyz-back-yard-quiet"]);
});
