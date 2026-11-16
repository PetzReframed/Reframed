import {createUiAvailability} from './ui-availability.js';
import {browserPictureGalleryKeys} from './browser-application-menu-platform.js';
// The camera's port settings, kept per browser. format: the file format of saved photos and postcards, JPEG XL unless
// the player has chosen another (a choice made before JPEG XL was offered stays). toys (on by default) and transparent
// (off by default): the Petz Photo dialog's Toyz and Transparent boxes (below). Only a choice is written.
export const BROWSER_PHOTO_FORMAT_KEY='petz-port.photo-format',BROWSER_PHOTO_TOYS_KEY='petz-port.photo-toys',BROWSER_PHOTO_TRANSPARENT_KEY='petz-port.photo-transparent';
export const BROWSER_PHOTO_FORMATS=Object.freeze(['jxl','bmp','gif','png']),BROWSER_PHOTO_ALPHA_FORMATS=Object.freeze(['jxl','png']);
export const BROWSER_PHOTO_FORMAT_CONTROL='photo.format',BROWSER_PHOTO_TOYS_CONTROL='photo.toys',BROWSER_PHOTO_TRANSPARENT_CONTROL='photo.transparent',BROWSER_PHOTO_GALLERY_CONTROL='photo.gallery';
// store(key, text) takes a stored value by its key and snapshot() answers the two boxes as stored texts by key: how
// the game's worker and the page, which owns the storage, keep each other's copy (browser-native-application-host.js).
export function createBrowserPhotoFormatSettings({storage=null}={}){
 let format='jxl',toys=true,transparent=false;
 const read=key=>{try{return storage?.getItem(key);}catch{return null;}},write=(key,value)=>{try{storage?.setItem(key,value);}catch{}};
 {const stored=read(BROWSER_PHOTO_FORMAT_KEY);if(BROWSER_PHOTO_FORMATS.includes(stored))format=stored;}
 if(read(BROWSER_PHOTO_TOYS_KEY)==='false')toys=false;if(read(BROWSER_PHOTO_TRANSPARENT_KEY)==='true')transparent=true;
 const listeners=new Set(),tell=()=>{for(const listener of listeners)listener(format);};
 function set(value){
  if(!BROWSER_PHOTO_FORMATS.includes(value))throw TypeError('Unsupported photo format.');
  const changed=value!==format;format=value;write(BROWSER_PHOTO_FORMAT_KEY,value);if(changed)tell();return format;
 }
 function setToys(value){value=value===true;if(value===toys)return;toys=value;write(BROWSER_PHOTO_TOYS_KEY,String(value));tell();}
 function setTransparent(value){value=value===true;if(value===transparent)return;transparent=value;write(BROWSER_PHOTO_TRANSPARENT_KEY,String(value));tell();}
 return Object.freeze({get format(){return format;},get toys(){return toys;},get transparent(){return transparent;},set,setToys,setTransparent,
  store(key,value){if(key===BROWSER_PHOTO_TOYS_KEY)setToys(value==='true');else if(key===BROWSER_PHOTO_TRANSPARENT_KEY)setTransparent(value==='true');else set(value);},
  snapshot:()=>({[BROWSER_PHOTO_TOYS_KEY]:String(toys),[BROWSER_PHOTO_TRANSPARENT_KEY]:String(transparent)}),
  subscribe(listener){if(typeof listener!=='function')throw TypeError('Photo format listener must be a function.');listeners.add(listener);return()=>listeners.delete(listener);}});
}
// The port's controls in the Petz Photo dialog 135 (procedure 417d50), drawn as the dialog's own, placed in dialog units:
// - Format, in the free band between Postcards and the option boxes, the select aligned with the Take buttons;
// - Toyz, beside the dialog's own Background box (browserPhotoDialogLayout): unticked, a photo leaves toys out;
// - Transparent, where Auto Save Photos was: a photo without background keeps nothing where nothing is drawn. It
//   needs Background unticked and Format JPEG XL or PNG (the formats here that carry it, BROWSER_PHOTO_ALPHA_FORMATS),
//   and is greyed, with the reason as its tooltip, while either is otherwise;
// - Gallery, where Cancel was: opens the Picture Gallery (gallery()), over the dialog, which stays.
// A change is kept at once and applies to the next photo; the dialog has no Save or Cancel (browserPhotoDialogLayout).
// A deployment can hide or disable each (photo.format, photo.toys, photo.transparent,
// photo.gallery, or all with photo); Gallery also follows the gallery's own keys (browserPictureGalleryKeys).
export function createBrowserPhotoFormatExtension({photoFormat,uiConfiguration={},i18n,gallery=null}){
 const policy=createUiAvailability(uiConfiguration);
 return function extension(doc,{units={x:n=>n,y:n=>n}}={}){
  if(!photoFormat)return null;
  const shown=key=>!policy.hidden(key),formats=shown(BROWSER_PHOTO_FORMAT_CONTROL),toys=shown(BROWSER_PHOTO_TOYS_CONTROL)&&typeof photoFormat.setToys==='function',transparent=shown(BROWSER_PHOTO_TRANSPARENT_CONTROL)&&typeof photoFormat.setTransparent==='function',opens=typeof gallery==='function'&&browserPictureGalleryKeys().every(policy.allowed)&&shown(BROWSER_PHOTO_GALLERY_CONTROL);
  if(!formats&&!toys&&!transparent&&!opens)return null;
  const node=doc.createElement('div'),controls=[];let select=null,clearBox=null,clearText=null,background=()=>false;
  node.dataset.portPhotoFormat='true';node.dataset.nativeDialogClient='true';Object.assign(node.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'1'});
  const place=(element,x,y,w,h)=>Object.assign(element.style,{position:'absolute',left:`${units.x(x)}px`,top:`${units.y(y)}px`,width:`${units.x(w)}px`,height:`${units.y(h)}px`,boxSizing:'border-box',pointerEvents:'auto'});
  if(formats){
   const label=doc.createElement('label'),text=doc.createElement('span');select=doc.createElement('select');label.dataset.photoControl='format';
   place(label,15,125,167,14);Object.assign(label.style,{display:'flex',alignItems:'center'});
   text.textContent=i18n.t('photo.format');Object.assign(text.style,{width:`${units.x(51)}px`,flex:'none'});
   select.className='nd-combo';select.setAttribute('aria-label',i18n.t('photo.format'));Object.assign(select.style,{flex:'1',minWidth:'0',height:'100%'});
   for(const format of BROWSER_PHOTO_FORMATS){const option=doc.createElement('option');option.value=format;option.textContent=i18n.t('photo.format.'+format);select.appendChild(option);}
   select.disabled=!policy.allowed(BROWSER_PHOTO_FORMAT_CONTROL);
   select.addEventListener('change',()=>{if(policy.allowed(BROWSER_PHOTO_FORMAT_CONTROL)&&BROWSER_PHOTO_FORMATS.includes(select.value))photoFormat.set(select.value);update();});
   label.appendChild(text);label.appendChild(select);node.appendChild(label);controls.push(select);
  }
  const check=(name,key,x,y,w,h,change)=>{
   const label=doc.createElement('label'),box=doc.createElement('input'),text=doc.createElement('span');label.dataset.photoControl=name;
   box.type='checkbox';box.setAttribute('aria-label',i18n.t('photo.'+name));text.textContent=i18n.t('photo.'+name);
   place(label,x,y,w,h);Object.assign(label.style,{display:'flex',alignItems:'center',gap:'4px'});
   box.addEventListener('change',()=>{if(policy.allowed(key)&&!box.disabled)change(box.checked);update();});
   label.appendChild(box);label.appendChild(text);node.appendChild(label);controls.push(box);return{box,text};
  };
  const toysBox=toys?check('toys',BROWSER_PHOTO_TOYS_CONTROL,90,143,90,16,value=>photoFormat.setToys(value)).box:null;
  if(toysBox)toysBox.disabled=!policy.allowed(BROWSER_PHOTO_TOYS_CONTROL);
  if(transparent)({box:clearBox,text:clearText}=check('transparent',BROWSER_PHOTO_TRANSPARENT_CONTROL,15,160,100,16,value=>photoFormat.setTransparent(value)));
  if(opens){
   const button=doc.createElement('button');button.type='button';button.className='nd-push';button.dataset.photoControl='gallery';button.textContent=i18n.t('photo.gallery');
   place(button,287,158,66,18);button.disabled=!policy.allowed(BROWSER_PHOTO_GALLERY_CONTROL);
   button.addEventListener('click',()=>{if(!button.disabled)gallery();});node.appendChild(button);controls.push(button);
  }
  function update(){
   if(select)select.value=photoFormat.format;if(toysBox)toysBox.checked=photoFormat.toys;
   if(clearBox){const usable=!background()&&BROWSER_PHOTO_ALPHA_FORMATS.includes(photoFormat.format);clearBox.checked=photoFormat.transparent;clearBox.disabled=!usable||!policy.allowed(BROWSER_PHOTO_TRANSPARENT_CONTROL);clearText.className=usable?'':'nd-disabled';const why=usable?'':i18n.t('photo.transparent.why');clearBox.title=why;clearText.title=why;}
  }
  update();const stop=photoFormat.subscribe(update);
  // The dialog's own Background box (0x41f) decides whether Transparent can apply: read when the dialog is built and at each press of it.
  node.mount=({control})=>{const own=control?.(0x41f);if(!own)return;background=()=>own.getAttribute('aria-checked')==='true';own.addEventListener('click',()=>update());update();};
  node.focusable=()=>controls.filter(c=>!c.disabled);node.finish=()=>stop();return node;
 };
}
// The dialog's template as the port shows it (only the parsed template's copy changes; ids, styles and the procedure
// are the original's): the Auto Save Photos box 0x41b, Save (1) and Cancel (2) are not shown (every photo is kept as it
// is taken and each box is stored as it is marked: native-photo-dialog.js; the close box closes the dialog), and
// Include Background In Photo 0x41f is named Background and is as wide as its name, leaving room for Toyz.
export function browserPhotoDialogLayout(template,i18n){return{...template,controls:template.controls.map(c=>c.id===0x41b||c.id===1||c.id===2?{...c,style:(c.style&~0x10000000)>>>0}:c.id===0x41f?{...c,title:i18n.t('photo.background'),width:70}:c)};}
