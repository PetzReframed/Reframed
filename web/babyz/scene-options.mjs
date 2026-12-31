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
  }),
]);

export function activeBabyzRoom(doc) {
  const shown = doc?.querySelector?.("section.house-room:not([hidden])");
  if (shown?.dataset?.room) return shown.dataset.room;
  const scene = doc?.querySelector?.(".scene[data-room]");
  return scene?.dataset?.room ?? "Playroom";
}

export function bindBabyzSceneMenu(doc, {
  storage = null,
  t = (key, fallback) => fallback ?? key,
  hideMenu = menu => menu?.hidePopover?.(),
  onChange = () => {},
} = {}) {
  const state = {};
  for (const item of BABYZ_SCENE_ITEMS) {
    let enabled = false;
    try {
      enabled = storage?.getItem?.(item.key) === "true";
    } catch {
      enabled = doc?.documentElement?.dataset?.[item.dataset] === "true";
    }
    state[item.id] = enabled;
  }

  function applyDataset(item, enabled) {
    const dataset = doc?.documentElement?.dataset;
    if (dataset) {
      if (enabled) dataset[item.dataset] = "true";
      else delete dataset[item.dataset];
    }
    if (item.id === "butterflies" && enabled) {
      for (const node of doc?.querySelectorAll?.("[data-butterfly]") ?? []) node.remove();
    }
  }

  for (const item of BABYZ_SCENE_ITEMS) applyDataset(item, state[item.id]);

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
        set(item.id, !state[item.id]);
        hideMenu(menu);
      });
      menu.appendChild(button);
      buttons.set(item.id, button);
    }
  }

  function syncMenu(room = activeBabyzRoom(doc)) {
    let visibleCount = 0;
    for (const item of BABYZ_SCENE_ITEMS) {
      const button = buttons.get(item.id);
      if (!button) continue;
      const inRoom = item.rooms.includes(room);
      button.hidden = !inRoom;
      button.setAttribute("aria-checked", String(Boolean(state[item.id])));
      button.textContent = t(item.labelKey) !== item.labelKey ? t(item.labelKey) : item.fallbackLabel;
      if (inRoom) visibleCount++;
    }
    if (heading) heading.hidden = visibleCount === 0;
  }

  function set(id, value) {
    const item = BABYZ_SCENE_ITEMS.find(entry => entry.id === id);
    if (!item) throw new TypeError(`Unknown Babyz scene option: ${id}`);
    const next = Boolean(value);
    state[id] = next;
    applyDataset(item, next);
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
    get: id => Boolean(state[id]),
    set,
    snapshot: () => ({...state}),
    syncMenu,
    retranslate: () => syncMenu(),
  });
  if (doc) doc.babyzSceneOptions = api;
  return api;
}
