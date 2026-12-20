// Instruments for the fifteen Reframed records. The build makes the samples in memory.
// Nothing is read from the system MIDI device or an installed instrument collection.
import {BasicInstrument, BasicPreset, BasicSample, BasicSoundBank, GeneratorTypes as op, SampleTypes}
  from "spessasynth_core";

const rate = 22000; // A3 is exactly 100 samples per cycle.
const timecents = seconds => Math.round(1200 * Math.log2(seconds));

export function recordInstruments() {
  const bank = new BasicSoundBank();
  function preset(program, instrument, drums = false) {
    const preset = new BasicPreset(bank);
    preset.name = instrument.name;
    preset.program = program;
    preset.isGMGSDrum = drums;
    preset.createZone(instrument);
    bank.presets.push(preset);
  }
  function zone(instrument, key, samples, loopEnd = 0) {
    const sample = new BasicSample(instrument.name, rate, key, 0, SampleTypes.monoSample,
                                   loopEnd ? 100 : 0, loopEnd);
    sample.setAudioData(samples, rate);
    bank.samples.push(sample);
    return instrument.createZone(sample);
  }
  function melody(name, programs, harmonics, attack, decay, sustain, release) {
    const instrument = new BasicInstrument();
    instrument.name = name;
    bank.instruments.push(instrument);
    const samples = new Float32Array(1200);
    for (let i = 0; i < samples.length; i++) {
      const angle = (i % 100) * 2 * Math.PI / 100;
      harmonics.forEach((strength, h) => { samples[i] += strength * Math.sin(angle * (h + 1)); });
    }
    const voice = zone(instrument, 57, samples, 1100);
    voice.setGenerator(op.sampleModes, 1);
    voice.setGenerator(op.attackVolEnv, timecents(attack));
    voice.setGenerator(op.decayVolEnv, timecents(decay));
    voice.setGenerator(op.sustainVolEnv, sustain);
    voice.setGenerator(op.releaseVolEnv, timecents(release));
    for (const program of programs) preset(program, instrument);
  }
  // Programs used by the arrangements, with volume envelope times in seconds and sustain loss in centibels.
  melody("Keys", [0, 4, 6], [.64, .27, .13, .09, .05], .003, 2.8, 280, .35);
  melody("Bells", [8, 10, 11, 15], [.65, 0, .11, .02, .15], .002, 1.8, 400, .7);
  melody("Plucked", [24, 25, 45, 46, 105], [.6, .32, .16, .08], .003, 1.4, 300, .22);
  melody("Bass", [32, 42, 43, 58], [.76, .28, .14], .009, 2, 110, .15);
  melody("Strings", [40, 48], [.43, .23, .15, .1, .08, .05, .04], .07, 1.5, 40, .42);
  melody("Reeds", [22, 56, 68, 71], [.52, .04, .24, .06, .11], .025, 1.4, 55, .16);
  melody("Flute", [72, 73, 75, 78], [.7, .11, .03], .028, 1.2, 45, .22);

  const kit = new BasicInstrument();
  kit.name = "Percussion";
  bank.instruments.push(kit);
  for (const key of [36, 37, 38, 39, 42, 58, 70, 76]) {
    const samples = new Float32Array(rate / 2);
    const pitch = key === 36 ? 58 : key === 38 ? 180 : key === 76 ? 850 : 430;
    const noise = [39, 42, 70].includes(key) ? .94 : key === 38 ? .6 : .08;
    let seed = key;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const strike = Math.sin(2 * Math.PI * pitch * t - 2 * Math.exp(-100 * t));
      samples[i] = ((1 - noise) * strike + noise * (seed / 2147483648 - 1)) * Math.exp(-(key === 36 ? 22 : 44) * t);
    }
    const hit = zone(kit, key, samples);
    hit.keyRange = {min: key, max: key};
    hit.setGenerator(op.releaseVolEnv, timecents(.25));
  }
  preset(0, kit, true);
  return bank;
}
