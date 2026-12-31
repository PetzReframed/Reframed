import { drawModel, prepareTraceModel } from "../shared/renderer.js";
import { suppressBrowserContextMenu } from "../shared/browser-game-page.js";
suppressBrowserContextMenu(window);
import { traceAction } from "./script-trace.js";
import { createTransitionModel } from "./transitions.js";
import { SoundPreview, resumeSoundContext, resolveSound } from "./audio.js";
import { idleGoalFilter, initialIdlePlan, idleActionForSpecies, BEHAVIOR_TRAIT_NAMES, stepBehaviorValue, readBehaviorTrait, mapTraitToRange,
  distantDogBarkingFilter, distantDogBarkingPlan, patchBackYardScripts } from "./goal-selection.js";
import { createTugProbeSample, probeTugGoal } from "./tug-goal.js";
import { createToyProbeSample, probeToySearch } from "./toy-probe.js";
import { createTugExecutionSample, createTugAcquisitionSample, createTugStackSample, createTugPlaybackSample, createTugFrameSample, createTugLayeredSample, createTugSchedulingSample, createTugPrimaryActionSample, createTugGazeDialogSample, createTugSpatialSample, createTugSoundSample, createTugResourceSample, createTugFrameCacheSample, createTugRawModificationSample, createTugRawAnatomySample, createTugBaseSizesSample, createTugFrameSizingSample, createTugFramePoseSample, createTugCartesianSample, createTugCartesianLifecycleSample, createTugBallzInitializationSample, createTugActorCacheSample, createTugLiveCartesianSample, probeTugExecution } from "./tug-execution-probe.js";

const $ = (id) => document.getElementById(id);
const controls = ["breed", "source", "action-filter", "action", "script", "preview", "run-trace", "seed", "transitions", "initial-state", "preview-audio", "idle-inputs", "idle-load-action"];
const canvas = $("motion");
const ctx = canvas.getContext("2d");
let actions = [];
let sourceSummary = null;
let stackCommands = null;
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
let idleProbe = null;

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
    $("idle-inputs").disabled = !$("breed").selectedOptions[0]?.dataset.species;
    $("idle-load-action").disabled = idleProbe === null;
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
async function readSource(selectedAction = null) {
  stop(true);
  const result = await json(url());
  sourceSummary = result;
  actions = result.actions;
  $("initial-state").value = String(result.startState);
  $("initial-state").max = String(result.stateCount - 1);
  $("summary").textContent = `${result.stateCount} states; initial state ${result.startState}; ${result.actionCount} actions; ${result.scriptCount} scripts.`;
  $("action-filter").value = "";
  showActionChoices();
  if (selectedAction !== null) {
    if (!actions.some(action => action.id === selectedAction)) {
      throw new Error(`Mapped idle action ${selectedAction} is missing from this species resource.`);
    }
    $("action").value = String(selectedAction);
  }
  await readDetail(true);
}
async function readBreed() {
  stop(true);
  const result = await json(`/api/scripts/${$("breed").value}`);
  stackCommands = result.commands;
  for (const kind of ["pickup", "swat"]) for (const mode of ["-stack", "-playback", "-frames", "-layered", "-scheduling", "-actions", "-gaze", "-spatial", "-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii", "-pose", "-cartesian", "-lifecycle", "-initialize", "-actor-cache", "-live-cartesian"]) {
    $("tug-load-" + kind + mode).disabled = false;
  }
  $("source").replaceChildren(...result.sources.map((source) =>
    new Option(`${source.container} / SCP/${source.resource}`, source.id)));
  $("descriptor-notes").textContent = `${result.commands.length} descriptors read from the original executable. ${result.descriptorNotes.join(" ")}`;
  await readSource();
}
function clearIdleProbe() {
  idleProbe = null;
  $("idle-result").textContent = "No idle probe run.";
  $("idle-load-action").disabled = true;
}
$("trait-name").replaceChildren(...BEHAVIOR_TRAIT_NAMES.map((name, index) => new Option(`${index}: ${name}`, index)));
function syncTraitOperation() {
  const operation = $("trait-operation").value;
  const reading = ["read", "range"].includes(operation);
  const missing = reading && $("trait-missing").checked;
  $("trait-missing").disabled = !reading;
  for (const name of ["base", "modifier", "period", "stamp", "milliseconds", "bypass"]) {
    $(`trait-${name}`).disabled = missing;
  }
  $("trait-milliseconds-next").disabled = !reading || missing;
  $("trait-range-first").disabled = operation !== "range";
  $("trait-range-last").disabled = operation !== "range";
}
syncTraitOperation();
$("trait-value-form").addEventListener("input", () => {
  syncTraitOperation();
  $("trait-result").textContent = "No trait-value probe run.";
});
$("trait-value-form").addEventListener("submit", event => {
  event.preventDefault();
  $("error").hidden = true;
  try {
    const operation = $("trait-operation").value;
    if (!["update", "read", "range"].includes(operation)) throw new Error("Choose a valid native trait operation.");
    const fields = ["base", "modifier", "period", "stamp", "milliseconds", "milliseconds-next",
      "range-first", "range-last"].map(name => $(`trait-${name}`));
    if (fields.some(input => !input.disabled && (input.value === "" || !input.checkValidity()))) {
      throw new Error("Trait-value inputs must be integers within the displayed native research bounds.");
    }
    const index = Number($("trait-name").value);
    if ($("trait-name").value === "" || !Number.isInteger(index) || index < 0 || index >= BEHAVIOR_TRAIT_NAMES.length) {
      throw new Error("Choose a valid native trait name-table index.");
    }
    const [base, modifier, period, stamp, milliseconds, nextMilliseconds, first, last] = fields.map(input => input.valueAsNumber);
    const state = { base, modifier, period, stamp, flag12: $("trait-bypass").checked ? 1 : 0 };
    const samples = [milliseconds, nextMilliseconds];
    let clockCalls = 0;
    const clock = () => samples[clockCalls++];
    if (operation !== "update") {
      const source = $("trait-missing").checked ? null : state;
      const mapped = operation === "range" ? mapTraitToRange(source, first, last, clock) : null;
      const result = mapped ? mapped.trait : readBehaviorTrait(source, clock);
      const summary = mapped ? `Mapped value ${mapped.value} from trait value ${result.value} in ordered range ${first} -> ${last}. `
        : `Value ${result.value}. `;
      $("trait-result").textContent = `${index}: ${BEHAVIOR_TRAIT_NAMES[index]}. ${summary}` +
        `Source modifier ${result.source.state.modifier}; stamp ${result.source.state.stamp}. ` +
        `Local modifier ${result.local.state.modifier}; stamp ${result.local.state.stamp}. ` +
        `Clock samples consumed: ${clockCalls}. ` +
        `Source tick ${result.source.tick ?? "not read"}; decay steps ${result.source.steps}. ` +
        `Local tick ${result.local.tick ?? "not read"}; decay steps ${result.local.steps}. ` +
        `${result.usedDefault ? "Explicitly absent descriptor used native DataValue(50,0). " : ""}Inputs are unchanged.`;
    } else {
      const result = stepBehaviorValue(state, clock);
      $("trait-result").textContent = `${index}: ${BEHAVIOR_TRAIT_NAMES[index]}. Value ${result.value}; ` +
        `modifier ${result.state.modifier}; stamp ${result.state.stamp}. ` +
        `Clock samples consumed: ${clockCalls}; tick ${result.tick ?? "not read"}; decay steps ${result.steps}. ` +
        `${result.updated ? "Native update applied." : "Native update bypassed or stamp not reached."} Inputs are unchanged.`;
    }
  } catch (cause) {
    $("trait-result").textContent = "Trait-value probe failed. See the error above.";
    error(cause.message);
  }
});
$("tug-snapshot").value = JSON.stringify(createTugProbeSample(), null, 2);
$("tug-form").addEventListener("input", () => {
  $("tug-result").textContent = "No tug filter probe run.";
  $("tug-trace").textContent = "";
});
$("tug-form").addEventListener("submit", event => {
  event.preventDefault();
  $("error").hidden = true;
  $("tug-trace").textContent = "";
  try {
    if ($("tug-snapshot").value.length > 65536) throw new Error("Tug snapshot exceeds the 65536-character inspection budget.");
    const snapshot = JSON.parse($("tug-snapshot").value);
    const result = probeTugGoal(snapshot);
    const primary = result.primary === null ? "null" : result.primary.kind === "empty" ? "EmptySprite"
      : `class ${result.primary.id}`;
    $("tug-result").textContent = `${result.passedGates ? "Gates passed" : `Rejected: ${result.reason}`}. ` +
      `Filter ${result.filterValue}; priority ${result.priority ?? "unchanged"}; primary ${primary}; ` +
      `direct random draw ${result.draw ?? "not reached"}. ` +
      (result.randomSamples === null ? "Supplied willingness booleans. "
        : `Native willingness; ${result.randomSamples.length} shared random samples consumed. `) +
      (result.relationshipEvaluations === null ? ""
        : `${result.relationshipEvaluations.length} relationship evaluations; ${result.noveltyEvents.length} projected novelty events. `) +
      (result.foodEvaluations === null ? "" : `${result.foodEvaluations.length} native food evaluations. `) +
      (result.foodSceneEvaluations === null ? "" : `${result.foodSceneEvaluations.length} native scene searches. `) +
      (result.toySearchEvaluations === null ? "" : `${result.toySearchEvaluations.length} native toy searches. `) +
      (result.worldContextCalls === null ? "" : `${result.worldContextCalls.length} native world-context queries. `) +
      "World observations are supplied, not recovered. No goal scheduled, action played or save changed.";
    $("tug-trace").textContent = JSON.stringify(result, null, 2);
  } catch (cause) {
    $("tug-result").textContent = "Tug filter probe failed. See the error above.";
    error(cause.message);
  }
});
$("toy-snapshot").value = JSON.stringify(createToyProbeSample(), null, 2);
$("toy-form").addEventListener("input", () => {
  $("toy-result").textContent = "No toy finder probe run.";
  $("toy-trace").textContent = "";
});
$("toy-form").addEventListener("submit", event => {
  event.preventDefault();
  $("error").hidden = true;
  $("toy-trace").textContent = "";
  try {
    if ($("toy-snapshot").value.length > 65536) throw new Error("Toy snapshot exceeds the 65536-character inspection budget.");
    const result = probeToySearch(JSON.parse($("toy-snapshot").value));
    $("toy-result").textContent = `${result.selected === null ? "No toy selected" : `Selected class ${result.selected.id}`}; ` +
      `${result.reason}; ${result.randomSamples.length} random samples; ${result.favorites.length} favorite acquisitions. ` +
      "Separate generic finder inspection: tug searches still disable favorites. No gameplay or save changed.";
    $("toy-trace").textContent = JSON.stringify(result, null, 2);
  } catch (cause) {
    $("toy-result").textContent = "Toy finder probe failed. See the error above.";
    error(cause.message);
  }
});
function loadTugExecutionSample(sample) {
  $("tug-execution-snapshot").value = JSON.stringify(sample, null, sample.useNativePlayback ? 0 : 2);
  $("tug-execution-result").textContent = "No tug execution probe run.";
  $("tug-execution-trace").textContent = "";
  $("error").hidden = true;
}
for (const kind of ["pickup", "swat"]) $("tug-load-" + kind + "-pose").addEventListener("click", () => {
  loadTugExecutionSample(createTugFramePoseSample(kind, stackCommands));
});
for (const kind of ["pickup", "swat"]) $("tug-load-" + kind + "-cartesian").addEventListener("click", () => {
  loadTugExecutionSample(createTugCartesianSample(kind, stackCommands));
});
for (const kind of ["pickup", "swat"]) $("tug-load-" + kind + "-lifecycle").addEventListener("click", () => {
  loadTugExecutionSample(createTugCartesianLifecycleSample(kind, stackCommands));
});
for (const kind of ["pickup", "swat"]) $("tug-load-" + kind + "-initialize").addEventListener("click", () => {
  loadTugExecutionSample(createTugBallzInitializationSample(kind, stackCommands));
});
for (const kind of ["pickup", "swat"]) $("tug-load-" + kind + "-actor-cache").addEventListener("click", () => {
  loadTugExecutionSample(createTugActorCacheSample(kind, stackCommands));
});
for (const kind of ["pickup", "swat"]) $("tug-load-" + kind + "-live-cartesian").addEventListener("click", () => {
  loadTugExecutionSample(createTugLiveCartesianSample(kind, stackCommands));
});
$("tug-execution-snapshot").value = JSON.stringify(createTugExecutionSample(), null, 2);
for (const kind of ["pickup", "swat"]) for (const mode of ["", "-setup", "-runtime", "-stack", "-playback", "-frames", "-layered", "-scheduling", "-actions", "-gaze", "-spatial", "-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"]) $("tug-load-" + kind + mode).addEventListener("click", () => {
  const sample = mode === "-radii" ? createTugFrameSizingSample(kind, stackCommands)
    : mode === "-sizes" ? createTugBaseSizesSample(kind, stackCommands)
    : mode === "-anatomy" ? createTugRawAnatomySample(kind, stackCommands)
    : mode === "-modify" ? createTugRawModificationSample(kind, stackCommands)
    : mode === "-cache" ? createTugFrameCacheSample(kind, stackCommands)
    : mode === "-resources" ? createTugResourceSample(kind, stackCommands)
    : mode === "-sound" ? createTugSoundSample(kind, stackCommands)
    : mode === "-spatial" ? createTugSpatialSample(kind, stackCommands)
    : mode === "-gaze" ? createTugGazeDialogSample(kind, stackCommands)
    : mode === "-actions" ? createTugPrimaryActionSample(kind, stackCommands)
    : mode === "-scheduling" ? createTugSchedulingSample(kind, stackCommands)
    : mode === "-layered" ? createTugLayeredSample(kind, stackCommands)
    : mode === "-frames" ? createTugFrameSample(kind, stackCommands)
    : mode === "-playback" ? createTugPlaybackSample(kind, stackCommands)
    : mode === "-stack" ? createTugStackSample(kind, stackCommands) : createTugAcquisitionSample(kind);
  sample.useNativeActionSetup = mode !== "";
  sample.useNativeActionRuntime = ["-runtime", "-stack", "-playback", "-frames", "-layered", "-scheduling", "-actions", "-gaze", "-spatial", "-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativeStackMachinery = ["-stack", "-playback", "-frames", "-layered", "-scheduling", "-actions", "-gaze", "-spatial", "-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativePlayback = ["-playback", "-frames", "-layered", "-scheduling", "-actions", "-gaze", "-spatial", "-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativeFrameLifecycle = ["-frames", "-layered", "-scheduling", "-actions", "-gaze", "-spatial", "-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativeLayeredPlayback = ["-layered", "-scheduling", "-actions", "-gaze", "-spatial", "-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativeActionScheduling = ["-scheduling", "-actions", "-gaze", "-spatial", "-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativePrimaryActions = ["-actions", "-gaze", "-spatial", "-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativeGazeDialog = ["-gaze", "-spatial", "-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativeSpatialPlayback = ["-spatial", "-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativeSoundPlayback = ["-sound", "-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativeResourceLifecycle = ["-resources", "-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativeRawFrameCache = ["-cache", "-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  sample.useNativeRawFrameModification = ["-modify", "-anatomy", "-sizes", "-radii"].includes(mode);
  loadTugExecutionSample(sample);
});
$("tug-execution-form").addEventListener("input", () => {
  $("tug-execution-result").textContent = "No tug execution probe run.";
  $("tug-execution-trace").textContent = "";
});
$("tug-execution-form").addEventListener("submit", event => {
  event.preventDefault();
  $("error").hidden = true;
  $("tug-execution-trace").textContent = "";
  try {
    if ($("tug-execution-snapshot").value.length > 65536) throw new Error("Execution snapshot exceeds the 65536-character inspection budget.");
    const result = probeTugExecution(JSON.parse($("tug-execution-snapshot").value));
    $("tug-execution-result").textContent = `Goal status ${result.goal.status}; plan ${result.goal.plan.id}; ` +
      `position ${result.goal.plan.position}; step status ${result.goal.plan.status}; ` +
      `${result.randomSamples.length} random samples; ${result.requests.filter(row => !row.projected).length} external requests. ` +
      (result.rewardLearning ? `${result.rewardLearning.evaluations.reduce((sum, row) => sum + row.changes.length, 0)} association updates; ` : "") +
      (result.actionSetup ? `${result.actionSetup.evaluations.length} native action setups; ` : "") +
      (result.actionRuntime ? `${result.actionRuntime.evaluations.length} runtime updates; ${result.actionRuntime.readings.length} native readings; ` : "") +
      (result.stackMachinery ? `${result.stackMachinery.evaluations.length} native stack operations; ` : "") +
      (result.playback ? `${result.playback.evaluations.length} playback operations; ` : "") +
      (result.frameLifecycle ? `${result.frameLifecycle.evaluations.length} frame lifecycle operations; ` : "") +
      (result.layeredPlayback ? `${result.layeredPlayback.evaluations.length} layered playback operations; ` : "") +
      (result.actionScheduling ? `${result.actionScheduling.evaluations.length} scheduling operations; ` : "") +
      (result.primaryActions ? `${result.primaryActions.evaluations.length} primary action operations; ` : "") +
      (result.gazeDialog ? `${result.gazeDialog.evaluations.length} gaze/dialog operations; ` : "") +
      (result.spatialPlayback ? `${result.spatialPlayback.evaluations.length} spatial playback operations; ` : "") +
      (result.soundPlayback ? `${result.soundPlayback.evaluations.length} native sound operations; ` : "") +
      (result.resourceLifecycle ? `${result.resourceLifecycle.evaluations.length} resource lifecycle operations; ` : "") +
      (result.rawFrameCache ? `${result.rawFrameCache.events.length} raw-frame cache operations; ` : "") +
      (result.rawFrameModification ? `${result.rawFrameModification.evaluations.length} raw-frame modification operations; ` : "") +
      (result.baseBallSizes ? `${result.baseBallSizes.evaluations.length} base-size initialization operations; ` : "") +
      (result.frameSizing ? `${result.frameSizing.frames.length} native sized frames; ` : "") +
      (result.frameSizing?.poseEvaluations ? `${result.frameSizing.poseEvaluations.length} native composed poses; ` : "") +
      (result.frameSizing?.cartesian ? `${result.frameSizing.cartesian.evaluations.length} Cartesian cache requests; ` : "") +
      (result.soundPlayback?.diagnostics.length ? `${result.soundPlayback.diagnostics.length} sound diagnostics (see trace); ` : "") +
      (result.primaryActions?.diagnostics.length ? `${result.primaryActions.diagnostics.length} native diagnostics (see trace); ` : "") +
      result.boundary;
    $("tug-execution-trace").textContent = JSON.stringify(result, null, 2);
  } catch (cause) {
    $("tug-execution-result").textContent = "Tug execution probe failed. See the error above.";
    error(cause.message);
  }
});
function syncBarkingGate() {
  const gated = $("barking-native-gate").checked;
  $("barking-gate-inputs").disabled = !gated;
  $("barking-patched-label").textContent = gated ? "Simulate a successful downloaded-script load after the gate"
    : "Simulate a successful external script-patch result";
}
syncBarkingGate();
$("barking-form").addEventListener("input", () => {
  syncBarkingGate();
  $("barking-result").textContent = "No distant-barking probe run.";
});
$("barking-form").addEventListener("submit", event => {
  event.preventDefault();
  $("error").hidden = true;
  try {
    const fields = ["age", "confidence", "width", "random", "status", "pet-field"].map(name => $(`barking-${name}`));
    const gateFields = ["match-index", "last-patch", "clock-first", "clock-second"].map(name => $(`barking-${name}`));
    const gated = $("barking-native-gate").checked;
    if ([...fields, ...(gated ? gateFields : [])].some(input => input.value === "" || !input.checkValidity())) {
      throw new Error("Distant-barking inputs must be integers within the displayed bounds.");
    }
    const [age, base, field08, sample, status, petField] = fields.map(input => input.valueAsNumber);
    let randomCalls = 0;
    const filter = distantDogBarkingFilter({ age, petField4900: -1, searchContext: 0, adjective1: 1,
      shellFlag2b: false, shellField30: 1, okayToDoStuff: true, eventName: 13, stimulusName: $("barking-stimulus").value },
    { base, field08, modifier: 0, period: 60, stamp: 0, flag12: 0 },
    () => { throw new Error("A modifier-free confidence probe must not sample the clock."); },
    () => { randomCalls++; return sample; });
    const prefix = `Filter ${filter.filterValue}; priority ${filter.priority ?? "unchanged"}; ` +
      `targets ${filter.clearTargets ? "would become EmptySprite" : "unchanged"}. Random samples: ${randomCalls}. `;
    if (!filter.eligible) {
      $("barking-result").textContent = `${prefix}Ineligible: ${filter.reason}. Execution not probed.`;
      return;
    }
    let gate = null, clockCalls = 0, loadCalls = 0;
    const [matchIndex, lastStamp, firstMilliseconds, secondMilliseconds] = gateFields.map(input => input.valueAsNumber);
    const dispatch = distantDogBarkingPlan(status, petField, 1, request => {
      if (!gated) return $("barking-patched").checked;
      const matchedPetIds = Array.from({ length: matchIndex + 1 },
        (_, index) => index === matchIndex ? "probe-pet" : `other-${index}`);
      const samples = [firstMilliseconds, secondMilliseconds];
      gate = patchBackYardScripts({ stamps: Array(8).fill(lastStamp), patchedPetId: null, patchedSlot: -1 },
        { petId: "probe-pet", matchedPetIds, downloadedActionCount: petField,
          removeDownloadRequested: $("barking-remove-request").checked,
          petFlag3e0c: $("barking-blocked-flag").checked, controllerFlag20: $("barking-controller-flag").checked },
        request, () => samples[clockCalls++], () => { loadCalls++; return $("barking-patched").checked; });
      return gate.loaded;
    });
    const gateSummary = gated ? gate
      ? `Patch gate: ${gate.reason ?? "loaded"}; slot ${gate.slot}; clock samples ${clockCalls}; ` +
        `stamp ${lastStamp} -> ${gate.state.stamps[gate.slot]}; loader calls ${loadCalls}. `
      : "Patch gate not reached. " : "";
    const patch = dispatch.patchRequest ? `External patch request: ${dispatch.patchRequest.script}, flag false. ` : "No patch request. ";
    const plan = dispatch.plan
      ? `Plan ${dispatch.plan.planIndex} (Metascript), parameters [${dispatch.plan.parameters.join(", ")}]. ` +
        "Would copy pet field +0x3ce0, call DetachSprites(-1, 666), and set token +0x138 to 1. "
      : "No plan dispatched. ";
    $("barking-result").textContent = `${prefix}${gateSummary}${patch}Token status ${dispatch.status}. ${plan}Research projection only; no game state changed.`;
  } catch (cause) {
    $("barking-result").textContent = "Distant-barking probe failed. See the error above.";
    error(cause.message);
  }
});
$("breed").addEventListener("change", () => {
  clearIdleProbe();
  void load(readBreed);
});
$("idle-goal-form").addEventListener("input", clearIdleProbe);
$("idle-goal-form").addEventListener("submit", event => {
  event.preventDefault();
  if (loading) return;
  clearIdleProbe();
  $("error").hidden = true;
  try {
    const species = $("breed").selectedOptions[0]?.dataset.species;
    const filter = idleGoalFilter($("idle-age").valueAsNumber, $("idle-context").valueAsNumber,
      $("idle-primary").checked, $("idle-secondary").checked);
    if (!filter.eligible) {
      $("idle-result").textContent = `Ineligible: ${filter.reason}. Filter weight 0; no plan selected.`;
      return;
    }
    let randomCalls = 0;
    const plan = initialIdlePlan(species, $("idle-shell").valueAsNumber, $("idle-parameter").valueAsNumber, () => {
      randomCalls++;
      return $("idle-random").valueAsNumber;
    });
    const prefix = `Eligible: filter weight ${filter.filterValue}, priority ${filter.priority}. Random samples consumed: ${randomCalls}. `;
    if (plan.planIndex === 12) {
      $("idle-result").textContent = `${prefix}Plan 12 (CatMoment). Requires an unimplemented world-target state; no single mapped action.`;
      return;
    }
    const actionId = idleActionForSpecies(species, plan.parameters[0]);
    idleProbe = { breedId: $("breed").value, source: `species:${species.toUpperCase()}`, actionId };
    $("idle-result").textContent = `${prefix}Plan 53 (Metascript), parameters [${plan.parameters.join(", ")}]. Unified action ${plan.parameters[0]} maps to ${species.toUpperCase()} SCP action ${actionId}.`;
    $("idle-load-action").disabled = false;
  } catch (cause) {
    $("idle-result").textContent = "Idle probe failed. See the error above.";
    error(cause.message);
  }
});
$("idle-load-action").addEventListener("click", () => void load(async () => {
  const choice = idleProbe;
  if (!choice || choice.breedId !== $("breed").value) throw new Error("Run the idle probe again for this breed.");
  if (![...$("source").options].some(option => option.value === choice.source)) {
    throw new Error(`Mapped idle source ${choice.source} is unavailable.`);
  }
  $("source").value = choice.source;
  await readSource(choice.actionId);
}));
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
  const source = $("source").value;
  const breed = $("breed").value;
  try {
    let playback = null;
    if ($("preview-audio").checked) {
      audioContext ??= new AudioContext();
      await resumeSoundContext(audioContext);
      playback = new SoundPreview(audioContext, "petVoices");
    }
    const rawSeed = $("seed").value;
    if (!/^\d{1,10}$/.test(rawSeed)) throw new Error("Enter a whole-number seed from 0 to 4294967295");
    let transition = null;
    if ($("transitions").checked) {
      const rawState = $("initial-state").value;
      if (!/^\d{1,8}$/.test(rawState)) throw new Error("Enter a valid initial state ID");
      transition = { model: createTransitionModel(sourceSummary), initialState: Number(rawState) };
    }
    const trace = await traceAction(detail, actions, { breedId: breed, source, seed: Number(rawSeed), transition });
    const soundNotes = [];
    if (playback) {
      await playback.prepare(trace.sounds, async id => {
        const sound = await resolveSound(breed, id);
        const { metadata } = sound;
        soundNotes.push(`Sound ${id}: ${metadata.name}; ${metadata.duration.toFixed(3)}s, ${metadata.sampleRate} Hz. ${metadata.warnings.join(" ")}`);
        return sound;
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
  $("breed").replaceChildren(...catalog.breeds.map((breed) => {
    const option = new Option(`${breed.name} (${breed.species})`, breed.id);
    option.dataset.species = breed.species;
    return option;
  }));
  await readBreed();
});
requestAnimationFrame(render);
