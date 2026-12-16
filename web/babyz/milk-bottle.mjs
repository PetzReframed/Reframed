import {alignToyDepth, drawBallModel, projectBallModel} from "./ball-model-drawing.mjs";
import {pictureMarkup} from "./live-models.mjs";

// The Kitchen's Milk Bottle carried by the hand (babyz/feeding.md). The hand holds it at its hold point, ball 0
// (Sprite_Milk::GetHoldPoint, Babyz.exe VA 0x6a0001), as AlpoSprite::RunUpdateGrabbed moves a held sprite's hold
// point to the hand (0x6412c4-0x64130f). While held, data-hand gives the hand in room pixels for the baby's suckle
// tests. babyz-suckle-start hides ball 3 and babyz-suckle-end shows it again (0x58adf2-0x58ae1c, 0x58b20c-0x58b23c).
export function holdTranslation(hand, holdBall) {
  return [hand[0] - holdBall[0], hand[1] - holdBall[1]];
}

export function restingTranslation(translation, rect, floor) {
  // The page sets a bottle released above the floor down with its bottom on the floor, as AlpoSprite's default
  // physics leaves a toy that reaches the horizon (0x6475ca-0x647653). The fall itself is not drawn.
  const bottom = translation[1] + rect[3];
  return bottom > floor ? translation : [translation[0], floor + 1 - rect[3]];
}

function bottleFrame(model, {roll, preRoll, preTilt, distance}, inMouth, previous) {
  // Sprite_Milk sets the alignment balls to 3 and 1 (0x69ff85-0x69ff92). Ball 3 still has a point while
  // hidden, and the hand holds ball 0. GetCartesianCoordinates turns the auxiliary axes first (0x4885ce).
  const balls = inMouth ? model.balls.map((ball, i) => i === 3 ? {...ball, shown: false} : ball) : model.balls;
  const frame = {...model, balls, roll, pointTransform: {
    scaleOffsets: !distance && previous ? previous.offsets : [0, 0, 0],
    auxiliaryRotation: {yaw: 0, pitch: preRoll, roll: preTilt, tilt: 0},
  }};
  if (distance) alignToyDepth(frame, 3, 1, distance, inMouth);
  const {points, bounds} = projectBallModel(frame);
  return {markup: pictureMarkup(drawBallModel(frame)), offsets: frame.pointTransform.scaleOffsets,
          hold: points[0].slice(0, 2), nipple: points[3].slice(0, 2), rect: bounds};
}

export function bindMilkBottle(doc) {
  const first = doc.getElementById("milk-bottle");
  if (!first) return;
  const svg = first.ownerSVGElement;
  const scene = first.closest(".scene");
  const hit = first.querySelector("rect");
  const holdBall = first.dataset.holdBall.split(",").map(Number);
  const nippleBall = first.dataset.nippleBall.split(",").map(Number);
  const rect = ["x", "y", "width", "height"].map(key => Number(hit.getAttribute(key)));
  rect[2] += rect[0];
  rect[3] += rect[1];
  const surface = scene.querySelector("[data-room-floors]")?.dataset;
  const floors = surface?.roomFloors?.split(",").map(Number);
  const cell = Number(surface?.floorCell);
  // Only the hand needs a live drawing. Keep one outside the model copied for the closet and refrigerator.
  const live = doc.getElementById("bottle-live");
  const drawing = live && JSON.parse(live.dataset.model);
  live?.remove();
  let frame = null, mouth = null;
  // Every bottle has the same geometry. The page has one hand and one baby.
  let pointer = null, toy = null, inMouth = false;
  let previous = null, from = null;
  let handTick, lastHand, prior;
  function translation() {
    return /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
  }
  function place([x, y]) {
    toy.setAttribute("transform", `translate(${x} ${y})`);
  }
  function hand(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    return [Math.floor(local.x), Math.floor(local.y)];
  }
  function move(event) {
    if (event.pointerId !== pointer) return;
    const at = hand(event);
    if (!at) return;
    // Like the Spoon, keep the last hand position of the previous 30 ms tick for RunClicks' drop test.
    const tick = Math.floor(event.timeStamp / 30);
    if (tick !== handTick) prior = lastHand ?? at;
    handTick = tick;
    lastHand = at;
    toy.dataset.hand = at.join(",");
    // The hand's distance still ends state 46, even when ball 3 moves with the baby.
    if (!inMouth) place(holdTranslation(at, frame?.hold ?? holdBall));
  }
  function floorUnder([x]) {
    // The highest horizon from the left through the right column of the rectangle, as for the Nursery's toys.
    const column = value => Math.max(0, Math.min(floors.length - 1, Math.floor(value / cell)));
    return Math.max(...floors.slice(column(x + rect[0]), column(x + rect[2]) + 1));
  }
  // AlpoSprite::SetUsed requests foley type 1 for a bottle hosted by the chair (VA 0x6431c5-0x6431cf).
  const dropSound = bottle => bottle.dispatchEvent(new Event("babyz-milk-bottle-drop", {bubbles: true}));
  function dropped(remove) {
    dropSound(toy);
    if (remove) toy.remove();
    scene.dispatchEvent(new Event("babyz-milk-bottle-placed"));
  }
  function release(event, cancel) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    // RunClicks asks the shelf, closet and tray about the turned drawing before the bottle rests.
    const [x, y] = translation();
    const [left, top, right, bottom] = frame?.rect ?? rect;
    const point = [Math.trunc((2 * x + left + right) / 2), Math.trunc((2 * y + top + bottom) / 2)];
    live?.remove();
    if (frame) {
      toy.dataset.holdBall = holdBall.join(",");
      toy.dataset.nippleBall = nippleBall.join(",");
      frame = null;
    }
    suckled(false);
    mouth = null;
    inMouth = false;
    delete scene.dataset.heldToy;
    delete toy.dataset.held;
    delete toy.dataset.hand;
    if (cancel && from === null) {
      if (previous) place(previous);
      else toy.remove();
      return;
    }
    // ClipToPlaypen keeps the rectangle inside the room (0x6428a6-0x642996).
    const {width, height} = svg.viewBox.baseVal;
    delete toy.dataset.chairSlot;
    const slow = prior && Math.hypot(lastHand[0] - prior[0], lastHand[1] - prior[1]) < 30;
    if (slow || from !== null) {
      // The refrigerator takes a gentle drop in an empty slot. Cancelling a take puts the bottle back.
      const shelf = new CustomEvent("babyz-fridge-bottle-drop", {cancelable: true,
        detail: {from, cancel, hand: slow ? lastHand : null, point}});
      scene.dispatchEvent(shelf);
      if (shelf.defaultPrevented) {
        if (cancel) toy.remove();
        else dropped(true);
        return;
      }
    }
    if (slow) {
      const ask = new CustomEvent("babyz-closet-drop", {bubbles: true, cancelable: true,
                                                       detail: {kind: "milk-bottle", point, scene}});
      toy.dispatchEvent(ask);
      if (ask.defaultPrevented) {
        dropped(true);
        return;
      }
      if (scene.dataset.chairTray) {
        scene.dispatchEvent(new CustomEvent("babyz-chair-drop", {cancelable: true, detail: {toy, point, rect}}));
      }
    }
    if (toy.dataset.chairSlot === undefined) {
      const clipped = [Math.max(-rect[0], Math.min(width - rect[2], x)),
                       Math.max(-rect[1], Math.min(height - rect[3], y))];
      place(floors?.length && cell > 0 ? restingTranslation(clipped, rect, floorUnder(clipped)) : clipped);
    }
    dropped(false);
  }
  function grab(bottle, event, fresh, slot = null) {
    toy = bottle;
    if (live) {
      live.setAttribute("display", "none");
      toy.append(live);
    }
    toy.querySelector("rect").setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    previous = fresh ? null : translation();
    from = slot;
    handTick = -1;
    lastHand = prior = null;
    scene.dataset.heldToy = toy.id;
    toy.dataset.held = "true";
    toy.dispatchEvent(new Event("babyz-milk-bottle-pickup", {bubbles: true}));
    move(event);
  }
  function bind(bottle) {
    const hit = bottle.querySelector("rect");
    bottle.addEventListener("babyz-chair-tap", () => dropSound(bottle));
    hit.addEventListener("pointerdown", event => {
      if (pointer !== null || scene.dataset.heldToy || scene.querySelector('[data-held="true"]') ||
          !event.isPrimary || event.button !== 0) return;
      grab(bottle, event, false);
    });
    hit.addEventListener("pointermove", move);
    hit.addEventListener("pointerup", event => {
      move(event);
      release(event, false);
    });
    for (const type of ["pointercancel", "lostpointercapture"]) hit.addEventListener(type, event => release(event, true));
  }
  bind(first);
  // The closet makes a new bottle even when the first one is on the tray. Keep a clean model for later takes,
  // including after the player has put every bottle away (SpriteCloset::check_run_clicks_on_rect, 0x660ec8).
  const model = first.cloneNode(true);
  let number = 0;
  function makeCopy(source) {
    const copy = model.cloneNode(true);
    copy.id = `milk-bottle-${source}-${++number}`;
    svg.append(copy);
    bind(copy);
    return copy;
  }
  doc.addEventListener("babyz-closet-take", event => {
    if (event.detail.toy === "milk-bottle" && pointer === null) grab(makeCopy("closet"), event.detail.pointer, true);
  });
  scene.addEventListener("babyz-fridge-bottle-take", event => {
    if (pointer !== null) return;
    grab(makeCopy("fridge"), event.detail.pointer, true, event.detail.slot);
    event.preventDefault();
  });
  // The refrigerator restores its contents after this module binds. Reuse the first-fill bottle for the
  // first room entry. If every bottle was put away, keep only the model for future takes.
  scene.addEventListener("babyz-bottles-restore", ({detail}) => {
    const {width, height} = svg.viewBox.baseVal;
    let used = false;
    for (const entry of detail) {
      const {tray, at} = entry ?? {};
      const onTray = scene.dataset.chairTray && Number.isInteger(tray) && tray >= 0 && tray < 3 &&
        !scene.querySelector(`[data-chair-slot="${tray}"]`);
      if (!onTray && !(Array.isArray(at) && at.length === 2 && at.every(Number.isSafeInteger) &&
          at[0] + rect[0] >= 0 && at[0] + rect[2] <= width && at[1] + rect[1] >= 0 && at[1] + rect[3] <= height)) continue;
      const bottle = used ? makeCopy("kept") : first;
      used = true;
      if (onTray) {
        bottle.dataset.chairSlot = String(tray);
        scene.dispatchEvent(new CustomEvent("babyz-chair-position", {detail: {toy: bottle, rect}}));
      } else bottle.setAttribute("transform", `translate(${at[0]} ${at[1]})`);
    }
    if (!detail.length) first.remove();
  });
  function suckled(hidden) {
    const shown = hidden ? "suckled" : "whole";
    for (const pose of toy.querySelectorAll("[data-bottle-pose]")) {
      if (!frame && pose.dataset.bottlePose === shown) pose.removeAttribute("display");
      else pose.setAttribute("display", "none");
    }
  }
  function turn(detail) {
    if (pointer === null || !drawing) return;
    const key = [detail.roll, detail.preRoll, detail.preTilt, detail.distance, inMouth].join(",");
    if (frame?.key === key) return;
    frame = bottleFrame(drawing, detail, inMouth, frame);
    frame.key = key;
    frame.aim = detail;
    live.innerHTML = frame.markup;
    live.removeAttribute("display");
    suckled(inMouth);
    toy.dataset.holdBall = frame.hold.join(",");
    toy.dataset.nippleBall = frame.nipple.join(",");
    place(mouth ? holdTranslation(mouth, frame.nipple) : holdTranslation(lastHand, frame.hold));
  }
  doc.addEventListener("babyz-bottle-turn", event => turn(event.detail));
  doc.addEventListener("babyz-suckle-start", () => {
    // State 46 sets the holder at 0x4564 (0x58ada5). The bottle's byte 0x4534 selects AlignToPoints,
    // whose first ball, 3, follows the baby's snap ball (0x69ff85-0x69ff9f, 0x67b1d0).
    if (pointer === null) return;
    inMouth = true;
    suckled(true);
  });
  doc.addEventListener("babyz-suckle-mouth", event => {
    if (!inMouth) return;
    mouth = event.detail;
    place(holdTranslation(mouth, frame?.nipple ?? nippleBall));
  });
  doc.addEventListener("babyz-suckle-end", () => {
    if (!inMouth) return;
    mouth = null;
    inMouth = false;
    if (frame) turn(frame.aim);
    else {
      place(holdTranslation(lastHand, holdBall));
      suckled(false);
    }
  });
}

if (typeof document !== "undefined") bindMilkBottle(document);
