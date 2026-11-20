import { randomSample } from "./goal-selection.js";

// Stack::ResolveRand 0048d6c0..0048d725, 102 bytes including both RETs:
// SHA256 4e278ca8499de175025888ebd3739f2ad3ac993ed4ffe20f2499874a47073c16.
// Pins: 0048d6d9=8b5c82fc; 0048d6f2=7914; 0048d6fa=c1f802;
// 0048d6fe=f7fe; 0048d708=83fe01; 0048d70d=be01000000; 0048d722=03c3.
// The caller dispatches rand2: this body skips its word without reading it,
// reads two literal signed words (no nested decoding), then draws exactly once.
export function createNativeStackRand(nextRandom) {
  if (typeof nextRandom !== "function") {
    throw new Error("Native stack rand requires an explicit raw random sample provider.");
  }
  const signedWord = (value, name) => {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647) {
      throw new Error(`Native stack rand requires signed32 ${name}.`);
    }
    return value;
  };
  return function resolveStackRand(stack) {
    if (!stack || typeof stack !== "object" || Array.isArray(stack)) {
      throw new Error("Native stack rand requires a mutable stack record.");
    }
    const first = (signedWord(stack.field98, "stack.field98") + 1) | 0;
    stack.field98 = first;
    const words = stack.words;
    if (!Array.isArray(words)) throw new Error("Native stack rand requires stack.words.");
    const read = cursor => {
      if (cursor < 0 || cursor >= words.length) {
        throw new Error("Native stack rand reached a word outside stack.words bounds.");
      }
      return signedWord(words[cursor], `stack.words[${cursor}]`);
    };
    const low = read(first);
    const second = (first + 1) | 0;
    stack.field98 = second;
    const high = read(second);
    stack.field98 = (second + 1) | 0;
    const span = (high - low + 1) | 0;
    const sample = randomSample(nextRandom) >> 2;
    const divisor = span < 0 ? span : Math.max(1, span);
    return ((span < 0 ? high : low) + sample % divisor) | 0;
  };
}
