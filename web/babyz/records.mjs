// The Family Room's records and Record Player (babyz/songs.md#the-prepared-family-room). The record cabinet shows a
// record for each song whose record is not out (SpriteRecordCloset::Draw, Babyz.exe VA 0x676116), and a press on one
// puts a new record of that song in the hand (SpriteRecordCloset::RunClicks, VA 0x675366). A gentle release over the
// Record Player while it holds no record puts the record on and plays its song (Sprite_Record_Player_X1::GetDropTest,
// VA 0x6397cd, MoveAlpoInside, VA 0x6398ef), one over the cabinet puts the record away (SpriteCloset::GetDropTest,
// VA 0x6618b3, MoveAlpoInside, VA 0x6615c1), and any other release sets it down on the floor. A press on the record on
// the player takes it off and stops the song (Sprite_Record_X1::RemInHostExtraCode, VA 0x63b595), and a right press on
// the player plays the song again once it has ended (Sprite_Record_Player_X1::RunClicks, VA 0x639b72). The preparer
// gives the geometry, the frames and the songs (tools/babyz/record_player.py).
export const COLORS_KEY = "babyz:Family Room:record-colors";
// SpriteRecordCloset::RunClicks sets the taken slot's count to 14, and SpriteCloset::RunAlways lowers it once an update
// (VA 0x660cd4).
export const TAKEN_UPDATES = 14;
const UPDATE = 30;

export function inside([left, top, right, bottom], [x, y]) {
  // The original's rectangle tests take the left and top edges and leave out the right and bottom ones.
  return x >= left && x < right && y >= top && y < bottom;
}

export function gentle(hand, previous) {
  // AlpoSprite::RunClicks measures the hand's move since the previous update and tries the drop tests only below 30
  // (VA 0x640903-0x640914).
  return Math.hypot(hand[0] - previous[0], hand[1] - previous[1]) < 30;
}

export function settledTranslation([x, y], [, , , bottom], floor) {
  // A record released above the floor is set down with its bottom on the floor, as AlpoSprite's default physics leaves
  // a toy that reaches the horizon (VA 0x6475ca-0x647653). The fall is not drawn.
  return y + bottom > floor ? [x, y] : [x, floor + 1 - bottom];
}

// FUN_00674a3e: the colour that the fewest entries of the table have, and among equally rare colours the one that a
// draw of rand() picks, (draw >> 2) % their number.
export function rarestColor(colors, count, draw) {
  const counts = new Array(count).fill(0);
  for (const color of colors) counts[color]++;
  let least = colors.length, ties = [];
  for (let color = 0; color < count; color++) {
    if (counts[color] < least) {
      least = counts[color];
      ties = [color];
    } else if (counts[color] === least) ties.push(color);
  }
  return ties.length ? ties[(draw >> 2) % ties.length] : (draw >> 2) % count;
}

// The song table, [file, colour] in the cabinet's order: the kept entries whose song the page still lists, then each
// listed song the table lacks with the rarest colour (FUN_0067436a, FUN_00674b7f, VA 0x67436a, 0x674b7f). random()
// gives a draw of rand(), 0 to 32767.
export function colorTable(saved, files, count, random) {
  const table = [];
  for (const entry of Array.isArray(saved) ? saved : []) {
    if (Array.isArray(entry) && entry.length === 2 && files.includes(entry[0]) && Number.isInteger(entry[1]) &&
        entry[1] >= 0 && entry[1] < count && !table.some(([file]) => file === entry[0])) table.push([...entry]);
  }
  for (const file of files) {
    if (table.some(([name]) => name === file)) continue;
    table.push([file, rarestColor(table.map(([, color]) => color), count, random())]);
  }
  return table;
}

function shown(node, visible) {
  if (visible) node.removeAttribute("display");
  else node.setAttribute("display", "none");
}

export function bindRecords(doc, clock = globalThis) {
  const svg = doc.getElementById("family-room-records"), source = doc.getElementById("family-room-record-data");
  if (!svg || !source) return;
  const scene = svg.closest(".scene");
  const data = JSON.parse(source.textContent);
  const {rects, groups, onPlayer, needle, cabinet, slots, columns, scroll, player, holdMagic} = data;
  const files = data.songs.map(song => song.file);
  let saved = null;
  try {
    saved = JSON.parse(clock.localStorage?.getItem(COLORS_KEY) ?? "null");
  } catch {
    // A malformed table or blocked local storage gives the songs new colours.
  }
  // Each song keeps its colour, as the original keeps the table in its data file (babyz/songs.md#the-songs).
  const table = colorTable(saved, files, data.colors, () => Math.floor((clock.Math ?? Math).random() * 32768));
  try {
    if (JSON.stringify(table) !== JSON.stringify(saved)) clock.localStorage?.setItem(COLORS_KEY, JSON.stringify(table));
  } catch {
    // Storage quotas and file-origin restrictions do not affect the current visit.
  }
  const nodes = Array.from(svg.querySelectorAll("[data-record]"));
  const byFile = new Map(nodes.map(node => [files[Number(node.dataset.record)], node]));
  const records = table.map(([file, color]) => {
    const node = byFile.get(file);
    return {banner: data.songs[files.indexOf(file)].banner, audio: node.dataset.audio, color, node,
            use: node.querySelector("use"), title: node.querySelector("title"), where: "cabinet", frame: null,
            at: [0, 0], timer: null};
  });
  const byNode = new Map(records.map(record => [record.node, record]));
  const slotNodes = Array.from(svg.querySelectorAll("[data-slot]"));
  const counts = slots.map(() => 0);
  const songAt = slot => records[slot + scroll * columns];
  slotNodes.forEach((node, slot) => {
    if (songAt(slot)) node.querySelector("use").setAttribute("href", `#record-away-${songAt(slot).color}`);
  });
  const needleNode = svg.querySelector("[data-needle]"), needleUse = needleNode.querySelector("use");
  const surface = scene.querySelector("[data-room-floors]")?.dataset;
  const floors = surface?.roomFloors?.split(",").map(Number);
  const cell = Number(surface?.floorCell);
  const {width, height} = svg.viewBox.baseVal;
  const [restX, restY, restWidth, restHeight] = rects[groups.resting[0]];
  const rest = [restX, restY, restX + restWidth, restY + restHeight];
  let countTimer = null, needleTimer = null, audio = null, onTurntable = null;
  let held = null, pointer = null, from = null, previous = null, handTick = -1, hand = null, previousHand = null;

  function roomPoint(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    return [Math.floor(local.x), Math.floor(local.y)];
  }
  function sample(event, point) {
    // The hand's position at the previous update: the last pointer position of an earlier 30 ms tick.
    const tick = Math.floor(event.timeStamp / UPDATE);
    if (tick !== handTick) previousHand = hand ?? point;
    handTick = tick;
    hand = point;
    return previousHand;
  }
  function dispatch(type) {
    svg.dispatchEvent(new CustomEvent(type, {bubbles: true}));
  }
  function refreshCabinet() {
    // A slot draws its record while its count is 0 and no record of its song is out, in the hand, on the floor or on
    // the player (SpriteCloset::toy_can_be_instantiated, VA 0x6605f7). The banner names the song it shows
    // (SpriteRecordCloset::check_run_over_rect, VA 0x675aaa).
    slotNodes.forEach((node, slot) => {
      const visible = Boolean(songAt(slot)) && !counts[slot] && songAt(slot).where === "cabinet";
      shown(node, visible);
      node.querySelector("title").textContent = visible ? songAt(slot).banner : "";
    });
  }
  function countDown() {
    // SpriteCloset::RunAlways plays the case sound for a slot whose count is 1 and draws the slot again, then lowers
    // each count.
    countTimer = null;
    counts.forEach((count, slot) => {
      if (count === 1) dispatch("babyz-record-cabinet");
      counts[slot] = Math.max(count - 1, 0);
    });
    refreshCabinet();
    if (counts.some(Boolean)) countTimer = clock.setTimeout(countDown, UPDATE);
  }
  function place(record, [x, y]) {
    record.at = [x, y];
    record.node.setAttribute("transform", `translate(${x} ${y})`);
  }
  function show(record, frame) {
    // A frame on the player carries the offset that centres it there.
    const index = Array.isArray(frame) ? frame[0] : frame;
    if (Array.isArray(frame)) place(record, frame.slice(1));
    record.frame = index;
    record.use.setAttribute("href", `#record-${record.color}-${index}`);
  }
  function drawnRect(record) {
    const [x, y, w, h] = rects[record.frame];
    return [record.at[0] + x, record.at[1] + y, record.at[0] + x + w, record.at[1] + y + h];
  }
  function play(record, frames, then) {
    // One frame each update, then the next group.
    clock.clearTimeout(record.timer);
    record.timer = null;
    let index = 0;
    const step = () => {
      if (index < frames.length) {
        show(record, frames[index++]);
        record.timer = clock.setTimeout(step, UPDATE);
      } else {
        record.timer = null;
        then?.();
      }
    };
    step();
  }
  function showNeedle([index, x, y]) {
    needleUse.setAttribute("href", `#record-needle-${index}`);
    needleNode.setAttribute("transform", `translate(${x} ${y})`);
  }
  const playing = () => Boolean(audio) && !audio.paused && !audio.ended;
  function needlePlays() {
    // Sprite_Record_Player_X1::RunAlways pushes Playing again when the group ends while the song plays
    // (VA 0x639707). Once the song has ended the needle keeps the group's last frame.
    clock.clearTimeout(needleTimer);
    let index = 0;
    const step = () => {
      if (index < needle.playing.length) {
        showNeedle(needle.playing[index++]);
        needleTimer = clock.setTimeout(step, UPDATE);
      } else {
        needleTimer = null;
        if (playing()) needlePlays();
      }
    };
    step();
  }
  function startPlaying() {
    // start_playing plays the scratch and the song from its start and gives the needle its Playing group
    // (VA 0x6392f8).
    dispatch("babyz-record-scratch");
    audio?.pause();
    audio = new clock.Audio(onTurntable.audio);
    audio.play().catch(error => console.warn("Family Room song:", error));
    needlePlays();
  }
  function stopPlaying() {
    // stop_playing rests the needle and stops the song (VA 0x639633).
    audio?.pause();
    audio = null;
    clock.clearTimeout(needleTimer);
    needleTimer = null;
    showNeedle(needle.resting[0]);
  }
  function putOnPlayer(record) {
    // The record shows Resting for an update, then spins through Play for as long as it stays on the player, after
    // the song's end too (Sprite_Record_X1::RunUpdate, VA 0x63b3b3).
    record.where = "player";
    record.title.textContent = "";
    onTurntable = record;
    startPlaying();
    const spin = () => play(record, onPlayer.play, spin);
    play(record, onPlayer.resting, spin);
  }
  function putAway(record) {
    // SpriteCloset::MoveAlpoInside removes the record, and its slot draws it again.
    record.where = "cabinet";
    clock.clearTimeout(record.timer);
    record.timer = null;
    shown(record.node, false);
    refreshCabinet();
  }
  function settle([x, y]) {
    // ClipToPlaypen keeps the rectangle inside the room (VA 0x6428a6-0x642996).
    const clipped = [Math.max(-rest[0], Math.min(width - rest[2], x)),
                     Math.max(-rest[1], Math.min(height - rest[3], y))];
    if (!floors?.length || !(cell > 0)) return clipped;
    // The highest horizon from the left through the right column of the rectangle, as for the Milk Bottle.
    const column = value => Math.max(0, Math.min(floors.length - 1, Math.floor(value / cell)));
    const under = floors.slice(column(clipped[0] + rest[0]), column(clipped[0] + rest[2]) + 1);
    return settledTranslation(clipped, rest, Math.max(...under));
  }
  function setDown(record, translation) {
    // DroppedS, then RestingS (Sprite_Record_X1::RunClicksDropped, VA 0x63b93d).
    record.where = "floor";
    record.title.textContent = record.banner;
    place(record, translation);
    play(record, groups.dropped, () => show(record, groups.resting[0]));
  }
  function grab(record, event, point, origin) {
    held = record;
    pointer = event.pointerId;
    from = origin;
    previous = record.at;
    handTick = -1;
    hand = previousHand = null;
    sample(event, point);
    record.where = "hand";
    record.title.textContent = "";
    scene.dataset.heldToy = "record";
    record.node.dataset.held = "true";
    clock.clearTimeout(record.timer);
    record.timer = null;
    // The hand holds the record at its hold magic (AlpoSprite::GetHoldPoint, VA 0x642140), in GrabbedS
    // (Sprite_Record_X1::RunClicksGrabbed, VA 0x63bb2e).
    show(record, groups.grabbed[0]);
    place(record, [point[0] - holdMagic[0], point[1] - holdMagic[1]]);
    shown(record.node, true);
    scene.setPointerCapture(event.pointerId);
    refreshCabinet();
    dispatch("babyz-record-pickup");
  }
  function release(event, cancel) {
    if (held === null || event.pointerId !== pointer) return;
    const record = held;
    held = pointer = null;
    delete scene.dataset.heldToy;
    delete record.node.dataset.held;
    if (cancel) {
      // A cancelled hold puts the record back where the hand took it.
      if (from === "cabinet") putAway(record);
      else if (from === "player" && !onTurntable) putOnPlayer(record);
      else setDown(record, previous);
      return;
    }
    const point = roomPoint(event) ?? hand;
    const slow = gentle(point, sample(event, point));
    // XSprite::GetDrawPoint halves the sums of the drawn rectangle's edges toward zero (VA 0x42c6f7-0x42c718).
    const [left, top, right, bottom] = drawnRect(record);
    const drawPoint = [Math.trunc((left + right) / 2), Math.trunc((top + bottom) / 2)];
    if (slow && !onTurntable && inside(player, drawPoint)) {
      putOnPlayer(record);
      return;
    }
    if (slow && inside(cabinet, drawPoint)) {
      putAway(record);
      dispatch("babyz-record-drop");
      return;
    }
    // The base drop handler plays the drop below 30 (AlpoSprite::RunClicksDropped, VA 0x641224).
    setDown(record, settle(record.at));
    if (slow) dispatch("babyz-record-drop");
  }
  scene.addEventListener("pointerdown", event => {
    // The baby's own listener, bound before this one, takes a press on the baby first, as the baby stands in front.
    if (!event.isPrimary || event.target.closest?.("input,button,.movable-toy") || held !== null ||
        scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
    const point = roomPoint(event);
    if (!point) return;
    if (event.button === 2) {
      if (onTurntable && !playing() && inside(player, point)) startPlaying();
      return;
    }
    if (event.button !== 0) return;
    // The records out of the cabinet, the last drawn first, then the cabinet's slots.
    for (const node of [...nodes].reverse()) {
      const record = byNode.get(node);
      if ((record.where === "floor" || record.where === "player") && inside(drawnRect(record), point)) {
        const origin = record.where;
        if (origin === "player") {
          onTurntable = null;
          stopPlaying();
        }
        grab(record, event, point, origin);
        return;
      }
    }
    if (!inside(cabinet, point)) return;
    const slot = slots.findIndex((rect, index) => inside(rect, point) && !counts[index] &&
      songAt(index)?.where === "cabinet");
    if (slot < 0) return;
    counts[slot] = TAKEN_UPDATES;
    if (countTimer === null) countTimer = clock.setTimeout(countDown, UPDATE);
    grab(songAt(slot), event, point, "cabinet");
  });
  scene.addEventListener("pointermove", event => {
    if (held === null || event.pointerId !== pointer) return;
    const point = roomPoint(event);
    if (!point) return;
    sample(event, point);
    place(held, [point[0] - holdMagic[0], point[1] - holdMagic[1]]);
  });
  scene.addEventListener("pointerup", event => release(event, false));
  for (const type of ["pointercancel", "lostpointercapture"]) {
    scene.addEventListener(type, event => release(event, true));
  }
  scene.addEventListener("contextmenu", event => {
    // A right press on the player belongs to the player.
    const point = roomPoint(event);
    if (point && inside(player, point)) event.preventDefault();
  });
  refreshCabinet();
}

if (typeof document !== "undefined") bindRecords(document);
