import {BROWSER_PHOTO_FORMAT_KEY,BROWSER_PHOTO_TOYS_KEY,BROWSER_PHOTO_TRANSPARENT_KEY,BROWSER_PHOTO_NAME_TAGS_KEY} from './browser-photo-format-settings.js';
import {browserNativePetStorageLockName} from './browser-native-pet-storage.js';
import {BROWSER_HOST_OPTIONS_KEY} from './browser-host-options.js';
import {BROWSER_LANGUAGE_KEY} from './browser-language-settings.js';
import {BROWSER_KEYBINDS_KEY} from './browser-keybind-settings.js';
import {BROWSER_PET_AUTOSAVE_KEY} from './browser-pet-autosave-settings.js';
// Reset explicitly selected browser-owned state after native close completes.
// The default scope preserves pets; all-pets deletion requires the all scope.
import {BROWSER_FRAME_RATE_KEY} from './browser-frame-rate-setting.js';
import {BROWSER_RATE_OVERLAY_KEY} from '../shared/browser-rate-overlay.js';
import {BROWSER_BACKUP_REMINDERS_KEY,BROWSER_BACKUP_REMINDER_INTERVAL_KEY,BROWSER_BACKUP_REMINDER_STARTED_KEY,BROWSER_VOICE_FEEDBACK_KEY,BROWSER_WEATHER_FAST_KEY,BROWSER_ROOM_SET_KEY,BROWSER_NEGLECT_OFFLINE_KEY,BROWSER_NEGLECT_PUT_AWAY_KEY,BROWSER_CATS_EAT_MICE_KEY,BROWSER_CATS_EAT_FISH_KEY,BROWSER_GROW_WHILE_AWAY_KEY,BROWSER_GPU_DRAWING_KEY,BROWSER_NAME_TAGS_KEY,BROWSER_WIDESCREEN_PLAYROOMS_KEY,BROWSER_SKIP_INTRO_KEY} from './browser-general-options-extension.js';
import {BROWSER_BACKGROUND_MUTE_KEY} from './browser-sound-options.js';
import {BROWSER_GAMEPLAY_TOGGLES} from './browser-general-options-extension.js';
import {PETZ_LOADING_PICTURE_KEY,clearCustomLoadingScreenCache} from '../shared/browser-loading-picture.js';
// cacheStorage: the browser's Cache Storage (null where there is none). The all scope also removes the Voice Commands
// Engine kept there (browser-voice-engine-store.js, imported only then: no voice module loads while voice commands
// are off), with the Voice Commands option, so that the reload does not download the engine again.
export async function resetBrowserGame({scope='rooms',storage,offlineDefault=true,desktopFetch=null,indexedDB=globalThis.indexedDB,cacheStorage=(()=>{try{return globalThis.caches??null;}catch{return null;}})(),close,reload,namespace='petz-native.application.v1'}){
 if(!['rooms','all'].includes(scope))throw Error('Choose what to reset.');
 if(!await close())return false;
 if(scope==='all'){
  // Filename heads go first so a partial failure cannot leave live filenames
  // pointing to deleted blobs. The separate import library retains breed files.
  const name='petz-native.pet-heads.v1',locks=globalThis.navigator?.locks,coordinated=typeof locks?.request==='function';
  const clearNative=async()=>{
   // Version 2 excludes legacy version-1 storage clients before touching blobs.
   // Without locks, version 1 refuses access to an already-migrated database.
   await clearPetStore(indexedDB,name,'heads',false,coordinated?2:1);
   await clearPetStore(indexedDB,name+'.blobs','files',false);
  };
  if(coordinated)await locks.request(browserNativePetStorageLockName(name),{mode:'exclusive'},clearNative);
  else await clearNative();
  await clearPetStore(indexedDB,'petz-online.file-library.v1','files',true);
  if(desktopFetch){
   const {clearDesktopPetSaves}=await import('./desktop-native-save-store.js');
   await clearDesktopPetSaves(desktopFetch);
   const removed=await desktopFetch('/__desktop/voice',{method:'DELETE'});
   if(!removed.ok)throw Error('Cannot clear desktop speech engine files ('+removed.status+').');
  }
  await clearPetStore(indexedDB,'petz-portrait-coverage','masks',false);
  await cacheStorage?.delete((await import('../shared/browser-voice-engine-store.js')).BROWSER_VOICE_ENGINE_CACHE);
 }
 await clearCustomLoadingScreenCache({caches:cacheStorage},'petz');
 const timingKey=namespace+':neglect-timing';
 if(scope==='rooms'){
  // Keep credited care time with the pets; reset the future offline policy.
  const stored=storage.getItem?.(timingKey);let timing;
  try{timing=JSON.parse(stored??'null');}catch{}
  if(timing?.version===1&&timing.offline!==offlineDefault){timing.offline=offlineDefault;storage.setItem(timingKey,JSON.stringify(timing));}
 }
 const keys=[];
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);
  if(scope==='rooms'&&key===timingKey)continue;
  if(key?.startsWith(namespace+':')||key?.startsWith(namespace+'-files:')||key===BROWSER_FRAME_RATE_KEY||key===BROWSER_RATE_OVERLAY_KEY||key===BROWSER_GPU_DRAWING_KEY||key===BROWSER_BACKUP_REMINDERS_KEY||key===BROWSER_BACKUP_REMINDER_INTERVAL_KEY||key===BROWSER_BACKUP_REMINDER_STARTED_KEY /*the backup reminder: on again, an hour after the next start*/||key===BROWSER_VOICE_FEEDBACK_KEY||key===BROWSER_BACKGROUND_MUTE_KEY||key===BROWSER_ROOM_SET_KEY||key===BROWSER_WEATHER_FAST_KEY||key===BROWSER_NEGLECT_OFFLINE_KEY||key===BROWSER_NEGLECT_PUT_AWAY_KEY||key===BROWSER_CATS_EAT_MICE_KEY||key===BROWSER_CATS_EAT_FISH_KEY||key===BROWSER_GROW_WHILE_AWAY_KEY||key===BROWSER_HOST_OPTIONS_KEY||key===BROWSER_PET_AUTOSAVE_KEY||key===BROWSER_LANGUAGE_KEY||key===BROWSER_KEYBINDS_KEY||key===BROWSER_PHOTO_FORMAT_KEY||key===BROWSER_PHOTO_TOYS_KEY||key===BROWSER_PHOTO_TRANSPARENT_KEY||key===BROWSER_PHOTO_NAME_TAGS_KEY||key===BROWSER_NAME_TAGS_KEY /*name tags: off again, on the pets and in photos*/||key===BROWSER_WIDESCREEN_PLAYROOMS_KEY||key===BROWSER_SKIP_INTRO_KEY /*restore the platform intro default*/||key===PETZ_LOADING_PICTURE_KEY||key==='petz-port.splash-tip-index'||key==='petz-port.scene-options'||key==='petz-port.cleanup-options'||key==='petz-port.room-weather'||key==='petz-port.room-lighting'||key==='petz-port.host-visits'||key==='petz-port.behavior-options' /*Behavior Options: every goal on again*/||key==='petz-port.hex-options'||key==='petz-port.pet-sounds'||scope==='all'&&(key==='petz-port.file-manager-folders'||key==='petz-port.pet-paint.v1')||key==='petz-port.mutation-options' /*Mutation Options: the default chances again*/||key==='petz-port.jukebox-loop'||key==='petz-port.rehome-enabled'||key==='petz-port.rehome-server'||key==='petz-port.rehome-share'||key==='petz-port.adoption-room'||key==='petz-port.reports-enabled'||key==='petz-port.reports-server'||key==='petz-port.local-files-off' /*Local Files' check boxes: everything is on again*/||scope==='all'&&key==='petz-port.voice' /*Voice Commands: off, with its engine gone*/)keys.push(key);
  if(BROWSER_GAMEPLAY_TOGGLES.some(toggle=>toggle.storage===key)&&!keys.includes(key))keys.push(key); //General Options > Gameplay: each toggle back to its default
 }
 for(const key of keys)storage.removeItem(key);
 reload();return true;
}

async function clearPetStore(indexedDB,name,store,onlyPets,version){
 const db=await new Promise((resolve,reject)=>{
  let absent=false;const request=version===undefined?indexedDB.open(name):indexedDB.open(name,version);
  // Do not leave an empty version-1 database that prevents the owner's schema
  // upgrade from creating its stores when this library is first used later.
  request.onupgradeneeded=event=>{if(blocked){request.transaction.abort();return;}if(event.oldVersion===0){absent=true;request.transaction.abort();}};
  request.onerror=()=>absent?resolve(null):reject(version===1&&request.error?.name==='VersionError'?Error('Resetting migrated native pet storage requires Web Locks.'):request.error);
  let blocked=false;request.onblocked=()=>{blocked=true;reject(Error('Pet reset is blocked by another tab.'));};
  request.onsuccess=()=>{if(blocked)request.result.close();else resolve(request.result);};
 });
 if(!db)return;
 try{
  await new Promise((resolve,reject)=>{
   const tx=db.transaction(store,'readwrite');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error??Error('Pet reset transaction aborted.'));tx.onerror=()=>{};
   const records=tx.objectStore(store);
   if(!onlyPets)records.clear();
   else{const request=records.openCursor();request.onsuccess=()=>{const cursor=request.result;if(!cursor)return;if(cursor.value.kind==='pet')cursor.delete();cursor.continue();};}
  });
 }finally{db.close();}
}
