// Page controller for Image Maker (/tools/image-maker/).
// Coordinates up to 200 local .pet, .baby, .ini, and .toy files or built-in stock
// characters and toys from Petz, Oddballz, and Babyz on one shared mixed canvas,
// with Petz and Babyz clothes, Playpen wallpapers, cross-game playscenes, custom
// picture uploads, interactive drag placement, per-item frame controls, and
// GIF, PNG, and JPEG XL downloads.

import { PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { suppressBrowserContextMenu } from "../../shared/browser-game-page.js";
import { encodePhotoRgbaPng } from "../../shared/browser-photo-encoding.js";
import { browserPictureJxlFile } from "../../shared/browser-picture-jxl.js";
import { browserPictureKeeper } from "../../shared/browser-picture-keep.js";
import {
  PROVENANCE_FLAGS,
  PROVENANCE_FORMAT,
  PROVENANCE_TOOL,
  attachJxlProvenance,
  attachPngProvenance,
  embedPixelWatermarkRgba,
} from "../../shared/image-provenance.js";
import { eyelidExpressionTargets } from "../eyelids.js";
import { toggleWornGarment } from "./clothes.js";
import {
  packToyPaint,
  parseHexRgbTuple,
  rgbToHex,
  toggleBabyzWornGarment,
} from "./paint-palettes.js";
import { toyPaintRamp } from "../toy-paint-color.js";
import {
  BABYZ_PLAYSCENES,
  CHAIN_END_MODES,
  DEFAULT_ENGINE_VERSION,
  IMAGE_LIMITS,
  NEUTRAL_EYES,
  ODDBALLZ_PLAYSCENES,
  PAIRED_PETZ_INTERACTIONS,
  PETZ4_ENGINE_DELAY_CS,
  PETZ4_PLAYSCENES,
  PETZ5_ENGINE_DELAY_CS,
  PETZ5_PLAYSCENES,
  STEP_ORDER_MODES,
  STEP_SPEED_VALUES,
  VIEW_PRESETS,
  assembleChainTimeline,
  degreesToTurn,
  detectEngineVersionFromDelayCs,
  effectiveMaxGifFrames,
  engineDelayCsForVersion,
  filterShotsByCutFrames,
  formatCutFrameList,
  formatDelaySummary,
  pairedInteractionsForSoloSpecies,
  pairedInteractionsForSpecies,
  parseCutFrameList,
  readStoredTiming,
  resolvePairedInteractionRoles,
  resolveSoloPairedInteraction,
  turnToDegrees,
  writeStoredTiming,
} from "./presets.js";
import {
  clampPairMoveDelta,
  clampPairSpacing,
  clampPetScale,
  compositeSceneFrame,
  computeAutoSceneBounds,
  computePairedAlignment,
  computeResizedPlacement,
  computeRotatedAngle,
  computeTimelineSceneFrameCount,
  fitBackgroundSize,
  hitTestPet,
  hitTestSelectionHandle,
  normalizeRotation,
  resolveLayerShotState,
  selectionBoxHandles,
  suggestPetScale,
} from "./scene.js";
import {
  classifyClipItemHint,
  matchRecommendedToys,
  normalizeConnectedToySpec,
  resolveAutoToySocket,
  toySocketsForGame,
} from "./toy-attachments.js";
import {
  DEFAULT_SETUP_ARCHIVE_FORMAT,
  IMAGE_MAKER_SETUPS_FOLDER,
  IMAGE_MAKER_SETUPS_RECYCLE_SCOPE,
  createImageMakerSetupsFileManager,
  detectAnimationSetupSections,
  duplicateAnimationSetup,
  encodeAnimationSetupsZip,
  exportAllSetupsZip,
  filterAnimationSetupForBatch,
  filterAnimationSetupSections,
  imageMakerSetupRefusal,
  importSetupsIntoLibrary,
  isDesktopImageMakerResources,
  listSavedAnimationSetups,
  normalizeAnimationSetupFilename,
  openImageMakerSetupsStore,
  readStoredSetupArchiveFormat,
  resolveTreeFolderPaths,
  sanitizeBatchSubfolderName,
  serializeAnimationSetupBytes,
  validateAnimationSetupBytes,
  writeStoredSetupArchiveFormat,
} from "./setups.js";
import { createFileManagerFolders } from "../../shared/browser-file-manager-folders.js";
import { createBrowserI18n } from "../../shared/browser-i18n.js";
import { isZipBytes } from "../../shared/reframed-package-zip.js";
import { createRecycleBin } from "../browser-recycle-bin.js";

suppressBrowserContextMenu(window);

const byId = id => document.getElementById(id);
const sceneItemsTitle = byId("scene-items-title");
const drop = byId("drop");
const petInput = byId("pet");
const filenameLabel = byId("filename");
const dropHint = byId("drop-hint");
const petCountEl = byId("pet-count");
const petBar = byId("pet-bar");
const petList = byId("pet-list");
const petBarMeta = byId("pet-bar-meta");
const activePetLabel = byId("active-pet-label");
const duplicatePetBtn = byId("duplicate-pet");
const moveBackBtn = byId("move-back");
const moveFrontBtn = byId("move-front");
const clearPetsBtn = byId("clear-pets");

const status = byId("status");
const notice = byId("notice");
const result = byId("result");
const exportHint = byId("export-hint");
const exportStatus = byId("export-status");
const dimensions = byId("dimensions");
const stage = byId("stage");
const canvas = byId("canvas");
const ctx = canvas.getContext("2d");
const playback = byId("playback");
const playbackPet = byId("playback-pet");
const togglePlay = byId("toggle-play");
const prevFrame = byId("prev-frame");
const nextFrame = byId("next-frame");
const frameCounter = byId("frame-counter");
const cutFrameBtn = byId("cut-frame");
const undoCutBtn = byId("undo-cut");
const restoreCutsBtn = byId("restore-cuts");
const togglePlayAll = byId("toggle-play-all");
const scrubberRow = byId("scrubber-row");
const frameScrubber = byId("frame-scrubber");
const download = byId("download");

const animationFieldset = byId("animation");
const bodyLookFieldset = byId("body-look");
const bodyAgeLabel = byId("body-age-label");
const bodyAgeInput = byId("body-age");
const bodyAgeValue = byId("body-age-value");
const bodyFatnessInput = byId("body-fatness");
const bodyFatnessValue = byId("body-fatness-value");
const bodyScaleInput = byId("body-scale");
const bodyScaleValue = byId("body-scale-value");
const ballScaleInput = byId("ball-scale");
const ballScaleValue = byId("ball-scale-value");
const bodyHeadInput = byId("body-head");
const bodyHeadValue = byId("body-head-value");
const bodyEarsLabel = byId("body-ears-label");
const bodyEarsInput = byId("body-ears");
const bodyEarsValue = byId("body-ears-value");
const bodyPawsLabel = byId("body-paws-label");
const bodyPawsInput = byId("body-paws");
const bodyPawsValue = byId("body-paws-value");
const bodyLengthLabel = byId("body-length-label");
const bodyLengthInput = byId("body-length");
const bodyLengthValue = byId("body-length-value");
const bodyFaceLabel = byId("body-face-label");
const bodyFaceInput = byId("body-face");
const bodyFaceValue = byId("body-face-value");
const bodyLegsLabel = byId("body-legs-label");
const bodyLegsInput = byId("body-legs");
const bodyLegsValue = byId("body-legs-value");
const bodyZScaleLabel = byId("body-zscale-label");
const bodyZScaleInput = byId("body-zscale");
const bodyZScaleValue = byId("body-zscale-value");
const bodyFuzzInput = byId("body-fuzz");
const bodyFuzzValue = byId("body-fuzz-value");
const resetBodyButton = byId("reset-body");
const cameraFieldset = byId("camera");
const camera3d = byId("camera-3d");
const chainSummaryEl = byId("chain-summary");
const chainAddStepBtn = byId("chain-add-step");
const chainStepList = byId("chain-step-list");
const chainStepToolbar = byId("chain-step-toolbar");
const chainActiveLabel = byId("chain-active-label");
const chainDupStepBtn = byId("chain-dup-step");
const chainMovePrevBtn = byId("chain-move-prev");
const chainMoveNextBtn = byId("chain-move-next");
const chainRemoveStepBtn = byId("chain-remove-step");
const chainClearBtn = byId("chain-clear");
const chainTimingScope = byId("chain-timing-scope");
const chainTimelineTitle = byId("chain-timeline-title");
const stepOrderSelect = byId("step-order");
const stepRepeatInput = byId("step-repeat");
const stepSpeedSelect = byId("step-speed");
const stepHoldStartInput = byId("step-hold-start");
const stepHoldEndInput = byId("step-hold-end");
const chainEndModeSelect = byId("chain-end-mode");
const chainStartDelayInput = byId("chain-start-delay");
const presetPicker = byId("preset-picker");
const pairedModeLabel = byId("paired-mode-label");
const pairedPicker = byId("paired-picker");
const pairedHint = byId("paired-hint");
const pairedControls = byId("paired-controls");
const pairedPartnerSelect = byId("paired-partner");
const pairedActionSelect = byId("paired-action");
const pairedSpacingRow = byId("paired-spacing-row");
const pairedSpacingInput = byId("paired-spacing");
const pairedSpacingValue = byId("paired-spacing-value");
const pairedSwapBtn = byId("paired-swap");
const pairedSyncBtn = byId("paired-sync");
const pairedUnlinkBtn = byId("paired-unlink");
const pairedDuplicateBtn = byId("paired-duplicate");
const allClipsPicker = byId("all-clips-picker");
const presetSelect = byId("preset");
const clipSearch = byId("clip-search");
const standingOnly = byId("standing-only");
const clipList = byId("clip-list");
const clipStartInput = byId("clip-start");
const clipEndInput = byId("clip-end");
const resetClipTrimBtn = byId("reset-clip-trim");
const cutFramesPanel = byId("cut-frames-panel");
const cutFramesScope = byId("cut-frames-scope");
const trimBeforeFrameBtn = byId("trim-before-frame");
const trimAfterFrameBtn = byId("trim-after-frame");
const cutCurrentFrameBtn = byId("cut-current-frame");
const resetCutFramesBtn = byId("reset-cut-frames");
const cutFramesInput = byId("cut-frames-input");
const cutFramesGrid = byId("cut-frames-grid");
const connectedToyPanel = byId("connected-toy-panel");
const connectedToyScope = byId("connected-toy-scope");
const connectedToyRecommendBar = byId("connected-toy-recommend-bar");
const connectedToyHint = byId("connected-toy-hint");
const connectedToyQuickBtn = byId("connected-toy-quick");
const connectedToyUploadRow = byId("connected-toy-upload-row");
const connectedToyUploadInput = byId("connected-toy-upload");
const connectedToyUploadStatus = byId("connected-toy-upload-status");
const connectedToySearchInput = byId("connected-toy-search");
const connectedToySelect = byId("connected-toy-select");
const connectedToyOptions = byId("connected-toy-options");
const connectedToySocketSelect = byId("connected-toy-socket");
const connectedToyClipSelect = byId("connected-toy-clip");
const connectedToyPaletteSelect = byId("connected-toy-palette");
const connectedToyXInput = byId("connected-toy-x");
const connectedToyXValue = byId("connected-toy-x-value");
const connectedToyYInput = byId("connected-toy-y");
const connectedToyYValue = byId("connected-toy-y-value");
const connectedToyScaleInput = byId("connected-toy-scale");
const connectedToyScaleValue = byId("connected-toy-scale-value");
const connectedToyAngleInput = byId("connected-toy-angle");
const connectedToyAngleValue = byId("connected-toy-angle-value");
const connectedToyFlipCheck = byId("connected-toy-flip");
const connectedToyResetBtn = byId("connected-toy-reset");
const connectedToyClearBtn = byId("connected-toy-clear");
const applyToyAllStepsBtn = byId("apply-toy-all-steps");
const inPlace = byId("in-place");

const viewSelect = byId("view");
const motionSelect = byId("motion");
const angleUnitsSelect = byId("angle-units");
const yawInput = byId("yaw");
const pitchInput = byId("pitch");
const rollInput = byId("roll");
const tiltInput = byId("tilt");
const yawValue = byId("yaw-value");
const pitchValue = byId("pitch-value");
const rollValue = byId("roll-value");
const tiltValue = byId("tilt-value");
const headYawInput = byId("head-yaw");
const headPitchInput = byId("head-pitch");
const headRollInput = byId("head-roll");
const headYawValue = byId("head-yaw-value");
const headPitchValue = byId("head-pitch-value");
const headRollValue = byId("head-roll-value");
const headRotationTitle = byId("head-rotation-title");
const headRotationGrid = byId("head-rotation-grid");
const resetAngles = byId("reset-angles");
const expressionRow = byId("expression-row");
const expressionSelect = byId("expression");
const gazeRow = byId("gaze-row");
const gazeModeSelect = byId("gaze-mode");
const gazeOffsetGrid = byId("gaze-offset-grid");
const gazeXInput = byId("gaze-x");
const gazeYInput = byId("gaze-y");
const gazeXValue = byId("gaze-x-value");
const gazeYValue = byId("gaze-y-value");
const fineEyelidsDetails = byId("fine-eyelids");
const lidLeftClosureInput = byId("lid-left-closure");
const lidRightClosureInput = byId("lid-right-closure");
const lidLeftSlantInput = byId("lid-left-slant");
const lidRightSlantInput = byId("lid-right-slant");
const lidLeftClosureValue = byId("lid-left-closure-value");
const lidRightClosureValue = byId("lid-right-closure-value");
const lidLeftSlantValue = byId("lid-left-slant-value");
const lidRightSlantValue = byId("lid-right-slant-value");
const blinkRow = byId("blink-row");
const blinkCheck = byId("blink");
const applyCameraAllStepsBtn = byId("apply-camera-all-steps");
const savedSetupsCountEl = byId("saved-setups-count");
const posePresetBar = byId("pose-preset-bar");
const setupArchiveFormatSelect = byId("setup-archive-format");
const openSetupsManagerBtn = byId("open-setups-manager");
const openBatchPoseBtn = byId("open-batch-pose");
const saveSetupNameInput = byId("save-setup-name");
const saveSetupBtn = byId("save-setup-btn");
const savedSetupsListEl = byId("saved-setups-list");
const renameSetupRowEl = byId("rename-setup-row");
const renameSetupInput = byId("rename-setup-input");
const renameSetupSaveBtn = byId("rename-setup-save");
const renameSetupCancelBtn = byId("rename-setup-cancel");
const savedSetupActionsEl = byId("saved-setup-actions");
const applySavedSetupBtn = byId("apply-saved-setup");
const updateSavedSetupBtn = byId("update-saved-setup");
const editSavedSetupBtn = byId("edit-saved-setup");
const renameSavedSetupBtn = byId("rename-saved-setup");
const duplicateSavedSetupBtn = byId("duplicate-saved-setup");
const deleteSavedSetupBtn = byId("delete-saved-setup");
const exportPoseJsonBtn = byId("export-pose-json");
const importPoseLabel = byId("import-pose-label");
const importPoseJsonInput = byId("import-pose-json");
const poseJsonStatus = byId("pose-json-status");

const editSetupDialog = byId("edit-setup-dialog");
const editSetupCloseBtn = byId("edit-setup-close");
const editSetupNameInput = byId("edit-setup-name");
const editSecAnimationCheck = byId("edit-sec-animation");
const editSecPoseCheck = byId("edit-sec-pose");
const editSecPlacementCheck = byId("edit-sec-placement");
const editSecTimingCheck = byId("edit-sec-timing");
const editSecBodyCheck = byId("edit-sec-body");
const editSecPaintCheck = byId("edit-sec-paint");
const editSecClothesCheck = byId("edit-sec-clothes");
const editSetupFromActiveBtn = byId("edit-setup-from-active");
const editSetupJsonInput = byId("edit-setup-json");
const editSetupStatus = byId("edit-setup-status");
const editSetupSaveBtn = byId("edit-setup-save");
const editSetupCancelBtn = byId("edit-setup-cancel");

const batchPoseDialog = byId("batch-pose-dialog");
const batchPoseCloseBtn = byId("batch-pose-close");
const batchChooseFolderBtn = byId("batch-choose-folder");
const batchFolderSummaryEl = byId("batch-folder-summary");
const batchFolderPathEl = byId("batch-folder-path");
const batchPoseSelect = byId("batch-pose-select");
const batchSubfolderInput = byId("batch-subfolder-input");
const batchFormatSelect = byId("batch-format-select");
const batchApplyBodyCheck = byId("batch-apply-body");
const batchApplyPaintCheck = byId("batch-apply-paint");
const batchApplyClothesCheck = byId("batch-apply-clothes");
const batchProgressWrap = byId("batch-progress-wrap");
const batchProgressBar = byId("batch-progress-bar");
const batchProgressCount = byId("batch-progress-count");
const batchPoseStatusEl = byId("batch-pose-status");
const batchOpenOutputBtn = byId("batch-open-output");
const batchPoseStartBtn = byId("batch-pose-start");
const batchPoseCancelBtn = byId("batch-pose-cancel");

const backgroundSelect = byId("background");
const bgColor = byId("bg-color");
const wallpaperRow = byId("wallpaper-row");
const wallpaperSelect = byId("wallpaper");
const playsceneRow = byId("playscene-row");
const playsceneSelect = byId("playscene");
const playsceneVariantRow = byId("playscene-variant-row");
const playsceneVariantSelect = byId("playscene-variant");
const playsceneFixtureRow = byId("playscene-fixture-row");
const playsceneFixtureSelect = byId("playscene-fixture");
const bgImageControls = byId("bg-image-controls");
const bgImageInput = byId("bg-image");
const bgImageName = byId("bg-image-name");
const removeBgImage = byId("remove-bg-image");
const bgImageStatus = byId("bg-image-status");
const bgStatus = byId("bg-status");

const placementBox = byId("placement");
const placementHint = byId("placement-hint");
const stepPlacementControls = byId("step-placement-controls");
const stepCustomPlacementCheck = byId("step-custom-placement");
const stepGlideRow = byId("step-glide-row");
const stepGlidePlacementCheck = byId("step-glide-placement");
const petScaleLabel = byId("pet-scale-label");
const petScaleInput = byId("pet-scale");
const petScaleValue = byId("pet-scale-value");
const petRotationInput = byId("pet-rotation");
const petRotationValue = byId("pet-rotation-value");
const petFlipXCheck = byId("pet-flip-x");
const positionSliders = byId("position-sliders");
const petXInput = byId("pet-x");
const petXValue = byId("pet-x-value");
const petYInput = byId("pet-y");
const petYValue = byId("pet-y-value");
const centerPetButton = byId("center-pet");
const resetBoxButton = byId("reset-box");

const scaleRow = byId("scale-row");
const engineSpeedRadios = [...document.querySelectorAll('input[name="engineSpeed"]')];
const speedPreset = byId("speed-preset");
const delayInput = byId("delay");
const delayValue = byId("delay-value");
const shadowCheck = byId("shadow");

const hex = byId("hex");
const hexScope = byId("hex-scope");
const hexBreedRow = byId("hex-breed-row");
const hexPaletteRow = byId("hex-palette-row");
const hexPaletteSelectRow = byId("hex-palette-select-row");
const hexPaletteSelect = byId("hex-palette-select");
const hexTexturesRow = byId("hex-textures-row");
const hexTexturesHelp = byId("hex-textures-help");
const hexIrisesRow = byId("hex-irises-row");
const hexTransparentRow = byId("hex-transparent-row");
const hexResetRow = byId("hex-reset-row");
const breedInput = byId("breed");
const paletteInput = byId("palette");
const texturesInput = byId("textures");
const textureChipsEl = byId("texture-chips");
const sessionTexturesNoteEl = byId("session-textures-note");
const hexTextureNamesEl = byId("hex-texture-names");
const irisesCheck = byId("irises");
const transparentCheck = byId("transparent");
const resetHex = byId("reset-hex");

const catalogDetails = byId("catalog");
const catalogGameSelect = byId("catalog-game");
const catalogKindSelect = byId("catalog-kind");
const catalogItemSelect = byId("catalog-item");
const catalogLittleOneRow = byId("catalog-little-one-row");
const catalogLittleOneInput = byId("catalog-little-one");
const catalogSeedRow = byId("catalog-seed-row");
const catalogSeedInput = byId("catalog-seed");
const addCatalogBtn = byId("add-catalog");
const catalogStatus = byId("catalog-status");

const clothesPanel = byId("clothes");
const clothesScope = byId("clothes-scope");
const wornClothesBar = byId("worn-clothes-bar");
const wornClothesEl = byId("worn-clothes");
const clearClothesBtn = byId("clear-clothes");
const clothUploadInput = byId("cloth-upload");
const clothPaletteUploadInput = byId("cloth-palette-upload");
const clothStatus = byId("cloth-status");
const clothCategorySelect = byId("cloth-category");
const clothCatOnesiesOption = byId("cloth-cat-onesies");
const clothSearchInput = byId("cloth-search");
const clothesCatalogStatus = byId("clothes-catalog-status");
const clothListEl = byId("cloth-list");

const itemPaletteDetails = byId("item-palette");
const toyPaletteUploadInput = byId("toy-palette-upload");
const toyPaletteStatus = byId("toy-palette-status");
const toyPaletteSelect = byId("toy-palette-select");
const toyAddballzRow = byId("toy-addballz-row");
const toyAddballzSelect = byId("toy-addballz-select");

const bodyPaintDetails = byId("body-paint");
const bodyPaintScope = byId("body-paint-scope");
const coatPaletteBlock = byId("coat-palette-block");
const coatPaletteUploadInput = byId("coat-palette-upload");
const coatPaletteStatus = byId("coat-palette-status");
const coatPaletteSelect = byId("coat-palette-select");
const paintAllSwatch = byId("paint-all-swatch");
const paintAllSelect = byId("paint-all-select");
const paintAllCustom = byId("paint-all-custom");
const paintPartsList = byId("paint-parts-list");
const paintShiftRow = byId("paint-shift-row");
const paintShiftInput = byId("paint-shift");
const resetPaintButton = byId("reset-paint");

const VARIANT_LABELS = { day: "Day", night: "Night", rain: "Rain" };
const GAME_LABELS = { petz: "Petz", oddballz: "Oddballz", babyz: "Babyz" };
const BACKDROP_SLOTS = [0.5, 2 / 3, 1 / 3, 0.82, 0.18, 0.58, 0.42, 0.75, 0.25, 0.12];

const pets = [];
let gameChooserEnabled = false;
const catalogCache = new Map();
const catalogLoadingGames = new Set();
const catalogErrors = new Map();
const currentCatalogItemsByValue = new Map();
let renderedCatalogSelectKey = "";
let seedWarningActive = false;
let worker = null;
let requestSeq = 0;
let nextPetId = 1;
let nextChainStepId = 1;
let activePetId = null;
const pendingPortPayloads = new Map();
const pendingClothPayloads = new Map();
const pendingConnectedToyPayloads = new Map();
const pendingPalettePayloads = new Map();
const pendingHexPalettePetById = new Map();
const pendingTexturePayloads = new Map();
let customConnectedToys = [];
const connectedToyInfoCache = new Map();
const connectedToyInfoPending = new Set();

let workerRenderBusy = false;
let inFlightRenderId = 0;

const clothesCatalogByGame = {
  petz: { stock: null, loading: false, custom: [], byId: new Map(), error: "" },
  babyz: { stock: null, loading: false, custom: [], byId: new Map(), error: "" },
};
let sessionPalettes = [];
let sessionTextures = [];
let localPalettesLoaded = false;
let oddballzLocalPalettesLoaded = false;
let babyzLocalTexturesLoaded = false;
let activePaletteStatusTarget = "cloth";

let bgImage = null;
let wallpapers = null;
let loadingWallpapers = false;
let activePlayscene = null;
let loadingPlaysceneKey = null;
let playsceneRequestId = 0;
const loadedPlayscenes = new Map();

let encodeId = 0;
let encoding = false;
let sceneMetrics = null;
let lastHitBoxes = [];
let previewBuffer = null;
let previewImageData = null;
let frameIndex = 0;
let rafId = null;
let lastFrameTime = 0;
let dragState = null;
let activeEngineVersion = DEFAULT_ENGINE_VERSION;

const selectedScale = () => Number(document.querySelector('input[name="scale"]:checked').value);
const selectedFormat = () => document.querySelector('input[name="format"]:checked').value;
const delayCs = () => {
  const engineCs = engineDelayCsForVersion(activeEngineVersion);
  if (engineCs !== null) return engineCs;
  return Math.max(IMAGE_LIMITS.minDelay, Math.min(IMAGE_LIMITS.maxDelay, Number(delayInput.value) || IMAGE_LIMITS.defaultDelay));
};
const activePet = () => pets.find(entry => entry.id === activePetId) ?? null;
const readyPets = () => pets.filter(entry => entry.render && !entry.error);

function activeWallpaper() {
  if (backgroundSelect.value !== "tile" || !wallpapers?.length) return null;
  return wallpapers.find(item => item.name === wallpaperSelect.value) ?? wallpapers[0];
}

function activeBackdrop() {
  if (backgroundSelect.value === "playscene") return activePlayscene;
  if (backgroundSelect.value === "image") return bgImage;
  return null;
}

function activeForeground() {
  if (backgroundSelect.value !== "playscene" || !activePlayscene?.foregroundRgba) return null;
  return {
    width: activePlayscene.width,
    height: activePlayscene.height,
    rgba: activePlayscene.foregroundRgba,
  };
}

const usingFixedBackdrop = () => activeBackdrop() !== null;
const canTransformPets = () => readyPets().length > 0;
const hasMultiStepCustomPlacement = () => readyPets().some(
  entry => (entry.chain?.length ?? 0) > 1 && entry.chain.some(step => step.useStepPlacement),
);
const canMovePets = () => readyPets().length > 0 && (
  usingFixedBackdrop() ||
  readyPets().length > 1 ||
  hasMultiStepCustomPlacement()
);

function setBgStatus(text, isError = false) {
  bgStatus.textContent = text;
  bgStatus.classList.toggle("error", isError);
}

function showMessage(text, isError = false) {
  status.textContent = text;
  status.classList.toggle("error", isError);
  status.hidden = false;
}

function openHexOptionsForEntry(petId, { openTexturePicker = false } = {}) {
  const target = pets.find(item => item.id === petId) ?? activePet();
  if (target && target.id !== activePetId) {
    selectActivePet(target.id);
  }
  if (!hex.hidden) {
    hex.open = true;
    hex.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }
  if (openTexturePicker && !hexTexturesRow?.hidden && texturesInput) {
    texturesInput.click();
  }
}

function showNotices(items) {
  const seen = new Set();
  const rows = [];
  for (const raw of items ?? []) {
    const item = typeof raw === "string" ? { text: raw } : raw;
    const text = String(item?.text ?? "").trim();
    if (!text) continue;
    const dedupeKey = `${item?.petId ?? ""}|${text}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    rows.push({
      text,
      petId: item?.petId ?? null,
      missingTextures: Boolean(item?.missingTextures),
      needsHex: Boolean(item?.needsHex),
    });
  }
  if (!rows.length) {
    notice.replaceChildren();
    notice.hidden = true;
    return;
  }
  notice.replaceChildren(...rows.map(item => {
    const row = document.createElement("div");
    row.className = "notice-row";
    const textSpan = document.createElement("span");
    textSpan.className = "notice-text";
    textSpan.textContent = item.text;
    row.append(textSpan);

    if (item.missingTextures || item.needsHex) {
      const actions = document.createElement("span");
      actions.className = "notice-actions";
      if (item.missingTextures) {
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.textContent = "Add missing textures…";
        addBtn.onclick = () => openHexOptionsForEntry(item.petId, { openTexturePicker: true });
        actions.append(addBtn);
      }
      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = item.missingTextures ? "link-button" : "";
      openBtn.textContent = "Open Hex options";
      openBtn.onclick = () => openHexOptionsForEntry(item.petId, { openTexturePicker: false });
      actions.append(openBtn);
      row.append(actions);
    }
    return row;
  }));
  notice.hidden = false;
}

function formatBytes(size) {
  if (size >= 1024 * 1024) return (size / (1024 * 1024)).toFixed(2) + " MB";
  return Math.max(1, Math.ceil(size / 1024)) + " KB";
}

function sanitizeStem(name) {
  return String(name || "pet")
    .replace(/\.(?:pet|baby|ini|toy)$/i, "")
    .replace(/[^a-z0-9_-]+/gi, "-")
    .replace(/^-+|-+$/g, "") || "pet";
}

function formatScale(value) {
  const n = Math.round(Number(value) * 100) / 100;
  return `${n}×`;
}

function formatBoxScale(placement) {
  const sx = placement.scaleX ?? placement.scale ?? 1;
  const sy = placement.scaleY ?? placement.scale ?? 1;
  if (Math.abs(sx - sy) < 0.01) return formatScale((sx + sy) / 2);
  return `${formatScale(sx)} × ${formatScale(sy)}`;
}

function defaultPetScaleForBackdrop(entry) {
  const backdrop = activeBackdrop();
  if (!backdrop || !entry?.render) return 1;
  return backgroundSelect.value === "playscene"
    ? 1
    : suggestPetScale(entry.render.height, backdrop.width, backdrop.height);
}

function stopPlayback() {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function petCurrentFrameState(entry) {
  const shots = entry?.render?.shots;
  const count = shots?.length ?? 0;
  if (!count) return { visible: false, shotIndex: 0 };
  const state = resolveLayerShotState({
    shots,
    paused: Boolean(entry.anim?.paused),
    frameOffset: entry.anim?.frameOffset ?? 0,
    endMode: entry.chainEndMode || "loop",
    startDelay: entry.chainStartDelay || 0,
  }, frameIndex);
  if (state.visible && state.shotIndex >= 0) return state;
  const delay = Math.max(0, Math.trunc(Number(entry.chainStartDelay) || 0));
  return { visible: false, shotIndex: frameIndex < delay ? 0 : count - 1 };
}

function petCurrentFrame(entry) {
  return petCurrentFrameState(entry).shotIndex;
}

function anyPetPlaying() {
  return readyPets().some(
    entry => !entry.anim.paused && (entry.render.shots.length > 1 || (entry.chainStartDelay || 0) > 0),
  );
}

function playbackTargetPet() {
  const current = activePet();
  if (current?.render && !current.error) return current;
  return readyPets()[0] ?? null;
}

function sceneLayers() {
  return readyPets().map(entry => ({
    id: entry.id,
    shots: entry.render.shots,
    bounds: entry.render.bounds,
    x: entry.placement.x,
    y: entry.placement.y,
    scale: entry.placement.scale,
    scaleX: entry.placement.scaleX ?? entry.placement.scale,
    scaleY: entry.placement.scaleY ?? entry.placement.scale,
    rotation: entry.placement.rotation ?? 0,
    flipX: Boolean(entry.placement.flipX),
    framePlacements: entry.render.framePlacements ?? null,
    frameOffset: entry.anim.frameOffset,
    paused: entry.anim.paused,
    endMode: entry.chainEndMode || "loop",
    startDelay: entry.chainStartDelay || 0,
  }));
}

function computeSceneMetrics() {
  const layers = sceneLayers();
  const frameCount = computeTimelineSceneFrameCount(layers, IMAGE_LIMITS.maxChainFrames);
  const backdrop = activeBackdrop();
  if (backdrop) {
    return {
      width: backdrop.width,
      height: backdrop.height,
      originX: 0,
      originY: 0,
      frameCount: layers.length ? frameCount : 1,
      outputScale: 1,
      exportScale: 1,
      hasPets: layers.length > 0,
    };
  }
  if (!layers.length) return null;
  const bounds = computeAutoSceneBounds(layers, { shadow: shadowCheck.checked });
  const scale = selectedScale();
  return {
    width: bounds.width,
    height: bounds.height,
    originX: bounds.left,
    originY: bounds.top,
    frameCount,
    outputScale: 1,
    exportScale: scale,
    hasPets: true,
  };
}

function resolvedBackgroundMode() {
  const mode = backgroundSelect.value;
  if (mode === "playscene") return activePlayscene ? "playscene" : "transparent";
  if (mode === "image") return bgImage ? "image" : "transparent";
  if (mode === "tile") return activeWallpaper() ? "tile" : "transparent";
  return mode;
}

function previewShadowMode() {
  if (resolvedBackgroundMode() !== "transparent") return "blend";
  return selectedFormat() === "gif" ? "stipple" : "alpha";
}

function canvasOverlayMetrics() {
  const rect = canvas.getBoundingClientRect();
  const cssToCanvas = rect.width > 0 ? canvas.width / rect.width : 1;
  const handleHalf = Math.max(1.5, Math.min(6, Math.round(3.5 * cssToCanvas * 2) / 2));
  const knobRadius = Math.max(2.5, Math.min(7.5, Math.round(4.5 * cssToCanvas * 2) / 2));
  const stemLength = Math.max(10, Math.min(28, Math.round(18 * cssToCanvas)));
  const margin = Math.ceil(knobRadius) + 2;
  const hitRadius = Math.max(handleHalf + 2.5, 8 * cssToCanvas);
  return { rect, cssToCanvas, handleHalf, knobRadius, stemLength, margin, hitRadius };
}

function drawSelectionOutline(box) {
  if (!box) return;
  const { cssToCanvas, handleHalf, knobRadius, stemLength, margin } = canvasOverlayMetrics();
  const geom = selectionBoxHandles(box, {
    stemLength,
    canvasWidth: canvas.width,
    canvasHeight: canvas.height,
    margin,
  });
  const [nw, ne, se, sw] = geom.corners;
  const dashOn = Math.max(3, Math.round(4 * cssToCanvas));
  const dashOff = Math.max(2, Math.round(3 * cssToCanvas));
  const strokeW = Math.max(1, Math.round(cssToCanvas));

  ctx.save();
  ctx.lineWidth = strokeW;
  ctx.beginPath();
  ctx.moveTo(nw.x, nw.y);
  ctx.lineTo(ne.x, ne.y);
  ctx.lineTo(se.x, se.y);
  ctx.lineTo(sw.x, sw.y);
  ctx.closePath();

  ctx.setLineDash([dashOn, dashOff]);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
  ctx.stroke();
  ctx.lineDashOffset = (dashOn + dashOff) / 2;
  ctx.strokeStyle = "rgba(0, 60, 145, 0.96)";
  ctx.stroke();
  ctx.setLineDash([]);

  const rotHandle = geom.handles.find(h => h.id === "rotate");
  if (rotHandle) {
    ctx.beginPath();
    ctx.moveTo(rotHandle.stemX, rotHandle.stemY);
    ctx.lineTo(rotHandle.x, rotHandle.y);
    ctx.lineWidth = strokeW + 1;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.stroke();
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = "#003c91";
    ctx.stroke();
  }

  const size = handleHalf * 2;
  for (const h of geom.handles) {
    if (h.id === "rotate") continue;
    const hx = h.x - handleHalf;
    const hy = h.y - handleHalf;
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#003c91";
    ctx.lineWidth = strokeW;
    ctx.fillRect(hx, hy, size, size);
    ctx.strokeRect(hx, hy, size, size);
  }

  if (rotHandle) {
    ctx.beginPath();
    ctx.arc(rotHandle.x, rotHandle.y, knobRadius, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = "#003c91";
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rotHandle.x, rotHandle.y, Math.max(1.2, knobRadius * 0.42), 0, Math.PI * 2);
    ctx.fillStyle = "#0a5de0";
    ctx.fill();
  }
  ctx.restore();
}

function syncPlaybackUi() {
  const ready = readyPets();
  const target = playbackTargetPet();
  if (!target) {
    playback.hidden = true;
    return;
  }
  playback.hidden = false;
  const multi = ready.length > 1;
  playbackPet.hidden = !multi;
  if (multi) {
    playbackPet.textContent = `${target.name}:`;
    playbackPet.title = target.name;
  }
  const count = target.render.shots.length;
  const visState = petCurrentFrameState(target);
  const cur = visState.shotIndex;
  const multiSteps = (target.chain?.length ?? 0) > 1;
  const fmap = target.render?.frameMap?.[cur] ?? null;
  const playingStepIdx = fmap?.stepIndex ?? target.activeStepIndex ?? 0;
  const playingStep = target.chain?.[playingStepIdx] ?? activeChainStep(target);
  const cutCount = (multiSteps ? playingStep?.anim?.cutFrames : target.anim.cutFrames)?.length ?? 0;
  togglePlay.textContent = target.anim.paused ? "Play" : "Pause";
  const stepPrefix = multiSteps ? `Step ${playingStepIdx + 1}/${target.chain.length} · ` : "";
  const cutSuffix = cutCount > 0 ? ` (${cutCount} cut)` : "";
  const hiddenSuffix = !visState.visible ? " · hidden" : "";
  frameCounter.textContent = `${stepPrefix}Frame ${cur + 1} / ${count}${cutSuffix}${hiddenSuffix}`;
  const hasTimelineMotion = count > 1 || (target.chainStartDelay || 0) > 0;
  prevFrame.disabled = nextFrame.disabled = count <= 1;
  togglePlay.disabled = !hasTimelineMotion;
  const activeStepKeptCount = target.render?.stepRanges?.[playingStepIdx]?.keptCount ?? count;
  cutFrameBtn.disabled = activeStepKeptCount <= 1;
  const activeCutCount = target.anim.cutFrames?.length ?? 0;
  undoCutBtn.hidden = !(target.anim.cutHistory?.length > 0);
  restoreCutsBtn.hidden = activeCutCount === 0;
  scrubberRow.hidden = count <= 1;
  if (count > 1) {
    frameScrubber.max = String(count);
    frameScrubber.value = String(cur + 1);
  }
  syncCutFramesActiveHighlight(target);
  syncChainPlayingHighlight(target, playingStepIdx);
  togglePlayAll.hidden = !multi;
  if (multi) {
    const anyMultiFrame = ready.some(entry => entry.render.shots.length > 1 || (entry.chainStartDelay || 0) > 0);
    togglePlayAll.disabled = !anyMultiFrame;
    togglePlayAll.textContent = anyPetPlaying() ? "Pause all" : "Play all";
  }
}

function drawSceneFrame(index) {
  sceneMetrics = computeSceneMetrics();
  if (!sceneMetrics) {
    lastHitBoxes = [];
    canvas.hidden = true;
    playback.hidden = true;
    return;
  }
  const total = Math.max(1, sceneMetrics.frameCount);
  frameIndex = ((index % total) + total) % total;
  if (
    sceneMetrics.width > IMAGE_LIMITS.maxScaledSide ||
    sceneMetrics.height > IMAGE_LIMITS.maxScaledSide ||
    sceneMetrics.width * sceneMetrics.height > IMAGE_LIMITS.maxOutputPixels
  ) {
    stopPlayback();
    lastHitBoxes = [];
    canvas.hidden = true;
    playback.hidden = true;
    showMessage(
      `Scene canvas (${sceneMetrics.width} × ${sceneMetrics.height} px) exceeds the preview limit. Shrink or move items closer together.`,
      true,
    );
    return;
  }
  const layers = sceneLayers();
  if (!previewImageData || previewImageData.width !== sceneMetrics.width || previewImageData.height !== sceneMetrics.height) {
    previewBuffer = new Uint8ClampedArray(sceneMetrics.width * sceneMetrics.height * 4);
    previewImageData = new ImageData(previewBuffer, sceneMetrics.width, sceneMetrics.height);
  }
  const comp = compositeSceneFrame({
    width: sceneMetrics.width,
    height: sceneMetrics.height,
    originX: sceneMetrics.originX,
    originY: sceneMetrics.originY,
    background: resolvedBackgroundMode(),
    color: bgColor.value,
    wallpaper: activeWallpaper(),
    bgImage: activeBackdrop(),
    bgForeground: activeForeground(),
    layers,
    frameIndex,
    shadow: shadowCheck.checked,
    shadowMode: previewShadowMode(),
    outputScale: 1,
    out: previewBuffer,
  });
  lastHitBoxes = comp.hitBoxes;
  if (canvas.width !== comp.width || canvas.height !== comp.height) {
    canvas.width = comp.width;
    canvas.height = comp.height;
    canvas.style.width = comp.width * sceneMetrics.exportScale + "px";
  }
  ctx.putImageData(previewImageData, 0, 0);
  if (canTransformPets() && activePetId !== null) {
    const activeBox = comp.hitBoxes.find(item => item.id === activePetId);
    drawSelectionOutline(activeBox);
  }
  canvas.hidden = false;
  canvas.classList.toggle("draggable", canTransformPets());
  status.hidden = true;
  syncPlaybackUi();
}

function tick(now) {
  if (!anyPetPlaying() || !sceneMetrics || sceneMetrics.frameCount <= 1) {
    rafId = null;
    return;
  }
  const interval = delayCs() * 10;
  if (!lastFrameTime) lastFrameTime = now;
  if (now - lastFrameTime >= interval) {
    const steps = Math.max(1, Math.floor((now - lastFrameTime) / interval));
    lastFrameTime += steps * interval;
    drawSceneFrame(frameIndex + steps);
  }
  rafId = requestAnimationFrame(tick);
}

function startPlayback() {
  stopPlayback();
  lastFrameTime = 0;
  syncPlaybackUi();
  if (anyPetPlaying() && sceneMetrics && sceneMetrics.frameCount > 1) rafId = requestAnimationFrame(tick);
}

function persistTimingSelection() {
  try {
    writeStoredTiming(window.localStorage, {
      engine: activeEngineVersion,
      delayCs: delayCs(),
    });
  } catch {
    // Ignore storage failures in restricted browsing modes.
  }
}

function setEngineSpeed(version, { refreshMetrics = true, persist = true } = {}) {
  const next = version === "4" || version === "petz4" ? "4" : "5";
  activeEngineVersion = next;
  delayInput.value = String(PETZ5_ENGINE_DELAY_CS);
  lastFrameTime = 0;
  updateDelayLabel();
  if (persist) persistTimingSelection();
  if (refreshMetrics) updateDimensionsAndScale();
}

function setCustomDelay(value, { refreshMetrics = true, persist = true } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    setEngineSpeed(DEFAULT_ENGINE_VERSION, { refreshMetrics, persist });
    return;
  }
  const cs = Math.max(IMAGE_LIMITS.minDelay, Math.min(IMAGE_LIMITS.maxDelay, Math.round(num)));
  if (cs === PETZ5_ENGINE_DELAY_CS) {
    setEngineSpeed("5", { refreshMetrics, persist });
    return;
  }
  activeEngineVersion = null;
  delayInput.value = String(cs);
  lastFrameTime = 0;
  updateDelayLabel();
  if (persist) persistTimingSelection();
  if (refreshMetrics) updateDimensionsAndScale();
}

function restoreStoredTiming() {
  let storage = null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  const stored = readStoredTiming(storage);
  if (stored.engine) {
    setEngineSpeed(stored.engine, { refreshMetrics: false, persist: false });
  } else {
    setCustomDelay(stored.delayCs, { refreshMetrics: false, persist: false });
  }
}

function updateDelayLabel() {
  const cs = delayCs();
  delayValue.textContent = formatDelaySummary(cs);
  for (const radio of engineSpeedRadios) {
    radio.checked = radio.value === activeEngineVersion;
  }
  if (activeEngineVersion === "4") {
    speedPreset.value = "petz4";
  } else if (activeEngineVersion === "5") {
    speedPreset.value = "5";
  } else {
    const matching = [...speedPreset.options].some(opt => opt.value !== "custom" && Number(opt.value) === cs);
    speedPreset.value = matching ? String(cs) : "custom";
  }
}

function updateFormatUi() {
  const fmt = selectedFormat();
  if (fmt === "png") {
    download.textContent = "Download PNG";
    exportHint.textContent = "Use Pause or ◀ ▶ to pick a frame.";
    exportHint.hidden = false;
  } else if (fmt === "jxl") {
    download.textContent = "Download JPEG XL";
    exportHint.textContent = "Use Pause or ◀ ▶ to pick a frame.";
    exportHint.hidden = false;
  } else {
    download.textContent = "Download GIF";
    exportHint.textContent = "";
    exportHint.hidden = true;
  }
}

function updateDimensionsAndScale() {
  updateFormatUi();
  const backdrop = activeBackdrop();
  scaleRow.hidden = Boolean(backdrop);
  sceneMetrics = computeSceneMetrics();
  const anyUpdating = pets.some(entry => entry.loading || entry.renderPending || entry.renderDirty);
  if (!sceneMetrics || !sceneMetrics.hasPets) {
    dimensions.textContent = backdrop ? `${backdrop.width} × ${backdrop.height} px` : "";
    download.disabled = true;
    if (!backdrop) {
      canvas.style.removeProperty("width");
      canvas.style.removeProperty("height");
    } else {
      canvas.style.width = backdrop.width + "px";
      canvas.style.removeProperty("height");
    }
    return;
  }
  const scale = sceneMetrics.exportScale;
  const outW = sceneMetrics.width * scale;
  const outH = sceneMetrics.height * scale;
  const fmt = selectedFormat();
  const updatingSuffix = anyUpdating ? " · Updating…" : "";
  if (fmt === "gif") {
    const duration = (Math.round(sceneMetrics.frameCount * delayCs()) / 100).toFixed(2);
    dimensions.textContent = `${outW} × ${outH} px · ${sceneMetrics.frameCount} frames · ${duration}s${updatingSuffix}`;
  } else {
    const target = playbackTargetPet();
    const framePart = readyPets().length === 1 && target
      ? ` · Frame ${petCurrentFrame(target) + 1} / ${target.render.shots.length}`
      : "";
    dimensions.textContent = `${outW} × ${outH} px${framePart}${updatingSuffix}`;
  }
  canvas.style.width = outW + "px";
  canvas.style.removeProperty("height");

  const outPixels = outW * outH;
  const tooLargeSide = outW > IMAGE_LIMITS.maxScaledSide || outH > IMAGE_LIMITS.maxScaledSide;
  const tooLargePixels = outPixels > IMAGE_LIMITS.maxOutputPixels;
  const maxGifFramesForSize = effectiveMaxGifFrames(outW, outH, IMAGE_LIMITS.maxChainFrames);
  const tooManyGifPixels = fmt === "gif" && sceneMetrics.frameCount > maxGifFramesForSize;
  const tooLargeJxl = fmt === "jxl" && (
    outW > IMAGE_LIMITS.maxJxlSide ||
    outH > IMAGE_LIMITS.maxJxlSide ||
    outPixels > IMAGE_LIMITS.maxJxlPixels
  );
  const mode = backgroundSelect.value;
  const bgMissing = (mode === "image" && !bgImage) ||
    (mode === "tile" && !activeWallpaper()) ||
    (mode === "playscene" && !activePlayscene);
  download.disabled = encoding || anyUpdating || tooLargeSide || tooLargePixels || tooManyGifPixels || tooLargeJxl || bgMissing;
  syncChainSummaryText(activePet());
  if (tooLargeJxl) {
    const maxJxlMp = Math.round(IMAGE_LIMITS.maxJxlPixels / 1_048_576);
    exportStatus.textContent = scale > 1
      ? `At ${scale}×, JPEG XL is limited to ${maxJxlMp} MP (up to ${IMAGE_LIMITS.maxJxlSide} px per side). Choose a smaller scale or PNG.`
      : `JPEG XL is limited to ${maxJxlMp} MP (up to ${IMAGE_LIMITS.maxJxlSide} px per side). Choose PNG or shrink items.`;
    exportStatus.classList.add("error");
  } else if (tooLargeSide) {
    exportStatus.textContent = scale > 1
      ? `At ${scale}×, this image exceeds ${IMAGE_LIMITS.maxScaledSide} px. Choose a smaller scale.`
      : `This image exceeds ${IMAGE_LIMITS.maxScaledSide} px on a side. Shrink or move items closer together.`;
    exportStatus.classList.add("error");
  } else if (tooLargePixels) {
    const maxMp = Math.round(IMAGE_LIMITS.maxOutputPixels / 1_048_576);
    exportStatus.textContent = scale > 1
      ? `At ${scale}×, this image exceeds ${maxMp} MP. Choose a smaller scale.`
      : `This image exceeds ${maxMp} MP. Shrink or move items closer together.`;
    exportStatus.classList.add("error");
  } else if (tooManyGifPixels) {
    exportStatus.textContent = scale > 1
      ? `At ${scale}× (${outW} × ${outH} px), GIF chains support up to ${maxGifFramesForSize} frames (currently ${sceneMetrics.frameCount}). Choose a smaller scale or shorten steps.`
      : `At ${outW} × ${outH} px, GIF chains support up to ${maxGifFramesForSize} frames (currently ${sceneMetrics.frameCount}). Shorten steps or shrink items.`;
    exportStatus.classList.add("error");
  } else if (mode === "image" && !bgImage) {
    exportStatus.textContent = "Choose a picture or switch Background to another option.";
    exportStatus.classList.remove("error");
  } else if (!encoding) {
    exportStatus.classList.remove("error");
    if (
      exportStatus.textContent.startsWith("At ") ||
      exportStatus.textContent.startsWith("This image exceeds") ||
      exportStatus.textContent.startsWith("JPEG XL is limited") ||
      exportStatus.textContent.startsWith("Choose a picture")
    ) {
      exportStatus.textContent = "";
    }
  }
}

function entryTextureDetails(entry) {
  if (entry?.lastTextureDetails?.length) return entry.lastTextureDetails;
  if (entry?.fullRender?.textureDetails?.length) return entry.fullRender.textureDetails;
  if (entry?.sessionInfo?.textureDetails?.length) return entry.sessionInfo.textureDetails;
  const fallbackNames = entry?.lastTextureNames?.length
    ? entry.lastTextureNames
    : entry?.fullRender?.textureNames?.length
      ? entry.fullRender.textureNames
      : (entry?.sessionInfo?.textureNames ?? []);
  const fallbackMissing = new Set(
    entry?.lastMissingTextures?.length
      ? entry.lastMissingTextures
      : entry?.fullRender?.missingTextures?.length
        ? entry.fullRender.missingTextures
        : (entry?.sessionInfo?.missingTextures ?? []),
  );
  return fallbackNames.map(stem => ({
    stem,
    fileName: `${stem}.bmp`,
    hintPath: "",
    status: fallbackMissing.has(stem) ? "missing" : "bundled",
    sources: [],
  }));
}

function entryMissingTextureDetails(entry) {
  return entryTextureDetails(entry).filter(d => d && d.status === "missing");
}

function isHexActionableNotice(text) {
  return /^Missing textures?:|^Add .+ under Hex options|^Using .+ until you add the breed file/i.test(
    String(text ?? "").trim(),
  );
}

function entryHasAssetWarning(entry) {
  if (!entry?.sessionInfo) return false;
  if (entryMissingTextureDetails(entry).length > 0) return true;
  const notices = entry.render?.notices ?? entry.sessionInfo?.notices ?? [];
  return notices.some(isHexActionableNotice);
}

function collectNotices() {
  const notices = [];
  for (const entry of pets) {
    const caps = entryHexCapabilities(entry);
    for (const item of entry.render?.notices ?? entry.sessionInfo?.notices ?? []) {
      const isMissingTex = /^Missing textures?:/i.test(item);
      const needsHex = isHexActionableNotice(item);
      notices.push({
        text: pets.length > 1 ? `${entry.name}: ${item}` : item,
        petId: entry.id,
        missingTextures: Boolean(isMissingTex && caps.textures),
        needsHex: Boolean(needsHex && (caps.textures || caps.palette || caps.breed)),
      });
    }
    if (entry.render?.truncated) {
      const anyRawClipped = (entry.chain ?? []).some(step => step.fullRender?.truncated);
      const totalCapped = (entry.render.frameCount ?? 0) >= IMAGE_LIMITS.maxChainFrames;
      if (anyRawClipped && !totalCapped && (entry.chain?.length ?? 1) === 1) {
        notices.push({ text: `${entry.name}: clipped to ${IMAGE_LIMITS.maxFrames} frames.`, petId: entry.id });
      } else {
        notices.push({ text: `${entry.name}: chain capped at ${IMAGE_LIMITS.maxChainFrames} frames.`, petId: entry.id });
      }
    }
  }
  if (backgroundSelect.value === "image" && bgImage?.scaled) {
    notices.push({ text: `Background picture was scaled to ${bgImage.width} × ${bgImage.height} px.` });
  }
  showNotices(notices);
}

function refreshScene() {
  syncPlacementControls();
  collectNotices();
  if (!readyPets().length && !usingFixedBackdrop()) {
    stopPlayback();
    sceneMetrics = null;
    lastHitBoxes = [];
    canvas.hidden = true;
    playback.hidden = true;
    const current = activePet();
    if (current?.error) showMessage(current.error, true);
    else if (current?.loading) showMessage(current.statusText || (gameChooserEnabled ? "Loading item…" : "Loading your pet…"));
    else showMessage(gameChooserEnabled ? "No item selected" : "No pet selected");
    updateDimensionsAndScale();
    return;
  }
  drawSceneFrame(frameIndex);
  startPlayback();
  updateDimensionsAndScale();
}

function selectedCatalogItem() {
  return currentCatalogItemsByValue.get(catalogItemSelect.value) ?? null;
}

function setCatalogStatus(text, isError = false) {
  catalogStatus.textContent = text;
  catalogStatus.classList.toggle("error", isError);
  catalogStatus.hidden = !text;
}

function syncCatalogAddButton() {
  addCatalogBtn.disabled = pets.length >= IMAGE_LIMITS.maxPets || !selectedCatalogItem();
}

function updateDropText() {
  if (sceneItemsTitle) {
    sceneItemsTitle.textContent = gameChooserEnabled ? "Scene items" : "Your pets";
  }
  const count = pets.length;
  const idleBadge = gameChooserEnabled ? "Petz, Oddballz or Babyz" : "Petz 4, Petz 5 or Reframed";
  const fileFormats = gameChooserEnabled ? ".pet, .baby, .ini or .toy" : ".pet or .toy";
  petCountEl.textContent = count ? `${count} / ${IMAGE_LIMITS.maxPets}` : idleBadge;
  drop.classList.toggle("compact", count > 0);
  const full = count >= IMAGE_LIMITS.maxPets;
  drop.classList.toggle("full", full);
  petInput.disabled = full;
  if (!count) {
    filenameLabel.textContent = `Choose ${fileFormats} file(s)…`;
    dropHint.textContent = `or drag up to ${IMAGE_LIMITS.maxPets} files here`;
  } else if (full) {
    filenameLabel.textContent = `Maximum ${IMAGE_LIMITS.maxPets} items reached`;
    dropHint.textContent = "Remove a tab to add another character or toy.";
  } else {
    filenameLabel.textContent = "+ Add file(s)…";
    dropHint.textContent = `Drop ${fileFormats} files (${IMAGE_LIMITS.maxPets - count} left)`;
  }
  syncCatalogAddButton();
}

function renderPetList() {
  updateDropText();
  petBar.hidden = pets.length === 0;
  petBarMeta.hidden = pets.length === 0;
  const multi = pets.length >= 2;
  moveBackBtn.hidden = !multi;
  moveFrontBtn.hidden = !multi;
  clearPetsBtn.hidden = !multi;
  petList.replaceChildren(...pets.map((entry, index) => {
    const isSelected = entry.id === activePetId;
    const partner = linkedPartnerOf(entry);
    const missingDetails = entryMissingTextureDetails(entry);
    const hasWarn = !entry.error && !entry.loading && !entry.renderDirty && entryHasAssetWarning(entry);
    const li = document.createElement("li");
    li.dataset.petId = String(entry.id);
    if (isSelected) li.classList.add("selected");
    if (partner) li.classList.add("linked");
    if (hasWarn) li.classList.add("has-warning");

    const selectBtn = document.createElement("button");
    selectBtn.type = "button";
    selectBtn.className = "pet-select";
    selectBtn.setAttribute("role", "tab");
    selectBtn.setAttribute("aria-selected", String(isSelected));
    const badge = entry.error
      ? " (!)"
      : (entry.loading || entry.renderDirty)
        ? "…"
        : `${partner ? " ⇄" : ""}${hasWarn ? " ⚠" : ""}`;
    const sourceLabel = entry.file?.name ?? entry.sourceName ?? entry.name;
    const baseTitle = entry.sessionInfo?.species
      ? `${sourceLabel} (${entry.sessionInfo.species})`
      : sourceLabel;
    const warnSuffix = missingDetails.length
      ? ` — missing textures: ${missingDetails.map(d => d.fileName).join(", ")}`
      : (hasWarn ? " — check Hex options" : "");
    selectBtn.title = `${partner ? `${baseTitle} — linked with ${partner.name}` : baseTitle}${warnSuffix}`;
    const num = document.createElement("span");
    num.className = "pet-tab-num";
    num.textContent = String(index + 1);
    const label = document.createElement("span");
    label.className = "pet-tab-name";
    label.textContent = entry.name + badge;
    selectBtn.append(num, label);
    selectBtn.onclick = () => selectActivePet(entry.id);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "pet-remove";
    removeBtn.textContent = "×";
    removeBtn.title = `Remove ${entry.name}`;
    removeBtn.setAttribute("aria-label", `Remove ${entry.name}`);
    removeBtn.onclick = () => removePet(entry.id);

    li.append(selectBtn, removeBtn);
    return li;
  }));

  const currentIndex = pets.findIndex(entry => entry.id === activePetId);
  const current = currentIndex >= 0 ? pets[currentIndex] : null;
  if (current) {
    activePetLabel.textContent = `Editing: ${current.name}`;
    duplicatePetBtn.disabled = pets.length >= IMAGE_LIMITS.maxPets || (!current.file && !current.catalogSpec);
    moveBackBtn.disabled = currentIndex <= 0;
    moveFrontBtn.disabled = currentIndex < 0 || currentIndex >= pets.length - 1;
  } else {
    duplicatePetBtn.disabled = true;
  }
}

function duplicateActivePet() {
  const source = activePet();
  if (!source || pets.length >= IMAGE_LIMITS.maxPets) return;
  if (!source.file && !source.catalogSpec) return;

  const clone = createSceneEntry({
    file: source.file ?? null,
    catalogSpec: source.catalogSpec ? structuredClone(source.catalogSpec) : null,
    sourceName: source.sourceName,
    name: source.name,
    expectedSupportsHex: source.expectedSupportsHex,
  });
  clone.clothes = [...source.clothes];
  clone.clothesInitialized = source.clothesInitialized;
  clone.clothPalettes = structuredClone(source.clothPalettes ?? {});
  clone.itemPalette = structuredClone(source.itemPalette ?? { palette: "", addballz: ":same" });
  clone.coatPalette = source.coatPalette ?? "";
  clone.bodyPaint = structuredClone(source.bodyPaint ?? { groups: {}, areas: {}, shift: false });
  clone.clothesSlug = source.clothesSlug ?? "";
  clone.hex = {
    breed: source.hex.breed ?? null,
    palette: source.hex.palette ?? null,
    textures: [...(source.hex.textures ?? [])],
    excludedStems: new Set(source.hex.excludedStems ?? []),
    texturedIrises: Boolean(source.hex.texturedIrises),
    enableTransparency: Boolean(source.hex.enableTransparency),
  };
  clone.bodyInitialized = source.bodyInitialized;
  clone.body = structuredClone(source.body);
  clone.animInitialized = true;
  clone.chainEndMode = source.chainEndMode || "loop";
  clone.chainStartDelay = source.chainStartDelay || 0;
  clone.activeStepIndex = source.activeStepIndex ?? 0;
  clone.chain = (source.chain ?? []).map(step => {
    const stepAnim = structuredClone(step.anim);
    if (stepAnim.clipMode === "paired") {
      stepAnim.clipMode = "all";
    }
    stepAnim.preserveCutFramesOnce = (stepAnim.cutFrames?.length ?? 0) > 0;
    return createChainStep({
      anim: stepAnim,
      order: step.order,
      repeat: step.repeat,
      speed: step.speed,
      holdStart: step.holdStart,
      holdEnd: step.holdEnd,
      useStepPlacement: step.useStepPlacement,
      glidePlacement: step.glidePlacement,
      stepPlacement: step.stepPlacement,
    });
  });
  if (!clone.chain.length) clone.chain = [createChainStep()];
  syncEntryActiveStepBinding(clone);

  if (source.placement.placed) {
    const backdrop = activeBackdrop();
    const rawWidth = source.render ? source.render.width * (source.placement.scaleX ?? source.placement.scale ?? 1) : 64;
    const step = Math.max(24, Math.min(96, Math.round(rawWidth * 0.55)));
    let nextX = Math.round(source.placement.x + step);
    if (backdrop && nextX > backdrop.width - 20) {
      nextX = Math.max(20, Math.round(source.placement.x - step));
    }
    const dx = nextX - Math.round(source.placement.x || 0);
    clone.placement = {
      ...source.placement,
      x: nextX,
      placed: true,
    };
    for (const st of clone.chain) {
      if (st.stepPlacement) {
        let sx = Math.round(st.stepPlacement.x + dx);
        if (backdrop) sx = Math.max(0, Math.min(backdrop.width, sx));
        st.stepPlacement.x = sx;
      }
    }
  }

  const sourceIdx = pets.findIndex(item => item.id === source.id);
  if (sourceIdx >= 0) pets.splice(sourceIdx + 1, 0, clone);
  else pets.push(clone);
  activePetId = clone.id;
  rebuildPet(clone);
  renderPetList();
  syncControlsFromActivePet();
}

function movePetLayer(id, delta) {
  const index = pets.findIndex(entry => entry.id === id);
  const target = index + delta;
  if (index < 0 || target < 0 || target >= pets.length) return;
  const [moved] = pets.splice(index, 1);
  pets.splice(target, 0, moved);
  renderPetList();
  refreshScene();
}

function removePet(id) {
  const index = pets.findIndex(entry => entry.id === id);
  if (index < 0) return;
  unlinkPetPair(pets[index], { switchMode: "all" });
  const [removed] = pets.splice(index, 1);
  clearTimeout(removed.loadTimer);
  clearTimeout(removed.renderTimer);
  removed.renderDirty = false;
  removed.renderPending = false;
  const removedTabToyId = `tab-toy:${id}`;
  for (const other of pets) {
    let changed = false;
    for (const st of other.chain ?? []) {
      if (st.anim?.connectedToy?.toyId === removedTabToyId) {
        st.anim.connectedToy = null;
        changed = true;
      }
    }
    if (changed) requestPetRender(other, 0);
  }
  worker?.postMessage({ type: "removePet", petId: removed.id });
  if (activePetId === id) {
    activePetId = pets[Math.min(index, pets.length - 1)]?.id ?? null;
  }
  renderPetList();
  syncControlsFromActivePet();
  refreshScene();
}

function clearAllPets() {
  for (const entry of pets) {
    clearTimeout(entry.loadTimer);
    clearTimeout(entry.renderTimer);
    entry.renderDirty = false;
    entry.renderPending = false;
    worker?.postMessage({ type: "removePet", petId: entry.id });
  }
  pets.length = 0;
  activePetId = null;
  renderPetList();
  syncControlsFromActivePet();
  refreshScene();
}

function inferredEntryGame(entry) {
  if (entry?.sessionInfo?.game) return entry.sessionInfo.game;
  if (entry?.catalogSpec?.game) return entry.catalogSpec.game;
  const fname = entry?.file?.name ?? "";
  if (/\.baby$/i.test(fname)) return "babyz";
  if (/\.(?:ini|egg\.json)$/i.test(fname)) return "oddballz";
  return "petz";
}

function entryItemNoun(entry) {
  if (!entry) return gameChooserEnabled ? "item" : "pet";
  const isToy =
    entry.sessionInfo?.kind === "toy" ||
    entry.catalogSpec?.kind === "toy" ||
    /\.toy$/i.test(entry.file?.name ?? "");
  if (isToy) return "item";
  const game = inferredEntryGame(entry);
  if (game === "babyz") return "baby";
  if (game === "oddballz") return "creature";
  return "pet";
}

function entrySupportsClothes(entry) {
  if (!entry) return true;
  if (entry.sessionInfo) {
    if (entry.sessionInfo.kind === "toy") return false;
    const game = entry.sessionInfo.game ?? "petz";
    if (game === "petz") return entry.sessionInfo.supportsHex !== false;
    if (game === "babyz") return Boolean(entry.sessionInfo.supportsClothes);
    return false;
  }
  if (entry.expectedSupportsHex === false) return false;
  if (entry.catalogSpec?.kind === "toy" || /\.toy$/i.test(entry.file?.name ?? "")) return false;
  const game = inferredEntryGame(entry);
  return game === "petz" || game === "babyz";
}

function activeClothesGame(entry = activePet()) {
  if (entry) {
    const game = inferredEntryGame(entry);
    return game === "babyz" ? "babyz" : "petz";
  }
  if (gameChooserEnabled && catalogGameSelect?.value === "babyz") return "babyz";
  return "petz";
}

function clothesBucket(game = activeClothesGame()) {
  return clothesCatalogByGame[game === "babyz" ? "babyz" : "petz"];
}

function allClothesItems(game = activeClothesGame()) {
  const bucket = clothesBucket(game);
  return [...bucket.custom, ...(bucket.stock ?? [])];
}

function ensureClothesCatalog(game = activeClothesGame()) {
  const g = game === "babyz" ? "babyz" : "petz";
  const bucket = clothesCatalogByGame[g];
  if (bucket.stock || bucket.loading) return;
  bucket.loading = true;
  bucket.error = "";
  if (g === activeClothesGame()) {
    clothesCatalogStatus.textContent = "Loading clothes…";
    clothesCatalogStatus.classList.remove("error");
    clothesCatalogStatus.hidden = false;
  }
  ensureWorker().postMessage({ type: "loadClothesCatalog", id: ++requestSeq, game: g });
}

function togglePetCloth(entry, itemId) {
  if (!entry?.sessionInfo) return;
  const game = entry.sessionInfo.game ?? "petz";
  const bucket = clothesBucket(game);
  if (game === "babyz") {
    entry.clothes = toggleBabyzWornGarment(
      entry.clothes,
      itemId,
      id => bucket.byId.get(id)?.kind ?? 0,
    );
    entry.clothesSlug = entry.clothes[0] ?? "";
  } else {
    entry.clothes = toggleWornGarment(
      entry.clothes,
      itemId,
      id => bucket.byId.get(id)?.slots ?? [],
    );
  }
  entry.clothesInitialized = true;
  syncClothesUi();
  requestPetRender(entry, 0);
}

function syncClothesUi() {
  const entry = activePet();
  const showClothes = entrySupportsClothes(entry);
  clothesPanel.hidden = !showClothes;
  if (!showClothes) return;
  const game = activeClothesGame(entry);
  const bucket = clothesBucket(game);
  if (clothCatOnesiesOption) {
    clothCatOnesiesOption.hidden = game !== "babyz";
    if (game !== "babyz" && clothCategorySelect.value === "onesies") {
      clothCategorySelect.value = "all";
    }
  }
  if (clothesPanel.open && !bucket.stock && !bucket.loading && !bucket.error) {
    ensureClothesCatalog(game);
  }
  if (bucket.loading) {
    clothesCatalogStatus.textContent = "Loading clothes…";
    clothesCatalogStatus.classList.remove("error");
    clothesCatalogStatus.hidden = false;
  } else if (bucket.error) {
    clothesCatalogStatus.textContent = bucket.error;
    clothesCatalogStatus.classList.add("error");
    clothesCatalogStatus.hidden = false;
  } else {
    clothesCatalogStatus.hidden = true;
  }

  const worn = entry?.clothes ?? [];
  if (!entry) {
    clothesScope.textContent = "None worn";
  } else if (!worn.length) {
    clothesScope.textContent = pets.length > 1 ? `For ${entry.name}` : "None worn";
  } else {
    clothesScope.textContent = `${worn.length} worn`;
  }

  wornClothesBar.hidden = !entry || !worn.length;
  if (entry && worn.length) {
    ensureLocalStorePalettes();
    wornClothesEl.replaceChildren(...worn.map(id => {
      const item = bucket.byId.get(id);
      const card = document.createElement("div");
      card.className = "worn-chip worn-item-card";
      card.dataset.wornClothId = id;

      const head = document.createElement("div");
      head.className = "worn-item-head";
      const label = document.createElement("span");
      label.textContent = item?.name ?? id;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.setAttribute("aria-label", `Take off ${label.textContent}`);
      remove.onclick = () => togglePetCloth(entry, id);
      head.append(label, remove);

      const palettesRow = document.createElement("div");
      palettesRow.className = "worn-item-palettes";
      const current = entry.clothPalettes?.[id] ?? { palette: "", addballz: ":same" };

      const palWrap = document.createElement("label");
      palWrap.textContent = "Palette";
      const palSelect = document.createElement("select");
      palSelect.dataset.clothPalette = id;
      palSelect.setAttribute("aria-label", `Palette for ${label.textContent}`);
      populateItemPaletteSelect(palSelect, current.palette ?? "", false);
      palSelect.onchange = () => {
        entry.clothPalettes ??= {};
        const prev = entry.clothPalettes[id] ?? { palette: "", addballz: ":same" };
        entry.clothPalettes[id] = { ...prev, palette: palSelect.value };
        requestPetRender(entry, 0);
      };
      palWrap.append(palSelect);

      const addWrap = document.createElement("label");
      addWrap.textContent = "Addballz";
      const addSelect = document.createElement("select");
      addSelect.dataset.clothAddballz = id;
      addSelect.setAttribute("aria-label", `Addballz palette for ${label.textContent}`);
      populateItemPaletteSelect(addSelect, current.addballz ?? ":same", true);
      addSelect.onchange = () => {
        entry.clothPalettes ??= {};
        const prev = entry.clothPalettes[id] ?? { palette: "", addballz: ":same" };
        entry.clothPalettes[id] = { ...prev, addballz: addSelect.value };
        requestPetRender(entry, 0);
      };
      addWrap.append(addSelect);

      palettesRow.append(palWrap, addWrap);
      card.append(head, palettesRow);
      return card;
    }));
  }

  const category = clothCategorySelect.value;
  const query = clothSearchInput.value.trim().toLowerCase();
  const items = allClothesItems(game).filter(item => {
    if (category === "uploaded") {
      if (!item.custom) return false;
    } else if (category !== "all" && item.category !== category) {
      return false;
    }
    if (query && !item.name.toLowerCase().includes(query)) return false;
    return true;
  });

  if (!bucket.stock && bucket.loading && !bucket.custom.length) {
    clothListEl.replaceChildren();
    return;
  }
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "cloth-empty";
    empty.textContent = category === "uploaded"
      ? "No uploaded .clo files yet."
      : bucket.stock ? "No matching clothes." : "Open to load game clothes.";
    clothListEl.replaceChildren(empty);
    return;
  }
  const canWear = Boolean(entry?.sessionInfo);
  const wornSet = new Set(worn);
  clothListEl.replaceChildren(...items.map(item => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cloth-item" + (wornSet.has(item.id) ? " worn" : "");
    btn.setAttribute("role", "option");
    btn.setAttribute("aria-selected", String(wornSet.has(item.id)));
    btn.dataset.clothId = item.id;
    btn.disabled = !canWear;
    const nameSpan = document.createElement("span");
    nameSpan.className = "cloth-item-name";
    nameSpan.textContent = (wornSet.has(item.id) ? "✓ " : "") + item.name;
    btn.append(nameSpan);
    if (item.custom) {
      const tag = document.createElement("span");
      tag.className = "cloth-item-tag";
      tag.textContent = "Uploaded";
      btn.append(tag);
    }
    btn.onclick = () => togglePetCloth(activePet(), item.id);
    return btn;
  }));
}

function populateItemPaletteSelect(selectEl, selectedValue, isAddballz = false) {
  const opts = [];
  if (isAddballz) opts.push(new Option("Same as Ballz", ":same"));
  opts.push(new Option("Default", ""));
  let found = selectedValue === "" || (isAddballz && selectedValue === ":same");
  for (const pal of sessionPalettes) {
    opts.push(new Option(pal.name, pal.id));
    if (pal.id === selectedValue) found = true;
  }
  if (!found && selectedValue) {
    opts.push(new Option(selectedValue, selectedValue));
  }
  selectEl.replaceChildren(...opts);
  selectEl.value = selectedValue;
}

function setPaletteUploadStatus(text, isError = false, target = activePaletteStatusTarget) {
  if (target === "hex") {
    if (isError) showMessage(text);
    return;
  }
  const el = target === "toy"
    ? toyPaletteStatus
    : target === "coat"
      ? coatPaletteStatus
      : clothStatus;
  if (!el) return;
  el.textContent = text;
  el.classList.toggle("error", isError);
}

function isSupportedPaletteFileName(fileName) {
  return /\.(?:bmp|palette\.json|act)$/i.test(String(fileName ?? "").trim());
}

function uploadPaletteFiles(fileList, target = "cloth") {
  const files = [...(fileList ?? [])].filter(Boolean);
  if (!files.length) return;
  activePaletteStatusTarget = target;
  for (const file of files) {
    if (!isSupportedPaletteFileName(file.name)) {
      setPaletteUploadStatus("Choose a .palette.json, .bmp, or .act palette file.", true, target);
      continue;
    }
    setPaletteUploadStatus(`Loading ${file.name}…`, false, target);
    const id = ++requestSeq;
    pendingPalettePayloads.set(id, { file });
    ensureWorker().postMessage({ type: "addCustomPalette", id });
  }
}

function textureStemKey(fileName) {
  const leaf = String(fileName ?? "").trim().split(/[\\/]/).pop() ?? "";
  return /\.bmp$/i.test(leaf)
    ? leaf.replace(/\.bmp$/i, "").trim().toUpperCase()
    : leaf.trim().toLowerCase();
}

function mergeTextureFiles(existing = [], incoming = []) {
  const out = [...existing];
  const indexByKey = new Map();
  out.forEach((file, idx) => indexByKey.set(textureStemKey(file.name), idx));
  for (const file of incoming) {
    if (!file) continue;
    const key = textureStemKey(file.name);
    if (indexByKey.has(key)) {
      out[indexByKey.get(key)] = file;
    } else {
      indexByKey.set(key, out.length);
      out.push(file);
    }
  }
  return out;
}

function isTextureStemUsedByOtherPet(stem, exceptId = null) {
  for (const other of pets) {
    if (other.id === exceptId) continue;
    if ((other.hex?.textures ?? []).some(f => textureStemKey(f.name) === stem)) {
      return true;
    }
  }
  return false;
}

function uploadSessionTextures(fileList, { alsoRegisterPalettes = false } = {}) {
  const bmpFiles = [...(fileList ?? [])].filter(file => file && /\.bmp$/i.test(file.name));
  if (!bmpFiles.length) return;
  const id = ++requestSeq;
  pendingTexturePayloads.set(id, { files: bmpFiles, source: "upload", alsoRegisterPalettes });
  ensureWorker().postMessage({ type: "addCustomTextures", id });
}

function releaseRemovedPetTextures(entry, removedFiles) {
  entry.hex.excludedStems ??= new Set();
  for (const file of removedFiles) {
    if (!file || !/\.bmp$/i.test(file.name)) continue;
    const stem = textureStemKey(file.name);
    if (!stem) continue;
    if (isTextureStemUsedByOtherPet(stem, entry.id)) {
      entry.hex.excludedStems.add(stem);
    } else {
      worker?.postMessage({ type: "removeCustomTexture", id: ++requestSeq, stem, source: "upload" });
    }
  }
}

function attachTexturesToPet(entry, incomingFiles, { alsoRegisterPalettes = false } = {}) {
  const files = [...(incomingFiles ?? [])].filter(Boolean);
  if (!entry || !files.length) return;
  entry.hex.excludedStems ??= new Set();
  for (const file of files) {
    if (/\.bmp$/i.test(file.name)) {
      entry.hex.excludedStems.delete(textureStemKey(file.name));
    }
  }
  entry.hex.textures = mergeTextureFiles(entry.hex.textures, files);
  uploadSessionTextures(files, { alsoRegisterPalettes });
}

function ensureLocalStorePalettes() {
  if (!localPalettesLoaded) {
    localPalettesLoaded = true;
    let hasStored = false;
    try {
      hasStored =
        localStorage.getItem("petz-local-files.active") !== null ||
        localStorage.getItem("petz-custom-breeds.active") !== null;
    } catch {
      hasStored = false;
    }
    if (hasStored) {
      void (async () => {
        let store = null;
        try {
          const { openBrowserLocalFilesStore } = await import("../browser-local-files-store.js");
          store = await openBrowserLocalFilesStore();
          const { files } = await store.loadFiles({ folders: ["palettes", "textures"] });
          const textureEntries = [];
          const textureTransfers = [];
          for (const row of files ?? []) {
            if (!(row?.bytes instanceof Uint8Array)) continue;
            if (row.folder === "textures") {
              const copy = row.bytes.slice();
              textureEntries.push({ fileName: row.name, bytes: copy });
              textureTransfers.push(copy.buffer);
              continue;
            }
            const copy = row.bytes.slice();
            ensureWorker().postMessage(
              {
                type: "addCustomPalette",
                id: ++requestSeq,
                fileName: row.name,
                source: "localFiles",
                bytes: copy,
              },
              [copy.buffer],
            );
          }
          if (textureEntries.length) {
            ensureWorker().postMessage(
              {
                type: "addCustomTextures",
                id: ++requestSeq,
                source: "localFiles",
                entries: textureEntries,
              },
              textureTransfers,
            );
          }
        } catch {
          // Ignore unavailable IndexedDB or empty Local Files folders.
        } finally {
          try { store?.close?.(); } catch {}
        }
      })();
    }
  }

  if (gameChooserEnabled && !oddballzLocalPalettesLoaded) {
    oddballzLocalPalettesLoaded = true;
    void (async () => {
      let store = null;
      try {
        if (!globalThis.indexedDB) return;
        const { openOddballzLocalFilesStore } = await import("../../oddballz/local-files-runtime.js");
        store = await openOddballzLocalFilesStore({ indexedDB: globalThis.indexedDB, create: false });
        const { files } = await store.loadFiles({ folders: ["colours", "coats"] });
        const textureEntries = [];
        const textureTransfers = [];
        for (const row of files ?? []) {
          if (!(row?.bytes instanceof Uint8Array)) continue;
          if (row.folder === "coats") {
            const copy = row.bytes.slice();
            textureEntries.push({ fileName: row.name, bytes: copy });
            textureTransfers.push(copy.buffer);
            continue;
          }
          const copy = row.bytes.slice();
          ensureWorker().postMessage(
            {
              type: "addCustomPalette",
              id: ++requestSeq,
              fileName: row.name,
              source: "localFiles",
              bytes: copy,
            },
            [copy.buffer],
          );
        }
        if (textureEntries.length) {
          ensureWorker().postMessage(
            {
              type: "addCustomTextures",
              id: ++requestSeq,
              source: "localFiles",
              entries: textureEntries,
            },
            textureTransfers,
          );
        }
      } catch {
        // Ignore absent Oddballz Local Files store or unavailable IndexedDB.
      } finally {
        try { store?.close?.(); } catch {}
      }
    })();
  }

  if (gameChooserEnabled && !babyzLocalTexturesLoaded) {
    babyzLocalTexturesLoaded = true;
    void (async () => {
      let store = null;
      try {
        if (!globalThis.indexedDB) return;
        const { babyzTextureStore } = await import("../../babyz/textures.mjs");
        store = await babyzTextureStore({ indexedDB: globalThis.indexedDB }).open({ create: false });
        if (!store) return;
        const { files } = await store.loadFiles({ folders: ["textures", "palettes"] });
        const textureEntries = [];
        const textureTransfers = [];
        for (const row of files ?? []) {
          if (!(row?.bytes instanceof Uint8Array)) continue;
          if (row.folder === "palettes") {
            const copy = row.bytes.slice();
            ensureWorker().postMessage(
              {
                type: "addCustomPalette",
                id: ++requestSeq,
                fileName: row.name,
                source: "localFiles",
                bytes: copy,
              },
              [copy.buffer],
            );
            continue;
          }
          const copy = row.bytes.slice();
          textureEntries.push({ fileName: row.name, bytes: copy });
          textureTransfers.push(copy.buffer);
        }
        if (textureEntries.length) {
          ensureWorker().postMessage(
            {
              type: "addCustomTextures",
              id: ++requestSeq,
              source: "localFiles",
              entries: textureEntries,
            },
            textureTransfers,
          );
        }
      } catch {
        // Ignore absent Babyz Local Files store or unavailable IndexedDB.
      } finally {
        try { store?.close?.(); } catch {}
      }
    })();
  }
}

function formatItemPaletteSummary(entry) {
  if (!entry?.sessionInfo?.supportsItemPalette) return "";
  const state = entry.itemPalette ?? { palette: "", addballz: ":same" };
  const activeName = sessionPalettes.find(p => p.id === state.palette)?.name ?? "";
  const addName = entry.sessionInfo.supportsAddballzPalette && state.addballz && state.addballz !== ":same"
    ? (sessionPalettes.find(p => p.id === state.addballz)?.name ?? "Default")
    : "";
  if (activeName) return addName ? `${activeName} / ${addName}` : activeName;
  if (addName) return `Default / ${addName}`;
  return "";
}

function updateHexScopeText(entry) {
  if (!entry) {
    hex.classList.remove("has-warning");
    hexScope.textContent = "Breed, palette & textures";
    return;
  }
  const missingCount = entryMissingTextureDetails(entry).length;
  const hasWarn = entryHasAssetWarning(entry);
  hex.classList.toggle("has-warning", hasWarn);
  if (missingCount > 0) {
    hexScope.textContent = `⚠ ${missingCount} missing ${missingCount === 1 ? "texture" : "textures"}`;
    return;
  }
  if (hasWarn) {
    hexScope.textContent = `⚠ Check files for ${entry.name}`;
    return;
  }
  const showFileHex = entry.sessionInfo
    ? entry.sessionInfo.supportsHex !== false
    : entry.expectedSupportsHex !== false;
  const palSummary = formatItemPaletteSummary(entry);
  if (palSummary) {
    hexScope.textContent = palSummary;
    return;
  }
  if (!showFileHex && entry.sessionInfo?.supportsItemPalette) {
    hexScope.textContent = "Default";
    return;
  }
  const caps = entryHexCapabilities(entry);
  const activeHexPalName = caps.palette && !entry.sessionInfo?.supportsItemPalette
    ? (sessionPalettes.find(p => p.id === entry.coatPalette)?.name ??
        (entry.hex?.palette?.name ? entry.hex.palette.name.replace(/\.(?:bmp|palette\.json|act)$/i, "") : ""))
    : "";
  hexScope.textContent = activeHexPalName
    ? `For ${entry.name} · ${activeHexPalName}`
    : `For ${entry.name}`;
}

function syncItemPaletteControls(entry) {
  const showToyPalette = Boolean(entry?.sessionInfo?.supportsItemPalette);
  itemPaletteDetails.hidden = !showToyPalette;
  updateHexScopeText(entry);
  if (!showToyPalette) return;
  ensureLocalStorePalettes();

  const state = entry.itemPalette ?? { palette: "", addballz: ":same" };
  populateItemPaletteSelect(toyPaletteSelect, state.palette ?? "", false);
  const showAddballz = Boolean(entry.sessionInfo.supportsAddballzPalette);
  toyAddballzRow.hidden = !showAddballz;
  if (showAddballz) {
    populateItemPaletteSelect(toyAddballzSelect, state.addballz ?? ":same", true);
  }
  syncHexResetState(entry);
}

function drawSwatchCanvas(canvasEl, kind, stopsOrHex = null) {
  const sctx = canvasEl.getContext("2d");
  if (!sctx) return;
  const w = canvasEl.width;
  const h = canvasEl.height;
  sctx.clearRect(0, 0, w, h);
  if (kind === "default") {
    for (let y = 0; y < h; y += 7) {
      for (let x = 0; x < w; x += 6) {
        sctx.fillStyle = ((x / 6 + y / 7) & 1) ? "#dcd8c6" : "#ffffff";
        sctx.fillRect(x, y, 6, 7);
      }
    }
    return;
  }
  if (kind === "pattern") {
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        sctx.fillStyle = ((x / 4 + y / 4) & 1) ? "#3b6eb5" : "#cfe3ff";
        sctx.fillRect(x, y, 4, 4);
      }
    }
    return;
  }
  if (kind === "custom" && typeof stopsOrHex === "string") {
    const rgb = parseHexRgbTuple(stopsOrHex) ?? [51, 136, 255];
    const ramp = toyPaintRamp(packToyPaint(rgb));
    const stepW = w / 10;
    for (let i = 0; i < 10; i++) {
      const at = i * 4;
      sctx.fillStyle = rgbToHex(ramp[at + 2], ramp[at + 1], ramp[at]);
      sctx.fillRect(Math.floor(i * stepW), 0, Math.ceil(stepW), h);
    }
    return;
  }
  if (Array.isArray(stopsOrHex) && stopsOrHex.length) {
    const n = stopsOrHex.length;
    const stepW = w / n;
    for (let i = 0; i < n; i++) {
      sctx.fillStyle = stopsOrHex[i];
      sctx.fillRect(Math.floor(i * stepW), 0, Math.ceil(stepW), h);
    }
  }
}

function buildPaintSelectOptions(selectEl, config, includeDefaultLabel) {
  const frag = document.createDocumentFragment();
  frag.append(new Option(includeDefaultLabel, ""));
  if (config.mode === "oddballz") {
    const colorGroup = document.createElement("optgroup");
    colorGroup.label = "Colors";
    for (const ramp of config.ramps ?? []) {
      colorGroup.append(new Option(ramp.label, String(ramp.selector)));
    }
    frag.append(colorGroup);
    if (config.patterns?.length) {
      const patGroup = document.createElement("optgroup");
      patGroup.label = "Patterns";
      for (const pat of config.patterns) {
        patGroup.append(new Option(pat.label, String(pat.selector)));
      }
      frag.append(patGroup);
    }
  } else {
    const bandGroup = document.createElement("optgroup");
    bandGroup.label = "Paint Can colors";
    for (const band of config.bands ?? []) {
      bandGroup.append(new Option(band.label, String(band.band)));
    }
    frag.append(bandGroup);
    if (config.supportsCustomRgb) {
      frag.append(new Option("Custom color…", "custom"));
    }
  }
  selectEl.replaceChildren(frag);
}

function updatePaintSwatchForValue(canvasEl, config, rawVal, customHex = "#3388ff") {
  if (rawVal === "" || rawVal === null || rawVal === undefined) {
    drawSwatchCanvas(canvasEl, "default");
    return;
  }
  if (config.mode === "oddballz") {
    const sel = Number(rawVal);
    const ramp = (config.ramps ?? []).find(r => r.selector === sel);
    if (ramp) drawSwatchCanvas(canvasEl, "stops", ramp.stops);
    else drawSwatchCanvas(canvasEl, "pattern");
    return;
  }
  if (rawVal === "custom" || (typeof rawVal === "string" && rawVal.startsWith("#"))) {
    const hex = typeof rawVal === "string" && rawVal.startsWith("#") ? rawVal : customHex;
    drawSwatchCanvas(canvasEl, "custom", hex);
    return;
  }
  const bandIdx = Number(rawVal);
  const band = (config.bands ?? []).find(b => b.band === bandIdx);
  if (band) drawSwatchCanvas(canvasEl, "stops", band.stops);
  else drawSwatchCanvas(canvasEl, "default");
}

function activePaintMap(entry) {
  const mode = entry?.sessionInfo?.paintConfig?.mode;
  entry.bodyPaint ??= { groups: {}, areas: {}, shift: false };
  return mode === "oddballz" ? entry.bodyPaint.areas : entry.bodyPaint.groups;
}

function effectivePaintConfig(entry) {
  const config = entry?.sessionInfo?.paintConfig;
  if (!config) return null;
  if (entry?.coatPalette) {
    const pal = sessionPalettes.find(p => p.id === entry.coatPalette);
    if ((config.mode === "petz" || config.mode === "babyz") && pal?.petzBands?.length) {
      return { ...config, bands: pal.petzBands };
    }
    if (config.mode === "oddballz" && pal?.oddballzRamps?.length) {
      return { ...config, ramps: pal.oddballzRamps };
    }
  }
  return config;
}

function syncBodyPaintSummaryAndMeta(entry) {
  const config = effectivePaintConfig(entry);
  if (!config) return;
  const map = activePaintMap(entry);
  const activeValues = Object.values(map).filter(v => v !== "" && v !== null && v !== undefined);
  const count = activeValues.length;
  const supportsCoatPal = config.mode === "petz" || config.mode === "oddballz" || config.mode === "babyz";
  const coatPalName = supportsCoatPal && entry?.coatPalette
    ? (sessionPalettes.find(p => p.id === entry.coatPalette)?.name ?? "")
    : "";
  let partsSummary = "";
  if (count >= (config.parts?.length ?? 0) && count > 1) {
    partsSummary = "All parts painted";
  } else if (count > 0) {
    partsSummary = `${count} ${count === 1 ? "part" : "parts"} painted`;
  }
  if (coatPalName && partsSummary) {
    bodyPaintScope.textContent = `${coatPalName} · ${partsSummary}`;
  } else if (coatPalName) {
    bodyPaintScope.textContent = coatPalName;
  } else if (partsSummary) {
    bodyPaintScope.textContent = partsSummary;
  } else {
    bodyPaintScope.textContent = config.mode === "babyz" ? "Default colors" : "Default coat";
  }
  resetPaintButton.disabled = count === 0 && !entry.bodyPaint?.shift && !entry.coatPalette;

  if (config.mode === "oddballz") {
    const hasPattern = activeValues.some(v => Number(v) >= (config.ramps?.length ?? 16));
    paintShiftRow.hidden = !hasPattern;
    paintShiftInput.checked = Boolean(entry.bodyPaint?.shift);
  } else {
    paintShiftRow.hidden = true;
  }
}

function syncBodyPaintControls(entry) {
  const config = effectivePaintConfig(entry);
  const showPaint = Boolean(entry?.sessionInfo?.supportsPaint && config?.parts?.length);
  bodyPaintDetails.hidden = !showPaint;
  if (!showPaint) return;

  const supportsCoatPal = config.mode === "petz" || config.mode === "oddballz" || config.mode === "babyz";
  coatPaletteBlock.hidden = !supportsCoatPal;
  if (supportsCoatPal) {
    ensureLocalStorePalettes();
    populateItemPaletteSelect(coatPaletteSelect, entry.coatPalette ?? "", false);
  }

  const map = activePaintMap(entry);
  buildPaintSelectOptions(paintAllSelect, config, "Choose color…");
  const partValues = config.parts.map(p => map[p.id]);
  const sharedVal = partValues.length > 0 &&
    partValues[0] !== undefined &&
    partValues[0] !== null &&
    partValues[0] !== "" &&
    partValues.every(v => v === partValues[0])
    ? partValues[0]
    : "";
  if (typeof sharedVal === "string" && /^#[0-9a-f]{6}$/i.test(sharedVal)) {
    paintAllSelect.value = "custom";
    paintAllCustom.value = sharedVal;
    paintAllCustom.hidden = false;
    updatePaintSwatchForValue(paintAllSwatch, config, sharedVal, sharedVal);
  } else if (sharedVal !== "") {
    paintAllSelect.value = String(sharedVal);
    paintAllCustom.hidden = true;
    updatePaintSwatchForValue(paintAllSwatch, config, sharedVal);
  } else {
    paintAllSelect.value = "";
    paintAllCustom.hidden = true;
    drawSwatchCanvas(paintAllSwatch, "default");
  }

  const rows = config.parts.map(part => {
    const row = document.createElement("div");
    row.className = "paint-part-row";
    row.dataset.paintPart = String(part.id);

    const lbl = document.createElement("label");
    lbl.className = "paint-part-label";
    const selectId = `paint-part-${part.id}`;
    lbl.htmlFor = selectId;
    lbl.textContent = part.label;
    lbl.title = part.label;

    const swatch = document.createElement("canvas");
    swatch.className = "paint-swatch";
    swatch.width = 30;
    swatch.height = 14;
    swatch.setAttribute("aria-hidden", "true");

    const select = document.createElement("select");
    select.id = selectId;
    select.dataset.partId = String(part.id);
    buildPaintSelectOptions(select, config, "Default");

    const colorInput = document.createElement("input");
    colorInput.type = "color";
    colorInput.setAttribute("aria-label", `Custom color for ${part.label}`);
    const savedVal = map[part.id];
    const isCustomHex = typeof savedVal === "string" && /^#[0-9a-f]{6}$/i.test(savedVal);
    colorInput.value = isCustomHex ? savedVal : "#3388ff";
    colorInput.hidden = !isCustomHex;

    if (isCustomHex) {
      select.value = "custom";
    } else if (savedVal !== undefined && savedVal !== null && savedVal !== "") {
      select.value = String(savedVal);
    } else {
      select.value = "";
    }
    updatePaintSwatchForValue(swatch, config, savedVal, colorInput.value);

    select.onchange = () => {
      const targetMap = activePaintMap(entry);
      if (select.value === "") {
        delete targetMap[part.id];
        colorInput.hidden = true;
        updatePaintSwatchForValue(swatch, config, "");
      } else if (select.value === "custom") {
        targetMap[part.id] = colorInput.value;
        colorInput.hidden = false;
        updatePaintSwatchForValue(swatch, config, colorInput.value);
      } else {
        targetMap[part.id] = Number(select.value);
        colorInput.hidden = true;
        updatePaintSwatchForValue(swatch, config, Number(select.value));
      }
      syncBodyPaintSummaryAndMeta(entry);
      requestPetRender(entry, 0);
    };

    colorInput.oninput = () => {
      const targetMap = activePaintMap(entry);
      targetMap[part.id] = colorInput.value;
      updatePaintSwatchForValue(swatch, config, colorInput.value);
      syncBodyPaintSummaryAndMeta(entry);
      requestPetRender(entry, 100);
    };
    colorInput.onchange = () => {
      const targetMap = activePaintMap(entry);
      targetMap[part.id] = colorInput.value;
      updatePaintSwatchForValue(swatch, config, colorInput.value);
      syncBodyPaintSummaryAndMeta(entry);
      requestPetRender(entry, 0);
    };

    row.append(lbl, swatch, select, colorInput);
    return row;
  });

  paintPartsList.replaceChildren(...rows);
  syncBodyPaintSummaryAndMeta(entry);
}

function uploadClothFiles(fileList) {
  const files = [...(fileList ?? [])].filter(Boolean);
  if (!files.length) return;
  const preferredGame = activeClothesGame();
  for (const file of files) {
    if (!/\.clo$/i.test(file.name)) {
      clothStatus.textContent = "Choose a file ending in .clo.";
      clothStatus.classList.add("error");
      continue;
    }
    clothStatus.textContent = `Loading ${file.name}…`;
    clothStatus.classList.remove("error");
    const id = ++requestSeq;
    pendingClothPayloads.set(id, { file, game: preferredGame });
    ensureWorker().postMessage({ type: "addCustomCloth", id });
  }
}

function clampTurn256(value) {
  return Math.max(-128, Math.min(128, Math.round(Number(value) || 0)));
}

const ANGLE_SLIDER_DEFS = [
  [yawInput, yawValue, "yawTurn", "yaw"],
  [pitchInput, pitchValue, "pitchTurn", "pitch"],
  [rollInput, rollValue, "rollTurn", "roll"],
  [tiltInput, tiltValue, "tiltTurn", "tilt"],
  [headYawInput, headYawValue, "headYawTurn", "headYaw"],
  [headPitchInput, headPitchValue, "headPitchTurn", "headPitch"],
  [headRollInput, headRollValue, "headRollTurn", "headRoll"],
];

function isTurn256Units() {
  return angleUnitsSelect.value === "turn256";
}

function hasCustomAngles(entry) {
  return Boolean(entry?.anim && (entry.anim.customAngles || entry.anim.customTilt || entry.anim.customHead));
}

function syncAngleInputsFromEntry(entry) {
  const turnMode = isTurn256Units();
  const minStr = turnMode ? "-128" : "-180";
  const maxStr = turnMode ? "128" : "180";
  for (const [slider, output, turnKey, degKey] of ANGLE_SLIDER_DEFS) {
    slider.min = minStr;
    slider.max = maxStr;
    const turnVal = clampTurn256(entry?.anim?.[turnKey] ?? (degKey === "yaw" ? 51 : 0));
    let displayVal;
    if (turnMode) {
      displayVal = turnVal;
    } else if (entry?.anim?.angleSourceUnit === "deg" && Number.isFinite(entry?.anim?.[degKey])) {
      displayVal = Math.max(-180, Math.min(180, Math.round(entry.anim[degKey])));
    } else {
      displayVal = Math.max(-180, Math.min(180, turnToDegrees(turnVal)));
    }
    slider.value = String(displayVal);
    output.textContent = turnMode ? String(turnVal) : `${displayVal}°`;
  }
}

function syncAngleOutputs() {
  const turnMode = isTurn256Units();
  for (const [slider, output] of ANGLE_SLIDER_DEFS) {
    output.textContent = turnMode ? slider.value : `${slider.value}°`;
  }
}

function defaultViewTiltTurn(entry, view) {
  const hsRot = entry?.sessionInfo?.headShot?.actorRotation ?? entry?.sessionInfo?.headShot;
  if (view === "portrait" && hsRot && Number.isFinite(hsRot.tilt)) {
    return clampTurn256(hsRot.tilt);
  }
  if (entry?.sessionInfo?.game === "oddballz" && entry?.sessionInfo?.kind === "creature") {
    return -7;
  }
  return 0;
}

function applyViewPresetAngles(entry) {
  if (!entry) return;
  const view = entry.anim.view;
  let yawTurn = 0, pitchTurn = 0, rollTurn = 0;
  let headTurn = [0, 0, 0];
  const hs = entry.sessionInfo?.headShot;
  const hsRot = hs?.actorRotation ?? hs;
  if (view === "portrait" && hsRot && Number.isFinite(hsRot.yaw)) {
    yawTurn = clampTurn256(hsRot.yaw);
    pitchTurn = clampTurn256(hsRot.pitch ?? 0);
    rollTurn = clampTurn256(hsRot.roll ?? 0);
    if (Array.isArray(hs?.headRotation) && hs.headRotation.length === 3) {
      headTurn = hs.headRotation.map(clampTurn256);
    }
  } else if (VIEW_PRESETS[view]) {
    yawTurn = clampTurn256(VIEW_PRESETS[view].yaw);
    pitchTurn = clampTurn256(VIEW_PRESETS[view].pitch);
    rollTurn = clampTurn256(VIEW_PRESETS[view].roll);
  }
  const tiltTurn = defaultViewTiltTurn(entry, view);
  entry.anim.yawTurn = yawTurn;
  entry.anim.pitchTurn = pitchTurn;
  entry.anim.rollTurn = rollTurn;
  entry.anim.tiltTurn = tiltTurn;
  entry.anim.yaw = Math.max(-180, Math.min(180, turnToDegrees(yawTurn)));
  entry.anim.pitch = Math.max(-180, Math.min(180, turnToDegrees(pitchTurn)));
  entry.anim.roll = Math.max(-180, Math.min(180, turnToDegrees(rollTurn)));
  entry.anim.tilt = Math.max(-180, Math.min(180, turnToDegrees(tiltTurn)));
  entry.anim.headYawTurn = headTurn[0];
  entry.anim.headPitchTurn = headTurn[1];
  entry.anim.headRollTurn = headTurn[2];
  entry.anim.headYaw = Math.max(-180, Math.min(180, turnToDegrees(headTurn[0])));
  entry.anim.headPitch = Math.max(-180, Math.min(180, turnToDegrees(headTurn[1])));
  entry.anim.headRoll = Math.max(-180, Math.min(180, turnToDegrees(headTurn[2])));
  entry.anim.angleSourceUnit = null;
  entry.anim.customAngles = false;
  entry.anim.customTilt = false;
  entry.anim.customHead = false;
  if (entry.id === activePetId) {
    viewSelect.value = entry.anim.view;
    resetAngles.disabled = true;
    syncAngleInputsFromEntry(entry);
  }
}

function resolvePresetEyelids(entry, expression) {
  const isPortrait = (entry?.anim?.view ?? viewSelect.value) === "portrait";
  if (expression === "portrait") {
    const hsLids = entry?.sessionInfo?.headShot?.eyelids;
    if (isPortrait && hsLids) {
      return {
        leftClosure: Math.round(hsLids.leftClosure ?? 20),
        rightClosure: Math.round(hsLids.rightClosure ?? 20),
        leftSlant: Math.round(hsLids.leftSlant ?? 10),
        rightSlant: Math.round(hsLids.rightSlant ?? 10),
      };
    }
    return eyelidExpressionTargets(NEUTRAL_EYES, "normal");
  }
  if (expression === "custom" && entry?.anim?.eyelids) {
    return { ...entry.anim.eyelids };
  }
  try {
    return eyelidExpressionTargets(NEUTRAL_EYES, expression);
  } catch {
    return { ...NEUTRAL_EYES };
  }
}

function syncFineEyelidsAndGazeUi(entry) {
  const lids = entry
    ? (entry.anim.expression === "custom" && entry.anim.eyelids
      ? entry.anim.eyelids
      : resolvePresetEyelids(entry, entry.anim.expression))
    : NEUTRAL_EYES;
  lidLeftClosureInput.value = String(lids.leftClosure);
  lidRightClosureInput.value = String(lids.rightClosure);
  lidLeftSlantInput.value = String(lids.leftSlant);
  lidRightSlantInput.value = String(lids.rightSlant);
  lidLeftClosureValue.textContent = `${lids.leftClosure}%`;
  lidRightClosureValue.textContent = `${lids.rightClosure}%`;
  lidLeftSlantValue.textContent = String(lids.leftSlant);
  lidRightSlantValue.textContent = String(lids.rightSlant);

  const gMode = entry?.anim?.gazeMode ?? "default";
  gazeModeSelect.value = gMode;
  const gx = entry?.anim?.gazeX ?? 0;
  const gy = entry?.anim?.gazeY ?? 0;
  gazeXInput.value = String(gx);
  gazeYInput.value = String(gy);
  gazeXValue.textContent = String(gx);
  gazeYValue.textContent = String(gy);
  gazeOffsetGrid.hidden = gMode !== "1";
}

function setCamera3dInputsDisabled(disabled) {
  for (const el of [
    viewSelect, motionSelect, angleUnitsSelect,
    yawInput, pitchInput, rollInput, tiltInput,
    headYawInput, headPitchInput, headRollInput,
    resetAngles, expressionSelect,
    gazeModeSelect, gazeXInput, gazeYInput,
    lidLeftClosureInput, lidRightClosureInput, lidLeftSlantInput, lidRightSlantInput,
    blinkCheck,
  ]) {
    el.disabled = disabled;
  }
}

function syncExpressionControls(is3d = true) {
  const entry = activePet();
  const hasHeadAndEyes = !entry?.sessionInfo || entry.sessionInfo.kind !== "toy";
  const portraitOption = expressionSelect.querySelector('option[value="portrait"]');
  const isPortrait = (entry?.anim?.view ?? viewSelect.value) === "portrait";
  portraitOption.disabled = !is3d || !isPortrait;
  if (!isPortrait && expressionSelect.value === "portrait") {
    expressionSelect.value = "normal";
    if (entry) {
      entry.anim.expression = "normal";
      entry.anim.eyelids = resolvePresetEyelids(entry, "normal");
    }
  }
  syncFineEyelidsAndGazeUi(entry);
  if (!hasHeadAndEyes) gazeOffsetGrid.hidden = true;
  const fullyClosed = expressionSelect.value === "closed" || (
    expressionSelect.value === "custom" &&
    Number(lidLeftClosureInput.value) >= 100 &&
    Number(lidRightClosureInput.value) >= 100
  );
  blinkCheck.disabled = !is3d || fullyClosed;
}

function populatePlayscenes() {
  const previous = playsceneSelect.value;
  const p5Group = document.createElement("optgroup");
  p5Group.label = "Petz 5";
  for (const room of PETZ5_PLAYSCENES) {
    p5Group.append(new Option(room.label, `petz5:${room.id}`));
  }
  const p4Group = document.createElement("optgroup");
  p4Group.label = "Petz 4";
  for (const room of PETZ4_PLAYSCENES) {
    p4Group.append(new Option(room.label, `petz4:${room.id}`));
  }
  const groups = [p5Group, p4Group];
  if (gameChooserEnabled) {
    const oddGroup = document.createElement("optgroup");
    oddGroup.label = "Oddballz";
    for (const room of ODDBALLZ_PLAYSCENES) {
      oddGroup.append(new Option(room.label, `oddballz:${room.id}`));
    }
    const babyzGroup = document.createElement("optgroup");
    babyzGroup.label = "Babyz";
    for (const room of BABYZ_PLAYSCENES) {
      babyzGroup.append(new Option(room.label, `babyz:${room.id}`));
    }
    groups.push(oddGroup, babyzGroup);
  }
  playsceneSelect.replaceChildren(...groups);
  const stillAvailable = previous && [...playsceneSelect.options].some(opt => opt.value === previous);
  playsceneSelect.value = stillAvailable ? previous : "petz5:family";
}

function selectedPlaysceneSpec() {
  const raw = playsceneSelect.value || "petz5:family";
  const sep = raw.indexOf(":");
  const set = raw.slice(0, sep);
  const id = raw.slice(sep + 1);
  if (set === "petz5") {
    const entry = PETZ5_PLAYSCENES.find(item => item.id === id) ?? PETZ5_PLAYSCENES[0];
    const variants = Object.keys(entry.variants);
    const variant = variants.includes(playsceneVariantSelect.value) ? playsceneVariantSelect.value : "day";
    const hasFixtures = Boolean(entry.fixtures);
    const fixture = hasFixtures ? (playsceneFixtureSelect.value || "band") : "";
    return { set: "petz5", id: entry.id, variant, variants, hasFixtures, fixture };
  }
  if (set === "oddballz" && gameChooserEnabled) {
    const entry = ODDBALLZ_PLAYSCENES.find(item => item.id === id) ?? ODDBALLZ_PLAYSCENES[0];
    return { set: "oddballz", id: entry.id, variant: "day", variants: ["day"], hasFixtures: false, fixture: "" };
  }
  if (set === "babyz" && gameChooserEnabled) {
    const entry = BABYZ_PLAYSCENES.find(item => item.id === id) ?? BABYZ_PLAYSCENES[0];
    return { set: "babyz", id: entry.id, variant: "day", variants: ["day"], hasFixtures: false, fixture: "" };
  }
  const entry = PETZ4_PLAYSCENES.find(item => item.id === id) ?? PETZ4_PLAYSCENES[0];
  const hasFixtures = Boolean(entry.fixtures);
  const fixture = hasFixtures ? (playsceneFixtureSelect.value || "band") : "";
  return { set: "petz4", id: entry.id, variant: "day", variants: ["day"], hasFixtures, fixture };
}

function syncPlaysceneVariants() {
  const { variants, variant, hasFixtures } = selectedPlaysceneSpec();
  playsceneVariantRow.hidden = variants.length <= 1;
  playsceneVariantSelect.replaceChildren(...variants.map(key => new Option(VARIANT_LABELS[key] ?? key, key)));
  playsceneVariantSelect.value = variant;
  playsceneFixtureRow.hidden = !hasFixtures;
}

function playsceneCacheKey(spec) {
  return spec.fixture ? `${spec.set}:${spec.id}:${spec.variant}:${spec.fixture}` : `${spec.set}:${spec.id}:${spec.variant}`;
}

function ensureSelectedPlayscene() {
  const spec = selectedPlaysceneSpec();
  const { set, id, variant, fixture } = spec;
  const key = playsceneCacheKey(spec);
  if (loadedPlayscenes.has(key)) {
    const previous = activePlayscene;
    activePlayscene = loadedPlayscenes.get(key);
    setBgStatus("");
    if (!previous || previous.width !== activePlayscene.width || previous.height !== activePlayscene.height) {
      arrangePetsForBackground("playscene");
    }
    refreshScene();
    return;
  }
  if (loadingPlaysceneKey === key) return;
  loadingPlaysceneKey = key;
  setBgStatus("Loading playscene…");
  playsceneRequestId = ++requestSeq;
  ensureWorker().postMessage({
    type: "loadPlayscene",
    id: playsceneRequestId,
    set,
    sceneId: id,
    variant,
    fixture: fixture || "band",
  });
  updateDimensionsAndScale();
}

function syncBackgroundControls() {
  const mode = backgroundSelect.value;
  bgColor.hidden = mode !== "solid";
  wallpaperRow.hidden = mode !== "tile" || !wallpapers?.length;
  playsceneRow.hidden = mode !== "playscene";
  bgImageControls.hidden = mode !== "image";
  stage.classList.toggle("transparent", mode === "transparent" || (mode === "image" && (!bgImage || bgImage.hasAlpha)));
  if (mode === "tile" && !wallpapers) {
    setBgStatus("Loading wallpapers…");
    if (!loadingWallpapers) {
      loadingWallpapers = true;
      ensureWorker().postMessage({ type: "loadWallpapers", id: ++requestSeq });
    }
  } else if (mode === "playscene") {
    syncPlaysceneVariants();
    ensureSelectedPlayscene();
  } else {
    setBgStatus("");
  }
}

function syncPlacementControls() {
  const entry = activePet();
  const visible = canTransformPets() && Boolean(entry?.render);
  const hasSession = Boolean(entry?.sessionInfo);
  const is3d = entry?.sessionInfo?.is3d !== false;
  const multiSteps = (entry?.chain?.length ?? 0) > 1;
  placementBox.hidden = !visible;
  camera3d.hidden = hasSession && !is3d;
  applyCameraAllStepsBtn.hidden = !hasSession || !is3d || !multiSteps;
  cameraFieldset.disabled = !hasSession || (!is3d && !visible);
  camera3d.classList.toggle("disabled", hasSession && !is3d && visible);
  syncSavedSetupsControlsUi();
  if (!visible) {
    stepPlacementControls.hidden = true;
    return;
  }

  const activeStep = activeChainStep(entry);
  stepPlacementControls.hidden = !multiSteps;
  if (multiSteps && activeStep) {
    stepCustomPlacementCheck.checked = Boolean(activeStep.useStepPlacement);
    stepGlideRow.hidden = !activeStep.useStepPlacement;
    stepGlidePlacementCheck.checked = Boolean(activeStep.glidePlacement);
  } else {
    stepGlideRow.hidden = true;
  }

  const targetPl = editablePlacementFor(entry) ?? entry.placement;
  const movable = canMovePets();
  positionSliders.hidden = !movable;
  centerPetButton.hidden = !movable;
  placementHint.textContent = movable
    ? "Drag on the preview to move, or use the box handles to resize, stretch or rotate (Shift snaps 15°)."
    : "Drag the box handles on the preview to resize, stretch or rotate (Shift snaps 15°).";

  const sx = targetPl.scaleX ?? targetPl.scale ?? 1;
  const sy = targetPl.scaleY ?? targetPl.scale ?? 1;
  const rot = Math.round(normalizeRotation(targetPl.rotation ?? 0));
  const flipped = Boolean(targetPl.flipX);
  const defScale = defaultPetScaleForBackdrop(entry);
  const isDefault = Math.abs(sx - defScale) < 0.01 && Math.abs(sy - defScale) < 0.01 && rot === 0 && !flipped;
  resetBoxButton.disabled = isDefault;

  petScaleInput.value = String(targetPl.scale);
  petScaleValue.textContent = formatBoxScale(targetPl);
  petRotationInput.value = String(rot);
  petRotationValue.textContent = `${rot}°`;
  petFlipXCheck.checked = flipped;

  if (movable) {
    const backdrop = activeBackdrop();
    if (backdrop) {
      petXInput.min = "0";
      petXInput.max = String(backdrop.width);
      petYInput.min = "0";
      petYInput.max = String(backdrop.height + Math.round((entry.render.height * sy) / 2));
    } else {
      const xBound = Math.max(400, Math.round(entry.render.width * sx), Math.abs(Math.round(targetPl.x)) + 100);
      const yBound = Math.max(250, Math.round(entry.render.height * sy), Math.abs(Math.round(targetPl.y)) + 100);
      petXInput.min = String(-xBound);
      petXInput.max = String(xBound);
      petYInput.min = String(-yBound);
      petYInput.max = String(yBound);
    }
    petXInput.value = String(Math.round(targetPl.x));
    petXValue.textContent = `${Math.round(targetPl.x)} px`;
    petYInput.value = String(Math.round(targetPl.y));
    petYValue.textContent = `${Math.round(targetPl.y)} px`;
  }
}

function populatePresets(entry) {
  if (!entry?.sessionInfo) return;
  const presets = entry.sessionInfo.presets ?? [];
  presetSelect.replaceChildren(...presets.map(item => new Option(item.label, item.id)));
  if (!presets.length) {
    presetSelect.add(new Option("All clips", ""));
    entry.anim.presetId = null;
    return;
  }
  if (!entry.anim.presetId || !presets.some(item => item.id === entry.anim.presetId)) {
    const first = presets[0];
    entry.anim.presetId = first.id;
    entry.anim.inPlace = Boolean(first?.inPlace);
  }
  presetSelect.value = entry.anim.presetId;
}

function formatClipOptionLabel(row) {
  if (row.label) return `Clip ${row.clip} · ${row.label} (${row.frames} frames)`;
  return `Clip ${row.clip} (${row.frames} frames)`;
}

function populateClipList(entry, keepClip = null) {
  if (!entry?.sessionInfo) return;
  const query = entry.anim.clipSearch.trim().toLowerCase();
  const filterStanding = entry.anim.standingOnly && entry.standingSet !== null && entry.sessionInfo.is3d !== false;
  const filtered = (entry.sessionInfo.clips ?? []).filter(row => {
    if (filterStanding && !entry.standingSet.has(row.clip)) return false;
    if (query) {
      const searchable = row.label ? `${row.clip} ${row.label}`.toLowerCase() : String(row.clip);
      if (!searchable.includes(query)) return false;
    }
    return true;
  });
  const previous = keepClip ?? entry.anim.clip;
  clipList.replaceChildren(...filtered.map(row => {
    const text = formatClipOptionLabel(row);
    const opt = new Option(text, String(row.clip));
    opt.title = text;
    return opt;
  }));
  if (!filtered.length) {
    clipList.add(new Option("No matching clips", ""));
    if (entry.anim.clipMode === "all") entry.anim.clip = null;
    return;
  }
  if (previous !== null && filtered.some(row => row.clip === previous)) {
    clipList.value = String(previous);
    if (entry.anim.clipMode === "all") entry.anim.clip = previous;
  } else {
    clipList.selectedIndex = 0;
    if (entry.anim.clipMode === "all") entry.anim.clip = filtered[0].clip;
  }
}

const hexRows = [hexBreedRow, hexPaletteRow, hexTexturesRow].map(row => {
  const input = row.querySelector("input");
  const label = row.querySelector("span");
  const remove = row.querySelector("button");
  const hint = label.textContent;
  return { input, label, remove, hint };
});

function entryHexCapabilities(entry) {
  const showFileHex = !entry || (entry.sessionInfo ? entry.sessionInfo.supportsHex !== false : entry.expectedSupportsHex !== false);
  if (!showFileHex) {
    return { breed: false, palette: false, textures: false, irises: false, transparency: false };
  }
  const caps = entry?.sessionInfo?.hexCapabilities;
  if (caps && typeof caps === "object") {
    return {
      breed: Boolean(caps.breed),
      palette: Boolean(caps.palette),
      textures: Boolean(caps.textures),
      irises: Boolean(caps.irises),
      transparency: Boolean(caps.transparency),
    };
  }
  const inferredGame = entry?.sessionInfo?.game ??
    entry?.catalogSpec?.game ??
    (/\.baby$/i.test(entry?.file?.name ?? "")
      ? "babyz"
      : /\.ini$/i.test(entry?.file?.name ?? "")
        ? "oddballz"
        : "petz");
  const isPetz = inferredGame === "petz";
  return {
    breed: isPetz,
    palette: true,
    textures: true,
    irises: isPetz,
    transparency: isPetz,
  };
}

function supportsCharacterPalette(entry) {
  if (!entry?.sessionInfo || entry.sessionInfo.kind === "toy") return false;
  return Boolean(entryHexCapabilities(entry).palette);
}

function syncHexResetState(entry) {
  const showFileHex = !entry || (entry.sessionInfo ? entry.sessionInfo.supportsHex !== false : entry.expectedSupportsHex !== false);
  if (hexResetRow) hexResetRow.hidden = !showFileHex;
  const caps = entryHexCapabilities(entry);
  const state = entry?.hex ?? {
    breed: null,
    palette: null,
    textures: [],
    excludedStems: new Set(),
    texturedIrises: false,
    enableTransparency: false,
  };
  const textureList = state.textures ?? [];
  const excluded = state.excludedStems ?? new Set();
  const hasItemPal = Boolean(
    entry?.sessionInfo?.supportsItemPalette &&
    (entry.itemPalette?.palette || (entry.sessionInfo.supportsAddballzPalette && entry.itemPalette?.addballz && entry.itemPalette.addballz !== ":same")),
  );
  const hasAny = Boolean(
    hasItemPal ||
    (caps.breed && state.breed) ||
    (caps.palette && !entry?.sessionInfo?.supportsItemPalette && (state.palette || entry?.coatPalette)) ||
    (caps.textures && (textureList.length || excluded.size)) ||
    (caps.irises && state.texturedIrises) ||
    (caps.transparency && state.enableTransparency),
  );
  resetHex.disabled = !entry || !hasAny;
}

function syncHexControls(entry) {
  const showFileHex = !entry || (entry.sessionInfo ? entry.sessionInfo.supportsHex !== false : entry.expectedSupportsHex !== false);
  const showItemPalette = Boolean(entry?.sessionInfo?.supportsItemPalette);
  const showHex = showFileHex || showItemPalette;
  hex.hidden = !showHex;
  const caps = entryHexCapabilities(entry);
  if (hexBreedRow) hexBreedRow.hidden = !caps.breed;
  if (hexPaletteRow) hexPaletteRow.hidden = !caps.palette || showItemPalette;
  const showPaletteSelect = Boolean(
    caps.palette && !showItemPalette && (!entry || !entry.sessionInfo || entry.sessionInfo.kind !== "toy"),
  );
  if (hexPaletteSelectRow) {
    hexPaletteSelectRow.hidden = !showPaletteSelect;
    if (showPaletteSelect) {
      ensureLocalStorePalettes();
      populateItemPaletteSelect(hexPaletteSelect, entry?.coatPalette ?? "", false);
      hexPaletteSelect.disabled = !entry || Boolean(entry.loading);
    }
  }
  if (hexTexturesRow) hexTexturesRow.hidden = !caps.textures;
  if (hexTexturesHelp) {
    hexTexturesHelp.hidden = !caps.textures;
    if (caps.textures) {
      const activeGame = inferredEntryGame(entry);
      if (activeGame === "oddballz") {
        hexTexturesHelp.textContent =
          "Drop .bmp files here or choose Textures… matching [Texture List] (from the download or your Oddballz art\\textures folder; textures in Oddballz File Manager → Textures load automatically).";
      } else if (activeGame === "babyz") {
        hexTexturesHelp.textContent =
          "Drop .bmp files here or choose Textures… matching [Texture List] (from the download or your Babyz Resource\\Textures folder; textures in Babyz File Manager → Textures load automatically).";
      } else {
        hexTexturesHelp.textContent =
          "Drop .bmp files here or choose Textures… matching [Texture List] (from the download or your Petz Resource\\Textures folder; textures in Petz File Manager → Textures load automatically).";
      }
    }
  }
  if (hexIrisesRow) hexIrisesRow.hidden = !caps.irises;
  if (hexTransparentRow) hexTransparentRow.hidden = !caps.transparency;

  const state = entry?.hex ?? {
    breed: null,
    palette: null,
    textures: [],
    excludedStems: new Set(),
    texturedIrises: false,
    enableTransparency: false,
  };
  updateHexScopeText(entry);
  const textureList = state.textures ?? [];
  const filesByInput = [
    state.breed ? [state.breed] : [],
    state.palette ? [state.palette] : [],
    textureList,
  ];
  hexRows.forEach((row, index) => {
    const list = filesByInput[index];
    row.remove.hidden = !list.length;
    if (!list.length) {
      row.label.textContent = row.hint;
    } else if (index === 2 && list.length > 1) {
      row.label.textContent = `${list.length} BMP files`;
    } else {
      row.label.textContent = list.map(file => file.name).join(", ");
    }
  });

  textureChipsEl.hidden = !entry || !caps.textures || !textureList.length;
  if (entry && caps.textures && textureList.length) {
    textureChipsEl.replaceChildren(...textureList.map(file => {
      const chip = document.createElement("span");
      chip.className = "texture-chip";
      chip.dataset.textureName = file.name;
      const nameEl = document.createElement("span");
      nameEl.textContent = file.name;
      nameEl.title = file.name;
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.textContent = "×";
      removeBtn.setAttribute("aria-label", `Remove texture ${file.name}`);
      removeBtn.onclick = () => {
        const key = textureStemKey(file.name);
        const removed = entry.hex.textures.filter(item => textureStemKey(item.name) === key);
        entry.hex.textures = entry.hex.textures.filter(item => textureStemKey(item.name) !== key);
        releaseRemovedPetTextures(entry, removed);
        syncHexControls(entry);
        rebuildPet(entry);
      };
      chip.append(nameEl, removeBtn);
      return chip;
    }));
  } else {
    textureChipsEl.replaceChildren();
  }

  const ownStems = new Set(textureList.map(file => textureStemKey(file.name)));
  const excluded = state.excludedStems ?? new Set();
  const sharedAvailable = caps.textures
    ? sessionTextures.filter(item => !ownStems.has(item.stem) && !excluded.has(item.stem))
    : [];
  if (sharedAvailable.length) {
    sessionTexturesNoteEl.hidden = false;
    const text = document.createElement("span");
    text.textContent = `${sharedAvailable.length} shared ${sharedAvailable.length === 1 ? "texture" : "textures"} ready across tabs`;
    sessionTexturesNoteEl.replaceChildren(text);
    const hasUnboundUploads = sessionTextures.some(
      item => item.source === "upload" && !isTextureStemUsedByOtherPet(item.stem, null),
    );
    if (hasUnboundUploads) {
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "link-button";
      clearBtn.textContent = "Clear shared";
      clearBtn.onclick = () => {
        for (const row of sessionTextures) {
          if (row.source === "upload" && !isTextureStemUsedByOtherPet(row.stem, null)) {
            worker?.postMessage({ type: "removeCustomTexture", id: ++requestSeq, stem: row.stem, source: "upload" });
          }
        }
      };
      sessionTexturesNoteEl.append(clearBtn);
    }
  } else {
    sessionTexturesNoteEl.hidden = true;
    sessionTexturesNoteEl.replaceChildren();
  }

  if (hexTextureNamesEl) {
    const details = entry ? entryTextureDetails(entry) : [];
    if (caps.textures && details.length) {
      const missing = details.filter(d => d.status === "missing");
      const loaded = details.filter(d => d.status !== "missing");
      const frag = document.createDocumentFragment();

      if (missing.length) {
        const group = document.createElement("div");
        group.className = "hex-tex-group is-missing";
        const heading = document.createElement("div");
        heading.className = "hex-tex-heading";
        heading.textContent = `Missing (${missing.length}) — add matching .bmp ${missing.length === 1 ? "file" : "files"}:`;
        const list = document.createElement("ul");
        list.className = "hex-tex-missing-list";
        for (const item of missing) {
          const li = document.createElement("li");
          li.className = "hex-tex-missing-item";
          const fileEl = document.createElement("span");
          fileEl.className = "hex-tex-file";
          fileEl.textContent = item.fileName || `${item.stem}.bmp`;
          li.append(fileEl);
          const nonDefaultSources = (item.sources ?? []).filter(
            s => s && s !== "coat" && s !== "appearance" && s !== "toy",
          );
          for (const src of nonDefaultSources) {
            const srcBadge = document.createElement("span");
            srcBadge.className = "hex-tex-source";
            srcBadge.textContent = src;
            li.append(srcBadge);
          }
          if (item.hintPath) {
            const pathEl = document.createElement("span");
            pathEl.className = "hex-tex-path";
            pathEl.textContent = item.hintPath;
            pathEl.title = `[Texture List] path: ${item.hintPath}`;
            li.append(pathEl);
          }
          list.append(li);
        }
        group.append(heading, list);
        frag.append(group);
      }

      if (loaded.length) {
        const group = document.createElement("div");
        group.className = "hex-tex-group";
        const heading = document.createElement("div");
        heading.className = "hex-tex-heading";
        heading.textContent = `Loaded on this item (${loaded.length}):`;
        const list = document.createElement("div");
        list.className = "hex-tex-loaded-list";
        const limit = 16;
        for (const item of loaded.slice(0, limit)) {
          const pill = document.createElement("span");
          const isCustom = item.status === "uploaded" || item.status === "localFiles";
          pill.className = "hex-tex-loaded-pill" + (isCustom ? " is-custom" : "");
          const originLabel = item.status === "uploaded"
            ? "uploaded"
            : item.status === "localFiles"
              ? "File Manager"
              : "bundled";
          pill.textContent = isCustom
            ? `${item.fileName || `${item.stem}.bmp`} · ${originLabel}`
            : (item.fileName || item.stem);
          const tipParts = [`${item.fileName || `${item.stem}.bmp`} (${originLabel})`];
          if (item.sources?.length) tipParts.push(item.sources.join(", "));
          if (item.hintPath) tipParts.push(item.hintPath);
          pill.title = tipParts.join(" — ");
          list.append(pill);
        }
        if (loaded.length > limit) {
          const more = document.createElement("span");
          more.className = "hex-tex-loaded-pill";
          more.textContent = `+${loaded.length - limit} more`;
          more.title = loaded.slice(limit).map(d => d.fileName || d.stem).join(", ");
          list.append(more);
        }
        group.append(heading, list);
        frag.append(group);
      }

      hexTextureNamesEl.replaceChildren(frag);
      hexTextureNamesEl.title = details.map(d => d.fileName || d.stem).join(", ");
      hexTextureNamesEl.hidden = false;
    } else {
      hexTextureNamesEl.hidden = true;
      hexTextureNamesEl.replaceChildren();
      hexTextureNamesEl.removeAttribute("title");
    }
  }

  irisesCheck.checked = Boolean(state.texturedIrises);
  transparentCheck.checked = Boolean(state.enableTransparency);
  syncHexResetState(entry);
}

function ensureCatalogLoaded(game) {
  if (!game || catalogCache.has(game) || catalogLoadingGames.has(game)) return;
  catalogLoadingGames.add(game);
  catalogErrors.delete(game);
  renderedCatalogSelectKey = "";
  syncCatalogControls();
  ensureWorker().postMessage({ type: "loadCatalog", id: ++requestSeq, game });
}

function syncCatalogItemModifiers() {
  const game = catalogGameSelect.value || "petz";
  const kind = catalogKindSelect.value || "character";
  const selected = selectedCatalogItem();
  const showLittleOne = game === "oddballz" && kind === "character" && Boolean(selected?.hasLittleOne);
  catalogLittleOneRow.hidden = !showLittleOne;
  if (!showLittleOne) catalogLittleOneInput.checked = false;
  const showSeed = kind === "character" && (game === "petz" || game === "babyz");
  catalogSeedRow.hidden = !showSeed;
  syncCatalogAddButton();
}

function syncCatalogControls() {
  const game = catalogGameSelect.value || "petz";
  const kind = catalogKindSelect.value || "character";
  if (catalogLoadingGames.has(game)) {
    currentCatalogItemsByValue.clear();
    renderedCatalogSelectKey = "";
    catalogItemSelect.replaceChildren(new Option("Loading…", ""));
    catalogItemSelect.disabled = true;
    syncCatalogItemModifiers();
    seedWarningActive = false;
    setCatalogStatus(`Loading ${GAME_LABELS[game] ?? game} catalog…`, false);
    return;
  }
  if (catalogErrors.has(game)) {
    currentCatalogItemsByValue.clear();
    renderedCatalogSelectKey = "";
    catalogItemSelect.replaceChildren(new Option("Unavailable", ""));
    catalogItemSelect.disabled = true;
    syncCatalogItemModifiers();
    seedWarningActive = false;
    setCatalogStatus(catalogErrors.get(game), true);
    return;
  }
  const catalog = catalogCache.get(game);
  if (!catalog) {
    currentCatalogItemsByValue.clear();
    renderedCatalogSelectKey = "";
    catalogItemSelect.replaceChildren(new Option("Open panel to load…", ""));
    catalogItemSelect.disabled = true;
    syncCatalogItemModifiers();
    if (!seedWarningActive) setCatalogStatus("");
    return;
  }

  const list = kind === "toy"
    ? (catalog.toys ?? [])
    : game === "oddballz"
      ? (catalog.creatures ?? [])
      : game === "babyz"
        ? (catalog.babies ?? [])
        : (catalog.breeds ?? []);
  const selectKey = `${game}:${kind}`;
  const previousValue = renderedCatalogSelectKey === selectKey ? catalogItemSelect.value : "";
  currentCatalogItemsByValue.clear();
  if (!list.length) {
    catalogItemSelect.replaceChildren(new Option("None available", ""));
    catalogItemSelect.disabled = true;
  } else {
    const options = list.map(item => {
      const value = String(item.id ?? item.code);
      currentCatalogItemsByValue.set(value, item);
      return new Option(item.label, value);
    });
    catalogItemSelect.replaceChildren(...options);
    catalogItemSelect.disabled = false;
    if (previousValue && currentCatalogItemsByValue.has(previousValue)) {
      catalogItemSelect.value = previousValue;
    } else {
      catalogItemSelect.selectedIndex = 0;
    }
  }
  renderedCatalogSelectKey = selectKey;
  if (!seedWarningActive) setCatalogStatus("");
  syncCatalogItemModifiers();
}

const DEFAULT_BODY_STATE = Object.freeze({
  age: 100,
  fatness: 50,
  bodyScale: 100,
  ballScale: 100,
  headSize: 100,
  earLength: 100,
  pawSize: 100,
  bodyLength: 0,
  faceLength: 0,
  legLength: 0,
  zScale: 0,
  fuzzDelta: 0,
});

const BODY_SLIDER_BINDINGS = [
  [bodyAgeInput, bodyAgeValue, "age", v => String(v)],
  [bodyFatnessInput, bodyFatnessValue, "fatness", v => String(v)],
  [bodyScaleInput, bodyScaleValue, "bodyScale", v => `${v}%`],
  [ballScaleInput, ballScaleValue, "ballScale", v => `${v}%`],
  [bodyHeadInput, bodyHeadValue, "headSize", v => `${v}%`],
  [bodyEarsInput, bodyEarsValue, "earLength", v => `${v}%`],
  [bodyPawsInput, bodyPawsValue, "pawSize", v => `${v}%`],
  [bodyLengthInput, bodyLengthValue, "bodyLength", v => (v > 0 ? `+${v}` : String(v))],
  [bodyFaceInput, bodyFaceValue, "faceLength", v => (v > 0 ? `+${v}` : String(v))],
  [bodyLegsInput, bodyLegsValue, "legLength", v => (v > 0 ? `+${v}` : String(v))],
  [bodyZScaleInput, bodyZScaleValue, "zScale", v => (v > 0 ? `+${v}` : String(v))],
  [bodyFuzzInput, bodyFuzzValue, "fuzzDelta", v => (v > 0 ? `+${v}` : String(v))],
];

function entryBodyDefaults(entry) {
  return { ...DEFAULT_BODY_STATE, ...(entry?.sessionInfo?.bodyDefaults ?? {}) };
}

function isBodyAtDefaults(entry) {
  if (!entry?.sessionInfo?.supportsBody) return true;
  const defaults = entryBodyDefaults(entry);
  const current = entry.body ?? defaults;
  return Object.keys(DEFAULT_BODY_STATE).every(key => (current[key] ?? defaults[key]) === defaults[key]);
}

function setRowVisible(elements, visible) {
  for (const el of elements) el.hidden = !visible;
}

function syncBodyControls(entry) {
  const supportsBody = Boolean(entry?.sessionInfo?.supportsBody);
  bodyLookFieldset.hidden = Boolean(entry?.sessionInfo && !supportsBody);
  bodyLookFieldset.disabled = !supportsBody;
  const features = entry?.sessionInfo?.bodyFeatures ?? null;
  const game = entry?.sessionInfo?.game ?? "petz";
  setRowVisible([bodyAgeLabel, bodyAgeInput, bodyAgeValue], !features || features.age !== false);
  setRowVisible([bodyEarsLabel, bodyEarsInput, bodyEarsValue], !features || features.earLength !== false);
  setRowVisible([bodyLengthLabel, bodyLengthInput, bodyLengthValue], !features || features.bodyLength !== false);
  setRowVisible([bodyFaceLabel, bodyFaceInput, bodyFaceValue], !features || features.faceLength !== false);
  setRowVisible([bodyLegsLabel, bodyLegsInput, bodyLegsValue], !features || features.legLength !== false);
  setRowVisible([bodyZScaleLabel, bodyZScaleInput, bodyZScaleValue], Boolean(features?.zScale));
  bodyPawsLabel.textContent = game === "babyz" ? "Feet" : "Paws";

  const defaults = entryBodyDefaults(entry);
  const body = entry?.body ?? defaults;
  for (const [input, output, key, fmt] of BODY_SLIDER_BINDINGS) {
    const val = body[key] ?? defaults[key];
    input.value = String(val);
    output.textContent = fmt(val);
  }
  resetBodyButton.disabled = !supportsBody || isBodyAtDefaults(entry);
}

function syncControlsFromActivePet() {
  const entry = activePet();
  if (entry) syncEntryActiveStepBinding(entry);
  const noun = entryItemNoun(entry);
  const capNoun = noun.charAt(0).toUpperCase() + noun.slice(1);
  if (petScaleLabel) petScaleLabel.textContent = `${capNoun} size`;
  if (centerPetButton) centerPetButton.textContent = `Center ${noun}`;
  if (chainTimelineTitle) chainTimelineTitle.textContent = `${capNoun} timeline`;
  syncHexControls(entry);
  syncClothesUi();
  syncItemPaletteControls(entry);
  syncBodyControls(entry);
  syncBodyPaintControls(entry);
  if (!entry || !entry.sessionInfo) {
    animationFieldset.disabled = true;
    camera3d.hidden = false;
    setRowVisible([headRotationTitle, headRotationGrid, expressionRow, gazeRow, fineEyelidsDetails, blinkRow], true);
    setCamera3dInputsDisabled(false);
    resetAngles.disabled = true;
    standingOnly.disabled = false;
    inPlace.disabled = false;
    document.querySelector('input[name="clipMode"][value="preset"]').disabled = false;
    document.querySelector('input[name="clipMode"][value="paired"]').disabled = true;
    if (pairedModeLabel) pairedModeLabel.hidden = false;
    pairedPicker.hidden = true;
    syncChainControls(null);
    syncCutFramesUi(null);
    syncConnectedToyControls(null);
    syncPlacementControls();
    return;
  }
  const is3d = entry.sessionInfo.is3d !== false;
  const hasHeadAndEyes = entry.sessionInfo.kind !== "toy";
  animationFieldset.disabled = false;
  camera3d.hidden = !is3d;
  setRowVisible([headRotationTitle, headRotationGrid, expressionRow, gazeRow, fineEyelidsDetails, blinkRow], is3d && hasHeadAndEyes);
  setCamera3dInputsDisabled(!is3d);
  standingOnly.disabled = !is3d;
  inPlace.disabled = !is3d;

  const hasPresets = (entry.sessionInfo.presets?.length ?? 0) > 0;
  const canPair = isPetzPairEligible(entry);
  if (entry.anim.clipMode === "paired" && !canPair) {
    entry.anim.clipMode = hasPresets ? "preset" : "all";
  }
  if (entry.anim.clipMode === "preset" && !hasPresets) {
    entry.anim.clipMode = "all";
  }
  const mode = entry.anim.clipMode;
  document.querySelector('input[name="clipMode"][value="preset"]').disabled = !hasPresets;
  const pairedRadio = document.querySelector('input[name="clipMode"][value="paired"]');
  pairedRadio.disabled = !canPair;
  pairedRadio.title = canPair ? "" : "Linked animations are available for Petz dogs and cats.";
  if (pairedModeLabel) pairedModeLabel.hidden = !canPair;
  document.querySelector(`input[name="clipMode"][value="${mode}"]`).checked = true;
  presetPicker.hidden = mode !== "preset";
  pairedPicker.hidden = mode !== "paired";
  allClipsPicker.hidden = mode !== "all";
  populatePresets(entry);
  clipSearch.value = entry.anim.clipSearch;
  standingOnly.checked = is3d && entry.anim.standingOnly;
  populateClipList(entry, entry.anim.clip);
  syncClipTrimControls(entry);
  syncPairedPickerUi(entry);
  syncChainControls(entry);
  syncCutFramesUi(entry);
  syncConnectedToyControls(entry);
  inPlace.checked = is3d && entry.anim.inPlace;

  viewSelect.value = hasCustomAngles(entry) ? "custom" : entry.anim.view;
  motionSelect.value = entry.anim.motion;
  syncAngleInputsFromEntry(entry);
  resetAngles.disabled = !is3d || !hasCustomAngles(entry);
  expressionSelect.value = entry.anim.expression;
  blinkCheck.checked = entry.anim.blink;
  syncExpressionControls(is3d);
  syncPlacementControls();
}

function selectActivePet(id) {
  if (activePetId === id) return;
  activePetId = id;
  renderPetList();
  syncControlsFromActivePet();
  syncPlaybackUi();
  if (sceneMetrics) drawSceneFrame(frameIndex);
}

function clipRowFor(entry, clipId) {
  return (entry?.sessionInfo?.clips ?? []).find(row => row.clip === clipId) ?? null;
}

function normalizedClipTrim(entry, clipId, anim = entry?.anim) {
  const row = clipRowFor(entry, clipId);
  const total = Math.max(1, row?.frames ?? 1);
  const rawStart = Number.isInteger(anim?.trimStart) ? anim.trimStart : 1;
  const start1 = Math.max(1, Math.min(total, rawStart));
  const rawEnd = Number.isInteger(anim?.trimEnd) ? anim.trimEnd : total;
  const end1 = Math.max(start1, Math.min(total, rawEnd));
  return { total, start1, end1 };
}

function syncClipTrimControls(entry) {
  if (!entry?.sessionInfo) {
    clipStartInput.min = clipEndInput.min = "1";
    clipStartInput.max = clipEndInput.max = "1";
    clipStartInput.value = clipEndInput.value = "1";
    clipStartInput.disabled = clipEndInput.disabled = true;
    resetClipTrimBtn.hidden = true;
    return;
  }
  const clipId = Number.isInteger(Number(entry.anim.clip))
    ? Number(entry.anim.clip)
    : (entry.sessionInfo.clips?.[0]?.clip ?? 0);
  const { total, start1, end1 } = normalizedClipTrim(entry, clipId);
  clipStartInput.min = "1";
  clipStartInput.max = String(total);
  clipEndInput.min = "1";
  clipEndInput.max = String(total);
  clipStartInput.value = String(start1);
  clipEndInput.value = String(end1);
  const singleFrame = total <= 1;
  clipStartInput.disabled = singleFrame;
  clipEndInput.disabled = singleFrame;
  resetClipTrimBtn.hidden = singleFrame || (start1 === 1 && end1 === total);
}

function activeClipConfig(entry, anim = entry?.anim) {
  if (!entry?.sessionInfo || !anim) return null;
  const presets = entry.sessionInfo.presets ?? [];
  if (anim.clipMode === "preset" && presets.length) {
    const preset = presets.find(item => item.id === anim.presetId) ?? presets[0];
    return {
      presetId: preset.id,
      clip: preset.clip,
      label: preset.id,
      start: preset.start ?? 0,
      end: preset.end,
    };
  }
  const rawClip = Number(anim.clip);
  const resolvedClip = Number.isInteger(rawClip)
    ? rawClip
    : entry.sessionInfo.clips?.[0]?.clip;
  if (!Number.isInteger(resolvedClip)) return null;
  const { total, start1, end1 } = normalizedClipTrim(entry, resolvedClip, anim);
  return {
    clip: resolvedClip,
    label: "clip-" + resolvedClip,
    start: start1 - 1,
    end: end1 < total ? end1 : undefined,
  };
}

function renderOptionsFor(entry, anim = entry?.anim) {
  const clipCfg = activeClipConfig(entry, anim);
  if (!clipCfg) return null;
  const is3d = entry.sessionInfo?.is3d !== false;
  const supportsBody = Boolean(entry.sessionInfo?.supportsBody);
  const supportsPaint = Boolean(entry.sessionInfo?.supportsPaint);
  const supportsItemPalette = Boolean(entry.sessionInfo?.supportsItemPalette);
  const paintMode = entry.sessionInfo?.paintConfig?.mode;
  let bodyPaint = null;
  if (supportsPaint && entry.bodyPaint) {
    if (paintMode === "oddballz") {
      if (Object.keys(entry.bodyPaint.areas ?? {}).length > 0 || entry.bodyPaint.shift) {
        bodyPaint = {
          areas: { ...(entry.bodyPaint.areas ?? {}) },
          shift: Boolean(entry.bodyPaint.shift),
        };
      }
    } else if (Object.keys(entry.bodyPaint.groups ?? {}).length > 0) {
      bodyPaint = { groups: { ...(entry.bodyPaint.groups ?? {}) } };
    }
  }
  const hasClothPalettes = entry.clothes?.length > 0 &&
    entry.clothPalettes &&
    Object.keys(entry.clothPalettes).length > 0;
  const hasItemPalette = supportsItemPalette &&
    entry.itemPalette &&
    (entry.itemPalette.palette || (entry.itemPalette.addballz !== undefined && entry.itemPalette.addballz !== ":same"));

  let gaze = null;
  if (is3d && anim.gazeMode !== "default") {
    const gm = Number(anim.gazeMode);
    if (gm === 1) {
      gaze = { mode: 1, x: Math.round(anim.gazeX || 0), y: Math.round(anim.gazeY || 0) };
    } else if (gm === 0 || gm === 2) {
      gaze = { mode: gm };
    }
  }
  const customEyelids = is3d && anim.expression === "custom" && anim.eyelids
    ? { ...anim.eyelids }
    : null;
  const customHead = is3d && anim.customHead
    ? [
      clampTurn256(anim.headYawTurn),
      clampTurn256(anim.headPitchTurn),
      clampTurn256(anim.headRollTurn),
    ]
    : null;
  const entryGame = entry.sessionInfo?.game ?? "petz";
  const connectedToy = entry.sessionInfo?.kind !== "toy" && anim.connectedToy
    ? normalizeConnectedToySpec(anim.connectedToy, entryGame)
    : null;

  return {
    ...(clipCfg.presetId ? { presetId: clipCfg.presetId } : {}),
    clip: clipCfg.clip,
    start: clipCfg.start,
    end: clipCfg.end,
    view: is3d ? anim.view : "front",
    yaw: is3d && anim.customAngles ? clampTurn256(anim.yawTurn) : null,
    pitch: is3d && anim.customAngles ? clampTurn256(anim.pitchTurn) : null,
    roll: is3d && anim.customAngles ? clampTurn256(anim.rollTurn) : null,
    tilt: is3d && anim.customTilt ? clampTurn256(anim.tiltTurn) : null,
    ...(customHead ? { headRotation: customHead } : {}),
    ...(gaze ? { gaze } : {}),
    ...(customEyelids ? { eyelids: customEyelids } : {}),
    motion: is3d ? anim.motion : "still",
    expression: is3d ? (customEyelids ? "normal" : anim.expression) : "normal",
    blink: is3d ? anim.blink : false,
    inPlace: is3d ? anim.inPlace : false,
    clothes: [...(entry.clothes ?? [])],
    ...(hasClothPalettes ? { clothPalettes: structuredClone(entry.clothPalettes) } : {}),
    ...(supportsBody && entry.body ? { body: { ...entry.body } } : {}),
    ...(bodyPaint ? { bodyPaint } : {}),
    ...(supportsCharacterPalette(entry) && entry.coatPalette ? { coatPalette: entry.coatPalette } : {}),
    ...(hasItemPalette ? { itemPalette: { ...entry.itemPalette } } : {}),
    ...(connectedToy ? { connectedToy } : {}),
  };
}

// Coalesce render requests so the single worker never builds a backlog of stale poses,
// rendering only dirty/unrendered steps in a pet's GIF chain.
function pumpRenderQueue() {
  if (workerRenderBusy) return;
  const current = activePet();
  const next = (current?.renderDirty && current.sessionInfo ? current : null) ??
    pets.find(entry => entry.renderDirty && entry.sessionInfo);
  if (!next) return;
  next.renderDirty = false;
  syncEntryActiveStepBinding(next);

  const dirtySteps = [];
  const pendingKeys = new Map();
  for (const step of next.chain) {
    const opts = renderOptionsFor(next, step.anim);
    if (!opts) continue;
    const key = JSON.stringify(opts);
    if (step.renderKey !== key || !step.fullRender) {
      dirtySteps.push({ stepId: step.id, options: opts });
      pendingKeys.set(step.id, key);
    }
  }

  if (!dirtySteps.length && !next.needsStepCachePrune) {
    next.loading = false;
    next.renderPending = false;
    rebuildEntryChainTimeline(next);
    if (!next.placement.placed && next.render) placePetInitially(next);
    renderPetList();
    if (next.id === activePetId) {
      syncChainControls(next);
      syncCutFramesUi(next);
      syncPlacementControls();
    }
    refreshScene();
    pumpRenderQueue();
    return;
  }

  next.needsStepCachePrune = false;
  const id = ++requestSeq;
  workerRenderBusy = true;
  inFlightRenderId = id;
  next.renderId = id;
  next.pendingStepKeys = pendingKeys;
  next.loading = true;
  next.statusText = dirtySteps.length > 1
    ? `Rendering ${next.name} (${dirtySteps.length} steps)…`
    : `Rendering ${next.name}…`;
  exportStatus.textContent = "";
  exportStatus.classList.remove("error");
  renderPetList();
  updateDimensionsAndScale();
  if (!readyPets().length && !usingFixedBackdrop()) showMessage("Rendering frames…");
  ensureWorker().postMessage({
    type: "renderPet",
    id,
    petId: next.id,
    chainSteps: dirtySteps,
    keepStepIds: next.chain.map(step => step.id),
  });
}

function requestPetRender(entry, debounceMs = 0) {
  if (!entry?.sessionInfo) return;
  clearTimeout(entry.renderTimer);
  entry.renderPending = true;
  updateDimensionsAndScale();
  const enqueue = () => {
    entry.renderDirty = true;
    renderPetList();
    pumpRenderQueue();
  };
  if (debounceMs > 0) entry.renderTimer = setTimeout(enqueue, debounceMs);
  else enqueue();
}

function chooseBackdropSlotX(backdropWidth, others) {
  if (!others.length) return Math.round(backdropWidth * 0.5);
  let bestX = Math.round(backdropWidth * (2 / 3));
  let bestDist = -1;
  for (const frac of BACKDROP_SLOTS) {
    const candidate = Math.round(backdropWidth * frac);
    let minDist = Infinity;
    for (const other of others) {
      const dist = Math.abs(candidate - other.placement.x);
      if (dist < minDist) minDist = dist;
    }
    if (minDist > bestDist) {
      bestDist = minDist;
      bestX = candidate;
    }
  }
  if (bestDist === 0) {
    const step = ((others.length * 37) % 80 + 10) / 100;
    return Math.round(backdropWidth * step);
  }
  return bestX;
}

function setUniformPetScale(placement, scale) {
  const s = clampPetScale(scale);
  placement.scale = s;
  placement.scaleX = s;
  placement.scaleY = s;
}

function placePetInitially(entry) {
  if (!entry.render) return;
  const backdrop = activeBackdrop();
  const others = readyPets().filter(item => item.id !== entry.id && item.placement.placed);
  if (backdrop) {
    const scale = backgroundSelect.value === "playscene"
      ? 1
      : suggestPetScale(entry.render.height, backdrop.width, backdrop.height);
    setUniformPetScale(entry.placement, scale);
    entry.placement.x = chooseBackdropSlotX(backdrop.width, others);
    const baseline = Math.round(backdrop.height * 0.82);
    const scaledHeight = Math.round(entry.render.height * scale);
    entry.placement.y = scaledHeight > baseline
      ? Math.min(backdrop.height - 8, scaledHeight + 8)
      : baseline;
    entry.placement.mode = backgroundSelect.value;
    entry.placement.placed = true;
    return;
  }
  if (!others.length) {
    entry.placement.x = 0;
    entry.placement.y = 0;
    setUniformPetScale(entry.placement, 1);
    entry.placement.mode = "auto";
    entry.placement.placed = true;
    return;
  }
  let rightEdge = -Infinity;
  for (const other of others) {
    const half = ((other.render.width * (other.placement.scaleX ?? other.placement.scale)) / 2);
    rightEdge = Math.max(rightEdge, other.placement.x + half);
  }
  setUniformPetScale(entry.placement, 1);
  entry.placement.x = Math.round(rightEdge + entry.render.width / 2 + 14);
  entry.placement.y = 0;
  entry.placement.mode = "auto";
  entry.placement.placed = true;
}

function shiftEntryStepPlacements(entry, oldX, oldY) {
  if (!entry?.chain?.length) return;
  const dx = Math.round(entry.placement.x) - Math.round(oldX);
  const dy = Math.round(entry.placement.y) - Math.round(oldY);
  if (!dx && !dy) return;
  const backdrop = activeBackdrop();
  let changed = false;
  for (const step of entry.chain) {
    if (!step.stepPlacement) continue;
    let nx = Math.round(step.stepPlacement.x + dx);
    let ny = Math.round(step.stepPlacement.y + dy);
    if (backdrop) {
      const sy = step.stepPlacement.scaleY ?? step.stepPlacement.scale ?? 1;
      nx = Math.max(0, Math.min(backdrop.width, nx));
      ny = Math.max(0, Math.min(backdrop.height + Math.round(((entry.render?.height ?? 64) * sy) / 2), ny));
    }
    step.stepPlacement.x = nx;
    step.stepPlacement.y = ny;
    changed = true;
  }
  if (changed) rebuildEntryChainTimeline(entry);
}

function arrangePetsForBackground(targetMode = backgroundSelect.value) {
  const ready = readyPets();
  if (!ready.length) return;
  const backdrop = activeBackdrop();
  if (backdrop) {
    ready.forEach((entry, index) => {
      const oldX = entry.placement.x;
      const oldY = entry.placement.y;
      const scale = targetMode === "playscene"
        ? 1
        : suggestPetScale(entry.render.height, backdrop.width, backdrop.height);
      setUniformPetScale(entry.placement, scale);
      entry.placement.x = Math.round(((index + 1) / (ready.length + 1)) * backdrop.width);
      entry.placement.y = Math.round(backdrop.height * 0.82);
      entry.placement.mode = targetMode;
      entry.placement.placed = true;
      shiftEntryStepPlacements(entry, oldX, oldY);
    });
  } else {
    let cursor = 0;
    ready.forEach((entry, index) => {
      const oldX = entry.placement.x;
      const oldY = entry.placement.y;
      setUniformPetScale(entry.placement, 1);
      entry.placement.x = index === 0 ? 0 : Math.round(cursor + entry.render.width / 2 + 12);
      entry.placement.y = 0;
      entry.placement.mode = "auto";
      cursor = entry.placement.x + entry.render.width / 2;
      entry.placement.placed = true;
      shiftEntryStepPlacements(entry, oldX, oldY);
    });
  }
  for (const entry of ready) {
    if (entry.pairLink?.role === "A") {
      alignPairPositions(entry);
    }
  }
}

const batchRequestHandlers = new Map();

function ensureWorker() {
  if (worker) return worker;
  const instance = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  worker = instance;
  instance.onerror = () => {
    if (worker !== instance) return;
    instance.terminate();
    worker = null;
    for (const handler of batchRequestHandlers.values()) {
      try {
        handler({ type: "renderError", message: "Image Maker worker stopped unexpectedly." });
      } catch {}
    }
    batchRequestHandlers.clear();
    pendingPortPayloads.clear();
    pendingClothPayloads.clear();
    pendingConnectedToyPayloads.clear();
    pendingPalettePayloads.clear();
    pendingHexPalettePetById.clear();
    pendingTexturePayloads.clear();
    connectedToyInfoPending.clear();
    catalogLoadingGames.clear();
    workerRenderBusy = false;
    inFlightRenderId = 0;
    loadingWallpapers = false;
    loadingPlaysceneKey = null;
    clothesCatalogByGame.petz.loading = false;
    clothesCatalogByGame.babyz.loading = false;
    encoding = false;
    for (const entry of pets) {
      entry.loading = false;
      entry.renderDirty = false;
      entry.renderPending = false;
      entry.sessionInfo = null;
      invalidateEntryStepRenders(entry, { clearFullRender: true });
      entry.error = "Image Maker didn’t start. Try reloading the page.";
    }
    renderPetList();
    syncControlsFromActivePet();
    refreshScene();
  };
  instance.onmessage = ({ data }) => {
    if (worker !== instance) {
      data?.port?.close?.();
      return;
    }
    if (data.type === "petRequest") {
      const payload = pendingPortPayloads.get(data.id);
      pendingPortPayloads.delete(data.id);
      if (payload) data.port.postMessage(payload);
      data.port.close();
      return;
    }
    if (data.type === "clothRequest") {
      const payload = pendingClothPayloads.get(data.id);
      pendingClothPayloads.delete(data.id);
      if (payload) data.port.postMessage(payload);
      data.port.close();
      return;
    }
    if (data.type === "connectedToyRequest") {
      const payload = pendingConnectedToyPayloads.get(data.id);
      pendingConnectedToyPayloads.delete(data.id);
      if (payload) data.port.postMessage(payload);
      data.port.close();
      return;
    }
    if (data.type === "paletteRequest") {
      const payload = pendingPalettePayloads.get(data.id);
      pendingPalettePayloads.delete(data.id);
      if (payload) data.port.postMessage(payload);
      data.port.close();
      return;
    }
    if (data.type === "textureRequest") {
      const payload = pendingTexturePayloads.get(data.id);
      pendingTexturePayloads.delete(data.id);
      if (payload) data.port.postMessage(payload);
      data.port.close();
      return;
    }
    if (data.type === "petStatus") {
      if (batchRequestHandlers.has(data.id)) return;
      const entry = pets.find(item => item.id === data.petId);
      if (entry) entry.statusText = data.message;
      if (!readyPets().length && !usingFixedBackdrop()) showMessage(data.message);
      return;
    }
    if (batchRequestHandlers.has(data.id)) {
      const handler = batchRequestHandlers.get(data.id);
      batchRequestHandlers.delete(data.id);
      handler(data);
      return;
    }
    if (data.type === "petError") {
      const entry = pets.find(item => item.id === data.petId);
      if (!entry || entry.loadId !== data.id) return;
      unlinkPetPair(entry, { switchMode: "all" });
      entry.sessionInfo = null;
      entry.fullRender = null;
      entry.keptFrameIndices = null;
      entry.render = null;
      entry.loading = false;
      entry.renderDirty = false;
      entry.renderPending = false;
      entry.error = data.message;
      renderPetList();
      if (entry.id === activePetId) syncControlsFromActivePet();
      refreshScene();
      return;
    }
    if (data.type === "catalogLoaded") {
      catalogLoadingGames.delete(data.game);
      catalogErrors.delete(data.game);
      catalogCache.set(data.game, data.catalog);
      if (data.game === "petz" && Array.isArray(data.catalog?.customToys)) {
        customConnectedToys = data.catalog.customToys;
      }
      syncCatalogControls();
      syncConnectedToyControls(activePet());
      return;
    }
    if (data.type === "catalogError") {
      catalogLoadingGames.delete(data.game);
      catalogErrors.set(data.game, data.message);
      syncCatalogControls();
      syncConnectedToyControls(activePet());
      return;
    }
    if (data.type === "petReady") {
      const entry = pets.find(item => item.id === data.petId);
      if (!entry || entry.loadId !== data.id) return;
      entry.sessionInfo = data;
      entry.standingSet = null;
      entry.error = null;
      if (data.supportsClothes) {
        if (!entry.clothesInitialized) {
          if (Array.isArray(data.defaultClothes)) {
            entry.clothes = [...data.defaultClothes];
          } else if (data.equippedClothes) {
            entry.clothes = [data.equippedClothes];
          }
          entry.clothesInitialized = true;
        }
        entry.clothesSlug = entry.clothes[0] ?? "";
        if (entry.clothes.length) ensureClothesCatalog(data.game ?? "babyz");
      }
      if (data.supportsBody && !entry.bodyInitialized) {
        entry.body = { ...DEFAULT_BODY_STATE, ...(data.bodyDefaults ?? {}) };
        entry.bodyInitialized = true;
      }
      if (data.name?.trim()) entry.name = data.name.trim();
      if (!entry.animInitialized && !entry.anim.presetId) {
        const first = data.presets?.[0];
        if (first) {
          entry.anim.presetId = first.id;
          entry.anim.clip = first.clip;
          entry.anim.inPlace = Boolean(first.inPlace);
        } else if (data.clips?.[0]) {
          entry.anim.clipMode = "all";
          entry.anim.clip = data.clips[0].clip;
        }
        applyViewPresetAngles(entry);
        entry.animInitialized = true;
      }
      let linkedDuringLoad = false;
      if (entry.pairLink) {
        const existingPartner = linkedPartnerOf(entry);
        const resolved = existingPartner && isPetzPairEligible(entry) && isPetzPairEligible(existingPartner)
          ? resolvePairedInteractionRoles(
            entry.pairLink.interactionId,
            entry.sessionInfo.species,
            existingPartner.sessionInfo.species,
            entry.pairLink.role,
          )
          : null;
        if (resolved) {
          const minRenderId = requestSeq;
          entry.pairLink.role = resolved.firstRole;
          entry.pairLink.alignPending = true;
          entry.pairLink.syncPending = true;
          entry.pairLink.minRenderId = minRenderId;
          entry.pairLink.renderReady = false;
          existingPartner.pairLink.role = resolved.secondRole;
          existingPartner.pairLink.alignPending = true;
          existingPartner.pairLink.syncPending = true;
          existingPartner.pairLink.minRenderId = minRenderId;
          existingPartner.pairLink.renderReady = false;
          configureEntryStepsForPairRole(entry, resolved.firstSteps, {
            pairedActionId: resolved.interaction.id,
            pairedRole: resolved.firstRole,
          });
          configureEntryStepsForPairRole(existingPartner, resolved.secondSteps, {
            pairedActionId: resolved.interaction.id,
            pairedRole: resolved.secondRole,
          });
          requestPetRender(existingPartner, 0);
        } else {
          unlinkPetPair(entry, { switchMode: "all" });
        }
      }
      const waitingInitiator = pets.find(
        other => other.id !== entry.id && other.pendingAutoLinkPartner && isPetzPairEligible(other) && isPetzPairEligible(entry),
      );
      if (waitingInitiator) {
        waitingInitiator.pendingAutoLinkPartner = false;
        const avail = pairedInteractionsForSpecies(waitingInitiator.sessionInfo.species, entry.sessionInfo.species);
        if (avail.length) {
          const wantedId = avail.some(a => a.id === waitingInitiator.anim.pairedActionId)
            ? waitingInitiator.anim.pairedActionId
            : avail[0].id;
          linkedDuringLoad = applyPairInteraction(waitingInitiator, entry, wantedId, {
            preferredFirstRole: waitingInitiator.anim.pairedRole ?? "A",
            spacingOffset: 0,
            alignPositions: true,
          });
          activePetId = waitingInitiator.id;
        }
      }
      renderPetList();
      if (entry.id === activePetId || waitingInitiator) syncControlsFromActivePet();
      else if (activePet()?.anim.clipMode === "paired") syncPairedPickerUi(activePet());
      if (!linkedDuringLoad) requestPetRender(entry, 0);
      return;
    }
    if (data.type === "standingLoops") {
      const entry = pets.find(item => item.id === data.petId);
      if (!entry) return;
      entry.standingSet = new Set(data.clips);
      if (entry.id === activePetId) {
        populateClipList(entry, entry.anim.clip);
        if (entry.anim.clipMode === "all") requestPetRender(entry, 0);
      }
      return;
    }
    if (data.type === "petRenderSkipped") {
      if (data.id === inFlightRenderId) {
        workerRenderBusy = false;
        inFlightRenderId = 0;
        pumpRenderQueue();
      }
      return;
    }
    if (data.type === "petChainRendered") {
      if (data.id === inFlightRenderId) {
        workerRenderBusy = false;
        inFlightRenderId = 0;
      }
      const entry = pets.find(item => item.id === data.petId);
      if (entry && entry.renderId === data.id) {
        entry.loading = entry.renderDirty;
        entry.renderPending = entry.renderDirty;
        entry.error = null;
        entry.lastTextureNames = data.textureNames ?? [];
        entry.lastMissingTextures = data.missingTextures ?? [];
        entry.lastTextureDetails = data.textureDetails ?? [];
        const pendingKeys = entry.pendingStepKeys ?? new Map();
        entry.pendingStepKeys = null;
        for (const res of data.stepResults ?? []) {
          const step = entry.chain.find(item => item.id === res.stepId);
          if (!step) continue;
          step.fullRender = {
            ...res,
            textureNames: entry.lastTextureNames,
            missingTextures: entry.lastMissingTextures,
            textureDetails: entry.lastTextureDetails,
          };
          if (pendingKeys.has(step.id)) {
            step.renderKey = pendingKeys.get(step.id);
          }
          const nextCutKey = computeCutSourceKey(entry, res.shots.length, step.anim);
          if (step.anim.preserveCutFramesOnce) {
            step.anim.preserveCutFramesOnce = false;
            step.anim.cutSourceKey = nextCutKey;
          } else if (step.anim.cutSourceKey && step.anim.cutSourceKey !== nextCutKey) {
            step.anim.cutFrames = [];
            step.anim.cutHistory = [];
            step.anim.lastClickedCutFrame = null;
          }
          step.anim.cutSourceKey = nextCutKey;
        }
        syncEntryActiveStepBinding(entry);
        rebuildEntryChainTimeline(entry);
        if (!entry.placement.placed && entry.render) placePetInitially(entry);
        handleLinkedPairRendered(entry, data.id);
        renderPetList();
        const active = activePet();
        if (entry.id === activePetId) {
          syncHexControls(entry);
          syncClothesUi();
          syncChainControls(entry);
          syncCutFramesUi(entry);
          syncPairedPickerUi(entry);
          syncPlacementControls();
        } else if (active && linkedPartnerOf(entry)?.id === active.id) {
          syncChainControls(active);
          syncCutFramesUi(active);
          syncPairedPickerUi(active);
          syncPlacementControls();
        }
        if (readyPets().length === 1 && !entry.anim.paused && entry.chain.length === 1) frameIndex = 0;
        refreshScene();
      }
      pumpRenderQueue();
      return;
    }
    if (data.type === "petRendered") {
      if (data.id === inFlightRenderId) {
        workerRenderBusy = false;
        inFlightRenderId = 0;
      }
      const entry = pets.find(item => item.id === data.petId);
      if (entry && entry.renderId === data.id) {
        entry.loading = entry.renderDirty;
        entry.renderPending = entry.renderDirty;
        entry.error = null;
        entry.lastTextureNames = data.textureNames ?? [];
        entry.lastMissingTextures = data.missingTextures ?? [];
        entry.lastTextureDetails = data.textureDetails ?? [];
        const activeStep = activeChainStep(entry);
        if (activeStep) activeStep.fullRender = data;
        entry.fullRender = data;
        const nextCutKey = computeCutSourceKey(entry, data.shots.length);
        if (entry.anim.preserveCutFramesOnce) {
          entry.anim.preserveCutFramesOnce = false;
          entry.anim.cutSourceKey = nextCutKey;
        } else if (entry.anim.cutSourceKey && entry.anim.cutSourceKey !== nextCutKey) {
          entry.anim.cutFrames = [];
          entry.anim.cutHistory = [];
          entry.anim.lastClickedCutFrame = null;
        }
        entry.anim.cutSourceKey = nextCutKey;
        applyFrameCutsToEntry(entry);
        if (!entry.placement.placed) placePetInitially(entry);
        handleLinkedPairRendered(entry, data.id);
        renderPetList();
        const active = activePet();
        if (entry.id === activePetId) {
          syncHexControls(entry);
          syncClothesUi();
          syncChainControls(entry);
          syncCutFramesUi(entry);
          syncPairedPickerUi(entry);
          syncPlacementControls();
        } else if (active && linkedPartnerOf(entry)?.id === active.id) {
          syncChainControls(active);
          syncCutFramesUi(active);
          syncPairedPickerUi(active);
          syncPlacementControls();
        }
        if (readyPets().length === 1 && !entry.anim.paused) frameIndex = 0;
        refreshScene();
      }
      pumpRenderQueue();
      return;
    }
    if (data.type === "clothesCatalog") {
      const g = data.game === "babyz" ? "babyz" : "petz";
      const bucket = clothesCatalogByGame[g];
      bucket.loading = false;
      bucket.error = "";
      bucket.stock = data.items;
      for (const item of data.items) bucket.byId.set(item.id, item);
      syncClothesUi();
      return;
    }
    if (data.type === "clothesCatalogError") {
      const g = data.game === "babyz" ? "babyz" : "petz";
      const bucket = clothesCatalogByGame[g];
      bucket.loading = false;
      bucket.error = data.message;
      syncClothesUi();
      return;
    }
    if (data.type === "customClothAdded") {
      const item = data.item;
      const itemGame = data.game === "babyz" ? "babyz" : "petz";
      const bucket = clothesCatalogByGame[itemGame];
      bucket.custom.unshift(item);
      bucket.byId.set(item.id, item);
      clothStatus.textContent = `Added ${item.name}`;
      clothStatus.classList.remove("error");
      const entry = activePet();
      if (
        entry?.sessionInfo &&
        (entry.sessionInfo.game ?? "petz") === itemGame &&
        entrySupportsClothes(entry)
      ) {
        togglePetCloth(entry, item.id);
      } else {
        syncClothesUi();
      }
      return;
    }
    if (data.type === "customClothError") {
      clothStatus.textContent = data.message;
      clothStatus.classList.add("error");
      return;
    }
    if (data.type === "customConnectedToyAdded") {
      if (Array.isArray(data.customToys)) {
        customConnectedToys = data.customToys;
      }
      for (const item of data.added ?? []) {
        connectedToyInfoCache.set(`petz:${item.id}`, {
          toyId: item.id,
          label: item.label,
          is3d: Boolean(item.is3d),
          clips: item.clips ?? [],
        });
      }
      if (data.errors?.length && !data.added?.length) {
        connectedToyUploadStatus.textContent = data.errors[0];
        connectedToyUploadStatus.classList.add("error");
      } else if (data.added?.length) {
        const first = data.added[0];
        connectedToyUploadStatus.textContent = data.added.length > 1
          ? `Added ${data.added.length} .toy files`
          : `Added ${first.label}`;
        connectedToyUploadStatus.classList.remove("error");
        const cur = activePet();
        if (cur?.sessionInfo && (cur.sessionInfo.game ?? "petz") === "petz" && cur.sessionInfo.kind !== "toy") {
          setEntryConnectedToy(cur, {
            ...(cur.anim.connectedToy ?? {}),
            toyId: first.id,
            clip: null,
          });
        } else {
          syncConnectedToyControls(cur);
        }
      }
      return;
    }
    if (data.type === "connectedToyInfo") {
      const key = `${data.game}:${data.toyId}`;
      connectedToyInfoPending.delete(key);
      if (data.info) connectedToyInfoCache.set(key, data.info);
      syncConnectedToyClipSelect(activePet());
      return;
    }
    if (data.type === "connectedToyInfoError") {
      connectedToyInfoPending.delete(`${data.game}:${data.toyId}`);
      return;
    }
    if (data.type === "customPaletteAdded") {
      sessionPalettes = Array.isArray(data.palettes) ? data.palettes : sessionPalettes;
      for (const p of pets) {
        invalidateEntryStepRenders(p);
        const pNotices = p.render?.notices ?? p.sessionInfo?.notices ?? [];
        if (p.sessionInfo && pNotices.some(msg => /^Add .+ under Hex options/i.test(msg))) {
          requestPetRender(p, 0);
        }
      }
      const hexTargetPetId = pendingHexPalettePetById.get(data.id) ?? null;
      pendingHexPalettePetById.delete(data.id);
      const cur = activePet();
      if (!data.silent && data.item) {
        setPaletteUploadStatus(`Added palette ${data.item.name}`, false);
        const curPaintMode = cur?.sessionInfo?.paintConfig?.mode;
        if (hexTargetPetId !== null) {
          const hexPet = pets.find(item => item.id === hexTargetPetId);
          if (hexPet && !hexPet.coatPalette) {
            hexPet.coatPalette = data.item.id;
          }
        } else if (
          activePaletteStatusTarget === "coat" &&
          (curPaintMode === "petz" || curPaintMode === "oddballz" || curPaintMode === "babyz") &&
          !cur.coatPalette
        ) {
          cur.coatPalette = data.item.id;
          requestPetRender(cur, 0);
        } else if (activePaletteStatusTarget === "toy" && cur?.sessionInfo?.supportsItemPalette && !cur.itemPalette?.palette) {
          cur.itemPalette = { ...(cur.itemPalette ?? { addballz: ":same" }), palette: data.item.id };
          requestPetRender(cur, 0);
        }
      }
      syncClothesUi();
      syncItemPaletteControls(cur);
      syncBodyPaintControls(cur);
      syncHexControls(cur);
      syncConnectedToyControls(cur);
      return;
    }
    if (data.type === "customPaletteError") {
      pendingHexPalettePetById.delete(data.id);
      setPaletteUploadStatus(data.message, true);
      return;
    }
    if (data.type === "customTexturesUpdated") {
      sessionTextures = Array.isArray(data.textures) ? data.textures : sessionTextures;
      syncHexControls(activePet());
      const addedStems = new Set((data.added ?? []).map(item => item.stem).filter(Boolean));
      for (const other of pets) {
        if (!other.sessionInfo) continue;
        const excluded = other.hex?.excludedStems ?? new Set();
        const baseMissing = (other.sessionInfo.missingTextures ?? []).filter(s => !excluded.has(s));
        const renderMissing = ((other.lastMissingTextures ?? other.fullRender?.missingTextures) ?? []).filter(s => !excluded.has(s));
        const knownNames = new Set([
          ...(other.sessionInfo.textureNames ?? []),
          ...((other.lastTextureNames ?? other.fullRender?.textureNames) ?? []),
          ...entryTextureDetails(other).map(d => d.stem),
          ...((other.sessionInfo.paintConfig?.patterns ?? []).map(p => String(p.stem ?? "").toUpperCase())),
        ].filter(s => s && !excluded.has(s)));
        if (addedStems.size > 0) {
          const matchesAny =
            baseMissing.some(stem => addedStems.has(stem)) ||
            renderMissing.some(stem => addedStems.has(stem)) ||
            [...addedStems].some(stem => knownNames.has(stem));
          if (matchesAny) {
            invalidateEntryStepRenders(other);
            requestPetRender(other, 0);
          }
        } else if (knownNames.size > 0) {
          invalidateEntryStepRenders(other);
          requestPetRender(other, 0);
        }
      }
      if (!data.silent && data.errors?.length) {
        if (!pets.length) showMessage(data.errors[0], true);
        else showNotices(data.errors);
      }
      return;
    }
    if (data.type === "wallpapers") {
      loadingWallpapers = false;
      wallpapers = data.wallpapers;
      wallpaperSelect.replaceChildren(...wallpapers.map(row => new Option(row.name, row.name)));
      wallpaperSelect.value = "Paw Print";
      if (wallpaperSelect.selectedIndex < 0 && wallpapers.length) wallpaperSelect.selectedIndex = 0;
      if (backgroundSelect.value === "tile") {
        setBgStatus("");
        wallpaperRow.hidden = false;
        refreshScene();
      }
      return;
    }
    if (data.type === "wallpapersError") {
      loadingWallpapers = false;
      if (backgroundSelect.value === "tile") {
        setBgStatus(data.message, true);
        backgroundSelect.value = "transparent";
        syncBackgroundControls();
        refreshScene();
      }
      return;
    }
    if (data.type === "playscene") {
      const decoded = {
        key: data.key,
        width: data.width,
        height: data.height,
        rgba: data.rgba,
        foregroundRgba: data.foregroundRgba ?? null,
      };
      loadedPlayscenes.set(data.key, decoded);
      while (loadedPlayscenes.size > 4) {
        loadedPlayscenes.delete(loadedPlayscenes.keys().next().value);
      }
      if (data.id !== playsceneRequestId) return;
      const previous = activePlayscene;
      loadingPlaysceneKey = null;
      activePlayscene = decoded;
      if (backgroundSelect.value === "playscene") {
        setBgStatus("");
        const needArrange = !previous ||
          previous.width !== decoded.width ||
          previous.height !== decoded.height ||
          readyPets().some(p => p.placement.mode !== "playscene");
        if (needArrange) arrangePetsForBackground("playscene");
        refreshScene();
      }
      return;
    }
    if (data.type === "playsceneError") {
      if (data.id !== playsceneRequestId) return;
      loadingPlaysceneKey = null;
      if (backgroundSelect.value === "playscene") {
        setBgStatus(data.message, true);
        updateDimensionsAndScale();
      }
      return;
    }
    if (data.type === "encoded") {
      if (data.id !== encodeId) return;
      encoding = false;
      updateDimensionsAndScale();
      const filename = `${exportStem()}.gif`;
      triggerDownload(new Blob([data.bytes], { type: "image/gif" }), filename);
      const sizeText = formatBytes(data.bytes.length);
      exportStatus.textContent = data.quantized
        ? `Saved ${filename} (${sizeText}, reduced to ${data.colors} colors)`
        : `Saved ${filename} (${sizeText})`;
      result.textContent = sizeText;
      return;
    }
    if (data.type === "renderError") {
      if (data.id === inFlightRenderId) {
        workerRenderBusy = false;
        inFlightRenderId = 0;
      }
      if (data.id === encodeId && encoding) {
        encoding = false;
        updateDimensionsAndScale();
        exportStatus.textContent = data.message;
        exportStatus.classList.add("error");
        return;
      }
      const entry = pets.find(item => item.id === data.petId);
      if (entry && (entry.renderId === data.id || entry.clothesId === data.id)) {
        if (entry.pairLink?.syncPending || entry.pairLink?.alignPending) {
          unlinkPetPair(entry, { switchMode: "all", partnerSwitchMode: "all" });
        }
        entry.loading = false;
        entry.renderPending = entry.renderDirty;
        entry.render = null;
        entry.error = data.message;
        renderPetList();
        if (entry.id === activePetId) syncControlsFromActivePet();
        refreshScene();
      }
      pumpRenderQueue();
    }
  };
  return instance;
}

function hexOptionsPayload(entry) {
  return {
    breed: entry.hex.breed ?? undefined,
    palette: entry.hex.palette ?? undefined,
    textures: [...entry.hex.textures],
    excludedTextures: [...(entry.hex.excludedStems ?? [])],
    texturedIrises: entry.hex.texturedIrises,
    enableTransparency: entry.hex.enableTransparency,
    clothesSlug: entry.clothesSlug || "",
  };
}

function sendPetToWorker(entry) {
  const id = ++requestSeq;
  entry.loadId = id;
  pendingPortPayloads.set(id, {
    file: entry.file,
    options: hexOptionsPayload(entry),
  });
  ensureWorker().postMessage({ type: "addPet", id, petId: entry.id });
}

function sendCatalogActorToWorker(entry) {
  const id = ++requestSeq;
  entry.loadId = id;
  ensureWorker().postMessage({
    type: "addCatalogActor",
    id,
    petId: entry.id,
    spec: { ...entry.catalogSpec, clothesSlug: entry.clothesSlug || "" },
    options: hexOptionsPayload(entry),
  });
}

function rebuildPet(entry) {
  if (!entry) return;
  clearTimeout(entry.loadTimer);
  clearTimeout(entry.renderTimer);
  entry.sessionInfo = null;
  entry.render = null;
  entry.keptFrameIndices = null;
  entry.lastTextureNames = [];
  entry.lastMissingTextures = [];
  entry.lastTextureDetails = [];
  invalidateEntryStepRenders(entry, { clearFullRender: true });
  entry.error = null;
  entry.loading = true;
  entry.renderDirty = false;
  entry.renderPending = false;
  entry.statusText = `Loading ${entry.name}…`;
  if (entry.catalogSpec) {
    entry.loadTimer = setTimeout(() => sendCatalogActorToWorker(entry), 10);
  } else if (!/\.(?:pet|pet\.json|baby|baby\.json|ini|egg\.json|toy|toy\.json|toy\.zip)$/i.test(entry.file?.name ?? "")) {
    entry.loading = false;
    entry.error = "Choose a file ending in .pet, .baby, .ini, .toy (or their Reframed .json / .zip forms).";
  } else if (!entry.file.size) {
    entry.loading = false;
    entry.error = "This file is empty. Choose another file.";
  } else if (entry.file.size > (/\.toy(?:\.json|\.zip)?$/i.test(entry.file.name) ? IMAGE_LIMITS.maxToyBytes : PET_INSPECTION_MAX_BYTES)) {
    entry.loading = false;
    entry.error = /\.toy$/i.test(entry.file.name)
      ? "Choose a .toy file no larger than 64 MB."
      : "Choose a file no larger than 16 MB.";
  } else {
    entry.loadTimer = setTimeout(() => sendPetToWorker(entry), 60);
  }
  renderPetList();
  if (entry.id === activePetId) syncControlsFromActivePet();
  refreshScene();
}

function clonePlacementBox(src = {}) {
  const baseScale = Number.isFinite(Number(src.scale)) ? clampPetScale(Number(src.scale)) : 1;
  const scaleX = Number.isFinite(Number(src.scaleX)) ? clampPetScale(Number(src.scaleX)) : baseScale;
  const scaleY = Number.isFinite(Number(src.scaleY)) ? clampPetScale(Number(src.scaleY)) : baseScale;
  return {
    x: Math.round(Number(src.x) || 0),
    y: Math.round(Number(src.y) || 0),
    scale: (scaleX + scaleY) / 2,
    scaleX,
    scaleY,
    rotation: normalizeRotation(src.rotation ?? 0),
    flipX: Boolean(src.flipX),
  };
}

function createDefaultAnimState() {
  return {
    clipMode: "preset",
    presetId: null,
    pairedActionId: null,
    pairedRole: "A",
    clip: null,
    trimStart: 1,
    trimEnd: null,
    clipSearch: "",
    standingOnly: false,
    inPlace: false,
    view: "portrait",
    motion: "still",
    customAngles: false,
    customTilt: false,
    customHead: false,
    yawTurn: 51,
    pitchTurn: 0,
    rollTurn: 0,
    tiltTurn: 0,
    headYawTurn: 0,
    headPitchTurn: 0,
    headRollTurn: 0,
    yaw: 72,
    pitch: 0,
    roll: 0,
    tilt: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    angleSourceUnit: null,
    expression: "portrait",
    gazeMode: "default",
    gazeX: 0,
    gazeY: 0,
    eyelids: { ...NEUTRAL_EYES },
    blink: true,
    paused: false,
    frameOffset: 0,
    cutFrames: [],
    cutHistory: [],
    lastClickedCutFrame: null,
    cutSourceKey: "",
    preserveCutFramesOnce: false,
    connectedToy: null,
  };
}

function createChainStep(overrides = {}) {
  return {
    id: `s${nextChainStepId++}`,
    anim: overrides.anim ? structuredClone(overrides.anim) : createDefaultAnimState(),
    order: STEP_ORDER_MODES.includes(overrides.order) ? overrides.order : "forward",
    repeat: Math.max(1, Math.min(IMAGE_LIMITS.maxStepRepeat, Math.trunc(Number(overrides.repeat) || 1))),
    speed: STEP_SPEED_VALUES.includes(Number(overrides.speed)) ? Number(overrides.speed) : 1,
    holdStart: Math.max(0, Math.min(IMAGE_LIMITS.maxStepHold, Math.trunc(Number(overrides.holdStart) || 0))),
    holdEnd: Math.max(0, Math.min(IMAGE_LIMITS.maxStepHold, Math.trunc(Number(overrides.holdEnd) || 0))),
    useStepPlacement: Boolean(overrides.useStepPlacement),
    glidePlacement: Boolean(overrides.glidePlacement),
    stepPlacement: overrides.stepPlacement ? clonePlacementBox(overrides.stepPlacement) : null,
    renderKey: "",
    fullRender: null,
  };
}

function activeChainStep(entry) {
  if (!entry?.chain?.length) return null;
  const idx = Math.max(0, Math.min(entry.chain.length - 1, entry.activeStepIndex ?? 0));
  return entry.chain[idx] ?? null;
}

function syncEntryActiveStepBinding(entry) {
  if (!entry?.chain?.length) return;
  const prevPaused = Boolean(entry.anim?.paused);
  const prevOffset = Math.trunc(entry.anim?.frameOffset) || 0;
  entry.activeStepIndex = Math.max(0, Math.min(entry.chain.length - 1, entry.activeStepIndex ?? 0));
  const step = entry.chain[entry.activeStepIndex];
  step.anim.paused = prevPaused;
  step.anim.frameOffset = prevOffset;
  entry.anim = step.anim;
  entry.fullRender = step.fullRender;
}

function invalidateEntryStepRenders(entry, { clearFullRender = false } = {}) {
  if (!entry?.chain?.length) return;
  for (const step of entry.chain) {
    step.renderKey = "";
    if (clearFullRender) step.fullRender = null;
  }
  if (clearFullRender) entry.fullRender = null;
}

function effectiveStepBasePlacement(entry, stepIndex) {
  if (!entry?.chain?.length) return clonePlacementBox(entry?.placement ?? {});
  for (let i = stepIndex - 1; i >= 0; i--) {
    const prev = entry.chain[i];
    if (prev?.useStepPlacement && prev.stepPlacement) {
      return clonePlacementBox(prev.stepPlacement);
    }
  }
  return clonePlacementBox(entry.placement);
}

function editablePlacementFor(entry) {
  const step = activeChainStep(entry);
  if (entry?.chain?.length > 1 && step?.useStepPlacement) {
    if (!step.stepPlacement) {
      step.stepPlacement = effectiveStepBasePlacement(entry, entry.activeStepIndex ?? 0);
    }
    return step.stepPlacement;
  }
  return entry?.placement ?? null;
}

function focusPreviewOnEditableStepFrame(entry) {
  if (!entry || (entry.chain?.length ?? 0) <= 1) return;
  const step = activeChainStep(entry);
  if (!step?.useStepPlacement) return;
  const range = entry.render?.stepRanges?.[entry.activeStepIndex ?? 0];
  if (!range || range.frameCount <= 0) return;
  const wantedShot = step.glidePlacement
    ? Math.max(range.startFrame, range.endFrame - 1)
    : range.startFrame;
  const cur = petCurrentFrame(entry);
  const outsideRange = cur < range.startFrame || cur >= range.endFrame;
  if (outsideRange || (step.glidePlacement && cur !== wantedShot)) {
    entry.anim.frameOffset = wantedShot;
    entry.anim.paused = true;
  }
}

function commitEditablePlacementUpdate(entry) {
  if ((entry?.chain?.length ?? 0) > 1 && entry.chain.some(s => s.useStepPlacement)) {
    rebuildEntryChainTimeline(entry);
    focusPreviewOnEditableStepFrame(entry);
  }
}

function createSceneEntry({ file = null, catalogSpec = null, sourceName = "", name = "Pet", expectedSupportsHex = true }) {
  const firstStep = createChainStep();
  return {
    id: nextPetId++,
    file,
    catalogSpec,
    sourceName,
    expectedSupportsHex,
    clothes: [],
    clothesInitialized: false,
    clothPalettes: {},
    itemPalette: { palette: "", addballz: ":same" },
    coatPalette: "",
    bodyPaint: { groups: {}, areas: {}, shift: false },
    clothesSlug: "",
    name,
    loadTimer: null,
    renderTimer: null,
    loadId: 0,
    renderId: 0,
    clothesId: 0,
    renderDirty: false,
    renderPending: false,
    needsStepCachePrune: false,
    pendingStepKeys: null,
    sessionInfo: null,
    standingSet: null,
    loading: true,
    statusText: `Loading ${name}…`,
    error: null,
    lastTextureNames: [],
    lastMissingTextures: [],
    lastTextureDetails: [],
    fullRender: null,
    keptFrameIndices: null,
    render: null,
    pairLink: null,
    pendingAutoLinkPartner: false,
    hex: {
      breed: null,
      palette: null,
      textures: [],
      excludedStems: new Set(),
      texturedIrises: false,
      enableTransparency: false,
    },
    bodyInitialized: false,
    body: { ...DEFAULT_BODY_STATE },
    animInitialized: false,
    chainEndMode: "loop",
    chainStartDelay: 0,
    activeStepIndex: 0,
    chain: [firstStep],
    anim: firstStep.anim,
    placement: { x: 0, y: 0, scale: 1, scaleX: 1, scaleY: 1, rotation: 0, flipX: false, mode: "auto", placed: false },
  };
}

function computeCutSourceKey(entry, rawShotCount = 0, anim = entry?.anim) {
  const cfg = activeClipConfig(entry, anim);
  return `${anim?.clipMode ?? ""}|${cfg?.presetId ?? ""}|${cfg?.clip ?? ""}|${cfg?.start ?? 0}|${cfg?.end ?? ""}|${anim?.motion ?? "still"}|${rawShotCount}`;
}

function rebuildEntryChainTimeline(entry) {
  if (!entry?.chain?.length) {
    if (entry) {
      entry.render = null;
      entry.keptFrameIndices = null;
    }
    return;
  }
  syncEntryActiveStepBinding(entry);
  const assembled = assembleChainTimeline(
    entry.chain.map(step => ({
      stepId: step.id,
      fullRender: step.fullRender,
      cutFrames: step.anim.cutFrames,
      order: step.order,
      speed: step.speed,
      repeat: step.repeat,
      holdStart: step.holdStart,
      holdEnd: step.holdEnd,
      useStepPlacement: step.useStepPlacement,
      glidePlacement: step.glidePlacement,
      stepPlacement: step.stepPlacement,
    })),
    {
      basePlacement: entry.placement,
      maxFrames: IMAGE_LIMITS.maxChainFrames,
    },
  );
  if (!assembled) {
    entry.render = null;
    entry.keptFrameIndices = null;
    return;
  }
  for (let i = 0; i < assembled.stepRanges.length; i++) {
    const range = assembled.stepRanges[i];
    if (entry.chain[i]) {
      entry.chain[i].anim.cutFrames = range.cutFrames;
    }
  }
  entry.render = assembled;
  if (
    entry.chain.length === 1 &&
    entry.chain[0].order === "forward" &&
    Number(entry.chain[0].speed) === 1 &&
    entry.chain[0].repeat === 1 &&
    entry.chain[0].holdStart === 0 &&
    entry.chain[0].holdEnd === 0
  ) {
    const singleFiltered = filterShotsByCutFrames(entry.chain[0].fullRender, entry.chain[0].anim.cutFrames);
    entry.keptFrameIndices = singleFiltered.keptFrameIndices;
  } else {
    entry.keptFrameIndices = null;
  }
  const count = entry.render.shots.length;
  entry.anim.frameOffset = count > 0
    ? (((Math.trunc(entry.anim.frameOffset) || 0) % count) + count) % count
    : 0;
}

function applyFrameCutsToEntry(entry) {
  if (!entry) return;
  const step = activeChainStep(entry);
  if (step && entry.fullRender && !step.fullRender) {
    step.fullRender = entry.fullRender;
  }
  rebuildEntryChainTimeline(entry);
}

function formatChainStepBaseName(entry, step) {
  if (!entry || !step) return "Step";
  const anim = step.anim;
  if (anim.clipMode === "preset") {
    const found = (entry.sessionInfo?.presets ?? []).find(item => item.id === anim.presetId);
    if (found?.label) return found.label;
  } else if (anim.clipMode === "paired") {
    const found = PAIRED_PETZ_INTERACTIONS.find(item => item.id === anim.pairedActionId);
    if (found?.label) {
      return (entry.chain?.length ?? 0) > 1 && anim.pairedTurnPhase === "listen"
        ? `${found.label} (receive)`
        : found.label;
    }
  }
  const clipNum = Number(anim.clip);
  if (Number.isInteger(clipNum)) {
    const row = clipRowFor(entry, clipNum);
    return row?.label ? row.label : `Clip ${clipNum}`;
  }
  return "Clip";
}

function formatChainStepShortLabel(entry, step) {
  let label = formatChainStepBaseName(entry, step);
  if (step.order === "reverse") label += " ↺";
  else if (step.order === "pingpong") label += " ⇄";
  if (Number(step.speed) !== 1) label += ` ${step.speed}×`;
  if (step.repeat > 1) label += ` ×${step.repeat}`;
  return label;
}

function formatChainTimingScope(entry) {
  const step = activeChainStep(entry);
  if (!entry || !step) return "1× · Forward";
  const parts = [];
  if (step.repeat > 1) parts.push(`${step.repeat}×`);
  if (Number(step.speed) !== 1) parts.push(`${step.speed}× pace`);
  else if (step.repeat <= 1) parts.push("1×");
  parts.push(step.order === "reverse" ? "Reverse" : step.order === "pingpong" ? "Ping-pong" : "Forward");
  if (step.holdStart > 0 || step.holdEnd > 0) {
    parts.push(`Hold ${step.holdStart}/${step.holdEnd}f`);
  }
  if (entry.chainEndMode && entry.chainEndMode !== "loop") {
    const modeText = entry.chainEndMode === "hold"
      ? "Hold end"
      : entry.chainEndMode === "pingpong"
        ? "Bounce chain"
        : "Hide end";
    parts.push(modeText);
  }
  if (entry.chainStartDelay > 0) {
    parts.push(`+${entry.chainStartDelay}f`);
  }
  return parts.join(" · ");
}

function currentGifFrameCap() {
  if (!sceneMetrics || !sceneMetrics.hasPets) return IMAGE_LIMITS.maxChainFrames;
  const outW = sceneMetrics.width * sceneMetrics.exportScale;
  const outH = sceneMetrics.height * sceneMetrics.exportScale;
  return effectiveMaxGifFrames(outW, outH, IMAGE_LIMITS.maxChainFrames);
}

function syncChainSummaryText(entry) {
  if (!chainSummaryEl) return;
  if (!entry?.sessionInfo) {
    chainSummaryEl.textContent = "1 step";
    return;
  }
  const stepsCount = entry.chain?.length ?? 1;
  const totalFrames = entry.render?.shots?.length ?? 0;
  const maxAllowed = currentGifFrameCap();
  if (stepsCount <= 1) {
    chainSummaryEl.textContent = totalFrames > 0
      ? `1 step · ${totalFrames} / ${maxAllowed}f`
      : "1 step";
  } else {
    chainSummaryEl.textContent = `${stepsCount} / ${IMAGE_LIMITS.maxChainSteps} steps · ${totalFrames} / ${maxAllowed}f`;
  }
  const atStepLimit = stepsCount >= IMAGE_LIMITS.maxChainSteps;
  const atFrameLimit = totalFrames >= IMAGE_LIMITS.maxChainFrames;
  chainAddStepBtn.disabled = !entry.sessionInfo || atStepLimit || atFrameLimit;
  chainDupStepBtn.disabled = !entry.sessionInfo || atStepLimit || atFrameLimit;
}

function syncChainPlayingHighlight(target, playingStepIdx) {
  if (!chainStepList || chainStepList.hidden || !target || target.id !== activePetId) return;
  for (const li of chainStepList.children) {
    li.classList.toggle("playing", Number(li.dataset.stepIndex) === playingStepIdx);
  }
}

function syncChainControls(entry) {
  syncChainSummaryText(entry);
  if (!entry?.sessionInfo || !entry.chain?.length) {
    chainStepList.hidden = true;
    chainStepList.replaceChildren();
    chainStepToolbar.hidden = true;
    chainTimingScope.textContent = "1× · Forward";
    stepOrderSelect.value = "forward";
    stepRepeatInput.value = "1";
    stepSpeedSelect.value = "1";
    stepHoldStartInput.value = "0";
    stepHoldEndInput.value = "0";
    chainEndModeSelect.value = "loop";
    chainStartDelayInput.value = "0";
    return;
  }
  syncEntryActiveStepBinding(entry);
  const step = activeChainStep(entry);
  const count = entry.chain.length;
  const multi = count > 1;
  chainStepList.hidden = !multi;
  chainStepToolbar.hidden = !multi;

  if (multi) {
    const curFrame = entry.render ? petCurrentFrame(entry) : 0;
    const playingIdx = entry.render?.frameMap?.[curFrame]?.stepIndex ?? entry.activeStepIndex;
    chainStepList.replaceChildren(...entry.chain.map((st, idx) => {
      const isSelected = idx === entry.activeStepIndex;
      const li = document.createElement("li");
      li.dataset.stepIndex = String(idx);
      if (isSelected) li.classList.add("selected");
      if (idx === playingIdx) li.classList.add("playing");

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chain-step-select";
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(isSelected));
      const range = entry.render?.stepRanges?.[idx];
      const shortText = formatChainStepShortLabel(entry, st);
      btn.title = range
        ? `Step ${idx + 1}: ${shortText} (${range.frameCount} frames)`
        : `Step ${idx + 1}: ${shortText}`;
      const num = document.createElement("span");
      num.className = "chain-step-num";
      num.textContent = String(idx + 1);
      const nameSpan = document.createElement("span");
      nameSpan.className = "chain-step-name";
      nameSpan.textContent = shortText;
      btn.append(num, nameSpan);
      btn.onclick = () => selectChainStep(entry, idx, { jumpPreview: true });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "chain-step-x";
      removeBtn.textContent = "×";
      removeBtn.title = `Remove step ${idx + 1}`;
      removeBtn.setAttribute("aria-label", `Remove step ${idx + 1}`);
      removeBtn.onclick = () => removeChainStepAt(entry, idx);

      li.append(btn, removeBtn);
      return li;
    }));

    const activeRange = entry.render?.stepRanges?.[entry.activeStepIndex];
    const framesBadge = activeRange ? ` (${activeRange.frameCount}f)` : "";
    chainActiveLabel.textContent = `Editing step ${entry.activeStepIndex + 1} of ${count}${framesBadge}`;
    chainMovePrevBtn.disabled = entry.activeStepIndex <= 0;
    chainMoveNextBtn.disabled = entry.activeStepIndex >= count - 1;
    chainRemoveStepBtn.disabled = count <= 1;
  } else {
    chainStepList.replaceChildren();
  }

  stepOrderSelect.value = step.order;
  stepRepeatInput.value = String(step.repeat);
  stepSpeedSelect.value = String(step.speed);
  stepHoldStartInput.value = String(step.holdStart);
  stepHoldEndInput.value = String(step.holdEnd);
  chainEndModeSelect.value = entry.chainEndMode || "loop";
  chainStartDelayInput.value = String(entry.chainStartDelay || 0);
  chainTimingScope.textContent = formatChainTimingScope(entry);
}

function selectChainStep(entry, index, { jumpPreview = true } = {}) {
  if (!entry?.chain?.length) return;
  const clamped = Math.max(0, Math.min(entry.chain.length - 1, index));
  entry.activeStepIndex = clamped;
  syncEntryActiveStepBinding(entry);
  const range = entry.render?.stepRanges?.[clamped];
  if (jumpPreview && range && range.frameCount > 0) {
    const step = entry.chain[clamped];
    const targetShot = step?.useStepPlacement && step.glidePlacement
      ? Math.max(range.startFrame, range.endFrame - 1)
      : range.startFrame;
    const partner = linkedPartnerOf(entry);
    const soloOnly = readyPets().every(p => p.id === entry.id || p.id === partner?.id);
    if (entry.anim.paused) {
      entry.anim.frameOffset = targetShot;
    } else if (soloOnly) {
      entry.anim.frameOffset = 0;
      frameIndex = (entry.chainStartDelay || 0) + targetShot;
    } else if ((entry.chainEndMode || "loop") === "loop") {
      const total = Math.max(1, entry.render.shots.length);
      const rel = frameIndex - (entry.chainStartDelay || 0);
      entry.anim.frameOffset = (((targetShot - rel) % total) + total) % total;
    }
    if (partner?.render?.shots?.length > 1) {
      partner.anim.frameOffset = entry.anim.frameOffset % partner.render.shots.length;
      if (partner.chain.length === entry.chain.length && partner.activeStepIndex !== clamped) {
        partner.activeStepIndex = clamped;
        syncEntryActiveStepBinding(partner);
      }
    }
  }
  syncControlsFromActivePet();
  syncPlaybackUi();
  if (sceneMetrics) drawSceneFrame(frameIndex);
}

function addChainStep({ duplicateCurrent = false } = {}) {
  const entry = activePet();
  if (!entry?.sessionInfo) return;
  if (entry.chain.length >= IMAGE_LIMITS.maxChainSteps) return;
  if ((entry.render?.shots?.length ?? 0) >= IMAGE_LIMITS.maxChainFrames) return;
  if (entry.pairLink) {
    unlinkPetPair(entry, { switchMode: "all", partnerSwitchMode: "all" });
    syncEntryActiveStepBinding(entry);
  }
  const sourceStep = activeChainStep(entry);
  if (!sourceStep) return;
  const nextAnim = structuredClone(sourceStep.anim);
  if (nextAnim.clipMode === "paired" && !isPetzPairEligible(entry)) {
    nextAnim.clipMode = (entry.sessionInfo.presets?.length ?? 0) > 0 ? "preset" : "all";
  }
  if (duplicateCurrent) {
    nextAnim.preserveCutFramesOnce = (nextAnim.cutFrames?.length ?? 0) > 0;
  } else {
    nextAnim.cutFrames = [];
    nextAnim.cutHistory = [];
    nextAnim.lastClickedCutFrame = null;
    nextAnim.preserveCutFramesOnce = false;
  }
  const newStep = createChainStep({
    anim: nextAnim,
    order: duplicateCurrent ? sourceStep.order : "forward",
    repeat: duplicateCurrent ? sourceStep.repeat : 1,
    speed: duplicateCurrent ? sourceStep.speed : 1,
    holdStart: duplicateCurrent ? sourceStep.holdStart : 0,
    holdEnd: duplicateCurrent ? sourceStep.holdEnd : 0,
    useStepPlacement: duplicateCurrent ? sourceStep.useStepPlacement : false,
    glidePlacement: duplicateCurrent ? sourceStep.glidePlacement : false,
    stepPlacement: duplicateCurrent && sourceStep.stepPlacement ? sourceStep.stepPlacement : null,
  });
  newStep.fullRender = sourceStep.fullRender;
  newStep.renderKey = "";
  const insertAt = Math.min(entry.chain.length, (entry.activeStepIndex ?? 0) + 1);
  entry.chain.splice(insertAt, 0, newStep);
  entry.activeStepIndex = insertAt;
  syncEntryActiveStepBinding(entry);
  rebuildEntryChainTimeline(entry);
  syncControlsFromActivePet();
  refreshScene();
  requestPetRender(entry, 0);
}

function moveActiveChainStep(delta) {
  const entry = activePet();
  if (!entry || entry.chain.length <= 1) return;
  const idx = entry.activeStepIndex ?? 0;
  const target = idx + delta;
  if (target < 0 || target >= entry.chain.length) return;
  if (entry.pairLink) {
    unlinkPetPair(entry, { switchMode: "all", partnerSwitchMode: "all" });
    syncEntryActiveStepBinding(entry);
  }
  const [moved] = entry.chain.splice(idx, 1);
  entry.chain.splice(target, 0, moved);
  entry.activeStepIndex = target;
  syncEntryActiveStepBinding(entry);
  rebuildEntryChainTimeline(entry);
  syncControlsFromActivePet();
  refreshScene();
}

function removeChainStepAt(entry, index) {
  if (!entry || entry.chain.length <= 1) return;
  if (index < 0 || index >= entry.chain.length) return;
  if (entry.pairLink) {
    unlinkPetPair(entry, { switchMode: "all", partnerSwitchMode: "all" });
    syncEntryActiveStepBinding(entry);
  }
  entry.chain.splice(index, 1);
  if (index < entry.activeStepIndex) {
    entry.activeStepIndex--;
  } else if (entry.activeStepIndex >= entry.chain.length) {
    entry.activeStepIndex = entry.chain.length - 1;
  }
  if (entry.chain.length === 1) {
    entry.chain[0].useStepPlacement = false;
    entry.chain[0].glidePlacement = false;
  }
  entry.needsStepCachePrune = true;
  syncEntryActiveStepBinding(entry);
  rebuildEntryChainTimeline(entry);
  syncControlsFromActivePet();
  refreshScene();
  requestPetRender(entry, 0);
}

function resetToSingleChainStep() {
  const entry = activePet();
  if (!entry || entry.chain.length <= 1) return;
  if (entry.pairLink) {
    unlinkPetPair(entry, { switchMode: "all", partnerSwitchMode: "all" });
    syncEntryActiveStepBinding(entry);
  }
  const keep = activeChainStep(entry) ?? entry.chain[0];
  keep.useStepPlacement = false;
  keep.glidePlacement = false;
  entry.chain = [keep];
  entry.activeStepIndex = 0;
  entry.needsStepCachePrune = true;
  syncEntryActiveStepBinding(entry);
  rebuildEntryChainTimeline(entry);
  syncControlsFromActivePet();
  refreshScene();
  requestPetRender(entry, 0);
}

function applyCameraToAllSteps() {
  const entry = activePet();
  if (!entry || entry.chain.length <= 1) return;
  const src = activeChainStep(entry)?.anim;
  if (!src) return;
  for (const step of entry.chain) {
    if (step.anim === src) continue;
    for (const key of [
      "view", "motion", "customAngles", "customTilt", "customHead",
      "yawTurn", "pitchTurn", "rollTurn", "tiltTurn",
      "headYawTurn", "headPitchTurn", "headRollTurn",
      "yaw", "pitch", "roll", "tilt",
      "headYaw", "headPitch", "headRoll",
      "angleSourceUnit", "expression", "gazeMode", "gazeX", "gazeY", "blink",
    ]) {
      step.anim[key] = src[key];
    }
    step.anim.eyelids = src.eyelids ? { ...src.eyelids } : { ...NEUTRAL_EYES };
  }
  requestPetRender(entry, 0);
}

function mirrorTimingToLinkedPartner(entry) {
  const partner = linkedPartnerOf(entry);
  if (!partner || !entry.chain?.length || !partner.chain?.length) return;
  const stepCount = Math.min(entry.chain.length, partner.chain.length);
  for (let i = 0; i < stepCount; i++) {
    const src = entry.chain[i];
    const dst = partner.chain[i];
    dst.order = src.order;
    dst.repeat = src.repeat;
    dst.speed = src.speed;
    dst.holdStart = src.holdStart;
    const srcBaseHold = Math.max(0, Math.trunc(Number(src.pairBaseHoldEnd) || 0));
    const dstBaseHold = Math.max(0, Math.trunc(Number(dst.pairBaseHoldEnd) || 0));
    const extraHold = Math.max(0, src.holdEnd - srcBaseHold);
    dst.holdEnd = Math.min(IMAGE_LIMITS.maxStepHold, dstBaseHold + extraHold);
  }
  partner.chainEndMode = entry.chainEndMode;
  partner.chainStartDelay = entry.chainStartDelay;
  if (partner.chain.every(st => Boolean(st.fullRender))) {
    rebuildEntryChainTimeline(partner);
    const leader = entry.pairLink.role === "A" ? entry : partner;
    const follower = leader === entry ? partner : entry;
    enforcePairFrameCountLock(leader, follower);
  }
}

function currentOriginalFrame1(entry) {
  if (!entry?.render?.shots?.length) return 1;
  const shotIdx = petCurrentFrame(entry);
  const fmap = entry.render.frameMap?.[shotIdx];
  if (fmap) {
    if (fmap.stepIndex === (entry.activeStepIndex ?? 0)) return fmap.rawFrame1;
    const activeRange = entry.render.stepRanges?.[entry.activeStepIndex ?? 0];
    if (activeRange && activeRange.frameCount > 0) {
      return entry.render.frameMap[activeRange.startFrame]?.rawFrame1 ?? 1;
    }
    return 1;
  }
  const origIdx = entry.keptFrameIndices ? (entry.keptFrameIndices[shotIdx] ?? shotIdx) : shotIdx;
  return origIdx + 1;
}

function syncCutFramesActiveHighlight(entry) {
  if (!cutFramesGrid || cutFramesGrid.childElementCount === 0 || !entry?.fullRender) return;
  const shotIdx = entry.render ? petCurrentFrame(entry) : 0;
  const fmap = entry.render?.frameMap?.[shotIdx];
  const onActiveStep = !fmap || fmap.stepIndex === (entry.activeStepIndex ?? 0);
  const activeOrig1 = onActiveStep ? currentOriginalFrame1(entry) : -1;
  for (const btn of cutFramesGrid.children) {
    btn.classList.toggle("current", Number(btn.dataset.frame) === activeOrig1);
  }
}

function commitEntryCutFrames(entry, nextCutFrames, { pushHistory = true, focusOriginalFrame1 = null } = {}) {
  if (!entry?.fullRender) return;
  const total = entry.fullRender.shots.length;
  if (total <= 1) return;
  const prevOrigin1 = focusOriginalFrame1 ?? currentOriginalFrame1(entry);
  const prevSnapshot = [...(entry.anim.cutFrames ?? [])];
  const filtered = filterShotsByCutFrames(entry.fullRender, nextCutFrames);
  if (
    filtered.cutFrames.length === prevSnapshot.length &&
    filtered.cutFrames.every((v, idx) => v === prevSnapshot[idx])
  ) {
    syncCutFramesUi(entry);
    syncPlaybackUi();
    return;
  }
  if (pushHistory) {
    entry.anim.cutHistory ??= [];
    entry.anim.cutHistory.push(prevSnapshot);
    if (entry.anim.cutHistory.length > 40) entry.anim.cutHistory.shift();
  }
  entry.anim.cutFrames = filtered.cutFrames;
  rebuildEntryChainTimeline(entry);

  const activeIdx = entry.activeStepIndex ?? 0;
  let nextShotIdx = -1;
  if (Array.isArray(entry.render?.frameMap)) {
    nextShotIdx = entry.render.frameMap.findIndex(
      m => m.stepIndex === activeIdx && m.rawFrame1 >= prevOrigin1,
    );
    if (nextShotIdx < 0) {
      for (let i = entry.render.frameMap.length - 1; i >= 0; i--) {
        if (entry.render.frameMap[i].stepIndex === activeIdx) {
          nextShotIdx = i;
          break;
        }
      }
    }
  }
  if (nextShotIdx < 0) {
    const keptList = filtered.keptFrameIndices ?? Array.from({ length: total }, (_, idx) => idx);
    nextShotIdx = keptList.findIndex(origIdx => origIdx + 1 >= prevOrigin1);
    if (nextShotIdx < 0) nextShotIdx = Math.max(0, keptList.length - 1);
  }
  entry.anim.frameOffset = Math.max(0, nextShotIdx);
  entry.anim.paused = true;

  const partner = linkedPartnerOf(entry);
  const partnerStep = partner?.chain?.[activeIdx] ?? null;
  if (partnerStep?.fullRender && partnerStep.fullRender.shots.length > 1) {
    const pTotal = partnerStep.fullRender.shots.length;
    const partnerPrev = [...(partnerStep.anim.cutFrames ?? [])];
    const mirrored = filtered.cutFrames.filter(f => f >= 1 && f <= pTotal);
    const partnerFiltered = filterShotsByCutFrames(partnerStep.fullRender, mirrored);
    if (pushHistory) {
      partnerStep.anim.cutHistory ??= [];
      partnerStep.anim.cutHistory.push(partnerPrev);
      if (partnerStep.anim.cutHistory.length > 40) partnerStep.anim.cutHistory.shift();
    }
    partnerStep.anim.cutFrames = partnerFiltered.cutFrames;
    rebuildEntryChainTimeline(partner);
    enforcePairFrameCountLock(entry, partner);
    const sharedCount = Math.max(1, entry.render.shots.length);
    const clampedIdx = Math.min(sharedCount - 1, Math.max(0, nextShotIdx));
    entry.anim.frameOffset = clampedIdx;
    partner.anim.frameOffset = clampedIdx;
    partner.anim.paused = true;
  }

  syncChainControls(entry);
  syncCutFramesUi(entry);
  refreshScene();
}

function syncConnectedToyClipSelect(entry) {
  if (!connectedToyClipSelect) return;
  const game = entry?.sessionInfo?.game ?? "petz";
  const spec = entry?.anim?.connectedToy
    ? normalizeConnectedToySpec(entry.anim.connectedToy, game)
    : null;
  const opts = [new Option("Auto (match state)", "")];
  if (!spec) {
    connectedToyClipSelect.replaceChildren(...opts);
    connectedToyClipSelect.value = "";
    return;
  }
  const cacheKey = `${game}:${spec.toyId}`;
  const info = connectedToyInfoCache.get(cacheKey);
  if (info?.clips?.length) {
    for (const row of info.clips) {
      const text = row.label
        ? `${row.label} (${row.frames}f)`
        : `Clip ${row.clip} (${row.frames}f)`;
      opts.push(new Option(text, String(row.clip)));
    }
  } else if (spec.clip !== null) {
    opts.push(new Option(`Clip ${spec.clip}`, String(spec.clip)));
  }
  connectedToyClipSelect.replaceChildren(...opts);
  const wanted = spec.clip === null ? "" : String(spec.clip);
  if ([...connectedToyClipSelect.options].some(o => o.value === wanted)) {
    connectedToyClipSelect.value = wanted;
  } else {
    connectedToyClipSelect.value = "";
  }
  if (!info && !connectedToyInfoPending.has(cacheKey) && entry?.sessionInfo) {
    connectedToyInfoPending.add(cacheKey);
    ensureWorker().postMessage({
      type: "inspectConnectedToy",
      id: ++requestSeq,
      game,
      toyId: spec.toyId,
    });
  }
}

function collectConnectableToysForEntry(entry) {
  const game = entry?.sessionInfo?.game ?? "petz";
  const bundled = catalogCache.get(game)?.toys ?? [];
  const customList = [];
  if (game === "petz") {
    for (const item of customConnectedToys) {
      customList.push({
        id: item.id,
        label: item.label,
        is3d: Boolean(item.is3d),
        custom: true,
      });
    }
    for (const other of pets) {
      if (other.id === entry?.id || !other.sessionInfo) continue;
      if ((other.sessionInfo.game ?? "petz") === "petz" && other.sessionInfo.kind === "toy") {
        const tabId = `tab-toy:${other.id}`;
        connectedToyInfoCache.set(`petz:${tabId}`, {
          toyId: tabId,
          label: other.name,
          is3d: other.sessionInfo.is3d !== false,
          clips: other.sessionInfo.clips ?? [],
        });
        customList.push({
          id: tabId,
          label: `${other.name} (scene tab)`,
          is3d: other.sessionInfo.is3d !== false,
          custom: true,
        });
      }
    }
  }
  return { bundled, customList, all: [...customList, ...bundled] };
}

function setEntryConnectedToy(entry, nextRaw, { debounceMs = 0 } = {}) {
  if (!entry?.sessionInfo || entry.sessionInfo.kind === "toy") return;
  const game = entry.sessionInfo.game ?? "petz";
  entry.anim.connectedToy = nextRaw ? normalizeConnectedToySpec(nextRaw, game) : null;
  syncConnectedToyControls(entry);
  requestPetRender(entry, debounceMs);
}

function syncConnectedToyControls(entry) {
  if (!connectedToyPanel) return;
  const isToyActor = Boolean(entry?.sessionInfo && entry.sessionInfo.kind === "toy");
  connectedToyPanel.hidden = isToyActor;
  if (isToyActor) return;

  if (!entry?.sessionInfo) {
    connectedToyScope.textContent = "None";
    connectedToyPanel.classList.remove("has-hint");
    connectedToyRecommendBar.hidden = true;
    connectedToyOptions.hidden = true;
    connectedToySelect.replaceChildren(new Option("None", ""));
    connectedToySelect.value = "";
    return;
  }

  const game = entry.sessionInfo.game ?? "petz";
  const species = entry.sessionInfo.species ?? "dog";
  connectedToyUploadRow.hidden = game !== "petz";
  if (connectedToyPanel.open && !catalogCache.has(game)) {
    ensureCatalogLoaded(game);
  }

  const clipCfg = activeClipConfig(entry);
  const clipId = clipCfg?.clip ?? -1;
  const hint = classifyClipItemHint({ game, species, clipId });
  const spec = entry.anim.connectedToy
    ? normalizeConnectedToySpec(entry.anim.connectedToy, game)
    : null;

  const { bundled, customList, all } = collectConnectableToysForEntry(entry);
  const recommended = hint ? matchRecommendedToys(all, hint) : [];
  const recommendedIds = new Set(recommended.map(t => t.id));
  const query = connectedToySearchInput.value.trim().toLowerCase();
  const matchesQuery = item =>
    !query ||
    String(item.label ?? "").toLowerCase().includes(query) ||
    String(item.id ?? "").toLowerCase().includes(query);

  const frag = document.createDocumentFragment();
  frag.append(new Option("None", ""));
  let addedSelected = !spec;

  const appendOption = (parent, item) => {
    const opt = new Option(item.label, String(item.id));
    parent.append(opt);
    if (spec && String(item.id) === spec.toyId) addedSelected = true;
  };

  const filteredCustom = customList.filter(item => matchesQuery(item) || (spec && item.id === spec.toyId));
  if (filteredCustom.length) {
    const grp = document.createElement("optgroup");
    grp.label = "Uploaded & scene .toy";
    for (const item of filteredCustom) appendOption(grp, item);
    frag.append(grp);
  }

  const customIds = new Set(customList.map(item => item.id));
  const filteredRec = recommended.filter(
    item => !customIds.has(item.id) && (matchesQuery(item) || (spec && item.id === spec.toyId)),
  );
  if (filteredRec.length) {
    const grp = document.createElement("optgroup");
    grp.label = "Recommended for this clip";
    for (const item of filteredRec) appendOption(grp, item);
    frag.append(grp);
  }

  const remaining3d = bundled.filter(
    item => item.is3d && !recommendedIds.has(item.id) && (matchesQuery(item) || (spec && item.id === spec.toyId)),
  );
  if (remaining3d.length) {
    const grp = document.createElement("optgroup");
    grp.label = "3D Toyz";
    for (const item of remaining3d) appendOption(grp, item);
    frag.append(grp);
  }

  const remaining2d = bundled.filter(
    item => !item.is3d && !recommendedIds.has(item.id) && (matchesQuery(item) || (spec && item.id === spec.toyId)),
  );
  if (remaining2d.length) {
    const grp = document.createElement("optgroup");
    grp.label = "2D Toyz";
    for (const item of remaining2d) appendOption(grp, item);
    frag.append(grp);
  }

  if (!catalogCache.has(game)) {
    const statusText = catalogLoadingGames.has(game)
      ? `Loading ${GAME_LABELS[game] ?? game} catalog…`
      : catalogErrors.has(game)
        ? catalogErrors.get(game)
        : "Open panel to load built-in Toyz…";
    const noteOpt = new Option(statusText, "");
    noteOpt.disabled = true;
    frag.append(noteOpt);
  }

  if (spec && !addedSelected) {
    const cachedLabel = connectedToyInfoCache.get(`${game}:${spec.toyId}`)?.label ?? spec.toyId;
    frag.append(new Option(cachedLabel, spec.toyId));
  }

  connectedToySelect.replaceChildren(frag);
  connectedToySelect.value = spec ? spec.toyId : "";

  if (hint && !spec) {
    const quickToy = recommended[0] ?? customList[0] ?? null;
    const quickId = quickToy?.id ?? (catalogErrors.has(game) ? "" : (hint.recommendedIds?.[0] ?? ""));
    connectedToyRecommendBar.hidden = false;
    connectedToyHint.textContent = hint.hintLabel;
    connectedToyQuickBtn.dataset.toyId = quickId;
    connectedToyQuickBtn.disabled = !quickId;
    connectedToyQuickBtn.textContent = quickToy?.label
      ? `Connect ${quickToy.label}`
      : "Connect recommended";
  } else {
    connectedToyRecommendBar.hidden = true;
  }

  if (spec) {
    const matchedToy = all.find(item => String(item.id) === spec.toyId);
    const toyLabel = matchedToy?.label
      ?? connectedToyInfoCache.get(`${game}:${spec.toyId}`)?.label
      ?? spec.toyId;
    connectedToyScope.textContent = toyLabel;
    connectedToyPanel.classList.remove("has-hint");
    connectedToyOptions.hidden = false;

    const sockets = toySocketsForGame(game);
    const autoSocketId = resolveAutoToySocket({
      game,
      species,
      clipId,
      toyId: spec.toyId,
      toyLabel,
    });
    const autoSocketDef = sockets.find(s => s.id === autoSocketId);
    const socketOpts = sockets.map(s => {
      if (s.id === "auto" && autoSocketDef) {
        return new Option(`Auto (${autoSocketDef.label})`, "auto");
      }
      return new Option(s.label, s.id);
    });
    connectedToySocketSelect.replaceChildren(...socketOpts);
    connectedToySocketSelect.value = spec.socket;

    syncConnectedToyClipSelect(entry);
    ensureLocalStorePalettes();
    populateItemPaletteSelect(connectedToyPaletteSelect, spec.palette ?? "", false);

    connectedToyXInput.value = String(spec.offsetX);
    connectedToyXValue.textContent = `${spec.offsetX} px`;
    connectedToyYInput.value = String(spec.offsetY);
    connectedToyYValue.textContent = `${spec.offsetY} px`;
    connectedToyScaleInput.value = String(spec.scalePercent);
    connectedToyScaleValue.textContent = `${spec.scalePercent}%`;
    connectedToyAngleInput.value = String(spec.angleDeg);
    connectedToyAngleValue.textContent = `${spec.angleDeg}°`;
    connectedToyFlipCheck.checked = Boolean(spec.flipX);

    connectedToyResetBtn.disabled =
      spec.offsetX === 0 &&
      spec.offsetY === 0 &&
      spec.scalePercent === 100 &&
      spec.angleDeg === 0 &&
      !spec.flipX;
    applyToyAllStepsBtn.hidden = (entry.chain?.length ?? 1) <= 1;
  } else {
    connectedToyOptions.hidden = true;
    if (hint) {
      connectedToyScope.textContent = `${hint.hintLabel} — pick item`;
      connectedToyPanel.classList.add("has-hint");
    } else {
      connectedToyScope.textContent = "None";
      connectedToyPanel.classList.remove("has-hint");
    }
  }
}

function applyConnectedToyToAllSteps() {
  const entry = activePet();
  if (!entry || (entry.chain?.length ?? 1) <= 1) return;
  const game = entry.sessionInfo?.game ?? "petz";
  const src = activeChainStep(entry)?.anim?.connectedToy
    ? normalizeConnectedToySpec(activeChainStep(entry).anim.connectedToy, game)
    : null;
  for (const step of entry.chain) {
    step.anim.connectedToy = src ? { ...src } : null;
  }
  requestPetRender(entry, 0);
}

function syncCutFramesUi(entry) {
  const total = entry?.fullRender?.shots?.length ?? 0;
  const cutList = entry?.anim?.cutFrames ?? [];
  const cutSet = new Set(cutList);
  const keptCount = Math.max(0, total - cutSet.size);
  if (!entry || total <= 1) {
    cutFramesScope.textContent = total === 1 ? "1 frame" : "None cut";
    trimBeforeFrameBtn.disabled = true;
    trimAfterFrameBtn.disabled = true;
    cutCurrentFrameBtn.disabled = true;
    resetCutFramesBtn.hidden = true;
    cutFramesInput.value = "";
    cutFramesInput.disabled = true;
    cutFramesGrid.replaceChildren();
    cutFramesGrid.hidden = true;
    return;
  }
  cutFramesScope.textContent = cutList.length
    ? `${cutList.length} cut (${keptCount} kept)`
    : `${total} frames`;
  const curOrig1 = currentOriginalFrame1(entry);
  const canCutMore = keptCount > 1;
  cutCurrentFrameBtn.disabled = !canCutMore;
  trimBeforeFrameBtn.disabled = curOrig1 <= 1;
  trimAfterFrameBtn.disabled = curOrig1 >= total;
  resetCutFramesBtn.hidden = cutList.length === 0;
  cutFramesInput.disabled = false;
  if (document.activeElement !== cutFramesInput) {
    cutFramesInput.value = formatCutFrameList(cutList);
  }
  cutFramesGrid.hidden = false;
  const buttons = [];
  for (let f = 1; f <= total; f++) {
    const isCut = cutSet.has(f);
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "frame-pill" + (isCut ? " cut" : "") + (f === curOrig1 ? " current" : "");
    pill.dataset.frame = String(f);
    pill.textContent = String(f);
    pill.setAttribute("aria-pressed", String(isCut));
    pill.title = isCut
      ? `Restore frame ${f} (Shift+click for range)`
      : `Cut frame ${f} (Shift+click for range)`;
    pill.onclick = event => {
      const curSet = new Set(entry.anim.cutFrames ?? []);
      const targetCutState = !curSet.has(f);
      let lo = f, hi = f;
      if (event.shiftKey && Number.isInteger(entry.anim.lastClickedCutFrame)) {
        lo = Math.min(f, entry.anim.lastClickedCutFrame);
        hi = Math.max(f, entry.anim.lastClickedCutFrame);
      }
      entry.anim.lastClickedCutFrame = f;
      for (let k = lo; k <= hi; k++) {
        if (targetCutState) curSet.add(k);
        else curSet.delete(k);
      }
      commitEntryCutFrames(entry, [...curSet], { focusOriginalFrame1: f });
    };
    buttons.push(pill);
  }
  cutFramesGrid.replaceChildren(...buttons);
}

function isPetzPairEligible(entry) {
  return Boolean(
    entry?.sessionInfo &&
    (entry.sessionInfo.game ?? "petz") === "petz" &&
    entry.sessionInfo.kind !== "toy" &&
    (entry.sessionInfo.species === "cat" || entry.sessionInfo.species === "dog"),
  );
}

function linkedPartnerOf(entry) {
  if (!entry?.pairLink) return null;
  const partner = pets.find(item => item.id === entry.pairLink.partnerId) ?? null;
  if (!partner || partner.pairLink?.partnerId !== entry.id) return null;
  return partner;
}

function compatiblePairPartnersFor(entry) {
  if (!isPetzPairEligible(entry)) return [];
  return pets.filter(other => other.id !== entry.id && isPetzPairEligible(other));
}

function prepareClipForAllClipsMode(entry) {
  if (!entry?.sessionInfo) return;
  const clipId = entry.anim.clip;
  if (!Number.isInteger(clipId)) return;
  const row = clipRowFor(entry, clipId);
  if (!row) return;
  const query = entry.anim.clipSearch.trim().toLowerCase();
  if (query) {
    const searchable = row.label ? `${row.clip} ${row.label}`.toLowerCase() : String(row.clip);
    if (!searchable.includes(query)) entry.anim.clipSearch = "";
  }
  if (entry.anim.standingOnly && entry.standingSet !== null && !entry.standingSet.has(clipId)) {
    entry.anim.standingOnly = false;
  }
}

function unlinkPetPair(entry, { switchMode = "all", partnerSwitchMode = "all", rerender = false } = {}) {
  if (!entry) return;
  const partner = entry.pairLink ? pets.find(item => item.id === entry.pairLink.partnerId) : null;
  const hadLink = Boolean(entry.pairLink);
  const entryWasWaiting = Boolean(entry.pairLink?.syncPending);
  entry.pairLink = null;
  entry.pendingAutoLinkPartner = false;
  if (entryWasWaiting) entry.anim.paused = false;
  if (entry.fullRender) applyFrameCutsToEntry(entry);
  if (switchMode) {
    for (const st of entry.chain ?? []) {
      st.pairBaseHoldEnd = 0;
      if (st.anim.clipMode === "paired") st.anim.clipMode = switchMode;
    }
    if (entry.anim.clipMode === "paired") entry.anim.clipMode = switchMode;
    if (switchMode === "all") prepareClipForAllClipsMode(entry);
  }
  if (partner && partner.pairLink?.partnerId === entry.id) {
    const partnerWasWaiting = Boolean(partner.pairLink?.syncPending);
    partner.pairLink = null;
    partner.pendingAutoLinkPartner = false;
    if (partnerWasWaiting) partner.anim.paused = false;
    if (partner.fullRender) applyFrameCutsToEntry(partner);
    if (partnerSwitchMode) {
      for (const st of partner.chain ?? []) {
        st.pairBaseHoldEnd = 0;
        if (st.anim.clipMode === "paired") st.anim.clipMode = partnerSwitchMode;
      }
      if (partner.anim.clipMode === "paired") partner.anim.clipMode = partnerSwitchMode;
      if (partnerSwitchMode === "all") prepareClipForAllClipsMode(partner);
    }
    if (rerender) requestPetRender(partner, 0);
  }
  if (hadLink) renderPetList();
}

function configureAnimForPairRole(anim, entry, roleSpec) {
  const total = Math.max(1, clipRowFor(entry, roleSpec.clip)?.frames ?? roleSpec.end ?? 1);
  anim.clipMode = "paired";
  anim.clip = roleSpec.clip;
  anim.trimStart = (roleSpec.start ?? 0) + 1;
  anim.trimEnd = roleSpec.end !== undefined && roleSpec.end < total ? roleSpec.end : null;
  anim.inPlace = Boolean(roleSpec.inPlace);
  anim.motion = "still";
  anim.view = "front";
  anim.customAngles = true;
  anim.customTilt = false;
  anim.customHead = false;
  anim.yawTurn = clampTurn256(roleSpec.yaw);
  anim.pitchTurn = 0;
  anim.rollTurn = 0;
  anim.tiltTurn = 0;
  anim.yaw = Math.max(-180, Math.min(180, turnToDegrees(anim.yawTurn)));
  anim.pitch = 0;
  anim.roll = 0;
  anim.tilt = 0;
  anim.angleSourceUnit = "turn256";
  anim.cutFrames = [];
  anim.cutHistory = [];
  anim.lastClickedCutFrame = null;
  anim.frameOffset = 0;
  anim.paused = false;
  anim.pairedTurnPhase = roleSpec.turnPhase ?? null;
}

function configureEntryForPairRole(entry, roleSpec) {
  configureAnimForPairRole(entry.anim, entry, roleSpec);
  entry.placement.rotation = 0;
  entry.placement.flipX = false;
}

function configureEntryStepsForPairRole(entry, stepSpecs, { pairedActionId, pairedRole }) {
  const specs = Array.isArray(stepSpecs) && stepSpecs.length ? stepSpecs : [];
  if (!specs.length) return;
  const templateAnim = structuredClone((activeChainStep(entry) ?? entry.chain[0])?.anim ?? entry.anim);
  const nextChain = specs.map((spec, idx) => {
    const existing = entry.chain?.[idx] ?? null;
    const stepAnim = structuredClone(templateAnim);
    stepAnim.pairedActionId = pairedActionId;
    stepAnim.pairedRole = pairedRole;
    configureAnimForPairRole(stepAnim, entry, spec);
    const baseHoldEnd = Math.max(0, Math.trunc(Number(spec.holdEnd) || 0));
    const st = existing ?? createChainStep({ anim: stepAnim });
    st.anim = stepAnim;
    st.order = "forward";
    st.repeat = 1;
    st.speed = 1;
    st.holdStart = 0;
    st.holdEnd = baseHoldEnd;
    st.pairBaseHoldEnd = baseHoldEnd;
    st.useStepPlacement = false;
    st.glidePlacement = false;
    st.renderKey = "";
    return st;
  });
  entry.chain = nextChain;
  entry.activeStepIndex = 0;
  entry.chainEndMode = "loop";
  entry.chainStartDelay = 0;
  entry.needsStepCachePrune = true;
  entry.placement.rotation = 0;
  entry.placement.flipX = false;
  entry.anim = nextChain[0].anim;
  syncEntryActiveStepBinding(entry);
  entry.anim.paused = true;
}

function isEntryRenderSettled(entry) {
  return Boolean(entry?.render && !entry.loading && !entry.renderDirty && !entry.renderPending);
}

function enforcePairFrameCountLock(firstEntry, secondEntry) {
  if (!firstEntry?.render?.shots?.length || !secondEntry?.render?.shots?.length) return;
  const lenA = firstEntry.render.shots.length;
  const lenB = secondEntry.render.shots.length;
  if (lenA === lenB) return;
  const shared = Math.max(1, Math.min(lenA, lenB));
  for (const pet of [firstEntry, secondEntry]) {
    if (pet.render.shots.length > shared) {
      pet.render = {
        ...pet.render,
        shots: pet.render.shots.slice(0, shared),
        frameCount: shared,
        ...(Array.isArray(pet.render.chainFrames) ? { chainFrames: pet.render.chainFrames.slice(0, shared) } : {}),
        ...(Array.isArray(pet.render.frameMap) ? { frameMap: pet.render.frameMap.slice(0, shared) } : {}),
        ...(Array.isArray(pet.render.framePlacements) ? { framePlacements: pet.render.framePlacements.slice(0, shared) } : {}),
      };
      if (Array.isArray(pet.keptFrameIndices)) {
        pet.keptFrameIndices = pet.keptFrameIndices.slice(0, shared);
      }
      pet.anim.frameOffset = (((Math.trunc(pet.anim.frameOffset) || 0) % shared) + shared) % shared;
    }
  }
}

function alignPairPositions(entry, { resetSpacing = false, resetTransform = false } = {}) {
  const partner = linkedPartnerOf(entry);
  if (!partner || !entry.render || !partner.render) return false;
  const leader = entry.pairLink.role === "A" ? entry : partner;
  const follower = leader === entry ? partner : entry;
  if (!leader.placement.placed) placePetInitially(leader);
  if (resetSpacing) {
    leader.pairLink.spacingOffset = 0;
    follower.pairLink.spacingOffset = 0;
  }
  if (resetTransform) {
    leader.placement.rotation = 0;
    follower.placement.rotation = 0;
    leader.placement.flipX = false;
    follower.placement.flipX = false;
  }
  const interaction = PAIRED_PETZ_INTERACTIONS.find(item => item.id === leader.pairLink.interactionId);
  const backdrop = activeBackdrop();
  const aligned = computePairedAlignment({
    leaderX: leader.placement.x,
    leaderY: leader.placement.y,
    leaderWidth: leader.render.width,
    followerWidth: follower.render.width,
    leaderScaleX: leader.placement.scaleX ?? leader.placement.scale ?? 1,
    followerScaleX: follower.placement.scaleX ?? follower.placement.scale ?? 1,
    leaderScaleY: leader.placement.scaleY ?? leader.placement.scale ?? 1,
    followerScaleY: follower.placement.scaleY ?? follower.placement.scale ?? 1,
    leaderBounds: leader.render.bounds ?? null,
    followerBounds: follower.render.bounds ?? null,
    sharedOrigin: Boolean(interaction?.sharedOrigin),
    overlapFactor: interaction?.overlapFactor ?? 0,
    spacingOffset: leader.pairLink.spacingOffset ?? 0,
    backdropWidth: backdrop?.width ?? null,
  });
  leader.placement.x = aligned.leaderX;
  leader.placement.y = aligned.leaderY;
  follower.placement.x = aligned.followerX;
  follower.placement.y = aligned.followerY;
  follower.placement.mode = leader.placement.mode;
  follower.placement.placed = true;
  leader.pairLink.spacingOffset = aligned.spacingOffset;
  follower.pairLink.spacingOffset = aligned.spacingOffset;
  return true;
}

function syncPairPlayback(entry, { restartFromZero = false, reference = null } = {}) {
  const partner = linkedPartnerOf(entry);
  if (!partner || !entry.render || !partner.render) return;
  const leader = entry.pairLink.role === "A" ? entry : partner;
  const follower = leader === entry ? partner : entry;
  enforcePairFrameCountLock(leader, follower);
  const count = Math.max(1, leader.render.shots.length);
  if (restartFromZero) {
    const otherPlaying = readyPets().some(
      item => item.id !== leader.id && item.id !== follower.id && !item.anim.paused && item.render.shots.length > 1,
    );
    if (!otherPlaying) {
      frameIndex = 0;
      leader.anim.frameOffset = 0;
      follower.anim.frameOffset = 0;
    } else {
      const startOffset = (((-frameIndex) % count) + count) % count;
      leader.anim.frameOffset = startOffset;
      follower.anim.frameOffset = startOffset;
    }
    leader.anim.paused = false;
    follower.anim.paused = false;
    return;
  }
  const ref = reference === leader || reference === follower ? reference : partner;
  const other = ref === leader ? follower : leader;
  if (ref.anim.paused) {
    const cur = petCurrentFrame(ref) % count;
    ref.anim.frameOffset = cur;
    other.anim.frameOffset = cur;
    other.anim.paused = true;
  } else {
    const off = (((Math.trunc(ref.anim.frameOffset) || 0) % count) + count) % count;
    ref.anim.frameOffset = off;
    other.anim.frameOffset = off;
    other.anim.paused = false;
  }
}

function handleLinkedPairRendered(entry, renderId) {
  const partner = linkedPartnerOf(entry);
  if (!partner) return;
  if (renderId > (entry.pairLink.minRenderId ?? 0) && !entry.renderDirty && !entry.renderPending) {
    entry.pairLink.renderReady = true;
  }
  const waitingForPair =
    entry.pairLink.alignPending ||
    partner.pairLink.alignPending ||
    entry.pairLink.syncPending ||
    partner.pairLink.syncPending;
  if (waitingForPair) {
    if (
      !isEntryRenderSettled(entry) ||
      !isEntryRenderSettled(partner) ||
      !entry.pairLink.renderReady ||
      !partner.pairLink.renderReady
    ) {
      return;
    }
    const shouldAlign = Boolean(entry.pairLink.alignPending || partner.pairLink.alignPending);
    if (shouldAlign) alignPairPositions(entry);
    entry.pairLink.alignPending = false;
    partner.pairLink.alignPending = false;
    entry.pairLink.syncPending = false;
    partner.pairLink.syncPending = false;
    syncPairPlayback(entry, { restartFromZero: true });
    return;
  }
  if (isEntryRenderSettled(entry) && isEntryRenderSettled(partner)) {
    syncPairPlayback(entry, { restartFromZero: false, reference: partner });
  }
}

function applySoloPairInteraction(entry, interactionId, { preferredRole = "A" } = {}) {
  if (!isPetzPairEligible(entry)) return false;
  const hadLink = Boolean(entry.pairLink);
  if (hadLink) {
    unlinkPetPair(entry, { switchMode: null, partnerSwitchMode: "all" });
    if ((entry.chain?.length ?? 0) > 1) {
      const keep = entry.chain[0];
      keep.useStepPlacement = false;
      keep.glidePlacement = false;
      keep.holdEnd = 0;
      keep.pairBaseHoldEnd = 0;
      entry.chain = [keep];
      entry.activeStepIndex = 0;
      entry.needsStepCachePrune = true;
      syncEntryActiveStepBinding(entry);
    }
  }
  const available = pairedInteractionsForSoloSpecies(entry.sessionInfo.species);
  if (!available.length) return false;
  const targetId = available.some(a => a.id === interactionId) ? interactionId : available[0].id;
  const resolved = resolveSoloPairedInteraction(targetId, entry.sessionInfo.species, preferredRole);
  if (!resolved) return false;
  entry.anim.pairedActionId = resolved.interaction.id;
  entry.anim.pairedRole = resolved.role;
  configureEntryForPairRole(entry, resolved.spec);
  renderPetList();
  requestPetRender(entry, 0);
  return true;
}

function applyPairInteraction(firstEntry, secondEntry, interactionId, {
  preferredFirstRole = "A",
  spacingOffset = 0,
  alignPositions = true,
} = {}) {
  if (!isPetzPairEligible(firstEntry) || !isPetzPairEligible(secondEntry) || firstEntry.id === secondEntry.id) {
    return false;
  }
  const resolved = resolvePairedInteractionRoles(
    interactionId,
    firstEntry.sessionInfo.species,
    secondEntry.sessionInfo.species,
    preferredFirstRole,
  );
  if (!resolved) return false;

  if (firstEntry.pairLink && firstEntry.pairLink.partnerId !== secondEntry.id) {
    unlinkPetPair(firstEntry, { switchMode: null, partnerSwitchMode: "all" });
  }
  if (secondEntry.pairLink && secondEntry.pairLink.partnerId !== firstEntry.id) {
    unlinkPetPair(secondEntry, { switchMode: null, partnerSwitchMode: "all" });
  }

  const spacing = clampPairSpacing(spacingOffset);
  const minRenderId = requestSeq;
  firstEntry.pairLink = {
    partnerId: secondEntry.id,
    interactionId: resolved.interaction.id,
    role: resolved.firstRole,
    spacingOffset: spacing,
    alignPending: alignPositions,
    syncPending: true,
    minRenderId,
    renderReady: false,
  };
  secondEntry.pairLink = {
    partnerId: firstEntry.id,
    interactionId: resolved.interaction.id,
    role: resolved.secondRole,
    spacingOffset: spacing,
    alignPending: alignPositions,
    syncPending: true,
    minRenderId,
    renderReady: false,
  };

  // Configure all synchronized turns and hold both pets at frame 0 until fresh renders settle.
  configureEntryStepsForPairRole(firstEntry, resolved.firstSteps, {
    pairedActionId: resolved.interaction.id,
    pairedRole: resolved.firstRole,
  });
  configureEntryStepsForPairRole(secondEntry, resolved.secondSteps, {
    pairedActionId: resolved.interaction.id,
    pairedRole: resolved.secondRole,
  });

  renderPetList();
  requestPetRender(firstEntry, 0);
  requestPetRender(secondEntry, 0);
  return true;
}

function syncPairedPickerUi(entry) {
  if (!entry || entry.anim.clipMode !== "paired" || !isPetzPairEligible(entry)) {
    pairedPicker.hidden = true;
    return;
  }
  pairedPicker.hidden = false;
  pairedControls.hidden = false;

  const candidates = compatiblePairPartnersFor(entry);
  const existingPartner = linkedPartnerOf(entry);
  const partnerOptions = [
    new Option("Alone (no partner)", ""),
    ...candidates.map(other => {
      const idx = pets.findIndex(p => p.id === other.id) + 1;
      const otherLinked = linkedPartnerOf(other);
      const tag = otherLinked && otherLinked.id !== entry.id ? " · linked" : "";
      return new Option(`${idx} · ${other.name} (${other.sessionInfo.species}${tag})`, String(other.id));
    }),
  ];
  pairedPartnerSelect.replaceChildren(...partnerOptions);
  pairedPartnerSelect.value = existingPartner && candidates.some(c => c.id === existingPartner.id)
    ? String(existingPartner.id)
    : "";

  const actions = existingPartner
    ? pairedInteractionsForSpecies(entry.sessionInfo.species, existingPartner.sessionInfo.species)
    : pairedInteractionsForSoloSpecies(entry.sessionInfo.species);
  pairedActionSelect.replaceChildren(...actions.map(item => new Option(item.label, item.id)));
  const wantedActionId = existingPartner
    ? entry.pairLink?.interactionId
    : entry.anim.pairedActionId;
  const activeInteractionId = actions.some(a => a.id === wantedActionId)
    ? wantedActionId
    : (actions[0]?.id ?? "");
  if (activeInteractionId) pairedActionSelect.value = activeInteractionId;

  const isLinked = Boolean(existingPartner);
  pairedSpacingRow.hidden = !isLinked;
  pairedSpacingInput.disabled = !isLinked;
  const spacing = isLinked ? clampPairSpacing(entry.pairLink?.spacingOffset ?? 0) : 0;
  pairedSpacingInput.value = String(spacing);
  pairedSpacingValue.textContent = spacing > 0 ? `+${spacing} px` : `${spacing} px`;

  const canSwap = isLinked
    ? Boolean(resolvePairedInteractionRoles(activeInteractionId, entry.sessionInfo.species, existingPartner.sessionInfo.species, entry.pairLink.role)?.canSwap)
    : Boolean(resolveSoloPairedInteraction(activeInteractionId, entry.sessionInfo.species, entry.anim.pairedRole ?? "A")?.canSwap);
  pairedSwapBtn.disabled = !canSwap;
  pairedSyncBtn.hidden = !isLinked;
  pairedUnlinkBtn.hidden = !isLinked;

  pairedDuplicateBtn.hidden = isLinked || candidates.length > 0 || pets.length >= IMAGE_LIMITS.maxPets || (!entry.file && !entry.catalogSpec);

  const roleLabel = (isLinked ? entry.pairLink.role : (entry.anim.pairedRole ?? "A")) === "A"
    ? "Initiator"
    : "Responder";
  pairedHint.hidden = false;
  if (isLinked) {
    pairedHint.textContent = `Role: ${roleLabel} with ${existingPartner.name}`;
  } else if (candidates.length > 0) {
    pairedHint.textContent = `Playing solo (Role: ${roleLabel}) — pick a Partner above to link.`;
  } else {
    pairedHint.textContent = `Playing solo (Role: ${roleLabel}) — add another Petz dog or cat, or duplicate this pet to link.`;
  }
}

function addPets(fileList) {
  const files = [...(fileList ?? [])].filter(Boolean);
  if (!files.length) return;
  ensureLocalStorePalettes();

  const clothFiles = [];
  const breedFiles = [];
  const bmpFiles = [];
  const paletteOnlyFiles = [];
  const jsonPoseFiles = [];
  const setupZipCandidates = [];
  const sceneFiles = [];
  for (const file of files) {
    if (/\.clo(?:\.json|\.zip)?$/i.test(file.name)) clothFiles.push(file);
    else if (/\.(?:cat|dog|bunny|pig)(?:\.json|\.zip)?$/i.test(file.name)) breedFiles.push(file);
    else if (/\.palette\.json$/i.test(file.name) || /\.act$/i.test(file.name)) paletteOnlyFiles.push(file);
    else if (/\.bmp$/i.test(file.name)) bmpFiles.push(file);
    else if (/\.(?:pet\.json|baby\.json|egg\.json|toy\.json|toy\.zip)$/i.test(file.name)) sceneFiles.push(file);
    else if (/\.breed\.zip$/i.test(file.name)) breedFiles.push(file);
    else if (/\.zip$/i.test(file.name)) setupZipCandidates.push(file);
    else if (/\.json$/i.test(file.name)) jsonPoseFiles.push(file);
    else sceneFiles.push(file);
  }
  if (clothFiles.length) uploadClothFiles(clothFiles);
  if (paletteOnlyFiles.length) uploadPaletteFiles(paletteOnlyFiles, "hex");
  if (bmpFiles.length) uploadSessionTextures(bmpFiles, { alsoRegisterPalettes: true });
  if (jsonPoseFiles.length || setupZipCandidates.length) {
    void importSetupFiles([...setupZipCandidates, ...jsonPoseFiles], {
      applyFirstToActive: Boolean(!sceneFiles.length && activePet()?.sessionInfo),
    });
    if (!sceneFiles.length && !clothFiles.length && !paletteOnlyFiles.length && !bmpFiles.length && !breedFiles.length) return;
  }

  let lastAdded = null;
  const addedHexEntries = [];
  for (const file of sceneFiles) {
    if (pets.length >= IMAGE_LIMITS.maxPets) break;
    const isHexCharacter = /\.(?:pet(?:\.json)?|baby(?:\.json)?|ini|egg\.json)$/i.test(file.name);
    const entry = createSceneEntry({
      file,
      sourceName: file.name,
      name: file.name.replace(/\.(?:pet(?:\.json)?|baby(?:\.json)?|ini|egg\.json|toy(?:\.json|\.zip)?)$/i, "") || "Pet",
      expectedSupportsHex: isHexCharacter,
    });
    if (isHexCharacter) addedHexEntries.push(entry);
    pets.push(entry);
    lastAdded = entry;
  }

  if (addedHexEntries.length) {
    for (const hexEntry of addedHexEntries) {
      if (breedFiles.length === 1 && /\.pet$/i.test(hexEntry.file?.name ?? "")) {
        hexEntry.hex.breed = breedFiles[0];
      }
      if (bmpFiles.length) {
        hexEntry.hex.textures = mergeTextureFiles(hexEntry.hex.textures, bmpFiles);
      }
    }
  } else if (!sceneFiles.length && (bmpFiles.length || breedFiles.length)) {
    const current = activePet();
    const canAttachHex = current && (
      current.sessionInfo ? current.sessionInfo.supportsHex !== false : current.expectedSupportsHex !== false
    );
    if (canAttachHex) {
      const caps = entryHexCapabilities(current);
      if (breedFiles.length && caps.breed) current.hex.breed = breedFiles[0];
      if (bmpFiles.length && caps.textures) attachTexturesToPet(current, bmpFiles, { alsoRegisterPalettes: true });
      syncHexControls(current);
      rebuildPet(current);
    } else if (bmpFiles.length && !pets.length) {
      showMessage(
        `Loaded ${bmpFiles.length} texture ${bmpFiles.length === 1 ? "file" : "files"} for this session. Choose a character or toy file next.`,
      );
    }
  }

  for (const entry of pets) {
    if (sceneFiles.includes(entry.file)) rebuildPet(entry);
  }
  if (lastAdded) {
    activePetId = lastAdded.id;
    renderPetList();
    syncControlsFromActivePet();
  }
}

function addCatalogActorFromUi() {
  if (pets.length >= IMAGE_LIMITS.maxPets) return;
  ensureLocalStorePalettes();
  const game = catalogGameSelect.value || "petz";
  const kind = catalogKindSelect.value || "character";
  const item = selectedCatalogItem();
  if (!item) return;

  let seed;
  if (!catalogSeedRow.hidden && catalogSeedInput.value.trim() !== "") {
    const parsed = Number(catalogSeedInput.value.trim());
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 999999) {
      seedWarningActive = true;
      setCatalogStatus("Enter a variation seed from 1 to 999999, or leave it blank.", true);
      return;
    }
    seed = parsed;
  }
  seedWarningActive = false;
  setCatalogStatus("");

  const littleOne = game === "oddballz" && kind === "character" && Boolean(item.hasLittleOne && catalogLittleOneInput.checked);
  const displayName = littleOne ? `${item.label} (Little one)` : item.label;
  const catalogSpec = {
    game,
    kind,
    itemId: item.id ?? item.code,
    breedId: game === "petz" && kind === "character" ? item.id : undefined,
    code: game === "oddballz" && kind === "character" ? (item.code ?? item.id) : undefined,
    babyId: game === "babyz" && kind === "character" ? item.id : undefined,
    toyId: kind === "toy" ? item.id : undefined,
    littleOne,
    ...(seed !== undefined ? { seed } : {}),
    name: displayName,
  };
  const entry = createSceneEntry({
    catalogSpec,
    sourceName: `${GAME_LABELS[game] ?? game} · ${displayName}`,
    name: displayName,
    expectedSupportsHex: kind === "character",
  });
  pets.push(entry);
  activePetId = entry.id;
  rebuildPet(entry);
  renderPetList();
  syncControlsFromActivePet();
}

async function decodeUploadedImage(file) {
  if (!file.size || file.size > IMAGE_LIMITS.maxBackgroundBytes) {
    throw RangeError("Choose an image no larger than 64 MB.");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  let sourceWidth, sourceHeight, sourceRgba = null, bitmap = null;
  if (browserPictureJxlFile(bytes)) {
    const decoded = await browserPictureKeeper().chosen(bytes);
    if (!decoded?.rgba) throw Error("Couldn’t decode that JPEG XL image.");
    sourceWidth = decoded.width;
    sourceHeight = decoded.height;
    sourceRgba = decoded.rgba;
  } else {
    bitmap = await createImageBitmap(file);
    sourceWidth = bitmap.width;
    sourceHeight = bitmap.height;
  }
  try {
    const fitted = fitBackgroundSize(sourceWidth, sourceHeight, IMAGE_LIMITS.maxBackgroundSide);
    let rgba;
    if (sourceRgba && !fitted.scaled) {
      rgba = new Uint8ClampedArray(sourceRgba.buffer, sourceRgba.byteOffset, sourceRgba.byteLength).slice();
    } else {
      const tmp = document.createElement("canvas");
      tmp.width = fitted.width;
      tmp.height = fitted.height;
      const tctx = tmp.getContext("2d");
      if (sourceRgba) {
        const srcCanvas = document.createElement("canvas");
        srcCanvas.width = sourceWidth;
        srcCanvas.height = sourceHeight;
        srcCanvas.getContext("2d").putImageData(
          new ImageData(new Uint8ClampedArray(sourceRgba.buffer, sourceRgba.byteOffset, sourceRgba.byteLength), sourceWidth, sourceHeight),
          0,
          0,
        );
        tctx.drawImage(srcCanvas, 0, 0, fitted.width, fitted.height);
      } else {
        tctx.drawImage(bitmap, 0, 0, fitted.width, fitted.height);
      }
      rgba = new Uint8ClampedArray(tctx.getImageData(0, 0, fitted.width, fitted.height).data);
    }
    let hasAlpha = false;
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] < 255) { hasAlpha = true; break; }
    }
    return { name: file.name, width: fitted.width, height: fitted.height, rgba, hasAlpha, scaled: fitted.scaled };
  } finally {
    bitmap?.close();
  }
}

async function selectBackgroundImage(file) {
  if (!file) return;
  bgImageStatus.textContent = "Loading background picture…";
  bgImageStatus.classList.remove("error");
  bgImageStatus.hidden = false;
  try {
    bgImage = await decodeUploadedImage(file);
    bgImageName.textContent = `${bgImage.name} (${bgImage.width} × ${bgImage.height})`;
    removeBgImage.hidden = false;
    bgImageStatus.hidden = true;
    backgroundSelect.value = "image";
    syncBackgroundControls();
    arrangePetsForBackground("image");
    refreshScene();
  } catch (error) {
    bgImageStatus.textContent = error?.message || "Couldn’t open that picture. Try a PNG, JPEG, WebP, BMP or JPEG XL file.";
    bgImageStatus.classList.add("error");
    bgImageStatus.hidden = false;
  }
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = filename;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function exportStem() {
  const loaded = readyPets();
  if (loaded.length === 1) {
    if ((loaded[0].chain?.length ?? 1) > 1 && selectedFormat() === "gif") {
      return `${sanitizeStem(loaded[0].file?.name ?? loaded[0].name)}-chain-${loaded[0].chain.length}steps`;
    }
    const clipCfg = activeClipConfig(loaded[0]);
    return `${sanitizeStem(loaded[0].file?.name ?? loaded[0].name)}-${clipCfg?.label ?? "image"}`;
  }
  return loaded.slice(0, 3).map(entry => sanitizeStem(entry.file?.name ?? entry.name)).join("-") || "image-maker";
}

function canvasPointerCoords(event) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: 0, y: 0 };
  return {
    x: ((event.clientX - rect.left) * canvas.width) / rect.width,
    y: ((event.clientY - rect.top) * canvas.height) / rect.height,
  };
}

function updateCanvasHoverCursor(event) {
  if (dragState || !canTransformPets()) {
    canvas.style.removeProperty("cursor");
    return;
  }
  const { rect, hitRadius, stemLength, margin } = canvasOverlayMetrics();
  if (!rect.width || !rect.height) return;
  const pt = canvasPointerCoords(event);
  const activeBox = activePetId !== null ? lastHitBoxes.find(item => item.id === activePetId) : null;
  if (activeBox) {
    const handle = hitTestSelectionHandle(activeBox, pt.x, pt.y, {
      hitRadius,
      stemLength,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      margin,
      allowMove: canMovePets(),
    });
    if (handle) {
      canvas.style.cursor = handle.cursor;
      return;
    }
  }
  const hitId = hitTestPet(lastHitBoxes, pt.x, pt.y);
  if (hitId !== null) {
    canvas.style.cursor = canMovePets() ? "grab" : "pointer";
  } else {
    canvas.style.cursor = "default";
  }
}

canvas.addEventListener("pointerdown", event => {
  if (!canTransformPets() || event.button > 0) return;
  const { rect, hitRadius, stemLength, margin } = canvasOverlayMetrics();
  if (!rect.width || !rect.height) return;
  const pt = canvasPointerCoords(event);
  const originX = sceneMetrics?.originX ?? 0;
  const originY = sceneMetrics?.originY ?? 0;
  const clientToSceneX = canvas.width / rect.width;
  const clientToSceneY = canvas.height / rect.height;
  const startPointerSceneX = pt.x + originX;
  const startPointerSceneY = pt.y + originY;

  const activeBox = activePetId !== null ? lastHitBoxes.find(item => item.id === activePetId) : null;
  const handle = activeBox
    ? hitTestSelectionHandle(activeBox, pt.x, pt.y, {
        hitRadius,
        stemLength,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        margin,
        allowMove: canMovePets(),
      })
    : null;

  if (handle) {
    const entry = activePet();
    if (!entry?.render) return;
    event.preventDefault();
    focusPreviewOnEditableStepFrame(entry);
    const targetPl = editablePlacementFor(entry) ?? entry.placement;
    const bounds = entry.render.bounds;
    const bw = Math.max(1, bounds.right - bounds.left);
    const bh = Math.max(1, bounds.bottom - bounds.top);
    const startScaleX = targetPl.scaleX ?? targetPl.scale ?? 1;
    const startScaleY = targetPl.scaleY ?? targetPl.scale ?? 1;
    const startRotation = normalizeRotation(targetPl.rotation ?? 0);
    const centerX = targetPl.x;
    const centerY = targetPl.y - (bh * startScaleY) / 2;
    const startPointerAngle = (Math.atan2(startPointerSceneY - centerY, startPointerSceneX - centerX) * 180) / Math.PI;
    dragState = {
      mode: handle.id === "rotate" ? "rotate" : "resize",
      handleId: handle.id,
      cursor: handle.id === "rotate" ? "grabbing" : handle.cursor,
      pointerId: event.pointerId,
      petId: entry.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      clientToSceneX,
      clientToSceneY,
      startPointerSceneX,
      startPointerSceneY,
      startX: targetPl.x,
      startY: targetPl.y,
      startScaleX,
      startScaleY,
      startRotation,
      currentRotation: startRotation,
      boundsWidth: bw,
      boundsHeight: bh,
      centerX,
      centerY,
      startPointerAngle,
    };
    canvas.style.cursor = dragState.cursor;
    canvas.classList.add("dragging");
    canvas.setPointerCapture?.(event.pointerId);
    return;
  }

  const hitId = hitTestPet(lastHitBoxes, pt.x, pt.y);
  if (hitId === null) return;
  event.preventDefault();
  selectActivePet(hitId);
  if (!canMovePets()) return;
  const entry = activePet();
  if (!entry) return;
  focusPreviewOnEditableStepFrame(entry);
  const targetPl = editablePlacementFor(entry) ?? entry.placement;
  const partner = linkedPartnerOf(entry);
  dragState = {
    mode: "move",
    pointerId: event.pointerId,
    petId: hitId,
    startClientX: event.clientX,
    startClientY: event.clientY,
    clientToSceneX,
    clientToSceneY,
    startX: targetPl.x,
    startY: targetPl.y,
    partnerId: partner?.id ?? null,
    partnerStartX: partner?.placement.x ?? 0,
    partnerStartY: partner?.placement.y ?? 0,
  };
  canvas.style.cursor = "grabbing";
  canvas.classList.add("dragging");
  canvas.setPointerCapture?.(event.pointerId);
});

canvas.addEventListener("pointermove", event => {
  if (!dragState) {
    updateCanvasHoverCursor(event);
    return;
  }
  if (event.pointerId !== dragState.pointerId) return;
  const entry = pets.find(item => item.id === dragState.petId);
  if (!entry?.render) return;
  const targetPl = editablePlacementFor(entry) ?? entry.placement;

  const sceneDx = (event.clientX - dragState.startClientX) * dragState.clientToSceneX;
  const sceneDy = (event.clientY - dragState.startClientY) * dragState.clientToSceneY;

  if (dragState.mode === "move") {
    const backdrop = activeBackdrop();
    const partner = dragState.partnerId !== null ? linkedPartnerOf(entry) : null;
    if (partner && partner.id === dragState.partnerId) {
      const syA = entry.placement.scaleY ?? entry.placement.scale ?? 1;
      const syB = partner.placement.scaleY ?? partner.placement.scale ?? 1;
      const maxOverflow = Math.max(
        Math.round((entry.render.height * syA) / 2),
        partner.render ? Math.round((partner.render.height * syB) / 2) : 0,
      );
      const { dx, dy } = clampPairMoveDelta({
        startLeaderX: dragState.startX,
        startLeaderY: dragState.startY,
        startFollowerX: dragState.partnerStartX,
        startFollowerY: dragState.partnerStartY,
        dx: sceneDx,
        dy: sceneDy,
        backdropWidth: backdrop?.width ?? null,
        backdropHeight: backdrop?.height ?? null,
        maxBottomOverflow: maxOverflow,
      });
      entry.placement.x = Math.round(dragState.startX + dx);
      entry.placement.y = Math.round(dragState.startY + dy);
      partner.placement.x = Math.round(dragState.partnerStartX + dx);
      partner.placement.y = Math.round(dragState.partnerStartY + dy);
    } else {
      let nx = Math.round(dragState.startX + sceneDx);
      let ny = Math.round(dragState.startY + sceneDy);
      if (backdrop) {
        const sy = targetPl.scaleY ?? targetPl.scale ?? 1;
        nx = Math.max(0, Math.min(backdrop.width, nx));
        ny = Math.max(0, Math.min(backdrop.height + Math.round((entry.render.height * sy) / 2), ny));
      }
      targetPl.x = nx;
      targetPl.y = ny;
    }
  } else if (dragState.mode === "resize") {
    const pointerSceneX = dragState.startPointerSceneX + sceneDx;
    const pointerSceneY = dragState.startPointerSceneY + sceneDy;
    const next = computeResizedPlacement(
      {
        x: dragState.startX,
        y: dragState.startY,
        scaleX: dragState.startScaleX,
        scaleY: dragState.startScaleY,
        rotation: dragState.startRotation,
        boundsWidth: dragState.boundsWidth,
        boundsHeight: dragState.boundsHeight,
      },
      dragState.handleId,
      pointerSceneX,
      pointerSceneY,
      { freeAspect: event.shiftKey, fromCenter: event.altKey },
    );
    targetPl.scaleX = next.scaleX;
    targetPl.scaleY = next.scaleY;
    targetPl.scale = next.scale;
    if (canMovePets()) {
      targetPl.x = next.x;
      targetPl.y = next.y;
    }
    if (linkedPartnerOf(entry)) alignPairPositions(entry);
  } else if (dragState.mode === "rotate") {
    const pointerSceneX = dragState.startPointerSceneX + sceneDx;
    const pointerSceneY = dragState.startPointerSceneY + sceneDy;
    const nextAngle = computeRotatedAngle(
      dragState,
      pointerSceneX,
      pointerSceneY,
      { snap: event.shiftKey },
    );
    dragState.currentRotation = nextAngle;
    targetPl.rotation = nextAngle;
  }

  commitEditablePlacementUpdate(entry);
  syncPlacementControls();
  drawSceneFrame(frameIndex);
  updateDimensionsAndScale();
});

function endDrag(event) {
  if (!dragState || (event && event.pointerId !== dragState.pointerId)) return;
  canvas.releasePointerCapture?.(dragState.pointerId);
  canvas.classList.remove("dragging");
  dragState = null;
  if (event && event.type === "pointerup") updateCanvasHoverCursor(event);
  else canvas.style.removeProperty("cursor");
}
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
canvas.addEventListener("pointerleave", () => {
  if (!dragState) canvas.style.removeProperty("cursor");
});

petInput.onchange = event => {
  addPets(event.target.files);
  event.target.value = "";
};
drop.ondragover = event => {
  if (pets.length >= IMAGE_LIMITS.maxPets) return;
  event.preventDefault();
  drop.classList.add("over");
};
drop.ondragleave = () => drop.classList.remove("over");
drop.ondrop = event => {
  event.preventDefault();
  drop.classList.remove("over");
  addPets(event.dataTransfer.files);
};

duplicatePetBtn.onclick = duplicateActivePet;
moveBackBtn.onclick = () => { if (activePetId !== null) movePetLayer(activePetId, -1); };
moveFrontBtn.onclick = () => { if (activePetId !== null) movePetLayer(activePetId, 1); };
clearPetsBtn.onclick = clearAllPets;

clothesPanel.addEventListener("toggle", () => {
  if (clothesPanel.open) ensureClothesCatalog(activeClothesGame());
});
clearClothesBtn.onclick = () => {
  const entry = activePet();
  if (!entry || !entry.clothes.length) return;
  entry.clothes = [];
  entry.clothesInitialized = true;
  entry.clothesSlug = "";
  syncClothesUi();
  requestPetRender(entry, 0);
};
clothUploadInput.onchange = event => {
  uploadClothFiles(event.target.files);
  event.target.value = "";
};
clothPaletteUploadInput.onchange = event => {
  uploadPaletteFiles(event.target.files, "cloth");
  event.target.value = "";
};
coatPaletteUploadInput.onchange = event => {
  uploadPaletteFiles(event.target.files, "coat");
  event.target.value = "";
};
coatPaletteSelect.onchange = () => {
  const entry = activePet();
  const mode = entry?.sessionInfo?.paintConfig?.mode;
  if (!entry || (mode !== "petz" && mode !== "oddballz" && mode !== "babyz")) return;
  entry.coatPalette = coatPaletteSelect.value;
  const hadHexFile = Boolean(entry.hex.palette);
  if (hadHexFile) {
    entry.hex.palette = null;
    paletteInput.value = "";
  }
  syncBodyPaintControls(entry);
  syncHexControls(entry);
  if (hadHexFile) {
    rebuildPet(entry);
  } else {
    requestPetRender(entry, 0);
  }
};
if (hexPaletteSelect) {
  hexPaletteSelect.onchange = () => {
    const entry = activePet();
    if (!supportsCharacterPalette(entry)) return;
    entry.coatPalette = hexPaletteSelect.value;
    const hadHexFile = Boolean(entry.hex.palette);
    if (hadHexFile) {
      entry.hex.palette = null;
      paletteInput.value = "";
    }
    syncHexControls(entry);
    syncBodyPaintControls(entry);
    if (hadHexFile) {
      rebuildPet(entry);
    } else {
      requestPetRender(entry, 0);
    }
  };
}
toyPaletteUploadInput.onchange = event => {
  uploadPaletteFiles(event.target.files, "toy");
  event.target.value = "";
};
toyPaletteSelect.onchange = () => {
  const entry = activePet();
  if (!entry?.sessionInfo?.supportsItemPalette) return;
  entry.itemPalette = { ...(entry.itemPalette ?? { addballz: ":same" }), palette: toyPaletteSelect.value };
  syncItemPaletteControls(entry);
  requestPetRender(entry, 0);
};
toyAddballzSelect.onchange = () => {
  const entry = activePet();
  if (!entry?.sessionInfo?.supportsAddballzPalette) return;
  entry.itemPalette = { ...(entry.itemPalette ?? { palette: "" }), addballz: toyAddballzSelect.value };
  syncItemPaletteControls(entry);
  requestPetRender(entry, 0);
};

function applyAllPartsPaint(entry, rawVal, debounceMs = 0) {
  const config = effectivePaintConfig(entry);
  if (!config?.parts?.length) return;
  const targetMap = activePaintMap(entry);
  for (const part of config.parts) {
    if (rawVal === "") delete targetMap[part.id];
    else targetMap[part.id] = rawVal;
  }
  syncBodyPaintControls(entry);
  if (rawVal === "") {
    paintAllSelect.value = "";
  } else if (typeof rawVal === "string" && rawVal.startsWith("#")) {
    paintAllSelect.value = "custom";
    paintAllCustom.value = rawVal;
    paintAllCustom.hidden = false;
    updatePaintSwatchForValue(paintAllSwatch, config, rawVal, rawVal);
  } else {
    paintAllSelect.value = String(rawVal);
    updatePaintSwatchForValue(paintAllSwatch, config, rawVal);
  }
  requestPetRender(entry, debounceMs);
}

paintAllSelect.onchange = () => {
  const entry = activePet();
  if (!entry?.sessionInfo?.supportsPaint) return;
  if (paintAllSelect.value === "") return;
  if (paintAllSelect.value === "custom") {
    paintAllCustom.hidden = false;
    applyAllPartsPaint(entry, paintAllCustom.value, 0);
  } else {
    paintAllCustom.hidden = true;
    applyAllPartsPaint(entry, Number(paintAllSelect.value), 0);
  }
};
paintAllCustom.oninput = () => {
  const entry = activePet();
  if (!entry?.sessionInfo?.supportsPaint) return;
  applyAllPartsPaint(entry, paintAllCustom.value, 100);
};
paintAllCustom.onchange = () => {
  const entry = activePet();
  if (!entry?.sessionInfo?.supportsPaint) return;
  applyAllPartsPaint(entry, paintAllCustom.value, 0);
};
paintShiftInput.onchange = () => {
  const entry = activePet();
  if (!entry?.sessionInfo?.supportsPaint) return;
  entry.bodyPaint ??= { groups: {}, areas: {}, shift: false };
  entry.bodyPaint.shift = paintShiftInput.checked;
  syncBodyPaintSummaryAndMeta(entry);
  requestPetRender(entry, 0);
};
resetPaintButton.onclick = () => {
  const entry = activePet();
  if (!entry?.sessionInfo?.supportsPaint) return;
  const hadHexPalette = Boolean(entry.hex?.palette);
  entry.coatPalette = "";
  if (hadHexPalette) {
    entry.hex.palette = null;
    paletteInput.value = "";
  }
  entry.bodyPaint = { groups: {}, areas: {}, shift: false };
  syncBodyPaintControls(entry);
  syncHexControls(entry);
  if (hadHexPalette) {
    rebuildPet(entry);
  } else {
    requestPetRender(entry, 0);
  }
};
clothCategorySelect.onchange = () => syncClothesUi();
clothSearchInput.oninput = () => syncClothesUi();

catalogDetails.addEventListener("toggle", () => {
  if (catalogDetails.open) ensureCatalogLoaded(catalogGameSelect.value || "petz");
});
catalogGameSelect.onchange = () => {
  seedWarningActive = false;
  renderedCatalogSelectKey = "";
  ensureCatalogLoaded(catalogGameSelect.value || "petz");
  syncCatalogControls();
  if (!activePet()) syncClothesUi();
};
catalogKindSelect.onchange = () => {
  seedWarningActive = false;
  renderedCatalogSelectKey = "";
  ensureCatalogLoaded(catalogGameSelect.value || "petz");
  syncCatalogControls();
};
catalogItemSelect.onchange = () => {
  seedWarningActive = false;
  setCatalogStatus("");
  syncCatalogItemModifiers();
};
catalogSeedInput.oninput = () => {
  if (seedWarningActive) {
    seedWarningActive = false;
    setCatalogStatus("");
  }
};
addCatalogBtn.onclick = addCatalogActorFromUi;

hexRows[0].remove.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.breed = null;
  breedInput.value = "";
  syncHexControls(entry);
  rebuildPet(entry);
};
hexRows[1].remove.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.palette = null;
  entry.coatPalette = "";
  paletteInput.value = "";
  syncHexControls(entry);
  syncBodyPaintControls(entry);
  rebuildPet(entry);
};
hexRows[2].remove.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  const previous = [...entry.hex.textures];
  entry.hex.textures = [];
  texturesInput.value = "";
  releaseRemovedPetTextures(entry, previous);
  syncHexControls(entry);
  rebuildPet(entry);
};

breedInput.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.breed = breedInput.files[0] ?? null;
  breedInput.value = "";
  syncHexControls(entry);
  rebuildPet(entry);
};
paletteInput.onchange = () => {
  const entry = activePet();
  const chosenFiles = [...(paletteInput.files ?? [])].filter(Boolean);
  paletteInput.value = "";
  if (!chosenFiles.length) return;
  if (!entry) {
    uploadPaletteFiles(chosenFiles, "hex");
    return;
  }
  const primaryFile = chosenFiles[0];
  entry.hex.palette = primaryFile;
  entry.coatPalette = "";
  for (const file of chosenFiles) {
    if (!isSupportedPaletteFileName(file.name)) continue;
    activePaletteStatusTarget = "hex";
    const id = ++requestSeq;
    pendingPalettePayloads.set(id, { file });
    if (file === primaryFile) pendingHexPalettePetById.set(id, entry.id);
    ensureWorker().postMessage({ type: "addCustomPalette", id });
  }
  syncHexControls(entry);
  syncBodyPaintControls(entry);
  rebuildPet(entry);
};
texturesInput.onchange = () => {
  const entry = activePet();
  const chosen = [...texturesInput.files];
  texturesInput.value = "";
  if (!chosen.length) return;
  if (!entry) {
    uploadSessionTextures(chosen);
    return;
  }
  attachTexturesToPet(entry, chosen);
  syncHexControls(entry);
  rebuildPet(entry);
};
hex.ondragover = event => {
  event.preventDefault();
};
hex.ondrop = event => {
  event.preventDefault();
  const entry = activePet();
  const files = [...(event.dataTransfer?.files ?? [])].filter(Boolean);
  if (!files.length) return;
  const breeds = files.filter(f => /\.(?:cat|dog|bunny|pig)(?:\.json|\.zip)?$/i.test(f.name));
  const paletteOnly = files.filter(f => /\.(?:palette\.json|act)$/i.test(f.name));
  const bmps = files.filter(f => /\.bmp$/i.test(f.name));
  if (!entry) {
    if (paletteOnly.length) uploadPaletteFiles(paletteOnly, "hex");
    if (bmps.length) uploadSessionTextures(bmps, { alsoRegisterPalettes: true });
    return;
  }
  const caps = entryHexCapabilities(entry);
  let changed = false;
  if (breeds.length && caps.breed) {
    entry.hex.breed = breeds[0];
    changed = true;
  }
  if (paletteOnly.length) {
    if (entry.sessionInfo?.supportsItemPalette) {
      uploadPaletteFiles(paletteOnly, "toy");
    } else if (caps.palette) {
      entry.hex.palette = paletteOnly[0];
      entry.coatPalette = "";
      for (const file of paletteOnly) {
        activePaletteStatusTarget = "hex";
        const id = ++requestSeq;
        pendingPalettePayloads.set(id, { file });
        if (file === paletteOnly[0]) pendingHexPalettePetById.set(id, entry.id);
        ensureWorker().postMessage({ type: "addCustomPalette", id });
      }
      syncBodyPaintControls(entry);
      changed = true;
    }
  }
  if (bmps.length && caps.textures) {
    attachTexturesToPet(entry, bmps, { alsoRegisterPalettes: Boolean(caps.palette) });
    changed = true;
  }
  if (changed) {
    syncHexControls(entry);
    rebuildPet(entry);
  }
};
irisesCheck.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.texturedIrises = irisesCheck.checked;
  syncHexControls(entry);
  rebuildPet(entry);
};
transparentCheck.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.hex.enableTransparency = transparentCheck.checked;
  syncHexControls(entry);
  rebuildPet(entry);
};
resetHex.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  const previous = [...entry.hex.textures];
  const hadHexBuildFields = Boolean(
    entry.hex.breed ||
    entry.hex.palette ||
    previous.length ||
    (entry.hex.excludedStems?.size ?? 0) > 0 ||
    entry.hex.texturedIrises ||
    entry.hex.enableTransparency,
  );
  entry.hex = {
    breed: null,
    palette: null,
    textures: [],
    excludedStems: new Set(),
    texturedIrises: false,
    enableTransparency: false,
  };
  entry.coatPalette = "";
  const hadItemPal = Boolean(
    entry.itemPalette?.palette ||
    (entry.itemPalette?.addballz && entry.itemPalette.addballz !== ":same"),
  );
  entry.itemPalette = { palette: "", addballz: ":same" };
  if (toyPaletteStatus) {
    toyPaletteStatus.textContent = ".palette.json, .bmp or .act";
    toyPaletteStatus.classList.remove("error");
  }
  breedInput.value = paletteInput.value = texturesInput.value = "";
  releaseRemovedPetTextures(entry, previous);
  syncHexControls(entry);
  syncItemPaletteControls(entry);
  syncBodyPaintControls(entry);
  if (hadHexBuildFields || hadItemPal) {
    rebuildPet(entry);
  } else {
    requestPetRender(entry, 0);
  }
};

for (const [input, output, key, fmt] of BODY_SLIDER_BINDINGS) {
  const updateBodyField = debounceMs => {
    const entry = activePet();
    if (!entry?.sessionInfo?.supportsBody) return;
    const val = Number(input.value);
    entry.body[key] = val;
    entry.bodyInitialized = true;
    output.textContent = fmt(val);
    resetBodyButton.disabled = isBodyAtDefaults(entry);
    requestPetRender(entry, debounceMs);
  };
  input.oninput = () => updateBodyField(120);
  input.onchange = () => updateBodyField(0);
}
resetBodyButton.onclick = () => {
  const entry = activePet();
  if (!entry?.sessionInfo?.supportsBody) return;
  entry.body = entryBodyDefaults(entry);
  entry.bodyInitialized = true;
  syncBodyControls(entry);
  requestPetRender(entry, 0);
};

for (const radio of document.querySelectorAll('input[name="clipMode"]')) {
  radio.onchange = () => {
    const entry = activePet();
    if (!entry) return;
    const prevMode = entry.anim.clipMode;
    const nextMode = radio.value;
    const hadPair = Boolean(entry.pairLink);
    if (nextMode !== "paired" && hadPair) {
      unlinkPetPair(entry, { switchMode: nextMode, partnerSwitchMode: "all" });
    }
    entry.anim.clipMode = nextMode;
    presetPicker.hidden = nextMode !== "preset";
    pairedPicker.hidden = nextMode !== "paired";
    allClipsPicker.hidden = nextMode !== "all";
    if (nextMode === "paired") {
      const existing = linkedPartnerOf(entry);
      if (!existing && isPetzPairEligible(entry)) {
        // Inside a multi-step GIF chain, keep 2-pet clips in solo mode so adding a solo interaction step never clears the chain.
        const freePartner = (entry.chain?.length ?? 1) === 1
          ? (compatiblePairPartnersFor(entry).find(other => !linkedPartnerOf(other)) ?? null)
          : null;
        if (freePartner) {
          const avail = pairedInteractionsForSpecies(entry.sessionInfo.species, freePartner.sessionInfo.species);
          if (avail.length) {
            const wantedId = avail.some(a => a.id === entry.anim.pairedActionId) ? entry.anim.pairedActionId : avail[0].id;
            applyPairInteraction(entry, freePartner, wantedId, {
              preferredFirstRole: entry.anim.pairedRole ?? "A",
              spacingOffset: 0,
              alignPositions: true,
            });
          } else {
            applySoloPairInteraction(entry, entry.anim.pairedActionId, { preferredRole: entry.anim.pairedRole ?? "A" });
          }
        } else {
          applySoloPairInteraction(entry, entry.anim.pairedActionId, { preferredRole: entry.anim.pairedRole ?? "A" });
        }
      }
      syncControlsFromActivePet();
      return;
    }
    if (nextMode === "all") {
      if (prevMode === "paired") prepareClipForAllClipsMode(entry);
      syncControlsFromActivePet();
      if (prevMode === "paired" && entry.render) {
        refreshScene();
        return;
      }
    } else {
      syncControlsFromActivePet();
    }
    requestPetRender(entry, 0);
  };
}

pairedPartnerSelect.onchange = () => {
  const entry = activePet();
  if (!entry || !isPetzPairEligible(entry)) return;
  const rawPartner = pairedPartnerSelect.value;
  if (!rawPartner) {
    const soloActions = pairedInteractionsForSoloSpecies(entry.sessionInfo.species);
    const wantedId = soloActions.some(a => a.id === pairedActionSelect.value)
      ? pairedActionSelect.value
      : (entry.pairLink?.interactionId ?? entry.anim.pairedActionId ?? soloActions[0]?.id);
    applySoloPairInteraction(entry, wantedId, {
      preferredRole: entry.pairLink?.role ?? entry.anim.pairedRole ?? "A",
    });
    syncControlsFromActivePet();
    return;
  }
  const partner = pets.find(item => item.id === Number(rawPartner));
  if (!partner || !isPetzPairEligible(partner)) return;
  const avail = pairedInteractionsForSpecies(entry.sessionInfo.species, partner.sessionInfo.species);
  if (!avail.length) return;
  const wantedId = avail.some(a => a.id === pairedActionSelect.value) ? pairedActionSelect.value : avail[0].id;
  applyPairInteraction(entry, partner, wantedId, {
    preferredFirstRole: entry.pairLink?.role ?? entry.anim.pairedRole ?? "A",
    spacingOffset: 0,
    alignPositions: true,
  });
  syncControlsFromActivePet();
};

pairedActionSelect.onchange = () => {
  const entry = activePet();
  if (!entry || !isPetzPairEligible(entry)) return;
  const rawPartner = pairedPartnerSelect.value;
  const partner = rawPartner ? pets.find(item => item.id === Number(rawPartner)) : null;
  if (!partner || !isPetzPairEligible(partner)) {
    applySoloPairInteraction(entry, pairedActionSelect.value, {
      preferredRole: entry.anim.pairedRole ?? "A",
    });
    syncControlsFromActivePet();
    return;
  }
  applyPairInteraction(entry, partner, pairedActionSelect.value, {
    preferredFirstRole: entry.pairLink?.role ?? entry.anim.pairedRole ?? "A",
    spacingOffset: 0,
    alignPositions: true,
  });
  syncControlsFromActivePet();
};

pairedSpacingInput.oninput = () => {
  const entry = activePet();
  const partner = linkedPartnerOf(entry);
  const val = clampPairSpacing(pairedSpacingInput.value);
  pairedSpacingValue.textContent = val > 0 ? `+${val} px` : `${val} px`;
  if (!entry || !partner) return;
  entry.pairLink.spacingOffset = val;
  partner.pairLink.spacingOffset = val;
  alignPairPositions(entry);
  syncPlacementControls();
  drawSceneFrame(frameIndex);
  updateDimensionsAndScale();
};

pairedSwapBtn.onclick = () => {
  const entry = activePet();
  if (!entry || !isPetzPairEligible(entry)) return;
  const partner = linkedPartnerOf(entry);
  if (!partner) {
    const nextRole = (entry.anim.pairedRole ?? "A") === "A" ? "B" : "A";
    applySoloPairInteraction(entry, pairedActionSelect.value || entry.anim.pairedActionId, {
      preferredRole: nextRole,
    });
    syncControlsFromActivePet();
    return;
  }
  const nextRole = entry.pairLink.role === "A" ? "B" : "A";
  applyPairInteraction(entry, partner, entry.pairLink.interactionId, {
    preferredFirstRole: nextRole,
    spacingOffset: 0,
    alignPositions: true,
  });
  syncControlsFromActivePet();
};

pairedSyncBtn.onclick = () => {
  const entry = activePet();
  const partner = linkedPartnerOf(entry);
  if (!entry || !partner) return;
  alignPairPositions(entry, { resetSpacing: true, resetTransform: true });
  syncPairPlayback(entry, { restartFromZero: true });
  syncPairedPickerUi(entry);
  syncPlacementControls();
  refreshScene();
};

pairedUnlinkBtn.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  unlinkPetPair(entry, { switchMode: "all", partnerSwitchMode: "all" });
  syncControlsFromActivePet();
  refreshScene();
};

pairedDuplicateBtn.onclick = () => {
  const entry = activePet();
  if (!entry || !isPetzPairEligible(entry)) return;
  entry.pendingAutoLinkPartner = true;
  duplicateActivePet();
};

chainAddStepBtn.onclick = () => addChainStep({ duplicateCurrent: false });
chainDupStepBtn.onclick = () => addChainStep({ duplicateCurrent: true });
chainMovePrevBtn.onclick = () => moveActiveChainStep(-1);
chainMoveNextBtn.onclick = () => moveActiveChainStep(1);
chainRemoveStepBtn.onclick = () => {
  const entry = activePet();
  if (entry) removeChainStepAt(entry, entry.activeStepIndex ?? 0);
};
chainClearBtn.onclick = resetToSingleChainStep;

function commitActiveChainTiming() {
  const entry = activePet();
  const step = activeChainStep(entry);
  if (!entry || !step) return;
  const orderVal = stepOrderSelect.value;
  step.order = STEP_ORDER_MODES.includes(orderVal) ? orderVal : "forward";
  step.repeat = Math.max(1, Math.min(IMAGE_LIMITS.maxStepRepeat, Math.trunc(Number(stepRepeatInput.value) || 1)));
  const spdNum = Number(stepSpeedSelect.value);
  step.speed = STEP_SPEED_VALUES.includes(spdNum) ? spdNum : 1;
  step.holdStart = Math.max(0, Math.min(IMAGE_LIMITS.maxStepHold, Math.trunc(Number(stepHoldStartInput.value) || 0)));
  step.holdEnd = Math.max(0, Math.min(IMAGE_LIMITS.maxStepHold, Math.trunc(Number(stepHoldEndInput.value) || 0)));
  const endModeVal = chainEndModeSelect.value;
  entry.chainEndMode = CHAIN_END_MODES.includes(endModeVal) ? endModeVal : "loop";
  entry.chainStartDelay = Math.max(
    0,
    Math.min(IMAGE_LIMITS.maxChainStartDelay, Math.trunc(Number(chainStartDelayInput.value) || 0)),
  );
  rebuildEntryChainTimeline(entry);
  mirrorTimingToLinkedPartner(entry);
  syncChainControls(entry);
  refreshScene();
}

stepOrderSelect.onchange = commitActiveChainTiming;
stepRepeatInput.onchange = commitActiveChainTiming;
stepSpeedSelect.onchange = commitActiveChainTiming;
stepHoldStartInput.onchange = commitActiveChainTiming;
stepHoldEndInput.onchange = commitActiveChainTiming;
chainEndModeSelect.onchange = commitActiveChainTiming;
chainStartDelayInput.onchange = commitActiveChainTiming;

applyCameraAllStepsBtn.onclick = applyCameraToAllSteps;

connectedToyPanel.addEventListener("toggle", () => {
  if (!connectedToyPanel.open) return;
  const entry = activePet();
  const game = entry?.sessionInfo?.game ?? "petz";
  if (!catalogCache.has(game)) ensureCatalogLoaded(game);
  syncConnectedToyControls(entry);
});

connectedToyQuickBtn.onclick = () => {
  const entry = activePet();
  const toyId = connectedToyQuickBtn.dataset.toyId || "";
  if (!entry?.sessionInfo || !toyId) return;
  const game = entry.sessionInfo.game ?? "petz";
  if (!catalogCache.has(game)) ensureCatalogLoaded(game);
  connectedToyPanel.open = true;
  setEntryConnectedToy(entry, { toyId, socket: "auto", clip: null });
};

connectedToyUploadInput.onchange = event => {
  const files = [...(event.target.files ?? [])].filter(Boolean);
  event.target.value = "";
  if (!files.length) return;
  const valid = files.filter(file => /\.toy$/i.test(file.name));
  if (!valid.length) {
    connectedToyUploadStatus.textContent = "Choose a Petz .toy file.";
    connectedToyUploadStatus.classList.add("error");
    return;
  }
  connectedToyUploadStatus.textContent = valid.length > 1
    ? `Loading ${valid.length} .toy files…`
    : `Loading ${valid[0].name}…`;
  connectedToyUploadStatus.classList.remove("error");
  const id = ++requestSeq;
  pendingConnectedToyPayloads.set(id, { files: valid });
  ensureWorker().postMessage({ type: "addCustomConnectedToy", id });
};

connectedToySearchInput.oninput = () => {
  syncConnectedToyControls(activePet());
};

connectedToySelect.onchange = () => {
  const entry = activePet();
  if (!entry?.sessionInfo) return;
  const val = connectedToySelect.value;
  if (!val) {
    setEntryConnectedToy(entry, null);
    return;
  }
  const prev = entry.anim.connectedToy;
  setEntryConnectedToy(entry, {
    ...(prev ?? {}),
    toyId: val,
    socket: prev?.toyId === val ? prev.socket : "auto",
    clip: prev?.toyId === val ? prev.clip : null,
  });
};

connectedToySocketSelect.onchange = () => {
  const entry = activePet();
  if (!entry?.anim?.connectedToy) return;
  setEntryConnectedToy(entry, {
    ...entry.anim.connectedToy,
    socket: connectedToySocketSelect.value || "auto",
  });
};

connectedToyClipSelect.onchange = () => {
  const entry = activePet();
  if (!entry?.anim?.connectedToy) return;
  const raw = connectedToyClipSelect.value;
  setEntryConnectedToy(entry, {
    ...entry.anim.connectedToy,
    clip: raw === "" ? null : Number(raw),
  });
};

connectedToyPaletteSelect.onchange = () => {
  const entry = activePet();
  if (!entry?.anim?.connectedToy) return;
  setEntryConnectedToy(entry, {
    ...entry.anim.connectedToy,
    palette: connectedToyPaletteSelect.value || "",
  });
};

for (const [input, output, key, fmt] of [
  [connectedToyXInput, connectedToyXValue, "offsetX", v => `${v} px`],
  [connectedToyYInput, connectedToyYValue, "offsetY", v => `${v} px`],
  [connectedToyScaleInput, connectedToyScaleValue, "scalePercent", v => `${v}%`],
  [connectedToyAngleInput, connectedToyAngleValue, "angleDeg", v => `${v}°`],
]) {
  const commitField = debounceMs => {
    const entry = activePet();
    if (!entry?.anim?.connectedToy) return;
    const val = Math.round(Number(input.value) || 0);
    output.textContent = fmt(val);
    setEntryConnectedToy(entry, {
      ...entry.anim.connectedToy,
      [key]: val,
    }, { debounceMs });
  };
  input.oninput = () => commitField(100);
  input.onchange = () => commitField(0);
}

connectedToyFlipCheck.onchange = () => {
  const entry = activePet();
  if (!entry?.anim?.connectedToy) return;
  setEntryConnectedToy(entry, {
    ...entry.anim.connectedToy,
    flipX: connectedToyFlipCheck.checked,
  });
};

connectedToyResetBtn.onclick = () => {
  const entry = activePet();
  if (!entry?.anim?.connectedToy) return;
  setEntryConnectedToy(entry, {
    ...entry.anim.connectedToy,
    offsetX: 0,
    offsetY: 0,
    scalePercent: 100,
    angleDeg: 0,
    flipX: false,
  });
};

connectedToyClearBtn.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  setEntryConnectedToy(entry, null);
};

applyToyAllStepsBtn.onclick = applyConnectedToyToAllSteps;

function cutActiveCurrentFrame() {
  const entry = playbackTargetPet();
  if (!entry?.render || entry.render.shots.length <= 1) return;
  const shotIdx = petCurrentFrame(entry);
  const fmap = entry.render.frameMap?.[shotIdx];
  if (fmap && fmap.stepIndex !== (entry.activeStepIndex ?? 0)) {
    entry.activeStepIndex = fmap.stepIndex;
    syncEntryActiveStepBinding(entry);
    if (entry.id === activePetId) syncControlsFromActivePet();
  }
  if (!entry.fullRender) return;
  const orig1 = fmap ? fmap.rawFrame1 : currentOriginalFrame1(entry);
  const next = new Set(entry.anim.cutFrames ?? []);
  next.add(orig1);
  commitEntryCutFrames(entry, [...next], { focusOriginalFrame1: orig1 + 1 });
}

cutFrameBtn.onclick = cutActiveCurrentFrame;
cutCurrentFrameBtn.onclick = cutActiveCurrentFrame;

trimBeforeFrameBtn.onclick = () => {
  const entry = activePet();
  if (!entry?.fullRender) return;
  const orig1 = currentOriginalFrame1(entry);
  if (orig1 <= 1) return;
  const next = new Set(entry.anim.cutFrames ?? []);
  for (let f = 1; f < orig1; f++) next.add(f);
  commitEntryCutFrames(entry, [...next], { focusOriginalFrame1: orig1 });
};

trimAfterFrameBtn.onclick = () => {
  const entry = activePet();
  if (!entry?.fullRender) return;
  const total = entry.fullRender.shots.length;
  const orig1 = currentOriginalFrame1(entry);
  if (orig1 >= total) return;
  const next = new Set(entry.anim.cutFrames ?? []);
  for (let f = orig1 + 1; f <= total; f++) next.add(f);
  commitEntryCutFrames(entry, [...next], { focusOriginalFrame1: orig1 });
};

undoCutBtn.onclick = () => {
  const entry = playbackTargetPet();
  if (!entry?.fullRender || !entry.anim.cutHistory?.length) return;
  const previous = entry.anim.cutHistory.pop();
  commitEntryCutFrames(entry, previous, { pushHistory: false });
};

function restoreAllCutFrames(entry) {
  if (!entry?.fullRender || !entry.anim.cutFrames?.length) return;
  commitEntryCutFrames(entry, [], { pushHistory: true });
}
restoreCutsBtn.onclick = () => restoreAllCutFrames(playbackTargetPet());
resetCutFramesBtn.onclick = () => restoreAllCutFrames(activePet());

cutFramesInput.onchange = () => {
  const entry = activePet();
  if (!entry?.fullRender) return;
  const parsed = parseCutFrameList(cutFramesInput.value, entry.fullRender.shots.length);
  commitEntryCutFrames(entry, parsed, { pushHistory: true });
  cutFramesInput.value = formatCutFrameList(entry.anim.cutFrames);
};
presetSelect.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.presetId = presetSelect.value;
  const preset = entry.sessionInfo?.presets.find(item => item.id === presetSelect.value);
  if (preset) {
    entry.anim.inPlace = Boolean(preset.inPlace);
    inPlace.checked = entry.anim.inPlace;
  }
  syncChainControls(entry);
  syncConnectedToyControls(entry);
  requestPetRender(entry, 0);
};
clipSearch.oninput = () => {
  const entry = activePet();
  if (!entry) return;
  const prevClip = entry.anim.clip;
  entry.anim.clipSearch = clipSearch.value;
  populateClipList(entry);
  if (entry.anim.clip !== prevClip) {
    entry.anim.trimStart = 1;
    entry.anim.trimEnd = null;
  }
  syncClipTrimControls(entry);
};
standingOnly.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.standingOnly = standingOnly.checked;
  if (entry.anim.standingOnly && !entry.standingSet && entry.sessionInfo) {
    ensureWorker().postMessage({ type: "standingLoops", id: ++requestSeq, petId: entry.id });
    return;
  }
  const prevClip = entry.anim.clip;
  populateClipList(entry);
  if (entry.anim.clip !== prevClip) {
    entry.anim.trimStart = 1;
    entry.anim.trimEnd = null;
  }
  syncClipTrimControls(entry);
  requestPetRender(entry, 0);
};
clipList.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.clip = clipList.value ? Number(clipList.value) : null;
  entry.anim.trimStart = 1;
  entry.anim.trimEnd = null;
  entry.anim.frameOffset = 0;
  syncClipTrimControls(entry);
  syncChainControls(entry);
  syncConnectedToyControls(entry);
  requestPetRender(entry, 0);
};

function commitClipTrim(changedEnd = false) {
  const entry = activePet();
  if (!entry?.sessionInfo) return;
  const clipId = Number.isInteger(Number(entry.anim.clip))
    ? Number(entry.anim.clip)
    : (entry.sessionInfo.clips?.[0]?.clip ?? 0);
  const total = Math.max(1, clipRowFor(entry, clipId)?.frames ?? 1);
  let s = Math.max(1, Math.min(total, Math.trunc(Number(clipStartInput.value) || 1)));
  let e = Math.max(1, Math.min(total, Math.trunc(Number(clipEndInput.value) || total)));
  if (s > e) {
    if (changedEnd) s = e;
    else e = s;
  }
  entry.anim.trimStart = s;
  entry.anim.trimEnd = e < total ? e : null;
  entry.anim.frameOffset = 0;
  syncClipTrimControls(entry);
  requestPetRender(entry, 0);
}
clipStartInput.onchange = () => commitClipTrim(false);
clipEndInput.onchange = () => commitClipTrim(true);
resetClipTrimBtn.onclick = () => {
  const entry = activePet();
  if (!entry?.sessionInfo) return;
  entry.anim.trimStart = 1;
  entry.anim.trimEnd = null;
  entry.anim.frameOffset = 0;
  syncClipTrimControls(entry);
  requestPetRender(entry, 0);
};
inPlace.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.inPlace = inPlace.checked;
  const partner = linkedPartnerOf(entry);
  if (partner) {
    const minRenderId = requestSeq;
    for (const st of entry.chain ?? []) st.anim.inPlace = inPlace.checked;
    for (const st of partner.chain ?? []) st.anim.inPlace = inPlace.checked;
    partner.anim.inPlace = inPlace.checked;
    entry.pairLink.syncPending = true;
    entry.pairLink.alignPending = true;
    entry.pairLink.minRenderId = minRenderId;
    entry.pairLink.renderReady = false;
    partner.pairLink.syncPending = true;
    partner.pairLink.alignPending = true;
    partner.pairLink.minRenderId = minRenderId;
    partner.pairLink.renderReady = false;
    entry.anim.paused = true;
    partner.anim.paused = true;
    requestPetRender(entry, 0);
    requestPetRender(partner, 0);
    return;
  }
  requestPetRender(entry, 0);
};

angleUnitsSelect.onchange = () => {
  syncAngleInputsFromEntry(activePet());
};

viewSelect.onchange = () => {
  const entry = activePet();
  if (!entry || viewSelect.value === "custom") return;
  entry.anim.view = viewSelect.value;
  applyViewPresetAngles(entry);
  syncExpressionControls();
  requestPetRender(entry, 0);
};
motionSelect.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.motion = motionSelect.value;
  const partner = linkedPartnerOf(entry);
  if (partner) {
    const minRenderId = requestSeq;
    for (const st of entry.chain ?? []) st.anim.motion = motionSelect.value;
    for (const st of partner.chain ?? []) st.anim.motion = motionSelect.value;
    partner.anim.motion = motionSelect.value;
    entry.pairLink.syncPending = true;
    entry.pairLink.minRenderId = minRenderId;
    entry.pairLink.renderReady = false;
    partner.pairLink.syncPending = true;
    partner.pairLink.minRenderId = minRenderId;
    partner.pairLink.renderReady = false;
    entry.anim.paused = true;
    partner.anim.paused = true;
    requestPetRender(entry, 0);
    requestPetRender(partner, 0);
    return;
  }
  requestPetRender(entry, 0);
};
for (const [slider, , turnKey, degKey] of ANGLE_SLIDER_DEFS) {
  const updateAngle = debounceMs => {
    const entry = activePet();
    if (!entry) return;
    const raw = Number(slider.value) || 0;
    const turnMode = isTurn256Units();
    const turnVal = turnMode ? clampTurn256(raw) : clampTurn256(degreesToTurn(raw));
    entry.anim[turnKey] = turnVal;
    entry.anim[degKey] = turnMode
      ? Math.max(-180, Math.min(180, turnToDegrees(turnVal)))
      : Math.max(-180, Math.min(180, Math.round(raw)));
    entry.anim.angleSourceUnit = turnMode ? "turn256" : "deg";
    if (degKey === "tilt") entry.anim.customTilt = true;
    else if (degKey.startsWith("head")) entry.anim.customHead = true;
    else entry.anim.customAngles = true;
    viewSelect.value = "custom";
    resetAngles.disabled = false;
    syncAngleOutputs();
    requestPetRender(entry, debounceMs);
  };
  slider.oninput = () => updateAngle(150);
  slider.onchange = () => updateAngle(0);
}
resetAngles.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  applyViewPresetAngles(entry);
  requestPetRender(entry, 0);
};
expressionSelect.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.expression = expressionSelect.value;
  if (expressionSelect.value !== "custom") {
    entry.anim.eyelids = resolvePresetEyelids(entry, expressionSelect.value);
  }
  syncExpressionControls();
  requestPetRender(entry, 0);
};
gazeModeSelect.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.gazeMode = gazeModeSelect.value;
  gazeOffsetGrid.hidden = gazeModeSelect.value !== "1";
  requestPetRender(entry, 0);
};
for (const [input, out, key] of [[gazeXInput, gazeXValue, "gazeX"], [gazeYInput, gazeYValue, "gazeY"]]) {
  const updateGazeOffset = debounceMs => {
    const entry = activePet();
    if (!entry) return;
    const val = Math.max(-32, Math.min(32, Math.round(Number(input.value) || 0)));
    entry.anim[key] = val;
    out.textContent = String(val);
    if (entry.anim.gazeMode === "1") requestPetRender(entry, debounceMs);
  };
  input.oninput = () => updateGazeOffset(100);
  input.onchange = () => updateGazeOffset(0);
}
for (const [input, out, key, isPercent] of [
  [lidLeftClosureInput, lidLeftClosureValue, "leftClosure", true],
  [lidRightClosureInput, lidRightClosureValue, "rightClosure", true],
  [lidLeftSlantInput, lidLeftSlantValue, "leftSlant", false],
  [lidRightSlantInput, lidRightSlantValue, "rightSlant", false],
]) {
  const updateLid = debounceMs => {
    const entry = activePet();
    if (!entry) return;
    if (entry.anim.expression !== "custom") {
      entry.anim.eyelids = resolvePresetEyelids(entry, entry.anim.expression);
      entry.anim.expression = "custom";
      expressionSelect.value = "custom";
    }
    const val = isPercent
      ? Math.max(0, Math.min(100, Math.round(Number(input.value) || 0)))
      : clampTurn256(input.value);
    entry.anim.eyelids[key] = val;
    out.textContent = isPercent ? `${val}%` : String(val);
    syncExpressionControls();
    requestPetRender(entry, debounceMs);
  };
  input.oninput = () => updateLid(100);
  input.onchange = () => updateLid(0);
}
blinkCheck.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  entry.anim.blink = blinkCheck.checked;
  requestPetRender(entry, 0);
};

function setPoseJsonStatus(text, isError = false) {
  poseJsonStatus.textContent = text;
  poseJsonStatus.classList.toggle("error", isError);
  poseJsonStatus.hidden = !text;
}

function serializeChainStepPreset(entry, step) {
  const anim = step.anim;
  const clipCfg = activeClipConfig(entry, anim);
  const clipId = clipCfg?.clip ?? 0;
  const clipRow = (entry.sessionInfo?.clips ?? []).find(c => c.clip === clipId) ?? null;
  const exportMode = anim.clipMode === "paired" ? "all" : anim.clipMode;
  const totalClipFrames = Math.max(1, clipRow?.frames ?? 1);
  const exportTrimStart = exportMode === "preset" ? ((clipCfg?.start ?? 0) + 1) : anim.trimStart;
  const exportTrimEnd = exportMode === "preset"
    ? (clipCfg?.end !== undefined && clipCfg.end < totalClipFrames ? clipCfg.end : null)
    : anim.trimEnd;
  const lids = anim.expression === "custom" && anim.eyelids
    ? anim.eyelids
    : resolvePresetEyelids({ ...entry, anim }, anim.expression);
  return {
    clipMode: exportMode,
    presetId: exportMode === "preset" ? anim.presetId : null,
    clip: clipId,
    trimStart: exportTrimStart,
    trimEnd: exportTrimEnd,
    cutFrames: [...(anim.cutFrames ?? [])],
    inPlace: Boolean(anim.inPlace),
    view: anim.view,
    motion: anim.motion,
    customAngles: Boolean(anim.customAngles),
    customTilt: Boolean(anim.customTilt),
    customHead: Boolean(anim.customHead),
    actorRotation: {
      yaw: clampTurn256(anim.yawTurn),
      pitch: clampTurn256(anim.pitchTurn),
      roll: clampTurn256(anim.rollTurn),
      tilt: clampTurn256(anim.tiltTurn),
    },
    headRotation: [
      clampTurn256(anim.headYawTurn),
      clampTurn256(anim.headPitchTurn),
      clampTurn256(anim.headRollTurn),
    ],
    expression: anim.expression,
    eyelids: {
      leftClosure: Math.round(lids.leftClosure ?? 20),
      rightClosure: Math.round(lids.rightClosure ?? 20),
      leftSlant: Math.round(lids.leftSlant ?? 10),
      rightSlant: Math.round(lids.rightSlant ?? 10),
    },
    gazeMode: anim.gazeMode,
    gazeX: Math.round(anim.gazeX || 0),
    gazeY: Math.round(anim.gazeY || 0),
    blink: Boolean(anim.blink),
    order: step.order,
    repeat: step.repeat,
    speed: step.speed,
    holdStart: step.holdStart,
    holdEnd: step.holdEnd,
    useStepPlacement: Boolean(step.useStepPlacement),
    glidePlacement: Boolean(step.glidePlacement),
    ...(step.stepPlacement ? { stepPlacement: clonePlacementBox(step.stepPlacement) } : {}),
    ...(exportableConnectedToySpec(anim.connectedToy, entry.sessionInfo?.game ?? "petz")
      ? { connectedToy: exportableConnectedToySpec(anim.connectedToy, entry.sessionInfo?.game ?? "petz") }
      : {}),
  };
}

function exportableConnectedToySpec(rawSpec, game = "petz") {
  const spec = normalizeConnectedToySpec(rawSpec, game);
  if (!spec) return null;
  if (spec.toyId.startsWith("custom-toy:") || spec.toyId.startsWith("tab-toy:")) return null;
  return spec;
}

function serializeEntryPoseJson(entry) {
  syncEntryActiveStepBinding(entry);
  const clipCfg = activeClipConfig(entry);
  const clipId = clipCfg?.clip ?? 0;
  const clipRow = (entry.sessionInfo?.clips ?? []).find(c => c.clip === clipId) ?? null;
  const shotIndex = entry.render ? petCurrentFrame(entry) : 0;
  const fmap = entry.render?.frameMap?.[shotIndex];
  const rawShotIndex = fmap
    ? fmap.rawShotIndex
    : (entry.keptFrameIndices ? (entry.keptFrameIndices[shotIndex] ?? shotIndex) : shotIndex);
  const localFrame = (clipCfg?.start ?? 0) + (clipRow ? (rawShotIndex % Math.max(1, clipRow.frames)) : rawShotIndex);
  const globalFrame = (clipRow?.first ?? 0) + localFrame;
  const lids = entry.anim.expression === "custom" && entry.anim.eyelids
    ? entry.anim.eyelids
    : resolvePresetEyelids(entry, entry.anim.expression);
  let gazeObj = { mode: 0 };
  if (entry.anim.gazeMode !== "default") {
    const gm = Number(entry.anim.gazeMode);
    gazeObj = gm === 1
      ? { mode: 1, x: Math.round(entry.anim.gazeX || 0), y: Math.round(entry.anim.gazeY || 0) }
      : { mode: gm };
  } else if (entry.anim.view === "portrait" && entry.sessionInfo?.headShot?.gaze) {
    const hg = entry.sessionInfo.headShot.gaze;
    gazeObj = hg.mode === 1 ? { mode: 1, x: hg.x ?? 0, y: hg.y ?? 0 } : { mode: hg.mode ?? 0 };
  }
  const stockClothesOnly = (entry.clothes ?? []).filter(
    id => !String(id).startsWith("custom:") && !String(id).startsWith("custom-babyz:"),
  );
  const stockClothPalettes = {};
  for (const cid of stockClothesOnly) {
    if (entry.clothPalettes?.[cid]) {
      stockClothPalettes[cid] = { ...entry.clothPalettes[cid] };
    }
  }
  const hasPaintGroups = Object.keys(entry.bodyPaint?.groups ?? {}).length > 0;
  const hasPaintAreas = Object.keys(entry.bodyPaint?.areas ?? {}).length > 0 || Boolean(entry.bodyPaint?.shift);
  const exportMode = entry.anim.clipMode === "paired" ? "all" : entry.anim.clipMode;
  const totalClipFrames = Math.max(1, clipRow?.frames ?? 1);
  const exportTrimStart = exportMode === "preset" ? ((clipCfg?.start ?? 0) + 1) : entry.anim.trimStart;
  const exportTrimEnd = exportMode === "preset"
    ? (clipCfg?.end !== undefined && clipCfg.end < totalClipFrames ? clipCfg.end : null)
    : entry.anim.trimEnd;

  return {
    schema: "reframed.image-maker.pose.v1",
    game: entry.sessionInfo?.game ?? "petz",
    kind: entry.sessionInfo?.kind ?? "character",
    ...(entry.sessionInfo?.species ? { species: entry.sessionInfo.species } : {}),
    animation: clipId,
    frame: localFrame,
    globalFrame,
    angleUnits: "1/256 turn",
    pose: {
      actorRotation: {
        yaw: clampTurn256(entry.anim.yawTurn),
        pitch: clampTurn256(entry.anim.pitchTurn),
        roll: clampTurn256(entry.anim.rollTurn),
        tilt: clampTurn256(entry.anim.tiltTurn),
      },
      headRotation: [
        clampTurn256(entry.anim.headYawTurn),
        clampTurn256(entry.anim.headPitchTurn),
        clampTurn256(entry.anim.headRollTurn),
      ],
      gaze: gazeObj,
      eyelids: {
        leftClosure: Math.round(lids.leftClosure ?? 20),
        rightClosure: Math.round(lids.rightClosure ?? 20),
        leftSlant: Math.round(lids.leftSlant ?? 10),
        rightSlant: Math.round(lids.rightSlant ?? 10),
      },
    },
    animationPreset: {
      clipMode: exportMode,
      presetId: exportMode === "preset" ? entry.anim.presetId : null,
      clip: clipId,
      trimStart: exportTrimStart,
      trimEnd: exportTrimEnd,
      cutFrames: [...(entry.anim.cutFrames ?? [])],
      inPlace: Boolean(entry.anim.inPlace),
      view: entry.anim.view,
      motion: entry.anim.motion,
      customAngles: Boolean(entry.anim.customAngles),
      customTilt: Boolean(entry.anim.customTilt),
      customHead: Boolean(entry.anim.customHead),
      expression: entry.anim.expression,
      gazeMode: entry.anim.gazeMode,
      gazeX: Math.round(entry.anim.gazeX || 0),
      gazeY: Math.round(entry.anim.gazeY || 0),
      blink: Boolean(entry.anim.blink),
      paused: Boolean(entry.anim.paused),
      frameOffset: shotIndex,
      ...(exportableConnectedToySpec(entry.anim.connectedToy, entry.sessionInfo?.game ?? "petz")
        ? { connectedToy: exportableConnectedToySpec(entry.anim.connectedToy, entry.sessionInfo?.game ?? "petz") }
        : {}),
    },
    chain: {
      endMode: entry.chainEndMode || "loop",
      startDelay: entry.chainStartDelay || 0,
      activeStep: entry.activeStepIndex ?? 0,
      steps: entry.chain.map(step => serializeChainStepPreset(entry, step)),
    },
    ...(entry.sessionInfo?.supportsBody && entry.body ? { body: { ...entry.body } } : {}),
    ...(hasPaintGroups || hasPaintAreas ? { bodyPaint: structuredClone(entry.bodyPaint) } : {}),
    ...(entry.coatPalette ? { coatPalette: entry.coatPalette } : {}),
    ...(stockClothesOnly.length ? { clothes: stockClothesOnly } : {}),
    ...(Object.keys(stockClothPalettes).length ? { clothPalettes: stockClothPalettes } : {}),
    ...(entry.sessionInfo?.supportsItemPalette && entry.itemPalette ? { itemPalette: { ...entry.itemPalette } } : {}),
    ...(entry.sessionInfo?.supportsHex !== false ? {
      hexFlags: {
        texturedIrises: Boolean(entry.hex.texturedIrises),
        enableTransparency: Boolean(entry.hex.enableTransparency),
      },
    } : {}),
    placement: {
      x: Math.round(entry.placement.x || 0),
      y: Math.round(entry.placement.y || 0),
      scale: entry.placement.scale ?? 1,
      scaleX: entry.placement.scaleX ?? entry.placement.scale ?? 1,
      scaleY: entry.placement.scaleY ?? entry.placement.scale ?? 1,
      rotation: normalizeRotation(entry.placement.rotation ?? 0),
      flipX: Boolean(entry.placement.flipX),
    },
    timing: {
      ...(activeEngineVersion ? { engine: activeEngineVersion } : {}),
      delayCs: delayCs(),
    },
    depthOrder: true,
    shading: true,
  };
}

function applyPoseJsonObject(entry, parsed, { silentUi = false } = {}) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw Error("Expected a JSON pose preset object.");
  }
  const isPresetSchema = typeof parsed.schema === "string" && parsed.schema.startsWith("reframed.image-maker.pose");
  const useDegrees = typeof parsed.angleUnits === "string" && /deg/i.test(parsed.angleUnits);
  const toTurn = v => (useDegrees ? clampTurn256(degreesToTurn(Number(v) || 0)) : clampTurn256(v));
  if (!silentUi) angleUnitsSelect.value = useDegrees ? "deg" : "turn256";

  if (entry.pairLink) {
    unlinkPetPair(entry, { switchMode: "all" });
  }
  entry.chainEndMode = "loop";
  entry.chainStartDelay = 0;
  entry.chain = [createChainStep({ anim: structuredClone(entry.anim) })];
  entry.activeStepIndex = 0;
  entry.needsStepCachePrune = true;
  syncEntryActiveStepBinding(entry);

  const ap = parsed.animationPreset && typeof parsed.animationPreset === "object" ? parsed.animationPreset : null;
  const clips = entry.sessionInfo?.clips ?? [];
  const presets = entry.sessionInfo?.presets ?? [];
  let clipSkippedNote = "";

  if (ap && ap.clipMode === "preset" && ap.presetId && presets.some(p => p.id === ap.presetId)) {
    entry.anim.clipMode = "preset";
    entry.anim.presetId = ap.presetId;
    const matchPreset = presets.find(p => p.id === ap.presetId);
    entry.anim.clip = matchPreset.clip;
    entry.anim.trimStart = 1;
    entry.anim.trimEnd = null;
  } else {
    let targetClip = Number.isInteger(ap?.clip)
      ? ap.clip
      : (Number.isInteger(parsed.animation) ? parsed.animation : null);
    let targetFrame = Number.isInteger(parsed.frame) ? Math.max(0, parsed.frame) : null;
    if (targetClip === null && Number.isInteger(parsed.globalFrame) && clips.length) {
      const hit = clips.find(c => Number.isInteger(c.first) && parsed.globalFrame >= c.first && parsed.globalFrame < c.first + c.frames);
      if (hit) {
        targetClip = hit.clip;
        if (targetFrame === null) targetFrame = parsed.globalFrame - hit.first;
      }
    }
    if (targetClip !== null) {
      const foundClip = clips.find(c => c.clip === targetClip);
      if (!foundClip && clips.length) {
        if (!isPresetSchema) {
          throw Error(`This character has no animation clip ${targetClip}.`);
        }
        clipSkippedNote = ` (clip ${targetClip} not on this character)`;
      } else {
        entry.anim.clipMode = "all";
        entry.anim.clipSearch = "";
        entry.anim.standingOnly = false;
        entry.anim.clip = targetClip;
        const maxFrames = Math.max(1, foundClip?.frames ?? 1);
        const ts = Number.isInteger(ap?.trimStart) ? Math.max(1, Math.min(maxFrames, ap.trimStart)) : 1;
        const te = Number.isInteger(ap?.trimEnd) ? Math.max(ts, Math.min(maxFrames, ap.trimEnd)) : null;
        entry.anim.trimStart = ts;
        entry.anim.trimEnd = te !== null && te < maxFrames ? te : null;
      }
    }
    if (!ap && targetFrame !== null) {
      entry.anim.motion = "still";
      entry.anim.frameOffset = targetFrame;
      entry.anim.paused = true;
    }
  }

  if (ap) {
    if (typeof ap.inPlace === "boolean") entry.anim.inPlace = ap.inPlace;
    if (typeof ap.view === "string" && ["portrait", "front", "three-quarter", "left", "right", "back"].includes(ap.view)) {
      entry.anim.view = ap.view;
      if (!ap.customAngles && !ap.customTilt && !ap.customHead) {
        applyViewPresetAngles(entry);
      }
    }
    if (typeof ap.motion === "string" && ["still", "sway", "spin"].includes(ap.motion)) {
      entry.anim.motion = ap.motion;
    }
    if (Array.isArray(ap.cutFrames)) {
      entry.anim.cutFrames = ap.cutFrames.map(n => Math.trunc(Number(n))).filter(n => n >= 1);
      entry.anim.cutHistory = [];
      entry.anim.preserveCutFramesOnce = entry.anim.cutFrames.length > 0;
    } else {
      entry.anim.cutFrames = [];
      entry.anim.cutHistory = [];
    }
    if (typeof ap.paused === "boolean") entry.anim.paused = ap.paused;
    if (Number.isInteger(ap.frameOffset) && ap.frameOffset >= 0) entry.anim.frameOffset = ap.frameOffset;
    entry.anim.connectedToy = ap.connectedToy && entry.sessionInfo?.kind !== "toy"
      ? normalizeConnectedToySpec(ap.connectedToy, entry.sessionInfo?.game ?? "petz")
      : null;
  } else if (parsed.connectedToy && entry.sessionInfo?.kind !== "toy") {
    entry.anim.connectedToy = normalizeConnectedToySpec(parsed.connectedToy, entry.sessionInfo?.game ?? "petz");
  } else {
    entry.anim.connectedToy = null;
  }

  const pose = parsed.pose && typeof parsed.pose === "object" ? parsed.pose : parsed;
  const applyCustomBodyRot = !ap || Boolean(ap.customAngles);
  const applyCustomTilt = !ap || Boolean(ap.customTilt);
  const applyCustomHead = !ap || Boolean(ap.customHead);

  if (pose.actorRotation && typeof pose.actorRotation === "object") {
    const ar = pose.actorRotation;
    if (applyCustomBodyRot) {
      if (!ap) entry.anim.view = "front";
      if (ar.yaw !== undefined) entry.anim.yawTurn = toTurn(ar.yaw);
      if (ar.pitch !== undefined) entry.anim.pitchTurn = toTurn(ar.pitch);
      if (ar.roll !== undefined) entry.anim.rollTurn = toTurn(ar.roll);
      entry.anim.yaw = Math.max(-180, Math.min(180, turnToDegrees(entry.anim.yawTurn)));
      entry.anim.pitch = Math.max(-180, Math.min(180, turnToDegrees(entry.anim.pitchTurn)));
      entry.anim.roll = Math.max(-180, Math.min(180, turnToDegrees(entry.anim.rollTurn)));
      entry.anim.angleSourceUnit = useDegrees ? "deg" : "turn256";
      entry.anim.customAngles = true;
    }
    if (applyCustomTilt && ar.tilt !== undefined) {
      entry.anim.tiltTurn = toTurn(ar.tilt);
      entry.anim.tilt = Math.max(-180, Math.min(180, turnToDegrees(entry.anim.tiltTurn)));
      entry.anim.customTilt = true;
    }
  }
  if (applyCustomHead && Array.isArray(pose.headRotation) && pose.headRotation.length >= 3) {
    entry.anim.headYawTurn = toTurn(pose.headRotation[0]);
    entry.anim.headPitchTurn = toTurn(pose.headRotation[1]);
    entry.anim.headRollTurn = toTurn(pose.headRotation[2]);
    entry.anim.headYaw = Math.max(-180, Math.min(180, turnToDegrees(entry.anim.headYawTurn)));
    entry.anim.headPitch = Math.max(-180, Math.min(180, turnToDegrees(entry.anim.headPitchTurn)));
    entry.anim.headRoll = Math.max(-180, Math.min(180, turnToDegrees(entry.anim.headRollTurn)));
    entry.anim.customHead = true;
  } else if (applyCustomHead && pose.headRotation && typeof pose.headRotation === "object") {
    entry.anim.headYawTurn = toTurn(pose.headRotation.yaw ?? 0);
    entry.anim.headPitchTurn = toTurn(pose.headRotation.pitch ?? 0);
    entry.anim.headRollTurn = toTurn(pose.headRotation.roll ?? 0);
    entry.anim.headYaw = Math.max(-180, Math.min(180, turnToDegrees(entry.anim.headYawTurn)));
    entry.anim.headPitch = Math.max(-180, Math.min(180, turnToDegrees(entry.anim.headPitchTurn)));
    entry.anim.headRoll = Math.max(-180, Math.min(180, turnToDegrees(entry.anim.headRollTurn)));
    entry.anim.customHead = true;
  }

  if (ap && typeof ap.gazeMode === "string" && ["default", "0", "1", "2"].includes(ap.gazeMode)) {
    entry.anim.gazeMode = ap.gazeMode;
    entry.anim.gazeX = Math.max(-32, Math.min(32, Math.round(Number(ap.gazeX) || 0)));
    entry.anim.gazeY = Math.max(-32, Math.min(32, Math.round(Number(ap.gazeY) || 0)));
  } else if (pose.gaze && typeof pose.gaze === "object" && [0, 1, 2].includes(pose.gaze.mode)) {
    entry.anim.gazeMode = String(pose.gaze.mode);
    entry.anim.gazeX = Math.max(-32, Math.min(32, Math.round(Number(pose.gaze.x) || 0)));
    entry.anim.gazeY = Math.max(-32, Math.min(32, Math.round(Number(pose.gaze.y) || 0)));
  }

  if (ap && typeof ap.expression === "string" && ap.expression !== "custom") {
    entry.anim.expression = ap.expression;
    entry.anim.eyelids = resolvePresetEyelids(entry, ap.expression);
  } else if (pose.eyelids && typeof pose.eyelids === "object") {
    const el = pose.eyelids;
    entry.anim.eyelids = {
      leftClosure: Math.max(0, Math.min(100, Math.round(Number(el.leftClosure ?? 20)))),
      rightClosure: Math.max(0, Math.min(100, Math.round(Number(el.rightClosure ?? 20)))),
      leftSlant: clampTurn256(el.leftSlant ?? 10),
      rightSlant: clampTurn256(el.rightSlant ?? 10),
    };
    entry.anim.expression = "custom";
    if (parsed.blink === undefined && !ap) entry.anim.blink = false;
  }
  if (typeof ap?.blink === "boolean") {
    entry.anim.blink = ap.blink;
  } else if (typeof parsed.blink === "boolean") {
    entry.anim.blink = parsed.blink;
  }

  if (entry.sessionInfo?.supportsBody && parsed.body && typeof parsed.body === "object") {
    const nextBody = { ...entryBodyDefaults(entry), ...(entry.body ?? {}) };
    for (const [slider, , key] of BODY_SLIDER_BINDINGS) {
      if (parsed.body[key] === undefined) continue;
      const num = Number(parsed.body[key]);
      if (!Number.isFinite(num)) continue;
      const lo = Number(slider.min);
      const hi = Number(slider.max);
      nextBody[key] = Math.max(lo, Math.min(hi, Math.round(num)));
    }
    entry.body = nextBody;
    entry.bodyInitialized = true;
  }

  if (entry.sessionInfo?.supportsPaint && parsed.bodyPaint && typeof parsed.bodyPaint === "object") {
    const mode = entry.sessionInfo.paintConfig?.mode;
    const validParts = new Set((entry.sessionInfo.paintConfig?.parts ?? []).map(p => String(p.id)));
    if (mode === "oddballz") {
      const areas = {};
      for (const [k, v] of Object.entries(parsed.bodyPaint.areas ?? {})) {
        if (!validParts.size || validParts.has(String(k))) areas[k] = v;
      }
      entry.bodyPaint = { groups: {}, areas, shift: Boolean(parsed.bodyPaint.shift) };
    } else if (mode === "petz" || mode === "babyz") {
      const groups = {};
      for (const [k, v] of Object.entries(parsed.bodyPaint.groups ?? {})) {
        if (!validParts.size || validParts.has(String(k))) groups[k] = v;
      }
      entry.bodyPaint = { groups, areas: {}, shift: false };
    }
  }
  if (supportsCharacterPalette(entry)) {
    if (typeof parsed.coatPalette === "string") {
      entry.coatPalette = parsed.coatPalette;
    } else if (typeof parsed.itemPalette?.palette === "string") {
      entry.coatPalette = parsed.itemPalette.palette;
    }
  }

  const entryGame = entry.sessionInfo?.game ?? "petz";
  if (entrySupportsClothes(entry)) {
    if (Array.isArray(parsed.clothes)) {
      const stockIds = parsed.clothes.filter(
        id => typeof id === "string" && !id.startsWith("custom:") && !id.startsWith("custom-babyz:"),
      );
      if (stockIds.length) ensureClothesCatalog(entryGame);
      entry.clothes = stockIds;
      entry.clothesInitialized = true;
      entry.clothesSlug = stockIds[0] ?? "";
      if (parsed.clothPalettes && typeof parsed.clothPalettes === "object") {
        entry.clothPalettes = structuredClone(parsed.clothPalettes);
      }
    } else if (entryGame === "babyz" && typeof parsed.clothesSlug === "string") {
      const slug = parsed.clothesSlug.trim();
      entry.clothes = slug ? [slug] : [];
      entry.clothesInitialized = true;
      entry.clothesSlug = slug;
      if (slug) ensureClothesCatalog("babyz");
    }
  }

  if (entry.sessionInfo?.supportsItemPalette && parsed.itemPalette && typeof parsed.itemPalette === "object") {
    entry.itemPalette = {
      palette: typeof parsed.itemPalette.palette === "string" ? parsed.itemPalette.palette : "",
      addballz: typeof parsed.itemPalette.addballz === "string" ? parsed.itemPalette.addballz : ":same",
    };
  }

  if (parsed.placement && typeof parsed.placement === "object") {
    const pl = parsed.placement;
    if (Number.isFinite(Number(pl.scale))) entry.placement.scale = clampPetScale(Number(pl.scale));
    if (Number.isFinite(Number(pl.scaleX))) entry.placement.scaleX = clampPetScale(Number(pl.scaleX));
    else entry.placement.scaleX = entry.placement.scale;
    if (Number.isFinite(Number(pl.scaleY))) entry.placement.scaleY = clampPetScale(Number(pl.scaleY));
    else entry.placement.scaleY = entry.placement.scale;
    if (Number.isFinite(Number(pl.rotation))) entry.placement.rotation = normalizeRotation(Number(pl.rotation));
    if (typeof pl.flipX === "boolean") entry.placement.flipX = pl.flipX;
    if (canMovePets()) {
      if (Number.isFinite(Number(pl.x))) entry.placement.x = Math.round(Number(pl.x));
      if (Number.isFinite(Number(pl.y))) entry.placement.y = Math.round(Number(pl.y));
    }
  }

  if (!silentUi && parsed.timing && typeof parsed.timing === "object") {
    const byEngine = engineDelayCsForVersion(parsed.timing.engine);
    const detected = byEngine !== null
      ? (byEngine === PETZ4_ENGINE_DELAY_CS ? "4" : "5")
      : detectEngineVersionFromDelayCs(parsed.timing.delayCs);
    if (detected) {
      setEngineSpeed(detected, { refreshMetrics: false, persist: false });
    } else if (Number.isFinite(Number(parsed.timing.delayCs))) {
      setCustomDelay(parsed.timing.delayCs, { refreshMetrics: false, persist: false });
    }
  }

  let needsRebuild = false;
  const caps = entryHexCapabilities(entry);
  if (entry.sessionInfo?.supportsHex !== false && caps.irises && parsed.hexFlags && typeof parsed.hexFlags === "object") {
    const nextIrises = Boolean(parsed.hexFlags.texturedIrises);
    const nextTransp = Boolean(parsed.hexFlags.enableTransparency);
    if (nextIrises !== Boolean(entry.hex.texturedIrises) || nextTransp !== Boolean(entry.hex.enableTransparency)) {
      entry.hex.texturedIrises = nextIrises;
      entry.hex.enableTransparency = nextTransp;
      needsRebuild = true;
    }
  }

  if (parsed.chain && typeof parsed.chain === "object" && Array.isArray(parsed.chain.steps) && parsed.chain.steps.length > 0) {
    entry.chainEndMode = CHAIN_END_MODES.includes(parsed.chain.endMode) ? parsed.chain.endMode : "loop";
    entry.chainStartDelay = Math.max(
      0,
      Math.min(IMAGE_LIMITS.maxChainStartDelay, Math.trunc(Number(parsed.chain.startDelay) || 0)),
    );
    const savedPaused = Boolean(entry.anim.paused);
    const savedOffset = Math.trunc(entry.anim.frameOffset) || 0;
    const baseAnimTemplate = structuredClone(entry.anim);
    const builtSteps = [];
    for (const rawStep of parsed.chain.steps.slice(0, IMAGE_LIMITS.maxChainSteps)) {
      if (!rawStep || typeof rawStep !== "object") continue;
      const st = createChainStep({
        anim: structuredClone(baseAnimTemplate),
        order: rawStep.order,
        repeat: rawStep.repeat,
        speed: rawStep.speed,
        holdStart: rawStep.holdStart,
        holdEnd: rawStep.holdEnd,
        useStepPlacement: Boolean(rawStep.useStepPlacement),
        glidePlacement: Boolean(rawStep.glidePlacement),
        stepPlacement: rawStep.stepPlacement && typeof rawStep.stepPlacement === "object"
          ? rawStep.stepPlacement
          : null,
      });
      const sa = st.anim;
      if (rawStep.clipMode === "preset" && rawStep.presetId && presets.some(p => p.id === rawStep.presetId)) {
        sa.clipMode = "preset";
        sa.presetId = rawStep.presetId;
        const mp = presets.find(p => p.id === rawStep.presetId);
        sa.clip = mp.clip;
        sa.trimStart = 1;
        sa.trimEnd = null;
      } else if (Number.isInteger(rawStep.clip)) {
        const fc = clips.find(c => c.clip === rawStep.clip);
        if (fc || !clips.length) {
          sa.clipMode = "all";
          sa.clipSearch = "";
          sa.standingOnly = false;
          sa.clip = rawStep.clip;
          const mf = Math.max(1, fc?.frames ?? 1);
          const ts = Number.isInteger(rawStep.trimStart) ? Math.max(1, Math.min(mf, rawStep.trimStart)) : 1;
          const te = Number.isInteger(rawStep.trimEnd) ? Math.max(ts, Math.min(mf, rawStep.trimEnd)) : null;
          sa.trimStart = ts;
          sa.trimEnd = te !== null && te < mf ? te : null;
        }
      }
      if (typeof rawStep.inPlace === "boolean") sa.inPlace = rawStep.inPlace;
      if (typeof rawStep.view === "string" && ["portrait", "front", "three-quarter", "left", "right", "back"].includes(rawStep.view)) {
        sa.view = rawStep.view;
        const tmpEntry = { ...entry, anim: sa, id: -1 };
        if (!rawStep.customAngles && !rawStep.customTilt && !rawStep.customHead) {
          applyViewPresetAngles(tmpEntry);
        }
      }
      if (typeof rawStep.motion === "string" && ["still", "sway", "spin"].includes(rawStep.motion)) {
        sa.motion = rawStep.motion;
      }
      if (Array.isArray(rawStep.cutFrames)) {
        sa.cutFrames = rawStep.cutFrames.map(n => Math.trunc(Number(n))).filter(n => n >= 1);
        sa.cutHistory = [];
        sa.preserveCutFramesOnce = sa.cutFrames.length > 0;
      } else {
        sa.cutFrames = [];
        sa.cutHistory = [];
        sa.preserveCutFramesOnce = false;
      }
      if (rawStep.actorRotation && typeof rawStep.actorRotation === "object") {
        if (rawStep.customAngles) {
          if (rawStep.actorRotation.yaw !== undefined) sa.yawTurn = toTurn(rawStep.actorRotation.yaw);
          if (rawStep.actorRotation.pitch !== undefined) sa.pitchTurn = toTurn(rawStep.actorRotation.pitch);
          if (rawStep.actorRotation.roll !== undefined) sa.rollTurn = toTurn(rawStep.actorRotation.roll);
          sa.yaw = Math.max(-180, Math.min(180, turnToDegrees(sa.yawTurn)));
          sa.pitch = Math.max(-180, Math.min(180, turnToDegrees(sa.pitchTurn)));
          sa.roll = Math.max(-180, Math.min(180, turnToDegrees(sa.rollTurn)));
          sa.angleSourceUnit = useDegrees ? "deg" : "turn256";
          sa.customAngles = true;
        }
        if (rawStep.customTilt && rawStep.actorRotation.tilt !== undefined) {
          sa.tiltTurn = toTurn(rawStep.actorRotation.tilt);
          sa.tilt = Math.max(-180, Math.min(180, turnToDegrees(sa.tiltTurn)));
          sa.customTilt = true;
        }
      }
      if (rawStep.customHead && Array.isArray(rawStep.headRotation) && rawStep.headRotation.length >= 3) {
        sa.headYawTurn = toTurn(rawStep.headRotation[0]);
        sa.headPitchTurn = toTurn(rawStep.headRotation[1]);
        sa.headRollTurn = toTurn(rawStep.headRotation[2]);
        sa.headYaw = Math.max(-180, Math.min(180, turnToDegrees(sa.headYawTurn)));
        sa.headPitch = Math.max(-180, Math.min(180, turnToDegrees(sa.headPitchTurn)));
        sa.headRoll = Math.max(-180, Math.min(180, turnToDegrees(sa.headRollTurn)));
        sa.customHead = true;
      }
      if (typeof rawStep.gazeMode === "string" && ["default", "0", "1", "2"].includes(rawStep.gazeMode)) {
        sa.gazeMode = rawStep.gazeMode;
        sa.gazeX = Math.max(-32, Math.min(32, Math.round(Number(rawStep.gazeX) || 0)));
        sa.gazeY = Math.max(-32, Math.min(32, Math.round(Number(rawStep.gazeY) || 0)));
      }
      if (typeof rawStep.expression === "string" && rawStep.expression !== "custom") {
        sa.expression = rawStep.expression;
        sa.eyelids = resolvePresetEyelids({ ...entry, anim: sa }, rawStep.expression);
      } else if (rawStep.eyelids && typeof rawStep.eyelids === "object") {
        sa.eyelids = {
          leftClosure: Math.max(0, Math.min(100, Math.round(Number(rawStep.eyelids.leftClosure ?? 20)))),
          rightClosure: Math.max(0, Math.min(100, Math.round(Number(rawStep.eyelids.rightClosure ?? 20)))),
          leftSlant: clampTurn256(rawStep.eyelids.leftSlant ?? 10),
          rightSlant: clampTurn256(rawStep.eyelids.rightSlant ?? 10),
        };
        sa.expression = "custom";
      }
      if (typeof rawStep.blink === "boolean") sa.blink = rawStep.blink;
      sa.connectedToy = rawStep.connectedToy && entry.sessionInfo?.kind !== "toy"
        ? normalizeConnectedToySpec(rawStep.connectedToy, entry.sessionInfo?.game ?? "petz")
        : null;
      builtSteps.push(st);
    }
    if (builtSteps.length > 0) {
      entry.chain = builtSteps;
      entry.activeStepIndex = Math.max(
        0,
        Math.min(builtSteps.length - 1, Math.trunc(Number(parsed.chain.activeStep) || 0)),
      );
      entry.anim = entry.chain[entry.activeStepIndex].anim;
      entry.anim.paused = savedPaused;
      entry.anim.frameOffset = savedOffset;
      syncEntryActiveStepBinding(entry);
    }
  }
  invalidateEntryStepRenders(entry);

  return { needsRebuild, clipSkippedNote };
}

const setupsI18n = createBrowserI18n();
let setupArchiveFormat = DEFAULT_SETUP_ARCHIVE_FORMAT;
let savedSetups = [];
let selectedSavedSetupKey = "";
let setupsTree = null;
let setupsRecycleBin = null;
let setupsFileManager = null;

function getLocalStorageSafe() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function ensureSetupsTree() {
  if (!setupsTree) {
    const storage = getLocalStorageSafe();
    if (storage) {
      setupsTree = createFileManagerFolders({ storage, game: "image-maker" });
    }
  }
  return setupsTree;
}

function ensureSetupsRecycleBin() {
  if (!setupsRecycleBin) {
    setupsRecycleBin = createRecycleBin(IMAGE_MAKER_SETUPS_RECYCLE_SCOPE, {
      indexedDB: globalThis.indexedDB,
    });
  }
  return setupsRecycleBin;
}

function selectedSavedSetupRow() {
  return savedSetups.find(row => row.key === selectedSavedSetupKey) ?? null;
}

function defaultSetupStemForEntry(entry) {
  if (!entry?.sessionInfo) return "Animation-Setup";
  const base = sanitizeStem(entry.file?.name ?? entry.name);
  const steps = entry.chain?.length ?? 1;
  if (steps > 1) return `${base}-${steps}-steps`;
  if (entry.anim?.clipMode === "preset" && entry.anim.presetId) {
    return `${base}-${sanitizeStem(entry.anim.presetId)}`;
  }
  const clip = activeClipConfig(entry)?.clip;
  return Number.isInteger(clip) ? `${base}-clip-${clip}` : `${base}-pose`;
}

function syncSavedSetupsControlsUi() {
  const entry = activePet();
  const hasSession = Boolean(entry?.sessionInfo);
  const selectedRow = selectedSavedSetupRow();
  const isZip = setupArchiveFormat === "zip";

  if (setupArchiveFormatSelect && setupArchiveFormatSelect.value !== setupArchiveFormat) {
    setupArchiveFormatSelect.value = setupArchiveFormat;
  }
  if (saveSetupBtn) saveSetupBtn.disabled = !hasSession;
  if (saveSetupNameInput && hasSession && !saveSetupNameInput.value.trim() && document.activeElement !== saveSetupNameInput) {
    saveSetupNameInput.placeholder = `${defaultSetupStemForEntry(entry)}…`;
  }
  if (savedSetupActionsEl) {
    savedSetupActionsEl.hidden = !selectedRow;
  }
  if (!selectedRow && renameSetupRowEl && !renameSetupRowEl.hidden) {
    renameSetupRowEl.hidden = true;
  }
  if (applySavedSetupBtn) {
    applySavedSetupBtn.disabled = !hasSession || !selectedRow;
  }
  if (updateSavedSetupBtn) {
    updateSavedSetupBtn.disabled = !hasSession || !selectedRow;
  }
  if (openBatchPoseBtn && (isDesktopImageMakerResources() || window.__REFRAMED_DESKTOP__ === true)) {
    openBatchPoseBtn.hidden = false;
  }
  if (exportPoseJsonBtn) {
    if (isZip) {
      exportPoseJsonBtn.textContent = savedSetups.length > 0
        ? "Backup setups ZIP"
        : "Export setup ZIP";
      exportPoseJsonBtn.disabled = savedSetups.length === 0 && !hasSession;
    } else {
      exportPoseJsonBtn.textContent = "Export pose JSON";
      exportPoseJsonBtn.disabled = !selectedRow && !hasSession;
    }
  }
  if (importPoseLabel) {
    importPoseLabel.textContent = isZip ? "Import setups ZIP…" : "Import pose JSON…";
  }
  if (importPoseJsonInput) {
    importPoseJsonInput.accept = isZip
      ? ".zip,.json,application/zip,application/json"
      : ".json,.zip,application/json,application/zip";
  }
}

function renderSavedSetupsList() {
  if (!savedSetupsListEl) return;
  if (savedSetupsCountEl) {
    savedSetupsCountEl.textContent = `${savedSetups.length} saved`;
  }
  if (selectedSavedSetupKey && !savedSetups.some(row => row.key === selectedSavedSetupKey)) {
    selectedSavedSetupKey = savedSetups[0]?.key ?? "";
  }
  savedSetupsListEl.replaceChildren();
  if (!savedSetups.length) {
    const empty = document.createElement("div");
    empty.className = "saved-setup-empty";
    empty.textContent = "No saved animations yet. Save a setup or import a ZIP or JSON.";
    savedSetupsListEl.append(empty);
    syncSavedSetupsControlsUi();
    return;
  }
  for (const row of savedSetups) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "saved-setup-item" + (row.key === selectedSavedSetupKey ? " selected" : "");
    btn.setAttribute("role", "option");
    btn.setAttribute("aria-selected", String(row.key === selectedSavedSetupKey));
    btn.dataset.setupKey = row.key;
    const folderPrefix = row.folderPath?.length ? row.folderPath.join(" / ") : "";
    btn.title = [
      folderPrefix ? `${folderPrefix} / ${row.name}` : row.name,
      row.summary,
      formatBytes(row.size),
    ].join(" · ");

    const main = document.createElement("span");
    main.className = "saved-setup-main";
    const nameSpan = document.createElement("span");
    nameSpan.className = "saved-setup-name";
    nameSpan.textContent = row.stem;
    main.append(nameSpan);
    if (folderPrefix) {
      const folderSpan = document.createElement("span");
      folderSpan.className = "saved-setup-folder";
      folderSpan.textContent = folderPrefix;
      main.append(folderSpan);
    }

    const tag = document.createElement("span");
    tag.className = "saved-setup-tag";
    tag.textContent = row.summary;
    btn.append(main, tag);

    btn.onclick = () => {
      if (selectedSavedSetupKey !== row.key && renameSetupRowEl) {
        renameSetupRowEl.hidden = true;
      }
      selectedSavedSetupKey = row.key;
      renderSavedSetupsList();
    };
    btn.ondblclick = () => {
      selectedSavedSetupKey = row.key;
      renderSavedSetupsList();
      if (activePet()?.sessionInfo && row.parsed) {
        applyParsedSetupToActivePet(row.parsed, row.name);
      }
    };
    btn.onkeydown = event => {
      if (event.key === "Enter" && activePet()?.sessionInfo && row.parsed) {
        event.preventDefault();
        applyParsedSetupToActivePet(row.parsed, row.name);
      } else if (event.key === "F2") {
        event.preventDefault();
        selectedSavedSetupKey = row.key;
        renderSavedSetupsList();
        openInlineRenameSetup();
      } else if (event.key === "Delete") {
        event.preventDefault();
        selectedSavedSetupKey = row.key;
        void deleteSelectedSavedSetup();
      }
    };
    savedSetupsListEl.append(btn);
  }
  syncSavedSetupsControlsUi();
}

async function refreshSavedSetupsLibrary() {
  let store = null;
  try {
    const desktopResources = isDesktopImageMakerResources();
    if (!desktopResources && !globalThis.indexedDB) {
      savedSetups = [];
      renderSavedSetupsList();
      return;
    }
    store = await openImageMakerSetupsStore({
      create: desktopResources,
      desktopResources,
    });
    const tree = ensureSetupsTree();
    tree?.reload?.();
    savedSetups = await listSavedAnimationSetups({ store, tree });
  } catch (error) {
    if (error?.code === "store" && error?.detail === "absent") {
      savedSetups = [];
    } else {
      savedSetups = [];
    }
  } finally {
    try {
      store?.close?.();
    } catch {}
  }
  renderSavedSetupsList();
  if (batchPoseDialog?.open && !batchPoseRunning) {
    populateBatchPoseOptions();
  }
}

function applyParsedSetupToActivePet(parsed, labelName) {
  const entry = activePet();
  if (!entry?.sessionInfo) {
    setPoseJsonStatus("Load or select a character or toy first.", true);
    return false;
  }
  try {
    const { needsRebuild, clipSkippedNote } = applyPoseJsonObject(entry, parsed);
    syncControlsFromActivePet();
    setPoseJsonStatus(`Applied ${labelName}${clipSkippedNote}`, false);
    if (needsRebuild) {
      rebuildPet(entry);
    } else {
      requestPetRender(entry, 0);
    }
    return true;
  } catch (error) {
    setPoseJsonStatus(error?.message || "Couldn’t apply that animation setup.", true);
    return false;
  }
}

function setSetupArchiveFormat(nextFormat, { persist = true } = {}) {
  setupArchiveFormat = nextFormat === "json" ? "json" : "zip";
  if (persist) {
    writeStoredSetupArchiveFormat(getLocalStorageSafe(), setupArchiveFormat);
  }
  syncSavedSetupsControlsUi();
  setupsFileManager?.syncFormat?.();
}

function restoreStoredSetupFormat() {
  setupArchiveFormat = readStoredSetupArchiveFormat(getLocalStorageSafe());
  syncSavedSetupsControlsUi();
}

setupArchiveFormatSelect.onchange = () => {
  setSetupArchiveFormat(setupArchiveFormatSelect.value);
};

async function saveActivePetSetup() {
  const entry = activePet();
  if (!entry?.sessionInfo) return;
  const rawTyped = saveSetupNameInput.value.trim() || defaultSetupStemForEntry(entry);
  let store = null;
  try {
    const cleanName = normalizeAnimationSetupFilename(rawTyped);
    const payload = serializeEntryPoseJson(entry);
    const bytes = serializeAnimationSetupBytes(payload);
    store = await openImageMakerSetupsStore();
    const nowSec = Math.trunc(Date.now() / 1000);
    const record = await store.put({
      folder: IMAGE_MAKER_SETUPS_FOLDER,
      name: cleanName,
      bytes,
      stat: { mtime: nowSec, ctime: nowSec },
      replace: true,
    });
    selectedSavedSetupKey = record.key;
    saveSetupNameInput.value = "";
    setPoseJsonStatus(`Saved ${record.name} to Animations.`, false);
  } catch (error) {
    setPoseJsonStatus(
      imageMakerSetupRefusal(error, setupsI18n.t) || "Couldn’t save that animation setup.",
      true,
    );
    return;
  } finally {
    try {
      store?.close?.();
    } catch {}
  }
  await refreshSavedSetupsLibrary();
}

saveSetupBtn.onclick = () => {
  void saveActivePetSetup();
};
saveSetupNameInput.onkeydown = event => {
  if (event.key === "Enter") {
    event.preventDefault();
    if (!saveSetupBtn.disabled) void saveActivePetSetup();
  }
};

applySavedSetupBtn.onclick = () => {
  const row = selectedSavedSetupRow();
  if (!row?.parsed) return;
  applyParsedSetupToActivePet(row.parsed, row.name);
};

async function deleteSelectedSavedSetup() {
  const row = selectedSavedSetupRow();
  if (!row) return;
  let store = null;
  try {
    store = await openImageMakerSetupsStore();
    const file = await store.read(row.key);
    if (file) {
      const tree = ensureSetupsTree();
      const cat = tree?.category?.(IMAGE_MAKER_SETUPS_FOLDER) ?? null;
      const folderPath = cat ? resolveTreeFolderPaths(cat).pathForFile(file.name) : [];
      try {
        await ensureSetupsRecycleBin().add(
          { name: file.name, kind: "setups", size: file.size },
          { bytes: file.bytes, stat: file.stat, folderPath },
        );
      } catch {
        // Proceed with deletion if Recycle Bin IndexedDB is unavailable.
      }
      await store.remove(file.key, file.id);
      cat?.removeFile?.(file.name);
    }
    setPoseJsonStatus(`Moved ${row.name} to the Recycle Bin.`, false);
  } catch (error) {
    setPoseJsonStatus(
      imageMakerSetupRefusal(error, setupsI18n.t) || "Couldn’t delete that animation setup.",
      true,
    );
    return;
  } finally {
    try {
      store?.close?.();
    } catch {}
  }
  await refreshSavedSetupsLibrary();
}

deleteSavedSetupBtn.onclick = () => {
  void deleteSelectedSavedSetup();
};

function openInlineRenameSetup() {
  const row = selectedSavedSetupRow();
  if (!row || !renameSetupRowEl || !renameSetupInput) return;
  renameSetupRowEl.hidden = false;
  renameSetupInput.value = row.stem;
  renameSetupInput.focus();
  renameSetupInput.select();
}

function closeInlineRenameSetup({ focusSelected = false } = {}) {
  if (renameSetupRowEl) renameSetupRowEl.hidden = true;
  if (focusSelected && savedSetupsListEl) {
    savedSetupsListEl.querySelector(".saved-setup-item.selected")?.focus();
  }
}

async function commitInlineRenameSetup() {
  const row = selectedSavedSetupRow();
  if (!row || !renameSetupInput) return;
  const typed = renameSetupInput.value.trim();
  let store = null;
  try {
    const cleanName = normalizeAnimationSetupFilename(typed);
    if (cleanName.toLowerCase() === row.name.toLowerCase() && cleanName === row.name) {
      closeInlineRenameSetup({ focusSelected: true });
      return;
    }
    store = await openImageMakerSetupsStore();
    const updated = await store.rename({ key: row.key, name: cleanName });
    try {
      ensureSetupsTree()?.category?.(IMAGE_MAKER_SETUPS_FOLDER)?.renameFile(row.name, updated.name);
    } catch {
      // Keep renamed setup even if folder tree preference could not update.
    }
    selectedSavedSetupKey = updated.key;
    closeInlineRenameSetup();
    setPoseJsonStatus(`Renamed ${row.name} to ${updated.name}.`, false);
  } catch (error) {
    setPoseJsonStatus(
      imageMakerSetupRefusal(error, setupsI18n.t) || "Couldn’t rename that animation setup.",
      true,
    );
    return;
  } finally {
    try {
      store?.close?.();
    } catch {}
  }
  await refreshSavedSetupsLibrary();
}

if (renameSavedSetupBtn) {
  renameSavedSetupBtn.onclick = () => openInlineRenameSetup();
}
if (renameSetupSaveBtn) {
  renameSetupSaveBtn.onclick = () => {
    void commitInlineRenameSetup();
  };
}
if (renameSetupCancelBtn) {
  renameSetupCancelBtn.onclick = () => closeInlineRenameSetup({ focusSelected: true });
}
if (renameSetupInput) {
  renameSetupInput.onkeydown = event => {
    if (event.key === "Enter") {
      event.preventDefault();
      void commitInlineRenameSetup();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeInlineRenameSetup({ focusSelected: true });
    }
  };
}

async function updateSelectedSavedSetupFromActive() {
  const row = selectedSavedSetupRow();
  const entry = activePet();
  if (!row || !entry?.sessionInfo) return;
  let store = null;
  try {
    const freshPayload = serializeEntryPoseJson(entry);
    const bytes = serializeAnimationSetupBytes(freshPayload);
    store = await openImageMakerSetupsStore();
    const existing = await store.read(row.key);
    const nowSec = Math.trunc(Date.now() / 1000);
    const ctime = Number.isInteger(existing?.stat?.ctime) ? existing.stat.ctime : nowSec;
    const updated = await store.put({
      folder: IMAGE_MAKER_SETUPS_FOLDER,
      name: row.name,
      bytes,
      stat: { mtime: nowSec, ctime },
      replace: true,
    });
    selectedSavedSetupKey = updated.key;
    setPoseJsonStatus(`Updated ${updated.name} with ${entry.name}’s current pose and animation.`, false);
  } catch (error) {
    setPoseJsonStatus(
      imageMakerSetupRefusal(error, setupsI18n.t) || "Couldn’t update that animation setup.",
      true,
    );
    return;
  } finally {
    try {
      store?.close?.();
    } catch {}
  }
  await refreshSavedSetupsLibrary();
}

if (updateSavedSetupBtn) {
  updateSavedSetupBtn.onclick = () => {
    void updateSelectedSavedSetupFromActive();
  };
}

async function duplicateSelectedSavedSetup() {
  const row = selectedSavedSetupRow();
  if (!row) return;
  let store = null;
  try {
    store = await openImageMakerSetupsStore();
    const created = await duplicateAnimationSetup({
      store,
      tree: ensureSetupsTree(),
      key: row.key,
    });
    selectedSavedSetupKey = created.key;
    setPoseJsonStatus(`Duplicated ${row.name} as ${created.name}.`, false);
  } catch (error) {
    setPoseJsonStatus(
      imageMakerSetupRefusal(error, setupsI18n.t) || "Couldn’t duplicate that animation setup.",
      true,
    );
    return;
  } finally {
    try {
      store?.close?.();
    } catch {}
  }
  await refreshSavedSetupsLibrary();
}

if (duplicateSavedSetupBtn) {
  duplicateSavedSetupBtn.onclick = () => {
    void duplicateSelectedSavedSetup();
  };
}

const EDIT_SECTION_CHECKBOXES = [
  ["animation", editSecAnimationCheck],
  ["pose", editSecPoseCheck],
  ["placement", editSecPlacementCheck],
  ["timing", editSecTimingCheck],
  ["body", editSecBodyCheck],
  ["paint", editSecPaintCheck],
  ["clothes", editSecClothesCheck],
];

let editingSetupRow = null;
let editingSetupFallback = null;

function setEditSetupStatus(text, isError = false) {
  if (!editSetupStatus) return;
  editSetupStatus.textContent = text;
  editSetupStatus.classList.toggle("error", isError);
  editSetupStatus.hidden = !text;
}

function readEditSectionCheckboxes() {
  const sections = {};
  for (const [key, input] of EDIT_SECTION_CHECKBOXES) {
    sections[key] = Boolean(input?.checked);
  }
  return sections;
}

function syncEditSectionCheckboxesFromParsed(parsed) {
  const detected = detectAnimationSetupSections(parsed);
  for (const [key, input] of EDIT_SECTION_CHECKBOXES) {
    if (input) input.checked = Boolean(detected[key]);
  }
}

function openEditSavedSetupDialog() {
  const row = selectedSavedSetupRow();
  if (!row || !editSetupDialog) return;
  let initialParsed = row.parsed;
  if (!initialParsed) {
    try {
      initialParsed = validateAnimationSetupBytes(row.name, row.bytes).parsed;
    } catch (error) {
      setPoseJsonStatus(
        imageMakerSetupRefusal(error, setupsI18n.t) || "Couldn’t parse that animation setup.",
        true,
      );
      return;
    }
  }
  editingSetupRow = row;
  editingSetupFallback = structuredClone(initialParsed);
  editSetupNameInput.value = row.stem;
  editSetupJsonInput.value = JSON.stringify(initialParsed, null, 2) + "\n";
  syncEditSectionCheckboxesFromParsed(initialParsed);
  if (editSetupFromActiveBtn) {
    editSetupFromActiveBtn.hidden = !activePet()?.sessionInfo;
  }
  setEditSetupStatus("");
  if (typeof editSetupDialog.showModal === "function") editSetupDialog.showModal();
  else editSetupDialog.setAttribute("open", "");
  editSetupNameInput.focus();
}

function closeEditSavedSetupDialog() {
  editingSetupRow = null;
  editingSetupFallback = null;
  if (!editSetupDialog) return;
  if (editSetupDialog.open) editSetupDialog.close();
  else editSetupDialog.removeAttribute("open");
}

for (const [secKey, checkEl] of EDIT_SECTION_CHECKBOXES) {
  if (!checkEl) continue;
  checkEl.onchange = () => {
    const sections = readEditSectionCheckboxes();
    if (!Object.values(sections).some(Boolean)) {
      checkEl.checked = true;
      setEditSetupStatus("Keep at least one section enabled in the animation setup.", true);
      return;
    }
    let currentParsed = null;
    try {
      currentParsed = JSON.parse(editSetupJsonInput.value);
    } catch {
      setEditSetupStatus("Fix the JSON syntax error before toggling sections.", true);
      checkEl.checked = !checkEl.checked;
      return;
    }
    try {
      const fallback = editingSetupFallback ?? (activePet()?.sessionInfo ? serializeEntryPoseJson(activePet()) : null);
      if (checkEl.checked && fallback && detectAnimationSetupSections(fallback)[secKey] === false && activePet()?.sessionInfo) {
        const live = serializeEntryPoseJson(activePet());
        editingSetupFallback = { ...live, ...fallback };
      }
      const nextParsed = filterAnimationSetupSections(
        currentParsed,
        sections,
        editingSetupFallback,
      );
      editSetupJsonInput.value = JSON.stringify(nextParsed, null, 2) + "\n";
      syncEditSectionCheckboxesFromParsed(nextParsed);
      setEditSetupStatus("");
    } catch {
      setEditSetupStatus("Keep at least one pose or animation field in the setup JSON.", true);
      checkEl.checked = !checkEl.checked;
    }
  };
}

if (editSetupJsonInput) {
  editSetupJsonInput.oninput = () => {
    try {
      const parsed = JSON.parse(editSetupJsonInput.value);
      syncEditSectionCheckboxesFromParsed(parsed);
      setEditSetupStatus("");
    } catch {
      // Wait until Save or valid JSON before updating checkboxes.
    }
  };
}

if (editSetupFromActiveBtn) {
  editSetupFromActiveBtn.onclick = () => {
    const entry = activePet();
    if (!entry?.sessionInfo) return;
    const live = serializeEntryPoseJson(entry);
    editingSetupFallback = structuredClone(live);
    const sections = readEditSectionCheckboxes();
    const chosenSections = Object.values(sections).some(Boolean)
      ? sections
      : { animation: true, pose: true, placement: true, timing: true, body: true, paint: true, clothes: true };
    const filtered = filterAnimationSetupSections(live, chosenSections, live);
    editSetupJsonInput.value = JSON.stringify(filtered, null, 2) + "\n";
    syncEditSectionCheckboxesFromParsed(filtered);
    setEditSetupStatus(`Loaded current pose and animation from ${entry.name}.`, false);
  };
}

async function saveEditedSetupDialog() {
  if (!editingSetupRow) return;
  let store = null;
  try {
    const cleanName = normalizeAnimationSetupFilename(editSetupNameInput.value);
    const rawBytes = new TextEncoder().encode(editSetupJsonInput.value);
    const { parsed } = validateAnimationSetupBytes(cleanName, rawBytes);
    const formattedBytes = serializeAnimationSetupBytes(parsed);

    store = await openImageMakerSetupsStore();
    let targetKey = editingSetupRow.key;
    let targetName = editingSetupRow.name;
    if (cleanName !== editingSetupRow.name) {
      const renamed = await store.rename({ key: editingSetupRow.key, name: cleanName });
      try {
        ensureSetupsTree()?.category?.(IMAGE_MAKER_SETUPS_FOLDER)?.renameFile(editingSetupRow.name, renamed.name);
      } catch {}
      targetKey = renamed.key;
      targetName = renamed.name;
    }
    const existing = await store.read(targetKey);
    const nowSec = Math.trunc(Date.now() / 1000);
    const ctime = Number.isInteger(existing?.stat?.ctime) ? existing.stat.ctime : nowSec;
    const saved = await store.put({
      folder: IMAGE_MAKER_SETUPS_FOLDER,
      name: targetName,
      bytes: formattedBytes,
      stat: { mtime: nowSec, ctime },
      replace: true,
    });
    selectedSavedSetupKey = saved.key;
    closeEditSavedSetupDialog();
    setPoseJsonStatus(`Saved edits to ${saved.name}.`, false);
  } catch (error) {
    setEditSetupStatus(
      imageMakerSetupRefusal(error, setupsI18n.t) || "Enter valid setup JSON and a valid setup name.",
      true,
    );
    return;
  } finally {
    try {
      store?.close?.();
    } catch {}
  }
  await refreshSavedSetupsLibrary();
}

if (editSavedSetupBtn) {
  editSavedSetupBtn.onclick = () => openEditSavedSetupDialog();
}
if (editSetupSaveBtn) {
  editSetupSaveBtn.onclick = () => {
    void saveEditedSetupDialog();
  };
}
if (editSetupCancelBtn) editSetupCancelBtn.onclick = () => closeEditSavedSetupDialog();
if (editSetupCloseBtn) editSetupCloseBtn.onclick = () => closeEditSavedSetupDialog();

const DESKTOP_IMAGE_MAKER_HEADER = { "X-Reframed-Image-Maker": "1" };
let batchFolderSession = null;
let batchSubfolderDirty = false;
let batchPoseRunning = false;
let batchCancelRequested = false;
let lastCompletedBatchSubfolder = "";

function setBatchPoseStatus(text, isError = false) {
  if (!batchPoseStatusEl) return;
  batchPoseStatusEl.textContent = text;
  batchPoseStatusEl.classList.toggle("error", isError);
  batchPoseStatusEl.hidden = !text;
}

function selectedBatchPoseInfo() {
  if (!batchPoseSelect) return null;
  const val = batchPoseSelect.value;
  if (val === "__active__") {
    const cur = activePet();
    if (!cur?.sessionInfo) return null;
    return {
      key: "__active__",
      stem: defaultSetupStemForEntry(cur),
      parsed: serializeEntryPoseJson(cur),
    };
  }
  const found = savedSetups.find(r => r.key === val);
  if (!found?.parsed) return null;
  return {
    key: found.key,
    stem: found.stem,
    parsed: found.parsed,
  };
}

function syncBatchPoseDialogUi() {
  if (!batchPoseDialog) return;
  const poseInfo = selectedBatchPoseInfo();
  const petCount = batchFolderSession?.files?.length ?? 0;
  const subfolder = batchSubfolderInput?.value.trim() ?? "";
  if (batchChooseFolderBtn) batchChooseFolderBtn.disabled = batchPoseRunning;
  if (batchPoseSelect) batchPoseSelect.disabled = batchPoseRunning;
  if (batchSubfolderInput) batchSubfolderInput.disabled = batchPoseRunning;
  if (batchFormatSelect) batchFormatSelect.disabled = batchPoseRunning;
  if (batchApplyBodyCheck) batchApplyBodyCheck.disabled = batchPoseRunning;
  if (batchApplyPaintCheck) batchApplyPaintCheck.disabled = batchPoseRunning;
  if (batchApplyClothesCheck) batchApplyClothesCheck.disabled = batchPoseRunning;
  if (batchPoseCloseBtn) batchPoseCloseBtn.disabled = batchPoseRunning;
  if (batchPoseStartBtn) {
    batchPoseStartBtn.disabled = batchPoseRunning || !poseInfo || petCount === 0 || !subfolder;
  }
  if (batchPoseCancelBtn) {
    batchPoseCancelBtn.textContent = batchPoseRunning ? "Stop" : "Close";
  }
  if (batchOpenOutputBtn) {
    batchOpenOutputBtn.hidden = batchPoseRunning || !batchFolderSession || !lastCompletedBatchSubfolder;
  }
}

function populateBatchPoseOptions() {
  if (!batchPoseSelect) return;
  const previous = batchPoseSelect.value;
  const opts = [];
  const cur = activePet();
  if (cur?.sessionInfo) {
    opts.push(new Option(`Current scene item pose (${cur.name})`, "__active__"));
  }
  for (const row of savedSetups) {
    if (!row.parsed) continue;
    const prefix = row.folderPath?.length ? `${row.folderPath.join(" / ")} / ` : "";
    opts.push(new Option(`${prefix}${row.stem} (${row.summary})`, row.key));
  }
  if (!opts.length) {
    const emptyOpt = new Option("Save an animation setup or load a pet first", "");
    emptyOpt.disabled = true;
    opts.push(emptyOpt);
  }
  batchPoseSelect.replaceChildren(...opts);
  const preferred =
    previous && [...batchPoseSelect.options].some(o => !o.disabled && o.value === previous)
      ? previous
      : selectedSavedSetupKey && [...batchPoseSelect.options].some(o => o.value === selectedSavedSetupKey)
        ? selectedSavedSetupKey
        : (opts.find(o => !o.disabled)?.value ?? "");
  batchPoseSelect.value = preferred;

  if (!batchSubfolderDirty) {
    const poseInfo = selectedBatchPoseInfo();
    if (poseInfo && batchSubfolderInput) {
      batchSubfolderInput.value = sanitizeBatchSubfolderName(poseInfo.stem);
    }
  }
  syncBatchPoseDialogUi();
}

function openBatchPoseDialog() {
  if (!batchPoseDialog) return;
  if (!batchPoseRunning) {
    batchSubfolderDirty = false;
    if (batchFormatSelect) batchFormatSelect.value = selectedFormat();
    populateBatchPoseOptions();
    if (!batchFolderSession) {
      setBatchPoseStatus("");
    }
  }
  if (typeof batchPoseDialog.showModal === "function") {
    if (!batchPoseDialog.open) batchPoseDialog.showModal();
  } else {
    batchPoseDialog.setAttribute("open", "");
  }
}

function closeBatchPoseDialog() {
  if (!batchPoseDialog) return;
  if (batchPoseRunning) {
    batchCancelRequested = true;
    setBatchPoseStatus("Stopping after the current pet finishes…", false);
    return;
  }
  if (batchPoseDialog.open) batchPoseDialog.close();
  else batchPoseDialog.removeAttribute("open");
}

if (batchPoseDialog) {
  batchPoseDialog.addEventListener("cancel", event => {
    if (batchPoseRunning) {
      event.preventDefault();
      batchCancelRequested = true;
      setBatchPoseStatus("Stopping after the current pet finishes…", false);
    }
  });
}

async function pickBatchPoseFolder() {
  if (batchPoseRunning) return;
  setBatchPoseStatus("Choosing folder…", false);
  try {
    const response = await fetch("/__desktop/batch-pose/pick-folder", {
      method: "POST",
      headers: DESKTOP_IMAGE_MAKER_HEADER,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw Error(payload?.detail || "Couldn’t open that folder.");
    }
    if (payload.cancelled) {
      setBatchPoseStatus(batchFolderSession ? "" : "Folder selection cancelled.", false);
      return;
    }
    batchFolderSession = payload;
    lastCompletedBatchSubfolder = "";
    const count = Array.isArray(payload.files) ? payload.files.length : 0;
    if (batchFolderSummaryEl) {
      batchFolderSummaryEl.textContent = `${payload.folderName} (${count} Petz ${count === 1 ? "file" : "files"})`;
    }
    if (batchFolderPathEl) {
      batchFolderPathEl.textContent = payload.folderPath || "";
      batchFolderPathEl.hidden = !payload.folderPath;
    }
    if (count === 0) {
      setBatchPoseStatus("No .pet or .pet.json files were found in that folder.", true);
    } else {
      setBatchPoseStatus(`Found ${count} Petz ${count === 1 ? "file" : "files"} ready for batch posing.`, false);
    }
  } catch (error) {
    setBatchPoseStatus(error?.message || "Couldn’t select a folder.", true);
  } finally {
    syncBatchPoseDialogUi();
  }
}

function sendBatchWorkerRequest(message, { portPayload = null, transfers = [] } = {}) {
  return new Promise((resolve, reject) => {
    const id = ++requestSeq;
    if (portPayload) {
      pendingPortPayloads.set(id, portPayload);
    }
    batchRequestHandlers.set(id, data => {
      if (data.type === "petError" || data.type === "renderError") {
        reject(new Error(data.message || "Couldn’t render this pet."));
      } else {
        resolve(data);
      }
    });
    ensureWorker().postMessage({ ...message, id }, transfers);
  });
}

async function renderSingleBatchPetImage(file, posePayload, format) {
  const entry = createSceneEntry({
    file,
    sourceName: file.name,
    name: file.name.replace(/\.(?:pet\.json|pet)$/i, "") || "Pet",
    expectedSupportsHex: true,
  });
  const w = ensureWorker();
  try {
    const readyData = await sendBatchWorkerRequest(
      { type: "addPet", petId: entry.id },
      { portPayload: { file, options: hexOptionsPayload(entry) } },
    );
    entry.sessionInfo = readyData;
    if (readyData.supportsClothes) {
      entry.clothes = Array.isArray(readyData.defaultClothes)
        ? [...readyData.defaultClothes]
        : readyData.equippedClothes
          ? [readyData.equippedClothes]
          : [];
      entry.clothesInitialized = true;
      entry.clothesSlug = entry.clothes[0] ?? "";
    }
    if (readyData.supportsBody) {
      entry.body = { ...DEFAULT_BODY_STATE, ...(readyData.bodyDefaults ?? {}) };
      entry.bodyInitialized = true;
    }
    if (readyData.name?.trim()) entry.name = readyData.name.trim();
    const firstPreset = readyData.presets?.[0];
    if (firstPreset) {
      entry.anim.presetId = firstPreset.id;
      entry.anim.clip = firstPreset.clip;
      entry.anim.inPlace = Boolean(firstPreset.inPlace);
    } else if (readyData.clips?.[0]) {
      entry.anim.clipMode = "all";
      entry.anim.clip = readyData.clips[0].clip;
    }
    applyViewPresetAngles(entry);
    entry.animInitialized = true;

    const { needsRebuild } = applyPoseJsonObject(entry, posePayload, { silentUi: true });
    if (needsRebuild) {
      const rebuilt = await sendBatchWorkerRequest(
        { type: "addPet", petId: entry.id },
        { portPayload: { file, options: hexOptionsPayload(entry) } },
      );
      entry.sessionInfo = rebuilt;
    }

    syncEntryActiveStepBinding(entry);
    const stepRequests = [];
    for (const step of entry.chain) {
      const opts = renderOptionsFor(entry, step.anim);
      if (opts) stepRequests.push({ stepId: step.id, options: opts });
    }
    if (!stepRequests.length) {
      throw Error("Selected pose has no playable animation clip for this pet.");
    }

    const renderRes = await sendBatchWorkerRequest({
      type: "renderPet",
      petId: entry.id,
      chainSteps: stepRequests,
      keepStepIds: entry.chain.map(s => s.id),
    });
    for (const res of renderRes.stepResults ?? []) {
      const step = entry.chain.find(s => s.id === res.stepId);
      if (step) step.fullRender = res;
    }
    syncEntryActiveStepBinding(entry);
    rebuildEntryChainTimeline(entry);
    if (!entry.render?.shots?.length) {
      throw Error("No visible frames remained after applying pose frame cuts.");
    }

    const backdrop = activeBackdrop();
    if (backdrop) {
      const explicitPos =
        posePayload?.placement &&
        (Number(posePayload.placement.x) !== 0 || Number(posePayload.placement.y) !== 0);
      if (!explicitPos) {
        if (!posePayload?.placement?.scale && backgroundSelect.value !== "playscene") {
          setUniformPetScale(
            entry.placement,
            suggestPetScale(entry.render.height, backdrop.width, backdrop.height),
          );
        }
        entry.placement.x = Math.round(backdrop.width * 0.5);
        const scaleY = entry.placement.scaleY ?? entry.placement.scale ?? 1;
        const baseline = Math.round(backdrop.height * 0.82);
        const scaledHeight = Math.round(entry.render.height * scaleY);
        entry.placement.y = scaledHeight > baseline
          ? Math.min(backdrop.height - 8, scaledHeight + 8)
          : baseline;
      }
    } else {
      entry.placement.x = 0;
      entry.placement.y = 0;
    }

    const layer = {
      id: entry.id,
      shots: entry.render.shots,
      bounds: entry.render.bounds,
      x: entry.placement.x,
      y: entry.placement.y,
      scale: entry.placement.scale,
      scaleX: entry.placement.scaleX ?? entry.placement.scale,
      scaleY: entry.placement.scaleY ?? entry.placement.scale,
      rotation: entry.placement.rotation ?? 0,
      flipX: Boolean(entry.placement.flipX),
      framePlacements: entry.render.framePlacements ?? null,
      frameOffset: entry.anim.frameOffset,
      paused: entry.anim.paused,
      endMode: entry.chainEndMode || "loop",
      startDelay: entry.chainStartDelay || 0,
    };
    const layers = [layer];
    const batchFrameCount = computeTimelineSceneFrameCount(layers, IMAGE_LIMITS.maxChainFrames);
    const exportScale = backdrop ? 1 : selectedScale();
    let sceneW, sceneH, originX, originY;
    if (backdrop) {
      sceneW = backdrop.width;
      sceneH = backdrop.height;
      originX = 0;
      originY = 0;
    } else {
      const autoBounds = computeAutoSceneBounds(layers, { shadow: shadowCheck.checked });
      sceneW = autoBounds.width;
      sceneH = autoBounds.height;
      originX = autoBounds.left;
      originY = autoBounds.top;
    }

    const bgMode = resolvedBackgroundMode();
    const bgForeground = activeForeground();
    const wallpaper = activeWallpaper();
    const transparent = bgMode === "transparent" || Boolean(bgMode === "image" && bgImage?.hasAlpha);
    const provenanceFlags =
      (transparent ? PROVENANCE_FLAGS.transparent : 0) |
      (bgMode === "playscene" ? PROVENANCE_FLAGS.playscene : 0) |
      (bgMode === "tile" ? PROVENANCE_FLAGS.wallpaper : 0) |
      (bgMode === "image" ? PROVENANCE_FLAGS.customImage : 0) |
      (shadowCheck.checked ? PROVENANCE_FLAGS.shadow : 0) |
      ((entry.clothes?.length > 0 || Boolean(entry.clothesSlug)) ? PROVENANCE_FLAGS.clothes : 0);

    if (format === "png" || format === "jxl") {
      const stillFrame = entry.anim.paused ? petCurrentFrame(entry) : (entry.anim.frameOffset || 0);
      const comp = compositeSceneFrame({
        width: sceneW,
        height: sceneH,
        originX,
        originY,
        background: bgMode,
        color: bgColor.value,
        wallpaper,
        bgImage: backdrop,
        bgForeground,
        layers,
        frameIndex: stillFrame,
        shadow: shadowCheck.checked,
        shadowMode: bgMode === "transparent" ? "alpha" : "blend",
        outputScale: exportScale,
      });
      embedPixelWatermarkRgba(comp.rgba, comp.width, comp.height);
      const rawPng = encodePhotoRgbaPng(comp.width, comp.height, comp.rgba, {
        preserveAlpha: true,
        maxBytes: IMAGE_LIMITS.maxPngBytes,
      });
      const meta = {
        width: comp.width,
        height: comp.height,
        frameCount: 1,
        scale: exportScale,
        layerCount: 1,
        flags: provenanceFlags | PROVENANCE_FLAGS.watermarked,
        toolId: PROVENANCE_TOOL.imageMaker,
      };
      if (format === "png") {
        return attachPngProvenance(rawPng, { ...meta, format: PROVENANCE_FORMAT.png });
      }
      const made = await browserPictureKeeper().photo(rawPng, { maxPixels: IMAGE_LIMITS.maxJxlPixels });
      if (!made?.file) {
        throw Error("Image exceeds JPEG XL size limits at the current scale.");
      }
      return attachJxlProvenance(made.file, { ...meta, format: PROVENANCE_FORMAT.jxl });
    }

    const playSpec = bgMode === "playscene" ? selectedPlaysceneSpec() : null;
    const photoCopy = bgMode === "image" && bgImage
      ? { width: bgImage.width, height: bgImage.height, rgba: bgImage.rgba.slice() }
      : null;
    const transfers = photoCopy ? [photoCopy.rgba.buffer] : [];
    const encoded = await sendBatchWorkerRequest(
      {
        type: "encodeGif",
        options: {
          width: sceneW,
          height: sceneH,
          originX,
          originY,
          background: bgMode,
          color: bgColor.value,
          wallpaperName: bgMode === "tile" ? wallpaper?.name ?? null : null,
          playsceneKey: playSpec ? playsceneCacheKey(playSpec) : null,
          playsceneSet: playSpec?.set ?? null,
          playsceneId: playSpec?.id ?? null,
          playsceneVariant: playSpec?.variant ?? null,
          playsceneFixture: playSpec?.fixture || "band",
          bgImage: photoCopy,
          layers: [
            {
              id: entry.id,
              x: entry.placement.x,
              y: entry.placement.y,
              scale: entry.placement.scale,
              scaleX: entry.placement.scaleX ?? entry.placement.scale,
              scaleY: entry.placement.scaleY ?? entry.placement.scale,
              rotation: entry.placement.rotation ?? 0,
              flipX: Boolean(entry.placement.flipX),
              framePlacements: entry.render.framePlacements ?? null,
              frameOffset: entry.anim.paused ? petCurrentFrame(entry) : entry.anim.frameOffset,
              paused: entry.anim.paused,
              endMode: entry.chainEndMode || "loop",
              startDelay: entry.chainStartDelay || 0,
              ...(entry.render.chainFrames ? { chainFrames: entry.render.chainFrames } : {}),
              ...(entry.keptFrameIndices ? { keptFrameIndices: entry.keptFrameIndices } : {}),
            },
          ],
          frameCount: batchFrameCount,
          shadow: shadowCheck.checked,
          shadowMode: bgMode === "transparent" ? "stipple" : "blend",
          delay: delayCs(),
          scale: exportScale,
          transparent,
          provenance: {
            layerCount: 1,
            flags: provenanceFlags,
            toolId: PROVENANCE_TOOL.imageMaker,
          },
        },
      },
      { transfers },
    );
    return encoded.bytes;
  } finally {
    w.postMessage({ type: "removePet", id: ++requestSeq, petId: entry.id });
  }
}

function uniqueBatchOutputFilename(petFileName, ext, usedLower) {
  const baseStem = sanitizeBatchSubfolderName(
    String(petFileName ?? "").replace(/\.(?:pet\.json|pet)$/i, ""),
  );
  for (let i = 1; i <= 5000; i++) {
    const suffix = i === 1 ? "" : `-${i}`;
    const maxStem = Math.max(1, 170 - ext.length - 1 - suffix.length);
    const trimmed = baseStem.slice(0, maxStem).replace(/[.\s]+$/g, "") || "Pet";
    const candidate = `${trimmed}${suffix}.${ext}`;
    const key = candidate.toLowerCase();
    if (!usedLower.has(key)) {
      usedLower.add(key);
      return candidate;
    }
  }
  return `Pet-${Date.now()}.${ext}`;
}

async function runBatchPoseFolder() {
  if (batchPoseRunning || !batchFolderSession?.files?.length) return;
  const poseInfo = selectedBatchPoseInfo();
  if (!poseInfo) {
    setBatchPoseStatus("Select a saved animation setup or load a character first.", true);
    return;
  }
  const cleanSubfolder = sanitizeBatchSubfolderName(batchSubfolderInput?.value ?? poseInfo.stem);
  if (batchSubfolderInput) batchSubfolderInput.value = cleanSubfolder;
  const format = ["gif", "png", "jxl"].includes(batchFormatSelect?.value)
    ? batchFormatSelect.value
    : selectedFormat();
  const poseForBatch = filterAnimationSetupForBatch(poseInfo.parsed, {
    applyBody: Boolean(batchApplyBodyCheck?.checked),
    applyPaint: Boolean(batchApplyPaintCheck?.checked),
    applyClothes: Boolean(batchApplyClothesCheck?.checked),
  });

  ensureLocalStorePalettes();
  if (Array.isArray(poseForBatch.clothes) && poseForBatch.clothes.length) {
    ensureClothesCatalog("petz");
  }

  const petFiles = batchFolderSession.files;
  const folderId = batchFolderSession.folderId;
  const usedNames = new Set();
  let written = 0;
  const failures = [];

  batchPoseRunning = true;
  batchCancelRequested = false;
  lastCompletedBatchSubfolder = "";
  if (document.documentElement?.dataset) {
    document.documentElement.dataset.batchPoseRunning = "true";
  }
  if (batchProgressWrap) batchProgressWrap.hidden = false;
  if (batchProgressBar) {
    batchProgressBar.max = petFiles.length;
    batchProgressBar.value = 0;
  }
  if (batchProgressCount) batchProgressCount.textContent = `0 / ${petFiles.length}`;
  syncBatchPoseDialogUi();

  try {
    for (let index = 0; index < petFiles.length; index++) {
      if (batchCancelRequested) break;
      const item = petFiles[index];
      const outName = uniqueBatchOutputFilename(item.name, format, usedNames);
      setBatchPoseStatus(
        `Posing ${index + 1} of ${petFiles.length}: ${item.name} → ${cleanSubfolder}/${outName}…`,
        false,
      );
      try {
        const petResp = await fetch(
          `/__desktop/batch-pose/pet?folderId=${encodeURIComponent(folderId)}&name=${encodeURIComponent(item.name)}`,
          { headers: DESKTOP_IMAGE_MAKER_HEADER },
        );
        if (!petResp.ok) {
          const errJson = await petResp.json().catch(() => ({}));
          throw Error(errJson?.detail || `Could not read ${item.name}`);
        }
        const petBytes = new Uint8Array(await petResp.arrayBuffer());
        const fileObj = new File([petBytes], item.name, { type: "application/octet-stream" });
        const outBytes = await renderSingleBatchPetImage(fileObj, poseForBatch, format);

        const writeResp = await fetch(
          `/__desktop/batch-pose/write?folderId=${encodeURIComponent(folderId)}&subfolder=${encodeURIComponent(cleanSubfolder)}&filename=${encodeURIComponent(outName)}`,
          {
            method: "POST",
            headers: {
              ...DESKTOP_IMAGE_MAKER_HEADER,
              "Content-Type": "application/octet-stream",
            },
            body: outBytes,
          },
        );
        if (!writeResp.ok) {
          const errJson = await writeResp.json().catch(() => ({}));
          throw Error(errJson?.detail || `Could not write ${outName}`);
        }
        written++;
      } catch (err) {
        failures.push(`${item.name}: ${err?.message || "failed"}`);
      }

      if (batchProgressBar) batchProgressBar.value = index + 1;
      if (batchProgressCount) batchProgressCount.textContent = `${index + 1} / ${petFiles.length}`;
    }

    if (written > 0) {
      lastCompletedBatchSubfolder = cleanSubfolder;
    }
    if (batchCancelRequested) {
      setBatchPoseStatus(
        `Stopped batch posing (${written} of ${petFiles.length} saved in ${cleanSubfolder}).`,
        false,
      );
    } else if (failures.length && written === 0) {
      setBatchPoseStatus(`Batch posing failed (${failures[0]}).`, true);
    } else if (failures.length) {
      setBatchPoseStatus(
        `Saved ${written} of ${petFiles.length} posed ${format.toUpperCase()} files in “${cleanSubfolder}” (${failures.length} skipped: ${failures[0]}).`,
        true,
      );
    } else {
      setBatchPoseStatus(
        `Saved ${written} posed ${format.toUpperCase()} ${written === 1 ? "file" : "files"} in subfolder “${cleanSubfolder}”.`,
        false,
      );
    }
  } finally {
    batchPoseRunning = false;
    batchCancelRequested = false;
    if (document.documentElement?.dataset) {
      delete document.documentElement.dataset.batchPoseRunning;
    }
    syncBatchPoseDialogUi();
  }
}

async function openCompletedBatchOutputFolder() {
  if (!batchFolderSession?.folderId || !lastCompletedBatchSubfolder) return;
  try {
    const resp = await fetch("/__desktop/batch-pose/open-output", {
      method: "POST",
      headers: {
        ...DESKTOP_IMAGE_MAKER_HEADER,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        folderId: batchFolderSession.folderId,
        subfolder: lastCompletedBatchSubfolder,
      }),
    });
    if (!resp.ok) {
      const errJson = await resp.json().catch(() => ({}));
      throw Error(errJson?.detail || "Couldn’t open output subfolder.");
    }
  } catch (error) {
    setBatchPoseStatus(error?.message || "Couldn’t open output subfolder.", true);
  }
}

if (openBatchPoseBtn) {
  openBatchPoseBtn.onclick = () => openBatchPoseDialog();
}
document.addEventListener("image-maker-open-batch-pose", () => openBatchPoseDialog());
if (batchChooseFolderBtn) {
  batchChooseFolderBtn.onclick = () => {
    void pickBatchPoseFolder();
  };
}
if (batchPoseSelect) {
  batchPoseSelect.onchange = () => {
    if (!batchSubfolderDirty && batchSubfolderInput) {
      const info = selectedBatchPoseInfo();
      if (info) batchSubfolderInput.value = sanitizeBatchSubfolderName(info.stem);
    }
    syncBatchPoseDialogUi();
  };
}
if (batchSubfolderInput) {
  batchSubfolderInput.oninput = () => {
    batchSubfolderDirty = Boolean(batchSubfolderInput.value.trim());
    syncBatchPoseDialogUi();
  };
}
if (batchPoseStartBtn) {
  batchPoseStartBtn.onclick = () => {
    void runBatchPoseFolder();
  };
}
if (batchPoseCancelBtn) batchPoseCancelBtn.onclick = () => closeBatchPoseDialog();
if (batchPoseCloseBtn) batchPoseCloseBtn.onclick = () => closeBatchPoseDialog();
if (batchOpenOutputBtn) {
  batchOpenOutputBtn.onclick = () => {
    void openCompletedBatchOutputFolder();
  };
}

window.addEventListener("reframed-close-request", event => {
  if (batchPoseRunning && !window.confirm("Batch posing is still running. Stop and exit Image Maker?")) {
    event.preventDefault();
  }
});

function ensureSetupsFileManager() {
  if (setupsFileManager) return setupsFileManager;
  const layer = document.createElement("div");
  layer.id = "image-maker-file-manager";
  Object.assign(layer.style, {
    position: "fixed",
    inset: "0",
    zIndex: "10000",
    pointerEvents: "none",
  });
  document.body.append(layer);
  setupsFileManager = createImageMakerSetupsFileManager({
    container: layer,
    storage: getLocalStorageSafe(),
    indexedDB: globalThis.indexedDB,
    i18n: setupsI18n,
    tree: ensureSetupsTree(),
    bin: ensureSetupsRecycleBin(),
    getFormat: () => setupArchiveFormat,
    setFormat: fmt => setSetupArchiveFormat(fmt),
    canApply: () => Boolean(activePet()?.sessionInfo),
    onApplySetup: async (parsed, name) => {
      applyParsedSetupToActivePet(parsed, name);
    },
    onLibraryChanged: async () => {
      await refreshSavedSetupsLibrary();
    },
    download: ({ name, bytes }) => {
      const mime = /\.zip$/i.test(name) ? "application/zip" : "application/json";
      triggerDownload(new Blob([bytes], { type: mime }), name);
    },
  });
  return setupsFileManager;
}

openSetupsManagerBtn.onclick = () => {
  void ensureSetupsFileManager().open();
};

exportPoseJsonBtn.onclick = async () => {
  const entry = activePet();
  const selectedRow = selectedSavedSetupRow();
  if (setupArchiveFormat === "zip") {
    let store = null;
    try {
      const desktopResources = isDesktopImageMakerResources();
      store = (desktopResources || globalThis.indexedDB)
        ? await openImageMakerSetupsStore({ create: desktopResources, desktopResources }).catch(() => null)
        : null;
      const fallbackSetup = entry?.sessionInfo
        ? {
            name: `${defaultSetupStemForEntry(entry)}.json`,
            payload: serializeEntryPoseJson(entry),
          }
        : null;
      let zipResult;
      if (store) {
        zipResult = await exportAllSetupsZip({
          store,
          tree: ensureSetupsTree(),
          fallbackSetup,
        });
      } else if (fallbackSetup) {
        const cleanName = normalizeAnimationSetupFilename(fallbackSetup.name);
        const bytes = serializeAnimationSetupBytes(fallbackSetup.payload);
        const zipBytes = await encodeAnimationSetupsZip([{ name: cleanName, bytes, folderPath: [] }]);
        zipResult = {
          bytes: zipBytes,
          count: 1,
          filename: `${cleanName.replace(/\.json$/i, "")}-setup.zip`,
        };
      } else {
        setPoseJsonStatus("Save an animation setup or load a character first.", true);
        return;
      }
      triggerDownload(
        new Blob([zipResult.bytes], { type: "application/zip" }),
        zipResult.filename,
      );
      setPoseJsonStatus(
        `Exported ${zipResult.count} setup${zipResult.count === 1 ? "" : "s"} to ${zipResult.filename}`,
        false,
      );
    } catch (error) {
      setPoseJsonStatus(
        imageMakerSetupRefusal(error, setupsI18n.t) || "Couldn’t export setups ZIP.",
        true,
      );
    } finally {
      try {
        store?.close?.();
      } catch {}
    }
    return;
  }

  if (entry?.sessionInfo) {
    const payload = serializeEntryPoseJson(entry);
    const formatted = JSON.stringify(payload, null, 2) + "\n";
    const filename = `${sanitizeStem(entry.file?.name ?? entry.name)}-pose.json`;
    triggerDownload(new Blob([formatted], { type: "application/json" }), filename);
    setPoseJsonStatus(`Saved ${filename}`, false);
    return;
  }
  if (selectedRow) {
    triggerDownload(
      new Blob([selectedRow.bytes], { type: "application/json" }),
      selectedRow.name,
    );
    setPoseJsonStatus(`Saved ${selectedRow.name}`, false);
  }
};

async function importSetupFiles(fileList, { applyFirstToActive = true } = {}) {
  const files = [...(fileList ?? [])].filter(Boolean);
  if (!files.length) return;
  let store = null;
  try {
    for (const file of files) {
      const limit = /\.zip$/i.test(file.name)
        ? 64 * 1024 * 1024
        : 2 * 1024 * 1024;
      if (!file.size || file.size > limit) {
        setPoseJsonStatus(
          /\.zip$/i.test(file.name)
            ? "Choose a setups ZIP archive no larger than 64 MB."
            : "Choose a pose JSON file no larger than 2 MB.",
          true,
        );
        return;
      }
    }
    const desktopResources = isDesktopImageMakerResources();
    const canPersist = desktopResources || Boolean(globalThis.indexedDB);
    if (canPersist) {
      store = await openImageMakerSetupsStore({ desktopResources });
      const saved = await importSetupsIntoLibrary({
        store,
        tree: ensureSetupsTree(),
        inputs: files,
        replace: true,
      });
      try {
        store.close();
      } catch {}
      store = null;
      if (saved.length) {
        selectedSavedSetupKey = saved[0].key;
      }
      await refreshSavedSetupsLibrary();
      if (applyFirstToActive && saved.length === 1 && activePet()?.sessionInfo && saved[0].parsed) {
        applyParsedSetupToActivePet(saved[0].parsed, saved[0].name);
      } else {
        setPoseJsonStatus(
          saved.length === 1
            ? `Imported ${saved[0].name} into Saved animations.`
            : `Imported ${saved.length} animation setups into Saved animations.`,
          false,
        );
      }
      return;
    }

    const first = files[0];
    const rawBytes = new Uint8Array(await first.arrayBuffer());
    if (isZipBytes(rawBytes) || /\.zip$/i.test(first.name)) {
      const { decodeAnimationSetupsZip } = await import("./setups.js");
      const decoded = await decodeAnimationSetupsZip(rawBytes);
      if (applyFirstToActive && activePet()?.sessionInfo && decoded.entries[0]?.parsed) {
        applyParsedSetupToActivePet(decoded.entries[0].parsed, decoded.entries[0].name);
      }
      return;
    }
    const { parsed } = validateAnimationSetupBytes(
      normalizeAnimationSetupFilename(first.name),
      rawBytes,
    );
    if (applyFirstToActive && activePet()?.sessionInfo) {
      applyParsedSetupToActivePet(parsed, first.name);
    }
  } catch (error) {
    setPoseJsonStatus(
      imageMakerSetupRefusal(error, setupsI18n.t) || "Couldn’t import that animation setup.",
      true,
    );
  } finally {
    try {
      store?.close?.();
    } catch {}
  }
}

importPoseJsonInput.onchange = event => {
  const files = [...(event.target.files ?? [])];
  event.target.value = "";
  if (files.length) void importSetupFiles(files);
};

posePresetBar.ondragover = event => {
  event.preventDefault();
};
posePresetBar.ondrop = event => {
  event.preventDefault();
  const files = [...(event.dataTransfer?.files ?? [])].filter(f =>
    /\.(?:zip|json)$/i.test(f.name),
  );
  if (files.length) void importSetupFiles(files);
};

backgroundSelect.onchange = () => {
  const mode = backgroundSelect.value;
  syncBackgroundControls();
  if (mode === "playscene" && activePlayscene) {
    arrangePetsForBackground("playscene");
  } else if (mode === "image" && bgImage) {
    arrangePetsForBackground("image");
  } else if (mode !== "playscene" && mode !== "image") {
    if (readyPets().some(p => p.placement.mode !== "auto")) arrangePetsForBackground("auto");
  }
  refreshScene();
};
bgColor.oninput = () => {
  if (sceneMetrics) drawSceneFrame(frameIndex);
};
wallpaperSelect.onchange = () => {
  if (sceneMetrics) drawSceneFrame(frameIndex);
};
playsceneSelect.onchange = () => {
  syncPlaysceneVariants();
  ensureSelectedPlayscene();
};
playsceneVariantSelect.onchange = () => ensureSelectedPlayscene();
playsceneFixtureSelect.onchange = () => ensureSelectedPlayscene();

bgImageInput.onchange = event => {
  void selectBackgroundImage(event.target.files[0]);
  event.target.value = "";
};
removeBgImage.onclick = () => {
  bgImage = null;
  bgImageName.textContent = "PNG, JPEG, WebP, BMP or JPEG XL";
  removeBgImage.hidden = true;
  bgImageStatus.hidden = true;
  if (backgroundSelect.value === "image") backgroundSelect.value = "transparent";
  syncBackgroundControls();
  arrangePetsForBackground("auto");
  refreshScene();
};

stepCustomPlacementCheck.onchange = () => {
  const entry = activePet();
  const step = activeChainStep(entry);
  if (!entry || !step || (entry.chain?.length ?? 0) <= 1) return;
  step.useStepPlacement = stepCustomPlacementCheck.checked;
  if (step.useStepPlacement && !step.stepPlacement) {
    step.stepPlacement = effectiveStepBasePlacement(entry, entry.activeStepIndex ?? 0);
  }
  if (!step.useStepPlacement) {
    step.glidePlacement = false;
  }
  rebuildEntryChainTimeline(entry);
  if (step.useStepPlacement) focusPreviewOnEditableStepFrame(entry);
  syncPlacementControls();
  refreshScene();
};

stepGlidePlacementCheck.onchange = () => {
  const entry = activePet();
  const step = activeChainStep(entry);
  if (!entry || !step || !step.useStepPlacement) return;
  step.glidePlacement = stepGlidePlacementCheck.checked;
  rebuildEntryChainTimeline(entry);
  syncPlacementControls();
  refreshScene();
};

petScaleInput.oninput = () => {
  const entry = activePet();
  if (!entry) return;
  const targetPl = editablePlacementFor(entry) ?? entry.placement;
  setUniformPetScale(targetPl, Number(petScaleInput.value) || 1);
  if (linkedPartnerOf(entry)) alignPairPositions(entry);
  commitEditablePlacementUpdate(entry);
  syncPlacementControls();
  refreshScene();
};
petRotationInput.oninput = () => {
  const entry = activePet();
  if (!entry) return;
  const targetPl = editablePlacementFor(entry) ?? entry.placement;
  targetPl.rotation = normalizeRotation(Number(petRotationInput.value) || 0);
  commitEditablePlacementUpdate(entry);
  syncPlacementControls();
  drawSceneFrame(frameIndex);
  updateDimensionsAndScale();
};
petFlipXCheck.onchange = () => {
  const entry = activePet();
  if (!entry) return;
  const targetPl = editablePlacementFor(entry) ?? entry.placement;
  targetPl.flipX = petFlipXCheck.checked;
  commitEditablePlacementUpdate(entry);
  syncPlacementControls();
  refreshScene();
};
petXInput.oninput = () => {
  const entry = activePet();
  if (!entry) return;
  const nextX = Number(petXInput.value) || 0;
  const partner = linkedPartnerOf(entry);
  if (partner) {
    const backdrop = activeBackdrop();
    const { dx } = clampPairMoveDelta({
      startLeaderX: entry.placement.x,
      startLeaderY: entry.placement.y,
      startFollowerX: partner.placement.x,
      startFollowerY: partner.placement.y,
      dx: nextX - entry.placement.x,
      dy: 0,
      backdropWidth: backdrop?.width ?? null,
    });
    entry.placement.x = Math.round(entry.placement.x + dx);
    partner.placement.x = Math.round(partner.placement.x + dx);
  } else {
    const targetPl = editablePlacementFor(entry) ?? entry.placement;
    targetPl.x = nextX;
    commitEditablePlacementUpdate(entry);
  }
  syncPlacementControls();
  drawSceneFrame(frameIndex);
  updateDimensionsAndScale();
};
petYInput.oninput = () => {
  const entry = activePet();
  if (!entry) return;
  const nextY = Number(petYInput.value) || 0;
  const partner = linkedPartnerOf(entry);
  if (partner) {
    const dy = Math.round(nextY - entry.placement.y);
    entry.placement.y = Math.round(entry.placement.y + dy);
    partner.placement.y = Math.round(partner.placement.y + dy);
  } else {
    const targetPl = editablePlacementFor(entry) ?? entry.placement;
    targetPl.y = nextY;
    commitEditablePlacementUpdate(entry);
  }
  syncPlacementControls();
  drawSceneFrame(frameIndex);
  updateDimensionsAndScale();
};
centerPetButton.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  const backdrop = activeBackdrop();
  const targetX = backdrop ? Math.round(backdrop.width / 2) : 0;
  const targetY = backdrop ? Math.round(backdrop.height * 0.82) : 0;
  const partner = linkedPartnerOf(entry);
  if (partner) {
    const dx = targetX - entry.placement.x;
    const dy = targetY - entry.placement.y;
    entry.placement.x = targetX;
    entry.placement.y = targetY;
    partner.placement.x = Math.round(partner.placement.x + dx);
    partner.placement.y = Math.round(partner.placement.y + dy);
    alignPairPositions(entry);
  } else {
    const targetPl = editablePlacementFor(entry) ?? entry.placement;
    targetPl.x = targetX;
    targetPl.y = targetY;
    commitEditablePlacementUpdate(entry);
  }
  syncPlacementControls();
  refreshScene();
};
resetBoxButton.onclick = () => {
  const entry = activePet();
  if (!entry) return;
  const targetPl = editablePlacementFor(entry) ?? entry.placement;
  const bh = entry.render ? Math.max(1, entry.render.bounds.bottom - entry.render.bounds.top) : 0;
  const oldSy = targetPl.scaleY ?? targetPl.scale ?? 1;
  const centerY = targetPl.y - (bh * oldSy) / 2;
  const defScale = defaultPetScaleForBackdrop(entry);
  setUniformPetScale(targetPl, defScale);
  targetPl.rotation = 0;
  targetPl.flipX = false;
  if (canMovePets() && bh > 0) {
    targetPl.y = Math.round(centerY + (bh * defScale) / 2);
  }
  if (linkedPartnerOf(entry)) alignPairPositions(entry);
  commitEditablePlacementUpdate(entry);
  syncPlacementControls();
  refreshScene();
};

shadowCheck.onchange = () => refreshScene();

for (const radio of document.querySelectorAll('input[name="scale"]')) {
  radio.onchange = () => updateDimensionsAndScale();
}
for (const radio of document.querySelectorAll('input[name="format"]')) {
  radio.onchange = () => {
    updateDimensionsAndScale();
    if (sceneMetrics) drawSceneFrame(frameIndex);
  };
}
for (const radio of engineSpeedRadios) {
  radio.onchange = () => {
    if (radio.checked) setEngineSpeed(radio.value);
  };
}
speedPreset.onchange = () => {
  if (speedPreset.value === "custom") return;
  if (speedPreset.value === "petz4") {
    setEngineSpeed("4");
    return;
  }
  if (speedPreset.value === "5") {
    setEngineSpeed("5");
    return;
  }
  setCustomDelay(Number(speedPreset.value));
};
const handleDelaySlider = () => {
  setCustomDelay(Number(delayInput.value));
};
delayInput.oninput = handleDelaySlider;
delayInput.onchange = handleDelaySlider;

function stepActivePetFrame(delta) {
  const target = playbackTargetPet();
  if (!target) return;
  const count = target.render.shots.length;
  if (count <= 1) return;
  const current = petCurrentFrame(target);
  const nextFrameIdx = (((current + delta) % count) + count) % count;
  target.anim.frameOffset = nextFrameIdx;
  target.anim.paused = true;
  const partner = linkedPartnerOf(target);
  if (partner?.render?.shots?.length > 1) {
    const pCount = partner.render.shots.length;
    partner.anim.frameOffset = nextFrameIdx % pCount;
    partner.anim.paused = true;
  }
  drawSceneFrame(frameIndex);
  startPlayback();
  updateDimensionsAndScale();
}

frameScrubber.oninput = () => {
  const target = playbackTargetPet();
  if (!target?.render) return;
  const count = target.render.shots.length;
  if (count <= 1) return;
  const nextIdx = Math.max(0, Math.min(count - 1, Math.trunc(Number(frameScrubber.value) || 1) - 1));
  target.anim.frameOffset = nextIdx;
  target.anim.paused = true;
  const partner = linkedPartnerOf(target);
  if (partner?.render?.shots?.length > 1) {
    partner.anim.frameOffset = nextIdx % partner.render.shots.length;
    partner.anim.paused = true;
  }
  drawSceneFrame(frameIndex);
  startPlayback();
  updateDimensionsAndScale();
};

togglePlay.onclick = () => {
  const target = playbackTargetPet();
  if (!target) return;
  const count = target.render.shots.length;
  if (count <= 1 && !(target.chainStartDelay > 0)) return;
  const partner = linkedPartnerOf(target);
  if (target.anim.paused) {
    const resumeCur = petCurrentFrame(target);
    const delay = Math.max(0, Math.trunc(Number(target.chainStartDelay) || 0));
    const endMode = target.chainEndMode || "loop";
    const otherPlaying = readyPets().some(
      other => other.id !== target.id && other.id !== partner?.id && !other.anim.paused,
    );
    if ((endMode === "hold" || endMode === "hide" || delay > 0) && !otherPlaying) {
      frameIndex = delay + resumeCur;
      target.anim.frameOffset = 0;
    } else if (endMode === "pingpong" && count > 1) {
      const period = count * 2 - 2;
      const rel = frameIndex - delay;
      target.anim.frameOffset = (((resumeCur - rel) % period) + period) % period;
    } else {
      const rel = frameIndex - delay;
      target.anim.frameOffset = count > 0 ? (((resumeCur - rel) % count) + count) % count : 0;
    }
    target.anim.paused = false;
    if (partner?.render?.shots?.length > 1) {
      const pCount = partner.render.shots.length;
      partner.anim.frameOffset = target.anim.frameOffset % pCount;
      partner.anim.paused = false;
    }
  } else {
    const cur = petCurrentFrame(target);
    target.anim.frameOffset = cur;
    target.anim.paused = true;
    if (partner?.render?.shots?.length > 1) {
      partner.anim.frameOffset = cur % partner.render.shots.length;
      partner.anim.paused = true;
    }
  }
  drawSceneFrame(frameIndex);
  startPlayback();
  updateDimensionsAndScale();
};
prevFrame.onclick = () => stepActivePetFrame(-1);
nextFrame.onclick = () => stepActivePetFrame(1);
togglePlayAll.onclick = () => {
  const ready = readyPets();
  if (!ready.length) return;
  const pauseAll = anyPetPlaying();
  const handled = new Set();
  for (const entry of ready) {
    if (handled.has(entry.id)) continue;
    const count = entry.render.shots.length;
    if (count <= 1 && !(entry.chainStartDelay > 0)) continue;
    const partner = linkedPartnerOf(entry);
    if (partner?.render?.shots?.length > 1) {
      const leader = entry.pairLink.role === "A" ? entry : partner;
      const follower = leader === entry ? partner : entry;
      enforcePairFrameCountLock(leader, follower);
      const shared = Math.max(1, leader.render.shots.length);
      const delay = Math.max(0, Math.trunc(Number(leader.chainStartDelay) || 0));
      handled.add(leader.id);
      handled.add(follower.id);
      if (pauseAll) {
        const cur = petCurrentFrame(leader) % shared;
        leader.anim.frameOffset = cur;
        follower.anim.frameOffset = cur;
        leader.anim.paused = true;
        follower.anim.paused = true;
      } else {
        const cur = petCurrentFrame(leader) % shared;
        const rel = frameIndex - delay;
        const off = (((cur - rel) % shared) + shared) % shared;
        leader.anim.frameOffset = off;
        follower.anim.frameOffset = off;
        leader.anim.paused = false;
        follower.anim.paused = false;
      }
      continue;
    }
    if (pauseAll) {
      entry.anim.frameOffset = petCurrentFrame(entry);
      entry.anim.paused = true;
    } else if (entry.anim.paused) {
      const delay = Math.max(0, Math.trunc(Number(entry.chainStartDelay) || 0));
      const rel = frameIndex - delay;
      if ((entry.chainEndMode || "loop") === "pingpong" && count > 1) {
        const period = count * 2 - 2;
        entry.anim.frameOffset = (((entry.anim.frameOffset - rel) % period) + period) % period;
      } else {
        entry.anim.frameOffset = count > 0 ? (((entry.anim.frameOffset - rel) % count) + count) % count : 0;
      }
      entry.anim.paused = false;
    }
  }
  drawSceneFrame(frameIndex);
  startPlayback();
  updateDimensionsAndScale();
};

download.onclick = async () => {
  const loaded = readyPets();
  if (!loaded.length || !sceneMetrics || encoding) return;
  const fmt = selectedFormat();
  encoding = true;
  encodeId++;
  const currentEncode = encodeId;
  download.disabled = true;
  exportStatus.classList.remove("error");

  const layers = sceneLayers();
  const bgMode = resolvedBackgroundMode();
  const backdrop = activeBackdrop();
  const bgForeground = activeForeground();
  const wallpaper = activeWallpaper();
  const transparent = bgMode === "transparent" || Boolean(bgMode === "image" && bgImage?.hasAlpha);
  const provenanceFlags =
    (transparent ? PROVENANCE_FLAGS.transparent : 0) |
    (bgMode === "playscene" ? PROVENANCE_FLAGS.playscene : 0) |
    (bgMode === "tile" ? PROVENANCE_FLAGS.wallpaper : 0) |
    (bgMode === "image" ? PROVENANCE_FLAGS.customImage : 0) |
    (shadowCheck.checked ? PROVENANCE_FLAGS.shadow : 0) |
    (loaded.some(entry => entry.clothes?.length > 0 || Boolean(entry.clothesSlug)) ? PROVENANCE_FLAGS.clothes : 0);

  if (fmt === "png" || fmt === "jxl") {
    exportStatus.textContent = fmt === "jxl" ? "Encoding JPEG XL…" : "Encoding PNG…";
    try {
      const comp = compositeSceneFrame({
        width: sceneMetrics.width,
        height: sceneMetrics.height,
        originX: sceneMetrics.originX,
        originY: sceneMetrics.originY,
        background: bgMode,
        color: bgColor.value,
        wallpaper,
        bgImage: backdrop,
        bgForeground,
        layers,
        frameIndex,
        shadow: shadowCheck.checked,
        shadowMode: bgMode === "transparent" ? "alpha" : "blend",
        outputScale: sceneMetrics.exportScale,
      });
      embedPixelWatermarkRgba(comp.rgba, comp.width, comp.height);
      const rawPng = encodePhotoRgbaPng(comp.width, comp.height, comp.rgba, {
        preserveAlpha: true,
        maxBytes: IMAGE_LIMITS.maxPngBytes,
      });
      const meta = {
        width: comp.width,
        height: comp.height,
        frameCount: 1,
        scale: sceneMetrics.exportScale,
        layerCount: loaded.length,
        flags: provenanceFlags | PROVENANCE_FLAGS.watermarked,
        toolId: PROVENANCE_TOOL.imageMaker,
      };
      if (fmt === "png") {
        const pngBytes = attachPngProvenance(rawPng, { ...meta, format: PROVENANCE_FORMAT.png });
        const filename = `${exportStem()}.png`;
        triggerDownload(new Blob([pngBytes], { type: "image/png" }), filename);
        const sizeText = formatBytes(pngBytes.length);
        exportStatus.textContent = `Saved ${filename} (${sizeText})`;
        result.textContent = sizeText;
      } else {
        const made = await browserPictureKeeper().photo(rawPng, { maxPixels: IMAGE_LIMITS.maxJxlPixels });
        if (currentEncode !== encodeId) return;
        if (!made?.file) {
          const maxJxlMp = Math.round(IMAGE_LIMITS.maxJxlPixels / 1_048_576);
          throw Error(made?.reason === "dimensions"
            ? `Image exceeds the ${maxJxlMp} MP (${IMAGE_LIMITS.maxJxlSide} px per side) JPEG XL limit. Choose a smaller scale or PNG.`
            : made?.reason === "size"
              ? "Image exceeds the 16 MB JPEG XL file size limit. Choose a smaller scale or PNG."
              : "Couldn’t encode JPEG XL. Try again or download PNG.");
        }
        const jxlBytes = attachJxlProvenance(made.file, { ...meta, format: PROVENANCE_FORMAT.jxl });
        const filename = `${exportStem()}.jxl`;
        triggerDownload(new Blob([jxlBytes], { type: "image/jxl" }), filename);
        const sizeText = formatBytes(jxlBytes.length);
        exportStatus.textContent = `Saved ${filename} (${sizeText})`;
        result.textContent = sizeText;
      }
    } catch (error) {
      exportStatus.textContent = error?.message || "Couldn’t encode this image.";
      exportStatus.classList.add("error");
    } finally {
      if (currentEncode === encodeId) {
        encoding = false;
        updateDimensionsAndScale();
      }
    }
    return;
  }

  exportStatus.textContent = "Encoding GIF…";
  const playSpec = bgMode === "playscene" ? selectedPlaysceneSpec() : null;
  const photoCopy = bgMode === "image" && bgImage
    ? { width: bgImage.width, height: bgImage.height, rgba: bgImage.rgba.slice() }
    : null;
  const transfers = photoCopy ? [photoCopy.rgba.buffer] : [];
  ensureWorker().postMessage({
    type: "encodeGif",
    id: currentEncode,
    options: {
      width: sceneMetrics.width,
      height: sceneMetrics.height,
      originX: sceneMetrics.originX,
      originY: sceneMetrics.originY,
      background: bgMode,
      color: bgColor.value,
      wallpaperName: bgMode === "tile" ? wallpaper?.name ?? null : null,
      playsceneKey: playSpec ? playsceneCacheKey(playSpec) : null,
      playsceneSet: playSpec?.set ?? null,
      playsceneId: playSpec?.id ?? null,
      playsceneVariant: playSpec?.variant ?? null,
      playsceneFixture: playSpec?.fixture || "band",
      bgImage: photoCopy,
      layers: loaded.map(entry => ({
        id: entry.id,
        x: entry.placement.x,
        y: entry.placement.y,
        scale: entry.placement.scale,
        scaleX: entry.placement.scaleX ?? entry.placement.scale,
        scaleY: entry.placement.scaleY ?? entry.placement.scale,
        rotation: entry.placement.rotation ?? 0,
        flipX: Boolean(entry.placement.flipX),
        framePlacements: entry.render.framePlacements ?? null,
        frameOffset: entry.anim.paused ? petCurrentFrame(entry) : entry.anim.frameOffset,
        paused: entry.anim.paused,
        endMode: entry.chainEndMode || "loop",
        startDelay: entry.chainStartDelay || 0,
        ...(entry.render.chainFrames ? { chainFrames: entry.render.chainFrames } : {}),
        ...(entry.keptFrameIndices ? { keptFrameIndices: entry.keptFrameIndices } : {}),
      })),
      frameCount: sceneMetrics.frameCount,
      shadow: shadowCheck.checked,
      shadowMode: bgMode === "transparent" ? "stipple" : "blend",
      delay: delayCs(),
      scale: sceneMetrics.exportScale,
      transparent,
      provenance: {
        layerCount: loaded.length,
        flags: provenanceFlags,
        toolId: PROVENANCE_TOOL.imageMaker,
      },
    },
  }, transfers);
};

function syncGameChooserUi(enabled) {
  gameChooserEnabled = Boolean(enabled);
  const previousGame = catalogGameSelect.value || "petz";
  const games = gameChooserEnabled ? ["petz", "oddballz", "babyz"] : ["petz"];
  catalogGameSelect.replaceChildren(...games.map(id => new Option(GAME_LABELS[id], id)));
  catalogGameSelect.value = games.includes(previousGame) ? previousGame : "petz";
  renderedCatalogSelectKey = "";
  populatePlayscenes();
  if (backgroundSelect.value === "playscene") {
    syncPlaysceneVariants();
  }
  updateDropText();
  if (!status.hidden && !pets.length && !usingFixedBackdrop() && !status.classList.contains("error")) {
    status.textContent = gameChooserEnabled ? "No item selected" : "No pet selected";
  }
  syncCatalogControls();
  if (!activePet()) syncClothesUi();
  if (gameChooserEnabled) ensureLocalStorePalettes();
}

async function loadRuntimeConfig() {
  try {
    const response = await fetch("/api/runtime-config", { cache: "no-store" });
    if (!response.ok) return;
    const cfg = await response.json();
    syncGameChooserUi(Boolean(cfg?.gameChooser));
    if (catalogDetails.open) ensureCatalogLoaded(catalogGameSelect.value || "petz");
  } catch {
    // Keep Petz-only defaults when runtime-config is unavailable.
  }
}

syncGameChooserUi(false);
syncAngleOutputs();
syncBackgroundControls();
syncExpressionControls();
syncClothesUi();
restoreStoredTiming();
restoreStoredSetupFormat();
updateFormatUi();
renderPetList();
void refreshSavedSetupsLibrary();
ensureLocalStorePalettes();
void loadRuntimeConfig();
