import {houseBabies} from "./storage.mjs";

// Only the selection lives in this tab. Care, clothes and learned words belong to each baby.
const KEY = "babyz:playmates";

export function selectPlaymates(session, active, ids) {
  if (ids.length) session.setItem(KEY, JSON.stringify({active, ids}));
  else session.removeItem(KEY);
}

function selected(getSession, active, eligible) {
  try {
    const saved = JSON.parse(getSession().getItem(KEY));
    if (saved?.active === active && Array.isArray(saved.ids) && saved.ids.length <= 2) {
      return [...new Set(saved.ids.filter(id => eligible.has(id)))];
    }
  } catch {
    // A browser with no session storage can still play with one baby.
  }
  return [];
}

// Reuse the room, toys and immutable script data. Each actor has separate care values, mutable drawings,
// playback and event listeners. The entry and live drawing modules are already running on the house page.
export function playmateScope(mainDocument, pose, prefix, places = [pose]) {
  const nodes = new Map([["room-entry-pose", pose], ["pose-gaze", null], ["babyz-lesson", null]]);
  for (const id of ["babyz-storage", "baby-live", "baby-eyes", "baby-scripts", "baby-care", "baby-energy", "held-audio"]) {
    nodes.set(id, mainDocument.createElement("output"));
  }
  const line = nodes.get("babyz-storage");
  let frame;
  const doc = Object.assign(new EventTarget(), {
    mainDocument, prefix, defaultView: mainDocument.defaultView,
    selectRoom(place, room) {
      pose = place;
      nodes.set("room-entry-pose", pose);
      line.dataset.room = room;
    },
    visible: () => pose.getAttribute("display") !== "none" && !pose.closest("[hidden]"),
    setFrameResolver(resolve) { frame = resolve; },
    getElementById(id) {
      if (nodes.has(id)) return nodes.get(id);
      return frame?.(id) ?? mainDocument.getElementById(id);
    },
    querySelectorAll(selector) {
      return selector.includes("[data-house-baby]") ? places : mainDocument.querySelectorAll(selector);
    },
    createElementNS: (ns, name) => mainDocument.createElementNS(ns, name),
  });
  for (const type of ["babyz-event-to-all", "babyz-voice-word", "babyz-voice-sound"]) {
    mainDocument.addEventListener(type, event => {
      // The microphone sends only changes in volume. A baby away in a crib or entering
      // a room needs the current level on return, even if the microphone was turned off.
      if (type === "babyz-voice-sound" || doc.visible()) {
        doc.dispatchEvent(new CustomEvent(type, {detail: event.detail}));
      }
    });
  }
  return doc;
}

function placeIn(original, id, prefix) {
  const layer = original.ownerSVGElement.cloneNode(false);
  const pose = original.cloneNode(false);
  pose.removeAttribute("id");
  pose.dataset.adoptionId = id;
  for (const field of ["turn", "roll", "held", "heldBall", "layers", "selectedBall"]) delete pose.dataset[field];
  layer.dataset.playmate = pose.dataset.playmate = pose.dataset.houseBaby = prefix;
  pose.setAttribute("href", "#" + prefix + "entry-reference-0");
  pose.setAttribute("display", "none");
  layer.append(pose);
  return {layer, pose};
}

function join(doc, rooms, current, bind, id, index, count) {
  // The live renderer watches every room once. The actor and frame cache follow the player.
  const prefix = "playmate" + index + "-";
  const places = new Map();
  for (const [room, original] of rooms) places.set(room, placeIn(original, id, prefix));
  const {pose} = places.get(current);
  const actor = playmateScope(doc, pose, prefix, Array.from(places.values(), place => place.pose));
  actor.selectRoom(pose, current);
  const storage = bind(actor, id);
  if (!storage) return null;
  for (const [room, {layer}] of places) {
    layer.setAttribute("aria-label", actor.getElementById("babyz-storage").dataset.adoptionName);
    rooms.get(room).ownerSVGElement.parentNode.append(layer);
  }
  doc.dispatchEvent(new CustomEvent("babyz-bind-live-playmate", {detail: {doc: actor, prefix}}));
  const detail = {doc: actor, pose, index, count};
  doc.dispatchEvent(new CustomEvent("babyz-bind-playmate", {detail}));
  const {binding} = detail;
  if (!binding) {
    for (const {layer} of places.values()) layer.remove();
    storage.stop();
    return null;
  }
  let staying = null;
  return {
    id, actor, storage, stop: binding.stop, present: () => !staying,
    leave(room) {
      if (staying) return;
      if (binding.staysBehind()) staying = room;
      else binding.stop();
    },
    start(room, travel) {
      if (staying) {
        if (staying !== room) return;
        staying = null;
        binding.resume();
        return;
      }
      actor.selectRoom(places.get(room).pose, room);
      binding.start(travel);
    },
  };
}

export function bindHousePlaymates(doc, {storage, getSession, first, active, reload, show, flushProgress, bind}) {
  const form = doc.getElementById("babyz-playmates");
  if (!form || !active) return;
  const options = doc.getElementById("babyz-playmates-list");
  const eligible = new Map();
  try {
    for (const [id, name] of houseBabies(storage, first)) {
      if (id !== active.id) eligible.set(id, name);
    }
  } catch {
    // A blocked storage read should leave the current baby playable.
    return;
  }
  const ids = selected(getSession, active.id, eligible);
  const choices = [];
  function addChoice(id, name) {
    const label = doc.createElement("label"), box = doc.createElement("input");
    box.type = "checkbox";
    box.value = id;
    box.checked = ids.includes(id);
    label.append(box, name);
    options.append(label);
    choices.push(box);
    form.closest("details").hidden = false;
    refresh();
  }
  const checked = () => choices.filter(box => box.checked).map(box => box.value);
  function refresh() {
    const full = checked().length >= 2;
    for (const box of choices) box.disabled = full && !box.checked;
  }
  for (const [id, name] of eligible) addChoice(id, name);
  form.addEventListener("change", refresh);
  form.addEventListener("submit", event => {
    event.preventDefault();
    const picked = checked();
    if (picked.length > 2) return;
    try {
      flushProgress(true);
    } catch (error) {
      show(error.message);
      return;
    }
    try {
      selectPlaymates(getSession(), active.id, picked);
    } catch {
      show("Allow session storage to choose playmates.");
      return;
    }
    reload();
  });
  const audience = doc.getElementById("babyz-say-to");
  const listeners = [];
  let guests, current, stopped = false;
  function clearLesson() {
    const lesson = doc.getElementById("babyz-lesson");
    if (lesson) lesson.textContent = "";
  }
  function prepareListeners() {
    if (!audience || !guests.length) return;
    for (const {id} of [active, ...guests]) {
      const option = doc.createElement("option");
      option.value = id;
      option.textContent = id === active.id ? active.name : eligible.get(id);
      audience.append(option);
      listeners.push(option);
    }
    doc.getElementById("babyz-say-one").hidden = true;
    audience.hidden = false;
    audience.addEventListener("change", clearLesson);
  }
  function updateListeners(here) {
    if (!listeners.length) return;
    listeners[0].disabled = !here;
    guests.forEach((guest, index) => { listeners[index + 1].disabled = !guest.present(); });
    const first = listeners.find(option => !option.disabled);
    audience.disabled = !first;
    audience.dataset.lead = first?.value ?? "";
    if (listeners.some(option => option.disabled && option.value === audience.value)) audience.value = "";
    audience.dispatchEvent(new Event("change"));
  }
  function visit(event) {
    if (stopped) return;
    const room = event.detail?.room ?? doc.getElementById("room-entry-pose")?.closest(".scene").dataset.room;
    if (!room || current === room) return;
    if (current) for (const guest of guests) guest.leave(current);
    current = room;
    if (!guests) {
      const rooms = new Map();
      for (const original of doc.querySelectorAll('use[data-house-baby=""]')) {
        rooms.set(original.closest(".scene").dataset.room, original);
      }
      guests = ids.map((id, i) => join(doc, rooms, room, bind, id, i + 1, ids.length + 1)).filter(Boolean);
      prepareListeners();
      if (guests.length < ids.length) show("A playmate could not join. Check the saved babies and choose again.");
    }
    for (const guest of guests) guest.start(room, event.type !== "DOMContentLoaded");
    updateListeners(event.type !== "babyz-house-visit" || event.detail.babyRoom === room);
  }
  // Wait for the primary actor to finish binding all seven rooms before adding places to the scene.
  if (ids.length) {
    doc.addEventListener("DOMContentLoaded", visit, {once: true});
    doc.addEventListener("babyz-room-enter", visit);
    doc.addEventListener("babyz-house-visit", visit);
  }
  return {
    addChoice,
    // Count babies in a crib too. Unapplied checkboxes and failed joins have no actor.
    guestIds() { return guests?.map(guest => guest.id) ?? []; },
    rename(name) { if (listeners.length) listeners[0].textContent = name; },
    currentFile(id) { return guests?.find(guest => guest.id === id)?.storage.currentFile(); },
    flushProgress(endingVisit) { for (const guest of guests ?? []) guest.storage.flushProgress(endingVisit); },
    stop(departing) {
      stopped = true;
      let actor;
      for (const guest of guests ?? []) {
        if (guest.id === departing && guest.present()) actor = guest.actor;
        else guest.stop();
        guest.storage.stop();
      }
      return actor;
    },
  };
}
