// Butterflies at windows and in the Back Yard. DownloadArea::RunUpdate of Babyz.exe sends for them, and
// Sprite_BFly_X1 of Flowers.toy is their class (babyz/toys.md#the-flowers-and-the-butterflies). The room's butterfly
// layer holds a model of each kind with its flying and resting frames. Indoor rooms also name the window's rectangle
// and the points on its sill (tools/babyz/butterflies.py). The random walk, wrapped angle and smooth offset are the bubbles'
// (web/babyz/bubbles.mjs). The copy of that module imported here also listens for Bubble Machines, and a page that
// writes its own copy into itself has each machine blown by one of the two (bindBubbleMachines). Addresses below
// 0x10000000 are Babyz.exe's VAs, and the others the module's.
import {smoothPolarOffset, wander, wrapAngle} from "./bubbles.mjs";

// DownloadArea::RunUpdate (VA 0x689cb3) looks on every 14th update of the game once the update its last look chose
// has passed (0x689ce3-0x689d04). DownloadArea::RealInitArea chooses the update 840 later (VA 0x688fa0, 0x68930a). It
// runs once, as the game loads the room's module when it starts (DownloadArea::DoInitDownload, VA 0x689405-0x689419),
// and not when the player enters the room. The page's start stands for the game's.
const EVERY = 14, LOADED = 840;
// The shell requests one frame every 30 ms. The 14-frame gate above controls only the next visit
// (babyz/autonomous-play.md#update-timing).
const UPDATE = 30;
// An indoor room whose shell is no wider than 950 pixels sends for no butterfly (0x689dab). The pages take the room's
// width for the shell's.
const NARROW = 950;
// A butterfly's own speed and the wind's stay between 0.5 and 3 (0x10005b18, 0x10005b20), and the pull toward its
// point on the sill grows by 0.1 in each update while it is below 4 (0x10005b30, 0x10005b00).
const SLOWEST = 0.5, FASTEST = 3, PULL = 0.1, STRONGEST = 4;
// The wind that all butterflies share, which the first butterfly to update in each update of the game turns. It
// starts still, as the module's statics do (0x1000b738-0x1000b748).
export const butterflyWind = {speed: 0, angle: 0, tick: 0};

// XSprite::GetDrawPoint halves the sums of the draw rectangle's edges toward zero (VA 0x42c6e0), and
// AlpoSprite::SetDrawPoint moves the rectangle so that its draw point is the one given (VA 0x641f9e).
const drawPoint = ([left, top, right, bottom]) => [Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2)];

function setDrawPoint(fly, [x, y]) {
  const [px, py] = drawPoint(fly.rect);
  fly.rect = [fly.rect[0] + x - px, fly.rect[1] + y - py, fly.rect[2] + x - px, fly.rect[3] + y - py];
}

// AlpoSprite::SmoothPolarOffset (VA 0x648fd4) moves the draw point and keeps the parts of a pixel in the sprite's
// remainders.
function move(fly, speed, angle) {
  const point = {at: drawPoint(fly.rect), rest: fly.rest};
  smoothPolarOffset(point, speed, angle);
  setDrawPoint(fly, point.at);
}

// Filmstrip::Update (VA 0x4ab497) shows the next frame. The first frame a filmstrip shows puts its middle on the
// draw point, each halved toward zero, and each later one keeps the place of the one before it
// (Filmstrip::MoveFrameRect, VA 0x4ab9be).
function show(fly, frame) {
  const [left, top, right, bottom] = frame.rect, middle = drawPoint(frame.rect);
  const [x, y] = fly.frame ? [fly.rect[0] - fly.frame.rect[0], fly.rect[1] - fly.frame.rect[1]]
    : drawPoint(fly.rect).map((point, axis) => point - middle[axis]);
  fly.rect = [left + x, top + y, right + x, bottom + y];
  fly.frame = frame;
  fly.view.draw(frame, [x, y]);
}

// The butterflies of one room. Outdoors they fly beside the toys from the start. Indoors they first visit the sill.
function butterfliesInRoom(room) {
  const {draw, windows, width, height} = room, outdoors = !windows.length;
  // ChooseWindow (0x10002960) picks a record before a point on its sill, including on a return from inside.
  const chooseWindow = () => windows[windows.length === 1 ? 0 : draw(windows.length)];
  const visible = ([left, top, right, bottom]) => left < width && top < height && right > 0 && bottom > 0;
  const butterflies = [];
  let tick, next = LOADED;

  room.scene?.addEventListener("babyz-lesson-visitors", ({detail}) => {
    if (room.hidden()) return;
    // The visit starts one update before the first frame. A frame behind the glass counts too.
    for (const fly of butterflies) {
      if (fly.frame && fly.rect && visible(fly.rect)) detail.sprites.push(fly);
    }
  });

  room.scene?.addEventListener("babyz-call-butterfly", ({detail}) => {
    if (!outdoors || room.hidden() || room.disabled?.() || butterflies.length >= 5) return;
    const fly = make();
    const target = detail?.toy && room.perchFor?.(detail.toy);
    if (target) {
      fly.wait = 350 + draw(350);
      fly.perch = target;
    }
    butterflies.push(fly);
  });

  // Sprite_BFly_X1's constructor draws the kind, the life (1680 to 2519) and the wait (210 to 419)
  // (0x1000120e-0x10001254). InitToyResources loads the kind's filmstrip and asks for FlyA or FlyB
  // (0x10001464-0x100014a6). InitToyExtraCode takes a window of the room and one of its points (ChooseWindow,
  // 0x10002960), and puts the butterfly's draw point on the window's left or right edge at a height inside it
  // (0x100017ce-0x100018aa). That moves a draw rectangle of no size, as XSprite's constructor leaves it
  // (VA 0x4f3640), because no frame has been shown yet.
  function make() {
    const variety = draw(2), life = 1680 + draw(840), wait = 210 + draw(210), view = room.butterfly(variety);
    const queue = [...view.groups[draw(2)]];
    let x, y, pane = null, point = null;
    if (outdoors) {
      // Half the time it starts beside a vertical edge, otherwise beside a horizontal one. PickFrom2 gives the
      // far edge plus ten on 0 and -10 on 1 (0x10001818-0x100018aa). The other coordinate is drawn separately.
      if (draw(100) < 50) {
        x = draw(2) ? -10 : width + 10;
        y = draw(height);
      } else {
        x = draw(width);
        y = draw(2) ? -10 : height + 10;
      }
    } else {
      pane = chooseWindow();
      const [windowLeft, windowTop, windowRight, windowBottom] = pane.rect;
      point = draw(pane.sill.length);
      x = draw(2) ? windowRight : windowLeft;
      y = windowTop + draw(windowBottom - windowTop + 1);
    }
    return {view, rect: [x, y, x, y], frame: null, queue, rest: [0, 0], speed: 0, angle: 0, pull: 0, wait, life,
            type: 5, kind: 6, flies: 10, concept: 101, toyClass: room.toyClass, grabable: false,
            nonGrabbableFlyingSprite: true,
            pane, point, aim: null, perch: null, resting: null, inside: false, leaving: false};
  }

  // Sprite_BFly_X1::Flutter (0x100026e0): the butterfly's own speed and angle take a step of 0.2 each way, and it moves
  // by them and then by the wind's.
  function flutter(fly) {
    const speed = wander(fly.speed, 0.2, draw), angle = wander(fly.angle, 0.2, draw);
    fly.speed = Math.max(Math.min(speed, FASTEST), SLOWEST);
    fly.angle = wrapAngle(angle);
    move(fly, fly.speed, fly.angle);
    move(fly, butterflyWind.speed, butterflyWind.angle);
  }

  // TakeOff (0x10002860) cuts the resting group short and chooses another point if still at the window.
  function takeOff(fly) {
    fly.resting = null;
    fly.perch = null;
    fly.pull = 0;
    fly.wait = 70 + draw(70);
    fly.queue = [...fly.view.groups[draw(2)]];
    if (fly.point !== null) fly.point = draw(fly.pane.sill.length);
  }

  // A butterfly away from the window flutters freely between visits to stationary sprites (0x10001d70-0x10002037).
  function roam(fly) {
    if (fly.wait) {
      fly.wait--;
      flutter(fly);
      return;
    }
    const perches = room.perches();
    if (!perches.length) {
      fly.wait = 70 + draw(70);
      return;
    }
    fly.wait = 350 + draw(350);
    fly.perch = perches[draw(perches.length)];
  }

  function approach(fly, [px, py]) {
    const [x, y] = drawPoint(fly.rect);
    const same = fly.aim?.[0] === px && fly.aim[1] === py;
    fly.aim = [px, py];
    const window = fly.point !== null, shut = window && !fly.pane.open();
    if (fly.resting !== null) {
      // Every fifth update a nearby hand or baby can startle it (0x100020fc, 0x100029d0).
      if (!fly.wait || shut || !same || (!(tick % 5) && room.startled(x, y))) {
        takeOff(fly);
        return;
      }
      fly.wait--;
      if (window && draw(100) < 4) {
        // Coming inside gives it a fresh life and releases it from the window bounds (0x100021d4).
        fly.point = null;
        fly.inside = true;
        fly.life = 1680 + draw(840);
        takeOff(fly);
      }
      return;
    }
    if (!fly.wait) {
      fly.wait = 70 + draw(70);
      fly.perch = null;
      fly.pull = 0;
      return;
    }
    fly.wait--;
    const near = same && Math.hypot(px - x, py - y) <= 15;
    if (near && !shut) {
      // Keep the flight frames already queued. A landing on the sill places the frame's bottom there
      // (0x1000224c-0x100023e0). A landing on a toy keeps the current position.
      fly.wait = 140 + draw(140);
      fly.resting = draw(2);
      if (window) setDrawPoint(fly, [px, py - Math.trunc((fly.rect[3] - fly.rect[1]) / 2)]);
      fly.view.foreground();
      return;
    }
    flutter(fly);
    if (fly.pull < STRONGEST) fly.pull += PULL;
    const [fx, fy] = drawPoint(fly.rect);
    move(fly, fly.pull, Math.atan2(py - fy, px - fx));
    if (near && draw(100) < 10) fly.life = 0;
  }

  // Sprite_BFly_X1::RunUpdate (0x100019b0).
  function update(fly) {
    if (!outdoors && !fly.inside) {
      // The window keeps the butterfly's draw rectangle inside its own (0x10001a16-0x10001ae7).
      const [windowLeft, windowTop, windowRight, windowBottom] = fly.pane.rect;
      const [left, top, right, bottom] = fly.rect, [x, y] = drawPoint(fly.rect);
      setDrawPoint(fly, [x + Math.max(windowLeft - left, 0) + Math.min(windowRight - right, 0),
                         y + Math.max(windowTop - top, 0) + Math.min(windowBottom - bottom, 0)]);
    }
    // The wind takes a step of 0.1 each way (0x10001b1c-0x10001c6a).
    if (butterflyWind.tick !== tick) {
      const speed = wander(butterflyWind.speed, 0.1, draw), angle = wander(butterflyWind.angle, 0.1, draw);
      butterflyWind.speed = Math.max(Math.min(speed, FASTEST), SLOWEST);
      butterflyWind.angle = wrapAngle(angle);
      butterflyWind.tick = tick;
    }
    if (fly.leaving) {
      // Out of doors it leaves once clear of the screen. At a window either side also ends the flight
      // (0x1000250e-0x100025ff). A baby following this sprite sees its rectangle disappear.
      if (fly.perch) {
        fly.perch = null;
        if (fly.resting !== null) takeOff(fly);
      }
      if (!visible(fly.rect) || (!outdoors && (fly.rect[0] <= fly.pane.rect[0] || fly.rect[2] >= fly.pane.rect[2]))) {
        fly.view.remove();
        fly.rect = null;
        return false;
      }
      flutter(fly);
    } else {
      if (fly.life) fly.life--;
      // At the end of its life a butterfly sets off immediately outdoors. At a window it waits for a rest
      // (0x10001c7e-0x10001cfd).
      // At a shut window it can therefore stay forever (babyz/bugs/original/a-butterfly-at-a-shut-window-never-leaves.md).
      if (!fly.life) {
        if (!outdoors && fly.point === null) {
          fly.pane = chooseWindow();
          fly.point = draw(fly.pane.sill.length);
        }
        if (outdoors || fly.resting !== null) {
          fly.inside = false;
          fly.leaving = true;
          if (fly.resting !== null) takeOff(fly);
        }
      }
      // PushEventToAllChrz sees the current draw rectangle before this update moves it (0x10001cfd-0x10001d70).
      if (!(tick % 56) && visible(fly.rect)) room.event(19, fly);
      const target = fly.point === null ? fly.perch?.() : fly.pane.sill[fly.point];
      if (target) approach(fly, target);
      else if (fly.perch) takeOff(fly);
      else roam(fly);
    }
    // Once the queue empties, repeat the chosen resting group or draw a new flying group (0x100025ff-0x1000268f).
    if (!fly.queue.length) {
      const group = fly.resting === null ? fly.view.groups[draw(2)] : fly.view.resting[fly.resting];
      fly.queue = [...group];
    }
    show(fly, fly.queue.shift());
    return true;
  }

  // Each look chooses the next, 30 to 200 times 14 updates later (rand2, VA 0x4f9165). Then, five times in a hundred,
  // the room sends for a butterfly while fewer than 2 or 3 are in it, a number it draws each time
  // (0x689dd5-0x689f05). XDownload::DLLNew loads Flowers.toy for it (0x68a04c), and InitToy starts it in the room
  // (0x68a07d). A room that sends for one is outdoors or has a window.
  function look() {
    if (tick % EVERY || next >= tick) return;
    next = tick + (30 + draw(171)) * EVERY;
    if ((!outdoors && width <= NARROW) || draw(100) >= 5 || butterflies.length >= 2 + draw(2)) return;
    butterflies.push(make());
  }

  function step(frame) {
    // Only the current room runs its sprites (Oberon::Run, VA 0x5f3287). An overdue visit check falls
    // on the next multiple of 14 after the player comes back.
    if (room.disabled?.()) {
      while (butterflies.length) butterflies.pop().butterfly.remove();
      return;
    }
    if (room.hidden()) return;
    tick = frame;
    for (let index = 0; index < butterflies.length;) {
      if (update(butterflies[index])) index++;
      else butterflies.splice(index, 1);
    }
    look();
  }
  return {butterflies, step};
}

// All rooms read the same shell counter, including when travel leaves every butterfly behind.
function runButterflies(rooms, clock) {
  if (!rooms.length) return;
  let frame = 0, timer = null;
  function step() {
    timer = clock.setTimeout(step, UPDATE);
    frame++;
    for (const room of rooms) room.step(frame);
  }
  function start() {
    if (timer === null) timer = clock.setTimeout(step, UPDATE);
  }
  clock.addEventListener?.("pagehide", () => {
    clock.clearTimeout(timer);
    timer = null;
  });
  clock.addEventListener?.("pageshow", start);
  start();
}

export function flyButterflies(room, clock = globalThis) {
  const state = butterfliesInRoom(room);
  runButterflies([state], clock);
  return state.butterflies;
}

// A butterfly of the page: a copy of its kind's model in the room's butterfly layer, shown from its first update,
// first behind the glass, then above the props when it lands on the sill and takes off (0x10002320, 0x1000286c).
function layerButterfly(layer, foreground, variety) {
  const node = layer.querySelector(`[data-butterfly-variety="${variety}"]`).cloneNode(true);
  node.removeAttribute("data-butterfly-variety");
  node.setAttribute("data-butterfly", "");
  layer.append(node);
  const number = (image, key) => Number(image.getAttribute(key));
  const frames = group => Array.from(node.querySelectorAll(`[data-butterfly-frame="${group}"]`), image => {
    const left = number(image, "x"), top = number(image, "y");
    return {image, rect: [left, top, left + number(image, "width"), top + number(image, "height")]};
  });
  let shown = null;
  return {
    groups: [frames("FlyA"), frames("FlyB")],
    resting: [frames("RestingA"), frames("RestingB")],
    foreground() { foreground.append(node); },
    remove() { node.remove(); },
    draw(frame, [x, y]) {
      node.removeAttribute("display");
      shown?.image.setAttribute("display", "none");
      frame.image.removeAttribute("display");
      shown = frame;
      node.setAttribute("transform", `translate(${x} ${y})`);
    },
  };
}

// The room of a butterfly layer, whose drawing is as wide as the room.
function layerRoom(layer, clock) {
  const numbers = text => text.split(",").map(Number);
  const scene = layer.closest(".scene");
  const foreground = scene.querySelector("[data-butterfly-foreground]");
  const {width, height} = layer.ownerSVGElement.viewBox.baseVal;
  const frame = layer.getAttribute("data-window");
  const pane = (control, rect, sill) => ({rect, sill, open: () => control.checked});
  const windows = frame
    ? [pane(scene.querySelector("[data-nursery-window]"), numbers(frame), layer.getAttribute("data-sill").split(" ").map(numbers))]
    : JSON.parse(layer.getAttribute("data-windows") ?? "[]").map(([name, rect, sill]) =>
        pane(scene.querySelector(`[data-nursery-window="${name}"]`), rect, sill));
  // PetModule::DoDrawFrame sets the cursor sprite's draw point from the hand (0x61166a).
  // Moving the cursor changes its position directly, leaving GetSpeed at zero.
  let hand = null;
  function trackHand(event) {
    if (event.isPrimary === false) return;
    const box = scene.getBoundingClientRect(), scale = width / box.width;
    hand = [Math.round((event.clientX - box.left) * scale), Math.round((event.clientY - box.top) * scale)];
  }
  for (const type of ["pointermove", "pointerdown"]) scene.addEventListener(type, trackHand, {capture: true});
  for (const type of ["pointerleave", "pointercancel", "pointerup"]) scene.addEventListener(type, event => {
    // Capture also sees a pointer leaving one drawing for another in the same room.
    if (type === "pointerleave" && event.target !== scene) return;
    if (event.isPrimary !== false && (type !== "pointerup" || event.pointerType === "touch")) hand = null;
  }, {capture: true});

  // A butterfly aims halfway across and a quarter down the target (0x1000209e-0x100020ee).
  function perch(toy) {
    // A butterfly keeps its target while its room is hidden. The chest may have carried that toy elsewhere.
    const data = toy.dataset;
    if (!toy.isConnected || toy.closest(".scene") !== scene || toy.closest('[display="none"]') ||
        data.held || data.babyHolder || scene.dataset.heldToy === toy.id || data.moving !== undefined ||
        Number(data.fall) || data.toyKind === "toy-car" || data.blockStructure === "member" ||
        data.cribX !== undefined || data.chairSlot !== undefined || data.tubSlot !== undefined ||
        data.surpriseHost !== undefined || data.chestSlot !== undefined || data.shelfSlot !== undefined) return null;
    if (data.record !== undefined || data.recordPlayer !== undefined) {
      // A disc put back on the player or in its cabinet no longer has a drawing of its own.
      const view = toy.ownerSVGElement;
      if (view?.firstElementChild !== toy) return null;
      const [left, top, right, bottom] = view.babyzRecordRect();
      return [left + Math.trunc((right - left) / 2), top + Math.trunc((bottom - top) / 4)];
    }
    const box = scene.getBoundingClientRect(), scale = width / box.width, rect = toy.getBoundingClientRect();
    return [Math.round((rect.left - box.left) * scale) + Math.trunc(rect.width * scale / 2),
            Math.round((rect.top - box.top) * scale) + Math.trunc(rect.height * scale / 4)];
  }

  return {
    scene, width, height, windows, toyClass: Number(layer.getAttribute("data-toy-class")),
    event: (event, sprite) => layer.dispatchEvent(new CustomEvent("babyz-event-to-all", {
      bubbles: true, detail: {event, sprite}})),
    startled(x, y) {
      const near = ([px, py], radius) => Math.round(Math.hypot(px - x, py - y)) < radius;
      if (hand && near(hand, 50)) return true;
      const drawing = {};
      scene.dispatchEvent(new CustomEvent("babyz-draw-order", {detail: drawing}));
      for (const {rect} of drawing.babies?.values() ?? [drawing]) {
        if (rect && near(drawPoint(rect), 200)) return true;
      }
      return false;
    },
    perchFor: toy => (perch(toy) ? () => perch(toy) : null),
    perches() {
      // Flowers.toy takes the room's direct sprites at speed zero and explicitly includes
      // g_CursorSprite (0x10001dcc–0x10001e64). The Red Toy Car always reports speed 10.
      const choices = hand ? [() => hand] : [];
      for (const toy of scene.querySelectorAll(".movable-toy > [data-toy-kind], [data-record-layer] > :first-child")) {
        if (!perch(toy)) continue;
        const target = () => perch(toy);
        choices.push(target);
        // A toy of type 8 or 52 and flavor 12 gets two more entries (0x10001ea4-0x10001f82).
        if (toy.dataset.toyKind === "flowers") choices.push(target, target);
      }
      return choices;
    },

    hidden: () => Boolean(layer.closest("[hidden]")),
    disabled: () => scene.ownerDocument?.documentElement?.dataset?.babyzDisableButterflies === "true",
    butterfly: variety => layerButterfly(layer, foreground, variety),
    draw: range => (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % range,
  };
}

export function bindButterflies(doc, clock = globalThis) {
  const rooms = Array.from(doc.querySelectorAll("[data-butterfly-layer]"),
                           layer => butterfliesInRoom(layerRoom(layer, clock)));
  const storage = doc.getElementById?.("babyz-house") && doc.getElementById("babyz-storage");
  if (!storage) return runButterflies(rooms, clock);
  storage.updateButterflies = frame => {
    for (const room of rooms) room.step(frame);
  };
  clock.addEventListener?.("pagehide", ({persisted}) => {
    if (!persisted) delete storage.updateButterflies;
  });
}

if (typeof document !== "undefined") bindButterflies(document, document.babyzSimClock ?? globalThis);
