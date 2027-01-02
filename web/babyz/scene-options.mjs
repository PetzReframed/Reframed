// Per-room Scene menu switches for Babyz Reframed, matching Petz Reframed's Scene menu.
import {
  BABYZ_BUBBLES_OFF_KEY,
  BABYZ_ROOMS,
  BABYZ_SCENE_BUNNY_KEY,
  BABYZ_SCENE_BUTTERFLIES_KEY,
  BABYZ_SCENE_FAUCET_DRIP_KEY,
  BABYZ_SCENE_FRIDGE_HUM_KEY,
  BABYZ_SCENE_YARD_NOISES_KEY,
} from "./storage.mjs";

const BUTTERFLY_ROOMS = Object.freeze(["Nursery", "Attic", "Family Room", "Playroom", "Back Yard"]);

export const BABYZ_SCENE_ITEMS = Object.freeze([
  Object.freeze({
    id: "butterflies",
    buttonId: "babyz-scene-butterflies",
    key: BABYZ_SCENE_BUTTERFLIES_KEY,
    dataset: "babyzDisableButterflies",
    labelKey: "babyz.scene.disableButterflies",
    fallbackLabel: "Disable Butterflies",
    rooms: BUTTERFLY_ROOMS,
  }),
  Object.freeze({
    id: "bunny",
    buttonId: "babyz-scene-bunny",
    key: BABYZ_SCENE_BUNNY_KEY,
    dataset: "babyzDisableBunny",
    labelKey: "babyz.scene.disableBunny",
    fallbackLabel: "Disable Bunny",
    rooms: Object.freeze(["Back Yard"]),
  }),
  Object.freeze({
    id: "yardNoises",
    buttonId: "babyz-scene-yard-noises",
    key: BABYZ_SCENE_YARD_NOISES_KEY,
    dataset: "babyzDisableYardNoises",
    labelKey: "babyz.scene.disableOutdoorNoises",
    fallbackLabel: "Disable Outdoor Noises",
    rooms: Object.freeze(["Back Yard"]),
  }),
  Object.freeze({
    id: "faucetDrip",
    buttonId: "babyz-scene-faucet-drip",
    key: BABYZ_SCENE_FAUCET_DRIP_KEY,
    dataset: "babyzDisableFaucetDrip",
    labelKey: "menu.scene.leakingFaucet",
    fallbackLabel: "Disable Leaking Faucet",
    rooms: Object.freeze(["Kitchen"]),
  }),
  Object.freeze({
    id: "fridgeHum",
    buttonId: "babyz-scene-fridge-hum",
    key: BABYZ_SCENE_FRIDGE_HUM_KEY,
    dataset: "babyzDisableFridgeHum",
    labelKey: "babyz.scene.disableFridgeHum",
    fallbackLabel: "Disable Refrigerator Hum",
    rooms: Object.freeze(["Kitchen"]),
  }),
  Object.freeze({
    id: "bubblesOff",
    buttonId: "babyz-scene-bubbles-off",
    key: BABYZ_BUBBLES_OFF_KEY,
    dataset: "bubblesOff",
    labelKey: "babyz.general.bubblesOff",
    fallbackLabel: "Turn Off Bubbles",
    rooms: BABYZ_ROOMS,
    perRoom: true,
  }),
]);

export function activeBabyzRoom(doc) {
  const shown = doc?.querySelector?.("section.house-room:not([hidden])");
  if (shown?.dataset?.room) return shown.dataset.room;
  const scene = doc?.querySelector?.(".scene[data-room]");
  return scene?.dataset?.room ?? "Playroom";
}

function readPerRoomBubbles(storage, doc) {
  const byRoom = {};
  for (const room of BABYZ_ROOMS) byRoom[room] = false;
  let raw = null;
  try {
    raw = storage?.getItem?.(BABYZ_BUBBLES_OFF_KEY) ?? null;
  } catch {
    raw = null;
  }
  if (raw === "true") {
    for (const room of BABYZ_ROOMS) byRoom[room] = true;
    return byRoom;
  }
  if (raw && raw !== "false") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const room of BABYZ_ROOMS) {
          if (typeof parsed[room] === "boolean") byRoom[room] = parsed[room];
        }
        return byRoom;
      }
    } catch {
      // Fall back to default false map if unreadable.
    }
  }
  if (raw === null && doc?.documentElement?.dataset?.bubblesOff === "true") {
    byRoom[activeBabyzRoom(doc)] = true;
  }
  return byRoom;
}

function serializePerRoomBubbles(byRoom) {
  const record = {};
  for (const room of BABYZ_ROOMS) {
    if (byRoom[room] === true) record[room] = true;
  }
  return JSON.stringify(record);
}

export function bindBabyzSceneMenu(doc, {
  storage = null,
  t = (key, fallback) => fallback ?? key,
  hideMenu = menu => menu?.hidePopover?.(),
  onChange = () => {},
} = {}) {
  const state = {};
  const bubblesByRoom = readPerRoomBubbles(storage, doc);
  for (const item of BABYZ_SCENE_ITEMS) {
    if (item.perRoom) {
      state[item.id] = Boolean(bubblesByRoom[activeBabyzRoom(doc)]);
      continue;
    }
    let enabled = false;
    try {
      enabled = storage?.getItem?.(item.key) === "true";
    } catch {
      enabled = doc?.documentElement?.dataset?.[item.dataset] === "true";
    }
    state[item.id] = enabled;
  }

  function applySceneRoomBubbles(room, enabled) {
    const scenes = doc?.querySelectorAll?.(`section.house-room[data-room="${room}"] .scene, .scene[data-room="${room}"]`) ?? [];
    for (const scene of scenes) {
      if (!scene?.dataset) continue;
      if (enabled) scene.dataset.bubblesOff = "true";
      else delete scene.dataset.bubblesOff;
    }
  }

  function applyDataset(item, enabled, room = activeBabyzRoom(doc)) {
    const dataset = doc?.documentElement?.dataset;
    if (item.perRoom) {
      applySceneRoomBubbles(room, enabled);
      if (dataset && room === activeBabyzRoom(doc)) {
        if (enabled) dataset[item.dataset] = "true";
        else delete dataset[item.dataset];
      }
      return;
    }
    if (dataset) {
      if (enabled) dataset[item.dataset] = "true";
      else delete dataset[item.dataset];
    }
    if (item.id === "butterflies" && enabled) {
      for (const node of doc?.querySelectorAll?.("[data-butterfly]") ?? []) node.remove();
    }
  }

  for (const room of BABYZ_ROOMS) applySceneRoomBubbles(room, Boolean(bubblesByRoom[room]));
  for (const item of BABYZ_SCENE_ITEMS) {
    const currentRoom = activeBabyzRoom(doc);
    applyDataset(item, item.perRoom ? Boolean(bubblesByRoom[currentRoom]) : state[item.id], currentRoom);
  }

  const menu = doc?.getElementById?.("house-scene-menu");
  const heading = doc?.querySelector?.('#house-toolbar nav button[popovertarget="house-scene-menu"]');
  const buttons = new Map();

  if (menu) {
    menu.textContent = "";
    for (const item of BABYZ_SCENE_ITEMS) {
      const button = doc.createElement("button");
      button.type = "button";
      button.id = item.buttonId;
      button.setAttribute("role", "menuitemcheckbox");
      button.setAttribute("aria-checked", String(state[item.id]));
      button.textContent = t(item.labelKey) !== item.labelKey ? t(item.labelKey) : item.fallbackLabel;
      button.addEventListener("click", () => {
        const room = activeBabyzRoom(doc);
        set(item.id, !get(item.id, room), room);
        hideMenu(menu);
      });
      menu.appendChild(button);
      buttons.set(item.id, button);
    }
  }

  function get(id, room = activeBabyzRoom(doc)) {
    const item = BABYZ_SCENE_ITEMS.find(entry => entry.id === id);
    if (item?.perRoom) return Boolean(bubblesByRoom[room]);
    return Boolean(state[id]);
  }

  function syncMenu(room = activeBabyzRoom(doc)) {
    state.bubblesOff = Boolean(bubblesByRoom[room]);
    const dataset = doc?.documentElement?.dataset;
    if (dataset) {
      if (state.bubblesOff) dataset.bubblesOff = "true";
      else delete dataset.bubblesOff;
    }
    let visibleCount = 0;
    for (const item of BABYZ_SCENE_ITEMS) {
      const button = buttons.get(item.id);
      if (!button) continue;
      const inRoom = item.rooms.includes(room);
      const checked = item.perRoom ? Boolean(bubblesByRoom[room]) : Boolean(state[item.id]);
      button.hidden = !inRoom;
      button.setAttribute("aria-checked", String(checked));
      button.textContent = t(item.labelKey) !== item.labelKey ? t(item.labelKey) : item.fallbackLabel;
      if (inRoom) visibleCount++;
    }
    if (heading) heading.hidden = visibleCount === 0;
  }

  function set(id, value, room = activeBabyzRoom(doc)) {
    const item = BABYZ_SCENE_ITEMS.find(entry => entry.id === id);
    if (!item) throw new TypeError(`Unknown Babyz scene option: ${id}`);
    const next = Boolean(value);
    if (item.perRoom) {
      bubblesByRoom[room] = next;
      if (room === activeBabyzRoom(doc)) state[id] = next;
      applyDataset(item, next, room);
      try {
        storage?.setItem?.(item.key, serializePerRoomBubbles(bubblesByRoom));
      } catch {
        // Keep session scene option when storage is unavailable.
      }
      if (room === activeBabyzRoom(doc)) {
        const button = buttons.get(id);
        if (button) button.setAttribute("aria-checked", String(next));
      }
      const EventCtor = doc?.defaultView?.CustomEvent ?? CustomEvent;
      doc?.dispatchEvent?.(new EventCtor("babyz-scene-options-change", {
        detail: {id, room, enabled: next, state: {...state}, bubblesByRoom: {...bubblesByRoom}},
      }));
      onChange(id, next, room);
      return next;
    }
    state[id] = next;
    applyDataset(item, next, room);
    try {
      storage?.setItem?.(item.key, String(next));
    } catch {
      // Keep session scene option when storage is unavailable.
    }
    const button = buttons.get(id);
    if (button) button.setAttribute("aria-checked", String(next));
    const EventCtor = doc?.defaultView?.CustomEvent ?? CustomEvent;
    doc?.dispatchEvent?.(new EventCtor("babyz-scene-options-change", {detail: {id, enabled: next, state: {...state}}}));
    onChange(id, next);
    return next;
  }

  syncMenu();
  for (const eventName of ["babyz-room-enter", "babyz-house-visit", "babyz-house-reselect"]) {
    doc?.addEventListener?.(eventName, event => syncMenu(event?.detail?.room ?? activeBabyzRoom(doc)));
  }

  const api = Object.freeze({
    get,
    set,
    snapshot: () => ({...state, bubblesByRoom: {...bubblesByRoom}}),
    syncMenu,
    retranslate: () => syncMenu(),
  });
  if (doc) doc.babyzSceneOptions = api;
  return api;
}
