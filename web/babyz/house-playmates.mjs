import {ADOPTION_PREFIX, GRANDMA_PREFIX, HOUSE_BABY_KEY, HOUSE_PLAYMATES_KEY, houseBabies, houseBaby, playmateIds} from "./storage.mjs";

function writeGroup(storage, value) {
  if (value === null) storage.removeItem(HOUSE_PLAYMATES_KEY);
  else storage.setItem(HOUSE_PLAYMATES_KEY, value);
}

// Only Apply and explicit changes of household members select a group.
// A tab saving a meal or a room never republishes its older choice.
export function selectPlaymates({storage, getSession, first, active, previous, returning}, next, ids) {
  const empty = next === "";
  const group = !empty && ids.length ? JSON.stringify({active: next, ids}) : null;
  const visit = !empty && returning ? GRANDMA_PREFIX + next : null;
  const storedSelected = storage.getItem(HOUSE_BABY_KEY);
  const expectedActive = storedSelected ?? (
    first && storage.getItem(ADOPTION_PREFIX + first) === null && storage.getItem(GRANDMA_PREFIX + first) !== "1"
      ? ""
      : first
  );
  if (expectedActive !== active ||
      storage.getItem(HOUSE_PLAYMATES_KEY) !== previous ||
      (empty && (ids.length > 0 || returning)) ||
      (visit && storage.getItem(visit) !== "1") ||
      (group && !playmateIds(group, next)) || ids.some(id => !houseBaby(storage, first, id))) {
    throw new Error("The babies in play changed. Reload the house and choose again.");
  }
  if (group !== previous) writeGroup(storage, group);
  try {
    // A returning baby must be home before becoming active. Keep the old
    // selection and visit together if either storage operation is refused.
    if (visit) storage.removeItem(visit);
    if (active !== next) {
      if (next === first) storage.removeItem(HOUSE_BABY_KEY);
      else storage.setItem(HOUSE_BABY_KEY, next);
    }
  } catch (error) {
    if (group !== previous && storage.getItem(HOUSE_PLAYMATES_KEY) === group) writeGroup(storage, previous);
    if (visit && storage.getItem(visit) === null) storage.setItem(visit, "1");
    throw error;
  }
  try {
    writeGroup(getSession(), group);
  } catch {
    // The house can reopen the group without a session handoff.
  }
}

function selected(getSession, previous, active, eligible) {
  // Consume an older tab's handoff once. A restored household takes precedence.
  let handoff;
  try {
    const session = getSession();
    handoff = session.getItem(HOUSE_PLAYMATES_KEY);
    if (handoff !== null) session.removeItem(HOUSE_PLAYMATES_KEY);
  } catch {
    // The session can be blocked independently of the house's local storage.
  }
  return (playmateIds(previous ?? handoff, active) ?? []).filter(id => eligible.has(id));
}

// Reuse the room, toys and immutable script data. Each actor has separate care values, mutable drawings,
// playback and event listeners. The entry and live drawing modules are already running on the house page.
export function playmateScope(mainDocument, pose, prefix, places = [pose], signal = null) {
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
      if (signal?.aborted) return;
      // The microphone sends only changes in volume. A baby away in a crib or entering
      // a room needs the current level on return, even if the microphone was turned off.
      if (type === "babyz-voice-sound" || doc.visible()) {
        doc.dispatchEvent(new CustomEvent(type, {detail: event.detail}));
      }
    }, signal ? {signal} : undefined);
  }
  return doc;
}

function placeIn(original, id, prefix) {
  const layer = original.ownerSVGElement.cloneNode(false);
  const pose = original.cloneNode(false);
  pose.removeAttribute("id");
  pose.dataset.adoptionId = id;
  for (const field of ["turn", "roll", "held", "heldBall", "layers", "selectedBall", "babyAbsent"]) delete pose.dataset[field];
  layer.dataset.playmate = pose.dataset.playmate = pose.dataset.houseBaby = prefix;
  pose.setAttribute("href", "#" + prefix + "entry-reference-0");
  pose.setAttribute("display", "none");
  layer.append(pose);
  return {layer, pose};
}

function join(doc, rooms, current, bind, id, index, count) {
  // The live renderer watches every room once. The actor and frame cache follow the player.
  const prefix = "playmate" + index + "-";
  const scopeAbort = new AbortController();
  const places = new Map();
  for (const [room, original] of rooms) places.set(room, placeIn(original, id, prefix));
  let {pose} = places.get(current);
  const actor = playmateScope(doc, pose, prefix, Array.from(places.values(), place => place.pose), scopeAbort.signal);
  actor.selectRoom(pose, current);
  const storage = bind(actor, id);
  if (!storage) {
    scopeAbort.abort();
    return null;
  }
  if (actor.getElementById("babyz-storage").resumeCrib && places.has("Nursery")) {
    pose = places.get("Nursery").pose;
    actor.selectRoom(pose, "Nursery");
  }
  for (const [room, {layer}] of places) {
    layer.setAttribute("aria-label", actor.getElementById("babyz-storage").dataset.adoptionName);
    rooms.get(room).ownerSVGElement.parentNode.append(layer);
  }
  doc.dispatchEvent(new CustomEvent("babyz-bind-live-playmate", {detail: {doc: actor, prefix}}));
  const detail = {doc: actor, pose, index, count};
  doc.dispatchEvent(new CustomEvent("babyz-bind-playmate", {detail}));
  const {binding} = detail;
  if (!binding) {
    scopeAbort.abort();
    actor.dispatchEvent(new Event("babyz-dispose-playmate"));
    for (const {layer} of places.values()) layer.remove();
    storage.stop();
    storage.dispose?.();
    return null;
  }
  let staying = binding.restoredCrib ? "Nursery" : null;
  let disposed = false;
  if (staying && staying !== current) binding.staysBehind();
  return {
    id, actor, storage, stop: binding.stop, present: () => !staying,
    dispose() {
      if (disposed) return;
      disposed = true;
      scopeAbort.abort();
      storage.stop();
      storage.dispose?.();
      binding.dispose ? binding.dispose() : binding.stop();
      actor.dispatchEvent(new Event("babyz-dispose-playmate"));
      for (const {layer} of places.values()) layer.remove();
    },
    rename(name) {
      for (const {layer} of places.values()) layer.setAttribute("aria-label", name);
    },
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
  const bindingAbort = new AbortController();
  const {signal} = bindingAbort;
  const listen = (target, type, handler, opts) => {
    if (!target?.addEventListener) return;
    const guarded = (...args) => {
      if (signal.aborted) return;
      return handler(...args);
    };
    target.addEventListener(type, guarded, opts ? {...opts, signal} : {signal});
  };
  const options = doc.getElementById("babyz-playmates-list");
  const eligible = new Map();
  let previous;
  try {
    previous = storage.getItem(HOUSE_PLAYMATES_KEY);
    for (const [id, name] of houseBabies(storage, first)) {
      if (id !== active.id) eligible.set(id, name);
    }
  } catch {
    // A blocked storage read should leave the current baby playable.
    return;
  }
  const ids = selected(getSession, previous, active.id, eligible);
  const choices = [];
  function syncChoicesVisibility() {
    const hasChoices = choices.length > 0;
    const details = form.closest?.("details");
    if (details) details.hidden = !hasChoices;
    const opener = doc.getElementById?.("house-playmates-open");
    if (opener) opener.disabled = !hasChoices;
    const chair = doc.getElementById("second-chair");
    if (hasChoices) chair?.removeAttribute?.("display");
    else chair?.setAttribute?.("display", "none");
  }
  function addChoice(id, name) {
    // The large Kitchen counts adoptions at home, including playmates left unchecked.
    if (!choices.length) doc.getElementById("second-chair")?.removeAttribute?.("display");
    const label = doc.createElement("label"), box = doc.createElement("input");
    box.type = "checkbox";
    box.value = id;
    box.checked = ids.includes(id);
    label.append(box, name);
    options.append(label);
    choices.push(box);
    const details = form.closest?.("details");
    if (details) details.hidden = false;
    const opener = doc.getElementById?.("house-playmates-open");
    if (opener) opener.disabled = false;
    refresh();
  }
  function removeChoice(id) {
    eligible.delete(id);
    const index = choices.findIndex(box => box.value === id);
    if (index >= 0) {
      const [box] = choices.splice(index, 1);
      box.parentElement?.remove?.();
    }
    syncChoicesVisibility();
    refresh();
  }
  const checked = () => choices.filter(box => box.checked).map(box => box.value);
  function refresh() {
    const full = checked().length >= 2;
    for (const box of choices) box.disabled = full && !box.checked;
  }
  for (const [id, name] of eligible) addChoice(id, name);
  if (!choices.length) syncChoicesVisibility();
  listen(form, "change", refresh);
  listen(form, "submit", event => {
    event.preventDefault();
    const picked = checked();
    if (picked.length > 2) return;
    try {
      flushProgress(true);
      selectPlaymates({storage, getSession, first, active: active.id, previous}, active.id, picked);
    } catch (error) {
      show(error.message);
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
  function resetAudience() {
    for (const opt of listeners.splice(0)) opt.remove?.();
    if (audience) {
      audience.value = "";
      audience.disabled = false;
      if (audience.dataset) delete audience.dataset.lead;
      audience.hidden = true;
    }
    const sayOne = doc.getElementById("babyz-say-one");
    if (sayOne) sayOne.hidden = false;
    clearLesson();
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
    listen(audience, "change", clearLesson);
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
    const room = event?.detail?.room ?? doc.getElementById("room-entry-pose")?.closest(".scene")?.dataset.room;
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
    const travel = event?.type !== "DOMContentLoaded" && event?.type !== "babyz-playmates-ready";
    for (const guest of guests) guest.start(room, travel);
    updateListeners(event?.type === "babyz-house-visit" ? event.detail.babyRoom === room :
      doc.getElementById("room-entry-pose")?.dataset.babyAbsent !== "true");
  }
  // Wait for the primary actor to finish binding all seven rooms before adding places to the scene.
  if (ids.length) {
    listen(doc, "DOMContentLoaded", visit, {once: true});
    listen(doc, "babyz-playmates-ready", visit, {once: true});
    listen(doc, "babyz-room-enter", visit);
    listen(doc, "babyz-house-visit", visit);
  }
  return {
    addChoice,
    removeChoice,
    setPrevious(value) { previous = value; },
    // Count babies in a crib too. Unapplied checkboxes and failed joins have no actor.
    guestIds() { return guests?.map(guest => guest.id) ?? []; },
    rename(name, id = active.id) {
      const listener = listeners.find(option => option.value === id);
      if (listener) listener.textContent = name;
      if (id === active.id) return;
      eligible.set(id, name);
      const box = choices.find(choice => choice.value === id);
      box?.parentElement?.replaceChildren(box, name);
      guests?.find(guest => guest.id === id)?.rename(name);
    },
    currentFile(id) { return guests?.find(guest => guest.id === id)?.storage.currentFile(); },
    flushProgress(endingVisit) { for (const guest of guests ?? []) guest.storage.flushProgress(endingVisit); },
    departGuest(id) {
      removeChoice(id);
      const idIndex = ids.indexOf(id);
      if (idIndex >= 0) ids.splice(idIndex, 1);
      if (!guests) return null;
      const index = guests.findIndex(guest => guest.id === id);
      if (index < 0) return null;
      const [guest] = guests.splice(index, 1);
      guest.storage.stop();
      const listenerIndex = listeners.findIndex(option => option.value === id);
      if (listenerIndex >= 0) {
        const [opt] = listeners.splice(listenerIndex, 1);
        opt.remove?.();
      }
      if (!guests.length) resetAudience();
      else updateListeners(doc.getElementById("room-entry-pose")?.dataset.babyAbsent !== "true");
      return {
        actor: guest.present() ? guest.actor : null,
        dispose: () => guest.dispose(),
      };
    },
    prepareDeparture(departing) {
      if (stopped) return undefined;
      stopped = true;
      const targets = departing instanceof Set ? departing : departing ? new Set([departing]) : null;
      const actors = [];
      for (const guest of guests ?? []) {
        guest.storage.stop();
        if (targets?.has(guest.id)) {
          if (guest.present()) actors.push(guest.actor);
          else guest.stop();
        }
      }
      return departing instanceof Set ? actors : actors[0];
    },
    stop(departing) {
      if (stopped) return undefined;
      stopped = true;
      const targets = departing instanceof Set ? departing : departing ? new Set([departing]) : null;
      const actors = [];
      for (const guest of guests ?? []) {
        // Capture where the guest sits before stopping its playback clears the seat.
        guest.storage.stop();
        if (targets?.has(guest.id) && guest.present()) actors.push(guest.actor);
        else guest.stop();
      }
      return departing instanceof Set ? actors : actors[0];
    },
    dispose() {
      stopped = true;
      bindingAbort.abort();
      for (const guest of guests ?? []) guest.dispose();
      guests = [];
      for (const box of choices.splice(0)) box.parentElement?.remove?.();
      syncChoicesVisibility();
      resetAudience();
    },
  };
}
