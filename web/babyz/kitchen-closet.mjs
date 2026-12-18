// The Kitchen's food closet (babyz/kitchen.md#the-food-closet). A press anywhere on the shut right cabinet door opens it
// and a press on one of three strips of the open door shuts it (Area_Right_Cabinet::RunClicks, Kitchen RVA 0x1510),
// each with the door's sound, which the page plays from the Kitchen's cabinet list (tools/babyz/closet.py door_sounds).
// Open, the closet shows its catalogue from its scroll position on, and its buttons scroll it, as every category closet
// does (closet.mjs). A press on a slot makes a new toy of that slot in the hand
// (SpriteCloset::check_run_clicks_on_rect, Babyz.exe VA 0x660ec8): the page lets the hand take the Spoon, which
// spoon.mjs carries, and the foods, which kitchen-fridge.mjs carries. The taken slot then shows nothing for 14 updates
// (SpriteCloset::RunAlways, VA 0x660cd4). The
// preparer gives the door's regions, the slots, the toys and the buttons (tools/babyz/kitchen_closet.py).
import {TAKEN_UPDATES, bindCloset, inside, rects, roomPoint, shown} from "./closet.mjs";

export {inside, TAKEN_UPDATES};

export function bindKitchenCloset(doc, clock = globalThis) {
  const closet = doc.getElementById("kitchen-closet");
  if (!closet) return;
  const scene = closet.closest(".scene");
  const [opening] = rects(closet.dataset.opening);
  const closing = rects(closet.dataset.closing);
  let open = false;
  const contents = bindCloset(doc, closet, {isOpen: () => open}, clock);
  function setOpen(next) {
    open = next;
    closet.dataset.open = String(open);
    // Shut, the closet shows CabClosed. Open, it shows EntireArea and the toys of the scroll step (SpriteCloset::Draw,
    // VA 0x66262f).
    for (const node of doc.querySelectorAll("[data-closet-shown]")) {
      shown(node, node.dataset.closetShown === (open ? "open" : "shut"));
    }
    contents.refresh();
    contents.resume();
    // The door plays its foley type 0 as it opens and type 1 as it shuts (Kitchen RVA 0x1840-0x1846, 0x1761-0x1767).
    closet.dispatchEvent(new Event(open ? "babyz-closet-door-open" : "babyz-closet-door-close", {bubbles: true}));
  }
  scene.addEventListener("pointerdown", event => {
    // The baby's own listener, bound before this one, takes a press on the baby first, as the baby stands in front.
    if (!event.isPrimary || event.button !== 0 || event.target.closest?.("input,button,.movable-toy") ||
        scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
    const point = roomPoint(closet, event);
    if (!point) return;
    if (!open) {
      if (inside(opening, point)) setOpen(true);
      return;
    }
    // A press on a slot whose count is zero belongs to the closet, as on the refrigerator page the slots come before
    // the door's strips.
    const slot = contents.claim(point);
    if (slot >= 0) {
      const item = contents.itemAt(slot);
      if (!item?.dataset.takes) return;
      contents.take(slot);
      doc.dispatchEvent(new CustomEvent("babyz-closet-take", {detail: {toy: item.dataset.takes, pointer: event, point}}));
      return;
    }
    if (closing.some(rect => inside(rect, point))) setOpen(false);
  });
}

if (typeof document !== "undefined") bindKitchenCloset(document);
