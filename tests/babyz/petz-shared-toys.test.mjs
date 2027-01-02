import assert from "node:assert/strict";
import test from "node:test";
import {flyButterflies} from "../../web/babyz/butterflies.mjs";
import {bindNurseryToy, petzBeachQuarter} from "../../web/babyz/intercom.mjs";

const HAND = {pointerId: 1, isPrimary: true, pointerType: "touch", button: 0, timeStamp: 1};

function createTestClock(random = () => 0) {
  const timers = new Set();
  const clock = {
    Math: {random},
    localStorage: {getItem: () => null, setItem() {}, removeItem() {}},
    addEventListener() {},
    setTimeout(fn) {
      timers.add(fn);
      return fn;
    },
    clearTimeout(fn) {
      timers.delete(fn);
    },
  };
  const advance = (steps = 1) => {
    for (let i = 0; i < steps; i++) {
      for (const fn of [...timers]) {
        timers.delete(fn);
        fn();
      }
    }
  };
  return {clock, advance};
}

function makeScene(room = "Back Yard") {
  const toys = [];
  const events = [];
  const sceneListeners = {};
  const docListeners = {};
  const surface = {
    dataset: {
      floorCell: "64",
      roomFloors: "200,200,200,200",
      roomMaterials: "1111,1111,1111,1111",
    },
  };
  const doc = {
    addEventListener(type, fn) {
      (docListeners[type] ??= []).push(fn);
    },
    dispatchEvent(ev) {
      for (const fn of docListeners[ev.type] ?? []) fn(ev);
    },
    getElementById: id => toys.find(t => t.id === id) ?? null,
  };
  const scene = {
    dataset: {room, seedGround: "0,100,256,240"},
    closest: () => null,
    addEventListener(type, fn) {
      (sceneListeners[type] ??= []).push(fn);
    },
    removeEventListener(type, fn) {
      const list = sceneListeners[type];
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    dispatchEvent(ev) {
      events.push(ev.type);
      for (const fn of sceneListeners[ev.type] ?? []) fn(ev);
    },
    querySelector(sel) {
      if (sel === "[data-room-floors]") return surface;
      if (sel.includes('data-toy-kind="watering-can"')) return {};
      return null;
    },
    querySelectorAll: () => [],
  };

  const el = attrs => ({
    attributes: attrs,
    dataset: {},
    getAttribute: k => attrs[k] ?? null,
    setAttribute(k, v) {
      attrs[k] = String(v);
    },
    removeAttribute(k) {
      delete attrs[k];
    },
  });

  function createToy(id, dataset, groupSpecs, transform = "translate(40 120)") {
    const listeners = {};
    const frames = [];
    let first = true;
    for (const [group, count] of groupSpecs) {
      for (let i = 0; i < count; i++) {
        const frame = {
          label: `${group}:${i}`,
          ...el({
            "data-toy-frame": group,
            x: "100",
            y: "60",
            width: "40",
            height: "40",
            ...(first ? {} : {display: "none"}),
          }),
        };
        frame.dataset.toyFrame = group;
        first = false;
        frames.push(frame);
      }
    }
    const toy = {
      ...el({transform}),
      id,
      dataset: {room, ...dataset},
      frames,
      listeners,
      ownerDocument: doc,
      closest: () => scene,
      setPointerCapture() {},
      hasPointerCapture: () => false,
      releasePointerCapture() {},
      addEventListener(type, fn) {
        listeners[type] = fn;
      },
      dispatchEvent(ev) {
        events.push(ev.type);
        listeners[ev.type]?.(ev);
        scene.dispatchEvent(ev);
      },
      querySelector: () => null,
      querySelectorAll(sel) {
        const [, key, val] = /^\[([\w-]+)(?:="(.*)")?\]$/.exec(sel) ?? [];
        if (key) {
          return frames.filter(f => key in f.attributes && (val === undefined || f.attributes[key] === val));
        }
        return frames.filter(f => !("display" in f.attributes));
      },
    };
    toy.ownerSVGElement = {
      ...el({}),
      style: {zIndex: "10"},
      viewBox: {baseVal: {width: 256, height: 240}},
      getScreenCTM: () => ({inverse: () => ({})}),
      createSVGPoint: () => ({
        x: 0,
        y: 0,
        matrixTransform() {
          return this;
        },
      }),
      querySelector: () => toy,
    };
    toys.push(toy);
    return toy;
  }

  const shown = toy => toy.frames.filter(f => !("display" in f.attributes)).map(f => f.label);
  return {doc, scene, events, createToy, shown};
}

test("petzBeachQuarter maps headings across all four quarters 0..3 instead of clamping to 3", () => {
  assert.equal(petzBeachQuarter(-10, -1), 0);
  assert.equal(petzBeachQuarter(1, -10), 1);
  assert.equal(petzBeachQuarter(10, 1), 2);
  assert.equal(petzBeachQuarter(-1, 10), 3);
});

test("Petz Flowers regrow from stage C through B to A, respond to Watering Can rush and call outdoor butterflies", () => {
  const {clock, advance} = createTestClock(() => 0);
  const env = makeScene("Back Yard");
  const groups = [
    ["RestingC", 1],
    ...["A", "B", "C", "D", "E", "F"].flatMap(s => [
      [`Grabbed${s}`, 2],
      [`Dropped${s}`, 1],
      ...(s === "C" ? [] : [[`Resting${s}`, 1]]),
      [`Used${s}`, 2],
    ]),
    ["GrowB", 2],
    ["GrowA", 2],
  ];
  const flowers = env.createToy("back-yard-flowers", {toyKind: "flowers", petzFlowers: "true"}, groups);
  bindNurseryToy(flowers, clock);
  assert.deepEqual(env.shown(flowers), ["RestingC:0"]);

  // Outdoor butterfly listener caps flower-called butterflies at 5 and aims them at the calling flower perch.
  let butterflyCount = 0;
  const butterflies = flyButterflies({
    scene: env.scene,
    width: 256,
    height: 240,
    windows: [],
    toyClass: 1,
    draw: () => 0,
    hidden: () => false,
    event() {},
    startled: () => false,
    perches: () => [],
    perchFor: () => () => [160, 170],
    butterfly: () => {
      butterflyCount++;
      const frame = {rect: [0, 0, 10, 10]};
      return {
        groups: [[frame], [frame]],
        resting: [[frame], [frame]],
        foreground() {},
        remove() {},
        draw() {},
      };
    },
  }, clock);
  assert.equal(butterflies.length, 0);

  // Pouring the Watering Can over the stage-2 flower bowl rushes its regrowth timer to 160 updates.
  env.scene.dispatchEvent(new CustomEvent("babyz-toy-pour", {
    detail: {toy: {id: "can"}, rect: [130, 170, 190, 230], under: []},
  }));
  advance(165);
  assert.deepEqual(env.shown(flowers), ["RestingB:0"]);

  // Once bloomed past stage 2 in the Back Yard, the butterfly timer dispatches babyz-call-butterfly.
  advance(75);
  assert.ok(env.events.includes("babyz-call-butterfly"));
  assert.equal(butterflies.length, 1);
  assert.equal(butterflyCount, 1);
  assert.deepEqual(butterflies[0].perch(), [160, 170]);

  // Second rushed regrowth reaches full bloom (RestingA).
  advance(165);
  assert.deepEqual(env.shown(flowers), ["RestingA:0"]);
});

test("Petz Seed resolves PlantedAF/PlantedAE and rushes growth when watered", () => {
  const {clock, advance} = createTestClock(() => 0);
  const env = makeScene("Back Yard");
  const groups = [
    ["RestingA", 1], ["GrabbedA", 1], ["DroppedA", 1],
    ["RestingB", 1], ["GrabbedB", 1], ["DroppedB", 1],
    ...["A", "B", "C"].flatMap(v => ["A", "B", "C", "D", "E", "F"].map(s => [`Used${v}${s}`, 1])),
    ["BloomAA", 1], ["BloomBA", 1], ["BloomCA", 1],
    ...["A", "B", "C"].flatMap(v => ["A", "B", "C", "D", "E", "F"].map(s => [`Planted${v}${s}`, 1])),
  ];
  const seed = env.createToy("back-yard-tulip-seed-closet-1", {toyKind: "tulip-seed", petzSeed: "true"}, groups);
  bindNurseryToy(seed, clock);

  // Constructor wait is 0x70 = 112 updates; at 0 it sprouts at stage 5 (UsedAF).
  advance(113);
  assert.deepEqual(env.shown(seed), ["UsedAF:0"]);

  // Watering rushes wait from 896 down to 320 updates and plays a touch sway settling on PlantedAF.
  const under = [];
  env.scene.dispatchEvent(new CustomEvent("babyz-toy-pour", {
    detail: {toy: {id: "can"}, rect: [130, 170, 190, 230], under},
  }));
  assert.equal(under.length, 1);
  advance(2);
  assert.deepEqual(env.shown(seed), ["PlantedAF:0"]);
  advance(320);
  assert.deepEqual(env.shown(seed), ["UsedAE:0"]);
});

test("Petz Propeller Plane launches on fast throws, reverses across screen edges and lands when speed drops below 20", () => {
  const {clock, advance} = createTestClock(() => 0);
  const env = makeScene("Playroom");
  const baseGroups = ["Resting", "Grabbed", "Dropped", "Fly", "BankUp", "BankDown", "UTurn", "BarrelRoll", "Loop", "Land"];
  const groups = [
    ...baseGroups.map(g => [`${g}A`, g === "Fly" || g === "Land" ? 2 : 1]),
    ...baseGroups.map(g => [`${g}R`, g === "Fly" || g === "Land" ? 2 : 1]),
    ["UsedA", 2],
  ];
  const plane = env.createToy("playroom-plane", {toyKind: "plane", petzPlane: "true"}, groups, "translate(20 60)");
  bindNurseryToy(plane, clock);
  assert.deepEqual(env.shown(plane), ["RestingA:0"]);

  // Grab and flick strongly to the right (+40 px in one 30 ms tick >= 30 threshold -> launch speed 22).
  plane.listeners.pointerdown({...HAND, timeStamp: 10, clientX: 120, clientY: 120});
  plane.listeners.pointermove({...HAND, timeStamp: 20, clientX: 120, clientY: 120});
  plane.listeners.pointerup({...HAND, timeStamp: 50, clientX: 160, clientY: 120});

  assert.ok(env.events.includes("babyz-plane-fly"));
  assert.deepEqual(env.shown(plane), ["FlyR:0"]);

  // Advance through the pass until speed decays by 4 (22 -> 18 < 20) and lands with LandR -> RestingR.
  advance(6);
  assert.ok(env.events.includes("babyz-plane-land"));
  assert.deepEqual(env.shown(plane), ["RestingR:0"]);
});
