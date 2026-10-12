import { readPetHeader, readPetState, readPetAppearance } from "./pet-save.js";
import { clearPetPreview, setPreviewPet } from "./pet-preview.js";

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
let generation = 0;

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
  status.textContent = appearanceMode.checked ? "Reading local file for LNZ and payload checksum inspection..."
    : stateMode.checked ? "Reading local header and saved state prefix..." : "Reading local header...";
  try {
    const header = await (appearanceMode.checked ? readPetAppearance(file)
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
        ["Deterministic native age band", header.ageBand],
        ...header.biorhythms.map(channel => [`Saved ${channel.name} (channel ${channel.index})`, channel.value]),
      ] : []),
      ...(header.appearance ? [
        ["Checksum-covered payload bytes", header.payloadBytes],
        ["Picture bytes (NOT verified)", header.pictureBytes],
        ["Undecoded payload bytes after appearance", header.undecodedPayloadBytes],
        ["Adult LNZ bytes", header.appearance.adult.byteLength],
        ["Juvenile LNZ bytes", header.appearance.juvenile.byteLength],
        ["Additional appearance records (not interpreted)", header.appearance.records],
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
    report.hidden = false;
    setPreviewPet(header);
    status.textContent = header.appearance
      ? "Header and delimiter-framed payload checksums matched. Individual LNZ read; picture and remaining payload structure are not validated. Nothing imported."
      : header.biorhythms
      ? "Header checksum matched. Nine saved brain values read; payload checksum remains unverified. Nothing imported."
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

clear.addEventListener("click", () => {
  input.value = "";
  reset();
});
