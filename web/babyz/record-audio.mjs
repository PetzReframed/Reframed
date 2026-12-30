// General MIDI assigns eight consecutive programs to each instrument family.
const WAVES = ["triangle", "sine", "sine", "triangle", "triangle", "sawtooth", "triangle", "sawtooth",
               "square", "sine", "square", "triangle", "sine", "triangle", "sine", "triangle"];
const SUSTAINED = new Set([2, 5, 6, 7, 8, 9, 11]);

// Leave headroom for every note that can sound at once, including the sustain pedal.
function playNote(context, output, note, origin, now, voices) {
  const {key, velocity, channel, program} = note;
  const drum = channel === 9, low = key === 35 || key === 36;
  const start = origin + note.start, at = Math.max(start, now);
  const end = start + (drum ? Math.min(note.duration, low ? 0.18 : 0.09) : note.duration);
  if (end <= at) return;
  const tone = context.createOscillator(), envelope = context.createGain();
  const group = program >> 3;
  const sustained = SUSTAINED.has(group);
  if (drum) {
    // A falling bass pulse for the kick and short, brighter taps for the other drums.
    tone.type = low ? "sine" : "triangle";
    tone.frequency.setValueAtTime(low ? 140 : Math.max(10, key) * 22, at);
    tone.frequency.exponentialRampToValueAtTime(low ? 48 : Math.max(10, key) * 9, end);
  } else {
    tone.type = WAVES[group];
    tone.frequency.setValueAtTime(440 * 2 ** ((key - 69) / 12), at);
  }
  const length = end - at, peak = velocity / 127 / Math.max(4, voices);
  const attack = Math.min(length / 4, drum ? 0.002 : sustained ? 0.02 : 0.005);
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(peak, at + attack);
  if (drum || !sustained) envelope.gain.linearRampToValueAtTime(peak * 0.15, at + length * 0.6);
  else envelope.gain.linearRampToValueAtTime(peak * 0.75, end - Math.min(length / 3, 0.04));
  envelope.gain.linearRampToValueAtTime(0, end);
  tone.connect(envelope);
  envelope.connect(output);
  tone.start(at);
  tone.stop(end);
}

// The needle and the sound options share the same playback events as the stock recordings.
export function createRecordAudio({duration, notes, voices = 1}, clock = globalThis) {
  let active, muted = false, volume = 1, position = 0;
  const audio = Object.assign(new EventTarget(), {play, pause, paused: true, ended: false});
  // A play request clears paused immediately. The baby's music reaction waits for the audio clock.
  Object.defineProperty(audio, "playing", {get: () => active?.origin !== undefined});
  Object.defineProperty(audio, "muted", {
    get: () => muted,
    set(value) {
      muted = Boolean(value);
      if (active?.output) active.output.gain.value = muted ? 0 : volume;
    },
  });
  Object.defineProperty(audio, "volume", {
    get: () => volume,
    set(value) {
      const numeric = Number(value);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1) {
        throw new RangeError("Record volume must be between 0 and 1.");
      }
      volume = numeric;
      if (active?.output) active.output.gain.value = muted ? 0 : volume;
    },
  });

  function stop(type) {
    const run = active;
    active = null;
    audio.paused = true;
    audio.ended = type === "ended";
    if (type !== "pause") position = 0;
    if (run.timer !== undefined) clock.clearTimeout(run.timer);
    run.cancel?.();
    run.output?.disconnect();
    run.context?.close().catch(() => {});
    audio.dispatchEvent(new Event(type));
  }

  function pause() {
    if (!active) return;
    if (active.origin !== undefined) {
      position = active.context.currentTime - active.origin;
      if (position >= duration) position = 0;
    }
    stop("pause");
  }

  function schedule(run) {
    if (active !== run) return;
    if (run.context.state === "closed") throw new Error("The record's audio context was closed.");
    const now = run.context.currentTime, elapsed = now - run.origin;
    if (elapsed >= duration) return stop("ended");
    // Schedule only the next 200 ms. A delayed timer skips notes whose ends are already in the past.
    while (run.index < notes.length && notes[run.index].start < elapsed + 0.2) {
      playNote(run.context, run.output, notes[run.index++], run.origin, now, voices);
    }
    run.timer = clock.setTimeout(() => {
      try {
        schedule(run);
      } catch {
        stop("error");
      }
    }, 50);
  }

  async function start(run) {
    try {
      const context = run.context = new clock.AudioContext();
      run.output = context.createGain();
      run.output.gain.value = muted ? 0 : volume;
      run.output.connect(context.destination);
      // Some browsers leave resume pending until another gesture. Let the player retry or lift the disc.
      await Promise.race([context.resume(), new Promise((resolve, reject) => {
        run.cancel = resolve;
        run.timer = clock.setTimeout(() => reject(new DOMException("Audio did not start.", "TimeoutError")), 5000);
      })]);
      if (active !== run) throw new DOMException("Record playback was paused.", "AbortError");
      clock.clearTimeout(run.timer);
      run.cancel = null;
      run.origin = context.currentTime - position;
      schedule(run);
      if (active === run) audio.dispatchEvent(new Event("play"));
    } catch (error) {
      if (active === run) stop("error");
      throw error;
    }
  }

  function play() {
    if (active) return active.ready;
    audio.paused = audio.ended = false;
    const run = active = {index: 0};
    return run.ready = start(run);
  }
  return audio;
}
