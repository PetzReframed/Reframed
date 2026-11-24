import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeCorrectedSoundName} from '../../web/petz/native-sound-playback.js';

// Reframed correction (engine/bugs/original/sound-list-rows-name-sounds-that-cannot-be-found.md): XSoundPlay reads a
// forward slash in a sound's name as a backslash, and the Jack Russell's bark row with a time typed into its file name
// as the bark it means, so the raw memory loader asks for the recording's own name (DH_STRUGGLE01, PS_BARKHAPPY05).
test('a sound row with forward slashes names its file, and the bark with a typed time names its recording',()=>{
 assert.equal(nativeCorrectedSoundName('dh/sounds/dh_struggle01.wav'),'dh\\sounds\\dh_struggle01.wav');
 assert.equal(nativeCorrectedSoundName('\\Resource\\Dogz\\dh/sounds/dh_struggle07.wav'),'\\Resource\\Dogz\\dh\\sounds\\dh_struggle07.wav');
 assert.equal(nativeCorrectedSoundName('sharedsnd\\puppy\\ps_b5:53 PM 7/23/2002arkhappy05.WAV'),'sharedsnd\\puppy\\ps_barkhappy05.WAV');
});

test('every other name is kept as it is, the same string, and nothing past an explicit NUL changes',()=>{
 for(const name of ['sharedsnd\\high\\ch_snoreout05.WAV','sharedsnd\\high\\NONE.WAV','',' '])assert.equal(nativeCorrectedSoundName(name),name);
 assert.equal(nativeCorrectedSoundName('dh/sounds/dh_struggle03.wav\0old/bytes'),'dh\\sounds\\dh_struggle03.wav\0old/bytes');
 assert.equal(nativeCorrectedSoundName('sharedsnd\\all\\pbsuckl1.WAV\0left/over'),'sharedsnd\\all\\pbsuckl1.WAV\0left/over');
 for(const value of [null,undefined,7])assert.equal(nativeCorrectedSoundName(value),value);
});
