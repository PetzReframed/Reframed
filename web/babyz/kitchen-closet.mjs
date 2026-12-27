// The Kitchen's food closet (babyz/kitchen.md#the-food-closet). A press anywhere on the shut right cabinet door opens it
// and a press on one of three strips of the open door shuts it (Area_Right_Cabinet::RunClicks, Kitchen RVA 0x1510),
// each with the door's sound, which the page plays from the Kitchen's cabinet list (tools/babyz/closet.py door_sounds).
// Open, the closet shows its catalogue from its scroll position on, and its buttons scroll it, as every category closet
// does (closet.mjs). A press on a slot makes a new toy of that slot in the hand
// (SpriteCloset::check_run_clicks_on_rect, Babyz.exe VA 0x660ec8): the page lets the hand take the Spoon, which
// spoon.mjs carries, and the foods, which kitchen-fridge.mjs carries. The taken slot then shows nothing for 14 updates
// (SpriteCloset::RunAlways, VA 0x660cd4). The
// preparer gives the door's regions, the slots, the toys and the buttons (tools/babyz/kitchen_closet.py).
import {bindDoorCloset} from "./closet.mjs";

export {inside, TAKEN_UPDATES} from "./closet.mjs";

export function bindKitchenCloset(doc, clock = globalThis) {
  const closet = doc.getElementById("kitchen-closet");
  if (closet) bindDoorCloset(doc, closet, clock);
}

if (typeof document !== "undefined") bindKitchenCloset(document);
