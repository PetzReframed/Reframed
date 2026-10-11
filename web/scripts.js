import { drawModel, prepareTraceModel } from "./renderer.js";
import { runTrace } from "./script-vm.js";
import { createTransitionModel } from "./transitions.js";
import { SoundPreview } from "./audio.js";

const $ = (id) => document.getElementById(id);
const controls = ["breed", "source", "action-filter", "action", "script", "preview", "run-trace", "seed", "transitions", "initial-state", "preview-audio"];
const canvas = $("motion");
const ctx = canvas.getContext("2d");
let actions = [];
let sourceSummary = null;
let detail = null;
let model = null;
let frameCueMasks = null;
let frameIndex = 0;
let playing = false;
let time = 0;
let previousTime = 0;
let loading = false;
let audioContext = null;
let audioPreview = null;
let soundEvents = null;
let playhead = 0;

function error(message) {
  $("error").textContent = message;
  $("error").hidden = false;
}
async function json(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
}
function stop(clear = false) {
  playing = false;
  audioPreview?.stop();
  $("stop").disabled = true;
  if (clear) {
    model = null;
    audioPreview = null;
    soundEvents = null;
    playhead = 0;
    frameCueMasks = null;
    frameIndex = 0;
    time = 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    $("frame-status").textContent = "No preview loaded.";
    $("cue-status").textContent = "No cue trace loaded.";
    $("motion-status").textContent = "No script motion loaded.";
    $("glue-status").textContent = "No glue trace loaded.";
    $("sound-status").textContent = "No sound trace loaded.";
    $("trace-frame").disabled = true;
    $("trace-frame").value = "0";
  }
}
function cueList(mask) {
  return Array.from({ length: 32 }, (_, code) => code).filter(code => mask & (1 << code)).join(", ") || "none";
}
function motionSummary(motion) {
  return `yaw ${motion.yaw}/256 turn; channel output ${motion.channelYaw}; mode ${motion.mode}; drift setting ${motion.drift}; ` +
    `aim ${motion.aimEnabled ? "enabled" : "disabled"}, target ${motion.target}, velocity ${motion.velocity.toFixed(3)}, ` +
    `rate ${motion.rate}, acceleration ${motion.acceleration.toFixed(3)}, damping ${motion.damping}, braking ${motion.braking}; ` +
    `alignment target ${motion.alignment.target}, pending ${motion.alignment.pending}, steps left ${motion.alignment.remaining}`;
}
function startAudioPreview() {
  if (!audioPreview) return;
  if (document.hidden) throw new Error("Audio preview cancelled because this tab is hidden; run it again while visible");
  audioPreview.advance(0);
}
function startPreview(next, trace = null) {
  model = trace ? prepareTraceModel(next, trace) : next;
  frameCueMasks = trace?.frameCueMasks ?? null;
  frameIndex = 0;
  time = 0;
  playhead = 0;
  previousTime = 0;
  playing = true;
  $("stop").disabled = false;
  $("trace-frame").max = String(model.frames.length - 1);
  $("trace-frame").value = "0";
  $("trace-frame").disabled = false;
  startAudioPreview();
}
async function load(work, preserveDetail = false) {
  if (loading) return;
  loading = true;
  controls.forEach((id) => { $(id).disabled = true; });
  $("error").hidden = true;
  try {
    await work();
  } catch (cause) {
    if (!preserveDetail) detail = null;
    stop(true);
    $("preview-status").textContent = preserveDetail
      ? "Trace stopped without playback. See the error above."
      : "Could not load the selection. See the error above.";
    error(cause.message);
  } finally {
    loading = false;
    ["breed", "source", "action-filter", "seed", "transitions", "preview-audio"].forEach((id) => { $(id).disabled = false; });
    $("initial-state").disabled = !$("transitions").checked;
    $("action").disabled = $("action").options.length === 0;
    $("script").disabled = $("script").options.length === 0;
    $("preview").disabled = !detail?.motionPreview.available;
    $("run-trace").disabled = !detail;
  }
}
function url(action = false, preview = false) {
  const query = new URLSearchParams({ source: $("source").value });
  if (action) {
    query.set("action", $("action").value);
    query.set("script", $("script").value || "0");
  }
  return `/api/${preview ? "motion" : "scripts"}/${$("breed").value}?${query}`;
}
function expression(value) {
  if (typeof value === "number") return String(value);
  return `${value.command}(${value.arguments.map(expression).join(", ")})`;
}
function showActionChoices() {
  const filter = $("action-filter").value.trim();
  const previous = $("action").value;
  $("action").replaceChildren(...actions.filter((action) =>
    !filter || [action.id, action.startState, action.endState].some((value) => String(value).includes(filter))
  ).map((action) => new Option(
    `${action.id}: state ${action.startState} -> ${action.endState} (${action.scriptCount} scripts)`, action.id
  )));
  if ([...$("action").options].some((option) => option.value === previous)) $("action").value = previous;
}
async function readDetail(resetVariant = false) {
  stop(true);
  $("execution-trace").textContent = "No control-flow trace run.";
  detail = null;
  $("instructions").replaceChildren();
  $("limitations").replaceChildren();
  $("location").textContent = "";
  if (!$("action").value) {
    $("script").replaceChildren();
    $("action-title").textContent = "No matching actions.";
    $("preview-status").textContent = "Try a different action filter.";
    return;
  }
  if (resetVariant) $("script").replaceChildren(new Option("Variant 0", "0"));
  const next = await json(url(true));
  $("script").replaceChildren(...Array.from({ length: next.scriptCount }, (_, i) => new Option(`Variant ${i}`, i)));
  $("script").value = String(next.scriptIndex);
  $("action-title").textContent = `Action ${next.action.id}: state ${next.action.start_state} -> ${next.action.end_state}`;
  $("location").textContent = `Resource byte ${next.byteOffset}; script pool word ${next.script.word_offset}. Raw action metadata: ${next.action.metadata.join(", ")}.`;
  for (const instruction of next.script.instructions) {
    const row = document.createElement("tr");
    const values = [instruction.word_offset, instruction.command, instruction.arguments.map(expression).join(", ")];
    for (const value of values) {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.append(cell);
    }
    $("instructions").append(row);
  }
  $("limitations").replaceChildren(...next.limitations.map((text) => {
    const item = document.createElement("li");
    item.textContent = text;
    return item;
  }));
  $("preview-status").textContent = next.motionPreview.available
    ? `${next.motionPreview.frameCount} frame references can be previewed. Base-species frame availability is checked when loading.`
    : next.motionPreview.reason;
  detail = next;
}
async function readSource() {
  stop(true);
  const result = await json(url());
  sourceSummary = result;
  actions = result.actions;
  $("initial-state").value = String(result.startState);
  $("initial-state").max = String(result.stateCount - 1);
  $("summary").textContent = `${result.stateCount} states; initial state ${result.startState}; ${result.actionCount} actions; ${result.scriptCount} scripts.`;
  $("action-filter").value = "";
  showActionChoices();
  await readDetail(true);
}
async function readBreed() {
  stop(true);
  const result = await json(`/api/scripts/${$("breed").value}`);
  $("source").replaceChildren(...result.sources.map((source) =>
    new Option(`${source.container} / SCP/${source.resource}`, source.id)));
  $("descriptor-notes").textContent = `${result.commands.length} descriptors read from the original executable. ${result.descriptorNotes.join(" ")}`;
  await readSource();
}
$("breed").addEventListener("change", () => void load(readBreed));
$("source").addEventListener("change", () => void load(readSource));
$("action").addEventListener("change", () => void load(() => readDetail(true)));
$("script").addEventListener("change", () => void load(() => readDetail()));
$("action-filter").addEventListener("change", () => void load(async () => {
  showActionChoices();
  await readDetail(true);
}));
$("preview").addEventListener("click", () => void load(async () => {
  stop(true);
  startPreview(await json(url(true, true)));
}));
$("trace-frame").addEventListener("input", () => {
  stop();
  frameIndex = Number($("trace-frame").value);
  time = frameIndex / 15;
});
$("transitions").addEventListener("change", () => {
  $("initial-state").disabled = !$("transitions").checked;
});
$("preview-audio").addEventListener("change", () => {
  stop();
  audioPreview = null;
  $("sound-status").textContent = "Audio preference changed. Run the trace again; scrubbing is silent.";
});
$("run-trace").addEventListener("click", () => void load(async () => {
  stop(true);
  $("execution-trace").textContent = "Running bounded trace...";
  const cache = new Map([[`${detail.action.id}:${detail.scriptIndex}`, detail]]);
  const source = $("source").value;
  const breed = $("breed").value;
  const resolve = async (id, variant) => {
    const key = `${id}:${variant}`;
    if (!cache.has(key)) {
      const query = new URLSearchParams({ source, action: id, script: variant });
      cache.set(key, await json(`/api/scripts/${breed}?${query}`));
    }
    return cache.get(key);
  };
  const glueCache = new Map();
  const resolveGlue = async frameIds => {
    const key = frameIds.join(":");
    if (!glueCache.has(key)) {
      const next = await json(`/api/frames/${breed}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ frameIds }),
      });
      glueCache.set(key, { frameIds: next.frameIds, frameHeadings: next.frameHeadings,
        baseBallCount: next.baseBallCount, defaultGlueBall: next.defaultGlueBall });
    }
    return glueCache.get(key);
  };
  try {
    let playback = null;
    if ($("preview-audio").checked) {
      audioContext ??= new AudioContext();
      let timeout;
      try {
        await Promise.race([audioContext.resume(), new Promise((_, reject) => {
          timeout = setTimeout(() => reject(new Error("Browser audio did not start; click Run trace again")), 5000);
        })]);
      } finally {
        clearTimeout(timeout);
      }
      if (audioContext.state !== "running") throw new Error("Browser audio is blocked; click Run trace to enable it");
      playback = new SoundPreview(audioContext);
    }
    const rawSeed = $("seed").value;
    if (!/^\d{1,10}$/.test(rawSeed)) throw new Error("Enter a whole-number seed from 0 to 4294967295");
    let transition = null;
    if ($("transitions").checked) {
      const rawState = $("initial-state").value;
      if (!/^\d{1,8}$/.test(rawState)) throw new Error("Enter a valid initial state ID");
      transition = { model: createTransitionModel(sourceSummary), initialState: Number(rawState) };
    }
    const trace = await runTrace(detail, actions, resolve, Number(rawSeed), transition, resolveGlue);
    const soundNotes = [];
    if (playback) {
      await playback.prepare(trace.sounds, async id => {
        const metadata = await json(`/api/sounds/${breed}?id=${id}`);
        const response = await fetch(metadata.url);
        if (!response.ok) {
          const failure = await response.json();
          throw new Error(failure.error || `Sound request failed (${response.status})`);
        }
        soundNotes.push(`Sound ${id}: ${metadata.name}; ${metadata.duration.toFixed(3)}s, ${metadata.sampleRate} Hz. ${metadata.warnings.join(" ")}`);
        return { metadata, data: await response.arrayBuffer() };
      });
    }
    audioPreview = playback;
    soundEvents = trace.sounds;
    const stateSummary = transition
      ? `State ${trace.initialState} -> ${trace.finalState}; ${trace.transitionCount} automatic transition actions.\n` : "";
    $("execution-trace").textContent = `Seed ${trace.seed}; ${trace.instructions} work units; ${trace.calls} action scripts; ${trace.frameIds.length} frames; ${trace.cues.length} cue commands.\n${stateSummary}${trace.events.join("\n")}\nCompletion cues (after all motion): ${cueList(trace.completionCueMask)}.\nCompletion glue request: ${trace.completionGlue === null ? "none" : trace.completionGlue}.\nAlignment request: armed ${trace.alignmentRequest.armed}, awaiting frame ${trace.alignmentRequest.queued}.\nFinal ${motionSummary(trace.finalMotion)}.`;
    $("execution-trace").textContent += `\n${trace.sounds.length} sound requests; ${playback ? "original PCM preview enabled" : "recorded only, audio disabled"}.\nCompletion sounds: ${trace.sounds.filter(event => event.frameIndex === trace.frameIds.length).map(event => event.id).join(", ") || "none"}.\n${soundNotes.join("\n")}`;
    if (trace.frameIds.length) {
      const next = await json(`/api/frames/${breed}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ frameIds: trace.frameIds }),
      });
      startPreview(next, trace);
    } else {
      startAudioPreview();
      $("stop").disabled = !audioPreview;
      $("cue-status").textContent = `No motion frames. Completion cues: ${cueList(trace.completionCueMask)}.`;
      $("motion-status").textContent = `No frames advanced. Final ${motionSummary(trace.finalMotion)}.`;
      $("glue-status").textContent = `No frames advanced. Pending glue: ${trace.completionGlue === null ? "none" : trace.completionGlue}.`;
      $("sound-status").textContent = `${trace.sounds.length} completion sound requests; ${playback ? "preview started" : "recorded only"}.`;
    }
    $("preview-status").textContent = `Control-flow trace complete: ${trace.frameIds.length} frames, ${trace.cues.length} cue commands. ${transition ? `Final state ${trace.finalState}; ${trace.transitionCount} automatic transitions.` : "State transitions disabled."} Research RNG; yaw modes and explicit glue joins are applied. Predictive positioning, world targets and cue consumers are not implemented.`;
  } catch (cause) {
    $("execution-trace").textContent += `\nStopped: ${cause.message}`;
    throw cause;
  }
}, true));
$("stop").addEventListener("click", () => {
  stop();
  $("frame-status").textContent += " (stopped)";
});
function render(now) {
  const dt = previousTime ? Math.min((now - previousTime) / 1000, .05) : 0;
  previousTime = now;
  if (model) {
    if (playing && !document.hidden) {
      const endTime = (model.frames.length - (audioPreview ? 0 : 1)) / 15;
      playhead = Math.min(playhead + dt, endTime);
      time = Math.min(playhead, (model.frames.length - 1) / 15);
      frameIndex = Math.min(model.frames.length - 1, Math.floor(time * 15));
      try {
        audioPreview?.advance(playhead >= endTime ? model.frames.length : Math.floor(playhead * 15));
      } catch (cause) {
        stop(true);
        error(cause.message);
        $("preview-status").textContent = "Audio playback stopped. See the error above.";
        requestAnimationFrame(render);
        return;
      }
      if (playhead >= endTime) {
        frameIndex = model.frames.length - 1;
        playing = false;
        $("stop").disabled = !audioPreview;
      }
    }
    ctx.clearRect(0, 0, 640, 480);
    drawModel(ctx, model, { time, angle: Number($("angle").value), scale: .9, x: 320, y: 380, centered: true });
    $("trace-frame").value = String(frameIndex);
    $("frame-status").textContent = `Trace frame ${frameIndex + 1}/${model.frames.length}; original frame ID ${model.frameIds[frameIndex]}${playing ? "" : " (paused or complete)"}`;
    const cueText = frameCueMasks
      ? `Cues at displayed frame: ${cueList(frameCueMasks[frameIndex])}. Cue consumers are not executed; explicit sound-play events are separate.`
      : "Frame-only preview: script cues are not evaluated.";
    if ($("cue-status").textContent !== cueText) $("cue-status").textContent = cueText;
    const motionText = model.motionFrames
      ? `Script yaw ${model.motionFrames[frameIndex].yaw}/256 turn (${model.motionFrames[frameIndex].yaw * 360 / 256} degrees); step ${model.motionFrames[frameIndex].step} units this frame. Camera angle is separate.`
      : "Frame-only preview: no script motion applied.";
    if ($("motion-status").textContent !== motionText) $("motion-status").textContent = motionText;
    const anchor = model.frameGlueBalls?.[frameIndex];
    const glueText = !model.frameGlueBalls ? "Frame-only preview: no glue commands applied."
      : anchor !== null ? `Glue join: base ball ${anchor} held at its previous projected position. Fixed-reference preview.`
      : model.frameGlueBalls.some(ball => ball !== null) ? "No glue join on this frame. Fixed-reference preview."
      : "No glue joins in this trace. Centered preview.";
    if ($("glue-status").textContent !== glueText) $("glue-status").textContent = glueText;
    if (soundEvents) {
      const ids = soundEvents.filter(event => event.frameIndex === frameIndex).map(event => event.id).join(", ") || "none";
      const text = `Sound requests at displayed frame: ${ids}. ${audioPreview ? "Original sound preview enabled." : "Recorded only; audio disabled."} Scrubbing is silent.`;
      if ($("sound-status").textContent !== text) $("sound-status").textContent = text;
    }
  }
  requestAnimationFrame(render);
}
document.addEventListener("visibilitychange", () => {
  previousTime = 0;
  if (document.hidden && audioPreview) stop();
});
void load(async () => {
  const catalog = await json("/api/catalog");
  $("breed").replaceChildren(...catalog.breeds.map((breed) => new Option(`${breed.name} (${breed.species})`, breed.id)));
  await readBreed();
});
requestAnimationFrame(render);
