// The original voice vocabulary files, read as Petz 4 reads them, for the off-by-default voice commands: the text of
// a resource, its tokens, and the dictionary a game's own list of concepts builds from them. Each game names its
// concepts in the order of their indexes (Petz 5: web/petz/native-voice-vocabulary.js). Petz 4.exe
// (SHA-256 6f492e37...bdae) rules, pinned by tests/petz/test_native_voice_evidence.py:
// - XMemory::XReallyLoadFromResource 439bf0 text mode ("rt") drops every CR
//   and NUL-terminates the copy.
// - Tokenizer 4b5d30: skips space, tab and comma; ';' starts a comment that a
//   LF ends; a token is a "quoted" run (ended by '"', tab, LF or NUL) or a bare
//   run (ended by space, comma, tab, LF or NUL). A NUL ends the file.
// - Parser 4b5e70: a tag must equal one of the game's concept tags
//   (eWordConceptIndex_ and the concept's name) exactly, or the rest of that
//   file is ignored. The following tokens, up to "" or the end, become words
//   (ids from the dictionary's running counter, dictionary +10); a repeated tag
//   adds another word group to the same concept token.
// - Loader 4b5960 flattens words in concept, group, word order; the recognizer
//   reports a word's index in that list.
// - 4b65c0 tests whether a concept has a token.
// Port boundary: word text is copied into a 52-byte buffer by strlen, so a word
// of 52 or more bytes overflows the original stack; the port rejects it.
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
// 4b5960 flattening: the recognizer's base list. index is the id it reports.
export function nativeVoiceBaseWords(dictionary){
 const words=[];for(const row of dictionary.concepts)for(const group of row.groups)for(const word of group)words.push({index:words.length,id:word.id,concept:row.concept,text:word.text});return words;
}
// 4b65c0.
export const nativeVoiceDictionaryHasConcept=(dictionary,concept)=>dictionary.concepts.some(row=>row.concept===concept);
const latin1=bytes=>String.fromCharCode(...bytes);
// A game's vocabulary: its concept names, in the order of their indexes, give the tags of its files.
export function createNativeVoiceVocabulary(conceptNames){
 const tags=conceptNames.map(name=>Uint8Array.from('eWordConceptIndex_'+name,c=>c.charCodeAt(0)));
 // 4b5e70 over one loaded file; returns the number of words added.
 function parse(dictionary,text){
  if(!dictionary||!Array.isArray(dictionary.concepts)||!Number.isInteger(dictionary.nextId))fail('a dictionary');
  if(!(text instanceof Uint8Array)||text.at(-1)!==0)fail('NUL-terminated text');
  let read=nativeVoiceToken(text,0),added=0;
  while(read){
   const concept=tags.findIndex(tag=>equal(tag,read.token));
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
 return Object.freeze({
  parse,
  // Builds the dictionary from the original resources, global file first, then
  // each toy file, into one dictionary as 4b5960 does.
  build(resources){
   const dictionary=createNativeVoiceDictionary();
   for(const bytes of resources)parse(dictionary,nativeVoiceResourceText(bytes));
   return dictionary;
  },
  // Serializable form for the page and the recognizer (words in base-list order).
  summary(dictionary){
   return{words:nativeVoiceBaseWords(dictionary).map(({index,concept,text})=>({id:index,concept:conceptNames[concept],text:latin1(text)}))};
  },
 });
}
