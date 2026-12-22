// Kitchen faucets, water and sounds on a prepared page (babyz/kitchen.md#sink-and-windows).
import assert from "node:assert/strict";
import test from "node:test";
import {bindKitchenSink} from "../../web/babyz/kitchen-sink.mjs";

const LEFT = "babyz:Kitchen:faucet:LFaucet", RIGHT = "babyz:Kitchen:faucet:RFaucet";

function kitchen({storage = new Map(), hidden = false, activated = true} = {}) {
  const node = () => ({
    attributes: {display: "none"},
    setAttribute(name, value) { this.attributes[name] = value; },
    getAttribute(name) { return this.attributes[name]; },
    removeAttribute(name) { delete this.attributes[name]; },
    addEventListener(name, listener) { this[name] = listener; },
    removeEventListener(name) { delete this[name]; },
  });
  const faucets = ["LFaucet", "RFaucet"].map(faucet => ({...node(), dataset: {faucet}, on: node()}));
  const water = Object.entries({Start: 1, State1: 6, Stop: 1, Dripping: 13, Fix: 1}).flatMap(([group, size]) =>
    Array.from({length: size}, (_, index) => ({...node(), group: "Water_" + group, label: group + index})));
  const section = {hidden};
  const scene = {closest: () => section, dataset: {}, querySelectorAll: () => faucets, querySelector: () => scene.held};
  const svg = {
    closest: () => scene,
    querySelector: selector => faucets.find(faucet => selector === `[data-faucet-on="${faucet.dataset.faucet}"]`).on,
    querySelectorAll: selector => water.filter(frame => selector === `[data-water-frame="${frame.group}"]`),
  };
  const doc = {...node(), getElementById: id => id === "kitchen-sink" ? svg : {textContent: '{"areaSound":true}'}};
  const timers = new Set(), sounds = [];
  let now = 0;
  const clock = {
    navigator: {userActivation: {hasBeenActive: activated}},
    setTimeout(fn, delay) {
      assert.equal(delay, 30);
      const timer = () => { now += delay; fn(); };
      timers.add(timer);
      return timer;
    },
    clearTimeout: timer => timers.delete(timer),
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(section) { section.changed = this.callback; }
    },
    localStorage: {getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)},
    playFoley(bank, action, index, group) {
      assert.equal(group, "area");
      assert.equal(bank.areaSound, true);
      const sound = {action, index, at: now, pause() { this.paused = true; }};
      sounds.push(sound);
      return sound;
    },
  };
  bindKitchenSink(doc, clock);
  const step = (count = 1) => {
    while (count--) {
      const [next] = timers;
      assert.ok(next);
      timers.delete(next);
      next();
    }
  };
  function frame() {
    const shown = water.filter(frame => !frame.attributes.display);
    assert.ok(shown.length <= 1);
    return shown[0]?.label;
  }
  const press = (side, event = {}) => faucets[side].pointerdown({isPrimary: true, button: 0, ...event});
  const travel = hidden => { section.hidden = hidden; section.changed(); };
  return {step, frame, press, travel, timers, scene, doc, storage, faucets, sounds, actions: () => sounds.map(s => s.action)};
}

test("the first faucet starts the flow and the last one off plays the shutdown, drop and splash", () => {
  const {frame, press, step, timers, faucets, storage, sounds, actions} = kitchen();
  assert.equal(frame(), undefined);
  press(0);
  assert.deepEqual([frame(), storage.get(LEFT), faucets[0].on.attributes.display], ["Start0", "1", undefined]);
  step(2);
  assert.equal(frame(), "State11");
  assert.deepEqual(actions(), ["on"]);
  step();
  assert.deepEqual(actions(), ["on", "flow"]);
  assert.equal(sounds[1].at - sounds[0].at, 90);
  assert.equal(sounds[1].loop, true);
  press(1);
  press(0);
  assert.deepEqual(actions(), ["on", "flow"]);
  assert.equal(faucets[0].on.attributes.display, "none");
  assert.deepEqual([storage.get(LEFT), storage.get(RIGHT)], ["0", "1"]);
  press(1);
  assert.equal(sounds[1].paused, true);
  assert.equal(frame(), "State13");
  step(3);
  assert.equal(frame(), "Stop0");
  step(9);
  assert.equal(frame(), "Dripping8");
  assert.deepEqual(actions(), ["on", "flow", "off"]);
  step();
  assert.deepEqual(actions(), ["on", "flow", "off", "drip"]);
  assert.equal(sounds[2].index, undefined);
  assert.equal(sounds[3].at - sounds[2].at, 390);
  assert.equal(sounds[3].index, undefined);
  step(4);
  assert.equal(frame(), "Fix0");
  assert.equal(timers.size, 0);
});

test("reopening the faucet cancels a pending drip and stopping early cancels the flow sound", () => {
  const {press, step, actions, frame} = kitchen();
  press(1);
  step();
  press(1);
  step(2);
  press(0);
  step(20);
  assert.deepEqual(actions(), ["on", "off", "on", "flow"]);
  assert.ok(frame().startsWith("State1"));
});

test("leaving stops the running sink and entering resumes it only if a saved faucet is on", () => {
  const {travel, timers, sounds, actions, frame, press, step} = kitchen({storage: new Map([[RIGHT, "1"]]), hidden: true});
  assert.deepEqual(actions(), []);
  travel(false);
  assert.deepEqual(actions(), ["flow"]);
  assert.equal(frame(), "State10");
  step(6);
  assert.equal(frame(), "State10");
  travel(true);
  assert.equal(sounds[0].paused, true);
  assert.equal(timers.size, 0);
  assert.equal(frame(), undefined);
  travel(false);
  press(1);
  travel(true);
  travel(false);
  assert.deepEqual(actions(), ["flow", "flow", "off"]);
  assert.equal(timers.size, 0);
});

test("a restored sink shows running water before its first gesture unlocks sound", () => {
  const {doc, frame, actions} = kitchen({storage: new Map([[LEFT, "1"]]), activated: false});
  assert.equal(frame(), "State10");
  assert.deepEqual(actions(), []);
  doc.keydown();
  assert.deepEqual(actions(), ["flow"]);
  assert.equal(doc.pointerdown, undefined);
});

test("malformed values and the right faucet in another room cannot start the sink", () => {
  const storage = new Map([[LEFT, "true"], [RIGHT, "01"], ["babyz:Attic:faucet:RFaucet", "1"]]);
  const {actions, frame, timers, faucets} = kitchen({storage});
  assert.deepEqual(faucets.map(button => button.getAttribute("aria-pressed")), ["false", "false"]);
  assert.deepEqual(actions(), []);
  assert.equal(frame(), undefined);
  assert.equal(timers.size, 0);
});

test("a free hand or keyboard turns one faucet once, even with storage blocked", () => {
  const {press, scene, actions, faucets} = kitchen({storage: null});
  press(0, {button: 2});
  press(1, {isPrimary: false});
  scene.dataset.heldToy = "held";
  press(0);
  delete scene.dataset.heldToy;
  scene.held = {};
  press(1);
  scene.held = null;
  assert.deepEqual(actions(), []);
  press(0);
  faucets[0].click({detail: 1});
  assert.deepEqual(actions(), ["on"]);
  assert.equal(faucets[0].getAttribute("aria-pressed"), "true");
  faucets[0].click({detail: 0});
  assert.deepEqual(actions(), ["on", "off"]);
});
