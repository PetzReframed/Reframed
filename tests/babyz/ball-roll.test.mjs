// The roll of the Rubber Star Ball and the Rubber Duo Ball (web/babyz/intercom.mjs, babyz/toys.md#the-roll-of-the-balls):
// Sprite_Ball::RunUpdate's rolling group by heading and speed, one frame in each update, the frames a ball that has
// bounced drops while it moves faster than 3, the frame a stopped ball rests on, and the Duo Ball's own draws. Then
// the Beach Ball's own update and release (babyz/toys.md#the-beach-ball) and the sound of the ground under a ball
// (babyz/toys.md#the-ground-under-a-toy).
import assert from "node:assert/strict";
import test from "node:test";
import {createHouseTimers} from "../../web/babyz/house-travel.mjs";
import {beachQuarter, beachSpeedClass, bindNurseryToy, rollingGroup, surfaceContact}
  from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1, clientX: 178, clientY: 80};
// The groups of an authored ball, each frame 36 pixels square, with fewer rolling frames than the installed balls.
const GROUPS = [["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1], ["UsedA", 3], ["UsedB", 2], ["UsedC", 3],
                ["UsedD", 2], ["UsedE", 3], ["UsedF", 2], ["UsedG", 3], ["UsedH", 2]];

// A ball in a 256 by 240 room over four 64-pixel floor columns, as in nursery-intercom.test.mjs, with the surface map's
// `materials` row by row. `shown` lists the frame the module shows each time it shows one, as the group and the
// frame's place in it. `tell` sends the ball a document event of the baby's playback, which names the ball's id.
function ball(id, dataset, random, storage, materials = "dddd,d55d,dddd,dddd") {
  const timers = new Set(), hides = [], shown = [], sounds = [], heard = {};
  const clock = {
    Math: {random}, localStorage: storage,
    addEventListener(type, fn) { if (type === "pagehide") hides.push(fn); },
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials: materials}};
  const scene = Object.assign(new EventTarget(), {
    dataset: {}, querySelectorAll: () => [],
    querySelector: s => s === "[data-room-floors]" ? surface : s === '.movable-toy [data-toy-kind="toy-car"]' ? {} : null,
  });
  const groups = Object.fromEntries(GROUPS.map(([group, count]) => [group, Array.from({length: count}, (_, index) => ({
    getAttribute: key => ({x: 0, y: 0, width: 36, height: 36})[key],
    setAttribute() {}, removeAttribute() { shown.push(group + " " + index); },
  }))]));
  const toy = {
    id, dataset, ownerDocument: {addEventListener(type, fn) { (heard[type] ??= []).push(fn); }}, closest: () => scene,
    ownerSVGElement: {viewBox: {baseVal: {width: 256, height: 240}}, getAttribute: () => null,
                      getScreenCTM: () => ({inverse() {}}),
                      createSVGPoint: () => ({matrixTransform() { return this; }})},
    querySelectorAll: selector => groups[selector.split('"')[1]] ?? [],
    setPointerCapture() {}, dispatchEvent(event) { sounds.push(event.type); },
    setAttribute(key, value) { this[key] = value; }, getAttribute(key) { return this[key]; },
    addEventListener(type, fn) { this[type] = fn; },
  };
  const rooms = createHouseTimers(clock);
  scene.babyzTimers = rooms.forScene(scene);
  rooms.enter(scene);
  bindNurseryToy(toy, clock);
  // One update: every timer that is due runs once.
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  // The frames shown in each update until the ball's motion ends.
  const updates = () => {
    const frames = [];
    for (let i = 0; timers.size && i < 100; i++) {
      const before = shown.length;
      advance();
      frames.push(shown.slice(before));
    }
    assert.equal(timers.size, 0);
    return frames;
  };
  const tell = (type, detail = {}) => {
    for (const fn of heard[type] ?? []) fn({type, detail: {toy: id, ...detail}});
  };
  function bump(dx, dy) {
    const hits = [];
    scene.dispatchEvent(new CustomEvent("babyz-toy-bump", {detail: {toy: {}, rect: [0, 0, 256, 240], hits}}));
    assert.equal(hits.length, 1);
    assert.equal(hits[0].free, true);
    hits[0].push(dx, dy);
  }
  return {toy, shown, sounds, advance, updates, tell, bump, pagehide: () => hides.forEach(fn => fn()),
          leave: () => rooms.enter({}), back: () => rooms.enter(scene)};
}

// The draws give the ball bounce 92 and friction 33, so the roll keeps 67 percent of its speed in each update.
const DRAWS = () => 8 / 32768;

// Release on the floor at (100, 154), moved `dx` and `dy` since the press: a roll with that velocity.
function roll(toy, dx, dy = 0) {
  toy.pointerdown({...HAND, clientX: 228 - dx, clientY: 244 - dy});
  toy.pointerup({...HAND, clientX: 228, clientY: 244});
}

test("the rolling group follows the quarter of the heading and the speed, from UsedA to UsedH", () => {
  const cases = [
    // Left and down, above pi / 2, at a speed of 5 and just above.
    [[-3, 4], 0], [[-3.1, 4], 1], [[-6, 0], 1],
    // Right and down up to straight down, pi / 2.
    [[3, 4], 2], [[4, 4], 3], [[0, 5], 2],
    // Right and up from straight right, 0, down to just above -pi / 2.
    [[6, 0], 5], [[4, -3], 4], [[0.01, -4.9], 4],
    // Straight up, -pi / 2, and left and up.
    [[0, -5], 6], [[-4, -4], 7],
  ];
  for (const [[vx, vy], group] of cases) assert.equal(rollingGroup(vx, vy), group, `${vx}, ${vy}`);
});

test("a ball rolling on the floor shows its rolling frames one in each update and rests on the last it showed", () => {
  for (const [kind, id] of [["star-ball", "playroom-star-ball"], ["duo-ball", "playroom-duo-ball-closet-1"]]) {
    for (const [dx, dy, frames] of [
      // Straight right at 12: the dropped frame at the release, the resting frame, then UsedF while faster than 5, and
      // UsedE once it is not. It stops in the update after its speed falls below 1, on UsedE's first frame.
      [12, 0, [["RestingA 0"], ["UsedF 0"], ["UsedF 1"], ["UsedE 0"], ["UsedE 1"], ["UsedE 2"], ["UsedE 0"], []]],
      // Straight left at 8: UsedA, the slow group of the first quarter. It rests on UsedA's second frame.
      [-8, 0, [["RestingA 0"], ["UsedA 0"], ["UsedA 1"], ["UsedA 2"], ["UsedA 0"], ["UsedA 1"], []]],
      // Right and down at 15: UsedD while faster than 5, then UsedC.
      [12, 9, [["RestingA 0"], ["UsedD 0"], ["UsedD 1"], ["UsedC 0"], ["UsedC 1"], ["UsedC 2"], ["UsedC 0"], []]],
    ]) {
      const {toy, shown, updates} = ball(id, {toyKind: kind, room: "Playroom"}, DRAWS);
      roll(toy, dx, dy);
      // The grab shows GrabbedA and the release DroppedA.
      assert.deepEqual(shown, ["GrabbedA 0", "DroppedA 0"], `${kind} ${dx}`);
      assert.deepEqual(updates(), frames, `${kind} ${dx}`);
    }
  }
});

test("a ball on the floor thrown upward leaves the floor and rolls", () => {
  // Released below the horizon with an upward move of the hand: AlpoSprite::DoDefaultPhysics lifts it into the air
  // from its depth on the floor (babyz/nursery.md#first-entry-toy-placement), and it shows its rolling frames.
  const {toy, shown, advance} = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, DRAWS);
  roll(toy, -120, -40);
  assert.equal(toy.transform, "translate(100 154)");
  advance();
  assert.notEqual(toy.transform, "translate(100 154)");
  for (let i = 0; i < 5; i++) advance();
  assert.ok(shown.some(frame => frame.startsWith("Used")), shown.join());
});

test("a ball that has bounced resets its rolling group on the bounce update and rolls smoothly thereafter", () => {
  const {toy, shown, sounds, advance, updates} = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"},
                                                      DRAWS);
  // A throw down and right from above the floor hits hard on update 3, dropping the downward UsedD queue on the
  // bounce update alone to start upward-right UsedF, then advancing to UsedF 1 on update 4 instead of freezing on 0.
  toy.pointerdown({...HAND, clientX: 226, clientY: 80});
  toy.pointerup({...HAND, clientX: 238, clientY: 110});
  const airborne = [];
  for (let i = 0; i < 4; i++) {
    const before = shown.length;
    advance();
    airborne.push(shown.slice(before));
  }
  assert.deepEqual(airborne, [["RestingA 0"], ["UsedD 0"], ["UsedF 0"], ["UsedF 1"]]);
  updates();
  assert.ok(sounds.includes("babyz-star-ball-contact"));
  // A later floor roll advances through every frame of UsedF and UsedE just as a fresh ball does.
  shown.length = 0;
  roll(toy, 12);
  assert.deepEqual(updates(), [["RestingA 0"], ["UsedF 0"], ["UsedF 1"], ["UsedE 0"], ["UsedE 1"], ["UsedE 2"],
                               ["UsedE 0"], []]);
});

test("a ball let go without a roll keeps its dropped frame, and a reload shows the resting frame", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const {toy, shown, advance, pagehide} = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, DRAWS,
                                               storage);
  // Pressed and let go on the floor where it lies: no motion, so a speed of 0 in the next update clears the resting
  // frame that the release pushed.
  toy.pointerdown({...HAND, clientX: 228, clientY: 244});
  toy.pointerup({...HAND, clientX: 228, clientY: 244});
  advance();
  assert.deepEqual(shown, ["GrabbedA 0", "DroppedA 0"]);
  // A rolled ball rests on its rolling frame. The record keeps no frame, as AlpoInfo::CopyAlpoInfo keeps none.
  roll(toy, -8);
  for (let i = 0; i < 10; i++) advance();
  assert.equal(shown.at(-1), "UsedA 1");
  pagehide();
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:playroom-star-ball")),
                   {rect: [78, 154, 114, 190], friction: 33, elasticity: 92,
                    adjectives: [42, 47, 57, 17, 92, 17, 52]});
  const reopened = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"},
                        () => assert.fail("a kept ball drew its physics again"), storage);
  assert.deepEqual([reopened.toy.transform, reopened.shown], ["translate(78 154)", []]);
});

test("a rolling ball waits between frames while the Playroom is hidden", () => {
  const start = () => {
    const room = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, DRAWS);
    roll(room.toy, 12);
    room.advance();
    return room;
  };
  const visit = start(), uninterrupted = start();
  visit.leave();
  const position = visit.toy.transform, frames = [...visit.shown], sounds = [...visit.sounds];
  for (let i = 0; i < 20; i++) visit.advance();
  assert.equal(visit.toy.transform, position);
  assert.deepEqual(visit.shown, frames);
  assert.deepEqual(visit.sounds, sounds);
  visit.back();
  assert.deepEqual(visit.updates(), uninterrupted.updates());
  assert.equal(visit.toy.transform, uninterrupted.toy.transform);
});

test("a page that closes while a ball still rolls keeps the place where the ball comes to rest", () => {
  const kept = () => {
    const records = new Map();
    const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
    return {records, storage};
  };
  const whole = kept(), early = kept();
  const ran = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, DRAWS, whole.storage);
  roll(ran.toy, -8);
  ran.updates();
  ran.pagehide();
  const closed = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, DRAWS, early.storage);
  roll(closed.toy, -8);
  closed.advance();
  closed.leave();
  closed.pagehide();
  closed.back();
  // The motion ran to its end at once, so no update is left, and both records name the same place.
  assert.equal(closed.updates().length, 0);
  assert.deepEqual(early.records, whole.records);
  assert.equal(whole.records.size, 1);
});

test("the old room cannot roll a ball back out of the restored Toy Chest", () => {
  const key = "babyz:Playroom:toy:playroom-star-ball";
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const room = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, DRAWS, storage);
  const panel = {dataset: {}};
  room.toy.ownerDocument.getElementById = id => id === "babyz-storage" ? panel : null;
  roll(room.toy, -8);
  room.advance();
  const stowed = JSON.stringify({rect: [112, 110, 148, 146], chest: 0});
  records.set(key, stowed);
  panel.dataset.roomsRestored = "true";
  room.pagehide();
  room.updates();
  assert.deepEqual([...records], [[key, stowed]]);
});

// A ball that has rolled to rest, which the baby then holds 134 rows above the floor line of its columns, 130.
function heldBall() {
  const made = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, DRAWS);
  roll(made.toy, -8);
  made.updates();
  made.tell("babyz-toy-baby-hold");
  made.toy.transform = "translate(100 20)";
  made.shown.length = made.sounds.length = 0;
  return made;
}
const at = toy => /^translate\((\S+) (\S+)\)$/.exec(toy.transform).slice(1).map(Number);

test("a ball the baby uses plays its slow drop and shows UsedA and its resting frame, one frame in each update", () => {
  const {toy, shown, sounds, advance, tell} = heldBall();
  // AlpoSprite::SetUsed: the ball has no frame to come, so it takes UsedA and RestingA, and plays foley type 1. A ball
  // in the baby's hands is grabbed, so Sprite_Ball::RunUpdate only shows the next frame of its filmstrip.
  tell("babyz-toy-used");
  assert.deepEqual([shown, sounds], [["UsedA 0"], ["babyz-star-ball-drop"]]);
  // Used again with frames to come, it only plays the sound.
  tell("babyz-toy-used");
  assert.deepEqual(sounds, ["babyz-star-ball-drop", "babyz-star-ball-drop"]);
  // The event of another toy is not the ball's.
  tell("babyz-toy-used", {toy: "playroom-rattle"});
  assert.equal(sounds.length, 2);
  advance();
  assert.deepEqual(shown, ["UsedA 0", "UsedA 1"]);
  assert.deepEqual(at(toy), [100, 20]);
  // Let go, the ball falls and its motion shows one of the frames left in each update.
  tell("babyz-toy-baby-drop");
  advance();
  advance();
  assert.deepEqual(shown, ["UsedA 0", "UsedA 1", "UsedA 2", "RestingA 0"]);
  assert.ok(at(toy)[1] > 20);
});

test("a ball the baby keeps holding shows every frame of its use, and a later use shows them again", () => {
  const {shown, advance, tell} = heldBall();
  tell("babyz-toy-used");
  for (let update = 0; update < 6; update++) advance();
  assert.deepEqual(shown, ["UsedA 0", "UsedA 1", "UsedA 2", "RestingA 0"]);
  tell("babyz-toy-used");
  assert.deepEqual(shown.slice(4), ["UsedA 0"]);
});

test("a ball let go where it lies keeps no frame to come, so the baby's next use shows its frames", () => {
  const {toy, shown, advance, tell} = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, DRAWS);
  // Pressed and let go on the floor: Sprite_Ball::RunUpdate drops the frames of a free ball that does not move.
  toy.pointerdown({...HAND, clientX: 228, clientY: 244});
  toy.pointerup({...HAND, clientX: 228, clientY: 244});
  advance();
  tell("babyz-toy-baby-hold");
  shown.length = 0;
  tell("babyz-toy-used");
  advance();
  assert.deepEqual(shown, ["UsedA 0", "UsedA 1"]);
});

test("a ball in the hand ignores the baby's use", () => {
  const {toy, shown, sounds, tell} = heldBall();
  // Press inside the 36-pixel frame, then finish taking it from the baby.
  toy.pointerdown({...HAND, clientX: 118, clientY: 38});
  const detail = {actor: "main"};
  for (let i = 0; i < 10; i++) toy["babyz-toy-tug"]({detail});
  assert.equal(detail.taken, true);
  assert.equal(toy.dataset.babyHolder, undefined);
  shown.length = sounds.length = 0;
  tell("babyz-toy-used");
  assert.deepEqual([shown, sounds], [[], []]);
});

test("a car bump adds to a ball's remaining roll and clears its fractional travel", () => {
  const {toy, advance, bump, sounds} = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, DRAWS);
  roll(toy, 20, 10);
  advance();
  advance();
  assert.deepEqual(at(toy), [133, 170]);
  // Two steps at 67% leave (8.978, 4.489) and remainders (0.4, 0.7). Adding (3, 2)
  // gives a step of (11, 6). Keeping the old remainders would move one pixel farther on each axis.
  sounds.length = 0;
  bump(3, 2);
  assert.deepEqual(sounds, ["babyz-star-ball-drop"]);
  advance();
  assert.deepEqual(at(toy), [144, 176]);
});

test("a car adds to a falling ball's velocity without restarting its descent", () => {
  const {toy, advance, tell, bump} = heldBall();
  tell("babyz-toy-baby-drop", {dx: 20, dy: 0});
  advance();
  assert.deepEqual(at(toy), [120, 28]);
  bump(4, 0);
  advance();
  // Gravity has run twice and the second depth step projects the ball five pixels down.
  assert.deepEqual(at(toy), [144, 43]);
});

test("a car can cancel a roll, while a baby's swat replaces the roll", () => {
  const {toy, advance, bump, tell} = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, DRAWS);
  roll(toy, 12);
  bump(-12, 0);
  assert.equal(toy.dataset.moving, undefined);
  advance();
  assert.deepEqual(at(toy), [100, 154]);
  roll(toy, 12);
  tell("babyz-toy-swat", {dx: -8, dy: 0});
  advance();
  assert.deepEqual(at(toy), [92, 154]);
});

test("a swat right after the baby lets a ball go throws the ball with the swat's push", () => {
  const dropped = heldBall(), thrown = heldBall();
  dropped.tell("babyz-toy-baby-drop");
  dropped.advance();
  // Let go alone, the ball falls straight down from where it was held.
  assert.equal(at(dropped.toy)[0], 100);
  assert.ok(at(dropped.toy)[1] > 20);
  // The throw of action 602 lets go and swats in the same update: the ball leaves with the swat's velocity, 35 to the
  // right and 93 up, less the first update's air drag and gravity, rising above the room's top within the world bounds.
  thrown.tell("babyz-toy-baby-drop");
  thrown.tell("babyz-toy-swat", {dx: 35, dy: -93});
  assert.ok(thrown.sounds.includes("babyz-star-ball-drop"));
  thrown.advance();
  assert.equal(at(thrown.toy)[0], 135);
  assert.ok(at(thrown.toy)[1] < 0);
  // One motion runs, the swat's: the ball shows one frame in the update.
  assert.deepEqual(thrown.shown, ["UsedA 0"]);
});

test("a cancelled grab leaves the ball's rolling frames as they were", () => {
  const reference = ball("star-ball", {toyKind: "star-ball"}, DRAWS);
  const interrupted = ball("star-ball", {toyKind: "star-ball"}, DRAWS);
  for (const {toy, advance} of [reference, interrupted]) {
    roll(toy, 12);
    advance();
    advance();
  }
  interrupted.toy.pointerdown(HAND);
  interrupted.toy.pointercancel(HAND);
  assert.deepEqual(interrupted.updates(), reference.updates());
});

test("a Duo Ball from a closet draws size, traits and friction in order and keeps them on reload", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  // Size, slots 9, 11, 19, 23, 25, 26 (bounce), 27 and 36, then friction out of 100.
  const draws = [4, 1, 3, 5, 6, 7, 0, 8, 9, 2];
  const dataset = {toyKind: "duo-ball", room: "Playroom"};
  const {toy, sounds, updates, pagehide} = ball("playroom-duo-ball-closet-1", dataset, () => {
    assert.ok(draws.length, "unexpected Duo Ball draw");
    return draws.shift() * 4 / 32768;
  }, storage);
  assert.deepEqual(draws, []);
  assert.equal(dataset.toySize, "39");
  roll(toy, 12);
  updates();
  pagehide();
  // Its own events, which the page answers with the Star Ball's pickup and its own ball.wav.
  assert.deepEqual(sounds, ["babyz-duo-ball-pickup", "babyz-duo-ball-drop"]);
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:playroom-duo-ball-closet-1")),
                   {rect: [134, 154, 170, 190], friction: 33, elasticity: 90, size: 39,
                    adjectives: [36, 48, 60, 21, 97, 23, 59]});
  // A reload keeps the size with the bounce and the friction, and draws nothing.
  const kept = {toyKind: "duo-ball", room: "Playroom"};
  ball("playroom-duo-ball-closet-1", kept, () => assert.fail("a kept Duo Ball drew again"), storage);
  assert.equal(kept.toySize, "39");
  // A size outside the draw's 35 to 45 is drawn again.
  records.set("babyz:Playroom:toy:playroom-duo-ball-closet-1",
              JSON.stringify({rect: [128, 154, 164, 190], friction: 33, elasticity: 90, size: 50}));
  const redrawn = {toyKind: "duo-ball", room: "Playroom"};
  ball("playroom-duo-ball-closet-1", redrawn, () => 40 / 32768, storage);
  assert.equal(redrawn.toySize, "45");
  // The hidden model of the closet's copies is no toy of the room and draws no size, and a prepared size stays.
  const model = {toyKind: "duo-ball", room: "Playroom"};
  ball("playroom-duo-ball", model, () => 0);
  assert.equal(model.toySize, undefined);
  const prepared = {toyKind: "duo-ball", room: "Playroom", toySize: "41"};
  ball("playroom-duo-ball-closet-2", prepared, () => 0);
  assert.equal(prepared.toySize, "41");
});

test("the Beach Ball's speed class and quarter follow its update's thresholds and its raised quarter", () => {
  for (const [speed, level] of [[0, 0], [1, 0], [1.01, 1], [10, 1], [10.5, 2], [200, 2]]) {
    assert.equal(beachSpeedClass(speed), level, String(speed));
  }
  // trunc(2 * (pi + heading) / pi) is 0 to 3 for every heading below pi, which the module raises to 3, and 4 for a
  // heading of pi, straight left with no fall.
  for (const [[vx, vy], quarter] of [[[1, 0], 3], [[0, 1], 3], [[-1, 0.001], 3], [[0, -1], 3], [[-1, -0.001], 3],
                                     [[-1, 0], 4]]) {
    assert.equal(beachQuarter(vx, vy), quarter, `${vx}, ${vy}`);
  }
});

test("a Beach Ball rolls through UsedG and UsedH only, and rests five updates on RestingA as it slows", () => {
  // Bounce 92 from the draws, friction 10 below a speed of 20 and 20 above it.
  const dataset = {toyKind: "beach-ball", room: "Back Yard"};
  for (const [dx, frames] of [
    // Straight right at 3, class 1 and quarter 3: the resting frame the release pushed, UsedG three times over, and
    // RestingA once its speed falls to 1 or less. The update after that, at a speed below 1, ends the roll and drops
    // the four RestingA frames still to come.
    [3, [["RestingA 0"], ["UsedG 0"], ["UsedG 1"], ["UsedG 2"], ["UsedG 0"], ["UsedG 1"], ["UsedG 2"], ["UsedG 0"],
         ["UsedG 1"], ["UsedG 2"], ["RestingA 0"], []]],
    // Straight left at 3, quarter 4: the table names no group, and the ball keeps its frame while it rolls.
    [-3, [["RestingA 0"], [], [], [], [], [], [], [], [], [], ["RestingA 0"], []]],
  ]) {
    const {toy, shown, updates} = ball("back-yard-beach-ball", {...dataset}, DRAWS);
    roll(toy, dx);
    assert.deepEqual(shown, ["GrabbedA 0", "DroppedA 0"], String(dx));
    assert.deepEqual(updates(), frames, String(dx));
  }
  // Straight right at 30: friction 20 while the speed is 20 or more, so 24 and then 19.2, and 10 below. Class 2
  // shows UsedH until the speed falls to 10, then UsedG.
  const {toy, updates} = ball("back-yard-beach-ball", {...dataset}, DRAWS);
  roll(toy, 30);
  const frames = updates();
  assert.deepEqual(frames.slice(0, 10), [["RestingA 0"], ["UsedH 0"], ["UsedH 1"], ["UsedH 0"], ["UsedH 1"],
                                         ["UsedH 0"], ["UsedH 1"], ["UsedH 0"], ["UsedH 1"], ["UsedG 0"]]);
  assert.ok(frames.slice(10).flat().every(frame => /^(UsedG \d|RestingA 0)$/.test(frame)), frames.join(" | "));
});

test("a Beach Ball thrown up and to the left through the air shows UsedH first and no group but UsedG and UsedH", () => {
  // The hand's move (-200, -380), capped at 200, gives class 2 and the raised quarter 3. Every heading of the flight,
  // up or down, left or right, keeps quarter 3, so the ball carrying all eight rolling groups shows only UsedH and
  // UsedG of them, and RestingA at class 0 (babyz/toys.md#the-beach-ball).
  const {toy, shown, advance} = ball("back-yard-beach-ball", {toyKind: "beach-ball", room: "Back Yard"}, DRAWS);
  roll(toy, -200, -380);
  assert.deepEqual(shown, ["GrabbedA 0", "DroppedA 0"]);
  for (let update = 0; update < 300; update++) advance();
  const groups = shown.slice(2).map(frame => frame.split(" ")[0]);
  assert.ok(groups.every(group => ["RestingA", "UsedG", "UsedH"].includes(group)), groups.join());
  assert.equal(groups.find(group => group.startsWith("Used")), "UsedH", groups.join());
});

test("a Beach Ball with mass 30 scales its initial throw speed by 0.6 and arcs above the upper edge", () => {
  const {toy, advance, updates} = ball("back-yard-beach-ball",
    {toyKind: "beach-ball", room: "Back Yard", gravity: "30"}, DRAWS);
  toy.pointerdown({...HAND, clientX: 228, clientY: 210});
  toy.pointerup({...HAND, clientX: 228, clientY: 110});
  // Released at y=20 with dy=-100 and mass 30: initial speed scales to -60, then -60 * 0.97 + 3.9 = -54.3 -> y=-34,
  // projected by depth 1 (+2) to screenY=-32 instead of rocketing unscaled or clamping at y=0.
  advance();
  assert.deepEqual(at(toy), [100, -32]);
  for (let update = 0; update < 300; update++) advance();
  assert.deepEqual(updates(), []);
  const [finalX, finalY] = at(toy);
  assert.ok(finalX >= 0 && finalX <= 220 && finalY >= 0 && finalY <= 204, toy.transform);
});

test("a Beach Ball keeps its bounce and its friction of 10 over a reload", () => {
  const records = new Map();
  const storage = {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
  const {toy, updates, pagehide} = ball("back-yard-beach-ball", {toyKind: "beach-ball", room: "Back Yard"}, DRAWS,
                                        storage);
  roll(toy, 30);
  updates();
  pagehide();
  const {friction, elasticity} = JSON.parse(records.get("babyz:Back Yard:toy:back-yard-beach-ball"));
  assert.deepEqual([friction, elasticity], [10, 92]);
  ball("back-yard-beach-ball", {toyKind: "beach-ball", room: "Back Yard"},
       () => assert.fail("a kept Beach Ball drew its bounce again"), storage);
});

test("the ground under a ball sounds sandy or wet by the surface map's material, and most materials are quiet", () => {
  for (const [material, sound] of [[0, null], [1, "sandy"], [2, "sandy"], [3, null], [5, null], [6, "sandy"],
                                   [11, "sandy"], [12, "wet"], [13, null], [14, null], [15, null]]) {
    assert.equal(surfaceContact(material), sound, String(material));
  }
  // A slow drop on sandy ground: the ground's sound comes before the ball's own drop.
  for (const kind of ["star-ball", "duo-ball", "beach-ball"]) {
    const {toy, sounds, updates} = ball("back-yard-" + kind, {toyKind: kind, room: "Back Yard"}, DRAWS, undefined,
                                        "2222,2222,2222,2222");
    roll(toy, 4);
    updates();
    assert.deepEqual(sounds, [`babyz-${kind}-pickup`, "babyz-surface-sandy", `babyz-${kind}-drop`]);
  }
  // A Beach Ball thrown down onto wet ground: each contact with the floor plays the wet sound first.
  const {toy, sounds, updates} = ball("back-yard-beach-ball", {toyKind: "beach-ball", room: "Back Yard"}, DRAWS,
                                      undefined, "cccc,cccc,cccc,cccc");
  toy.pointerdown({...HAND, clientX: 238});
  toy.pointerup({...HAND, clientX: 238, clientY: 110});
  updates();
  const contacts = sounds.flatMap((sound, index) => sound === "babyz-beach-ball-contact" ? [index] : []);
  assert.ok(contacts.length, sounds.join());
  assert.ok(contacts.every(index => sounds[index - 1] === "babyz-surface-wet"), sounds.join());
  assert.equal(sounds.filter(sound => sound === "babyz-surface-wet").length, contacts.length);
  // The fixture's own floor, materials 13 and 5, is quiet.
  const quiet = ball("playroom-star-ball", {toyKind: "star-ball", room: "Playroom"}, DRAWS);
  roll(quiet.toy, 4);
  quiet.updates();
  assert.deepEqual(quiet.sounds, ["babyz-star-ball-pickup", "babyz-star-ball-drop"]);
});
