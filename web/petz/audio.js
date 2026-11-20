async function waitForSoundOperation(pending, signal) {
  if (!signal) return pending;
  let abort;
  try {
    const cancelled = new Promise((_, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
      if (signal.aborted) abort();
    });
    return await Promise.race([pending, cancelled]);
  } finally {
    signal.removeEventListener("abort", abort);
  }
}

export async function resumeSoundContext(context, signal) {
  signal?.throwIfAborted();
  let timeout;
  try {
    await waitForSoundOperation(Promise.race([context.resume(), new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error("Browser audio did not start; run the action again")), 5000);
    })]), signal);
  } finally {
    clearTimeout(timeout);
  }
  signal?.throwIfAborted();
  if (context.state !== "running") throw new Error("Browser audio is blocked; run the action again to enable it");
}

export async function resolveSound(breedId, id, signal) {
  signal?.throwIfAborted();
  const response = await fetch(`/api/sounds/${encodeURIComponent(breedId)}?id=${id}`, signal ? { signal } : undefined);
  const metadata = await response.json();
  if (!response.ok) throw new Error(metadata.error || `Sound request failed (${response.status})`);
  const audio = await fetch(metadata.url, signal ? { signal } : undefined);
  if (!audio.ok) {
    const failure = await audio.json();
    throw new Error(failure.error || `Sound request failed (${audio.status})`);
  }
  return { metadata, data: await audio.arrayBuffer() };
}

export const SOUND_CHANNELS = Object.freeze(["music", "ambience", "petVoices", "effects"]);
const channelMixers = new WeakMap();

export class SoundChannelMixer {
  constructor(context) {
    this.context = context;
    this.channels = new Map(SOUND_CHANNELS.map(channel => {
      const input = context.createGain();
      input.gain.value = 1;
      input.connect(context.destination);
      return [channel, { input, volume: 1, muted: false }];
    }));
  }

  channel(name) {
    const channel = this.channels.get(name);
    if (!channel) throw new Error(`Unknown sound channel: ${name}`);
    return channel;
  }

  input(name) {
    return this.channel(name).input;
  }

  getChannel(name) {
    const { volume, muted } = this.channel(name);
    return { volume, muted };
  }

  setChannel(name, settings) {
    const channel = this.channel(name);
    if (!settings || typeof settings !== "object" || Array.isArray(settings) ||
        Object.keys(settings).some(key => !["volume", "muted"].includes(key))) {
      throw new Error("Sound channel settings require volume and/or muted.");
    }
    const volume = settings.volume === undefined ? channel.volume : settings.volume;
    const muted = settings.muted === undefined ? channel.muted : settings.muted;
    if (!Number.isFinite(volume) || volume < 0 || volume > 1 || typeof muted !== "boolean") {
      throw new Error("Sound channel volume must be in 0..1 and muted must be a boolean.");
    }
    const gain = channel.input.gain, now = this.context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(muted ? 0 : volume, now + 0.015);
    channel.volume = volume;
    channel.muted = muted;
  }
}

export function getSoundChannelMixer(context) {
  if (!channelMixers.has(context)) channelMixers.set(context, new SoundChannelMixer(context));
  return channelMixers.get(context);
}

export class SoundPreview {
  constructor(context, channel = "effects") {
    this.context = context;
    this.mixer = getSoundChannelMixer(context);
    this.mixer.input(channel);
    this.channel = channel;
    this.buffers = new Map();
    this.events = [];
    this.next = 0;
    this.active = new Set();
  }

  async prepare(events, resolve, signal) {
    signal?.throwIfAborted();
    this.stop();
    this.buffers.clear();
    this.events = [];
    this.next = 0;
    const prepared = events.map(event => ({ ...event,
      channel: event.channel === undefined ? this.channel : event.channel }));
    for (const event of prepared) this.mixer.input(event.channel);
    const ids = new Set(prepared.map(event => event.id));
    if (ids.size > 32) throw new Error("Audio preview exceeds the 32 distinct sound limit");
    for (const id of ids) {
      signal?.throwIfAborted();
      const { metadata, data } = await resolve(id);
      signal?.throwIfAborted();
      const decoder = new OfflineAudioContext(metadata.channels, 1, metadata.sampleRate);
      const buffer = await waitForSoundOperation(decoder.decodeAudioData(data), signal);
      signal?.throwIfAborted();
      if (metadata.id !== id || buffer.length !== metadata.sampleCount ||
          buffer.sampleRate !== metadata.sampleRate || buffer.numberOfChannels !== metadata.channels) {
        throw new Error(`Decoded sound ${id} does not match its verified metadata`);
      }
      this.buffers.set(id, buffer);
    }
    this.events = prepared;
  }

  advance(frame) {
    while (this.next < this.events.length && this.events[this.next].frameIndex <= frame) {
      const event = this.events[this.next++];
      if (this.active.size >= 32) throw new Error("Audio preview exceeds 32 simultaneous sounds");
      const buffer = this.buffers.get(event.id);
      if (!buffer) throw new Error(`Sound ${event.id} was not prepared`);
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.connect(this.mixer.input(event.channel));
      source.onended = () => { source.disconnect(); this.active.delete(source); };
      try {
        source.start();
      } catch (cause) {
        source.onended = null;
        source.disconnect();
        throw cause;
      }
      this.active.add(source);
    }
  }

  stop() {
    for (const source of this.active) {
      source.onended = null;
      source.stop();
      source.disconnect();
    }
    this.active.clear();
    this.next = this.events.length;
  }
}
