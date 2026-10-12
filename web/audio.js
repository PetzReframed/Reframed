export async function resumeSoundContext(context) {
  let timeout;
  try {
    await Promise.race([context.resume(), new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error("Browser audio did not start; run the action again")), 5000);
    })]);
  } finally {
    clearTimeout(timeout);
  }
  if (context.state !== "running") throw new Error("Browser audio is blocked; run the action again to enable it");
}

export async function resolveSound(breedId, id) {
  const response = await fetch(`/api/sounds/${encodeURIComponent(breedId)}?id=${id}`);
  const metadata = await response.json();
  if (!response.ok) throw new Error(metadata.error || `Sound request failed (${response.status})`);
  const audio = await fetch(metadata.url);
  if (!audio.ok) {
    const failure = await audio.json();
    throw new Error(failure.error || `Sound request failed (${audio.status})`);
  }
  return { metadata, data: await audio.arrayBuffer() };
}

export class SoundPreview {
  constructor(context) {
    this.context = context;
    this.buffers = new Map();
    this.events = [];
    this.next = 0;
    this.active = new Set();
  }

  async prepare(events, resolve) {
    this.stop();
    this.buffers.clear();
    this.events = [];
    this.next = 0;
    const ids = new Set(events.map(event => event.id));
    if (ids.size > 32) throw new Error("Audio preview exceeds the 32 distinct sound limit");
    for (const id of ids) {
      const { metadata, data } = await resolve(id);
      const decoder = new OfflineAudioContext(metadata.channels, 1, metadata.sampleRate);
      const buffer = await decoder.decodeAudioData(data);
      if (metadata.id !== id || buffer.length !== metadata.sampleCount ||
          buffer.sampleRate !== metadata.sampleRate || buffer.numberOfChannels !== metadata.channels) {
        throw new Error(`Decoded sound ${id} does not match its verified metadata`);
      }
      this.buffers.set(id, buffer);
    }
    this.events = events;
  }

  advance(frame) {
    while (this.next < this.events.length && this.events[this.next].frameIndex <= frame) {
      const event = this.events[this.next++];
      if (this.active.size >= 32) throw new Error("Audio preview exceeds 32 simultaneous sounds");
      const buffer = this.buffers.get(event.id);
      if (!buffer) throw new Error(`Sound ${event.id} was not prepared`);
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.connect(this.context.destination);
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
