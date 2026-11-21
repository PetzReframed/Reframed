// Petz 4 voice vocabulary, ported for the off-by-default voice commands.
// Petz 5 removed the voice code but still ships the data: TXT/VOICEREC_GLOBAL in
// Petz 5 Rez.dll (byte-identical to Petz 4's) and TXT/VOICEREC_MILK_X1 in
// Milk Bottle.toy. Petz 4.exe (SHA-256 6f492e37...bdae) rules, pinned by
// tests/petz/test_native_voice_evidence.py:
// - XMemory::XReallyLoadFromResource 439bf0 text mode ("rt") drops every CR
//   and NUL-terminates the copy.
// - Tokenizer 4b5d30: skips space, tab and comma; ';' starts a comment that a
//   LF ends; a token is a "quoted" run (ended by '"', tab, LF or NUL) or a bare
//   run (ended by space, comma, tab, LF or NUL). A NUL ends the file.
// - Parser 4b5e70: a tag must equal one of the 77 names of 4b6200 exactly, or
//   the rest of that file is ignored. The following tokens, up to "" or the end,
//   become words (ids from the dictionary's running counter, dictionary +10);
//   a repeated tag adds another word group to the same concept token.
// - Loader 4b5960 flattens words in concept, group, word order; the recognizer
//   reports a word's index in that list.
// - 4b6750 maps a heard word id to a concept: -2 is 0 (generalSound),
//   1000..9999 compare adopted name (LoadInfo+2) with the hearing pet's name
//   (case-sensitive strcmp): equal 1 (myName), else 2 (otherName); others search
//   the token ids, -1 when absent. 4b65c0 tests whether a concept has a token.
// Port boundary: word text is copied into a 52-byte buffer by strlen, so a word
// of 52 or more bytes overflows the original stack; the port rejects it.
export const NATIVE_VOICE_CONCEPT_NAMES=Object.freeze(['generalSound','myName','otherName','positiveFeedback','negativeFeedback','getAttention','beQuiet','comeHere','fetchPrefix','sit','rollover','playDead','hold','speak','up','down','hide','beg','userName','ball','stick','milkBottle','tossToy','foodBowl','brush','chewMan','clothes','shell',...Array.from({length:49},(_,i)=>'future'+String(i+1).padStart(2,'0'))]);
export const NATIVE_VOICE_CONCEPTS=Object.freeze(Object.fromEntries(NATIVE_VOICE_CONCEPT_NAMES.map((name,index)=>[name,index])));
export const NATIVE_VOICE_UNKNOWN_WORD=-2,NATIVE_VOICE_NAME_BASE=1000,NATIVE_VOICE_NAME_LIMIT=2000;
const TAGS=NATIVE_VOICE_CONCEPT_NAMES.map(name=>Uint8Array.from('eWordConceptIndex_'+name,c=>c.charCodeAt(0)));
const fail=detail=>{throw new Error(`Native voice vocabulary requires ${detail}.`);};
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);

// 439bf0 "rt": CRs removed, then a NUL terminator.
export function nativeVoiceResourceText(bytes){
 if(!(bytes instanceof Uint8Array))fail('resource bytes');
 const out=new Uint8Array(bytes.length+1);let n=0;for(const b of bytes)if(b!==13)out[n++]=b;return out.subarray(0,n+1);
}
// 4b5d30. Returns {token, next} or null at the terminating NUL.
export function nativeVoiceToken(text,position){
 let p=position,special=false;
 for(;;p++){
  const c=text[p]??0;
  if(c===0)return null;
  if(c===9||c===32||c===44)continue;
  if(c===10){special=false;continue;}
  if(c===59){special=true;continue;}
  if(special)continue;
  special=c===34;break;
 }
 // special now means "quoted"; scan from the character after the first.
 let start=p,count=0;
 for(let q=p+1;;q++){
  const c=text[q]??0,previous=count;count++;
  if(c===0||c===9||c===10){if(special){start++;count=previous;}break;}
  if((c===32||c===44)&&!special)break;
  if(c===34&&special){start++;count=previous;break;}
 }
 const token=text.slice(start,start+count);let next=start+count;if(special)next++;
 return{token,next};
}
export function createNativeVoiceDictionary(){return{concepts:[],nextId:0};}
// 4b5e70 over one loaded file; returns the number of words added.
export function parseNativeVoiceVocabulary(dictionary,text){
 if(!dictionary||!Array.isArray(dictionary.concepts)||!Number.isInteger(dictionary.nextId))fail('a dictionary');
 if(!(text instanceof Uint8Array)||text.at(-1)!==0)fail('NUL-terminated text');
 let read=nativeVoiceToken(text,0),added=0;
 while(read){
  const concept=TAGS.findIndex(tag=>equal(tag,read.token));
  if(concept<0)return added;
  const group=[];read=nativeVoiceToken(text,read.next);
  while(read&&read.token.length){
   if(read.token.length>51)fail('words shorter than 52 bytes');
   group.push({id:dictionary.nextId++,text:read.token});added++;read=nativeVoiceToken(text,read.next);
  }
  const existing=dictionary.concepts.find(row=>row.concept===concept);
  if(existing)existing.groups.push(group);else dictionary.concepts.push({concept,groups:[group]});
  read=read?nativeVoiceToken(text,read.next):null;
 }
 return added;
}
// 4b5960 flattening: the recognizer's base list. index is the id it reports.
export function nativeVoiceBaseWords(dictionary){
 const words=[];for(const row of dictionary.concepts)for(const group of row.groups)for(const word of group)words.push({index:words.length,id:word.id,concept:row.concept,text:word.text});return words;
}
// 4b65c0.
export const nativeVoiceDictionaryHasConcept=(dictionary,concept)=>dictionary.concepts.some(row=>row.concept===concept);
const cstring=bytes=>{const end=bytes.indexOf(0);return end<0?bytes:bytes.subarray(0,end);};
// 4b6750. adoptedName(index) returns the name bytes of AdoptedPetLoadInfo[index]
// or null past the list (the original reads past it; the port ignores the word).
export function nativeVoiceWordConcept(dictionary,word,petName,adoptedName){
 if(word===NATIVE_VOICE_UNKNOWN_WORD)return 0;
 if(word>=1000&&word<10000){const name=adoptedName(word-1000);if(!name)return -1;return equal(cstring(name),cstring(petName))?1:2;}
 for(const row of dictionary.concepts)for(const group of row.groups)for(const entry of group)if(entry.id===word)return row.concept;
 return -1;
}
const latin1=bytes=>String.fromCharCode(...bytes);
// Serializable form for the page and the recognizer (words in base-list order).
export function nativeVoiceVocabularySummary(dictionary){
 return{words:nativeVoiceBaseWords(dictionary).map(({index,concept,text})=>({id:index,concept:NATIVE_VOICE_CONCEPT_NAMES[concept],text:latin1(text)}))};
}
// Builds the dictionary from the original resources, global file first, then
// each toy file, into one dictionary as 4b5960 does.
export function buildNativeVoiceDictionary(resources){
 const dictionary=createNativeVoiceDictionary();
 for(const bytes of resources)parseNativeVoiceVocabulary(dictionary,nativeVoiceResourceText(bytes));
 return dictionary;
}
