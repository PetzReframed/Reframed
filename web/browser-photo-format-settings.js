export const BROWSER_PHOTO_FORMAT_KEY='petz-port.photo-format';
export const BROWSER_PHOTO_FORMATS=Object.freeze(['bmp','gif','png']);
export function createBrowserPhotoFormatSettings({storage=null}={}){
 let format='bmp';try{const stored=storage?.getItem(BROWSER_PHOTO_FORMAT_KEY);if(BROWSER_PHOTO_FORMATS.includes(stored))format=stored;}catch{}
 const listeners=new Set();return Object.freeze({get format(){return format;},set(value){
  if(!BROWSER_PHOTO_FORMATS.includes(value))throw TypeError('Unsupported photo format.');
  const changed=value!==format;format=value;try{storage?.setItem(BROWSER_PHOTO_FORMAT_KEY,value);}catch{}
  if(changed)for(const listener of listeners)listener(value);return format;
 },subscribe(listener){if(typeof listener!=='function')throw TypeError('Photo format listener must be a function.');listeners.add(listener);return()=>listeners.delete(listener);}});
}
