import { PetDocument } from "../pet-document.js";
import { inspectPetAppearance, savedBodyFatness, inspectPetHeader, patchPetLnz, replacePetLnz, PET_INSPECTION_MAX_BYTES } from "../pet-save.js";
import { compileReframedPetToBinary, decompilePetSaveToReframedBytes, isReframedPetSaveBytes } from "../reframed-pet-save.js";
import { decodeLnzText, encodeLnzText, findBytes } from "./lnz-text.js";
import { PetEditorRefusal, petEditorErrorText } from "./pet-editor-refusal.js";
import { VisualPetEditor } from "./visual-editor.js";
import { petEditorMarkup } from "./pet-editor-markup.js";
import { installPetEditorStyle } from "./pet-editor-style.js";

// The editor opens a pet file whose saved needs lie outside 0 to 100 (a file edited by hand; the game loads it): the
// inspection reports those needs instead of refusing the file, the window names them, and the preview draws the saved
// age and fatness at the nearest of 0 and 100. The file keeps the values.
const INSPECTION = Object.freeze({ needs: "report", savedColors: true });
const inRange = value => Math.min(100, Math.max(0, value));

// Text fields own their draft history. Other editor controls use the pet document's history.
export function bindPetEditorHistoryKeys(root, cancelGesture, signal) {
  root.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key !== "z" && key !== "y") return;
    const target = event.target;
    if (target.isContentEditable || target.tagName === "TEXTAREA" ||
        (target.tagName === "INPUT" && !["button", "checkbox", "radio", "range"].includes(target.type))) return;
    event.preventDefault();
    cancelGesture();
    const action = key === "y" || event.shiftKey ? "redo" : "undo";
    root.querySelector(`#editor-${action}`).click();
  }, { signal });
}

// Tools > Editor (port addition): the editor window, which covers the whole browser window, with one pet's file open.
// The game hands over the bytes of the pet's saved file (browser-pet-editor-session.js); the window works on a copy
// with exact undo history (pet-document.js): the resources of the file, the Windows-1252 text of its two LNZ
// definitions, a read-only hex view, the visual editor of the chosen definition (visual-editor.js), a download of
// the edited copy and Put back into the game. Back to the game asks the page to close the window (onBack).
// preview(request) reads the game's resources for the visual editor's preview (application.petEditor.preview).
// kind: 'template' (a pet the game made for the editor) or 'pet' (one of the player's pets). putBack({name, bytes, keep})
// puts the copy back into the game (browser-pet-editor-session.js): a template adopted under the name given here, a
// pet's file replaced after a download of its previous file when the box is ticked. It answers {refused: {code, args}}
// when the game refused, else the page has closed the window. The error line shows a refusal of the text, the hex view
// or a visual edit and a check of the pet file (pet-save.js) in the page's words (pet-editor-refusal.js), and any other
// error as its message.
// mountPetEditor returns {root, edited(), focus(), dispose()}: edited() is true while the copy differs from the bytes it
// was opened with or a text draft is not applied.
export function mountPetEditor({ document: doc, name, bytes, t, download, onBack, preview, kind = "pet", putBack }) {
  if (!(bytes instanceof Uint8Array) || bytes.length > PET_INSPECTION_MAX_BYTES) {
    throw new Error("The editor opens a pet file of at most 16 MiB.");
  }
  if (typeof t !== "function" || typeof download !== "function" || typeof onBack !== "function" ||
      typeof preview !== "function" || typeof putBack !== "function" || !["template", "pet"].includes(kind)) {
    throw new TypeError("The pet editor requires the catalog, a download, the way back, the game's preview resources and its write-back.");
  }
  const view = doc.defaultView, lifetime = new AbortController();
  installPetEditorStyle(doc);
  const root = doc.createElement("div");
  root.className = "pet-editor";
  root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "editor-frame-title");
  root.innerHTML = petEditorMarkup(t);
  doc.body.append(root);
  const $ = id => root.querySelector(`#editor-${id}`);
  const text = $("text"), error = $("error");
  const hex = value => `0x${value.toString(16).toUpperCase().padStart(8, "0")}`;
  const normalized = value => value.replace(/\r\n|\r/g, "\n");
  let model = null, selected = null, sourceText = "", baseline = "", endings = [];
  let busy = false, disposed = false, pageOffset = 0, highlight = { start: 0, end: 1 };
  let visual;
  try {
    visual = new VisualPetEditor((selection, changed, label) => {
      if (!model || model.doc !== selection.document || model.revision !== selection.revision ||
          selected?.key !== selection.key || busy || draft()) {
        throw new PetEditorRefusal("visual.stale");
      }
      commitDefinition(changed, label);
    }, { root, t, preview });
  } catch (cause) {
    root.remove(); lifetime.abort();
    throw cause;
  }

  bindPetEditorHistoryKeys(root, () => visual.cancelGesture(), lifetime.signal);

  function showError(cause) {
    error.textContent = petEditorErrorText(cause, t);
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
    $("export").disabled = !model || busy || draft() || !$("export-ack").checked;
    $("export-json").disabled = !model || busy || draft() || !$("export-ack").checked;
    $("put-back").disabled = !model || busy || draft() || !state?.dirty;
    for (const id of ["put-back-name", "put-back-keep", "put-back-open"]) $(id).disabled = !model || busy;
    $("previous").disabled = !model || busy || pageOffset === 0;
    $("next").disabled = !model || busy || pageOffset + 256 >= viewBytes().length;
    $("tree").querySelectorAll("button").forEach(button => { button.disabled = busy; });
    $("hex").querySelectorAll("button").forEach(button => { button.disabled = busy; });
    $("draft").textContent = t(draft() ? "petEditor.doc.draft.some" : "petEditor.doc.draft.none");
    $("hex-note").textContent = t($("hex-source").value === "original" ? "petEditor.doc.hexNote.original"
      : draft() ? "petEditor.doc.hexNote.draft" : "petEditor.doc.hexNote.sync");
    $("history").textContent = state
      ? t("petEditor.doc.historyState", { undo: state.undoCount, redo: state.redoCount, limit: state.historyStepLimit,
        bytes: state.historyBytes.toLocaleString(), byteLimit: state.historyByteLimit.toLocaleString(),
        discarded: state.discardedUndoCount })
      : t("petEditor.doc.historyNone");
    $("undo").title = state?.undoLabel ?? t("petEditor.doc.noUndo");
    $("redo").title = state?.redoLabel ?? t("petEditor.doc.noRedo");
    $("undo").setAttribute("aria-label", state?.undoLabel ? t("petEditor.doc.undoLabel", { label: state.undoLabel }) : t("petEditor.doc.undo"));
    $("redo").setAttribute("aria-label", state?.redoLabel ? t("petEditor.doc.redoLabel", { label: state.redoLabel }) : t("petEditor.doc.redo"));
    $("definition").disabled = !model || busy;
    visual.setEnabled(Boolean(model && selected?.editable && !busy && !draft()));
  }
  function drawHex() {
    const bytes = viewBytes();
    pageOffset = bytes.length ? Math.min(Math.floor(pageOffset / 256) * 256, Math.floor((bytes.length - 1) / 256) * 256) : 0;
    const rows = doc.createDocumentFragment();
    for (let start = pageOffset; start < Math.min(bytes.length, pageOffset + 256); start += 16) {
      const row = doc.createElement("div");
      row.className = "hex-row";
      const address = doc.createElement("span");
      address.className = "hex-address";
      address.textContent = start.toString(16).padStart(8, "0").toUpperCase();
      row.append(address);
      let ascii = "";
      for (let offset = start; offset < start + 16; offset++) {
        if (offset >= bytes.length) {
          const blank = doc.createElement("span");
          blank.className = "hex-byte";
          row.append(blank);
          continue;
        }
        const button = doc.createElement("button");
        button.type = "button";
        button.className = "hex-byte";
        button.dataset.offset = String(offset);
        button.textContent = bytes[offset].toString(16).padStart(2, "0").toUpperCase();
        button.setAttribute("aria-label", t("petEditor.doc.byte", { offset: hex(offset), value: button.textContent }));
        button.setAttribute("aria-pressed", String(offset >= highlight.start && offset < highlight.end));
        button.disabled = busy;
        row.append(button);
        ascii += bytes[offset] >= 32 && bytes[offset] <= 126 ? String.fromCharCode(bytes[offset]) : ".";
      }
      const characters = doc.createElement("span");
      characters.className = "hex-ascii";
      characters.textContent = ascii;
      row.append(characters);
      rows.append(row);
    }
    $("hex").replaceChildren(rows);
    $("hex-range").textContent = bytes.length
      ? t("petEditor.doc.range", { start: hex(pageOffset), end: hex(Math.min(bytes.length, pageOffset + 256) - 1),
        count: bytes.length.toLocaleString() })
      : t("petEditor.doc.rangeNone");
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
      const button = doc.createElement("button");
      button.type = "button";
      button.dataset.key = region.key;
      button.textContent = t("petEditor.doc.treeEntry", { kind: t(region.editable ? "petEditor.doc.lnz" : "petEditor.doc.readOnlyKind"), label: region.label });
      button.setAttribute("aria-pressed", String(selected?.key === region.key));
      button.disabled = busy;
      return button;
    });
    $("tree").replaceChildren(...nodes);
    $("resource-count").textContent = !model ? t("petEditor.doc.countNone")
      : t(matches.length > 200 ? "petEditor.doc.countMore" : "petEditor.doc.count", { shown: nodes.length, count: matches.length });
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
    const style = endings.length > 1 ? "mixed" : endings[0] === "\r\n" ? "crlf" : endings[0] === "\n" ? "lf" : endings[0] === "\r" ? "cr" : "none";
    $("line-endings").options[0].textContent = t("petEditor.ending.sourceStyle", { style: t(`petEditor.endingStyle.${style}`) });
    $("resource-title").textContent = region?.label ?? t("petEditor.doc.select");
    $("resource-info").textContent = region
      ? t("petEditor.doc.info", { offset: hex(region.offset), bytes: region.byteLength.toLocaleString(),
        kind: t(region.editable ? "petEditor.doc.infoEditable" : "petEditor.doc.infoReadOnly") })
      : t("petEditor.doc.infoWhole");
    $("definition").value = region?.editable ? region.key : "";
    const petDefinition = stage => {
      const definition = model.inspection.appearance[stage];
      return decodeLnzText(model.bytes.subarray(definition.offset, definition.offset + definition.byteLength));
    };
    visual.setSelection(region?.editable ? {
      document: model.doc, revision: model.revision, key: region.key, name: model.name, label: region.label,
      bytes: model.bytes.subarray(region.offset, region.offset + region.byteLength),
      breedName: model.inspection.breedName, species: model.inspection.species,
      petAppearance: {
        adult: petDefinition("adult"), juvenile: petDefinition("juvenile"),
        age: inRange(model.inspection.biorhythms.find(item => item.name === "Age").value),
        bodyFatness: model.bodyFatness, furSeed: model.inspection.lnzVariationSeed,
        ballColors: model.inspection.appearance.ballColors, groupColors: model.inspection.appearance.groupColors,
        eyelidOverride: model.inspection.appearance.eyelidOverride,
        fatness: inRange(model.inspection.biorhythms.find(item => item.name === "Fatness").value),
      },
    } : null);
    drawTree();
    if (moveHex && region && $("hex-source").value === "current") focusBytes(region.offset);
    else updateControls();
  }
  function refresh(preferredKey) {
    const snapshot = model.doc.snapshot();
    model.bytes = snapshot.bytes;
    model.revision = snapshot.revision;
    const whole = { key: "whole", label: t("petEditor.region.whole"), offset: 0, byteLength: model.bytes.length, editable: false };
    const info = inspectPetAppearance(model.bytes, INSPECTION);
    model.inspection = info;
    model.bodyFatness = savedBodyFatness(model.bytes, info);
    model.regions = [whole, ...["adult", "juvenile"].map(stage => ({
      ...info.appearance[stage], key: stage, stage, label: t(`petEditor.region.${stage}`), editable: true,
    })), { key: "picture", label: t("petEditor.region.picture"), offset: info.payloadOffset + info.payloadBytes,
      byteLength: model.bytes.length - info.payloadOffset - info.payloadBytes, editable: false }];
    const state = model.doc.state;
    $("definition").replaceChildren(...model.regions.filter(region => region.editable).map(region => {
      const option = doc.createElement("option");
      option.value = region.key; option.textContent = region.label;
      return option;
    }));
    $("validation").textContent = [t("petEditor.doc.validationPet", { bytes: info.pictureBytes }),
      t("petEditor.doc.validationState", { current: state.fileBytes.toLocaleString(), original: state.originalBytes.toLocaleString(),
        revision: state.revision, state: t(state.dirty ? "petEditor.doc.changed" : "petEditor.doc.identical") }),
      outsideNeeds()].filter(Boolean).join("\n");
    loadRegion(model.regions.find(region => region.key === preferredKey) ?? model.regions.find(region => region.editable) ?? whole);
    drawHex();
  }
  function confirmDraft() {
    return !draft() || view.confirm(t("petEditor.doc.confirmDiscard"));
  }
  function outsideNeeds() {
    const needs = model?.inspection?.needsOutOfRange ?? [];
    return needs.length ? t("petEditor.doc.needsOutside", { needs: needs.map(({ name, value }) => `${name} ${value}`).join(", ") }) : "";
  }
  function run(action) {
    clearError();
    try { action(); }
    catch (cause) { showError(cause); }
    updateControls();
  }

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
          throw new PetEditorRefusal("text.endings");
        }
        ending = endings[0] ?? "";
      } else ending = { crlf: "\r\n", lf: "\n", cr: "\r" }[chosen];
      if (ending === undefined) throw new PetEditorRefusal("text.ending");
      const after = encodeLnzText(text.value.replace(/\n/g, ending));
      commitDefinition(after, t("petEditor.edit.text", { definition: selected.label }));
    });
  }
  function commitDefinition(after, label) {
    const before = model.bytes.subarray(selected.offset, selected.offset + selected.byteLength);
    const changed = before.length === after.length && after.length
      ? patchPetLnz(model.bytes, [{ offset: selected.offset, before, after }], INSPECTION)
      : replacePetLnz(model.bytes, [{ stage: selected.stage, before, after }], INSPECTION);
    const result = model.doc.commit(model.revision, changed, label.slice(0, 200));
    $("notice").textContent = [
      result.discardedUndoCount ? t("petEditor.doc.historyLimit", { count: result.discardedUndoCount }) : "",
      result.discardedRedoCount ? t("petEditor.doc.redoDiscarded", { count: result.discardedRedoCount }) : "",
    ].filter(Boolean).join(" ");
    refresh(selected.key);
    $("status").textContent = t(result.changed ? "petEditor.doc.applied" : "petEditor.doc.noBytes");
  }
  $("apply").addEventListener("click", applyDraft);
  text.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); applyDraft(); }
  });
  $("show-viewport").addEventListener("click", () => {
    if (!model || busy || draft()) return;
    run(() => visual.showSourceRecord(text.selectionStart));
  });
  $("discard").addEventListener("click", () => run(() => loadRegion(selected)));
  for (const action of ["undo", "redo"]) {
    $(action).addEventListener("click", () => {
      if (!model || busy || !confirmDraft()) return;
      run(() => {
        model.doc[action](model.revision);
        refresh(selected?.key);
        $("status").textContent = t(action === "undo" ? "petEditor.doc.undid" : "petEditor.doc.redid");
      });
    });
  }
  $("reset").addEventListener("click", () => {
    if (!model || busy || !view.confirm(t("petEditor.doc.confirmReset"))) return;
    run(() => {
      model.doc.reset(model.revision);
      $("notice").textContent = "";
      refresh(selected?.key);
      $("status").textContent = t("petEditor.doc.resetDone");
    });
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
      if (!/^(?:0x[0-9a-f]+|\d+)$/i.test(value)) throw new PetEditorRefusal("hex.offset");
      const offset = Number(value);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset >= viewBytes().length) throw new PetEditorRefusal("hex.outside");
      focusBytes(offset);
    });
  });
  $("search-form").addEventListener("submit", event => {
    event.preventDefault();
    if (!model || busy) return;
    run(() => {
      const query = $("hex-search").value.replace(/\s/g, "");
      if (!/^(?:[0-9a-f]{2}){1,64}$/i.test(query)) throw new PetEditorRefusal("hex.bytes");
      const needle = Uint8Array.from(query.match(/../g), value => Number.parseInt(value, 16));
      const bytes = viewBytes();
      let offset = findBytes(bytes, needle, Math.min(highlight.start + 1, bytes.length));
      if (offset < 0) offset = findBytes(bytes, needle);
      if (offset < 0) throw new PetEditorRefusal("hex.notFound");
      focusBytes(offset, offset + needle.length);
      $("status").textContent = t("petEditor.doc.match", { offset: hex(offset), count: needle.length });
    });
  });
  $("export-ack").addEventListener("change", updateControls);
  $("export").addEventListener("click", () => {
    if (!model || busy || draft() || !$("export-ack").checked) return;
    run(() => {
      const safeName = model.name.replace(/\.(?:pet\.json|pet)$/i, "").replace(/[\\/:*?"<>|\x00-\x1f]/g, "_");
      const file = `${safeName || "pet"}.edited.pet`;
      download({ name: file, bytes: model.doc.snapshot().bytes });
      $("status").textContent = t("petEditor.doc.downloaded", { name: file });
    });
  });
  $("export-json").addEventListener("click", () => {
    if (!model || busy || draft() || !$("export-ack").checked) return;
    run(() => {
      const safeName = model.name.replace(/\.(?:pet\.json|pet)$/i, "").replace(/[\\/:*?"<>|\x00-\x1f]/g, "_");
      const file = `${safeName || "pet"}.edited.pet.json`;
      download({ name: file, bytes: decompilePetSaveToReframedBytes(model.doc.snapshot().bytes) });
      $("status").textContent = t("petEditor.doc.downloaded", { name: file });
    });
  });
  // Put back into the game. A template is adopted under the name given (the template's own to start with); one of the
  // player's pets gets the box that keeps its previous file, ticked to start with: the replacement cannot be undone in
  // the game. Open a saved copy... takes a file of this same pet (name, pet ID and saved GUID) as the copy, as one
  // undo step: the way a kept previous file is put back.
  const petName = name.replace(/\.pet$/i, "");
  $("put-back-help").textContent = t(kind === "template" ? "petEditor.putBack.helpTemplate" : "petEditor.putBack.helpPet", { name: petName });
  $("put-back-naming").hidden = kind !== "template";
  $("put-back-name").value = petName;
  $("put-back-keeping").hidden = kind === "template";
  $("put-back-keep-label").textContent = t("petEditor.putBack.keep", { name: petName });
  $("put-back").addEventListener("click", async () => {
    if (!model || busy || draft() || !model.doc.state.dirty) return;
    clearError();
    busy = true; updateControls();
    $("status").textContent = t("petEditor.putBack.working");
    let answer = null;
    try {
      answer = await putBack({ name: kind === "template" ? $("put-back-name").value : null, bytes: model.doc.snapshot().bytes,
        keep: kind === "pet" && $("put-back-keep").checked });
    } catch (cause) { if (!disposed) showError(cause); }
    if (disposed) return;
    busy = false;
    $("status").textContent = "";
    if (answer?.refused) showError(t(`petEditor.putBack.refused.${answer.refused.code}`, answer.refused.args ?? {}));
    updateControls();
  });
  $("put-back-open").addEventListener("click", () => {
    if (model && !busy && confirmDraft()) $("put-back-file").click();
  });
  $("put-back-file").addEventListener("change", async () => {
    const file = $("put-back-file").files?.[0];
    $("put-back-file").value = "";
    if (!file || !model || busy) return;
    clearError();
    if (file.size > PET_INSPECTION_MAX_BYTES) { showError(t("petEditor.putBack.tooLarge", { name: file.name })); return; }
    let copy;
    try { copy = new Uint8Array(await file.arrayBuffer()); } catch (cause) { showError(cause); return; }
    if (disposed || !model || busy) return;
    run(() => {
      if (isReframedPetSaveBytes(copy)) copy = compileReframedPetToBinary(copy, { target: "petz5" });
      const mine = inspectPetHeader(model.bytes), theirs = inspectPetHeader(copy);
      if (theirs.name !== mine.name || theirs.characterId !== mine.characterId || theirs.extensionHex !== mine.extensionHex) {
        throw new Error(t("petEditor.putBack.notSame", { name: file.name }));
      }
      const result = model.doc.commit(model.revision, copy, t("petEditor.putBack.openLabel", { name: file.name }).slice(0, 200));
      refresh(selected?.key);
      $("status").textContent = t(result.changed ? "petEditor.putBack.opened" : "petEditor.doc.noBytes", { name: file.name });
    });
  });
  $("back").addEventListener("click", () => onBack());
  view.addEventListener("beforeunload", event => {
    if (model?.doc.state.dirty || draft()) { event.preventDefault(); event.returnValue = ""; }
  }, { signal: lifetime.signal });

  // Opens the copy. A file the inspection refuses leaves the window with its error and no document.
  run(() => {
    const initialBytes = isReframedPetSaveBytes(bytes) ? compileReframedPetToBinary(bytes, { target: "petz5" }) : bytes;
    model = { doc: new PetDocument("pet", initialBytes, { inspection: INSPECTION }), name, format: "pet" };
    $("frame-title").textContent = t("petEditor.frameTitle", { name: name.replace(/\.(?:pet\.json|pet)$/i, "") });
    refresh();
    $("status").textContent = [t("petEditor.doc.opened", { name }), outsideNeeds()].filter(Boolean).join(" ");
  });
  if (!model?.regions) {
    model = null; selected = null;
    drawTree(); drawHex();
  }
  return Object.freeze({
    root,
    opened: () => Boolean(model),
    edited: () => Boolean(model?.doc.state.dirty || draft()),
    focus: () => $("back").focus({ preventScroll: true }),
    dispose() {
      disposed = true;
      visual.dispose();
      lifetime.abort();
      root.remove();
    },
  });
}
