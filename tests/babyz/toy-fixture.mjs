import assert from "node:assert/strict";

// A 36-pixel ball in a 256 by 240 room over four 64-pixel floor columns, as in nursery-intercom.test.mjs. `sounds`
// keeps the types of the events it raises, and `events` those it sends to every character, [event, id, sprite].
export function ballScene() {
  const surface = {dataset: {floorCell: "64", roomFloors: "90,130,90,90", roomMaterials: "dddd,d55d,dddd,dddd"}};
  return {dataset: {}, querySelector: s => s === "[data-room-floors]" ? surface : null, querySelectorAll: () => []};
}

export function ballToy(id, dataset, sounds = [], events = []) {
  const scene = ballScene();
  const frame = {getAttribute: key => ({x: 0, y: 0, width: 36, height: 36})[key], setAttribute() {}, removeAttribute() {}};
  const listeners = {};
  return {
    id, dataset, listeners, ownerDocument: {addEventListener() {}}, closest: () => scene,
    ownerSVGElement: {viewBox: {baseVal: {width: 256, height: 240}}, getScreenCTM: () => ({inverse() {}}),
                      createSVGPoint: () => ({matrixTransform() { return this; }})},
    querySelectorAll: () => [frame],
    setPointerCapture() {},
    dispatchEvent(event) {
      if (event.type === "babyz-event-to-all") {
        events.push([event.detail.event, event.detail.toy.id, event.detail.sprite]);
      } else sounds.push(event.type);
    },
    setAttribute(key, value) { this[key] = value; }, getAttribute(key) { return this[key]; },
    addEventListener(type, fn) { this[type] = fn; listeners[type] = (listeners[type] ?? 0) + 1; },
  };
}

export function clockWith(storage, random) {
  const timers = new Set(), hides = [];
  const clock = {
    Math: {random}, localStorage: storage,
    addEventListener(type, fn) { if (type === "pagehide") hides.push(fn); },
    setTimeout(fn, ms) { assert.equal(ms, 30); timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const advance = () => {
    for (const fn of [...timers]) { timers.delete(fn); fn(); }
  };
  return {clock, advance, pending: () => timers.size, pagehide: () => hides.forEach(fn => fn())};
}

export function keptIn(records) {
  return {getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value)};
}
