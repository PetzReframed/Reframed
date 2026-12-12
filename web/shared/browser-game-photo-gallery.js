import {openBrowserNativePhotoStorage} from './browser-native-photo-storage.js';
import {createBrowserPictureGallery} from './browser-picture-gallery.js';
import {browserPictureKeeper} from './browser-picture-keep.js';
import {nativeUnixTime} from './browser-system-time.js';

// The photos of a game whose Picture Gallery holds only photos (port addition: Oddballz, ../oddballz/photo-gallery-data.js;
// Babyz, ../babyz/photos.mjs). They use the Petz gallery record and codec (browser-native-photo-storage.js) in the
// game's own database, name, and another tab of the game hears of a change on a BroadcastChannel of that name. Each
// use opens the database and closes it again, so that a reset can delete it.
// - save(bytes, {limit, room}): the photo kept under the first free name <prefix><n>.jxl below limit (the game's own by
//   default), taken in room (the gallery's own by default); answers {name, key, id, file}, or null when every name is
//   taken.
// - prepare(use): work done before the first listing that succeeds (Oddballz moves an older build's album there). It
//   answers whether it completed; one that did not is tried again at the next listing. archiveImports: the database
//   keeps that work's receipts (openBrowserNativePhotoStorage).
export function createGamePhotoGallery({name,prefix,limit,room=null,archiveImports=false,prepare=null,indexedDB=globalThis.indexedDB,
 keeper=browserPictureKeeper(),now=Date.now,BroadcastChannel=globalThis.BroadcastChannel}){
 async function use(action){
  const store=await openBrowserNativePhotoStorage({name,indexedDB,keeper,archiveImports});
  try{return await action(store);}finally{store.close();}
 }
 let preparing=null;
 async function catalog(){
  if(prepare){
   preparing??=prepare(use);let complete=false;
   try{complete=await preparing;}finally{if(!complete)preparing=null;}
  }
  return use(s=>s.catalog());
 }
 const photos={catalog,read:(key,options)=>use(s=>s.read(key,options)),
  annotate:update=>use(s=>s.annotate(update))};
 const gallery=createBrowserPictureGallery({keeper,stores:{photos,pictures:{catalog:async()=>[]}}});
 const listeners=new Set();let channel=null;
 function broadcast(){
  if(!BroadcastChannel)return;
  try{const sender=channel??new BroadcastChannel(name);sender.postMessage('changed');if(!channel)sender.close();}catch{}
 }
 function watch(listener){
  const stop=gallery.watch(listener);listeners.add(listener);
  if(!channel&&BroadcastChannel)try{channel=new BroadcastChannel(name);
   channel.onmessage=event=>{if(event.data==='changed')for(const notify of listeners)notify();};
  }catch{}
  return()=>{stop();listeners.delete(listener);if(!listeners.size){channel?.close();channel=null;}};
 }
 async function save(bytes,{limit:last=limit,room:place=room}={}){
  const seconds=nativeUnixTime(now());
  const row=await use(s=>s.commitNumbered({prefix,limit:last,bytes,stat:{ctime:seconds,mtime:seconds},room:place}));
  if(!row)return null;
  broadcast();return{name:row.name,key:row.key,id:row.id,file:row.file};
 }
 // keep({name, bytes, expectedId, room}): a photo file kept under its own name, such as a bitmap Local Files takes in,
 // which the store keeps as its JPEG XL package and gives back byte for byte. expectedId: null for a name the gallery
 // does not hold, or the content ID the name holds, to replace it. Answers {name, key, id}.
 async function keep({name:file,bytes,expectedId=null,room:place=room}){
  const seconds=nativeUnixTime(now());
  const row=await use(s=>s.commit({name:file,bytes,stat:{ctime:seconds,mtime:seconds},expectedId,room:place}));
  broadcast();return{name:row.name,key:row.key,id:row.id};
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
 return{...gallery,save,keep,annotate,remove,watch,close(){channel?.close();channel=null;listeners.clear();}};
}
