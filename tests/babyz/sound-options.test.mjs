import assert from "node:assert/strict";
import test from "node:test";
import {bindSoundOptions} from "../../web/babyz/sound-options.mjs";
import {BABYZ_SOUND_KEY} from "../../web/babyz/storage.mjs";

function panel(storage = null, form = null) {
  const doc = new EventTarget(), view = new EventTarget();
  const master = new EventTarget(), area = new EventTarget(), front = new EventTarget();
  const controls = {"house-options-form": form, "babyz-sounds": master, "babyz-area-sounds": area, "babyz-front-sounds": front};
  Object.assign(doc, {getElementById: id => controls[id], defaultView: view, hasFocus: () => true});
  bindSoundOptions(doc, storage);
  function play(group, start = true) {
    const audio = new EventTarget();
    doc.dispatchEvent(new CustomEvent("babyz-audio", {detail: {audio, group}}));
    if (start) audio.dispatchEvent(new Event("play"));
    return audio;
  }
  return {doc, view, master, area, front, play};
}

function toggle(control) {
  control.checked = !control.checked;
  control.dispatchEvent(new Event("change"));
}

test("sound options keep room effects separate from the baby's voice, toys and records", () => {
  const values = new Map(), storage = {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value)};
  const {master, area, front, play} = panel(storage);
  assert.deepEqual([master.checked, area.checked, front.checked], [true, true, false]);
  const hum = play("area"), voice = play("effect"), song = play("music");
  const muted = () => [hum.muted, voice.muted, song.muted];
  assert.deepEqual(muted(), [false, false, false]);
  toggle(area);
  assert.deepEqual(muted(), [true, false, false]);
  assert.equal(play("area").muted, true);
  toggle(master);
  assert.deepEqual(muted(), [true, true, true]);
  assert.ok(area.disabled && front.disabled);
  assert.deepEqual([...values.keys()], [BABYZ_SOUND_KEY]);
  const next = panel(storage);
  assert.ok(next.area.disabled && next.front.disabled);
  assert.equal(next.play("music").muted, true);
  toggle(next.master);
  assert.equal(next.area.disabled || next.front.disabled, false);
  assert.equal(next.play("area").muted, true);
  assert.equal(next.play("effect").muted, false);
  toggle(master);
  toggle(area);
  assert.deepEqual(muted(), [false, false, false]);
});

test("General Options saves at OK and cancelling a draft does not mute new or playing sounds", () => {
  const values = new Map();
  const form = new EventTarget();
  const {master, area, front, play} = panel({getItem: k => values.get(k), setItem: (k, v) => values.set(k, v)}, form);
  const track = play("music");
  const open = () => form.dispatchEvent(new Event("babyz-options-open"));
  open();
  toggle(area);
  toggle(master);
  assert.ok(area.disabled && front.disabled);
  assert.equal(values.size, 0);
  assert.equal(track.muted, false);
  assert.equal(play("area").muted, false);
  open();
  assert.deepEqual([master.checked, area.checked, front.checked], [true, true, false]);
  toggle(master);
  form.dispatchEvent(new Event("submit"));
  assert.equal(track.muted, true);
  assert.deepEqual(JSON.parse(values.get(BABYZ_SOUND_KEY)), {on: false, area: true, front: false});
  open();
  toggle(master);
  assert.equal(area.disabled || front.disabled, false);
  assert.equal(track.muted, true);
});

test("a front-only effect follows focus and tab visibility while a record continues playing", () => {
  const {view, doc, front, play} = panel();
  const song = play("music"), water = play("area");
  view.dispatchEvent(new Event("blur"));
  assert.equal(water.muted, false);
  toggle(front);
  assert.deepEqual([water.muted, song.muted, play("effect").muted], [true, false, true]);
  doc.hidden = true;
  view.dispatchEvent(new Event("focus"));
  assert.equal(water.muted, true);
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(water.muted, false);
});

test("unavailable storage leaves the switches usable and inactive clips leave the live set", () => {
  const fail = () => { throw new Error("storage unavailable"); };
  const {master, area, play} = panel({getItem: fail, setItem: fail});
  const stopped = ["ended", "error", "pause"].map(type => {
    const audio = play("effect");
    audio.dispatchEvent(new Event(type));
    return audio;
  });
  const delayed = play("area", false);
  toggle(master);
  assert.ok(stopped.every(audio => !audio.muted));
  assert.equal(delayed.muted, false);
  delayed.dispatchEvent(new Event("play"));
  assert.equal(delayed.muted, true);
  toggle(master);
  assert.equal(delayed.muted, false);
  toggle(area);
  assert.equal(delayed.muted, true);
});
