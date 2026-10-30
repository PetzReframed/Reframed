// Voice commands (port addition, off by default): dedicated worker that runs
// the self-hosted Moonshine Voice engine and Base English model (MIT, fetched by
// tools/fetch_voice_engine.py into assets/voice and served under /voice/) on
// speech segments, then maps each transcript to word ids with the
// project-owned matcher. Audio and transcripts stay in memory and are dropped
// after each result. The engine path is built at run time so the page's static
// module graph never includes it.
import {createBrowserVoiceMatcher} from './browser-voice-matcher.js';
const ENGINE='/voice/engine/',ARCHITECTURES={'base-en':'Base','tiny-en':'Tiny'};
let transcriber=null,matcher=null,loading=null;
const post=(message,transfer)=>self.postMessage(message,transfer);
async function load(model){
 if(!Object.hasOwn(ARCHITECTURES,model))throw Error(`Unknown voice model ${model}`);const MODEL=`/voice/model/${model}/`;
 const {Transcriber}=await import(ENGINE+'transcriber.js'),{ModelArch}=await import(ENGINE+'enums.js');
 transcriber=await Transcriber.loadFromUrls({'encoder_model.ort':MODEL+'encoder_model.ort','decoder_model_merged.ort':MODEL+'decoder_model_merged.ort','tokenizer.bin':MODEL+'tokenizer.bin'},
  {modelArch:ModelArch[ARCHITECTURES[model]],onProgress:(fraction)=>post({type:'progress',fraction:Number.isFinite(fraction)?fraction:null})});
}
function transcribe(audio){
 const started=performance.now(),result=transcriber.transcribe(audio,{sampleRate:16000}),text=result.lines.map(line=>line.text).join(' ').trim();
 return{text,milliseconds:Math.round(performance.now()-started)};
}
self.onmessage=async({data})=>{
 try{
  if(data.type==='load'){loading??=load(data.model);await loading;post({type:'ready'});return;}
  if(data.type==='vocabulary'){matcher=createBrowserVoiceMatcher({words:data.words,names:data.names});return;}
  if(data.type==='segment'){
   if(!transcriber||!matcher)return;
   const {text,milliseconds}=transcribe(data.audio),{ids,matches}=text?matcher.match(text):{ids:[],matches:[]};
   post({type:'result',transcript:text,ids,matches:matches.map(({id,text,heard,score})=>({id,text,heard,score:Math.round(score*100)/100})),seconds:data.audio.length/16000,milliseconds});
  }
 }catch(error){loading=null;post({type:'error',message:String(error?.message??error)});}
};
