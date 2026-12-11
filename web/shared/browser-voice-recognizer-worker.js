// Voice commands (port addition, off by default): dedicated worker that runs
// the chosen self-hosted speech engine (fetched by tools/petz/fetch_voice_engine.py
// into resources/petz/voice and served under /voice/) on speech segments, then maps
// the words to ids with the project-owned matcher. Vosk (Apache-2.0) decodes
// against a grammar of the game's words (browser-voice-vosk.js); Moonshine
// Voice with the Base English model (MIT) transcribes freely. The matcher
// compares sounds from the CMU Pronouncing Dictionary (BSD-style licence;
// fetched with the engines into resources/petz/voice/dictionary) when it is installed,
// otherwise from its letter-to-sound rules. Audio and
// transcripts stay in memory and are dropped after each result. Engine paths
// are built at run time so the page's static module graph never includes them.
// The Vosk files and the dictionary are kept by this browser
// (browser-voice-engine-store.js): what the server lists for the engine
// (store) and is not kept yet is downloaded and checked first, and everything
// is then read from that store, never from the network. Moonshine's own
// loader fetches its files itself.
import {createBrowserVoiceMatcher,parseVoiceDictionary,BROWSER_VOICE_UNKNOWN_WORD} from './browser-voice-matcher.js';
import {createBrowserVoiceEngineStore,BrowserVoiceEngineError} from './browser-voice-engine-store.js';
const ENGINE='/voice/engine/',ARCHITECTURES={'base-en':'Base','tiny-en':'Tiny'};
const DICTIONARY='dictionary/cmudict-sounds.txt.gz',VOSK_MODULE='vosk/engine/vosk-engine.mjs',VOSK_MODULE_END='export default LoadVosk;\n';
// Vosk words below this confidence are taken as unknown speech: a grammar
// decoder forces chatter onto its nearest words, and those come out unsure.
const VOSK_CONFIDENCE=0.7;
// target: the Practice word, or null.
let engine=null,matcher=null,loading=null,vocabulary=null,dictionary=null,target=null;
const post=(message,transfer)=>self.postMessage(message,transfer);
// Makes the listed files kept, with the download's progress, and answers a reader of them: the kept bytes of a
// listed path, null for a path the server did not list.
async function keep(rows){
 if(!rows.length)return async()=>null;
 const store=createBrowserVoiceEngineStore();let last=-1;
 await store.ensure(rows,{onProgress:({loaded,total,downloading})=>{const percent=Math.floor(loaded/total*100);if(downloading&&percent!==last){last=percent;post({type:'progress',phase:'download',fraction:percent/100});}}});
 return async path=>{const row=rows.find(r=>r.path===path);if(!row)return null;const bytes=await store.read(row);if(!bytes)throw new BrowserVoiceEngineError('storage',path);return bytes;};
}
async function loadDictionary(kept){
 const bytes=await kept(DICTIONARY);if(!bytes)return null;
 return parseVoiceDictionary(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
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
async function loadVosk(model,files,kept){
 if(!/^[a-z0-9.-]+$/.test(model)||!Array.isArray(files))throw Error(`Unknown voice model ${model}`);
 // The engine module is the kept, checked file: its text is run here (this worker's policy allows that for the
 // engine's own bindings) in place of an import from the network. It ends with its one export, which a function
 // body cannot hold.
 const listed=async name=>{const bytes=await kept(name);if(!bytes)throw Error(`${name}: not listed by the server`);return bytes;};
 const source=new TextDecoder().decode(await listed(VOSK_MODULE));if(!source.endsWith(VOSK_MODULE_END))throw Error('Unexpected voice engine module.');
 const LoadVosk=new Function(source.slice(0,-VOSK_MODULE_END.length)+'return LoadVosk;')(),vosk=await import('./browser-voice-vosk.js');
 const module=await LoadVosk();module.SetLogLevel(-1);
 let done=0,lexicon=null;
 for(const name of files){
  const bytes=new Uint8Array(await listed(`vosk/model/${model}/${name}`)),path='/model/'+name;module.FS.mkdirTree(path.slice(0,path.lastIndexOf('/')));module.FS.writeFile(path,bytes);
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
  if(data.type==='load'){loading??=keep(Array.isArray(data.store)?data.store:[]).then(async kept=>{dictionary=await loadDictionary(kept);return data.engine==='vosk'?loadVosk(data.model,data.files,kept):loadMoonshine(data.model);}).then(e=>{engine=e;if(vocabulary)e.vocabulary(vocabulary);});await loading;post({type:'ready'});return;}
  if(data.type==='vocabulary'){vocabulary={words:data.words,names:data.names,aliases:data.aliases??{}};if(engine)engine.vocabulary(vocabulary);return;}
  if(data.type==='target'){target=typeof data.text==='string'&&data.text?data.text:null;return;}
  if(data.type==='segment'){
   if(!engine||!matcher)return;
   const started=performance.now(),{text,all,ids,matches}=engine.transcribe(data.audio),milliseconds=Math.round(performance.now()-started);
   post({type:'result',transcript:text,ids,target:target&&all?matcher.practice(all,target):null,matches:matches.map(({id,text,heard,score})=>({id,text,heard,score:Math.round(score*100)/100})),seconds:data.audio.length/16000,milliseconds});
  }
 }catch(error){loading=null;post({type:'error',message:String(error?.message??error),...(error instanceof BrowserVoiceEngineError?{code:error.code,detail:error.detail}:{})});}
};
