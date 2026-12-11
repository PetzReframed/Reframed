// Voice commands (port addition, off by default), page side: the option, the
// microphone, the recognizer worker and Petz 4's practice loop. Nothing here is
// loaded unless the player opens Options > Voice Commands or enabled it
// earlier. The microphone opens only from the Mic On button and closes on Mic
// Off, Disable, page hide and close; it is off at every page load, as in Petz 4.
// Audio is never stored or sent anywhere; only word ids reach the game.
// Two speech engines (server/petz/voice_engine.py): Vosk decodes against the game's
// vocabulary (the default when installed) and Moonshine transcribes freely;
// the chosen one is stored with the option. web/content/voice-aliases.json
// (editable per deployment) is reread each time voice commands are enabled.
// The recognizer worker keeps the engine's files in this browser
// (browser-voice-engine-store.js) and downloads them the first time; when it
// cannot (no storage, storage full, no download, a file that is not the
// server's listed one) voice commands are turned off again, with the reason.
import {validateBrowserVoiceAliases} from './browser-voice-matcher.js';
export const BROWSER_VOICE_STORAGE_KEY='petz-port.voice';
export const BROWSER_VOICE_ENGINES=Object.freeze([{id:'vosk',label:'Vosk (game words only)'},{id:'moonshine',label:'Moonshine (any speech)'}]);
const stored=(storage,key=BROWSER_VOICE_STORAGE_KEY)=>{try{const value=JSON.parse(storage?.getItem(key)??'null');return value?.version===1?value:null;}catch{return null;}};
export function readBrowserVoicePreference(storage){return stored(storage)?.enabled===true;}
// onHeard({transcript,matches,words}) sees each result sent to the game (the
// in-game feedback, browser-voice-feedback.js); Practice results are not sent.
// storageKey names the option, so that each game keeps its own; Petz 5's is the default. vocabularyPath is where the
// game's original vocabulary resources come from, handed to its enable; null for a game whose page carries its words.
export function createBrowserVoiceCommands({view,application,storage=view.localStorage,storageKey=BROWSER_VOICE_STORAGE_KEY,vocabularyPath='/api/voice-vocabulary',onHeard=null}){
 // phase: 'download' while the engine's files are fetched, else loading. errorCode: a reason the panel has a
 // sentence for (voice.error.<code>, with errorDetail); any other error is its own text in error.
 const listeners=new Set(),state={enabled:false,engine:'unknown',speechEngine:BROWSER_VOICE_ENGINES.some(e=>e.id===stored(storage,storageKey)?.engine)?stored(storage,storageKey).engine:null,engines:[],progress:null,phase:null,mic:'off',level:0,transcript:'',matches:[],milliseconds:null,words:[],names:[],focus:null,practice:null,error:'',errorCode:null,errorDetail:''};
 let worker=null,ready=null,stream=null,context=null,node=null,loud=false,namesTimer=0,disposed=false,installed=null,aliases={};
 const emit=()=>{for(const listener of listeners)try{listener(snapshot());}catch(error){view.console.error(error);}};
 const set=values=>{Object.assign(state,'error' in values&&!('errorCode' in values)?{errorCode:null,errorDetail:''}:null,values);emit();};
 const snapshot=()=>JSON.parse(JSON.stringify(state));
 // Both runtimes: the worker host returns promises, the main-thread Application values.
 const game=(name,...args)=>Promise.resolve().then(()=>application.voiceOptions[name](...args));
 const persist=enabled=>{try{storage.setItem(storageKey,JSON.stringify({version:1,enabled,...(state.speechEngine?{engine:state.speechEngine}:{})}));}catch{}};
 async function json(path){const response=await view.fetch(path);if(!response.ok)throw Error(`${path}: HTTP ${response.status}`);return response.json();}
 async function refreshGame(){const value=await game('snapshot');set({words:value.words,names:value.names,focus:value.focus??null});worker?.postMessage({type:'vocabulary',words:value.words,names:value.names,aliases});return value;}
 async function loadAliases(){
  const response=await view.fetch('/content/voice-aliases.json',{cache:'no-store'});if(response.status===404)return {};
  if(!response.ok)throw Error(`HTTP ${response.status}`);return validateBrowserVoiceAliases(await response.json());
 }
 function startWorker(engine,info){
  worker=new view.Worker('/shared/browser-voice-recognizer-worker.js',{type:'module',name:'petz-voice'});
  ready=new Promise((resolve,reject)=>{
   worker.onmessage=({data})=>{
    if(data.type==='progress')set({progress:data.fraction,phase:data.phase==='download'?'download':null});
    else if(data.type==='ready'){set({engine:'ready',progress:1,phase:null});resolve();}
    // The engine's files could not be kept or fetched: voice commands go off again, and stay off at the next start.
    else if(data.type==='error'&&typeof data.code==='string'){reject(Error(data.message));void disable().then(()=>set({error:'',errorCode:data.code,errorDetail:String(data.detail??'')}));}
    else if(data.type==='error'){set({engine:state.engine==='ready'?'ready':'error',error:'Voice engine: '+data.message});reject(Error(data.message));}
    else if(data.type==='result')result(data);
   };
   worker.onerror=event=>{set({engine:'error',error:'Voice engine failed to start: '+(event.message||'unknown error')});reject(Error(event.message));};
  });
  ready.catch(()=>{});worker.postMessage({type:'load',engine,model:info.model,files:info.files,store:info.store});
  if(state.practice)worker.postMessage({type:'target',text:state.practice.target?.text??null});
 }
 // Picks the stored engine when installed, else the first installed one.
 function choose(engines){const ids=BROWSER_VOICE_ENGINES.map(e=>e.id).filter(id=>engines[id]?.available);return ids.includes(state.speechEngine)?state.speechEngine:ids[0]??null;}
 let activation=0;
 async function prepareDesktop(engine){
  if(view.__REFRAMED_DESKTOP__!==true)return;
  set({phase:'install',progress:null});
  const response=await view.fetch('/__desktop/voice/'+engine,{method:'POST'});
  if(!response.ok){
   const body=await response.json().catch(()=>({}));
   throw Error(String(body.detail||body.error||('HTTP '+response.status)).slice(0,160));
  }
 }
 async function enable(){
  if(state.enabled||state.engine==='loading'||disposed)return snapshot();const attempt=++activation;set({error:'',engine:'loading',phase:null,progress:0});
  try{
   const answer=await json('/api/voice-engine');if(attempt!==activation)return snapshot();installed=answer.engines??{moonshine:answer};
   const speechEngine=choose(installed);set({engines:BROWSER_VOICE_ENGINES.map(e=>({...e,available:installed[e.id]?.available===true}))});
   if(!speechEngine){set({engine:'missing',error:'',errorCode:'missing'});return snapshot();}
   await prepareDesktop(speechEngine);if(attempt!==activation)return snapshot();set({phase:null});
   try{aliases=await loadAliases();}catch(error){aliases={};set({error:'Voice aliases (web/content/voice-aliases.json) not used: '+String(error?.message??error)});}
   const {resources}=vocabularyPath===null?{}:await json(vocabularyPath);
   if(attempt!==activation)return snapshot();await game('enable',{resources});if(attempt!==activation)return snapshot();
   set({speechEngine});startWorker(speechEngine,installed[speechEngine]);await refreshGame();if(!worker)return snapshot(); /*the engine's files were refused meanwhile*/set({enabled:true});persist(true);
  }catch(error){if(attempt===activation){if(state.phase==='install'){persist(false);set({engine:'error',phase:null,error:'',errorCode:'download',errorDetail:String(error?.message??error)});}else set({engine:state.engine==='loading'?'error':state.engine,error:String(error?.message??error)});}}
  return snapshot();
 }
 // Switching engines keeps the microphone; segments wait for the new engine.
 async function useEngine(id){
  if(!BROWSER_VOICE_ENGINES.some(e=>e.id===id)||id===state.speechEngine)return snapshot();
  if(state.enabled&&!installed?.[id]?.available)return snapshot();
  if(state.engine==='loading')return snapshot();
  if(state.enabled&&view.__REFRAMED_DESKTOP__===true){
   const attempt=++activation,prior=state.engine;
   set({engine:'loading',error:''});
   try{await prepareDesktop(id);}catch(error){
    if(attempt===activation)set({engine:prior,phase:null,errorCode:'installSwitch',errorDetail:String(error?.message??error)});
    return snapshot();
   }
   if(attempt!==activation)return snapshot();
  }
  set({speechEngine:id,phase:null,transcript:'',matches:[],milliseconds:null});persist(state.enabled);
  if(state.enabled){worker?.terminate();set({engine:'loading',progress:0,error:''});startWorker(id,installed[id]);await refreshGame().catch(()=>{});}
  return snapshot();
 }
 async function disable(){
  activation++;
  micOff();worker?.terminate();worker=null;ready=null;
  try{await game('disable');}catch(error){view.console.error(error);}
  set({enabled:false,engine:'unknown',progress:null,phase:null,practice:null,transcript:'',matches:[],focus:null});persist(false);return snapshot();
 }
 function sendLevel(level){const now=level>=3;if(now!==loud){loud=now;void game('words',{ids:[],level}).catch(()=>{});}}
 async function micOn(){
  if(!state.enabled||state.mic!=='off')return snapshot();set({mic:'starting',error:''});
  try{
   await ready;
   stream=await view.navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   context=new view.AudioContext();await context.audioWorklet.addModule('/shared/browser-voice-capture-worklet.js');
   const source=context.createMediaStreamSource(stream),mute=context.createGain();mute.gain.value=0;
   node=new view.AudioWorkletNode(context,'petz-voice-capture',{numberOfInputs:1,numberOfOutputs:1,channelCount:1});
   node.port.onmessage=({data})=>{if(data.type==='level'){if(data.level!==state.level)set({level:data.level});sendLevel(data.level);}else if(data.type==='segment')worker?.postMessage({type:'segment',audio:data.audio},[data.audio.buffer]);};
   source.connect(node);node.connect(mute);mute.connect(context.destination);
   if(context.state==='suspended')await context.resume();
   namesTimer=view.setInterval(()=>void refreshGame().catch(()=>{}),10000);
   set({mic:'on'});
  }catch(error){micOff();set({error:'Microphone: '+String(error?.message??error)});}
  return snapshot();
 }
 function micOff(){
  if(namesTimer)view.clearInterval(namesTimer);namesTimer=0;
  for(const track of stream?.getTracks?.()??[])track.stop();stream=null;
  if(node){node.port.onmessage=null;node.disconnect();node=null;}
  if(context){void context.close().catch(()=>{});context=null;}
  if(loud){loud=false;void game('words',{ids:[],level:0}).catch(()=>{});}
  if(state.mic!=='off'||state.level)set({mic:'off',level:0});
  return snapshot();
 }
 // Petz 4 Voice Recognition Practice (dialog 242): a random base word, then
 // "Try n: Recognized ..." for each attempt; a match moves to another word.
 // The original compares only the recognized word with the target (411770),
 // so the worker checks the heard words against the target alone (the
 // matcher's practice): no other command can win while a target is set.
 // Practice never reaches the pets.
 function pick(){const words=state.words;return words.length?words[Math.floor(Math.random()*words.length)]:null;}
 function setPractice(value){set({practice:value});worker?.postMessage({type:'target',text:value?.target?.text??null});}
 function practice(on){setPractice(on&&state.enabled?{target:pick(),tries:0,message:''}:null);return snapshot();}
 function result({transcript,ids,matches,milliseconds,target}){
  set({transcript,matches,milliseconds});
  const p=state.practice;
  if(p){const tries=p.tries+1;
   if(target)setPractice({target:pick(),tries:0,message:`Try ${tries}: Recognized ${p.target.text}!`});
   else set({practice:{...p,tries,message:`Try ${tries}: Recognized ${matches.map(m=>m.text).join(', ')||'nothing'}.`}});
   return;}
  if(ids.length)onHeard?.({transcript,matches,words:state.words});
  if(ids.length)void game('words',{ids,level:state.level}).then(()=>refreshGame()).catch(error=>set({error:String(error?.message??error)}));
 }
 const hide=()=>micOff();view.addEventListener('pagehide',hide);
 return Object.freeze({snapshot,enable,disable,useEngine,micOn,micOff,practice,subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
  dispose(){activation++;disposed=true;micOff();worker?.terminate();worker=null;view.removeEventListener('pagehide',hide);listeners.clear();}});
}
