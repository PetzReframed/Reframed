// Voice commands (port addition, off by default): dedicated worker that runs
// the chosen self-hosted speech engine (fetched by tools/fetch_voice_engine.py
// into assets/voice and served under /voice/) on speech segments, then maps
// the words to ids with the project-owned matcher. Vosk (Apache-2.0) decodes
// against a grammar of the game's words (browser-voice-vosk.js); Moonshine
// Voice with the Base English model (MIT) transcribes freely. The matcher
// compares sounds from the CMU Pronouncing Dictionary (BSD-style licence;
// fetched with the engines into assets/voice/dictionary) when it is installed,
// otherwise from its letter-to-sound rules. Audio and
// transcripts stay in memory and are dropped after each result. Engine paths
// are built at run time so the page's static module graph never includes them.
import {createBrowserVoiceMatcher,parseVoiceDictionary,BROWSER_VOICE_UNKNOWN_WORD} from './browser-voice-matcher.js';
const ENGINE='/voice/engine/',ARCHITECTURES={'base-en':'Base','tiny-en':'Tiny'};
// Vosk words below this confidence are taken as unknown speech: a grammar
// decoder forces chatter onto its nearest words, and those come out unsure.
const VOSK_CONFIDENCE=0.7;
// target: the Practice word, or null.
let engine=null,matcher=null,loading=null,vocabulary=null,dictionary=null,target=null;
const post=(message,transfer)=>self.postMessage(message,transfer);
async function loadDictionary(){
 const response=await fetch('/voice/dictionary/cmudict-sounds.txt.gz');if(!response.ok)return null;
 return parseVoiceDictionary(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).text());
}
async function loadMoonshine(model){
 if(!Object.hasOwn(ARCHITECTURES,model))throw Error(`Unknown voice model ${model}`);const MODEL=`/voice/model/${model}/`;
 const {Transcriber}=await import(ENGINE+'transcriber.js'),{ModelArch}=await import(ENGINE+'enums.js');
 const transcriber=await Transcriber.loadFromUrls({'encoder_model.ort':MODEL+'encoder_model.ort','decoder_model_merged.ort':MODEL+'decoder_model_merged.ort','tokenizer.bin':MODEL+'tokenizer.bin'},
  {modelArch:ModelArch[ARCHITECTURES[model]],onProgress:(fraction)=>post({type:'progress',fraction:Number.isFinite(fraction)?fraction:null})});
 return{
  vocabulary({words,names,aliases}){matcher=createBrowserVoiceMatcher({words,names,aliases,dictionary});},
  transcribe(audio){const text=transcriber.transcribe(audio,{sampleRate:16000}).lines.map(line=>line.text).join(' ').trim();return{text,all:text,...(text?matcher.match(text):{ids:[],matches:[]})};}
 };
}
async function loadVosk(model,files){
 if(!/^[a-z0-9.-]+$/.test(model)||!Array.isArray(files))throw Error(`Unknown voice model ${model}`);
 const [{default:LoadVosk},vosk]=await Promise.all([import('/voice/vosk/engine/vosk-engine.mjs'),import('./browser-voice-vosk.js')]);
 const module=await LoadVosk();module.SetLogLevel(-1);
 let done=0,lexicon=null;
 for(const name of files){
  const response=await fetch(`/voice/vosk/model/${model}/${name}`);if(!response.ok)throw Error(`${name}: HTTP ${response.status}`);
  const bytes=new Uint8Array(await response.arrayBuffer()),path='/model/'+name;module.FS.mkdirTree(path.slice(0,path.lastIndexOf('/')));module.FS.writeFile(path,bytes);
  if(name==='graph/Gr.fst')lexicon=vosk.createVoskLexicon(vosk.voskWordSymbols(bytes),dictionary);
  post({type:'progress',fraction:++done/files.length});
 }
 const voskModel=new module.Model('/model');let recognizer=null,grammar=null,built=null,namesKey=null,buffer=0,size=0;
 return{
  vocabulary({words,names,aliases}){
   // Names are reread every few seconds; the grammar is rebuilt only when they change.
   const key=JSON.stringify(names.map(n=>[n.id,n.text]));if(key!==namesKey){built=vosk.voskGrammar({words,names},lexicon);namesKey=key;}
   matcher=createBrowserVoiceMatcher({words,names:built.names,aliases,dictionary});
   if(built.grammar===grammar)return;recognizer?.delete();grammar=built.grammar;recognizer=new module.Recognizer(voskModel,16000,grammar);recognizer.SetWords(true);
  },
  transcribe(audio){
   const bytes=audio.length*4;if(bytes>size){if(buffer)module._free(buffer);buffer=module._malloc(bytes);size=bytes;}
   const heap=module.HEAPF32.subarray(buffer/4,buffer/4+audio.length);for(let i=0;i<audio.length;i++)heap[i]=audio[i]*32768;
   recognizer.AcceptWaveform(buffer,audio.length);
   const decoded=(JSON.parse(recognizer.FinalResult()).result??[]).filter(w=>w.word!=='[unk]'),heard=decoded.map(w=>w.conf>=VOSK_CONFIDENCE?w.word:null);
   const text=heard.filter(Boolean).join(' ');
   // Speech that was only unknown words is still a sound (-2) to the pets.
   const unknown={ids:[BROWSER_VOICE_UNKNOWN_WORD],matches:[{id:BROWSER_VOICE_UNKNOWN_WORD,text:'(general sound)',heard:'…',score:0}]};
   // Practice also takes the unsure words: it only asks whether the target was said.
   return{text:heard.map(w=>w??'…').join(' '),all:decoded.map(w=>w.word).join(' '),...(text?matcher.match(text):heard.length?unknown:{ids:[],matches:[]})};
  }
 };
}
self.onmessage=async({data})=>{
 try{
  if(data.type==='load'){loading??=loadDictionary().then(d=>{dictionary=d;return data.engine==='vosk'?loadVosk(data.model,data.files):loadMoonshine(data.model);}).then(e=>{engine=e;if(vocabulary)e.vocabulary(vocabulary);});await loading;post({type:'ready'});return;}
  if(data.type==='vocabulary'){vocabulary={words:data.words,names:data.names,aliases:data.aliases??{}};if(engine)engine.vocabulary(vocabulary);return;}
  if(data.type==='target'){target=typeof data.text==='string'&&data.text?data.text:null;return;}
  if(data.type==='segment'){
   if(!engine||!matcher)return;
   const started=performance.now(),{text,all,ids,matches}=engine.transcribe(data.audio),milliseconds=Math.round(performance.now()-started);
   post({type:'result',transcript:text,ids,target:target&&all?matcher.practice(all,target):null,matches:matches.map(({id,text,heard,score})=>({id,text,heard,score:Math.round(score*100)/100})),seconds:data.audio.length/16000,milliseconds});
  }
 }catch(error){loading=null;post({type:'error',message:String(error?.message??error)});}
};
