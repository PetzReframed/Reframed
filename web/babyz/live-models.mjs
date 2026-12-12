// The converted ball models a prepared Babyz page draws live (babyz/live-drawing.md#on-the-pages): the Nursery's
// resting dolls once, and the baby's frames that the pose view marks data-live-frame, each time the page shows one. A
// drawing goes into the element that held the prepared shapes, in their form: a path of one-pixel runs for each color,
// then each iris as a circle clipped to the pixels of its eye it shows on. So the camera, the gaze control and the
// frames' hit data work with it as they do with the prepared shapes.
import {createNativeDepthOrderState, updateNativeDepthOrderGroups} from "../shared/renderer.js";
import {drawBallModel} from "./ball-model-drawing.mjs";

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
// its eye's center, where the prepared pictures' gaze control puts it.
export function pictureMarkup(picture, {dx = 0, dy = 0, clipId = "live-eye", lookAtUser = false} = {}) {
  const {bounds, width, height, data} = picture, left = bounds[0] + dx, top = bounds[1] + dy;
  const colors = pictureRuns(width, height, left, top, pixel => data[pixel * 4 + 3] ?
    data[pixel * 4] << 16 | data[pixel * 4 + 1] << 8 | data[pixel * 4 + 2] : null);
  let markup = "";
  for (const [color, runs] of colors) {
    markup += `<path fill="#${color.toString(16).padStart(6, "0")}" d="${runPath(runs)}"/>`;
  }
  for (const iris of picture.irises) {
    const id = `${clipId}-${iris.eye}`, [x, y] = lookAtUser ? [iris.eyeX, iris.eyeY] : [iris.x, iris.y];
    const clip = pictureRuns(width, height, left, top, pixel => iris.clip[pixel] ? 1 : null).get(1) ?? [];
    markup += `<clipPath id="${id}"><path d="${runPath(clip)}"/></clipPath><circle data-iris="${iris.iris}" ` +
      `data-eye-center="${iris.eyeX + dx},${iris.eyeY + dy}" cx="${x + dx}" cy="${y + dy}" r="${iris.radius}" ` +
      `fill="${iris.color}" clip-path="url(#${id})"/>`;
  }
  return markup;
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

// One frame of the baby's form (tools/babyz/baby_model.py live_frames) drawn on the depth order the frame drawn before
// it left, or on a fresh baby's.
export function drawBabyFrame(form, number, depthOrder = null) {
  const entry = form.frames[number];
  if (!entry) throw new Error(`The baby's live form holds no frame ${number}.`);
  const balls = entry.diameters ? form.balls.map((ball, index) => ({...ball, diameter: entry.diameters[index]}))
    : form.balls;
  return drawBallModel({...form, frame: entry.frame, balls}, depthOrder ?? babyDepthOrder(form));
}

// Draws the page's dolls and follows the places that show the baby, a room page's #room-entry-pose and the house
// page's rooms: when one is given a frame the page draws live, the frame is drawn there on the depth order of the last
// frame it showed. A frame the page shows prepared ends that order: the next live frame starts from ball order, as the
// prepared frames are drawn.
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
  const gaze = doc.getElementById("pose-gaze"), shown = new Map();
  const markup = ({id, picture}) => pictureMarkup(picture, {dx: -x, dy: -y, clipId: `live-eye-${id}`,
                                                            lookAtUser: Boolean(gaze?.checked)});
  function show(place) {
    const id = place.getAttribute("href")?.slice(1) ?? "", last = shown.get(place);
    if (last?.id === id) return;
    const group = doc.getElementById(id), number = group?.dataset.liveFrame;
    if (number === undefined) {
      shown.set(place, {id, picture: null});
      return;
    }
    const frame = {id, group, picture: drawBabyFrame(form, number, last?.picture?.depthOrder)};
    group.innerHTML = markup(frame);
    shown.set(place, frame);
  }
  // A mutation is delivered before the page draws again, so a frame is in place by the time the page shows it.
  const observer = new MutationObserver(records => records.forEach(record => show(record.target)));
  for (const place of doc.querySelectorAll("#room-entry-pose, use[data-house-baby]")) {
    observer.observe(place, {attributeFilter: ["href"]});
    show(place);
  }
  gaze?.addEventListener("change", () => {
    for (const frame of shown.values()) if (frame.picture) frame.group.innerHTML = markup(frame);
  });
}

if (typeof document !== "undefined") bindLiveModels(document);
