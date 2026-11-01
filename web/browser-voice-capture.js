// Voice commands (port addition, off by default), page side: the option, the
// microphone, the recognizer worker and Petz 4's practice loop. Nothing here is
// loaded unless the player opens Options > Voice Commands or enabled it
// earlier. The microphone opens only from the Mic On button and closes on Mic
// Off, Disable, page hide and close; it is off at every page load, as in Petz 4.
// Audio is never stored or sent anywhere; only word ids reach the game.
export const BROWSER_VOICE_STORAGE_KEY='petz-port.voice';
export function readBrowserVoicePreference(storage){try{const value=JSON.parse(storage?.getItem(BROWSER_VOICE_STORAGE_KEY)??'null');return value?.version===1&&value.enabled===true;}catch{return false;}}
// onHeard({transcript,matches,words}) sees each result sent to the game (the
// in-game feedback, browser-voice-feedback.js); Practice results are not sent.
export function createBrowserVoiceCommands({view,application,storage=view.localStorage,onHeard=null}){
 const listeners=new Set(),state={enabled:false,engine:'unknown',progress:null,mic:'off',level:0,transcript:'',matches:[],milliseconds:null,words:[],names:[],focus:null,practice:null,error:''};
 let worker=null,ready=null,stream=null,context=null,node=null,loud=false,namesTimer=0,disposed=false;
 const emit=()=>{for(const listener of listeners)try{listener(snapshot());}catch(error){view.console.error(error);}};
 const set=values=>{Object.assign(state,values);emit();};
 const snapshot=()=>JSON.parse(JSON.stringify(state));
 // Both runtimes: the worker host returns promises, the main-thread Application values.
 const game=(name,...args)=>Promise.resolve().then(()=>application.voiceOptions[name](...args));
 const persist=enabled=>{try{storage.setItem(BROWSER_VOICE_STORAGE_KEY,JSON.stringify({version:1,enabled}));}catch{}};
 async function json(path){const response=await view.fetch(path);if(!response.ok)throw Error(`${path}: HTTP ${response.status}`);return response.json();}
 async function refreshGame(){const value=await game('snapshot');set({words:value.words,names:value.names,focus:value.focus??null});worker?.postMessage({type:'vocabulary',words:value.words,names:value.names});return value;}
 function startWorker(model){
  worker=new view.Worker('/browser-voice-recognizer-worker.js',{type:'module',name:'petz-voice'});
  ready=new Promise((resolve,reject)=>{
   worker.onmessage=({data})=>{
    if(data.type==='progress')set({progress:data.fraction});
    else if(data.type==='ready'){set({engine:'ready',progress:1});resolve();}
    else if(data.type==='error'){set({engine:state.engine==='ready'?'ready':'error',error:'Voice engine: '+data.message});reject(Error(data.message));}
    else if(data.type==='result')result(data);
   };
   worker.onerror=event=>{set({engine:'error',error:'Voice engine failed to start: '+(event.message||'unknown error')});reject(Error(event.message));};
  });
  ready.catch(()=>{});worker.postMessage({type:'load',model});
 }
 async function enable(){
  if(state.enabled||disposed)return snapshot();set({error:'',engine:'loading',progress:0});
  try{
   const engine=await json('/api/voice-engine');
   if(!engine.available){set({engine:'missing',error:'The speech engine is not installed on this server (run python -m tools.fetch_voice_engine).'});return snapshot();}
   const {resources}=await json('/api/voice-vocabulary');
   await game('enable',{resources});
   startWorker(engine.model);await refreshGame();set({enabled:true});persist(true);
  }catch(error){set({engine:state.engine==='loading'?'error':state.engine,error:String(error?.message??error)});}
  return snapshot();
 }
 async function disable(){
  micOff();worker?.terminate();worker=null;ready=null;
  try{await game('disable');}catch(error){view.console.error(error);}
  set({enabled:false,engine:'unknown',progress:null,practice:null,transcript:'',matches:[],focus:null});persist(false);return snapshot();
 }
 function sendLevel(level){const now=level>=3;if(now!==loud){loud=now;void game('words',{ids:[],level}).catch(()=>{});}}
 async function micOn(){
  if(!state.enabled||state.mic!=='off')return snapshot();set({mic:'starting',error:''});
  try{
   await ready;
   stream=await view.navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   context=new view.AudioContext();await context.audioWorklet.addModule('/browser-voice-capture-worklet.js');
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
 // Practice never reaches the pets.
 function pick(){const words=state.words;return words.length?words[Math.floor(Math.random()*words.length)]:null;}
 function practice(on){set({practice:on&&state.enabled?{target:pick(),tries:0,message:''}:null});return snapshot();}
 function result({transcript,ids,matches,milliseconds}){
  set({transcript,matches,milliseconds});
  const p=state.practice;
  if(p){const tries=p.tries+1,heard=matches.map(m=>m.text).join(', ')||'nothing';
   set({practice:ids.includes(p.target?.id)?{target:pick(),tries:0,message:`Try ${tries}: Recognized ${heard}!`}:{...p,tries,message:`Try ${tries}: Recognized ${heard}.`}});return;}
  if(ids.length)onHeard?.({transcript,matches,words:state.words});
  if(ids.length)void game('words',{ids,level:state.level}).then(()=>refreshGame()).catch(error=>set({error:String(error?.message??error)}));
 }
 const hide=()=>micOff();view.addEventListener('pagehide',hide);
 return Object.freeze({snapshot,enable,disable,micOn,micOff,practice,subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
  dispose(){disposed=true;micOff();worker?.terminate();worker=null;view.removeEventListener('pagehide',hide);listeners.clear();}});
}
