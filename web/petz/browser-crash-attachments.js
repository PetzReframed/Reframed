// Petz 5's report attachments: the shared picture of the game and saved data ZIP (shared/browser-report-attachments.js),
// with Petz 5's saved data: its already committed game files and the game's own localStorage keys (settings, room
// contents, Case toys), as in the player backup. No native callback/save is performed and no other browser storage is
// read.
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {createBrowserReportAttachments} from '../shared/browser-report-attachments.js';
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
 return createBrowserReportAttachments({document,configuration,t,backup:async({maxBytes,signal})=>{
  const stores=await openStores();
  try{signal?.throwIfAborted();const exportFile=exportBackup??(await import('./browser-player-backup.js')).exportBrowserPlayerBackup;return(await exportFile({...stores,maxBytes,maxFiles:2047,signal})).file;}
  finally{for(const store of Object.values(stores))store.close();}
 }});
}
