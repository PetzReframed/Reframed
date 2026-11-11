import {createUiAvailability} from './ui-availability.js';
// The file format of saved photos and postcards (port addition), kept per
// browser. PNG unless the player has chosen another; only a choice is written.
export const BROWSER_PHOTO_FORMAT_KEY='petz-port.photo-format';
export const BROWSER_PHOTO_FORMATS=Object.freeze(['bmp','gif','png']);
export const BROWSER_PHOTO_FORMAT_CONTROL='photo.format';
export function createBrowserPhotoFormatSettings({storage=null}={}){
 let format='png';try{const stored=storage?.getItem(BROWSER_PHOTO_FORMAT_KEY);if(BROWSER_PHOTO_FORMATS.includes(stored))format=stored;}catch{}
 const listeners=new Set();return Object.freeze({get format(){return format;},set(value){
  if(!BROWSER_PHOTO_FORMATS.includes(value))throw TypeError('Unsupported photo format.');
  const changed=value!==format;format=value;try{storage?.setItem(BROWSER_PHOTO_FORMAT_KEY,value);}catch{}
  if(changed)for(const listener of listeners)listener(value);return format;
 },subscribe(listener){if(typeof listener!=='function')throw TypeError('Photo format listener must be a function.');listeners.add(listener);return()=>listeners.delete(listener);}});
}
// The Petz Photo dialog 135 (procedure 417d50) gets a Format row in its free
// band between Postcards and Include Background In Photo, the select aligned
// with the Take buttons (dialog units). A change applies to the next Save or
// Auto Save and is kept at once; Save and Cancel only concern the photo.
export function createBrowserPhotoFormatExtension({photoFormat,uiConfiguration={},i18n}){
 const policy=createUiAvailability(uiConfiguration);
 return function extension(doc,{units={x:n=>n,y:n=>n}}={}){
  if(!photoFormat||policy.hidden(BROWSER_PHOTO_FORMAT_CONTROL))return null;
  const node=doc.createElement('div'),label=doc.createElement('label'),text=doc.createElement('span'),select=doc.createElement('select');
  node.dataset.portPhotoFormat='true';node.dataset.nativeDialogClient='true';Object.assign(node.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'1'});
  Object.assign(label.style,{position:'absolute',left:`${units.x(15)}px`,top:`${units.y(125)}px`,width:`${units.x(167)}px`,height:`${units.y(14)}px`,display:'flex',alignItems:'center',boxSizing:'border-box',pointerEvents:'auto'});
  text.textContent=i18n.t('photo.format');Object.assign(text.style,{width:`${units.x(51)}px`,flex:'none'});
  select.className='nd-combo';select.setAttribute('aria-label',i18n.t('photo.format'));Object.assign(select.style,{flex:'1',minWidth:'0',height:'100%'});
  for(const format of BROWSER_PHOTO_FORMATS){const option=doc.createElement('option');option.value=format;option.textContent=i18n.t('photo.format.'+format);select.appendChild(option);}
  const update=()=>{select.value=photoFormat.format;};update();select.disabled=!policy.allowed(BROWSER_PHOTO_FORMAT_CONTROL);
  select.addEventListener('change',()=>{if(policy.allowed(BROWSER_PHOTO_FORMAT_CONTROL)&&BROWSER_PHOTO_FORMATS.includes(select.value))photoFormat.set(select.value);update();});
  const stop=photoFormat.subscribe(update);label.appendChild(text);label.appendChild(select);node.appendChild(label);
  node.focusable=()=>select.disabled?[]:[select];node.finish=()=>stop();return node;
 };
}
// The dialog's Auto Save Photos box reads "(Turn this Off in General Options)"; General Options no
// longer shows it (the dialog and the Case's camera options tab own it), so the port shows the box's
// name alone. Only the parsed template's title changes; ids, styles and the procedure are the original's.
export function browserPhotoDialogLayout(template,i18n){return{...template,controls:template.controls.map(c=>c.id===0x41b?{...c,title:i18n.t('photo.autoSave')}:c)};}
