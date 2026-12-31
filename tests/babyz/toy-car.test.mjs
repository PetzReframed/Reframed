// The Playroom's Red Toy Car (web/babyz/toy-car.mjs, web/babyz/intercom.mjs, babyz/toys.md#the-red-toy-car): its goal
// lists, its drive with the speed stepping half a unit in each update, its turn and the realignment after it, its bump
// against the room's edge and into a toy, its beep, its engine, the hand's grab and release, a hidden room, and a car
// that a reload brings back with its heading, its beep and its place, which a push from another car does not move.
import assert from "node:assert/strict";
import test from "node:test";
import {bindNurseryToy} from "../../web/babyz/intercom.mjs";
import {HEADINGS, bindToyCars, driveCar, goalList, stepToward, turningGroup} from "../../web/babyz/toy-car.mjs";

const TURNS = ["SESW", "SWNW", "NWNE", "NESE", "SENE", "NENW", "NWSW", "SWSE"];

// The car's groups, each frame 80 pixels square at the toy's origin but for the turns, which lie 10 pixels right of it
// and 4 below, with three frames to a turn where the installed filmstrip holds 9 or 13.
function carGroups() {
  const groups = {};
  const square = (name, count, left = 0, top = 0) => Array.from({length: count}, (_, index) => (
    {name: `${name} ${index}`, bounds: {left, top, right: left + 80, bottom: top + 80}}));
  for (const heading of HEADINGS) {
    for (const [group, count] of [["Resting", 1], ["Grabbed", 1], ["Dropped", 1], ["Driving", 10], ["Beeping", 5]]) {
      groups[group + heading] = square(group + heading, count);
    }
  }
  for (const turn of TURNS) groups["Turning" + turn] = square("Turning" + turn, 3, 10, 4);
  return groups;
}

// A room 1024 by 768 whose floor's horizon lies at 100, and a car at `at` facing SW whose draws give `draws` in turn
// and 0 after them. `others` are the toys a bump asks, each with its drawn rectangle.
function carBody({at = [600, 150], draws = [], keys = new Set(), others = [], beep = 7, chest, baby, guest} = {}) {
  const groups = carGroups(), timers = new Set(), sounds = [], events = [];
  const toy = new EventTarget();
  toy.addEventListener("babyz-event-to-all", event => events.push(event));
  const state = {at, heading: 1, current: groups.RestingSW[0], held: false, hidden: false, saved: 0, driver: null};
  const clock = {
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const scene = {
    dispatchEvent(event) {
      for (const other of others) {
        const [l, t, r, b] = event.detail.rect, [left, top, right, bottom] = other.rect;
        if (l < right && t < bottom && r > left && b > top) event.detail.hits.push(other);
      }
      return true;
    },
    querySelector: selector => selector === "#babyz-chest" ? chest : selector === ":scope > svg.entry-centers" ? baby : null,
    querySelectorAll: () => others.map(other => other.toy),
  };
  const body = {
    clock, toy, scene, beep, room: [1024, 768], frames: name => groups[name] ?? [],
    bounds: frame => frame.bounds, show: frame => { state.current = frame; }, translation: () => [...state.at],
    place: at => { state.at = at; }, savePosition: () => { state.saved++; },
    draw(range) {
      const value = draws.length ? draws.shift() : 0;
      assert.ok(value < range, `a draw of ${value} from ${range}`);
      return value;
    },
    roomBabies: () => guest ? [[baby, baby], [guest, guest]] : baby ? [[null, baby]] : [],
    current: () => state.current, heading: () => state.heading,
    face: next => { state.heading = next; }, held: () => state.held, away: () => false,
    hidden: () => state.hidden, horizonAt: () => 100, dispatch: name => sounds.push(name),
    attach: driver => { state.driver = driver; },
  };
  driveCar(body, keys);
  // Updates: each timer due runs once in each.
  const tick = (count = 1) => {
    for (let update = 0; update < count; update++) {
      for (const fn of [...timers]) {
        timers.delete(fn);
        fn();
      }
    }
  };
  return {state, groups, sounds, tick, events, toy, scene, shown: () => state.current.name};
}

test("an arrow key gives its goal and twenty goals of control, which then pass as rests", () => {
  const car = {user: 0, left: false}, never = () => assert.fail("no draw");
  assert.deepEqual(goalList(car, new Set(["ArrowLeft", "ArrowUp"]), never), [1]);
  assert.equal(car.user, 20);
  assert.deepEqual(goalList(car, new Set(["ArrowRight", "ArrowDown"]), never), [2]);
  assert.deepEqual(goalList(car, new Set(["ArrowLeft"]), never), [4]);
  assert.equal(car.left, true);
  assert.deepEqual(goalList(car, new Set(["ArrowRight"]), never), [4]);
  assert.equal(car.left, false);
  assert.deepEqual(goalList(car, new Set(), never), [0]);
  assert.equal(car.user, 19);
});

test("a car that drives by itself takes one of five goal lists", () => {
  for (const [list, goals] of [[1, 4, 1, 4, 1, 4], [2, 4, 2, 4, 2, 4], [1, 1, 4], [3, 3, 4]].entries()) {
    assert.deepEqual(goalList({user: 0}, new Set(), () => list), goals);
  }
  // The fifth draws five goals, each followed by a draw that doubles it unless it is a turn.
  const draws = [4, 1, 1, 4, 1, 5, 0, 0, 1, 3, 0];
  assert.deepEqual(goalList({user: 0}, new Set(), () => draws.shift()), [1, 1, 4, 5, 0, 0, 3]);
  assert.equal(draws.length, 0);
});

test("the speed steps half a unit, and each turn has its group", () => {
  assert.deepEqual([stepToward(0, 10), stepToward(9.75, 10), stepToward(-10, -10), stepToward(3, 0)], [0.5, 10, -10, 2.5]);
  assert.deepEqual(HEADINGS.map((_, heading) => turningGroup(heading, (heading + 1) % 4)),
                   ["TurningSESW", "TurningSWNW", "TurningNWNE", "TurningNESE"]);
  assert.deepEqual(HEADINGS.map((_, heading) => turningGroup(heading, (heading + 3) % 4)),
                   ["TurningSENE", "TurningSWSE", "TurningNWSW", "TurningNENW"]);
});

test("the car drives, speeds up, turns and centres its next frame on the turn's last", () => {
  // Goal list 2, [1, 1, 4], each drive's Driving group once, a turn to the right, then list 3, [3, 3, 4].
  const car = carBody({draws: [2, 0, 0, 1, 3, 0]});
  car.tick();
  assert.equal(car.shown(), "DrivingSW 0");
  car.tick(9);
  // From 0.5 in the second update to 4.5 in the tenth, the moves of 0, 1, 1, 2, 2, 3, 3, 4 and 4 pixels go down and
  // left, and the engine starts when the speed leaves 0.
  assert.deepEqual(car.state.at, [580, 170]);
  assert.deepEqual(car.sounds, ["start"]);
  car.tick(21);
  assert.deepEqual(car.state.at, [407, 343]);
  assert.equal(car.shown(), "DrivingSW 9");
  car.tick();
  assert.equal(car.shown(), "TurningSWNW 0");
  assert.equal(car.state.heading, 2);
  car.tick(2);
  // The turn does not move the car.
  assert.deepEqual(car.state.at, [407, 343]);
  car.tick();
  // The fast drive moves 10 up and left, and its first frame takes the middle of the turn's last frame.
  assert.equal(car.shown(), "DrivingNW 0");
  assert.deepEqual(car.state.at, [407, 337]);
  assert.deepEqual(car.sounds, ["start", "run"]);
});

test("the turn announces the car before the turning frames and tracks its current rectangle", () => {
  const car = carBody({keys: new Set(["ArrowRight"])});
  car.tick();
  assert.equal(car.shown(), "RestingSW 0");
  assert.equal(car.events.length, 1);
  const {detail, bubbles} = car.events[0], {sprite} = detail;
  assert.deepEqual([bubbles, detail.event, detail.toy, sprite.toy], [true, 19, car.toy, car.toy]);
  assert.deepEqual([sprite.kind, sprite.type, sprite.concept, sprite.mouselike], [6, 1, 105, 60]);
  const look = new CustomEvent("babyz-toy-sprite", {detail: {}});
  car.toy.dispatchEvent(look);
  assert.equal(look.detail.sprite, sprite);
  assert.deepEqual(sprite.rect, [600, 150, 680, 230]);
  car.tick(2);
  assert.deepEqual(sprite.rect, [599, 151, 679, 231]);
  car.state.hidden = true;
  assert.equal(sprite.rect, null);
  car.state.hidden = false;
  car.state.driver.grab();
  car.state.held = true;
  car.state.current = car.groups.GrabbedSW[0];
  car.state.at = [480, 190];
  assert.deepEqual(sprite.rect, [480, 190, 560, 270]);
  car.state.at = [530, 100];
  assert.deepEqual(sprite.rect, [530, 100, 610, 180]);
  car.state.hidden = true;
  assert.equal(sprite.rect, null);
});

test("a car that drives by itself backs off from the room's edge, beeps and drives back", () => {
  const car = carBody({at: [10, 150], draws: [2, 0, 0, 0]});
  car.tick(7);
  assert.deepEqual(car.state.at, [1, 159]);
  car.tick();
  assert.deepEqual(car.state.at, [0, 162]);
  assert.deepEqual(car.sounds, ["start", "crash"]);
  assert.equal(car.shown(), "DrivingSW 6");
  car.tick(3);
  assert.equal(car.shown(), "BeepingSW 1");
  car.tick();
  // The beep its constructor drew plays at the second frame of the Beeping group.
  assert.deepEqual(car.sounds, ["start", "crash", "beep7"]);
  assert.deepEqual(car.events.map(event => event.detail.event), [19]);
  car.tick(5);
  // It backs away from the edge.
  assert.deepEqual(car.state.at, [1, 161]);
});

test("under the arrow keys the car stays against the edge without a crash", () => {
  const car = carBody({at: [10, 150], keys: new Set(["ArrowUp"])});
  car.tick(9);
  assert.deepEqual(car.state.at, [0, 166]);
  assert.deepEqual(car.sounds, ["start"]);
});

test("a car runs into a small toy and pushes it in its heading", () => {
  const pushes = [];
  const others = [], toy = level => ({ownerSVGElement: {style: {zIndex: String(level)}}});
  const car = carBody({draws: [2, 0, 50], others});
  car.tick(5);
  // It meets the one that the room draws first.
  others.push({toy: toy(10), rect: [600, 200, 700, 260], size: 100, free: true, push: () => assert.fail("too large")},
              {toy: toy(9), rect: [600, 200, 700, 260], size: 41, free: true,
               push: (dx, dy) => pushes.push([dx, dy])});
  car.tick();
  // Twice the speed of 2 at the angle of SW, 3 pi / 4, and a draw of 50 adds nothing.
  assert.equal(pushes.length, 1);
  assert.ok(Math.abs(pushes[0][0] - 4 * Math.cos(0.75 * Math.PI)) < 1e-9);
  assert.ok(Math.abs(pushes[0][1] - 4 * Math.sin(0.75 * Math.PI)) < 1e-9);
  // The car backs off and crashes, and the step of the update that follows the bump leaves it a speed of 0.5, which
  // starts the engine again.
  assert.deepEqual(car.sounds, ["start", "crash", "start"]);
});

test("a car backs off from the travelling chest only once its inset rectangle crosses the chest's edge", () => {
  const chest = {dataset: {drawRect: "600,214,700,260"}, style: {zIndex: "1"}, getAttribute: () => null};
  const car = carBody({draws: [2, 0], chest});
  // At the start of the sixth update the inset bottom is exactly 214. The next move crosses it.
  car.tick(6);
  assert.deepEqual(car.sounds, ["start"]);
  assert.deepEqual(car.state.at, [594, 156]);
  car.tick();
  assert.deepEqual(car.sounds, ["start", "crash", "start"]);
  assert.deepEqual(car.state.at, [594, 156]);
  // The last half-step of speed takes a Driving group to settle before the beep.
  car.tick(11);
  assert.equal(car.shown(), "BeepingSW 0");
});

test("an arrow-driven car ignores a hidden chest and keeps driving after a crash", () => {
  let hidden = true;
  const chest = {dataset: {drawRect: "600,180,700,260"}, style: {zIndex: "1"},
                 getAttribute: key => key === "display" && hidden ? "none" : null};
  const car = carBody({keys: new Set(["ArrowUp"]), chest});
  car.tick(5);
  assert.deepEqual(car.sounds, ["start"]);
  hidden = false;
  car.tick(2);
  assert.deepEqual(car.sounds, ["start", "crash", "crash"]);
  assert.deepEqual(car.state.at, [591, 159]);
  assert.equal(car.shown(), "DrivingSW 6");
});

test("the car backs off from a high chair moved into its path", () => {
  const car = carBody({draws: [2, 0]});
  car.scene.dataset = {chairRect: "100,213,265,488"};
  car.scene.babyzChairs = [{view: {style: {zIndex: "4"}, getAttribute: () => null}}];
  car.tick(6);
  assert.deepEqual(car.sounds, ["start"]);
  car.scene.dataset.chairRect = "600,213,765,488";
  car.tick();
  assert.deepEqual(car.sounds, ["start", "crash", "start"]);
  assert.deepEqual(car.state.at, [594, 156]);
  car.tick(11);
  assert.equal(car.shown(), "BeepingSW 0");
});

test("the second high chair only meets an arrow-driven car while visible", () => {
  const car = carBody({keys: new Set(["ArrowUp"])});
  let hidden = true;
  car.scene.dataset = {chairRect: "100,180,265,455", secondChairRect: "600,180,765,455"};
  car.scene.babyzChairs = [
    {view: {style: {zIndex: "4"}, getAttribute: () => null}},
    {view: {style: {zIndex: "6"}, getAttribute: key => key === "display" && hidden ? "none" : null}},
  ];
  car.tick(5);
  assert.deepEqual(car.sounds, ["start"]);
  hidden = false;
  car.tick(2);
  assert.deepEqual(car.sounds, ["start", "crash", "crash"]);
  assert.deepEqual(car.state.at, [591, 159]);
});

test("a chair shields its tray except where a toy extends past the chair's edge", () => {
  // The car's inset reaches x = 656 on update six. A loose toy behind the chair comes first.
  for (const [left, level, expected] of [[655, "4", 0], [656, "4", 1], [655, "6", 1], [655, null, 0]]) {
    let pushes = 0;
    const toy = {ownerSVGElement: {style: {zIndex: "5"}}};
    const others = [{toy, rect: [630, 213, 700, 260], size: 65, free: true, push: () => pushes++}];
    const car = carBody({draws: [2, 0], others});
    car.scene.dataset = {chairRect: [left, 213, left + 165, 488].join(",")};
    if (level) car.scene.babyzChairs = [{view: {style: {zIndex: level}, getAttribute: () => null}}];
    car.tick(6);
    assert.deepEqual(car.sounds, ["start", "crash", "start"]);
    assert.equal(pushes, expected);
  }
});

test("a car pushes a small toy only when it comes before the chest and baby in drawing order", () => {
  for (const [chestLevel, babyLevel, expected] of [["4", "6", 0], ["6", "4", 0], ["6", "7", 1]]) {
    let pushes = 0;
    const rect = [600, 213, 700, 260], toy = {ownerSVGElement: {style: {zIndex: "5"}}};
    const others = [{toy, rect, size: 40, free: true, push: () => pushes++}];
    const chest = {dataset: {drawRect: rect.join(",")}, style: {zIndex: chestLevel}, getAttribute: () => null};
    const baby = {rect, style: {zIndex: babyLevel}};
    const car = carBody({draws: [2, 0], others, chest, baby});
    car.tick(6);
    assert.deepEqual(car.sounds, ["start", "crash", "start"]);
    assert.equal(pushes, expected);
  }
});

test("a record in the cabinet layer stops a push from reaching the loose toy drawn over it", () => {
  const rect = [600, 213, 700, 260];
  const toy = {ownerSVGElement: {style: {zIndex: "1"}}};
  const record = {ownerSVGElement: {style: {zIndex: ""}}};
  const others = [{toy, rect, size: 60, free: true, push: () => assert.fail("pushed through a record")},
                  {toy: record, rect, size: 100}];
  const car = carBody({draws: [2, 0], others});
  car.tick(6);
  assert.deepEqual(car.sounds, ["start", "crash", "start"]);
});

test("a car bumps a visiting baby and pushes a toy only if the toy comes first", () => {
  const rect = [600, 213, 700, 260], baby = {rect: [10, 20, 70, 90], style: {zIndex: "1"}};
  const guest = {rect, style: {zIndex: "4"}};
  for (const level of [null, "3", "5"]) {
    const toy = {ownerSVGElement: {style: {zIndex: level}}};
    let pushed = false;
    const others = level ? [{toy, rect, size: 40, free: true, push: () => { pushed = true; }}] : [];
    const car = carBody({draws: [2, 0], others, baby, guest});
    car.tick(6);
    assert.deepEqual(car.sounds, ["start", "crash", "start"]);
    assert.equal(pushed, level === "3");
  }
});

test("the hand stops the car, its engine runs down, and a release shows the dropped frame and beeps next", () => {
  const car = carBody({draws: [2, 0]});
  car.tick(3);
  car.state.driver.grab();
  car.state.held = true;
  car.state.current = car.groups.GrabbedSW[0];
  car.tick(15);
  assert.deepEqual(car.sounds, ["start"]);
  car.tick();
  assert.deepEqual(car.sounds, ["start", "stop"]);
  assert.equal(car.shown(), "GrabbedSW 0");
  car.state.held = false;
  car.state.driver.drop();
  car.tick();
  assert.equal(car.shown(), "DroppedSW 0");
  car.tick();
  assert.equal(car.shown(), "RestingSW 0");
  car.tick(4);
  assert.deepEqual(car.sounds, ["start", "stop", "beep7"]);
});

test("the loud beep sends event 9 about the same car as its turn", () => {
  const keys = new Set(["ArrowLeft"]), car = carBody({keys, beep: 11});
  car.tick();
  keys.clear();
  car.state.driver.grab();
  car.state.driver.drop();
  car.tick(5);
  assert.deepEqual(car.events.map(event => event.detail.event), [19]);
  car.tick();
  assert.equal(car.sounds.at(-1), "beep11");
  assert.deepEqual(car.events.map(event => event.detail.event), [19, 9]);
  assert.equal(car.events[1].detail.sprite, car.events[0].detail.sprite);
});

test("a car in a hidden room keeps still", () => {
  const car = carBody();
  car.state.hidden = true;
  car.tick(5);
  assert.equal(car.shown(), "RestingSW 0");
  car.state.hidden = false;
  car.tick();
  assert.equal(car.shown(), "DrivingSW 0");
});

// A Playroom page with a closet's car, whose record a reload reads, bound by the movable toy module and then driven.
const carKey = "babyz:Playroom:toy:playroom-toy-car-closet-1";
function loadedCar(floors = Array(16).fill(100), records = new Map(), controls = null) {
  const listeners = {}, pointers = {};
  const on = registry => (type, fn) => { (registry[type] ??= []).push(fn); };
  const send = registry => event => {
    for (const fn of registry[event.type] ?? []) fn(event);
    return true;
  };
  const doc = {addEventListener: on(listeners), dispatchEvent: send(listeners)};
  if (controls) {
    doc.defaultView = controls.view;
    doc.querySelector = selector => selector === ".house-room:not([hidden]) .room-viewport" ? controls.viewport : null;
  }
  function room(name, heights) {
    const handlers = {}, sounds = [];
    const surface = {dataset: {floorCell: "64", roomFloors: heights.join(","),
                               roomMaterials: Array(12).fill("d".repeat(16)).join(",")}};
    return {
      dataset: {room: name}, sounds, addEventListener: on(handlers), querySelectorAll: () => [],
      removeEventListener(type, fn) { handlers[type] = handlers[type].filter(listener => listener !== fn); },
      append(view) { view.parentElement = this; },
      querySelector(selector) { return selector === "[data-room-floors]" ? surface : null; },
      dispatchEvent(event) {
        if (event.type.startsWith("babyz-toy-car-")) sounds.push(event.type);
        return send(handlers)(event);
      },
    };
  }
  const scene = room("Playroom", floors), family = room("Family Room", Array(16).fill(240));
  family.querySelector("[data-room-floors]").dataset.roomLedges = "290,170,390,176";
  const element = attributes => ({attributes, getAttribute: key => attributes[key] ?? null,
                                  setAttribute: (key, value) => { attributes[key] = String(value); },
                                  removeAttribute: key => { delete attributes[key]; }});
  // Each heading's frames 80 pixels square, but the NE ones 76 pixels square 2 pixels in.
  const frames = Object.entries(carGroups()).flatMap(([group, list]) => list.map(({name}, index) => {
    const [x, size] = group.endsWith("NE") ? [2, 76] : [0, 80];
    return {name, ...element({"data-toy-frame": group, x: String(x), y: String(x), width: String(size),
                               height: String(size), ...(group === "RestingSW" && !index ? {} : {display: "none"})})};
  }));
  const car = {
    ...element({transform: "translate(450 300)"}), id: "playroom-toy-car-closet-1",
    dataset: {toyKind: "toy-car", room: "Playroom"}, ownerDocument: doc, closest: () => car.ownerSVGElement.parentElement,
    addEventListener: on(pointers), setPointerCapture() {},
    dispatchEvent(event) {
      send(pointers)(event);
      if (event.bubbles) {
        car.ownerSVGElement.parentElement.dispatchEvent(event);
        doc.dispatchEvent(event);
      }
      return !event.defaultPrevented;
    },
    querySelectorAll(selector) {
      const [, group] = /^\[data-toy-frame="(.*)"\]$/.exec(selector);
      return frames.filter(({attributes}) => attributes["data-toy-frame"] === group);
    },
  };
  car.ownerSVGElement = {...element({}), viewBox: {baseVal: {width: 1024, height: 768}},
                         getScreenCTM: () => ({inverse() {}}), createSVGPoint: () => ({matrixTransform() { return this; }})};
  scene.append(car.ownerSVGElement);
  const chest = {dataset: {ready: ""}}, away = element({width: "40", height: "37"});
  doc.getElementById = id => id === "babyz-chest" ? chest : id === "chest-picture-toy-car" ? {firstElementChild: away} :
    id === "house-car-controls" ? controls : null;
  doc.querySelectorAll = selector => selector === "section.house-room" ? [scene, family].map(room => ({
    dataset: room.dataset, querySelector: () => room,
  })) : [];
  doc.addEventListener("babyz-chest-drop", ({detail}) => {
    if (detail.point[1] < 500) return;
    assert.equal(detail.frame, away);
    detail.slot = 2;
  });
  doc.addEventListener("babyz-chest-restore", ({detail}) => {
    assert.equal(detail.frame, away);
    detail.accepted = true;
  });
  // Earlier saves keep the beep, size and motion. Zero draws add mass 35 and adjective 33 at 75.
  if (!records.has(carKey)) records.set(carKey, JSON.stringify({
    rect: [302, 202, 378, 278], friction: 31, elasticity: 30, size: 40, heading: 3, beep: 4,
  }));
  const timers = new Set();
  let pagehide = null;
  const clock = {
    Math: {random: () => 0},
    localStorage: {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)},
    addEventListener(type, fn) { if (type === "pagehide") pagehide = fn; },
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  bindNurseryToy(car, clock);
  // The driver's module runs after the toy module, which binds the car again when asked.
  bindToyCars(doc);
  const shown = () => frames.filter(({attributes}) => !("display" in attributes)).map(({name}) => name);
  assert.deepEqual(shown(), ["RestingNE 0"]);
  const {rect} = JSON.parse(records.get(carKey));
  assert.equal(car.getAttribute("transform"), `translate(${rect[0] - 2} ${rect[1] - 2})`);
  assert.equal(car.dataset.toySize, "40");
  const update = () => {
    for (const fn of [...timers]) {
      timers.delete(fn);
      fn();
    }
  };
  const release = (y, dx = 0) => {
    // Hold point (128, 90). Release the frame at x = 300 with the given horizontal speed.
    const hand = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1, clientY: 90 + y};
    send(pointers)({...hand, type: "pointerdown", clientX: 428 - dx});
    send(pointers)({...hand, type: "pointerup", clientX: 428});
  };
  function take(target) {
    const pointer = {pointerId: 2, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 31,
                     clientX: 428, clientY: 290};
    const detail = {pointer, scene: target};
    car.dispatchEvent(new CustomEvent("babyz-chest-take", {detail}));
    assert.equal(detail.taken, true);
    assert.equal(car.ownerSVGElement.parentElement, target);
    send(pointers)({...pointer, type: "pointerup"});
  }
  return {car, scene, family, doc, update, shown, events: scene.sounds, pagehide, records, release, take};
}

function touchCar() {
  const view = new EventTarget(), media = Object.assign(new EventTarget(), {matches: true});
  view.visualViewport = new EventTarget();
  view.matchMedia = query => {
    assert.equal(query, "(any-pointer: coarse)");
    return media;
  };
  const buttons = ["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"].map(carKey => Object.assign(new EventTarget(), {
    dataset: {carKey}, captured: null,
    setPointerCapture(id) { this.captured = id; },
    hasPointerCapture(id) { return this.captured === id; },
    releasePointerCapture() { this.captured = null; },
    setAttribute(key, value) { this[key] = value; },
    send(type, pointerId = 1) {
      this.dispatchEvent(Object.assign(new Event(type, {cancelable: true}),
        {pointerType: "touch", pointerId, isPrimary: true, button: 0}));
    },
  }));
  const viewport = {after(node) { this.nextElementSibling = node; }};
  const controls = {hidden: true, view, viewport, querySelectorAll: selector => selector === "[data-car-key]" ? buttons : []};
  const game = loadedCar(undefined, new Map(), controls);
  game.release(200);
  game.update();
  assert.equal(controls.hidden, false);
  assert.equal(viewport.nextElementSibling, controls);
  return {...game, controls, media, view, buttons};
}

test("holding each touch arrow drives the same frames and positions as its keyboard arrow", () => {
  for (let index = 0; index < 4; index++) {
    const phone = touchCar(), button = phone.buttons[index], keyboard = loadedCar();
    keyboard.release(200);
    keyboard.update();
    const key = button.dataset.carKey;
    button.send("pointerdown");
    keyboard.doc.dispatchEvent({type: "keydown", key, preventDefault() {}});
    for (let tick = 0; tick < 55; tick++) {
      if (tick === 30) {
        button.send("pointerup");
        keyboard.doc.dispatchEvent({type: "keyup", key});
      }
      phone.update();
      keyboard.update();
      assert.deepEqual(phone.shown(), keyboard.shown(), key);
      assert.equal(phone.car.getAttribute("transform"), keyboard.car.getAttribute("transform"), key);
    }
  }
});

test("a touch release leaves a physical arrow held until keyup", () => {
  const {doc, buttons, update, car} = touchCar();
  const reverse = buttons[2];
  doc.dispatchEvent({type: "keydown", key: "ArrowDown", preventDefault() {}});
  reverse.send("pointerdown");
  reverse.send("pointerup");
  for (let i = 0; i < 4; i++) update();
  assert.equal(car.getAttribute("transform"), "translate(299 201)");
});

test("touch steering releases on cancellation, losing the room or putting the car away", () => {
  const {doc, view, buttons, controls, media, update, release, take, family} = touchCar();
  const arrow = buttons[0];
  for (const stop of [
    () => arrow.send("pointerup"), () => arrow.send("pointercancel"), () => arrow.send("lostpointercapture"),
    () => release(200), () => view.dispatchEvent(new Event("resize")),
    () => view.visualViewport.dispatchEvent(new Event("resize")),
    () => doc.dispatchEvent({type: "focusin", target: {closest: () => true}}),
    () => view.dispatchEvent(new Event("blur")), () => view.dispatchEvent(new Event("pagehide")),
    () => doc.dispatchEvent({type: "visibilitychange"}), () => doc.dispatchEvent({type: "babyz-house-visit"}),
    () => doc.dispatchEvent({type: "babyz-room-enter"}), () => { release(500); update(); },
  ]) {
    arrow.send("pointerdown");
    arrow.send("pointerup", 2);
    assert.equal(arrow.captured, 1);
    assert.equal(arrow["aria-pressed"], "true");
    stop();
    assert.equal(arrow.captured, null);
    assert.equal(arrow["aria-pressed"], "false");
  }
  assert.equal(controls.hidden, true);
  take(family);
  update();
  assert.equal(controls.hidden, false);
  arrow.send("pointerdown");
  media.matches = false;
  media.dispatchEvent(new Event("change"));
  assert.equal(controls.hidden, true);
  assert.equal(arrow.captured, null);
});

test("a car stays quiet in the chest and drives against its new room's horizon after a touch transfer", () => {
  const first = loadedCar();
  first.release(500);
  const saved = () => JSON.parse(first.records.get(carKey));
  assert.equal(saved().chest, 2);
  assert.equal(first.car.ownerSVGElement.getAttribute("display"), "none");
  const next = loadedCar(undefined, first.records);
  assert.equal(next.car.dataset.chestSlot, "2");
  const key = Object.assign(new Event("keydown", {cancelable: true}), {key: "ArrowUp"});
  next.doc.dispatchEvent(key);
  assert.equal(key.defaultPrevented, false);
  next.update();
  next.update();
  assert.deepEqual(next.shown(), ["RestingNE 0"]);
  assert.deepEqual(next.events, []);
  next.doc.dispatchEvent({type: "keyup", key: "ArrowUp"});

  const bumps = [], turns = [];
  next.scene.addEventListener("babyz-toy-bump", () => bumps.push("Playroom"));
  next.family.addEventListener("babyz-toy-bump", () => bumps.push("Family Room"));
  next.family.addEventListener("babyz-event-to-all", ({detail}) => {
    if (detail.event === 19) turns.push(detail.sprite);
  });
  next.take(next.family);
  assert.equal(next.car.dataset.chestSlot, undefined);
  assert.equal(saved().destination, "Family Room");
  assert.equal(saved().chest, undefined);
  next.update();
  assert.deepEqual(next.shown(), ["DroppedNE 0"]);
  // After the beep, the NE car heads up and right. Its centre cannot rise above the new floor at 240.
  for (let i = 0; i < 10; i++) next.update();
  assert.deepEqual(bumps, ["Family Room", "Family Room"]);
  assert.equal(next.car.getAttribute("transform"), "translate(301 200)");
  assert.deepEqual(next.events, ["babyz-toy-car-pickup", "babyz-toy-car-drop", "babyz-toy-car-beep4",
                                 "babyz-toy-car-start", "babyz-toy-car-crash"]);
  assert.deepEqual(next.family.sounds, []);
  assert.equal(turns[0].toy, next.car);
  next.pagehide();
  assert.deepEqual(saved(), {rect: [303, 202, 379, 278], friction: 31, elasticity: 30, size: 40,
                             heading: 3, beep: 4, adjectives: [35, 75], destination: "Family Room"});
});

test("a rolling car keeps its physics direction for stacks until it is put down again in another room", () => {
  const {scene, family, release, take, update} = loadedCar();
  const contacts = [];
  for (const room of [scene, family]) {
    room.babyzHasBlockStructure = true;
    room.addEventListener("babyz-block-bump", ({detail}) => contacts.push([room.dataset.room, detail]));
  }
  release(200, -40);
  for (let i = 0; i < 20; i++) update();
  // The roll has stopped and the car is driving NE. The incoming angle still points left.
  assert.equal(contacts.length, 20);
  for (const [room, {vx, vy, rolling}] of contacts) {
    assert.equal(room, "Playroom");
    assert.ok(rolling && vx === -10 && Math.abs(vy) < 1e-8);
  }
  release(500);
  update();
  assert.equal(contacts.length, 20);
  take(family);
  update();
  assert.equal(contacts.length, 21);
  const [room, {vx, vy}] = contacts.at(-1);
  assert.deepEqual([room, vx, vy], ["Family Room", 10, 0]);
});

test("a smaller chest spills a car using the destination room's smooth horizon", () => {
  const first = loadedCar();
  first.release(500);
  assert.equal(JSON.parse(first.records.get(carKey)).chest, 2);
  // The car spills at the left edge with its bottom at 384. The floor under both occupied
  // columns is 454. The other fourteen columns put the smooth horizon at 384 or 383.
  for (const [other, remaining] of [[374, "64"], [373, undefined]]) {
    const {car, family, records, update, pagehide} = loadedCar(undefined, new Map(first.records));
    family.querySelector("[data-room-floors]").dataset.roomFloors = Array(16).fill(other).fill(454, 0, 2).join(",");
    car.dispatchEvent(new CustomEvent("babyz-chest-transfer", {detail: {scene: family, slot: null}}));
    assert.equal(car.ownerSVGElement.parentElement, family);
    assert.equal(car.dataset.chestSlot, undefined);
    assert.equal(JSON.parse(records.get(carKey)).rect[3], 384);
    update();
    // When the car falls, the first step of gravity takes six pixels off the 70-pixel gap.
    assert.equal(car.dataset.fall, remaining);
    pagehide();
    const saved = JSON.parse(records.get(carKey));
    assert.equal(saved.destination, "Family Room");
    assert.equal(saved.chest, undefined);
    if (remaining) assert.ok(saved.rect[3] >= 454);
    else assert.equal(saved.rect[3], 384);
  }
});

test("a car reloaded in the Family Room can travel back to the Playroom and drive under the arrow keys", () => {
  const first = loadedCar();
  first.release(500);
  first.take(first.family);
  const next = loadedCar(undefined, first.records);
  assert.equal(next.car.ownerSVGElement.parentElement, next.family);
  next.release(500);
  assert.equal(next.car.dataset.chestSlot, "2");
  next.take(next.scene);
  const key = Object.assign(new Event("keydown", {cancelable: true}), {key: "ArrowUp"});
  next.doc.dispatchEvent(key);
  assert.equal(key.defaultPrevented, true);
  // The two drop frames precede the arrow goal, which now drives past the other room's horizon.
  for (let i = 0; i < 5; i++) next.update();
  assert.equal(next.car.getAttribute("transform"), "translate(301 199)");
  next.pagehide();
  assert.deepEqual([...first.records.keys()], [carKey]);
  assert.deepEqual(JSON.parse(first.records.get(carKey)), {
    rect: [303, 201, 379, 277], friction: 31, elasticity: 30, size: 40, heading: 3, beep: 4, adjectives: [35, 75],
  });
});

test("a car reloaded after a chest transfer ignores a ledge on release and during a fall", () => {
  const first = loadedCar();
  first.release(500);
  first.take(first.family);
  // At y = 92 the NE frame's bottom meets the ledge at 170. At 62 it starts outside the
  // 27-pixel landing band and crosses the ledge on the third update. Gravity moves it 6, 12 and
  // 18 pixels in those updates, so both releases leave 64 pixels to the floor at 240.
  for (const [y, ticks] of [[92, 1], [62, 3]]) {
    const next = loadedCar(undefined, new Map(first.records));
    assert.equal(next.car.ownerSVGElement.parentElement, next.family);
    next.release(y);
    for (let i = 0; i < ticks; i++) next.update();
    assert.equal(next.car.dataset.fall, "64");
    next.update();  // A ledge contact would sound at the start of this update.
    assert.deepEqual(next.events, ["babyz-toy-car-pickup", "babyz-toy-car-drop"]);
    next.pagehide();
    assert.ok(JSON.parse(next.records.get(carKey)).rect[3] >= 240);
  }
});

test("a still car falls through the smooth horizon boundary and the floor contact sounds", () => {
  // At x = 300 the local floor is 240, the room's mean is 170 and the NE frame ends at y + 78.
  const floors = Array(16).fill(160).fill(240, 4, 6);
  const {car, release, update, shown, events, pagehide, records} = loadedCar(floors);
  release(92);
  car.ownerSVGElement.setAttribute("display", "none");
  update();
  assert.equal(car.getAttribute("transform"), "translate(300 92)");
  car.ownerSVGElement.removeAttribute("display");
  update();
  assert.deepEqual(shown(), ["DroppedNE 0"]);
  // Gravity advances the logical y by 6, leaving 64 to the floor. Depth 1 adds 2 pixels on screen.
  assert.equal(car.dataset.fall, "64");
  assert.equal(car.getAttribute("transform"), "translate(300 100)");
  pagehide();
  assert.ok(events.includes("babyz-toy-car-crash"));
  assert.ok(JSON.parse(records.get("babyz:Playroom:toy:playroom-toy-car-closet-1")).rect[3] >= 240);

  const below = loadedCar(floors);
  below.release(93);
  below.update();
  assert.equal(below.car.getAttribute("transform"), "translate(300 93)");
});

test("throwing the car along the floor moves it before its own drive starts", () => {
  const {car, release, update, shown, events} = loadedCar();
  release(200, 40);
  update();
  assert.deepEqual(shown(), ["DroppedNE 0"]);
  assert.equal(car.getAttribute("transform"), "translate(340 200)");
  assert.deepEqual(events, ["babyz-toy-car-pickup"]);
  update();
  assert.equal(car.getAttribute("transform"), "translate(367 200)");
});

test("a thrown car stays airborne above the floor horizon even when driving begins before landing", () => {
  const {car, doc, update, events} = loadedCar(Array(16).fill(320));
  doc.dispatchEvent(Object.assign(new Event("keydown", {cancelable: true}), {key: "ArrowUp"}));
  car.dispatchEvent({type: "pointerdown", pointerId: 1, isPrimary: true, pointerType: "touch", button: 0,
                     timeStamp: 29, clientX: 428, clientY: 230});
  car.dispatchEvent({type: "pointermove", pointerId: 1, isPrimary: true, pointerType: "touch", button: 0,
                     timeStamp: 31, clientX: 428, clientY: 110});
  car.dispatchEvent({type: "pointerup", pointerId: 1, isPrimary: true, pointerType: "touch", button: 0,
                     timeStamp: 32, clientX: 428, clientY: 110});
  let minY = Infinity;
  for (let tick = 0; tick < 6; tick++) {
    update();
    const [, y] = /^translate\((\S+) (\S+)\)$/.exec(car.getAttribute("transform")).slice(1).map(Number);
    minY = Math.min(minY, y);
    assert.notEqual(car.dataset.fall, undefined);
  }
  assert.ok(minY < 0, `expected airborne car to rise above y = 0, got minY = ${minY}`);
  assert.equal(events.includes("babyz-toy-car-crash"), false);
  for (let tick = 0; tick < 40 && car.dataset.fall !== undefined; tick++) update();
  assert.equal(car.dataset.fall, undefined);
  const [, landedY] = /^translate\((\S+) (\S+)\)$/.exec(car.getAttribute("transform")).slice(1).map(Number);
  assert.ok(landedY + 78 >= 320);
});

test("a reload keeps the car's heading, beep, size and physics and a push alone cannot start a fall", () => {
  const {car, scene, update, shown, events, pagehide, records} = loadedCar();
  // Two updates: list 0, [1, 4, 1, 4, 1, 4], shows its Driving group, and the speed of 0.5 moves nothing yet.
  update();
  update();
  assert.deepEqual(shown(), ["DrivingNE 1"]);
  assert.deepEqual(events, ["babyz-toy-car-start"]);
  // A bump plays the drop sound, but without a release it leaves the car's physics flag clear.
  // The third update's driving speed of 1 takes it a pixel up and right.
  const hits = [];
  scene.dispatchEvent({type: "babyz-toy-bump", detail: {toy: {}, rect: [0, 0, 1024, 768], hits}});
  assert.equal(hits.length, 1);
  assert.equal(hits[0].size, 40);
  hits[0].push(40, 0);
  assert.deepEqual(events, ["babyz-toy-car-start", "babyz-toy-car-drop"]);
  update();
  assert.equal(car.getAttribute("transform"), "translate(301 199)");
  pagehide();
  assert.deepEqual(JSON.parse(records.get("babyz:Playroom:toy:playroom-toy-car-closet-1")),
                   {rect: [303, 201, 379, 277], friction: 31, elasticity: 30, size: 40, heading: 3, beep: 4,
                    adjectives: [35, 75]});
});
