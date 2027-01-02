import assert from "node:assert/strict";
import test from "node:test";
import {babyzVoiceGame} from "../../web/babyz/voice.mjs";
import {createBrowserVoiceMatcher} from "../../web/shared/browser-voice-matcher.js";
import {bindHousePlaymates, playmateScope} from "../../web/babyz/house-playmates.mjs";
import {createBabyState, playmatePoint, sendBabyEvent} from "../../web/babyz/entry-playback.mjs";
import {ADOPTION_PREFIX, GRANDMA_PREFIX, HOUSE_BABY_KEY, HOUSE_PLAYMATES_KEY, IMPORT_PREFIX, keepBaby}
  from "../../web/babyz/storage.mjs";
import {exportBabyzBackup, restoreBabyzBackup} from "../../web/babyz/backup.mjs";
import {readBabySaveParts} from "../../web/babyz/save-copy.mjs";
import {authoredBaby, memoryStorage, sha256} from "./kept-baby-fixture.mjs";

test("playmates sample the surface under their own lane, including the last column", () => {
  const pose = {dataset: {firstX: "295", floorCell: "160", roomFloors: "50,100,150,200"}};
  const word = (...values) => () => values.shift() << 2;
  assert.deepEqual(playmatePoint(pose, -150, word(0, 0)), [145, 90]);
  assert.deepEqual(playmatePoint(pose, -150, word(50, 40)), [195, 180]);
  assert.deepEqual(playmatePoint(pose, 150, word(50, 20)), [495, 260]);
});

function node() {
  return Object.assign(new EventTarget(), {dataset: {}, children: [],
    append(...children) { this.children.push(...children); }});
}

test("an actor hears the room only when present and never reuses another baby's live or care data", () => {
  const main = node(), shared = node(), pose = {getAttribute() {}, closest: () => hidden};
  let hidden = false;
  main.getElementById = () => shared;
  main.createElement = node;
  const first = playmateScope(main, pose, "first-"), second = playmateScope(main, pose, "second-");
  for (const id of ["baby-care", "baby-live", "babyz-storage", "baby-energy", "baby-scripts", "baby-eyes", "held-audio"]) {
    assert.notEqual(first.getElementById(id), second.getElementById(id));
    assert.notEqual(first.getElementById(id), shared);
  }
  const group = node();
  first.setFrameResolver(id => id === "entry-reference-0" ? group : null);
  assert.equal(first.getElementById("entry-reference-0"), group);
  assert.equal(first.getElementById("babyz-voice-words"), shared);
  assert.deepEqual(first.querySelectorAll("#room-entry-pose, use[data-house-baby]"), [pose]);
  let heard = 0;
  second.addEventListener("babyz-event-to-all", () => heard++);
  main.dispatchEvent(new CustomEvent("babyz-event-to-all"));
  hidden = true;
  main.dispatchEvent(new CustomEvent("babyz-event-to-all"));
  assert.equal(heard, 1);
});

test("a playmate keeps the microphone level through travel and crib stays without hearing missed words", () => {
  const main = node(), heard = [];
  main.createElement = node;
  main.getElementById = id => id === "baby-voice" ? {dataset: {babble: "1,2"}} : null;
  let away = false, entering = false;
  const actor = playmateScope(main, {getAttribute: () => entering ? "none" : null, closest: () => away}, "first-");
  const {voice} = createBabyState(actor, () => 0, () => ({hear(concept) { heard.push(concept); }}));
  const {voiceOptions} = babyzVoiceGame(main, [{id: 0, text: "yes", concept: 3}]);
  voiceOptions.words({level: 3});
  assert.equal(voice.loud, true);
  away = true;
  voiceOptions.words({ids: [0]});
  voiceOptions.words({level: 0});
  away = false;
  assert.equal(voice.loud, false);
  entering = true;
  voiceOptions.words({level: 4});
  voiceOptions.words({ids: [0]});
  entering = false;
  assert.equal(voice.loud, true);
  voiceOptions.words({ids: [0]});
  assert.deepEqual(heard, [3]);
});

test("a directed lesson or reward reaches only the chosen baby while all can hear a group word", async () => {
  const storage = memoryStorage(), host = await adoption("kept", storage), guest = await adoption("other", storage);
  const main = node(), pose = {getAttribute() {}, closest: () => false};
  const audience = {value: guest.id, dataset: {lead: host.id}}, lesson = {textContent: ""};
  const controls = {"babyz-say-to": audience, "babyz-lesson": lesson, "baby-voice": {dataset: {babble: "1,2"}},
    "babyz-storage": {dataset: {adoptionId: host.id}}};
  main.getElementById = id => controls[id];
  main.createElement = node;
  const actor = playmateScope(main, pose, "first-");
  actor.getElementById("babyz-storage").dataset.adoptionId = guest.id;
  const heard = [];
  function listen(doc, id) {
    createBabyState(doc, () => 0, () => ({hear(concept) { heard.push([id, concept]); return "teach"; }}));
  }
  listen(main, host.id);
  listen(actor, guest.id);
  const say = (concept, teach = false) => main.dispatchEvent(new CustomEvent("babyz-voice-word", {detail: {concept, teach}}));
  say(88, true);
  assert.match(lesson.textContent, /Yes or No/);
  say(3);
  assert.equal(lesson.textContent, "");
  audience.value = host.id;
  say(4);
  assert.deepEqual(heard.splice(0), [[guest.id, 88], [guest.id, 3], [host.id, 4]]);
  audience.value = "";
  say(7);
  assert.equal(heard.length, 2);
  assert.deepEqual(new Map(heard), new Map([[host.id, 7], [guest.id, 7]]));
});

test("speaking a name selects that playmate for the next word, including within one utterance", async () => {
  const storage = memoryStorage(), host = await adoption("kept", storage), guest = await adoption("other", storage);
  const main = node(), audience = Object.assign(node(), {value: "", hidden: false});
  audience.append({value: ""}, ...[host, guest].map(({id, name}) => ({value: id, textContent: name})));
  const controls = {"babyz-say-to": audience, "baby-voice": {dataset: {babble: "1,2"}},
    "babyz-storage": {dataset: {adoptionId: host.id, adoptionName: host.name}}};
  main.getElementById = id => controls[id];
  main.createElement = node;
  const actor = playmateScope(main, {getAttribute() {}, closest: () => false}, "first-");
  actor.getElementById("babyz-storage").dataset.adoptionId = guest.id;
  const heard = [];
  for (const [doc, baby] of [[main, host], [actor, guest]]) {
    createBabyState(doc, () => 0, () => ({hear(concept) { heard.push([baby.id, concept]); }}));
  }
  const {voiceOptions} = babyzVoiceGame(main, [{id: 0, text: "yes", concept: 3}]);
  const vocabulary = voiceOptions.snapshot();
  assert.deepEqual(vocabulary.names, [{id: 1000, text: host.name}, {id: 1001, text: guest.name}]);
  const matcher = createBrowserVoiceMatcher(vocabulary);
  voiceOptions.words(matcher.match(guest.name));
  assert.equal(audience.value, guest.id);
  assert.equal(heard.length, 2);
  assert.deepEqual(new Map(heard.splice(0)), new Map([[host.id, 2], [guest.id, 1]]));
  voiceOptions.words(matcher.match("yes"));
  assert.deepEqual(heard.splice(0), [[guest.id, 3]]);
  voiceOptions.words(matcher.match(host.name + " yes"));
  assert.equal(audience.value, host.id);
  assert.deepEqual(heard.splice(0), [[host.id, 3]]);
  // A worker still using the previous room's vocabulary cannot address a different baby.
  audience.children[1].disabled = true;
  audience.value = "";
  assert.deepEqual(voiceOptions.snapshot().names, [{id: 1001, text: guest.name}]);
  voiceOptions.words(matcher.match(host.name + " yes"));
  assert.deepEqual(heard, []);
  assert.equal(audience.value, "");
});

test("the microphone follows the saved name for a single baby without listing other adoptions", async () => {
  const storage = memoryStorage(), host = await adoption("kept", storage), other = await adoption("other", storage);
  const main = node(), section = {dataset: {adoptionName: host.name, adoptionId: host.id}};
  main.getElementById = id => id === "babyz-storage" ? section : null;
  const {voiceOptions} = babyzVoiceGame(main, []);
  assert.deepEqual(voiceOptions.snapshot().names, [{id: 1000, text: host.name}]);
  section.dataset.adoptionName = other.name;
  assert.deepEqual(voiceOptions.snapshot().names, [{id: 1000, text: other.name}]);
});

test("a guest shares utensils, portions and the Intercom while keeping meals private", () => {
  const main = node(), guest = Object.assign(node(), {mainDocument: main, prefix: "playmate1-"});
  const serving = {}, portion = node(), mouth = [27, 95];
  const received = [];
  main.addEventListener("babyz-food-hand", ({detail}) => { detail.portion = portion; });
  for (const type of ["food-hand", "food-fling", "chair-tray", "spoon-mouth", "suckle-start", "suckle-mouth",
    "crib-sound", "crib-intercom", "meal", "care-fields", "request"]) {
    for (const target of [main, guest]) target.addEventListener("babyz-" + type, ({detail}) => {
      received.push([target === main ? "house" : "guest", type, detail]);
    });
  }
  sendBabyEvent(guest, "food-hand", serving);
  assert.equal(serving.portion, portion);
  assert.equal(serving.actor, guest.prefix);
  sendBabyEvent(guest, "food-fling", {});
  sendBabyEvent(guest, "chair-tray");
  sendBabyEvent(guest, "spoon-mouth", mouth);
  sendBabyEvent(guest, "suckle-start");
  sendBabyEvent(guest, "suckle-mouth", mouth);
  sendBabyEvent(guest, "crib-sound", 3);
  sendBabyEvent(guest, "crib-intercom", {sound: "awake"});
  sendBabyEvent(guest, "meal", {flavor: 7});
  sendBabyEvent(guest, "care-fields", {fullness: 10});
  sendBabyEvent(guest, "request", {concept: 31});
  assert.deepEqual(received, [
    ["house", "food-hand", serving], ["house", "food-fling", {actor: guest.prefix}],
    ["house", "chair-tray", null], ["house", "spoon-mouth", [27, 95]],
    ["house", "suckle-start", null], ["house", "suckle-mouth", [27, 95]],
    ["house", "crib-sound", 3], ["house", "crib-intercom", {sound: "awake"}],
    ["guest", "meal", {flavor: 7}], ["guest", "care-fields", {fullness: 10}], ["guest", "request", {concept: 31}],
  ]);
});

async function adoption(role, storage, version = 0) {
  const bytes = authoredBaby({role, saved: 1_000_000_000 + version});
  const id = await sha256(bytes), name = readBabySaveParts(bytes).name;
  storage.setItem(ADOPTION_PREFIX + id, JSON.stringify({version: 1, name, house: true, room: "Playroom",
    care: {energy: 50, fullness: 50, fatness: 50, lastMealTime: 0, savedTime: 1_000_000_000,
      sickness: 0, medicine: 0, illness: 0, chickenPox: 0}}));
  return {id, name};
}

function panel(active, storage, session, flushProgress = () => {}, first = active.id, bind) {
  const doc = node(), form = node(), list = node(), section = {hidden: true}, messages = [];
  form.closest = () => section;
  const audience = Object.assign(node(), {hidden: true, value: ""}), single = node();
  const chair = {hidden: true, removeAttribute(name) { assert.equal(name, "display"); this.hidden = false; }};
  doc.getElementById = id => ({"second-chair": chair, "babyz-playmates": form, "babyz-playmates-list": list,
    "babyz-say-to": audience, "babyz-say-one": single})[id];
  doc.createElement = node;
  const group = bindHousePlaymates(doc, {first, active, storage, getSession: () => session, flushProgress, bind,
    show: message => messages.push(message), reload: () => messages.push("reload")});
  const choices = list.children.map(label => label.children[0]);
  return {choices, messages, section, doc, group, chair, change: () => form.dispatchEvent(new Event("change")),
    apply: () => form.dispatchEvent(new Event("submit"))};
}

const checked = view => view.choices.filter(input => input.checked).map(input => input.value);

test("the second chair follows the babies at home even when playing alone", async () => {
  const storage = memoryStorage(), session = memoryStorage(), active = await adoption("kept", storage);
  const solo = panel(active, storage, session);
  assert.equal(solo.chair.hidden, true);
  const guest = await adoption("other", storage);
  solo.group.addChoice(guest.id, guest.name);
  assert.equal(solo.chair.hidden, false);
  const together = panel(active, storage, session);
  assert.deepEqual(checked(together), []);
  assert.equal(together.chair.hidden, false);
  storage.setItem(GRANDMA_PREFIX + guest.id, "1");
  assert.equal(panel(active, storage, session).chair.hidden, true);
});

test("only two other home adoptions can join and a new tab reopens the chosen group", async () => {
  const storage = memoryStorage(), session = memoryStorage(), active = await adoption("kept", storage);
  assert.equal(panel(active, storage, session).section.hidden, true);
  const one = await adoption("other", storage), two = await adoption("source", storage);
  const third = await adoption("other", storage, 1);
  const page = panel(active, storage, session);
  assert.equal(page.section.hidden, false);
  assert.deepEqual(page.choices.map(input => input.value), [one.id, two.id, third.id]);
  page.choices[0].checked = page.choices[1].checked = true;
  page.change();
  assert.deepEqual(page.choices.map(input => input.disabled), [false, false, true]);
  page.apply();
  assert.deepEqual(page.messages, ["reload"]);
  assert.deepEqual(checked(panel(active, storage, memoryStorage())), [one.id, two.id]);
  assert.deepEqual(checked(panel(one, storage, session)), []);
  assert.deepEqual(checked(panel(active, storage, session)), [one.id, two.id]);
  storage.setItem(GRANDMA_PREFIX + one.id, "1");
  const remaining = panel(active, storage, session);
  assert.deepEqual(checked(remaining), [two.id]);
  remaining.choices[0].checked = false;
  remaining.apply();
  assert.deepEqual(checked(panel(active, storage, session)), []);
  assert.deepEqual(checked(panel(active, storage, memoryStorage())), []);
  assert.equal(storage.getItem(HOUSE_PLAYMATES_KEY), null);
});

test("imports and adoptions can invite each other while a private save or a visitor cannot join", async () => {
  const storage = memoryStorage(), session = memoryStorage(), first = await adoption("kept", storage);
  const save = authoredBaby({role: "source"}), id = await sha256(save);
  keepBaby(storage, id, {room: "Nursery", save});
  assert.equal(panel(first, storage, session).section.hidden, true);
  storage.setItem(IMPORT_PREFIX + id, "");
  const view = panel(first, storage, session);
  assert.deepEqual(view.choices.map(box => box.value), [id]);
  view.choices[0].checked = true;
  view.apply();
  assert.equal(panel(first, storage, session).choices[0].checked, true);
  const native = panel({id, save}, storage, session, undefined, first.id);
  assert.deepEqual(native.choices.map(box => [box.value, box.checked]), [[first.id, false]]);
  storage.setItem(GRANDMA_PREFIX + id, "1");
  assert.equal(panel(first, storage, session).section.hidden, true);
});

test("a failed save or group write leaves the house running, while blocked session storage still permits play", async () => {
  const storage = memoryStorage(), session = memoryStorage(), active = await adoption("kept", storage);
  const guest = await adoption("other", storage);
  const stale = panel(active, storage, session, () => { throw new Error("stale"); });
  stale.apply();
  assert.deepEqual(stale.messages, ["stale"]);
  const write = storage.setItem;
  storage.setItem = () => { throw new Error("Quota"); };
  const full = panel(active, storage, session);
  full.choices[0].checked = true;
  full.apply();
  assert.deepEqual(full.messages, ["Quota"]);
  assert.equal(session.getItem(HOUSE_PLAYMATES_KEY), null);
  storage.setItem = write;
  session.setItem = () => { throw new Error("blocked"); };
  const blocked = panel(active, storage, session);
  blocked.choices[0].checked = true;
  blocked.apply();
  assert.deepEqual(blocked.messages, ["reload"]);
  assert.deepEqual(checked(panel(active, storage, null)), [guest.id]);
});

test("a stale group form cannot replace another tab's choice, active baby or visit to Grandma", async () => {
  const storage = memoryStorage(), active = await adoption("kept", storage);
  const one = await adoption("other", storage), two = await adoption("source", storage);
  const open = () => panel(active, storage, memoryStorage());
  const old = open(), current = open();
  current.choices[0].checked = true;
  current.apply();
  const chosen = storage.getItem(HOUSE_PLAYMATES_KEY);
  old.choices[1].checked = true;
  old.apply();
  assert.match(old.messages[0], /Reload/);
  assert.deepEqual(checked(open()), [one.id]);
  for (const [key, value] of [[HOUSE_BABY_KEY, two.id], [GRANDMA_PREFIX + two.id, "1"]]) {
    const form = open();
    form.choices[1].checked = true;
    storage.setItem(key, value);
    form.apply();
    assert.match(form.messages[0], /Reload/);
    assert.equal(storage.getItem(HOUSE_PLAYMATES_KEY), chosen);
    storage.removeItem(key);
  }
});

test("a Play Together ZIP reopens the chosen import and adoption without adding later house babies", async () => {
  const storage = memoryStorage(), active = await adoption("kept", storage);
  const first = active.id, other = await adoption("other", storage);
  const save = authoredBaby({role: "source"}), id = await sha256(save);
  keepBaby(storage, id, {room: "Nursery", save});
  storage.setItem(IMPORT_PREFIX + id, "");
  const backup = () => exportBabyzBackup({storage, houseFirst: first});
  const solo = await backup();
  const form = panel(active, storage, memoryStorage());
  for (const choice of form.choices) choice.checked = true;
  form.apply();
  const group = await backup(), target = memoryStorage();
  const later = await adoption("visitor", target);
  const restore = file => restoreBabyzBackup({file, storage: target, houseFirst: first});
  const choices = () => checked(panel(active, target, memoryStorage())).sort();
  await restore(group.file);
  assert.deepEqual(choices(), [id, other.id].sort());
  assert.ok(target.getItem(ADOPTION_PREFIX + later.id));
  const rooms = await exportBabyzBackup({storage: memoryStorage([["babyz:area", "Kitchen"]])});
  await restore(rooms.file);
  assert.deepEqual(choices(), [id, other.id].sort());
  await restore(solo.file);
  assert.deepEqual(choices(), []);
});

test("a continuing guest in a crib waits in the Nursery before the first listener list opens", async () => {
  const storage = memoryStorage(), session = memoryStorage(), active = await adoption("kept", storage);
  const guest = await adoption("other", storage), before = panel(active, storage, session);
  before.choices[0].checked = true;
  before.apply();
  const {doc} = panel(active, storage, session, undefined, active.id, actor => {
    actor.getElementById("babyz-storage").resumeCrib = {index: 1};
    return {stop() {}};
  });
  let here = "Kitchen";
  const places = ["Nursery", "Kitchen"].map(room => {
    const scene = Object.assign(node(), {dataset: {room}});
    const clone = () => Object.assign(node(), {setAttribute() {}, removeAttribute() {},
      closest: selector => selector === ".scene" ? scene : here !== room});
    return Object.assign(clone(), {cloneNode: clone, ownerSVGElement: {parentNode: scene, cloneNode: clone}});
  });
  const find = doc.getElementById, audience = find("babyz-say-to");
  doc.getElementById = id => id === "room-entry-pose" ? places[Number(here === "Kitchen")] : find(id);
  doc.querySelectorAll = () => places;
  const events = [];
  doc.addEventListener("babyz-bind-playmate", ({detail}) => {
    assert.equal(detail.pose.closest(".scene").dataset.room, "Nursery");
    detail.binding = {restoredCrib: true, staysBehind: () => events.push("stay"),
                      start: () => events.push("enter"), resume: () => events.push("resume")};
  });
  doc.dispatchEvent(new Event("DOMContentLoaded"));
  assert.deepEqual(events, ["stay"]);
  const choice = audience.children.find(item => item.value === guest.id);
  assert.equal(choice.disabled, true);
  here = "Nursery";
  doc.dispatchEvent(new CustomEvent("babyz-room-enter", {detail: {room: here}}));
  assert.deepEqual(events, ["stay", "resume"]);
  assert.equal(choice.disabled, false);
});

test("a baby in the crib stays while another follows the player across several rooms", async () => {
  const storage = memoryStorage(), session = memoryStorage(), active = await adoption("kept", storage);
  const guests = [await adoption("other", storage), await adoption("source", storage)];
  const before = panel(active, storage, session);
  for (const choice of before.choices) choice.checked = true;
  before.apply();

  const actors = [], visits = [], models = [], saves = [];
  const {doc, group} = panel(active, storage, session, undefined, active.id, (actor, id) => {
    actors.push(actor);
    return {flushProgress() { saves.push(id); }, currentFile: () => id, stop() { visits.push("capture"); }};
  });
  let here = "Playroom";
  const rooms = new Map(["Playroom", "Family Room", "Attic", "Back Yard", "Clothes Closet", "Nursery", "Kitchen"].map(room => {
    const scene = Object.assign(node(), {dataset: {room}});
    const clone = () => Object.assign(node(), {setAttribute() {}, removeAttribute() {},
      closest: selector => selector === ".scene" ? scene : here !== room});
    const original = Object.assign(clone(), {cloneNode: clone, ownerSVGElement: {
      parentNode: scene, cloneNode: clone}});
    return [room, original];
  }));
  const find = doc.getElementById, audience = find("babyz-say-to"), single = find("babyz-say-one");
  doc.getElementById = id => id === "room-entry-pose" ? rooms.get(here) : find(id);
  doc.querySelectorAll = () => rooms.values();
  doc.addEventListener("babyz-bind-live-playmate", ({detail}) => models.push(detail.doc));
  doc.addEventListener("babyz-bind-playmate", ({detail}) => {
    const room = () => detail.doc.getElementById("room-entry-pose").closest(".scene").dataset.room;
    detail.binding = {
      start() { visits.push(room()); },
      stop() { visits.push("-" + room()); },
      staysBehind() { return detail.index === 1 && room() === "Nursery"; },
      resume() { visits.push("return " + room()); },
    };
  });
  doc.dispatchEvent(new Event("DOMContentLoaded"));
  assert.equal(audience.hidden, false);
  assert.equal(single.hidden, true);
  assert.deepEqual(audience.children.map(item => [item.value, item.textContent]),
    [active, ...guests].map(({id, name}) => [id, name]));
  audience.value = guests[0].id;
  for (here of ["Family Room", "Family Room", "Attic", "Nursery"]) {
    doc.dispatchEvent(new CustomEvent("babyz-room-enter", {detail: {room: here}}));
  }
  assert.deepEqual(visits, ["Playroom", "-Playroom", "Family Room", "-Family Room", "Attic", "-Attic",
    "Nursery"].flatMap(room => [room, room]));
  assert.equal(audience.value, guests[0].id);
  visits.length = 0;
  // The selected baby and first guest stay in their cribs. Only the second guest follows the player.
  for (here of ["Back Yard", "Clothes Closet", "Kitchen", "Playroom", "Nursery"]) {
    doc.dispatchEvent(new CustomEvent("babyz-house-visit", {detail: {room: here, babyRoom: "Nursery"}}));
    assert.equal(audience.value, "");
    assert.deepEqual(audience.children.map(item => item.disabled), [here !== "Nursery", here !== "Nursery", false]);
    assert.equal(audience.dataset.lead, here === "Nursery" ? active.id : guests[1].id);
    // A guest left in the crib still takes a place in the house.
    assert.deepEqual(group.guestIds(), guests.map(guest => guest.id));
  }
  assert.deepEqual(visits, ["-Nursery", "Back Yard", "-Back Yard", "Clothes Closet", "-Clothes Closet",
    "Kitchen", "-Kitchen", "Playroom", "-Playroom", "return Nursery", "Nursery"]);
  assert.equal(models.length, 2);
  assert.deepEqual(models, actors);
  group.flushProgress();
  assert.deepEqual(saves, guests.map(guest => guest.id));
  assert.equal(group.currentFile(active.id), undefined);
  for (const {id} of guests) assert.equal(group.currentFile(id), id);
  for (const original of rooms.values()) {
    const layers = original.ownerSVGElement.parentNode.children;
    assert.equal(layers.length, 2);
  }
  // Only the guest leaving for Grandma stays visible for the hands.
  visits.length = 0;
  assert.equal(group.stop(guests[1].id), actors[1]);
  assert.deepEqual(visits, ["capture", "-Nursery", "capture"]);
});

test("departGuest and removeChoice update Play Together, Say to and the second chair live without reloading", async () => {
  const storage = memoryStorage(), session = memoryStorage(), active = await adoption("kept", storage);
  const guestOne = await adoption("other", storage), guestTwo = await adoption("source", storage);
  const initial = panel(active, storage, session);
  initial.choices[0].checked = true;
  initial.apply();

  let chairHidden = false;
  const opener = {disabled: false};
  const doc = node(), form = node(), list = node(), section = {hidden: true}, messages = [];
  form.closest = () => section;
  const audience = Object.assign(node(), {hidden: true, value: ""}), single = {hidden: false};
  const chair = {
    get hidden() { return chairHidden; },
    removeAttribute(name) { assert.equal(name, "display"); chairHidden = false; },
    setAttribute(name, value) { assert.equal(name, "display"); assert.equal(value, "none"); chairHidden = true; },
  };
  doc.getElementById = id => ({
    "second-chair": chair, "babyz-playmates": form, "babyz-playmates-list": list,
    "babyz-say-to": audience, "babyz-say-one": single, "house-playmates-open": opener,
  })[id];
  doc.createElement = () => {
    const child = node();
    child.append = function(...items) {
      for (const item of items) {
        if (item && typeof item === "object") item.parentElement = this;
        this.children.push(item);
      }
    };
    child.remove = function() {
      const parent = this.parentElement;
      if (parent) {
        const idx = parent.children.indexOf(this);
        if (idx >= 0) parent.children.splice(idx, 1);
      }
    };
    return child;
  };
  for (const parent of [list, audience]) {
    parent.append = function(...items) {
      for (const item of items) {
        if (item && typeof item === "object") item.parentElement = this;
        this.children.push(item);
      }
    };
  }
  let disposedStorage = 0, disposedBinding = 0, removedLayers = 0;
  const group = bindHousePlaymates(doc, {
    first: active.id, active, storage, getSession: () => session, flushProgress() {},
    show: message => messages.push(message), reload: () => messages.push("reload"),
    bind: () => ({flushProgress() {}, currentFile: () => null, stop() {}, dispose() { disposedStorage++; }}),
  });
  const scene = Object.assign(node(), {dataset: {room: "Playroom"}});
  const makeLayer = () => Object.assign(node(), {
    setAttribute() {}, removeAttribute() {},
    remove() { removedLayers++; },
  });
  const original = Object.assign(node(), {
    setAttribute() {}, removeAttribute() {},
    closest: selector => selector === ".scene" ? scene : false,
    cloneNode: () => Object.assign(node(), {
      setAttribute() {}, removeAttribute() {},
      closest: selector => selector === ".scene" ? scene : false,
    }),
    ownerSVGElement: {parentNode: scene, cloneNode: makeLayer},
  });
  const baseGetById = doc.getElementById;
  doc.getElementById = id => id === "room-entry-pose" ? original : baseGetById(id);
  doc.querySelectorAll = () => [original];
  doc.addEventListener("babyz-bind-playmate", ({detail}) => {
    detail.binding = {
      start() {}, stop() {}, staysBehind: () => false, resume() {},
      dispose() { disposedBinding++; },
    };
  });
  doc.dispatchEvent(new Event("DOMContentLoaded"));
  assert.deepEqual(group.guestIds(), [guestOne.id]);
  assert.equal(list.children.length, 2);
  assert.equal(chairHidden, false);
  assert.equal(opener.disabled, false);
  assert.equal(audience.hidden, false);
  assert.equal(single.hidden, true);

  // Sending the waiting baby at home removes its Play Together checkbox while keeping the live playmate and second chair.
  group.removeChoice(guestTwo.id);
  assert.equal(list.children.length, 1);
  assert.equal(chairHidden, false);
  assert.deepEqual(group.guestIds(), [guestOne.id]);

  // Sending the playing guest detaches it cleanly, hides Say to and the second chair, and triggers zero reloads.
  const departing = group.departGuest(guestOne.id);
  assert.ok(departing?.actor);
  departing.dispose();
  assert.deepEqual(group.guestIds(), []);
  assert.equal(list.children.length, 0);
  assert.equal(chairHidden, true);
  assert.equal(opener.disabled, true);
  assert.equal(audience.hidden, true);
  assert.equal(single.hidden, false);
  assert.equal(disposedStorage, 1);
  assert.equal(disposedBinding, 1);
  assert.equal(removedLayers, 1);
  assert.deepEqual(messages, []);
});
