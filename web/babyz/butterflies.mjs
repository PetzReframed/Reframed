// The butterflies that come to the Attic's window: DownloadArea::RunUpdate of Babyz.exe sends for them, and
// Sprite_BFly_X1 of Flowers.toy is their class (babyz/toys.md#the-flowers-and-the-butterflies). The room's butterfly
// layer holds, hidden, a model of each of the two kinds with its flying frames, and names the window's rectangle and
// the points on its sill (tools/babyz/butterflies.py). The pages never open the window, so every rule below is the
// one for a window that stays shut. The random walk, the wrapped angle and the smooth offset are the bubbles'
// (web/babyz/bubbles.mjs). The copy of that module imported here also listens for Bubble Machines, and a page that
// writes its own copy into itself has each machine blown by one of the two (bindBubbleMachines). Addresses below
// 0x10000000 are Babyz.exe's VAs, and the others the module's.
import {smoothPolarOffset, wander, wrapAngle} from "./bubbles.mjs";

// DownloadArea::RunUpdate (VA 0x689cb3) looks on every 14th update of the game once the update its last look chose
// has passed (0x689ce3-0x689d04). DownloadArea::RealInitArea chooses the update 840 later (VA 0x688fa0, 0x68930a). It
// runs once, as the game loads the room's module when it starts (DownloadArea::DoInitDownload, VA 0x689405-0x689419),
// and not when the player enters the room. The page's start stands for the game's.
const EVERY = 14, LOADED = 840;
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

// The butterflies of one room. `room` names the room's width, the window's rectangle and the points on its sill, and
// gives its draws, whether the house page hides it and the view of a new butterfly of a kind. Each update of the page,
// one every 30 milliseconds as on the pages' other toys, stands for one of the game's.
export function flyButterflies(room, clock = globalThis) {
  const {draw, sill} = room, [windowLeft, windowTop, windowRight, windowBottom] = room.window;
  const butterflies = [];
  let tick = 0, next = LOADED;

  // Sprite_BFly_X1's constructor draws the kind and the updates the butterfly waits, 210 to 419
  // (0x1000120e-0x10001254). InitToyResources loads the kind's filmstrip and asks for FlyA or FlyB
  // (0x10001464-0x100014a6). InitToyExtraCode takes a window of the room and one of its points (ChooseWindow,
  // 0x10002960), and puts the butterfly's draw point on the window's left or right edge at a height inside it
  // (0x100017ce-0x100018aa). That moves a draw rectangle of no size, as XSprite's constructor leaves it
  // (VA 0x4f3640), because no frame has been shown yet. The page leaves out two draws whose results change nothing
  // on it: the updates the butterfly lives, 1680 to 2519, and the window, of which the Attic has one.
  function make() {
    const variety = draw(2), wait = 210 + draw(210), view = room.butterfly(variety);
    const queue = [...view.groups[draw(2)]], point = draw(sill.length);
    const x = draw(2) ? windowRight : windowLeft, y = windowTop + draw(windowBottom - windowTop + 1);
    return {view, rect: [x, y, x, y], frame: null, queue, rest: [0, 0], speed: 0, angle: 0, pull: 0, wait, point};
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

  // Sprite_BFly_X1::RunUpdate (0x100019b0) for a butterfly at a shut window. It never rests on the sill, which only an
  // open window allows (0x100022d1-0x10002314), so it never takes off or comes in. The end of its life, which also
  // comes one time in ten near its point (0x10002475-0x10002496), sends off only a resting butterfly
  // (0x10001c7e-0x10001cfd), so it stays at the window
  // (babyz/bugs/original/a-butterfly-at-a-shut-window-never-leaves.md). The page draws neither.
  function update(fly) {
    // The window keeps the butterfly's draw rectangle inside its own (0x10001a16-0x10001ae7).
    const [left, top, right, bottom] = fly.rect, [x, y] = drawPoint(fly.rect);
    setDrawPoint(fly, [x + Math.max(windowLeft - left, 0) + Math.min(windowRight - right, 0),
                       y + Math.max(windowTop - top, 0) + Math.min(windowBottom - bottom, 0)]);
    // The wind takes a step of 0.1 each way (0x10001b1c-0x10001c6a).
    if (butterflyWind.tick !== tick) {
      const speed = wander(butterflyWind.speed, 0.1, draw), angle = wander(butterflyWind.angle, 0.1, draw);
      butterflyWind.speed = Math.max(Math.min(speed, FASTEST), SLOWEST);
      butterflyWind.angle = wrapAngle(angle);
      butterflyWind.tick = tick;
    }
    if (fly.wait > 0) {
      // While it waits it flutters, and is pulled ever harder toward its point (0x1000224c-0x10002475).
      fly.wait--;
      flutter(fly);
      if (fly.pull < STRONGEST) fly.pull += PULL;
      const [px, py] = sill[fly.point], [fx, fy] = drawPoint(fly.rect);
      move(fly, fly.pull, Math.atan2(py - fy, px - fx));
    } else {
      // Its wait spent, it keeps still for this update, waits 70 to 139 updates again and loses its pull
      // (0x100024a2-0x100024ef).
      fly.wait = 70 + draw(70);
      fly.pull = 0;
    }
    // Whenever it has no frame to come it asks for FlyA or FlyB (0x100025ff-0x1000268f).
    if (!fly.queue.length) fly.queue = [...fly.view.groups[draw(2)]];
    show(fly, fly.queue.shift());
  }

  // Each look chooses the next, 30 to 200 times 14 updates later (rand2, VA 0x4f9165). Then, five times in a hundred,
  // the room sends for a butterfly while fewer than 2 or 3 are in it, a number it draws each time
  // (0x689dd5-0x689f05). XDownload::DLLNew loads Flowers.toy for it (0x68a04c), and InitToy starts it in the room
  // (0x68a07d). A room that sends for one is outdoors or has a window, as the Attic has.
  function look() {
    if (tick % EVERY || next >= tick) return;
    next = tick + (30 + draw(171)) * EVERY;
    if (room.width <= NARROW || draw(100) >= 5 || butterflies.length >= 2 + draw(2)) return;
    butterflies.push(make());
  }

  function step() {
    clock.setTimeout(step, 30);
    tick++;
    // A room that the house page hides keeps its butterflies as they are and makes no look, as the original runs only
    // the room the player is in (Oberon::Run, VA 0x5f3287). The count of updates goes on, as the game's does, so a look
    // that came due meanwhile comes at the first 14th update after the player comes back.
    if (room.hidden()) return;
    for (const fly of butterflies) update(fly);
    look();
  }
  clock.setTimeout(step, 30);
  return butterflies;
}

// A butterfly of the page: a copy of its kind's model in the room's butterfly layer, shown from its first update,
// whose frames are its FlyA and FlyB pictures, each at its frame's rectangle.
function layerButterfly(layer, variety) {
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
  return {
    width: layer.ownerSVGElement.viewBox.baseVal.width,
    window: numbers(layer.getAttribute("data-window")),
    sill: layer.getAttribute("data-sill").split(" ").map(numbers),
    hidden: () => Boolean(layer.closest("[hidden]")),
    butterfly: variety => layerButterfly(layer, variety),
    draw: range => (Math.floor((clock.Math ?? Math).random() * 32768) >> 2) % range,
  };
}

export function bindButterflies(doc, clock = globalThis) {
  for (const layer of doc.querySelectorAll("[data-butterfly-layer]")) flyButterflies(layerRoom(layer, clock), clock);
}

if (typeof document !== "undefined") bindButterflies(document);
