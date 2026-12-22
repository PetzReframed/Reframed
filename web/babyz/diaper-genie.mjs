// The Clothes Closet's diaper genie, the room module's DiaperGenie, a two-state prop built on Babyz.exe's
// Sprite_Bi_State_Alpo (babyz/clothing.md#the-diaper-genie-on-the-pages). Its state, field 0x4510, is 0 while it is
// shut, showing Closed, and 1 while it is open, showing Genie_State1.

// The original keeps the state in the game's data file under "Area <room>'s Bi State Alpo Genie's State" as the room
// deletes the genie (Sprite_Bi_State_Alpo::~Sprite_Bi_State_Alpo, VA 0x6589b2-0x658a17), and the page keeps it here,
// "1" while open and "0" while shut (babyz/storage.md).
const KEY = "babyz:Clothes Closet:genie";

function bounds(frame) {
  const left = Number(frame.getAttribute("x")), top = Number(frame.getAttribute("y"));
  return [left, top, left + Number(frame.getAttribute("width")), top + Number(frame.getAttribute("height"))];
}

export function bindDiaperGenie(genie, getStorage) {
  if (!genie) return;
  const scene = genie.closest(".scene"), doc = genie.ownerDocument;
  const [shut, open] = ["Closed", "Genie_State1"].map(name => genie.querySelector(`[data-genie-frame="${name}"]`));
  let state = 0;
  function show(next) {
    state = next;
    (next ? shut : open).setAttribute("display", "none");
    (next ? open : shut).removeAttribute("display");
    genie.setAttribute("aria-pressed", String(next === 1));
  }
  // DiaperGenie::Init reads the kept state and shows Genie_State1 for state 1, without a sound (Clothes Closet RVA
  // 0x198c-0x1a08). The page writes the state at each change, where the original writes it as the player leaves the
  // room, so a reload shows the genie as the player left it.
  try {
    if (getStorage().getItem(KEY) === "1") show(1);
  } catch {
    // A page opened from disk can run in a browser that refuses storage to files: the genie starts shut.
  }
  // A change pushes the state's group and plays the genie's foley, type 0 as it opens and type 1 as it shuts (Clothes
  // Closet RVA 0x1b6b-0x1bdd, 0x1bdf-0x1c20, 0x1c80-0x1cec, 0x1786-0x17ca).
  function change(next) {
    show(next);
    try {
      getStorage().setItem(KEY, String(next));
    } catch {
      // The genie still opens and shuts for this visit.
    }
    genie.dispatchEvent(new Event(next ? "babyz-diaper-genie-open" : "babyz-diaper-genie-close", {bubbles: true}));
  }
  // DiaperGenie::GetDropTest answers for a sprite whose draw point lies in the genie's draw rectangle, widened by 5
  // pixels on each side and by 90 below (Clothes Closet RVA 0x16a0-0x1767). Return the bottom of the drawn frame
  // for sorting, without the 90 extra pixels used to test a drop.
  function dropBottom([x, y]) {
    const [left, top, right, bottom] = bounds(state ? open : shut);
    if (x >= left - 5 && x < right + 5 && y >= top && y < bottom + 90) return bottom;
  }
  // The draw point of a dirty diaper in the hand: the middle of its shown frame, each sum halved toward zero
  // (XSprite::GetDrawPoint, VA 0x42c6f7-0x42c718).
  function heldDiaperPoint() {
    const toy = doc.getElementById(scene.dataset.heldToy ?? "");
    if (!/^dirty-.*diaper$/.test(toy?.dataset.toyKind)) return null;
    const frame = Array.from(toy.querySelectorAll("[data-toy-frame]")).find(image => image.getAttribute("display") !== "none");
    const [, x, y] = /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).map(Number);
    const [left, top, right, bottom] = bounds(frame);
    return [Math.trunc((2 * x + left + right) / 2), Math.trunc((2 * y + top + bottom) / 2)];
  }
  // While the hand carries a sprite, the genie's RunClicks asks its own drop test, and an answer of 2 opens a shut
  // genie. Nothing shuts it when the diaper moves away again (Clothes Closet RVA 0x1c5e-0x1cf2). The page asks at each
  // move of the hand. The opening event also tells the house banner to show the disposal hint.
  doc.addEventListener("pointermove", () => {
    const point = state ? null : heldDiaperPoint();
    if (point && dropBottom(point) !== undefined) change(1);
  });
  // A dirty diaper let go gently in the drop rectangle goes inside: MoveAlpoInside deletes it, shuts the genie and
  // plays its closing (Clothes Closet RVA 0x1770-0x17de).
  scene.addEventListener("babyz-genie-drop", event => {
    if (dropBottom(event.detail.point) === undefined) return;
    event.preventDefault();
    change(0);
  });
  // For anything else the genie answers 1. RunClicks stops asking sprites behind it and releases the toy
  // normally (VA 0x6409e6-0x640afc). Leave the closet test in front of the genie to closet.mjs.
  scene.addEventListener("babyz-closet-drop", event => {
    event.detail.genieBottom = dropBottom(event.detail.point);
  });
  // A new press on the genie while the hand holds nothing opens it when shut and shuts it when open (Clothes Closet RVA
  // 0x1ab0-0x1c20). The page takes the press on the shown frame. The keyboard presses it with Enter or Space.
  function press() {
    if (scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
    change(1 - state);
  }
  genie.addEventListener("pointerdown", event => {
    if (event.isPrimary && event.button === 0) press();
  });
  genie.addEventListener("keydown", event => {
    if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    press();
  });
}

if (typeof document !== "undefined") {
  bindDiaperGenie(document.getElementById("diaper-genie"), () => window.localStorage);
}
