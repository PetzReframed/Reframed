// The Back Yard's interactive Petz rabbit host (web/babyz/bunny.mjs, babyz/toys.md#the-bunny):
// lazy engine startup, offline fallback, pointer petting and pickup arbitration, touch long-press pickup,
// draw-order depth sorting, camera capture, sound option sync, and cross-engine toy/food/voice/watering-can bridges.
import assert from "node:assert/strict";
import test from "node:test";
import {bindBunny, bunnyTurn} from "../../web/babyz/bunny.mjs";
import {capturePhoto} from "../../web/babyz/camera.mjs";
import {PHOTO_KINDS} from "../../web/babyz/camera-plan.mjs";
import {bindDrawOrder} from "../../web/babyz/draw-order.mjs";
import {aimFudger} from "../../web/babyz/entry-playback.mjs";
import {bindSoundOptions} from "../../web/babyz/sound-options.mjs";

test("bunnyTurn stops at either half turn and retains speed when crossing past one", () => {
  for (const sign of [-1, 1]) {
    const turn = {target: -50 * sign, top: 10, step: 10 / 3, velocity: 0};
    assert.equal(bunnyTurn(aimFudger, turn, 125 * sign), 128 * sign);
    assert.equal(turn.velocity, 0);
    assert.equal(bunnyTurn(aimFudger, turn, 128 * sign), -125 * sign);
    assert.equal(turn.velocity, 3 * sign);
  }
});

function createFakeTimers() {
  let nextId = 1;
  const active = new Map();
  return {
    active,
    setTimeout(fn, ms) {
      const id = nextId++;
      active.set(id, {fn, ms});
      return id;
    },
    clearTimeout(id) {
      active.delete(id);
    },
    flushAll() {
      for (const [id, entry] of [...active.entries()]) {
        active.delete(id);
        entry.fn();
      }
    },
  };
}

function makeYardFixture({hidden = false, protocol = "http:", legacyMarkup = false} = {}) {
  const doc = new EventTarget();
  const view = new EventTarget();
  view.location = {protocol};
  const byId = new Map();
  const timers = createFakeTimers();

  const canvas = {
    id: "yard-rabbit",
    localName: "canvas",
    className: "nursery-prop",
    width: 1024,
    height: 768,
    hidden: true,
    dataset: {yardRabbit: ""},
    style: {},
    ownerDocument: doc,
    matches: selector => selector.split(",").map(s => s.trim())
      .some(s => s === "canvas[data-yard-rabbit]" || s === "canvas#yard-rabbit" || s === ".nursery-prop"),
    getAttribute: name => name === "width" ? String(canvas.width) : name === "height" ? String(canvas.height) : null,
  };

  let mountedCanvas = legacyMarkup ? null : canvas;
  let legacyReplaced = false;
  const legacySvg = legacyMarkup ? {
    parentNode: null,
    replaceWith(replacement) {
      legacyReplaced = true;
      mountedCanvas = replacement;
    },
  } : null;
  const legacyGroup = legacyMarkup ? {id: "yard-bunny", ownerSVGElement: legacySvg} : null;

  const floorNode = {
    dataset: {
      floorCell: "8",
      roomFloors: "460,462,464,468",
      roomMaterials: "2222,2222",
      roomLedges: "12,86,120,106;505,152,785,172",
    },
  };

  const babies = new Map();
  const toys = [];
  const dispatchedEvents = [];

  const scene = Object.assign(new EventTarget(), {
    dataset: {room: "Back Yard", seedGround: "0,464,1023,767;423,326,790,463"},
    style: {},
    hidden,
    ownerDocument: doc,
    getBoundingClientRect: () => ({left: 0, top: 0, right: 512, bottom: 384, width: 512, height: 384}),
    closest: selector => selector === "[hidden]" && scene.hidden ? scene : null,
    setPointerCapture(id) { scene.capturedPointer = id; },
    hasPointerCapture(id) { return scene.capturedPointer === id; },
    releasePointerCapture(id) { if (scene.capturedPointer === id) scene.capturedPointer = null; },
    querySelector(selector) {
      if (selector.includes("canvas#yard-rabbit") || selector.includes("canvas[data-yard-rabbit]")) return mountedCanvas;
      if (selector === "#yard-bunny") return legacyReplaced ? null : legacyGroup;
      if (selector === "[data-room-floors]") return floorNode;
      if (selector === ".backdrop") return {width: 1024, height: 768, getAttribute: k => k === "width" ? "1024" : "768"};
      if (selector === '[data-held="true"]') return scene.babyHeld ? {dataset: {held: "true"}} : null;
      return null;
    },
    querySelectorAll(selector) {
      if (selector === ".movable-toy > g[id]") return toys;
      return [];
    },
  });
  if (legacySvg) legacySvg.parentNode = scene;

  const origDispatch = scene.dispatchEvent.bind(scene);
  scene.dispatchEvent = event => {
    if (event.type === "babyz-draw-order") {
      event.detail.babies = babies;
    } else {
      dispatchedEvents.push(event);
    }
    return origDispatch(event);
  };

  Object.assign(doc, {
    defaultView: view,
    hidden: false,
    hasFocus: () => true,
    getElementById: id => byId.get(id) ?? null,
    createElement(tag) {
      assert.equal(tag, "canvas");
      return {...canvas, dataset: {}, style: {}};
    },
  });

  function addToy({id, kind, rect = [200, 500, 240, 540], edible, suckle, medicine, held = false, babyHolder = ""}) {
    const svgAttrs = new Map();
    const svg = {
      style: {zIndex: "1"},
      getAttribute: k => svgAttrs.get(k) ?? null,
      setAttribute: (k, v) => { svgAttrs.set(k, String(v)); },
      removeAttribute: k => { svgAttrs.delete(k); },
    };
    const toy = Object.assign(new EventTarget(), {
      id,
      ownerSVGElement: svg,
      dataset: {
        toyKind: kind,
        hitRect: rect.join(","),
        ...(edible !== undefined ? {edible: String(edible)} : {}),
        ...(suckle !== undefined ? {suckle: String(suckle)} : {}),
        ...(medicine !== undefined ? {medicine: String(medicine)} : {}),
        ...(held ? {held: "true"} : {}),
        ...(babyHolder ? {babyHolder} : {}),
      },
      getAttribute: () => null,
      closest: sel => sel === ".scene" ? scene : sel.includes(".movable-toy") ? svg : null,
    });
    byId.set(id, toy);
    toys.push(toy);
    return toy;
  }

  return {
    doc,
    view,
    scene,
    get canvas() { return mountedCanvas; },
    timers,
    babies,
    toys,
    byId,
    dispatchedEvents,
    addToy,
  };
}

function makeMockEngineFactory() {
  const calls = {
    createArgs: null,
    spawnCount: 0,
    despawnCount: 0,
    closeCount: 0,
    callsToRabbit: [],
    pointers: [],
    releases: 0,
    mutedValues: [],
    proxies: [],
  };
  let state = {present: false, visible: false, held: false, petting: false, cursor: "default", rect: null, fall: 0};
  let hitBox = [300, 480, 420, 590];
  let callbacks = {};

  async function loadEngine(args) {
    calls.createArgs = args;
    callbacks = args;
    return {
      spawnRabbit: async () => {
        calls.spawnCount++;
        state = {present: true, visible: true, held: false, petting: false, cursor: "pointer", rect: [...hitBox], fall: 0};
        return state;
      },
      despawnRabbit: async () => {
        calls.despawnCount++;
        state = {present: false, visible: false, held: false, petting: false, cursor: "default", rect: null, fall: 0};
      },
      callRabbit: async point => {
        calls.callsToRabbit.push(point);
        state = {present: true, visible: true, held: false, petting: false, cursor: "pointer", rect: [...hitBox], fall: 0};
        return state;
      },
      hitTest: (x, y) => Boolean(state.visible && x >= hitBox[0] && x < hitBox[2] && y >= hitBox[1] && y < hitBox[3]),
      pointer: ev => {
        calls.pointers.push(ev);
        if (ev.type === "down" && ev.button === 2) {
          state = {...state, held: true, petting: false, cursor: "grabbing"};
          callbacks.onState?.(state);
        } else if (ev.type === "down" && ev.button === 0) {
          state = {...state, petting: true, cursor: "grab"};
          callbacks.onState?.(state);
        } else if (ev.type === "up") {
          state = {...state, held: false, petting: false, cursor: "pointer"};
          callbacks.onState?.(state);
        }
        return true;
      },
      releasePointerCapture: () => { calls.releases++; },
      syncProxies: snapshot => { calls.proxies.push(snapshot); },
      setMuted: val => { calls.mutedValues.push(val); },
      getState: () => state,
      close: async () => { calls.closeCount++; },
    };
  }

  return {
    loadEngine,
    calls,
    emitState(next) {
      state = {...state, ...next};
      if (Array.isArray(next.rect)) hitBox = [...next.rect];
      callbacks.onState?.(state);
    },
    emitBallImpulse(payload) { callbacks.onBallImpulse?.(payload); },
    emitFoodConsumed(payload) { callbacks.onFoodConsumed?.(payload); },
  };
}

test("bindBunny upgrades legacy markup, boots lazily with Back Yard geometry, and degrades silently offline", async () => {
  // Offline file: protocol and 404 runtime config do not throw or break the Back Yard.
  const offline = makeYardFixture({protocol: "file:"});
  const offlineBinding = bindBunny(offline.scene, () => 0);
  offlineBinding.update(1);
  await new Promise(r => setImmediate(r));
  assert.equal(offline.canvas.hidden, true);

  const missing = makeYardFixture();
  const missingBinding = bindBunny(missing.scene, () => 0, {
    fetchImpl: async () => ({ok: false, status: 404}),
  });
  missingBinding.update(1);
  await new Promise(r => setImmediate(r));
  assert.equal(missing.canvas.hidden, true);

  // Legacy #yard-bunny SVG is replaced cleanly with <canvas id="yard-rabbit" data-yard-rabbit>.
  const yard = makeYardFixture({legacyMarkup: true});
  const mock = makeMockEngineFactory();
  const binding = bindBunny(yard.scene, () => 0, {loadEngine: mock.loadEngine, timers: yard.timers});
  assert.equal(yard.canvas.id, "yard-rabbit");
  assert.equal(yard.canvas.width, 1024);
  assert.equal(yard.canvas.height, 768);

  binding.update(1);
  await new Promise(r => setImmediate(r));
  assert.deepEqual(mock.calls.createArgs.geometry, {
    width: 1024,
    height: 768,
    cell: 8,
    horizons: [460, 462, 464, 468],
    materials: ["2222", "2222"],
    floorRects: [[0, 464, 1023, 767], [423, 326, 790, 463]],
    ledges: [[12, 86, 120, 106], [505, 152, 785, 172]],
    hasSlide: false,
  });
  assert.equal(mock.calls.spawnCount, 0);

  // Arrives once the entry delay frame is reached.
  binding.update(30);
  await new Promise(r => setImmediate(r));
  assert.equal(mock.calls.spawnCount, 1);
  assert.equal(yard.canvas.hidden, false);
  assert.equal(yard.canvas.dataset.hitRect, "300,480,420,590");
});

test("pointer arbitration supports left-stroke petting, right-drag pickup, touch hold pickup, and foreground z-order", async () => {
  const yard = makeYardFixture();
  yard.canvas.style.zIndex = "3";
  const mock = makeMockEngineFactory();
  const binding = bindBunny(yard.scene, () => 0, {loadEngine: mock.loadEngine, timers: yard.timers});
  binding.update(1);
  await new Promise(r => setImmediate(r));
  binding.update(30);
  await new Promise(r => setImmediate(r));

  // Scene is rendered at half scale (512x384 for 1024x768 room), so client (180, 260) -> room (360, 520) inside [300,480,420,590].
  const pointerEvent = (type, {target, ...init} = {}) => {
    const ev = Object.assign(new Event(type, {bubbles: true, cancelable: true}), {
      isPrimary: true,
      pointerId: 7,
      button: 0,
      buttons: 1,
      clientX: 180,
      clientY: 260,
      pointerType: "mouse",
      altKey: false,
      ...init,
    });
    if (target) Object.defineProperty(ev, "target", {configurable: true, value: target});
    return ev;
  };

  // 1. A foreground toy (zIndex 5 > rabbit zIndex 3) keeps its press.
  const frontSvg = {style: {zIndex: "5"}};
  const overFrontToy = pointerEvent("pointerdown", {
    target: {closest: sel => sel.includes(".movable-toy") ? frontSvg : null},
  });
  yard.scene.dispatchEvent(overFrontToy);
  assert.equal(overFrontToy.defaultPrevented, false);
  assert.equal(mock.calls.pointers.length, 0);

  // 2. A foreground baby (zIndex 6 > rabbit zIndex 3) covering (360, 520) keeps its press.
  const babyView = {id: "baby-main", style: {zIndex: "6"}};
  yard.babies.set(babyView, {rect: [320, 490, 400, 600]});
  const overFrontBaby = pointerEvent("pointerdown");
  yard.scene.dispatchEvent(overFrontBaby);
  assert.equal(overFrontBaby.defaultPrevented, false);
  assert.equal(mock.calls.pointers.length, 0);
  yard.babies.clear();

  // 3. Left-drag over the rabbit pets it with button 0 without locking heldToy.
  const petDown = pointerEvent("pointerdown");
  yard.scene.dispatchEvent(petDown);
  assert.equal(petDown.defaultPrevented, true);
  assert.equal(yard.scene.dataset.heldToy, undefined);
  yard.scene.dispatchEvent(pointerEvent("pointermove", {clientX: 190, clientY: 265}));
  yard.scene.dispatchEvent(pointerEvent("pointerup", {clientX: 190, clientY: 265, buttons: 0}));
  assert.deepEqual(mock.calls.pointers.map(p => [p.type, p.button, p.x, p.y]), [
    ["down", 0, 360, 520],
    ["move", 0, 380, 530],
    ["up", 0, 380, 530],
  ]);
  mock.calls.pointers.length = 0;

  // 4. Right-drag over the rabbit picks it up with button 2, marks heldToy, and suppresses contextmenu.
  const grabDown = pointerEvent("pointerdown", {button: 2, buttons: 2});
  yard.scene.dispatchEvent(grabDown);
  assert.equal(grabDown.defaultPrevented, true);
  assert.equal(yard.scene.dataset.heldToy, "yard-rabbit");
  assert.equal(yard.canvas.dataset.held, "true");
  const menu = new Event("contextmenu", {bubbles: true, cancelable: true});
  yard.scene.dispatchEvent(menu);
  assert.equal(menu.defaultPrevented, true);
  yard.scene.dispatchEvent(pointerEvent("pointerup", {button: 2, buttons: 0}));
  assert.equal(yard.scene.dataset.heldToy, undefined);
  assert.equal(yard.canvas.dataset.held, undefined);
  mock.calls.pointers.length = 0;

  // 5. Touch hold (~450 ms stationary) upgrades from left-petting to right-button pickup.
  yard.scene.dispatchEvent(pointerEvent("pointerdown", {pointerId: 9, pointerType: "touch"}));
  assert.equal(mock.calls.pointers.at(-1).button, 0);
  yard.timers.flushAll();
  assert.deepEqual(mock.calls.pointers.map(p => [p.type, p.button]), [
    ["down", 0],
    ["up", 0],
    ["down", 2],
  ]);
  assert.equal(yard.scene.dataset.heldToy, "yard-rabbit");
  yard.scene.dispatchEvent(pointerEvent("pointerup", {pointerId: 9, pointerType: "touch", buttons: 0}));
  assert.equal(yard.scene.dataset.heldToy, undefined);
});

test("draw-order and camera integrate canvas#yard-rabbit with babies, toys, and background modes", async () => {
  const rabbit = {
    id: "yard-rabbit",
    localName: "canvas",
    hidden: false,
    shown: true,
    dataset: {yardRabbit: "", hitRect: "120,210,195,275"},
    style: {},
    firstElementChild: null,
    matches: sel => sel.split(",").map(s => s.trim()).includes("canvas[data-yard-rabbit]"),
    getAttribute: () => null,
    getBoundingClientRect: () => ({left: 0, top: 0, right: 1024, bottom: 768, width: 1024, height: 768}),
  };
  const babySvg = {
    id: "baby-layer",
    localName: "svg",
    shown: true,
    style: {},
    firstElementChild: null,
    matches: sel => sel.split(",").map(s => s.trim()).includes(".entry-centers"),
    getAttribute: () => null,
  };
  const drawScene = {
    dataset: {},
    hidden: false,
    closest: () => null,
    querySelector: sel => sel === "[data-yard-rabbit]" ? rabbit : null,
    querySelectorAll: sel => sel === ":scope > svg" ? [babySvg] : [],
    dispatchEvent(ev) {
      if (ev.type === "babyz-draw-order") Object.assign(ev.detail, {rect: [100, 180, 160, 260], offset: 0});
    },
  };
  let tickOrder = null;
  bindDrawOrder({querySelectorAll: () => [drawScene]}, {setInterval(fn) { tickOrder = fn; }});
  // Rabbit bottom 275 > baby bottom 260 -> rabbit sorts in front of baby.
  assert.ok(Number(rabbit.style.zIndex) > Number(babySvg.style.zIndex));
  // Rabbit higher up the lawn (bottom 230 < baby 260), separated horizontally, sorts behind baby,
  // unless picked up (held -> +10000).
  rabbit.dataset.hitRect = "300,170,380,230";
  tickOrder();
  assert.ok(Number(rabbit.style.zIndex) < Number(babySvg.style.zIndex));
  rabbit.dataset.held = "true";
  tickOrder();
  assert.ok(Number(rabbit.style.zIndex) > Number(babySvg.style.zIndex));
  delete rabbit.dataset.held;

  // Camera test: overlapping rabbit widens photoRect and draws into both background and white-background photos.
  rabbit.dataset.hitRect = "140,220,195,280";
  rabbit.style.zIndex = "3";
  const poseNode = {
    localName: "use",
    shown: true,
    attributes: [{name: "href", value: "#pose-0"}, {name: "data-house-baby", value: ""}],
    children: [],
    hasAttribute: k => k === "data-house-baby",
    getAttribute: k => k === "href" ? "#pose-0" : k === "data-house-baby" ? "" : null,
    getBoundingClientRect: () => ({left: 100, top: 200, right: 150, bottom: 260, width: 50, height: 60}),
    contains(n) { return n === this; },
  };
  const svgLayer = {
    localName: "svg",
    shown: true,
    style: {zIndex: "2"},
    attributes: [],
    children: [poseNode],
    getAttribute: () => null,
    contains: n => n === svgLayer || n === poseNode,
    cloneNode() { return svgLayer; },
    append() {},
    prepend() {},
    querySelectorAll: sel => sel === "*" ? [poseNode] : sel === "[id]" ? [] : [],
  };
  poseNode.ownerSVGElement = svgLayer;
  const poseDef = {
    id: "pose-0",
    localName: "g",
    shown: true,
    attributes: [{name: "id", value: "pose-0"}],
    children: [],
    getAttribute: k => k === "id" ? "pose-0" : null,
    cloneNode() { return poseDef; },
    querySelectorAll: () => [],
  };
  const drawnSources = [];
  const camDoc = {
    getElementById: id => id === "pose-0" ? poseDef : id === "babyz-storage" ? {dataset: {adoptionId: "a1"}} : null,
    createElementNS: () => ({
      localName: "defs", attributes: [], children: [], append() {}, prepend() {}, remove() {}, querySelectorAll: () => [],
    }),
    defaultView: {
      getComputedStyle: () => ({display: "block", visibility: "visible", opacity: "1", imageRendering: "pixelated", shapeRendering: "crispEdges"}),
      Blob,
      URL: {createObjectURL: b => b, revokeObjectURL() {}},
      Image: class { async decode() { this.tag = "baby-svg"; } },
    },
    createElement: () => ({
      getContext: () => ({
        fillRect() {},
        drawImage(src, x, y, w, h) { drawnSources.push({src: src.id || src.tag, x, y, w, h}); },
      }),
    }),
  };
  const camScene = {
    children: [svgLayer, rabbit],
    getBoundingClientRect: () => ({left: 0, top: 0, right: 1024, bottom: 768, width: 1024, height: 768}),
    querySelector: sel => sel === "[data-yard-rabbit]" ? rabbit : null,
    querySelectorAll: sel => sel === "use[data-house-baby]" ? [poseNode] : [],
  };

  const portrait = capturePhoto(camDoc, camScene, [1024, 768], {kind: PHOTO_KINDS.another, background: false});
  const portraitCanvas = await portrait.canvas;
  // Baby [100..150, 200..260] + overlapping rabbit [140..195, 220..280] -> [100..196, 200..280] => 96x80!
  assert.deepEqual([portraitCanvas.width, portraitCanvas.height], [96, 80]);
  assert.deepEqual(drawnSources.map(d => d.src), ["baby-svg", "yard-rabbit"]);

  // Non-overlapping rabbit is omitted from white-background portrait.
  drawnSources.length = 0;
  rabbit.dataset.hitRect = "500,500,580,580";
  const soloPortrait = await capturePhoto(camDoc, camScene, [1024, 768], {kind: PHOTO_KINDS.another, background: false}).canvas;
  assert.deepEqual([soloPortrait.width, soloPortrait.height], [52, 60]);
  assert.deepEqual(drawnSources.map(d => d.src), ["baby-svg"]);
});

test("sound options, voice words, watering can, ball impulses, and food consumption bridge across engines", async () => {
  const yard = makeYardFixture();
  const master = Object.assign(new EventTarget(), {checked: true});
  const area = Object.assign(new EventTarget(), {checked: true});
  const front = Object.assign(new EventTarget(), {checked: true});
  yard.byId.set("babyz-sounds", master);
  yard.byId.set("babyz-area-sounds", area);
  yard.byId.set("babyz-front-sounds", front);
  bindSoundOptions(yard.doc, null);
  front.checked = true;
  front.dispatchEvent(new Event("change"));

  const mock = makeMockEngineFactory();
  const binding = bindBunny(yard.scene, () => 0, {loadEngine: mock.loadEngine, timers: yard.timers});
  binding.update(1);
  await new Promise(r => setImmediate(r));
  binding.update(30);
  await new Promise(r => setImmediate(r));

  // Sound sync: blurring with front-only sounds mutes the rabbit; focusing unmutes it.
  yard.view.dispatchEvent(new Event("blur"));
  assert.equal(mock.calls.mutedValues.at(-1), true);
  yard.view.dispatchEvent(new Event("focus"));
  assert.equal(mock.calls.mutedValues.at(-1), false);

  // Voice summon (concept 102 and text "rabbit") calls callRabbit.
  yard.doc.dispatchEvent(new CustomEvent("babyz-voice-word", {detail: {concept: 102, text: "ba nee"}}));
  await new Promise(r => setImmediate(r));
  assert.equal(mock.calls.callsToRabbit.length, 1);

  // Event 19 every 28th frame and babyz-lesson-visitors expose concept 102.
  binding.update(56);
  const event19 = yard.dispatchedEvents.find(e => e.type === "babyz-event-to-all" && e.detail?.event === 19);
  assert.ok(event19);
  assert.equal(event19.detail.sprite.concept, 102);
  const visitors = {sprites: []};
  yard.scene.dispatchEvent(new CustomEvent("babyz-lesson-visitors", {detail: visitors}));
  assert.equal(visitors.sprites.length, 1);
  assert.equal(visitors.sprites[0].concept, 102);

  // Watering Can pour over the rabbit registers #yard-rabbit under the stream and passes wateringCan to syncProxies.
  const ball = yard.addToy({id: "back-yard-beach-ball", kind: "beach-ball", rect: [220, 500, 270, 550]});
  const cracker = yard.addToy({id: "kitchen-cracker-1-closet-1", kind: "cracker", rect: [340, 510, 360, 530], edible: 100});
  yard.addToy({id: "kitchen-milk-bottle", kind: "milk-bottle", rect: [450, 500, 480, 560], suckle: "", medicine: -1});
  yard.addToy({id: "medicine-dropper-1", kind: "medicine-dropper", rect: [490, 500, 510, 540], suckle: "", medicine: 100});

  const pourDetail = {toy: {id: "watering-can"}, rect: [320, 470, 370, 560], under: []};
  yard.scene.dispatchEvent(new CustomEvent("babyz-toy-pour", {detail: pourDetail}));
  assert.deepEqual(pourDetail.under, [yard.canvas]);

  // Simulate throwing the beach ball from the hand (held on frame 58 -> released on frame 60 => fromHand: true).
  yard.scene.dataset.heldToy = ball.id;
  binding.update(58);
  delete yard.scene.dataset.heldToy;
  binding.update(60);
  const latestSync = mock.calls.proxies.at(-1);
  assert.equal(latestSync.balls.length, 1);
  assert.equal(latestSync.balls[0].id, ball.id);
  assert.equal(latestSync.balls[0].fromHand, true);
  // Cracker and milk bottle are synced as foods; medicine dropper (medicine 100) is excluded.
  assert.deepEqual(latestSync.foods.map(f => [f.id, f.kind]), [
    ["kitchen-cracker-1-closet-1", "cracker"],
    ["kitchen-milk-bottle", "milk-bottle"],
  ]);
  assert.equal(latestSync.wateringCan?.pouring, true);

  // Rabbit batting the ball fires babyz-ball-impulse on the ball element.
  const impulses = [];
  ball.addEventListener("babyz-ball-impulse", e => impulses.push(e.detail));
  mock.emitBallImpulse({id: ball.id, vx: 9, vy: -3});
  assert.deepEqual(impulses, [{vx: 9, vy: -3}]);

  // Rabbit carrying a loose ball dispatches babyz-rabbit-ball-carry and yields immediately if the player grabs it.
  const carries = [];
  ball.addEventListener("babyz-rabbit-ball-carry", e => carries.push(e.detail));
  mock.emitState({carriedBall: {id: ball.id, x: 350, y: 530}});
  assert.deepEqual(carries, [{holding: true, x: 350, y: 530}]);
  yard.scene.dataset.heldToy = ball.id;
  mock.emitState({carriedBall: {id: ball.id, x: 360, y: 532}});
  assert.deepEqual(carries.at(-1), {holding: false});
  delete yard.scene.dataset.heldToy;

  // Left-stroke petting animates #babyz-petting-hand frames and restores scene.style.cursor on release.
  const petFrames = Object.fromEntries(
    [1000, 1002, 1120, 1121, 1122, 1123, 1140, 1141, 1142, 1143, 1144, 1145, 1146].map(n => [
      n,
      {src: `./assets/hand-${n}.png`, x: 5, y: 6},
    ]),
  );
  yard.byId.set("babyz-petting-hand", {textContent: JSON.stringify(petFrames)});
  const petDown = Object.assign(new Event("pointerdown", {bubbles: true, cancelable: true}), {
    isPrimary: true,
    pointerId: 12,
    button: 0,
    buttons: 1,
    clientX: 180,
    clientY: 260,
    pointerType: "mouse",
  });
  yard.scene.dispatchEvent(petDown);
  assert.match(yard.scene.style.cursor, /hand-1120\.png/);
  binding.update(61);
  assert.match(yard.scene.style.cursor, /hand-1121\.png/);
  const petUp = Object.assign(new Event("pointerup", {bubbles: true, cancelable: true}), {
    isPrimary: true,
    pointerId: 12,
    button: 0,
    buttons: 0,
    clientX: 180,
    clientY: 260,
    pointerType: "mouse",
  });
  yard.scene.dispatchEvent(petUp);
  assert.equal(yard.scene.style.cursor, "");

  // Rabbit eating the cracker fires babyz-treat-eaten on document.
  const eaten = [];
  yard.doc.addEventListener("babyz-treat-eaten", e => eaten.push(e.detail));
  mock.emitFoodConsumed({id: cracker.id});
  assert.deepEqual(eaten, [{toy: cracker.id}]);

  // Leaving the yard hides the canvas, mutes audio, and despawns; non-persisted pagehide closes the engine.
  binding.leave();
  assert.equal(yard.canvas.hidden, true);
  assert.equal(mock.calls.despawnCount, 1);
  yard.view.dispatchEvent(Object.assign(new Event("pagehide"), {persisted: false}));
  await new Promise(r => setImmediate(r));
  assert.equal(mock.calls.closeCount, 1);
});

test("bindBunny uses adoptedStyleSheets and data-pet-hand without inline style writes when CSSStyleSheet is available", async () => {
  const yard = makeYardFixture();
  const mock = makeMockEngineFactory();
  const petFrames = Object.fromEntries(
    [1000, 1002, 1120, 1121, 1122, 1123, 1140].map(n => [n, {src: `./assets/hand-${n}.png`, x: 4, y: 3}]),
  );
  yard.byId.set("babyz-petting-hand", {textContent: JSON.stringify(petFrames)});
  yard.doc.baseURI = "https://example.invalid/babyz/";
  yard.doc.adoptedStyleSheets = [];
  yard.view.CSSStyleSheet = class { replaceSync(text) { this.text = text; } };
  yard.canvas.style = new Proxy({}, {
    set() { throw new Error("CSP style-src 'self' forbids inline canvas.style writes"); },
  });
  yard.scene.style = new Proxy({}, {
    set() { throw new Error("CSP style-src 'self' forbids inline scene.style writes"); },
  });

  const binding = bindBunny(yard.scene, () => 0, {
    timers: yard.timers,
    loadEngine: opts => mock.loadEngine(opts),
  });
  binding.update(1);
  await new Promise(r => setImmediate(r));
  for (let frame = 2; frame <= 10; frame++) binding.update(frame);
  await new Promise(r => setImmediate(r));

  assert.equal(yard.doc.adoptedStyleSheets.length, 1);
  assert.match(yard.doc.adoptedStyleSheets[0].text, /canvas#yard-rabbit/);

  const petDown = Object.assign(new Event("pointerdown", {bubbles: true, cancelable: true}), {
    isPrimary: true,
    pointerId: 33,
    button: 0,
    buttons: 1,
    clientX: 180,
    clientY: 260,
    pointerType: "mouse",
  });
  yard.scene.dispatchEvent(petDown);
  assert.equal(yard.doc.adoptedStyleSheets.length, 2);
  assert.match(yard.doc.adoptedStyleSheets[1].text, /\[data-pet-hand="1120"\]/);
  assert.equal(yard.scene.dataset.petHand, "1120");
  binding.update(11);
  assert.equal(yard.scene.dataset.petHand, "1121");
  const petUp = Object.assign(new Event("pointerup", {bubbles: true, cancelable: true}), {
    isPrimary: true,
    pointerId: 33,
    button: 0,
    buttons: 0,
    clientX: 180,
    clientY: 260,
    pointerType: "mouse",
  });
  yard.scene.dispatchEvent(petUp);
  assert.equal(yard.scene.dataset.petHand, undefined);
});

test("held rabbit avoids redundant data-held-toy writes and carried items hide duplicate Babyz SVG for Petz DrawStacked", async () => {
  const yard = makeYardFixture();
  yard.scene.dataset.slide = "150,100,325,225,250,220,-26";
  const plush = yard.addToy({id: "yard-catz-plush", kind: "catz-plush", rect: [420, 520, 470, 575]});
  const drum = yard.addToy({id: "yard-drum", kind: "drum", rect: [600, 560, 680, 630]});
  const mock = makeMockEngineFactory();
  const binding = bindBunny(yard.scene, () => 0, {loadEngine: mock.loadEngine, timers: yard.timers});
  binding.update(1);
  await new Promise(r => setImmediate(r));
  assert.equal(mock.calls.createArgs.geometry.hasSlide, true);
  binding.update(30);
  await new Promise(r => setImmediate(r));

  // Track writes to scene.dataset.heldToy across repeated held state updates.
  let heldToyWrites = 0;
  let heldToyVal = undefined;
  Object.defineProperty(yard.scene.dataset, "heldToy", {
    configurable: true,
    enumerable: true,
    get: () => heldToyVal,
    set: val => {
      heldToyWrites++;
      heldToyVal = val;
    },
  });

  mock.emitState({held: true, visible: true, present: true, rect: [300, 320, 410, 430]});
  mock.emitState({held: true, visible: true, present: true, rect: [305, 315, 415, 425]});
  mock.emitState({held: true, visible: true, present: true, rect: [310, 310, 420, 420]});
  assert.equal(heldToyWrites, 1);
  assert.equal(yard.scene.dataset.heldToy, "yard-rabbit");

  // While Petz renders a carried toy through DrawStacked, Babyz hides the duplicate SVG and restores it on release/impulse.
  const carryEvents = [];
  plush.addEventListener("babyz-rabbit-ball-carry", e => carryEvents.push(e.detail));
  mock.emitState({
    held: false,
    visible: true,
    present: true,
    rect: [400, 470, 510, 575],
    carriedItem: {id: plush.id, group: "item", x: 455, y: 518},
  });
  assert.equal(plush.dataset.rabbitCarried, "true");
  assert.equal(plush.ownerSVGElement.getAttribute("opacity"), "0");
  assert.deepEqual(carryEvents.at(-1), {holding: true, x: 455, y: 518});

  binding.update(32);
  const lastSync = mock.calls.proxies.at(-1);
  assert.equal(lastSync.items.length, 1);
  assert.equal(lastSync.items[0].id, plush.id);
  assert.equal(lastSync.obstacles.length, 1);
  assert.deepEqual(lastSync.obstacles[0], [600, 560, 680, 630]);
  void drum;

  mock.emitBallImpulse({id: plush.id, vx: 6, vy: -4});
  assert.equal(plush.dataset.rabbitCarried, undefined);
  assert.equal(plush.ownerSVGElement.getAttribute("opacity"), null);
});
