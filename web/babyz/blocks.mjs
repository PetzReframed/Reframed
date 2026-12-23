// The blocks of the Block Bucket: Sprite_Block_X1 of Babyz.exe, of which Block.toy carries its own compiled copy
// (babyz/toys.md#the-blocks). The movable toy module binds a block as it binds every carried toy and gives this
// module a body: the block's frames, its place and its motion (web/babyz/intercom.mjs). This module keeps what the
// blocks of a room are to each other: which of them make a structure, where a block let go comes to rest on one,
// which blocks a structure can no longer carry, and what a moving toy knocks away. The page writes both modules into
// itself as they are, so neither imports anything. Addresses are Babyz.exe's VAs.

// A block reaches a structure from 20 pixels above a top or beside a floor line (CanStackOnTop, CanStackToTheSide,
// MoveAlpoInside and CheckJoinStructures compare with 0x15), and stands beside a block 1 to 14 pixels away
// (CanStackToTheSide compares with 0xf).
const STACK_REACH = 21, SIDE_REACH = 15;

// The rectangle every rule of the class measures (Sprite_Block_X1::GetBlockPhysicsRect, VA 0x555010, and the same
// lines in each routine): the bounds of the frame the block shows without their left 10 columns and top 9 rows, moved
// so that its middle is the block's draw point, the middle of its draw rectangle. Each half is cut toward zero.
// `bounds` are the frame's own, and the block is drawn `x` and `y` away from them.
export function physicsRect({left, top, right, bottom}, [x, y]) {
  const dx = Math.trunc((left + right) / 2) - Math.trunc((left + 10 + right) / 2);
  const dy = Math.trunc((top + bottom) / 2) - Math.trunc((top + 9 + bottom) / 2);
  return [x + left + 10 + dx, y + top + 9 + dy, x + right + dx, y + bottom + dy];
}

const overlaps = (a, b) => a[0] < b[2] && a[1] < b[3] && b[0] < a[2] && b[1] < a[3];

// Sprite_Block_X1::CanStackOnTop (VA 0x617bb9). `list` are the rectangles of a structure and `block` the one let go.
// A block that overlaps one of them does not stack. Of the blocks whose top lies 0 to 20 pixels below the block's
// bottom, one must reach under the block left of its middle and one right of it.
export function canStackOnTop(list, block) {
  if (list.some(rect => overlaps(rect, block))) return false;
  const middle = Math.trunc((block[0] + block[2]) / 2);
  let left = false, right = false;
  for (const [l, t, r] of list) {
    const gap = t - block[3];
    if (gap < 0 || gap >= STACK_REACH) continue;
    if (l < middle && block[0] <= r) left = true;
    if (middle < r && l <= block[2]) right = true;
  }
  return left && right;
}

// Sprite_Block_X1::CanStackToTheSide (VA 0x6182d8). The block's bottom must lie within 20 pixels of the structure's
// lowest bottom, and one of the blocks on that line must end 1 to 14 pixels from the block's left or right edge.
export function canStackToTheSide(list, block) {
  if (list.some(rect => overlaps(rect, block))) return false;
  const floor = Math.max(...list.map(rect => rect[3]));
  if (Math.abs(block[3] - floor) >= STACK_REACH) return false;
  const beside = gap => gap > 0 && gap < SIDE_REACH;
  return list.some(([l, , r, b]) => b === floor && (beside(block[0] - r) || beside(l - block[2])));
}

// Sprite_Block_X1::MoveAlpoInside (VA 0x618bdf): how far down a block that joins a structure moves. The first block
// of the structure's list decides that fits one of three cases: the block already stands on that block's line or one
// row above its top and stays, its bottom lies within 20 pixels of that block's top and it comes to rest one row above
// the top, or within 20 pixels of that block's bottom and it comes down to that line. It keeps its column.
export function restOn(list, block) {
  for (const [, t, , b] of list) {
    if (block[3] === b || block[3] === t - 1) return 0;
    if (Math.abs(block[3] - t) < STACK_REACH) return t - 1 - block[3];
    if (Math.abs(block[3] - b) < STACK_REACH) return b - block[3];
  }
  return 0;
}

// Sprite_Block_X1::CheckStability's test (VA 0x61b352). `list` are the rectangles of a structure in its list's order,
// `steady` tells which of them are not falling already, and `floor` is the line the caller measures from, which the
// lowest bottom of the steady blocks replaces when it lies lower. Every steady block starts a group of its own. A
// group stands when, of its blocks on the floor line, one begins at or left of the group's middle and one ends at or
// right of it. The middle is the mean of the middles of its blocks. Otherwise the blocks outside the group that lie
// one row below a block of the group and reach under its left or its right edge carry it: each counts from its left
// edge to its right edge, less on both sides twice the number of its own heights it stands above the floor beyond
// three. When they carry the middle on both sides, the group takes them in, a block once for each block it carries,
// and is tested again. When they do not, every block of the group falls, to the left when only its right side is
// carried, to the right when only its left side is, and forward when neither is. It answers the floor line and the
// way each falling block of the list falls.
export function topple(list, steady, floor) {
  list.forEach((rect, index) => {
    if (steady[index]) floor = Math.max(floor, rect[3]);
  });
  const queue = list.map((_, index) => [index]).filter(([index]) => steady[index]);
  const falls = new Map();
  while (queue.length) {
    const group = queue.shift();
    const middle = Math.trunc(group.reduce((sum, index) => (
      sum + Math.trunc((list[index][0] + list[index][2]) / 2)), 0) / group.length);
    let left = false, right = false;
    for (const index of group) {
      const [l, , r, b] = list[index];
      if (b === floor) {
        if (l <= middle) left = true;
        if (middle <= r) right = true;
      }
      if (left && right) break;
    }
    if (left && right) continue;
    const carriers = [];
    for (const index of group) {
      const [l, , r, b] = list[index];
      list.forEach(([cl, ct, cr], carrier) => {
        if (!group.includes(carrier) && ct === b + 1 && ((cl <= l && l <= cr) || (cl <= r && r <= cr))) {
          carriers.push(carrier);
        }
      });
    }
    for (const carrier of carriers) {
      const [cl, ct, cr, cb] = list[carrier];
      const margin = Math.max(0, Math.trunc((floor - cb) / (cb - ct)) * 2 - 6);
      if (cl + margin <= middle) left = true;
      if (middle <= cr - margin) right = true;
      if (left && right) break;
    }
    if (left && right) queue.push([...group, ...carriers]);
    else for (const index of group) falls.set(index, right ? "KnockL" : left ? "KnockR" : "KnockF");
  }
  return {floor, falls};
}

// The blocks of each room, in the order the page made them.
const rooms = new WeakMap();
// The checks of a structure run while this is 0. ReHost, CheckJoinStructures and CheckStability lower the shell's
// counter at field 0x578 while they move blocks between hosts, so that those moves start no check of their own. What
// the counter starts at was not read: the page takes it that the checks run.
let quiet = 0;
// The speed and the heading that a moving toy gave the block it ran into, which the blocks that fall with it take a
// part of (the shell's fields 0x580 and 0x588, Sprite_Block_X1::RunUpdate, VA 0x6168d0).
let push = null;
// The update in which a room's falling blocks leave their structure.
const departures = new WeakMap();

const roomOf = block => rooms.get(block.body.scene);
const rect = block => physicsRect(block.body.bounds(block.body.current()), block.body.translation());
// A structure's list: the blocks its host holds, in the order it took them, and then the host.
const pieces = host => [...host.members, host];
// The outermost floor block chosen for a landing can be a member of a wider tower.
const hostOf = block => block?.host ?? block;
// Sprite_Block_X1::IsStructure (VA 0x554f30): a block that holds blocks or that a block holds.
const inStructure = block => block.host !== null || block.members.length > 0;
// Sprite_Block_X1::GetFloorHeight (VA 0x61ae89): the bottom of the block's rectangle, or of its host's.
const floorHeight = block => rect(hostOf(block))[3];
const usable = block => !block.body.away() && !block.body.hidden();
const neutral = frame => frame.getAttribute("data-neutral") !== null;
// A block that its next update moves: one marked to drop, and one in a structure that keeps a line to fall to.
const leaving = block => block.dropped || (block.fallFloor !== -1 && inStructure(block));

function add(host, block) {
  block.host = host;
  host.members.push(block);
}

function markStructure(block) {
  if (inStructure(block)) block.body.toy.setAttribute("data-block-structure", block.host ? "member" : "host");
  else block.body.toy.removeAttribute("data-block-structure");
}

// Sprite_Block_X1::GetLevitateRect (0x619bce-0x619efd). Both Host::FixZOrder and a falling toy ask for the
// host's whole drawing. The first 10 rows are added to the host before taking the union with its members.
// Use the current frames, including any knock still playing, and leave the individual grab rectangles alone.
function blockDrawings(scene, detail) {
  for (const block of rooms.get(scene)) {
    if (block.host || !usable(block)) continue;
    let [left, top, right, bottom] = block.body.drawRect();
    bottom += 10;
    for (const member of block.members) {
      const [l, t, r, b] = member.body.drawRect();
      left = Math.min(left, l);
      top = Math.min(top, t);
      right = Math.max(right, r);
      bottom = Math.max(bottom, b);
    }
    if (block.members.length) {
      top -= 20;
      bottom += 10;
    }
    (detail.blocks ??= new Map()).set(block.body.toy, {rect: [left, top, right, bottom], layers: block.layers});
  }
}

// Sprite_Block_X1::Draw (VA 0x61a843). A structure's host draws all its blocks, sorted by their top and then their
// left edge and taken from the end: the lowest row first, and in a row from the right. The page puts their layers in
// that order. Only the host is a toy of the room for the baby's collisions (entry-playback.mjs).
function tidy(scene) {
  const blocks = rooms.get(scene) ?? [];
  scene.babyzHasBlockStructure = false;
  for (const block of blocks) {
    markStructure(block);
    block.body.touch();
    block.layers = null;
    if (!block.members.length) continue;
    scene.babyzHasBlockStructure = true;
    block.layers = pieces(block).map(piece => [rect(piece), piece.body.toy.ownerSVGElement])
      .sort(([a], [b]) => a[1] - b[1] || a[0] - b[0]).reverse().map(([, view]) => view);
    block.layers.forEach((view, index) => {
      if (index) block.layers[index - 1]?.after?.(view);
    });
  }
  const waiting = blocks.find(leaving);
  if (waiting && !departures.has(scene)) {
    const timers = scene.babyzTimers ?? waiting.body.clock;
    departures.set(scene, timers.setTimeout(() => {
      departures.delete(scene);
      depart(scene);
    }, 30));
  }
}

// Sprite_Block_X1::ReHost (VA 0x617329). The host leaves its structure to the block with the lowest bottom, the first
// of them in the list, which takes the others in the list's order. With `check` the new host is then tested from the
// old host's bottom line.
function rehost(block, check) {
  const [, , , bottom] = rect(block), members = block.members;
  let host = members[0];
  for (const piece of members) {
    if (rect(piece)[3] > rect(host)[3]) host = piece;
  }
  quiet++;
  block.members = [];
  host.host = null;
  for (const piece of members) {
    if (piece !== host) add(host, piece);
  }
  quiet--;
  if (check) checkStability(host, bottom);
  return host;
}

// A block that leaves the host that holds it: the host's RemAlpoExtraCode looks for blocks to join and tests what is
// left (VA 0x6192e7).
function leave(block) {
  const host = block.host;
  if (!host) return;
  host.members.splice(host.members.indexOf(block), 1);
  block.host = null;
  joinStructures(host);
  checkStability(host, -1);
}

// Sprite_Block_X1::CheckJoinStructures (VA 0x61d104). A structure takes in every block of the room that lies still,
// out of the hand and in no other block's structure, and whose bottom lies within 20 pixels of the structure's floor
// line, however far to the side: the block and the blocks it holds move down or up by that difference and join.
function joinStructures(block) {
  if (quiet || !inStructure(block)) return;
  if (!block.members.length) {
    joinStructures(block.host);
    return;
  }
  const floor = floorHeight(block);
  quiet++;
  for (const other of [...roomOf(block)]) {
    if (other === block || other.host || !usable(other) || other.body.held() || other.body.moving()) continue;
    const down = floor - rect(other)[3];
    if (Math.abs(down) >= STACK_REACH) continue;
    for (const piece of pieces(other)) {
      const [x, y] = piece.body.translation();
      piece.body.place([x, y + down]);
      add(block, piece);
    }
    other.members = [];
  }
  quiet--;
}

// Sprite_Block_X1::CheckStability (VA 0x61b352) on the structure of `host`, measured from `floor`, or from the host's
// floor line for -1. Each block that the test lets fall keeps the floor line as the line it falls to and plays the
// group of the way it falls. Of the blocks that fall forward 35 in 100 play none, and 30 in 100 of the others play
// KnockB. A falling block takes 50 to 74 hundredths of a push's speed. The blocks leave their structure in their next
// update. When some fell and more than one block still stands, what stands is tested again.
function checkStability(host, floor) {
  if (quiet) return;
  quiet++;
  const all = pieces(host), {draw} = host.body;
  const steady = all.map(block => block.fallFloor === -1);
  const before = steady.filter(Boolean).length;
  const result = topple(all.map(rect), steady, floor === -1 ? floorHeight(host) : floor);
  for (const [index, knock] of result.falls) {
    Object.assign(all[index], {fallFloor: result.floor, knock, dropped: true});
  }
  let fell = false, standing = host;
  for (const block of all) {
    if (block.fallFloor !== result.floor) continue;
    fell = true;
    if (block.members.length) standing = rehost(host, false);
    if (push) {
      const pace = push.speed * (50 + draw(25)) * 0.01;
      block.velocity = [Math.cos(push.heading) * pace, Math.sin(push.heading) * pace];
    }
    let {knock} = block;
    if (knock === "KnockF") {
      if (draw(100) < 35) knock = null;
      else if (draw(100) < 30) knock = "KnockB";
    }
    if (knock) block.body.play(block.body.frames(knock));
    block.knock = null;
  }
  quiet--;
  const left = pieces(standing).filter(block => block.fallFloor === -1).length;
  if (fell && left < before && left > 1) checkStability(standing, result.floor);
  // CheckStability sends event 17 about its own block after the recursive check (0x61cf6e-0x61cf8c).
  // ReHost can have changed that block's role before the baby's search sees it.
  if (fell) {
    markStructure(host);
    const {toy} = host.body;
    const sprite = {type: 6, kind: 6, concept: 96, toy};
    toy.dispatchEvent(new CustomEvent("babyz-event-to-all", {bubbles: true, detail: {event: 17, toy, sprite}}));
  }
}

// Sprite_Block_X1::RunUpdate's start (VA 0x6168d0): a block that keeps a line to fall to leaves the structure it is
// in, and a host among them leaves its blocks to a new host. The default physics drop a block that the test or a bump
// marked (Sprite_Block_X1::GetDropped, VA 0x554d80).
function depart(scene) {
  for (const block of [...(rooms.get(scene) ?? [])]) {
    if (!leaving(block) || !usable(block) || block.body.held()) continue;
    leave(block);
    if (block.members.length) rehost(block, true);
    if (block.dropped) fall(block);
    else landed(block);
  }
  tidy(scene);
}

function fall(block) {
  const [dx, dy] = block.velocity ?? [0, 0];
  block.velocity = null;
  block.dropped = false;
  block.body.fall(dx, dy);
  if (!block.body.moving()) landed(block);
}

// Sprite_Block_X1::GetLowestHorizonAt (VA 0x61a1d4) forgets the line a block falls to once the block lies still on
// the ground with the bottom of its rectangle on that line or below it.
function landed(block) {
  if (block.fallFloor !== -1 && rect(block)[3] >= block.fallFloor) block.fallFloor = -1;
}

// Sprite_Block_X1::SetGrabbing (VA 0x619613): a block that something takes leaves its structure, and a host leaves
// its blocks to a new host, which is tested.
function grab(block) {
  if (block.members.length) rehost(block, true);
  else leave(block);
  block.velocity = null;
  block.dropped = false;
  tidy(block.body.scene);
}

// The drop tests of a block let go gently (AlpoSprite::RunClicks, VA 0x64029f, Sprite_Block_X1::GetDropTest,
// VA 0x6179d8). The blocks that lie in the room, each for the structure it holds, answer from the last to the first:
// a block that can take the one let go on top or beside it takes it in ("stack"), and one whose draw rectangle it
// only overlaps ends the asking ("stop"). A box or bucket answers before the blocks behind it.
// BabyStateDropBlock instead asks just the base the baby has been building on (0x5beb62-0x5beb77).
function drop(block, base, containerLevel = -1) {
  const mine = rect(block), drawn = block.body.drawRect();
  const host = base && hostOf(roomOf(block).find(other => other.body.toy.id === base));
  const others = roomOf(block).filter(other => (!base || other === host) &&
    other !== block && !other.host && usable(other) && !other.body.held() && other.body.level > containerLevel);
  // Before the first draw, ties keep the order in which the sprites joined the room.
  others.sort((a, b) => a.body.level - b.body.level);
  for (const other of others.reverse()) {
    const list = pieces(other).map(rect);
    if (canStackOnTop(list, mine) || canStackToTheSide(list, mine)) {
      moveInside(other, block);
      return "stack";
    }
    if (overlaps(other.body.drawRect(), drawn)) return "stop";
  }
  return null;
}

// Sprite_Block_X1::MoveAlpoInside (VA 0x618bdf) and AddAlpoExtraCode (VA 0x619281): the block comes to rest on the
// structure without a speed, the host plays its foley type 5, one of the ten recordings block1 to block10, and the
// structure looks for blocks to join and is tested.
function moveInside(host, block) {
  const down = restOn(pieces(host).map(rect), rect(block));
  if (down) {
    const [x, y] = block.body.translation();
    block.body.place([x, y + down]);
  }
  host.body.dispatch("stack");
  add(host, block);
  joinStructures(host);
  checkStability(host, -1);
  tidy(host.body.scene);
}

// Sprite_Block_X1::RunUpdate's bump (VA 0x6168d0). Each block of a structure answers a sprite of the room that moves
// at 1 or faster, out of the hand and not falling in front of the sprites behind it (state 3), whose draw rectangle
// overlaps the block's rectangle: a sprite rolling on the ground moves a block that stands on the structure's floor
// line, and a sprite in the air one that stands above it. The block takes 50 to 74 hundredths of the sprite's speed
// along the sprite's heading and leaves the structure, a block above the floor line falling to that line, and the
// blocks the structure then lets fall take their part of that speed. `detail` names the moving toy, its draw
// rectangle, its velocity and whether it rolls on the ground.
export function bumpBlocks(scene, {toy, rect: hit, vx, vy, rolling, bubbles}) {
  // Sprite_Bubble::GetSpeed always answers exactly 1 (0x615640), even while the bubble drifts more slowly.
  // Each base piece takes the direction of the first bubble touching it (Block.toy RVA 0x1956–0x1977).
  const speed = bubbles ? 1 : Math.hypot(vx, vy);
  if (speed < 1) return;
  let changed = false;
  for (const block of [...(rooms.get(scene) ?? [])]) {
    if (block.body.toy === toy || !inStructure(block) || !usable(block)) continue;
    const mine = rect(block), floor = floorHeight(block), base = mine[3] === floor;
    if (rolling !== base) continue;
    const bubble = bubbles?.find(item => overlaps(item.rect, mine));
    if (bubbles ? !bubble : !overlaps(hit, mine)) continue;
    const pace = speed * (50 + block.body.draw(25)) * 0.01;
    const heading = bubble?.heading ?? Math.atan2(vy, vx);
    block.velocity = bubble ? [Math.cos(heading) * pace, Math.sin(heading) * pace] : [vx / speed * pace, vy / speed * pace];
    if (!base) block.fallFloor = floor;
    push = {speed: pace, heading};
    if (block.members.length) rehost(block, true);
    leave(block);
    push = null;
    fall(block);
    changed = true;
  }
  if (changed) tidy(scene);
}

// GetSideTowerBlockBaseNearby (0x58ccd6) stops at the first tower whose host is in range. A failed side
// check ends the tower search too. The turn signs are exclusive, so the original tie draw cannot run.
function landingBase(scene, {point: [x, y], turn, room: [left, , right]}) {
  if (!turn) return null;
  // GetHostList with flags zero visits the room in draw order (0x58cdfd–0x58ce13, 0x5e41ef).
  const towers = roomBlocks(scene).filter(block => block.members.length && usable(block));
  towers.sort((a, b) => a.body.level - b.body.level);
  for (const host of towers) {
    const [l, t, r, b] = host.body.drawRect();
    const cx = Math.trunc((l + r) / 2), cy = Math.trunc((t + b) / 2);
    if (x < cx - 200 || x >= cx + 200 || y < cy - 200 || y >= cy + 10) continue;
    // GetSidemostBlockBase (0x61e25f) compares draw points along the physics floor. The host comes last on ties.
    const floor = floorHeight(host);
    let base = null, edge;
    for (const piece of pieces(host)) {
      if (rect(piece)[3] !== floor) continue;
      const [a, , c] = piece.body.drawRect();
      const px = Math.trunc((a + c) / 2);
      if (!base || (turn < 0 ? px < edge : px > edge)) {
        base = piece.body.toy;
        edge = px;
      }
    }
    const clearance = turn < 0 ? edge - left : right - edge;
    return clearance > 200 && Math.abs(x - edge) < 100 ? base : null;
  }
  return null;
}

// GetClosestColumnTopBlock (0x5c0ab6) picks the top nearest the baby horizontally. A block covered
// along any of its width by the next row is not a top (Sprite_Block_X1, 0x61e0f4-0x61e124).
function closestTop(scene, {base, x}) {
  const host = hostOf(roomBlocks(scene).find(block => block.body.toy === base));
  if (!host) return null;
  const column = pieces(host);
  let top = null, distance = Infinity;
  for (const piece of column) {
    const [left, y, right] = rect(piece);
    if (column.some(other => {
      const [l, , r, bottom] = rect(other);
      return bottom === y - 1 && r >= left && l <= right;
    })) continue;
    const [l, , r] = piece.body.drawRect();
    const dx = Math.abs(x - Math.trunc((l + r) / 2));
    if (dx < distance) {
      top = piece.body.toy;
      distance = dx;
    }
  }
  return top;
}

// The blocks of a room, for the checks: each with its host, the blocks it holds and the line it falls to.
export function roomBlocks(scene) {
  return rooms.get(scene) ?? [];
}

function blocksIn(scene) {
  if (!rooms.has(scene)) {
    rooms.set(scene, []);
    scene.addEventListener?.("babyz-block-bump", event => bumpBlocks(scene, event.detail));
    // Sprite_Block_X1::GetDropTest (0x6179d8) checks the type only for stacking. A loose block or a tower's
    // host also stops a different toy on overlap. For a dropped block, drop() checks both answers together.
    scene.addEventListener?.("babyz-drop-test", ({detail}) => {
      if (detail.kind === "block") return;
      for (const block of roomBlocks(scene)) {
        if (!block.host && usable(block) && !block.body.held() && overlaps(block.body.drawRect(), detail.rect)) {
          detail.offer(block.body.toy);
        }
      }
    });
    scene.addEventListener?.("babyz-block-side", ({detail}) => { detail.base = landingBase(scene, detail); });
    scene.addEventListener?.("babyz-block-top", ({detail}) => { detail.top = closestTop(scene, detail); });
    scene.addEventListener?.("babyz-draw-order", ({detail}) => blockDrawings(scene, detail));
  }
  return rooms.get(scene);
}

export function bindBlock(body) {
  const {draw, frames} = body;
  // The host that holds the block and the blocks it holds, the line it falls to (field 0x4538), whether its next
  // update drops it (byte 0x453c), the group of the way it falls (field 0x4540) and the velocity a push gave it.
  const block = {body, host: null, members: [], fallFloor: -1, dropped: false, knock: null, velocity: null};
  let blocks = blocksIn(body.scene);
  blocks.push(block);
  // The faces a block shows at rest: the four frames of each ShortRoll group that IsNeutralFrame names, in the order
  // PickNeutralFrame draws the groups, B, F, L and R (VA 0x61e86f, 0x61ea3e).
  const faces = Array.from("BFLR", letter => frames("ShortRoll" + letter + "29").filter(neutral));
  // The record of a block keeps the face it shows and the host of its structure, which a reload gives back. A host
  // that the page binds later takes its blocks then. The original keeps a structure's blocks inside its host.
  const kept = body.saved;
  const face = faces.flat()[kept?.face];
  if (face) body.show(face);
  block.stack = typeof kept?.stack === "string" ? kept.stack : null;
  for (const other of blocks) {
    for (const [piece, host] of [[block, other], [other, block]]) {
      if (piece !== host && piece.stack === host.body.toy.id && !inStructure(piece) && !host.host) {
        add(host, piece);
        piece.stack = null;
      }
    }
  }
  body.attach({
    // Sprite_Block_X1::RunClicksGrabbed and RemInHostExtraCode (VA 0x61947e, 0x61934d): a block that the hand takes
    // shows a face. One that shows none takes one of the sixteen by two draws of four (PickNeutralFrame).
    grab() {
      grab(block);
      if (!neutral(body.current())) body.show(faces[draw(4)][draw(4)]);
    },
    leave() {
      grab(block);
    },
    // A nudge can move the host without a SetUsed. FixRects then sends its members back to the room
    // with joining and stability checks suppressed (0x6197ce-0x619912). Only the ones above the room floor fall.
    moved() {
      if (!block.members.length) return;
      for (const member of block.members.splice(0)) {
        member.host = null;
        fall(member);
      }
      tidy(body.scene);
    },
    // A block enters the chest only after leaving its structure. A new room may have no blocks yet.
    moveTo(scene) {
      blocks.splice(blocks.indexOf(block), 1);
      body.scene = scene;
      block.stack = null;
      block.fallFloor = -1;
      blocks = blocksIn(scene);
      blocks.push(block);
    },
    drop: (base, containerLevel) => drop(block, base, containerLevel),
    // Sprite_Block_X1::FixBounce (VA 0x619efe), which the default physics call at a bounce: the block takes a speed of
    // 11.25 to 18.6 along a heading of 0 to 3.14, plays its foley type 7, one of the nine recordings blocksfall1 to
    // blocksfall9, and rolls through ShortRollR29 for a heading below a quarter of pi and through ShortRollL29 for
    // any other (babyz/bugs/original/a-bouncing-block-rolls-only-left-or-right.md). It answers the velocity.
    bounce() {
      const pace = (75 + draw(50)) * 0.01 * 15, heading = draw(3141) / 1000;
      body.dispatch("fall");
      body.play(frames("ShortRoll" + (heading < Math.PI / 4 ? "R" : "L") + "29"));
      return [Math.cos(heading) * pace, Math.sin(heading) * pace];
    },
    // Sprite_Block_X1::RunUpdate (VA 0x6168d0): a block that rolls on the ground slower than 7.5 with frames still
    // to come stops on the first face it shows.
    settle(speed) {
      if (!body.playing() || speed >= 7.5 || !neutral(body.current())) return false;
      body.cut();
      return true;
    },
    // Sprite_Block_X1::GetLowestHorizonAt (VA 0x61a1d4): the ground under a block that falls from a structure lies
    // no higher than the line it falls to. The page's motion lands a toy with the bottom of its draw rectangle one
    // row below the ground it is given, so the line is given as the ground that brings the bottom of the block's
    // rectangle onto it.
    horizon(floor) {
      if (block.fallFloor === -1) return floor;
      return Math.max(floor, block.fallFloor + body.drawRect()[3] - rect(block)[3] - 1);
    },
    landed: () => landed(block),
    record: () => ({
      ...(neutral(body.current()) ? {face: faces.flat().indexOf(body.current())} : {}),
      ...(block.host ? {stack: block.host.body.toy.id} : {}),
    }),
    // A block that goes back in the bucket or in a closet leaves its structure as one that the hand takes.
    remove(cleaning) {
      // Clean Up Toyz removes the entire tower. Don't topple it or send event 17 between pieces.
      if (cleaning) quiet++;
      grab(block);
      if (cleaning) quiet--;
      blocks.splice(blocks.indexOf(block), 1);
      tidy(body.scene);
    },
  });
  // The records of the blocks follow the structures the page gave back.
  tidy(body.scene);
}

// Each block asks for its rules when the movable toy module binds it, and this module asks once for the blocks bound
// before it. On the house page each room's copy of this module answers, and the first one keeps the blocks.
export function bindBlocks(doc) {
  doc.addEventListener("babyz-block-bind", event => {
    const body = event.detail;
    if (body.stacking) return;
    body.stacking = true;
    bindBlock(body);
  });
  doc.dispatchEvent(new Event("babyz-blocks-ready"));
}

if (typeof document !== "undefined") bindBlocks(document);
