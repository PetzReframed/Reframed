// Travel between the rooms of the house page (babyz/travel.md). The button bar's House Navigation button opens the
// house, a picture of the seven rooms (Sprite_BBar_X1::on_house_navigation_button_pressed, Babyz.exe VA 0x652d6e).
// A room's button lights while the pointer is over it and for the room the player is in, and a press on it plays the
// house's sound and carries the player there two updates later (Sprite_House_Nav::do_highlighting_detection,
// do_depression_detection and RunClicks, VA 0x66e94c, 0x66d68d, 0x66f8f3). Each room keeps what the player left in
// it while the player is elsewhere. The page announces what happens:
// - babyz-baby-leave, detail {baby}, as the player leaves the room of that baby, and babyz-baby-arrive, detail
//   {baby, room}, once the player is in the room of that one (entry-playback.mjs moves the baby). A baby that stays
//   behind, as one in its crib does, cancels babyz-baby-leave, and babyz-baby-return, detail {baby}, tells it that the
//   player is back in its room (babyz/sleep.md#the-crib-and-travel).
// - babyz-room-enter, detail {room}, carries the baby along. babyz-house-visit, detail {room, babyRoom},
//   keeps the player's next starting room separate from the live crib (storage-page.mjs).
// - babyz-house-bar-press and babyz-house-room-press play the bar's and the house's sound.
// - babyz-house-camera-press asks for a photo (camera.mjs), from the bar's camera button, which the camera shows only
//   where the page keeps photos (Sprite_BBar_X1::on_pic_button_pressed, VA 0x652c2b, plays no sound).
// Oberon::InitOberon starts in the room the game was left in, which KillOberon keeps under "Oberon's Area"
// (VA 0x5f2136, 0x5f2885). The page keeps the room the player arrives in under babyz:area and starts there, or in
// the room the preparer names as the original's first (data-first-room, tools/babyz/house_browser.py).
import {browserRoomTipTextCss} from "../shared/browser-name-tags.js";
import {installBabyzSimulationClock} from "./game-speed.mjs";
import {BABYZ_AREA_KEY, BABYZ_BAR_KEY, BABYZ_TIPS_KEY, houseBaby, isStockHouseEmpty} from "./storage.mjs";

export function inside([left, top, right, bottom], [x, y]) {
  // The bar's and the house's tests take the left and top edges and leave out the right and bottom ones.
  return x >= left && x < right && y >= top && y < bottom;
}

// The first button whose rectangle holds the point, as the house tests them in the order of its tables: where the
// Back Yard's button meets the Family Room's and the Kitchen's, the room above it takes the press.
export function buttonAt(buttons, point) {
  return point ? buttons.find(button => inside(button.rect, point)) ?? null : null;
}

// Oberon::Run updates the active area (VA 0x5f32a3). Keep the unfinished part of each delay so returning
// neither skips a frame nor repeats the action that started it. The house bar and the crib use their own clocks.
export function createHouseTimers(clock) {
  const pending = new Set();
  const now = () => clock.performance?.now() ?? 0;
  let active;

  function sync(task) {
    if (task.group.scene !== active) {
      if (task.id === null) return;
      clock.clearTimeout(task.id);
      task.id = null;
      task.remaining = Math.max(0, task.remaining - (now() - task.started));
    } else if (task.id === null) {
      task.started = now();
      task.id = clock.setTimeout(() => {
        pending.delete(task);
        task.callback();
      }, task.remaining);
    }
  }

  function forScene(scene) {
    const group = {
      scene,
      Date: clock.Date, // The Cuckoo Clock still reads local time when its room resumes.
      setTimeout(callback, delay) {
        const task = {group, callback, remaining: delay, id: null};
        pending.add(task);
        sync(task);
        return task;
      },
      clearTimeout(task) {
        if (pending.delete(task) && task.id !== null) clock.clearTimeout(task.id);
      },
      // A toy taken from the chest in another room brings only its own work with it.
      forToy() { return forScene(group.scene); },
      moveTo(target) {
        group.scene = target;
        for (const task of pending) if (task.group === group) sync(task);
      },
    };
    return group;
  }

  return {
    forScene,
    enter(scene) {
      active = scene;
      for (const task of pending) sync(task);
    },
  };
}

const rectOf = node => node.dataset.rect.split(",").map(Number);

// Every toy, including a serving from a bowl, sets data-held-toy for the duration
// of its grab. A baby can end that grab while the mouse button is still down.
function bindToyHands(doc, clock, scenes) {
  const data = doc.getElementById("babyz-toy-hands");
  if (!data) return;
  const hands = JSON.parse(data.textContent);
  const validHandSrc = src => typeof src === "string" &&
    /^(?:data:image\/png;base64,[A-Za-z0-9+/]+={0,2}|\.\/assets\/[A-Za-z0-9._-]+)$/.test(src);
  const handCursorCss = (frame, fallback) => {
    if (!frame || !Number.isInteger(frame.x) || !Number.isInteger(frame.y) || !validHandSrc(frame.src)) return null;
    const url = frame.src.startsWith("data:") || !doc.baseURI ? frame.src : new URL(frame.src, doc.baseURI).href;
    return `url("${url}") ${frame.x} ${frame.y}, ${fallback}`;
  };
  const StyleSheet = doc.defaultView?.CSSStyleSheet ?? globalThis.CSSStyleSheet;
  const useHandSheet = Boolean(typeof StyleSheet === "function" && Array.isArray(doc.adoptedStyleSheets));
  const houseRoot = doc.getElementById("babyz-house");
  const baseCss = handCursorCss(hands.frames?.[1000], "auto");
  if (houseRoot && baseCss) {
    if (houseRoot.dataset) houseRoot.dataset.houseHand = "";
    houseRoot.setAttribute?.("data-house-hand", "");
    if (!useHandSheet) houseRoot.style?.setProperty?.("--house-hand", baseCss);
  }
  if (useHandSheet) {
    const rules = [
      "#babyz-house .scene canvas#yard-rabbit, #babyz-house .scene canvas[data-yard-rabbit] { image-rendering:auto; pointer-events:none }",
    ];
    if (houseRoot && baseCss) {
      rules.push(
        `#babyz-house[data-house-hand]:not([data-panning]) .scene { cursor:${baseCss} }`,
        "#babyz-house[data-house-hand]:not([data-panning]) .scene:has([data-pickup-hand]) { cursor:none }",
        "#babyz-house[data-house-hand]:not([data-panning]) .scene:where(:not([data-toy-hand-frame], [data-pet-hand], [data-support-hand])) * { cursor:inherit !important }",
      );
    }
    for (const [frameId, frame] of Object.entries(hands.frames ?? {})) {
      if (!/^\d+$/.test(frameId)) continue;
      const css = handCursorCss(frame, "grabbing");
      if (css) {
        rules.push(`#babyz-house .scene[data-toy-hand-frame="${frameId}"], #babyz-house .scene[data-toy-hand-frame="${frameId}"] * { cursor:${css} !important }`);
      }
    }
    const petRaw = doc.getElementById("babyz-petting-hand")?.textContent;
    if (petRaw) {
      for (const [frameId, frame] of Object.entries(JSON.parse(petRaw))) {
        if (!/^\d+$/.test(frameId)) continue;
        const css = handCursorCss(frame, "auto");
        if (css) {
          rules.push(`#babyz-house .scene:not([data-toy-hand-frame])[data-pet-hand="${frameId}"], #babyz-house .scene:not([data-toy-hand-frame])[data-pet-hand="${frameId}"] * { cursor:${css} !important }`);
        }
      }
    }
    const supportRaw = doc.getElementById("babyz-support-hand")?.textContent;
    if (supportRaw) {
      JSON.parse(supportRaw).forEach((frame, index) => {
        const css = handCursorCss(frame, "grabbing");
        if (css) {
          rules.push(`#babyz-house .scene:not([data-toy-hand-frame])[data-support-hand="${index}"], #babyz-house .scene:not([data-toy-hand-frame])[data-support-hand="${index}"] * { cursor:${css} !important }`);
        }
      });
    }
    const sheet = new StyleSheet();
    sheet.replaceSync(rules.join("\n"));
    doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  }
  let mouse = null, area = null, heldId = null, release = null, timer = null;
  const queue = [];
  function clear() {
    if (!area) return;
    clock.clearTimeout(timer);
    timer = release = heldId = null;
    queue.length = 0;
    if (!useHandSheet) area.style?.removeProperty?.("--toy-hand");
    delete area.dataset.toyHandFrame;
    delete area.dataset.toyHand;
    area = null;
  }
  function step() {
    timer = null;
    if (!queue.length) return clear();
    const frameId = queue.shift();
    const frame = hands.frames?.[frameId];
    if (frame) {
      area.dataset.toyHandFrame = String(frameId);
      if (!useHandSheet) {
        const css = handCursorCss(frame, "grabbing");
        if (css) area.style?.setProperty?.("--toy-hand", css);
      }
    }
    if (queue.length || !release) timer = clock.setTimeout(step, 30);
  }
  function reset() {
    mouse = null;
    clear();
  }
  doc.addEventListener("pointerdown", event => {
    if (!event.isPrimary) return;
    reset();
    if (event.pointerType === "mouse" && (event.button === 0 || event.button === 2)) mouse = event.pointerId;
  }, true);
  doc.addEventListener("pointerup", event => {
    if (event.pointerId === mouse) mouse = null;
  }, true);
  doc.addEventListener("pointercancel", event => {
    if (event.pointerId === mouse) reset();
  }, true);
  doc.addEventListener("babyz-house-visit", reset);
  doc.addEventListener("babyz-room-enter", reset);
  doc.addEventListener("visibilitychange", reset);
  doc.defaultView.addEventListener("blur", reset);

  const changes = new clock.MutationObserver(records => {
    for (const {target} of records) {
      const id = target.dataset.heldToy;
      if (mouse !== null && id) {
        if (area === target && heldId === id) continue;
        clear();
        const toy = doc.getElementById(id);
        const pet = Boolean(hands.pet && (toy?.dataset?.yardRabbit !== undefined || toy?.dataset?.petGrip !== undefined));
        const special = !pet && Boolean(toy?.babyzSpecialHand || toy?.dataset.mouthBall || toy?.dataset.nippleBall || toy?.dataset.foodKind);
        area = target;
        heldId = id;
        area.dataset.toyHand = pet ? "1" : special ? "5" : "4";
        // RunClicks starts at the open hand. XCursor::Push appends even a quick release.
        release = pet ? (hands.petRelease ?? hands.normalRelease) : special ? hands.specialRelease : hands.normalRelease;
        queue.push(1000, ...(pet ? hands.pet : special ? hands.special : hands.normal));
        step();
      } else if (area === target && !id && release) {
        heldId = null;
        queue.push(...release);
        release = null;
        if (timer === null) timer = clock.setTimeout(step, 30);
      }
    }
  });
  for (const scene of scenes) changes.observe(scene, {attributeFilter: ["data-held-toy"]});
}

export function bindHouseTravel(doc, {getStorage, clock = globalThis}) {
  const controls = doc.getElementById("house-controls");
  if (!controls) return;
  const sections = new Map(Array.from(doc.querySelectorAll("section.house-room"),
                                      section => [section.dataset.room, section]));
  const heading = doc.getElementById("house-room"), storageLine = doc.getElementById("babyz-storage");
  const bar = controls.querySelector(".house-bar"), house = doc.getElementById("house-nav");
  const navButton = doc.getElementById("house-nav-button");
  let navRect = rectOf(navButton);
  const barImages = Array.from(bar.querySelectorAll("img[data-bar-state]"));
  const cameraImages = Array.from(bar.querySelectorAll("img[data-camera-state]"));
  const cameraButton = doc.getElementById("house-camera-button");
  let cameraRect = cameraButton ? rectOf(cameraButton) : null;
  const cameraShown = () => Boolean(cameraButton && !cameraButton.hidden);
  const roomImages = Array.from(house.querySelectorAll("img[data-house-state]"));
  const buttons = Array.from(house.querySelectorAll("button[data-room]"),
                             button => ({button, room: button.dataset.room, rect: rectOf(button)}));
  const [width, height] = controls.dataset.size.split(",").map(Number);
  const scene = room => sections.get(room).querySelector(".scene");
  bindToyHands(doc, clock, Array.from(sections.keys(), scene));
  const timers = createHouseTimers(clock);
  for (const section of sections.values()) {
    const area = section.querySelector(".scene");
    area.babyzTimers = timers.forScene(area);
  }
  const baby = room => sections.get(room).querySelector('use[data-house-baby=""]');
  let storage = null;
  try {
    storage = getStorage();
  } catch {
    // Local HTML can run in a browser that disables storage for file origins: the player starts in the first room.
  }
  let kept = null, emptyHouse = false;
  try {
    const stock = Boolean(doc.getElementById("babyz-stock-form"));
    const emptyFirstStart = Boolean(doc.getElementById("house-first-start"));
    if (stock && storage) {
      emptyHouse = isStockHouseEmpty(storage, storageLine.dataset.adoptionId, {emptyFirstStart});
    }
    const active = stock && !emptyHouse && houseBaby(storage, storageLine.dataset.adoptionId);
    kept = active?.room ?? storage?.getItem(BABYZ_AREA_KEY) ?? null;
  } catch {
    kept = null;
  }
  let current = sections.has(kept) ? kept : controls.dataset.firstRoom;
  // The room the baby is in: the player's, unless it stayed behind in its crib or all babies are visiting Grandma.
  let babyRoom = emptyHouse ? null : current;
  let barPointer = null, cameraPointer = null, housePointer = null, pending = null, timer = null;

  // DownloadArea::RealExitArea stops the room's sounds before moving the baby (VA 0x689bb1).
  // The navigation bar, toys, music and the baby's voice use other sound players.
  const recordings = new Set();
  doc.addEventListener("babyz-area-sound", ({detail: {audio, playing}}) => {
    recordings.add(audio);
    const forget = () => recordings.delete(audio);
    audio.addEventListener("ended", forget, {once: true});
    audio.addEventListener("pause", forget, {once: true});
    playing.catch(forget);
  });

  function handFree() {
    // The bar and the house act only for a free hand (AlpoSprite::s_UserGrab and s_UserStop empty,
    // VA 0x66f988-0x66f9b5 and 0x6555f7-0x655624).
    const room = scene(current);
    return !room.dataset.heldToy && !room.querySelector('[data-held="true"]');
  }
  // Mark just this press before the room picks the front baby or tests the record player.
  // Keeping the real pointer lets the room capture the finger for the rest of the lift.
  const rightTap = doc.getElementById("house-right-tap");
  if (rightTap) {
    const armed = () => rightTap.getAttribute("aria-pressed") === "true";
    const cancel = () => rightTap.setAttribute("aria-pressed", "false");
    rightTap.addEventListener("click", () => {
      if (handFree() && !scene(current).inert && house.hidden) rightTap.setAttribute("aria-pressed", String(!armed()));
    });
    doc.addEventListener("pointerdown", event => {
      if (!armed() || !event.isPrimary || rightTap.contains(event.target)) return;
      cancel();
      if (event.pointerType === "touch" && event.button === 0 && scene(current).contains(event.target)) {
        event.babyzRightTap = true;
      }
    }, true);
    doc.addEventListener("pointercancel", cancel);
    doc.addEventListener("visibilitychange", cancel);
    doc.addEventListener("babyz-house-visit", cancel);
    doc.defaultView?.addEventListener("blur", cancel);
    doc.addEventListener("keydown", event => { if (event.key === "Escape") cancel(); });
  }
  const banner = doc.getElementById("house-banner"), label = doc.getElementById("house-banner-label");
  const mic = doc.getElementById("babyz-mic-button");
  const gamesLink = doc.getElementById("house-web-games");
  if (gamesLink && doc.location?.pathname?.startsWith("/babyz/") && doc.defaultView?.__REFRAMED_DESKTOP__ !== true) {
    gamesLink.hidden = false;
  }
  const shortcuts = [];
  for (const name of ["adopt", "web", "help"]) {
    const button = doc.getElementById("house-" + name + "-button");
    if (!button) continue;
    const panel = doc.getElementById("house-" + name);
    if (!panel) {
      // A page prepared for a single baby has no adoption controls.
      button.hidden = true;
      continue;
    }
    const images = bar.querySelectorAll('img[data-shortcut="' + name + '"]');
    const state = value => {
      for (const image of images) image.hidden = image.dataset.state !== String(value);
    };
    shortcuts.push({name, button, state});
    button.addEventListener("pointerdown", event => {
      if (event.isPrimary && event.button === 0 && !button.disabled && handFree()) state(2);
    });
    button.addEventListener("pointerenter", () => { if (!button.disabled && handFree()) state(1); });
    for (const type of ["pointerleave", "pointerup", "pointercancel"]) button.addEventListener(type, () => state(0));
    function openPanel() {
      if (button.disabled || !handFree() || panel.open) return;
      if (!house.hidden) close();
      showLabel(null);
      if (name === "help") {
        doc.getElementById("house-help-room").textContent = current;
        doc.getElementById("house-help-hints").textContent = sections.get(current).querySelector("p").textContent;
      } else if (name === "adopt") {
        doc.getElementById("house-adopt-error").textContent = "";
      }
      doc.dispatchEvent(new CustomEvent("babyz-house-bar-press"));
      panel.showModal();
      panel.dispatchEvent?.(new CustomEvent("babyz-dialog-open"));
    }
    button.addEventListener("click", openPanel);
    if (name === "help") doc.getElementById("house-help-open")?.addEventListener("click", openPanel);
    if (name === "adopt") doc.getElementById("house-adopt-open")?.addEventListener("click", openPanel);
  }
  // A download or non-modal window like the Baby Book leaves a native popover open.
  for (const id of ["house-files", "house-settings"]) {
    const menu = doc.getElementById(id);
    menu?.addEventListener("click", event => {
      if (event.target.closest("button") && menu.matches(":popover-open")) menu.hidePopover();
    });
  }
  // Options > Clean Up Toyz (command 0x4e2e) asks before calling the chest's CleanUpPlaypen
  // (VA 0x50c385, 0x50c3b5), matching Petz Reframed's Cleanup confirmation checkboxes and focus rules.
  const cleanup = doc.getElementById("house-cleanup"), status = doc.getElementById("house-cleanup-status");
  if (cleanup) {
    const name = doc.getElementById("house-cleanup-room");
    const confirmBtn = doc.getElementById("house-cleanup-confirm");
    const cancelBtn = cleanup.querySelector?.("[data-cleanup-cancel]") ??
      cleanup.querySelector?.("form[method=dialog] button:not(#house-cleanup-confirm)") ?? null;
    const keepWallsInput = doc.getElementById("house-cleanup-keep-walls");
    const keepLedgesInput = doc.getElementById("house-cleanup-keep-ledges");
    const cleanupKey = "babyz:cleanup-options";
    const readCleanupOptions = () => {
      try {
        const parsed = JSON.parse(storage?.getItem?.(cleanupKey) ?? "null");
        return {
          keepWalls: parsed?.keepWalls === true,
          keepLedges: parsed?.keepLedges === true,
        };
      } catch {
        return {keepWalls: false, keepLedges: false};
      }
    };
    const writeCleanupOptions = options => {
      try {
        if (!options.keepWalls && !options.keepLedges) storage?.removeItem?.(cleanupKey);
        else storage?.setItem?.(cleanupKey, JSON.stringify({
          keepWalls: Boolean(options.keepWalls),
          keepLedges: Boolean(options.keepLedges),
        }));
      } catch {
        // Blocked storage leaves the cleanup choices for this confirmation alone.
      }
    };
    const setDefaultButton = isConfirm => {
      confirmBtn?.classList?.toggle?.("nd-default", isConfirm);
      cancelBtn?.classList?.toggle?.("nd-default", !isConfirm);
    };
    const runCleanup = () => {
      if (!cleanup.open || name.textContent !== current || !handFree()) return;
      const options = {
        keepWalls: keepWallsInput ? Boolean(keepWallsInput.checked) : true,
        keepLedges: keepLedgesInput ? Boolean(keepLedgesInput.checked) : false,
      };
      if (keepWallsInput || keepLedgesInput) writeCleanupOptions(options);
      cleanup.close();
      const detail = {scene: scene(current), count: 0, ...options};
      // A static list includes toys beyond the room edges, even as copies remove themselves from the scene.
      for (const toy of detail.scene.querySelectorAll(".movable-toy [role=button]")) {
        toy.dispatchEvent(new CustomEvent("babyz-clean-up-toy", {detail}));
      }
      // Feeding items and records have their own room controls.
      detail.scene.dispatchEvent(new CustomEvent("babyz-clean-up-room", {detail}));
      doc.dispatchEvent(new CustomEvent("babyz-toys-cleaned", {detail}));
      status.textContent = !detail.count ? "No loose toys to put away." :
        detail.count === 1 ? "Put away 1 toy." : "Put away " + detail.count + " toys.";
    };
    doc.getElementById("house-cleanup-button").addEventListener("click", () => {
      if (cleanup.open || !handFree()) return;
      if (!house.hidden) close();
      name.textContent = current;
      status.textContent = "";
      const saved = readCleanupOptions();
      if (keepWallsInput) keepWallsInput.checked = saved.keepWalls;
      if (keepLedgesInput) keepLedgesInput.checked = saved.keepLedges;
      setDefaultButton(false);
      cleanup.showModal();
      cancelBtn?.focus?.();
    });
    confirmBtn.addEventListener("click", runCleanup);
    cleanup.addEventListener?.("focusin", event => {
      if (event.target === cancelBtn) setDefaultButton(false);
      else if (event.target === confirmBtn || event.target === keepWallsInput || event.target === keepLedgesInput) {
        setDefaultButton(true);
      }
    });
    cleanup.addEventListener?.("keydown", event => {
      if (event.key === "Enter" && (event.target === keepWallsInput || event.target === keepLedgesInput)) {
        event.preventDefault?.();
        runCleanup();
      }
    });
  }
  const tips = JSON.parse(banner?.dataset.tips ?? "[]");
  let nextTip = 0, hint, controlLabel, recordLabel, advice, adviceTimer, cycleTimer;
  let showTips = true;
  try {
    showTips = storage?.getItem(BABYZ_TIPS_KEY) !== "false";
  } catch {
    // Tips start on when the browser cannot read preferences.
  }
  function drawBanner() {
    const text = controlLabel || recordLabel || advice || hint;
    banner.hidden = !text;
    if (!text || label.textContent === text) return;
    label.textContent = text;
  }
  function clearAdvice() {
    if (adviceTimer == null) return;
    clock.clearTimeout(adviceTimer);
    adviceTimer = null;
    advice = null;
    drawBanner();
  }
  // The captured toy can live in another room after a move, so receive its message at the document.
  if (banner) {
    const messages = JSON.parse(banner.dataset.events ?? "[]");
    function showAdvice(tip) {
      if (!tip) return;
      clearAdvice();
      advice = tip.text;
      adviceTimer = clock.setTimeout(clearAdvice, tip.ticks * 30);
      drawBanner();
    }
    doc.addEventListener("babyz-banner", ({detail}) => showAdvice(detail));
    // The cabinet and the held disc keep resetting the banner timer while the pointer is over them.
    // Their last name stays up for 28 updates (0x675c84–0x675cbe, 0x63af74–0x63afaf).
    doc.addEventListener("babyz-record-label", ({detail}) => {
      const previous = recordLabel;
      recordLabel = detail;
      if (recordLabel) {
        clearAdvice();
        drawBanner();
      } else if (previous) showAdvice({text: previous, ticks: 28});
    });
    // BEVENT_GLOBAL rows 0..3. Only a real opening, not a restored open pail, plays the sound.
    doc.addEventListener("babyz-tickled", () => showAdvice(messages[0]));
    doc.addEventListener("babyz-chest-full", () => showAdvice(messages[1]));
    doc.addEventListener("babyz-clothes-refused", () => showAdvice(messages[2]));
    doc.addEventListener("babyz-diaper-genie-open", () => showAdvice(messages[3]));
  }
  function showLabel(button) {
    if (!banner) return;
    controlLabel = button && (button === cameraButton ? "Digital Camera" :
      button === mic ? "Voice Recognition Microphone" : button.getAttribute("aria-label"));
    drawBanner();
  }
  function cycle() {
    // BannerSprite::RunAlways swaps random pairs at the start of a pass, then checks the
    // row's frequency (0x64b5b5–0x64b733). Never point to a control unavailable on this page.
    const draw = n => (Math.floor(clock.Math.random() * 32768) >> 2) % n;
    let fallback;
    for (let tries = 0; tries < tips.length * 4; tries++) {
      if (!nextTip) {
        for (let i = 0; i < tips.length; i++) {
          const a = draw(tips.length), b = draw(tips.length);
          [tips[a], tips[b]] = [tips[b], tips[a]];
        }
      }
      nextTip = (nextTip + 1) % tips.length;
      const tip = tips[nextTip];
      if (tip.needs && doc.getElementById(tip.needs)?.hidden !== false) continue;
      fallback ??= tip;
      if (draw(tip.chance) === 0 && tip.text !== hint) {
        fallback = tip;
        break;
      }
    }
    hint = fallback?.text;
    drawBanner();
    cycleTimer = clock.setTimeout(cycle, (fallback?.ticks ?? 200) * 30);
  }
  if (showTips && tips.length) cycleTimer = clock.setTimeout(cycle, 30);

  // General Options (dialog 128) applies changes live as controls are toggled.
  // OK, Escape and the caption's close button keep them; Cancel restores the opening values.
  const options = doc.getElementById("house-options");
  if (options) {
    const form = doc.getElementById("house-options-form"), box = doc.getElementById("house-tips");
    let openingTips = showTips;
    let openingTipsStored = null;
    const applyShowTips = (next, rawStored = undefined) => {
      next = Boolean(next);
      if (showTips !== next) {
        showTips = next;
        if (showTips && tips.length) {
          if (cycleTimer == null) cycleTimer = clock.setTimeout(cycle, 30);
        } else {
          if (cycleTimer != null) clock.clearTimeout(cycleTimer);
          cycleTimer = null;
          hint = null;
          if (banner) drawBanner();
        }
      }
      try {
        if (rawStored === null) storage?.removeItem?.(BABYZ_TIPS_KEY);
        else storage?.setItem(BABYZ_TIPS_KEY, rawStored ?? String(showTips));
      } catch {
        // Continue with the chosen setting for this visit.
      }
    };
    doc.getElementById("house-options-button").addEventListener("click", () => {
      if (options.open || !handFree()) return;
      openingTips = showTips;
      try {
        openingTipsStored = storage?.getItem(BABYZ_TIPS_KEY) ?? null;
      } catch {
        openingTipsStored = null;
      }
      if (box) box.checked = showTips;
      form.dispatchEvent(new Event("babyz-options-open"));
      options.showModal();
    });
    box?.addEventListener("change", () => applyShowTips(box.checked));
    doc.getElementById("house-options-cancel").addEventListener("click", () => {
      applyShowTips(openingTips, openingTipsStored);
      if (box) box.checked = openingTips;
      form.dispatchEvent(new Event("babyz-options-cancel"));
      options.close();
    });
    form.addEventListener("submit", () => {
      if (box && showTips !== box.checked) applyShowTips(box.checked);
    });
  }
  controls.addEventListener("focusin", ({target}) => {
    if (handFree() && (target === navButton || target === cameraButton || target === mic || target.dataset.room ||
        shortcuts.some(item => item.button === target))) {
      showLabel(target);
    }
  });
  controls.addEventListener("focusout", () => showLabel(null));
  controls.addEventListener("pointercancel", () => showLabel(null));
  function roomPoint(event) {
    const box = scene(current).getBoundingClientRect();
    if (!box.width || !box.height) return null;
    return [Math.floor((event.clientX - box.left) * width / box.width),
            Math.floor((event.clientY - box.top) * height / box.height)];
  }
  function setBar(state) {
    // draw_button_bar shows the Nav button's lit frame in state 1 and its pressed frame in state 2 (VA 0x656414).
    for (const image of barImages) image.hidden = image.dataset.barState !== String(state);
  }
  function setCamera(state) {
    // And the camera button's the same way.
    for (const image of cameraImages) image.hidden = image.dataset.cameraState !== String(state);
  }
  function lightCamera(point) {
    if (cameraShown()) setCamera(inside(cameraRect, point ?? [-1, -1]) ? 1 : 0);
  }
  function setButton({button, room}, state) {
    for (const image of roomImages) {
      if (image.dataset.room === room) image.hidden = image.dataset.houseState !== String(state);
    }
    if (room === current) button.setAttribute("aria-current", "location");
    else button.removeAttribute("aria-current");
  }
  function highlight(point) {
    // The button under the pointer and the button of the room the player is in are lit, the others not.
    const over = buttonAt(buttons, point);
    showLabel(over?.button);
    for (const button of buttons) setButton(button, button === over || button.room === current ? 1 : 0);
  }
  function open() {
    // show_house_navigation_dialog moves the house into the room beside the bar (VA 0x6514f7).
    house.hidden = false;
    navButton.setAttribute("aria-expanded", "true");
    highlight(null);
    // The house counts a chosen room down only while it is in the room, so a choice it closed on is carried out
    // when it opens again (babyz/bugs/original/a-closed-house-carries-out-its-last-choice.md).
    if (pending && timer === null) timer = clock.setTimeout(tick, 30);
  }
  function close() {
    // hide_myself moves the house to Limbo (VA 0x66c088).
    showLabel(null);
    house.hidden = true;
    navButton.setAttribute("aria-expanded", "false");
    clock.clearTimeout(timer);
    timer = null;
  }
  function choose(entry) {
    // do_depression_detection presses the button and leaves every other one unlit, and the room's handler plays the
    // house's sound, names the room and sets a count of two (VA 0x66b646-0x66b860).
    for (const button of buttons) setButton(button, button === entry ? 2 : 0);
    doc.dispatchEvent(new CustomEvent("babyz-house-room-press"));
    pending = {room: entry.room, count: 2};
    clock.clearTimeout(timer);
    timer = clock.setTimeout(tick, 30);
  }
  function tick() {
    // Each update RunClicks counts down. At 0 it makes the room the one Oberon goes to next, runs the move and closes
    // the house (VA 0x66f8ff-0x66f964). A move to the room the player is in does nothing (Oberon::RunTransitions,
    // VA 0x5f2eeb-0x5f2f14).
    timer = null;
    if (!pending) return;
    if (--pending.count > 0) {
      timer = clock.setTimeout(tick, 30);
      return;
    }
    const {room} = pending;
    pending = null;
    close();
    if (room !== current) go(room);
  }
  function enter(room) {
    if (recordLabel) {
      recordLabel = null;
      drawBanner();
    }
    clearAdvice();
    for (const [name, section] of sections) section.hidden = name !== room;
    current = room;
    timers.enter(scene(room));
    const chest = doc.getElementById("babyz-chest");
    if (chest) {
      scene(room).append(chest);
      chest.removeAttribute("display");
    }
    scene(room).append(controls);
    heading.textContent = room;
    if (status) status.textContent = "";
    if (storageLine) storageLine.dataset.room = room;
    const arriving = baby(room);
    arriving.setAttribute("id", "room-entry-pose");
    return arriving;
  }
  function go(room) {
    // RunTransitions exits the room the player is in, then goes to the new one (VA 0x5f2f39, 0x5f30c2). Leaving resets
    // the baby, and arriving moves it in with the player (Area::RealExitArea, Area::RealGoToArea, Area::MoveChrz,
    // VA 0x687e4a, 0x687a8a, 0x6885c8). A baby that may stay behind is neither reset nor moved, and stays where it is
    // (VA 0x687fdf-0x688068, 0x6886ed-0x688723).
    for (const audio of recordings) audio.pause();
    recordings.clear();
    const leaving = baby(current);
    let carried = false;
    if (babyRoom === current) {
      carried = doc.dispatchEvent(new CustomEvent("babyz-baby-leave", {detail: {baby: leaving}, cancelable: true}));
      if (carried) leaving.setAttribute("display", "none");
    }
    leaving.removeAttribute("id");
    const arriving = enter(room);
    if (carried || babyRoom === room) delete arriving.dataset.babyAbsent;
    else arriving.dataset.babyAbsent = "true";
    if (carried) {
      babyRoom = room;
      doc.dispatchEvent(new CustomEvent("babyz-room-enter", {detail: {room}}));
      doc.dispatchEvent(new CustomEvent("babyz-baby-arrive", {detail: {baby: arriving, room}}));
    } else {
      doc.dispatchEvent(new CustomEvent("babyz-house-visit", {detail: {room, babyRoom}}));
      if (babyRoom === room) doc.dispatchEvent(new CustomEvent("babyz-baby-return", {detail: {baby: arriving}}));
    }
    try {
      storage?.setItem(BABYZ_AREA_KEY, room);
    } catch {
      // A browser that refuses the write still moves the player. A reload then starts in the room kept before.
    }
  }

  const firstBaby = enter(current);
  if (emptyHouse) {
    firstBaby.dataset.babyAbsent = "true";
    firstBaby.setAttribute("display", "none");
  } else firstBaby.removeAttribute("display");
  doc.addEventListener("babyz-crib-resumed", () => {
    if (current === "Nursery" || !sections.has("Nursery")) return;
    babyRoom = "Nursery";
    const place = baby(current);
    place.dataset.babyAbsent = "true";
    place.setAttribute("display", "none");
  });
  doc.addEventListener("babyz-house-reselect", ({detail}) => {
    const empty = Boolean(detail?.empty);
    const target = !empty && sections.has(detail?.room) ? detail.room : current;
    if (!house.hidden) close();
    pending = null;
    clock.clearTimeout(timer);
    timer = null;
    if (target !== current) {
      for (const audio of recordings) audio.pause();
      recordings.clear();
    }
    for (const room of sections.keys()) {
      const place = baby(room);
      place.removeAttribute("id");
      place.setAttribute("href", "#entry-reference-0");
      place.setAttribute("display", "none");
      for (const attr of ["data-turn", "data-roll", "data-held", "data-held-ball", "data-layers",
                          "data-selected-ball", "data-container", "data-entry-variant"]) {
        place.removeAttribute(attr);
      }
      delete place.dataset.babyAbsent;
    }
    const keptStatus = status?.textContent;
    const place = enter(target);
    if (status && keptStatus !== undefined) status.textContent = keptStatus;
    if (empty) {
      babyRoom = null;
      place.dataset.babyAbsent = "true";
      place.setAttribute("display", "none");
    } else {
      babyRoom = target;
      delete place.dataset.babyAbsent;
      place.removeAttribute("display");
      try {
        storage?.setItem(BABYZ_AREA_KEY, target);
      } catch {
        // Keep the live room change when storage refuses the write.
      }
    }
  });
  controls.hidden = false;
  const grip = doc.getElementById("house-bar-grip");
  let drag = null;
  if (grip) {
    const corners = JSON.parse(doc.getElementById("house-bar-corners").textContent);
    const pictures = bar.querySelectorAll("img");
    // The house embeds PNGs. The hosted page replaces them with content-hashed paths.
    const png = /^(?:data:image\/png;base64,[A-Za-z0-9+/]+={0,2}|\.\/assets\/[a-f0-9]{64}\.png)$/;
    const placementProp = /^(left|top|width|height):(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?%)$/i;
    const validRule = rule => typeof rule === "string" &&
      rule.split(";").every(part => !part.trim() || placementProp.test(part.trim()));
    const StyleSheet = doc.defaultView?.CSSStyleSheet;
    const useCornerSheet = Boolean(StyleSheet && Array.isArray(doc.adoptedStyleSheets));
    if (useCornerSheet) {
      const slots = [
        [bar, face => face.bar],
        [grip, face => face.grip],
        ...Array.from(pictures, (pic, i) => [pic, face => face.pictures[i]?.[0]]),
        [navButton, face => face.nav?.[0]],
        [cameraButton, face => face.camera?.[0]],
        [mic, face => face.mic?.[0]],
        ...shortcuts.map(({button, name}) => [button, face => face[name]?.[0]]),
        [house, face => face.house],
      ];
      const rules = [];
      slots.forEach(([node, ruleOf], slot) => {
        if (!node) return;
        node.dataset?.barSlot !== undefined && (node.dataset.barSlot = String(slot));
        node.setAttribute?.("data-bar-slot", String(slot));
        node.removeAttribute?.("data-nursery-style");
        node.removeAttribute?.("style");
        if (node.dataset) delete node.dataset.nurseryStyle;
        for (const corner of ["TL", "TR", "LL", "LR"]) {
          if (!Object.hasOwn(corners, corner)) continue;
          const rule = ruleOf(corners[corner]);
          if (validRule(rule)) {
            rules.push(`#house-controls[data-corner="${corner}"] [data-bar-slot="${slot}"] { ${rule} }`);
          }
        }
      });
      rules.push(`#house-banner-label { ${browserRoomTipTextCss()} }`);
      const sheet = new StyleSheet();
      sheet.replaceSync(rules.join("\n"));
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
    }

    function setPlacement(node, rule) {
      if (!node || typeof rule !== "string") return;
      node.removeAttribute("data-nursery-style");
      if (node.dataset) delete node.dataset.nurseryStyle;
      if (useCornerSheet) {
        node.removeAttribute("style");
        return;
      }
      if (!node.style) return;
      for (const part of rule.split(";")) {
        const match = placementProp.exec(part.trim());
        if (match) node.style[match[1].toLowerCase()] = match[2];
      }
    }
    function place(button, [style, rect]) {
      if (button) {
        setPlacement(button, style);
        button.dataset.rect = rect.join(",");
      }
      return rect;
    }
    function move(corner) {
      if (corner === controls.dataset.corner || !Object.hasOwn(corners, corner)) return;
      const face = corners[corner];
      controls.dataset.corner = corner;
      setPlacement(bar, face.bar);
      setPlacement(grip, face.grip);
      face.pictures.forEach(([style, source], i) => {
        setPlacement(pictures[i], style);
        if (typeof source === "string" && png.test(source)) pictures[i].setAttribute("src", source);
        else pictures[i].removeAttribute("src");
      });
      navRect = place(navButton, face.nav);
      cameraRect = place(cameraButton, face.camera);
      place(mic, face.mic);
      for (const {button, name, state} of shortcuts) {
        place(button, face[name]);
        state(0);
      }
      setPlacement(house, face.house);
      for (const entry of buttons) {
        entry.rect = face.rooms[entry.room];
        entry.button.dataset.rect = entry.rect.join(",");
      }
      setCamera(0);
      setBar(0);
    }
    function keep() {
      try {
        storage?.setItem(BABYZ_BAR_KEY, controls.dataset.corner);
      } catch {
        // The bar still moves for this visit if storage is full or blocked.
      }
    }
    try {
      kept = storage?.getItem(BABYZ_BAR_KEY);
    } catch {
      kept = null;
    }
    if (kept) move(kept);

    function follow(event) {
      // determine_button_bar_quadrant on every update and on the drop (0x655f8c, 0x656046).
      const point = roomPoint(event);
      if (point) move((point[1] < Math.trunc(height / 2) ? "T" : "L") +
                      (point[0] < Math.trunc(width / 2) ? "L" : "R"));
    }
    grip.addEventListener("pointerdown", event => {
      event.stopPropagation();
      if (drag || !event.isPrimary || event.button !== 0 || !handFree()) return;
      event.preventDefault?.();
      grip.setPointerCapture(event.pointerId);
      const start = controls.dataset.corner;
      drag = {pointer: event.pointerId, restore: () => move(start)};
    });
    grip.addEventListener("pointermove", event => {
      if (drag?.pointer === event.pointerId) follow(event);
    });
    grip.addEventListener("pointerup", event => {
      if (drag?.pointer !== event.pointerId) return;
      follow(event);
      drag = null;
      keep();
    });
    function cancel(event) {
      if (drag?.pointer !== event.pointerId) return;
      drag.restore();
      drag = null;
    }
    grip.addEventListener("pointercancel", cancel);
    grip.addEventListener("lostpointercapture", cancel);
    grip.addEventListener("keydown", event => {
      if (drag || !handFree()) return;
      const [row, side] = controls.dataset.corner;
      const corner = {ArrowLeft: row + "L", ArrowRight: row + "R", ArrowUp: "T" + side, ArrowDown: "L" + side};
      if (!Object.hasOwn(corner, event.key)) return;
      event.preventDefault();
      if (!house.hidden) close();
      move(corner[event.key]);
      keep();
    });
  }
  bar.addEventListener("pointerdown", event => {
    // The bar lies above the room, so a press on it does not reach the room below.
    event.stopPropagation();
    if (controls.hidden || event.button !== 0 || cameraPointer !== null) return;
    const point = roomPoint(event);
    if (!point) return;
    const camera = cameraShown() && inside(cameraRect, point);
    // A second finger on the camera is the touch equivalent of Space with a baby or toy in hand.
    if (!event.isPrimary) {
      if (event.pointerType !== "touch" || !camera || event.target !== cameraButton || handFree()) return;
      event.preventDefault();
    } else if (!handFree()) return;
    if (camera) {
      // do_depression_detection presses the camera button, and on_pic_button_pressed asks for a photo
      // (VA 0x653aa3, 0x652c2b).
      cameraPointer = event.pointerId;
      setCamera(2);
      doc.dispatchEvent(new CustomEvent("babyz-house-camera-press"));
      return;
    }
    if (!inside(navRect, point)) return;
    // do_depression_detection presses the Nav button, and on_house_navigation_button_pressed plays the bar's sound
    // and shows the house (VA 0x652efa, 0x652d6e).
    barPointer = event.pointerId;
    setBar(2);
    doc.dispatchEvent(new CustomEvent("babyz-house-bar-press"));
    open();
  });
  bar.addEventListener("pointermove", event => {
    // do_highlighting_detection lights the button under the pointer while no button is down (VA 0x65427b).
    if (drag || barPointer !== null || cameraPointer !== null || !handFree()) return;
    const point = roomPoint(event);
    const nav = inside(navRect, point ?? [-1, -1]);
    setBar(nav ? 1 : 0);
    showLabel(nav ? navButton : cameraShown() && point && inside(cameraRect, point) ? cameraButton :
      mic && event.target === mic ? mic : shortcuts.find(item => item.button === event.target)?.button);
    lightCamera(point);
  });
  bar.addEventListener("pointerleave", () => {
    showLabel(null);
    if (barPointer === null && cameraPointer === null) {
      setBar(0);
      lightCamera(null);
    }
  });
  house.addEventListener("pointerdown", event => {
    // The house lies above the room and takes the presses inside it.
    event.stopPropagation();
    if (!event.isPrimary || event.button !== 0 || !handFree()) return;
    housePointer = event.pointerId;
    const entry = buttonAt(buttons, roomPoint(event));
    if (entry) choose(entry);
    else for (const button of buttons) setButton(button, 0);
  });
  house.addEventListener("pointermove", event => {
    if (housePointer === null && handFree()) highlight(roomPoint(event));
  });
  house.addEventListener("pointerleave", () => {
    if (housePointer === null) highlight(null);
  });
  // A cancelled press has no hover point. Keep the destination chosen on press and its two-update count.
  function releaseButtons(event) {
    const point = () => event?.type === "pointerup" ? roomPoint(event) : null;
    if (!event || event.pointerId === barPointer) {
      barPointer = null;
      setBar(inside(navRect, point() ?? [-1, -1]) ? 1 : 0);
    }
    if (!event || event.pointerId === cameraPointer) {
      cameraPointer = null;
      lightCamera(event?.pointerType === "touch" ? null : point());
    }
    if (!event || event.pointerId === housePointer) {
      housePointer = null;
      if (!house.hidden) highlight(point());
    }
  }
  doc.addEventListener("pointerup", releaseButtons);
  doc.addEventListener("pointercancel", releaseButtons);
  // A release in another window can leave Camera blocking Nav or a drag blocking Go To.
  function interrupt() {
    drag?.restore();
    drag = null;
    releaseButtons();
    for (const {state} of shortcuts) state(0);
    showLabel(null);
  }
  doc.defaultView?.addEventListener("blur", interrupt);
  doc.addEventListener("visibilitychange", () => { if (doc.hidden) interrupt(); });
  // A press anywhere outside the house closes it, and the press goes on to what it was on (VA 0x66fabe-0x66fac9,
  // 0x66fbf9-0x66fc04).
  doc.addEventListener("pointerdown", event => {
    if (!house.hidden && !house.contains(event.target) && !navButton.contains(event.target)) close();
  }, true);
  // Keyboard presses: Enter or Space on a button, which the original's mouse-only bar does not have.
  navButton.addEventListener("click", event => {
    if (event.detail !== 0 || !handFree()) return;
    doc.dispatchEvent(new CustomEvent("babyz-house-bar-press"));
    open();
  });
  cameraButton?.addEventListener("click", event => {
    if (event.detail !== 0 || event.pointerType === "touch" || !cameraShown() || !handFree()) return;
    doc.dispatchEvent(new CustomEvent("babyz-house-camera-press"));
  });
  for (const entry of buttons) {
    entry.button.addEventListener("click", event => {
      if (event.detail === 0 && !house.hidden && handFree()) choose(entry);
    });
  }
  // Direct room choice (used by the Petz Reframed Carrying Case Go To popup, petz-case.mjs)
  // supersedes any countdown left on the closed house map.
  doc.addEventListener("babyz-house-go-to", event => {
    const room = event?.detail?.room;
    if (typeof room !== "string" || room === current || !sections.has(room) || drag || !handFree()) return;
    pending = null;
    if (!house.hidden) close();
    go(room);
  });
}

if (typeof document !== "undefined") {
  const clock = document.getElementById("babyz-house")
    ? installBabyzSimulationClock(document).clock
    : window;
  bindHouseTravel(document, {clock, getStorage: () => window.localStorage});
}
