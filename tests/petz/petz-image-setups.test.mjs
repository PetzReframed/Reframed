import assert from "node:assert/strict";
import test from "node:test";
import { zipSync } from "../../web/vendor/fflate.js";
import {
  DEFAULT_SETUP_ARCHIVE_FORMAT,
  IMAGE_MAKER_SETUPS_BACKUP_FORMAT,
  IMAGE_MAKER_SETUPS_FOLDER,
  IMAGE_MAKER_SETUPS_RECYCLE_SCOPE,
  SETUP_ARCHIVE_FORMAT_KEY,
  createImageMakerSetupsFileManager,
  decodeAnimationSetupsZip,
  detectAnimationSetupSections,
  duplicateAnimationSetup,
  encodeAnimationSetupsZip,
  exportAllSetupsZip,
  filterAnimationSetupForBatch,
  filterAnimationSetupSections,
  importSetupsIntoLibrary,
  isAnimationSetupObject,
  isDesktopImageMakerResources,
  listSavedAnimationSetups,
  nextDuplicateAnimationSetupName,
  normalizeAnimationSetupFilename,
  openImageMakerSetupsStore,
  readStoredSetupArchiveFormat,
  sanitizeBatchSubfolderName,
  serializeAnimationSetupBytes,
  summarizeAnimationSetup,
  validateAnimationSetupBytes,
  writeStoredSetupArchiveFormat,
} from "../../web/petz/image/setups.js";
import { createRecycleBin } from "../../web/petz/browser-recycle-bin.js";
import { createFileManagerFolders } from "../../web/shared/browser-file-manager-folders.js";
import { bindImageMakerDesktop } from "../../web/shared/browser-image-maker-desktop.js";
import { localFileDigest } from "../../web/shared/browser-local-files-store-core.js";
import { memoryIndexedDB } from "./local-files-idb-model.mjs";
import {
  localFilesDocument,
  localFilesIdle,
  localFilesWindowView,
} from "../shared/local-files-window-dom.mjs";

const encoder = new TextEncoder();

function memoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => {
      map.set(key, String(val));
    },
    removeItem: key => {
      map.delete(key);
    },
  };
}

const SAMPLE_SETUP_A = {
  schema: "reframed.image-maker.pose.v1",
  game: "petz",
  species: "dog",
  animationPreset: { presetId: "wag-tail", clip: 12 },
  pose: { yaw: 16, pitch: -4, roll: 0 },
};

const SAMPLE_SETUP_B = {
  schema: "reframed.image-maker.pose.v1",
  game: "oddballz",
  species: "honker",
  chain: {
    steps: [
      { clip: 4, repeat: 2 },
      { clip: 9, repeat: 1 },
    ],
  },
};

test("setup archive format setting defaults to zip and persists zip or json safely", () => {
  const storage = memoryStorage();
  assert.equal(DEFAULT_SETUP_ARCHIVE_FORMAT, "zip");
  assert.equal(readStoredSetupArchiveFormat(null), "zip");
  assert.equal(readStoredSetupArchiveFormat(storage), "zip");

  assert.equal(writeStoredSetupArchiveFormat(storage, "json"), "json");
  assert.equal(storage.getItem(SETUP_ARCHIVE_FORMAT_KEY), "json");
  assert.equal(readStoredSetupArchiveFormat(storage), "json");

  assert.equal(writeStoredSetupArchiveFormat(storage, "invalid"), "zip");
  assert.equal(readStoredSetupArchiveFormat(storage), "zip");
});

test("filename and JSON setup validation accept pose setups and reject unsafe or non-setup payloads", () => {
  assert.equal(normalizeAnimationSetupFilename("  HappySpin  "), "HappySpin.json");
  assert.equal(normalizeAnimationSetupFilename("Walk Loop.JSON"), "Walk Loop.json");
  for (const invalid of ["", "   ", ".hidden", "../escape", "bad/name", "CON", "LPT1.txt", "a".repeat(97)]) {
    assert.throws(() => normalizeAnimationSetupFilename(invalid), { code: "name" }, invalid);
  }

  assert.equal(isAnimationSetupObject(SAMPLE_SETUP_A), true);
  assert.equal(isAnimationSetupObject({ format: IMAGE_MAKER_SETUPS_BACKUP_FORMAT, files: [] }), false);
  assert.equal(isAnimationSetupObject({ hello: "world" }), false);
  assert.equal(summarizeAnimationSetup(SAMPLE_SETUP_A), "Petz · Dog · wag-tail");
  assert.equal(summarizeAnimationSetup(SAMPLE_SETUP_B), "Oddballz · Honker · 2 steps");

  const bytes = serializeAnimationSetupBytes(SAMPLE_SETUP_A);
  const checked = validateAnimationSetupBytes("HappySpin.json", bytes);
  assert.equal(checked.name, "HappySpin.json");
  assert.equal(checked.summary, "Petz · Dog · wag-tail");

  assert.throws(
    () => validateAnimationSetupBytes("HappySpin.json", encoder.encode('{"hello":"world"}')),
    { code: "setup-invalid" },
  );
});

test("ZIP backup encoding and decoding preserve subfolders, empty folders, plain ZIPs, and reject tampering", async () => {
  const zipBytes = await encodeAnimationSetupsZip(
    [
      { name: "Wag", payload: SAMPLE_SETUP_A, folderPath: ["Dogs", "Favorites"], stat: { mtime: 100, ctime: 90 } },
      { name: "HonkChain.json", payload: SAMPLE_SETUP_B, folderPath: [] },
    ],
    { folders: [["Dogs", "Favorites"], ["Empty Folder"]] },
  );
  const decoded = await decodeAnimationSetupsZip(zipBytes);
  assert.equal(decoded.fromBackupManifest, true);
  assert.deepEqual(decoded.folders, [["Dogs", "Favorites"], ["Empty Folder"]]);
  assert.deepEqual(
    decoded.entries.map(e => ({ name: e.name, folderPath: e.folderPath, summary: e.summary })),
    [
      { name: "Wag.json", folderPath: ["Dogs", "Favorites"], summary: "Petz · Dog · wag-tail" },
      { name: "HonkChain.json", folderPath: [], summary: "Oddballz · Honker · 2 steps" },
    ],
  );

  // Plain user-created ZIP without manifest.json also imports cleanly.
  const plainZip = zipSync({
    "Setups/Custom/Bounce.json": serializeAnimationSetupBytes(SAMPLE_SETUP_A),
    "readme.txt": encoder.encode("ignored non-json note"),
  });
  const plainDecoded = await decodeAnimationSetupsZip(plainZip);
  assert.equal(plainDecoded.fromBackupManifest, false);
  assert.deepEqual(
    plainDecoded.entries.map(e => ({ name: e.name, folderPath: e.folderPath })),
    [{ name: "Bounce.json", folderPath: ["Custom"] }],
  );

  // Empty ZIP without JSON setups is rejected with setup-empty-zip.
  const emptyZip = zipSync({ "notes.txt": encoder.encode("nothing here") });
  await assert.rejects(() => decodeAnimationSetupsZip(emptyZip), { code: "setup-empty-zip" });

  // Corrupted byte in ZIP payload fails integrity check.
  const tampered = zipBytes.slice();
  tampered[Math.floor(tampered.length / 2)] ^= 0xff;
  await assert.rejects(() => decodeAnimationSetupsZip(tampered), { code: "archive" });
});

test("IndexedDB and desktop resource stores list, export, and import saved animation setups with folder trees", async () => {
  const { indexedDB } = memoryIndexedDB();
  const storage = memoryStorage();
  const tree = createFileManagerFolders({ storage, game: "image-maker" });
  const store = await openImageMakerSetupsStore({ indexedDB, desktopResources: false });

  // Empty library export uses fallbackSetup when provided.
  const fallbackZip = await exportAllSetupsZip({
    store,
    tree,
    fallbackSetup: { name: "CurrentPose", payload: SAMPLE_SETUP_A },
  });
  assert.equal(fallbackZip.count, 1);
  assert.equal(fallbackZip.filename, "CurrentPose-setup.zip");

  const archiveToImport = await encodeAnimationSetupsZip(
    [
      { name: "Wag.json", payload: SAMPLE_SETUP_A, folderPath: ["Loops"] },
      { name: "Honk.json", payload: SAMPLE_SETUP_B, folderPath: [] },
    ],
    { folders: [["Loops"], ["Drafts"]] },
  );
  const imported = await importSetupsIntoLibrary({
    store,
    tree,
    inputs: [{ name: "backup.zip", bytes: archiveToImport }],
  });
  assert.equal(imported.length, 2);

  const listed = await listSavedAnimationSetups({ store, tree });
  assert.deepEqual(
    listed.map(r => ({ name: r.name, folderPath: r.folderPath })),
    [
      { name: "Honk.json", folderPath: [] },
      { name: "Wag.json", folderPath: ["Loops"] },
    ],
  );

  const fullBackup = await exportAllSetupsZip({ store, tree });
  assert.equal(fullBackup.count, 2);
  assert.match(fullBackup.filename, /^image-maker-setups-.*\.zip$/);
  store.close?.();

  // Desktop resources mode uses /__desktop/resources/setups/* on disk.
  assert.equal(
    isDesktopImageMakerResources({
      __REFRAMED_DESKTOP_IMAGE_MAKER__: true,
      __REFRAMED_DESKTOP_RESOURCES__: true,
    }),
    true,
  );
  const disk = new Map();
  const desktopFetch = async (url, options = {}) => {
    assert.equal(options.headers?.["X-Reframed-Resources"], "1");
    if (url === "/__desktop/resources") {
      return Response.json({
        path: "resources/image-maker",
        files: [...disk.values()].map(({ bytes, ...meta }) => meta),
      });
    }
    const name = decodeURIComponent(url.split("/").at(-1));
    if (options.method === "PUT") {
      const bytes = new Uint8Array(options.body);
      const entry = {
        folder: IMAGE_MAKER_SETUPS_FOLDER,
        name,
        id: await localFileDigest(bytes),
        size: bytes.length,
        modifiedMs: 2000,
        createdMs: 1000,
        bytes,
      };
      disk.set(name, entry);
      return Response.json({ file: entry });
    }
    if (options.method === "DELETE") {
      disk.delete(name);
      return new Response(null, { status: 204 });
    }
    return new Response(disk.get(name).bytes);
  };
  const desktopStore = await openImageMakerSetupsStore({
    fetch: desktopFetch,
    desktopResources: true,
  });
  await importSetupsIntoLibrary({
    store: desktopStore,
    inputs: [{ name: "DiskSetup.json", bytes: serializeAnimationSetupBytes(SAMPLE_SETUP_A) }],
  });
  const desktopRows = await listSavedAnimationSetups({ store: desktopStore });
  assert.equal(desktopRows.length, 1);
  assert.equal(desktopRows[0].name, "DiskSetup.json");
});

test("Saved animations File Manager supports Apply Setup, ZIP/JSON format toggle, Backup, Rename, and Recycle Bin restore", async t => {
  const { add } = localFilesDocument();
  const container = add("area");
  const view = localFilesWindowView(container);
  const storeIdb = memoryIndexedDB().indexedDB;
  const binIdb = memoryIndexedDB().indexedDB;
  const storage = memoryStorage();
  const tree = createFileManagerFolders({ storage, game: "image-maker" });
  const bin = createRecycleBin(IMAGE_MAKER_SETUPS_RECYCLE_SCOPE, { indexedDB: binIdb });

  const seedStore = await openImageMakerSetupsStore({ indexedDB: storeIdb, desktopResources: false });
  await importSetupsIntoLibrary({
    store: seedStore,
    tree,
    inputs: [{ name: "Spin.json", bytes: serializeAnimationSetupBytes(SAMPLE_SETUP_A) }],
  });
  seedStore.close?.();

  const downloads = [];
  const applied = [];
  let libraryChanges = 0;

  const manager = createImageMakerSetupsFileManager({
    container,
    storage,
    indexedDB: storeIdb,
    desktopResources: false,
    tree,
    bin,
    download: file => {
      downloads.push(file);
      return true;
    },
    canApply: () => true,
    onApplySetup: async (parsed, name) => {
      applied.push({ name, presetId: parsed.animationPreset?.presetId });
    },
    onLibraryChanged: async () => {
      libraryChanges++;
    },
  });
  t.after(() => manager.close());

  await manager.open();
  await localFilesIdle(view);
  assert.deepEqual(view.names(), ["Spin.json"]);

  // Apply setup action applies the selected setup to the active character.
  view.row("Spin.json").click();
  view.button("Apply Setup").click();
  await localFilesIdle(view);
  assert.deepEqual(applied, [{ name: "Spin.json", presetId: "wag-tail" }]);

  // Default format is zip: Download exports a single -setup.zip archive.
  view.button("Download").click();
  await localFilesIdle(view);
  assert.equal(downloads.at(-1)?.name, "Spin-setup.zip");
  const singleDecoded = await decodeAnimationSetupsZip(downloads.at(-1).bytes);
  assert.equal(singleDecoded.entries[0].name, "Spin.json");

  // Switching topTool format select to json makes Download export raw .json bytes.
  const formatSelect = view.one("[data-setup-archive-format]");
  assert.ok(formatSelect);
  formatSelect.value = "json";
  formatSelect.fire("change");
  assert.equal(readStoredSetupArchiveFormat(storage), "json");
  view.button("Download").click();
  await localFilesIdle(view);
  assert.equal(downloads.at(-1)?.name, "Spin.json");

  // Back Up (.zip) exports the whole library as a timestamped backup ZIP.
  view.one("[data-backup-all-setups]").click();
  await localFilesIdle(view);
  assert.match(downloads.at(-1)?.name ?? "", /^image-maker-setups-.*\.zip$/);

  // Rename updates the stored filename.
  view.button("Rename").click();
  const renameInput = view.renameBox();
  assert.ok(renameInput);
  renameInput.value = "Twirl";
  renameInput.fire("keydown", { key: "Enter" });
  await localFilesIdle(view);
  assert.deepEqual(view.names(), ["Twirl.json"]);

  // Delete moves the setup to the 3-day Recycle Bin, and Restore brings it back.
  view.row("Twirl.json").click();
  view.button("Delete").click();
  assert.match(view.question().text, /Recycle Bin/);
  view.question().buttons[0].click();
  await localFilesIdle(view);
  assert.deepEqual(view.names(), []);

  view.folder("recycle").click();
  await localFilesIdle(view);
  assert.deepEqual(view.names(), ["Twirl.json"]);
  view.row("Twirl.json").click();
  view.button("Restore").click();
  await localFilesIdle(view);
  assert.deepEqual(view.names(), []);

  view.folder(IMAGE_MAKER_SETUPS_FOLDER).click();
  await localFilesIdle(view);
  assert.deepEqual(view.names(), ["Twirl.json"]);
  assert.ok(libraryChanges >= 3);
});

test("setup section detection, Edit Setup section filtering, duplication, and Batch Pose filtering preserve expected fields", async () => {
  const fullSetup = {
    schema: "reframed.image-maker.pose.v1",
    game: "petz",
    kind: "character",
    species: "dog",
    animation: 12,
    frame: 3,
    globalFrame: 48,
    angleUnits: "1/256 turn",
    pose: {
      actorRotation: { yaw: 40, pitch: 0, roll: 0, tilt: 0 },
      headRotation: [10, 0, 0],
      gaze: { mode: 2 },
      eyelids: { leftClosure: 20, rightClosure: 20, leftSlant: 10, rightSlant: 10 },
    },
    animationPreset: {
      clipMode: "preset",
      presetId: "wag-tail",
      clip: 12,
      view: "three-quarter",
      motion: "still",
      customAngles: true,
      expression: "pleased",
      blink: true,
    },
    chain: {
      endMode: "loop",
      startDelay: 0,
      activeStep: 0,
      steps: [
        {
          clipMode: "preset",
          presetId: "wag-tail",
          clip: 12,
          view: "three-quarter",
          motion: "still",
          actorRotation: { yaw: 40, pitch: 0, roll: 0, tilt: 0 },
          useStepPlacement: true,
          stepPlacement: { x: 120, y: 240, scale: 1.2 },
        },
      ],
    },
    body: { age: 100, fatness: 60, bodyScale: 110 },
    bodyPaint: { groups: { "0": "4" }, areas: {}, shift: false },
    coatPalette: "session:blue.bmp",
    clothes: ["red-hat"],
    clothPalettes: { "red-hat": { palette: "session:blue.bmp", addballz: ":same" } },
    hexFlags: { texturedIrises: true, enableTransparency: false },
    placement: { x: 120, y: 240, scale: 1.2, rotation: 15, flipX: true },
    timing: { engine: "4", delayCs: 5 },
  };

  assert.deepEqual(detectAnimationSetupSections(fullSetup), {
    animation: true,
    pose: true,
    placement: true,
    timing: true,
    body: true,
    paint: true,
    clothes: true,
  });

  // Unchecking body, paint, clothes, and placement strips them cleanly; re-enabling restores from fallback.
  const poseOnly = filterAnimationSetupSections(
    fullSetup,
    {
      animation: true,
      pose: true,
      placement: false,
      timing: true,
      body: false,
      paint: false,
      clothes: false,
    },
    fullSetup,
  );
  assert.equal(poseOnly.body, undefined);
  assert.equal(poseOnly.bodyPaint, undefined);
  assert.equal(poseOnly.coatPalette, undefined);
  assert.equal(poseOnly.clothes, undefined);
  assert.equal(poseOnly.placement, undefined);
  assert.equal(poseOnly.chain.steps[0].stepPlacement, undefined);
  assert.equal(isAnimationSetupObject(poseOnly), true);

  const restored = filterAnimationSetupSections(
    poseOnly,
    {
      animation: true,
      pose: true,
      placement: true,
      timing: true,
      body: true,
      paint: true,
      clothes: true,
    },
    fullSetup,
  );
  assert.deepEqual(restored.body, fullSetup.body);
  assert.deepEqual(restored.clothes, fullSetup.clothes);
  assert.deepEqual(restored.placement, fullSetup.placement);
  assert.deepEqual(restored.chain.steps[0].stepPlacement, fullSetup.chain.steps[0].stepPlacement);

  // Batch Pose Folder preserves each pet's own body, paint & clothes by default.
  const batchDefault = filterAnimationSetupForBatch(fullSetup);
  assert.equal(batchDefault.body, undefined);
  assert.equal(batchDefault.bodyPaint, undefined);
  assert.equal(batchDefault.coatPalette, undefined);
  assert.equal(batchDefault.clothes, undefined);
  assert.deepEqual(batchDefault.pose, fullSetup.pose);
  assert.deepEqual(batchDefault.placement, fullSetup.placement);

  const batchWithOverrides = filterAnimationSetupForBatch(fullSetup, {
    applyBody: true,
    applyPaint: true,
    applyClothes: true,
  });
  assert.deepEqual(batchWithOverrides.body, fullSetup.body);
  assert.deepEqual(batchWithOverrides.bodyPaint, fullSetup.bodyPaint);
  assert.deepEqual(batchWithOverrides.clothes, fullSetup.clothes);

  // Duplication increments copy suffixes and preserves virtual folder placement.
  assert.equal(nextDuplicateAnimationSetupName(["Spin.json"], "Spin.json"), "Spin (copy).json");
  assert.equal(
    nextDuplicateAnimationSetupName(["Spin.json", "Spin (copy).json"], "Spin (copy).json"),
    "Spin (copy 2).json",
  );

  const idb = memoryIndexedDB().indexedDB;
  const storage = memoryStorage();
  const tree = createFileManagerFolders({ storage, game: "image-maker" });
  const store = await openImageMakerSetupsStore({ indexedDB: idb, desktopResources: false });
  await importSetupsIntoLibrary({
    store,
    tree,
    inputs: [
      {
        name: "stack.zip",
        bytes: await encodeAnimationSetupsZip([
          { name: "Show Stack.json", payload: fullSetup, folderPath: ["Dogz", "Show"] },
        ]),
      },
    ],
  });
  const listedBefore = await listSavedAnimationSetups({ store, tree });
  const created = await duplicateAnimationSetup({
    store,
    tree,
    key: listedBefore[0].key,
  });
  assert.equal(created.name, "Show Stack (copy).json");
  const listedAfter = await listSavedAnimationSetups({ store, tree });
  assert.deepEqual(
    listedAfter.map(r => [r.name, r.folderPath]),
    [
      ["Show Stack (copy).json", ["Dogz", "Show"]],
      ["Show Stack.json", ["Dogz", "Show"]],
    ],
  );
  store.close?.();

  assert.equal(sanitizeBatchSubfolderName("Show: Stack / Left?"), "Show- Stack - Left");
  assert.equal(sanitizeBatchSubfolderName("CON"), "CON-pose");
  assert.equal(sanitizeBatchSubfolderName("   "), "Pose");
});

test("bindImageMakerDesktop hides duplicated web chrome, routes native OS menu commands, and syncs update state", async () => {
  const { doc, add, createElement } = localFilesDocument();
  const navigations = [];
  const menuStates = [];
  const clicked = [];
  const main = add("main", "main");
  const header = createElement("header");
  const backHeader = createElement("a");
  backHeader.setAttribute("href", "/");
  header.append(backHeader);
  const footer = createElement("footer");
  const backFooter = createElement("a");
  backFooter.setAttribute("href", "/");
  footer.append(backFooter);
  main.append(header, footer);

  const controls = {
    pet: { click: () => clicked.push("pet") },
    "import-pose-json": { click: () => clicked.push("import-pose-json") },
    "export-pose-json": { disabled: false, click: () => clicked.push("export-pose-json") },
    "open-batch-pose": { hidden: true, click: () => clicked.push("open-batch-pose") },
    "open-setups-manager": { click: () => clicked.push("open-setups-manager") },
  };

  const win = Object.assign(new EventTarget(), {
    __REFRAMED_DESKTOP__: false,
    CSSStyleSheet: doc.defaultView.CSSStyleSheet,
    location: { assign: url => navigations.push(url) },
    fetch: async (url, init) => {
      if (url === "/__desktop/image-maker/menu-state") {
        menuStates.push(JSON.parse(init.body));
      }
      return { ok: true, json: async () => ({}) };
    },
  });
  doc.documentElement = { dataset: {} };
  doc.getElementById = id => controls[id] ?? null;
  doc.querySelector = selector => {
    if (selector === "main > header") return header;
    if (selector === "main > footer") return footer;
    return null;
  };
  doc.querySelectorAll = selector =>
    selector.includes('a[href="/"]') ? [backHeader, backFooter] : [];

  assert.equal(bindImageMakerDesktop(doc, { win }), null);
  assert.equal(header.hidden, false);
  assert.equal(controls["open-batch-pose"].hidden, true);

  win.__REFRAMED_DESKTOP__ = true;
  const binding = bindImageMakerDesktop(doc, { win });
  assert.ok(binding);
  assert.equal(win.__REFRAMED_IMAGE_MAKER_DESKTOP__, binding);
  assert.equal(doc.documentElement.dataset.reframedDesktop, "true");
  assert.equal(header.hidden, true);
  assert.equal(footer.hidden, true);
  assert.equal(backHeader.hidden, true);
  assert.equal(backFooter.hidden, true);
  assert.equal(controls["open-batch-pose"].hidden, false);
  assert.equal(header.children.find(c => c.id === "image-maker-desktop-bar"), undefined);

  for (const cmd of ["open-files", "import-setups", "export-setups", "batch-pose", "file-manager"]) {
    win.dispatchEvent(new CustomEvent("reframed-image-maker-command", { detail: { command: cmd } }));
  }
  assert.deepEqual(clicked, [
    "pet",
    "import-pose-json",
    "export-pose-json",
    "open-batch-pose",
    "open-setups-manager",
  ]);

  binding.runCommand("check-updates");
  binding.runCommand("exit");
  assert.deepEqual(navigations, ["/__desktop/check-for-updates", "/__desktop/close"]);

  win.dispatchEvent(new CustomEvent("reframed-update-ready", { detail: { ready: true } }));
  assert.equal(binding.updateReady, true);
  assert.equal(menuStates.at(-1)?.updateReady, true);
  binding.runCommand("restart-update");
  assert.equal(navigations.at(-1), "/__desktop/restart-for-update");

  // Active batch pose run defers desktop update installation until finished.
  doc.documentElement.dataset.batchPoseRunning = "true";
  let waitPromise = null;
  win.dispatchEvent(
    new CustomEvent("reframed-prepare-update", {
      detail: { waitUntil: p => { waitPromise = p; } },
    }),
  );
  assert.equal(await waitPromise, "deferred");
});
