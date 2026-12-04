import {createBrowserI18n} from '../shared/browser-i18n.js';
import {browserRefusalText} from '../shared/browser-refusal.js';
import {BROWSER_PICTURE_MAX_BYTES,validateBrowserPicture} from './browser-picture-storage.js';
import {installFilePickerStyle,browserCaptionMove,browserDialogInGameArea} from '../shared/browser-classic-dialog-style.js';
import {browserPictureKind,browserPngToBmp,browserPictureRgbaBmp} from '../shared/browser-picture-png.js';

// Normalize imported art for the existing native 24-bit bitmap decoder. The
// row width is aligned by repeating the final column, without stretching it.
// A PNG or a JPEG XL file (port additions) is first converted to the BMP the game
// writes for a photo and then normalized exactly as that BMP.
const REFUSALS={size:'picturePicker.sizeLimit',dimensions:'picturePicker.dimensionsLimit',animated:'picturePicker.animated'};
// A PNG the player chose for one of the game's picture readers (the frame here and Postcards'
// Browse For Picture, browser-open-file-picker.js) as the BMP the game writes for a photo
// (browser-picture-png.js); null for any other file. A .png that is not a PNG, or a PNG under
// another name, is refused, as is a PNG the converter refuses, with the picker's messages.
export function browserPictureFromPng(bytes,name,i18n=createBrowserI18n()){
 const png=/\.png$/i.test(name??''),kind=browserPictureKind(bytes);if(!png&&kind!=='png')return null;
 if(!png||kind!=='png')throw Error(i18n.t('picturePicker.unreadable'));
 try{return browserPngToBmp(bytes);}catch(error){throw Error(i18n.t(REFUSALS[error.reason]??'picturePicker.unreadable'));}
}
// The same for a JPEG XL file (also the Picture Gallery's Add pictures...): decoded in the picture keeper's codec worker
// (browserPictureJxlChosen, browser-picture-jxl.js), its alpha composited on white as a PNG's (browserPictureRgbaBmp).
// A .jxl that is not JPEG XL, or JPEG XL under another name, is refused, as is a file the reader refuses, with the
// picker's messages; an error that is not the file's (the codec could not run) is passed on as it is. keeper: the
// page's (browser-picture-keep.js), whose module loads when the first JPEG XL file comes.
export async function browserPictureFromJxl(bytes,name,i18n=createBrowserI18n(),keeper=null){
 const named=/\.jxl$/i.test(name??''),kind=browserPictureKind(bytes);if(!named&&kind!=='jxl')return null;
 if(!named||kind!=='jxl')throw Error(i18n.t('picturePicker.unreadable'));
 let picture;try{picture=await(keeper??(await import('../shared/browser-picture-keep.js')).browserPictureKeeper()).chosen(bytes);}catch(error){if(!error?.reason)throw error;throw Error(i18n.t(REFUSALS[error.reason]??'picturePicker.unreadable'));}
 return browserPictureRgbaBmp(picture.width,picture.height,picture.rgba);
}
// keeper: for a JPEG XL file (browserPictureFromJxl). A JPEG XL file may be smaller than a BMP's header.
export async function normalizeBrowserPicture(file,view,i18n=createBrowserI18n(),keeper=null){
 return (await readBrowserPictureSelection(file,view,i18n,keeper,false)).picture;
}
export async function readBrowserPictureSelection(file,view,i18n=createBrowserI18n(),keeper=null,keepOriginal=true){
 if(!file||file.size<(/\.jxl$/i.test(file.name??'')?1:54)||file.size>BROWSER_PICTURE_MAX_BYTES)throw Error(i18n.t('picturePicker.sizeLimit'));
 let source=new Uint8Array(await file.arrayBuffer());
 const upload=keepOriginal&&browserPictureKind(source)==='bmp'?{name:file.name,bytes:source}:null;
 const converted=browserPictureFromPng(source,file.name,i18n)??await browserPictureFromJxl(source,file.name,i18n,keeper);
 if(converted)source=converted;
 const d=new DataView(source.buffer);
 const w=d.getInt32(18,true),h=Math.abs(d.getInt32(22,true));
 if(d.getUint16(0,true)!==0x4d42||d.getUint32(14,true)<40||w<=0||h<=0||w>4096||h>4096||Math.ceil(w/4)*4*h>4194304)throw Error(i18n.t('picturePicker.dimensionsLimit'));
 // The owned PNG/JXL encoder already wrote the frame format when no columns need extending.
 if(converted&&w%4===0){validateBrowserPicture(converted);return {picture:converted,upload};}
 if(converted)file=new view.Blob([source],{type:'image/bmp'});
 const image=await view.createImageBitmap(file);
 try{
  if(image.width!==w||image.height!==h)throw Error(i18n.t('picturePicker.dimensionsMismatch'));
  const width=Math.ceil(w/4)*4,canvas=view.document.createElement('canvas');canvas.width=width;canvas.height=h;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,width,h);ctx.drawImage(image,0,0);if(width>w)ctx.drawImage(image,w-1,0,1,h,w,0,width-w,h);
  const pixels=ctx.getImageData(0,0,width,h).data,bytes=new Uint8Array(54+width*h*3),out=new DataView(bytes.buffer);out.setUint16(0,0x4d42,true);out.setUint32(2,bytes.length,true);out.setUint32(10,54,true);out.setUint32(14,40,true);out.setInt32(18,width,true);out.setInt32(22,h,true);out.setUint16(26,1,true);out.setUint16(28,24,true);out.setUint32(34,width*h*3,true);
  for(let y=0;y<h;y++)for(let x=0;x<width;x++){const from=(y*width+x)*4,to=54+((h-y-1)*width+x)*3;bytes[to]=pixels[from+2];bytes[to+1]=pixels[from+1];bytes[to+2]=pixels[from];}
  validateBrowserPicture(bytes);return {picture:bytes,upload};
 }finally{image.close();}
}

// The caption moves the dialog inside area, the game area (browserCaptionMove). Use picture answers {picture, upload}:
// the normalized BMP the game reads and, for a BMP file, the file as the player chose it ({name, bytes}; null for a
// PNG or a JPEG XL file), which the picture store keeps to give back when it is not the same bytes (browser-picture-storage.js).
// gallery(): the Picture Gallery as a picker (browser-picture-gallery-panel.js choose), answering a stored picture's BMP as
// the frame reads it, or null; its button (Picture Gallery...) is there when it is given. Why it does not take a file
// is said in its status line: the picture store's refusal in the page's words (../shared/browser-refusal.js), the
// picker's own refusal and a decoder's error as their message.
export function createBrowserPicturePicker({container,area=container,i18n=createBrowserI18n(),gallery=null}){
 const doc=container.ownerDocument,view=doc.defaultView,{t}=i18n;let active=null;
 function open(intent){
  if(intent?.kind!=='open-picture'||active)throw Error('Picture picker requires one active picture request.');
  const previous=doc.activeElement,dialog=doc.createElement('dialog'),title=doc.createElement('h2'),body=doc.createElement('div'),label=doc.createElement('label'),input=doc.createElement('input'),status=doc.createElement('p'),buttons=doc.createElement('div'),use=doc.createElement('button'),cancel=doc.createElement('button');
  installFilePickerStyle(doc);dialog.dataset.nativeFilePicker='picture';dialog.className='nd-window nd-frame3';title.className='nd-caption';title.id='native-picture-title';title.textContent=t('picturePicker.title');dialog.setAttribute('aria-labelledby',title.id);body.className='nd-msg-body';body.style.display='block';label.textContent=t('picturePicker.file');input.type='file';input.accept='.bmp,.png,.jxl,image/bmp,image/png,image/jxl';label.append(input);status.setAttribute('role','status');status.textContent=t('picturePicker.choose');buttons.className='nd-msg-buttons';use.type=cancel.type='button';use.className=cancel.className='nd-push';use.textContent=t('picturePicker.use');use.disabled=true;cancel.textContent=t('picturePicker.cancel');buttons.append(use,cancel);body.append(label,status);dialog.append(title,body,buttons);browserCaptionMove(title,dialog,{area:()=>area});container.append(dialog);
  return new Promise((resolve,reject)=>{active=dialog;let selected=null,version=0;const finish=value=>{if(active!==dialog)return;active=null;version++;dialog.close();dialog.remove();if(previous?.isConnected)previous.focus();resolve(value);};
   input.addEventListener('change',async()=>{const current=++version;selected=null;use.disabled=true;const file=input.files?.[0];if(!file)return;status.textContent=t('picturePicker.reading');try{const result=await readBrowserPictureSelection(file,view,i18n);if(active!==dialog||current!==version)return;selected=result;status.textContent=file.name;use.disabled=false;}catch(error){if(active===dialog&&current===version)status.textContent=browserRefusalText(error,t);}});
   use.addEventListener('click',()=>{if(selected)finish(selected);});
   if(gallery){const stored=doc.createElement('button');stored.type='button';stored.className='nd-push';stored.textContent=t('picturePicker.gallery');stored.dataset.pictureGallery='';buttons.prepend(stored);
    stored.addEventListener('click',async()=>{if(active!==dialog)return;dialog.close();let picture=null;try{picture=await gallery();}catch{}if(active!==dialog)return;if(picture)finish({picture,upload:null});else{dialog.showModal();browserDialogInGameArea(dialog,()=>area);stored.focus();}});}cancel.addEventListener('click',()=>finish(null));dialog.addEventListener('cancel',event=>{event.preventDefault();finish(null);});try{dialog.showModal();browserDialogInGameArea(dialog,()=>area);input.focus();}catch(error){active=null;dialog.remove();reject(error);}
  });
 }
 return{open};
}
