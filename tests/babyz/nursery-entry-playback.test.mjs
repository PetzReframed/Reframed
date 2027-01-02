import assert from "node:assert/strict";
import test from "node:test";
import { bindBabyPicking, bindEntryPlayback, bindGazeControl, descentPositions, drawGoal, dropFrameIds, highDropPosition, playDiaperCue, sampleEntryPoint, searchGoals,
         obstacleDropPosition, pickupHands, runMetascript, scriptChoices } from "../../web/babyz/entry-playback.mjs";
import { restoreNurseryWindows } from "../../web/babyz/window-state.mjs";
import { lookList } from "./looks-fixture.mjs";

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

test("house windows save by room and filmstrip and restore independently", () => {
  // A malformed setting or the right filmstrip in another room cannot open a window.
  const values = new Map([["babyz:Family Room:window:FAMILYROOM_WIND", "1"],
                          ["babyz:Attic:window:ATTIC_WINDOW", "true"], ["babyz:Nursery:window:PLAYROOM_WIND", "1"]]);
  const storage = {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value)};
  function enter() {
    const windows = [["Nursery", "NURSERY_L_WIND"], ["Attic", "ATTIC_WINDOW"], ["Family Room", "FAMILYROOM_WIND"],
                     ["Playroom", "PLAYROOM_WIND"]].map(([room, nurseryWindow]) => ({
      dataset: {nurseryWindow}, closest: () => ({dataset: {room}}),
      addEventListener(type, handler) { this[type] = handler; },
    }));
    restoreNurseryWindows({querySelectorAll: () => windows, addEventListener() {}}, () => storage);
    return windows;
  }
  const windows = enter();
  assert.deepEqual(windows.map(control => control.checked), [false, false, true, false]);
  for (const index of [1, 2, 3]) {
    windows[index].checked = !windows[index].checked;
    windows[index].change();
  }
  assert.equal(values.get("babyz:Attic:window:ATTIC_WINDOW"), "1");
  assert.equal(values.get("babyz:Playroom:window:PLAYROOM_WIND"), "1");
  assert.deepEqual(enter().map(control => control.checked), [false, true, false, true]);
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

test("a low release avoids the first tall obstacle only when the bottom lies strictly inside it", () => {
  const hit = {rect: [230, 120, 255, 150]}, flat = {...hit, low: true};
  const plain = (...items) => obstacleDropPosition([228, 93, 262, 127], 110, items, [0, 0, 600, 300],
    () => assert.fail("no choice of sides"));
  for (const rect of [[225, 107, 260, 127], [225, 127, 260, 150], [210, 100, 228, 160], [262, 99, 300, 201]]) {
    assert.equal(plain({rect}), null);
  }
  assert.equal(plain(flat), null);
  // A wide obstacle leaves no space on either side. A later one cannot raise the target.
  assert.deepEqual(plain({rect: [50, 120, 440, 150]}, {rect: [220, 115, 280, 160]}), [0, 170]);
  // At this height there is room directly ahead, with the obstacle touching the edge of the test box.
  assert.deepEqual(obstacleDropPosition([200, 0, 300, 160], 80, [{rect: [210, 120, 285, 185]}],
    [0, 0, 600, 400], () => assert.fail("straight down")), [0, 205]);
});

test("a low release checks a hundred pixels of clearance and draws only between two free sides", () => {
  const blocked = {rect: [245, 125, 258, 150]}, left = {rect: [105, 160, 125, 188], low: true};
  // At target y 170 the bottom lies at 187, so a side obstacle must cross y 87.
  const choose = (items, bounds, word) => obstacleDropPosition([228, 93, 262, 127], 110, [blocked, ...items],
    bounds, () => { assert.notEqual(word, undefined); return word; });
  const room = [0, 0, 600, 300];
  assert.deepEqual(choose([left], room), [150, 170]);
  assert.deepEqual(choose([{rect: [379, 70, 389, 88]}], room), [-150, 170]);
  assert.deepEqual(choose([{rect: [379, 70, 389, 87]}], room, 0), [150, 170]);
  assert.deepEqual(choose([], room, 4), [-150, 170]);
  assert.deepEqual(choose([], [78, 0, 600, 300]), [150, 170]);
  assert.deepEqual(choose([], [0, 0, 412, 300]), [-150, 170]);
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
                   if (selector.startsWith(".movable-toy") || selector.includes("[data-food-kind]")) return [];
                   assert.equal(selector, "#spin-mobile:enabled, button[data-picture-frame]:enabled, #choose-picture:enabled, input[data-nursery-window]:enabled");
                   return roomControls.filter(control => !control.disabled);
                 },
                 setPointerCapture: id => assert.equal(id, 1)};
  const room = {
    dataset: {floorCell: "10", roomFloors: "100,100,100,100,100,200,200,315,315"},
    closest: () => scene, getAttribute(name) { return name === "transform" ? this.translation : "#" + frame; },
    setAttribute(name, value) {
      if (name === "href") frame = value.slice(1);
      else { assert.equal(name, "transform"); this.translation = value; }
    },
    getScreenCTM: () => ({inverse: () => ({scale: 2, left: 100, top: 200})}),
    ownerSVGElement: {viewBox: {baseVal: {x: 0, y: 0, width: 320, height: 320}},
                      getScreenCTM: () => ({inverse: () => ({scale: 2, left: 0, top: 0})}),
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
  // The two scuffles' percents, 49 and 50, behind what each drop draws, the turn it lands at and whether the baby
  // looks at a block.
  const drop = [40, 0], words = [...drop, ...drop, 196, ...drop, 200, ...drop];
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
  assert.equal(room.translation, "translate(67 218)");
  // One update later the dropped state tests the displayed pose again. A new pickup cancels that test.
  const pendingRecheck = nextDescentTick;
  assert.equal(typeof pendingRecheck, "function");
  touch(100, 200);
  assert.ok(cancelledTimers.includes(pendingRecheck));
  // A scaled room maps these CSS coordinates to (60.75, 95.25). Both the
  // held draw center and the drop start at native room pixel (60, 95).
  handlers.pointerup({type: "pointerup", pointerId: 1, clientX: 121.5, clientY: 190.5});
  assert.equal(room.dataset.held, undefined);
  assert.equal(picture.disabled, false);
  assert.equal(room.translation, "translate(55 98)");
  let updates = 0;
  while (nextDescentTick && updates < 15) {
    const run = nextDescentTick;
    nextDescentTick = undefined;
    run();
    updates++;
  }
  // Thirteen descent updates, then the floor test: no lower floor here, and no landing frames yet.
  assert.equal(updates, 14);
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
  nodes["held-still-3"] = nodes["held-still-1"];
  nodes["held-still-4"] = {dataset: {...nodes.frame1.dataset, holdCenter: "-50,-3"}};
  handlers.pointerup({type: "pointerup", pointerId: 1, clientX: 120, clientY: 180});
  // Released on frame 0, the queued rest of action 19 plays before the action 19 pushed for the fall.
  for (let i = 1; i <= 13; i++) {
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

test("an elevated release plays the rest of the held action before the repeated fall action", () => {
  const present = new Set(["held-reference-0", "held-reference-1", "held-reference-2", "held-still-0", "held-still-1",
                           "held-moving-0", "held-moving-1", "held-moving-2",
                           "stand-502-0-0", "stand-502-0-1", "stand-502-0-2"]);
  const sequence = (id, ticks) => Array.from({length: ticks}, (_, tick) => dropFrameIds(id, frame => present.has(frame))(tick));
  assert.deepEqual(sequence("held-reference-0", 5),
                   ["held-reference-1", "held-reference-2", "held-still-0", "held-still-1", "held-still-0"]);
  assert.deepEqual(sequence("stand-502-0-0", 4), ["stand-502-0-1", "stand-502-0-2", "held-still-0", "held-still-1"]);
  assert.deepEqual(sequence("held-moving-1", 4), ["held-moving-2", "held-still-0", "held-still-1", "held-still-0"]);
  assert.deepEqual(sequence("held-still-1", 3), ["held-still-0", "held-still-1", "held-still-0"]);
  present.delete("held-still-0");
  assert.deepEqual(sequence("held-reference-1", 2), ["held-reference-2", null]);
  assert.deepEqual(sequence("entry-reference-0", 1), [null]);
});

function handScene() {
  const timers = [], parent = [];
  const roomPose = {namespaceURI: "http://www.w3.org/2000/svg"};
  parent.push(roomPose);
  const image = () => ({getAttribute(name) { return this[name]; },
                        setAttribute(name, value) { this[name] = String(value); },
                        remove() { if (parent.includes(this)) parent.splice(parent.indexOf(this), 1); }});
  for (const side of ["before", "after"]) roomPose[side] = (...images) => {
    images.forEach(item => item.remove());
    parent.splice(parent.indexOf(roomPose) + Number(side === "after"), 0, ...images);
  };
  const groups = {};
  for (const name of ["RBLH", "RBRH", "RBLHBwd", "RBRHBwd"]) {
    groups[name] = Array.from({length: 14}, (_, i) => ({src: name + i, width: 27, height: 28}));
  }
  const doc = {createElementNS: image, getElementById: id => {
    assert.equal(id, "babyz-pickup-hands");
    return {textContent: JSON.stringify(groups)};
  }};
  const clock = {setTimeout(fn, ms) { assert.equal(ms, 30); timers.push(fn); return fn; },
                 clearTimeout(fn) { timers.splice(timers.indexOf(fn), 1); }};
  let turned = false;
  const hands = pickupHands(doc, roomPose, clock, () => ({head: [100, 100], seat: [120, 140], turned}));
  const tick = count => {
    for (let i = 0; i < count; i++) {
      assert.equal(timers.length, 1);
      timers.shift()();
    }
  };
  return {roomPose, parent, timers, hands, doc, tick, turn() { turned = true; }};
}

test("the hands keep their direction on each trip to or from Grandma even as the baby turns", () => {
  for (const turned of [true, false]) {
    const {hands, parent, turn} = handScene();
    hands.start({turned});
    const [, left, right] = parent;
    const anchors = () => [left, right].map(hand => [Number(hand.x), Number(hand.y)]);
    const positions = turned ? [[107, 161], [107, 126]] : [[67, 126], [107, 156]];
    assert.deepEqual(anchors(), positions);
    turn();
    hands.place();
    assert.deepEqual(anchors(), positions);
    hands.start();
    assert.deepEqual([Number(parent[1].x), Number(parent[1].y)], [107, 161]);
  }
});

test("the two hands follow the baby as it turns, change sides in the draw order and open on release", () => {
  const {roomPose, parent, timers, hands, tick, turn} = handScene();
  hands.start();
  const [baby, left, right] = parent;
  assert.equal(baby, roomPose);
  const at = hand => [Number(hand.x), Number(hand.y), hand.href];
  assert.deepEqual(at(left), [67, 126, "RBRH0"]);
  assert.deepEqual(at(right), [107, 156, "RBLH0"]);
  tick(1); // JumpCut displays the first frame and the first update takes it from the queue.
  assert.equal(left.href, "RBRH0");
  turn();
  hands.place();
  hands.place();
  assert.deepEqual(at(left), [107, 161, "RBRH0"]);
  assert.deepEqual(at(right), [107, 126, "RBLH0"]);
  tick(10);
  assert.equal(parent[0], roomPose);
  tick(1);
  assert.equal(parent.at(-1), roomPose);
  tick(2);
  assert.equal(left.href, "RBRH13");
  assert.equal(timers.length, 0);
  hands.release(true);
  assert.deepEqual(at(left), [107, 161, "RBRHBwd0"]);
  tick(14);
  assert.deepEqual(at(left), [107, 133, "RBRHBwd13"]);
  assert.deepEqual(at(right), [107, 126, "RBLHBwd13"]);
  tick(1);
  assert.deepEqual(parent, [roomPose]);
  assert.equal(timers.length, 0);
});

test("a short pickup keeps the original draw countdown and another pickup cancels the release", () => {
  const {roomPose, parent, timers, hands, tick} = handScene();
  hands.start();
  tick(4);
  hands.release();
  tick(7);
  assert.equal(parent[0], roomPose);
  tick(1);
  assert.equal(parent.at(-1), roomPose);
  hands.start();
  assert.equal(parent.length, 3);
  assert.equal(parent[0], roomPose);
  tick(1);
  hands.stop();
  assert.deepEqual(parent, [roomPose]);
  assert.equal(timers.length, 0);
});

function heldBaby(frames, {width = 320, height = 160, words = [0], reduced = false, shared, prefix, grip, storage} = {}) {
  const handlers = {};
  const scene = shared ?? {addEventListener: (type, handler) => { handlers[type] = handler; },
                           querySelectorAll: () => [], setPointerCapture() {}};
  const nodes = {"baby-touch": {}, "babyz-storage": storage};
  for (const id of frames) {
    nodes[id] = {dataset: {hitBalls: "[[81,0,0,12]]", grabCenter: "0,0", holdCenter: "0,0",
                           landingBall: "0,5", frameHeight: "24"}};
    if (id.startsWith("landing-")) nodes[id].dataset.pickupSequence = "held-reference-";
  }
  // The pose is drawn at (60, 110) on a floor at y 100, as in the authored hosted fixture.
  const screen = (left, top) => () => ({inverse: () => ({left, top})});
  const room = {
    href: "#entry-reference-0", dataset: {floorCell: "320", roomFloors: "100"}, closest: () => scene,
    getAttribute(name) { return name === "href" ? this.href : this.transform; },
    setAttribute(name, value) { if (name === "href") this.href = value; else this.transform = value; },
    removeAttribute() {},
    getScreenCTM: screen(60, 110),
    ownerSVGElement: {getScreenCTM: screen(0, 0), viewBox: {baseVal: {x: 0, y: 0, width, height}},
                      createSVGPoint: () => ({matrixTransform({left, top}) {
      return {x: this.x - left, y: this.y - top};
    }})},
  };
  const timers = [];
  const clock = {
    matchMedia: () => ({matches: reduced}),
    setTimeout(callback, delay) { assert.equal(delay, 30); timers.push(callback); return callback; },
    clearTimeout(callback) { if (timers.includes(callback)) timers.splice(timers.indexOf(callback), 1); },
    Math: {random() { assert.ok(words.length, "unexpected random draw"); return words.shift() / 32768; }},
  };
  const {hear: hearLook, looks} = lookList();
  const baby = {room, nodes, timers, resumes: 0, goals: [], words, looks};
  const doc = {prefix, getElementById: id => nodes[id], dispatchEvent: hearLook};
  if (grip) {
    for (const id of frames) nodes[id].dataset.headBall = "0,-50";
    nodes["babyz-pickup-hands"] = grip.doc.getElementById("babyz-pickup-hands");
    doc.createElementNS = grip.doc.createElementNS;
    Object.assign(grip.roomPose, room);
    baby.room = grip.roomPose;
  }
  if (prefix) {
    room.href = "#" + prefix + "entry-reference-0";
    for (const id of frames) nodes[id].id = prefix + id;
  }
  baby.binding = bindBabyPicking(doc, baby.room, () => {}, clock, () => {}, () => {}, goal => {
    baby.resumes++;
    baby.goals.push(goal);
  });
  const event = (clientX, clientY) => ({type: "pointerup", clientX, clientY, pointerId: 1, isPrimary: true, button: 0,
                                        target: {closest: () => null}});
  baby.press = (x, y) => handlers.pointerdown(event(x, y));
  baby.move = (x, y) => handlers.pointermove(event(x, y));
  // The drop draws the turn it lands at, 0 for word 40, and whether the baby looks at a block (word 0).
  baby.release = (x, y, type = "pointerup") => {
    words.unshift(40, 0);
    handlers[type]({...event(x, y), type});
  };
  baby.tick = () => {
    assert.equal(timers.length, 1);
    timers.shift()();
    return room.href.slice(1);
  };
  return baby;
}

test("carrying respects each room margin as the pose changes under a still pointer", () => {
  const baby = heldBaby(["entry-reference-0", "held-reference-0", "held-reference-1", "landing-0"]);
  Object.assign(baby.room.ownerSVGElement.viewBox.baseVal, {x: 20, y: 30});
  Object.assign(baby.nodes["held-reference-1"].dataset, {hitBalls: "[[81,20,-12,25]]", holdCenter: "20,-12"});
  baby.press(60, 110);
  baby.move(-500, -500);
  // The first frame extends 17 pixels each way, including the five-pixel border.
  assert.equal(baby.room.transform, "translate(-38 -53)");
  assert.equal(baby.tick(), "held-reference-1");
  // The second frame spans (-10,-42) through (50,18) before translation.
  assert.equal(baby.room.transform, "translate(-45 -28)");
  baby.move(200, 100);
  assert.equal(baby.room.transform, "translate(180 112)");
  baby.release(900, 800);
  assert.equal(baby.room.href, "#landing-0");
  assert.equal(baby.room.transform, "translate(365 247)");
});

test("an outside release or lost capture lowers the baby from its last displayed grip", () => {
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    const baby = heldBaby(["entry-reference-0", "held-reference-0", "held-still-0", "landing-0"]);
    baby.press(60, 110);
    baby.move(-500, -500);
    baby.release(500, -500, type);
    const x = type === "pointerup" ? 378 : -58;
    assert.equal(baby.room.transform, `translate(${x} -83)`);
    for (const [, y] of descentPositions([x, -83], [x, 120], 20)) {
      assert.equal(baby.tick(), "held-still-0");
      assert.equal(baby.room.transform, `translate(${x} ${y})`);
    }
    assert.equal(baby.tick(), "landing-0");
  }
});

test("right drag lifts a baby and consumes just its own menu before or after release", () => {
  for (const afterRelease of [false, true]) {
    const shared = Object.assign(new EventTarget(), {querySelectorAll: () => [], setPointerCapture() {}, closest() {}});
    const baby = heldBaby(["entry-reference-0", "held-reference-0", "landing-0"], {shared, words: [0, 40, 0]});
    const send = (type, clientX, button = 2) => shared.dispatchEvent(Object.assign(new Event(type, {cancelable: true}),
      {button, pointerId: 1, isPrimary: true, clientX, clientY: 110}));
    send("pointerdown", 20);
    assert.ok(send("contextmenu", 20));
    send("pointerdown", 60, 1);
    assert.equal(baby.room.href, "#entry-reference-0");
    send("pointerdown", 60);
    assert.equal(baby.room.href, "#held-reference-0");
    if (!afterRelease) assert.equal(send("contextmenu", 60), false);
    send("pointermove", 90);
    send("pointerup", 90);
    assert.equal(baby.room.href, "#landing-0");
    if (afterRelease) assert.equal(send("contextmenu", 90), false);
    send("pointerdown", 20);
    assert.ok(send("contextmenu", 20));
  }
});

test("a drag or Right tap can lift a baby in front of a movable toy", () => {
  for (const [button, tap, zIndex, x, lifted] of [
    [2, false, "1", 60, true], [0, true, "1", 60, true],
    [2, false, "3", 60, false], [0, true, "3", 60, false],
    [2, false, "1", 72, false], [0, true, "1", 72, false], // The ball ends at x 72, edge excluded.
    [0, false, "1", 60, true], [0, false, "3", 60, false], [0, false, "1", 72, false],
  ]) {
    const toy = {style: {zIndex}}, shared = Object.assign(new EventTarget(), {
      querySelectorAll: () => [], setPointerCapture() {},
      closest: selector => selector.includes(".movable-toy") ? toy : null,
    });
    const baby = heldBaby(["entry-reference-0", "held-reference-0", "landing-0"], {shared});
    baby.room.ownerSVGElement.style = {zIndex: "2"};
    const received = [];
    for (const type of ["pointerdown", "contextmenu"]) shared.addEventListener(type, () => received.push(type));
    shared.dispatchEvent(Object.assign(new Event("pointerdown"), {clientX: x, clientY: 110, pointerId: 1,
      isPrimary: true, button, pointerType: tap ? "touch" : "mouse", babyzRightTap: tap}));
    assert.equal(baby.room.href, lifted ? "#held-reference-0" : "#entry-reference-0");
    const menu = Object.assign(new Event("contextmenu", {cancelable: true}), {button: 2});
    const secondary = tap || button === 2;
    assert.equal(shared.dispatchEvent(menu), !lifted || !secondary);
    assert.deepEqual(received, !lifted ? ["pointerdown", "contextmenu"] : secondary ? [] : ["contextmenu"]);
  }
});

test("overlapping babies give one pickup to the frontmost visible ball in either drawing order", () => {
  for (const guestFirst of [false, true]) {
    const shared = Object.assign(new EventTarget(), {querySelectorAll: () => [], setPointerCapture() {}});
    const frames = ["entry-reference-0", "held-reference-0", "landing-0"];
    const main = heldBaby(frames, {shared});
    // Records and other room controls bind after the first baby but before guests arrive.
    let recordPicked = false;
    shared.addEventListener("pointerdown", () => { recordPicked = true; });
    const guest = heldBaby(frames, {shared, prefix: "playmate1-"});
    main.room.ownerSVGElement.style = {zIndex: guestFirst ? "2" : "5"};
    guest.room.ownerSVGElement.style = {zIndex: guestFirst ? "5" : "2"};
    shared.closest = () => null;
    shared.dispatchEvent(Object.assign(new Event("pointerdown"),
      {clientX: 60, clientY: 110, pointerId: 1, isPrimary: true, button: 0}));
    assert.equal(recordPicked, false);
    assert.equal(main.room.href, guestFirst ? "#entry-reference-0" : "#held-reference-0");
    assert.equal(guest.room.href, guestFirst ? "#playmate1-held-reference-0" : "#playmate1-entry-reference-0");
  }
});

test("a record takes the press over a baby only when drawn in front", () => {
  for (const zIndex of ["1", "3"]) {
    const record = {style: {zIndex}};
    const shared = Object.assign(new EventTarget(), {querySelectorAll: () => [], setPointerCapture() {},
      closest: selector => selector === "[data-record-layer]" ? record : null});
    const baby = heldBaby(["entry-reference-0", "held-reference-0", "landing-0"], {shared});
    baby.room.ownerSVGElement.style = {zIndex: "2"};
    shared.dispatchEvent(Object.assign(new Event("pointerdown"),
      {clientX: 60, clientY: 110, pointerId: 1, isPrimary: true, button: 0}));
    assert.equal(baby.room.href, zIndex === "1" ? "#held-reference-0" : "#entry-reference-0");
  }
});

test("a completed landing resumes the planner one update after its final frame unless the baby is grabbed again", () => {
  const baby = heldBaby(["entry-reference-0", "held-reference-0", "landing-0", "landing-1"]);
  baby.press(60, 110);
  assert.equal(baby.room.href, "#held-reference-0");
  baby.release(60, 110);
  assert.equal(baby.room.href, "#landing-0");
  assert.equal(baby.tick(), "landing-1");
  // The resume is pending. Picking the baby up again cancels it.
  baby.press(60, 110);
  assert.equal(baby.room.href, "#held-reference-0");
  assert.deepEqual(baby.timers, []);
  baby.release(60, 110);
  assert.equal(baby.tick(), "landing-1");
  assert.equal(baby.resumes, 0);
  // Near the room's left edge only the idle goal can be drawn, and the page keeps the final landing pose for it.
  assert.equal(baby.tick(), "landing-1");
  assert.equal(baby.resumes, 1);
  assert.deepEqual(baby.goals, ["idle"]);
  assert.deepEqual(baby.timers, []);
});

test("a baby the player carries to another room before its landing ends draws its goals there", () => {
  // The lift turned the goals off, and leaving cancels the landing whose end would have turned them on again
  // (babyz/bugs/port/a-baby-carried-away-mid-landing-stopped-playing.md). Word 8 hides the arriving baby for five
  // updates, words 4, 0 and 400 place it, and word 0 draws its next goal.
  const baby = heldBaby(["entry-reference-0", "held-reference-0", "landing-0", "landing-1"],
                        {words: [8, 4, 0, 400, 0]});
  baby.press(60, 110);
  // The hand has the baby look at the player as it takes it and in each update until the baby has turned away, and so
  // do the fall and the landing in each of theirs.
  assert.deepEqual(baby.looks(), [["user"], ["user"]]);
  baby.release(60, 110);
  assert.equal(baby.room.href, "#landing-0");
  assert.deepEqual(baby.looks(), [["user"]]);
  baby.tick();
  assert.deepEqual(baby.looks(), [["user"]]);
  baby.binding.stop();
  // A baby that leaves holds its head straight.
  assert.deepEqual(baby.looks(), [["fresh"]]);
  assert.deepEqual(baby.timers, []);
  baby.binding.arrive("Kitchen");
  assert.deepEqual(baby.words, [0]);
  for (let update = 0; update < 4; update++) baby.tick();
  assert.deepEqual(baby.goals, []);
  // Goal 9 ends in the update after the baby shows, and the goal after it is drawn: the idle goal alone for a baby so
  // near the room's left edge.
  baby.tick();
  assert.deepEqual(baby.goals, ["idle"]);
  assert.deepEqual(baby.words, []);
  assert.deepEqual(baby.timers, []);
});

test("after a landing, Babble and LookAroundAtToys need the draw rectangle 100 pixels inside the left, right and bottom edges", () => {
  const names = rect => searchGoals(rect, [0, 0, 1024, 768]).map(goal => goal.name);
  const all = ["babble", "idle", "lookAroundAtToys"];
  assert.deepEqual(names([100, 0, 924, 668]), all);
  assert.deepEqual(names([99, 0, 924, 668]), ["idle"]);
  assert.deepEqual(names([100, 0, 925, 668]), ["idle"]);
  assert.deepEqual(names([100, 0, 924, 669]), ["idle"]);
  // The filters do not test the top edge.
  assert.deepEqual(names([100, -500, 924, 668]), all);
  assert.deepEqual(searchGoals([100, 0, 924, 668], [0, 0, 1024, 768]).map(goal => goal.weight), [200, 50, 200]);
  assert.deepEqual(searchGoals([60, 0, 164, 50], [-40, 0, 264, 150]).map(goal => goal.name), all);
});

test("the goal draw walks the inclusive rand2(0, total) through the weights in registry order", () => {
  const todo = searchGoals([100, 0, 924, 668], [0, 0, 1024, 768]);
  // (word >> 2) % 451: 0-200 draw Babble, 201-250 the idle goal and 251-450 LookAroundAtToys.
  for (const [word, name] of [[0, "babble"], [803, "babble"], [804, "idle"], [1003, "idle"],
                              [1004, "lookAroundAtToys"], [1803, "lookAroundAtToys"], [1804, "babble"]]) {
    assert.equal(drawGoal(todo, () => word).name, name, String(word));
  }
  const idle = searchGoals([0, 0, 924, 668], [0, 0, 1024, 768]);
  assert.equal(drawGoal(idle, () => 32767).name, "idle");
  // A zero weight is passed over even when nothing remains of the draw.
  assert.equal(drawGoal([{name: "zero", weight: 0}, {name: "next", weight: 5}], () => 0).name, "next");
  assert.equal(drawGoal([{name: "zero", weight: 0}], () => assert.fail("no draw without a positive total")), null);
});

test("the goal drawn after a landing starts its frames in the hand-off update and a new grab stops them", () => {
  const frames = ["entry-reference-0", "held-reference-0", "landing-0", "landing-1", "planner-0", "planner-1"];
  // In a 400 by 300 room the rectangle (133, 133)-(167, 167) of a baby landed at (150, 150) lies inside the inset.
  // Babble's first Execute draws its phoneme after the goal's draw.
  const baby = heldBaby(frames, {width: 400, height: 300, words: [0, 0, 1004, 804, 0]});
  const land = (x, y) => {
    baby.press(60, 110);
    baby.release(x, y);
    assert.equal(baby.room.href, "#landing-0");
    assert.equal(baby.tick(), "landing-1");
    return baby.tick();
  };
  assert.equal(land(150, 150), "planner-0");
  assert.deepEqual(baby.goals, ["babble"]);
  assert.equal(baby.tick(), "planner-1");
  assert.deepEqual(baby.timers, []);
  // Grabbing the baby during the action picks it up with action 17, as from the landing.
  baby.press(60, 110);
  assert.equal(baby.room.href, "#held-reference-0");
  baby.release(150, 150);
  assert.equal(baby.tick(), "landing-1");
  assert.equal(baby.tick(), "planner-0");
  assert.deepEqual(baby.goals, ["babble", "lookAroundAtToys"]);
  baby.press(60, 110);
  assert.equal(baby.room.href, "#held-reference-0");
  assert.deepEqual(baby.timers, []);
  baby.release(150, 150);
  assert.equal(baby.tick(), "landing-1");
  assert.equal(baby.tick(), "landing-1");
  assert.deepEqual(baby.goals, ["babble", "lookAroundAtToys", "idle"]);
  assert.deepEqual(baby.timers, []);
  // At (110, 150) the rectangle starts 7 pixels too far left, so only the idle goal remains.
  assert.equal(land(110, 150), "landing-1");
  assert.equal(baby.goals.at(-1), "idle");
  assert.deepEqual(baby.words, []);
});

test("with reduced motion a still pickup advances the clock until release or room exit", () => {
  const frames = ["entry-reference-0", "held-reference-0", "held-reference-1", "held-still-0", "landing-0", "landing-1"];
  const beats = [], yard = [];
  const storage = {dataset: {}, minuteOffset: 96,
    updateButterflies: frame => yard.push([frame, "butterfly"]), updateBackYard: frame => yard.push([frame, "yard"]),
    dispatchEvent(event) {
      if (event.type === "babyz-record-beat") beats.push(this.shellFrame());
    }};
  const baby = heldBaby(frames, {reduced: true, storage});
  baby.press(60, 110);
  const position = baby.room.transform;
  assert.equal(storage.shellFrame(), 96);
  for (const frame of [97, 98, 99]) {
    assert.equal(baby.tick(), "held-reference-0");
    assert.equal(baby.room.transform, position);
    assert.equal(storage.shellFrame(), frame);
  }
  assert.deepEqual(beats, [98]);
  assert.equal(storage.biorhythms().active, 3);
  baby.release(60, 110);
  assert.equal(baby.room.href, "#landing-1");
  assert.equal(baby.timers.length, 1);
  // A fresh pickup cancels the landing before the planner can resume.
  baby.press(60, 110);
  assert.equal(baby.tick(), "held-reference-0");
  assert.equal(storage.shellFrame(), 100);
  assert.deepEqual(yard, [97, 98, 99, 100].flatMap(frame => [[frame, "butterfly"], [frame, "yard"]]));
  assert.equal(baby.resumes, 0);
  baby.binding.stop();
  assert.deepEqual(baby.timers, []);
  assert.equal(baby.room.dataset.held, undefined);
});

test("with reduced motion the drawn goal shows its last frame in the hand-off update", () => {
  const frames = ["entry-reference-0", "held-reference-0", "landing-0", "landing-1", "planner-0", "planner-1"];
  const baby = heldBaby(frames, {width: 400, height: 300, reduced: true, words: [0, 0]});
  baby.press(60, 110);
  baby.release(150, 150);
  assert.equal(baby.room.href, "#landing-1");
  assert.equal(baby.tick(), "planner-1");
  assert.deepEqual(baby.goals, ["babble"]);
  assert.deepEqual(baby.timers, []);
});

test("the hand sprites carry a high drop all the way down and disappear on cancellation or travel", () => {
  for (const cancel of [false, true]) {
    const grip = handScene();
    const baby = heldBaby(["entry-reference-0", "held-reference-0", "held-still-0", "landing-0"], {grip});
    baby.press(60, 110);
    baby.move(120, 25);
    const left = grip.parent[1];
    assert.deepEqual([left.x, left.y, left.href], ["87", "1", "RBRH0"]);
    if (cancel) baby.release(0, 0, "pointercancel");
    else {
      baby.release(120, 25);
      const advance = () => baby.timers.splice(0).forEach(callback => callback());
      for (let i = 0; i < 10; i++) advance();
      assert.deepEqual([left.y, left.href], ["96", "RBRH9"]);
      advance();
      assert.equal(left.href, "RBRHBwd0");
      baby.binding.stop();
      assert.equal(baby.timers.length, 0);
    }
    assert.deepEqual(grip.parent, [baby.room]);
  }
});

test("the hand lowers a baby past a full-size toy or chest but ignores a smaller toy", () => {
  for (const kind of ["chest", "large", "small", "shut"]) {
    const baby = heldBaby(["entry-reference-0", "held-reference-0", "held-still-0", "landing-0"],
                          {width: 600, height: 300, words: [0, 0]});
    const scene = baby.room.closest();
    const toy = {id: "toy", dataset: {toySize: kind === "small" ? "99" : "100", drawRect: "-15,-5,10,25"},
                 getAttribute: () => "translate(245 125)"};
    const chest = {dataset: {drawRect: "230,120,255,150"}, getAttribute: () => kind === "shut" ? "none" : null};
    scene.querySelectorAll = () => ["small", "large"].includes(kind) ? [toy] : [];
    scene.querySelector = selector => selector === "#babyz-chest" && !scene.querySelectorAll().length ? chest : null;
    baby.press(60, 110);
    baby.release(245, 110);
    if (kind === "small" || kind === "shut") {
      assert.equal(baby.room.href, "#landing-0");
      continue;
    }
    // The descent aims ball 70 at (395, 170). The six integer steps fall just short.
    for (let i = 0; i < 6; i++) assert.equal(baby.tick(), "held-still-0");
    assert.equal(baby.room.transform, "translate(393 164)");
    assert.equal(baby.tick(), "landing-0");
  }
});

function lowerOverRecordAndFood({record, food, foodFirst = false}) {
  const baby = heldBaby(["entry-reference-0", "held-reference-0", "held-still-0", "landing-0"],
                        {height: 300, words: [0, 0]});
  const scene = baby.room.closest();
  function layer(id, dataset, first) {
    const toy = {id, dataset, ownerSVGElement: {style: {zIndex: first ? "1" : "2"}},
                 getAttribute: name => name === "transform" ? "translate(120 125)" : null};
    baby.nodes[id] = toy;
    return toy;
  }
  const disc = layer("disc", {record: "0", toySize: "100", drawRect: "-15,-5,10,15", ...record}, !foodFirst);
  const jar = layer("food", {foodKind: "banana-food-jar", capacity: "10", ...food}, foodFirst);
  const frame = {getAttribute: name => ({x: "-15", y: "-5", width: "25", height: "30"})[name] ?? null};
  jar.querySelectorAll = selector => selector === "[data-food-frame]" ? [frame] : [];
  baby.press(60, 110);
  scene.querySelectorAll = selector => selector.includes("[data-record-layer]") ? [disc] :
    selector.includes("[data-food-kind]") ? [jar] : [];
  baby.release(120, 110);
  return baby;
}

test("the first loose record or food container in draw order sets the landing height", () => {
  for (const foodKind of ["banana-food-jar", "oatmeal-food-bowl"]) {
    for (const foodFirst of [false, true]) {
      const baby = lowerOverRecordAndFood({foodFirst, food: {foodKind}});
      // The record ends at 140 and the food frame at 150. Only the right side is clear.
      const y = foodFirst ? 170 : 160;
      for (const [x, top] of descentPositions([120, 110], [270, y - 5], (y - 110) / 10)) {
        assert.equal(baby.tick(), "held-still-0");
        assert.equal(baby.room.transform, "translate(" + x + " " + top + ")");
      }
      assert.equal(baby.tick(), "landing-0");
    }
  }
});

test("records and food off the room floor leave a low release clear", () => {
  for (const [record, food] of [[{cribX: "120"}, {chairSlot: "0"}], [{chairSlot: "1"}, {chestSlot: "0"}]]) {
    const baby = lowerOverRecordAndFood({record, food});
    assert.equal(baby.room.href, "#landing-0");
  }
});

test("lowering checks overlapping large toys and playmates in drawing order within each group", () => {
  const frames = ["entry-reference-0", "held-reference-0", "held-still-0", "landing-0"];
  for (const target of ["toys", "playmates"]) {
    for (const first of [0, 1]) {
      const targets = [140, 150];
      const depth = i => ({zIndex: first === i ? "1" : "2"});
      const shared = Object.assign(new EventTarget(), {querySelectorAll: () => [], setPointerCapture() {}, closest() {}});
      const main = heldBaby(frames, {shared, height: 300, words: [0, 40, 0]});
      main.room.ownerSVGElement.style = {zIndex: "3"};
      if (target === "toys") {
        const toys = targets.map((bottom, i) => ({
          id: "toy-" + i, dataset: {toySize: "100", drawRect: "-15,-5,10," + (bottom - 125)},
          getAttribute: () => "translate(120 125)", ownerSVGElement: {style: depth(i)}
        }));
        shared.querySelectorAll = selector => selector.startsWith(".movable-toy") ? toys : [];
      } else {
        targets.forEach((bottom, i) => {
          const guest = heldBaby(frames, {shared, height: 300, prefix: "playmate" + (i + 1) + "-"});
          guest.room.ownerSVGElement.style = depth(i);
          guest.room.transform = "translate(120 " + (bottom - 17) + ")";
        });
      }
      for (const [type, clientX] of [["pointerdown", 60], ["pointerup", 120]]) {
        shared.dispatchEvent(Object.assign(new Event(type), {clientX, clientY: 110, pointerId: 1, isPrimary: true, button: 0}));
      }
      const y = targets[first] + 20;
      for (const [x, top] of descentPositions([120, 110], [270, y - 5], (y - 110) / 10)) {
        assert.equal(main.tick(), "held-still-0", target);
        assert.equal(main.room.transform, "translate(" + x + " " + top + ")", target);
      }
      assert.equal(main.tick(), "landing-0");
    }
  }
});

test("lowering clears a playmate after a low release or after crossing the horizon", () => {
  for (const releaseY of [110, 25]) {
    const shared = Object.assign(new EventTarget(), {querySelectorAll: () => [], setPointerCapture() {}, closest() {}});
    const frames = ["entry-reference-0", "held-reference-0", "held-still-0", "landing-0"];
    const main = heldBaby(frames, {shared, height: 300, words: [0, 40, 0]});
    const guest = heldBaby(frames, {shared, height: 300, prefix: "playmate1-"});
    main.room.ownerSVGElement.style = {zIndex: "3"};
    guest.room.ownerSVGElement.style = {zIndex: "2"};
    guest.room.transform = "translate(120 140)";
    const fire = (type, clientX, clientY) => shared.dispatchEvent(Object.assign(new Event(type),
      {clientX, clientY, pointerId: 1, isPrimary: true, button: 0}));
    fire("pointerdown", 60, 110);
    fire("pointerup", 120, releaseY);
    if (releaseY === 25) {
      for (let i = 0; i < 10; i++) main.tick();
      assert.equal(main.room.transform, "translate(120 120)");
      main.tick(); // Recheck the pose at the horizon.
    }
    // The guest reaches y 157. The left alternative would leave the room.
    const start = releaseY === 25 ? 120 : 110;
    for (const [x, y] of descentPositions([120, start], [270, 172], Math.trunc((177 - start) / 10))) {
      assert.equal(main.tick(), "held-still-0");
      assert.equal(main.room.transform, "translate(" + x + " " + y + ")");
    }
    assert.equal(main.tick(), "landing-0");
    assert.equal(guest.room.transform, "translate(120 140)");
  }
});

test("an elevated release during the initial pickup continues it, repeats action 19, then lands and resumes", () => {
  const baby = heldBaby(["entry-reference-0", "held-reference-0", "held-reference-1", "held-reference-2",
                         "held-still-0", "held-still-1", "landing-0", "landing-1"]);
  baby.press(60, 110);
  baby.move(120, 25);
  assert.equal(baby.room.transform, "translate(120 25)");
  baby.release(120, 25);
  // Ten updates bring landing ball 70 (local y 5) to floor + 25 = 125.
  const descent = Array.from({length: 10}, () => baby.tick());
  assert.deepEqual(descent, ["held-reference-1", "held-reference-2", "held-still-0", "held-still-1", "held-still-0",
                             "held-still-1", "held-still-0", "held-still-1", "held-still-0", "held-still-1"]);
  assert.equal(baby.room.transform, "translate(120 120)");
  // The next update finds the floor under the displayed pose and starts action 20.
  assert.equal(baby.tick(), "landing-0");
  assert.equal(baby.tick(), "landing-1");
  assert.equal(baby.resumes, 0);
  baby.tick();
  assert.equal(baby.resumes, 1);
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

test("a baby cycles through its own script choices regardless of other random decisions", () => {
  let position = 0;
  const first = scriptChoices(() => ((position++ % 151) * 4 + 3));
  // The first 150 draws give 0 to 149. The last picks index zero again.
  assert.equal(position, 151);
  const second = scriptChoices(() => 32767);
  assert.equal(first(4), 0);
  assert.equal(first(1), 0);
  assert.equal(second(4), 3);
  assert.equal(first(4), 2);
  for (let i = 3; i < 150; i++) assert.equal(first(5), i % 5);
  assert.equal(first(7), 0);
  assert.equal(position, 151);
});

test("a recalled action keeps its variant without advancing the next script", () => {
  const words = [9, 7, 12, ...Array(148).fill(0)];
  const script = scriptChoices(() => words.shift());
  const run = {ops: [["playActionStore2", 2, 1], ["playActionRecall2", 2, 2], ["playAction2", 2, 1]],
               pos: 0, loops: []};
  const saved = {}, play = () => runMetascript(run, {2: Array(4)}, saved, assert.fail, null, null, script);
  assert.deepEqual(play(), [[2, 2]]);
  assert.deepEqual(play(), [[2, 2], [2, 2]]);
  assert.deepEqual(play(), [[2, 1]]);
  assert.equal(script(5), 3);
});

test("fresh room entry picks one of four sitting scripts once per play and keeps the chosen sequence", () => {
  const row = dataset => ({dataset, hidden: true, setAttribute() { this.hidden = true; },
                           removeAttribute() { this.hidden = false; }});
  const frames = [31, 32].map(frame => row({frame}));
  const alternate = ["21", "22"].map(alternateFrame => row({alternateFrame}));
  const control = () => ({addEventListener(type, run) { this[type] = run; }});
  const play = control(), slider = control(), number = {};
  const room = {setAttribute(name, value) { if (name === "href") this.href = value; }};
  const nodes = {"pose-play": play, "pose-frame": slider, "pose-number": number, "room-entry-pose": room,
    "pose-variant": {}, "entry-alternate-0": {dataset: {liveFrame: "21"}}};
  // LoadScripts starts one from the end. The second selection wraps around.
  const random = [0, 4, 8, ...Array(146).fill(0), 12, 149 * 4], pending = new Set();
  const clock = {
    Math: {random() { assert.ok(random.length); return random.shift() / 32768; }},
    matchMedia: () => ({matches: false}),
    setTimeout(run) { pending.add(run); return run; },
    clearTimeout(run) { pending.delete(run); },
  };
  const strips = {"#baby-pose g[data-frame]": frames, "#baby-pose g[data-alternate-frame]": alternate};
  const doc = {querySelectorAll: key => strips[key] ?? [], getElementById: id => nodes[id], addEventListener() {}};
  bindEntryPlayback(doc, clock);
  assert.equal(room.href, "#entry-alternate-0");
  assert.equal(number.value, "21");
  assert.equal(nodes["pose-variant"].textContent, "3");
  assert.equal(alternate[0].hidden, false);
  for (const tick of pending) { pending.delete(tick); tick(); }
  assert.equal(room.href, "#entry-alternate-1");
  assert.equal(number.value, "22");
  for (let i = 0; i < 3; i++) {
    play.click();
    assert.equal(nodes["pose-variant"].textContent, String(i));
    assert.equal(frames[0].hidden, false);
    assert.equal(alternate[1].hidden, true);
    assert.equal(room.href, "#entry-reference-0");
  }
  assert.equal(random.length, 0);
  slider.valueAsNumber = 1;
  slider.input();
  assert.equal(pending.size, 0);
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
  bindEntryPlayback({querySelectorAll: selector => selector === "#baby-pose g[data-frame]" ? frames : [],
                     getElementById: id => nodes[id], addEventListener() {}}, clock);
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

test("bindEntryPlayback advances Back Yard, butterfly, and record-beat room effects in an empty house", () => {
  const frames = [{dataset: {frame: "28"}, id: "entry-reference-0", hidden: true}];
  const yard = [], beats = [];
  const storage = {
    dataset: {},
    minuteOffset: 96,
    updateButterflies: frame => yard.push([frame, "butterfly"]),
    updateBackYard: frame => yard.push([frame, "yard"]),
    dispatchEvent(event) {
      if (event.type === "babyz-record-beat") beats.push(this.shellFrame());
    },
  };
  const room = {dataset: {babyAbsent: "true"}, setAttribute(name, href) { this.href = href; }};
  const nodes = {"babyz-storage": storage, "room-entry-pose": room};
  let pending = null, hideHandler = null;
  const clock = {
    matchMedia: () => ({matches: false}),
    setTimeout(callback, delay) {
      assert.equal(pending, null);
      assert.equal(delay, 30);
      pending = callback;
      return callback;
    },
    clearTimeout(id) {
      assert.equal(id, pending);
      pending = null;
    },
    addEventListener(type, fn) {
      if (type === "pagehide") hideHandler = fn;
    },
  };
  function tick() {
    const callback = pending;
    pending = null;
    callback();
  }
  bindEntryPlayback({
    querySelectorAll: selector => selector === "#baby-pose g[data-frame]" ? frames : [],
    getElementById: id => nodes[id] ?? null,
    addEventListener() {},
  }, clock);
  assert.ok(pending);
  for (const frame of [97, 98, 99]) {
    tick();
    assert.equal(storage.shellFrame(), frame);
  }
  assert.deepEqual(beats, [98]);
  assert.deepEqual(yard, [97, 98, 99].flatMap(frame => [[frame, "butterfly"], [frame, "yard"]]));
  hideHandler?.({persisted: false});
  assert.equal(pending, null);
});
