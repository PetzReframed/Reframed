// File > Back Up... with "Original" chosen (port addition): the files the original Oddballz keeps for a player, in its
// formats and in the folders of an Oddballz installation, as one ZIP for the player to copy there. It is not a backup:
// it has no backup.json and this game does not restore it. The ZIP and what is left out are the parts every set of
// files for a game shares (../shared/browser-game-files.js). The page loads this module when the files are first made
// (backup-page.js); it touches no browser storage itself and works on the stores it is given.
// What the original keeps, from its program's strings (ODDBALLZ.WAD; segment:offset of the string, from the
// decompilation used as a reading aid):
// - An egg's preference file, "%s%s%s.INI" (1118:2701, 1118:2804): the installation's folder, the egg's folder and the
//   egg's file name. Each egg of the crate (the bundle's eggs: code, tray, slot and sourceModule, the egg's module as it is
//   installed, EGGZ/<folder>/<name>.ODD) that has saved values gets EGGZ/<folder>/<name>.INI, written by Egg Profiles'
//   own writer (egg-profile-import.js writeOddballzEggProfile, the section ODDBALLZ) from the egg's rows: the fifteen
//   sliders, the name, the last visit and the two first-time flags, which are every field of that file. An egg whose
//   values the file cannot hold (writeOddballzEggProfile refuses them), or one without a module, is counted as left
//   out. A copy of an egg (egg-copies.js, row toy/203) is no egg of the original's and is counted as left out.
// - The Pop Box's songs, "%s\songs\*.wav" (11b0:0593): each of the player's songs as songs/<name>, the file a download
//   gives (the Local Files store's backupEntry). A song that cannot be read stops it, in the page's words
//   (i18n: exportTarget.localFileUnreadable).
// Left out and counted, each with its reason in the window: what the Oddballz learned (brain/<code>), their colours
// (paint/<code>), the Egg Info notes (egg-notes/<page>), kept in this game's own form; the options, the playpen as it
// was left and the ticked tunes (toy/<id>, pop-box/excluded), which belong with the original's own settings (where it
// keeps these rows was not traced; its strings name a profile of its own, "%s\ODDBALLZ.INI" at 11b0:0abb, and a file
// that replaced the installation's own could undo what it keeps there); the palettes and the Shelf and toy pictures
// of Local Files, which only this game reads; the photos (the original's camera writes 8-bit BMP files,
// ".\photos\oddz%d.bmp" at 11b8:5c23, and this game keeps JPEG XL photos); and this game's preferences.
// game: {read()} (storage.js readOddballzBackupRows). eggs(): the bundle's eggs. songs: {open({create})}, the Local
// Files store. photos: {open({create})}, the gallery's store. settings: the settings backup store. Nothing is made for
// the asking: a store the browser does not have is read as empty. Answers {file, target, eggs, songs, leftOut, lost}.
import {createBrowserGameFiles} from '../shared/browser-game-files.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {writeOddballzEggProfile,ODDBALLZ_EGG_PROFILE_FIELDS} from './egg-profile-import.js';
const SONGS='songs',LOCAL_KINDS=Object.freeze({colours:'palettes',shelf:'pictures',toys:'pictures'});
// A store that is not there: the Local Files store opened without making it (local-files-runtime.js, create: false).
const missing=error=>error?.code==='store'&&(error.detail==='absent'||error.detail==='unavailable');
export async function exportOddballzOriginalFiles({game,eggs,songs=null,photos=null,settings=null,i18n=createBrowserI18n()}){
 const files=await createBrowserGameFiles('the original Oddballz'),{rows}=await game.read(),slots=new Map(),names=new Map(),learned=new Set(),coats=new Set();
 let notes=0,options=0,copies=0,eggCount=0,songCount=0;
 // The rows by what they are (storage.js oddballzBackupRowName). A row of a shape this build cannot read gives nothing,
 // as the game passes it over.
 for(const row of rows){
  const id=row.id;
  if(id.startsWith('slider/')){if(Array.isArray(row.values))slots.set(id.slice(7),row.values.filter(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(Number.isSafeInteger)));}
  else if(id.startsWith('egg-name/')){if(typeof row.text==='string')names.set(id.slice(9),row.text);}
  else if(id.startsWith('brain/'))learned.add(id.slice(6));
  else if(id.startsWith('paint/'))coats.add(id.slice(6).split('/')[0]);
  else if(id.startsWith('egg-notes/'))notes++;
  else if(id==='toy/203'){if(typeof row.value==='string')copies=row.value.split(',').length;}
  else options=1; //toy/<id>, pop-box/excluded
 }
 // An egg's file: every field of the file the slot has a row for, and the saved name (the Egg Profiles download's).
 for(const egg of await eggs()){
  const slot=egg.tray+'/'+(egg.slot-1),values=(slots.get(slot)??[]).filter(([field])=>field!==45&&ODDBALLZ_EGG_PROFILE_FIELDS.includes(field)),name=names.get(slot);
  if(!values.length&&name===undefined)continue;
  const place=/^(EGGZ\/[A-Za-z0-9_]+\/[A-Za-z0-9_]+)\.ODD$/i.exec(egg.sourceModule??'')?.[1];
  let bytes=null;if(place)try{bytes=writeOddballzEggProfile({values,...(name===undefined?{}:{name})});}catch{}
  if(!bytes){files.leave('eggs');continue;}
  files.add(place+'.INI',{bytes});eggCount++;
 }
 files.leave('copies',copies);
 let store=null;
 if(songs)try{store=await songs.open({create:false});}catch(error){if(!missing(error))throw error;}
 if(store)try{
  for(const row of await store.list()){
   if(row.folder!==SONGS){files.leave(LOCAL_KINDS[row.folder]??'files');continue;}
   let file;try{file=await store.backupEntry(row.key);}catch{throw Error(i18n.t('exportTarget.localFileUnreadable',{name:row.name}));}
   if(file){files.add(SONGS+'/'+file.name,{blob:file.blob,size:file.size,crc:file.crc});songCount++;}
  }
 }finally{try{store.close();}catch{}}
 files.leave('learned',learned.size);files.leave('coats',coats.size);files.leave('notes',notes);files.leave('options',options);
 const album=photos?await photos.open({create:false}):null;
 if(album)try{files.leave('photos',(await album.catalog()).length);}finally{try{album.close();}catch{}}
 if(settings?.loadEntries().length)files.leave('settings');
 return{...files.finish('oddballz-original-files'),target:'original',eggs:eggCount,songs:songCount,lost:[]};
}
