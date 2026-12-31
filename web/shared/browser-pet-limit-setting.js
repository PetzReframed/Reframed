// Browser preference applied only when the next application is created.
// PETZ_MAX_PETS is the default; PETZ_MAX_PETS_CAP is the most a player may choose,
// and a stored choice above it gives the cap. Never resize a live Case.
export const BROWSER_PET_LIMIT_KEY='petz-native.application.v1:max-pets';
export const BROWSER_PET_LIMIT_CONTROL='menu.options.general_options.max_pets';
// The most a deployment may allow (MAX_PETS_LIMIT in server/shared/runtime_config.py: the game's JavaScript
// heap, about 35 MB a pet out, nears the browser's limit well before the Case's 1000) and the cap of
// a deployment that sets none.
export const BROWSER_PET_LIMIT_DEFAULT=50,BROWSER_PET_LIMIT_MAXIMUM=100,BROWSER_PET_LIMIT_DEFAULT_CAP=BROWSER_PET_LIMIT_MAXIMUM;
const valid=(value,most)=>Number.isInteger(value)&&value>=2&&value<=most;
export function createBrowserPetLimitSetting({storage=null,defaultMaxPets=BROWSER_PET_LIMIT_DEFAULT,maxPetsCap=BROWSER_PET_LIMIT_DEFAULT_CAP}={}){
 const cap=valid(maxPetsCap,BROWSER_PET_LIMIT_MAXIMUM)?maxPetsCap:BROWSER_PET_LIMIT_DEFAULT_CAP,fallback=valid(defaultMaxPets,cap)?defaultMaxPets:Math.min(BROWSER_PET_LIMIT_DEFAULT,cap);let stored=null;
 try{const text=storage?.getItem(BROWSER_PET_LIMIT_KEY);if(typeof text==='string'&&/^[1-9][0-9]{0,3}$/.test(text)&&Number(text)>=2)stored=Math.min(Number(text),cap);}catch{}
 const current=stored??fallback;let next=current;
 const snapshot=()=>({current,next,pending:current!==next});
 return Object.freeze({current,cap,snapshot,set(value){
  if(!valid(value,cap))throw RangeError(`Maximum pets out must be an integer from 2 to ${cap}.`);
  if(typeof storage?.setItem!=='function')throw Error('Browser storage is unavailable.');
  // Commit first: a failed write must not claim a saved preference.
  storage.setItem(BROWSER_PET_LIMIT_KEY,String(value));next=value;return snapshot();
 }});
}
