import {createHandSampler, showGrabTip} from "./closet.mjs";
import {alignToyDepth, drawBallModel, projectBallModel} from "./ball-model-drawing.mjs";
import {dropInCrib, finishCribLift, liftFromCrib, restoreFeedingPhysics, restoreFeedingToy} from "./crib-toys.mjs";
import {pictureMarkup, turnedPlace} from "./live-models.mjs";

// A Milk Bottle carried by the hand (babyz/feeding.md). The hand holds it at its hold point, ball 0
// (Sprite_Milk::GetHoldPoint, Babyz.exe VA 0x6a0001), as AlpoSprite::RunUpdateGrabbed moves a held sprite's hold
// point to the hand (0x6412c4-0x64130f). While held, data-hand gives the hand in room pixels for the baby's suckle
// tests. babyz-suckle-start hides ball 3 and babyz-suckle-end shows it again (0x58adf2-0x58ae1c, 0x58b20c-0x58b23c).
// A bottle that the hand lets go in the room falls, rebounds and rolls by the default physics of the movable toys,
// which it asks for with babyz-toy-motion (web/babyz/intercom.mjs bindToyMotion,
// babyz/kitchen.md#the-fall-of-the-kitchens-toys).
export function holdTranslation(hand, holdBall) {
  return [hand[0] - holdBall[0], hand[1] - holdBall[1]];
}

// The turns the bottle rests at. Sprite_Milk::GetRestingZ answers GetGrabbedZ, 64, and the bottle keeps
// ToySprite3D's GetRestingX and GetRestingY, which answer 0 (VA 0x649e80, 0x649e70, 0x419770). Its resting drawing
// shows these turns.
const RESTING = {rotationYZ: 0, yaw: 0, roll: 64};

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

export function bindMilkBottle(doc, clock = doc?.babyzSimClock ?? globalThis) {
  const first = doc.getElementById("milk-bottle");
  if (!first) return;
  const kitchen = first.closest(".scene"), kitchenView = first.ownerSVGElement;
  const chest = doc.getElementById("babyz-chest");
  // Only the hand needs a live drawing. Keep one outside the models copied for the closet and refrigerator.
  const live = doc.getElementById("bottle-live");
  function readVariant(node, kind) {
    const hit = node.querySelector("rect");
    const holdBall = node.dataset.holdBall.split(",").map(Number);
    const nippleBall = node.dataset.nippleBall.split(",").map(Number);
    const rect = ["x", "y", "width", "height"].map(key => Number(hit.getAttribute(key)));
    rect[2] += rect[0];
    rect[3] += rect[1];
    const away = chest && doc.getElementById("chest-picture-" + kind)?.firstElementChild;
    const liveNode = kind === "milk-bottle" ? live : node.querySelector("[data-bottle-live]");
    const drawing = liveNode && JSON.parse(liveNode.dataset.model);
    liveNode?.remove();
    const model = node.cloneNode(true);
    delete model.dataset.bottleModel;
    model.removeAttribute("display");
    model.dataset.bottleKind = kind;
    return {kind, rect, holdBall, nippleBall, away, drawing, turnedFrames: new Map(), model};
  }
  const variants = new Map([["milk-bottle", readVariant(first, "milk-bottle")]]);
  first.dataset.bottleKind = "milk-bottle";
  for (const node of Array.from(doc.querySelectorAll("[data-bottle-model]"))) {
    const kind = node.dataset.bottleKind;
    if (!kind || variants.has(kind)) continue;
    variants.set(kind, readVariant(node, kind));
    node.ownerSVGElement.remove();
  }
  const variantOf = bottle => variants.get(bottle.dataset.bottleKind ?? "milk-bottle");
  const hasAway = Array.from(variants.values()).some(variant => variant.away);
  const rooms = hasAway ? Array.from(doc.querySelectorAll(".scene")) : [];
  // Each bottle's bounce and its motion, if any. A new bottle draws its bounce as 75 + (rand() >> 2) % 11 (Milk Bottle
  // RVA 0x1221-0x1238).
  const bodies = new WeakMap();
  const bounce = () => 75 + (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % 11;
  let frame = null, mouth = null;
  // The hand holds one bottle and only one baby can drink from it.
  let pointer = null, toy = null, inMouth = false;
  let previous = null, from = null;
  const handSampler = createHandSampler();
  let lastHand, prior;
  function translation(bottle = toy) {
    return /^translate\((\S+) (\S+)\)$/.exec(bottle.getAttribute("transform")).slice(1).map(Number);
  }
  function place([x, y]) {
    toy.setAttribute("transform", `translate(${x} ${y})`);
  }
  function hand(event, bottle = toy) {
    const {svg} = bodies.get(bottle);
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
    // Like the Spoon, measure hand travel over the preceding 30 ms window for RunClicks' drop test.
    prior = handSampler.sample(event, at);
    lastHand = at;
    toy.dataset.hand = at.join(",");
    // The hand's distance still ends state 46, even when ball 3 moves with the baby.
    if (!inMouth) place(holdTranslation(at, frame?.hold ?? variantOf(toy).holdBall));
  }
  // AlpoSprite::SetUsed requests foley type 1 for a bottle hosted by the chair (VA 0x6431c5-0x6431cf).
  const dropSound = bottle => bottle.dispatchEvent(new Event("babyz-milk-bottle-drop", {bubbles: true}));
  // A Nursery bottle keeps its own placement through travel. A return to the closet, a shelf or
  // the tray takes it out of that inventory. Only the Kitchen keeps the resulting slot or tray item.
  function leaveNursery(bottle) {
    const body = bodies.get(bottle);
    if (!body.key) return;
    try {
      clock.localStorage?.setItem(body.key, JSON.stringify({away: true}));
    } catch {
      // A full store still allows the player to put the bottle away.
    }
    delete body.key;
    delete bottle.dataset.nurseryBottle;
  }
  function putAway(bottle = toy) {
    leaveNursery(bottle);
    (bottle === first ? bottle : bottle.closest("svg")).remove();
  }
  function dropped(remove, quiet = false) {
    if (!quiet) dropSound(toy);
    if (remove) putAway();
    kitchen.dispatchEvent(new Event("babyz-milk-bottle-placed"));
  }
  // Sprite_Milk sets both GetBaskable and GetTubbable (0x69ff46, 0x69ff6e).
  // The tub positions the resting bottle and its other toy together, even while the tub moves.
  function floatBottle(bottle, point, slot) {
    const {scene} = bodies.get(bottle), {rect} = variantOf(bottle);
    const floating = scene.babyzFloatBottle?.(bottle, rect, point, slot, () => placed(bottle));
    if (!floating) return false;
    const timers = scene.babyzTimers ?? clock;
    function tick() {
      floating.tick();
      floating.resume();
    }
    bottle.babyzTub = floating;
    floating.resume = () => { floating.timer = timers.setTimeout(tick, 30); };
    floating.resume();
    return true;
  }
  function restorePlace(bottle, at, crib, slot) {
    restoreFeedingToy(bottle, variantOf(bottle).rect, at, crib);
    const {scene} = bodies.get(bottle);
    if (!scene.dataset.bathtubRect || ![0, 1].includes(slot)) return;
    // A room can bind its bottles before the tub. An occupied place leaves this one on the floor.
    if (scene.babyzFloatBottle) floatBottle(bottle, null, slot);
    else scene.addEventListener("babyz-tub-ready", () => floatBottle(bottle, null, slot), {once: true});
  }
  // The Nursery keeps one rectangle per bottle, separate from the Kitchen's inventory and shelves.
  function restoreNursery(bottle, body) {
    const {rect, away} = variantOf(bottle);
    const placement = bottle.dataset.placement;
    body.key = "babyz:Nursery:toy:" + bottle.id + (placement ? ":" + placement : "");
    let saved;
    try {
      saved = JSON.parse(clock.localStorage?.getItem(body.key) ?? "null");
    } catch {
      return;
    }
    if (saved?.away === true) {
      body.svg.remove();
      return;
    }
    const box = saved?.rect, {width, height} = body.svg.viewBox.baseVal;
    if (!Array.isArray(box) || box.length !== 4 || !box.every(Number.isSafeInteger) ||
        box[0] < 0 || box[1] < 0 || box[2] > width || box[3] > height ||
        box[2] - box[0] !== rect[2] - rect[0] || box[3] - box[1] !== rect[3] - rect[1]) return;
    const packed = away && Number.isInteger(saved.chest) && saved.chest >= 0;
    if (!packed) travel(bottle, rooms.find(room => room.dataset.room === saved.destination));
    restorePlace(bottle, [box[0] - rect[0], box[1] - rect[1]], !packed && !saved.destination && saved.crib, saved.tub);
    body.placed = true;
    if (!placement) restoreFeedingPhysics(bottle, saved, height);
    if (packed) return saved.chest;
  }
  function placed(bottle) {
    const {key, elasticity, scene} = bodies.get(bottle), {rect} = variantOf(bottle);
    if (!key) return kitchen.dispatchEvent(new CustomEvent("babyz-milk-bottle-placed", {detail: bottle}));
    if (doc.getElementById("babyz-storage")?.dataset.roomsRestored === "true") return;
    const at = bottle.babyzTub?.at ?? translation(bottle);
    const record = {rect: rect.map((side, index) => side + at[index % 2]), ...bottle.babyzPhysics, elasticity};
    if (bottle.dataset.chestSlot !== undefined) record.chest = Number(bottle.dataset.chestSlot);
    else if (bottle.dataset.cribX !== undefined) record.crib = true;
    else if (scene.dataset.room !== "Nursery") record.destination = scene.dataset.room;
    if (bottle.babyzTub) record.tub = bottle.babyzTub.slot;
    try {
      clock.localStorage?.setItem(key, JSON.stringify(record));
    } catch {
      // The bottle can still move while storage is unavailable.
    }
  }
  // The frames of a bottle that the hand does not hold, by roll.
  function turnedFrame(variant, roll) {
    if (!variant.turnedFrames.has(roll)) {
      variant.turnedFrames.set(roll, bottleFrame(variant.drawing, {roll, preRoll: 0, preTilt: 0, distance: 0}, false, null));
    }
    return variant.turnedFrames.get(roll);
  }
  function showRect(bottle, [left, top, right, bottom]) {
    const area = bottle.querySelector("rect");
    bottle.dataset.drawRect = [left, top, right, bottom].join(",");
    for (const [key, value] of [["x", left], ["y", top], ["width", right - left], ["height", bottom - top]]) {
      area.setAttribute(key, String(value));
    }
  }
  // A bottle that the hand does not hold turns as ToySprite3D's Toss and Rest turn it (web/babyz/intercom.mjs
  // toyTurns). Its own group shows the frame of its roll, and its rectangle that frame's. Back at its resting turns,
  // the bottle shows its resting drawing again, moved where the turns have left it.
  function turnFree(bottle, {roll}, moving) {
    const body = bodies.get(bottle), variant = variantOf(bottle), {rect} = variant;
    const next = roll === RESTING.roll ? rect : turnedFrame(variant, roll).rect, {width, height} = body.svg.viewBox.baseVal;
    const [x, y] = translation(bottle);
    const {shift: [dx, dy], rect: shown, place: at} = turnedPlace(body.shown ?? rect, next, moving, [x, y],
                                                                   [width, height]);
    const whole = bottle.querySelector('[data-bottle-pose="whole"]');
    if (roll === RESTING.roll && (!moving || (!dx && !dy))) {
      endTurn(bottle);
      bottle.setAttribute("transform", `translate(${at[0] + dx} ${at[1] + dy})`);
      return;
    }
    if (at[0] !== x || at[1] !== y) bottle.setAttribute("transform", `translate(${at[0]} ${at[1]})`);
    if (!body.turned) {
      body.turned = doc.createElementNS("http://www.w3.org/2000/svg", "g");
      bottle.append(body.turned);
    }
    body.turned.innerHTML = turnedFrame(variant, roll).markup;
    body.turned.setAttribute("transform", `translate(${dx} ${dy})`);
    whole.setAttribute("display", "none");
    body.shown = shown;
    body.roll = roll;
    showRect(bottle, shown);
  }
  // The hand holds the bottle in its resting drawing.
  function endTurn(bottle) {
    const body = bodies.get(bottle);
    if (!body.turned) return;
    body.turned.remove();
    body.turned = body.shown = body.roll = null;
    bottle.querySelector('[data-bottle-pose="whole"]').removeAttribute("display");
    showRect(bottle, variantOf(bottle).rect);
  }
  // AlpoSprite::DoDefaultPhysics moves a bottle that nothing holds (Milk Bottle module, slots +0x398 to +0x3a0), with
  // the frame of its turn. Each floor contact plays foley type 4, which the module's own foley answers with the
  // recordings of a slow drop (RVA 0x1270-0x1317). Each room keeps the place again when the motion and turns end.
  function fall(bottle, dx, dy, fromRest = false) {
    const body = bodies.get(bottle), {width, height} = body.svg.viewBox.baseVal;
    const {rect, drawing} = variantOf(bottle);
    body.placed = true;
    const request = {
      toy: bottle, scene: body.scene, width, height, dx, dy, fromRest, elasticity: body.elasticity,
      bounds() {
        const [left, top, right, bottom] = body.shown ?? rect;
        return {left, top, right, bottom};
      },
      contact: () => bottle.dispatchEvent(new Event("babyz-milk-bottle-contact", {bubbles: true})),
      rest() {
        body.motion = null;
        if (body.turned) turnFree(bottle, RESTING, false);
        placed(bottle);
      },
      // A car can start a new roll while the stopped bottle is still turning upright.
      ...drawing && {rotation: {...RESTING, roll: body.roll ?? RESTING.roll}, resting: () => RESTING,
                     turn: (angles, moving) => turnFree(bottle, angles, moving)},
    };
    doc.dispatchEvent(new CustomEvent("babyz-toy-motion", {detail: request}));
    body.motion = request.stop ? request : null;
  }
  function release(event, cancel = false) {
    if (event && event.pointerId !== pointer) return;
    pointer = null;
    // RunClicks asks the shelf, closet and tray about the turned drawing before the bottle rests.
    const body = bodies.get(toy), {scene, svg} = body;
    const {kind, rect, holdBall, nippleBall, away} = variantOf(toy);
    const [x, y] = translation();
    const [left, top, right, bottom] = frame?.rect ?? rect;
    const point = [Math.trunc((2 * x + left + right) / 2), Math.trunc((2 * y + top + bottom) / 2)];
    live?.remove();
    if (frame) {
      toy.dataset.holdBall = holdBall.join(",");
      toy.dataset.nippleBall = nippleBall.join(",");
      frame = null;
    }
    toy.dataset.drawRect = rect.join(",");
    suckled(false);
    mouth = null;
    inMouth = false;
    delete scene.dataset.heldToy;
    delete toy.babyzGrip;
    delete toy.dataset.held;
    delete toy.dataset.hand;
    finishCribLift(toy, cancel);
    if (toy.babyzTub) {
      if (cancel) {
        toy.dataset.tubSlot = String(toy.babyzTub.slot);
        toy.babyzPositionInTub();
        toy.babyzTub.resume();
        return;
      }
      delete toy.babyzTub;
      delete toy.babyzPositionInTub;
      delete toy.babyzSaveTubPlace;
    }
    if (!event) return; // The baby takes the grip directly, without a drop.
    if (cancel && toy.dataset.chestSlot !== undefined) {
      restoreSlot(toy, Number(toy.dataset.chestSlot));
      return;
    }
    if (cancel && from === null) {
      if (previous) {
        // The bottle is back where the hand took it, and a motion that the grab held goes on.
        place(previous);
        body.motion?.resume();
      } else putAway();
      return;
    }
    body.motion = null;
    // ClipToPlaypen keeps the rectangle inside the room (0x6428a6-0x642996).
    const {width, height} = svg.viewBox.baseVal;
    delete toy.dataset.chairSlot;
    delete toy.dataset.chestSlot;
    // RunClicks takes the hand's move since the previous update as the bottle's velocity (VA 0x640873).
    const [dx, dy] = prior ? [lastHand[0] - prior[0], lastHand[1] - prior[1]] : [0, 0];
    const slow = prior && Math.hypot(dx, dy) < 30;
    const clipped = [Math.max(-rect[0], Math.min(width - rect[2], x)), Math.max(-rect[1], Math.min(height - rect[3], y))];
    if (away && slow && !cancel) {
      const detail = {toy, frame: away, point, hand: lastHand, slot: null};
      toy.dispatchEvent(new CustomEvent("babyz-chest-drop", {bubbles: true, detail}));
      if (detail.slot !== null) {
        // Save a valid resting rectangle even at the edges of the chest.
        place(clipped);
        store(toy, detail.slot);
        dropSound(toy);
        placed(toy);
        return;
      }
    }
    if (slow && !cancel && (dropInCrib(toy, point, rect) || floatBottle(toy, point))) {
      dropSound(toy);
      placed(toy);
      return;
    }
    if (scene === kitchen && (slow || from !== null)) {
      // The refrigerator takes a gentle drop in an empty slot. Cancelling a take puts the bottle back.
      const shelf = new CustomEvent("babyz-fridge-bottle-drop", {cancelable: true,
        detail: {from, cancel, hand: slow ? lastHand : null, point, toy, kind}});
      scene.dispatchEvent(shelf);
      if (shelf.defaultPrevented) {
        if (cancel) putAway();
        // The microwave moves its toy to Limbo without the cabinet's drop foley (Kitchen RVA 0x3300).
        else dropped(true, shelf.detail.microwave);
        return;
      }
    }
    if (scene === kitchen && slow) {
      const ask = new CustomEvent("babyz-closet-drop", {bubbles: true, cancelable: true,
                                                       detail: {kind, point, scene}});
      toy.dispatchEvent(ask);
      if (ask.defaultPrevented) {
        dropped(true);
        return;
      }
      if (scene.dataset.chairTray) {
        scene.dispatchEvent(new CustomEvent("babyz-chair-drop", {cancelable: true, detail: {toy, point, rect}}));
      }
    }
    if (toy.dataset.chairSlot !== undefined) {
      leaveNursery(toy);
      dropped(false);
      return;
    }
    place(clipped);
    // AlpoSprite::RunClicksDropped plays the drop for a bottle let go slower than 30 and none for a thrown one
    // (VA 0x641230-0x64124f). The bottle then falls from where the hand let it go.
    if (slow) dropSound(toy);
    placed(toy);
    fall(toy, dx, dy);
  }
  function grab(bottle, event, fresh, slot = null) {
    toy = bottle;
    const {rect, drawing} = variantOf(toy);
    if (toy.dataset.babyHolder) {
      const actor = toy.dataset.babyHolder;
      delete toy.dataset.babyHolder;
      bodies.get(toy).scene.dispatchEvent(new CustomEvent("babyz-toy-taken", {detail: {toy, actor}}));
    }
    // The hand stops a bottle that moves.
    bodies.get(toy).motion?.stop();
    endTurn(toy);
    if (live && drawing) {
      live.setAttribute("display", "none");
      toy.append(live);
    }
    toy.querySelector("rect").setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    previous = fresh ? null : translation();
    liftFromCrib(toy, previous);
    if (toy.babyzTub) {
      // An intervening save still sees the old place until the hand lets go.
      (bodies.get(toy).scene.babyzTimers ?? clock).clearTimeout(toy.babyzTub.timer);
      delete toy.dataset.tubSlot;
    }
    from = slot;
    handSampler.reset();
    lastHand = prior = null;
    bodies.get(toy).scene.dataset.heldToy = toy.id;
    showGrabTip(doc, toy);
    toy.dataset.held = "true";
    // State 46 reserves this grip for the baby drinking from the bottle.
    toy.babyzGrip = {get held() { return bottle.babyzGrip === this && !inMouth; }};
    // The glance and the walk to the held bottle use its draw point, as for a Spoon (entry-playback.mjs heldRect).
    toy.dataset.drawRect = rect.join(",");
    toy.dispatchEvent(new Event("babyz-milk-bottle-pickup", {bubbles: true}));
    move(event);
  }
  function travel(bottle, target) {
    const body = bodies.get(bottle);
    if (!target || body.scene === target) return;
    body.scene = target;
    target.append(body.svg);
  }
  function store(bottle, slot) {
    bottle.dataset.chestSlot = String(slot);
    bottle.setAttribute("display", "none");
  }
  function returnToRoom(bottle) {
    const {rect} = variantOf(bottle);
    delete bottle.dataset.chestSlot;
    bottle.removeAttribute("display");
    const {width, height} = bodies.get(bottle).svg.viewBox.baseVal;
    bottle.setAttribute("transform", `translate(${Math.trunc(width / 2)} ${Math.trunc(height / 2)})`);
    fall(bottle, 0, 0);
    if (!bodies.get(bottle).motion) {
      bottle.setAttribute("transform", `translate(${Math.trunc(width / 2)} ${height - rect[3]})`);
    }
  }
  function restoreSlot(bottle, slot) {
    const {away} = variantOf(bottle);
    const detail = {toy: bottle, frame: away, slot, accepted: false};
    bottle.dispatchEvent(new CustomEvent("babyz-chest-restore", {bubbles: true, detail}));
    // A Kitchen prepared before the chest gets a sync once the slots are ready.
    if (detail.accepted || chest.dataset.ready === undefined) store(bottle, slot);
    else {
      // A rejected slot must be forgotten even if the page has not bound toy motion yet.
      returnToRoom(bottle);
      placed(bottle);
    }
  }
  function bind(bottle) {
    const hit = bottle.querySelector("rect"), {rect, away} = variantOf(bottle);
    const body = {motion: null, scene: bottle.closest(".scene"), svg: bottle.closest("svg")};
    bodies.set(bottle, body);
    bottle.dataset.drawRect = rect.join(",");
    const slot = bottle.dataset.nurseryBottle !== undefined ? restoreNursery(bottle, body) : undefined;
    if (bottle.dataset.placement) {
      const {elasticity, gravity, floorOffset} = bottle.dataset;
      restoreFeedingPhysics(bottle, {elasticity: Number(elasticity), gravity: Number(gravity),
        floorOffset: Number(floorOffset)}, body.svg.viewBox.baseVal.height);
    }
    body.elasticity = bottle.babyzPhysics?.elasticity ?? bounce();
    // Leave the first-fill displays in place until a bottle is moved or restored.
    bottle.babyzCheckRest = (rect, behind) => {
      if (body.placed && !body.motion && body.scene.babyzNeedsFall?.(bottle, rect, behind)) fall(bottle, 0, 0, true);
    };
    if (away) {
      if (slot !== undefined) restoreSlot(bottle, slot);
      bottle.addEventListener("babyz-chest-sync", () => restoreSlot(bottle, Number(bottle.dataset.chestSlot)));
      bottle.addEventListener("babyz-chest-transfer", ({detail}) => {
        if (detail.slot !== null) store(bottle, detail.slot);
        else {
          travel(bottle, detail.scene);
          returnToRoom(bottle);
        }
        placed(bottle);
      });
      bottle.addEventListener("babyz-chest-take", ({detail}) => {
        if (pointer !== null || bottle.dataset.chestSlot === undefined) return;
        travel(bottle, detail.scene);
        // Keep the slot until a real drop so cancellation and saving mid-grab return this same bottle.
        bottle.removeAttribute("display");
        grab(bottle, detail.pointer, false);
        detail.taken = true;
      });
    }
    bottle.addEventListener("babyz-utensil-grip", () => {
      if (toy === bottle && pointer !== null) {
        const id = pointer;
        release();
        if (hit.hasPointerCapture?.(id)) hit.releasePointerCapture(id);
      }
      body.motion?.stop();
      endTurn(bottle);
    });
    bottle.addEventListener("babyz-chair-fall", ({detail}) => {
      body.motion?.stop();
      fall(bottle, detail.dx ?? 0, detail.dy ?? 0);
    });
    bottle.addEventListener("babyz-chair-tap", () => dropSound(bottle));
    bottle.addEventListener("babyz-clean-up-toy", () => {
      body.motion?.stop();
      putAway(bottle);
    });
    let rabbitCarries = false;
    bottle.addEventListener("babyz-rabbit-ball-carry", ({detail}) => {
      if ((toy === bottle && pointer !== null) || bottle.dataset.babyHolder ||
          bottle.dataset.chairSlot !== undefined || bottle.dataset.cribX !== undefined ||
          bottle.dataset.tubSlot !== undefined || bottle.dataset.chestSlot !== undefined) {
        rabbitCarries = false;
        return;
      }
      if (detail?.holding && Number.isFinite(detail.x) && Number.isFinite(detail.y)) {
        body.motion?.stop();
        endTurn(bottle);
        delete bottle.dataset.fall;
        rabbitCarries = true;
        const [left, top, right, bottom] = variantOf(bottle).rect;
        bottle.setAttribute("transform", `translate(${Math.round(detail.x - (left + right) / 2)} ${Math.round(detail.y - (top + bottom) / 2)})`);
      } else if (rabbitCarries) {
        rabbitCarries = false;
        fall(bottle, 0, 0);
      }
    });
    bottle.addEventListener("babyz-ball-impulse", ({detail}) => {
      const wasCarried = rabbitCarries;
      rabbitCarries = false;
      if ((toy === bottle && pointer !== null) || bottle.dataset.babyHolder) return;
      const vx = Number(detail?.vx) || 0, vy = Number(detail?.vy) || 0;
      if (wasCarried && !vx && !vy) fall(bottle, 0, 0);
      else pushed(bottle, vx, vy);
    });
    hit.addEventListener("pointerdown", event => {
      const {scene} = body;
      if (pointer !== null || scene.dataset.heldToy || scene.querySelector('[data-held="true"]') ||
          !event.isPrimary || event.button !== 0) return;
      if (bottle.dataset.babyHolder) {
        doc.dispatchEvent(new CustomEvent("babyz-utensil-tug", {detail: {
          toy: bottle, hit, event, point: press => hand(press, bottle),
          take(press) {
            grab(bottle, press, false);
            return true;
          },
        }}));
        return;
      }
      grab(bottle, event, false);
    });
    hit.addEventListener("pointermove", move);
    hit.addEventListener("pointerup", event => {
      move(event);
      release(event, false);
    });
    for (const type of ["pointercancel", "lostpointercapture"]) hit.addEventListener(type, event => release(event, true));
  }
  // The car adds to the velocity before SetUsed tests for speed 30. A bottle on the tray, in the tub or in the crib plays
  // its drop sound at any speed, but only one in the room runs its own physics (0x643068, 0x641190).
  function pushed(bottle, dx, dy) {
    if (bottle.dataset.chairSlot !== undefined || bottle.dataset.cribX !== undefined ||
        bottle.dataset.tubSlot !== undefined) return dropSound(bottle);
    const motion = bodies.get(bottle).motion;
    if (motion?.addVelocity) {
      if (motion.addVelocity(dx, dy) >= 30) dropSound(bottle);
      return;
    }
    if (!dx && !dy) return;
    motion?.stop();
    if (Math.hypot(dx, dy) >= 30) dropSound(bottle);
    fall(bottle, dx, dy);
  }
  const prepared = [first, ...doc.querySelectorAll("[data-nursery-bottle]")];
  for (const bottle of prepared) {
    bottle.dataset.bottleKind ??= "milk-bottle";
    bind(bottle);
  }
  // Ask each room for its current bottles so that newly taken copies count and put-away ones leave the list.
  for (const scene of hasAway ? rooms : new Set(prepared.map(bottle => bodies.get(bottle).scene))) {
    function overlapping([l, t, r, b]) {
      return Array.from(scene.querySelectorAll("[data-nipple-ball]")).filter(bottle => {
        if (bottle.getAttribute("display") === "none" || bottle.closest("svg").getAttribute("display") === "none") {
          return false;
        }
        const [x, y] = translation(bottle);
        const [left, top, right, bottom] = bottle.dataset.drawRect.split(",").map(Number);
        return l < x + right && t < y + bottom && r > x + left && b > y + top;
      });
    }
    scene.addEventListener("babyz-toy-bump", ({detail: {rect, hits}}) => {
      // BumpLove tests only size < 100. Even the largest bottle is 65 (Milk Bottle RVA 0x1177).
      for (const toy of overlapping(rect)) {
        const free = !toy.dataset.held && toy.closest("svg").getAttribute("opacity") !== "0";
        hits.push({toy, size: 65, free, push: (dx, dy) => pushed(toy, dx, dy)});
      }
    });
    scene.addEventListener("babyz-toy-pour", ({detail: {rect, under}}) => {
      // GetHostList(0) stays in the room. Unlike the car's flag 8 it never visits the chair's tray.
      for (const toy of overlapping(rect)) {
        if (toy.dataset.chairSlot === undefined && toy.dataset.cribX === undefined && toy.dataset.tubSlot === undefined &&
            toy.closest("svg").getAttribute("opacity") !== "0") under.push(toy);
      }
    });
  }
  let number = 0;
  function restoreMotion(bottle, entry) {
    const body = bodies.get(bottle);
    const values = restoreFeedingPhysics(bottle, entry, body.svg.viewBox.baseVal.height);
    body.elasticity = values.elasticity ?? body.elasticity;
  }
  function makeCopy(source, kind = "milk-bottle") {
    const variant = variants.get(kind);
    const copy = variant.model.cloneNode(true);
    copy.id = `${kind}-${source}-${++number}`;
    copy.dataset.bottleKind = kind;
    // Each bottle needs its own layer when the baby draws just one in its hand.
    const view = kitchenView.cloneNode(false);
    view.removeAttribute("opacity");
    view.append(copy);
    kitchen.append(view);
    bind(copy);
    return copy;
  }
  doc.addEventListener("babyz-closet-take", event => {
    if (variants.has(event.detail.toy) && pointer === null) {
      const copy = makeCopy("closet", event.detail.toy);
      if (event.detail.scene && event.detail.scene !== kitchen) travel(copy, event.detail.scene);
      grab(copy, event.detail.pointer, true);
      event.detail.taken = true;
    }
  });
  kitchen.addEventListener("babyz-fridge-bottle-take", event => {
    const kind = event.detail.kind ?? "milk-bottle";
    if (pointer !== null || !variants.has(kind)) return;
    const copy = makeCopy("fridge", kind);
    restoreMotion(copy, event.detail.physics);
    grab(copy, event.detail.pointer, true, event.detail.slot);
    event.preventDefault();
  });
  // The refrigerator restores its contents after this module binds. Reuse the first-fill bottle for the
  // first room entry of milk-bottle. If every bottle was put away, keep only the models for future takes.
  kitchen.addEventListener("babyz-bottles-restore", ({detail}) => {
    const {width, height} = kitchenView.viewBox.baseVal;
    let usedFirst = false;
    for (const entry of detail) {
      const kind = entry?.kind ?? "milk-bottle";
      const variant = variants.get(kind);
      if (!variant) continue;
      const {rect, away} = variant;
      const {tray, at, area, chest: slot} = entry ?? {};
      const stored = away && Number.isInteger(slot) && slot >= 0;
      const onTray = kitchen.dataset.chairTray && Number.isInteger(tray) &&
        tray >= 0 && tray < (kitchen.dataset.secondChairTray ? 6 : 3) &&
        !kitchen.querySelector(`[data-chair-slot="${tray}"]`);
      if (!stored && !onTray && !(Array.isArray(at) && at.length === 2 && at.every(Number.isSafeInteger) &&
          at[0] + rect[0] >= 0 && at[0] + rect[2] <= width && at[1] + rect[1] >= 0 && at[1] + rect[3] <= height)) continue;
      const bottle = kind === "milk-bottle" && !usedFirst ? (usedFirst = true, first) : makeCopy("kept", kind);
      restoreMotion(bottle, entry);
      if (stored) restoreSlot(bottle, slot);
      else if (onTray) {
        bottle.dataset.chairSlot = String(tray);
        kitchen.dispatchEvent(new CustomEvent("babyz-chair-position", {detail: {toy: bottle, rect}}));
      } else {
        travel(bottle, rooms.find(room => room.dataset.room === area));
        restorePlace(bottle, at, entry.crib, entry.tub);
        bodies.get(bottle).placed = true;
      }
    }
    if (!usedFirst) first.remove();
  });
  function suckled(hidden) {
    const shown = hidden ? "suckled" : "whole";
    for (const pose of toy.querySelectorAll("[data-bottle-pose]")) {
      if (!frame && pose.dataset.bottlePose === shown) pose.removeAttribute("display");
      else pose.setAttribute("display", "none");
    }
  }
  function turn(detail) {
    if (pointer === null) return;
    const {drawing} = variantOf(toy);
    if (!drawing) return;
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
    toy.dataset.drawRect = frame.rect.join(",");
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
    place(holdTranslation(mouth, frame?.nipple ?? variantOf(toy).nippleBall));
  });
  doc.addEventListener("babyz-suckle-end", () => {
    if (!inMouth) return;
    mouth = null;
    inMouth = false;
    if (frame) turn(frame.aim);
    else {
      place(holdTranslation(lastHand, variantOf(toy).holdBall));
      suckled(false);
    }
  });
}

if (typeof document !== "undefined") bindMilkBottle(document);
