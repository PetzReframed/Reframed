import {MUTATION_DEFAULTS,mutationRates} from './native-mutation-rates.js';
// Mutation Options' stored chances (port addition): for each mutation of native-mutation-rates.js, the chance in whole
// percent that a kitten or puppy of a litter, or of Tools > Breed, gets it. One record per browser:
// {version:1, rates:{12:10, ..., eyeShade:20, heterochromia:1}}. MUTATION_DEFAULTS is the default (the original game's
// chances, and 1 in 100 for odd eyes, which only the port has). A record that cannot be read, or of another version,
// counts as the default, and a rate that is not a whole number from 0 to 100 takes its default (mutationRates). The
// game reads the chances as world.nativeMutationRates (browser-native-application.js subscribes).
export const BROWSER_MUTATION_OPTIONS_KEY='petz-port.mutation-options';
export function createBrowserMutationSettings({storage=null}={}){
 const listeners=new Set();let memory=null;
 function stored(){let text;try{text=storage?.getItem(BROWSER_MUTATION_OPTIONS_KEY)??memory;}catch{text=memory;}if(!text)return mutationRates(null);try{const value=JSON.parse(text);return mutationRates(value?.version===1?value.rates:null);}catch{return mutationRates(null);}}
 let rates=stored();
 const snapshot=()=>({...rates});
 // A value names some or all of the mutations, each with a whole number from 0 to 100; the others keep their chance.
 function apply(value){
  if(!value||typeof value!=='object'||Object.entries(value).some(([key,rate])=>!Object.hasOwn(MUTATION_DEFAULTS,key)||!Number.isInteger(rate)||rate<0||rate>100))throw TypeError('Invalid mutation options');
  const next=mutationRates({...rates,...value});if(JSON.stringify(next)===JSON.stringify(rates))return;
  const text=JSON.stringify({version:1,rates:next});storage?.setItem(BROWSER_MUTATION_OPTIONS_KEY,text);memory=text;rates=next;for(const listener of listeners)listener(snapshot());
 }
 return Object.freeze({snapshot,apply,subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}});
}
