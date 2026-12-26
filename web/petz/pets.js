import { readPetHeader, readPetState, readPetAppearance, readPetBehavior, readPetAssociations } from "./pet-save.js";
import { lookupGoalAssociation, projectGoalAttitude, createDefaultGoalRegistry, resolveGoalAssociationToken,
  registerGoalIdentity, matchSpriteAttitude } from "./goal-selection.js";
import { NATIVE_GOAL_LABELS, NATIVE_BACK_YARD_GOAL } from "./native-goals.js";
import { lookupSpriteAffinity } from "./sprite-relationships.js";
import { clearPetPreview, setPreviewPet } from "./pet-preview.js";
import { suppressBrowserContextMenu } from "../shared/browser-game-page.js";
suppressBrowserContextMenu(window);

const input = document.getElementById("pet-file");
const clear = document.getElementById("clear");
const status = document.getElementById("status");
const error = document.getElementById("error");
const report = document.getElementById("pet-report");
const fields = document.getElementById("pet-fields");
const raw = document.getElementById("pet-hex");
const stateMode = document.getElementById("pet-state-mode");
const stateDetails = document.getElementById("pet-state-details");
const stateRaw = document.getElementById("pet-state-hex");
const appearanceMode = document.getElementById("pet-appearance-mode");
const appearanceDetails = document.getElementById("pet-appearance-details");
const adultLnz = document.getElementById("pet-adult-lnz");
const juvenileLnz = document.getElementById("pet-juvenile-lnz");
const behaviorMode = document.getElementById("pet-behavior-mode");
const behaviorDetails = document.getElementById("pet-behavior-details");
const behaviorValues = document.getElementById("pet-behavior-values");
const behaviorRaw = document.getElementById("pet-behavior-raw");
const associationMode = document.getElementById("pet-association-mode");
const associationDetails = document.getElementById("pet-association-details");
const associationRaw = document.getElementById("pet-association-raw");
const associationTarget = document.getElementById("association-target");
const associationCode = document.getElementById("association-goal-code");
const associationResult = document.getElementById("association-result");
const attitudeMode = document.getElementById("association-attitude-mode");
const registryMode = document.getElementById("association-registry-mode");
const registryIndex = document.getElementById("association-registry-index");
const backYardMode = document.getElementById("association-backyard-mode");
const preferenceForm = document.getElementById("sprite-preference-form");
const preferenceKind = document.getElementById("sprite-preference-kind");
const preferenceTarget = document.getElementById("sprite-preference-target");
const preferenceObject = document.getElementById("sprite-preference-object");
const preferenceAdjectives = document.getElementById("sprite-preference-adjectives");
const preferenceStamp = document.getElementById("sprite-preference-stamp");
const preferenceClock = document.getElementById("sprite-preference-clock");
const preferenceResult = document.getElementById("sprite-preference-result");
const preferenceTrace = document.getElementById("sprite-preference-trace");
const spriteRaw = document.getElementById("pet-sprite-descriptor-raw");
let registryGoalCodes = [];
let associationSnapshot = null;
let spriteSnapshot = null;
let generation = 0;

preferenceAdjectives.value = JSON.stringify(Array(37).fill(-1));
document.getElementById("association-goal-codes").replaceChildren(
  ...Object.entries(NATIVE_GOAL_LABELS).map(([code, name]) => new Option(name, code)));
function updateRegistrySnapshot(selectedIndex) {
  const defaults = createDefaultGoalRegistry();
  const registry = backYardMode.checked ? registerGoalIdentity(defaults, NATIVE_BACK_YARD_GOAL).registry : defaults;
  registryGoalCodes = registry.map(entry => entry.classId);
  registryIndex.replaceChildren(new Option("-1: No specific goal (20000)", "-1"),
    ...registryGoalCodes.map((code, index) => new Option(`${index}: ${NATIVE_GOAL_LABELS[code]} (${code})`, String(index))));
  registryIndex.value = selectedIndex;
}
updateRegistrySnapshot("-1");

function reset() {
  generation++;
  clearPetPreview();
  fields.replaceChildren();
  raw.textContent = "";
  stateRaw.textContent = "";
  stateDetails.hidden = true;
  adultLnz.textContent = "";
  juvenileLnz.textContent = "";
  appearanceDetails.hidden = true;
  behaviorDetails.hidden = true;
  behaviorValues.replaceChildren();
  behaviorRaw.textContent = "";
  associationSnapshot = null;
  spriteSnapshot = null;
  spriteRaw.textContent = "";
  preferenceTarget.replaceChildren();
  preferenceResult.textContent = "No sprite preference projection run.";
  preferenceTrace.textContent = "";
  associationDetails.hidden = true;
  associationRaw.textContent = "";
  associationTarget.replaceChildren();
  associationResult.textContent = "No association lookup run.";
  report.hidden = true;
  error.hidden = true;
  error.textContent = "";
  status.textContent = "No file selected.";
}

async function loadInspection() {
  reset();
  const file = input.files[0];
  if (!file) return;
  const current = generation;
  status.textContent = associationMode.checked ? "Reading local file for saved association inspection..."
    : behaviorMode.checked ? "Reading local file for saved behavior snapshot inspection..."
    : appearanceMode.checked ? "Reading local file for LNZ and payload checksum inspection..."
    : stateMode.checked ? "Reading local header and saved state prefix..." : "Reading local header...";
  try {
    const header = await (associationMode.checked ? readPetAssociations(file)
      : behaviorMode.checked ? readPetBehavior(file) : appearanceMode.checked ? readPetAppearance(file)
      : stateMode.checked ? readPetState(file) : readPetHeader(file));
    if (current !== generation) return;
    for (const [label, value] of [
      ["Selected file", file.name], ["Save name", header.name], ["Breed resource name", header.breedName],
      ["Species", header.species], ["Stored definition path", header.definitionPath],
      ["Native character ID", header.characterId], ["Format version", header.formatVersion],
      ["Header bytes inspected", header.headerBytes], ["File bytes", header.fileBytes],
      ["Total bytes inspected", header.inspectedBytes],
      ["Bytes not inspected", header.uninspectedBytes], ["Header checksum (matched)", header.headerChecksum],
      [header.payloadChecksumVerified ? "Payload checksum (matched; picture excluded)" : "Payload checksum (NOT verified)",
        header.payloadChecksum], ["Undecoded extension", header.extensionHex],
      ...(header.biorhythms ? [
        ["Stored LNZ variation seed", header.lnzVariationSeed],
        ["Deterministic native age band", header.ageBand],
        ...header.biorhythms.map(channel => [`Saved ${channel.name} (channel ${channel.index})`, channel.value]),
      ] : []),
      ...(header.appearance ? [
        ["Checksum-covered payload bytes", header.payloadBytes],
        ["Picture bytes (NOT verified)", header.pictureBytes],
        [header.behavior ? "Payload bytes after appearance (not fully decoded)" : "Undecoded payload bytes after appearance",
          header.undecodedPayloadBytes],
        ["Adult LNZ bytes", header.appearance.adult.byteLength],
        ["Juvenile LNZ bytes", header.appearance.juvenile.byteLength],
        ["Additional appearance records (not interpreted)", header.appearance.records],
      ] : []),
      ...(header.behavior ? [
        ["Saved behavior records", header.behavior.traits.length],
        ["Behavior record framing", "Unique native markers; intervening state not structurally decoded"],
        ["Opaque bytes before descriptor marker", header.behavior.opaqueBeforeBytes],
        [header.associations ? "Decoded association matrix bytes" : "Opaque descriptor tail bytes",
          header.behavior.opaqueDescriptorTailBytes],
      ] : []),
      ...(header.associations ? [
        ["Association sprite keys", header.associations.spriteKeys.length],
        ["Association goal keys", header.associations.goalKeys.length],
        ["Saved goal keys / executable class labels", header.associations.goalKeys.map(key =>
          `${key.id}: ${NATIVE_GOAL_LABELS[key.id] ?? "Unmapped native key"}`).join("; ")],
        ["Stored association values / timestamps", `${header.associations.values.length} / ${header.associations.timestamps.length}`],
        ["Raw affinity records", header.associations.affinities.length],
      ] : []),
    ]) {
      const term = document.createElement("dt"), description = document.createElement("dd");
      term.textContent = label;
      description.textContent = String(value);
      fields.append(term, description);
    }
    raw.textContent = header.rawHeaderHex.match(/.{1,64}/g).join("\n");
    if (header.biorhythms) {
      stateRaw.textContent = header.rawStateHex.match(/.{1,64}/g).join("\n");
      stateDetails.hidden = false;
    }
    if (header.appearance) {
      adultLnz.textContent = header.appearance.adult.text;
      juvenileLnz.textContent = header.appearance.juvenile.text;
      appearanceDetails.hidden = false;
    }
    if (header.behavior) {
      spriteSnapshot = header.behavior.spriteDescriptor;
      spriteRaw.textContent = JSON.stringify(spriteSnapshot, null, 2);
      for (const trait of header.behavior.traits) {
        const term = document.createElement("dt"), description = document.createElement("dd");
        term.textContent = `${trait.index}: ${trait.name}`;
        description.textContent = `Stored base ${trait.base}; modifier ${trait.modifier}; signed sum ${trait.storedValue}; period ${trait.period}.`;
        behaviorValues.append(term, description);
      }
      behaviorRaw.textContent = JSON.stringify(header.behavior.traits, null, 2);
      behaviorDetails.hidden = false;
    }
    if (header.associations) {
      associationSnapshot = header.associations;
      associationRaw.textContent = JSON.stringify(associationSnapshot, null, 2);
      associationTarget.replaceChildren(new Option("No target: average the goal's entries", "-1"),
        ...associationSnapshot.spriteKeys.map((key, index) => new Option(`${index}: code ${key.id}, GUID ${key.guidHex}`, String(index))));
      preferenceTarget.replaceChildren(new Option("Choose a saved identifier", ""),
        ...associationSnapshot.spriteKeys.map((key, index) => new Option(`${index}: code ${key.id}, GUID ${key.guidHex}`, String(index))));
      associationDetails.hidden = false;
    }
    report.hidden = false;
    setPreviewPet(header);
    status.textContent = header.associations
      ? "Checksums matched. Saved traits and association matrix read. No learning, live goal selection or gameplay changes; earlier state and family data remain unvalidated."
      : header.behavior
      ? "Checksums matched. 22 delimiter-framed saved behavior records read; no clock updates, personality regeneration or gameplay changes. Remaining state is not validated."
      : header.appearance
      ? "Header and delimiter-framed payload checksums matched. Individual LNZ read; picture and remaining payload structure are not validated. Nothing imported."
      : header.biorhythms
      ? "Header checksum matched. Stored LNZ seed and nine saved brain values read; payload checksum remains unverified. Nothing imported."
      : "Header checksum matched. The pet payload has not been inspected or imported.";
  } catch (cause) {
    if (current !== generation) return;
    reset();
    status.textContent = "Save inspection failed.";
    error.textContent = `Could not inspect this file: ${cause.message}`;
    error.hidden = false;
  }
}

input.addEventListener("change", loadInspection);
stateMode.addEventListener("change", loadInspection);
appearanceMode.addEventListener("change", loadInspection);
behaviorMode.addEventListener("change", loadInspection);
associationMode.addEventListener("change", loadInspection);
document.getElementById("association-form").addEventListener("input", event => {
  if (event.target === backYardMode) updateRegistrySnapshot(registryIndex.value);
  associationCode.disabled = registryMode.checked;
  registryIndex.disabled = !registryMode.checked;
  backYardMode.disabled = !registryMode.checked;
  associationResult.textContent = "No association lookup run.";
});
document.getElementById("association-form").addEventListener("submit", event => {
  event.preventDefault();
  error.hidden = true;
  try {
    if (!associationSnapshot) throw new Error("Inspect a saved association matrix before running a lookup.");
    const index = Number(associationTarget.value);
    if ((!registryMode.checked && (!associationCode.value || !associationCode.checkValidity())) || associationTarget.value === "" ||
        !Number.isInteger(index) || index < -1 || index >= associationSnapshot.spriteKeys.length) {
      throw new Error("Choose a saved target and a signed 16-bit goal key code.");
    }
    let goalCode = associationCode.valueAsNumber;
    if (registryMode.checked) {
      if (registryIndex.value === "") throw new Error("Choose an index in the selected native registry snapshot.");
      goalCode = resolveGoalAssociationToken(registryGoalCodes, { goalIndex: Number(registryIndex.value), target: null }).goalCode;
    }
    const target = index === -1 ? null : associationSnapshot.spriteKeys[index];
    const attitude = attitudeMode.checked
      ? projectGoalAttitude(associationSnapshot, goalCode, target) : null;
    const result = attitude ? attitude.association
      : lookupGoalAssociation(associationSnapshot, goalCode, target);
    associationResult.textContent = (registryMode.checked
      ? `${backYardMode.checked ? "Default + Back Yard" : "Default"} registry index ${registryIndex.value}. ` : "") +
      `Goal ${goalCode}: ${NATIVE_GOAL_LABELS[goalCode] ?? "Unmapped native key"}. ` +
      `Stored association ${result.value}; returned timestamp ${result.timestamp}; ` +
      `matched indices [${result.indices.join(", ")}]. ${index === -1 ? "Untargeted signed average." : "First shared targeted entry; timestamp remains zero."} ` +
      (attitude
        ? `Projected native personality attitude ${attitude.value}; similarity ${attitude.similarity}; signed sum ${attitude.signedSum}. ` +
          "The native getter's comparison descriptor is all don't-care. This is not a goal weight or live target resolution."
        : "This is not a final personality attitude or goal weight.");
  } catch (cause) {
    associationResult.textContent = "Association lookup failed.";
    error.textContent = cause.message;
    error.hidden = false;
  }
});

preferenceForm.addEventListener("input", () => {
  preferenceTarget.disabled = !["pet", "object"].includes(preferenceKind.value);
  preferenceObject.hidden = preferenceKind.value !== "object";
  preferenceResult.textContent = "No sprite preference projection run.";
  preferenceTrace.textContent = "";
});
preferenceForm.addEventListener("submit", event => {
  event.preventDefault();
  error.hidden = true;
  preferenceTrace.textContent = "";
  try {
    if (!associationSnapshot || !spriteSnapshot) throw new Error("Inspect saved association memory before projecting sprite preference.");
    const kind = preferenceKind.value;
    if (!["null", "empty", "pet", "object"].includes(kind)) throw new Error("Choose an explicit sprite target classification.");
    let target = kind === "null" ? null : { kind };
    let descriptor = null;
    if (kind === "pet" || kind === "object") {
      const index = Number(preferenceTarget.value);
      if (preferenceTarget.value === "" || !Number.isInteger(index) || index < 0 || index >= associationSnapshot.spriteKeys.length) {
        throw new Error("Choose a saved sprite identifier; its classification is not inferred from its GUID.");
      }
      const key = associationSnapshot.spriteKeys[index];
      target = { kind, id: key.id, guidHex: key.guidHex };
    }
    if (kind === "object") {
      const adjectives = JSON.parse(preferenceAdjectives.value);
      if (!Array.isArray(adjectives) || adjectives.length !== 37 ||
          !adjectives.every(value => Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff)) {
        throw new Error("Provide exactly 37 signed integer adjectives; -1 explicitly means don't-care.");
      }
      for (const field of [preferenceStamp, preferenceClock]) {
        if (field.value === "" || !field.checkValidity()) throw new Error("Provide explicit unsigned 32-bit stamp and millisecond clock assumptions.");
      }
      descriptor = spriteSnapshot.map(entry => ({ ...entry, stamp: preferenceStamp.valueAsNumber }));
      target.getAdjective = index => adjectives[index];
    }
    const result = matchSpriteAttitude(associationSnapshot, target, descriptor, 100, 100,
      () => preferenceClock.valueAsNumber);
    const affinity = kind === "pet" ? lookupSpriteAffinity(associationSnapshot.affinities, target.guidHex) : null;
    preferenceResult.textContent = `Baseline ${result.similarity}; ` +
      (result.association === null ? "association lookup skipped; " :
        `sprite-row association ${result.association.value}; maximum timestamp ${result.association.timestamp}; ` +
        `indices [${result.association.indices.join(", ")}]; `) +
      `clamped preference ${result.value}; tug comparison ${result.score}. ` +
      (kind === "object" ? `Assumed stamp ${preferenceStamp.value} ticks and constant clock ${preferenceClock.value} ms. ` : "") +
      (affinity === null ? "" : `Affinity type ${affinity.type}, modifier ${affinity.modifier}; ` +
        `${affinity.found ? affinity.temporary ? "temporary pair" : "base pair" : "missing GUID uses native defaults"}. `) +
      "This is not tug eligibility, a final filter weight or a selection probability. No changes saved.";
    preferenceTrace.textContent = JSON.stringify({ ...result, affinity }, null, 2);
  } catch (cause) {
    preferenceResult.textContent = "Sprite preference projection failed.";
    error.textContent = cause.message;
    error.hidden = false;
  }
});

clear.addEventListener("click", () => {
  input.value = "";
  reset();
});
