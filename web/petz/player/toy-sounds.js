import { cleanLocalWave } from "../../shared/browser-local-files-core.js";
import { decodeRecording } from "../browser-pet-sounds.js";

// The toy overrides in native-toy-module-event-sound.js use their own sound
// lists. Yarn delegates both events to the cloth group in SOUNDS_GLOBAL.
export function toySoundRows(payload) {
  const toy = name => payload.adoptionToys.modules.find(module => module.container === "Toyz/" + name + ".toy");
  const common = payload.sounds.common.modules.find(module => module.container === "Petz 5 Snd.dll");
  const milk = toy("Milk Bottle");
  const clips = (module, ...names) => names.map(name =>
    module.resources.find(row => row.type === "WAV" && row.name === name));
  const cloth = (action, count) => clips(common,
    ...Array.from({ length: count }, (_, i) => "FO_" + action + "CLOTH0" + (i + 1)));
  return [
    { pick: clips(common, "DROPPLAIN", "DROPPLAIN2"), hit: clips(toy("Rubber Star Ball"), "BALL") },
    { pick: cloth("PICK", 4), hit: cloth("DROP", 7) },
    { pick: clips(milk, "TY_MILKBOTTLE02", "TY_MILKBOTTLE03", "TY_MILKBOTTLE04"),
      hit: clips(milk, "TY_MILKBOTTLE01", "TY_MILKBOTTLE05", "TY_MILKBOTTLE06"),
      pop: clips(milk, "POPOUT") },
  ];
}

// Decode the short ADPCM recordings once in the generator. Only the sample
// bytes following cleanLocalWave's 44-byte PCM header go into the widget.
function sample({ encoded }) {
  const { bytes, info } = cleanLocalWave(encoded, decodeRecording);
  if (info.channels !== 1 || info.bits !== 16) throw new Error("Expected a mono 16-bit toy sound.");
  return { rate: info.rate, pcm: btoa(String.fromCharCode(...bytes.subarray(44))) };
}

export function toySounds(groups) {
  return Object.fromEntries(Object.entries(groups).map(([event, rows]) => [event, rows.map(sample)]));
}
