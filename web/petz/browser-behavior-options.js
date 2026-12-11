import {mutationRates} from './native-mutation-rates.js';
import {NATIVE_BEHAVIOR_SPECIES,normalizeNativeBehaviorOff} from './native-behavior-options.js';
import {normalizeNativeAffinity} from './native-affinity-rules.js';
// Behavior Options' stored choice (port addition): the goals the player cleared, per browser and per kind of pet,
// in one versioned record: {version:1, off:{dogz:[class ids], catz:[], pigz:[], bunnyz:[]}}. Nothing cleared is the
// default and the original game. A record that cannot be read, or of another version, counts as nothing cleared;
// an id that is not a clearable goal of its tab is dropped (native-behavior-options.js). The game reads the choice
// as world.nativeBehaviorVeto (browser-native-application.js subscribes).
// The record also keeps the rules of Affinity Goals that are ticked (port addition, native-affinity-rules.js), as
// affinity:{dogz:[rule names],catz:[],pigz:[],bunnyz:[],pairs:[rule names]}, only while one is: a record without it
// has none ticked, so a record written before the rules reads as it was. affinity() is that choice, and apply takes it
// as value.affinity (left as it is when a value has none). The game reads it as world.nativeAffinityRules.
export const BROWSER_BEHAVIOR_OPTIONS_KEY='petz-port.behavior-options';
export function createBrowserBehaviorSettings({storage=null}={}){
 const listeners=new Set();let memory=null;
 function stored(){let text;try{text=storage?.getItem(BROWSER_BEHAVIOR_OPTIONS_KEY)??memory;}catch{text=memory;}const none={off:normalizeNativeBehaviorOff(null),affinity:normalizeNativeAffinity(null)};if(!text)return none;try{const value=JSON.parse(text);return value?.version===1?{off:normalizeNativeBehaviorOff(value.off),affinity:normalizeNativeAffinity(value.affinity),mutations:mutationRates(value.mutations)}:none;}catch{return none;}}
 let {off,affinity,mutations=mutationRates(null)}=stored();
 const copy=()=>Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,[...off[species]]]));
 function snapshot(){return{off:copy()};}
 const rules=()=>Object.fromEntries(Object.entries(affinity).map(([key,names])=>[key,[...names]]));
 const invalidAffinity=value=>value!==undefined&&(!value||typeof value!=='object'||[...NATIVE_BEHAVIOR_SPECIES,'pairs'].some(key=>value[key]!==undefined&&(!Array.isArray(value[key])||value[key].some(name=>typeof name!=='string'))));
 function apply(value){
  if(!value?.off||typeof value.off!=='object'||NATIVE_BEHAVIOR_SPECIES.some(species=>value.off[species]!==undefined&&(!Array.isArray(value.off[species])||value.off[species].some(id=>!Number.isInteger(id))))||invalidAffinity(value.affinity))throw TypeError('Invalid behavior options');
  const next=normalizeNativeBehaviorOff(value.off),nextAffinity=value.affinity===undefined?affinity:normalizeNativeAffinity(value.affinity);const nextMutations=value.mutations===undefined?mutations:mutationRates(value.mutations);if(JSON.stringify(nextMutations)===JSON.stringify(mutations)&&JSON.stringify(next)===JSON.stringify(off)&&JSON.stringify(nextAffinity)===JSON.stringify(affinity))return;
  const record={version:1,off:next};if(Object.values(nextAffinity).some(names=>names.length))record.affinity=nextAffinity;
  if(JSON.stringify(nextMutations)!==JSON.stringify(mutationRates(null)))record.mutations=nextMutations;
  const text=JSON.stringify(record);storage?.setItem(BROWSER_BEHAVIOR_OPTIONS_KEY,text);memory=text;mutations=nextMutations;off=next;affinity=nextAffinity;for(const listener of listeners)listener(snapshot());
 }
 return Object.freeze({snapshot,affinity:rules,mutations:()=>({...mutations}),apply,subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}});
}
