import assert from "node:assert/strict";
import test from "node:test";
import { bindBabyPicking, bindEntryPlayback, bindGazeControl, descentPositions, highDropPosition, playDiaperCue, sampleEntryPoint } from "../../web/babyz/entry-playback.mjs";
import { restoreNurseryWindows } from "../../web/babyz/window-state.mjs";

test("Nursery gaze control centers every frame and restores its own initial eye offsets", () => {
  const control = {checked: true, addEventListener(type, listener) { this[type] = listener; }};
  function iris(cx, cy, center) {
    return {cx, cy, dataset: {eyeCenter: center}, getAttribute(key) { return this[key]; },
      setAttribute(key, value) { this[key] = value; }};
  }
  const frames = [iris("5", "2", "3,-1"), iris("-14", "7", "-10,9")];
  bindGazeControl(control, frames);
  const positions = () => frames.map(({cx, cy}) => [cx, cy]);
  assert.deepEqual(positions(), [["3", "-1"], ["-10", "9"]]);
  control.checked = false;
  control.change();
  assert.deepEqual(positions(), [["5", "2"], ["-14", "7"]]);
  control.checked = true;
  control.change();
  assert.deepEqual(positions(), [["3", "-1"], ["-10", "9"]]);
});

test("Nursery windows activate once for a stationary touch and ignore interrupted gestures", () => {
  let clicks = 0;
  const control = {
    dataset: {nurseryWindow: "NURSERY_R_WIND"}, click() { clicks++; },
    addEventListener(type, handler) { this[type] = handler; },
  };
  const doc = {
    querySelectorAll: () => [control], elementFromPoint: () => control,
    addEventListener(type, handler) { this[type] = handler; },
  };
  restoreNurseryWindows(doc, () => ({getItem: () => null}));
  const point = {identifier: 1, clientX: 20, clientY: 20};
  const start = () => doc.touchstart({target: control, touches: [point]});
  function end() {
    const event = {touches: [], changedTouches: [point], cancelable: true,
      preventDefault() { this.defaultPrevented = true; }};
    control.touchend(event);
    return Boolean(event.defaultPrevented);
  }
  start();
  assert.equal(end(), true);
  assert.equal(end(), false);
  start();
  control.touchmove({touches: [{...point, clientX: 40}]});
  assert.equal(end(), false);
  start();
  control.touchcancel();
  assert.equal(end(), false);
  start();
  doc.touchstart({target: {}, touches: [point, {...point, identifier: 2}]});
  assert.equal(end(), false);
  start();
  control.disabled = true;
  assert.equal(end(), false);
  assert.equal(clicks, 1);
});

test("Nursery windows restore independently and remain usable when storage is blocked", () => {
  const values = new Map();
  const storage = {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value)};
  function enter(getStorage, importedLeft) {
    const windows = ["NURSERY_L_WIND", "NURSERY_R_WIND"].map(nurseryWindow => ({
      dataset: {nurseryWindow},
      addEventListener(type, handler) { this[type] = handler; },
    }));
    if (importedLeft !== undefined) windows[0].dataset.importedWindow = importedLeft;
    restoreNurseryWindows({querySelectorAll: () => windows, addEventListener() {}}, getStorage);
    return windows;
  }
  const first = enter(() => storage);
  assert.deepEqual(first.map(w => w.checked), [false, false]);
  first[1].checked = true;
  first[1].change();
  const next = enter(() => storage);
  assert.deepEqual(next.map(w => w.checked), [false, true]);
  next[1].checked = false;
  next[1].change();
  assert.deepEqual(enter(() => storage).map(w => w.checked), [false, false]);
  const blocked = enter(() => { throw new Error("Storage disabled"); });
  blocked[0].checked = true;
  blocked[0].change();
  assert.equal(blocked[0].checked, true);
  const imported = enter(() => storage, "1");
  assert.equal(imported[0].checked, true);
  imported[0].checked = false;
  imported[0].change();
  assert.equal(enter(() => storage, "1")[0].checked, false);
  assert.equal(enter(() => { throw new Error("Storage disabled"); }, "1")[0].checked, true);
  first[0].checked = true;
  first[0].change();
  const missing = enter(() => storage, "missing")[0];
  assert.equal(missing.checked, false);
  missing.checked = true;
  missing.change();
  assert.equal(enter(() => storage, "missing")[0].checked, true);
  assert.equal(enter(() => storage, "0")[0].checked, false);
});

test("diaper movement cue draws the base slot before the status-1 chance and extra slot", () => {
  for (const [status, draws, expected] of [
    [0, [59], [["diaper", 14]]],
    [1, [60, 200], [["diaper", 0]]],
    [1, [4, 199, 31], [["diaper", 1], ["squish", 3]]],
  ]) {
    const sounds = [];
    playDiaperCue(status, () => {
      assert.ok(draws.length, "unexpected random draw");
      return draws.shift();
    }, (group, slot) => sounds.push([group, slot]));
    assert.deepEqual(sounds, expected);
    assert.deepEqual(draws, []);
  }
});

test("descent accumulates native half-wave coefficients and truncates signed displacements per update", () => {
  assert.deepEqual([...descentPositions([10, 20], [0, 40], 2)], [[3, 35], [3, 35]]);
  const longer = [...descentPositions([20, 30], [20, 130], 10)];
  assert.equal(longer.length, 10);
  assert.deepEqual(longer[0], [20, 34]);
  assert.deepEqual(longer.at(-1), [20, 130]);
});

test("a high Nursery release places ball 70 at the floor target and excludes the half-height boundary", () => {
  assert.deepEqual(highDropPosition(19, 89, 21, 100, -4, 7), [23, 118]);
  assert.equal(highDropPosition(19, 90, 21, 100, -4, 7), null);
  assert.equal(highDropPosition(19, 110, 21, 100, -4, 7), null);
});

test("Nursery picking uses the current pose, frontmost strict ball bounds and transformed pointer coordinates", () => {
  let frame = "frame0", holds = 0;
  const handlers = {};
  const picture = {disabled: false};
  const roomControls = [{disabled: false}, {disabled: false}, {disabled: false}, picture];
  const scene = {addEventListener: (type, handler) => { handlers[type] = handler; },
                 querySelectorAll: selector => {
                   assert.equal(selector, "#spin-mobile:enabled, button[data-picture-frame]:enabled, #choose-picture:enabled, input[data-nursery-window]:enabled");
                   return roomControls.filter(control => !control.disabled);
                 },
                 setPointerCapture: id => assert.equal(id, 1)};
  const room = {
    dataset: {floorCell: "10", roomFloors: "100,100,100,100,100,200,200,315,315"},
    closest: () => scene, getAttribute: () => "#" + frame,
    setAttribute(name, value) {
      if (name === "href") frame = value.slice(1);
      else { assert.equal(name, "transform"); this.translation = value; }
    },
    getScreenCTM: () => ({inverse: () => ({scale: 2, left: 100, top: 200})}),
    ownerSVGElement: {getScreenCTM: () => ({inverse: () => ({scale: 2, left: 0, top: 0})}),
                      createSVGPoint: () => ({matrixTransform({scale, left, top}) {
      return {x: (this.x - left) / scale, y: (this.y - top) / scale};
    }})},
  };
  const nodes = {"baby-touch": {}, frame0: {dataset: {hitBalls: "[[5,0,0,5],[9,0,0,3]]"}},
                 frame1: {dataset: {hitBalls: "[[7,0,0,8]]", holdCenter: "5,-3",
                                    landingBall: "-4,7", frameHeight: "21"}}};
  let nextDescentTick;
  const cancelledTimers = [];
  const clock = {
    matchMedia: () => ({matches: false}),
    setTimeout(fn, delay) { assert.equal(delay, 30); nextDescentTick = fn; return fn; },
    clearTimeout(timer) { cancelledTimers.push(timer); nextDescentTick = undefined; },
  };
  let cues = 0;
  const scuffles = [];
  const words = [196, 200];
  clock.Math = {random: () => words.shift() / 32768};
  bindBabyPicking({getElementById: id => nodes[id]}, room, () => { holds++; }, clock,
                  () => { cues++; }, group => scuffles.push(group));
  function touch(clientX, clientY, control = false) {
    handlers.pointerdown({clientX, clientY, pointerId: 1, isPrimary: true, button: 0, target: {closest: () => control}});
    return room.dataset.selectedBall;
  }
  assert.equal(touch(104, 204), "9");
  assert.equal(touch(106, 204), "5");
  assert.equal(touch(108, 208), "5"); // Inside the square, outside the circle.
  assert.equal(touch(110, 200), undefined);
  frame = "frame1";
  assert.equal(touch(110, 200), "7");
  assert.equal(touch(200, 200, true), "7");
  assert.equal(touch(200, 200), undefined);
  assert.equal(nodes["baby-touch"].textContent, "");
  nodes.frame1.dataset.grabCenter = "-75,0";
  touch(100, 200); // Exclusive right edge, despite a ball hit.
  assert.equal(room.dataset.held, undefined);
  nodes.frame1.dataset.grabCenter = "75,75";
  roomControls[2].disabled = true;
  touch(100, 200); // Inclusive upper-left corner.
  assert.equal(room.dataset.held, "true");
  assert.deepEqual(roomControls.map(control => control.disabled), [true, true, true, true]);
  assert.equal(room.translation, "translate(45 103)");
  handlers.pointermove({pointerId: 2, clientX: 126, clientY: 182});
  assert.equal(room.translation, "translate(45 103)");
  handlers.pointermove({pointerId: 1, clientX: 126, clientY: 182});
  assert.equal(room.translation, "translate(58 94)");
  handlers.pointerup({pointerId: 2});
  assert.equal(room.dataset.held, "true");
  assert.deepEqual(roomControls.map(control => control.disabled), [true, true, true, true]);
  handlers.pointercancel({type: "pointercancel", pointerId: 1, clientX: 0, clientY: 0});
  assert.equal(room.dataset.held, undefined);
  assert.deepEqual(roomControls.map(control => control.disabled), [false, false, true, false]);
  handlers.pointermove({pointerId: 1, clientX: 100, clientY: 200});
  assert.equal(room.translation, "translate(58 94)");
  const pendingDrop = nextDescentTick;
  assert.equal(typeof pendingDrop, "function");
  handlers.lostpointercapture({type: "lostpointercapture", pointerId: 1});
  assert.equal(nextDescentTick, pendingDrop);
  for (let i = 0; i < 13; i++) {
    const run = nextDescentTick;
    nextDescentTick = undefined;
    run();
  }
  assert.equal(nextDescentTick, undefined);
  assert.equal(room.translation, "translate(67 218)");
  touch(100, 200);
  // A scaled room maps these CSS coordinates to (60.75, 95.25). Both the
  // held draw center and the drop start at native room pixel (60, 95).
  handlers.pointerup({type: "pointerup", pointerId: 1, clientX: 121.5, clientY: 190.5});
  assert.equal(room.dataset.held, undefined);
  assert.equal(picture.disabled, false);
  assert.equal(room.translation, "translate(55 98)");
  let updates = 0;
  while (nextDescentTick && updates < 14) {
    const run = nextDescentTick;
    nextDescentTick = undefined;
    run();
    updates++;
  }
  assert.equal(updates, 13);
  assert.equal(room.translation, "translate(64 218)");
  assert.equal(holds, 2);
  frame = "entry-reference-0";
  nodes[frame] = nodes.frame1;
  nodes["held-reference-0"] = {dataset: {...nodes.frame1.dataset, cueMask: "1"}};
  nodes["held-reference-1"] = {dataset: {...nodes.frame1.dataset, holdCenter: "9,2", cueMask: String((1 << 24) | 1), scuffle: "true"}};
  touch(100, 200);
  assert.equal(frame, "held-reference-0");
  assert.equal(cues, 0);
  nextDescentTick();
  assert.equal(frame, "held-reference-1");
  assert.equal(cues, 1);
  assert.deepEqual(scuffles, ["first"]);
  assert.equal(room.translation, "translate(41 98)");
  handlers.pointercancel({pointerId: 1});
  frame = "entry-reference-0";
  nodes["held-still-0"] = nodes.frame1;
  nodes["held-moving-0"] = nodes.frame1;
  touch(100, 200);
  nextDescentTick();
  assert.deepEqual(scuffles, ["first", "otherwise"]);
  nextDescentTick();
  assert.equal(frame, "held-still-0");
  handlers.pointermove({pointerId: 1, clientX: 120, clientY: 200});
  for (let i = 0; i < 5; i++) {
    nextDescentTick();
    assert.equal(frame, "held-moving-0");
  }
  nextDescentTick();
  assert.equal(frame, "held-still-0");
  nodes["held-still-1"] = {dataset: {...nodes.frame1.dataset, landingBall: "-8,12"}};
  nodes["held-still-2"] = nodes["held-still-1"];
  nodes["held-still-3"] = nodes.frame1;
  nodes["held-still-4"] = {dataset: {...nodes.frame1.dataset, holdCenter: "-50,-3"}};
  handlers.pointerup({type: "pointerup", pointerId: 1, clientX: 120, clientY: 180});
  nextDescentTick();
  assert.equal(frame, "held-still-0");
  nextDescentTick();
  assert.equal(frame, "held-still-1");
  for (let i = 2; i < 13; i++) {
    nextDescentTick();
    assert.equal(frame, "held-still-" + i % 5);
  }
  // The changing release pose still lands ball 70 at (60, 225).
  assert.equal(room.translation, "translate(68 213)");
  // The final pose's center (73, 210) lies over the next SRF column, at floor 315.
  nextDescentTick();
  for (let i = 0; i < 13; i++) nextDescentTick();
  assert.equal(room.translation, "translate(81 328)");
  const recheck = nextDescentTick;
  nextDescentTick = undefined;
  nodes["landing-0"] = {dataset: {...nodes.frame1.dataset, pickupSequence: "held-repickup-"}};
  nodes["landing-1"] = {dataset: {...nodes.frame1.dataset, cueMask: String(1 << 24)}};
  nodes["landing-2"] = nodes["landing-1"];
  const beforeLandingCues = cues;
  recheck();
  assert.equal(frame, "landing-0");
  assert.equal(cues, beforeLandingCues);
  const landingTick = nextDescentTick;
  nextDescentTick = undefined;
  landingTick();
  assert.equal(frame, "landing-1");
  assert.equal(room.translation, "translate(81 328)");
  assert.equal(cues, beforeLandingCues + 1);
  const pendingLanding = nextDescentTick;
  assert.equal(typeof pendingLanding, "function");
  nodes[frame].dataset.pickupSequence = "held-repickup-";
  nodes["held-repickup-0"] = {dataset: {...nodes.frame1.dataset, pickupSequence: "held-repickup-"}};
  nodes["held-repickup-1"] = {dataset: {...nodes.frame1.dataset, pickupSequence: "held-repickup-"}};
  touch(100, 200);
  assert.equal(frame, "held-repickup-0");
  assert.ok(cancelledTimers.includes(pendingLanding));
  assert.notEqual(nextDescentTick, pendingLanding);
  nextDescentTick();
  assert.equal(cues, beforeLandingCues + 1);
  assert.equal(frame, "held-repickup-1");
  handlers.pointerup({type: "pointerup", pointerId: 1, clientX: 100, clientY: 400});
  assert.equal(frame, "landing-0");
  assert.equal(room.translation, "translate(45 203)");
  const interruptedPickupLanding = nextDescentTick;
  touch(100, 200);
  assert.equal(frame, "held-repickup-0");
  assert.ok(cancelledTimers.includes(interruptedPickupLanding));
  nextDescentTick();
  assert.equal(frame, "held-repickup-1");
  nextDescentTick();
  assert.equal(frame, "held-still-0");
  // The hand puts the baby's center directly on the ordinary floor at (50, 200).
  handlers.pointerup({type: "pointerup", pointerId: 1, clientX: 100, clientY: 400});
  assert.equal(frame, "landing-0");
  assert.equal(room.translation, "translate(45 203)");
  assert.equal(room.dataset.held, undefined);
  nextDescentTick();
  assert.equal(frame, "landing-1");
  assert.equal(cues, beforeLandingCues + 2);
});

test("startup draws X first then samples the inclusive Y range from that column's horizon", () => {
  const floors = Array.from({length: 51}, (_, column) => 100 + column * 3);
  for (const [words, expected] of [
    [[3, 0], [487, 140]],
    [[203, 163], [537, 330]],
    [[204, 164], [487, 140]],
  ]) {
    assert.deepEqual(sampleEntryPoint(487, floors, () => words.shift()), expected);
    assert.equal(words.length, 0);
  }
});

test("room entry plays the selected frame sequence once and scrubbing cancels replay", () => {
  const frames = [28, 27, 26].map(frame => ({
    dataset: {frame}, setAttribute() { this.hidden = true; }, removeAttribute() { this.hidden = false; },
  }));
  const control = () => ({addEventListener(type, run) { this[type] = run; }});
  const slider = control(), play = control(), number = {};
  const room = {setAttribute(name, href) { this.href = href; }};
  const nodes = {"pose-frame": slider, "pose-play": play, "pose-number": number, "room-entry-pose": room};
  let pending = null;
  const clock = {
    matchMedia: () => ({matches: false}),
    setTimeout(callback, delay) {
      assert.equal(pending, null);
      assert.equal(delay, 30);
      pending = callback;
      return callback;
    },
    clearTimeout(id) { assert.equal(id, pending); pending = null; },
  };
  function tick() {
    const callback = pending;
    pending = null;
    callback();
  }
  bindEntryPlayback({querySelectorAll: () => frames, getElementById: id => nodes[id]}, clock);
  assert.equal(number.value, 28);
  tick();
  assert.equal(number.value, 27);
  assert.equal(room.href, "#entry-reference-1");
  tick();
  assert.equal(number.value, 26);
  assert.equal(pending, null);
  play.click();
  assert.equal(number.value, 28);
  slider.valueAsNumber = 2;
  slider.input();
  assert.equal(room.href, "#entry-reference-2");
  assert.equal(frames[2].hidden, false);
  assert.equal(pending, null);
});
