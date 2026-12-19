// How the baby's speech stage and a word's tone select its actions (babyz/voice-recognition.md).
// GetAGenericBabySound (0x43582f) uses PickFrom5. Both pickers discard the low two bits.
export function genericBabySound(random) {
  return [25, 25, 25, 24, 22][(random() >> 2) % 5];
}

// GetABabyVocalization with concept 0 (0x43488c–0x4348fd). Only speech stage 1 draws between a
// generic sound and GetABabyTalkAttempt (0x43589f). DumbDownVocalization still draws tiredness
// for a token without a word (0x434ba8), which leaves the action alone.
export function babySound(random, stage = 0) {
  const action = stage === 1 && (random() >> 2) % 100 >= 50
    ? [27, 28, 33, 29, 30, 31][(random() >> 2) % 6] : genericBabySound(random);
  random();
  return action;
}

// RequestBabyVocalization copies a token into a free slot and calls DumbDownVocalization
// (0x43530f–0x43535e). At stages 0 and 1 a word becomes a single action. At stage 1
// MapBabyTalkWordIndexToAttemptSound uses the first phoneme of the remembered word, the
// same 22 actions as babbling, or action 31 for an unknown phoneme (0x59b2ea–0x59b9b0).
// With no word the token keeps its earlier action. The final tiredness draw can only affect tone.
export function speechAction(stage, syllables, babble, random, fallback) {
  let action = fallback;
  if (syllables && (stage === 0 || stage === 1)) {
    action = stage === 1 && (random() >> 2) % 100 < 90
      ? (babble[syllables[0]] ?? 31) : genericBabySound(random);
  }
  random();
  return action;
}

// MapPhonemeToScript (0x4358be) uses the first column for a nonfinal syllable and the
// remaining columns for tones 0–4 on the last one. Tone 5 shares the babble table.
function phonemeAction(syllable, final, tone, tones, babble) {
  if (final && tone === 5) return babble[syllable] ?? 103;
  return tones[syllable]?.[final ? tone + 1 : 0] ?? 103;
}

// The layer takes one syllable at a time (HandleVocalization, 0x4341de–0x43425e). At stage 4
// a 70 percent draw replaces the word with one attempt or its first syllable in its original
// position, before tiredness can change the tone (0x434b26–0x434bf0). Only tones 1 and 4 change.
export function talkActions(stage, syllables, babble, random, fallback, tones, tone, tired) {
  if (stage < 2 || !tones || !syllables?.length) return [speechAction(stage, syllables, babble, random, fallback)];
  if (stage === 4 && (random() >> 2) % 100 < 70) {
    const action = (random() >> 2) % 100 < 50 ? (babble[syllables[0]] ?? 31)
      : phonemeAction(syllables[0], syllables.length === 1, tone, tones, babble);
    random();
    return [action];
  }
  if ((random() >> 2) % 100 < tired && (tone === 1 || tone === 4)) tone = 0;
  return syllables.map((syllable, i) => phonemeAction(syllable, i === syllables.length - 1, tone, tones, babble));
}
