import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = name => fs.readFileSync(new URL("../../web/" + name, import.meta.url), "utf8");
const html = read("petz/image/index.html");
const css = read("petz/image/style.css");

const tags = source => [...source.matchAll(/<(\w+)([^>]*)>/g)].map(([, tag, attrs]) => ({
  tag,
  attributes: Object.fromEntries([...attrs.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])),
}));

test("Image Maker page is CSP-clean and loads only local assets", () => {
  assert.match(html, /^<!doctype html>\r?\n<html lang="en">/);
  assert.doesNotMatch(html, /<style|style=|\son\w+=/i);
  assert.match(html, /<title>Image Maker · Reframed<\/title>/);
  assert.match(html, /<h1>Image Maker<\/h1>/);
  const elements = tags(html);
  assert.deepEqual(
    elements.filter(e => e.tag === "script").map(e => e.attributes),
    [{ type: "module", src: "/petz/image/app.js" }],
  );
  const refs = elements
    .filter(e => e.tag !== "a")
    .flatMap(e => [e.attributes.href, e.attributes.src])
    .filter(Boolean);
  assert.deepEqual(refs, [
    "/petz/image/icon.png",
    "/shared/xp-window.css",
    "/petz/image/style.css",
    "/petz/image/app.js",
    "/petz/image/icon.png",
  ]);
  assert.doesNotMatch(css, /url\(|@import|https?:/i);
  assert.match(css, /image-rendering:\s*pixelated/);
});

test("Image Maker exposes multi-pet tabs, cross-game catalog, Petz and Babyz clothes, wallpapers, playscenes, background upload, placement, and GIF/PNG/JXL download controls", () => {
  const elements = tags(html);
  const ids = new Set(elements.map(e => e.attributes.id).filter(Boolean));
  for (const required of [
    "scene-items-title",
    "pet", "pet-count", "pet-bar", "pet-list", "active-pet-label", "duplicate-pet", "move-back", "move-front", "clear-pets",
    "catalog", "catalog-game", "catalog-kind", "catalog-item", "catalog-little-one", "catalog-seed", "add-catalog", "catalog-status",
    "hex", "hex-breed-row", "hex-palette-row", "hex-palette-select-row", "hex-palette-select",
    "hex-textures-row", "hex-texture-names", "hex-irises-row", "hex-transparent-row",
    "breed", "palette", "textures", "texture-chips", "session-textures-note", "irises", "transparent", "reset-hex",
    "clothes", "worn-clothes", "clear-clothes", "cloth-upload", "cloth-palette-upload",
    "cloth-category", "cloth-cat-onesies", "cloth-search", "cloth-list",
    "item-palette", "toy-palette-upload", "toy-palette-select", "toy-addballz-select",
    "hex-textures-help", "hex-reset-row",
    "body-look", "body-age", "body-fatness", "body-scale", "ball-scale", "body-proportions",
    "body-head", "body-ears", "body-paws", "body-length", "body-face", "body-legs", "body-zscale", "body-fuzz", "reset-body",
    "body-paint", "coat-palette-block", "coat-palette-upload", "coat-palette-select",
    "paint-all-select", "paint-all-custom", "paint-parts-list", "paint-shift", "reset-paint",
    "animation", "chain-bar", "chain-summary", "chain-add-step", "chain-step-list", "chain-step-toolbar",
    "chain-active-label", "chain-dup-step", "chain-move-prev", "chain-move-next", "chain-remove-step", "chain-clear",
    "chain-settings", "chain-timing-scope", "chain-timeline-title", "step-order", "step-repeat", "step-speed", "step-hold-start", "step-hold-end",
    "chain-end-mode", "chain-start-delay", "paired-mode-label", "preset",
    "paired-picker", "paired-partner", "paired-action", "paired-spacing-row", "paired-spacing", "paired-swap", "paired-sync", "paired-unlink", "paired-duplicate",
    "clip-search", "standing-only", "clip-list",
    "clip-trim-row", "clip-start", "clip-end", "reset-clip-trim",
    "cut-frames-panel", "cut-frames-scope", "trim-before-frame", "trim-after-frame", "cut-current-frame", "reset-cut-frames", "cut-frames-input", "cut-frames-grid",
    "connected-toy-panel", "connected-toy-scope", "connected-toy-recommend-bar", "connected-toy-hint", "connected-toy-quick",
    "connected-toy-upload-row", "connected-toy-upload", "connected-toy-upload-status", "connected-toy-search", "connected-toy-select",
    "connected-toy-options", "connected-toy-socket", "connected-toy-clip", "connected-toy-palette",
    "connected-toy-x", "connected-toy-y", "connected-toy-scale", "connected-toy-angle", "connected-toy-flip",
    "connected-toy-reset", "connected-toy-clear", "apply-toy-all-steps",
    "in-place",
    "camera", "camera-3d", "view", "motion",
    "angle-units", "yaw", "pitch", "roll", "tilt", "head-yaw", "head-pitch", "head-roll", "reset-angles",
    "expression", "gaze-mode", "gaze-x", "gaze-y",
    "fine-eyelids", "lid-left-closure", "lid-right-closure", "lid-left-slant", "lid-right-slant", "blink", "apply-camera-all-steps",
    "saved-setups", "saved-setups-count", "pose-preset-bar", "setup-archive-format", "open-setups-manager", "open-batch-pose",
    "save-setup-name", "save-setup-btn", "saved-setups-list",
    "rename-setup-row", "rename-setup-input", "rename-setup-save", "rename-setup-cancel",
    "saved-setup-actions", "apply-saved-setup", "update-saved-setup", "edit-saved-setup",
    "rename-saved-setup", "duplicate-saved-setup", "delete-saved-setup",
    "export-pose-json", "import-pose-label", "import-pose-json", "pose-json-status",
    "edit-setup-dialog", "edit-setup-name", "edit-setup-sections",
    "edit-sec-animation", "edit-sec-pose", "edit-sec-placement", "edit-sec-timing",
    "edit-sec-body", "edit-sec-paint", "edit-sec-clothes",
    "edit-setup-from-active", "edit-setup-json", "edit-setup-save", "edit-setup-cancel",
    "batch-pose-dialog", "batch-choose-folder", "batch-folder-summary", "batch-pose-select",
    "batch-subfolder-input", "batch-format-select",
    "batch-apply-body", "batch-apply-paint", "batch-apply-clothes",
    "batch-progress-wrap", "batch-progress-bar", "batch-open-output", "batch-pose-start", "batch-pose-cancel",
    "placement", "step-placement-controls", "step-custom-placement", "step-glide-row", "step-glide-placement",
    "pet-scale-label", "pet-scale", "pet-rotation", "pet-flip-x", "position-sliders", "pet-x", "pet-y", "center-pet", "reset-box",
    "background", "bg-color", "wallpaper", "playscene", "playscene-variant", "playscene-fixture", "bg-image", "remove-bg-image",
    "scale", "engine-speed-row", "engine-speed-label", "engine-speed", "speed-preset", "delay", "shadow",
    "stage", "canvas", "playback-pet", "toggle-play", "prev-frame", "next-frame",
    "cut-frame", "undo-cut", "restore-cuts", "frame-scrubber",
    "toggle-play-all", "format", "download",
  ]) {
    assert.ok(ids.has(required), "Missing control #" + required);
  }
  assert.equal(ids.has("babyz-clothes"), false, "Separate #babyz-clothes drawer must be removed in favor of unified #clothes");
  assert.equal(ids.has("babyz-clothing"), false, "Separate #babyz-clothing select must be removed");
  assert.doesNotMatch(html, /Babyz clothes/);
  const catalogStart = html.indexOf('<details id="catalog"');
  const bodyLookStart = html.indexOf('<fieldset id="body-look"');
  const bodyPaintStart = html.indexOf('<details id="body-paint"');
  const clothesStart = html.indexOf('<details id="clothes"');
  const hexStart = html.indexOf('<details id="hex"');
  const animationStart = html.indexOf('<fieldset id="animation"');
  const cameraStart = html.indexOf('<fieldset id="camera"');
  const cameraEnd = html.indexOf("</fieldset>", cameraStart);
  const placementIndex = html.indexOf('<div id="placement"');
  const savedSetupsStart = html.indexOf('<fieldset id="saved-setups"');
  const appearanceStart = html.indexOf('<fieldset id="appearance"');
  assert.ok(
    catalogStart >= 0 &&
      bodyLookStart > catalogStart &&
      bodyPaintStart > bodyLookStart &&
      clothesStart > bodyPaintStart &&
      hexStart > clothesStart &&
      animationStart > hexStart &&
      cameraStart > animationStart &&
      savedSetupsStart > cameraEnd &&
      appearanceStart > savedSetupsStart,
    "Expected left sidebar workflow order: catalog -> body-look -> body-paint -> clothes -> hex -> animation -> camera -> saved-setups -> appearance",
  );
  assert.ok(
    cameraStart >= 0 && placementIndex > cameraStart && placementIndex < cameraEnd && cameraEnd < appearanceStart,
    "Expected #placement box controls inside Camera & pose fieldset",
  );
  assert.match(html, /<select id="setup-archive-format">\s*<option value="zip" selected>ZIP backup \(\.zip\)<\/option>\s*<option value="json">Pose JSON \(\.json\)<\/option>\s*<\/select>/);
  const setupImportInput = elements.find(e => e.tag === "input" && e.attributes.id === "import-pose-json");
  assert.equal(setupImportInput?.attributes.accept, ".zip,.json,application/zip,application/json");
  for (const angleId of ["yaw", "pitch", "roll"]) {
    const slider = elements.find(e => e.tag === "input" && e.attributes.id === angleId);
    assert.equal(slider?.attributes.min, "-180", `#${angleId} min`);
    assert.equal(slider?.attributes.max, "180", `#${angleId} max`);
  }
  assert.match(html, /<input id="pet"[^>]*\bmultiple\b/);
  assert.match(html, /up to 200 files/);
  assert.match(html, /JPEG XL \(still\)/);
  assert.doesNotMatch(html, /JPEG XL \(\.jxl/);
  const petInput = elements.find(e => e.tag === "input" && e.attributes.id === "pet");
  assert.equal(petInput?.attributes.accept, ".pet,.baby,.ini,.toy,.json,.zip");
  const onesiesOption = elements.find(e => e.tag === "option" && e.attributes.id === "cloth-cat-onesies");
  assert.ok(onesiesOption, "Expected #cloth-cat-onesies option inside unified #cloth-category");
  assert.match(html, /<option id="cloth-cat-onesies"[^>]*\bhidden\b/);

  const scaleInputs = elements.filter(e => e.tag === "input" && e.attributes.name === "scale");
  const scaleValues = scaleInputs.map(e => e.attributes.value);
  assert.deepEqual(scaleValues, ["1", "2", "3", "4"]);
  const checkedScales = [...html.matchAll(/<input\b[^>]*\bname="scale"[^>]*>/g)]
    .filter(([tag]) => /\bchecked\b/.test(tag))
    .map(([tag]) => tag.match(/\bvalue="([^"]*)"/)?.[1]);
  assert.deepEqual(checkedScales, ["1"], "Scale should start at 1× by default");
  const engineInputs = elements.filter(e => e.tag === "input" && e.attributes.name === "engineSpeed");
  assert.deepEqual(engineInputs.map(e => e.attributes.value), ["4", "5"]);
  const checkedEngines = [...html.matchAll(/<input\b[^>]*\bname="engineSpeed"[^>]*>/g)]
    .filter(([tag]) => /\bchecked\b/.test(tag))
    .map(([tag]) => tag.match(/\bvalue="([^"]*)"/)?.[1]);
  assert.deepEqual(checkedEngines, ["4"], "Engine speed toggle should start at Petz 4 by default");
  assert.match(html, /<option value="5">20 fps \(Petz 5\)<\/option>/);
  assert.match(html, /<option value="petz4" selected>18\.2 fps \(Petz 4\)<\/option>/);
  assert.match(html, /<option value="custom" hidden>Custom<\/option>/);
  assert.match(html, /<output id="delay-value">18\.2 fps \(54\.9 ms\)<\/output>/);
  const formatValues = elements
    .filter(e => e.tag === "input" && e.attributes.name === "format")
    .map(e => e.attributes.value);
  assert.deepEqual(formatValues, ["gif", "png", "jxl"]);
  const bgValues = elements
    .filter(e => e.tag === "option" && ["transparent", "solid", "tile", "playscene", "image"].includes(e.attributes.value))
    .map(e => e.attributes.value);
  assert.deepEqual(bgValues, ["transparent", "solid", "tile", "playscene", "image"]);
  assert.match(html, /<label id="paired-mode-label"><input type="radio" name="clipMode" value="paired">\s*Linked<\/label>/);
  assert.doesNotMatch(html, /2-pet link/i);
});

test("Image Maker wires cross-game worker routing and gates Oddballz and Babyz UI on gameChooser", () => {
  const imageApp = read("petz/image/app.js");
  const imageWorker = read("petz/image/worker.js");
  const imageRender = read("petz/image/render.js");
  assert.match(imageApp, /\/api\/runtime-config/);
  assert.match(imageApp, /gameChooser/);
  assert.match(imageApp, /ODDBALLZ_PLAYSCENES/);
  assert.match(imageApp, /BABYZ_PLAYSCENES/);
  assert.match(imageApp, /toggleBabyzWornGarment/);
  assert.match(imageApp, /clothesCatalogByGame/);
  assert.match(imageApp, /Default colors/);
  assert.match(imageApp, /addCatalogActor/);
  assert.match(imageApp, /openOddballzLocalFilesStore/);
  assert.match(imageApp, /entryHexCapabilities/);
  assert.match(imageApp, /supportsCharacterPalette/);
  assert.match(imageApp, /oddballzRamps/);
  assert.match(imageApp, /Alone \(no partner\)/);
  assert.match(imageApp, /applySoloPairInteraction/);
  assert.match(imageApp, /handleLinkedPairRendered/);
  assert.match(imageApp, /enforcePairFrameCountLock/);
  assert.match(imageApp, /clampPairMoveDelta/);
  assert.match(imageApp, /assembleChainTimeline/);
  assert.match(imageApp, /petChainRendered/);
  assert.match(imageApp, /toy-attachments\.js/);
  assert.match(imageApp, /syncConnectedToyControls/);
  assert.match(imageApp, /PETZ4_ENGINE_DELAY_CS/);
  assert.match(imageApp, /setEngineSpeed/);
  assert.match(imageApp, /readStoredTiming/);
  assert.match(imageApp, /writeStoredTiming/);
  assert.match(imageApp, /restoreStoredTiming/);
  assert.match(imageWorker, /petChainStepCaches/);
  assert.match(imageWorker, /maxGifTotalPixels/);
  assert.match(imageWorker, /addCustomConnectedToy/);
  assert.match(imageWorker, /inspectConnectedToy/);
  const spacingSlider = tags(html).find(e => e.tag === "input" && e.attributes.id === "paired-spacing");
  assert.equal(spacingSlider?.attributes.min, "-200");
  assert.equal(spacingSlider?.attributes.max, "200");
  assert.match(imageWorker, /isBabyzSaveBytes/);
  assert.match(imageWorker, /isOddballzSaveBytes/);
  assert.match(imageWorker, /isPetzToyBytes/);
  assert.match(imageRender, /createPetzCatalogAdapter/);
  assert.match(imageRender, /createOddballzAdapter/);
  assert.match(imageRender, /createBabyzAdapter/);
});

test("Image Maker and Petz Player dock controls to the left edge of the browser without shifting or stretching", () => {
  const imageApp = read("petz/image/app.js");
  const playerCss = read("petz/player/style.css");
  const playerApp = read("petz/player/generator.js");
  for (const sheet of [css, playerCss]) {
    assert.match(sheet, /main\s*\{[^}]*max-width:\s*none;[^}]*width:\s*100%;[^}]*margin:\s*0;/);
    assert.match(sheet, /\.workspace\s*\{[^}]*grid-template-columns:\s*360px\s+minmax\(0,\s*1fr\);/);
  }
  assert.doesNotMatch(imageApp, /--window-width/);
  assert.doesNotMatch(playerApp, /--window-width/);
  assert.doesNotMatch(imageApp, /canvas\.style\.height\s*=/);
  assert.match(css, /#canvas\s*\{[^}]*max-width:\s*100%;[^}]*height:\s*auto;/);
});

test("Image Maker and Petz Player unify button and file-label box sizing across desktop and phone viewports", () => {
  const xpCss = read("shared/xp-window.css");
  const playerCss = read("petz/player/style.css");
  assert.match(xpCss, /text-size-adjust:\s*100%/);
  for (const sheet of [css, playerCss]) {
    assert.match(sheet, /button,\s*\.button,\s*#filename\s*\{[^}]*display:\s*inline-flex;[^}]*align-items:\s*center;[^}]*justify-content:\s*center;/);
    assert.match(sheet, /fieldset\s+label:not\(\.button\)/);
    assert.doesNotMatch(sheet, /fieldset\s+label\s*[,{]/);
    assert.match(sheet, /@media\s*\(max-width:\s*680px\)[\s\S]*font-size:\s*16px/);
  }
  assert.match(css, /\.pose-json-actions\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /html\[data-reframed-desktop="true"\]\s+main\s*>\s*header,\s*html\[data-reframed-desktop="true"\]\s+main\s*>\s*footer\s*\{\s*display:\s*none\s*!important;\s*\}/);
});

test("Image Maker and Petz Player drawer summaries never wrap primary titles in spans or duplicate Hex options drawers", () => {
  for (const file of ["petz/image/index.html", "petz/player/index.html"]) {
    const source = read(file);
    const summaries = [...source.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/gi)];
    assert.ok(summaries.length > 0, `Expected <summary> elements in ${file}`);
    for (const [full, inner] of summaries) {
      const trimmed = inner.trim();
      assert.doesNotMatch(
        trimmed,
        /^<span\b/i,
        `Summary title in ${file} must be direct bold text, not wrapped in a <span>: ${full}`,
      );
      const spanMatches = [...trimmed.matchAll(/<span\b/gi)];
      assert.ok(
        spanMatches.length <= 1,
        `Summary in ${file} may contain at most one secondary scope <span>, got ${spanMatches.length}: ${full}`,
      );
    }
  }
  // #item-palette lives inside the single #hex ("Hex options") drawer so toys and characters never show two separate hex/palette drawers.
  const hexOpen = html.indexOf('<details id="hex"');
  const hexClose = html.indexOf("</details>", hexOpen);
  const itemPalPos = html.indexOf('id="item-palette"');
  const charPalPos = html.indexOf('id="hex-palette-select-row"');
  assert.ok(
    hexOpen >= 0 && itemPalPos > hexOpen && itemPalPos < hexClose && charPalPos > hexOpen && charPalPos < hexClose,
    "Expected #hex-palette-select-row and #item-palette controls inside the single #hex ('Hex options') drawer",
  );
  assert.match(css, /\.drawer-body\s+\.cloth-upload-row[^{]*\{[^}]*margin-bottom:\s*0/);
});

test("Image Maker and Petz Player carry full Open Graph and Twitter Card link-preview metadata", () => {
  for (const [file, title, image] of [
    ["petz/image/index.html", "Image Maker", "/petz/image/icon-512.png"],
    ["petz/player/index.html", "Petz Player", "/petz/player/icon-512.png"],
  ]) {
    const meta = Object.fromEntries(
      tags(read(file))
        .filter(e => e.tag === "meta" && (e.attributes.property || e.attributes.name))
        .map(e => [e.attributes.property ?? e.attributes.name, e.attributes.content]),
    );
    assert.equal(meta["og:type"], "website", file);
    assert.equal(meta["og:site_name"], "Reframed", file);
    assert.equal(meta["og:title"], title, file);
    assert.ok(meta.description && meta.description === meta["og:description"], file);
    assert.equal(meta["og:image"], image, file);
    assert.equal(meta["og:image:type"], "image/png", file);
    assert.equal(meta["og:image:width"], "512", file);
    assert.equal(meta["og:image:height"], "512", file);
    assert.ok(meta["og:image:alt"], file);
    assert.equal(meta["twitter:card"], "summary", file);
    assert.equal(meta["theme-color"], "#0055e6", file);
  }
});
