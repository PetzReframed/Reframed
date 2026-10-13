import { PetDocument } from "./pet-document.js";
import { inspectPetAppearance, patchPetLnz, replacePetLnz, PET_INSPECTION_MAX_BYTES } from "./pet-save.js";
import { inspectBreedFile, patchBreedLnz, replaceBreedLnz, BREED_INSPECTION_MAX_BYTES } from "./breed-file.js";
import { decodeLnzText, encodeLnzText, findBytes } from "./lnz-text.js";
import { VisualPetEditor } from "./visual-editor.js";

const $ = id => document.getElementById(`editor-${id}`);
const text = $("text"), fileInput = $("file"), error = document.getElementById("error");
const hex = value => `0x${value.toString(16).toUpperCase().padStart(8, "0")}`;
const normalized = value => value.replace(/\r\n|\r/g, "\n");
let model = null, selected = null, sourceText = "", baseline = "", endings = [];
let epoch = 0, busy = false, pageOffset = 0, highlight = { start: 0, end: 1 };
const visual = new VisualPetEditor((selection, bytes, label) => {
  if (!model || model.doc !== selection.document || model.revision !== selection.revision ||
      selected?.key !== selection.key || busy || draft()) {
    throw new Error("The document changed while checking this visual edit. Select the part again.");
  }
  commitDefinition(bytes, label);
});

function showError(cause) {
  error.textContent = cause instanceof Error ? cause.message : String(cause);
  error.hidden = false;
}
function clearError() {
  error.hidden = true;
  error.textContent = "";
}
function draft() {
  return Boolean(selected?.editable && (text.value !== baseline || $("line-endings").value !== "source"));
}
function viewBytes() {
  if (!model) return new Uint8Array();
  if ($("hex-source").value === "original") {
    model.original ??= model.doc.originalBytes();
    return model.original;
  }
  return model.bytes;
}
function updateControls() {
  const state = model?.doc.state, editable = Boolean(selected?.editable && !busy);
  for (const id of ["filter", "offset", "go", "hex-source", "hex-search", "find", "export-ack"]) {
    $(id).disabled = !model || busy;
  }
  text.disabled = !editable;
  $("line-endings").disabled = !editable;
  $("apply").disabled = !editable || !draft();
  $("discard").disabled = !editable || !draft();
  $("undo").disabled = !state?.undoCount || busy;
  $("redo").disabled = !state?.redoCount || busy;
  $("reset").disabled = !state || busy || !(state.dirty || draft() || state.undoCount || state.redoCount);
  $("close").disabled = !model && !busy;
  $("export").disabled = !model || busy || draft() || !$("export-ack").checked;
  $("previous").disabled = !model || busy || pageOffset === 0;
  $("next").disabled = !model || busy || pageOffset + 256 >= viewBytes().length;
  $("tree").querySelectorAll("button").forEach(button => { button.disabled = busy; });
  $("hex").querySelectorAll("button").forEach(button => { button.disabled = busy; });
  $("draft").textContent = draft()
    ? "Unapplied draft. Hex and validation describe committed bytes, not this draft."
    : "No unapplied draft.";
  $("hex-note").textContent = $("hex-source").value === "original"
    ? "Original bytes: offsets may differ after resizing. Text synchronization is paused."
    : draft() ? "Apply or discard the draft to synchronize text with committed hex bytes."
      : "Select text or a hex byte to synchronize the committed LNZ view.";
  $("history").textContent = state
    ? `Undo ${state.undoCount} | Redo ${state.redoCount} | Limit ${state.historyStepLimit} combined steps | ${state.historyBytes.toLocaleString()} / ${state.historyByteLimit.toLocaleString()} history bytes | ${state.discardedUndoCount} undo steps discarded by limits.`
    : "Undo 0 | Redo 0";
  $("undo").title = state?.undoLabel ?? "No undo step";
  $("redo").title = state?.redoLabel ?? "No redo step";
  $("definition").disabled = !model || busy;
  visual.setEnabled(Boolean(model && selected?.editable && !busy && !draft()));
}
function drawHex() {
  const bytes = viewBytes();
  pageOffset = bytes.length ? Math.min(Math.floor(pageOffset / 256) * 256, Math.floor((bytes.length - 1) / 256) * 256) : 0;
  const rows = document.createDocumentFragment();
  for (let start = pageOffset; start < Math.min(bytes.length, pageOffset + 256); start += 16) {
    const row = document.createElement("div");
    row.className = "hex-row";
    const address = document.createElement("span");
    address.className = "hex-address";
    address.textContent = start.toString(16).padStart(8, "0").toUpperCase();
    row.append(address);
    let ascii = "";
    for (let offset = start; offset < start + 16; offset++) {
      if (offset >= bytes.length) {
        const blank = document.createElement("span");
        blank.className = "hex-byte";
        row.append(blank);
        continue;
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "hex-byte";
      button.dataset.offset = String(offset);
      button.textContent = bytes[offset].toString(16).padStart(2, "0").toUpperCase();
      button.setAttribute("aria-label", `Byte ${hex(offset)}: ${button.textContent}`);
      button.setAttribute("aria-pressed", String(offset >= highlight.start && offset < highlight.end));
      button.disabled = busy;
      row.append(button);
      ascii += bytes[offset] >= 32 && bytes[offset] <= 126 ? String.fromCharCode(bytes[offset]) : ".";
    }
    const characters = document.createElement("span");
    characters.className = "hex-ascii";
    characters.textContent = ascii;
    row.append(characters);
    rows.append(row);
  }
  $("hex").replaceChildren(rows);
  $("hex-range").textContent = bytes.length
    ? `${hex(pageOffset)} - ${hex(Math.min(bytes.length, pageOffset + 256) - 1)} | ${bytes.length.toLocaleString()} bytes`
    : "No bytes to display.";
  updateControls();
}
function focusBytes(start, end = start + 1) {
  highlight = { start, end: Math.max(start + 1, end) };
  pageOffset = Math.floor(start / 256) * 256;
  $("offset").value = hex(start);
  drawHex();
}
function drawTree() {
  const filter = $("filter").value.toLocaleLowerCase();
  const matches = model ? model.regions.filter(region => region.label.toLocaleLowerCase().includes(filter)) : [];
  const nodes = matches.slice(0, 200).map(region => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.key = region.key;
    button.textContent = `${region.editable ? "LNZ" : "Read-only"} | ${region.label}`;
    button.setAttribute("aria-pressed", String(selected?.key === region.key));
    button.disabled = busy;
    return button;
  });
  $("tree").replaceChildren(...nodes);
  $("resource-count").textContent = model
    ? `${nodes.length} of ${matches.length} matching entries${matches.length > 200 ? "; filter to narrow the list" : ""}.`
    : "No resources.";
}
function loadRegion(region, moveHex = true) {
  selected = region;
  sourceText = region?.editable ? decodeLnzText(model.bytes.subarray(region.offset, region.offset + region.byteLength)) : "";
  baseline = normalized(sourceText);
  text.value = baseline;
  endings = [];
  if (/\r\n/.test(sourceText)) endings.push("\r\n");
  if (/(^|[^\r])\n/.test(sourceText)) endings.push("\n");
  if (/\r(?!\n)/.test(sourceText)) endings.push("\r");
  $("line-endings").value = "source";
  const style = endings.length > 1 ? "mixed; edits need a choice"
    : endings[0] === "\r\n" ? "CRLF" : endings[0] === "\n" ? "LF" : endings[0] === "\r" ? "CR" : "no line endings";
  $("line-endings").options[0].textContent = `Keep original (${style})`;
  $("resource-title").textContent = region?.label ?? "Select a resource";
  $("resource-info").textContent = region
    ? `${hex(region.offset)} | ${region.byteLength.toLocaleString()} bytes | ${region.editable ? "Editable LNZ text; semantics not certified" : "Read-only; use the hex view"}`
    : "The whole file is available in the read-only hex view.";
  $("definition").value = region?.editable ? region.key : "";
  visual.setSelection(region?.editable ? {
    document: model.doc, revision: model.revision, key: region.key, name: model.name, label: region.label,
    bytes: model.bytes.subarray(region.offset, region.offset + region.byteLength),
    breedName: model.format === "pet" ? model.inspection.breedName : model.name.replace(/\.(dog|cat)$/i, ""),
    species: model.format === "pet" ? model.inspection.species : null,
  } : null);
  drawTree();
  if (moveHex && region && $("hex-source").value === "current") focusBytes(region.offset);
  else updateControls();
}
function refresh(preferredKey) {
  const snapshot = model.doc.snapshot();
  model.bytes = snapshot.bytes;
  model.revision = snapshot.revision;
  const whole = { key: "whole", label: "Whole container", offset: 0, byteLength: model.bytes.length, editable: false };
  if (model.format === "pet") {
    const info = inspectPetAppearance(model.bytes);
    model.inspection = info;
    model.regions = [whole, ...["adult", "juvenile"].map(stage => ({
      ...info.appearance[stage], key: stage, stage, label: `${stage === "adult" ? "Adult" : "Juvenile"} definition`, editable: true,
    })), { key: "picture", label: "Picture marker and data", offset: info.payloadOffset + info.payloadBytes,
      byteLength: model.bytes.length - info.payloadOffset - info.payloadBytes, editable: false }];
    $("validation").textContent = `PET structural inspection passed.\nHeader and delimiter-framed payload checksums match.\nPicture bytes: ${info.pictureBytes} (not checksum-validated).\nUnknown state/genetics/history data retained; not fully interpreted.`;
  } else {
    const info = inspectBreedFile(model.bytes);
    const identity = value => typeof value === "number" ? `#${value}` : `"${value}"`;
    model.regions = [whole, ...info.resources.map(resource => ({
      ...resource, key: JSON.stringify([resource.kind, resource.name, resource.language]),
      label: `${identity(resource.kind)} / ${identity(resource.name)} / language ${identity(resource.language)}`,
      editable: resource.kind === "LNZ",
    }))];
    $("validation").textContent = `PE resource inspection passed: ${info.resources.length} resources, ${info.lnz.length} LNZ.\n${info.checksum.verified ? "Nonzero PE checksum matches." : "PE checksum is zero (retained, not reported as verified)."}\nResized LNZ is appended; old definitions remain in the file.\nCode and other resources are not edited or executed.`;
  }
  const state = model.doc.state;
  $("definition").replaceChildren(...model.regions.filter(region => region.editable).map(region => {
    const option = document.createElement("option");
    option.value = region.key; option.textContent = region.label;
    return option;
  }));
  $("validation").textContent += `\nCurrent ${state.fileBytes.toLocaleString()} bytes; original ${state.originalBytes.toLocaleString()} bytes.\nRevision ${state.revision}; ${state.dirty ? "changed from original" : "byte-identical to original"}.\nThese checks do not certify native gameplay or arbitrary LNZ commands.`;
  loadRegion(model.regions.find(region => region.key === preferredKey) ?? model.regions.find(region => region.editable) ?? whole);
  drawHex();
}
function confirmDraft() {
  return !draft() || window.confirm("Discard the unapplied text draft?");
}
function run(action) {
  clearError();
  try { action(); }
  catch (cause) { showError(cause); }
  updateControls();
}

fileInput.addEventListener("change", async () => {
  const ticket = ++epoch, file = fileInput.files[0];
  if (!file) {
    busy = false;
    $("status").textContent = model ? "File selection cleared. The current document is retained." : "No file open.";
    updateControls();
    return;
  }
  if ((model?.doc.state.dirty || draft()) && !window.confirm("Replace this document and discard its edits and history?")) {
    fileInput.value = "";
    busy = false;
    $("status").textContent = "Open cancelled. The current document is retained.";
    updateControls();
    return;
  }
  busy = true;
  clearError();
  $("status").textContent = "Reading a local copy...";
  updateControls();
  try {
    const extension = file.name.match(/\.(pet|dog|cat)$/i)?.[1].toLowerCase();
    if (!extension) throw new Error("Choose a .pet, .dog or .cat file.");
    const format = extension === "pet" ? "pet" : "breed";
    if (file.size > (format === "pet" ? PET_INSPECTION_MAX_BYTES : BREED_INSPECTION_MAX_BYTES)) {
      throw new Error(`File exceeds the ${format === "pet" ? "16" : "64"} MiB editor limit.`);
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (ticket !== epoch) return;
    const doc = new PetDocument(format, bytes);
    model = { doc, name: file.name, extension, format };
    $("filter").value = "";
    $("hex-source").value = "current";
    $("export-ack").checked = false;
    $("notice").textContent = "";
    busy = false;
    refresh();
    $("status").textContent = `Opened ${file.name} locally. Original file unchanged.`;
  } catch (cause) {
    if (ticket !== epoch) return;
    showError(cause);
    $("status").textContent = model ? "Open failed. The previous document is retained." : "Open failed. No document changed.";
    fileInput.value = "";
  } finally {
    if (ticket === epoch) { busy = false; updateControls(); }
  }
});
$("tree").addEventListener("click", event => {
  const button = event.target.closest("button[data-key]");
  if (!button || busy || !confirmDraft()) return;
  run(() => loadRegion(model.regions.find(region => region.key === button.dataset.key)));
});
$("filter").addEventListener("input", drawTree);
$("definition").addEventListener("change", () => {
  if (!model || busy || !confirmDraft()) { $("definition").value = selected?.key ?? ""; return; }
  run(() => loadRegion(model.regions.find(region => region.key === $("definition").value)));
});
text.addEventListener("input", updateControls);
$("line-endings").addEventListener("change", updateControls);
function applyDraft() {
  if (!model || busy || !selected?.editable || !draft()) return;
  run(() => {
    let ending;
    const chosen = $("line-endings").value;
    if (chosen === "source") {
      if (endings.length > 1 || (!endings.length && text.value.includes("\n"))) {
        throw new Error("Choose CRLF, LF or CR explicitly before changing mixed/new line endings.");
      }
      ending = endings[0] ?? "";
    } else ending = { crlf: "\r\n", lf: "\n", cr: "\r" }[chosen];
    if (ending === undefined) throw new Error("Unsupported line-ending choice.");
    const after = encodeLnzText(text.value.replace(/\n/g, ending));
    commitDefinition(after, `Edit ${selected.label}`);
  });
}
function commitDefinition(after, label) {
    const before = model.bytes.subarray(selected.offset, selected.offset + selected.byteLength);
    let changed;
    if (before.length === after.length && after.length) {
      const patches = [{ offset: selected.offset, before, after }];
      changed = model.format === "pet" ? patchPetLnz(model.bytes, patches) : patchBreedLnz(model.bytes, patches);
    } else {
      changed = model.format === "pet" ? replacePetLnz(model.bytes, [{ stage: selected.stage, before, after }])
        : replaceBreedLnz(model.bytes, [{ name: selected.name, language: selected.language, before, after }]);
    }
    const result = model.doc.commit(model.revision, changed, label.slice(0, 200));
    $("notice").textContent = [
      result.discardedUndoCount ? `History limit: ${result.discardedUndoCount} undo step(s) discarded. The original remains available for reset.` : "",
      result.discardedRedoCount ? `${result.discardedRedoCount} redo step(s) discarded by the new edit.` : "",
    ].filter(Boolean).join(" ");
    refresh(selected.key);
    $("status").textContent = result.changed ? "Applied one validated byte-copy edit. Original file unchanged." : "No byte changes; history preserved.";
}
$("apply").addEventListener("click", applyDraft);
text.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); applyDraft(); }
});
$("discard").addEventListener("click", () => run(() => loadRegion(selected)));
for (const action of ["undo", "redo"]) {
  $(action).addEventListener("click", () => {
    if (!model || busy || !confirmDraft()) return;
    run(() => {
      model.doc[action](model.revision);
      refresh(selected?.key);
      $("status").textContent = `${action === "undo" ? "Undid" : "Redid"} the exact byte edit.`;
    });
  });
}
$("reset").addEventListener("click", () => {
  if (!model || busy || !window.confirm("Restore the exact original bytes and discard all edits, drafts and history?")) return;
  run(() => {
    model.doc.reset(model.revision);
    $("notice").textContent = "";
    refresh(selected?.key);
    $("status").textContent = "Reset to the exact original file bytes.";
  });
});
$("close").addEventListener("click", () => {
  if ((model?.doc.state.dirty || draft()) && !window.confirm("Close this document and discard its edits and history?")) return;
  epoch++;
  busy = false; model = null; selected = null; sourceText = ""; baseline = ""; endings = [];
  fileInput.value = ""; $("filter").value = ""; text.value = ""; $("export-ack").checked = false;
  $("definition").replaceChildren(); visual.setSelection(null);
  $("resource-title").textContent = "Select a resource";
  $("resource-info").textContent = "The whole file is available in the read-only hex view.";
  $("validation").textContent = "No document to validate.";
  $("status").textContent = "No file open."; $("notice").textContent = "";
  clearError(); drawTree(); drawHex();
});
function syncTextSelection() {
  if (!selected?.editable || draft() || busy || $("hex-source").value !== "current") return;
  function rawPosition(position) {
    let raw = 0, display = 0;
    while (raw < sourceText.length && display < position) {
      if (sourceText[raw] === "\r" && sourceText[raw + 1] === "\n") raw++;
      raw++; display++;
    }
    return raw;
  }
  focusBytes(selected.offset + rawPosition(text.selectionStart), selected.offset + rawPosition(text.selectionEnd));
}
text.addEventListener("select", syncTextSelection);
text.addEventListener("click", syncTextSelection);
text.addEventListener("keyup", syncTextSelection);
$("hex").addEventListener("click", event => {
  const button = event.target.closest("button[data-offset]");
  if (!button || busy) return;
  const offset = Number(button.dataset.offset);
  if ($("hex-source").value === "current" && !draft()) {
    const region = model.regions.find(item => item.editable && offset >= item.offset && offset < item.offset + item.byteLength);
    if (region) {
      if (region.key !== selected?.key) loadRegion(region, false);
      let raw = offset - region.offset;
      if (sourceText[raw] === "\n" && sourceText[raw - 1] === "\r") raw--;
      const position = normalized(sourceText.slice(0, raw)).length;
      text.setSelectionRange(position, position + 1);
    }
  }
  focusBytes(offset);
});
$("hex-source").addEventListener("change", () => { pageOffset = 0; highlight = { start: 0, end: 1 }; drawHex(); });
$("previous").addEventListener("click", () => { pageOffset -= 256; drawHex(); });
$("next").addEventListener("click", () => { pageOffset += 256; drawHex(); });
$("offset-form").addEventListener("submit", event => {
  event.preventDefault();
  if (!model || busy) return;
  run(() => {
    const value = $("offset").value.trim();
    if (!/^(?:0x[0-9a-f]+|\d+)$/i.test(value)) throw new Error("Use a decimal byte offset or a hexadecimal 0x offset.");
    const offset = Number(value);
    if (!Number.isSafeInteger(offset) || offset < 0 || offset >= viewBytes().length) throw new Error("Byte offset is outside this file.");
    focusBytes(offset);
  });
});
$("search-form").addEventListener("submit", event => {
  event.preventDefault();
  if (!model || busy) return;
  run(() => {
    const query = $("hex-search").value.replace(/\s/g, "");
    if (!/^(?:[0-9a-f]{2}){1,64}$/i.test(query)) throw new Error("Enter 1 to 64 complete hexadecimal bytes.");
    const needle = Uint8Array.from(query.match(/../g), value => Number.parseInt(value, 16));
    const bytes = viewBytes();
    let offset = findBytes(bytes, needle, Math.min(highlight.start + 1, bytes.length));
    if (offset < 0) offset = findBytes(bytes, needle);
    if (offset < 0) throw new Error("Those bytes were not found in this file.");
    focusBytes(offset, offset + needle.length);
    $("status").textContent = `Hex match at ${hex(offset)} (${needle.length} bytes).`;
  });
});
$("export-ack").addEventListener("change", updateControls);
$("export").addEventListener("click", () => {
  if (!model || busy || draft() || !$("export-ack").checked) return;
  run(() => {
    const bytes = model.doc.snapshot().bytes;
    const safeName = model.name.replace(/\.(pet|dog|cat)$/i, "").replace(/[\\/:*?"<>|\x00-\x1f]/g, "_");
    const name = `${safeName || "pet"}.edited.${model.extension}`;
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
    const link = document.createElement("a");
    link.href = url; link.download = name; document.body.append(link);
    try { link.click(); }
    finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    $("status").textContent = `Download requested: ${name}. The original file was not overwritten.`;
  });
});
window.addEventListener("beforeunload", event => {
  if (model?.doc.state.dirty || draft()) { event.preventDefault(); event.returnValue = ""; }
});
drawTree();
drawHex();
