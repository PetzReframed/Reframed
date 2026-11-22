import {NATIVE_BEHAVIOR_SPECIES,normalizeNativeBehaviorOff} from './native-behavior-options.js';
// Behavior Options' stored choice (port addition): the goals the player cleared, per browser and per kind of pet,
// in one versioned record: {version:1, off:{dogz:[class ids], catz:[], pigz:[], bunnyz:[]}}. Nothing cleared is the
// default and the original game. A record that cannot be read, or of another version, counts as nothing cleared;
// an id that is not a clearable goal of its tab is dropped (native-behavior-options.js). The game reads the choice
// as world.nativeBehaviorVeto (browser-native-application.js subscribes).
export const BROWSER_BEHAVIOR_OPTIONS_KEY='petz-port.behavior-options';
export function createBrowserBehaviorSettings({storage=null}={}){
 const listeners=new Set();let memory=null;
 function stored(){let text;try{text=storage?.getItem(BROWSER_BEHAVIOR_OPTIONS_KEY)??memory;}catch{text=memory;}if(!text)return normalizeNativeBehaviorOff(null);try{const value=JSON.parse(text);return normalizeNativeBehaviorOff(value?.version===1?value.off:null);}catch{return normalizeNativeBehaviorOff(null);}}
 let off=stored();
 const copy=()=>Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,[...off[species]]]));
 function snapshot(){return{off:copy()};}
 function apply(value){
  if(!value?.off||typeof value.off!=='object'||NATIVE_BEHAVIOR_SPECIES.some(species=>value.off[species]!==undefined&&(!Array.isArray(value.off[species])||value.off[species].some(id=>!Number.isInteger(id)))))throw TypeError('Invalid behavior options');
  const next=normalizeNativeBehaviorOff(value.off);if(JSON.stringify(next)===JSON.stringify(off))return;
  const text=JSON.stringify({version:1,off:next});storage?.setItem(BROWSER_BEHAVIOR_OPTIONS_KEY,text);memory=text;off=next;for(const listener of listeners)listener(snapshot());
 }
 return Object.freeze({snapshot,apply,subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}});
}
