// File > Back Up... and File > Restore... on the Oddballz page (port additions; owner, 2026-11-22: "Same Back Up /
// Restore as Petz 5"). The window is Petz 5's own (../shared/browser-player-transfer-panel.js: its description, the
// "Preparing backup…" line and the download link, the file box and "Restore and reload"), opened beside the running
// playpen and never over it as a modal dialog: like every window here it stops nothing. Before the start (and after a
// stop) there is no playpen and the start button stands over the game area, so the window is modal there, as Petz 5's
// is before Run. What a backup holds and how a restore
// writes is backup.js, loaded when one of the two rows is first used. The rows are in the File menu from the page's
// first picture, before the start button is pressed and while the playpen runs, as Petz 5 has them before Run.
// - Back Up, while the playpen runs, first asks it to save what is in play (as a hidden page does), so the backup
//   holds the eggs as they are now; nothing is paused. A browser whose old photo album (a build before the Picture
//   Gallery) was never opened in the gallery has it moved there first, as opening the gallery does.
// - Restore checks the whole archive first; a refusal then changes nothing and the game plays on. Once the archive
//   is good the running playpen makes its last save and writes nothing more (its saves would cover what is restored);
//   the stores are written (backup.js) and the page is loaded again, with or without a failure. The page that starts
//   next says what was restored.
// No browser storage is touched here: every store is storage.js's or the shared modules' on the page's own.
import {createBrowserPlayerTransferPanel} from '../shared/browser-player-transfer-panel.js';
import {ODDBALLZ_GALLERY_DATABASE,ODDBALLZ_PHOTO_DATABASE,oddballzDatabaseExists,readOddballzBackupRows,replaceOddballzBackupRows,oddballzSettingsBackupStore,oddballzRestoreNotice} from './storage.js';
import {openOddballzLocalFilesStore} from './local-files-runtime.js';
// The running playpen, by document: {checkpoint(), finish()} (its saving: app.js bindOddballzCreatureProfiles) while
// a playpen is up, nothing before a start and after a stop.
const playpens=new WeakMap();
export function oddballzBackupPlaypen(doc,saving){if(saving)playpens.set(doc,saving);else playpens.delete(doc);}
// The stores of a page for backup.js. settings(create): the settings backup store, made with the shared maker.
// prepare(): an older build's photo album moved into the gallery's store before a backup reads it.
export function oddballzBackupStores({win,indexedDB=win?.indexedDB??null,onWarning=reason=>globalThis.console?.warn('Oddballz backup:',reason)}){
 return{
  game:{read:()=>readOddballzBackupRows({indexedDB}),replace:rows=>replaceOddballzBackupRows(rows,{indexedDB})},
  songs:{open:options=>openOddballzLocalFilesStore({indexedDB,...options})},
  photos:{async open({create=false}={}){
   if(!create&&!await oddballzDatabaseExists(ODDBALLZ_GALLERY_DATABASE,{indexedDB}))return null;
   const {openBrowserNativePhotoStorage}=await import('../shared/browser-native-photo-storage.js');
   return openBrowserNativePhotoStorage({name:ODDBALLZ_GALLERY_DATABASE,indexedDB,archiveImports:true});
  }},
  settings:create=>oddballzSettingsBackupStore(create,{win}),
  async prepare(){
   if(!await oddballzDatabaseExists(ODDBALLZ_PHOTO_DATABASE,{indexedDB}))return;
   const {createOddballzPhotoGallery}=await import('./photo-gallery-data.js'),gallery=createOddballzPhotoGallery({indexedDB,onArchiveError:onWarning});
   try{await gallery.items();}catch(error){onWarning(error);}finally{gallery.close();}
  }};
}
// notice(text, kind, options): the page's notice over the game. onDialog(dialog): the page's window order.
// reload(): loads the page again. stores, load and core are the page's own unless a caller hands others in.
// Answers {open(kind), backUp(), restore(file)}, or null where the page has no place or no command for it.
export function bindOddballzBackup(doc,t,{win=doc.defaultView??null,list=names=>names.join(', '),notice=null,onDialog=null,reload=()=>win.location.reload(),
 stores=null,load=()=>import('./backup.js'),core=()=>import('../shared/browser-backup-core.js')}={}){
 const backupControl=doc.getElementById('oddballz-backup'),restoreControl=doc.getElementById('oddballz-restore'),container=doc.getElementById('oddballz-window')?.parentElement;
 if(!backupControl||!restoreControl||!container?.ownerDocument||!win)return null;
 const i18n={t,list},say=(text,kind,options)=>{try{notice?.(text,kind,options);}catch{}};
 stores??=oddballzBackupStores({win});
 const settings=async()=>stores.settings((await core()).createBackupSettingsStore);
 async function backUp(){
  try{
   const backup=await load();
   playpens.get(doc)?.checkpoint();
   await stores.prepare?.();
   const result=await backup.exportOddballzBackup({game:stores.game,songs:stores.songs,photos:stores.photos,settings:await settings()});
   if(backup.oddballzBackupEmpty(result)){say(t('oddballz.backup.none'));return false;}
   say(t('oddballz.backup.complete',{items:backup.oddballzBackupItems(result,i18n),leftOut:backup.oddballzBackupLeftOut(result,i18n)}),'status',{duration:6000});
   return result;
  }catch(reason){say(t('backup.failed',{message:reason.message}),'alert');globalThis.console?.error(reason);throw reason;}
 }
 async function restore(file){
  let stopped=false;
  try{
   const backup=await load();
   const result=await backup.restoreOddballzBackup({file,game:stores.game,songs:stores.songs,photos:stores.photos,settings:await settings(),
    // The archive is good and nothing is written yet: the playpen's last save, then it writes nothing more.
    beforeRestore:()=>{stopped=true;playpens.get(doc)?.finish();return true;}});
   const said=backup.oddballzRestoreSaid(result,i18n);
   if(!oddballzRestoreNotice(win).leave(said))say(said,'status');
   reload();return result;
  }catch(reason){
   globalThis.console?.error(reason);
   const said=t('oddballz.restore.failed',{message:reason.message});
   // The playpen no longer saves: the page starts again from what is stored, and says what happened.
   if(stopped){if(!oddballzRestoreNotice(win).leave(said))say(said,'alert');reload();return true;}
   say(said,'alert');throw reason;
  }
 }
 const panel=createBrowserPlayerTransferPanel({container,backup:backUp,restore,i18n,modal:()=>!playpens.has(doc),onDialog,titles:{backup:'oddballz.backup.title',restore:'oddballz.restore.title',none:'oddballz.backup.none'}});
 backupControl.addEventListener('click',()=>panel.open('backup'));
 restoreControl.addEventListener('click',()=>panel.open('restore'));
 backupControl.hidden=restoreControl.hidden=false;
 // What the restore before this start did.
 const said=oddballzRestoreNotice(win).take();
 if(said)say(said,'status',{duration:20000});
 return{open:panel.open,backUp,restore};
}
