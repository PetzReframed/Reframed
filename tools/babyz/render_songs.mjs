// Renders the Babyz songs for the Family Room's Record Player (docs/babyz/songs.md#rendering-the-songs).
// The original plays each MIDI file of Resource\Songz through DirectMusic with the instruments Windows supplies,
// which a browser does not have and the project may not ship. Each song is therefore rendered once, when the room's
// page is prepared. spessasynth_core uses generated instruments or a private GeneralUser GS set. The project's own
// encoder stores the result as 16-bit stereo FLAC at 22,050 Hz, one <song>.flac file for each <song>.mid.
//
//   node tools/babyz/render_songs.mjs OUTPUT [--builtin | --soundfont FILE] [--game-dir DIR]
//
// The instrument set is never committed or shipped. BABYZ_SOUNDFONT or --soundfont names GeneralUser-GS.sf2, which
// must have the SHA-256 below. Only an explicit --game-dir selects a private collection of songs.
import {createHash} from "node:crypto";
import {mkdirSync, readdirSync, readFileSync, writeFileSync} from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {parseArgs} from "node:util";
import {encodeBrowserFlac} from "../../web/shared/browser-sound-flac.js";

export const SONG_RATE = 22050;
// Seconds rendered after the song's last event, for the last notes' release and the reverb.
export const SONG_TAIL = 2;
export const SOUNDFONT_SHA256 = "9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe";
export const MISSING_SOUNDFONT =
  "Set BABYZ_SOUNDFONT or pass --soundfont to name the GeneralUser GS v2.0.3 instrument set (GeneralUser-GS.sf2).";
const ARRANGEMENTS = fileURLToPath(new URL("../../resources/babyz/songs/", import.meta.url));
// spessasynth_core renders at most 128 samples a call.
const QUANTUM = 128;

const arrayBuffer = bytes => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

// The songs the original lists, every *.mid file of the folder (FUN_00674b7f, VA 0x674b7f), in name order without
// regard to case.
export function songFiles(folder) {
  const key = name => name.toUpperCase();
  return readdirSync(folder).filter(name => /\.mid$/i.test(name))
    .sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

// Float samples as 16-bit ones, rounded and clipped.
export function pcm16(samples) {
  return Int32Array.from(samples, x => Math.max(-32768, Math.min(32767, Math.round(x * 32767))));
}

// The instrument set of the file, after its SHA-256 is checked.
export async function loadInstruments(file) {
  const bytes = readFileSync(file);
  if (createHash("sha256").update(bytes).digest("hex") !== SOUNDFONT_SHA256)
    throw new Error(`${file} is not GeneralUser GS v2.0.3's GeneralUser-GS.sf2: its SHA-256 differs.`);
  const {SoundBankLoader} = await import("spessasynth_core");
  return SoundBankLoader.fromArrayBuffer(arrayBuffer(bytes));
}

// The two channels of a MIDI file as 16-bit samples. The render starts at the file's start, as the original's
// playback does, so any silence before the first note stays, and ends SONG_TAIL seconds after its last event.
export async function renderSong(instruments, bytes, name) {
  const {BasicMIDI, SpessaSynthProcessor, SpessaSynthSequencer} = await import("spessasynth_core");
  const synth = new SpessaSynthProcessor(SONG_RATE, {eventsEnabled: false});
  synth.soundBankManager.addSoundBank(instruments, "main");
  await synth.ready;
  const midi = BasicMIDI.fromArrayBuffer(arrayBuffer(bytes), name);
  const sequencer = new SpessaSynthSequencer(synth);
  sequencer.skipToFirstNoteOn = false;
  sequencer.autoNextSong = false;
  sequencer.loadNewSongList([midi]);
  sequencer.play();
  const length = Math.ceil((midi.duration + SONG_TAIL) * SONG_RATE);
  const left = new Float32Array(length), right = new Float32Array(length);
  for (let at = 0; at < length; at += QUANTUM) {
    sequencer.processTick();
    synth.process(left, right, at, Math.min(QUANTUM, length - at));
  }
  return [pcm16(left), pcm16(right)];
}

export const songFlac = channels => encodeBrowserFlac(channels, {bits: 16, rate: SONG_RATE});

async function main(args, env) {
  const {values, positionals} = parseArgs({
    args, allowPositionals: true,
    options: {builtin: {type: "boolean"}, soundfont: {type: "string"}, "game-dir": {type: "string"}},
  });
  if (positionals.length !== 1) throw new Error("Name one output folder for the rendered songs.");
  const soundfont = values.soundfont ?? env.BABYZ_SOUNDFONT;
  if (values.builtin && values.soundfont) throw new Error("Choose either --builtin or --soundfont.");
  if (!values.builtin && !soundfont) throw new Error(MISSING_SOUNDFONT);
  const songs = values["game-dir"] ? path.join(values["game-dir"], "Resource", "Songz") : ARRANGEMENTS;
  const output = positionals[0];
  const files = songFiles(songs);
  if (!files.length) throw new Error(`${songs} holds no MIDI file.`);
  const instruments = values.builtin ? (await import("./record_instruments.mjs")).recordInstruments()
                                     : await loadInstruments(soundfont);
  mkdirSync(output, {recursive: true});
  for (const file of files) {
    const channels = await renderSong(instruments, readFileSync(path.join(songs, file)), file);
    if (!channels.every(samples => samples.some(x => x !== 0))) throw new Error(`${file} rendered a silent channel.`);
    writeFileSync(path.join(output, `${file.slice(0, -4)}.flac`), songFlac(channels));
    console.log(`${file}: ${(channels[0].length / SONG_RATE).toFixed(1)} s`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2), process.env).catch(error => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
