// Page controller for Breed Converter (/tools/breed-converter/).
// All uploaded files remain in the browser and never leave the device.
import { suppressBrowserContextMenu } from '../../shared/browser-game-page.js';
import { PETZ_SPECIES } from '../species.js';
import { inspectPetAppearance, PET_INSPECTION_MAX_BYTES } from '../pet-save.js';
import { compileReframedPetToBinary, isReframedPetSaveBytes } from '../reframed-pet-save.js';
import {
  CONVERTER_SPECIES_DEFAULTS,
  convertPetToTargetBreed,
  detectAttachmentGroups,
  packagePetAsAdoptableBreed,
  pickUnusedBreedId,
  speciesEntry,
  stockBreedsForSpecies,
} from './convert.js';

suppressBrowserContextMenu(window);

const byId = id => document.getElementById(id);
const drop = byId('drop');
const petInput = byId('pet');
const filename = byId('filename');
const speciesSelect = byId('target-species');
const breedSelect = byId('target-breed');
const petFormatSelect = byId('pet-format');
const downloadBtn = byId('download');
const status = byId('status');
const summaryEl = byId('summary');
const warningsEl = byId('warnings');
const resultEl = byId('result');
const canvas = byId('preview-canvas');
const stage = byId('stage');
const ctx = canvas.getContext('2d');

let sourceBytes = null;
let sourceBinary = null;
let sourceInfo = null;
let sourceGroups = null;
let customBreedFile = null;
let paletteFile = null;
let textureFiles = [];
let previewShots = [];
let previewFrame = 0;
let playing = true;
let animTimer = null;
let worker = null;
let renderSeq = 0;
let yaw = 0, pitch = 0, roll = 0;
let dragging = null;

function setStatus(text, isError = false) {
  status.textContent = text;
  status.hidden = !text;
  status.classList.toggle('error', isError);
}

function populateSpecies() {
  speciesSelect.replaceChildren();
  for (const s of PETZ_SPECIES) {
    speciesSelect.add(new Option(`${s.folder} (${s.extension})`, s.key));
  }
  populateBreeds();
}

function populateBreeds() {
  const key = speciesSelect.value;
  const breeds = stockBreedsForSpecies(key);
  breedSelect.replaceChildren();
  for (const b of breeds) {
    breedSelect.add(new Option(b.name, b.name));
  }
  if (customBreedFile) {
    const stem = customBreedFile.name.replace(/\.(?:cat|dog|pig|bunny|horse|breed\.json|breed\.zip|json|zip)$/i, '');
    breedSelect.add(new Option(`${stem} (uploaded)`, stem));
    breedSelect.value = stem;
  }
  const s = speciesEntry(key);
  const dynamic = Boolean(CONVERTER_SPECIES_DEFAULTS[key]?.dynamicHair);
  byId('dynamic-hair-label').hidden = !dynamic;
  if (!dynamic) byId('bind-hair').checked = false;
  // Disable retail binary option for Reframed-only species.
  const petOpt = petFormatSelect.querySelector('option[value="pet"]');
  if (petOpt) {
    petOpt.disabled = Boolean(s?.port);
    if (s?.port && petFormatSelect.value === 'pet') petFormatSelect.value = 'pet.json';
  }
}

function populateClips() {
  const sel = byId('preview-clip');
  sel.replaceChildren();
  const clips = [
    [0, 'Stand / Idle (0)'],
    [1, 'Clip 1'],
    [10, 'Clip 10'],
    [133, 'Clip 133'],
  ];
  for (const [id, label] of clips) sel.add(new Option(label, String(id)));
}

function syncModeFields() {
  const mode = document.querySelector('input[name="mode"]:checked')?.value ?? 'pet';
  document.querySelectorAll('.mode-pet').forEach(el => { el.hidden = mode !== 'pet'; });
  document.querySelectorAll('.mode-breed').forEach(el => { el.hidden = mode !== 'breed'; });
  const juvAuto = byId('juvenile-mode').value === 'auto';
  byId('juvenile-scale').hidden = mode !== 'breed' || !juvAuto;
  const juvScaleLabel = document.querySelector('label[for="juvenile-scale"]');
  if (juvScaleLabel) juvScaleLabel.hidden = mode !== 'breed' || !juvAuto;
  downloadBtn.disabled = !sourceBinary;
}

function renderTextureChips() {
  const box = byId('texture-chips');
  box.replaceChildren();
  box.hidden = textureFiles.length === 0;
  byId('remove-textures').hidden = textureFiles.length === 0;
  textureFiles.forEach((tf, idx) => {
    const chip = document.createElement('span');
    chip.className = 'texture-chip';
    const label = document.createElement('span');
    label.textContent = tf.name;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '×';
    btn.setAttribute('aria-label', `Remove ${tf.name}`);
    btn.addEventListener('click', () => {
      textureFiles.splice(idx, 1);
      renderTextureChips();
      updateResetHexButton();
      schedulePreview();
    });
    chip.append(label, btn);
    box.append(chip);
  });
}

function updateResetHexButton() {
  byId('reset-hex').disabled = !customBreedFile && !paletteFile && textureFiles.length === 0 && !byId('irises').checked && !byId('transparent').checked;
}

function buildGroupList() {
  const list = byId('group-list');
  list.replaceChildren();
  if (!sourceGroups) {
    list.hidden = true;
    byId('parts-count').textContent = 'Load a pet to inspect';
    return;
  }
  byId('parts-count').textContent = `${sourceGroups.addedCount} added ball(s)`;
  list.hidden = sourceGroups.groups.length === 0;
  for (const g of sourceGroups.groups) {
    const row = document.createElement('label');
    row.className = 'group-row';
    const check = document.createElement('input');
    check.type = 'checkbox';
    check.value = g.key;
    check.checked = g.textureIndex > 0;
    check.addEventListener('change', schedulePreview);
    const text = document.createElement('span');
    text.textContent = `Parent ${g.parent} · area ${g.bodyArea} · ${g.textureName} (${g.balls.length} balls)`;
    row.append(check, text);
    list.append(row);
  }
  const tailNote = sourceGroups.hiddenTailBalls.length
    ? `Hidden tail base balls detected (${sourceGroups.hiddenTailBalls.join(', ')}), ${sourceGroups.tailMoveRows} move row(s), ${sourceGroups.tailProjectRows} projection row(s).`
    : 'No hidden tail base balls detected.';
  byId('anatomy-hint').textContent = tailNote;
}

function selectedHairGroupKeys() {
  return [...document.querySelectorAll('#group-list input[type="checkbox"]:checked')].map(el => el.value);
}

function currentOptions() {
  const mode = document.querySelector('input[name="mode"]:checked')?.value ?? 'pet';
  const targetSpeciesKey = speciesSelect.value;
  const targetBreedName = breedSelect.value;
  const dynamicHairGroupKeys = byId('bind-hair').checked ? selectedHairGroupKeys() : null;
  return {
    mode,
    targetSpeciesKey,
    targetBreedName,
    petName: byId('pet-name').value.trim() || undefined,
    outputFormat: petFormatSelect.value,
    breedName: byId('breed-name').value.trim() || targetBreedName,
    listedName: byId('listed-name').value.trim() || byId('breed-name').value.trim() || targetBreedName,
    defaultPetName: byId('default-pet-name').value.trim() || byId('breed-name').value.trim() || targetBreedName,
    breedId: Number(byId('breed-id').value) || pickUnusedBreedId(),
    juvenileMode: byId('juvenile-mode').value,
    juvenileScalePercent: Number(byId('juvenile-scale').value) || 70,
    zip: byId('breed-package').value === 'zip',
    palette: paletteFile ? paletteFile.name.replace(/\.(?:palette\.json|bmp|act)$/i, '') : undefined,
    remapSkeleton: byId('remap-skeleton').checked,
    restoreTailBase: byId('restore-tail').checked,
    bindDynamicHairParts: byId('bind-hair').checked,
    dynamicHairGroupKeys,
  };
}

function buildOutput() {
  if (!sourceBinary) return null;
  const opts = currentOptions();
  if (opts.mode === 'breed') {
    const parentRow = stockBreedsForSpecies(opts.targetSpeciesKey).find(b => b.name === opts.targetBreedName);
    return packagePetAsAdoptableBreed(sourceBinary, {
      ...opts,
      parentBreed: parentRow?.parent,
      petName: opts.defaultPetName,
      textures: textureFiles,
      paletteFile,
    });
  }
  return convertPetToTargetBreed(sourceBinary, opts);
}

function updateSummary() {
  if (!sourceBinary) {
    summaryEl.hidden = true;
    warningsEl.hidden = true;
    return;
  }
  try {
    const out = buildOutput();
    const parts = [];
    parts.push(`Output: ${out.fileName} (${Math.max(1, Math.ceil(out.bytes.length / 1024))} KB)`);
    if (out.summary.mappedSkeleton) parts.push('Cross-skeleton joint map applied');
    if (out.summary.restoredTailBalls.length) parts.push(`Restored tail balls: ${out.summary.restoredTailBalls.join(', ')}`);
    if (out.summary.maneStrands || out.summary.forelockStrands || out.summary.tailStrands) {
      parts.push(`Dynamic hair chains: ${out.summary.maneStrands} mane, ${out.summary.forelockStrands} forelock, ${out.summary.tailStrands} tail`);
    }
    summaryEl.textContent = parts.join(' · ');
    summaryEl.hidden = false;
    warningsEl.textContent = out.warnings.join(' ');
    warningsEl.hidden = out.warnings.length === 0;
    downloadBtn.disabled = false;
  } catch (error) {
    summaryEl.hidden = true;
    warningsEl.textContent = String(error?.message ?? error);
    warningsEl.hidden = false;
    downloadBtn.disabled = true;
  }
}

function ensureWorker() {
  if (!worker) {
    worker = new Worker('/petz/converter/worker.js', { type: 'module' });
  }
  return worker;
}

function drawFrame() {
  if (!previewShots.length) return;
  const shot = previewShots[previewFrame % previewShots.length];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(shot, 0, 0);
}

function stopPlayback() {
  if (animTimer !== null) {
    clearInterval(animTimer);
    animTimer = null;
  }
}

function startPlayback() {
  stopPlayback();
  if (!playing || previewShots.length <= 1) return;
  animTimer = setInterval(() => {
    previewFrame = (previewFrame + 1) % previewShots.length;
    drawFrame();
  }, 67);
}

async function schedulePreview() {
  updateSummary();
  if (!sourceBinary) return;
  const bg = byId('preview-bg').value;
  stage.classList.toggle('transparent', bg === 'clear');
  stage.classList.toggle('bg-white', bg === 'white');

  const which = byId('preview-which').value;
  let bytesToRender = sourceBinary;
  let previewSpecies = sourceInfo.species;
  if (which === 'converted') {
    try {
      const converted = buildOutput();
      const target = speciesEntry(speciesSelect.value);
      if (currentOptions().mode === 'pet') {
        bytesToRender = isReframedPetSaveBytes(converted.bytes)
          ? compileReframedPetToBinary(converted.bytes, { target: 'source' })
          : converted.bytes;
        previewSpecies = target?.engine ?? sourceInfo.species;
      }
    } catch {
      return;
    }
  }

  const seq = ++renderSeq;
  setStatus('Rendering preview…');
  canvas.hidden = true;
  const w = ensureWorker();
  const reply = await new Promise(resolve => {
    const onMessage = event => {
      if (event.data?.id !== seq) return;
      w.removeEventListener('message', onMessage);
      resolve(event.data);
    };
    w.addEventListener('message', onMessage);
    w.postMessage({
      id: seq,
      type: 'render',
      payload: {
        petBytes: bytesToRender.slice(),
        species: previewSpecies,
        stage: byId('preview-stage').value,
        clipIndex: Number(byId('preview-clip').value) || 0,
        paletteBytes: paletteFile?.bytes ?? null,
        paletteName: paletteFile?.name ?? null,
        textureFiles: textureFiles.map(t => ({ name: t.name, bytes: t.bytes })),
        yaw,
        pitch,
        roll,
        blink: byId('preview-blink').checked,
      },
    });
  });

  if (seq !== renderSeq) return;
  if (!reply.ok) {
    setStatus(reply.error || 'Could not render preview.', true);
    return;
  }
  for (const old of previewShots) old.close?.();
  previewShots = reply.shots;
  previewFrame = 0;
  setStatus('');
  canvas.hidden = false;
  byId('preview-play').disabled = previewShots.length <= 1;
  drawFrame();
  startPlayback();
}

async function loadPetFile(file) {
  if (!file || !file.size || file.size > PET_INSPECTION_MAX_BYTES) {
    setStatus('Choose a valid .pet or .pet.json file (16 MB max).', true);
    return;
  }
  try {
    sourceBytes = new Uint8Array(await file.arrayBuffer());
    sourceBinary = isReframedPetSaveBytes(sourceBytes)
      ? compileReframedPetToBinary(sourceBytes, { target: 'source' })
      : sourceBytes;
    sourceInfo = inspectPetAppearance(sourceBinary, { allowPetz4: true, needs: 'report' });
    const adultText = new TextDecoder('windows-1252').decode(
      sourceBinary.subarray(sourceInfo.appearance.adult.offset, sourceInfo.appearance.adult.offset + sourceInfo.appearance.adult.byteLength)
    );
    sourceGroups = detectAttachmentGroups(adultText, sourceInfo.species);
    filename.textContent = file.name;
    byId('source-info').textContent = `${sourceInfo.name} · ${sourceInfo.breedName} (${sourceInfo.species})`;
    byId('pet-name').value = sourceInfo.name;
    byId('breed-name').value = sourceInfo.breedName;
    byId('listed-name').value = sourceInfo.breedName;
    byId('default-pet-name').value = sourceInfo.name;
    byId('breed-id').value = String(pickUnusedBreedId());
    buildGroupList();
    syncModeFields();
    await schedulePreview();
  } catch (error) {
    sourceBytes = sourceBinary = sourceInfo = sourceGroups = null;
    setStatus(String(error?.message ?? 'Could not open this pet file.'), true);
    downloadBtn.disabled = true;
  }
}

petInput.addEventListener('change', () => { if (petInput.files?.[0]) loadPetFile(petInput.files[0]); });
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => {
  e.preventDefault();
  drop.classList.remove('over');
  if (e.dataTransfer?.files?.[0]) loadPetFile(e.dataTransfer.files[0]);
});

byId('breed-file').addEventListener('change', async e => {
  const f = e.target.files?.[0];
  if (!f) return;
  customBreedFile = { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
  byId('breed-file-name').textContent = f.name;
  byId('remove-breed').hidden = false;
  populateBreeds();
  updateResetHexButton();
  schedulePreview();
});
byId('remove-breed').addEventListener('click', () => {
  customBreedFile = null;
  byId('breed-file').value = '';
  byId('breed-file-name').textContent = 'Optional custom breed file';
  byId('remove-breed').hidden = true;
  populateBreeds();
  updateResetHexButton();
  schedulePreview();
});

byId('palette-file').addEventListener('change', async e => {
  const f = e.target.files?.[0];
  if (!f) return;
  paletteFile = { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) };
  byId('palette-file-name').textContent = f.name;
  byId('remove-palette').hidden = false;
  updateResetHexButton();
  schedulePreview();
});
byId('remove-palette').addEventListener('click', () => {
  paletteFile = null;
  byId('palette-file').value = '';
  byId('palette-file-name').textContent = '.palette.json, .bmp or .act';
  byId('remove-palette').hidden = true;
  updateResetHexButton();
  schedulePreview();
});

byId('texture-files').addEventListener('change', async e => {
  for (const f of e.target.files ?? []) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const idx = textureFiles.findIndex(t => t.name.toLowerCase() === f.name.toLowerCase());
    if (idx >= 0) textureFiles[idx] = { name: f.name, bytes };
    else textureFiles.push({ name: f.name, bytes });
  }
  e.target.value = '';
  renderTextureChips();
  updateResetHexButton();
  schedulePreview();
});
byId('remove-textures').addEventListener('click', () => {
  textureFiles = [];
  renderTextureChips();
  updateResetHexButton();
  schedulePreview();
});

byId('reset-hex').addEventListener('click', () => {
  customBreedFile = null;
  paletteFile = null;
  textureFiles = [];
  byId('breed-file').value = '';
  byId('palette-file').value = '';
  byId('texture-files').value = '';
  byId('breed-file-name').textContent = 'Optional custom breed file';
  byId('palette-file-name').textContent = '.palette.json, .bmp or .act';
  byId('remove-breed').hidden = true;
  byId('remove-palette').hidden = true;
  byId('irises').checked = false;
  byId('transparent').checked = false;
  renderTextureChips();
  populateBreeds();
  updateResetHexButton();
  schedulePreview();
});

speciesSelect.addEventListener('change', () => { populateBreeds(); schedulePreview(); });
breedSelect.addEventListener('change', schedulePreview);
document.querySelectorAll('input[name="mode"]').forEach(el => el.addEventListener('change', () => { syncModeFields(); schedulePreview(); }));
for (const id of ['pet-name', 'pet-format', 'breed-name', 'listed-name', 'default-pet-name', 'breed-id', 'juvenile-mode', 'juvenile-scale', 'breed-package', 'remap-skeleton', 'restore-tail', 'bind-hair', 'preview-which', 'preview-stage', 'preview-clip', 'preview-blink', 'preview-bg']) {
  byId(id).addEventListener('change', () => { syncModeFields(); schedulePreview(); });
}

byId('preview-play').addEventListener('click', () => {
  playing = !playing;
  byId('preview-play').textContent = playing ? 'Pause' : 'Play';
  if (playing) startPlayback();
  else stopPlayback();
});

canvas.addEventListener('pointerdown', e => {
  dragging = { x: e.clientX, y: e.clientY, yaw, pitch, roll, spin: e.shiftKey || e.button === 2 };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (!dragging) return;
  const dx = e.clientX - dragging.x, dy = e.clientY - dragging.y;
  if (dragging.spin) roll = Math.max(-128, Math.min(128, Math.round(dragging.roll + dx / 2)));
  else {
    yaw = Math.max(-128, Math.min(128, Math.round(dragging.yaw + dx / 2)));
    pitch = Math.max(-128, Math.min(128, Math.round(dragging.pitch + dy / 2)));
  }
});
canvas.addEventListener('pointerup', () => {
  if (!dragging) return;
  dragging = null;
  schedulePreview();
});

downloadBtn.addEventListener('click', () => {
  try {
    const out = buildOutput();
    const blob = new Blob([out.bytes], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = out.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    resultEl.textContent = `Downloaded ${out.fileName} (${Math.max(1, Math.ceil(out.bytes.length / 1024))} KB)`;
  } catch (error) {
    resultEl.textContent = String(error?.message ?? error);
  }
});

populateSpecies();
populateClips();
syncModeFields();
updateResetHexButton();
