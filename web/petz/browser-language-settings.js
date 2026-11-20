import {BROWSER_LOCALES} from '../shared/browser-i18n.js';
export const BROWSER_LANGUAGE_KEY='petz-port.language';
export function createBrowserLanguageSettings({storage=null}={}){
 let locale='en';try{const stored=storage?.getItem(BROWSER_LANGUAGE_KEY);if(BROWSER_LOCALES.includes(stored))locale=stored;}catch{}
 const listeners=new Set();
 return Object.freeze({get locale(){return locale;},set(value){
  if(!BROWSER_LOCALES.includes(value))throw TypeError('Unsupported browser language.');
  const changed=value!==locale;locale=value;try{storage?.setItem(BROWSER_LANGUAGE_KEY,value);}catch{}
  if(changed)for(const listener of listeners)listener(value);return locale;
 },subscribe(listener){if(typeof listener!=='function')throw TypeError('Language listener must be a function.');listeners.add(listener);return()=>listeners.delete(listener);}});
}
