// Times the baby's live frames as the pages draw them (babyz/live-drawing.md#the-cost-of-a-frame): each frame in turn,
// drawn on the depth order the frame before left and turned by `yaw`, then made into the markup the page puts in the
// frame's group, with the data of that group worked out, as web/babyz/live-models.mjs does when the page shows a frame
// it has not shown before at that turn and with those layers.
//
//   python -m tools.babyz.baby_model live-baby.json
//   node tools/babyz/benchmark_live_baby.mjs live-baby.json [laps] [yaw] [first-last]
//
// The first command needs BABYZ_GAME_DIR or --game-dir. The benchmark prints the median, the 95th percentile and the
// longest time of a frame's drawing, of its markup, of its group's data and of all three, over `laps` laps of the
// frames (20 by default) after one lap that warms the engine and fills the surface cache, and the markup's size. `yaw`
// is the turn in 256ths of a turn, from -128 to 128 (0 by default), as of a baby turned back into the room
// (babyz/autonomous-play.md#turning-back-into-the-room). `first-last` times only the frames of those numbers, 670-695
// for the crawl's action 15 (babyz/autonomous-play.md#the-crawl), and all of the file's frames by default.
import {readFileSync} from "node:fs";
import {performance} from "node:perf_hooks";
import {drawBabyFrame, liveFrameAttributes, pictureMarkup, unpackFrame} from "../../web/babyz/live-models.mjs";

const [file, lapText = "20", yawText = "0", range = ""] = process.argv.slice(2), laps = Number(lapText);
const yaw = Number(yawText), [first, last] = range ? range.split("-").map(Number) : [-Infinity, Infinity];
// The converter's form asks for the outline that the pages draw the frames with (tools/babyz/baby_model.py baby_form).
const form = file ? JSON.parse(readFileSync(file, "utf8")) : null;
const numbers = form ? Object.keys(form.frames).filter(number => number >= first && number <= last) : [];
if (!numbers.length || !Number.isInteger(laps) || laps < 1 || !Number.isInteger(yaw) || yaw < -128 || yaw > 128) {
  console.error("Usage: node tools/babyz/benchmark_live_baby.mjs live-baby.json [laps] [yaw] [first-last]");
  process.exit(2);
}
// The balls whose points a group's data holds on the house page (tools/babyz/pose_preview.py entry_pose_view).
const ballPoints = {"data-landing-ball": 70, "data-grab-center": 81, "data-head-ball": 63, "data-hand-ball": 91,
                    "data-glue-ball": 10, "data-paws": [90, 91, 59, 60], "data-pivots": [4, 71, 72, 119, 120],
                    "data-suckle-ball": 123};
// The file carries each frame's records packed, as the pages do, and the page unpacks a frame the first time it draws
// it. The laps draw from the unpacked records, as the page does from a frame's second showing on, so the unpacking is
// timed here by itself.
const unpackStart = performance.now();
for (const number of numbers) unpackFrame(form.frames[number].frame, form.baseBallCount);
const unpackTime = performance.now() - unpackStart;
const times = {draw: [], markup: [], data: [], all: []}, sizes = [];
let depthOrder = null;
for (let lap = 0; lap <= laps; lap++) {
  for (const number of numbers) {
    const start = performance.now();
    const picture = drawBabyFrame(form, number, depthOrder, yaw);
    const drawn = performance.now();
    const markup = pictureMarkup(picture, {clipId: "live-eye"});
    const end = performance.now();
    liveFrameAttributes({...form, origin: [0, 0]}, number, ballPoints, yaw);
    const worked = performance.now();
    depthOrder = picture.depthOrder;
    if (!lap) continue;
    times.draw.push(drawn - start);
    times.markup.push(end - drawn);
    times.data.push(worked - end);
    times.all.push(worked - start);
    sizes.push(markup.length);
  }
}
const at = (values, share) => values.slice().sort((a, b) => a - b)[Math.min(values.length - 1,
                                                                            Math.floor(share * values.length))];
console.log(`${numbers.length} frames, ${laps} laps, turn ${yaw}, Node ${process.version}`);
console.log("milliseconds   median     95%     max");
for (const [name, values] of Object.entries(times)) {
  console.log(name.padEnd(12) + [at(values, 0.5), at(values, 0.95), Math.max(...values)]
    .map(value => value.toFixed(2).padStart(8)).join(""));
}
console.log(`markup: median ${at(sizes, 0.5)} characters, largest ${Math.max(...sizes)}`);
console.log(`unpacking: ${unpackTime.toFixed(2)} milliseconds for ${numbers.length} frames`);
