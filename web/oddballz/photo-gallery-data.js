import {openBrowserNativePhotoStorage} from '../shared/browser-native-photo-storage.js';
import {createBrowserPictureGallery} from '../shared/browser-picture-gallery.js';
import {browserPictureKeeper} from '../shared/browser-picture-keep.js';
import {nativeUnixTime} from '../shared/browser-system-time.js';
import {browserPictureJxlLayout} from '../shared/browser-picture-jxl.js';
import {encodePhotoRgbPng} from '../shared/browser-photo-encoding.js';
import {ODDBALLZ_GALLERY_DATABASE,listOddballzAutoPhotos,readOddballzAutoPhoto} from './storage.js';

// Old Playpen captures used a bottom-up, 256-color DIB.
function archivePng(bytes){
 const {width,height,bits,topDown,stride,palette,colours,pixels}=browserPictureJxlLayout(bytes);
 if(bits!==8)throw Error('Unsupported archived Oddballz photo.');
 const rgb=new Uint8Array(width*height*3);
 for(let y=0,p=0;y<height;y++){
  const row=pixels+(topDown?y:height-1-y)*stride;
  for(let x=0;x<width;x++,p+=3){
   const index=bytes[row+x];if(index>=colours)throw Error('Invalid Oddballz photo palette index.');
   const color=palette+index*4;rgb[p]=bytes[color+2];rgb[p+1]=bytes[color+1];rgb[p+2]=bytes[color];
  }
 }
 return encodePhotoRgbPng({width,height,rgb});
}

// The Playpen has photos only. They use the Petz gallery record and codec in
// their own database. Release each connection after use so Reset can proceed.
export function createOddballzPhotoGallery({indexedDB=globalThis.indexedDB,keeper=browserPictureKeeper(),now=Date.now,
 BroadcastChannel=globalThis.BroadcastChannel,onArchiveError=error=>console.warn(error)}={}){
 async function use(action){
  const store=await openBrowserNativePhotoStorage({name:ODDBALLZ_GALLERY_DATABASE,indexedDB,keeper,archiveImports:true});
  try{return await action(store);}finally{store.close();}
 }
 // Only the first listing opens the old album. Process one original at a time;
 // the receipt survives edits and deletion, and committing it with the new
 // photo prevents duplicate imports from two tabs. Originals stay intact.
 let migration=null;
 async function importArchive(){
  let names;
  try{names=await listOddballzAutoPhotos({indexedDB});}
  catch(error){onArchiveError(error);return false;}
  let complete=true;
  for(const name of names){
   try{
    const blob=await readOddballzAutoPhoto(name,{indexedDB});if(!blob)continue;
    const bytes=new Uint8Array(await blob.arrayBuffer());
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
    const source=name+'/'+Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
    await use(async store=>{
     if(await store.hasImported(source))return;
     const result=await store.commitNumbered({prefix:'oddz',preferred:Number(name.slice(4,-4)),limit:32767,
      source,bytes:archivePng(bytes),stat:{ctime:0,mtime:0},room:'Playpen'});
     if(!result)throw Error('The photo album is full.');
    });
   }catch(error){complete=false;onArchiveError(new Error('Could not import '+name+'. The archived original is still available.',{cause:error}));}
  }
  return complete;
 }
 async function catalog(){
  migration??=importArchive();let complete=false;
  try{complete=await migration;}finally{if(!complete)migration=null;}
  return use(s=>s.catalog());
 }
 const photos={catalog,read:(key,options)=>use(s=>s.read(key,options)),
  annotate:update=>use(s=>s.annotate(update))};
 const gallery=createBrowserPictureGallery({keeper,stores:{photos,pictures:{catalog:async()=>[]}}});
 const listeners=new Set();let channel=null;
 function broadcast(){
  if(!BroadcastChannel)return;
  try{const sender=channel??new BroadcastChannel(ODDBALLZ_GALLERY_DATABASE);sender.postMessage('changed');if(!channel)sender.close();}catch{}
 }
 function watch(listener){
  const stop=gallery.watch(listener);listeners.add(listener);
  if(!channel&&BroadcastChannel)try{channel=new BroadcastChannel(ODDBALLZ_GALLERY_DATABASE);
   channel.onmessage=event=>{if(event.data==='changed')for(const notify of listeners)notify();};
  }catch{}
  return()=>{stop();listeners.delete(listener);if(!listeners.size){channel?.close();channel=null;}};
 }
 async function save(bytes,{limit=258}={}){
  const seconds=nativeUnixTime(now());
  const row=await use(s=>s.commitNumbered({prefix:'oddz',limit,bytes,stat:{ctime:seconds,mtime:seconds},room:'Playpen'}));
  if(!row)return null;
  broadcast();return{name:row.name,file:row.file};
 }
 async function remove(item){
  if(item.kind!=='photo')return{ok:false,code:'gone'};
  try{if(!await use(s=>s.remove({key:item.key,expectedId:item.id})))return{ok:false,code:'gone'};}
  catch(error){if(error?.code==='favorite')return{ok:false,code:'favorite'};throw error;}
  broadcast();return{ok:true};
 }
 async function annotate(item,change){
  await gallery.annotate(item,change);broadcast();
 }
 return{...gallery,save,annotate,remove,watch,close(){channel?.close();channel=null;listeners.clear();}};
}
