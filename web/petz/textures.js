import { sampleTexture } from "../shared/texture-placement.js";
import { suppressBrowserContextMenu } from "../shared/browser-game-page.js";
suppressBrowserContextMenu(window);
import { rawOrientationTrace } from "../shared/texture-orientation.js";
import { BaseTexturePreview, bodyTextureRequests, prepareBodyModel, prepareNativeShading, prepareNativeDepthOrder } from "./texture-body.js";
import { headAimTrace } from "./motion.js";
import { eyelidExpressionTargets, eyelidPose, blinkTrace, eyelidAimTrace, irisAimTrace } from "./eyelids.js";
import { NativeFuzzLookup, NATIVE_FUZZ_SAMPLE_COUNT } from "../shared/ball-surface.js";
import { NativeLineFuzzLookup } from "../shared/line-surface.js";
import { NATIVE_COLOR_STATE_BYTES, readNativeColorState, applyNativeColorState } from "./color-state.js";

const breed = document.getElementById("breed");
const reload = document.getElementById("reload");
const status = document.getElementById("status");
const error = document.getElementById("error");
const eyelidStatus = document.getElementById("eyelid-status");
const eyelidError = document.getElementById("eyelid-error");
const eyelidExpression = document.getElementById("eyelid-expression");
const eyelidInputs = new Map(["leftClosure", "rightClosure", "leftSlant", "rightSlant"].map(key =>
  [key, document.getElementById(`eyelid-${key.replace(/[A-Z]/g, char => `-${char.toLowerCase()}`)}`)]));
const eyelidRotations = ["left", "right", "head"].map(part => document.getElementById(`eyelid-${part}-rotation`));

function clearEyelids() {
  eyelidStatus.textContent = "No eyelid pose calculated.";
  eyelidError.hidden = true;
}

function readEyelids() {
  return Object.fromEntries([...eyelidInputs].map(([key, input]) => {
    if (!input.checkValidity() || input.value === "") throw new Error("Enter integer closure values from 0 through 100 and slants from -128 through 128.");
    return [key, input.valueAsNumber];
  }));
}

document.getElementById("eyelid-preset").addEventListener("click", () => {
  clearEyelids();
  try {
    const state = eyelidExpressionTargets(readEyelids(), eyelidExpression.value);
    for (const [key, input] of eyelidInputs) input.value = state[key];
  } catch (cause) {
    eyelidError.textContent = `Could not apply eyelid targets: ${cause.message}`;
    eyelidError.hidden = false;
  }
});
document.getElementById("eyelid-calculate").addEventListener("click", () => {
  clearEyelids();
  try {
    const rotations = eyelidRotations.map(input => {
      if (!/^\s*[+-]?\d+\s*,\s*[+-]?\d+\s*,\s*[+-]?\d+\s*$/.test(input.value)) {
        throw new Error("Each rotation requires exactly three comma-separated integers.");
      }
      return input.value.split(",").map(Number);
    });
    const pose = eyelidPose(readEyelids(), ...rotations);
    eyelidStatus.textContent = ["left", "right"].map(side => {
      const value = pose[side];
      return `${side === "left" ? "Left" : "Right"}: ${value.angle === null ? "open; no lid pass" :
        `adjusted closure ${value.closure}/100, edge angle ${value.angle}`}.`;
    }).join(" ");
  } catch (cause) {
    eyelidError.textContent = `Could not calculate eyelid pose: ${cause.message}`;
    eyelidError.hidden = false;
  }
});
[...eyelidInputs.values(), ...eyelidRotations].forEach(input => input.addEventListener("input", clearEyelids));
eyelidExpression.addEventListener("change", clearEyelids);
const gallery = document.getElementById("textures");
const limitations = document.getElementById("limitations");
const placementCanvas = document.getElementById("placement-canvas");
const placementContext = placementCanvas.getContext("2d");
const placementSelection = document.getElementById("placement-selection");
const placementStatus = document.getElementById("placement-status");
const diameter = document.getElementById("placement-diameter");
const horizontal = document.getElementById("placement-horizontal");
const vertical = document.getElementById("placement-vertical");
const placementReset = document.getElementById("placement-reset");
const placementControls = [diameter, horizontal, vertical, placementReset];
const orientationBall = document.getElementById("orientation-ball");
const orientationAnimation = document.getElementById("orientation-animation");
const orientationLoad = document.getElementById("orientation-load");
const orientationFrame = document.getElementById("orientation-frame");
const orientationStatus = document.getElementById("orientation-status");
const orientationHead = document.getElementById("orientation-head");
const orientationHeadAngles = ["yaw", "pitch", "roll"].map(axis => document.getElementById(`orientation-head-${axis}`));
let orientationGeneration = 0;
let orientationTrace = null;
let selectedPixels = null;
let catalogLoaded = false;
let generation = 0;
const bodyCanvas = document.getElementById("body-canvas");
const bodyContext = bodyCanvas.getContext("2d");
const bodyAnimation = document.getElementById("body-animation");
const bodyLoad = document.getElementById("body-load");
const bodyFrame = document.getElementById("body-frame");
const bodyPlay = document.getElementById("body-play");
const bodyStop = document.getElementById("body-stop");
const bodyTextures = document.getElementById("body-textures");
const bodyAttachments = document.getElementById("body-attachments");
const bodyProjections = document.getElementById("body-projections");
const bodyMoves = document.getElementById("body-moves");
const bodyHead = document.getElementById("body-head");
const bodyHeadRotation = document.getElementById("body-head-rotation");
const bodyHeadAim = document.getElementById("body-head-aim");
const bodyHeadAngles = ["yaw", "pitch", "roll"].map(axis => document.getElementById(`body-head-${axis}`));
const bodyExtensions = document.getElementById("body-extensions");
const bodyLegs = document.getElementById("body-legs");
const bodyEars = document.getElementById("body-ears");
const bodyFeet = document.getElementById("body-feet");
const bodySizes = document.getElementById("body-sizes");
const bodyFur = document.getElementById("body-fur");
const bodyPaintballs = document.getElementById("body-paintballs");
const bodyShading = document.getElementById("body-shading");
const bodyOrder = document.getElementById("body-order");
const bodyColors = document.getElementById("body-colors");
const bodyColorFile = document.getElementById("body-color-file");
const bodyColorClear = document.getElementById("body-color-clear");
const bodyColorStatus = document.getElementById("body-color-status");
let bodyColorBytes = null;
let bodyColorGeneration = 0;
let bodyFurLookup = null;
let bodyLineFurLookup = null;

function clearColorSnapshot() {
  bodyColorGeneration++;
  bodyColorBytes = null;
  bodyColorFile.value = "";
  bodyColors.checked = false;
  bodyColorClear.disabled = true;
  bodyColorStatus.textContent = "No color snapshot selected.";
}

async function readColorSnapshot() {
  const current = ++bodyColorGeneration, file = bodyColorFile.files[0];
  bodyColorBytes = null;
  bodyColors.checked = Boolean(file);
  bodyColorClear.disabled = !file;
  clearBody();
  error.hidden = true;
  if (!file) {
    bodyColorStatus.textContent = "No color snapshot selected.";
    return;
  }
  bodyColorStatus.textContent = "Reading color snapshot...";
  try {
    if (file.size !== NATIVE_COLOR_STATE_BYTES) throw new Error("A native color snapshot must contain exactly 2,628 bytes.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    readNativeColorState(bytes);
    if (current !== bodyColorGeneration) return;
    bodyColorBytes = bytes;
    bodyColorStatus.textContent = `${file.name}: 2,628 bytes read locally. Load the skeleton to validate and apply; shading is controlled separately.`;
  } catch (cause) {
    if (current !== bodyColorGeneration) return;
    bodyColorStatus.textContent = "No valid color snapshot loaded.";
    error.textContent = `Could not read color snapshot: ${cause.message}`;
    error.hidden = false;
  }
}

function previewLineFurLookup() {
  if (bodyLineFurLookup === null) {
    const sample = new Uint16Array(1);
    bodyLineFurLookup = new NativeLineFuzzLookup(() => crypto.getRandomValues(sample)[0] & 32767);
  }
  return bodyLineFurLookup;
}

function previewFurLookup() {
  if (bodyFurLookup === null) {
    const samples = new Uint16Array(NATIVE_FUZZ_SAMPLE_COUNT);
    for (let offset = 0; offset < samples.length; offset += 32768) {
      crypto.getRandomValues(samples.subarray(offset, offset + 32768));
    }
    let cursor = 0;
    bodyFurLookup = new NativeFuzzLookup(() => {
      const sample = samples[cursor++];
      if (sample === undefined) throw new Error("Fur preview sample inventory exhausted.");
      return sample & 32767;
    });
  }
  return bodyFurLookup;
}
const bodyEyelids = document.getElementById("body-eyelids");
const bodyEyeExpression = document.getElementById("body-eye-expression");
const bodyEyeAim = document.getElementById("body-eye-aim");
const bodyEyeGaze = document.getElementById("body-eye-gaze");
const bodyEyeOffsets = ["x", "y"].map(axis => document.getElementById(`body-eye-${axis}`));
const bodyGazeAim = document.getElementById("body-gaze-aim");
let bodyGaze = null;
let bodyGazeFrames = null;
const bodyBlink = document.getElementById("body-blink");
const bodyBlinkInputs = ["countdown", "close", "reopen"].map(name => document.getElementById(`body-blink-${name}`));
let bodyBlinkFrames = null;
let bodyEyeFrames = null;
const bodyScale = document.getElementById("body-scale");
const bodyFatness = document.getElementById("body-fatness");
const bodyAge = document.getElementById("body-age");
const bodyStatus = document.getElementById("body-status");
const bodyLimitations = document.getElementById("body-limitations");
let bodyGeneration = 0;
let bodyPreview = null;
let breedTextures = null;
let bodyRequest = null;
let bodyStart = 0;
let bodyStartFrame = 0;

function pauseBody() {
  if (bodyRequest !== null) cancelAnimationFrame(bodyRequest);
  bodyRequest = null;
  bodyStop.disabled = true;
  bodyPlay.disabled = !bodyPreview;
}

function clearBody() {
  bodyGeneration++;
  pauseBody();
  bodyPreview = null;
  bodyBlinkFrames = null;
  bodyEyeFrames = null;
  bodyGaze = null;
  bodyGazeFrames = null;
  bodyFrame.disabled = bodyPlay.disabled = bodyStop.disabled = bodyTextures.disabled = true;
  bodyFrame.value = "0";
  bodyFrame.max = "0";
  bodyContext?.clearRect(0, 0, bodyCanvas.width, bodyCanvas.height);
  bodyLimitations.replaceChildren();
  bodyStatus.textContent = "No skeleton preview loaded.";
  bodyLoad.disabled = !breedTextures;
}

function renderBody() {
  if (!bodyPreview) return;
  try {
    if (!bodyContext) throw new Error("Canvas 2D is required for the body preview.");
    const frame = Number(bodyFrame.value);
    bodyPreview.draw(bodyContext, frame, bodyTextures.checked);
    const model = bodyPreview.model;
    const added = model.balls.slice(model.baseBallCount).filter((ball, index) => ball.visible && !ball.whiskerTip &&
      (model.frameRadii ? model.frameRadii[frame][model.baseBallCount + index] : ball.radius) > 0).length;
    const projection = model.projectionStats;
    const eyes = bodyEyeFrames?.[frame].eyes;
    const gaze = bodyGazeFrames?.[frame] ?? bodyGaze;
    bodyStatus.textContent = `${bodyPreview.model.breed}, animation ${bodyPreview.model.animation}: ` +
      `frame ${frame + 1}/${model.frames.length}, ${bodyPreview.traces.size} ${model.frameRadii ? "texture-tracked" : "textured"} balls. ` +
      `${bodyTextures.checked ? "Textures enabled." : "Flat-color comparison."} ` +
      (bodyPreview.fur ? "Native ball fills and fur enabled. Original outline/material modes active. " : "") +
      (bodyPreview.lineFur ? `Native fuzzy connecting lines enabled${bodyTextures.checked ? " with inherited coat sampling" : ""}. ` : "") +
      (bodyPreview.paintballs ? `Native clipped paintballs enabled: ${bodyPreview.paintballStats.markings} nonempty marking surfaces. ` +
        (model.nativeColorState ? "Snapshot color-group overrides applied. " : model.nativeShading ?
          "Definition paint colors with prepared parent shading. " :
          "Static definition colors; dynamic color-group overrides are not applied. ") :
        model.paintballs?.length ? `${model.paintballs.length} paintball definitions imported; paintball drawing is disabled. ` : "") +
      (model.nativeShading ? `Prepared native depth shading enabled at contrast ${model.nativeShading.contrast}. ` : "") +
      (model.nativeDepthOrder ? "Prepared native draw order enabled: first threshold 0, then 4; no live reset capture. " : "") +
      (model.nativeColorState ? model.nativeShading ? "Explicit color snapshot applied before shading. " :
        "Explicit color snapshot applied at zero shade; live shading is not simulated. " : "") +
      (bodyPreview.eyelids ? `Native eye pass: ${bodyEyeExpression.options[bodyEyeExpression.selectedIndex].text}. ` : "") +
      (bodyPreview.eyelids && bodyPreview.fur ? "Native eye/iris outlines and fuzz active; lids remain zero-fuzz. " : "") +
      (gaze?.mode === 1 ? `Iris offset: ${gaze.x}, ${gaze.y}. ` :
        gaze?.mode === 2 ? "Iris centered before eyelid adjustment. " : "") +
      (bodyGazeFrames ? `Iris aim target: ${bodyGaze.x}, ${bodyGaze.y}. ` : "") +
      (eyes ? `Eyelid channels: closure ${eyes.leftClosure}/${eyes.rightClosure}; slant ${eyes.leftSlant}/${eyes.rightSlant}. ` : "") +
      (bodyBlinkFrames ? `Blink phase: ${bodyBlinkFrames[frame].closed ? "holding" : "waiting"}; countdown ${bodyBlinkFrames[frame].countdown}. ` : "") +
      (model.headRotationStats ? `Head rotation: ${model.headRotationStats.balls} balls around neck ${model.headRotationStats.pivot}. ` +
        `Head angles: ${model.headRotationFrames[frame].join(", ")}. ` : "") +
      `Whiskers: ${model.whiskers?.length ?? 0} connections. ` +
      (model.attachmentMode ? `${added} visible added balls with raw parent rotation.` :
        "Added balls excluded; breed ears and other details may be missing.") +
      (projection ? ` Project Ball: ${projection.base} base + ${projection.added} added-ball rules applied; ` +
        `${projection.excluded} excluded.` : " Project Ball off.") +
      (model.moveStats ? ` Native Move: ${model.moveStats.rules} rows using raw reference rotations.` : " Move offsets use fixed XYZ shifts.") +
      (model.headStats ? ` Head: ${model.headStats.balls} base balls; ` +
        `spacing ${model.headStats.positions ? `${model.headStats.pointPercent}%` : "unchanged (native caller guard)"}, ` +
        `BHD sizes ${model.headStats.sizePercent}%.` : " Head enlargement off.") +
      (model.extensionStats ? ` Extensions: body ${model.extensionStats.body}, face ${model.extensionStats.face} coordinate units.` :
        " Body/face extensions off.") +
      (model.legStats ? ` Static legs: front ${model.legStats.front}, hind ${model.legStats.hind} coordinate units.` :
        " Static leg extension off.") +
      (model.earStats ? ` Ears: ${model.earStats.balls} base points; ` +
        `${model.earStats.positions ? `${model.earStats.percent}%` : "unchanged (native caller guard)"}.` : " Ear extension off.") +
      (model.feetStats ? ` Feet: ${model.feetStats.balls} sized base balls; ` +
        `toe spacing ${model.feetStats.positions ? `${model.feetStats.pointPercent}%` : "unchanged (native caller guard)"}, ` +
        `BHD sizes ${model.feetStats.sizePercent}%.` : " Feet enlargement off.") +
      (model.sizeStats ? ` Native frame sizes: ${model.sizing.changes[frame].length} changes this frame; ` +
        `${model.sizeStats.references} added size references; ${model.ageStats ? "age-dependent" : model.scaleStats ? "breed" : "neutral"} ball scale ` +
        `${model.sizeStats.scale}/256, fatness ${model.sizeStats.fatness}/100, radii 0..64.` : " Native frame sizing off.") +
      (model.scaleStats ? ` ${model.ageStats ? "Age-dependent" : "Breed"} point scale: ${model.scaleStats.points}/256.` : "") +
      (model.sizing?.overrides?.length ? ` Ball Size Override: ${model.sizing.overrides.length} source rows resolved.` : "") +
      (model.ageStats ? ` ${model.ageAnatomyStats ? "Partial age anatomy" : "Age scales only"}: age ${model.ageStats.age}/100, ` +
        `juvenile weight ${model.ageStats.juvenileWeight}%, early scale offset ${model.ageStats.earlyOffset}; ` +
        (model.ageAnatomyStats ? `${model.ageAnatomyStats.changedBaseOffsets} changed base-size offsets. ` +
          `Age Thin/Fat: ${model.ageAnatomyStats.changedThinFat} changed ball entries. ` +
          `Age Move: ${model.ageAnatomyStats.moves.matched} matched, ${model.ageAnatomyStats.moves.adultOnly} adult-only, ` +
          `${model.ageAnatomyStats.moves.juvenileOnly} juvenile-only rows. ` +
          (model.ageAnatomyStats.moves.juvenileOnly ? "Juvenile-only Move rows remain active even at age 100. " : "") +
          `Age Project Ball: ${model.ageAnatomyStats.projections.matched} matched, ` +
          `${model.ageAnatomyStats.projections.adultOnly} adult-only, ${model.ageAnatomyStats.projections.juvenileOnly} juvenile-only, ` +
          `${model.ageAnatomyStats.projections.mismatched.length} mismatched row slots. ` +
          (model.ageAnatomyStats.projections.mismatched.length
            ? "Warning: mismatched juvenile Project Ball rows ignored; adult endpoints fade toward 100%. " : "") +
          `Age added balls: ${model.ageAnatomyStats.added.changedOffsets} changed offsets, ` +
          `${model.ageAnatomyStats.added.changedSizes} changed own sizes, ${model.ageAnatomyStats.added.changedFuzz} changed fuzz values; ` +
          `${model.ageAnatomyStats.added.flattened} parent chains flattened. ` +
          (!model.ageAnatomyStats.added.compatible ? "Warning: added-list counts differ; adult added parameters retained. " : "") +
          "Adult added styling, groups, references, coats and whiskers retained." : "adult anatomy retained.") : "");
  } catch (cause) {
    clearBody();
    error.textContent = `Could not draw skeleton: ${cause.message}`;
    error.hidden = false;
  }
}

function animateBody(timestamp) {
  if (!bodyPreview || document.hidden) {
    pauseBody();
    return;
  }
  if (bodyStart === 0) bodyStart = timestamp;
  const frame = Math.min(bodyPreview.model.frames.length - 1,
    bodyStartFrame + Math.floor((timestamp - bodyStart) * 15 / 1000));
  if (Number(bodyFrame.value) !== frame) {
    bodyFrame.value = frame;
    renderBody();
  }
  if (!bodyPreview || frame === bodyPreview.model.frames.length - 1) {
    pauseBody();
    return;
  }
  bodyRequest = requestAnimationFrame(animateBody);
}

async function loadBody() {
  clearBody();
  const current = bodyGeneration;
  bodyLoad.disabled = true;
  bodyStatus.textContent = "Loading geometry, raw rotations and required textures...";
  error.hidden = true;
  try {
    if (!bodyAnimation.checkValidity() || bodyAnimation.value === "") {
      throw new Error("Animation must be an integer from 0 through 4095.");
    }
    if (bodySizes.checked && !["neutral", "breed", "growth", "anatomy"].includes(bodyScale.value)) {
      throw new Error("Choose a valid native sizing scale profile.");
    }
    if (bodyEyelids.checked && !bodySizes.checked) throw new Error("Enable native frame sizing to render eyelids.");
    if (bodyFur.checked && !bodySizes.checked) throw new Error("Enable native frame sizing to render ball fur.");
    if (bodyPaintballs.checked && !bodyFur.checked) throw new Error("Enable native ball fills and fur to render paintballs.");
    if (bodyShading.checked && !bodyFur.checked) throw new Error("Enable native ball fills and fur to apply depth shading.");
    if (bodyShading.checked && !bodyAttachments.checked) throw new Error("Enable breed details to prepare complete native depth bounds.");
    if (bodyOrder.checked && (!bodyAttachments.checked || !bodyFur.checked || !bodyEyelids.checked)) {
      throw new Error("Enable breed details, native ball fills/fur and rendered eyelids/irises to apply prepared draw order.");
    }
    if (bodyColors.checked && bodyColorBytes === null) throw new Error("Select a valid color snapshot and wait for it to finish reading.");
    if (bodyColors.checked && !bodyFur.checked) throw new Error("Enable native ball fills and fur to apply a color snapshot.");
    const eyeState = bodyEyelids.checked ? eyelidExpressionTargets(
      { leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 }, bodyEyeExpression.value) : null;
    const aimEyes = eyeState !== null && bodyEyeAim.checked;
    let gaze = null;
    if (eyeState) {
      if (!["0", "1", "2"].includes(bodyEyeGaze.value)) throw new Error("Choose a valid iris direction mode.");
      if (bodyEyeGaze.value === "1") {
        if (bodyEyeOffsets.some(input => !input.checkValidity() || input.value === "")) {
          throw new Error("Iris offsets must be integers from -32767 through 32767.");
        }
        const [x, y] = bodyEyeOffsets.map(input => input.valueAsNumber);
        gaze = { mode: 1, x, y };
      } else if (bodyEyeGaze.value === "2") {
        gaze = { mode: 2 };
      }
    }
    const aimGaze = gaze?.mode === 1 && bodyGazeAim.checked;
    let blinkOptions = null;
    if (eyeState && bodyBlink.checked) {
      if (bodyBlinkInputs.some(input => !input.checkValidity() || input.value === "")) {
        throw new Error("Blink timing requires an integer countdown 0..256 and raw random samples 0..32767.");
      }
      const [initialCountdown, closeSample, reopenSample] = bodyBlinkInputs.map(input => input.valueAsNumber);
      blinkOptions = { initialCountdown, closeSample, reopenSample };
    }
    if (bodySizes.checked && (!bodyFatness.checkValidity() || bodyFatness.value === "")) {
      throw new Error("Native fatness must be an integer from 0 through 100.");
    }
    const useAge = bodySizes.checked && ["growth", "anatomy"].includes(bodyScale.value);
    const useAgeAnatomy = useAge && bodyScale.value === "anatomy";
    if (useAge && (!bodyAge.checkValidity() || bodyAge.value === "")) {
      throw new Error("Native age must be an integer from 0 through 100.");
    }
    const headRotation = bodyHeadRotation.checked ? bodyHeadAngles.map(input => input.valueAsNumber) : null;
    if (headRotation?.some(value => !Number.isInteger(value) || value < -128 || value > 128)) {
      throw new Error("Body head rotation angles must be integers from -128 through 128.");
    }
    const [base, ageScales] = await Promise.all([
      json(`/api/texture-model/${encodeURIComponent(breed.value)}?animation=${bodyAnimation.value}`),
      useAge ? json(`/api/${useAgeAnatomy ? "age-anatomy" : "age-scales"}/${encodeURIComponent(breed.value)}`) : Promise.resolve(null),
    ]);
    if (current !== bodyGeneration) return;
    const prepared = prepareBodyModel(useAge ? { ...base, ageScales } : base, {
      attachments: bodyAttachments.checked, projections: bodyProjections.checked, moves: bodyMoves.checked, head: bodyHead.checked,
      extensions: bodyExtensions.checked,
      legs: bodyLegs.checked,
      ears: bodyEars.checked, feet: bodyFeet.checked,
      sizes: bodySizes.checked,
      scales: bodySizes.checked && bodyScale.value !== "neutral",
      fatness: bodySizes.checked ? Number(bodyFatness.value) : 50,
      age: useAge ? Number(bodyAge.value) : null,
      ageAnatomy: useAgeAnatomy,
      headRotations: headRotation === null ? null : bodyHeadAim.checked
        ? headAimTrace([0, 0, 0], headRotation, base.frames.length) : base.frames.map(() => headRotation),
    });
    const colors = bodyColors.checked ? applyNativeColorState(prepared, bodyColorBytes) : prepared;
    const ordered = bodyOrder.checked ? prepareNativeDepthOrder(colors) : colors;
    const model = bodyShading.checked ? prepareNativeShading(ordered, ordered.shading?.contrast ?? 0) : ordered;
    const requests = bodyTextureRequests(model, {
      lineCoats: bodyFur.checked, paintballs: bodyPaintballs.checked, eyePass: bodyEyelids.checked,
    });
    const pixels = new Map(await Promise.all([...requests].map(async ([key, request]) => {
      const texture = breedTextures.textures.find(item => item.index === request.index);
      if (!texture?.available) throw new Error(texture?.error || `Missing texture ${request.index}`);
      const metadata = model.nativeColorState || model.nativeShading ? {
        ...texture, color: request.color,
        url: `/api/texture/${encodeURIComponent(breed.value)}?index=${request.index}&color=${request.color}`,
      } : texture.swatches.find(item => item.color === request.color);
      if (!metadata) throw new Error(`Missing color ${request.color} for texture ${request.index}`);
      const image = await textureImage(metadata);
      const source = new OffscreenCanvas(image.naturalWidth, image.naturalHeight);
      const context = source.getContext("2d");
      if (!context) throw new Error("Canvas 2D is required for body texture decoding.");
      context.drawImage(image, 0, 0);
      return [key, context.getImageData(0, 0, source.width, source.height)];
    })));
    if (current !== bodyGeneration) return;
    const eyeFrames = aimEyes ? eyelidAimTrace(
      { leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 }, eyeState, model.frames.length, blinkOptions)
      : blinkOptions ? blinkTrace(eyeState, model.frames.length, blinkOptions) : null;
    const gazeFrames = aimGaze ? irisAimTrace({ x: 0, y: 0 }, gaze, model.frames.length) : null;
    bodyPreview = new BaseTexturePreview(model, pixels, {
      eyelids: eyeFrames ? eyeFrames.map(frame => frame.eyes) : eyeState, gaze: gazeFrames ?? gaze,
      fur: bodyFur.checked ? previewFurLookup() : null,
      lineFur: bodyFur.checked ? previewLineFurLookup() : null,
      paintballs: bodyPaintballs.checked,
    });
    bodyBlinkFrames = blinkOptions ? eyeFrames : null;
    bodyEyeFrames = aimEyes ? eyeFrames : null;
    bodyGaze = gaze;
    bodyGazeFrames = gazeFrames;
    bodyFrame.max = model.frames.length - 1;
    bodyFrame.value = "0";
    bodyFrame.disabled = bodyPlay.disabled = bodyTextures.disabled = false;
    bodyLimitations.replaceChildren(...model.limitations.map(text => element("li", text)));
    renderBody();
  } catch (cause) {
    if (current !== bodyGeneration) return;
    clearBody();
    error.textContent = `Could not load textured skeleton: ${cause.message}`;
    error.hidden = false;
  } finally {
    if (current === bodyGeneration) bodyLoad.disabled = false;
  }
}

function clearOrientation() {
  orientationGeneration++;
  orientationTrace = null;
  orientationFrame.disabled = true;
  orientationFrame.value = "0";
  orientationFrame.max = "0";
  orientationLoad.disabled = !selectedPixels || orientationBall.options.length === 0;
  orientationStatus.textContent = "No raw rotation trace loaded.";
}

function clearPlacement() {
  selectedPixels = null;
  clearOrientation();
  orientationBall.replaceChildren();
  orientationBall.disabled = orientationAnimation.disabled = orientationLoad.disabled = true;
  placementContext?.clearRect(0, 0, placementCanvas.width, placementCanvas.height);
  placementSelection.textContent = "No swatch selected.";
  placementStatus.textContent = "Choose a loaded swatch to inspect placement.";
  placementControls.forEach(control => { control.disabled = true; });
}

function renderPlacement() {
  if (!selectedPixels) return;
  try {
    if (!placementContext) throw new Error("Canvas 2D is required for the placement preview.");
    const frame = orientationTrace?.[Number(orientationFrame.value)];
    const requestedX = frame ? frame.horizontal : Number(horizontal.value);
    const requestedY = frame ? frame.vertical : Number(vertical.value);
    const result = sampleTexture(selectedPixels, Number(diameter.value), requestedX, requestedY);
    const tile = new OffscreenCanvas(result.width, result.height);
    const context = tile.getContext("2d");
    if (!context) throw new Error("Canvas 2D is required for texture sampling.");
    context.putImageData(new ImageData(result.data, result.width, result.height), 0, 0);
    placementContext.clearRect(0, 0, 512, 256);
    placementContext.save();
    try {
      placementContext.imageSmoothingEnabled = false;
      placementContext.drawImage(tile, 16, 16, 224, 224);
      placementContext.beginPath();
      placementContext.arc(384, 128, 112, 0, Math.PI * 2);
      placementContext.clip();
      placementContext.drawImage(tile, 272, 16, 224, 224);
    } finally {
      placementContext.restore();
    }
    const p = result.placement;
    placementStatus.textContent = `${p.diameter}px window at (${p.x}, ${p.y}) in the 256px tile. ` +
      `Requested angles (${requestedX}, ${requestedY}); returned angles (${p.horizontal}, ${p.vertical}). ` +
      `Wrap periods (${p.periodX}, ${p.periodY})px. ${p.rebased ? "Native angle state rebased." : "No wrap."}`;
    if (frame) {
      orientationStatus.textContent = `Frame ${Number(orientationFrame.value) + 1}/${orientationTrace.length}: ` +
        `rotation bytes (${frame.rotation.join(", ")}), angle deltas (${frame.deltaX}, ${frame.deltaY}). ` +
        (frame.headRotation ? `Explicit head rotation (${frame.headRotation.join(", ")}); texture-only experiment, neutral body rotation. `
          : "Raw rotations only; neutral actor/head transforms. ") + "Fixed sampling diameter.";
    }
  } catch (cause) {
    clearPlacement();
    error.textContent = `Could not preview texture placement: ${cause.message}`;
    error.hidden = false;
  }
}

function selectSwatch(image, metadata, caption) {
  try {
    const source = new OffscreenCanvas(image.naturalWidth, image.naturalHeight);
    const context = source.getContext("2d");
    if (!context) throw new Error("Canvas 2D is required for texture sampling.");
    context.drawImage(image, 0, 0);
    selectedPixels = context.getImageData(0, 0, source.width, source.height);
    clearOrientation();
    const balls = metadata.baseBalls.filter(ball => ball.color >= 10 && ball.color < 150 &&
      (metadata.color === null || ball.color === metadata.color));
    orientationBall.replaceChildren(...balls.map(ball => {
      const option = element("option", `Ball ${ball.id}, color ${ball.color}`);
      option.value = ball.id;
      return option;
    }));
    orientationBall.disabled = orientationAnimation.disabled = orientationLoad.disabled = balls.length === 0;
    orientationStatus.textContent = balls.length ? "Load an original rotation trace, or continue using manual angles."
      : "This swatch has no texture-eligible base ball. Use the skeleton experiment for raw added-ball attachments.";
    placementSelection.textContent = `${metadata.name}: ${caption}`;
    placementControls.forEach(control => { control.disabled = false; });
    error.hidden = true;
    renderPlacement();
  } catch (cause) {
    clearPlacement();
    error.textContent = `Could not select texture swatch: ${cause.message}`;
    error.hidden = false;
  }
}

async function json(url) {
  const response = await fetch(url);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
}

function element(tag, text, className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

async function textureImage(metadata) {
  const response = await fetch(metadata.url);
  if (!response.ok) {
    const result = await response.json();
    throw new Error(result.error || `Texture request failed (${response.status})`);
  }
  const url = URL.createObjectURL(await response.blob());
  try {
    const image = new Image();
    // Image.decode() can wait for a render cycle in a hidden browser tab.
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error(`Could not decode texture: ${metadata.name}`));
      image.src = url;
    });
    if (image.naturalWidth !== metadata.width || image.naturalHeight !== metadata.height) {
      throw new Error(`Texture dimensions do not match metadata: ${metadata.name}`);
    }
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function swatch(metadata, caption) {
  const image = await textureImage(metadata);
  image.alt = `${metadata.name}: ${caption}`;
  const figure = document.createElement("figure");
  figure.append(image, element("figcaption", caption));
  const button = element("button", "Inspect placement");
  button.type = "button";
  button.setAttribute("aria-label", `Inspect ${metadata.name}, ${caption}`);
  button.addEventListener("click", () => selectSwatch(image, metadata, caption));
  figure.append(button);
  return figure;
}

async function textureCard(texture) {
  const card = element("article", "", "card texture-card");
  card.append(element("h2", `#${texture.index} ${texture.name}`));
  const mode = texture.mode === 1 ? "Recolor the coat using the ball's palette family"
    : texture.mode === 0 ? "Preserve palette families; adjust shading"
      : `Recolor palette family ${Math.floor((texture.mode - 10) / 10)}; preserve other markings`;
  card.append(element("p", `Mode ${texture.mode}: ${mode}.`));
  card.append(element("p", texture.balls.length ? `Referenced by balls: ${texture.balls.join(", ")}`
    : "Declared in the adult Texture List, but not referenced by its current balls.", "small-note"));
  if (!texture.available) {
    const warning = element("p", `Unavailable original resource: ${texture.error}`, "texture-warning");
    warning.setAttribute("role", "status");
    card.append(warning);
    return card;
  }
  card.append(element("p", `${texture.width} x ${texture.height} pixels. Nearest-neighbor display.`));
  const figures = element("div", "", "texture-swatches");
  figures.append(...await Promise.all([
    swatch(texture, "Original bitmap palette"),
    ...texture.swatches.map(item => swatch({ ...item, baseBalls: texture.baseBalls }, `Ball color ${item.color}`)),
  ]));
  card.append(figures);
  return card;
}

async function load() {
  const current = ++generation;
  breed.disabled = reload.disabled = true;
  gallery.replaceChildren();
  limitations.replaceChildren();
  breedTextures = null;
  clearColorSnapshot();
  clearBody();
  bodyAnimation.disabled = bodyAttachments.disabled = bodyProjections.disabled = bodyMoves.disabled = bodyHead.disabled =
    bodyExtensions.disabled = bodyLegs.disabled = bodyEars.disabled = bodyFeet.disabled = bodySizes.disabled = bodyFur.disabled = bodyPaintballs.disabled =
    bodyScale.disabled = bodyFatness.disabled = bodyAge.disabled = bodyColors.disabled = bodyColorFile.disabled = bodyShading.disabled = bodyOrder.disabled = true;
  clearPlacement();
  error.hidden = true;
  status.textContent = "Loading original textures and remapped swatches...";
  try {
    if (!catalogLoaded) {
      const catalog = await json("/api/catalog");
      if (current !== generation) return;
      breed.replaceChildren(...catalog.breeds.map(item => {
        const option = element("option", `${item.name} (${item.species})`);
        option.value = item.id;
        return option;
      }));
      const tabby = catalog.breeds.find(item => item.name === "Tabby");
      if (tabby) breed.value = tabby.id;
      catalogLoaded = true;
    }
    const result = await json(`/api/textures/${encodeURIComponent(breed.value)}`);
    const count = result.textures.reduce((total, item) => total + (item.available ? 1 + item.swatches.length : 0), 0);
    if (count > 64) throw new Error("Texture inspector is limited to 64 swatches per breed.");
    const cards = await Promise.all(result.textures.map(textureCard));
    if (current !== generation) return;
    gallery.replaceChildren(...cards);
    breedTextures = result;
    bodyAnimation.disabled = bodyAttachments.disabled = bodyProjections.disabled = bodyMoves.disabled = bodyHead.disabled =
      bodyExtensions.disabled = bodyLegs.disabled = bodyEars.disabled = bodyFeet.disabled = bodySizes.disabled = bodyFur.disabled = bodyPaintballs.disabled =
      bodyColors.disabled = bodyColorFile.disabled = bodyShading.disabled = bodyOrder.disabled = bodyLoad.disabled = false;
    bodyScale.disabled = bodyFatness.disabled = !bodySizes.checked;
    bodyAge.disabled = !bodySizes.checked || !["growth", "anatomy"].includes(bodyScale.value);
    limitations.replaceChildren(...result.limitations.map(text => element("li", text)));
    const missing = result.textures.filter(item => !item.available).length;
    status.textContent = `${result.breed}: ${result.textures.length} texture entries, ${count} PNG swatches, ${missing} unavailable resources.`;
    gallery.querySelector("figure button")?.click();
  } catch (cause) {
    if (current !== generation) return;
    gallery.replaceChildren();
    error.textContent = `Could not load coat textures: ${cause.message}`;
    error.hidden = false;
    status.textContent = "No texture preview loaded. Reload or choose another breed to retry.";
  } finally {
    if (current === generation) {
      breed.disabled = !catalogLoaded;
      reload.disabled = false;
    }
  }
}

breed.addEventListener("change", load);
reload.addEventListener("click", load);
[diameter, horizontal, vertical].forEach(control => control.addEventListener("input", () => {
  clearOrientation();
  renderPlacement();
}));
placementReset.addEventListener("click", () => {
  clearOrientation();
  diameter.value = "64";
  horizontal.value = vertical.value = "0";
  renderPlacement();
});
async function loadOrientation() {
  clearOrientation();
  const current = orientationGeneration;
  orientationLoad.disabled = true;
  error.hidden = true;
  // Clear the previous sampled pose before loading a new trace.
  placementContext?.clearRect(0, 0, 512, 256);
  placementStatus.textContent = "Loading raw orientation...";
  orientationStatus.textContent = "Loading original base-ball rotation bytes...";
  try {
    if (!orientationAnimation.checkValidity() || orientationAnimation.value === "") {
      throw new Error("Animation must be an integer from 0 through 4095.");
    }
    const headRotation = orientationHead.checked ? orientationHeadAngles.map(input => input.valueAsNumber) : null;
    if (headRotation?.some(value => !Number.isInteger(value) || value < -128 || value > 128)) {
      throw new Error("Head rotation angles must be integers from -128 through 128.");
    }
    const result = await json(`/api/orientation/${encodeURIComponent(breed.value)}?animation=${orientationAnimation.value}&ball=${orientationBall.value}`);
    if (current !== orientationGeneration) return;
    if (!selectedPixels) throw new Error("No texture selected.");
    const trace = rawOrientationTrace(result.rotations, selectedPixels.width, selectedPixels.height, Number(diameter.value),
      headRotation === null ? null : result.rotations.map(() => headRotation));
    orientationTrace = trace;
    orientationFrame.max = trace.length - 1;
    orientationFrame.value = "0";
    orientationFrame.disabled = false;
    renderPlacement();
  } catch (cause) {
    if (current !== orientationGeneration) return;
    clearOrientation();
    placementContext?.clearRect(0, 0, 512, 256);
    placementStatus.textContent = "No raw animation preview loaded.";
    error.textContent = `Could not load raw orientation: ${cause.message}`;
    error.hidden = false;
  } finally {
    if (current === orientationGeneration) orientationLoad.disabled = false;
  }
}
orientationLoad.addEventListener("click", loadOrientation);
orientationHead.addEventListener("change", () => {
  orientationHeadAngles.forEach(input => { input.disabled = !orientationHead.checked; });
  clearOrientation();
  renderPlacement();
});
orientationHeadAngles.forEach(input => input.addEventListener("input", () => {
  clearOrientation();
  renderPlacement();
}));
orientationFrame.addEventListener("input", renderPlacement);
[orientationBall, orientationAnimation].forEach(control => control.addEventListener("change", () => {
  clearOrientation();
  renderPlacement();
}));
bodyLoad.addEventListener("click", loadBody);
bodyAnimation.addEventListener("input", clearBody);
bodyAttachments.addEventListener("change", clearBody);
bodyFur.addEventListener("change", clearBody);
bodyPaintballs.addEventListener("change", clearBody);
bodyShading.addEventListener("change", clearBody);
bodyOrder.addEventListener("change", clearBody);
bodyColors.addEventListener("change", clearBody);
bodyColorFile.addEventListener("change", readColorSnapshot);
bodyColorClear.addEventListener("click", () => {
  clearColorSnapshot();
  clearBody();
  error.hidden = true;
});
bodyProjections.addEventListener("change", clearBody);
bodyMoves.addEventListener("change", clearBody);
bodyHead.addEventListener("change", clearBody);
bodyEyelids.addEventListener("change", () => {
  bodyEyeExpression.disabled = !bodyEyelids.checked;
  bodyEyeAim.disabled = !bodyEyelids.checked;
  bodyEyeGaze.disabled = !bodyEyelids.checked;
  bodyGazeAim.disabled = !bodyEyelids.checked || bodyEyeGaze.value !== "1";
  bodyEyeOffsets.forEach(input => { input.disabled = !bodyEyelids.checked || bodyEyeGaze.value !== "1"; });
  bodyBlink.disabled = !bodyEyelids.checked;
  bodyBlinkInputs.forEach(input => { input.disabled = !bodyEyelids.checked || !bodyBlink.checked; });
  clearBody();
});
bodyEyeExpression.addEventListener("change", clearBody);
bodyEyeAim.addEventListener("change", clearBody);
bodyGazeAim.addEventListener("change", clearBody);
bodyEyeGaze.addEventListener("change", () => {
  bodyGazeAim.disabled = !bodyEyelids.checked || bodyEyeGaze.value !== "1";
  bodyEyeOffsets.forEach(input => { input.disabled = !bodyEyelids.checked || bodyEyeGaze.value !== "1"; });
  clearBody();
});
bodyEyeOffsets.forEach(input => input.addEventListener("input", clearBody));
bodyBlink.addEventListener("change", () => {
  bodyBlinkInputs.forEach(input => { input.disabled = !bodyEyelids.checked || !bodyBlink.checked; });
  clearBody();
});
bodyBlinkInputs.forEach(input => input.addEventListener("input", clearBody));
bodyHeadRotation.addEventListener("change", () => {
  bodyHeadAngles.forEach(input => { input.disabled = !bodyHeadRotation.checked; });
  bodyHeadAim.disabled = !bodyHeadRotation.checked;
  clearBody();
});
bodyHeadAim.addEventListener("change", clearBody);
bodyHeadAngles.forEach(input => input.addEventListener("input", clearBody));
bodyExtensions.addEventListener("change", clearBody);
bodyLegs.addEventListener("change", clearBody);
bodyEars.addEventListener("change", clearBody);
bodyFeet.addEventListener("change", clearBody);
bodySizes.addEventListener("change", () => {
  bodyScale.disabled = bodyFatness.disabled = !breedTextures || !bodySizes.checked;
  bodyAge.disabled = bodyScale.disabled || !["growth", "anatomy"].includes(bodyScale.value);
  clearBody();
});
bodyScale.addEventListener("change", () => {
  bodyAge.disabled = !breedTextures || !bodySizes.checked || !["growth", "anatomy"].includes(bodyScale.value);
  clearBody();
});
bodyFatness.addEventListener("input", clearBody);
bodyAge.addEventListener("input", clearBody);
bodyFrame.addEventListener("input", () => { pauseBody(); renderBody(); });
bodyTextures.addEventListener("change", renderBody);
bodyStop.addEventListener("click", pauseBody);
bodyPlay.addEventListener("click", () => {
  if (!bodyPreview || document.hidden) return;
  pauseBody();
  if (Number(bodyFrame.value) === bodyPreview.model.frames.length - 1) {
    bodyFrame.value = "0";
    renderBody();
  }
  if (!bodyPreview) return;
  bodyStartFrame = Number(bodyFrame.value);
  bodyStart = 0;
  bodyPlay.disabled = true;
  bodyStop.disabled = false;
  bodyRequest = requestAnimationFrame(animateBody);
});
document.addEventListener("visibilitychange", () => { if (document.hidden) pauseBody(); });
load();
