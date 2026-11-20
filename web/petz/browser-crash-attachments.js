// Optional crash evidence: canvas pixels, already committed game files and the game's own
// localStorage keys (settings, room contents, Case toys), as in the player backup.
// No native callback/save is performed and no other browser storage is read.
import {createBrowserI18n} from '../shared/browser-i18n.js';
const MiB=1024*1024,MAX_PIXELS=2*MiB;
const budget=(value,fallback)=>Number.isSafeInteger(value)&&value>0?value:fallback;
function base64(bytes){let text='';for(let i=0;i<bytes.length;i+=0x8000)text+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(text);}
async function openPersistedStores(view){
 const stores={};
 try{
  for(const[key,module,open]of[['pets','./browser-native-pet-storage.js','openBrowserNativePetStorage'],['playscenes','./browser-native-playscene-storage.js','openBrowserNativePlaysceneStorage'],['photos','../shared/browser-native-photo-storage.js','openBrowserNativePhotoStorage'],['uploads','./browser-native-upload-storage.js','openBrowserNativeUploadStorage']])stores[key]=await(await import(module))[open]();
  let storage=null;try{storage=view?.localStorage??null;}catch{}
  if(storage)stores.settings=(await import('./browser-player-backup.js')).createBrowserSettingsBackupStore(storage);
  return stores;
 }catch(error){for(const store of Object.values(stores))store.close();throw error;}
}
export function createBrowserCrashAttachments({document,configuration={},t=createBrowserI18n().t,openStores=()=>openPersistedStores(document?.defaultView),exportBackup=null}={}){
 const limits={screenshot:budget(configuration.maxScreenshotBytes,2*MiB),savedData:budget(configuration.maxSavedDataBytes,8*MiB),request:budget(configuration.maxRequestBytes,16*MiB)};
 const noCanvas=t('error.attachments.noCanvas');
 let preparing=false;let frozen=null,captureError=noCanvas;
 function dispose(){if(frozen){frozen.width=0;frozen.height=0;frozen=null;}}
 function capture(container){
  dispose();captureError=noCanvas;
  if(!configuration.screenshotEnabled)return{available:false,error:null};
  try{
   // The shot is the game as shown: inside the browser window and below the top of the page's game view (browser-game-area.js).
   const view=document.defaultView,rect=container.getBoundingClientRect(),left=Math.max(0,rect.left),top=Math.max(0,rect.top,container.closest?.('[data-game-view]')?.getBoundingClientRect().top??0),right=Math.min(view.innerWidth,rect.right),bottom=Math.min(view.innerHeight,rect.bottom),width=Math.ceil(right-left),height=Math.ceil(bottom-top);
   if(width<=0||height<=0)throw Error(captureError);
   if(!Number.isFinite(width*height))throw Error(t('error.attachments.dimensions'));
   const scale=Math.min(1,Math.sqrt(MAX_PIXELS/(width*height)),4096/width,4096/height);
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.floor(width*scale));canvas.height=Math.max(1,Math.floor(height*scale));const ctx=canvas.getContext('2d');if(!ctx)throw Error(t('error.attachments.captureUnavailable'));
   ctx.scale(scale,scale);let count=0;
   for(const source of container.querySelectorAll('canvas')){
    const r=source.getBoundingClientRect(),style=view.getComputedStyle(source);
    if(!source.width||!source.height||r.width<=0||r.height<=0||r.right<=left||r.bottom<=top||r.left>=right||r.top>=bottom||style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)continue;
    ctx.save();ctx.globalAlpha=Number(style.opacity)||1;ctx.drawImage(source,r.left-left,r.top-top,r.width,r.height);ctx.restore();count++;
   }
   if(!count){canvas.width=0;canvas.height=0;throw Error(captureError);}
   frozen=canvas;captureError=null;return{available:true,width:canvas.width,height:canvas.height,scale};
  }catch(error){captureError=String(error?.message??error);return{available:false,error:captureError};}
 }
 async function prepare({screenshot=false,savedData=false}={}, {signal}={}){
  signal?.throwIfAborted();
  if(!screenshot&&!savedData)return{};
  if(preparing)throw Error(t('error.attachments.preparing'));
  preparing=true;try{
  signal?.throwIfAborted();const files={};
  if(screenshot){
   if(!configuration.screenshotEnabled)throw Error(t('error.attachments.screenshotDisabled'));
   if(!frozen)throw Error(captureError??t('error.attachments.screenshotUnavailable'));
   const source=frozen,blob=await new Promise((resolve,reject)=>{try{source.toBlob(value=>value?resolve(value):reject(Error(t('error.attachments.encoding'))),'image/png');}catch(error){reject(error);}});
   signal?.throwIfAborted();if(blob.size>limits.screenshot)throw Error(t('error.attachments.screenshotLimit',{bytes:blob.size,limit:limits.screenshot}));
   files.screenshot=blob;
  }
  if(savedData){
   if(!configuration.savedDataEnabled)throw Error(t('error.attachments.savedDataDisabled'));
   signal?.throwIfAborted();const stores=await openStores();
   try{signal?.throwIfAborted();const exportFile=exportBackup??(await import('./browser-player-backup.js')).exportBrowserPlayerBackup,resultFile=await exportFile({...stores,maxBytes:limits.savedData,maxFiles:2047,signal});
    signal?.throwIfAborted();if(resultFile.file.size>limits.savedData)throw Error(t('error.attachments.savedDataLimit',{bytes:resultFile.file.size,limit:limits.savedData}));
    files.savedData=resultFile.file;
   }finally{for(const store of Object.values(stores))store.close();}
  }
  signal?.throwIfAborted();
  // Base64 and these field names are ASCII and need no JSON escaping. Reject
  // an oversized attachment object before allocating a binary copy of either file.
  const keys=Object.keys(files);
  let bytes=2+Math.max(0,keys.length-1); // Braces and commas.
  for(const key of keys)bytes+=`"${key}":""`.length+4*Math.ceil(files[key].size/3);
  if(bytes>limits.request)throw Error(t('error.attachments.requestLimit',{bytes,limit:limits.request}));
  const result={};
  for(const key of keys){
   const buffer=await files[key].arrayBuffer();
   signal?.throwIfAborted();
   result[key]=base64(new Uint8Array(buffer));
  }
  return result;
  }finally{preparing=false;}
 }
 // A small copy of the frozen shot, for a page to show beside its check box (the bug report's); false without a shot.
 function preview(target,width=160,height=120){if(!frozen)return false;const k=Math.min(1,width/frozen.width,height/frozen.height);target.width=Math.max(1,Math.round(frozen.width*k));target.height=Math.max(1,Math.round(frozen.height*k));const ctx=target.getContext('2d');if(!ctx)return false;ctx.drawImage(frozen,0,0,target.width,target.height);return true;}
 return{capture,prepare,dispose,preview};
}
