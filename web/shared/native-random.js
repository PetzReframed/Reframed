// The C library's rand() that Petz 5 and Babyz call (MSVCRT): the state advances as state * 214013 + 2531011 and a
// draw is its bits 16 through 30. Both programs build the fuzzy circle tables of their drawing ports from it
// (ball-surface.js NativeFuzzLookup).
export class NativeRandom {
  #state;

  constructor(seed) {
    this.reseed(seed);
  }

  get state() {
    return this.#state;
  }

  reseed(seed) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new Error("Native random seeding requires an explicit unsigned 32-bit state.");
    }
    this.#state = seed >>> 0;
  }

  next() {
    this.#state = (Math.imul(this.#state, 214013) + 2531011) >>> 0;
    return (this.#state >>> 16) & 32767;
  }
}

export function randomSample(nextRandom) {
  const sample = nextRandom();
  if (!Number.isInteger(sample) || sample < 0 || sample > 32767) {
    throw new Error("Native MSVCRT rand sample must be an integer from 0 through 32767.");
  }
  return sample;
}
