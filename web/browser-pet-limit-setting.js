// Browser preference applied only when the next application is created.
// PETZ_MAX_PETS is the default, not a ceiling. Never resize a live Case.
export const BROWSER_PET_LIMIT_KEY='petz-native.application.v1:max-pets';
export const BROWSER_PET_LIMIT_CONTROL='menu.options.cheat_options.max_pets';
const valid=value=>Number.isInteger(value)&&value>=2&&value<=10;
export function createBrowserPetLimitSetting({storage=null,defaultMaxPets=2}={}){
 const fallback=valid(defaultMaxPets)?defaultMaxPets:2;let stored=null;
 try{const text=storage?.getItem(BROWSER_PET_LIMIT_KEY);if(typeof text==='string'&&/^(?:[2-9]|10)$/.test(text))stored=Number(text);}catch{}
 const current=stored??fallback;let next=current;
 const snapshot=()=>({current,next,pending:current!==next});
 return Object.freeze({current,snapshot,set(value){
  if(!valid(value))throw RangeError('Maximum pets out must be an integer from 2 to 10.');
  if(typeof storage?.setItem!=='function')throw Error('Browser storage is unavailable.');
  // Commit first: a failed write must not claim a saved preference.
  storage.setItem(BROWSER_PET_LIMIT_KEY,String(value));next=value;return snapshot();
 }});
}
