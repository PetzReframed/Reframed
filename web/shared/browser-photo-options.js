import {createUiAvailability} from './ui-availability.js';
import {browserPictureGalleryKeys} from './browser-application-menu-platform.js';
// The camera's kept choices, shared by both games (Petz 5: the Petz Photo dialog's boxes, browser-photo-format-settings.js;
// Oddballz: its Photo dialog's Toyz box, oddballz/photo-page.js). Each game passes its own storage, so the keys below
// name a choice inside that game's own names (Oddballz prefixes every key with "oddballz.": oddballz/storage.js).
// Camera photos and postcards are always stored as JPEG XL. Old format preferences
// no longer affect capture; the gallery still exports other formats. toys (on by default) and transparent
// (off by default): the Petz Photo dialog's Toyz and Transparent boxes. Only a choice is written.
export const BROWSER_PHOTO_FORMAT_KEY='petz-port.photo-format',BROWSER_PHOTO_TOYS_KEY='petz-port.photo-toys',BROWSER_PHOTO_TRANSPARENT_KEY='petz-port.photo-transparent';
export const BROWSER_PHOTO_FORMATS=Object.freeze(['jxl']),BROWSER_PHOTO_ALPHA_FORMATS=Object.freeze(['jxl']);
// store(key, text) takes a stored value by its key and snapshot() answers the two boxes as stored texts by key: how
// the game's worker and the page, which owns the storage, keep each other's copy (browser-native-application-host.js).
export function createBrowserPhotoFormatSettings({storage=null}={}){
 const format='jxl';let toys=true,transparent=false;
 const read=key=>{try{return storage?.getItem(key);}catch{return null;}},write=(key,value)=>{try{storage?.setItem(key,value);}catch{}};
 if(read(BROWSER_PHOTO_TOYS_KEY)==='false')toys=false;if(read(BROWSER_PHOTO_TRANSPARENT_KEY)==='true')transparent=true;
 const listeners=new Set(),tell=()=>{for(const listener of listeners)listener(format);};
 function set(value){
  if(!BROWSER_PHOTO_FORMATS.includes(value))throw TypeError('Unsupported photo format.');
  return format;
 }
 function setToys(value){value=value===true;if(value===toys)return;toys=value;write(BROWSER_PHOTO_TOYS_KEY,String(value));tell();}
 function setTransparent(value){value=value===true;if(value===transparent)return;transparent=value;write(BROWSER_PHOTO_TRANSPARENT_KEY,String(value));tell();}
 return Object.freeze({get format(){return format;},get toys(){return toys;},get transparent(){return transparent;},set,setToys,setTransparent,
  store(key,value){if(key===BROWSER_PHOTO_TOYS_KEY)setToys(value==='true');else if(key===BROWSER_PHOTO_TRANSPARENT_KEY)setTransparent(value==='true');else set(value);},
  snapshot:()=>({[BROWSER_PHOTO_TOYS_KEY]:String(toys),[BROWSER_PHOTO_TRANSPARENT_KEY]:String(transparent)}),
  subscribe(listener){if(typeof listener!=='function')throw TypeError('Photo format listener must be a function.');listeners.add(listener);return()=>listeners.delete(listener);}});
}
export const BROWSER_PHOTO_FORMAT_CONTROL='photo.format',BROWSER_PHOTO_TOYS_CONTROL='photo.toys',BROWSER_PHOTO_TRANSPARENT_CONTROL='photo.transparent',BROWSER_PHOTO_GALLERY_CONTROL='photo.gallery';
// The port's controls of a game's Photo dialog, the same code in both games, drawn as the dialog's own and placed in
// dialog units (places: each control's x, y, width, height; Petz 5's Petz Photo dialog 135, procedure 417d50, by default):
// - Toyz (in Petz 5 beside the dialog's own Background box, petz/browser-photo-format-settings.js's
//   browserPhotoDialogLayout): unticked, a photo leaves toys out;
// - Transparent, where Auto Save Photos was: a photo without background keeps nothing where nothing is drawn. It
//   needs Background unticked and is greyed, with the reason as its tooltip, while it is ticked;
// - Gallery, where Cancel was: opens the Picture Gallery (gallery(button)), over the dialog, which stays.
// A change is kept at once and applies to the next photo; the dialog has no Save or Cancel.
// A deployment can hide or disable each (photo.toys, photo.transparent,
// photo.gallery, or all with photo); Gallery also follows the gallery's own keys (browserPictureGalleryKeys).
// Oddballz's Photo dialog (oddballz/photo-page.js) has Toyz and Gallery; its photo has no mask, so it hides Transparent.
// shortcutEvent(event): the game's test for its camera key (with keybinds), which then takes a photo inside the dialog.
const PETZ_PHOTO_PLACES=Object.freeze({toys:[90,143,90,16],transparent:[15,160,100,16],gallery:[287,158,66,18]});
export function createBrowserPhotoDialogControls({photoFormat,uiConfiguration={},i18n,gallery=null,keybinds=null,shortcutEvent=null,places=PETZ_PHOTO_PLACES}){
 const policy=createUiAvailability(uiConfiguration);
 return function extension(doc,{units={x:n=>n,y:n=>n}}={}){
  if(!photoFormat)return null;
  const shown=key=>!policy.hidden(key),toys=shown(BROWSER_PHOTO_TOYS_CONTROL)&&typeof photoFormat.setToys==='function',transparent=shown(BROWSER_PHOTO_TRANSPARENT_CONTROL)&&typeof photoFormat.setTransparent==='function',opens=typeof gallery==='function'&&browserPictureGalleryKeys().every(policy.allowed)&&shown(BROWSER_PHOTO_GALLERY_CONTROL);
  if(!toys&&!transparent&&!opens&&!keybinds)return null;
  const node=doc.createElement('div'),controls=[];let clearBox=null,clearText=null,background=()=>false;
  node.dataset.portPhotoFormat='true';node.dataset.nativeDialogClient='true';Object.assign(node.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'1'});
  const place=(element,x,y,w,h)=>Object.assign(element.style,{position:'absolute',left:`${units.x(x)}px`,top:`${units.y(y)}px`,width:`${units.x(w)}px`,height:`${units.y(h)}px`,boxSizing:'border-box',pointerEvents:'auto'});
  const check=(name,key,x,y,w,h,change)=>{
   const label=doc.createElement('label'),box=doc.createElement('input'),text=doc.createElement('span');label.dataset.photoControl=name;
   box.type='checkbox';box.setAttribute('aria-label',i18n.t('photo.'+name));text.textContent=i18n.t('photo.'+name);
   place(label,x,y,w,h);Object.assign(label.style,{display:'flex',alignItems:'center',gap:'4px'});
   box.addEventListener('change',()=>{if(policy.allowed(key)&&!box.disabled)change(box.checked);update();});
   label.appendChild(box);label.appendChild(text);node.appendChild(label);controls.push(box);return{box,text};
  };
  const toysBox=toys?check('toys',BROWSER_PHOTO_TOYS_CONTROL,...places.toys,value=>photoFormat.setToys(value)).box:null;
  if(toysBox)toysBox.disabled=!policy.allowed(BROWSER_PHOTO_TOYS_CONTROL);
  if(transparent)({box:clearBox,text:clearText}=check('transparent',BROWSER_PHOTO_TRANSPARENT_CONTROL,...places.transparent,value=>photoFormat.setTransparent(value)));
  if(opens){
   const button=doc.createElement('button');button.type='button';button.className='nd-push';button.dataset.photoControl='gallery';button.textContent=i18n.t('photo.gallery');
   place(button,...places.gallery);button.disabled=!policy.allowed(BROWSER_PHOTO_GALLERY_CONTROL);
   button.addEventListener('click',()=>{if(!button.disabled)gallery(button);});node.appendChild(button);controls.push(button);
  }
  function update(){
   if(toysBox)toysBox.checked=photoFormat.toys;
   if(clearBox){const usable=!background()&&BROWSER_PHOTO_ALPHA_FORMATS.includes(photoFormat.format);clearBox.checked=photoFormat.transparent;clearBox.disabled=!usable||!policy.allowed(BROWSER_PHOTO_TRANSPARENT_CONTROL);clearText.className=usable?'':'nd-disabled';const why=usable?'':i18n.t('photo.transparent.why');clearBox.title=why;clearText.title=why;}
  }
  update();const stop=photoFormat.subscribe(update);
  // The dialog's own Background box (0x41f) decides whether Transparent can apply: read when the dialog is built and at each press of it.
  let releaseShortcut=()=>{};
  node.mount=({control,element,interactive,activateDefault})=>{
   const own=control?.(0x41f);if(own){background=()=>own.getAttribute('aria-checked')==='true';own.addEventListener('click',()=>update());update();}
   if(keybinds&&shortcutEvent&&element){
    // Opening a photo moves focus into this modeless dialog. Its camera key
    // still takes a photo instead of toggling the focused checkbox or button.
    const mark=()=>{element.dataset.photoShortcut=keybinds.snapshot().photo??'';},keyboard=event=>{
     if(!shortcutEvent(event))return;
     event.preventDefault();event.stopPropagation();
     if(event.type==='keydown'&&!event.repeat&&interactive())activateDefault();
    };
    mark();const unsubscribe=keybinds.subscribe(mark);
    for(const name of['keydown','keyup'])element.addEventListener(name,keyboard,true);
    releaseShortcut=()=>{unsubscribe();delete element.dataset.photoShortcut;for(const name of['keydown','keyup'])element.removeEventListener(name,keyboard,true);};
   }
  };
  node.focusable=()=>controls.filter(c=>!c.disabled);node.finish=()=>{releaseShortcut();stop();};return node;
 };
}
