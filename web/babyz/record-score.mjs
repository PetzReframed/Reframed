// Standard MIDI files for the Family Room's records. Read notes and timing only.
// Never pass system messages in a song to a MIDI device.
export const MAX_RECORD_BYTES = 128 * 1024;
const MAX_TRACKS = 32, MAX_EVENTS = 32768, MAX_NOTES = 8192, MAX_VOICES = 64, MAX_RATE = 128;
const META_LENGTHS = {0: 2, 0x20: 1, 0x21: 1, 0x2f: 0, 0x51: 3, 0x54: 5, 0x58: 4, 0x59: 2};

function readEvents(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new Error("Choose a MIDI file (.mid).");
  if (bytes.length > MAX_RECORD_BYTES) throw new Error("Choose a MIDI file up to 128 KB.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 0, end = bytes.length, count = 0, last = 0;
  function take(length) {
    if (length > end - at) throw new Error("A MIDI track or event is incomplete.");
    at += length;
    return at - length;
  }
  const byte = () => bytes[take(1)];
  const word = () => view.getUint16(take(2));
  const long = () => view.getUint32(take(4));
  function data() {
    const value = byte();
    if (value >= 128) throw new Error("A MIDI message contains an unexpected status byte.");
    return value;
  }
  function variable() {
    let value = 0;
    for (let i = 0; i < 4; i++) {
      const part = byte();
      value = value * 128 + (part & 127);
      if (part < 128) return value;
    }
    throw new Error("A MIDI time or length takes more than four bytes.");
  }
  if (long() !== 0x4d546864) throw new Error("This file has no MIDI header.");
  const header = long();
  if (header < 6) throw new Error("The MIDI header is incomplete.");
  const format = word(), tracks = word(), division = word();
  take(header - 6);
  if (format > 1) throw new Error("Choose a format 0 or 1 MIDI file.");
  if (!tracks || tracks > MAX_TRACKS || (!format && tracks !== 1)) {
    throw new Error("Use one track for format 0 or up to 32 for format 1.");
  }
  if (!division || division >= 0x8000) throw new Error("Use MIDI timing in ticks per quarter note (PPQ).");
  const events = [];
  function track() {
    let tick = 0, running = 0, split = false;
    while (at < end) {
      if (++count > MAX_EVENTS) throw new Error("This song has more than 32,768 MIDI events.");
      tick += variable();
      if (bytes[at] < 128 && !running) throw new Error("A MIDI message has no running status.");
      const status = bytes[at] < 128 ? running : byte();
      running = status < 0xf0 ? status : 0;
      if (running) {
        if (split) throw new Error("A MIDI system message is incomplete.");
        const kind = status & 0xf0, key = data();
        const value = kind === 0xc0 || kind === 0xd0 ? 0 : data();
        if ([0x80, 0x90, 0xb0, 0xc0].includes(kind)) events.push({tick, status, key, value});
      } else if (status === 0xff) {
        const type = data(), length = variable(), start = take(length);
        if (META_LENGTHS[type] !== undefined && META_LENGTHS[type] !== length) {
          throw new Error("A MIDI meta event has the wrong length.");
        }
        if (type === 0x2f) {
          if (split || at !== end) throw new Error("A MIDI track has an invalid ending.");
          last = Math.max(last, tick);
          return;
        }
        if (type === 0x51) {
          const value = view.getUint16(start) * 256 + bytes[start + 2];
          if (!value) throw new Error("The MIDI tempo cannot be zero.");
          events.push({tick, status, value});
        }
      } else if (status === 0xf0 || status === 0xf7) {
        // F7 alone escapes arbitrary bytes. In a split SysEx it continues the packet.
        const length = variable(), start = take(length);
        if (status === 0xf7 && !split) continue;
        if (split && status === 0xf0) throw new Error("A MIDI system message is incomplete.");
        split = !length || bytes[at - 1] !== 0xf7;
        for (let i = start; i < at - (split ? 0 : 1); i++) {
          if (bytes[i] >= 128) throw new Error("A MIDI system message contains an invalid byte.");
        }
      } else throw new Error("This MIDI file contains an unsupported status byte.");
    }
    throw new Error("A MIDI track is missing its ending.");
  }
  for (let i = 0; i < tracks; i++) {
    if (long() !== 0x4d54726b) throw new Error("A MIDI track header is missing.");
    const length = long();
    if (length > end - at) throw new Error("A MIDI track is incomplete.");
    end = at + length;
    track();
    end = bytes.length;
  }
  if (at !== end) throw new Error("There is extra data after the MIDI tracks.");
  // Stable ordering preserves same-tick program changes and note releases.
  return {events: events.sort((a, b) => a.tick - b.tick), division, last};
}

export function readRecordScore(bytes) {
  const {events, division, last} = readEvents(bytes);
  const programs = new Uint8Array(16), pedal = new Uint8Array(16);
  const notes = [], voices = new Map(); // true while the key is down, false while the pedal holds it
  // Count microseconds times PPQ until the final conversion to avoid rounding at tempo changes.
  const second = 1000000 * division;
  let time = 0, previous = 0, tempo = 500000, peak = 0;
  function advance(tick) {
    time += (tick - previous) * tempo;
    if (time > 300 * second) throw new Error("Choose a MIDI song up to five minutes long.");
    previous = tick;
  }
  function release(note, immediate = false) {
    if (!immediate && pedal[note.channel]) voices.set(note, false);
    else {
      note.duration = time - note.start;
      voices.delete(note);
    }
  }
  for (const {tick, status, key, value} of events) {
    advance(tick);
    const channel = status & 15, kind = status & 0xf0;
    if (status === 0xff) tempo = value;
    else if (kind === 0xc0) programs[channel] = key;
    else if (kind === 0x90 && value) {
      if (notes.length >= MAX_NOTES) throw new Error("This MIDI song has more than 8,192 notes.");
      if (voices.size >= MAX_VOICES) throw new Error(`This MIDI song plays more than ${MAX_VOICES} notes at once.`);
      if (notes.length >= MAX_RATE && time - notes[notes.length - MAX_RATE].start < second) {
        throw new Error("This MIDI song starts more than 128 notes in one second.");
      }
      const note = {start: time, duration: 0, channel, key, velocity: value, program: programs[channel]};
      notes.push(note);
      voices.set(note, true);
      peak = Math.max(peak, voices.size);
    } else if (kind === 0x80 || kind === 0x90) {
      for (const [note, down] of voices) {
        if (down && note.channel === channel && note.key === key) {
          release(note);
          break;
        }
      }
    } else if (kind === 0xb0) {
      // Hold pedal, reset controllers, all sound off and all notes off (including mode changes).
      if (key === 64 || key === 121) pedal[channel] = Number(key === 64 && value >= 64);
      else if (key !== 120 && key < 123) continue;
      for (const [note, down] of voices) {
        if (note.channel !== channel) continue;
        if (!down || key === 120 || key >= 123) release(note, key === 120);
      }
    }
  }
  advance(last);
  for (const note of voices.keys()) release(note, true);
  for (const note of notes) {
    note.start /= second;
    note.duration /= second;
  }
  const playable = notes.filter(note => note.duration > 0);
  if (!playable.length) throw new Error("This MIDI song has no playable notes.");
  return {duration: time / second, voices: peak, notes: playable};
}
