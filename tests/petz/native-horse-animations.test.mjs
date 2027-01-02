// Tests for generated Horsez (.horse) species animations, scripts, UAction map, gait thresholds, and sounds.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decodeRawFrameDirectory } from '../../web/petz/raw-frame-directory.js';
import { decodeRawBallFrame, readRawFrameGroupHeader } from '../../web/petz/raw-frame-data.js';
import { HORSE_UACTION_TABLE } from '../../web/petz/native-pet-action-mapping.js';
import { HORSE_GAIT_THRESHOLDS, horseGaitForDistance } from '../../web/petz/native-pet-locomotion-choice.js';
import { NATIVE_HORSE_YOUNG_PITCH } from '../../web/petz/native-pig-bunny-sounds.js';

const SPECIES_ROOT = new URL('../../resources/petz/species/horsez/', import.meta.url);
const SOUNDS_ROOT = new URL('../../resources/petz/sounds/horsez/', import.meta.url);
const HAS_SPECIES = fs.existsSync(new URL('animations/HORSE.bhd', SPECIES_ROOT));
const HAS_SOUNDS = fs.existsSync(new URL('HORSESND.txt', SOUNDS_ROOT));

test('HORSE.bhd and HORSE*.bdt decode cleanly as version-15 67-ball equine clips', { skip: !HAS_SPECIES && 'requires committed resources/petz/species/horsez/' }, () => {
  const bhd = new Uint8Array(fs.readFileSync(new URL('animations/HORSE.bhd', SPECIES_ROOT)));
  const dir = decodeRawFrameDirectory(bhd);
  assert.equal(dir.version, 15);
  assert.equal(dir.ballCount, 67);
  assert.equal(dir.groups.length, 27);
  assert.ok(dir.frameCount >= 200);

  for (let g = 0; g < dir.groups.length; g++) {
    const bdt = new Uint8Array(fs.readFileSync(new URL(`animations/HORSE${g}.bdt`, SPECIES_ROOT)));
    const header = readRawFrameGroupHeader(bdt);
    assert.equal(header.field0, bdt.length, `group ${g} declared size`);
    assert.equal(header.field4, 15, `group ${g} version`);
    assert.ok(header.field6.startsWith('PFM_[V4.015]'), `group ${g} signature`);
    for (const offset of dir.groups[g]) {
      const frame = decodeRawBallFrame(bdt, offset, 67);
      assert.equal(frame.points.length, 67);
      // Verify un-omitted tail dock (43..48) stays behind croup (3) in stand pose.
      if (g === 0) {
        assert.ok(frame.points[43][2] > frame.points[3][2]);
        assert.ok(frame.points[24][1] < frame.points[6][1]); // head higher than chest (-Y is up)
        assert.equal(frame.points[22][1], -6); // left front hoof on floor plane
      }
    }
  }
});

test('HORSEMASTER.lnz and HORSE.json satisfy species 3 and reframed-scp-v1 schema', { skip: !HAS_SPECIES && 'requires committed resources/petz/species/horsez/' }, () => {
  const master = fs.readFileSync(new URL('lnz/HORSEMASTER.lnz', SPECIES_ROOT), 'utf8');
  assert.match(master, /\[Species\]\n3/);
  assert.match(master, /\[Num Ballz\]\n67/);
  assert.match(master, /horsesnd\.txt/i);

  const scp = JSON.parse(fs.readFileSync(new URL('scripts/HORSE.json', SPECIES_ROOT), 'utf8'));
  assert.equal(scp.format, 'reframed-scp-v1');
  assert.equal(scp.wordBits, 32);
  assert.equal(scp.actions.length, 27);
  assert.equal(scp.scripts.length, 27);
  for (const script of scp.scripts) {
    assert.equal(script.tokens[0], 'op:0');
  }
});

test('Horse UAction table, gait thresholds, and foal pitch scaling are well-formed', () => {
  assert.equal(HORSE_UACTION_TABLE.length, 728);
  assert.equal(HORSE_UACTION_TABLE[0], -1);
  assert.equal(HORSE_UACTION_TABLE[19], 4); // gallop
  assert.equal(HORSE_UACTION_TABLE[12], 2); // trot
  assert.equal(HORSE_UACTION_TABLE[5], 1);  // walk
  assert.equal(HORSE_UACTION_TABLE[300], 10); // graze
  assert.equal(HORSE_UACTION_TABLE[312], 11); // drink
  assert.equal(HORSE_UACTION_TABLE[442], 16); // buck

  assert.equal(horseGaitForDistance(100), 'walk');
  assert.equal(horseGaitForDistance(HORSE_GAIT_THRESHOLDS.walkMax + 10), 'trot');
  assert.equal(horseGaitForDistance(HORSE_GAIT_THRESHOLDS.trotMax + 10), 'canter');
  assert.equal(horseGaitForDistance(HORSE_GAIT_THRESHOLDS.canterMax + 10, 50), 'gallop');
  assert.equal(horseGaitForDistance(HORSE_GAIT_THRESHOLDS.canterMax + 10, 10), 'canter');
  assert.equal(NATIVE_HORSE_YOUNG_PITCH, 1.28);
});

test('Horse sounds are 16-bit mono 22,050 Hz PCM WAV files with HORSESND.txt and CC0 LICENSE.md', { skip: !HAS_SOUNDS && 'requires committed resources/petz/sounds/horsez/' }, () => {
  const list = fs.readFileSync(new URL('HORSESND.txt', SOUNDS_ROOT), 'utf8').trim().split('\n');
  assert.ok(list.length >= 6);
  const license = fs.readFileSync(new URL('LICENSE.md', SOUNDS_ROOT), 'utf8');
  assert.match(license, /CC0 1\.0/);
  for (const name of list) {
    const wav = fs.readFileSync(new URL(name, SOUNDS_ROOT));
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
    assert.equal(wav.readUInt16LE(20), 1);     // PCM
    assert.equal(wav.readUInt16LE(22), 1);     // mono
    assert.equal(wav.readUInt32LE(24), 22050); // sample rate
    assert.equal(wav.readUInt16LE(34), 16);    // bits per sample
  }
});
