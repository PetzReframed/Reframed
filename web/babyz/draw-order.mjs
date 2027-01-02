// The order in which a room draws its toys and the baby (babyz/rooms.md#the-draw-order-on-the-pages). Oberon::Run
// sorts the room's sprites in every update and draws them from the first to the last (Host::FixZOrder, VA 0x5e6015).
// The page leaves the drawings where they are in the document, so that the hand keeps its hold and the focus its
// place, and gives each one a level, its z-index inside the scene. The room's pictures, its props and the closets have
// none and lie below.

// A sprite that the cursor grabs takes the offset 10,000 (AlpoSprite::SetGrabbing, VA 0x642b58). A clock or picture
// frame on the wall has -40,000 (Sprite_Cloc and Sprite_Pict::RunClicksDropped, VA 0x697b97, 0x6a31f4), and so have
// the Floor Piano and the two pillows while nothing holds them (babyz/toys.md#the-floor-piano,
// babyz/toys.md#the-white-and-blue-pillow). Sprite_Seed::RunAlways sets -10,000 while the plant is live
// and free (VA 0x6a8e87). Sprouting does not set the grab mark that would break an existing overlap.
const HELD = 10000, CASE_UI = 5000, LOW = -40000, ROOTED = -10000;
const FLAT = new Set(["floor-piano", "white-pillow", "blue-pillow"]);
const ON_WALL = /^(Hanging|Bird|Mounted)A$/;

// One sort of Host::FixZOrder over `sprites`, the list the last sort left, the first drawn first. A sprite has `rect`,
// its drawn rectangle, `key`, that rectangle's bottom with the sprite's offset and its height above the ground, and
// `now`, the mark of a sprite the cursor has just grabbed (byte 0x4404). Two neighbours trade places only when the
// later one's key is the smaller one, and the sort looks at them only while their rectangles do not overlap or one of
// them has the mark. So a toy let go over another one stays above it. A `full` sort looks at all of them, as the one
// on entering a room does (Area::RealGoToArea, VA 0x687a8a).
export function sortSprites(sprites, full = false) {
  const apart = ([left, top, right, bottom], [l, t, r, b]) => left >= r || l >= right || top >= b || t >= bottom;
  for (let pass = 0; pass < sprites.length; pass++) {
    let changed = false;
    for (let i = 1; i < sprites.length; i++) {
      const [before, after] = [sprites[i - 1], sprites[i]];
      if (after.key < before.key && (full || before.now || after.now || apart(before.rect, after.rect))) {
        [sprites[i - 1], sprites[i]] = [after, before];
        changed = true;
      }
    }
    if (!changed) break;
  }
  return sprites;
}

// The frame that a toy's filmstrip shows, or the rectangle of a bottle, which has no filmstrip.
const shownFrame = toy => toy.querySelector(":is([data-toy-frame], [data-food-frame]):not([display=none])") ??
  toy.querySelector(":scope > rect");
// A toy's drawn rectangle in its room.
function drawnRect(toy, frame) {
  if (toy.dataset.hitRect) return toy.dataset.hitRect.split(",").map(Number);
  const [x, y] = /^translate\((\S+) (\S+)\)$/.exec(toy.getAttribute("transform")).slice(1).map(Number);
  if (toy.dataset.drawRect) return toy.dataset.drawRect.split(",").map((side, i) => Number(side) + (i % 2 ? y : x));
  frame ??= shownFrame(toy);
  if (!frame) return null;
  const [left, top, width, height] = ["x", "y", "width", "height"].map(name => Number(frame.getAttribute(name)));
  return [x + left, y + top, x + left + width, y + top + height];
}

export function bindDrawOrder(doc, clock = globalThis) {
  const scenes = Array.from(doc.querySelectorAll(".scene"));
  const lastOrder = new WeakMap();
  // The room in view, the drawings of its sprites in the order drawn, and the offset of each in the last update.
  let scene = null, slideFront, order = [], offsets = new WeakMap(), previous = new Map();
  // A toy as the sort needs it. The cursor marks a toy as it grabs it, and a clock marks itself as it comes to hang.
  function toySprite(view, toy, rect) {
    const kind = toy.dataset.toyKind;
    const wall = kind === "cuckoo-clock" || toy.dataset.wallFrame !== undefined;
    const seed = /-seed$/.test(kind);
    const frame = wall || seed ? shownFrame(toy) : null;
    rect ??= drawnRect(toy, frame);
    if (!rect) return null;
    const held = scene.dataset.heldToy === toy.id || toy.dataset.held;
    const hangs = wall && ON_WALL.test(frame?.dataset.toyFrame);
    const rooted = seed && /^(Used|Bloom|Planted)[ABC][A-F]$/.test(frame?.dataset.toyFrame);
    // Food Blob repeats the depth and overlap mark on every countdown frame (0x6265f6–0x626603).
    const splat = toy.dataset.foodSplat !== undefined;
    const offset = splat ? 20000 : held ? HELD : hangs || FLAT.has(kind) ? LOW : rooted ? ROOTED : 0;
    const now = splat || (held || hangs) && offset !== offsets.get(view);
    offsets.set(view, offset);
    // A toy in the air sorts by the ground below it (AlpoSprite::GetAddH, VA 0x644962).
    return {view, rect, now, key: rect[3] + offset + (held ? 0 : Number(toy.dataset.fall ?? 0))};
  }
  function babySprite(view, {rect, offset}) {
    const now = offset > HELD && offset !== offsets.get(view);
    offsets.set(view, offset);
    return {view, rect, now, key: rect[3] + offset};
  }
  function update() {
    const shown = scenes.find(node => !node.closest("[hidden]"));
    const entered = shown !== scene;
    if (entered) {
      // RealGoToArea fully sorts the room's existing list. Keep its ties, then add returning babies last.
      if (scene) lastOrder.set(scene, order.filter(view => !view.matches(".entry-centers")));
      [scene, order, offsets, previous] = [shown, lastOrder.get(shown) ?? [], new WeakMap(), new Map()];
      slideFront = scene?.dataset.slide && scene.querySelector("img[data-slide-front]");
    }
    if (!scene) return;
    // Each playback answers for its own drawing. A baby in a crib, chair or tub has no entry here.
    // A single-baby page can still give just that baby's rectangle, offset and held toy.
    const detail = {};
    scene.dispatchEvent(new CustomEvent("babyz-draw-order", {detail}));
    const sprites = new Map(), floating = [], inCrib = [], views = Array.from(scene.querySelectorAll(":scope > svg"));
    const rabbit = scene.querySelector?.("[data-yard-rabbit]");
    if (rabbit) views.push(rabbit);
    const babies = detail.babies ?? new Map();
    if (!detail.babies && detail.rect) babies.set(views.find(view => view.matches(".entry-centers")), detail);
    const held = new Set(Array.from(babies.values(), baby => baby.holds));
    // Sprite_HighChair_X1::Draw draws the seated baby, then the toys on its tray
    // (0x62e41d). A grab raises all of them together, even over an overlapping toy.
    const chairs = scene.babyzChairs?.map(({toy, view, rectKey}, index) => {
      if (view.getAttribute("display") === "none") return;
      const rect = scene.dataset[rectKey].split(",").map(Number);
      const offset = toy.dataset.held ? HELD : -50000;
      const layers = [view], baby = detail.chairBabies?.[index];
      if (baby) layers.push(baby.view);
      if (baby?.holds) {
        held.add(baby.holds);
        layers.push(baby.holds.ownerSVGElement);
      }
      const now = offset === HELD && offsets.get(view) !== HELD;
      offsets.set(view, offset);
      sprites.set(view, {view, rect, key: rect[3] + offset, now, layers, chair: toy});
      return layers;
    });
    let chest, tub;
    for (const view of views) {
      const toy = view.firstElementChild;
      if (chairs && toy?.dataset?.chairSlot !== undefined && !toy.dataset.held && !held.has(toy)) {
        const layers = chairs[Math.floor(Number(toy.dataset.chairSlot) / 3)];
        if (layers) {
          layers.push(view);
          continue;
        }
      }
      let sprite = null;
      if (view.matches(".entry-centers")) {
        const baby = babies.get(view);
        if (baby?.rect) sprite = babySprite(view, baby);
      } else if (view.babyzBubble) {
        // InitBubble gives each bubble the same offset as a lifted baby (VA 0x659f2d).
        const {rect} = view.babyzBubble;
        sprite = {view, rect, key: rect[3] + 20000};
      } else if (view.babyzRecordRect && toy.getAttribute("display") !== "none") {
        if (toy.dataset.cribX !== undefined) inCrib.push(view);
        else sprite = toySprite(view, toy, view.babyzRecordRect());
      } else if (view.id === "babyz-chest" && view.dataset.drawRect && view.getAttribute("display") !== "none") {
        chest = view;
        const rect = view.dataset.drawRect.split(",").map(Number);
        const petzCase = view.dataset.petzCaseActive === "true";
        const offset = scene.dataset.heldToy === view.id ? HELD : petzCase ? CASE_UI : 0;
        const fall = offset >= HELD ? 0 : Number(view.dataset.fall ?? 0);
        const now = (offset === HELD || petzCase) && offsets.get(view) !== offset;
        sprite = {view, rect, key: rect[3] + offset + fall, now};
        offsets.set(view, offset);
      } else if (view === rabbit) {
        if (!view.hidden && view.dataset?.hitRect) {
          const rect = view.dataset.hitRect.split(",").map(Number);
          const heldRabbit = scene.dataset.heldToy === view.id || Boolean(view.dataset.held);
          const offset = heldRabbit ? HELD : 0;
          const now = heldRabbit && offsets.get(view) !== HELD;
          offsets.set(view, offset);
          sprite = {view, rect, now, key: rect[3] + offset + (heldRabbit ? 0 : Number(view.dataset.fall ?? 0))};
        }
      } else if (view.matches(".movable-toy, .nursery-prop") && view.dataset?.surpriseFront === undefined &&
               toy?.id && !held.has(toy) &&
               [view, toy].every(node => node.getAttribute("display") !== "none")) {
        // FixZOrder uses GetLevitateRect for overlap and depth (0x5e6181, 0x5e621c). A block host draws
        // its members in its own place in the room's sort (Sprite_Block_X1::Draw, 0x61a843).
        if (toy.dataset?.blockStructure === "member" || toy.dataset?.surpriseHost !== undefined) continue;
        if (toy.dataset.cribX !== undefined) inCrib.push(view);
        else if (toy.dataset.tubSlot !== undefined) floating.push(view);
        else {
          sprite = toySprite(view, toy, detail.blocks?.get(toy)?.rect);
          if (toy.id === "bathtub") tub = view;
        }
      }
      if (sprite) sprites.set(view, sprite);
    }
    // States 8, 10, 18 and 38 set byte 0x4404 on the toy before each sort, even when it
    // overlaps another drawing. A grab clears the fix (AlpoSprite::SetGrabbing, 0x642b58).
    function mark(toy, baby, front) {
      const sprite = sprites.get(toy.ownerSVGElement);
      if (!sprite || sprite.view.firstElementChild !== toy || offsets.get(sprite.view) === HELD ||
          toy.dataset.babyHolder || toy.dataset.chairSlot !== undefined) return;
      sprite.now = true;
      sprite.fix = {baby, front};
    }
    for (const [view, baby] of babies) {
      if (!sprites.has(view)) continue;
      if (baby.toyInFront) mark(baby.toyInFront, view, true);
      if (baby.toyBehind) mark(baby.toyBehind, view, false);
      // HandleDodging marks the crawler itself (0x558e8c, 0x558fd9). A pickup or a move
      // to a different host between its update and this sort breaks the link.
      const fix = baby.peerFix;
      if (fix && baby.offset < HELD && babies.get(fix.baby)?.offset < HELD && sprites.has(fix.baby)) {
        Object.assign(sprites.get(view), {now: true, fix});
      }
    }
    // A sprite that joins the room comes last (Host::AddAlpo, VA 0x5e669c).
    const kept = order.filter(view => sprites.has(view));
    const joined = views.filter(view => sprites.has(view) && !kept.includes(view));
    const sorted = sortSprites([...kept, ...joined].map(view => sprites.get(view)), entered || !order.length);
    order = sorted.map(({view}) => view);
    // HandleDodging keeps the chest on the side from which the baby approached it (0x558cda).
    if (chest && offsets.get(chest) !== HELD) {
      for (const [view, baby] of babies) {
        if (baby.chestFront === undefined || baby.offset >= HELD) continue;
        const from = order.indexOf(chest), at = order.indexOf(view);
        if (at < 0 || (from > at) === baby.chestFront) continue;
        // With several babies, moving the chest for one can undo the side already set for another.
        const [move, to] = babies.size === 1 ? [from, at] : [at, from];
        const [drawing] = order.splice(move, 1);
        order.splice(to, 0, drawing);
      }
    }
    // Each baby names at most one peer. A loop asking for the same side at every step
    // cannot be satisfied. Keep the depth sort for those links so tied babies stay still.
    function contradictory(view, front) {
      let peer = view;
      for (let i = 0; i < babies.size; i++) {
        const fix = sprites.get(peer)?.fix;
        if (fix?.front !== front) return false;
        peer = fix.baby;
        if (peer === view) return true;
      }
      return false;
    }
    // Host::FixZFixes moves the marked sprite to the baby's index only from the wrong side.
    // Mode 0 puts it just behind the baby, mode 3 just in front (0x5e6f52, 0x5e6d93).
    for (const {view, fix} of sorted) {
      if (!fix || (babies.has(view) && contradictory(view, fix.front))) continue;
      const from = order.indexOf(view), at = order.indexOf(fix.baby);
      if ((from > at) === fix.front) continue;
      order.splice(from, 1);
      order.splice(at, 0, view);
    }
    const drawn = order.flatMap(view => {
      const chair = sprites.get(view).layers;
      if (chair) return chair;
      const toy = babies.get(view)?.holds;
      if (toy) return [view, toy.ownerSVGElement];
      const surprise = detail.surprise?.get(view.firstElementChild);
      if (surprise) return surprise;
      return detail.blocks?.get(view.firstElementChild)?.layers ?? [view];
    });
    // State 44 sets Z fix 1 against the Dino on descent (0x56507a–0x5650c3).
    // Host::FixZFixes puts this baby immediately before the prop, after sorting (0x5e6bc0).
    if (slideFront) {
      views.push(slideFront);
      const rider = drawn.findIndex(view => babies.get(view)?.sliding);
      if (rider >= 0) {
        const [baby] = drawn.splice(rider, 1);
        drawn.unshift(baby, slideFront);
      }
    }
    // Sprite_BathTub_X1::Draw draws its guests before the tub's front (BathTub RVA 0x2f44–0x2fb0).
    // Move the whole group through the room together. A seated baby's layer draws the front over it too.
    if (tub || floating.length) {
      const front = scene.querySelector("#bathtub-front").ownerSVGElement;
      drawn.splice(drawn.indexOf(tub) + 1, 0, ...floating, front, ...(detail.tubBaby ? [detail.tubBaby] : []));
    }
    // Sprite_Crib::Draw puts its toys above a seated baby and behind the bars (0x671ce2).
    if (scene.dataset.cribDrop) {
      const front = scene.querySelector("img[data-crib-front]");
      views.push(front);
      if (inCrib.length) drawn.unshift(...inCrib, front);
    }
    const levels = new Map();
    for (let i = 0; i < drawn.length; i++) {
      const view = drawn[i];
      if (!levels.has(view)) levels.set(view, String(i + 1));
    }
    let changed = false;
    for (const view of views) {
      const level = levels.get(view) ?? "";
      if (view.style.zIndex === level) continue;
      view.style.zIndex = level;
      changed = true;
    }
    const chestLevel = chest ? (levels.get(chest) ?? "") : "";
    for (const overlay of scene.children ?? []) {
      if (!overlay.dataset?.petzCaseLayer) continue;
      if (overlay.style.zIndex !== chestLevel) overlay.style.zIndex = chestLevel;
    }
    // A baby can move behind a stationary toy without changing the order. Use the two draws the
    // physics compares (0x6486e5, 0x648922), even when every layer kept its level.
    // Pages without separate chair bodies have fixed chairs below the sorted drawings.
    const behind = [];
    if (scene.dataset.chairRect && !chairs?.[0]) behind.push(scene.dataset.chairRect.split(",").map(Number));
    if (scene.dataset.secondChairRect && !chairs?.[1] && scene.querySelector("#second-chair")?.getAttribute("display") !== "none") {
      behind.push(scene.dataset.secondChairRect.split(",").map(Number));
    }
    for (const view of order) {
      const {rect, chair} = sprites.get(view), before = previous.get(view)?.rect;
      if (chair && (chair.dataset.held || chair.dataset.moving !== undefined)) continue;
      if (view === chest && (offsets.get(view) === HELD || view.dataset.moving !== undefined)) continue;
      const toy = view.firstElementChild;
      if (toy?.babyzCheckRest && before && rect.every((side, i) => side === before[i])) {
        toy.babyzCheckRest(rect, behind);
      }
      behind.push(rect);
    }
    previous = sprites;
    if (changed) scene.dispatchEvent(new CustomEvent("babyz-draw-order-changed"));
  }
  update();
  clock.setInterval(update, 30);
}

if (typeof document !== "undefined") bindDrawOrder(document, document.babyzSimClock ?? globalThis);
