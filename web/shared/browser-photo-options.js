import {classicLabel} from './browser-classic-dialog-style.js';
import {createUiAvailability} from './ui-availability.js';
import {browserPictureGalleryKeys} from './browser-application-menu-platform.js';
// The camera's kept choices, shared by both games (Petz 5: the Petz Photo dialog's boxes, browser-photo-format-settings.js;
// Oddballz: its Photo dialog's boxes, oddballz/photo-page.js). Each game passes its own storage, so the keys below
// name a choice inside that game's own names (Oddballz prefixes every key with "oddballz.": oddballz/storage.js).
// Camera photos and postcards are always stored as JPEG XL. Old format preferences
// no longer affect capture; the gallery still exports other formats. toys (on by default) and transparent
// (off by default): the Petz Photo dialog's Toyz and Transparent boxes. Only a choice is written.
// background (off by default) is the Background box of a game whose program keeps no such option: Oddballz's (Petz 5's
// box is the original dialog's own, kept by the game). It is not part of store() and snapshot().
// autoSave (off by default) is the Auto Save Photos box of a game whose program keeps no such option: Babyz's
// (babyz/camera.mjs). It is not part of store() and snapshot().
// nameTags (off by default): the Name tags box of both games (shared/browser-name-tags.js); a photo has the animals'
// name tags only while it is ticked. Part of store() and snapshot(), as Petz 5's worker takes the photo.
export const BROWSER_PHOTO_FORMAT_KEY='petz-port.photo-format',BROWSER_PHOTO_TOYS_KEY='petz-port.photo-toys',BROWSER_PHOTO_TRANSPARENT_KEY='petz-port.photo-transparent',BROWSER_PHOTO_BACKGROUND_KEY='petz-port.photo-background',BROWSER_PHOTO_NAME_TAGS_KEY='petz-port.photo-name-tags',BROWSER_PHOTO_AUTO_SAVE_KEY='petz-port.photo-auto-save';
export const BROWSER_PHOTO_FORMATS=Object.freeze(['jxl']),BROWSER_PHOTO_ALPHA_FORMATS=Object.freeze(['jxl']);
// store(key, text) takes a stored value by its key and snapshot() answers the two boxes as stored texts by key: how
// the game's worker and the page, which owns the storage, keep each other's copy (browser-native-application-host.js).
export function createBrowserPhotoFormatSettings({storage=null}={}){
 const format='jxl';let toys=true,transparent=false,background=false,nameTags=false,autoSave=false;
 const read=key=>{try{return storage?.getItem(key);}catch{return null;}},write=(key,value)=>{try{storage?.setItem(key,value);}catch{}};
 if(read(BROWSER_PHOTO_TOYS_KEY)==='false')toys=false;if(read(BROWSER_PHOTO_TRANSPARENT_KEY)==='true')transparent=true;if(read(BROWSER_PHOTO_BACKGROUND_KEY)==='true')background=true;if(read(BROWSER_PHOTO_NAME_TAGS_KEY)==='true')nameTags=true;if(read(BROWSER_PHOTO_AUTO_SAVE_KEY)==='true')autoSave=true;
 const listeners=new Set(),tell=()=>{for(const listener of listeners)listener(format);};
 function set(value){
  if(!BROWSER_PHOTO_FORMATS.includes(value))throw TypeError('Unsupported photo format.');
  return format;
 }
 function setToys(value){value=value===true;if(value===toys)return;toys=value;write(BROWSER_PHOTO_TOYS_KEY,String(value));tell();}
 function setTransparent(value){value=value===true;if(value===transparent)return;transparent=value;write(BROWSER_PHOTO_TRANSPARENT_KEY,String(value));tell();}
 function setBackground(value){value=value===true;if(value===background)return;background=value;write(BROWSER_PHOTO_BACKGROUND_KEY,String(value));tell();}
 function setNameTags(value){value=value===true;if(value===nameTags)return;nameTags=value;write(BROWSER_PHOTO_NAME_TAGS_KEY,String(value));tell();}
 function setAutoSave(value){value=value===true;if(value===autoSave)return;autoSave=value;write(BROWSER_PHOTO_AUTO_SAVE_KEY,String(value));tell();}
 return Object.freeze({get format(){return format;},get toys(){return toys;},get transparent(){return transparent;},get background(){return background;},get nameTags(){return nameTags;},get autoSave(){return autoSave;},set,setToys,setTransparent,setBackground,setNameTags,setAutoSave,
  store(key,value){if(key===BROWSER_PHOTO_TOYS_KEY)setToys(value==='true');else if(key===BROWSER_PHOTO_TRANSPARENT_KEY)setTransparent(value==='true');else if(key===BROWSER_PHOTO_NAME_TAGS_KEY)setNameTags(value==='true');else set(value);},
  snapshot:()=>({[BROWSER_PHOTO_TOYS_KEY]:String(toys),[BROWSER_PHOTO_TRANSPARENT_KEY]:String(transparent),[BROWSER_PHOTO_NAME_TAGS_KEY]:String(nameTags)}),
  subscribe(listener){if(typeof listener!=='function')throw TypeError('Photo format listener must be a function.');listeners.add(listener);return()=>listeners.delete(listener);}});
}
export const BROWSER_PHOTO_FORMAT_CONTROL='photo.format',BROWSER_PHOTO_TOYS_CONTROL='photo.toys',BROWSER_PHOTO_TRANSPARENT_CONTROL='photo.transparent',BROWSER_PHOTO_GALLERY_CONTROL='photo.gallery',BROWSER_PHOTO_BACKGROUND_CONTROL='photo.background',BROWSER_PHOTO_NAME_TAGS_CONTROL='photo.name_tags';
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
// - Background, only where places names one (Oddballz's Photo dialog, oddballz/photo-page.js, whose original has no
//   such box; it passes BROWSER_PHOTO_DIALOG.places whole): the box Petz 5's dialog has of its own (0x41f), with its name (photo.background, without the "&") and
//   its meaning, kept by the settings (photoFormat.background). Transparent follows it as it follows Petz 5's box.
// - Name tags (photo.name_tags; in Petz 5 beside Transparent): ticked, a photo has the name tags of the animals in it
//   (shared/browser-name-tags.js), whatever the game's own name tag option says; unticked, as it is at first, a
//   photo is what it was before the tags existed.
// shortcutEvent(event): the game's test for its camera key (with keybinds), which then takes a photo inside the dialog.
// The Photo dialog's layout, one definition for both games (Oddballz's window matches Petz 5's): the
// client area and each control's place in dialog units of the dialog font, MS Sans Serif 8.
// - note, camera, take, next, all, postcards and photo are Petz 5's dialog 135 as its resource has it (the size line
//   0x455, the camera picture's frame 0x51e, Take Another Photo 0x41c, Take Other Petz Photo 0x41d, Take Both Petz Photo
//   0x41e, Postcards 0x4f3, the photo's frame 0x456). Petz 5 lays these out from the original template itself; the
//   numbers here are that template's (tests/oddballz/oddballz-photo-shared-options.test.mjs compares them with the resource).
// - background is the dialog's own box 0x41f at the width Petz 5 shows it (petz/browser-photo-format-settings.js's
//   browserPhotoDialogLayout reads it here); toys, transparent, nameTags and gallery are the port's controls below.
// Oddballz's Photo dialog is laid out from all of them (oddballz/classic-dialogs.js).
export const BROWSER_PHOTO_DIALOG=Object.freeze({width:375,height:191,places:Object.freeze({note:[75,4,177,20],camera:[5,27,51,49],take:[66,27,116,15],next:[66,53,116,15],all:[66,79,116,15],postcards:[66,106,116,15],photo:[189,27,177,117],
 background:[15,143,70,16],toys:[90,143,90,16],transparent:[15,160,72,16],nameTags:[90,160,90,16],gallery:[287,158,66,18]})});
const {toys:TOYS_PLACE,transparent:TRANSPARENT_PLACE,nameTags:NAME_TAGS_PLACE,gallery:GALLERY_PLACE}=BROWSER_PHOTO_DIALOG.places,PETZ_PHOTO_PLACES=Object.freeze({toys:TOYS_PLACE,transparent:TRANSPARENT_PLACE,nameTags:NAME_TAGS_PLACE,gallery:GALLERY_PLACE});
export function createBrowserPhotoDialogControls({photoFormat,uiConfiguration={},i18n,gallery=null,keybinds=null,shortcutEvent=null,places=PETZ_PHOTO_PLACES}){
 const policy=createUiAvailability(uiConfiguration);
 return function extension(doc,{units={x:n=>n,y:n=>n}}={}){
  if(!photoFormat)return null;
  const shown=key=>!policy.hidden(key),backdrop=Boolean(places.background)&&shown(BROWSER_PHOTO_BACKGROUND_CONTROL)&&typeof photoFormat.setBackground==='function',toys=shown(BROWSER_PHOTO_TOYS_CONTROL)&&typeof photoFormat.setToys==='function',transparent=shown(BROWSER_PHOTO_TRANSPARENT_CONTROL)&&typeof photoFormat.setTransparent==='function',tags=Boolean(places.nameTags)&&shown(BROWSER_PHOTO_NAME_TAGS_CONTROL)&&typeof photoFormat.setNameTags==='function',opens=typeof gallery==='function'&&browserPictureGalleryKeys().every(policy.allowed)&&shown(BROWSER_PHOTO_GALLERY_CONTROL);
  if(!backdrop&&!toys&&!transparent&&!tags&&!opens&&!keybinds)return null;
  const node=doc.createElement('div'),controls=[];let clearBox=null,clearText=null,background=()=>false;
  node.dataset.portPhotoFormat='true';node.dataset.nativeDialogClient='true';Object.assign(node.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'1'});
  const place=(element,x,y,w,h)=>Object.assign(element.style,{position:'absolute',left:`${units.x(x)}px`,top:`${units.y(y)}px`,width:`${units.x(w)}px`,height:`${units.y(h)}px`,boxSizing:'border-box',pointerEvents:'auto'});
  const check=(name,key,x,y,w,h,change)=>{
   const label=doc.createElement('label'),box=doc.createElement('input'),text=doc.createElement('span');label.dataset.photoControl=name;
   const caption=classicLabel(i18n.t('photo.'+name));box.type='checkbox';box.setAttribute('aria-label',caption);text.textContent=caption;
   place(label,x,y,w,h);Object.assign(label.style,{display:'flex',alignItems:'center',gap:'4px'});
   box.addEventListener('change',()=>{if(policy.allowed(key)&&!box.disabled)change(box.checked);update();});
   label.appendChild(box);label.appendChild(text);node.appendChild(label);controls.push(box);return{box,text};
  };
  const backdropBox=backdrop?check('background',BROWSER_PHOTO_BACKGROUND_CONTROL,...places.background,value=>photoFormat.setBackground(value)).box:null;
  if(backdropBox){backdropBox.disabled=!policy.allowed(BROWSER_PHOTO_BACKGROUND_CONTROL);background=()=>photoFormat.background;}
  const toysBox=toys?check('toys',BROWSER_PHOTO_TOYS_CONTROL,...places.toys,value=>photoFormat.setToys(value)).box:null;
  if(toysBox)toysBox.disabled=!policy.allowed(BROWSER_PHOTO_TOYS_CONTROL);
  if(transparent)({box:clearBox,text:clearText}=check('transparent',BROWSER_PHOTO_TRANSPARENT_CONTROL,...places.transparent,value=>photoFormat.setTransparent(value)));
  const tagsBox=tags?check('nameTags',BROWSER_PHOTO_NAME_TAGS_CONTROL,...places.nameTags,value=>photoFormat.setNameTags(value)).box:null;
  if(tagsBox)tagsBox.disabled=!policy.allowed(BROWSER_PHOTO_NAME_TAGS_CONTROL);
  if(opens){
   const button=doc.createElement('button');button.type='button';button.className='nd-push';button.dataset.photoControl='gallery';button.textContent=i18n.t('photo.gallery');
   place(button,...places.gallery);button.disabled=!policy.allowed(BROWSER_PHOTO_GALLERY_CONTROL);
   button.addEventListener('click',()=>{if(!button.disabled)gallery(button);});node.appendChild(button);controls.push(button);
  }
  function update(){
   if(backdropBox)backdropBox.checked=photoFormat.background;
   if(toysBox)toysBox.checked=photoFormat.toys;
   if(tagsBox)tagsBox.checked=photoFormat.nameTags;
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
