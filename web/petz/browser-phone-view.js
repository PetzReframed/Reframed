// Phone presentation is independent of the desktop Widescreen Playrooms preference.
export const PHONE_ZOOM_LEVELS=Object.freeze([1,1.25,1.5,2,3,4]);
export function createBrowserPhoneView({storage=null}={}){
 const key='petz-phone-room-view',listeners=new Set();let mode='fit';
 try{if(storage?.getItem(key)==='native')mode='native';}catch{}
 return{get mode(){return mode;},set(value){
  if(value!=='fit'&&value!=='native')throw TypeError('Unknown phone room view.');
  if(value===mode)return;mode=value;
  try{storage?.setItem(key,mode);}catch{}
  for(const listener of listeners)listener(mode);
 },subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}};
}
