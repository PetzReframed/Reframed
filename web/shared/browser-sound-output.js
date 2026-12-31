// The page's sound levels, shared by both games (Petz 5: petz/browser-sound-options.js with its six categories;
// Oddballz: oddballz/shelf-sound.js with its three). Each game passes its own categories, storage and key.
// levels names the keys that hold a volume (0..100); every other key of keys is a boolean.
export function validateBrowserSoundSettings(settings,keys,levels){
 if(!settings||typeof settings!=='object'||Array.isArray(settings)||Object.keys(settings).some(k=>!keys.includes(k)))throw TypeError('Unsupported sound setting.');
 for(const [key,value]of Object.entries(settings)){
  if(levels.includes(key)){if(!Number.isFinite(value)||value<0||value>100)throw RangeError('Sound volume must be between 0 and 100.');}
  else if(typeof value!=='boolean')throw TypeError(`Sound ${key} must be a boolean.`);
 }
}

// The levels as the page's windows read and write them: the game's {snapshot, apply} with a notice of every write
// that was kept, so each open bar of a level follows a change made in another window (Sound Options and the Music
// Box / Pop Box panel). apply(values) answers as the game's apply does (a promise only when that is one), and
// values may name any part of the levels: the rest stays as kept. subscribe(listener) returns its release, and the
// listener is called with the levels now and the values written.
export function createBrowserSoundLevels({snapshot,apply}){
 const listeners=new Set(),tell=(next,values)=>{for(const listener of [...listeners])listener(next,values);return next;};
 return{snapshot,
  apply(values){const result=apply(values);return typeof result?.then==='function'?result.then(next=>tell(next,values)):tell(result,values);},
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}};
}

// A wrapped context's property: a method is bound to the real context. The
// bound copy is kept per name while the property still holds the same
// function, instead of a new bind() on every read (every sound play).
function boundTo(target,name,bound){const value=Reflect.get(target,name,target);if(typeof value!=='function')return value;let entry=bound.get(name);if(entry?.[0]!==value)bound.set(name,entry=[value,value.bind(target)]);return entry[1];}

// Browser output levels, separate from DirectSound buffer volume
// and the original sound gates. The context facade also works with the worker's
// synchronous remote AudioContext: its GainNode remains a real page node.
// channels: the game's categories, each {id, key}: a gain under the master, reached by destinationFor(id) and kept as key.
export function createBrowserSoundOutput(audioContext,{storage,key,channels}={}){
 if(typeof audioContext?.createGain!=='function'||!audioContext.destination)throw TypeError('Sound output requires an AudioContext.');
 if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function')throw TypeError('Sound output requires persistent option storage.');
 const levels=['volume',...channels.map(c=>c.key)],keys=[...levels,'muted'],defaults={volume:100,muted:false,...Object.fromEntries(channels.map(c=>[c.key,100]))};
 let state={...defaults},disposed=false;
 const saved=storage.getItem(key);
 if(saved!==null){
  try{const parsed=JSON.parse(saved);if(parsed?.version===1||parsed?.version===2){const value={volume:parsed.volume,muted:parsed.muted};if(parsed.version===2)for(const {key}of channels)value[key]=parsed[key];validateBrowserSoundSettings(value,keys,levels);state={...defaults,...value};}}
  catch(error){if(!(error instanceof SyntaxError||error instanceof TypeError||error instanceof RangeError))throw error;}
 }
 const gain=audioContext.createGain();gain.gain.value=state.muted?0:state.volume/100;gain.connect(audioContext.destination);
 const nodes=new Map(channels.map(({id,key})=>{const node=audioContext.createGain();node.gain.value=state[key]/100;node.connect(gain);return[id,node];}));
 const context=new Proxy(audioContext,{get(target,name){if(name==='destination')return gain;return boundTo(target,name,bound);}}),bound=new Map();
 const live=()=>{if(disposed)throw Error('Sound output has been disposed.');};
 function setMaster(settings){
  live();validateBrowserSoundSettings(settings,keys,levels);const next={...state,...settings};
  storage.setItem(key,JSON.stringify({version:2,...next}));
  gain.gain.value=next.muted?0:next.volume/100;for(const {id,key}of channels)nodes.get(id).gain.value=next[key]/100;state=next;return snapshot();
 }
 function snapshot(){live();return{...state};}
 function destinationFor(category){live();const node=nodes.get(category);if(!node)throw TypeError('Unknown sound category.');return node;}
 function dispose(){if(disposed)return;disposed=true;for(const node of nodes.values())node.disconnect();gain.disconnect();}
 return{context,setMaster,snapshot,destinationFor,dispose};
}

// Port addition (not an original option): Sound Options' "Mute
// when the game is in the background", off by default. While on, every game
// sound is silent while the page is hidden (document.visibilityState) or the
// browser window has lost focus (blur until focus). It is an extra page gain
// stage in front of the real AudioContext destination (attach wraps the
// context so its destination is that stage), after the master and category
// gains, so native sound state, play positions and the stored Mute and volume
// preferences are unchanged. The choice is kept per browser under its own key
// (in the storage the game passes: Oddballz's puts its own prefix before it).
export const BROWSER_BACKGROUND_MUTE_KEY='petz-port.background-mute';
export function createBrowserBackgroundMute({view,doc=view?.document,storage=null,active=()=>true}){
 if(!doc||typeof view?.addEventListener!=='function')throw TypeError('Background mute requires a page window and document.');
 let transientMute=false,enabled=false,focused=typeof doc.hasFocus==='function'?doc.hasFocus():true,stage=null;try{enabled=storage?.getItem(BROWSER_BACKGROUND_MUTE_KEY)==='true';}catch{}
 const background=()=>doc.visibilityState==='hidden'||!focused,silent=()=>transientMute||(enabled&&active()&&background());
 const sync=()=>{if(stage)stage.gain.value=silent()?0:1;};
 doc.addEventListener('visibilitychange',sync);view.addEventListener('blur',()=>{focused=false;sync();});view.addEventListener('focus',()=>{focused=true;sync();});
 return Object.freeze({
  get enabled(){return enabled;},
  setTransientMute(value){transientMute=value;sync();},
  set(value){value=value===true;if(value===enabled)return;enabled=value;try{storage?.setItem(BROWSER_BACKGROUND_MUTE_KEY,String(value));}catch{}sync();},
  attach(audioContext){
   stage=audioContext.createGain();stage.connect(audioContext.destination);sync();
   const bound=new Map();return new Proxy(audioContext,{get(target,name){if(name==='destination')return stage;return boundTo(target,name,bound);}});
  },
  snapshot(){return{enabled,background:background(),silent:silent(),gain:stage?stage.gain.value:null};},
 });
}
