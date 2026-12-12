// Times the baby's live frames as the pages draw them (babyz/live-drawing.md#the-cost-of-a-frame): each frame of the
// sitting action in turn, drawn on the depth order the frame before left and turned by `yaw`, then made into the markup
// the page puts in the frame's group, as web/babyz/live-models.mjs does each time the page shows a new frame.
//
//   python -m tools.babyz.baby_model live-baby.json
//   node tools/babyz/benchmark_live_baby.mjs live-baby.json [laps] [yaw]
//
// The first command needs BABYZ_GAME_DIR or --game-dir. The benchmark prints the median, the 95th percentile and the
// longest time of a frame's drawing, of its markup and of both, over `laps` laps of the action (20 by default) after
// one lap that warms the engine and fills the surface cache, the markup's size, and the time the page takes when it
// starts to work out the data of a group for each of the frames. `yaw` is the turn in 256ths of a turn, from -128
// to 128 (0 by default).
import {readFileSync} from "node:fs";
import {performance} from "node:perf_hooks";
import {drawBabyFrame, liveFrameAttributes, pictureMarkup} from "../../web/babyz/live-models.mjs";

const [file, lapText = "20", yawText = "0"] = process.argv.slice(2), laps = Number(lapText), yaw = Number(yawText);
if (!file || !Number.isInteger(laps) || laps < 1 || !Number.isInteger(yaw) || yaw < -128 || yaw > 128) {
  console.error("Usage: node tools/babyz/benchmark_live_baby.mjs live-baby.json [laps] [yaw]");
  process.exit(2);
}
const form = JSON.parse(readFileSync(file, "utf8")), numbers = Object.keys(form.frames);
const times = {draw: [], markup: [], both: []}, sizes = [];
let depthOrder = null;
for (let lap = 0; lap <= laps; lap++) {
  for (const number of numbers) {
    const start = performance.now();
    const picture = drawBabyFrame(form, number, depthOrder, yaw);
    const drawn = performance.now();
    const markup = pictureMarkup(picture, {clipId: "live-eye"});
    const end = performance.now();
    depthOrder = picture.depthOrder;
    if (!lap) continue;
    times.draw.push(drawn - start);
    times.markup.push(end - drawn);
    times.both.push(end - start);
    sizes.push(markup.length);
  }
}
const at = (values, share) => values.slice().sort((a, b) => a - b)[Math.min(values.length - 1,
                                                                            Math.floor(share * values.length))];
// The group data of every frame, with the landing ball, the pickup center, the head and the hand.
const ballPoints = {"data-landing-ball": 70, "data-grab-center": 81, "data-head-ball": 63, "data-hand-ball": 91};
const dataStart = performance.now();
for (const number of numbers) liveFrameAttributes({...form, origin: [0, 0]}, number, ballPoints, yaw);
const dataTime = performance.now() - dataStart;
console.log(`${numbers.length} frames, ${laps} laps, turn ${yaw}, Node ${process.version}`);
console.log("milliseconds   median     95%     max");
for (const [name, values] of Object.entries(times)) {
  console.log(name.padEnd(12) + [at(values, 0.5), at(values, 0.95), Math.max(...values)]
    .map(value => value.toFixed(2).padStart(8)).join(""));
}
console.log(`markup: median ${at(sizes, 0.5)} characters, largest ${Math.max(...sizes)}`);
console.log(`group data: ${dataTime.toFixed(2)} milliseconds for ${numbers.length} frames`);
