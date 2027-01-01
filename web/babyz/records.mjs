// The Family Room's records and Record Player (babyz/songs.md#the-prepared-family-room). The record cabinet shows a
// record for each song absent from this room (SpriteRecordCloset::Draw, Babyz.exe VA 0x676116), and a press on one
// puts a new record of that song in the hand (SpriteRecordCloset::RunClicks, VA 0x675366). A gentle release over the
// Record Player while it holds no record puts the record on and plays its song (Sprite_Record_Player_X1::GetDropTest,
// VA 0x6397cd, MoveAlpoInside, VA 0x6398ef), one over the cabinet puts the record away (SpriteCloset::GetDropTest,
// VA 0x6618b3, MoveAlpoInside, VA 0x6615c1). The crib and high chairs take loose records too. A press on the record on
// the player takes it off and stops the song (Sprite_Record_X1::RemInHostExtraCode, VA 0x63b595), and a right press on
// the player plays the song again once it has ended (Sprite_Record_Player_X1::RunClicks, VA 0x639b72). The preparer
// gives the geometry, the frames and the songs (tools/babyz/record_player.py). The cabinet counts its slots and scrolls
// with its buttons as every category closet does (closet.mjs).
import {TAKEN_UPDATES, UPDATE, bindCloset, createHandSampler, inside, onSceneLedge, showGrabTip} from "./closet.mjs";
import {createRecordAudio} from "./record-audio.mjs";
import {RECORDS_KEY, readRecordLibrary, sameSong} from "./record-library.mjs";
import {readRecordScore} from "./record-score.mjs";

export {inside, TAKEN_UPDATES};
export const COLORS_KEY = "babyz:Family Room:record-colors";
const PLACES_KEY = "babyz:Family Room:records";
// Bound the number of extra SVG groups a room backup can create. Each song has its own prepared group as well.
const MAX_EXTRA_DISCS = 512;

export function gentle(hand, previous) {
  // AlpoSprite::RunClicks measures the hand's move since the previous update and tries the drop tests only below 30
  // (VA 0x640903-0x640914).
  return Math.hypot(hand[0] - previous[0], hand[1] - previous[1]) < 30;
}

// Sprite_Record_X1::GetMusicStyle (VA 0x63bfcf-0x63c13b) compares the record's song file with strcmp: 1 for the songs
// to sing along to, 2 for the lullabies and 0 for any other (babyz/songs.md#what-the-baby-hears).
const SING_ALONG = ["Itsy Bitsy.mid", "London Bridge.mid", "Mary Had.mid", "Minuet G.mid", "Old MacDonald.mid",
                    "Pop Goes.mid", "Row Row.mid", "Good Fellow.mid"];
const LULLABIES = ["Brahms.mid", "Hush.mid", "Rockabye.mid", "Twinkle.mid"];
export const musicStyle = file => SING_ALONG.includes(file) ? 1 : LULLABIES.includes(file) ? 2 : 0;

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
  const home = svg.closest(".scene"), section = svg.closest("section.house-room");
  const chest = doc.getElementById("babyz-chest");
  const fridge = doc.getElementById("kitchen-fridge"), kitchen = fridge?.closest(".scene");
  const rooms = chest ? Array.from(doc.querySelectorAll(".scene")) : [home];
  const roomOf = item => item.node.closest(".scene");
  const timersOf = item => roomOf(item).babyzTimers ?? clock;
  const data = JSON.parse(source.textContent);
  const {rects, groups, onPlayer, needle, cabinet, mask, slots, columns, scroll, limit, player, holdMagic} = data;
  const cabinetButtons = Array.from(svg.querySelectorAll("[data-closet-button]"),
    node => (node.dataset.hit ?? "").split(",").map(Number)).filter(rect => rect.length === 4);
  const coveredByCabinetMask = point =>
    Boolean((mask && inside(mask, point)) || cabinetButtons.some(rect => inside(rect, point)));
  const files = data.songs.map(song => song.file);
  function readCustom() {
    try {
      const songs = readRecordLibrary(clock.localStorage?.getItem(RECORDS_KEY) ?? null);
      return new Map(songs.filter(song => !files.includes(song.file)).map(({file, bytes}) => [file, bytes]));
    } catch {
      // A damaged library must not prevent the prepared songs from playing.
      return null;
    }
  }
  let custom = readCustom() ?? new Map();
  let saved = null;
  try {
    saved = JSON.parse(clock.localStorage?.getItem(COLORS_KEY) ?? "null");
  } catch {
    // A malformed table or blocked local storage gives the songs new colours.
  }
  // Each song keeps its colour, as the original keeps the table in its data file (babyz/songs.md#the-songs).
  function songColors(previous, persist = true) {
    const table = colorTable(previous, [...files, ...custom.keys()], data.colors,
                             () => Math.floor((clock.Math ?? Math).random() * 32768));
    try {
      if (persist && JSON.stringify(table) !== JSON.stringify(previous)) {
        clock.localStorage?.setItem(COLORS_KEY, JSON.stringify(table));
      }
    } catch {
      // Storage quotas and file-origin restrictions do not affect the current visit.
    }
    return table;
  }
  let table = songColors(saved);
  const rack = svg.querySelector("[data-records]");
  const nodes = Array.from(rack.querySelectorAll("[data-record]"));
  // Keep a clean disc with the prepared toy's handling and appearance, without the embedded stock audio.
  const blank = nodes[0].cloneNode(true);
  delete blank.dataset.audio;
  let nextSong = nodes.length;
  let nextDisc = 0;
  function discFor(node, {file, banner, audio, color}) {
    // Copies share a song and a word (Record.toy RVA 0x1273), but a swat hits just one disc.
    node.id = "loose-record-" + nextDisc++;
    node.concept = 104;
    node.dataset.toySize = "100";
    return {file, banner, audio, color, node,
            use: node.querySelector("use"), title: node.querySelector("title"), where: "cabinet", frame: null,
            at: null, timer: null};
  }
  const byFile = new Map(nodes.map(node => [files[Number(node.dataset.record)], node]));
  const byNode = new Map();
  function songDisc([file, color]) {
    let node = byFile.get(file);
    if (byNode.has(node)) return byNode.get(node);
    if (!node) {
      node = blank.cloneNode(true);
      node.dataset.record = String(nextSong++);
      rack.append(node);
      byFile.set(file, node);
    }
    const banner = data.songs[files.indexOf(file)]?.banner ?? `Song: "${file.replace(/\.midi?$/i, "")}"`;
    const record = discFor(node, {file, banner, audio: node.dataset.audio, color});
    byNode.set(node, record);
    return record;
  }
  let records = table.map(songDisc);
  function takeDisc(file, allowCopies) {
    const first = byNode.get(byFile.get(file));
    if (!first || first.where === "cabinet") return first;
    if (!allowCopies || byNode.size - records.length >= MAX_EXTRA_DISCS) return;
    const node = first.node.cloneNode(true);
    // The prepared group can be in another room, falling, or packed in a restored slot. Share the song and
    // symbols without keeping another copy of a disk page's embedded FLAC in the DOM.
    delete node.dataset.audio;
    delete node.dataset.chestSlot;
    delete node.dataset.shelfSlot;
    delete node.dataset.chairSlot;
    delete node.dataset.cribX;
    node.style.translate = "";
    delete node.dataset.fall;
    shown(node, false);
    rack.append(node);
    const copy = discFor(node, first);
    byNode.set(node, copy);
    bindStorage(copy);
    return copy;
  }
  const slotNodes = Array.from(svg.querySelectorAll("[data-slot]"));
  // SpriteRecordCloset::RunClicks sets the taken slot's count to 14, and SpriteCloset::RunAlways plays the case sound
  // for a slot whose count is 1 (VA 0x660cd4). The cabinet starts at the middle of its positions
  // (SpriteRecordCloset::LoadToyzData, VA 0x675cce).
  const songName = record => record.file.replace(/\.midi?$/i, "");
  let filterPredicate = null, visibleRecords = null;
  function shownRecords() {
    return visibleRecords ?? records;
  }
  function applyRecordFilter(predicate) {
    filterPredicate = predicate;
    visibleRecords = predicate ? records.filter(record => predicate({name: songName(record)})) : null;
    return visibleRecords ? visibleRecords.length : records.length;
  }
  function cabinetRange() {
    if (!custom.size) return {limit: limit ?? 0, position: scroll};
    const steps = Math.max(0, Math.ceil(records.length / columns) - slots.length / columns + 1);
    return {limit: steps, position: Math.trunc(steps / 2)};
  }
  const closet = bindCloset(doc, svg, {
    slots, columns, ...cabinetRange(), area: cabinet, isOpen: () => !section?.hidden, refresh: () => refreshCabinet(),
    refill: () => dispatch("babyz-record-cabinet"), filter: applyRecordFilter}, clock);
  const songAt = slot => shownRecords()[closet.entryAt(slot)];
  const playerNode = svg.querySelector("[data-record-player]"), needleNode = svg.querySelector("[data-needle]");
  const body = {node: playerNode, use: playerNode.querySelector("use"), frame: data.body.groups.resting[0],
                where: "floor", timer: null, at: null};
  const arm = {node: needleNode, use: needleNode.querySelector("use"), frame: needle.resting[0], timer: null};
  const {width, height} = svg.viewBox.baseVal;
  const midpoint = ([l, t, r, b]) => [Math.trunc((l + r) / 2), Math.trunc((t + b) / 2)];
  const initialPoint = midpoint(player);
  let audio = null, onTurntable = null, nextTurn = null;
  let held = null, pointer = null, from = null, previous = null, hand = null;
  const handSampler = createHandSampler();

  // Only direct room sprites enter Host::FixZOrder. Share the cabinet's images and give each loose
  // disc its own drawing. Sprite_Record_Player_X1::Draw draws the body, disc and needle together (0x63a510).
  function travel(item, scene) {
    if (!item.view) {
      const view = item.view = svg.cloneNode(false);
      view.removeAttribute("id");
      view.dataset.recordLayer = "";
      view.babyzRecordRect = () => drawnRect(item);
      view.append(item.node);
    }
    if (roomOf(item) !== scene) scene.append(item.view);
  }
  travel(body, home);
  const turntable = rack.cloneNode(false);
  body.view.append(turntable, needleNode);
  const stored = place => place === "chest" || place === "shelf";
  const playerHere = scene => !stored(body.where) && roomOf(body) === scene;
  function roomPoint(event, scene) {
    // On a first trip the chest can be the only drawing here with the room's coordinate system.
    const view = scene === home ? svg : scene.querySelector("[data-record-layer]") ?? chest;
    const matrix = view?.getScreenCTM();
    if (!matrix) return null;
    const point = view.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix.inverse());
    return [Math.floor(local.x), Math.floor(local.y)];
  }
  function sample(event, point) {
    hand = point;
    return handSampler.sample(event, point);
  }
  function dispatch(type, node = svg) {
    node.dispatchEvent(new CustomEvent(type, {bubbles: true}));
  }
  // Both music toys call AlpoSprite's hand handlers (0x63bb49, 0x63b95a, 0x639feb, 0x63a13d).
  function handEvent(event, record) {
    doc.dispatchEvent(new CustomEvent("babyz-event-to-all", {detail: {event, toy: record.node, fromHand: true}}));
  }
  function available(slot) {
    const song = songAt(slot);
    if (!song || closet.counts[slot]) return false;
    // SpriteCloset::toy_can_be_instantiated (0x6605f7) searches the current room and child hosts. The chest
    // travels to the Family Room even when a packed disc's SVG group still belongs to the room it left.
    for (const record of byNode.values()) {
      if (record.file !== song.file || record.where === "cabinet") continue;
      const item = record === onTurntable ? body : record;
      if (item.node.dataset.chestSlot !== undefined || roomOf(item) === home) return false;
    }
    return song.where === "cabinet" || byNode.size - records.length < MAX_EXTRA_DISCS;
  }
  // SpriteRecordCloset::check_run_over_rect (0x675aaa–0x675cbe) checks the whole slot, its refill count
  // and whether the song can come out. Keep the name current if the catalogue changes under a still pointer.
  let overSlot = -1, label = "";
  function nameSong(song) {
    const text = song?.banner ?? "";
    if (label === text) return;
    label = text;
    doc.dispatchEvent(new CustomEvent("babyz-record-label", {detail: text}));
  }
  function leaveSlot() {
    if (overSlot < 0) return;
    overSlot = -1;
    nameSong(null);
  }
  if (section) {
    home.addEventListener("pointermove", event => {
      if (!event.isPrimary || held) return;
      if (section.hidden || event.buttons || event.pointerType === "touch" || home.dataset.heldToy ||
          event.target.closest?.("input,button,.movable-toy,[data-record-layer]")) return leaveSlot();
      const point = roomPoint(event, home);
      const slot = point && inside(cabinet, point) && !coveredByCabinetMask(point) ? closet.claim(point) : -1;
      if (slot < 0 || home.querySelector('[data-held="true"]')) return leaveSlot();
      overSlot = slot;
      nameSong(available(slot) ? songAt(slot) : null);
    });
    for (const type of ["pointerleave", "pointercancel", "pointerdown"]) {
      home.addEventListener(type, event => { if (event.isPrimary) leaveSlot(); });
    }
    doc.addEventListener("babyz-room-enter", leaveSlot);
    doc.addEventListener("babyz-house-visit", leaveSlot);
  }
  function refreshCabinet() {
    // The banner names the song the slot shows (SpriteRecordCloset::check_run_over_rect, VA 0x675aaa).
    slotNodes.forEach((node, slot) => {
      const visible = available(slot);
      shown(node, visible);
      if (songAt(slot)) node.querySelector("use").href.baseVal = `#record-away-${songAt(slot).color}`;
      node.querySelector("title").textContent = visible ? songAt(slot).banner : "";
      if (slot === overSlot) nameSong(visible ? songAt(slot) : null);
    });
  }
  function place(record, [x, y]) {
    record.node.setAttribute("transform", `translate(${x} ${y})`);
  }
  const translationOf = record =>
    /^translate\((\S+) (\S+)\)$/.exec(record.node.getAttribute("transform")).slice(1).map(Number);
  const homePosition = translationOf(body);
  // Draw moves both attachments with the player's current midpoint (VA 0x63a534, 0x63a645). Their prepared offsets
  // refer to the initial midpoint. FixRects copies the current body rectangle to the drop target (VA 0x639a65).
  function attach(part, [, x, y]) {
    const [cx, cy] = midpoint(player);
    place(part, [x + cx - initialPoint[0], y + cy - initialPoint[1]]);
  }
  function movePlayer() {
    player.splice(0, 4, ...drawnRect(body));
    playerNode.dataset.drawRect = player.join(",");
    attach(arm, arm.frame);
    if (onTurntable) attach(onTurntable, onTurntable.mounted);
  }
  function show(record, frame) {
    // Only a numeric frame can select a local SVG symbol.
    const index = Array.isArray(frame) ? frame[0] : frame;
    if (!Number.isSafeInteger(index) || index < 0) return;
    if (record === arm) {
      if (!Array.isArray(frame)) return;
      arm.frame = frame;
      arm.use.href.baseVal = `#record-needle-${index}`;
      attach(arm, frame);
    } else if (record === body) {
      if (!Object.hasOwn(data.body.rects, index)) return;
      body.frame = index;
      body.use.href.baseVal = `#record-player-${index}`;
      if (held !== body) place(body, clipRecord(body, translationOf(body), data.body.rects[index]));
      movePlayer();
    } else {
      if (!Object.hasOwn(rects, index)) return;
      if (Array.isArray(frame)) {
        record.mounted = frame;
        attach(record, frame);
      }
      record.frame = index;
      record.use.href.baseVal = `#record-${record.color}-${index}`;
      // A seated baby can look at any occupied place, even when the toy is too big to pick up.
      const [x, y, w, h] = rects[index];
      record.node.dataset.drawRect = [x, y, x + w, y + h].join(",");
      if (record.where === "fixture") positionDisc(record, index);
      else if (held !== record && record.where === "floor") {
        place(record, clipRecord(record, translationOf(record), rects[index]));
      }
    }
  }
  function frameRect(record) {
    if (record !== arm) return (record === body ? data.body.rects : rects)[record.frame];
    // The needle has no separate hand control. Its SVG frame supplies the bounds for the car.
    const frame = doc.getElementById(`record-needle-${arm.frame[0]}`);
    return ["x", "y", "width", "height"].map(name => Number(frame.getAttribute(name)));
  }
  function drawnRect(record) {
    const [x, y, w, h] = frameRect(record), [left, top] = translationOf(record);
    return [left + x, top + y, left + x + w, top + y + h];
  }
  function play(record, frames, then) {
    // One frame each update, then the next group.
    timersOf(record).clearTimeout(record.timer);
    record.timer = null;
    let index = 0;
    const step = () => {
      if (index < frames.length) {
        show(record, frames[index++]);
        record.timer = timersOf(record).setTimeout(step, UPDATE);
      } else {
        record.timer = null;
        then?.();
      }
    };
    if (record === onTurntable) nextTurn = step;
    step();
  }
  // Stock audio can clear paused while still loading. Keep a second press from
  // restarting it, but let babies hear it only after the browser starts playback.
  let announced = false;
  const requested = () => Boolean(audio) && (audio.playing ?? (!audio.paused && !audio.ended));
  const playing = () => announced && requested();
  // The player sends events about itself to every character with the empty sprite as the second sprite, which entry
  // playback gives the baby of the room the player is in (web/babyz/entry-playback.mjs pushed). Its draw point is the
  // middle of its drawn rectangle (XSprite::GetDrawPoint, VA 0x42c6e0). The event carries the player as its sprite,
  // for the baby's music goal: its adjective 2, toy type 47, its drawn rectangle, whether its song plays (GetPlaying,
  // slot +0x3f4, VA 0x639f25) and the music style of the record on it, null without one (GetRecordOnPlayer, slot
  // +0x3f0, VA 0x554cd0, and the record's GetMusicStyle, slot +0x3f0).
  const sprite = {type: 47, concept: 104, toy: playerNode, rect: player, playing, inContainer: () => stored(body.where),
                  song: () => onTurntable?.file, style: () => onTurntable ? musicStyle(onTurntable.file) : null};
  playerNode.addEventListener("babyz-toy-sprite", event => { event.detail.sprite = sprite; });
  const push = event => playerNode.dispatchEvent(new CustomEvent("babyz-event-to-all", {
    bubbles: true, detail: {event, at: midpoint(player), sprite}}));
  // Sprite_Record_Player_X1::RunUpdate sends event 13 while the song plays, in each update whose number the game's
  // count divides by 98 (VA 0x639b14-0x639b4e). Only the room the player is in runs its update (Oberon::Run,
  // VA 0x5f3287). A standalone room without a house clock counts from the start of the song.
  const house = doc.getElementById("babyz-storage");
  house?.addEventListener?.("babyz-record-beat", () => {
    if (playing() && !playerNode.closest("[hidden]")) push(13);
  });
  let updates = 0, updateTimer = null;
  function playerUpdate() {
    updateTimer = playing() ? clock.setTimeout(playerUpdate, UPDATE) : null;
    if (updateTimer && ++updates % 98 === 0 && !playerNode.closest("[hidden]")) push(13);
  }
  function needlePlays() {
    // Sprite_Record_Player_X1::RunAlways pushes Playing again when the group ends while the song plays
    // (VA 0x639707). Once the song has ended the needle keeps the group's last frame.
    play(arm, needle.playing, () => {
      if (playing()) needlePlays();
    });
  }
  function startPlaying() {
    // start_playing plays the scratch and the song from its start and gives the needle its Playing group
    // (VA 0x6392f8).
    dispatch("babyz-record-scratch", playerNode);
    audio?.pause();
    announced = false;
    const bytes = custom.get(onTurntable.file);
    audio = bytes ? createRecordAudio(readRecordScore(bytes), clock) : new clock.Audio(onTurntable.audio);
    doc.dispatchEvent(new CustomEvent("babyz-audio", {detail: {audio, group: "music"}}));
    const track = audio;
    clock.clearTimeout(updateTimer);
    updateTimer = null;
    updates = 0;
    // The MIDI adapter emits play only after its audio context has resumed.
    // Stock media emits playing again after buffering, still for the same song.
    track.addEventListener(bytes ? "play" : "playing", () => {
      if (audio !== track || !requested()) return;
      announced = true;
      announceSong();
    }, {once: true});
    track.play().catch(error => {
      if (audio === track) stopPlaying();
      if (error.name !== "AbortError") console.warn("Family Room song:", error);
    });
  }
  function announceSong() {
    needlePlays();
    // It then sends event 17 about the player (VA 0x639615-0x639627).
    push(17);
    if (!house?.shellFrame) updateTimer = clock.setTimeout(playerUpdate, UPDATE);
  }
  function stopPlaying() {
    // stop_playing rests the needle and stops the song (VA 0x639633).
    audio?.pause();
    audio = null;
    timersOf(arm).clearTimeout(arm.timer);
    clock.clearTimeout(updateTimer);
    arm.timer = updateTimer = null;
    show(arm, needle.resting[0]);
  }
  // Area::RealExitArea calls FixSound on each sprite (VA 0x687fd9, slot +0x26c). The player's
  // FixSound stops the song and rests the needle (VA 0x63917e). The record stays on the player.
  // Only the spin resumes on return or when unpacked. Observe the room even when the baby stayed in the Nursery.
  function quietPlayer() {
    stopPlaying();
    if (onTurntable) {
      timersOf(onTurntable).clearTimeout(onTurntable.timer);
      onTurntable.timer = null;
    }
  }
  function resumeDisc() {
    if (onTurntable?.timer === null) onTurntable.timer = timersOf(onTurntable).setTimeout(nextTurn, UPDATE);
  }
  for (const scene of rooms) {
    const area = scene.closest("section.house-room");
    if (!area || !clock.MutationObserver) continue;
    new clock.MutationObserver(() => {
      if (!onTurntable || !playerHere(scene)) return;
      if (area.hidden) quietPlayer();
      else resumeDisc();
    }).observe(area, {attributes: true, attributeFilter: ["hidden"]});
  }
  function putOnPlayer(record, playSong) {
    record.view?.remove();
    record.view = null;
    turntable.append(record.node);
    // The record shows Resting for an update, then spins through Play for as long as it stays on the player, after
    // the song's end too (Sprite_Record_X1::RunUpdate, VA 0x63b3b3).
    record.where = "player";
    record.title.textContent = "";
    record.at = null;
    record.motion = null;
    onTurntable = record;
    if (playSong) startPlaying();
    const spin = () => play(record, onPlayer.play, spin);
    play(record, onPlayer.resting, spin);
  }
  function putAway(record) {
    // SpriteCloset::MoveAlpoInside removes the record, and its slot draws it again.
    record.where = "cabinet";
    record.at = null;
    record.motion = null;
    timersOf(record).clearTimeout(record.timer);
    record.timer = null;
    record.view?.remove();
    record.view = null;
    if (record.node === byFile.get(record.file)) {
      shown(record.node, false);
      rack.append(record.node);
    } else {
      byNode.delete(record.node);
      record.node.remove();
    }
    refreshCabinet();
  }
  // Save settled positions by song file. A pickup is provisional until release, so another
  // record coming to rest during a drag must keep the held record's previous place.
  function savePlaces() {
    refreshCabinet();
    if (doc.getElementById("babyz-storage")?.dataset.roomsRestored === "true") return;
    const disc = onTurntable ?? (from === "player" ? held : null);
    const saved = {player: disc?.file ?? null, floor: []}, slots = [];
    const placed = new Set(disc ? [disc.file] : []);
    for (const record of byNode.values()) {
      const slot = record.node.dataset.chestSlot;
      if (slot !== undefined) slots.push([record.file, Number(slot)]);
      else if (record.at) {
        const location = [record.file, ...record.at];
        if (roomOf(record) !== home) location.push(roomOf(record).dataset.room);
        if (record.node.dataset.shelfSlot !== undefined) location.push(Number(record.node.dataset.shelfSlot));
        else if (record.fixture) location.push(record.fixture);
        saved.floor.push(location);
      } else continue;
      // Older saves allowed just one disc per file. Keep rejecting duplicate entries in those saves.
      if (placed.has(record.file)) saved.copies = true;
      placed.add(record.file);
    }
    if (slots.length) saved.chest = slots;
    if (playerNode.dataset.chestSlot !== undefined) saved.deck = {chest: Number(playerNode.dataset.chestSlot)};
    else if (body.at && roomOf(body) !== home) {
      saved.deck = {area: roomOf(body).dataset.room, at: body.at};
      if (playerNode.dataset.shelfSlot !== undefined) saved.deck.shelf = Number(playerNode.dataset.shelfSlot);
    }
    try {
      clock.localStorage?.setItem(PLACES_KEY, JSON.stringify(saved));
    } catch {
      // The room stays playable when the browser cannot save it.
    }
  }
  function restorePlaces() {
    let saved;
    try {
      saved = JSON.parse(clock.localStorage?.getItem(PLACES_KEY) ?? "null");
    } catch {
      return;
    }
    const roomNamed = name => rooms.find(scene => name === scene.dataset.room);
    const {area, at, chest: slot, shelf} = saved?.deck ?? {};
    const destination = roomNamed(area);
    if (destination && destination !== home && Array.isArray(at) && at.length === 2 && at.every(Number.isSafeInteger)) {
      travel(body, destination);
      body.at = clip(at, data.body.rects[body.frame]);
      place(body, body.at);
      movePlayer();
    }
    const disc = takeDisc(saved?.player, false);
    if (disc) {
      shown(disc.node, true);
      putOnPlayer(disc, false);
    }
    let rejected = false;
    const copies = saved?.copies === true;
    if (body.picture && Number.isInteger(slot) && !restoreSlot(body, slot)) rejected = true;
    if (slot === undefined && body.at && shelf !== undefined && !restoreSlot(body, shelf, "shelf")) rejected = true;
    for (const entry of Array.isArray(saved?.chest) ? saved.chest : []) {
      if (!chest || !Array.isArray(entry) || entry.length !== 2) continue;
      const record = takeDisc(entry[0], copies);
      if (record && !restoreSlot(record, entry[1])) {
        putAway(record);
        rejected = true;
      }
    }
    for (const entry of Array.isArray(saved?.floor) ? saved.floor : []) {
      if (!Array.isArray(entry) || entry.length < 3 || entry.length > 5) continue;
      const [file, x, y, area, shelf] = entry;
      const scene = entry.length === 3 ? home : roomNamed(area);
      if (!scene || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)) continue;
      const record = takeDisc(file, copies);
      if (!record) continue;
      travel(record, scene);
      record.where = "floor";
      record.title.textContent = record.banner;
      record.at = clip([x, y]);
      place(record, record.at);
      show(record, groups.resting[0]);
      shown(record.node, true);
      if (shelf?.tray !== undefined || shelf?.crib === true) {
        if (shelf.tray !== undefined && scene === kitchen && scene.dataset.chairTray && fridge.dataset.ready === undefined) {
          // Keep the claim in any intervening save. Local toys get first choice of their places.
          const pending = record.fixture = {tray: shelf.tray};
          fridge.addEventListener("babyz-chair-ready", () => {
            if (!byNode.has(record.node)) return;
            record.fixture = null;
            if (!placeDisc(record, null, pending)) savePlaces();
          }, {once: true});
        } else if (!placeDisc(record, midpoint(drawnRect(record)), shelf)) rejected = true;
      } else if (shelf !== undefined && !restoreSlot(record, shelf, "shelf")) rejected = true;
    }
    // Wait for the whole cabinet and floor before forgetting an occupied or missing slot.
    if (rejected) savePlaces();
  }
  // The player hosts its own record (MoveAlpoInside, 0x639a12). Only loose records belong to the room.
  for (const scene of rooms) scene.addEventListener("babyz-clean-up-room", ({detail}) => {
    const keepLedges = detail?.keepLedges === true;
    let changed = false;
    // CleanUpPlaypen exempts the player only in the Family Room (0x683765).
    // Its Host takes the mounted record with it (0x5e31c0). Reuse the empty
    // player at the place InitTempAlpo gives its replacement (Family Room RVA 0x2533).
    const bodyOnLedge = () => {
      if (!keepLedges || body.moving || !body.at) return false;
      const [bx, by] = body.at;
      const [fl, ft, fw, fh] = data.body.rects[body.shown] ?? [0, 0, 0, 0];
      return fw > 0 && fh > 0 && onSceneLedge(scene, [bx + fl, by + ft, bx + fl + fw, by + ft + fh]);
    };
    if (scene !== home && roomOf(body) === scene && body.where === "floor" && !bodyOnLedge()) {
      stopPlaying();
      if (onTurntable) {
        putAway(onTurntable);
        onTurntable = nextTurn = null;
      }
      body.motion?.stop();
      body.moving = false;
      timersOf(body).clearTimeout(body.timer);
      body.at = body.motion = body.timer = null;
      delete playerNode.dataset.fall;
      travel(body, home);
      place(body, homePosition);
      show(body, data.body.groups.resting[0]);
      detail.count++;
      changed = true;
    }
    for (const record of byNode.values()) {
      if (record.where !== "floor" || roomOf(record) !== scene) continue;
      if (keepLedges && !record.moving && record.at) {
        const [rx, ry] = record.at;
        const [rl, rt, rw, rh] = rects[record.shown] ?? [0, 0, 0, 0];
        if (rw > 0 && rh > 0 && onSceneLedge(scene, [rx + rl, ry + rt, rx + rl + rw, ry + rt + rh])) continue;
      }
      record.motion?.stop();
      record.moving = false;
      putAway(record);
      changed = true;
      detail.count++;
    }
    if (changed) savePlaces();
  });
  function clip([x, y], [left, top, w, h] = rects[groups.resting[0]]) {
    // ClipToPlaypen keeps the rectangle inside the room (VA 0x6428a6-0x642996).
    return [Math.max(-left, Math.min(width - left - w, x)), Math.max(-top, Math.min(height - top - h, y))];
  }
  function clipRecord(record, [x, y], [left, top, w, h] = rects[groups.resting[0]]) {
    if (!record.moving) return clip([x, y], [left, top, w, h]);
    const topLimit = roomOf(record)?.dataset?.room === "Back Yard" ? -1300 : -300;
    return [Math.max(-200 - left, Math.min(width + 200 - left - w, x)),
            Math.max(topLimit - top, Math.min(height + 200 - top - h, y))];
  }
  function setDown(record, translation) {
    record.where = record.fixture ? "fixture" : "floor";
    place(record, translation);
    if (record === body) {
      // RunClicksDropped always drops the body. A playing needle keeps its own animation (VA 0x63a22c).
      play(body, data.body.groups.dropped, () => show(body, data.body.groups.resting[0]));
      if (!playing()) play(arm, needle.dropped, () => show(arm, needle.resting[0]));
    } else {
      // DroppedS, then RestingS (Sprite_Record_X1::RunClicksDropped, VA 0x63b93d).
      record.title.textContent = record.banner;
      play(record, groups.dropped, () => show(record, groups.resting[0]));
    }
  }
  // Sprite_Crib::Draw clamps each frame ten pixels inside the sides and rests it 90 pixels
  // above the bottom (0x671b00–0x671cbc). The Kitchen positions each frame on its own tray.
  function positionDisc(record, frame) {
    const scene = roomOf(record), toy = record.node;
    const [x, y, w, h] = rects[frame];
    if (toy.dataset.cribX !== undefined) {
      const [left, , right, bottom] = scene.dataset.cribDrop.split(",").map(Number);
      const half = Math.trunc(w / 2);
      const center = Math.max(left + 10 + half, Math.min(right - 10 - half, Number(toy.dataset.cribX)));
      toy.dataset.cribX = String(center);
      place(record, [center - half - x, bottom - 90 - y - h]);
    } else {
      scene.dispatchEvent(new CustomEvent("babyz-chair-position", {detail: {toy, rect: [x, y, x + w, y + h]}}));
    }
  }
  // Only the disc sets GetBaskable (0x63adaf, player 0x638cea). Use the held centre for a drop
  // and keep a resting position for saves even during DroppedS.
  function placeDisc(record, point, saved) {
    const scene = roomOf(record), toy = record.node;
    if (scene.dataset.cribDrop && (!saved || saved.crib === true)) {
      if (!inside(scene.dataset.cribDrop.split(",").map(Number), point) ||
          scene.querySelectorAll("[data-crib-x]").length >= 10) return false;
      toy.dataset.cribX = String(point[0]);
      positionDisc(record, groups.resting[0]);
      record.fixture = {crib: true};
    } else if (scene === kitchen && scene.dataset.chairTray && (!saved || Number.isInteger(saved.tray))) {
      const [x, y, w, h] = rects[groups.resting[0]];
      scene.dispatchEvent(new CustomEvent("babyz-chair-drop", {cancelable: true,
        detail: {toy, point, rect: [x, y, x + w, y + h], slot: saved?.tray}}));
      if (toy.dataset.chairSlot === undefined) return false;
      record.fixture = {tray: Number(toy.dataset.chairSlot)};
    } else return false;
    record.where = "fixture";
    record.motion = null;
    record.at = translationOf(record);
    return true;
  }
  // A record on the floor falls, rebounds and slides by the default physics of the movable toys, which it asks for
  // with babyz-toy-motion (web/babyz/intercom.mjs bindToyMotion), with the rectangle of the frame it shows.
  // Sprite_Record_X1::InitToyExtraCode gives it friction 50 and a bounce of 10, adjectives 10 and 26
  // (VA 0x63bf52-0x63bf5e, 0x63bf9a-0x63bfa6). The player has the same values (VA 0x639e0c, 0x639e54).
  // A floor contact is foley type 4, which AlpoSprite::PlayFoleySound plays
  // for the record's flavor 8 as it plays a drop (VA 0x643933-0x64395d).
  function restingPosition(record) {
    const rest = record === body ? data.body.rects[data.body.groups.resting[0]] : rects[groups.resting[0]];
    return clip(translationOf(record), rest);
  }
  function fall(record, dx, dy, unpacked = false) {
    const scene = roomOf(record);
    function saveDrop() {
      // The Family Room places its own player again on reload. Unpacking there still frees a saved chest slot.
      if (record === body && scene === home) {
        if (unpacked) savePlaces();
        return;
      }
      record.at = restingPosition(record);
      savePlaces();
    }
    const request = {
      toy: record.node, scene, width, height, dx, dy, elasticity: 10, friction: () => 50,
      bounds() {
        const [x, y, w, h] = frameRect(record);
        return {left: x, top: y, right: x + w, bottom: y + h};
      },
      // The roll callback follows each placement, including the last one in the air or on a ledge.
      roll: record === body ? movePlayer : undefined,
      contact: () => dispatch("babyz-record-drop", record.node),
      rest() {
        record.motion = null;
        record.moving = false;
        if (record === body) {
          place(body, clip(translationOf(body), data.body.rects[body.frame]));
          movePlayer();
        } else if (record.where === "floor") {
          place(record, clip(translationOf(record), rects[record.frame]));
        }
        saveDrop();
      },
    };
    doc.dispatchEvent(new CustomEvent("babyz-toy-motion", {detail: request}));
    record.motion = request.stop ? request : null;
    record.moving = Boolean(record.motion);
    // A gentle release already on the floor needs no motion timer to settle.
    if (!record.motion) request.rest();
    // Room timers pause on exit. Back Up must already see the destination while a travelling toy is in the air.
    else if (unpacked || scene !== home) saveDrop();
  }
  // The player has no UsedA. In a room SetUsed clears the holder (0x638fcc).
  // Only the swat of an offered player can take it out of the hand.
  function pushPlayer({detail}) {
    if (detail.toy !== playerNode.id || stored(body.where)) return;
    const unpacked = body.where === "hand" && stored(from);
    if (body.where === "hand") {
      if (!detail.offered || !detail.use) return;
      const scene = roomOf(body), id = pointer;
      clearHand(body, scene);
      delete playerNode.dataset.chestSlot;
      delete playerNode.dataset.shelfSlot;
      setDown(body, translationOf(body));
      if (scene.hasPointerCapture?.(id)) scene.releasePointerCapture(id);
    }
    body.motion?.stop();
    body.moving = false;
    fall(body, detail.dx, detail.dy, unpacked);
  }
  doc.addEventListener("babyz-toy-swat", pushPlayer);
  doc.addEventListener("babyz-toy-nudge", pushPlayer);
  doc.addEventListener("babyz-toy-swat", ({detail}) => {
    // Sprite_Record_X1::SetUsed returns without releasing the hand (0x63bcfa).
    const disc = byNode.get(doc.getElementById(detail.toy));
    if (disc?.where !== "floor") return;
    disc.motion?.stop();
    disc.moving = false;
    fall(disc, detail.dx, detail.dy);
  });
  function hold(record, point) {
    const [x, y] = record === body ? data.body.holdMagic : holdMagic;
    place(record, [point[0] - x, point[1] - y]);
    if (record === body) movePlayer();
  }
  function grab(record, event, point, origin) {
    // The hand stops a record that moves.
    record.motion?.stop();
    record.moving = false;
    held = record;
    pointer = event.pointerId;
    from = origin;
    previous = translationOf(record);
    if (record.fixture) {
      delete record.node.dataset.cribX;
      delete record.node.dataset.chairSlot;
      record.node.style.translate = "";
    }
    handSampler.reset();
    hand = null;
    sample(event, point);
    record.where = "hand";
    const scene = roomOf(record), timers = timersOf(record);
    travel(record, scene);
    scene.dataset.heldToy = record.node.id;
    showGrabTip(doc, record.node, record.banner);
    if (record !== body) record.node.babyzGrip = {held: true};
    record.node.dataset.held = "true";
    timers.clearTimeout(record.timer);
    record.timer = null;
    if (record === body) {
      // The player's GrabbedA leaves a playing needle alone (VA 0x63a08f).
      show(body, data.body.groups.grabbed[0]);
      if (!playing()) {
        timers.clearTimeout(arm.timer);
        arm.timer = null;
        show(arm, needle.grabbed[0]);
      }
    } else {
      record.title.textContent = "";
      show(record, groups.grabbed[0]);
    }
    hold(record, point);
    // RunUpdate checks GetGrabbed, excludes a mounted record and tests the pointer against the drawn
    // rectangle (0x63b3e5–0x63b4c5). GrabbedS keeps the same point under the pointer until release.
    if (section && record !== body && inside(drawnRect(record), point)) nameSong(record);
    shown(record.node, true);
    scene.setPointerCapture(event.pointerId);
    refreshCabinet();
    dispatch("babyz-record-pickup", record.node);
    handEvent(2, record);
  }
  function displayItem(item, visible) {
    shown(item.node, visible);
    if (item === body) {
      shown(needleNode, visible);
      if (onTurntable) shown(onTurntable.node, visible);
    }
  }
  // A record on the player stays in the player's Host when the player goes into storage. The hand calls the
  // player's on_move_into_alpo_sprite (0x640afc, 0x639169), which stops the music without removing that record.
  function pack(item, slot, key = "chest") {
    if (item === body) quietPlayer();
    item.where = key;
    item.motion = null;
    item.moving = false;
    if (key === "chest") item.at = null;
    item.node.dataset[key + "Slot"] = String(slot);
    displayItem(item, false);
  }
  function restoreSlot(item, slot, key = "chest") {
    if (!item.picture || !Number.isInteger(slot) || slot < 0) return false;
    if (key === "shelf" && roomOf(item) !== kitchen) return false;
    // Each container checks its own capacity and the other toys sharing its slots. If it binds later it requests a sync.
    const container = key === "chest" ? chest : fridge;
    if (container.dataset.ready !== undefined) {
      const detail = {slot, toy: item.node, kind: item.kind, frame: item.picture, accepted: false};
      item.node.dispatchEvent(new CustomEvent("babyz-" + key + "-restore", {bubbles: true, detail}));
      if (!detail.accepted) return false;
    }
    pack(item, slot, key);
    return true;
  }
  function leaveStorage(item, scene) {
    delete item.node.dataset.chestSlot;
    delete item.node.dataset.shelfSlot;
    travel(item, scene);
    displayItem(item, true);
    if (item === body) resumeDisc();
    const [x, y, w, h] = item === body ? data.body.rects[data.body.groups.resting[0]] : rects[groups.resting[0]];
    setDown(item, [Math.trunc((width - w) / 2) - x, Math.trunc((height - h) / 2) - y]);
    fall(item, 0, 0, true);
  }
  function bindStorage(item) {
    if (!chest) return;
    item.kind = "record-" + (item === body ? "player" : item.color);
    item.picture = doc.getElementById("chest-picture-" + item.kind)?.firstElementChild;
    if (!item.picture) return;
    for (const key of ["chest", "shelf"]) {
      item.node.addEventListener("babyz-" + key + "-sync", () => {
        if (restoreSlot(item, Number(item.node.dataset[key + "Slot"]), key)) return;
        delete item.node.dataset[key + "Slot"];
        if (item === body || key === "shelf") {
          item.where = "floor";
          displayItem(item, true);
          if (item === body) resumeDisc();
        } else putAway(item);
        savePlaces();
      });
      item.node.addEventListener("babyz-" + key + "-take", ({detail}) => {
        if (item.where !== key || held) return;
        const point = roomPoint(detail.pointer, detail.scene);
        if (!point) return;
        travel(item, detail.scene);
        // Keep the slot until release so a cancelled grab and an intervening save both preserve it.
        displayItem(item, true);
        grab(item, detail.pointer, point, key);
        if (item === body) resumeDisc();
        detail.taken = true;
      });
    }
    item.node.addEventListener("babyz-chest-transfer", ({detail}) => {
      if (detail.slot === null) return leaveStorage(item, detail.scene);
      item.node.dataset.chestSlot = String(detail.slot);
      savePlaces();
    });
  }
  for (const item of [body, ...records]) bindStorage(item);
  let wasPlaying = false;
  function clearHand(record, scene) {
    held = pointer = null;
    nameSong(null);
    delete scene.dataset.heldToy;
    delete record.node.dataset.held;
    if (record.node.babyzGrip) record.node.babyzGrip.held = false;
    delete record.node.babyzGrip;
  }
  function release(event, cancel) {
    if (held === null || event.pointerId !== pointer) return;
    const record = held, scene = roomOf(record);
    clearHand(record, scene);
    if (cancel) {
      // A cancelled hold puts the record back where the hand took it, where a motion that the grab held goes on.
      if (stored(from)) {
        if (!restoreSlot(record, Number(record.node.dataset[from + "Slot"]), from)) leaveStorage(record, scene);
      } else if (record === body) {
        body.where = "floor";
        place(body, previous);
        show(body, data.body.groups.resting[0]);
        if (!playing()) show(arm, needle.resting[0]);
        if (body.motion) {
          body.moving = true;
          body.motion.resume();
        }
      } else if (from === "fixture") {
        const saved = record.fixture;
        record.fixture = null;
        record.where = "floor";
        record.title.textContent = record.banner;
        place(record, record.at);
        show(record, groups.resting[0]);
        if (!placeDisc(record, midpoint(drawnRect(record)), saved)) savePlaces();
      } else if (from === "cabinet") putAway(record);
      else if (from === "player" && !onTurntable) putOnPlayer(record, wasPlaying);
      else {
        setDown(record, previous);
        if (record.motion) {
          record.moving = true;
          record.motion.resume();
        }
      }
      return;
    }
    delete record.node.dataset.chestSlot;
    delete record.node.dataset.shelfSlot;
    record.fixture = null;
    const point = roomPoint(event, scene) ?? hand;
    const prior = sample(event, point), slow = gentle(point, prior);
    // XSprite::GetDrawPoint halves the sums of the drawn rectangle's edges toward zero (VA 0x42c6f7-0x42c718).
    const rect = drawnRect(record), drawPoint = midpoint(rect);
    if (record !== body && slow && playerHere(scene) && !onTurntable && inside(player, drawPoint)) {
      putOnPlayer(record, true);
      savePlaces();
      return;
    }
    if (slow && record.picture) {
      const detail = {toy: record.node, frame: record.picture, point: drawPoint, hand: point};
      doc.dispatchEvent(new CustomEvent("babyz-chest-drop", {detail}));
      if (detail.slot !== undefined) {
        pack(record, detail.slot);
        savePlaces();
        return;
      }
    }
    // Sprite_Pill::GetDropTest answers 1 for either music sprite (0x6a5974). The last
    // drawn pillow presses first and stops the remaining drop tests, but the toy still falls.
    let pillow;
    if (slow) {
      const onto = [];
      record.node.dispatchEvent(new CustomEvent("babyz-pillow-drop", {bubbles: true, detail: {toy: record.node, rect, onto}}));
      const level = hit => Number(hit.toy.ownerSVGElement.style.zIndex);
      pillow = onto.sort((a, b) => level(a) - level(b)).at(-1);
      pillow?.press();
    }
    if (slow && !pillow && record.picture && scene === kitchen) {
      const request = {kind: record.kind, roomToy: record.node, point: drawPoint, hand: point, scene};
      record.node.dispatchEvent(new CustomEvent("babyz-closet-drop", {bubbles: true, cancelable: true, detail: request}));
      if (request.shelf !== undefined) {
        // If a layout loses the shelf, restore the toy in the Kitchen at the point of release.
        record.at = restingPosition(record);
        pack(record, request.shelf, "shelf");
        savePlaces();
        dispatch("babyz-record-drop", record.node);
        return;
      }
    }
    if (record !== body && slow && !pillow && scene === home && inside(cabinet, drawPoint)) {
      dispatch("babyz-record-drop", record.node);
      putAway(record);
      savePlaces();
      return;
    }
    // The base drop handler plays the drop below 30 (AlpoSprite::RunClicksDropped, VA 0x641224). The record falls from
    // where the hand let it go with the hand's move since the previous update (RunClicks, VA 0x640873).
    const at = translationOf(record);
    if (record !== body && slow && !pillow) placeDisc(record, drawPoint);
    setDown(record, record.fixture ? record.at : record === body ? at : clip(at));
    if (slow) dispatch("babyz-record-drop", record.node);
    if (record.fixture) return savePlaces();
    handEvent(slow ? 3 : 5, record);
    fall(record, point[0] - prior[0], point[1] - prior[1], stored(from));
  }
  function press(scene, event) {
    // The baby's listener runs first and leaves a press on a record in front to this handler.
    if (!event.isPrimary || event.target.closest?.("input,button,.movable-toy") || held !== null ||
        scene.dataset.heldToy || scene.querySelector('[data-held="true"]')) return;
    const point = roomPoint(event, scene);
    const button = event.babyzRightTap ? 2 : event.button;
    if (!point || (button !== 0 && button !== 2)) return;
    // The last drawn sprite gets the first try. The player offers its mounted disc before its body.
    const layers = Array.from(scene.querySelectorAll("[data-record-layer]"));
    const level = view => Number(view.style.zIndex);
    for (const view of layers.sort((a, b) => level(a) - level(b)).reverse()) {
      const item = view === body.view ? body : byNode.get(view.firstElementChild);
      if (stored(item.where)) continue;
      const mounted = item === body && onTurntable && inside(drawnRect(onTurntable), point);
      if (!mounted && !inside(drawnRect(item), point)) continue;
      if (button === 2) {
        if (item === body && onTurntable && !requested() && inside(player, point)) startPlaying();
        return;
      }
      const record = mounted ? onTurntable : item;
      if (mounted) {
        wasPlaying = requested();
        onTurntable = nextTurn = null;
        stopPlaying();
      }
      grab(record, event, point, record.where);
      return;
    }
    if (button !== 0 || scene !== home || !inside(cabinet, point) || coveredByCabinetMask(point)) return;
    const slot = slots.findIndex((rect, index) => inside(rect, point) && available(index));
    if (slot < 0) return;
    const record = takeDisc(songAt(slot).file, true);
    closet.take(slot);
    grab(record, event, point, "cabinet");
  }
  for (const scene of rooms) {
    // The car's GetHostList(8) visits the player's needle and mounted disc (host mode 3, 0x639198).
    // Player and disc have size 100 (0x639de8, 0x63bf2e). Water and wall drops (0x697b97, 0x6a2e12)
    // check only direct room toys, so the player's children don't extend its rectangle.
    function targets({detail: {rect: [l, t, r, b], under, hits, blockers}}) {
      function check(node, [left, top, right, bottom]) {
        if (left >= r || top >= b || right <= l || bottom <= t) return false;
        if (hits) hits.push({toy: node, size: 100});
        else (under ?? blockers).push(node);
        return true;
      }
      if (playerHere(scene) && (hits || body.where === "floor")) {
        const onBody = check(playerNode, player);
        if (hits && !onBody) check(playerNode, drawnRect(arm));
      }
      for (const record of byNode.values()) {
        const extra = hits && (record.where === "hand" || record.where === "fixture" ||
          record.where === "player" && playerHere(scene));
        if ((record.where === "floor" || extra) && roomOf(record) === scene) check(record.node, drawnRect(record));
      }
    }
    scene.addEventListener("babyz-toy-bump", targets);
    scene.addEventListener("babyz-toy-pour", targets);
    scene.addEventListener("babyz-wall-test", targets);
    scene.addEventListener("pointerdown", event => press(scene, event));
    scene.addEventListener("pointermove", event => {
      if (held === null || event.pointerId !== pointer) return;
      const point = roomPoint(event, scene);
      if (!point) return;
      sample(event, point);
      hold(held, point);
    });
    scene.addEventListener("pointerup", event => release(event, false));
    for (const type of ["pointercancel", "lostpointercapture"]) {
      scene.addEventListener(type, event => release(event, true));
    }
    scene.addEventListener("contextmenu", event => {
      const point = roomPoint(event, scene);
      if (point && playerHere(scene) && inside(player, point)) event.preventDefault();
    });
  }
  function removeDisc(record) {
    if (record === onTurntable) {
      stopPlaying();
      onTurntable = nextTurn = null;
    }
    if (record === held) {
      const scene = roomOf(record), id = pointer;
      clearHand(record, scene);
      from = null;
      if (scene.hasPointerCapture?.(id)) scene.releasePointerCapture(id);
    }
    if (stored(record.where)) {
      record.node.dispatchEvent(new CustomEvent("babyz-" + record.where + "-remove", {
        bubbles: true, detail: {toy: record.node}}));
    }
    record.motion?.stop();
    timersOf(record).clearTimeout(record.timer);
    record.view?.remove();
    record.node.remove();
    byNode.delete(record.node);
    byFile.delete(record.file);
  }
  function refreshSongs(persist) {
    const next = readCustom();
    if (!next) return;
    // A song can have copies in several rooms. Leave every other disc where it is, including a disc in the hand.
    const removed = new Set();
    for (const [file, bytes] of custom) {
      if (!sameSong(bytes, next.get(file))) removed.add(file);
    }
    for (const record of byNode.values()) if (removed.has(record.file)) removeDisc(record);
    custom = next;
    table = songColors(table, persist);
    records = table.map(entry => {
      const added = !byFile.has(entry[0]);
      const record = songDisc(entry);
      if (added) bindStorage(record);
      return record;
    });
    const range = cabinetRange();
    closet.limit = range.limit;
    closet.start = range.position;
    if (filterPredicate) {
      closet.updateFilterCount(applyRecordFilter(filterPredicate));
      refreshCabinet();
    } else {
      closet.reset();
    }
    closet.resume();
    if (persist && removed.size) removeSavedDiscs(removed);
  }
  // Only clear the removed songs. Another tab may have moved the player or a different record.
  function removeSavedDiscs(removed) {
    if (doc.getElementById("babyz-storage")?.dataset.roomsRestored === "true") return;
    try {
      const prior = clock.localStorage?.getItem(PLACES_KEY);
      if (!prior) return;
      const saved = JSON.parse(prior);
      if (!Array.isArray(saved?.floor)) return;
      if (removed.has(saved.player)) saved.player = null;
      const keep = row => !removed.has(row?.[0]);
      saved.floor = saved.floor.filter(keep);
      if (Array.isArray(saved.chest)) {
        saved.chest = saved.chest.filter(keep);
        if (!saved.chest.length) delete saved.chest;
      }
      if (!saved.chest && !saved.floor.length) delete saved.copies;
      const text = JSON.stringify(saved);
      if (text !== prior) clock.localStorage.setItem(PLACES_KEY, text);
    } catch {
      // The cabinet still drops missing songs when reopening the room.
    }
  }
  doc.addEventListener("babyz-records-changed", () => refreshSongs(true));
  // Another tab writes its own colours and placements. Never replace them with this room's copy.
  clock.addEventListener?.("storage", event => {
    if (event.key === RECORDS_KEY || event.key === null) refreshSongs(false);
  });
  restorePlaces();
  refreshCabinet();
}

if (typeof document !== "undefined") bindRecords(document, document.babyzSimClock ?? globalThis);
