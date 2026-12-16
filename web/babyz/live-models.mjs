// The converted ball models a prepared Babyz page draws live (babyz/live-drawing.md#on-the-pages): the Nursery's
// resting dolls once, and the baby's frames that the pose view marks data-live-frame, each time the page shows one. A
// drawing goes into the element that held the prepared shapes, in their form: a path of one-pixel runs for each color,
// then each iris as a circle clipped to the pixels of its eye it shows on. So the camera, the gaze control and the
// frames' hit data work with it as they do with the prepared shapes. A frame of the high chair's ends with what it
// draws after the ball the chair's tray follows, in a group of its own, as a prepared chair frame does
// (babyz/kitchen.md#the-prepared-kitchen). The groups of live frames that the pose view leaves out the page makes
// itself, with their data worked out from the frames' ball points. A frame is drawn with the layers its place names:
// the frames that a layered action, the mouth and the brows add to it (babyz/live-drawing.md#the-layers).
import {createNativeDepthOrder, createNativeDepthOrderState, stepNativeDepthOrder, updateNativeDepthOrderGroups}
  from "../shared/renderer.js";
import {rotateRawOffset} from "../shared/texture-orientation.js";
import {afterTilt, drawBallModel, projectActorPoint, projectBallModel} from "./ball-model-drawing.mjs";

const SVG = "http://www.w3.org/2000/svg";
const short = value => (value << 16) >> 16;

// The SVG path data of runs, each [x, y, width] one pixel high, in the order of their rows and columns, as
// tools/babyz/ball_raster.py run_path writes it. Runs on consecutive rows that overlap join one outline: down along
// their right ends, back along the last run and up along their left ends, so that a fill paints exactly their pixels.
export function runPath(runs) {
  const outlines = [];
  let above = [], current = [], row = null;
  for (const run of runs) {
    const [x, y, width] = run;
    if (y !== row) {
      above = row === y - 1 ? current : [];
      current = [];
      row = y;
    }
    const joined = above.findIndex(outline => {
      const [left, , length] = outline.at(-1);
      return left < x + width && x < left + length;
    });
    const outline = joined < 0 ? [] : above.splice(joined, 1)[0];
    if (joined < 0) outlines.push(outline);
    outline.push(run);
    current.push(outline);
  }
  const pair = (x, y) => `${x}${y < 0 ? "" : " "}${y}`;
  let path = "", previous = null;
  for (const outline of outlines) {
    const [x, y, width] = outline[0], last = outline.at(-1);
    const steps = [["h", width]];
    let right = x + width;
    for (const [runX, , runWidth] of outline.slice(1)) {
      steps.push(["v", 1], ["h", runX + runWidth - right]);
      right = runX + runWidth;
    }
    steps.push(["v", 1], ["h", last[0] - right]);
    let left = last[0];
    for (let index = outline.length - 2; index >= 0; index--) {
      steps.push(["v", -1], ["h", outline[index][0] - left]);
      left = outline[index][0];
    }
    const commands = [];
    for (const [axis, length] of steps) {
      const end = commands.at(-1);
      if (end && axis === "v" && end[0] === "v" && (length > 0) === (end[1] > 0)) end[1] += length;
      else if (length) commands.push([axis, length]);
    }
    // Each closed outline leaves the current point at its start, so a later one moves relative to it.
    path += (previous === null ? `M${pair(x, y)}` : `m${pair(x - previous[0], y - previous[1])}`) +
      commands.map(([axis, length]) => axis + length).join("") + "z";
    previous = [x, y];
  }
  return path;
}

// The runs of a picture's pixels, each [x, y, width] at (left, top), by the key `keyOf` gives a pixel, row by row. A
// pixel whose key is null is left out.
function pictureRuns(width, height, left, top, keyOf) {
  const runs = new Map();
  for (let row = 0; row < height; row++) {
    let column = 0;
    while (column < width) {
      const key = keyOf(row * width + column);
      let end = column + 1;
      while (end < width && keyOf(row * width + end) === key) end++;
      if (key !== null) {
        if (!runs.has(key)) runs.set(key, []);
        runs.get(key).push([left + column, top + row, end - column]);
      }
      column = end;
    }
  }
  return runs;
}

// A picture of drawBallModel as SVG, moved by (dx, dy): a path of runs for each color, then each iris as a circle
// clipped to the pixels of its eye it shows on, its clip named `${clipId}-${eye}`. With lookAtUser each iris lies on
// its eye's center, where the prepared pictures' gaze control puts it. With overId, a picture that carries `over`
// ends with a group of that id: the colors and irises of what the picture draws after its ball, which follow those of
// the rest. Drawn whole, the markup gives the same picture, and a page draws the group again over what the original
// draws after that ball, the high chair's tray (web/babyz/entry-playback.mjs drawTray).
export function pictureMarkup(picture, {dx = 0, dy = 0, clipId = "live-eye", lookAtUser = false, overId = null} = {}) {
  const {bounds, width, height, data} = picture, left = bounds[0] + dx, top = bounds[1] + dy;
  const over = overId === null ? null : picture.over ?? null;
  // The colors and irises of the part drawn after the ball (`front`) or of the rest: all of them without `over`.
  const part = front => {
    const colors = pictureRuns(width, height, left, top, pixel =>
      data[pixel * 4 + 3] && (!over || Boolean(over.pixels[pixel]) === front) ?
        data[pixel * 4] << 16 | data[pixel * 4 + 1] << 8 | data[pixel * 4 + 2] : null);
    let markup = "";
    for (const [color, runs] of colors) {
      markup += `<path fill="#${color.toString(16).padStart(6, "0")}" d="${runPath(runs)}"/>`;
    }
    for (const iris of picture.irises) {
      if (over && over.eyes.includes(iris.eye) !== front) continue;
      const id = `${clipId}-${iris.eye}`, [x, y] = lookAtUser ? [iris.eyeX, iris.eyeY] : [iris.x, iris.y];
      const clip = pictureRuns(width, height, left, top, pixel => iris.clip[pixel] ? 1 : null).get(1) ?? [];
      // An iris with a ring carries its width: the circle's stroke, which lies inside the iris's half-width
      // (tools/babyz/pose_lines.py room_primitives).
      const ring = iris.ring ? ` stroke="${iris.ringColor}" stroke-width="${iris.ring}"` : "";
      markup += `<clipPath id="${id}"><path d="${runPath(clip)}"/></clipPath><circle data-iris="${iris.iris}" ` +
        `data-eye-center="${iris.eyeX + dx},${iris.eyeY + dy}" cx="${x + dx}" cy="${y + dy}" ` +
        `r="${iris.radius - (iris.ring ?? 0) / 2}" fill="${iris.color}"${ring} clip-path="url(#${id})"/>`;
    }
    return markup;
  };
  return over ? `${part(false)}<g id="${overId}">${part(true)}</g>` : part(false);
}

// The depth-order state of a fresh baby: InitAddedBallz gives group 0 the level 100, every other group an added ball
// names 0 and the rest -1, so that the sort takes the base balls and the added balls up to the last of group 0
// (VA 0x4840b9, MorphAddedBallz VA 0x48488c).
export function babyDepthOrder(form) {
  const groups = form.addedGroups;
  const groupActivity = Array.from({length: 16}, (_, group) => group === 0 ? 100 : groups.includes(group) ? 0 : -1);
  return updateNativeDepthOrderGroups(createNativeDepthOrderState(form.baseBallCount, form.balls.length),
                                      {groupActivity, addedGroups: groups, headBalls: []});
}

// A frame's ball records from the packed form the pages carry (tools/babyz/baby_model.py pack_frame): for each ball
// of `recorded`, in order, three signed 16-bit little-endian words of position and three signed bytes of frame angles,
// in base64. The other balls of a model of `count` have no record.
export function unpackFrame(text, recorded, count) {
  const bytes = Uint8Array.from(atob(text), character => character.charCodeAt(0));
  if (bytes.length !== 9 * recorded.length) throw new Error("A packed live frame does not hold its balls' records.");
  const view = new DataView(bytes.buffer), records = Array(count).fill(null);
  recorded.forEach((ball, place) => {
    const at = 9 * place;
    records[ball] = [view.getInt16(at, true), view.getInt16(at + 2, true), view.getInt16(at + 4, true),
                     view.getInt8(at + 6), view.getInt8(at + 7), view.getInt8(at + 8)];
  });
  return records;
}

// A layer frame's moves from the packed form the pages carry (tools/babyz/baby_model.py pack_layer): for each ball it
// moves, the ball's index as a byte and its move along X, Y and Z as three signed bytes, in base64.
export function unpackLayer(text) {
  const bytes = Uint8Array.from(atob(text), character => character.charCodeAt(0));
  if (bytes.length % 4) throw new Error("A packed layer frame does not hold whole moves.");
  const view = new DataView(bytes.buffer);
  return Array.from({length: bytes.length / 4}, (_, place) =>
    [bytes[4 * place], view.getInt8(4 * place + 1), view.getInt8(4 * place + 2), view.getInt8(4 * place + 3)]);
}

// A frame's entry with the baby's layers added (babyz/live-drawing.md#the-layers). `layers` names them as the place
// that shows the frame does: pairs "<reference>:<frame>" separated by spaces, in the order of their slots.
// XBallz::GetCartesianCoordinates adds each slot's frame to the frame below it through GenerateDiffFrame: a ball that
// the frame has elsewhere than the slot's reference frame goes that far, the move turned by the ball's own frame
// angles, which no layer changes, and its place kept in 16-bit words (VA 0x4876f4-0x4877ff, 0x4864e5-0x48669e).
// `form.layers` holds each pair's moves, unpacked the first time they are asked for and kept, and a pair it does not
// hold adds nothing. An added ball takes its base ball's record from the frame the slots give and adds its own offset
// turned by that record's angles (VA 0x487a51-0x487b07), so it moves as its base ball does, and so does the mouth's
// point: `form.layerParents` names the base ball of each. The entry's own records are left as they are.
function layeredEntry(form, entry, layers) {
  const pairs = layers ? layers.split(" ").filter(pair => form.layers?.[pair]) : [];
  if (!pairs.length) return entry;
  const frame = entry.frame.map(record => record && [...record]), moved = new Map();
  for (const pair of pairs) {
    if (typeof form.layers[pair] === "string") form.layers[pair] = unpackLayer(form.layers[pair]);
    for (const [ball, ...move] of form.layers[pair]) {
      const record = frame[ball], turned = rotateRawOffset(move, record.slice(3));
      if (!moved.has(ball)) moved.set(ball, [0, 0, 0]);
      turned.forEach((value, axis) => {
        record[axis] = short(record[axis] + value);
        moved.get(ball)[axis] += value;
      });
    }
  }
  const follow = (record, parent) => {
    const move = moved.get(parent);
    return record && move ? record.map((value, axis) => axis < 3 ? short(value + move[axis]) : value) : record;
  };
  let {mouth} = entry;
  for (const [name, parent] of Object.entries(form.layerParents ?? {})) {
    if (name === "mouth") mouth = follow(mouth, parent);
    else if (frame[name]) frame[name] = follow(frame[name], parent);
  }
  return {...entry, frame, mouth};
}

// One frame of the baby's form as a model to draw, turned by `yaw`, the rotation fudger's value in 256ths of a turn,
// with the layers `layers` added (layeredEntry) and the mouth's point where they leave it. A packed frame is unpacked
// the first time it is asked for and kept.
function babyFrameModel(form, number, yaw, layers = "") {
  const entry = form.frames[number];
  if (!entry) throw new Error(`The baby's live form holds no frame ${number}.`);
  if (typeof entry.frame === "string") entry.frame = unpackFrame(entry.frame, form.recorded, form.balls.length);
  const balls = entry.diameters ? form.balls.map((ball, index) => ({...ball, diameter: entry.diameters[index]}))
    : form.balls;
  const {frame, mouth} = layeredEntry(form, entry, layers);
  return {...form, frame, balls, yaw, mouth};
}

// One frame of the baby's form (tools/babyz/baby_model.py live_frames) drawn on the depth order the frame drawn before
// it left, or on a fresh baby's, turned by `yaw`. With `overBall` the picture carries what it draws after that ball
// (drawBallModel). With `layers` the frame is drawn with those layers added (layeredEntry).
export function drawBabyFrame(form, number, depthOrder = null, yaw = 0, overBall = null, layers = "") {
  return drawBallModel(babyFrameModel(form, number, yaw, layers), depthOrder ?? babyDepthOrder(form), overBall);
}

// The data of a frame's group that depends on where its balls lie, relative to the form's origin, as
// tools/babyz/pose_preview.py entry_pose_view writes it for a prepared group: the drawn balls deepest first from ball
// order as [ball, x, y, half-width], the center of their frame rectangle, which is their squares widened by five
// pixels, and the point of each ball `ballPoints` names by its attribute, or the points of a list of balls separated by
// spaces, as the paws' (babyz/autonomous-play.md#the-crawl). The landing ball's attribute comes with the rectangle's
// height. With `layers` the balls lie where those layers leave them (layeredEntry), as the original measures them.
export function liveFrameAttributes(form, number, ballPoints = {}, yaw = 0, layers = "") {
  const model = babyFrameModel(form, number, yaw, layers), [cx, cy] = form.origin;
  const {actor, points, halves} = projectBallModel(model);
  const order = stepNativeDepthOrder(createNativeDepthOrder(model.balls.length),
                                     {depths: points.map(point => point[2]), headBall: -1, eyeBalls: [-1, -1],
                                      mouthBalls: [-1, -1, -1, -1], threshold: 0});
  const drawn = order.filter(index => model.balls[index].shown && halves[index] > 0);
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const index of drawn) {
    const [x, y] = points[index], half = halves[index];
    [left, top] = [Math.min(left, x - half), Math.min(top, y - half)];
    [right, bottom] = [Math.max(right, x + half), Math.max(bottom, y + half)];
  }
  [left, top, right, bottom] = [left - 5, top - 5, right + 5, bottom + 5];
  const attributes = {
    "data-hit-balls": JSON.stringify(drawn.map(index => [index, points[index][0] - cx, points[index][1] - cy,
                                                         halves[index]])),
    "data-hold-center": `${Math.trunc((left + right) / 2) - cx},${Math.trunc((top + bottom) / 2) - cy}`};
  for (const [name, ball] of Object.entries(ballPoints)) {
    attributes[name] = [ball].flat().map(index => `${points[index][0] - cx},${points[index][1] - cy}`).join(" ");
    if (name === "data-landing-ball") attributes["data-frame-height"] = String(bottom - top);
  }
  // The chair uses ball 123 to measure food and drink. The page keeps its position without drawing the texture.
  const {mouth} = model;
  if (mouth) {
    const [x, y] = projectActorPoint(model, mouth, actor);
    attributes["data-suckle-ball"] = `${x - cx},${y - cy}`;
  }
  return attributes;
}

// How far the model origin moves on the screen when the baby's turn changes from `fromYaw` to `toYaw` after frame
// `number`, and frame `next` follows it. XBallz::MoveFrameRect moves the sprite's rectangle by the change in the
// frame's projected top-left, and works the frame before out again at the new frame's turn and after-tilt
// (VA 0x485102), so the rectangle keeps the top-left the frame before had at its own turn and tilt. A page that draws
// every frame about the model origin moves that origin by the difference of the frame before's top-left at the two.
// The frame before is worked out both times with the layers it was shown with, `layers`: its ball state takes the new
// one's turn and tilt and keeps its own layered slots (VA 0x485192-0x4851c2). So new layers alone move nothing.
export function turnShift(form, number, fromYaw, toYaw, next = number, layers = "") {
  if (fromYaw === toYaw && next === number) return [0, 0];
  const before = projectBallModel(babyFrameModel(form, number, fromYaw, layers)).bounds;
  const tilt = afterTilt(babyFrameModel(form, next, toYaw));
  const after = projectBallModel({...babyFrameModel(form, number, toYaw, layers), tilt}).bounds;
  return [before[0] - after[0], before[1] - after[1]];
}

// Makes the groups of the live frames the pose view leaves to the page, `form.groups` as [id, frame number, data],
// beside the first entry frame's group: each with its data, the data worked out from its frame's ball points and the
// frame's number. The playback finds them by their ids as it finds the prepared groups.
function makeLiveGroups(doc, form) {
  const parent = doc.getElementById("entry-reference-0")?.parentNode;
  if (!parent || !form.groups) return;
  const computed = new Map();
  for (const [id, number, data] of form.groups) {
    if (!computed.has(number)) computed.set(number, liveFrameAttributes(form, number, form.ballPoints));
    const group = doc.createElementNS(SVG, "g");
    group.setAttribute("id", id);
    for (const [name, value] of Object.entries({...computed.get(number), ...data})) group.setAttribute(name, value);
    group.setAttribute("data-live-frame", String(number));
    parent.append(group);
  }
}

// Puts the baby's layers where the playback reads them (web/babyz/entry-playback.mjs createFace, pushLayered): each
// layered group gets the frames of its scripts as data-poses, the scripts separated by ";", and #baby-face, a group
// made beside the first entry frame's, carries the mouth's and the brows' layer types with their scripts as data-face.
// A page whose form holds no layers gets neither, so its playback keeps none and its frames are drawn as they are.
function publishLayers(doc, form) {
  for (const [name, scripts] of Object.entries(form.layerScripts ?? {})) {
    doc.getElementById("layered-" + name)?.setAttribute("data-poses", scripts.join(";"));
  }
  const parent = doc.getElementById("entry-reference-0")?.parentNode;
  if (!form.face || !parent) return;
  const face = doc.createElementNS(SVG, "g");
  face.setAttribute("id", "baby-face");
  face.setAttribute("data-face", JSON.stringify(form.face));
  parent.append(face);
}

// Draws the page's dolls, makes the live frames' groups the pose view leaves out and follows the places that show the
// baby, a room page's #room-entry-pose and the house page's rooms: when one is given a frame the page draws live, the
// frame is drawn there on the depth order of the last frame it showed, at the turn of the place's data-turn, the
// rotation fudger's value that the playback gives the baby (babyz/autonomous-play.md#turning-back-into-the-room). A
// frame drawn at a turn carries the data its balls give at that turn. A frame the page shows prepared ends that order:
// the next live frame starts from ball order, as the prepared frames are drawn. The module runs before the playback's,
// which finds every group in place when it starts. The playback sends babyz-baby-frame, whose listener runs at once,
// when it shows a frame of its script queue: the module draws it then, so that the playback reads the frame's data at
// its turn, and answers in the event's detail how far a new turn moves the model origin (turnShift). An event whose
// detail names a group to `read` draws nothing: the module works that group's data out at the place's turn, for a
// frame the playback reads for an alignment only (babyz/autonomous-play.md#the-script-queue). The playback names the
// baby's layers in the place's data-layers (showLayers there): a live frame is drawn with them and carries its data
// with them, and is drawn again, on the order its last drawing left, when they change while it is shown.
export function bindLiveModels(doc) {
  const dolls = doc.getElementById("live-dolls");
  if (dolls) {
    const {palette, models} = JSON.parse(dolls.textContent);
    for (const group of doc.querySelectorAll("[data-live-model]")) {
      group.innerHTML = pictureMarkup(drawBallModel({...models[group.dataset.liveModel], palette}));
    }
  }
  const data = doc.getElementById("baby-live");
  if (!data) return;
  const form = JSON.parse(data.textContent), [x, y] = form.origin;
  makeLiveGroups(doc, form);
  publishLayers(doc, form);
  const gaze = doc.getElementById("pose-gaze"), shown = new Map();
  // The turn and the layers each group's data from the balls was last worked out with: turn 0 and no layer, as
  // makeLiveGroups writes it.
  const written = new WeakMap();
  const layersOf = place => place.getAttribute("data-layers") ?? "";
  // A frame of the high chair's names the ball the chair's tray is drawn after (data-tray-ball,
  // tools/babyz/pose_preview.py TRAY_BALL). Its drawing ends with what follows that ball in a group named after the
  // frame, as a prepared chair frame does, which the playback draws again over the tray.
  const markup = ({id, picture}) => pictureMarkup(picture, {dx: -x, dy: -y, clipId: `live-eye-${id}`,
                                                            lookAtUser: Boolean(gaze?.checked),
                                                            overId: `${id}-over-tray`});
  function write(group, turn, layers) {
    // The data of a live group from its frame's balls at a turn, with the layers its place names.
    const key = `${turn} ${layers}`;
    if ((written.get(group) ?? "0 ") === key) return;
    const attributes = liveFrameAttributes(form, group.dataset.liveFrame, form.ballPoints, turn, layers);
    for (const [name, value] of Object.entries(attributes)) group.setAttribute(name, value);
    written.set(group, key);
  }
  function show(place) {
    const id = place.getAttribute("href")?.slice(1) ?? "", turn = Number(place.getAttribute("data-turn") ?? 0);
    const layers = layersOf(place), last = shown.get(place);
    if (last?.id === id && last.turn === turn && last.layers === layers) return last;
    const group = doc.getElementById(id), number = group?.dataset.liveFrame;
    if (number === undefined) {
      // A prepared frame exists at turn 0 only, as it was prepared: no layer is added to it.
      const frame = {id, picture: null, turn: 0, layers};
      shown.set(place, frame);
      return frame;
    }
    write(group, turn, layers);
    const trayBall = group.dataset.trayBall === undefined ? null : Number(group.dataset.trayBall);
    const frame = {id, group, number, turn, layers,
                   picture: drawBabyFrame(form, number, last?.picture?.depthOrder, turn, trayBall, layers)};
    group.innerHTML = markup(frame);
    shown.set(place, frame);
    return frame;
  }
  doc.addEventListener("babyz-baby-frame", event => {
    // XBallz::MoveFrameRect works the frame before out again at the new frame's turn (VA 0x485102), with the layers
    // it was shown with, so a new turn moves the model origin by turnShift. The frame before a prepared frame lies at
    // turn 0.
    const {place, read} = event.detail;
    if (read !== undefined) {
      const group = doc.getElementById(read);
      if (group?.dataset.liveFrame !== undefined) {
        write(group, Number(place.getAttribute("data-turn") ?? 0), layersOf(place));
      }
      return;
    }
    const last = shown.get(place), now = show(place);
    if (last?.number !== undefined && last.turn !== now.turn) {
      event.detail.shift = turnShift(form, last.number, last.turn, now.turn, now.number ?? last.number, last.layers);
    }
  });
  // A mutation is delivered before the page draws again, so a frame is in place by the time the page shows it.
  const observer = new MutationObserver(records => records.forEach(record => show(record.target)));
  for (const place of doc.querySelectorAll("#room-entry-pose, use[data-house-baby]")) {
    observer.observe(place, {attributeFilter: ["href", "data-layers"]});
    show(place);
  }
  gaze?.addEventListener("change", () => {
    for (const frame of shown.values()) if (frame.picture) frame.group.innerHTML = markup(frame);
  });
}

if (typeof document !== "undefined") bindLiveModels(document);
