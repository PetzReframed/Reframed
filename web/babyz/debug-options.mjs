// Debug Options for Babyz Reframed: simulation Pause / Resume / Step One Tick, runtime
// diagnostics readout and copy, room boundaries & hitboxes canvas overlay (shared with
// Petz Reframed), backup reminder trigger, and Reset Game (rooms/settings vs full reset).
import {createBrowserDebugGeometryFrames} from "../shared/browser-debug-geometry-frames.js";
import {regionOutlines} from "../shared/browser-debug-region-outlines.js";
import {activeBabyzRoom} from "./scene-options.mjs";
import {houseBabies, resetBabyzRoomsAndSettings, resetBabyzStorage} from "./storage.mjs";

const AUTO_START_KEY = "babyz:auto-start";
const SHAPE_LIMIT = 4096;

function parseRect(text) {
  if (typeof text !== "string" || !text) return null;
  const parts = text.split(",").map(Number);
  if (parts.length !== 4 || parts.some(value => !Number.isFinite(value))) return null;
  const [left, top, right, bottom] = parts;
  if (right <= left || bottom <= top) return null;
  return [left, top, right, bottom];
}

function parseLeadingRect(text) {
  if (typeof text !== "string" || !text) return null;
  const parts = text.split(",").slice(0, 4).map(Number);
  if (parts.length !== 4 || parts.some(value => !Number.isFinite(value))) return null;
  const [left, top, right, bottom] = parts;
  if (right <= left || bottom <= top) return null;
  return [left, top, right, bottom];
}

function parseRectList(text, parser = parseRect) {
  if (typeof text !== "string" || !text) return [];
  const out = [];
  for (const part of text.split(";")) {
    const rect = parser(part.trim());
    if (rect) out.push(rect);
  }
  return out;
}

function translateRect(rect, dx, dy) {
  return rect ? [rect[0] + dx, rect[1] + dy, rect[2] + dx, rect[3] + dy] : null;
}

function unionRects(rows) {
  if (!rows.length) return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const [l, t, r, b] of rows) {
    if (l < left) left = l;
    if (t < top) top = t;
    if (r > right) right = r;
    if (b > bottom) bottom = b;
  }
  return right > left && bottom > top ? [left, top, right, bottom] : null;
}

function parseSvgTransform(text) {
  if (typeof text !== "string" || !text) return [0, 0, 1, 1];
  let tx = 0, ty = 0, sx = 1, sy = 1;
  const pattern = /(translate|scale)\(\s*([+-]?(?:\d+\.?\d*|\.\d+))(?:[\s,]+([+-]?(?:\d+\.?\d*|\.\d+)))?\s*\)/g;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const a = Number(match[2]);
    const b = match[3] === undefined ? undefined : Number(match[3]);
    if (match[1] === "translate") {
      tx += a * sx;
      ty += (b ?? 0) * sy;
    } else {
      sx *= a;
      sy *= b ?? a;
    }
  }
  return [tx, ty, sx, sy];
}

function sceneDimensions(scene) {
  const firstSvg = scene?.querySelector?.("svg[viewBox]");
  const vb = firstSvg?.viewBox?.baseVal;
  if (vb?.width > 0 && vb?.height > 0) return [vb.width, vb.height];
  const img = scene?.querySelector?.("img[width][height]");
  const w = Number(img?.getAttribute?.("width")) || 1024;
  const h = Number(img?.getAttribute?.("height")) || 768;
  return [w, h];
}

function prettyName(raw, fallback = "") {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  const cleaned = raw.trim().replace(/[-_]+/g, " ");
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function closetTitle(closet) {
  const id = String(closet?.id ?? "");
  if (id === "nursery-bookshelf") return "Bookshelf";
  if (id === "family-room-records") return "Record cabinet";
  if (id === "kitchen-closet") return "Food closet";
  if (id === "attic-closet") return "Storage closet";
  if (id === "playroom-closet") return "Toy closet";
  if (id) return prettyName(id.replace(/^changeroom-/, ""), "Closet");
  return "Closet";
}

function readMovableElementRect(node) {
  if (!node) return null;
  const direct = parseRect(node.dataset?.hitRect);
  if (direct) return direct;
  const [tx, ty] = parseSvgTransform(node.getAttribute?.("transform") ?? "");
  const draw = parseRect(node.dataset?.drawRect);
  if (draw) return translateRect(draw, tx, ty);
  const frame = node.querySelector?.(":is([data-toy-frame], [data-food-frame], [data-genie-frame], [data-record]):not([display=none])") ??
    node.querySelector?.(":scope > rect");
  if (frame) {
    const fx = Number(frame.getAttribute?.("x")) || 0;
    const fy = Number(frame.getAttribute?.("y")) || 0;
    const fw = Number(frame.getAttribute?.("width")) || 0;
    const fh = Number(frame.getAttribute?.("height")) || 0;
    if (fw > 0 && fh > 0) return [tx + fx, ty + fy, tx + fx + fw, ty + fy + fh];
  }
  return null;
}

export function collectBabyzGeometry(scene) {
  const [width, height] = sceneDimensions(scene);
  const geometry = {width, height, rects: [], polygons: [], circles: []};

  const addRect = (kind, label, rect) => {
    if (geometry.rects.length >= SHAPE_LIMIT || !Array.isArray(rect) || rect.length !== 4) return;
    if (!rect.every(Number.isFinite) || rect[2] <= rect[0] || rect[3] <= rect[1]) return;
    geometry.rects.push({kind, label, x: rect[0], y: rect[1], width: rect[2] - rect[0], height: rect[3] - rect[1]});
  };

  const addMerged = (rows, kind, label) => {
    if (!rows.length) return;
    const outlines = regionOutlines(rows);
    if (outlines === null) {
      rows.forEach((row, index) => addRect(kind, index === 0 || kind === "region" ? label : "", row));
      return;
    }
    for (const {points, hole} of outlines) {
      const text = hole ? "" : label;
      if (points.length === 4) {
        const xs = points.map(p => p[0]);
        const ys = points.map(p => p[1]);
        addRect(kind, text, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
      } else if (geometry.polygons.length < SHAPE_LIMIT) {
        geometry.polygons.push({kind, label: text, closed: true, points});
      }
    }
  };

  addRect("room", "Room viewport", [0, 0, width, height]);

  // Stepped floor surface horizon from the room's SRF column grid.
  const floorNode = scene?.querySelector?.("[data-room-floors]");
  const floorCell = Number(floorNode?.dataset?.floorCell) || 8;
  const floorHeights = (floorNode?.dataset?.roomFloors ?? "")
    .split(",")
    .filter(part => part.trim() !== "")
    .map(Number)
    .filter(Number.isFinite);
  if (floorHeights.length > 0 && floorCell > 0) {
    const points = [[0, floorHeights[0]]];
    for (let i = 1; i < floorHeights.length; i++) {
      const x = Math.min(width, i * floorCell);
      if (x <= 0 || x >= width) continue;
      if (floorHeights[i] !== floorHeights[i - 1]) {
        points.push([x, floorHeights[i - 1]], [x, floorHeights[i]]);
      }
    }
    points.push([width, floorHeights.at(-1)]);
    geometry.polygons.push({kind: "room", label: "Floor horizon", closed: false, points});
  }

  // Adjacency regions (merged into exact outer boundaries via regionOutlines).
  addMerged(parseRectList(scene?.dataset?.seedGround), "region", "Region 2: Planting seeds");
  addMerged(parseRectList(scene?.dataset?.wall), "region", "Region 3: Hanging and mounting");
  addMerged(parseRectList(scene?.dataset?.magnetZones), "region", "Magnet zone");
  if (scene?.dataset?.mirror) {
    const mirror = parseRect(scene.dataset.mirror);
    if (mirror) addRect("region", "Mirror", mirror);
  }
  for (const bflyLayer of scene?.querySelectorAll?.("[data-butterfly-layer]") ?? []) {
    const windowRows = parseRectList(bflyLayer.dataset?.window);
    if (bflyLayer.dataset?.windows) {
      try {
        for (const entry of JSON.parse(bflyLayer.dataset.windows)) {
          if (Array.isArray(entry?.[0]) && entry[0].length === 4) windowRows.push(entry[0].map(Number));
        }
      } catch {
        // Ignore malformed window metadata.
      }
    }
    addMerged(windowRows, "region", "Window flight");
  }

  // Short ledges (ROOM_LEDGES) and tall furniture seating ledges.
  const ledges = parseRectList(floorNode?.dataset?.roomLedges);
  ledges.forEach((rect, index) => addRect("shelf", `Ledge ${index + 1}`, rect));

  addMerged(parseRectList(scene?.dataset?.cribLedges, parseLeadingRect), "shelf", "Crib");
  const cribDrop = parseRect(scene?.dataset?.cribDrop);
  if (cribDrop) addRect("hit", "Crib drop area", cribDrop);

  for (const [attr, label] of [
    ["chairRect", "High chair"],
    ["chairTray", "Chair tray"],
    ["secondChairRect", "High chair 2"],
    ["secondChairTray", "Chair tray 2"],
    ["bathtubRect", "Bathtub"],
    ["cribRect", "Crib"],
    ["tableRect", "Changing table"],
    ["couchRect", "Couch"],
  ]) {
    const rect = parseRect(scene?.dataset?.[attr]);
    if (rect) addRect("shelf", label, rect);
  }
  const changingTable = parseLeadingRect(scene?.dataset?.changingTable);
  if (changingTable) addRect("shelf", "Changing table", changingTable);
  addMerged(parseRectList(scene?.dataset?.couch, parseLeadingRect), "shelf", "Couch");
  addMerged(parseRectList(scene?.dataset?.slide, parseLeadingRect), "shelf", "Dinosaur slide");

  // Supply closets and the Family Room record cabinet.
  const doc = scene?.ownerDocument;
  for (const closet of scene?.querySelectorAll?.(".closet-contents") ?? []) {
    if (closet.getAttribute?.("display") === "none") continue;
    const title = closetTitle(closet);
    const opening = parseRectList(closet.dataset?.opening);
    const hasDoor = opening.length > 0;
    const isOpen = !hasDoor || closet.dataset?.open === "true";
    if (!isOpen) {
      opening.forEach((rect, idx) => addRect("hit", idx === 0 ? `${title} door` : "", rect));
      continue;
    }
    let slots = parseRectList(closet.dataset?.slots);
    if (!slots.length && closet.id === "family-room-records") {
      try {
        const recordData = JSON.parse(doc?.getElementById?.("family-room-record-data")?.textContent ?? "null");
        if (Array.isArray(recordData?.slots)) {
          slots = recordData.slots.filter(r => Array.isArray(r) && r.length === 4);
        }
      } catch {
        // Ignore absent record metadata.
      }
    }
    const invRect = parseRect(closet.dataset?.rect ?? closet.dataset?.container) ?? unionRects(slots);
    if (invRect) addRect("shelf", `${title} inventory`, invRect);
    for (const slot of slots) addRect("shelf", "", slot);
    const dropRects = parseRectList(closet.dataset?.drop);
    dropRects.forEach((rect, idx) => addRect("hit", idx === 0 ? `${title} drop area` : "", rect));
    const closeRects = parseRectList(closet.dataset?.closing);
    closeRects.forEach((rect, idx) => addRect("hit", idx === 0 ? `${title} close` : "", rect));
    for (const btn of closet.querySelectorAll?.("[data-closet-button]") ?? []) {
      if (btn.getAttribute?.("display") === "none") continue;
      const hit = parseRect(btn.dataset?.hit);
      if (hit) addRect("hit", "", hit);
    }
  }

  // Kitchen Refrigerator, Freezer, Left cabinet, and Middle cabinet.
  for (const fridge of scene?.querySelectorAll?.(".fridge-contents") ?? []) {
    if (fridge.getAttribute?.("display") === "none") continue;
    for (const [prefix, title] of [
      ["", "Fridge"],
      ["freezer", "Freezer"],
      ["left", "Left cabinet"],
      ["middle", "Middle cabinet"],
    ]) {
      const key = suffix => prefix ? `${prefix}${suffix[0].toUpperCase()}${suffix.slice(1)}` : suffix;
      const isOpen = fridge.dataset?.[key("open")] === "true";
      if (!isOpen) {
        const openRects = parseRectList(fridge.dataset?.[key("opening")]);
        openRects.forEach((rect, idx) => addRect("hit", idx === 0 ? `${title} door` : "", rect));
      } else {
        const slots = parseRectList(fridge.dataset?.[key("slots")]);
        const container = parseRect(fridge.dataset?.[key("container")]) ?? unionRects(slots);
        if (container) addRect("shelf", `${title} inventory`, container);
        for (const slot of slots) addRect("shelf", "", slot);
        const closeRects = parseRectList(fridge.dataset?.[key("closing")]);
        closeRects.forEach((rect, idx) => addRect("hit", idx === 0 ? `${title} close` : "", rect));
      }
    }
  }

  // Petz Reframed Carrying Case or classic ToyChest (#babyz-chest).
  const chest = scene?.querySelector?.("#babyz-chest");
  if (chest) {
    if (chest.dataset?.petzCaseActive === "true") {
      const caseBounds = parseRect(chest.dataset?.drawRect);
      if (caseBounds) addRect("draw", "Carrying Case", caseBounds);
      const grid = parseRect(chest.dataset?.petzCaseGrid);
      if (grid) addRect("shelf", "Case inventory", grid);
      for (const cell of parseRectList(chest.dataset?.petzCaseCells)) addRect("shelf", "", cell);
      for (const btn of parseRectList(chest.dataset?.petzCaseButtons)) addRect("hit", "", btn);
      const doorRects = parseRectList(chest.dataset?.petzCaseDoor);
      doorRects.forEach((rect, idx) => addRect("hit", idx === 0 ? "Case door" : "Case lock", rect));
      const slider = parseRect(chest.dataset?.petzCaseSlider);
      if (slider) addRect("hit", "Case scroll", slider);
    } else if (chest.getAttribute?.("display") !== "none") {
      let activeGroup = null;
      for (const group of chest.querySelectorAll?.("[data-chest]") ?? []) {
        if (group.getAttribute?.("display") !== "none") {
          activeGroup = group;
          break;
        }
      }
      const chestRect = parseRect(chest.dataset?.drawRect ?? activeGroup?.dataset?.rect);
      const chestName = activeGroup?.dataset?.chest ? `${activeGroup.dataset.chest} chest` : "Toy chest";
      if (chestRect) addRect("shelf", chestName, chestRect);
      if (activeGroup) {
        const [tx, ty] = parseSvgTransform(activeGroup.getAttribute?.("transform") ?? "");
        const expanded = activeGroup.getAttribute?.("aria-expanded") === "true";
        const lid = parseRect(expanded ? activeGroup.dataset?.openToggle : activeGroup.dataset?.toggle);
        if (lid) addRect("hit", "Chest lid", translateRect(lid, tx, ty));
      }
    }
  }

  // Interactive room controls: openable windows, fireplace switch, sink faucets, diaper pail, record player.
  for (const win of scene?.querySelectorAll?.("input[data-nursery-window][data-stain-area]") ?? []) {
    const rect = parseRect(win.dataset?.stainArea);
    if (rect) addRect("hit", win.getAttribute?.("aria-label") || "Window", rect);
  }
  const fire = scene?.querySelector?.("#family-room-fire[data-switch]");
  if (fire) {
    parseRectList(fire.dataset?.switch).forEach((rect, idx) => addRect("hit", idx === 0 ? "Fireplace switch" : "", rect));
  }
  const sink = scene?.querySelector?.("#kitchen-sink");
  if (sink && sink.getAttribute?.("display") !== "none") {
    for (const tap of sink.querySelectorAll?.("image[data-faucet-on]") ?? []) {
      const fx = Number(tap.getAttribute?.("x")) || 0;
      const fy = Number(tap.getAttribute?.("y")) || 0;
      const fw = Number(tap.getAttribute?.("width")) || 0;
      const fh = Number(tap.getAttribute?.("height")) || 0;
      if (fw > 0 && fh > 0) {
        const name = tap.dataset?.faucetOn === "LFaucet" ? "Left faucet" : "Right faucet";
        addRect("hit", name, [fx, fy, fx + fw, fy + fh]);
      }
    }
  }
  const genie = scene?.querySelector?.("#diaper-genie");
  if (genie && genie.getAttribute?.("display") !== "none") {
    const rect = readMovableElementRect(genie);
    if (rect) {
      addRect("hit", "Diaper pail", rect);
      addRect("region", "Diaper drop", [rect[0] - 5, rect[1], rect[2] + 5, rect[3] + 90]);
    }
  }
  for (const player of scene?.querySelectorAll?.("[data-record-player]") ?? []) {
    const rect = parseRect(player.dataset?.drawRect);
    if (rect) addRect("hit", "Record player", rect);
  }
  for (const disc of scene?.querySelectorAll?.("svg[data-record-layer] [data-record]:not([display=none])") ?? []) {
    const rect = readMovableElementRect(disc);
    if (rect) addRect("hit", "Record", rect);
  }

  // Movable toys, nursery props, food stains, soap bubbles, and butterflies.
  for (const view of scene?.querySelectorAll?.(":scope > svg.movable-toy, :scope > svg.nursery-prop") ?? []) {
    if (view.id === "kitchen-sink" || view.getAttribute?.("display") === "none") continue;
    const toy = view.firstElementChild;
    if (!toy || toy.getAttribute?.("display") === "none") continue;
    const rect = readMovableElementRect(toy);
    if (rect) {
      const label = toy.getAttribute?.("aria-label") || prettyName(toy.dataset?.toyKind, "Toy");
      addRect("hit", label, rect);
    }
  }
  for (const stain of scene?.querySelectorAll?.("svg.food-stains image[data-food-stain]") ?? []) {
    if (stain.getAttribute?.("display") === "none") continue;
    const sx = Number(stain.getAttribute?.("x")) || 0;
    const sy = Number(stain.getAttribute?.("y")) || 0;
    const sw = Number(stain.getAttribute?.("width")) || 0;
    const sh = Number(stain.getAttribute?.("height")) || 0;
    if (sw > 0 && sh > 0) addRect("hit", "Stain", [sx, sy, sx + sw, sy + sh]);
  }
  for (const bubble of scene?.querySelectorAll?.(":scope > svg.toy-bubbles > [data-bubble]") ?? []) {
    const rect = readMovableElementRect(bubble);
    if (rect) addRect("hit", "", rect);
  }
  for (const bfly of scene?.querySelectorAll?.("[data-butterfly-layer] > g[transform]") ?? []) {
    if (bfly.getAttribute?.("display") === "none") continue;
    const rect = readMovableElementRect(bfly);
    if (rect) addRect("draw", "Butterfly", rect);
  }

  // Visiting Back Yard Petz rabbit and any active Petz overlays.
  for (const petLayer of scene?.querySelectorAll?.("canvas#yard-rabbit, canvas[data-yard-rabbit], [data-petz-actor]") ?? []) {
    if (petLayer.hidden || petLayer.getAttribute?.("display") === "none") continue;
    const rect = parseRect(petLayer.dataset?.hitRect);
    if (rect) addRect("hit", "Rabbit", rect);
  }

  // Active babies and playmates: outer draw bounds plus spherical pickup hit-balls.
  let addedPoseBalls = false;
  for (const pose of scene?.querySelectorAll?.("use#room-entry-pose, use[data-house-baby], use[data-playmate]") ?? []) {
    if (pose.getAttribute?.("display") === "none") continue;
    const href = pose.getAttribute?.("href") ?? "";
    if (!href.startsWith("#")) continue;
    const def = doc?.getElementById?.(href.slice(1));
    const rawBalls = def?.dataset?.hitBalls;
    if (!rawBalls) continue;
    let parsedBalls;
    try {
      parsedBalls = JSON.parse(rawBalls);
    } catch {
      parsedBalls = null;
    }
    if (!Array.isArray(parsedBalls) || !parsedBalls.length) continue;
    const [tx, ty, sx, sy] = parseSvgTransform(pose.getAttribute?.("transform") ?? "");
    const scale = Math.max(Math.abs(sx), Math.abs(sy)) || 1;
    for (const entry of parsedBalls) {
      if (!Array.isArray(entry) || entry.length < 4) continue;
      const [, bx, by, radius] = entry.map(Number);
      if (!Number.isFinite(bx) || !Number.isFinite(by) || !(radius >= 4)) continue;
      if (geometry.circles.length < SHAPE_LIMIT) {
        geometry.circles.push({kind: "hit", label: "", x: tx + bx * sx, y: ty + by * sy, radius: radius * scale});
        addedPoseBalls = true;
      }
    }
  }

  const detail = {toyTargets: true};
  const EventCtor = doc?.defaultView?.CustomEvent ?? CustomEvent;
  scene?.dispatchEvent?.(new EventCtor("babyz-draw-order", {detail}));
  const babyKind = addedPoseBalls ? "draw" : "hit";
  if (detail.babies instanceof Map && detail.babies.size) {
    let idx = 0;
    for (const entry of detail.babies.values()) {
      if (Array.isArray(entry?.rect) && entry.rect.length === 4) {
        addRect(babyKind, idx === 0 ? "Baby" : `Playmate ${idx}`, entry.rect);
        idx++;
      }
    }
  } else if (Array.isArray(detail.rect) && detail.rect.length === 4) {
    addRect(babyKind, "Baby", detail.rect);
  }

  return geometry;
}

// Backwards-compatible flat box list retained for existing callers and unit checks.
export function collectGeometryBoxes(scene) {
  const boxes = [];
  const [width, height] = sceneDimensions(scene);
  boxes.push({rect: [1, 1, width - 1, height - 1], color: "#00e5ff", dashed: true, label: "Room"});

  const floorNode = scene?.querySelector?.("[data-room-floors]");
  for (const rect of parseRectList(floorNode?.dataset?.roomLedges)) {
    boxes.push({rect, color: "#ff9100", label: "ledge"});
  }

  for (const attr of ["chairRect", "chairTray", "secondChairRect", "secondChairTray", "bathtubRect", "cribRect", "cribDrop", "tableRect", "couchRect", "mirror"]) {
    const rect = parseRect(scene?.dataset?.[attr]);
    if (rect) boxes.push({rect, color: "#ffd54f", label: attr.replace(/Rect$/, "")});
  }
  const changingTable = parseLeadingRect(scene?.dataset?.changingTable);
  if (changingTable) boxes.push({rect: changingTable, color: "#ffd54f", label: "changingTable"});
  for (const [attr, label] of [["cribLedges", "crib"], ["couch", "couch"], ["slide", "slide"]]) {
    for (const rect of parseRectList(scene?.dataset?.[attr], parseLeadingRect)) {
      boxes.push({rect, color: "#ffd54f", label});
    }
  }
  const fire = scene?.querySelector?.("#family-room-fire[data-switch]");
  if (fire) {
    for (const rect of parseRectList(fire.dataset?.switch)) {
      boxes.push({rect, color: "#ffd54f", label: "switch"});
    }
  }

  for (const closet of scene?.querySelectorAll?.(".closet-contents, .fridge-contents") ?? []) {
    const rect = parseRect(closet.dataset?.rect ?? closet.dataset?.container ?? closet.dataset?.opening);
    if (rect) boxes.push({rect, color: "#69f0ae", label: "closet"});
  }
  const chest = scene?.querySelector?.("#babyz-chest");
  if (chest && chest.getAttribute?.("display") !== "none") {
    const rect = parseRect(chest.dataset?.drawRect);
    if (rect) boxes.push({rect, color: "#69f0ae", label: "chest"});
  }

  for (const view of scene?.querySelectorAll?.(":scope > svg.movable-toy, :scope > svg.nursery-prop") ?? []) {
    if (view.id === "kitchen-sink" || view.getAttribute?.("display") === "none") continue;
    const toy = view.firstElementChild;
    if (!toy || toy.getAttribute?.("display") === "none") continue;
    const rect = readMovableElementRect(toy);
    if (rect) boxes.push({rect, color: "#ff4081", label: toy.dataset?.toyKind ?? "toy"});
  }

  for (const petLayer of scene?.querySelectorAll?.("canvas#yard-rabbit, canvas[data-yard-rabbit], [data-petz-actor]") ?? []) {
    if (petLayer.hidden || petLayer.getAttribute?.("display") === "none") continue;
    const rect = parseRect(petLayer.dataset?.hitRect);
    if (rect) boxes.push({rect, color: "#ff4081", label: "pet"});
  }

  const detail = {toyTargets: true};
  const EventCtor = scene?.ownerDocument?.defaultView?.CustomEvent ?? CustomEvent;
  scene?.dispatchEvent?.(new EventCtor("babyz-draw-order", {detail}));
  if (detail.babies instanceof Map && detail.babies.size) {
    for (const entry of detail.babies.values()) {
      if (Array.isArray(entry?.rect) && entry.rect.length === 4) {
        boxes.push({rect: entry.rect, color: "#ff4081", label: "baby"});
      }
    }
  } else if (Array.isArray(detail.rect) && detail.rect.length === 4) {
    boxes.push({rect: detail.rect, color: "#ff4081", label: "baby"});
  }

  return {width, height, boxes};
}

export function createBabyzDebugController({
  doc,
  storage = null,
  session = null,
  indexedDB = null,
  houseFirst = undefined,
  simControl = doc?.babyzSimControl ?? null,
  soundController = () => doc?.babyzSoundController ?? null,
  onBackupReminder = null,
  closePanels = () => {},
  confirm = message => doc?.defaultView?.confirm?.(message) ?? true,
  reload = () => doc?.defaultView?.location?.reload?.(),
  i18n,
} = {}) {
  const framesRenderer = createBrowserDebugGeometryFrames(doc?.defaultView);
  const sceneTargets = new WeakMap();
  let geometryShown = false;
  let activeScene = null;
  let seq = 0;
  let collectingGeometry = false;
  let refreshQueued = false;

  function targetForScene(scene, width, height) {
    let target = sceneTargets.get(scene);
    if (!target) {
      target = {
        parentNode: scene,
        ownerDocument: doc,
        offsetLeft: 0,
        offsetTop: 0,
        width,
        height,
        get offsetWidth() {
          const box = scene?.getBoundingClientRect?.();
          return box?.width > 0 ? Math.round(box.width) : this.width;
        },
        get offsetHeight() {
          const box = scene?.getBoundingClientRect?.();
          return box?.height > 0 ? Math.round(box.height) : this.height;
        },
        getBoundingClientRect() {
          const box = scene?.getBoundingClientRect?.();
          return box?.width > 0 && box?.height > 0 ? box : {width: this.width, height: this.height};
        },
      };
      sceneTargets.set(scene, target);
    }
    target.width = width;
    target.height = height;
    return target;
  }

  function removeGeometryOverlay() {
    if (activeScene) {
      const prevTarget = sceneTargets.get(activeScene);
      if (prevTarget) framesRenderer.retire(prevTarget);
      activeScene = null;
    }
    framesRenderer.dispose();
  }

  function renderGeometryOverlay() {
    if (!geometryShown || collectingGeometry) {
      if (!geometryShown) removeGeometryOverlay();
      return;
    }
    const shownSection = doc?.querySelector?.("section.house-room:not([hidden])") ?? doc;
    const scene = shownSection?.querySelector?.(".scene");
    if (!scene || typeof doc?.createElement !== "function") {
      removeGeometryOverlay();
      return;
    }
    if (activeScene && activeScene !== scene) {
      const prevTarget = sceneTargets.get(activeScene);
      if (prevTarget) framesRenderer.retire(prevTarget);
    }
    activeScene = scene;
    collectingGeometry = true;
    let geometry;
    try {
      geometry = collectBabyzGeometry(scene);
    } finally {
      collectingGeometry = false;
    }
    const target = targetForScene(scene, geometry.width, geometry.height);
    framesRenderer.show(
      {
        element: scene,
        seq: ++seq,
        x: 0,
        y: 0,
        hidden: false,
        fillHost: true,
        zIndex: 9990,
        styles: [],
        geometry,
      },
      target,
    );
  }

  function queueRefresh() {
    if (!geometryShown || collectingGeometry || refreshQueued) return;
    refreshQueued = true;
    queueMicrotask(() => {
      refreshQueued = false;
      if (geometryShown) renderGeometryOverlay();
    });
  }

  for (const type of ["babyz-room-enter", "babyz-house-visit", "babyz-draw-order-changed"]) {
    doc?.addEventListener?.(type, () => {
      if (geometryShown) renderGeometryOverlay();
    }, true);
  }
  for (const type of ["babyz-draw-order", "babyz-baby-frame"]) {
    doc?.addEventListener?.(type, event => {
      if (event?.detail?.toyTargets) return;
      queueRefresh();
    }, true);
  }
  doc?.defaultView?.addEventListener?.("resize", () => {
    if (geometryShown) renderGeometryOverlay();
  });

  function status() {
    const snap = simControl?.snapshot?.() ?? {rate: 1, paused: false, tick: 0, pendingTimers: 0};
    return {
      ready: true,
      running: !snap.paused,
      geometry: geometryShown,
      canPause: !snap.paused,
      canResume: snap.paused,
      canStep: snap.paused,
      canSetGeometry: true,
      runtime: {tick: snap.tick, rate: snap.rate, pendingTimers: snap.pendingTimers},
    };
  }

  function diagnosticsText() {
    const snap = simControl?.snapshot?.() ?? {rate: 1, paused: false, tick: 0, pendingTimers: 0};
    const room = activeBabyzRoom(doc);
    const view = doc?.defaultView;
    const viewport = view ? `${view.innerWidth ?? 0}x${view.innerHeight ?? 0}` : "unavailable";
    let atHomeCount = 0;
    let grandmaCount = 0;
    try {
      const visiting = new Map();
      atHomeCount = houseBabies(storage, houseFirst, visiting).size;
      grandmaCount = visiting.size;
    } catch {
      // Diagnostics never fail when storage is unreadable.
    }
    const sound = soundController();
    const soundSnap = sound?.sound?.snapshot?.() ?? null;
    const lines = [
      `Game: Babyz Reframed`,
      `Room: ${room}`,
      `State: ${snap.paused ? "Paused" : "Running"} (${snap.rate}x)`,
      `Tick: ${snap.tick}`,
      `Pending simulation timers: ${snap.pendingTimers}`,
      `Viewport: ${viewport}`,
      `Household count: ${atHomeCount} at home, ${grandmaCount} at Grandma's`,
      `Geometry overlay: ${geometryShown ? "on" : "off"}`,
    ];
    if (soundSnap) {
      lines.push(
        `Audio: master ${soundSnap.volume}%, muted=${soundSnap.muted}, activeClips=${sound?.activeCount ?? 0}`,
      );
    }
    return lines.join("\n");
  }

  async function reset(scope) {
    const {t} = i18n;
    if (scope !== "rooms" && scope !== "all") throw new Error(t("reset.choose"));
    const impact = t(scope === "all" ? "babyz.reset.all" : "babyz.reset.rooms");
    if (!confirm(t("reset.confirm", {impact}))) return false;
    if (scope === "rooms") {
      resetBabyzRoomsAndSettings(storage, {session});
      try {
        session?.setItem?.(AUTO_START_KEY, "1");
      } catch {
        // Reload still opens the start screen if sessionStorage is unavailable.
      }
    } else {
      await resetBabyzStorage(storage, {indexedDB, session});
    }
    closePanels();
    reload();
    return true;
  }

  return Object.freeze({
    status: async () => status(),
    diagnosticsText: async () => diagnosticsText(),
    pause: async () => {
      simControl?.pause?.();
      if (geometryShown) renderGeometryOverlay();
    },
    resume: async () => { simControl?.resume?.(); },
    step: async () => {
      simControl?.stepOneTick?.();
      if (geometryShown) renderGeometryOverlay();
    },
    setGeometry: async value => {
      geometryShown = Boolean(value);
      if (geometryShown) renderGeometryOverlay();
      else removeGeometryOverlay();
    },
    backupReminder: onBackupReminder
      ? () => {
          closePanels();
          onBackupReminder();
        }
      : undefined,
    touchControls: doc?.babyzTouchControls
      ? {
          shown: () => Boolean(doc.babyzTouchControls?.shown?.()),
          set: value => doc.babyzTouchControls?.set?.(value),
        }
      : undefined,
    reset,
    dispose: removeGeometryOverlay,
  });
}

export function buildBabyzDebugPanel({debug, i18n}) {
  const {t} = i18n;
  return {
    title: () => t("debug.title"),
    async build(p, {node, button, input, run, enabled, footer, isActive}) {
      const doc = p.dialog.ownerDocument;
      let geometry = null;
      const summary = node("p");
      const actions = node("div");
      const diagnostics = node("textarea");
      Object.assign(actions.style, {display: "flex", flexWrap: "wrap", gap: "6px"});
      diagnostics.readOnly = true;
      diagnostics.dataset.windowGrow = "true";
      diagnostics.className = "nd-edit nd-sunken nd-scroll";
      diagnostics.setAttribute("aria-label", t("debug.diagnostics"));
      Object.assign(diagnostics.style, {
        boxSizing: "border-box",
        width: "100%",
        height: "170px",
        marginTop: "10px",
        font: "12px monospace",
      });
      p.body.appendChild(summary);
      p.body.appendChild(actions);

      const refresh = async () => {
        const state = await debug.status();
        const text = await debug.diagnosticsText();
        if (!isActive()) return;
        p.status = state;
        const label = t(state.ready ? (state.running ? "debug.running" : "debug.paused") : "debug.notReady");
        summary.textContent = state.runtime?.tick === undefined
          ? label
          : t("debug.stateTick", {state: label, tick: state.runtime.tick});
        diagnostics.value = String(text);
        if (geometry) geometry.checked = state.geometry === true;
      };

      for (const [label, method, gate] of [
        ["debug.pause", "pause", "canPause"],
        ["debug.resume", "resume", "canResume"],
        ["debug.step", "step", "canStep"],
      ]) {
        actions.appendChild(
          button(
            p,
            t(label),
            async () => {
              await debug[method]();
              if (isActive()) await refresh();
            },
            () => Boolean(p.status?.[gate]),
          ),
        );
      }

      actions.appendChild(button(p, t("debug.refresh"), refresh));
      actions.appendChild(
        button(p, t("debug.copy"), async () => {
          const text = String(await debug.diagnosticsText());
          if (!isActive()) return;
          diagnostics.value = text;
          try {
            const clipboard = doc.defaultView?.navigator?.clipboard;
            if (!clipboard?.writeText) throw new Error("Clipboard unavailable");
            await clipboard.writeText(text);
            if (isActive()) summary.textContent = t("debug.copied");
          } catch {
            if (!isActive()) return;
            diagnostics.focus();
            diagnostics.select();
            summary.textContent = t("debug.selected");
          }
        }),
      );

      if (typeof debug.backupReminder === "function") {
        actions.appendChild(button(p, t("debug.backupReminder"), () => debug.backupReminder()));
      }

      geometry = input(p, t("debug.geometry"), "checkbox");
      p.controls.find(control => control.element === geometry).allowed = () => Boolean(p.status?.canSetGeometry);
      geometry.addEventListener("change", () => {
        if (!isActive() || geometry.disabled) return;
        const value = geometry.checked;
        void run(p, async () => {
          try {
            await debug.setGeometry(value);
          } finally {
            if (isActive()) await refresh();
          }
        });
      });
      p.body.appendChild(node("p", t("debug.geometryNote")));
      if (debug.touchControls) {
        const touch = input(p, i18n?.t?.("debug.touchControls") ?? "Show Phone Controls", "checkbox");
        touch.checked = debug.touchControls.shown();
        touch.addEventListener("change", () => {
          if (isActive() && !touch.disabled) debug.touchControls.set(touch.checked);
        });
      }
      p.body.appendChild(diagnostics);

      const resetLabel = node("label", t("debug.resetLabel"));
      const scope = node("select");
      scope.setAttribute("aria-label", t("debug.resetScope"));
      scope.className = "nd-combo";
      scope.style.maxWidth = "100%";
      for (const [value, text] of [
        ["", t("debug.resetChoose")],
        ["rooms", t("babyz.debug.resetRooms")],
        ["all", t("babyz.debug.resetAll")],
      ]) {
        const option = node("option", text);
        option.value = value;
        scope.appendChild(option);
      }
      scope.value = "";
      resetLabel.appendChild(scope);
      p.body.appendChild(resetLabel);
      p.controls.push({element: scope, allowed: () => true});
      scope.addEventListener("change", () => enabled(p));

      p.body.appendChild(
        button(
          p,
          t("debug.reset"),
          async () => {
            await debug.reset(scope.value);
            if (isActive()) await refresh();
          },
          () => ["rooms", "all"].includes(scope.value),
        ),
      );
      footer(p);
      await run(p, refresh);
    },
  };
}
