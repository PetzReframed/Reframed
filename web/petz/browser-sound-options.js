import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeOptionWriting} from './native-option-writing.js';

const FLAGS=Object.freeze({soundEffects:[0x3ec,'Play Sound Effects'],areaSounds:[0x3ed,'Play Area Sounds'],onlyWhenActive:[0x3ee,'Only Sound in Front']});
export const BROWSER_SOUND_CHANNELS=Object.freeze([
 {id:'pets',key:'petsVolume',label:'Pets volume'},
 {id:'effects',key:'effectsVolume',label:'Toys and effects volume'},
 {id:'ambience',key:'ambienceVolume',label:'Ambience volume'},
 {id:'music',key:'musicVolume',label:'Music volume'},
 {id:'interface',key:'interfaceVolume',label:'Interface volume'},
 {id:'miniGames',key:'miniGamesVolume',label:'Mini-games volume'},
].map(Object.freeze));
const LEVELS=['volume',...BROWSER_SOUND_CHANNELS.map(c=>c.key)],OUTPUT_KEYS=[...LEVELS,'muted'];
const DEFAULTS=Object.freeze({volume:100,muted:false,...Object.fromEntries(BROWSER_SOUND_CHANNELS.map(c=>[c.key,100]))});
function validate(settings,keys){
 if(!settings||typeof settings!=='object'||Array.isArray(settings)||Object.keys(settings).some(k=>!keys.includes(k)))throw TypeError('Unsupported sound setting.');
 for(const [key,value]of Object.entries(settings)){
  if(LEVELS.includes(key)){if(!Number.isFinite(value)||value<0||value>100)throw RangeError('Sound volume must be between 0 and 100.');}
  else if(typeof value!=='boolean')throw TypeError(`Sound ${key} must be a boolean.`);
 }
}

// A wrapped context's property: a method is bound to the real context. The
// bound copy is kept per name while the property still holds the same
// function, instead of a new bind() on every read (every sound play).
function boundTo(target,name,bound){const value=Reflect.get(target,name,target);if(typeof value!=='function')return value;let entry=bound.get(name);if(entry?.[0]!==value)bound.set(name,entry=[value,value.bind(target)]);return entry[1];}

// Browser output levels, separate from DirectSound buffer volume
// and the original sound gates. The context facade also works with the worker's
// synchronous remote AudioContext: its GainNode remains a real page node.
export function createBrowserSoundOutput(audioContext,{storage,key='petz-native.application.v1:sound-output'}={}){
 if(typeof audioContext?.createGain!=='function'||!audioContext.destination)throw TypeError('Sound output requires an AudioContext.');
 if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function')throw TypeError('Sound output requires persistent option storage.');
 let state={...DEFAULTS},disposed=false;
 const saved=storage.getItem(key);
 if(saved!==null){
  try{const parsed=JSON.parse(saved);if(parsed?.version===1||parsed?.version===2){const value={volume:parsed.volume,muted:parsed.muted};if(parsed.version===2)for(const {key}of BROWSER_SOUND_CHANNELS)value[key]=parsed[key];validate(value,OUTPUT_KEYS);state={...DEFAULTS,...value};}}
  catch(error){if(!(error instanceof SyntaxError||error instanceof TypeError||error instanceof RangeError))throw error;}
 }
 const gain=audioContext.createGain();gain.gain.value=state.muted?0:state.volume/100;gain.connect(audioContext.destination);
 const channels=new Map(BROWSER_SOUND_CHANNELS.map(({id,key})=>{const node=audioContext.createGain();node.gain.value=state[key]/100;node.connect(gain);return[id,node];}));
 const context=new Proxy(audioContext,{get(target,name){if(name==='destination')return gain;return boundTo(target,name,bound);}}),bound=new Map();
 const live=()=>{if(disposed)throw Error('Sound output has been disposed.');};
 function setMaster(settings){
  live();validate(settings,OUTPUT_KEYS);const next={...state,...settings};
  storage.setItem(key,JSON.stringify({version:2,...next}));
  gain.gain.value=next.muted?0:next.volume/100;for(const {id,key}of BROWSER_SOUND_CHANNELS)channels.get(id).gain.value=next[key]/100;state=next;return snapshot();
 }
 function snapshot(){live();return{...state};}
 function destinationFor(category){live();const node=channels.get(category);if(!node)throw TypeError('Unknown sound category.');return node;}
 function dispose(){if(disposed)return;disposed=true;for(const node of channels.values())node.disconnect();gain.disconnect();}
 return{context,setMaster,snapshot,destinationFor,dispose};
}

// These are the same live ShlGlobals bytes and saved option names used by
// General Options40b0b0. Category levels belong to browser output routing;
// these original native gates remain shared with General Options.
export function createBrowserSoundOptions(world,output){
 if(typeof world?.getShlGlobals!=='function'||typeof output?.snapshot!=='function'||typeof output?.setMaster!=='function')throw TypeError('Sound options require the live native world and output.');
 function shell(){const owner=world.getShlGlobals(),heap=nativeRuntimeMemoryFor(owner);if(!heap)throw Error('Sound options require shared native Shell storage.');return{owner,heap};}
 function snapshot(){const{owner,heap}=shell();return{...output.snapshot(),...Object.fromEntries(Object.entries(FLAGS).map(([name,[offset]])=>[name,heap.bytes(owner,offset,1)[0]!==0]))};}
 function apply(settings){
  validate(settings,[...OUTPUT_KEYS,...Object.keys(FLAGS)]);
  const{owner,heap}=shell(),master={};for(const key of OUTPUT_KEYS)if(key in settings)master[key]=settings[key];
  if(Object.keys(master).length)output.setMaster(master);
  for(const [key,[offset,name]]of Object.entries(FLAGS))if(key in settings){
   const value=heap.bytes(owner,offset,1);value[0]=Number(settings[key]);
   if(world.writeNativeShellOption477ab0===undefined)createNativeOptionWriting(world).write(world.global6658d0,name,value,1,3);
   else{const result=world.writeNativeShellOption477ab0(world.global6658d0,name,value,1,3);if(result?.then)throw Error('Native sound preferences require synchronous option writing.');}
  }
  return snapshot();
 }
 return{snapshot,apply};
}

// Port addition (owner request, not an original option): Sound Options' "Mute
// when the game is in the background", off by default. While on, every game
// sound is silent while the page is hidden (document.visibilityState) or the
// browser window has lost focus (blur until focus). It is an extra page gain
// stage in front of the real AudioContext destination (attach wraps the
// context so its destination is that stage), after the master and category
// gains, so native sound state, play positions and the stored Mute and volume
// preferences are unchanged. The choice is kept per browser under its own key.
export const BROWSER_BACKGROUND_MUTE_KEY='petz-port.background-mute';
export const BROWSER_BACKGROUND_MUTE_CONTROL='menu.options.sound_options.background_mute';
export function createBrowserBackgroundMute({view,doc=view?.document,storage=null,active=()=>true}){
 if(!doc||typeof view?.addEventListener!=='function')throw TypeError('Background mute requires a page window and document.');
 let enabled=false,focused=typeof doc.hasFocus==='function'?doc.hasFocus():true,stage=null;try{enabled=storage?.getItem(BROWSER_BACKGROUND_MUTE_KEY)==='true';}catch{}
 const background=()=>doc.visibilityState==='hidden'||!focused,silent=()=>enabled&&active()&&background();
 const sync=()=>{if(stage)stage.gain.value=silent()?0:1;};
 doc.addEventListener('visibilitychange',sync);view.addEventListener('blur',()=>{focused=false;sync();});view.addEventListener('focus',()=>{focused=true;sync();});
 return Object.freeze({
  get enabled(){return enabled;},
  set(value){value=value===true;if(value===enabled)return;enabled=value;try{storage?.setItem(BROWSER_BACKGROUND_MUTE_KEY,String(value));}catch{}sync();},
  attach(audioContext){
   stage=audioContext.createGain();stage.connect(audioContext.destination);sync();
   const bound=new Map();return new Proxy(audioContext,{get(target,name){if(name==='destination')return stage;return boundTo(target,name,bound);}});
  },
  snapshot(){return{enabled,background:background(),silent:silent(),gain:stage?stage.gain.value:null};},
 });
}
