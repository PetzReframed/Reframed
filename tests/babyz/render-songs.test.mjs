import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";
import {decodeBrowserFlac} from "../../web/shared/browser-sound-flac.js";
import {MISSING_SOUNDFONT, SONG_RATE, SONG_TAIL, loadInstruments, pcm16, renderSong, songFiles, songFlac}
  from "../../tools/babyz/render_songs.mjs";

import {recordInstruments} from "../../tools/babyz/record_instruments.mjs";

const TOOL = fileURLToPath(new URL("../../tools/babyz/render_songs.mjs", import.meta.url));

async function inFolder(check) {
  const folder = mkdtempSync(path.join(tmpdir(), "babyz-songs-"));
  try {
    return await check(folder);
  } finally {
    rmSync(folder, {recursive: true, force: true});
  }
}

// One quarter note, middle C on the piano, at the default 120 beats a minute: half a second.
function quarterNote() {
  const track = [0x00, 0xc0, 0x00, 0x00, 0x90, 0x3c, 0x64, 0x83, 0x60, 0x80, 0x3c, 0x40, 0x00, 0xff, 0x2f, 0x00];
  return Uint8Array.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0,
                          0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, track.length, ...track]);
}

test("samples become 16-bit ones, rounded and clipped", () => {
  assert.deepEqual(Array.from(pcm16([0, 0.25, 0.5, -0.5, 1, -1, 2, -2])),
                   [0, 8192, 16384, -16383, 32767, -32767, 32767, -32768]);
});

test("the songs are the folder's MIDI files in name order without regard to case", async () => {
  await inFolder(folder => {
    for (const name of ["b.MID", "A.mid", "c.txt", "a2.mid", "Readme"]) writeFileSync(path.join(folder, name), "");
    assert.deepEqual(songFiles(folder), ["A.mid", "a2.mid", "b.MID"]);
  });
});

test("the tool stops with one sentence that names the variable when the instrument set is not named", async () => {
  const env = {...process.env};
  delete env.BABYZ_SOUNDFONT;
  await inFolder(folder => {
    const run = spawnSync(process.execPath, [TOOL, path.join(folder, "songs")],
                          {env, encoding: "utf8", timeout: 60000});
    assert.deepEqual([run.status, run.stderr], [1, `${MISSING_SOUNDFONT}\n`]);
  });
});

test("an instrument set other than the pinned GeneralUser GS file is refused", async () => {
  await inFolder(async folder => {
    const file = path.join(folder, "GeneralUser-GS.sf2");
    writeFileSync(file, "RIFF");
    await assert.rejects(loadInstruments(file),
                         {message: `${file} is not GeneralUser GS v2.0.3's GeneralUser-GS.sf2: its SHA-256 differs.`});
  });
});

test("the house renders its own scores even when a private soundfont is configured", async () => {
  await inFolder(folder => {
    const songs = path.join(folder, "Resource", "Songz"), out = path.join(folder, "records");
    mkdirSync(songs, {recursive: true});
    writeFileSync(path.join(songs, "Score.mid"), quarterNote());
    const env = {...process.env, BABYZ_SOUNDFONT: path.join(folder, "unavailable.sf2")};
    const run = spawnSync(process.execPath, [TOOL, out, "--builtin", "--game-dir", folder],
                          {env, encoding: "utf8", timeout: 30000});
    assert.equal(run.status, 0, run.stderr);
    const {data} = decodeBrowserFlac(readFileSync(path.join(out, "Score.flac")));
    assert.ok(data.every(channel => channel.some(sample => sample !== 0)));
  });
});

test("a song renders as 16-bit stereo FLAC at 22,050 Hz until two seconds after its last event", async () => {
  const {BasicMIDI} = await import("spessasynth_core");
  const bytes = quarterNote();
  const {duration} = BasicMIDI.fromArrayBuffer(bytes.buffer);
  assert.ok(Math.abs(duration - 0.5) < 0.01, String(duration));
  const channels = await renderSong(recordInstruments(), bytes, "quarter-note.mid");
  const length = Math.ceil((duration + SONG_TAIL) * SONG_RATE);
  assert.deepEqual(channels.map(channel => channel.length), [length, length]);
  assert.ok(channels.every(channel => channel.some(sample => sample !== 0)));
  const {rate, bits, data} = decodeBrowserFlac(songFlac(channels));
  assert.deepEqual([rate, bits], [SONG_RATE, 16]);
  assert.deepEqual(data, channels);
});
