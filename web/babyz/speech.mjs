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
export function talkToken(stage, syllables, babble, random, fallback, tones, tone, tired) {
  if (stage < 2 || !tones || !syllables?.length) {
    return {actions: [speechAction(stage, syllables, babble, random, fallback)]};
  }
  if (stage === 4 && (random() >> 2) % 100 < 70) {
    const action = (random() >> 2) % 100 < 50 ? (babble[syllables[0]] ?? 31)
      : phonemeAction(syllables[0], syllables.length === 1, tone, tones, babble);
    random();
    return {actions: [action]};
  }
  if ((random() >> 2) % 100 < tired && (tone === 1 || tone === 4)) tone = 0;
  return spokenWord(syllables, tone, tones, babble);
}

// Even a one-syllable word keeps its word ID. A first attempt at a longer word loses it.
function spokenWord(syllables, tone, tones, babble) {
  const actions = syllables.map((syllable, i) => phonemeAction(syllable, i === syllables.length - 1, tone, tones, babble));
  return {actions, word: true};
}

export function initialWordStrength(concept, first) {
  const familiar = (concept > 30 && concept < 88) || concept === 93 || concept === 94;
  return familiar ? (first ? 50 : 20) : 0;
}

// InitBabyTalkWordMemory (0x44d9c6) fills only an empty list. A nonempty save may
// have no match for some of this dictionary's talk words (see storage-page.mjs).
export function speechMemory(dictionary, stored, learnObjectWord) {
  const recalled = stored?.wordStrengths !== undefined;
  const known = JSON.parse(stored?.wordStrengths ?? stored?.wordStrengthChanges ?? "[]");
  const strengths = new Map(known.map(([id, , strength]) => [id, strength]));
  const heard = new Map(), concepts = new Map();
  for (const {concept, entries} of dictionary.concepts) {
    const alternatives = [];
    for (const entry of entries) {
      for (const [id, phonemes] of entry.talk) {
        if (!recalled && !strengths.has(id)) {
          const first = entry === entries[0] && id === entry.talk[0][0];
          strengths.set(id, initialWordStrength(concept, first));
        }
        if (strengths.has(id)) alternatives.push({id, phonemes, strength: strengths.get(id)});
      }
      // GetBabyTalkWordForVoiceRecWord picks the first in a tie between dictionary
      // tokens (0x44eccf), independently of the baby's personal strengths.
      const id = entry.talk[0]?.[0];
      // The microphone and the selector both send the place in the flat list, even
      // after an entry was dropped. Talk IDs remain the dictionary's original numbers.
      const phrase = {concept, id, alternatives, entry, entries};
      for (let i = 0; i < entry.words.length; i++) heard.set(heard.size, phrase);
    }
    // A talk-only concept (grandma) has no recognized word. Both lookups use the
    // same alternatives so practice changes what the baby says next.
    concepts.set(concept, {entries, alternatives});
  }
  // A lesson can already point at this list. Keep that reference and the dictionary's tie order.
  function objectWord(concept) {
    const added = learnObjectWord(concept);
    if (!added) return;
    const {alternatives, entries} = concepts.get(concept);
    const words = new Map(alternatives.map(word => [word.id, word]));
    for (const [id, phonemes, strength] of added) words.set(id, {id, phonemes, strength});
    alternatives.length = 0;
    for (const entry of entries) {
      for (const [id] of entry.talk) if (words.has(id)) alternatives.push(words.get(id));
    }
    return true;
  }
  return {heard, concepts, objectWord: learnObjectWord && objectWord};
}

// TrainBabyTalkWordForConcept (0x44df3f) changes every pronunciation of this concept.
// Copy results so another phrase cannot change a pending save.
export function practiceWord(phrase, stage, positive = true) {
  const changes = [];
  if (stage < 1) return changes;
  for (const word of phrase.alternatives) {
    const change = (word.id === phrase.id ? 20 : -5) * (positive ? 1 : -1);
    const next = Math.min(stage === 1 ? 50 : 100, Math.max(0, word.strength + change));
    if (next !== word.strength) {
      word.strength = next;
      changes.push({...word});
    }
  }
  return changes;
}

// AdjustVocalization (0x434bf6) uses the strength before training. A weak word can
// become just its first phoneme, treated as final even in a longer word.
export function adjustVocalization({phonemes, strength}, tones, random, initialTone = 0) {
  if (!strength) return {action: 117};
  if (strength < 50) {
    if (strength >= 30 && (random() >> 2) % 100 >= 50) return {syllables: phonemes, tone: 1};
    const tone = (random() >> 2) % 100 < 50 ? 1 : 0;
    return {action: phonemeAction(phonemes[0], true, tone, tones)};
  }
  return {syllables: phonemes, tone: strength >= 75 && (random() >> 2) % 100 < 50 ? 4 : initialTone};
}

// GetBabyTalkWordForConcept requires every pronunciation in personal memory (0x44e7f7).
// It keeps the first strongest unless asked to vary a choice of two or more (0x44e8ed–0x44e969).
function wordForConcept(phrase, vary, random) {
  if (!phrase) return null;
  const {alternatives, entries} = phrase;
  if (!alternatives.length || entries.reduce((n, entry) => n + entry.talk.length, 0) !== alternatives.length) return null;
  if (vary && alternatives.length > 1) return alternatives[(random() >> 2) % alternatives.length];
  return alternatives.reduce((a, b) => b.strength > a.strength ? b : a);
}

// BabyGoalTalkAboutSprite's filter needs a positive strength (0x54ebbc–0x54ecc1).
// A direct offer bypasses the filter and the plan itself only needs a pronunciation.
// Supply the random draw for a varied pronunciation, as in BabyPlanPoop (0x572fa2).
export function topicWord(words, concept, minimum = 1, random = null) {
  const word = wordForConcept(words?.concepts.get(concept), Boolean(random), random);
  return word?.strength >= minimum ? word : null;
}

// IsUnsureWordStrength (0x435764) checks speech skill before a word can be used.
export function knowsWord(stage, word) {
  return stage > 0 && word.strength >= (stage === 1 ? 40 : 75);
}

// DoEatingTalkingAndSound (0x59fc72–0x59fdea). A known but disliked food can get a refusal
// sound, a request for the current favorite, or a complaint about the food on offer.
export function feedingWord(voice, concept, favorite, disliked, stage, tired, random) {
  if (!voice?.words || !voice.tones) return null;
  const known = food => {
    const word = wordForConcept(voice.words.concepts.get(food), false, random);
    return word && knowsWord(stage, word) ? word.phonemes : null;
  };
  const offered = known(concept);
  if (!offered || (disliked && (random() >> 2) % 100 < 50)) return null;
  const wanted = disliked && (random() >> 2) % 100 < 50 ? known(favorite) : null;
  const lookAtUser = Boolean(wanted);
  const tone = wanted ? 3 : disliked ? 2 : [0, 4][(random() >> 2) % 2];
  const adjust = () => talkToken(stage, wanted ?? offered, voice.babble, random, 25, voice.tones, tone, tired);
  // The concept overload adjusts the favorite immediately (0x434a3a). The sprite overload
  // just draws percentChance(100). A free voice adjusts again on acceptance (0x43535e).
  let token;
  if (wanted) token = adjust();
  else random();
  if (voice.token !== -1) return {lookAtUser};
  if (token && !token.word) random(); // Only the tiredness draw remains for an attempt.
  else token = adjust();
  return {lookAtUser, actions: token.actions};
}

// GetABabyVocalization takes the selected word directly in the supplied tone or
// the current tone (0 at 0x434a57). A missing word still gets the tiredness draw.
export function wantedToken(words, concept, vary, stage, babble, tones, tired, random, tone = 0) {
  if (concept === 0) return {actions: [babySound(random, stage)]};
  const word = wordForConcept(words?.concepts.get(concept), vary, random);
  if (!word) return {actions: [babySound(random)]};
  const token = talkToken(stage, word.phonemes, babble, random, 25, tones, tone, tired);
  // A search can change the tone when it repeats a word. An attempt has lost the word.
  if (token.word) token.syllables = word.phonemes;
  return token;
}

// GetABabyVocalization for a sprite (0x434643) keeps the last sound on uncertainty, even
// if this attempt teaches the baby enough to speak the word next time (0x4347d7).
export function aboutSprite(words, concept, stage, daysOut, tones, hates, random) {
  random(); // percentChance(100)
  const phrase = words?.concepts.get(concept);
  const word = wordForConcept(phrase, false, random);
  if (!word || !tones) return {token: {actions: [babySound(random, stage)]}};
  if (!knowsWord(stage, word)) {
    const changes = stage >= 7 && daysOut > 12 ? practiceWord({...phrase, id: word.id}, stage) : [];
    return {changes};
  }
  return {token: spokenWord(word.phonemes, hates ? 2 : 0, tones)};
}

// For the entry with the strongest word the goal uses its first recognized word
// and the plan uses its first pronunciation (0x59a5c3–0x59a5d4, 0x577841).
export function beginTeaching(phrase, tones, random) {
  const best = wordForConcept(phrase, false, random);
  if (!best) return null;
  const {alternatives, entries} = phrase;
  const entry = entries.find(row => row.talk.some(([id]) => id === best.id));
  if (!entry.words.length) return null;
  const word = alternatives.find(item => item.id === entry.talk[0][0]);
  const token = adjustVocalization({phonemes: word.phonemes, strength: best.strength}, tones, random);
  return {word, token, changes: []};
}

// ReactToUserTeaching (0x59b002). Praise or any recognized word paired with the
// attempted pronunciation confirms it. A correction chooses another pronunciation.
export function teachWord(phrase, word, feedback, stage, tones, random) {
  const {concept, alternatives} = phrase;
  if (feedback.concept === 2) return null;
  if (feedback.concept === 3 || (feedback.concept === concept && feedback.entry?.talk.some(([id]) => id === word.id))) {
    const token = adjustVocalization(word, tones, random);
    const changes = practiceWord({id: word.id, alternatives}, stage);
    return {word, token, changes};
  }
  if (feedback.concept === concept || feedback.concept === 4) {
    const changes = practiceWord({id: word.id, alternatives}, stage, false);
    if (feedback.concept === concept) word = alternatives.find(item => item.id === feedback.id) ?? word;
    else if (alternatives.length > 1) {
      // The original compares the drawn list position with the word ID (0x44e993).
      const i = (random() >> 2) % alternatives.length;
      word = alternatives[i === word.id ? (i + 1) % alternatives.length : i];
    }
    return {word, token: {action: 111}, changes};
  }
  if (!word.strength) return {word, token: {action: 117}, changes: []};
  const token = (random() >> 2) % 100 < 50 ? {syllables: word.phonemes, tone: 1}
    : {action: [22, 22, 22, 22, 25][(random() >> 2) % 5]};
  return {word, token, changes: []};
}
