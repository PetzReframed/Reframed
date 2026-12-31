// The category closets of the house pages (babyz/rooms.md#the-closets). A closet shows its catalogue from its scroll
// position on, one entry in each slot (SpriteCloset::Draw, Babyz.exe VA 0x66262f). Its Up and Down buttons move the
// position a row at a time (SpriteCloset::on_depressed_up_button, VA 0x65f962, on_depressed_down_button, VA 0x65fa73).
// A press on a slot whose count is 0 belongs to the closet (SpriteCloset::check_run_clicks_on_rect, VA 0x660ec8): the
// page gives the hand that slot's toy where it can carry it, and the slot then shows nothing for 14 updates
// (SpriteCloset::RunAlways, VA 0x660cd4). The preparer gives the slots, the entries and the buttons
// (tools/babyz/closet.py). A toy released gently over a closet that keeps its kind goes back in (closetTaking). The
// Kitchen's food closet and the Family Room's record cabinet bind their own closet through bindCloset
// (kitchen-closet.mjs, records.mjs).
export function inside([left, top, right, bottom], [x, y]) {
  // The original's rectangle tests take the left and top edges and leave out the right and bottom ones.
  return x >= left && x < right && y >= top && y < bottom;
}

// check_run_clicks_on_rect sets the slot's count to 14 (VA 0x661154), and RunAlways lowers it once an update.
export const TAKEN_UPDATES = 14;
// Sprite_Tri_State_Button::RunClicks fires a held button again every eighth update (VA 0x677402).
export const REPEAT_UPDATES = 8;
export const UPDATE = 30;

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

function handFree(scene) {
  return !scene.dataset.heldToy && !scene.querySelector('[data-held="true"]');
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
  const items = Array.from(svg.querySelectorAll("[data-closet-item]"));
  const buttons = Array.from(svg.querySelectorAll("[data-closet-button]"), node => ({
    node, hit: rects(node.dataset.hit)[0], state: 0, repeat: 0, step: node.dataset.closetButton === "up" ? -1 : 1,
    frames: Array.from(node.querySelectorAll("[data-button-state]"))}));
  let countTimer = null, buttonTimer = null, pointer = null, at = null;
  const closet = {position: start, start, limit, counts: slots.map(() => 0), slots, columns, isOpen};
  // SpriteCloset::toy_can_be_instantiated (VA 0x6605f7) checks the unique flag for both drawing and pickup.
  // GetHostList searches this area and its child hosts (0x660667, 0x66068d). A packed book travels with
  // the chest even when its hidden SVG still belongs to the room where the hand packed it.
  function available(item) {
    if (item.dataset.unique === undefined) return true;
    const copies = doc.querySelectorAll(`[data-toy-kind="${item.dataset.takes}"]`);
    return !Array.from(copies).some(toy => toy.dataset.chestSlot !== undefined || toy.closest(".scene") === scene &&
      (toy.dataset.shelfSlot !== undefined || toy.ownerSVGElement.getAttribute("display") !== "none"));
  }
  closet.entryAt = slot => slot + closet.position * columns;
  closet.itemAt = slot => items.find(item => Number(item.dataset.slot) === slot &&
                                     Number(item.dataset.entry) === closet.entryAt(slot) && available(item));
  function drawButtons() {
    // A button draws only while its closet's door is open or the closet has none (VA 0x677c56).
    for (const {frames, state} of buttons) {
      for (const frame of frames) shown(frame, isOpen() && Number(frame.dataset.buttonState) === state);
    }
  }
  closet.refresh = () => {
    if (options.refresh) options.refresh();
    else {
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
  closet.scroll = step => {
    // The position moves within 0 to the limit less one, with slot 0 of the closets' sound list. Either way every
    // count goes back to 0.
    if (step < 0 ? closet.position > 0 : closet.position < closet.limit - 1) {
      closet.position += step;
      (options.scrolled ?? (() => doc.dispatchEvent(new CustomEvent("babyz-closet-scroll"))))();
    }
    closet.counts.fill(0);
    closet.refresh();
  };
  closet.reset = () => {
    // InitTempAlpo builds the room's closets on every entry, so a closet starts again from its first position with
    // no slot counting and its buttons in state 0.
    closet.position = closet.start;
    closet.counts.fill(0);
    for (const button of buttons) button.state = button.repeat = 0;
    closet.refresh();
  };
  if (svg.id) closets.set(svg.id, closet);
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
  function drawDoor() {
    svg.dataset.open = String(open);
    for (const node of frames) {
      shown(node, (kitchen ? node.dataset.closetShown : node.dataset.doorShown) === (open ? "open" : "shut"));
    }
  }
  if (open) drawDoor();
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
