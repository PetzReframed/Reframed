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
      source.start();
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
