// Unit tests for Babyz Reframed menu & options parity: simulation clock, 5-category Sound Options
// and legacy migration, Behavior Options goal veto & offline care switches, Keybind Options & menu
// bar shortcut, per-room Scene menu, Debug Options & scoped resets, About/Licence dialogs, and
// Babyz crash/bug report validation.
import assert from "node:assert/strict";
import test from "node:test";
import {
  BABYZ_BEHAVIOR_GOALS,
  buildBabyzBehaviorPanel,
  createBabyzBehaviorSettings,
} from "../../web/babyz/behavior-options.mjs";
import {syncHelpMenu, syncOptionsMenu} from "../../web/babyz/classic-menubar.mjs";
import {collectBabyzGeometry, collectGeometryBoxes, createBabyzDebugController} from "../../web/babyz/debug-options.mjs";
import {bindDrawOrder} from "../../web/babyz/draw-order.mjs";
import {createBabyzSimulationClock} from "../../web/babyz/game-speed.mjs";
import {bindBabyzHelpDialogs} from "../../web/babyz/help-dialogs.mjs";
import {
  BABYZ_KEYBIND_DEFAULTS,
  createBabyzKeybindSettings,
  validateBabyzKeybinds,
} from "../../web/babyz/keybind-options.mjs";
import {bindBabyzMenuBarShortcut} from "../../web/babyz/options-panels.mjs";
import {createRecordAudio} from "../../web/babyz/record-audio.mjs";
import {BABYZ_SCENE_ITEMS, bindBabyzSceneMenu} from "../../web/babyz/scene-options.mjs";
import {BABYZ_SOUND_CHANNELS, createBabyzSoundController} from "../../web/babyz/sound-options.mjs";
import {
  BABYZ_AREA_KEY,
  BABYZ_BUBBLES_OFF_KEY,
  BABYZ_SOUND_KEY,
  BABYZ_SOUND_OUTPUT_KEY,
  BABYZ_STORAGE_PREFIX,
  BABYZ_TIPS_KEY,
  HOUSE_BABY_KEY,
  IMPORT_PREFIX,
  babyzClothesKey,
  babyzPreferenceStorage,
  keepBaby,
  readKeptBaby,
  resetBabyzRoomsAndSettings,
} from "../../web/babyz/storage.mjs";
import {createBrowserErrorReport, sanitizeBrowserErrorText} from "../../web/shared/browser-error-report.js";
import {createBrowserI18n} from "../../web/shared/browser-i18n.js";
import {browserLatestWrites} from "../../web/shared/browser-options-panels.js";
import {BROWSER_BACKGROUND_MUTE_KEY} from "../../web/shared/browser-sound-output.js";
import {BABY_NAMES, fullBaby, memoryStorage, sha256} from "./kept-baby-fixture.mjs";

test("simulation clock scales virtual time across speed steps, pauses cleanly and steps one 30 ms tick", () => {
  let realNow = 1000;
  const scheduled = new Map();
  let nextRealId = 0;
  const base = {
    performance: {now: () => realNow},
    setTimeout(fn, delay) {
      const id = ++nextRealId;
      scheduled.set(id, {fn, delay});
      return id;
    },
    clearTimeout(id) {
      scheduled.delete(id);
    },
  };

  const {clock, control} = createBabyzSimulationClock(base);
  assert.equal(control.rate, 1);
  assert.equal(control.paused, false);
  assert.equal(control.tick, 0);

  let fired = 0;
  clock.setTimeout(() => { fired++; }, 30);
  assert.equal(scheduled.size, 1);
  assert.equal([...scheduled.values()][0].delay, 30);

  // Doubling speed halves real delay for the remaining virtual duration.
  realNow = 1010;
  control.setRate(2);
  assert.equal(clock.performance.now(), 1010);
  assert.equal(Math.round([...scheduled.values()][0].delay), 10);

  // Pausing cancels underlying host timers without losing pending simulation work.
  control.pause();
  assert.equal(control.paused, true);
  assert.equal(scheduled.size, 0);
  realNow = 5000;
  assert.equal(clock.performance.now(), 1010, "virtual clock stands still while paused");
  assert.equal(fired, 0);

  // Step One Tick advances virtual time by 30 ms (to 1040) and fires due tasks in order.
  const tickAfterStep = control.stepOneTick();
  assert.equal(fired, 1);
  assert.equal(clock.performance.now(), 1040);
  assert.equal(tickAfterStep, 1);

  // Resuming restores the previous non-zero speed (2x).
  control.resume();
  assert.equal(control.paused, false);
  assert.equal(control.rate, 2);

  // Constructors and static namespaces stay unbound while lowercase host methods bind to base.
  class FakeObserver {
    constructor(cb) { this.cb = cb; }
  }
  const hostBase = {
    ...base,
    Date,
    MutationObserver: FakeObserver,
    Audio: class { constructor(src) { this.src = src; } },
    AudioContext: class {},
    webkitAudioContext: class {},
    token: "window-host",
    matchMedia(query) {
      assert.equal(this, hostBase);
      return {media: query, matches: false};
    },
  };
  const {clock: hostClock} = createBabyzSimulationClock(hostBase);
  assert.equal(hostClock.Date, Date);
  assert.equal(typeof hostClock.Date.now(), "number");
  assert.ok(new hostClock.MutationObserver(() => {}) instanceof FakeObserver);
  assert.equal(new hostClock.Audio("clip.wav").src, "clip.wav");
  assert.ok(new hostClock.AudioContext());
  assert.ok(new hostClock.webkitAudioContext());
  const detachedMatchMedia = hostClock.matchMedia;
  assert.equal(detachedMatchMedia("(prefers-reduced-motion: reduce)").media, "(prefers-reduced-motion: reduce)");
});

test("5-category Sound Options routes clips, adjusts MIDI record gain and migrates legacy babyz:sound", () => {
  const storage = memoryStorage();
  storage.setItem(BABYZ_SOUND_KEY, JSON.stringify({on: true, area: false, front: true}));

  const doc = new EventTarget();
  const view = new EventTarget();
  let focused = true;
  Object.assign(doc, {
    defaultView: view,
    hidden: false,
    visibilityState: "visible",
    hasFocus: () => focused,
  });

  const controller = createBabyzSoundController(doc, storage);
  assert.equal(controller.channels.length, 5);
  assert.deepEqual(
    BABYZ_SOUND_CHANNELS.map(c => c.id),
    ["pets", "effects", "ambience", "music", "interface"],
  );

  // Legacy migration: area=false -> ambienceVolume=0, front=true -> backgroundMute=true.
  const migrated = controller.sound.snapshot();
  assert.equal(migrated.muted, false);
  assert.equal(migrated.ambienceVolume, 0);
  assert.equal(migrated.petsVolume, 100);
  assert.equal(controller.sound.backgroundMute.enabled(), true);
  assert.equal(babyzPreferenceStorage(storage).getItem(BROWSER_BACKGROUND_MUTE_KEY), "true");
  assert.ok(storage.getItem(BABYZ_SOUND_OUTPUT_KEY));

  function spawnClip(group) {
    const audio = Object.assign(new EventTarget(), {muted: false, volume: 1});
    doc.dispatchEvent(new CustomEvent("babyz-audio", {detail: {audio, group}}));
    audio.dispatchEvent(new Event("play"));
    return audio;
  }

  const babyVoice = spawnClip("pets");
  const toyDrop = spawnClip("effect");
  const sinkWater = spawnClip("area");
  const navClick = spawnClip("interface");

  assert.equal(sinkWater.muted, true);
  assert.equal(sinkWater.volume, 0);
  assert.equal(babyVoice.muted, false);
  assert.equal(babyVoice.volume, 1);

  controller.sound.apply({volume: 50, petsVolume: 80, effectsVolume: 40, ambienceVolume: 100, interfaceVolume: 20});
  assert.equal(Math.round(babyVoice.volume * 100), 40);
  assert.equal(Math.round(toyDrop.volume * 100), 20);
  assert.equal(Math.round(sinkWater.volume * 100), 50);
  assert.equal(sinkWater.muted, false);
  assert.equal(Math.round(navClick.volume * 100), 10);

  // Background mute silences all active clips on blur and restores on focus.
  focused = false;
  view.dispatchEvent(new Event("blur"));
  assert.equal(babyVoice.muted, true);
  assert.equal(toyDrop.muted, true);
  focused = true;
  view.dispatchEvent(new Event("focus"));
  assert.equal(babyVoice.muted, false);

  // Synthesized MIDI record audio supports live .volume and .muted scaling.
  let outputGain = null;
  const audioClock = {
    setTimeout: () => 1,
    clearTimeout() {},
    AudioContext: class {
      constructor() {
        this.currentTime = 0;
        this.state = "running";
        this.destination = {};
      }
      createGain() {
        outputGain = {gain: {value: 1}, connect() {}, disconnect() {}};
        return outputGain;
      }
      resume() { return Promise.resolve(); }
      close() { return Promise.resolve(); }
    },
  };
  const record = createRecordAudio({duration: 5, notes: []}, audioClock);
  record.volume = 0.35;
  assert.equal(record.volume, 0.35);
  void record.play();
  assert.equal(outputGain.gain.value, 0.35);
  record.muted = true;
  assert.equal(outputGain.gain.value, 0);
  record.muted = false;
  assert.equal(outputGain.gain.value, 0.35);
});

test("Behavior Options enforces always-on care locks, persists unticked goals and extra offline switches", () => {
  const storage = memoryStorage();
  const doc = {};
  const behavior = createBabyzBehaviorSettings({storage, doc});

  assert.equal(doc.babyzBehaviorAllowed(0), true);
  assert.equal(doc.babyzBehaviorAllowed(7), true);

  // Attempt to disable both unlocked goals (0 Babble, 27 Dance To Music) and locked care goals (7 Eat, 32 Sleep).
  const updated = behavior.apply({
    off: [27, 0, 7, 32],
    switches: {preventOfflineIllness: true, preventOfflineDrift: true},
  });
  assert.deepEqual(updated.off, [0, 27], "locked core care goals stay enabled");
  assert.equal(doc.babyzBehaviorAllowed(0), false);
  assert.equal(doc.babyzBehaviorAllowed(27), false);
  assert.equal(doc.babyzBehaviorAllowed(7), true);
  assert.equal(doc.babyzBehaviorAllowed(32), true);
  assert.deepEqual(updated.switches, {preventOfflineIllness: true, preventOfflineDrift: true});

  // Reloading from storage preserves both off goals and extra switches.
  const reloaded = createBabyzBehaviorSettings({storage});
  assert.deepEqual(reloaded.snapshot(), {
    off: [0, 27],
    switches: {preventOfflineIllness: true, preventOfflineDrift: true},
  });
  assert.ok(BABYZ_BEHAVIOR_GOALS.some(goal => goal.group === "started" && goal.id === 27));
  assert.ok(typeof buildBabyzBehaviorPanel({behavior, i18n: createBrowserI18n(), browserLatestWrites}).build === "function");
});

test("Keybind Options remaps camera, menu bar and toy car controls and rejects duplicate keys", () => {
  const storage = memoryStorage();
  const doc = Object.assign(new EventTarget(), {
    body: {dataset: {}},
    querySelector: () => null,
  });
  const keybinds = createBabyzKeybindSettings({storage, doc});
  assert.deepEqual(keybinds.snapshot(), BABYZ_KEYBIND_DEFAULTS);
  assert.equal(doc.body.dataset.menuShortcut, "KeyM");
  assert.equal(doc.body.dataset.photoShortcut, "Space");

  assert.throws(
    () => validateBabyzKeybinds({...BABYZ_KEYBIND_DEFAULTS, photo: "KeyM"}),
    /Each key can be assigned to only one control/,
  );

  keybinds.apply({
    photo: "KeyP",
    menu: "KeyH",
    up: "KeyW",
    down: "KeyS",
    left: "KeyA",
    right: "KeyD",
  });
  assert.equal(keybinds.matches("photo", {code: "KeyP"}), true);
  assert.equal(keybinds.matches("photo", {code: "Space"}), false);
  assert.equal(keybinds.carDirectionForEvent({code: "KeyW"}), "ArrowUp");
  assert.equal(keybinds.carDirectionForEvent({code: "KeyA"}), "ArrowLeft");

  // Menu bar visibility shortcut toggles #house-toolbar and syncs #babyz-house[data-toolbar-hidden].
  const bar = {hidden: false, style: {display: "flex"}};
  const houseAttrs = new Map();
  const house = {
    hasAttribute: name => houseAttrs.has(name),
    setAttribute: (name, value) => houseAttrs.set(name, String(value)),
    removeAttribute: name => houseAttrs.delete(name),
  };
  let closedMenus = 0;
  const menuSwitch = bindBabyzMenuBarShortcut(doc, {
    bar,
    house,
    storage,
    keybinds,
    closeMenus: () => { closedMenus++; },
  });
  assert.equal(menuSwitch.visible, true);
  assert.equal(house.hasAttribute("data-toolbar-hidden"), false);

  const pressMenuKey = () => {
    const keyEvent = new Event("keydown", {cancelable: true});
    Object.defineProperties(keyEvent, {
      code: {value: "KeyH"},
      target: {value: {closest: () => null}},
    });
    doc.dispatchEvent(keyEvent);
    return keyEvent;
  };
  const keyEvent = pressMenuKey();
  assert.equal(keyEvent.defaultPrevented, true);
  assert.equal(menuSwitch.visible, false);
  assert.equal(bar.hidden, true);
  assert.equal(house.hasAttribute("data-toolbar-hidden"), true);
  assert.equal(closedMenus, 1);
  assert.equal(storage.getItem("babyz:petz-port.menu-bar-visible"), "false");

  // If the Carrying Case hides #house-toolbar after it was shown, a single shortcut press restores it.
  menuSwitch.show(true);
  house.setAttribute("data-toolbar-hidden", "true");
  bar.hidden = true;
  bar.style.display = "none";
  pressMenuKey();
  assert.equal(menuSwitch.visible, true);
  assert.equal(bar.hidden, false);
  assert.equal(bar.style.display, "flex");
  assert.equal(house.hasAttribute("data-toolbar-hidden"), false);
});

test("Scene menu adapts room-specific switches across rooms and syncs Turn Off Bubbles", () => {
  const storage = memoryStorage();
  const i18n = createBrowserI18n();
  const menuChildren = [];
  const docListeners = new Map();
  let activeRoom = "Kitchen";

  const makeBtn = () => {
    const attrs = new Map();
    const listeners = new Map();
    return {
      tagName: "BUTTON",
      id: "",
      hidden: false,
      textContent: "",
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      addEventListener(type, fn) { listeners.set(type, fn); },
      click() { listeners.get("click")?.(); },
    };
  };

  const sceneMenuEl = {
    textContent: "",
    appendChild(child) { menuChildren.push(child); },
    hidePopover() {},
  };
  const heading = {hidden: false};
  const doc = {
    documentElement: {dataset: {}},
    createElement: () => makeBtn(),
    getElementById: id => (id === "house-scene-menu" ? sceneMenuEl : null),
    querySelector: sel => {
      if (sel === "section.house-room:not([hidden])") return {dataset: {room: activeRoom}};
      if (sel.includes("house-scene-menu")) return heading;
      return null;
    },
    querySelectorAll: () => [],
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    dispatchEvent(event) {
      for (const fn of docListeners.get(event.type) ?? []) fn(event);
    },
  };

  const scene = bindBabyzSceneMenu(doc, {storage, t: i18n.t});
  assert.equal(menuChildren.length, BABYZ_SCENE_ITEMS.length);

  const visibleLabels = () => menuChildren.filter(b => !b.hidden).map(b => b.textContent);
  assert.deepEqual(visibleLabels(), [
    "Disable Leaking Faucet",
    "Disable Refrigerator Hum",
    "Turn Off Bubbles",
  ]);

  // Move to Back Yard -> Butterflies, Bunny, Outdoor Noises, Bubbles.
  activeRoom = "Back Yard";
  doc.dispatchEvent(new CustomEvent("babyz-room-enter", {detail: {room: "Back Yard"}}));
  assert.deepEqual(visibleLabels(), [
    "Disable Butterflies",
    "Disable Bunny",
    "Disable Outdoor Noises",
    "Turn Off Bubbles",
  ]);

  // Move to Clothes Closet -> only Turn Off Bubbles.
  activeRoom = "Clothes Closet";
  doc.dispatchEvent(new CustomEvent("babyz-room-enter", {detail: {room: "Clothes Closet"}}));
  assert.deepEqual(visibleLabels(), ["Turn Off Bubbles"]);

  // Clicking Turn Off Bubbles updates dataset and per-room babyz:bubbles-off storage for Clothes Closet only.
  menuChildren.find(b => b.id === "babyz-scene-bubbles-off").click();
  assert.equal(scene.get("bubblesOff"), true);
  assert.equal(scene.get("bubblesOff", "Clothes Closet"), true);
  assert.equal(scene.get("bubblesOff", "Playroom"), false);
  assert.equal(doc.documentElement.dataset.bubblesOff, "true");
  assert.deepEqual(JSON.parse(storage.getItem(BABYZ_BUBBLES_OFF_KEY)), {"Clothes Closet": true});

  // Moving to Playroom restores Playroom's independent bubbles state (enabled / unchecked).
  activeRoom = "Playroom";
  doc.dispatchEvent(new CustomEvent("babyz-room-enter", {detail: {room: "Playroom"}}));
  assert.equal(scene.get("bubblesOff"), false);
  assert.equal(doc.documentElement.dataset.bubblesOff, undefined);
});

test("Debug Options diagnostics omit baby names and Reset Rooms keeps adopted babies while clearing settings", async () => {
  const storage = memoryStorage();
  const session = memoryStorage();
  const save = fullBaby({role: "kept"});
  const babyId = await sha256(save);
  keepBaby(storage, babyId, {room: "Kitchen", save});
  storage.setItem(IMPORT_PREFIX + babyId, "");
  storage.setItem(HOUSE_BABY_KEY, babyId);
  storage.setItem(babyzClothesKey(babyId), JSON.stringify({worn: ["Red Hat"]}));
  const bookKey = `${BABYZ_STORAGE_PREFIX}book:${BABY_NAMES.kept}`;
  storage.setItem(bookKey, JSON.stringify({version: 2, pages: []}));
  storage.setItem(BABYZ_AREA_KEY, "Kitchen");
  storage.setItem(BABYZ_TIPS_KEY, "false");
  storage.setItem("babyz:Kitchen:faucet:LFaucet", "1");
  storage.setItem("petz-unrelated", "keep-me");

  const {control} = createBabyzSimulationClock({
    performance: {now: () => 0},
    setTimeout: () => 1,
    clearTimeout() {},
  });
  let reloaded = 0;
  const debug = createBabyzDebugController({
    doc: {
      querySelector: sel => (sel === "section.house-room:not([hidden])" ? {dataset: {room: "Kitchen"}} : null),
      getElementById: () => null,
      addEventListener() {},
    },
    storage,
    session,
    simControl: control,
    confirm: () => true,
    reload: () => { reloaded++; },
    i18n: createBrowserI18n(),
  });

  const diag = await debug.diagnosticsText();
  assert.match(diag, /Game: Babyz Reframed/);
  assert.match(diag, /Room: Kitchen/);
  assert.match(diag, /Household count: 1 at home, 0 at Grandma's/);
  assert.equal(diag.includes(BABY_NAMES.kept), false, "diagnostics must never include baby names");

  await debug.pause();
  assert.equal((await debug.status()).running, false);
  await debug.step();
  assert.equal((await debug.status()).runtime.tick, 1);

  await debug.reset("rooms");
  assert.equal(reloaded, 1);
  assert.equal(session.getItem("babyz:auto-start"), "1");
  assert.equal(storage.getItem(BABYZ_AREA_KEY), null);
  assert.equal(storage.getItem(BABYZ_TIPS_KEY), null);
  assert.equal(storage.getItem("babyz:Kitchen:faucet:LFaucet"), null);
  assert.equal(storage.getItem("petz-unrelated"), "keep-me");
  // Kept baby, wardrobe and Baby Book remain intact, and baby returns to Playroom.
  assert.ok(storage.getItem(babyzClothesKey(babyId)));
  assert.ok(storage.getItem(bookKey));
  assert.equal(readKeptBaby(storage, babyId).room, "Playroom");

  // Direct helper check on empty storage is safe.
  assert.equal(resetBabyzRoomsAndSettings(null), 0);
});

test("Options and Help menu groupers order items and hide redundant separators", () => {
  const makeNode = (tag, id = "", text = "", hidden = false, role = "") => {
    const attrs = new Map(role ? [["role", role]] : []);
    return {
      tagName: tag.toUpperCase(),
      id,
      hidden,
      textContent: text,
      style: {},
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) ?? null; },
    };
  };

  const makeMenu = buttons => {
    const byId = new Map(buttons.map(b => [b.id, b]));
    const menu = {
      id: "test-menu",
      children: [...buttons],
      contains: node => menu.children.includes(node),
      replaceChildren(...nodes) { menu.children = [...nodes]; },
    };
    const doc = {
      getElementById: id => byId.get(id) ?? null,
      createElement: tag => makeNode(tag),
    };
    return {doc, menu};
  };

  const opt = makeMenu([
    makeNode("button", "house-cleanup-button", "Clean Up"),
    makeNode("button", "babyz-debug-options", "Debug Options..."),
    makeNode("button", "babyz-keybind-options", "Keybind Options..."),
    makeNode("button", "babyz-behavior-options", "Behavior Options..."),
    makeNode("button", "babyz-options-voice-commands", "Voice Commands...", true),
    makeNode("button", "babyz-sound-options", "Sound Options..."),
    makeNode("button", "house-options-button", "General Options..."),
  ]);
  syncOptionsMenu(opt.doc, opt.menu);
  assert.deepEqual(
    opt.menu.children.filter(n => !n.hidden).map(n => (n.tagName === "HR" ? "---" : n.textContent)),
    [
      "General Options...",
      "Sound Options...",
      "Behavior Options...",
      "Keybind Options...",
      "---",
      "Debug Options...",
      "---",
      "Clean Up Toyz...",
    ],
  );

  const help = makeMenu([
    makeNode("button", "babyz-desktop-updates", "Check for Updates"),
    makeNode("button", "house-help-guide", "Babyz Guide"),
    makeNode("button", "house-licence-open", "Licence..."),
    makeNode("button", "house-about-open", "About..."),
    makeNode("button", "house-welcome-open", "Welcome..."),
    makeNode("button", "house-report-bug", "Report a Bug..."),
    makeNode("button", "house-help-open", "Babyz Help..."),
  ]);
  syncHelpMenu(help.doc, help.menu);
  assert.deepEqual(
    help.menu.children.filter(n => !n.hidden).map(n => (n.tagName === "HR" ? "---" : n.textContent)),
    [
      "Babyz Help...",
      "Report a Bug...",
      "---",
      "Welcome...",
      "---",
      "About...",
      "Licence...",
      "Babyz Guide",
      "---",
      "Check for Updates",
    ],
  );
});

test("Babyz error and bug reports include Game: Babyz, redact .baby files and allowlist Babyz rooms", () => {
  const babyFile = `${BABY_NAMES.kept}.baby`;
  const encodedBabyFile = `${encodeURIComponent(BABY_NAMES.kept)}.baby`;
  const crash = createBrowserErrorReport(new Error(`Failed loading C:\\Babyz\\Adopted\\${babyFile}`), {
    game: "babyz",
    kind: "crash",
    phase: "playing",
    runtime: "main",
    snapshot: {scene: "Clothes Closet", tick: 42},
    now: new Date(1700000000000),
  });
  assert.ok(crash.code.startsWith("RF-"));
  assert.ok(crash.text.startsWith(`Babyz Reframed error report\nCode: ${crash.code}\nGame: Babyz\n`));
  assert.match(crash.text, /Scene: Clothes Closet/);
  assert.equal(crash.text.includes(BABY_NAMES.kept), false);
  assert.equal(crash.text.includes(".baby"), false);

  const bug = createBrowserErrorReport(null, {
    game: "babyz",
    kind: "bug",
    bug: {happened: "Toy got stuck behind shelf", expected: "Falls to floor", steps: "Toss rattle"},
    phase: "playing",
    runtime: "main",
    snapshot: {scene: "Secret Custom Room", tick: 120},
    now: new Date(1700000000000),
  });
  assert.ok(bug.code.startsWith("BUG-"));
  assert.ok(bug.text.startsWith(`Babyz Reframed bug report\nCode: ${bug.code}\nGame: Babyz\n`));
  assert.match(bug.text, /Room: \[custom scene\]/);
  const cleanedUrl = sanitizeBrowserErrorText(`https://example.invalid/files/${encodedBabyFile}`);
  assert.equal(cleanedUrl.includes(encodedBabyFile), false);
  assert.equal(cleanedUrl.includes(".baby"), false);
  const cleanedLine = sanitizeBrowserErrorText(`Could not read ${babyFile}`);
  assert.equal(cleanedLine.includes(BABY_NAMES.kept), false);
  assert.equal(cleanedLine.includes(".baby"), false);
});

test("Help > About and Help > Licence dialogs render classic sections and load licence markdown", async () => {
  const makeEl = tag => {
    const attrs = new Map();
    const listeners = new Map();
    const node = {
      tagName: tag.toUpperCase(),
      id: "",
      className: "",
      textContent: "",
      hidden: false,
      disabled: false,
      tabIndex: 0,
      dataset: {},
      style: {},
      children: [],
      parentElement: null,
      isConnected: true,
      classList: {add() {}, remove() {}},
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      appendChild(child) {
        child.parentElement = node;
        node.children.push(child);
        return child;
      },
      append(...items) { for (const item of items) if (typeof item === "object") node.appendChild(item); },
      remove() {
        const idx = node.parentElement?.children.indexOf(node) ?? -1;
        if (idx >= 0) node.parentElement.children.splice(idx, 1);
        node.parentElement = null;
      },
      querySelector(sel) {
        if (sel === "legend") return node.children.find(c => c.tagName === "LEGEND") ?? null;
        return null;
      },
      addEventListener(type, fn) { listeners.set(type, fn); },
      removeEventListener() {},
      dispatchEvent(ev) { listeners.get(ev.type)?.(ev); },
      focus() {},
    };
    return node;
  };

  const view = {
    CSSStyleSheet: class {
      replaceSync(text) { this.text = text; }
    },
    addEventListener() {},
    removeEventListener() {},
  };
  const container = makeEl("main");
  const aboutBtn = makeEl("button");
  const licenceBtn = makeEl("button");
  const doc = {
    adoptedStyleSheets: [],
    defaultView: view,
    location: {protocol: "https:"},
    activeElement: aboutBtn,
    addEventListener() {},
    removeEventListener() {},
    createElement: tag => {
      const el = makeEl(tag);
      el.ownerDocument = doc;
      return el;
    },
    getElementById: id => (id === "house-about-open" ? aboutBtn : id === "house-licence-open" ? licenceBtn : null),
  };
  container.ownerDocument = doc;
  const helpPages = await import("../../web/shared/browser-help-pages.js");
  const openedLinks = [];
  const dialogs = bindBabyzHelpDialogs(doc, {
    view,
    container,
    load: async () => helpPages,
    fetch: async () => ({
      ok: true,
      status: 200,
      text: async () => "---\ntitle: Project Licence\n---\n\nMIT Licence notice and [GitHub](https://github.com/PetzReframed/Reframed).",
    }),
    openExternal: url => openedLinks.push(url),
  });

  assert.equal(licenceBtn.hidden, false);
  dialogs.openAbout();
  assert.equal(container.children.length, 1);
  assert.equal(container.children[0].dataset.babyzAbout, "true");

  await dialogs.openLicence();
  assert.equal(container.children.length, 1);
  assert.equal(container.children[0].dataset.licence, "true");
  dialogs.close();
  assert.equal(container.children.length, 0);
  assert.deepEqual(openedLinks, []);
});

test("collectGeometryBoxes includes room ledges, Dinosaur Slide fixture and Back Yard rabbit hitbox", () => {
  const surface = {dataset: {roomLedges: "12,86,120,106;505,152,785,172"}};
  const rabbit = {hidden: false, dataset: {hitRect: "920,640,1040,760"}, getAttribute: () => null};
  const chest = {dataset: {drawRect: "810,590,990,748"}, getAttribute: () => null};
  const scene = {
    dataset: {
      room: "Back Yard",
      slide: "124,250,336,465,200,320",
      seedGround: "0,312,1024,768",
    },
    querySelector(sel) {
      if (sel === "[data-room-floors]") return surface;
      if (sel === "#babyz-chest") return chest;
      return null;
    },
    querySelectorAll(sel) {
      if (sel.includes("yard-rabbit")) return [rabbit];
      return [];
    },
    dispatchEvent() {},
  };
  const {boxes} = collectGeometryBoxes(scene);
  assert.deepEqual(
    boxes.filter(b => b.color === "#ff9100").map(b => b.rect),
    [[12, 86, 120, 106], [505, 152, 785, 172]],
  );
  assert.ok(boxes.some(b => b.color === "#ffd54f" && b.rect.join(",") === "124,250,336,465"));
  assert.ok(boxes.some(b => b.color === "#ff4081" && b.rect.join(",") === "920,640,1040,760"));
  assert.ok(boxes.some(b => b.color === "#69f0ae" && b.rect.join(",") === "810,590,990,748"));
});

test("bindDrawOrder keeps active Petz Carrying Case above unheld rabbit near bottom edge and below held toys", () => {
  const chest = {
    id: "babyz-chest",
    dataset: {drawRect: "800,580,990,748", petzCaseActive: "true"},
    style: {},
    firstElementChild: null,
    matches: () => false,
    getAttribute: () => null,
  };
  const rabbit = {
    id: "yard-rabbit",
    hidden: false,
    dataset: {yardRabbit: "", hitRect: "850,650,960,780"},
    style: {},
    firstElementChild: null,
    matches: () => false,
    getAttribute: () => null,
  };
  const frame = {
    dataset: {toyFrame: "GrabbedA"},
    getAttribute: k => ({x: "0", y: "0", width: "40", height: "40"})[k] ?? null,
  };
  const ball = {
    id: "yard-ball",
    dataset: {toyKind: "beach-ball", held: "true"},
    getAttribute: k => (k === "transform" ? "translate(860 640)" : null),
    querySelector: () => frame,
  };
  const ballSvg = {
    id: "",
    dataset: {},
    style: {},
    firstElementChild: ball,
    matches: sel => sel.includes(".movable-toy"),
    getAttribute: () => null,
  };
  const scene = {
    dataset: {heldToy: "yard-ball"},
    closest: () => null,
    dispatchEvent() {},
    querySelector: sel => (sel === "[data-yard-rabbit]" ? rabbit : null),
    querySelectorAll: sel => (sel === ":scope > svg" ? [chest, ballSvg] : []),
  };
  const doc = {
    querySelectorAll: sel => (sel === ".scene" ? [scene] : []),
  };
  const clock = {
    setTimeout: () => 1,
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    addEventListener() {},
  };
  bindDrawOrder(doc, clock);
  assert.ok(Number(rabbit.style.zIndex) < Number(chest.style.zIndex));
  assert.ok(Number(chest.style.zIndex) < Number(ballSvg.style.zIndex));
});

test("collectBabyzGeometry and debug controller render floor horizon, merged regions, cabinet/Case cells and baby hit-balls", async () => {
  const surface = {
    dataset: {
      floorCell: "8",
      roomFloors: "416,416,408,408",
      roomLedges: "712,54,832,74;295,170,437,190",
    },
  };
  const fridge = {
    dataset: {
      open: "true",
      container: "0,85,298,448",
      slots: "76,105,136,177;137,105,206,176",
      closing: "0,85,42,448",
      freezerOpen: "false",
      freezerOpening: "60,0,293,86",
    },
    getAttribute: () => null,
  };
  const chest = {
    dataset: {
      petzCaseActive: "true",
      drawRect: "700,500,990,748",
      petzCaseGrid: "825,550,977,714",
      petzCaseCells: "825,550,875,605;875,550,925,605",
      petzCaseButtons: "710,510,750,534",
      petzCaseDoor: "721,618,805,716;712,683,754,711",
      petzCaseSlider: "830,713,849,724",
    },
    getAttribute: () => null,
  };
  const sink = {
    id: "kitchen-sink",
    getAttribute: () => null,
    querySelectorAll: sel => sel === "image[data-faucet-on]"
      ? [{dataset: {faucetOn: "LFaucet"}, getAttribute: k => ({x: "458", y: "145", width: "42", height: "29"})[k]}]
      : [],
  };
  const poseUse = {
    getAttribute: k => ({href: "#baby-pose-0", transform: "translate(400 320)"})[k] ?? null,
  };
  const poseDef = {
    dataset: {hitBalls: JSON.stringify([[1, 20, 30, 14], [2, 25, 10, 2]])},
  };
  const madeCanvases = [];
  const doc = {
    getElementById: id => id === "baby-pose-0" ? poseDef : null,
    addEventListener() {},
    createElement(tag) {
      const calls = [];
      const ctx = {
        measureText: text => ({width: text.length * 6}),
        setTransform() {},
        clearRect() {},
        strokeRect: (...a) => calls.push(["rect", ...a]),
        beginPath() {},
        moveTo: (...a) => calls.push(["move", ...a]),
        lineTo: (...a) => calls.push(["line", ...a]),
        closePath() {},
        stroke() {},
        arc: (...a) => calls.push(["arc", ...a]),
        fillRect() {},
        strokeText: (...a) => calls.push(["text", ...a]),
        fillText() {},
      };
      const node = {
        tag,
        calls,
        dataset: {},
        style: {},
        hidden: false,
        width: 0,
        height: 0,
        setAttribute() {},
        getContext: () => ctx,
        remove() { this.removed = true; },
      };
      madeCanvases.push(node);
      return node;
    },
    querySelector: sel => sel.includes(".scene") ? scene : null,
  };
  const appended = [];
  const scene = {
    ownerDocument: doc,
    dataset: {
      room: "Kitchen",
      chairRect: "501,284,666,559",
      chairTray: "471,304,666,364",
      magnetZones: "71,15,253,71;71,71,253,120",
    },
    appendChild(node) { appended.push(node); },
    getBoundingClientRect: () => ({width: 1024, height: 768}),
    querySelector(sel) {
      if (sel === "[data-room-floors]") return surface;
      if (sel === "#babyz-chest") return chest;
      if (sel === "#kitchen-sink") return sink;
      return null;
    },
    querySelectorAll(sel) {
      if (sel === ".fridge-contents") return [fridge];
      if (sel.includes("room-entry-pose")) return [poseUse];
      return [];
    },
    dispatchEvent(ev) {
      if (ev.type === "babyz-draw-order" && ev.detail) {
        ev.detail.rect = [380, 290, 460, 420];
      }
    },
  };

  const geometry = collectBabyzGeometry(scene);
  const horizon = geometry.polygons.find(p => p.label === "Floor horizon");
  assert.deepEqual(horizon, {
    kind: "room",
    label: "Floor horizon",
    closed: false,
    points: [[0, 416], [16, 416], [16, 408], [1024, 408]],
  });
  // Two edge-adjacent magnet rectangles merge into a single 71..253 x 15..120 region rectangle.
  assert.deepEqual(
    geometry.rects.filter(r => r.label === "Magnet zone"),
    [{kind: "region", label: "Magnet zone", x: 71, y: 15, width: 182, height: 105}],
  );
  assert.ok(geometry.rects.some(r => r.kind === "shelf" && r.label === "Ledge 1" && r.x === 712));
  assert.ok(geometry.rects.some(r => r.kind === "shelf" && r.label === "High chair" && r.x === 501));
  assert.ok(geometry.rects.some(r => r.kind === "shelf" && r.label === "Fridge inventory" && r.width === 298));
  assert.ok(geometry.rects.some(r => r.kind === "hit" && r.label === "Freezer door" && r.x === 60));
  assert.ok(geometry.rects.some(r => r.kind === "shelf" && r.label === "Case inventory" && r.x === 825));
  assert.ok(geometry.rects.some(r => r.kind === "hit" && r.label === "Case door" && r.x === 721));
  assert.ok(geometry.rects.some(r => r.kind === "hit" && r.label === "Left faucet" && r.x === 458));
  assert.ok(geometry.rects.some(r => r.kind === "draw" && r.label === "Baby" && r.x === 380));
  assert.deepEqual(geometry.circles, [{kind: "hit", label: "", x: 420, y: 350, radius: 14}]);

  const controller = createBabyzDebugController({doc, i18n: {t: k => k}});
  await controller.setGeometry(true);
  assert.equal(madeCanvases.length, 1);
  assert.equal(appended.length, 1);
  assert.equal(madeCanvases[0].dataset.debugGeometry, "true");
  assert.equal(madeCanvases[0].dataset.babyzDebugGeometry, "true");
  assert.ok(madeCanvases[0].calls.some(c => c[0] === "arc" && c[1] === 420 && c[2] === 350 && c[3] === 14));
  await controller.setGeometry(false);
  assert.equal(madeCanvases[0].removed, true);
});
