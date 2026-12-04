// File > Back Up... and File > Restore... on the Oddballz page (port additions: the same Back Up and
// Restore as Petz 5's). The window is Petz 5's own (../shared/browser-player-transfer-panel.js: its description, the
// Download button, which makes the backup when it is pressed, the file box and "Restore and reload"), opened in the
// middle of the game area, moved by its caption, beside the running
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
// - Back Up's window has Petz 5's choice of the game its download is made for, the same drop-down
//   (../shared/browser-game-files.js): Reframed (the default, kept as no key) is the backup above; Original makes the
//   files the original Oddballz keeps (original-files.js, loaded when they are first made), with a note under the
//   choice and, after a press of Download, what was left out and why. The choice is the preference export-target.
// The backup reminder (port addition) is Petz 5's too (../shared/browser-backup-reminder.js): while
// the playpen runs, a window in the game area that stops nothing, with Download (this page's backUp, the Reframed
// backup whatever Back Up's window is set to), the time until
// the next one and "Don't show this again". That box turns Backup reminders off (on by default), and the Backup
// reminders box of General Options turns them on again (app.js bindOddballzGeneralOptions, oddballzBackupRemindersOf).
// Both choices are kept in Oddballz's preferences, and so is the moment its countdown last started (storage.js
// ODDBALLZ_BACKUP_REMINDER_STARTED_KEY, in no backup): the countdown carries on while the game is closed, and a start
// of the playpen begins none anew.
// Oddballz has no debug window, so nothing here opens the reminder on demand.
// The menu bar's download icon (port addition, Petz 5's: ../shared/browser-back-up-now.js) is Back Up... in one press
// (backUpNow): the same backup, its download started while the press's user activation lasts. Once that has run out,
// Back Up...'s window opens with the made file behind its Download button, as Petz 5's icon does.
// No browser storage is touched here: every store is storage.js's or the shared modules' on the page's own.
import {createBrowserPlayerTransferPanel} from '../shared/browser-player-transfer-panel.js';
import {createBrowserBackupReminder,createBackupReminderInterval} from '../shared/browser-backup-reminder.js';
import {startBrowserBackupDownload} from '../shared/browser-back-up-now.js';
import {readBrowserExportChoice,createBrowserExportChoiceSelect,browserGameFilesLines} from '../shared/browser-game-files.js';
import {browserRefusalText} from '../shared/browser-refusal.js';
import {ODDBALLZ_GALLERY_DATABASE,ODDBALLZ_PHOTO_DATABASE,oddballzDatabaseExists,readOddballzBackupRows,replaceOddballzBackupRows,oddballzSettingsBackupStore,oddballzRestoreNotice,oddballzPreferenceStorage,keepOddballzPreference,ODDBALLZ_BACKUP_REMINDER_STARTED_KEY} from './storage.js';
import {openOddballzLocalFilesStore} from './local-files-runtime.js';
// The running playpen, by document: {checkpoint(), finish()} (its saving: app.js bindOddballzCreatureProfiles) while
// a playpen is up, nothing before a start and after a stop. The page's reminder (bindOddballzBackup) is told of both.
const playpens=new WeakMap(),reminders=new WeakMap(),reminderSettings=new WeakMap(),backups=new WeakMap();
export function oddballzBackupPlaypen(doc,saving){if(saving)playpens.set(doc,saving);else playpens.delete(doc);reminders.get(doc)?.(Boolean(saving));}
export function finishOddballzDesktopVisit(doc){return playpens.get(doc)?.finish(true);}
// The page's Backup reminders setting for General Options' box: the one bindOddballzBackup made, null before it ran.
export const oddballzBackupRemindersOf=doc=>reminderSettings.get(doc)??null;
// What bindOddballzBackup answered for the page, for the menu bar's download icon (app.js bindOddballzMenubar); null
// before it ran or where the page has no Back Up....
export const oddballzBackupOf=doc=>backups.get(doc)??null;
// Backup reminders: on unless the player turned it off, kept in Oddballz's preferences (storage: storage.js's;
// none keeps it for the visit); set() tells its listeners. The time until the next reminder is kept beside it.
export const ODDBALLZ_BACKUP_REMINDERS_KEY='backup-reminders',ODDBALLZ_BACKUP_REMINDER_INTERVAL_KEY='backup-reminder-interval';
export function createOddballzBackupRemindersSetting(storage){
 let enabled=storage?.getItem(ODDBALLZ_BACKUP_REMINDERS_KEY)!=='false';
 const listeners=new Set();
 return Object.freeze({
  get enabled(){return enabled;},
  set(value){
   value=value===true;if(value===enabled)return;enabled=value;
   keepOddballzPreference(storage,ODDBALLZ_BACKUP_REMINDERS_KEY,String(value));
   for(const listener of listeners)listener(value);
  },
  subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},
 });
}
// The game Back Up's download is made for (../shared/browser-game-files.js): Reframed, this game's backup, or Original,
// the files for the original Oddballz. Kept in Oddballz's preferences (oddballz.export-target; no key for Reframed).
export const ODDBALLZ_EXPORT_CHOICE=Object.freeze({key:'export-target',targets:Object.freeze(['reframed','original']),texts:'oddballz.exportTarget.'});
// The stores of a page for backup.js. settings(create): the settings backup store, made with the shared maker.
// prepare(): an older build's photo album moved into the gallery's store before a backup reads it.
// eggs(): the crate's eggs as the server's bundle names them (bundle.js: code, tray, slot and the installed module),
// for the files for the original Oddballz; its manifest is read when they are made.
export function oddballzBackupStores({win,indexedDB=win?.indexedDB??null,onWarning=reason=>globalThis.console?.warn('Oddballz backup:',reason)}){
 return{
  async eggs(){const {openOddballzBundle}=await import('./bundle.js');return(await openOddballzBundle()).manifest.eggs;},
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
// A failure is said in the page's words: a check the two games share is a refusal of the catalog
// (../shared/browser-refusal.js browserRefusalText); this game's own sentences (backup.js) are said as written.
// notice(text, kind, options): the page's notice over the game. onDialog(dialog): the page's window order.
// reload(): loads the page again. download(file): starts a made file's download, answering whether it started. stores,
// load, original (the files for the original Oddballz), core and preferences (the storage of the reminder's choices and
// stamp, and of Back Up's choice) are the page's own unless a caller hands others in.
// Answers {open(kind), backUp(), backUpNow(busy), restore(file)}, or null where the page has no place or no command for it.
export function bindOddballzBackup(doc,t,{win=doc.defaultView??null,list=names=>names.join(', '),notice=null,onDialog=null,reload=()=>win.location.reload(),
 download=file=>startBrowserBackupDownload(win,file),stores=null,load=()=>import('./backup.js'),original=()=>import('./original-files.js'),core=()=>import('../shared/browser-backup-core.js'),preferences=null}={}){
 const backupControl=doc.getElementById('oddballz-backup'),restoreControl=doc.getElementById('oddballz-restore'),container=doc.getElementById('oddballz-window')?.parentElement;
 if(!backupControl||!restoreControl||!container?.ownerDocument||!win)return null;
 const i18n={t,list},say=(text,kind,options)=>{try{notice?.(text,kind,options);}catch{}};
 stores??=oddballzBackupStores({win});
 const settings=async()=>stores.settings((await core()).createBackupSettingsStore);
 let transfers=0;
 async function backUp(){
  transfers++;
  try{
   const backup=await load();
   playpens.get(doc)?.checkpoint();
   await stores.prepare?.();
   const result=await backup.exportOddballzBackup({game:stores.game,songs:stores.songs,photos:stores.photos,settings:await settings()});
   if(backup.oddballzBackupEmpty(result)){say(t('oddballz.backup.none'));return false;}
   say(t('oddballz.backup.complete',{items:backup.oddballzBackupItems(result,i18n),leftOut:backup.oddballzBackupLeftOut(result,i18n)}),'status',{duration:6000});
   reminder.restart(); // a backup made by any way: the next reminder is counted from now
   return result;
  }catch(reason){say(t('backup.failed',{message:browserRefusalText(reason,t)}),'alert');globalThis.console?.error(reason);throw reason;}
  finally{transfers--;}
 }
 async function restore(file){
  transfers++;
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
   const said=t('oddballz.restore.failed',{message:browserRefusalText(reason,t)});
   // The playpen no longer saves: the page starts again from what is stored, and says what happened.
   if(stopped){if(!oddballzRestoreNotice(win).leave(said))say(said,'alert');reload();return true;}
   say(said,'alert');throw reason;
  }finally{transfers--;}
 }
 // Back Up with "Original" chosen: the files the original Oddballz keeps (original-files.js) and what the window lists
 // as left out. While the playpen runs it first saves what is in play, as Back Up does. No backup: the reminder's
 // countdown is not started anew.
 async function originalFiles(){
  transfers++;
  try{
   const made=await original();
   playpens.get(doc)?.checkpoint();
   const result=await made.exportOddballzOriginalFiles({game:stores.game,eggs:stores.eggs,songs:stores.songs,photos:stores.photos,settings:await settings(),i18n}),notes=browserGameFilesLines(result,t,'oddballz.exportTarget.');
   if(!result.file&&!notes.length){say(t('oddballz.backup.none'));return false;}
   const items=result.file?list([...(result.eggs?[t('oddballz.exportTarget.eggs',{count:result.eggs})]:[]),...(result.songs?[t('oddballz.count.song',{count:result.songs})]:[])]):null;
   say(items?t('oddballz.exportTarget.complete',{items}):t('oddballz.exportTarget.none'),'status',{duration:6000});
   return{file:result.file,said:items?t('oddballz.exportTarget.ready',{items}):t('oddballz.exportTarget.none'),notes,notesTitle:t('oddballz.exportTarget.leftTitle')};
  }catch(reason){say(t('backup.failed',{message:browserRefusalText(reason,t)}),'alert');globalThis.console?.error(reason);throw reason;}
  finally{transfers--;}
 }
 preferences??=oddballzPreferenceStorage(win);
 // Back Up's window: Petz 5's, with the choice of the game its download is made for and the note of Original.
 const panel=createBrowserPlayerTransferPanel({container,area:()=>doc.getElementById('oddballz-window'),backup:()=>readBrowserExportChoice(preferences,ODDBALLZ_EXPORT_CHOICE)==='original'?originalFiles():backUp(),restore,i18n,modal:()=>!playpens.has(doc),onDialog,titles:{backup:'oddballz.backup.title',restore:'oddballz.restore.title',none:'oddballz.backup.none'},
  choice:(panelDocument,changed)=>{const made=createBrowserExportChoiceSelect(panelDocument,{t,storage:preferences,choice:ODDBALLZ_EXPORT_CHOICE,onChange:changed});return{...made,note:()=>made.select.value==='original'?t('oddballz.exportTarget.note.original'):''};}});
 backupControl.addEventListener('click',()=>panel.open('backup'));
 restoreControl.addEventListener('click',()=>panel.open('restore'));
 backupControl.hidden=restoreControl.hidden=false;
 // The download icon's press: Back Up...'s backup, downloaded at once, or offered by Back Up...'s window when the press's
 // activation has run out. Presses while one is made, or while Back Up... is unavailable, do nothing. busy(on): told when
 // the backup starts being made and when it is done. A failure is said as Back Up... says it (backUp).
 let backingUp=false;
 async function backUpNow(busy=()=>{}){
  if(backingUp||backupControl.disabled)return;
  backingUp=true;busy(true);
  try{const result=await backUp();if(result?.file&&!download(result.file))panel.open('backup',result);}
  catch{}
  finally{backingUp=false;busy(false);}
 }
 // The reminder, asked every five seconds while a playpen is up (as Petz 5 asks its own): it opens when its time has
 // come, the page is shown and File > Backup... can be used. Its setting is the one General Options' Backup reminders
 // box sets while the playpen runs (oddballzBackupRemindersOf).
 const setting=createOddballzBackupRemindersSetting(preferences);reminderSettings.set(doc,setting);
 const reminder=createBrowserBackupReminder({container,i18n,setting,interval:createBackupReminderInterval({storage:preferences,key:ODDBALLZ_BACKUP_REMINDER_INTERVAL_KEY}),backup:backUp,sentence:'oddballz.backup.reminder',none:'oddballz.backup.none',
  allowed:()=>playpens.has(doc)&&!doc.hidden&&!backupControl.disabled,storage:preferences,startedKey:ODDBALLZ_BACKUP_REMINDER_STARTED_KEY});
 let timer=null;
 reminders.set(doc,playing=>{
  if(timer!==null)win.clearInterval(timer);timer=null;
  if(!playing){reminder.close();return;}
  reminder.begin();timer=win.setInterval(()=>reminder.sample(),5000);
 });
 // What the restore before this start did.
 const said=oddballzRestoreNotice(win).take();
 if(said)say(said,'status',{duration:20000});
 const binding={open:panel.open,backUp,backUpNow,restore,get busy(){return transfers>0||backingUp;}};backups.set(doc,binding);
 return binding;
}
