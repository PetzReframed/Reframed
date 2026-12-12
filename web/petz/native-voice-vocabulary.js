// Petz 4 voice vocabulary, ported for the off-by-default voice commands.
// Petz 5 removed the voice code but still ships the data: TXT/VOICEREC_GLOBAL in
// Petz 5 Rez.dll (byte-identical to Petz 4's) and TXT/VOICEREC_MILK_X1 in
// Milk Bottle.toy. Petz 4.exe (SHA-256 6f492e37...bdae) rules, pinned by
// tests/petz/test_native_voice_evidence.py. The text of a resource, its tokens
// and the parser are shared (web/shared/native-voice-dictionary.js). The rules
// that are Petz 4's own:
// - Parser 4b5e70: a tag must equal one of the 77 names of 4b6200 exactly, or
//   the rest of that file is ignored.
// - 4b6750 maps a heard word id to a concept: -2 is 0 (generalSound),
//   1000..9999 compare adopted name (LoadInfo+2) with the hearing pet's name
//   (case-sensitive strcmp): equal 1 (myName), else 2 (otherName); others search
//   the token ids, -1 when absent.
import {createNativeVoiceVocabulary} from '../shared/native-voice-dictionary.js';
export const NATIVE_VOICE_CONCEPT_NAMES=Object.freeze(['generalSound','myName','otherName','positiveFeedback','negativeFeedback','getAttention','beQuiet','comeHere','fetchPrefix','sit','rollover','playDead','hold','speak','up','down','hide','beg','userName','ball','stick','milkBottle','tossToy','foodBowl','brush','chewMan','clothes','shell',...Array.from({length:49},(_,i)=>'future'+String(i+1).padStart(2,'0'))]);
export const NATIVE_VOICE_CONCEPTS=Object.freeze(Object.fromEntries(NATIVE_VOICE_CONCEPT_NAMES.map((name,index)=>[name,index])));
export const NATIVE_VOICE_UNKNOWN_WORD=-2,NATIVE_VOICE_NAME_BASE=1000,NATIVE_VOICE_NAME_LIMIT=2000;
const VOCABULARY=createNativeVoiceVocabulary(NATIVE_VOICE_CONCEPT_NAMES);
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);

// 4b5e70 over one loaded file; returns the number of words added.
export const parseNativeVoiceVocabulary=VOCABULARY.parse;
const cstring=bytes=>{const end=bytes.indexOf(0);return end<0?bytes:bytes.subarray(0,end);};
// 4b6750. adoptedName(index) returns the name bytes of AdoptedPetLoadInfo[index]
// or null past the list (the original reads past it; the port ignores the word).
export function nativeVoiceWordConcept(dictionary,word,petName,adoptedName){
 if(word===NATIVE_VOICE_UNKNOWN_WORD)return 0;
 if(word>=1000&&word<10000){const name=adoptedName(word-1000);if(!name)return -1;return equal(cstring(name),cstring(petName))?1:2;}
 for(const row of dictionary.concepts)for(const group of row.groups)for(const entry of group)if(entry.id===word)return row.concept;
 return -1;
}
// Serializable form for the page and the recognizer (words in base-list order).
export const nativeVoiceVocabularySummary=VOCABULARY.summary;
// Builds the dictionary from the original resources, global file first, then
// each toy file, into one dictionary as 4b5960 does.
export const buildNativeVoiceDictionary=VOCABULARY.build;
