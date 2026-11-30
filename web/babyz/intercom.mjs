export function landingRollVelocity(x, y, history, impactSpeed) {
  const [oldX, oldY] = history.find(([px, py]) => Math.round(Math.hypot(x - px, y - py)) > 25) ?? history[4];
  const angle = Math.atan2(y - oldY, x - oldX);
  const speed = Math.max(2, impactSpeed * (0.05 + Math.abs(0.7 * Math.cos(angle))));
  return [speed * Math.cos(angle), speed * Math.sin(angle)];
}

export function bindNurseryToy(toy, clock = globalThis) {
  if (!toy) return;
  const svg = toy.ownerSVGElement;
  const scene = toy.closest(".scene");
  const kind = toy.dataset?.toyKind ?? toy.id;
  const ball = kind === "star-ball";
  const frames = group => Array.from(toy.querySelectorAll('[data-toy-frame="' + group + '"]'));
  const [rest] = frames(ball ? "RestingA" : "OnResting"), [grabbed] = frames(ball ? "GrabbedA" : "OnGrabbed");
  const dropped = frames(ball ? "DroppedA" : "OnDropped");
  const surface = scene.querySelector("[data-room-floors]")?.dataset;
  const horizons = surface?.roomFloors?.split(",").map(Number);
  const materials = surface?.roomMaterials?.split(",");
  const cell = Number(surface?.floorCell);
  // Each room keeps its own toys, the Nursery's when the toy names no other room (babyz/toys.md#saved-effects).
  const room = toy.dataset?.room ?? "Nursery";
  const storageKey = "babyz:" + room + ":toy:" + toy.id + (toy.dataset?.placement ? ":" + toy.dataset.placement : "");
  const bounds = new WeakMap();
  function frameBounds(frame) {
    if (!bounds.has(frame)) {
      const left = Number(frame.getAttribute("x")), top = Number(frame.getAttribute("y"));
      bounds.set(frame, {left, top, right: left + Number(frame.getAttribute("width")),
                         bottom: top + Number(frame.getAttribute("height"))});
    }
    return bounds.get(frame);
  }
  const {left, top, right, bottom} = frameBounds(rest);
  const {width, height} = svg.viewBox.baseVal;
  let saved;
  try {
    saved = JSON.parse(clock.localStorage?.getItem(storageKey) ?? "null");
  } catch {
    // A malformed record or blocked local storage leaves the prepared room usable.
  }
  const rect = saved?.rect;
  const validRect = Array.isArray(rect) && rect.length === 4 && rect.every(Number.isSafeInteger) &&
    rect[2] - rect[0] === right - left && rect[3] - rect[1] === bottom - top &&
    rect[0] >= 0 && rect[1] >= 0 && rect[2] <= width && rect[3] <= height;
  const draw = range => (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % range;
  function toyPhysics() {
    const preparedFriction = Number(toy.dataset?.friction), preparedElasticity = Number(toy.dataset?.elasticity);
    if (Number.isInteger(preparedFriction) && Number.isInteger(preparedElasticity)) {
      return {friction: preparedFriction, elasticity: preparedElasticity};
    }
    if (!materials) return {friction: 0, elasticity: 0};
    const stored = validRect ? saved : {};
    if (ball) {
      if ([1, 2, 33, 99].includes(stored.friction) && Number.isInteger(stored.elasticity) &&
          stored.elasticity >= 90 && stored.elasticity <= 100) return stored;
      const elasticity = 90 + draw(11), roll = draw(100);
      const friction = roll < 2 ? 1 : roll < 4 ? 33 : roll === 4 ? 99 : 1 + draw(2);
      return {elasticity, friction};
    }
    const oldFriction = stored.friction ?? preparedFriction;
    const friction = Number.isInteger(oldFriction) && oldFriction >= 60 && oldFriction <= 64 ? oldFriction : 60 + draw(5);
    const elasticity = Number.isInteger(stored.elasticity) && stored.elasticity >= 50 && stored.elasticity <= 60
      ? stored.elasticity : 50 + draw(11);
    return {friction, elasticity};
  }
  const {friction, elasticity} = toyPhysics();
  const rebound = Math.max(0, elasticity) / 100;
  const gravity = 6.5 * Number(toy.dataset?.gravity ?? 50) / 50;
  const floorOffset = Number(toy.dataset?.floorOffset ?? 0);
  let current = rest, previousFrame = rest, pointer = null, previous = "", controls = [];
  const pending = new Map();
  function nextTick(kind, callback) {
    const id = clock.setTimeout(() => {
      pending.delete(kind);
      callback();
    }, 30);
    pending.set(kind, {id, callback});
  }
  let handId = null, handTick = -1, hand = null, previousHand = null;
  let lastFreePosition = null;
  let positionDirty = false;
  if (validRect) toy.setAttribute("transform", `translate(${rect[0] - left} ${rect[1] - top})`);
  function savePosition() {
    if (!positionDirty || !lastFreePosition) return;
    // Reload shows the resting artwork, which may extend beyond the last dropped frame.
    const x = Math.max(-left, Math.min(width - right, lastFreePosition[0]));
    const y = Math.max(-top, Math.min(height - bottom, lastFreePosition[1]));
    const record = {rect: [x + left, y + top, x + right, y + bottom]};
    if (materials) Object.assign(record, {friction, elasticity});
    try {
      clock.localStorage?.setItem(storageKey, JSON.stringify(record));
    } catch {
      // Storage quotas and file-origin restrictions do not affect the current visit.
    }
    positionDirty = false;
  }
  clock.addEventListener?.("pagehide", savePosition);
  function show(frame) {
    current.setAttribute("display", "none");
    frame.removeAttribute("display");
    current = frame;
  }
  function carry(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    // AlpoSprite's default GetHoldMagic is (128,90); Intercom overrides it with (300,300).
    return [Math.floor(local.x) - (ball ? 128 : 300), Math.floor(local.y) - (ball ? 90 : 300)];
  }
  function place([x, y]) {
    toy.setAttribute("transform", `translate(${x} ${y})`);
    if (pointer === null) {
      lastFreePosition = [x, y];
      positionDirty = true;
    }
  }
  function startToyMotion(origin, dx, dy) {
    if (!horizons?.length || !(cell > 0)) return;
    function horizon(x, {left, right}) {
      const column = value => Math.max(0, Math.min(horizons.length - 1, Math.floor(value / cell)));
      const floor = Math.max(...horizons.slice(column(x + left), column(x + right) + 1));
      return Math.min(height - 4, floor + floorOffset);
    }
    let [x, y] = origin;
    const scale = Math.min(1, 200 / Math.hypot(dx, dy));
    let vx = dx * scale;
    let vy = dy * scale;
    function startRoll(immediate) {
      let remainderX = 0, remainderY = 0;
      const drag = ((100 - friction) | 0) / 100;
      function roll() {
        const rect = frameBounds(current);
        const {left, top, right, bottom} = rect;
        if (lastFreePosition) [x, y] = lastFreePosition;
        const floorDistance = y + top - horizon(x, rect);
        if (floorDistance < 0 && vy < 0) vy = -vy;
        if (floorDistance > 0 && vy < 0) {
          let angle = Math.atan2(vy, vx);
          if (angle > -Math.PI + 0.15 && angle < -0.15) {
            const speed = Math.hypot(vx, vy);
            const turn = (Math.abs(vy) / 700 + 13 / (floorDistance + 10)) * Math.sin(-angle);
            angle += angle < -Math.PI / 2 ? -turn : turn;
            vx = Math.cos(angle) * speed;
            vy = Math.sin(angle) * speed;
          }
        }
        remainderX += vx - Math.trunc(vx);
        remainderY += vy - Math.trunc(vy);
        const carryX = Math.trunc(remainderX), carryY = Math.trunc(remainderY);
        remainderX -= carryX;
        remainderY -= carryY;
        const nextX = x + Math.trunc(vx) + carryX, nextY = y + Math.trunc(vy) + carryY;
        x = Math.max(-left, Math.min(width - right, nextX));
        y = Math.max(-top, Math.min(height - bottom, nextY));
        place([x, y]);
        if (Math.hypot(vx, vy) < 1) {
          savePosition();
          return;
        }
        vx *= drag;
        vy *= drag;
        nextTick("motion", roll);
      }
      if (immediate) roll();
      else nextTick("motion", roll);
    }
    let screenX = x, screenY = y, depth = 0, depthStep = 1;
    const initialRect = frameBounds(current);
    const {bottom} = initialRect;
    const roomCenterX = Math.trunc(width / 2);
    const initialFloor = horizon(x, initialRect);
    if (y + bottom >= initialFloor) {
      if (!materials) return;
      if (dy >= 0) {
        if (dx || dy) startRoll(false);
        return;
      }
      vx *= 0.4;
      if (Math.hypot(vx, vy) < 2) {
        startRoll(false);
        return;
      }
      depth = Math.trunc((y + bottom - initialFloor) / 2.7);
      depthStep = -1;
      const ratio = depth * 2.7 / 450;
      const frameCenterX = Math.trunc((initialRect.left + initialRect.right) / 2);
      x = Math.trunc((x + frameCenterX + roomCenterX * ratio) / (1 + ratio)) - frameCenterX;
      y -= Math.trunc(depth * 2.7);
    }
    let contactSound = false;
    function screenCenter(x, y, rect) {
      return [Math.trunc(x + (rect.left + rect.right) / 2), Math.trunc(y + (rect.top + rect.bottom) / 2)];
    }
    const history = Array(5).fill(screenCenter(screenX, screenY, initialRect));
    function playContact() {
      toy.dispatchEvent(new Event("babyz-" + kind + "-contact", {bubbles: true}));
    }
    function step() {
      if (contactSound) playContact();
      const rect = frameBounds(current);
      const {left, top, right, bottom} = rect;
      // A filmstrip change can clip the displayed rectangle between physics ticks.
      if (lastFreePosition) [screenX, screenY] = lastFreePosition;
      const frameCenterX = Math.trunc((left + right) / 2);
      const floor = horizon(screenX, rect);
      depth += depthStep;
      if (depth < 0) {
        depth = 0;
        depthStep = 1;
      }
      contactSound = materials && y + bottom >= floor && vy >= 0;
      if (contactSound && vy < 15) {
        x = screenX;
        y = screenY;
        const [cx, cy] = screenCenter(x, y, rect);
        [vx, vy] = landingRollVelocity(cx, cy, history, Math.hypot(vx, vy));
        playContact();
        startRoll(true);
        return;
      }
      if (contactSound) {
        const [cx, cy] = screenCenter(screenX, screenY, rect);
        const row = materials[Math.min(materials.length - 1, Math.max(0, Math.floor(cy / cell)))];
        const material = row[Math.min(row.length - 1, Math.max(0, Math.floor(cx / cell)))];
        const surfaceFactor = ["1", "2", "5"].includes(material) ? 0.5 : 1;
        vy = (-vy * 0.97 + gravity) * rebound * surfaceFactor;
      } else {
        vy = vy * 0.97 + gravity;
      }
      if ((x + right > width + 100 && vx > 0) || (x + left < -100 && vx < 0)) vx = -vx;
      const nextX = x + Math.trunc(vx), nextY = y + Math.trunc(vy);
      x = nextX;
      y = nextY + bottom >= floor ? floor + 1 - bottom : nextY;
      const shiftX = Math.trunc(depth * (x + frameCenterX - roomCenterX) / 450);
      const projectedX = x + Math.trunc(shiftX * 2.7), projectedY = y + Math.trunc(depth * 2.7);
      screenX = Math.max(-left, Math.min(width - right, projectedX));
      screenY = Math.max(-top, Math.min(height - bottom, projectedY));
      place([screenX, screenY]);
      if (contactSound) {
        history.pop();
        history.unshift(screenCenter(screenX, screenY, rect));
      }
      // ClipToPlaypen confines the drawn rectangle without cancelling the airborne update.
      if (materials || nextY + bottom < floor) {
        nextTick("motion", step);
      } else {
        savePosition();
        if (contactSound) nextTick("motion", playContact);
      }
    }
    nextTick("motion", step);
  }
  function sampleHand(event, origin) {
    // PrepareDrawFrame shifts the room's cursor history before polling its next position.
    // Keep the last event before this tick, including movement before a mouse grab.
    const tick = Math.floor(event.timeStamp / 30);
    if (handId !== event.pointerId) previousHand = origin;
    else if (tick !== handTick) previousHand = hand;
    handId = event.pointerId;
    handTick = tick;
    hand = origin;
    return previousHand;
  }
  toy.ownerDocument.addEventListener("pointermove", event => {
    if (pointer !== null || !event.isPrimary || event.pointerType !== "mouse") return;
    const origin = carry(event);
    if (origin) sampleHand(event, origin);
  }, {capture: true, passive: true});
  function move(event) {
    if (event.pointerId !== pointer) return;
    const origin = carry(event);
    if (origin) {
      sampleHand(event, origin);
      place(origin);
    }
  }
  function pick(id) {
    if (pointer !== null || scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return false;
    for (const {id} of pending.values()) clock.clearTimeout(id);
    previousFrame = current;
    previous = toy.getAttribute("transform");
    controls = Array.from(scene.querySelectorAll("#spin-mobile:enabled, button[data-picture-frame]:enabled, #choose-picture:enabled, input[data-nursery-window]:enabled"));
    for (const control of controls) control.disabled = true;
    pointer = id;
    scene.dataset.heldToy = toy.id;
    toy.setAttribute("aria-pressed", "true");
    show(grabbed);
    toy.dispatchEvent(new Event("babyz-" + kind + "-pickup", {bubbles: true}));
    return true;
  }
  function release(id, cancel, slow = false) {
    if (pointer !== id) return;
    pointer = null;
    delete scene.dataset.heldToy;
    for (const control of controls) control.disabled = false;
    controls = [];
    toy.setAttribute("aria-pressed", "false");
    if (cancel) {
      toy.setAttribute("transform", previous);
      show(previousFrame);
      for (const [kind, {callback}] of pending) nextTick(kind, callback);
      return;
    }
    pending.clear();
    if (slow) toy.dispatchEvent(new Event("babyz-" + kind + "-drop", {bubbles: true}));
    function advance(index) {
      show(dropped[index] ?? rest);
      if (lastFreePosition) {
        const [x, y] = lastFreePosition;
        const {left, top, right, bottom} = frameBounds(current);
        const clippedX = Math.max(-left, Math.min(width - right, x));
        const clippedY = Math.max(-top, Math.min(height - bottom, y));
        if (x !== clippedX || y !== clippedY) place([clippedX, clippedY]);
      }
      if (index < dropped.length) nextTick("filmstrip", () => advance(index + 1));
      else if (!pending.has("motion")) savePosition();
    }
    advance(0);
  }
  toy.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || !pick(event.pointerId)) return;
    toy.setPointerCapture(event.pointerId);
    if (event.pointerType !== "mouse") handId = null;
    move(event);
  });
  toy.addEventListener("pointermove", move);
  toy.addEventListener("pointerup", event => {
    if (pointer !== event.pointerId) return;
    const origin = carry(event);
    let placed;
    if (origin) {
      // Keep the resting toy reachable when the captured pointer leaves the page.
      const {width, height} = svg.viewBox.baseVal;
      const box = key => Number(rest.getAttribute(key));
      placed = [Math.max(-box("x"), Math.min(width - box("x") - box("width"), origin[0])),
                Math.max(-box("y"), Math.min(height - box("y") - box("height"), origin[1]))];
      place(placed);
      lastFreePosition = placed;
      positionDirty = true;
    }
    // RunClicks takes the displacement of the two hand samples before clipping the sprite.
    const prior = origin && sampleHand(event, origin);
    const slow = prior && Math.hypot(origin[0] - prior[0], origin[1] - prior[1]) < 30;
    release(event.pointerId, false, slow);
    if (placed) savePosition();
    if (prior) startToyMotion(lastFreePosition, origin[0] - prior[0], origin[1] - prior[1]);
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    toy.addEventListener(type, event => release(event.pointerId, true));
  }
  toy.addEventListener("keydown", event => {
    if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    if (pointer === "keyboard") {
      if (toy.transform?.baseVal?.numberOfItems) {
        const {e, f} = toy.transform.baseVal.getItem(0).matrix;
        lastFreePosition = [e, f];
      }
      release("keyboard", false, true);
      if (lastFreePosition) startToyMotion(lastFreePosition, 0, 0);
    } else pick("keyboard");
  });
  toy.addEventListener("blur", () => release("keyboard", true));
}

export function bindMovableToys(doc, clock = globalThis) {
  // The house page holds this module once in each room that has movable toys, so each copy binds only the toys no
  // copy has bound yet.
  for (const toy of doc.querySelectorAll(".movable-toy [role=button]:not([data-bound])")) {
    toy.dataset.bound = "";
    bindNurseryToy(toy, clock);
  }
}

if (typeof document !== "undefined") bindMovableToys(document);
