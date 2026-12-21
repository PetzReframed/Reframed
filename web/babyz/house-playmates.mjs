import {ADOPTION_PREFIX, houseBabies} from "./storage.mjs";

// Only the selection lives in this tab. Care, clothes and learned words belong to the individual adoption.
const KEY = "babyz:playmates";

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
export function playmateScope(mainDocument, pose, prefix) {
  const nodes = new Map([["room-entry-pose", pose], ["pose-gaze", null], ["babyz-lesson", null]]);
  for (const id of ["babyz-storage", "baby-live", "baby-eyes", "baby-scripts", "baby-care", "baby-energy", "held-audio"]) {
    nodes.set(id, mainDocument.createElement("output"));
  }
  nodes.get("babyz-storage").dataset.room = "Playroom";
  let frame;
  const doc = Object.assign(new EventTarget(), {
    mainDocument, prefix, defaultView: mainDocument.defaultView,
    visible: () => pose.getAttribute("display") !== "none" && !pose.closest("[hidden]"),
    setFrameResolver(resolve) { frame = resolve; },
    getElementById(id) {
      if (nodes.has(id)) return nodes.get(id);
      return frame?.(id) ?? mainDocument.getElementById(id);
    },
    querySelectorAll(selector) {
      return selector.includes("[data-house-baby]") ? [pose] : mainDocument.querySelectorAll(selector);
    },
    createElementNS: (ns, name) => mainDocument.createElementNS(ns, name),
  });
  for (const type of ["babyz-event-to-all", "babyz-voice-word", "babyz-voice-sound"]) {
    mainDocument.addEventListener(type, event => {
      if (doc.visible()) doc.dispatchEvent(new CustomEvent(type, {detail: event.detail}));
    });
  }
  return doc;
}

function join(doc, original, bind, id, index, count) {
  const prefix = "playmate" + index + "-";
  const layer = original.ownerSVGElement.cloneNode(false);
  const pose = original.cloneNode(false);
  pose.removeAttribute("id");
  pose.dataset.adoptionId = id;
  for (const field of ["turn", "roll", "held", "heldBall", "layers", "selectedBall"]) delete pose.dataset[field];
  layer.dataset.playmate = pose.dataset.playmate = pose.dataset.houseBaby = prefix;
  pose.setAttribute("href", "#" + prefix + "entry-reference-0");
  pose.setAttribute("display", "none");
  layer.append(pose);
  const actor = playmateScope(doc, pose, prefix);
  const storage = bind(actor, id);
  if (!storage) return null;
  layer.setAttribute("aria-label", actor.getElementById("babyz-storage").dataset.adoptionName);
  original.ownerSVGElement.parentNode.append(layer);
  doc.dispatchEvent(new CustomEvent("babyz-bind-live-playmate", {detail: {doc: actor, prefix}}));
  const detail = {doc: actor, pose, index, count};
  doc.dispatchEvent(new CustomEvent("babyz-bind-playmate", {detail}));
  const {binding} = detail;
  if (!binding) {
    layer.remove();
    storage.stop();
    return null;
  }
  return {storage, binding};
}

export function bindHousePlaymates(doc, {storage, getSession, first, active, reload, show, flushProgress, bind}) {
  const form = doc.getElementById("babyz-playmates");
  if (!form || !active || active.save) return;
  const options = doc.getElementById("babyz-playmates-list");
  const eligible = new Map();
  try {
    for (const [id, name] of houseBabies(storage, first)) {
      if (id !== active.id && storage.getItem(ADOPTION_PREFIX + id) !== null) eligible.set(id, name);
    }
  } catch {
    // A blocked storage read should leave the current baby playable.
    return;
  }
  if (!eligible.size) return;
  const ids = selected(getSession, active.id, eligible);
  const choices = [];
  for (const [id, name] of eligible) {
    const label = doc.createElement("label"), box = doc.createElement("input");
    box.type = "checkbox";
    box.value = id;
    box.checked = ids.includes(id);
    label.append(box, name);
    options.append(label);
    choices.push(box);
  }
  form.closest("details").hidden = false;
  const checked = () => choices.filter(box => box.checked).map(box => box.value);
  function refresh() {
    const full = checked().length >= 2;
    for (const box of choices) box.disabled = full && !box.checked;
  }
  form.addEventListener("change", refresh);
  refresh();
  form.addEventListener("submit", event => {
    event.preventDefault();
    const picked = checked();
    if (picked.length > 2) return;
    try {
      flushProgress();
    } catch (error) {
      show(error.message);
      return;
    }
    try {
      const session = getSession();
      if (picked.length) session.setItem(KEY, JSON.stringify({active: active.id, ids: picked}));
      else session.removeItem(KEY);
    } catch {
      show("Allow session storage to choose Playroom playmates.");
      return;
    }
    reload();
  });
  if (!ids.length) return;
  let guests, playing = false, stopped = false;
  function visit() {
    const original = doc.querySelector('section[data-room="Playroom"] use[data-house-baby=""]');
    if (stopped || !original) return;
    const here = !original.closest("[hidden]");
    if (here === playing) return;
    playing = here;
    if (!guests) {
      guests = ids.map((id, i) => join(doc, original, bind, id, i + 1, ids.length + 1)).filter(Boolean);
      if (guests.length < ids.length) show("A playmate could not join. Check the saved babies and choose again.");
    }
    for (const {binding} of guests) {
      if (here) binding.start();
      else binding.stop();
    }
  }
  // Wait for the primary actor to finish binding all seven rooms before adding places to the scene.
  doc.addEventListener("DOMContentLoaded", visit, {once: true});
  doc.addEventListener("babyz-room-enter", visit);
  doc.addEventListener("babyz-house-visit", visit);
  return {
    flushProgress() { for (const guest of guests ?? []) guest.storage.flushProgress(); },
    stop() {
      stopped = true;
      for (const guest of guests ?? []) guest.storage.stop();
    },
  };
}
