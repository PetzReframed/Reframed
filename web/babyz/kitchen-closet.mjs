// The Kitchen's food closet (babyz/kitchen.md#the-food-closet). A press anywhere on the shut right cabinet door opens it
// and a press on one of three strips of the open door shuts it (Area_Right_Cabinet::RunClicks, Kitchen RVA 0x1510).
// Open, the closet shows the toys of its first scroll step. A press on a slot makes a new toy of that slot in the hand
// (SpriteCloset::check_run_clicks_on_rect, Babyz.exe VA 0x660ec8): the page lets the hand take only the Spoon, which
// spoon.mjs carries. The taken slot then shows nothing for 14 updates (SpriteCloset::RunAlways, VA 0x660cd4). The
// preparer gives the door's regions, the slots and the toys (tools/babyz/kitchen_closet.py).
export function inside([left, top, right, bottom], [x, y]) {
  // The original's rectangle tests take the left and top edges and leave out the right and bottom ones.
  return x >= left && x < right && y >= top && y < bottom;
}

// check_run_clicks_on_rect sets the slot's count to 14 (VA 0x661154), and RunAlways lowers it once an update.
export const TAKEN_UPDATES = 14;

function rects(text) {
  return text ? text.split(";").map(rect => rect.split(",").map(Number)) : [];
}

function shown(node, visible) {
  if (node.tagName?.toLowerCase() === "img") node.hidden = !visible;
  else if (visible) node.removeAttribute("display");
  else node.setAttribute("display", "none");
}

export function bindKitchenCloset(doc, clock = globalThis) {
  const closet = doc.getElementById("kitchen-closet");
  if (!closet) return;
  const scene = closet.closest(".scene");
  const [opening] = rects(closet.dataset.opening);
  const closing = rects(closet.dataset.closing), slots = rects(closet.dataset.slots);
  const items = new Map(Array.from(closet.querySelectorAll("[data-closet-item]"), item => [Number(item.dataset.slot), item]));
  const counts = slots.map(() => 0);
  let open = false, timer = null;
  function roomPoint(event) {
    const matrix = closet.getScreenCTM();
    if (!matrix) return null;
    const point = closet.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    return [Math.floor(local.x), Math.floor(local.y)];
  }
  function update() {
    // RunAlways counts only while the door is open, and a slot's toy draws again when its count reaches zero.
    timer = null;
    if (!open) return;
    for (const [slot, count] of counts.entries()) {
      if (!count) continue;
      counts[slot] = count - 1;
      if (!counts[slot] && items.has(slot)) shown(items.get(slot), true);
    }
    if (counts.some(Boolean)) timer = clock.setTimeout(update, 30);
  }
  function setOpen(next) {
    open = next;
    closet.dataset.open = String(open);
    // Shut, the closet shows CabClosed. Open, it shows EntireArea and the toys of the scroll step (SpriteCloset::Draw,
    // VA 0x66262f).
    for (const node of doc.querySelectorAll("[data-closet-shown]")) {
      shown(node, node.dataset.closetShown === (open ? "open" : "shut"));
    }
    clock.clearTimeout(timer);
    timer = open && counts.some(Boolean) ? clock.setTimeout(update, 30) : null;
  }
  scene.addEventListener("pointerdown", event => {
    // The baby's own listener, bound before this one, takes a press on the baby first, as the baby stands in front.
    if (!event.isPrimary || event.button !== 0 || event.target.closest?.("input,button,.movable-toy") ||
        scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
    const point = roomPoint(event);
    if (!point) return;
    if (!open) {
      if (inside(opening, point)) setOpen(true);
      return;
    }
    // A press on a slot whose count is zero belongs to the closet, as on the refrigerator page the slots come before
    // the door's strips.
    const slot = slots.findIndex(rect => inside(rect, point));
    if (slot >= 0 && !counts[slot]) {
      const item = items.get(slot);
      if (!item?.dataset.takes) return;
      counts[slot] = TAKEN_UPDATES;
      shown(item, false);
      clock.clearTimeout(timer);
      timer = clock.setTimeout(update, 30);
      doc.dispatchEvent(new CustomEvent("babyz-closet-take", {detail: {toy: item.dataset.takes, pointer: event, point}}));
      return;
    }
    if (closing.some(rect => inside(rect, point))) setOpen(false);
  });
}

if (typeof document !== "undefined") bindKitchenCloset(document);
