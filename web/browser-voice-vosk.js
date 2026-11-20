// Voice commands (port addition, off by default): the closed-vocabulary
// engine. Vosk (vosk-browser 0.0.8's WebAssembly build of the Vosk API and
// Kaldi, Apache-2.0, with the vosk-model-small-en-us-0.15 model, Apache-2.0;
// fetched by tools/petz/fetch_voice_engine.py into resources/petz/voice/vosk) decodes each
// speech segment against a grammar: the original vocabulary, the adopted pet
// names, a few words said to pets and "[unk]", so speech can only come out as
// those words. The project-owned matcher then maps the words to ids as for
// the transcribing engine. Runs inside the recognizer worker; the model lives
// in the engine's in-memory file system and nothing is stored.
import {normalizeVoiceText,voiceWordSounds,voiceSoundDistance} from './browser-voice-matcher.js';
// Words said to pets along with commands ("good boy"), so they are not forced
// onto a game word. Everyday filler words were tried and left out: on the
// test recordings they took the place of near game words ("said" for "sit")
// and did not reduce chatter taken as commands (local/voice-accuracy).
const FILLERS=['boy','girl','kitty','puppy','doggy','kitten','please'];
// The output symbol table of an OpenFst binary file (the model's graph/Gr.fst):
// the words the model can decode.
export function voskWordSymbols(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),decoder=new TextDecoder();let at=0;
 const i32=()=>{const v=view.getInt32(at,true);at+=4;return v;},i64=()=>{const v=Number(view.getBigInt64(at,true));at+=8;return v;},text=()=>{const n=i32(),v=decoder.decode(bytes.subarray(at,at+n));at+=n;return v;};
 if(i32()!==2125659606)throw TypeError('Not an OpenFst file.');
 text();text();i32();const flags=i32();i64();i64();i64();i64();
 const table=()=>{if(i32()!==2125658996)throw TypeError('Bad OpenFst symbol table.');text();i64();const size=i64(),out=new Array(size);for(let k=0;k<size;k++){out[k]=text();i64();}return out;};
 if(flags&1)table();if(!(flags&2))throw TypeError('The graph has no word symbols.');
 return table();
}
// The model's words, with their sounds (from the CMU dictionary Map when given,
// otherwise the letter-to-sound rules) grouped by length on first use.
export function createVoskLexicon(symbols,dictionary=null){
 const words=new Set(symbols),soundsOf=w=>voiceWordSounds(w,dictionary);let byLength=null;
 return Object.freeze({has:w=>words.has(w),soundsOf,get size(){return words.size;},
  sounds(length){
   if(!byLength){byLength=new Map();for(const w of words)if(/^[a-z]*[aeiouy][a-z]*$/.test(w)&&(w.length>1||w==='a'||w==='i')){const s=soundsOf(w);if(!byLength.has(s.length))byLength.set(s.length,[]);byLength.get(s.length).push([w,s]);}}
   return byLength.get(length)??[];
  }});
}
// Spellings of a name the model can decode: each name word itself when the
// model knows it, otherwise the one or two model words whose sounds are
// nearest ("Pouncer" -> "pounce er"). Returns [] when nothing is near enough.
export function voskNameSpellings(name,lexicon,{limit=0.7}={}){
 const words=normalizeVoiceText(name).split(' ').filter(Boolean),cache=new Map();
 const nearest=part=>{
  if(cache.has(part))return cache.get(part);let best=null,cost=Infinity;
  for(const length of [part.length-1,part.length,part.length+1])for(const [w,s] of lexicon.sounds(length)){const d=voiceSoundDistance(s,part,cost);if(d<cost-1e-9||Math.abs(d-cost)<1e-9&&w<best){cost=d;best=w;}}
  const found=best===null?null:{text:best,cost};cache.set(part,found);return found;
 };
 const spell=word=>{
  if(lexicon.has(word))return word;const target=lexicon.soundsOf(word);if(!target)return null;
  const candidates=[nearest(target)];
  for(let k=2;k<=target.length-1;k++){const a=nearest(target.slice(0,k)),b=a&&nearest(target.slice(k));if(a&&b)candidates.push({text:a.text+' '+b.text,cost:a.cost+b.cost+0.25});}
  const best=candidates.filter(Boolean).sort((a,b)=>a.cost-b.cost||(a.text<b.text?-1:1))[0];
  return best&&1-best.cost/target.length>=limit?best.text:null;
 };
 const spelled=words.map(spell);return words.length&&spelled.every(Boolean)?[spelled.join(' ')]:[];
}
// The grammar (a JSON list of phrases) and the names with the spellings the
// model will produce for them.
export function voskGrammar({words=[],names=[]},lexicon){
 const phrases=new Set(),known=w=>w.split(' ').every(x=>lexicon.has(x));
 for(const w of words){const p=normalizeVoiceText(w.text).replace(/\bwheres\b/g,'where\'s');if(known(p))phrases.add(p);}
 const spelled=names.map(n=>{const soundsLike=voskNameSpellings(n.text,lexicon);for(const s of soundsLike)phrases.add(s);return{...n,soundsLike:[...(n.soundsLike??[]),...soundsLike]};});
 for(const f of FILLERS)if(lexicon.has(f))phrases.add(f);
 return{grammar:JSON.stringify([...phrases,'[unk]']),names:spelled};
}
