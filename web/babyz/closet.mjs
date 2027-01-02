// The category closets of the house pages (babyz/rooms.md#the-closets). A closet shows its catalogue from its scroll
// position on, one entry in each slot (SpriteCloset::Draw, Babyz.exe VA 0x66262f). Its Up and Down buttons move the
// position a row at a time (SpriteCloset::on_depressed_up_button, VA 0x65f962, on_depressed_down_button, VA 0x65fa73).
// A press on a slot whose count is 0 belongs to the closet (SpriteCloset::check_run_clicks_on_rect, VA 0x660ec8): the
// page gives the hand that slot's toy where it can carry it, and the slot then shows nothing for 14 updates
// (SpriteCloset::RunAlways, VA 0x660cd4). The preparer gives the slots, the entries and the buttons
// (tools/babyz/closet.py). A toy released gently over a closet that keeps its kind goes back in (closetTaking). The
// Kitchen's food closet and the Family Room's record cabinet bind their own closet through bindCloset
// (kitchen-closet.mjs, records.mjs).
// Port additions: silent mouse-wheel scrolling over every open closet (and linked scroll buttons), plus Petz-style
// search and category filtering over the browsable closets without altering their underlying order or scroll position.
export function inside([left, top, right, bottom], [x, y]) {
  // The original's rectangle tests take the left and top edges and leave out the right and bottom ones.
  return x >= left && x < right && y >= top && y < bottom;
}

export function onSceneLedge(scene, rect) {
  if (!scene || !rect) return false;
  const [left, , right, bottom] = rect;
  const raw = scene.querySelector?.("[data-room-floors]")?.dataset?.roomLedges ?? "";
  if (!raw) return false;
  return raw.split(";").filter(Boolean).some(entry => {
    const [l, y, r, low] = entry.split(",").map(Number);
    return right > l && left < r &&
      (bottom === low || bottom === Math.max(low, y + 4) || (bottom >= y - 2 && bottom <= low + 4));
  });
}

// check_run_clicks_on_rect sets the slot's count to 14 (VA 0x661154), and RunAlways lowers it once an update.
export const TAKEN_UPDATES = 14;
// Sprite_Tri_State_Button::RunClicks fires a held button again every eighth update (VA 0x677402).
export const REPEAT_UPDATES = 8;
export const UPDATE = 30;
// Standard Windows WHEEL_DELTA (120 units per notch), matching Petz's wheel normalization.
export const WHEEL_NOTCH = 120;
const SVG_NS = "http://www.w3.org/2000/svg";

// Convert a DOM wheel event into signed scroll steps (positive = down/forward, negative = up/back),
// accumulating fractional trackpad deltas in `state.remainder` until a whole 120-unit notch is reached.
export function wheelNotches(event, state = {remainder: 0, time: 0}) {
  const axisY = Number.isFinite(event.deltaY) && event.deltaY !== 0;
  const delta = axisY ? event.deltaY : Number.isFinite(event.deltaX) ? event.deltaX : 0;
  if (!delta) return 0;
  const mode = event.deltaMode ?? 0;
  let units;
  if (mode === 1) units = delta * 40;
  else if (mode === 2) units = delta * WHEEL_NOTCH;
  else if (axisY && Number.isFinite(event.wheelDeltaY) && event.wheelDeltaY !== 0) units = -event.wheelDeltaY;
  else if (Math.abs(delta) >= 100 && Math.abs(delta) <= WHEEL_NOTCH) units = Math.sign(delta) * WHEEL_NOTCH;
  else units = delta * 1.2;
  const now = Number.isFinite(event.timeStamp) ? event.timeStamp : 0;
  if ((state.remainder && Math.sign(state.remainder) !== Math.sign(units)) ||
      (now && state.time && now - state.time > 250)) {
    state.remainder = 0;
  }
  state.time = now;
  const pending = state.remainder + units;
  const notches = Math.trunc(pending / WHEEL_NOTCH) || 0;
  state.remainder = pending - notches * WHEEL_NOTCH;
  return notches;
}

// Compute the SVG translation [dx, dy] that places an away frame in `slot` identically to tools/babyz/closet.py placed().
export function placedOffset([fLeft, fTop, fRight, fBottom], [left, top, right, bottom], standing) {
  const dx = Math.trunc((left + right) / 2) - Math.trunc((fLeft + fRight) / 2);
  return [dx, standing ? bottom - fBottom : top - fTop];
}

// PrepareDrawFrame advances the room's cursor baseline every 30 ms. Measure release velocity
// against the newest pointer sample at least windowMs old, or the start of a shorter drag, so a
// flick that crosses a multiple of 30 ms does not collapse to a single post-boundary sample.
export function createHandSampler(windowMs = UPDATE) {
  let pointerId = null, samples = [];
  return {
    reset() {
      pointerId = null;
      samples = [];
    },
    sample(event, point) {
      if (!Number.isFinite(event.timeStamp)) {
        const baseline = pointerId === event.pointerId && samples.length ? samples.at(-1).point : point;
        pointerId = event.pointerId;
        samples = [{time: NaN, point}];
        return baseline;
      }
      const time = event.timeStamp;
      if (pointerId !== event.pointerId ||
          (samples.length && (!Number.isFinite(samples.at(-1).time) || time < samples.at(-1).time))) {
        samples = [];
      }
      pointerId = event.pointerId;
      const cutoff = time - windowMs;
      let baseline = point;
      if (samples.length) {
        baseline = samples[0].point;
        for (const entry of samples) {
          if (entry.time <= cutoff) baseline = entry.point;
          else break;
        }
      }
      samples.push({time, point});
      while (samples.length >= 2 && samples[1].time <= cutoff) samples.shift();
      return baseline;
    },
  };
}

// A jar, bottle or disc can be lifted from several different containers. Post
// the sprite's first tip only once the player has actually taken the object.
export function showGrabTip(doc, toy, caption) {
  if (!toy.dataset?.banner) return;
  const tip = JSON.parse(toy.dataset.banner);
  if (caption) tip.text = caption;
  doc.dispatchEvent(new CustomEvent("babyz-banner", {detail: tip}));
}

export function rects(text) {
  return text ? text.split(";").map(rect => rect.split(",").map(Number)) : [];
}

export function shown(node, visible) {
  if (node.tagName?.toLowerCase() === "img") node.hidden = !visible;
  else if (visible) node.removeAttribute("display");
  else node.setAttribute("display", "none");
}

export function roomPoint(svg, event) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const point = svg.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  const local = point.matrixTransform(matrix.inverse());
  return [Math.floor(local.x), Math.floor(local.y)];
}

// One update of a tri-state button (Sprite_Tri_State_Button::RunClicks, VA 0x677402). `press` is "up" while the mouse
// button is up, "new" at the update it goes down and "held" after that. State 1 draws the lit frame and state 2 the
// depressed one. The result tells whether the button fires.
export function buttonUpdate(button, press, at) {
  const over = Boolean(at) && inside(button.hit, at);
  let fire = false;
  if (press === "up") {
    button.repeat = 0;
    button.state = over ? 1 : 0;
  } else if (!over) {
    button.state = 0;
  } else if (press === "new") {
    // A new press fires only a button that is not already depressed.
    fire = button.state !== 2;
    button.state = 2;
    button.repeat = REPEAT_UPDATES;
  } else {
    // Held, the count runs down and fires the button again at 0. A press that slides onto the button finds the count
    // at 0, so it fires at once.
    if (button.repeat) button.repeat--;
    fire = !button.repeat;
    button.state = fire ? 2 : 1;
    if (fire) button.repeat = REPEAT_UPDATES;
  }
  return fire;
}

// The closets of the page by their element's id, for the buttons that also scroll other closets.
const closets = new Map();
// Per-scene list of bound closets (in binding order) so one wheel listener per scene routes front-to-back.
const sceneClosets = new WeakMap();
// Bound search bar controllers by their DOM container element.
const searchBars = new WeakMap();

function handFree(scene) {
  return !scene.dataset.heldToy && !scene.querySelector('[data-held="true"]');
}

function slotsBounds(slots) {
  if (!slots.length) return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const [l, t, r, b] of slots) {
    if (l < left) left = l;
    if (t < top) top = t;
    if (r > right) right = r;
    if (b > bottom) bottom = b;
  }
  return [left, top, right, bottom];
}

function registerSceneWheel(scene, closet) {
  let list = sceneClosets.get(scene);
  if (!list) {
    list = [];
    sceneClosets.set(scene, list);
    const wheelState = {target: null, remainder: 0, time: 0};
    scene.addEventListener("wheel", event => {
      if (event.ctrlKey || scene.closest?.("[hidden]")) return;
      if (event.target?.closest?.("dialog, .house-menu, #house-controls, #babyz-chest, [data-closet-search]")) return;
      const openClosets = list.filter(item => item.isOpen());
      if (!openClosets.length) return;
      const point = roomPoint(openClosets[0].svg, event);
      if (!point) return;
      // Check scroll buttons first (wheeling over linked buttons scrolls all linked rows together),
      // then each closet's own shelf area front-to-back (so linked rows scroll independently when hovered).
      let targets = null, key = null;
      for (let i = openClosets.length - 1; i >= 0; i--) {
        const candidate = openClosets[i];
        if (candidate.buttons.some(button => inside(button.hit, point))) {
          targets = [candidate, ...candidate.linked.map(id => closets.get(id)).filter(c => c?.isOpen())];
          key = "btn:" + (candidate.svg.id || i);
          break;
        }
      }
      if (!targets) {
        for (let i = openClosets.length - 1; i >= 0; i--) {
          const candidate = openClosets[i];
          if (candidate.area && inside(candidate.area, point)) {
            targets = [candidate];
            key = "area:" + (candidate.svg.id || i);
            break;
          }
        }
      }
      if (!targets || targets.every(target => target.scrollLimit() <= 1)) {
        wheelState.target = null;
        wheelState.remainder = 0;
        return;
      }
      event.preventDefault?.();
      if (wheelState.target !== key) {
        wheelState.target = key;
        wheelState.remainder = 0;
      }
      const notches = wheelNotches(event, wheelState);
      if (!notches) return;
      const step = Math.sign(notches);
      for (let n = Math.abs(notches); n > 0; n--) {
        for (const target of targets) target.scroll(step, {silent: true});
      }
    }, {passive: false});
  }
  list.push(closet);
}

// Bind a cabinet-mounted closet search toggle button and collapsible filter popover in `scene`.
export function bindClosetSearch(doc, bar) {
  if (!bar) return null;
  if (searchBars.has(bar)) return searchBars.get(bar);
  const scene = bar.closest(".scene");
  const targetIds = (bar.dataset.closetSearch ?? "").split(",").filter(Boolean);
  const doorId = bar.dataset.closetDoor ?? "";
  const toggleButton = bar.querySelector("[data-closet-search-toggle]");
  const panel = bar.querySelector("[data-closet-search-panel]") ?? bar.querySelector(".closet-search-bar");
  const input = bar.querySelector("input");
  const clearButton = bar.querySelector("[data-closet-search-clear]");
  const select = bar.querySelector("select");
  const emptyHint = bar.id
    ? Array.from(scene?.querySelectorAll?.("[data-closet-search-empty]") ?? [])
      .find(node => node.dataset.closetSearchEmpty === bar.id) ?? null
    : null;
  let expanded = Boolean(panel && !panel.hidden);
  let pressedWhileOpen = null;
  let pressedDirect = null;

  function directHitOn(node, event) {
    if (!node || !Number.isFinite(event?.clientX) || !Number.isFinite(event?.clientY)) return true;
    const box = node.getBoundingClientRect?.();
    if (!box || (!box.width && !box.height)) return true;
    return event.clientX >= box.left - 1 && event.clientX <= box.right + 1 &&
           event.clientY >= box.top - 1 && event.clientY <= box.bottom + 1;
  }

  function isFiltering() {
    return ((input?.value ?? "").trim() !== "") || ((select?.value ?? "") !== "");
  }
  function setExpanded(next) {
    expanded = Boolean(next);
    if (panel && toggleButton) panel.hidden = !expanded;
    toggleButton?.setAttribute?.("aria-expanded", String(expanded));
    if (bar.dataset) {
      if (expanded) bar.dataset.searchOpen = "true";
      else delete bar.dataset.searchOpen;
    }
  }
  function resolvedTargets() {
    return targetIds.map(id => closets.get(id)).filter(Boolean);
  }
  function syncEmpty() {
    const active = isFiltering();
    if (bar.dataset) {
      if (active) bar.dataset.filtering = "true";
      else delete bar.dataset.filtering;
    }
    if (!emptyHint) return;
    const targets = resolvedTargets();
    const total = targets.reduce((sum, target) => sum + (target.filterCount?.() ?? 0), 0);
    emptyHint.hidden = !(active && total === 0 && targets.some(target => target.isOpen()));
  }
  function apply() {
    const needle = (input?.value ?? "").trim().toLowerCase();
    const category = select?.value ?? "";
    const active = needle !== "" || category !== "";
    if (active && !expanded) setExpanded(true);
    for (const target of resolvedTargets()) {
      if (!active) {
        target.setFilter(null);
      } else {
        target.setFilter(entry =>
          (!needle || (entry.name ?? "").toLowerCase().includes(needle)) &&
          (!category || entry.category === category));
      }
    }
    syncEmpty();
  }
  function clear(blur = false, collapse = false) {
    const changed = Boolean((input && input.value !== "") || (select && select.value !== ""));
    if (input) input.value = "";
    if (select) select.value = "";
    if (changed || (emptyHint && !emptyHint.hidden)) apply();
    else syncEmpty();
    if (collapse && toggleButton) setExpanded(false);
    if (blur) {
      if (input && doc.activeElement === input) input.blur?.();
      if (select && doc.activeElement === select) select.blur?.();
    }
  }
  function syncDoor(open) {
    bar.hidden = !open;
    if (!open) clear(false, true);
  }

  // Keep pointer and keyboard events on the open search panel and direct toggle hits out of the room's own handlers,
  // while letting Chromium mobile touch-adjustment redirects from neighboring closet buttons or slots pass through.
  bar.addEventListener("pointerdown", event => {
    if (panel && !panel.hidden && panel.contains?.(event.target)) {
      event.stopPropagation();
      return;
    }
    if (toggleButton && (event.target === toggleButton || toggleButton.contains?.(event.target))) {
      if (!directHitOn(toggleButton, event)) {
        pressedDirect = false;
        pressedWhileOpen = null;
        return;
      }
      pressedDirect = true;
      pressedWhileOpen = expanded;
      event.stopPropagation();
    }
  });
  for (const type of ["pointermove", "wheel"]) {
    bar.addEventListener(type, event => {
      if (panel && !panel.hidden && panel.contains?.(event.target)) event.stopPropagation();
    });
  }
  toggleButton?.addEventListener("pointercancel", () => {
    pressedDirect = null;
    pressedWhileOpen = null;
  });
  function activateToggle(wasOpen) {
    if (wasOpen) {
      clear(true, true);
      return;
    }
    setExpanded(true);
    input?.focus?.({preventScroll: true});
  }
  toggleButton?.addEventListener("click", event => {
    if (pressedDirect === false) {
      pressedDirect = null;
      pressedWhileOpen = null;
      return;
    }
    const wasOpen = event?.detail === 0 ? expanded : (pressedWhileOpen ?? expanded);
    pressedDirect = null;
    pressedWhileOpen = null;
    activateToggle(wasOpen);
  });
  toggleButton?.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault?.();
      event.stopPropagation();
      activateToggle(expanded);
    }
  });
  bar.addEventListener("focusout", event => {
    if (!toggleButton || !expanded || isFiltering()) return;
    const next = event?.relatedTarget;
    if (next && bar.contains?.(next)) return;
    setExpanded(false);
  });
  bar.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      event.preventDefault?.();
      event.stopPropagation();
      clear(true, true);
      return;
    }
    event.stopPropagation();
  });
  input?.addEventListener("input", apply);
  select?.addEventListener("change", apply);
  clearButton?.addEventListener("click", () => {
    if (input && input.value !== "") {
      input.value = "";
      apply();
      if (isFiltering()) input.focus?.({preventScroll: true});
      else {
        input.blur?.();
        setExpanded(false);
      }
      return;
    }
    clear(true, true);
  });

  const controller = {bar, targetIds, doorId, apply, clear: (blur = false) => clear(blur, true), syncDoor, syncEmpty,
    open() { setExpanded(true); input?.focus?.({preventScroll: true}); },
    close() { clear(true, true); },
    get expanded() { return expanded; }};
  searchBars.set(bar, controller);
  return controller;
}

function clipRect(svg) {
  const rect = svg.querySelector?.("clipPath rect");
  if (!rect) return null;
  const x = Number(rect.getAttribute("x")), y = Number(rect.getAttribute("y"));
  const w = Number(rect.getAttribute("width")), h = Number(rect.getAttribute("height"));
  return [x, y, w, h].every(Number.isFinite) ? [x, y, x + w, y + h] : null;
}

function normalizeCatalog(raw) {
  if (!Array.isArray(raw)) return null;
  const entries = [];
  for (const row of raw) {
    const entry = Math.trunc(Number(row?.entry));
    const frames = Array.isArray(row?.frames)
      ? row.frames.map(value => Math.trunc(Number(value))).filter(value => Number.isInteger(value) && value >= 0)
      : [];
    if (!Number.isInteger(entry) || entry < 0 || !frames.length) continue;
    entries.push({
      entry,
      name: String(row.name ?? ""),
      item: String(row.item ?? ""),
      takes: row.takes ? String(row.takes) : "",
      unique: Boolean(row.unique),
      category: row.category ? String(row.category) : "",
      frames,
    });
  }
  return entries;
}

// Binds a closet's counts, scroll position and buttons. `slots`, `columns`, `limit` and `position` default to the
// element's data. `isOpen` tells whether the door is open, `refresh` draws the slots and `refill` plays a slot's
// sound. The result keeps the counts and the position and takes a slot.
export function bindCloset(doc, svg, options = {}, clock = globalThis) {
  const scene = svg.closest(".scene");
  const timers = scene.babyzTimers ?? clock;
  const slots = options.slots ?? rects(svg.dataset.slots);
  const columns = options.columns ?? Number(svg.dataset.columns ?? 1);
  const limit = options.limit ?? Number(svg.dataset.limit ?? 0);
  const start = options.position ?? Number(svg.dataset.position ?? 0);
  const linked = options.linked ?? (svg.dataset.linked ? svg.dataset.linked.split(",") : []);
  const isOpen = options.isOpen ?? (() => true);
  const safeId = /^[A-Za-z0-9_-]+$/.test(svg.id ?? "") ? svg.id : "";
  const catalogNode = svg.id
    ? Array.from(scene?.querySelectorAll?.("script[data-closet-catalog]") ?? [])
      .find(node => node.dataset.closetCatalog === svg.id) ?? null
    : null;
  const catalogData = catalogNode ? JSON.parse(catalogNode.textContent) : null;
  const area = options.area ?? rects(svg.dataset.area)[0] ?? clipRect(svg) ?? rects(svg.dataset.drop)[0] ??
    slotsBounds(slots);
  const standing = options.standing ?? (catalogData?.standing !== undefined ? Boolean(catalogData.standing)
    : svg.dataset.standing !== "0");
  const catalog = normalizeCatalog(
    options.catalog ?? catalogData?.entries ?? (svg.dataset.catalog ? JSON.parse(svg.dataset.catalog) : null));
  const items = Array.from(svg.querySelectorAll("[data-closet-item]"));
  const itemsParent = items[0]?.parentNode ?? svg;
  const buttons = Array.from(svg.querySelectorAll("[data-closet-button]"), node => ({
    node, hit: rects(node.dataset.hit)[0], state: 0, repeat: 0, step: node.dataset.closetButton === "up" ? -1 : 1,
    frames: Array.from(node.querySelectorAll("[data-button-state]"))}));
  let countTimer = null, buttonTimer = null, pointer = null, at = null;
  let filtered = null, filterPosition = 0, filterLimit = 0, filteredGroup = null, filteredSlots = [];
  let customFilter = false, customFilterLimit = 0, lastFilterCount = 0;
  const frameBoundsCache = new Map();
  const searchControllers = new Set();
  const rows = Math.max(1, Math.floor(slots.length / columns));
  const closet = {position: start, start, limit, counts: slots.map(() => 0), slots, columns, isOpen, svg, area,
                  buttons, linked};
  const isFiltered = () => filtered !== null || customFilter;
  closet.scrollLimit = () => filtered !== null ? filterLimit : customFilter ? customFilterLimit : closet.limit;
  closet.filterCount = () => isFiltered() ? lastFilterCount : null;
  const activePosition = () => isFiltered() ? filterPosition : closet.position;
  // SpriteCloset::toy_can_be_instantiated (VA 0x6605f7) checks the unique flag for both drawing and pickup.
  // GetHostList searches this area and its child hosts (0x660667, 0x66068d). A packed book travels with
  // the chest even when its hidden SVG still belongs to the room where the hand packed it.
  function available(item) {
    if (item.dataset.unique === undefined) return true;
    const copies = doc.querySelectorAll(`[data-toy-kind="${item.dataset.takes}"]`);
    return !Array.from(copies).some(toy => toy.dataset.chestSlot !== undefined || toy.closest(".scene") === scene &&
      (toy.dataset.shelfSlot !== undefined || toy.ownerSVGElement.getAttribute("display") !== "none"));
  }
  function frameRectFor(id) {
    if (frameBoundsCache.has(id)) return frameBoundsCache.get(id);
    const def = doc.getElementById?.(id) ??
      Array.from(svg.querySelectorAll?.("defs g") ?? []).find(node => node.id === id) ?? null;
    const img = def?.querySelector?.("image") ?? def?.firstElementChild ?? def;
    if (!img) return null;
    const left = Number(img.getAttribute("x") ?? 0), top = Number(img.getAttribute("y") ?? 0);
    const rect = [left, top, left + Number(img.getAttribute("width") ?? 0), top + Number(img.getAttribute("height") ?? 0)];
    frameBoundsCache.set(id, rect);
    return rect;
  }
  function drawFiltered() {
    if (!filteredGroup) {
      filteredGroup = doc.createElementNS(SVG_NS, "g");
      filteredGroup.setAttribute("data-closet-filtered", "");
      itemsParent.append(filteredGroup);
    }
    while (filteredGroup.firstChild) filteredGroup.firstChild.remove();
    filteredSlots = slots.map(() => null);
    if (!safeId) return;
    const prefix = encodeURIComponent(safeId);
    for (let slot = 0; slot < slots.length; slot++) {
      const entry = filtered[slot + filterPosition * columns];
      if (!entry || closet.counts[slot]) continue;
      const probe = {dataset: {takes: entry.takes || undefined, unique: entry.unique ? "" : undefined}};
      if (!available(probe)) continue;
      const row = Math.floor(slot / columns);
      const entryIndex = Math.trunc(Number(entry.entry));
      const frameIndex = Math.trunc(Number(entry.frames[Math.min(row, entry.frames.length - 1)]));
      if (!Number.isInteger(entryIndex) || entryIndex < 0 || !Number.isInteger(frameIndex) || frameIndex < 0) continue;
      const frameId = `${safeId}-${entryIndex}-${frameIndex}`;
      const rect = frameRectFor(frameId);
      const [dx, dy] = rect ? placedOffset(rect, slots[slot], standing) : [slots[slot][0], slots[slot][1]];
      const use = doc.createElementNS(SVG_NS, "use");
      use.setAttribute("data-closet-item", entry.item);
      use.setAttribute("data-slot", String(slot));
      use.setAttribute("data-entry", String(entryIndex));
      if (entry.takes) use.setAttribute("data-takes", entry.takes);
      if (entry.unique) use.setAttribute("data-unique", "");
      use.setAttribute("href", `#${prefix}-${entryIndex}-${frameIndex}`);
      use.setAttribute("transform", `translate(${dx} ${dy})`);
      filteredGroup.append(use);
      filteredSlots[slot] = use;
    }
  }
  closet.entryAt = slot => slot + activePosition() * columns;
  closet.itemAt = slot => {
    if (filtered !== null) return filteredSlots[slot] ?? undefined;
    return items.find(item => Number(item.dataset.slot) === slot &&
                      Number(item.dataset.entry) === closet.entryAt(slot) && available(item));
  };
  closet.setFilter = predicate => {
    if (options.filter) {
      if (!predicate) {
        customFilter = false;
        customFilterLimit = 0;
        lastFilterCount = 0;
        filterPosition = 0;
        options.filter(null);
        closet.counts.fill(0);
        closet.refresh();
        return null;
      }
      const count = options.filter(predicate);
      customFilter = true;
      lastFilterCount = count;
      customFilterLimit = Math.max(1, Math.ceil(count / columns) - (rows - 1));
      filterPosition = 0;
      closet.counts.fill(0);
      closet.refresh();
      return count;
    }
    if (!catalog) return null;
    if (!predicate) {
      filtered = null;
      filterPosition = 0;
      filterLimit = 0;
      lastFilterCount = 0;
      filteredSlots = [];
      filteredGroup?.remove();
      filteredGroup = null;
      closet.counts.fill(0);
      closet.refresh();
      return null;
    }
    filtered = catalog.filter(predicate);
    lastFilterCount = filtered.length;
    filterLimit = Math.max(1, Math.ceil(filtered.length / columns) - (rows - 1));
    filterPosition = 0;
    closet.counts.fill(0);
    closet.refresh();
    return filtered.length;
  };
  closet.updateFilterCount = count => {
    if (!customFilter) return;
    lastFilterCount = count;
    customFilterLimit = Math.max(1, Math.ceil(count / columns) - (rows - 1));
    if (filterPosition >= customFilterLimit) filterPosition = Math.max(0, customFilterLimit - 1);
    for (const controller of searchControllers) controller.syncEmpty();
  };
  function drawButtons() {
    // A button draws only while its closet's door is open or the closet has none (VA 0x677c56).
    for (const {frames, state} of buttons) {
      for (const frame of frames) shown(frame, isOpen() && Number(frame.dataset.buttonState) === state);
    }
  }
  closet.refresh = () => {
    if (options.refresh) options.refresh();
    else if (filtered !== null) {
      for (const item of items) shown(item, false);
      drawFiltered();
    } else {
      // A slot shows the entry at its place from the position on while its count is 0.
      for (const item of items) {
        const slot = Number(item.dataset.slot);
        shown(item, Number(item.dataset.entry) === closet.entryAt(slot) && !closet.counts[slot] && available(item));
      }
    }
    drawButtons();
  };
  function countDown() {
    // RunAlways counts only while the door is open or the closet has none. A count of 1 plays slot 1 of the closets'
    // sound list before it is lowered (VA 0x660e24-0x660e56).
    countTimer = null;
    if (!isOpen()) return;
    closet.counts.forEach((count, slot) => {
      if (count === 1) (options.refill ?? (() => doc.dispatchEvent(new CustomEvent("babyz-closet-refill"))))();
      closet.counts[slot] = Math.max(count - 1, 0);
    });
    closet.refresh();
    if (closet.counts.some(Boolean)) countTimer = timers.setTimeout(countDown, UPDATE);
  }
  closet.resume = () => {
    timers.clearTimeout(countTimer);
    countTimer = isOpen() && closet.counts.some(Boolean) ? timers.setTimeout(countDown, UPDATE) : null;
  };
  // The first slot that holds the point and whose count is 0, or -1.
  closet.claim = point => slots.findIndex((rect, slot) => inside(rect, point) && !closet.counts[slot]);
  closet.take = slot => {
    closet.counts[slot] = TAKEN_UPDATES;
    closet.refresh();
    closet.resume();
  };
  closet.scroll = (step, {silent = false} = {}) => {
    // The position moves within 0 to the limit less one, with slot 0 of the closets' sound list. Either way every
    // count goes back to 0. Mouse-wheel scrolling passes silent: true (matching Petz).
    const maxLimit = closet.scrollLimit();
    if (isFiltered()) {
      if (step < 0 ? filterPosition > 0 : filterPosition < maxLimit - 1) {
        filterPosition += step;
        if (!silent) (options.scrolled ?? (() => doc.dispatchEvent(new CustomEvent("babyz-closet-scroll"))))();
      }
    } else if (step < 0 ? closet.position > 0 : closet.position < maxLimit - 1) {
      closet.position += step;
      if (!silent) (options.scrolled ?? (() => doc.dispatchEvent(new CustomEvent("babyz-closet-scroll"))))();
    }
    closet.counts.fill(0);
    closet.refresh();
  };
  closet.reset = () => {
    // InitTempAlpo builds the room's closets on every entry, so a closet starts again from its first position with
    // no slot counting and its buttons in state 0. Any active search clears on leaving the room.
    closet.position = closet.start;
    closet.counts.fill(0);
    for (const button of buttons) button.state = button.repeat = 0;
    for (const controller of searchControllers) controller.clear(false);
    if (isFiltered()) closet.setFilter(null);
    else closet.refresh();
  };
  if (svg.id) closets.set(svg.id, closet);
  registerSceneWheel(scene, closet);
  if (svg.id) {
    for (const bar of scene.querySelectorAll?.("[data-closet-search]") ?? []) {
      const targets = (bar.dataset.closetSearch ?? "").split(",");
      if (!targets.includes(svg.id)) continue;
      const controller = bindClosetSearch(doc, bar);
      if (controller) searchControllers.add(controller);
    }
  }
  function update(press) {
    // RunClicks does nothing while the hand holds something or the door is shut.
    if (!handFree(scene) || !isOpen()) return;
    for (const button of buttons) {
      if (!buttonUpdate(button, press, at)) continue;
      // The button's callback scrolls its own closet, then each closet the room gives it.
      for (const target of [closet, ...linked.map(id => closets.get(id))]) target?.scroll(button.step);
    }
    drawButtons();
  }
  function held() {
    update("held");
    buttonTimer = timers.setTimeout(held, UPDATE);
  }
  function release(event) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    timers.clearTimeout(buttonTimer);
    buttonTimer = null;
    update("up");
  }
  if (buttons.length) {
    scene.addEventListener("pointermove", event => {
      if (!event.isPrimary) return;
      at = roomPoint(svg, event) ?? at;
      if (pointer === null) update("up");
    });
    scene.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0 || pointer !== null) return;
      at = roomPoint(svg, event) ?? at;
      pointer = event.pointerId;
      update("new");
      buttonTimer = timers.setTimeout(held, UPDATE);
    });
    // The document hears a release anywhere on the page, where the scene hears only one inside it, so a held button
    // stops when the press ends outside the room
    // (babyz/bugs/port/a-closet-button-kept-scrolling-after-a-release-outside-its-room.md). The closet does not
    // capture the pointer, which would take it from a toy that the same press picks up.
    for (const type of ["pointerup", "pointercancel"]) doc.addEventListener(type, release);
  }
  // On the house page the closet starts again each time the player comes into its room, the moment the travel shows
  // the room's section (house-travel.mjs).
  const section = svg.closest("section.house-room");
  if (section && clock.MutationObserver) {
    new clock.MutationObserver(() => {
      if (!section.hidden) return closet.reset();
      // A new closet on entry has neither a pending refill sound nor a held scroll button.
      timers.clearTimeout(countTimer);
      timers.clearTimeout(buttonTimer);
      countTimer = buttonTimer = pointer = null;
    }).observe(section, {attributes: true, attributeFilter: ["hidden"]});
  }
  if (items.some(item => item.dataset.unique !== undefined)) {
    // The house may restore saved copies after this module binds. Returning a toy hides or removes it only
    // after its synchronous drop test, so refresh once that handler has finished.
    doc.addEventListener("DOMContentLoaded", closet.refresh, {once: true});
    doc.addEventListener("babyz-closet-drop", () => queueMicrotask(closet.refresh));
    // Room cleanup announces completion after all the loose copies have left the room.
    doc.addEventListener("babyz-toys-cleaned", closet.refresh);
  }
  // A closet with its own drawing draws itself once it is bound.
  if (!options.refresh) closet.refresh();
  return closet;
}

// The closet that takes back a toy of `kind` released gently with its draw point at `point`, or null.
// AlpoSprite::RunClicks asks the room's sprites from the last drawn to the first (VA 0x640a78-0x640afc), and
// SpriteCloset::GetDropTest (VA 0x6618b3) answers while the door is open or the closet has none, when the point lies
// in its drop rectangle (EntireArea plus a margin for the Nursery shelf, VA 0x67fdcc) and the toy's flags share
// a bit with the closet's category. Every toy the pages carry is caseable and holds no character, so the closet
// takes it. The preparer lists the kinds whose flags match as data-keeps.
// The Clothes Closet's genie shares the closets' -50000 offset, so Host::FixZOrder (VA 0x5e61fc) draws it in
// front of the medicine cabinet and behind the diaper closet. Only a closet in front can take a toy over the genie.
export function closetTaking(scene, kind, point, genieBottom = -Infinity) {
  for (const svg of Array.from(scene.querySelectorAll(".closet-contents[data-keeps]")).reverse()) {
    const closet = closets.get(svg.id);
    if (!closet?.isOpen()) continue;
    const area = rects(svg.dataset.drop)[0];
    if (area[3] >= genieBottom && inside(area, point) &&
        svg.dataset.keeps.split(",").includes(kind)) return closet;
  }
  return null;
}

// A carried toy asks the closets of its scene with a cancelable "babyz-closet-drop" event, {kind, point, scene},
// which a closet that takes it cancels. The toy's module then puts the toy away (intercom.mjs, spoon.mjs,
// kitchen-fridge.mjs).
export function bindClosetDrops(doc) {
  doc.addEventListener("babyz-closet-drop", event => {
    const {kind, point, scene, genieBottom} = event.detail;
    if (closetTaking(scene, kind, point, genieBottom)) event.preventDefault();
  });
}

// A closet without a door: a press on a slot whose entry the page carries gives the hand a new toy of that kind,
// which the room's toy module makes (intercom.mjs). Any other slot gives nothing.
export function bindRoomCloset(doc, svg, clock = globalThis) {
  const scene = svg.closest(".scene");
  const closet = bindCloset(doc, svg, {}, clock);
  scene.addEventListener("pointerdown", event => {
    // The baby's own listener, bound before this one, takes a press on the baby first, as the baby stands in front.
    if (!event.isPrimary || event.button !== 0 || event.target.closest?.("input,button,.movable-toy") ||
        !handFree(scene)) return;
    const point = roomPoint(svg, event);
    if (!point) return;
    const slot = closet.claim(point);
    const item = slot < 0 ? null : closet.itemAt(slot);
    if (!item?.dataset.takes) return;
    closet.take(slot);
    doc.dispatchEvent(new CustomEvent("babyz-closet-take", {detail: {toy: item.dataset.takes, pointer: event, point}}));
  });
  return closet;
}

// A closet behind doors, the Clothes Closet's medicine cabinet (babyz/rooms.md#the-medicine-cabinet). The doors are a
// two-state prop that draws nothing: shut, the cabinet shows its shut frame, and open, its EntireArea frame and its
// entries. A new press with a free hand anywhere on the shut doors opens them, and one on the left or right seventh of
// the open doors shuts them (Medicine_Cabinet_Doors::RunClicks, Clothes Closet RVA 0x1e50-0x21ed), each with the
// doors' sound. A press on a slot of the open cabinet gives the hand that slot's toy, as a closet without a door does.
// Both this and the Kitchen's food closet ask the slots before the closing strips. MedCab and R_Cab
// set the saved-state flag (Sprite_Bi_State_Alpo, 0x6589b0 and 0x658de7). The slots reset separately.
export function bindDoorCloset(doc, svg, clock = globalThis) {
  const scene = svg.closest(".scene");
  const [opening] = rects(svg.dataset.opening);
  const closing = rects(svg.dataset.closing);
  const kitchen = svg.id === "kitchen-closet";
  const key = kitchen ? "babyz:Kitchen:door:right" : "babyz:Clothes Closet:door:medicine";
  const frames = kitchen ? doc.querySelectorAll("[data-closet-shown]") : svg.querySelectorAll("[data-door-shown]");
  let open = false;
  try {
    open = clock.localStorage?.getItem(key) === "1";
  } catch {
    // A page without storage starts with the doors shut.
  }
  const closet = bindCloset(doc, svg, {isOpen: () => open}, clock);
  const doorSearch = svg.id
    ? Array.from(scene.querySelectorAll?.("[data-closet-door]") ?? [])
      .filter(bar => bar.dataset.closetDoor === svg.id)
      .map(bar => bindClosetSearch(doc, bar)).filter(Boolean)
    : [];
  function drawDoor() {
    svg.dataset.open = String(open);
    for (const node of frames) {
      shown(node, (kitchen ? node.dataset.closetShown : node.dataset.doorShown) === (open ? "open" : "shut"));
    }
    for (const controller of doorSearch) controller.syncDoor(open);
  }
  drawDoor();
  function setOpen(next) {
    open = next;
    drawDoor();
    closet.refresh();
    closet.resume();
    try {
      clock.localStorage?.setItem(key, open ? "1" : "0");
    } catch {
      // The doors still work during this visit.
    }
    svg.dispatchEvent(new Event(open ? "babyz-closet-door-open" : "babyz-closet-door-close", {bubbles: true}));
  }
  scene.addEventListener("pointerdown", event => {
    // The baby's own listener, bound before this one, takes a press on the baby first, as the baby stands in front.
    if (!event.isPrimary || event.button !== 0 || event.target.closest?.("input,button,.movable-toy") ||
        !handFree(scene)) return;
    const point = roomPoint(svg, event);
    if (!point) return;
    if (!open) {
      if (inside(opening, point)) setOpen(true);
      return;
    }
    const slot = closet.claim(point);
    if (slot >= 0) {
      const item = closet.itemAt(slot);
      if (!item?.dataset.takes) return;
      closet.take(slot);
      doc.dispatchEvent(new CustomEvent("babyz-closet-take", {detail: {toy: item.dataset.takes, pointer: event, point}}));
      return;
    }
    if (closing.some(rect => inside(rect, point))) setOpen(false);
  });
  return closet;
}

export function bindRoomClosets(doc, clock = doc?.babyzSimClock ?? globalThis) {
  for (const svg of doc.querySelectorAll(".closet-contents[data-room-closet]")) bindRoomCloset(doc, svg, clock);
  for (const svg of doc.querySelectorAll(".closet-contents[data-door-closet]")) bindDoorCloset(doc, svg, clock);
}

if (typeof document !== "undefined") {
  bindRoomClosets(document);
  bindClosetDrops(document);
}
