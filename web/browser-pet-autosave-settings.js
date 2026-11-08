// Browser recovery preference; native simulation and pet file formats are unchanged.
export const BROWSER_PET_AUTOSAVE_KEY='petz-port.pet-autosave';
export const BROWSER_PET_AUTOSAVE_INTERVALS=Object.freeze([30,60,120,300]);
export function createBrowserPetAutosaveSettings({storage=null}={}){
 let enabled=true,intervalSeconds=60;
 try{const value=JSON.parse(storage?.getItem(BROWSER_PET_AUTOSAVE_KEY)??'null');if(value&&typeof value==='object'&&!Array.isArray(value)){if(typeof value.enabled==='boolean')enabled=value.enabled;if(BROWSER_PET_AUTOSAVE_INTERVALS.includes(value.intervalSeconds))intervalSeconds=value.intervalSeconds;}}catch{}
 const listeners=new Set(),snapshot=()=>Object.freeze({enabled,intervalSeconds});
 function update(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw TypeError('Pet autosave settings require an object.');
  const nextEnabled=value.enabled===undefined?enabled:value.enabled,nextInterval=value.intervalSeconds===undefined?intervalSeconds:value.intervalSeconds;
  if(typeof nextEnabled!=='boolean'||!BROWSER_PET_AUTOSAVE_INTERVALS.includes(nextInterval))throw TypeError('Invalid pet autosave settings.');
  if(nextEnabled===enabled&&nextInterval===intervalSeconds)return snapshot();
  enabled=nextEnabled;intervalSeconds=nextInterval;const state=snapshot();
  try{storage?.setItem(BROWSER_PET_AUTOSAVE_KEY,JSON.stringify(state));}catch{}
  for(const listener of listeners)listener(state);return state;
 }
 return Object.freeze({snapshot,update,subscribe(listener){if(typeof listener!=='function')throw TypeError('Pet autosave listener must be a function.');listeners.add(listener);return()=>listeners.delete(listener);}});
}
