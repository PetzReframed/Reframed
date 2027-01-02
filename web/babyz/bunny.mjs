// The Back Yard's visiting rabbit (port addition, babyz/toys.md#the-bunny): an interactive Petz 5 native Bunnyz/Bunny.bunny
// simulation running inside a transparent Playpen-compatible yard host. Players can stroke the rabbit to pet it,
// right-drag (Alt+drag, or touch and hold) to pick it up, roll balls for it to chase, offer snacks or milk bottles,
// spray near it with the Watering Can, photograph it, and summon it by voice.
import {BABYZ_SOUND_KEY} from "./storage.mjs";

const RUNTIME_CONFIG_URL = "/api/babyz/rabbit-runtime.json";
const BALL_KINDS = new Set(["beach-ball", "duo-ball", "star-ball"]);
const SHARED_TOY_KINDS = new Set([
  "catz-plush", "dogz-plush", "blue-brush", "rattle",
  "sponge", "rag", "towel", "flowers", "yellow-flowers-plant",
]);
const SOLID_OBSTACLE_KINDS = new Set([
  "record-player", "bathtub", "big-teddy-bear", "block-bucket",
  "bubble-machine", "drum", "floor-piano", "tall-green-plant",
]);
const TOUCH_HOLD_MS = 450;
const TOUCH_SLOP_PX = 12;
const ENTRY_DELAY_FRAMES = 8;
const REVISIT_DELAY_FRAMES = 12;
const VALID_HAND_SRC = /^(?:data:image\/png;base64,[A-Za-z0-9+/]+={0,2}|\.\/assets\/[A-Za-z0-9._-]+)$/;
const adoptedRabbitCanvasDocs = new WeakSet();
const adoptedRabbitPetHandDocs = new WeakSet();

function ensureRabbitCanvasStyleSheet(doc) {
  const StyleSheet = doc?.defaultView?.CSSStyleSheet ?? globalThis.CSSStyleSheet;
  if (typeof StyleSheet !== "function" || !Array.isArray(doc?.adoptedStyleSheets)) return false;
  if (doc.getElementById?.("babyz-house")?.hasAttribute?.("data-house-hand")) return true;
  if (adoptedRabbitCanvasDocs.has(doc)) return true;
  const sheet = new StyleSheet();
  sheet.replaceSync("canvas#yard-rabbit, canvas[data-yard-rabbit] { image-rendering:auto; pointer-events:none }");
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  adoptedRabbitCanvasDocs.add(doc);
  return true;
}

function ensureRabbitPetHandStyleSheet(doc, frames) {
  const StyleSheet = doc?.defaultView?.CSSStyleSheet ?? globalThis.CSSStyleSheet;
  if (typeof StyleSheet !== "function" || !Array.isArray(doc?.adoptedStyleSheets)) return false;
  if (doc.getElementById?.("babyz-house")?.hasAttribute?.("data-house-hand")) return true;
  if (adoptedRabbitPetHandDocs.has(doc)) return true;
  if (!frames || typeof frames !== "object") return false;
  const rules = [];
  for (const [frameId, frame] of Object.entries(frames)) {
    if (!/^\d+$/.test(frameId) || !frame || !Number.isInteger(frame.x) || !Number.isInteger(frame.y)) continue;
    if (typeof frame.src !== "string" || !VALID_HAND_SRC.test(frame.src)) continue;
    const url = frame.src.startsWith("data:") || !doc.baseURI ? frame.src : new URL(frame.src, doc.baseURI).href;
    rules.push(
      `.scene:not([data-toy-hand-frame])[data-pet-hand="${frameId}"], ` +
      `.scene:not([data-toy-hand-frame])[data-pet-hand="${frameId}"] * { cursor:url("${url}") ${frame.x} ${frame.y}, auto !important }`,
    );
  }
  if (!rules.length) return false;
  const sheet = new StyleSheet();
  sheet.replaceSync(rules.join("\n"));
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  adoptedRabbitPetHandDocs.add(doc);
  return true;
}

// Retained for tests/babyz/check_original_turns.py, which compares Babyz.exe's half-turn rotation clamp.
export function bunnyTurn(aimFudger, rotation, turn) {
  const next = aimFudger(rotation, turn);
  if (Math.abs(next) === 128) rotation.velocity = 0;
  return next;
}

function overlaps([al, at, ar, ab], [bl, bt, br, bb]) {
  return al < br && at < bb && bl < ar && bt < ab;
}

function parseRectangles(raw) {
  if (!raw) return [];
  return String(raw).split(";").filter(Boolean).map(part => part.split(",").map(Number))
    .filter(rect => rect.length >= 4 && rect.every(Number.isFinite));
}

function readSceneSize(scene, canvas) {
  const cw = Number(canvas?.getAttribute?.("width") || canvas?.width);
  const ch = Number(canvas?.getAttribute?.("height") || canvas?.height);
  if (cw > 0 && ch > 0) return [cw, ch];
  const backdrop = scene.querySelector?.(".backdrop");
  const bw = Number(backdrop?.getAttribute?.("width") || backdrop?.width);
  const bh = Number(backdrop?.getAttribute?.("height") || backdrop?.height);
  return [bw > 0 ? bw : 1024, bh > 0 ? bh : 768];
}

function readYardGeometry(scene, width, height) {
  const floorData = scene.querySelector?.("[data-room-floors]")?.dataset ?? {};
  const cell = Number(floorData.floorCell) || 8;
  const horizons = floorData.roomFloors ? floorData.roomFloors.split(",").map(Number) : [];
  const materials = floorData.roomMaterials ? floorData.roomMaterials.split(",") : [];
  const floorRects = parseRectangles(scene.dataset?.seedGround);
  const ledges = parseRectangles(floorData.roomLedges);
  const hasSlide = Boolean(scene.dataset?.slide);
  return {width, height, cell, horizons, materials, floorRects, ledges, hasSlide};
}

function readInitialMuted(doc) {
  const query = {};
  doc.dispatchEvent?.(new CustomEvent("babyz-sound-query", {detail: query}));
  if (typeof query.muted === "boolean") return query.muted;
  const master = doc.getElementById?.("babyz-sounds");
  if (master && typeof master.checked === "boolean") {
    const front = doc.getElementById?.("babyz-front-sounds");
    const focused = typeof doc.hasFocus === "function" ? doc.hasFocus() : true;
    return !master.checked || Boolean(front?.checked && (!focused || doc.hidden));
  }
  try {
    const saved = JSON.parse(doc.defaultView?.localStorage?.getItem(BABYZ_SOUND_KEY) ?? "null");
    if (saved) {
      const focused = typeof doc.hasFocus === "function" ? doc.hasFocus() : true;
      return saved.on === false || Boolean(saved.front === true && (!focused || doc.hidden));
    }
  } catch {
    // Default unmuted when storage is unavailable.
  }
  return false;
}

function toyRoomRect(toy, scene, width, height) {
  if (toy.dataset?.hitRect) {
    const parsed = toy.dataset.hitRect.split(",").map(Number);
    if (parsed.length === 4 && parsed.every(Number.isFinite)) return parsed;
  }
  const transform = toy.getAttribute?.("transform") ?? "";
  const match = /^translate\(\s*(\S+)\s+(\S+)\s*\)$/.exec(transform);
  if (match) {
    const tx = Number(match[1]), ty = Number(match[2]);
    if (toy.dataset?.drawRect) {
      const parts = toy.dataset.drawRect.split(",").map(Number);
      if (parts.length === 4 && parts.every(Number.isFinite)) {
        return [tx + parts[0], ty + parts[1], tx + parts[2], ty + parts[3]];
      }
    }
    const frame = toy.querySelector?.(":is([data-toy-frame], [data-food-frame]):not([display=none])") ??
      toy.querySelector?.(":scope > rect");
    if (frame) {
      const fx = Number(frame.getAttribute("x") ?? 0), fy = Number(frame.getAttribute("y") ?? 0);
      const fw = Number(frame.getAttribute("width") ?? 0), fh = Number(frame.getAttribute("height") ?? 0);
      if (fw > 0 && fh > 0) return [tx + fx, ty + fy, tx + fx + fw, ty + fy + fh];
    }
  }
  const box = scene.getBoundingClientRect?.(), rect = toy.getBoundingClientRect?.();
  if (box?.width > 0 && box?.height > 0 && rect?.width > 0 && rect?.height > 0) {
    const sx = width / box.width, sy = height / box.height;
    return [
      Math.round((rect.left - box.left) * sx),
      Math.round((rect.top - box.top) * sy),
      Math.round((rect.right - box.left) * sx),
      Math.round((rect.bottom - box.top) * sy),
    ];
  }
  return null;
}

function ensureRabbitCanvas(scene) {
  let canvas = scene.querySelector?.("canvas#yard-rabbit, canvas[data-yard-rabbit]");
  if (canvas) return canvas;
  const legacyGroup = scene.querySelector?.("#yard-bunny");
  if (!legacyGroup && scene.dataset?.room !== "Back Yard") return null;
  const doc = scene.ownerDocument;
  if (!doc?.createElement) return null;
  canvas = doc.createElement("canvas");
  canvas.id = "yard-rabbit";
  canvas.className = "nursery-prop";
  canvas.dataset.yardRabbit = "";
  canvas.hidden = true;
  if (legacyGroup?.ownerSVGElement?.parentNode === scene) {
    legacyGroup.ownerSVGElement.replaceWith(canvas);
  } else {
    const anchor = scene.querySelector?.(":scope > svg.entry-centers");
    if (anchor) anchor.before(canvas);
    else scene.appendChild?.(canvas);
  }
  return canvas;
}

export function bindBunny(scene, _rand15, options = {}) {
  if (!scene) return null;
  const canvas = ensureRabbitCanvas(scene);
  if (!canvas) return null;
  const doc = scene.ownerDocument ?? globalThis.document;
  const view = doc?.defaultView ?? globalThis;
  const timers = options.timers ?? view;
  const [width, height] = readSceneSize(scene, canvas);
  canvas.width = width;
  canvas.height = height;

  const geometry = readYardGeometry(scene, width, height);
  const sprite = {type: 12, kind: 6, grabable: false, comforting: 100, concept: 102, rect: null};

  let muted = readInitialMuted(doc);
  let audioContext = options.audioContext ?? null;
  let engine = null, booting = null, unavailable = false, closed = false;
  let inYard = !scene.closest?.("[hidden]");
  let currentFrame = 0, spawnAtFrame = ENTRY_DELAY_FRAMES, spawning = false, pendingVoiceCall = null;
  let state = {present: false, visible: false, held: false, petting: false, cursor: "default", rect: null, fall: 0, carriedBall: null};
  let hand = null, activePointer = null, suppressContextMenu = false;
  let carriedBallId = null, petHandFrames = null, petHandQueue = [], petHandTurned = false, petHandPainted = "";
  let activePour = null;
  const handHeldBalls = new Set();

  function ensureAudioContext(resume = false) {
    if (!audioContext) {
      const Ctor = view?.AudioContext ?? view?.webkitAudioContext;
      if (typeof Ctor === "function") {
        try {
          audioContext = new Ctor();
        } catch {
          audioContext = null;
        }
      }
    }
    if (resume && audioContext?.state === "suspended") {
      void audioContext.resume?.().catch?.(() => {});
    }
    return audioContext;
  }

  for (const eventName of ["pointerdown", "pointerup", "keydown"]) {
    doc?.addEventListener?.(eventName, () => {
      ensureAudioContext(true);
    }, {capture: true, passive: true});
  }

  function readPetHandFrames() {
    if (petHandFrames !== null) return petHandFrames;
    const raw = doc?.getElementById?.("babyz-petting-hand")?.textContent;
    if (!raw) return false;
    try {
      petHandFrames = JSON.parse(raw);
    } catch {
      petHandFrames = false;
    }
    return petHandFrames;
  }

  function clearPettingCursor() {
    petHandQueue.length = 0;
    petHandTurned = false;
    if (scene.dataset?.petHand !== undefined) delete scene.dataset.petHand;
    if (petHandPainted && scene.style && scene.style.cursor === petHandPainted) {
      scene.style.cursor = "";
    }
    petHandPainted = "";
  }

  function stepPettingCursor(contact) {
    if (activePointer?.button !== 0) {
      clearPettingCursor();
      return;
    }
    const frames = readPetHandFrames();
    if (!frames) return;
    const useSheet = ensureRabbitPetHandStyleSheet(doc, frames);
    if (!useSheet && !scene.style) return;
    if (!petHandQueue.length) {
      if (contact) {
        if (!petHandTurned) petHandQueue.push(1120, 1121, 1122, 1123, 1002);
        petHandQueue.push(1140, 1141, 1142, 1143, 1144, 1145, 1146, 1145, 1144, 1143, 1142, 1141, 1140, 1002);
        petHandTurned = true;
      } else if (petHandTurned) {
        petHandQueue.push(1123, 1122, 1121, 1120, 1000);
        petHandTurned = false;
      } else {
        clearPettingCursor();
        return;
      }
    }
    const frameId = petHandQueue.shift();
    const next = frames[frameId];
    if (!next) return;
    if (useSheet && scene.dataset) {
      scene.dataset.petHand = String(frameId);
      petHandPainted = "";
      return;
    }
    const url = doc?.baseURI ? new URL(next.src, doc.baseURI).href : next.src;
    scene.style.cursor = `url("${url}") ${next.x} ${next.y}, auto`;
    petHandPainted = scene.style.cursor;
  }

  function setCarriedSvgHidden(toy, hidden) {
    if (!toy) return;
    const svg = toy.ownerSVGElement;
    if (hidden) {
      if (toy.dataset) toy.dataset.rabbitCarried = "true";
      svg?.setAttribute?.("opacity", "0");
    } else {
      if (toy.dataset?.rabbitCarried !== undefined) delete toy.dataset.rabbitCarried;
      svg?.removeAttribute?.("opacity");
    }
  }

  function releaseCarriedBall() {
    if (!carriedBallId) return;
    const prev = doc?.getElementById?.(carriedBallId);
    carriedBallId = null;
    if (prev) {
      setCarriedSvgHidden(prev, false);
      if (prev.closest?.(".scene") === scene) {
        prev.dispatchEvent?.(new CustomEvent("babyz-rabbit-ball-carry", {detail: {holding: false}}));
      }
    }
  }

  function applyState(next) {
    state = next ?? {present: false, visible: false, held: false, petting: false, cursor: "default", rect: null, fall: 0, carriedBall: null, carriedItem: null};
    const shown = Boolean(inYard && state.visible && Array.isArray(state.rect));
    canvas.hidden = !shown;
    if (shown) {
      canvas.dataset.hitRect = state.rect.join(",");
      sprite.rect = state.rect;
    } else {
      delete canvas.dataset.hitRect;
      sprite.rect = null;
    }
    if (shown && state.fall > 0) canvas.dataset.fall = String(Math.round(state.fall));
    else delete canvas.dataset.fall;
    if (shown && state.held) {
      clearPettingCursor();
      if (canvas.dataset.held !== "true") canvas.dataset.held = "true";
      if (!scene.dataset.heldToy) scene.dataset.heldToy = canvas.id;
    } else {
      if (canvas.dataset.held !== undefined) delete canvas.dataset.held;
      if (scene.dataset?.heldToy === canvas.id && activePointer?.button !== 2) delete scene.dataset.heldToy;
    }
    const carriedTarget = state.carriedItem?.id ? state.carriedItem : state.carriedBall?.id ? state.carriedBall : null;
    const carried = inYard && carriedTarget ? carriedTarget : null;
    if (carried) {
      if (carriedBallId && carriedBallId !== carried.id) releaseCarriedBall();
      const toy = doc?.getElementById?.(carried.id);
      const freeInYard = toy && toy.closest?.(".scene") === scene &&
        scene.dataset?.heldToy !== toy.id && !toy.dataset?.held && !toy.dataset?.babyHolder;
      if (freeInYard) {
        carriedBallId = carried.id;
        // Petz's DisplayBallzFrame -> DrawStacked (slot 0x70) renders the held item inside the
        // rabbit's mouth Z-order; keep Babyz's SVG copy transparent at the same coordinates so
        // only the mouth-interleaved Petz sprite shows while remaining grabbable by the player.
        setCarriedSvgHidden(toy, true);
        toy.dispatchEvent?.(new CustomEvent("babyz-rabbit-ball-carry", {
          detail: {holding: true, x: carried.x, y: carried.y},
        }));
      } else {
        releaseCarriedBall();
      }
    } else {
      releaseCarriedBall();
    }
  }

  function handleBallImpulse({id, vx, vy} = {}) {
    if (!id || !inYard) return;
    const toy = doc?.getElementById?.(id);
    if (!toy || toy.closest?.(".scene") !== scene) return;
    if (carriedBallId === id) carriedBallId = null;
    setCarriedSvgHidden(toy, false);
    toy.dispatchEvent?.(new CustomEvent("babyz-ball-impulse", {detail: {vx, vy}}));
  }

  function handleFoodConsumed({id} = {}) {
    if (!id || !inYard) return;
    const toy = doc?.getElementById?.(id);
    if (!toy) return;
    if (carriedBallId === id) carriedBallId = null;
    setCarriedSvgHidden(toy, false);
    if (toy.dataset?.edible !== undefined) {
      doc?.dispatchEvent?.(new CustomEvent("babyz-treat-eaten", {detail: {toy: id}}));
    }
  }

  async function resolveEngineFactory() {
    if (typeof options.loadEngine === "function") {
      ensureRabbitCanvasStyleSheet(doc);

  return {createEngine: options.loadEngine, assetBase: options.assetBase ?? "/api/native-application/"};
    }
    if (view?.location?.protocol === "file:") return null;
    const fetchFn = options.fetchImpl ?? view?.fetch?.bind(view) ?? globalThis.fetch?.bind(globalThis);
    if (typeof fetchFn !== "function") return null;
    const response = await fetchFn(options.runtimeConfigUrl ?? RUNTIME_CONFIG_URL, {credentials: "same-origin"});
    if (!response?.ok) return null;
    const config = await response.json();
    const runtimeUrl = config?.module;
    if (typeof runtimeUrl !== "string" || !runtimeUrl) return null;
    const mod = await import(runtimeUrl);
    if (typeof mod?.createBabyzRabbitEngine !== "function") return null;
    ensureRabbitCanvasStyleSheet(doc);

  return {
      createEngine: mod.createBabyzRabbitEngine,
      assetBase: typeof config.assets === "string" && config.assets ? config.assets : "/api/native-application/",
    };
  }

  function ensureEngine() {
    if (engine) return Promise.resolve(engine);
    if (booting) return booting;
    if (unavailable || closed) return Promise.resolve(null);
    booting = (async () => {
      try {
        const resolved = await resolveEngineFactory();
        if (!resolved || closed) {
          unavailable = true;
          return null;
        }
        const created = await resolved.createEngine({
          targetCanvas: canvas,
          audioContext: ensureAudioContext(false),
          geometry,
          assetBase: resolved.assetBase,
          muted: muted || !inYard,
          onState: applyState,
          onBallImpulse: handleBallImpulse,
          onFoodConsumed: handleFoodConsumed,
          onFailure: error => {
            console.warn("Back Yard rabbit runtime error:", error);
          },
        });
        if (closed) {
          await created?.close?.();
          return null;
        }
        engine = created;
        engine.setMuted?.(muted || !inYard);
        applyState(engine.getState?.());
        if (inYard && pendingVoiceCall) {
          const callAt = pendingVoiceCall;
          pendingVoiceCall = null;
          await requestCall(callAt);
        }
        return engine;
      } catch (error) {
        console.warn("Back Yard rabbit runtime could not start:", error);
        unavailable = true;
        return null;
      } finally {
        booting = null;
      }
    })();
    return booting;
  }

  async function requestSpawn() {
    if (!engine || spawning || closed || !inYard || state.present) return;
    spawning = true;
    try {
      const next = await engine.spawnRabbit?.();
      if (next) applyState(next);
    } catch {
      // Keep the yard playable if asset loading is interrupted.
    } finally {
      spawning = false;
    }
  }

  async function requestCall(point) {
    const instance = await ensureEngine();
    if (!instance || closed || !inYard) return;
    try {
      const next = await instance.callRabbit?.(point ?? undefined);
      if (next) applyState(next);
    } catch {
      // Ignore transient call failures during room transitions.
    }
  }

  function roomPoint(event) {
    const box = scene.getBoundingClientRect?.();
    if (!box?.width || !box?.height) return null;
    return [
      Math.round((event.clientX - box.left) * (width / box.width)),
      Math.round((event.clientY - box.top) * (height / box.height)),
    ];
  }

  function readRoomBabies() {
    const drawing = {};
    scene.dispatchEvent?.(new CustomEvent("babyz-draw-order", {detail: drawing}));
    const list = [];
    if (drawing.babies instanceof Map) {
      let index = 0;
      for (const [babyView, info] of drawing.babies.entries()) {
        if (Array.isArray(info?.rect)) {
          list.push({id: babyView?.id || `baby-${index}`, rect: info.rect, view: babyView});
        }
        index++;
      }
    } else if (Array.isArray(drawing.rect)) {
      const babyView = scene.querySelector?.(":scope > svg.entry-centers");
      list.push({id: babyView?.id || "baby-0", rect: drawing.rect, view: babyView});
    }
    return list;
  }

  function frontBabyCovers(x, y, rabbitZ) {
    for (const baby of readRoomBabies()) {
      const babyZ = Number(baby.view?.style?.zIndex || 0);
      const [l, t, r, b] = baby.rect;
      if (babyZ > rabbitZ && x >= l && x < r && y >= t && y < b) return true;
    }
    return false;
  }

  function cancelTouchHold() {
    if (activePointer?.holdTimer != null) {
      timers.clearTimeout?.(activePointer.holdTimer);
      activePointer.holdTimer = null;
    }
  }

  function releaseActivePointer(sendUp = true) {
    if (!activePointer) return;
    const {pointerId, button, x, y, pointerType} = activePointer;
    cancelTouchHold();
    activePointer = null;
    try {
      if (scene.hasPointerCapture?.(pointerId)) scene.releasePointerCapture(pointerId);
    } catch {
      // Capture may already have been released by the browser.
    }
    if (sendUp && engine) {
      engine.pointer?.({type: "up", x, y, button, buttons: 0, pointerType});
      engine.releasePointerCapture?.();
    }
    if (scene.dataset?.heldToy === canvas.id) delete scene.dataset.heldToy;
    clearPettingCursor();
  }

  doc?.addEventListener?.("babyz-sound-state", ({detail}) => {
    if (typeof detail?.muted === "boolean") {
      muted = detail.muted;
      engine?.setMuted?.(muted || !inYard);
    }
  });

  doc?.addEventListener?.("babyz-voice-word", ({detail}) => {
    if (!inYard || closed || doc?.documentElement?.dataset?.babyzDisableBunny === "true") return;
    const concept = detail?.concept;
    const text = String(detail?.text ?? "");
    if (concept === 102 || /\b(bunny|rabbit|ba[\s-]*nee)\b/i.test(text)) {
      const point = hand ? {x: hand[0], y: hand[1]} : {x: Math.trunc(width / 2), y: Math.trunc(height * 0.65)};
      if (engine) void requestCall(point);
      else {
        pendingVoiceCall = point;
        void ensureEngine();
      }
    }
  });

  scene.addEventListener?.("babyz-lesson-visitors", ({detail}) => {
    if (!inYard || !state.visible || !sprite.rect || !Array.isArray(detail?.sprites)) return;
    const [left, top, right, bottom] = sprite.rect;
    if (left < width && top < height && right > 0 && bottom > 0) detail.sprites.push(sprite);
  });

  scene.addEventListener?.("babyz-toy-pour", ({detail}) => {
    if (!inYard || !state.visible || !state.rect || !Array.isArray(detail?.rect)) return;
    if (overlaps(state.rect, detail.rect)) {
      if (Array.isArray(detail.under)) detail.under.push(canvas);
      activePour = {pouring: true, rect: detail.rect, expiresFrame: currentFrame + 4};
    }
  });

  scene.addEventListener?.("contextmenu", event => {
    if (suppressContextMenu) {
      event.preventDefault();
      event.stopImmediatePropagation?.();
      suppressContextMenu = false;
    }
  }, true);

  scene.addEventListener?.("pointerdown", event => {
    if (!inYard || !engine || activePointer || !event.isPrimary) return;
    if (event.button !== 0 && event.button !== 2) return;
    if (scene.dataset?.heldToy || scene.querySelector?.('[data-held="true"]')) return;
    if (event.target?.closest?.("input,button,.house-bar,.house-nav,.closet-contents,.diaper-genie,[data-record-layer]")) {
      return;
    }
    const point = roomPoint(event);
    if (!point) return;
    hand = point;
    const [x, y] = point;
    const rabbitZ = Number(canvas.style?.zIndex || 0);
    const toyLayer = event.target?.closest?.(".movable-toy, #babyz-chest, [data-petz-case-layer]");
    if (toyLayer && Number(toyLayer.style?.zIndex || 0) > rabbitZ) return;
    if (frontBabyCovers(x, y, rabbitZ)) return;
    if (!engine.hitTest?.(x, y)) return;

    ensureAudioContext(true);
    event.preventDefault?.();
    event.stopImmediatePropagation?.();
    const isSecondary = event.button === 2 || Boolean(event.altKey);
    const effectiveButton = isSecondary ? 2 : 0;
    const effectiveButtons = isSecondary ? 2 : 1;
    if (event.button === 2) suppressContextMenu = true;
    if (isSecondary) {
      clearPettingCursor();
      if (!scene.dataset.heldToy) scene.dataset.heldToy = canvas.id;
    }

    activePointer = {
      pointerId: event.pointerId,
      button: effectiveButton,
      buttons: effectiveButtons,
      startX: x,
      startY: y,
      x,
      y,
      pointerType: event.pointerType || "mouse",
      holdTimer: null,
    };
    try {
      scene.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic test events may omit native pointer capture registration.
    }
    if (!isSecondary) stepPettingCursor(true);
    engine.pointer?.({
      type: "down",
      x,
      y,
      button: effectiveButton,
      buttons: effectiveButtons,
      altKey: Boolean(event.altKey),
      pointerType: activePointer.pointerType,
    });

    if (activePointer.pointerType === "touch" && !isSecondary) {
      activePointer.holdTimer = timers.setTimeout?.(() => {
        if (!activePointer || activePointer.pointerId !== event.pointerId || !engine) return;
        activePointer.holdTimer = null;
        const {x: hx, y: hy, pointerType} = activePointer;
        engine.pointer?.({type: "up", x: hx, y: hy, button: 0, buttons: 0, pointerType});
        activePointer.button = 2;
        activePointer.buttons = 2;
        suppressContextMenu = true;
        clearPettingCursor();
        scene.dataset.heldToy = canvas.id;
        engine.pointer?.({type: "down", x: hx, y: hy, button: 2, buttons: 2, pointerType});
      }, TOUCH_HOLD_MS);
    }
  }, true);

  scene.addEventListener?.("pointermove", event => {
    const point = roomPoint(event);
    if (!point) return;
    hand = point;
    const [x, y] = point;
    if (activePointer && event.pointerId === activePointer.pointerId) {
      activePointer.x = x;
      activePointer.y = y;
      if (activePointer.holdTimer != null &&
          Math.hypot(x - activePointer.startX, y - activePointer.startY) > TOUCH_SLOP_PX) {
        cancelTouchHold();
      }
      event.preventDefault?.();
      engine?.pointer?.({
        type: "move",
        x,
        y,
        button: activePointer.button,
        buttons: activePointer.buttons,
        pointerType: activePointer.pointerType,
      });
      return;
    }
    if (!inYard || !engine) return;
    engine.pointer?.({type: "move", x, y, button: 0, buttons: 0, pointerType: event.pointerType || "mouse"});
  }, true);

  for (const endType of ["pointerup", "pointercancel", "lostpointercapture"]) {
    scene.addEventListener?.(endType, event => {
      if (!activePointer || event.pointerId !== activePointer.pointerId) return;
      const point = roomPoint(event);
      if (point) {
        activePointer.x = point[0];
        activePointer.y = point[1];
      }
      if (endType === "pointerup") event.preventDefault?.();
      releaseActivePointer(true);
    }, true);
  }

  scene.addEventListener?.("pointerleave", () => {
    if (!activePointer) {
      hand = null;
      clearPettingCursor();
    }
  });

  function syncYardProxies() {
    if (!engine || !inYard) return;
    const babies = readRoomBabies().map(({id, rect}) => ({id, rect}));
    const balls = [], items = [], foods = [], obstacles = [];
    const heldId = scene.dataset?.heldToy || "";
    const chest = scene.querySelector?.("#babyz-chest");
    if (chest && chest.dataset?.petzCaseActive !== "true" &&
        chest.getAttribute?.("display") !== "none" && chest.dataset?.drawRect && heldId !== chest.id) {
      const chestRect = chest.dataset.drawRect.split(",").map(Number);
      if (chestRect.length === 4 && chestRect.every(Number.isFinite)) obstacles.push(chestRect);
    }
    const toys = scene.querySelectorAll?.(".movable-toy > g[id]") ?? [];
    const seenTrackedIds = new Set();
    for (const toy of toys) {
      const svg = toy.ownerSVGElement;
      if (svg?.getAttribute?.("display") === "none" || toy.getAttribute?.("display") === "none") continue;
      if (toy.dataset?.chestSlot !== undefined || toy.dataset?.shelfSlot !== undefined ||
          toy.dataset?.cabinetSlot !== undefined || toy.dataset?.tubSlot !== undefined ||
          toy.dataset?.cribX !== undefined) continue;
      const kind = toy.dataset?.toyKind ?? "";
      const isBall = BALL_KINDS.has(kind);
      const isSharedToy = SHARED_TOY_KINDS.has(kind);
      const isEdible = toy.dataset?.edible !== undefined;
      const isBottle = toy.dataset?.suckle !== undefined && Number(toy.dataset?.medicine ?? -1) < 0;
      const isObstacle = SOLID_OBSTACLE_KINDS.has(kind);
      if (!isBall && !isSharedToy && !isEdible && !isBottle && !isObstacle) continue;
      const rect = toyRoomRect(toy, scene, width, height);
      if (!rect) continue;
      const byHand = heldId === toy.id || Boolean(toy.dataset?.held);
      const byBaby = Boolean(toy.dataset?.babyHolder);
      const held = byHand || byBaby;
      if (isObstacle) {
        if (!held && !Number(toy.dataset?.fall)) obstacles.push(rect);
        continue;
      }
      if (isBall || isSharedToy) {
        seenTrackedIds.add(toy.id);
        const fromHand = handHeldBalls.has(toy.id) && !byHand;
        if (byHand) handHeldBalls.add(toy.id);
        else handHeldBalls.delete(toy.id);
        const moving = !held && carriedBallId !== toy.id && toy.dataset?.moving !== undefined;
        const payload = {id: toy.id, kind, rect, held, moving, fromHand};
        if (isBall) balls.push(payload);
        else items.push(payload);
      } else {
        const moving = !held && carriedBallId !== toy.id && toy.dataset?.moving !== undefined;
        foods.push({id: toy.id, kind: isBottle ? "milk-bottle" : (kind || "cracker"), rect, held, moving});
      }
    }
    for (const id of [...handHeldBalls]) {
      if (!seenTrackedIds.has(id)) handHeldBalls.delete(id);
    }
    const wateringCan = activePour && activePour.expiresFrame >= currentFrame
      ? {pouring: true, rect: activePour.rect}
      : null;
    if (!wateringCan) activePour = null;
    engine.syncProxies?.({babies, balls, items, foods, obstacles, wateringCan});
  }

  function leave() {
    inYard = false;
    pendingVoiceCall = null;
    activePour = null;
    hand = null;
    handHeldBalls.clear();
    releaseActivePointer(true);
    releaseCarriedBall();
    applyState({present: false, visible: false, held: false, petting: false, cursor: "default", rect: null, fall: 0, carriedBall: null});
    if (engine) {
      engine.setMuted?.(true);
      void Promise.resolve(engine.despawnRabbit?.()).catch(() => {});
    }
  }

  function shutdown({persisted} = {}) {
    if (persisted) {
      leave();
      return;
    }
    leave();
    closed = true;
    const current = engine;
    engine = null;
    void Promise.resolve(current?.close?.()).catch(() => {});
  }

  doc?.addEventListener?.("babyz-baby-leave", leave);
  for (const travelEvent of ["babyz-room-enter", "babyz-house-visit"]) {
    doc?.addEventListener?.(travelEvent, () => {
      if (inYard && scene.closest?.("[hidden]")) leave();
    });
  }
  view?.addEventListener?.("pagehide", shutdown);

  ensureRabbitCanvasStyleSheet(doc);

  return {
    leave,
    update(now) {
      if (closed || scene.closest?.("[hidden]")) return;
      if (doc?.documentElement?.dataset?.babyzDisableBunny === "true") {
        if (inYard || state.present) leave();
        return;
      }
      if (!inYard) {
        inYard = true;
        spawnAtFrame = now + REVISIT_DELAY_FRAMES;
        engine?.setMuted?.(muted);
      }
      currentFrame = now;
      if (!engine) {
        if (!booting && !unavailable) void ensureEngine();
        return;
      }
      if (!state.present && !spawning && now >= spawnAtFrame) {
        void requestSpawn();
      }
      if (state.visible && sprite.rect && !(now % 28)) {
        scene.dispatchEvent?.(new CustomEvent("babyz-event-to-all", {
          bubbles: true,
          detail: {event: 19, sprite},
        }));
      }
      if (activePointer?.button === 0) {
        stepPettingCursor(Boolean(state.petting || (hand && engine.hitTest?.(hand[0], hand[1]))));
      }
      if (!(now % 2)) syncYardProxies();
    },
  };
}
