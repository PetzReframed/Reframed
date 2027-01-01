// File > Local Files... in Oddballz (port addition: the same system and the same
// Local Files window as Petz 5, and no look-alike). The window is Petz 5's own, ../shared/browser-local-files-window.js:
// its frame, its two lists, Upload..., Download, Rename, Delete, the questions, the keys, the results list and the
// layout. This module is Oddballz's part of it: the folders (local-files-types.js) and what each action does here.
// Like every window of the page it does not stop the playpen, and a press beside it is the playpen's (style.css lets
// it through the layer the options panels use). Oddballz has no Reload game: everything here applies at once, but
// the palettes and the pictures of Skinz and Toyz, which the next start of the game uses.
//
// Songs: the player's own tunes for the Pop Box, kept in the Local Files store (local-files-runtime.js), listed with
// the tunes of the box itself ("Game file", which nothing can be done to but ticking) and with any song an older
// build's row still holds until its move is done ("Yours (being moved)": read-only for that while).
// - The check box of a row is the Pop Box's tick (the same saved selection its own panel shows: pop-box-jukebox.js),
//   kept as it is changed. The last ticked tune stays ticked, as there.
// - Upload... or a drop of a WAV runs the panel's Add Song (pop-box-tunes.js addSong, then the store's rule for a new
//   song: local-files-types.js), with its refusals in its words; the song is in the box at once, ticked.
// - Download gives the stored song as the store reads it back: the cleaned WAV of a song added here, and the file
//   exactly as it was given for a song an older build kept (both verified against the record's SHA-256).
// - Rename: the store's rename under the box's name rule; the box's list and its sound file take the new name at once
//   and the tick goes with the song. Delete: the song leaves the store, the box's list and the saved ticks.
//   Neither is done to the song the box is playing (the box repeats a tune by its file name until its own stop), and
//   the only ticked tune cannot be deleted: both are refused with a sentence, and nothing is changed.
// The Pop Box's panel shows every change at its next reading of the box (its list is the box's own list).
//
// Egg Profiles: one row for each egg of the crate, by the creature's name and breed. The game keeps no profile file
// (egg-profile-page.js): a profile is the original's INI text of an egg's saved values.
// - Upload... or a drop of an INI file updates the egg whose row is chosen in this folder: the file is read by the
//   strict reader, the window asks once with what the file holds (Replace / Skip), and Replace writes the values in
//   one transaction. With no egg chosen, or while an egg or creature is out of the tray, the file is refused with a
//   sentence saying what to do. One profile is taken at a time.
// - Download writes the chosen egg's saved values as that INI text and reads the text back before giving it, so a
//   downloaded file is always one that Upload takes, with the same values. Refused while an egg is out (the values in
//   play are saved when it is back) and for an egg that has nothing saved yet.
// - There is no rename and no delete: an egg is not a file.
//
// Palettes: the player's colour palettes for the playpen, kept in the Local Files store (local-files-types.js: the
// file Petz 5's Palettes folder takes). The original has one palette for all it draws, so one palette is used at a
// time, for the whole playpen: the ticked one.
// As in Petz 5's Palettes folder, a change is used from the next start of the game:
// the running playpen keeps the colours it started with, and a row whose state is not the running game's says
// "(after reload)", as a picture's of Skinz and Toyz does.
// - Upload... or a drop of a 256-colour BMP stores it and ticks it. A name the folder already has is refused.
// - A row's check box ticks that palette and unticks the one before; unticking it gives the playpen the game's own
//   colours back. The tick is a preference of the page (local-files-runtime.js), read when the game starts.
// - Download gives the stored BMP back. Rename keeps the tick with the palette. Delete of the ticked palette leaves
//   none ticked.
//
// Skinz and Toyz: the pictures the Toy Shelf and the toys are drawn from, one row for each filmstrip of the game
// (local-files-types.js ODDBALLZ_PICTURE_STEMS), under the name a picture that replaces it must have (SHLF.bmp).
// A row is the game's own picture ("Game file") or the player's in its place ("Yours (replaces the game's)"), as a
// file of Petz 5's named like one of the game's.
// - Download on a game's row gives the game's own picture: the filmstrip's sheet, an 8-bit BMP with the game's colours.
//   That is the file to paint over: its size and the places of its frames are what a picture must keep.
// - Upload... or a drop of a 256-colour BMP named like a row replaces that row's picture: it is checked against the
//   game's frame table (the sheet's size), the window asks once (Replace / Skip, Petz 5's sentences), and Replace
//   stores it, ticked. A bitmap added in these folders under another name is refused with the names' rule, and is
//   not taken for a palette.
// - Pictures are used from the next start of the game, never under a running playpen (local-files-runtime.js): a row
//   whose state is not the running game's says "(after reload)". Unticking a row gives the game's own picture back
//   from the next start and keeps the file. Delete does the same and removes it. There is no rename: the name says
//   what a picture replaces.
// Eggs (a fan-made egg's .esp) is a folder to come (local-files-types.js).
import {createFileManagerFolders,folderSwitchAction} from '../shared/browser-file-manager-folders.js';
import {createLocalFilesWindow} from '../shared/browser-local-files-window.js';
import {LOCAL_FILE_LIMITS,LocalFileError,localFileNameWith,localWaveFile} from '../shared/browser-local-files-core.js';
import {LOADING_SCREEN_DEFAULT_NAME,LOADING_SCREEN_FOLDER,ODDBALLZ_LOADING_PICTURE_NAME,cacheCustomLoadingScreen,clearCustomLoadingScreenCache,isJxlCandidate,isPngBytes,prepareLoadingScreenUpload,readBundledLoadingScreenBmp,readSelectedLoadingScreen,writeSelectedLoadingScreen} from '../shared/browser-loading-picture.js';
import {localFileKey} from '../shared/browser-local-files-store-core.js';
import {classicPushButton} from '../shared/browser-classic-dialog-style.js';
import {ODDBALLZ_LOCAL_FILE_FOLDERS,ODDBALLZ_LOCAL_FILE_KINDS,ODDBALLZ_PICTURE_STEMS,identifyOddballzLocalFile,oddballzLocalFileRefusal,oddballzSongPath,oddballzPaletteFileName,oddballzPictureTarget,oddballzTextureFileName} from './local-files-types.js';
import {ODDBALLZ_PALETTE_PREFERENCE,oddballzTickedPalette,addOddballzLocalPalette,ODDBALLZ_PICTURES_PREFERENCE,oddballzTickedPictures,putOddballzLocalPicture,ODDBALLZ_TEXTURES_PREFERENCE,oddballzTickedTextures,putOddballzLocalTexture} from './local-files-runtime.js';
import {keepOddballzPreference} from './storage.js';
import {popBoxCapacity,popBoxImportBytes,popBoxSongPath} from './pop-box-tunes.js';
import {oddballzPopBoxSongPlaying,oddballzPopBoxSongChanged} from './pop-box.js';
import {oddballzCopiesOf} from './toy-copies.js';
import {readAnyOddballzEggProfile,OddballzEggVisitDateConflict,ODDBALLZ_EGG_PROFILE_MAX_BYTES} from './egg-profile-import.js';
import {oddballzEggProfileRows,oddballzEggProfileBlocked,oddballzEggProfileLike,describeOddballzEggProfile,importOddballzEggProfile,exportOddballzEggProfile,guardPendingEggWrite} from './egg-profile-page.js';
import {copyOddballzEgg,deleteOddballzEggCopy} from './egg-copies.js';
const MiB=1024*1024,SONGS='songs',PROFILES='profiles',PALETTES='colours',TEXTURES='coats',SPLASH=LOADING_SCREEN_FOLDER,ENDING=ODDBALLZ_LOCAL_FILE_KINDS.music.extension,BMP=ODDBALLZ_LOCAL_FILE_KINDS.palette.extension;
const pictured=folder=>Object.hasOwn(ODDBALLZ_PICTURE_STEMS,folder); //Skinz and Toyz
// The longest name the rename box takes: what the box's list holds with ".wav" (pop-box-tunes.js popBoxSongPath).
const NAME_LENGTH=63-7-ENDING.length;
// The refusals with a sentence of Oddballz's own (oddballz.localFiles.refused.<code>); the store's and the song
// checks' are Petz 5's (local-files-types.js). 'song-box' carries the Pop Box's own sentence as its detail.
export const ODDBALLZ_LOCAL_FILES_REFUSALS=new Set(['unknown','song-playing','song-last','song-unavailable','profile-out','profile-out-download','profile-unavailable','profile-large','profile-invalid','profile-target','profile-one','profile-date','profile-save','profile-empty','profile-export','picture-format','picture-size','picture-name','picture-unavailable','texture-format','copy-full','copy-unavailable','copy-changed','copy-out','copy-stock','copy-save']);
export function oddballzLocalFilesRefusal(error,t){
 const code=typeof error?.code==='string'?error.code:null,detail=String(error?.detail??'');
 if(code==='song-box')return detail;
 if(code&&ODDBALLZ_LOCAL_FILES_REFUSALS.has(code))return t('oddballz.localFiles.refused.'+code,{detail:detail.slice(0,160)});
 return code?oddballzLocalFileRefusal(error,t):String(error?.message??error);
}
const absent=error=>error instanceof LocalFileError&&error.code==='store'&&(error.detail==='absent'||error.detail==='unavailable');
// The store as the window uses it. open({create}): the Local Files store (local-files-runtime.js
// openOddballzLocalFilesStore on the page's IndexedDB). It is opened for one call at a time and never made for the
// asking: a browser that has no database of it (a player without songs of their own) has an empty Songs folder, and
// only Add Song makes one.
export function oddballzLocalFilesWindowStore(open){
 let resourcePath='';
 async function use(work,none){
  let store=null;
  try{store=await open({create:false});}catch(error){if(absent(error))return none();throw error;}
  try{const result=await work(store);resourcePath=store.path??resourcePath;return result;}finally{try{store.close();}catch{}}
 }
 const gone=()=>{throw new LocalFileError('missing');};
 return{get path(){return resourcePath;},list:()=>use(store=>store.list(),()=>[]),read:key=>use(store=>store.read(key),()=>null),
  rename:request=>use(store=>store.rename(request),gone),remove:key=>use(store=>store.remove(key),gone),close(){}};
}
// open: as above. download({name, bytes}): gives the player a file, or null. win: the page's window (the guard of a
// profile write). storage: the page's preferences (storage.js oddballzPreferenceStorage), where the ticked palette is
// kept; without one the tick lasts for the visit. palette: the file name of the palette this game started with
// (null: the game's own colours). pictures: the game's own pictures (local-files-runtime.js
// oddballzGamePictures) with applied, the file names of the player's pictures this game started with; without it
// Skinz and Toyz list the player's files only and take none. onError(reason): told of a failure that is no refusal.
// Answers the window ({open, close, isOpen}), or null where the page has no place or no command for it.
export function bindOddballzLocalFiles(doc,world,t,{open,download=null,win=doc.defaultView??null,storage=null,palette:started=null,pictures=null,textures=null,signal=null,list=names=>names.join(', '),onError=reason=>globalThis.console?.warn('Oddballz Local Files:',reason)}={}){
 const control=doc.getElementById('oddballz-local-files'),container=doc.getElementById('oddballz-window')?.parentElement;
 if(!control||!container?.ownerDocument||typeof open!=='function')return null;
 // Every Pop Box of the playpen (toy-copies.js): the stage's one, and its copies where it has any.
 const tunes=()=>world?.openPopBoxTuneSelection?.()??null,boxes=()=>world?(oddballzCopiesOf(world,20)??(world.jack?[world.jack]:[])):[];
 const same=(a,b)=>a.toUpperCase()===b.toUpperCase();
 const boxed=error=>error?.name==='LocalFileError'?error:new LocalFileError('song-box',String(error?.message??error));
 // The ticked palette, by its file name (null: none, the game's own colours), kept as it changes: the next start of
 // the game reads it. shown: the stored palette the running playpen has had since its start (null: none of the
 // stored ones); it follows a rename and ends with a delete, and the playpen's colours stay until the next start.
 let palette=oddballzTickedPalette(storage),shown=started;
 function tickPalette(name){palette=name;keepOddballzPreference(storage,ODDBALLZ_PALETTE_PREFERENCE,name??'');}
 let splash=readSelectedLoadingScreen(storage,ODDBALLZ_LOADING_PICTURE_NAME);
 function selectSplash(name){splash=writeSelectedLoadingScreen(storage,ODDBALLZ_LOADING_PICTURE_NAME,name);}
 async function putSplash(found,replace){
  let store=null;
  try{
   store=await open();
   const now=Math.trunc(Date.now()/1000);
   await store.put({folder:SPLASH,name:found.name,bytes:found.bytes,stat:{mtime:now,ctime:now},replace});
  }finally{try{store?.close();}catch{}}
 }
 // The ticked pictures (their file names), kept as they change, and the ones stored anew since this game started:
 // the running game has neither change before its next start.
 let ticked=oddballzTickedPictures(storage);const changed=new Set(),applied=pictures?.applied??[];
 function tickPicture(name,on){ticked=ticked.filter(other=>other!==name);if(on)ticked.push(name);keepOddballzPreference(storage,ODDBALLZ_PICTURES_PREFERENCE,ticked.join(','));}
 let tickedTex=oddballzTickedTextures(storage);const changedTex=new Set(),appliedTex=(textures?.applied??[]).map(n=>n.toUpperCase());
 function tickTexture(name,on){tickedTex=tickedTex.filter(other=>!same(other,name));if(on)tickedTex.push(name);keepOddballzPreference(storage,ODDBALLZ_TEXTURES_PREFERENCE,tickedTex.join(','));}
 const preference='file-manager-switches',grouped=new Map();
 try{
  const data=JSON.parse(storage?.getItem(preference)??'null');
  if(Array.isArray(data))for(const pair of data.slice(0,2048)){
   if(Array.isArray(pair)&&pair.length===2&&pair.every(s=>typeof s==='string'&&s.length<=512))grouped.set(...pair);
  }
 }catch{ /* Keep the actual Pop Box and picture choices. */ }
 const saveGroups=()=>keepOddballzPreference(storage,preference,JSON.stringify([...grouped]));
 const groupKey=(folder,name)=>folder+':'+name.toUpperCase();
 function carry(folder,name,to=null){
  const key=groupKey(folder,name);
  if(!grouped.has(key))return;
  const id=grouped.get(key);grouped.delete(key);
  if(to)grouped.set(groupKey(folder,to),id);
  saveGroups();
 }
 const session=({p,size,megabytes,alive,chosen,run,message,result,focusList,status})=>{
  // Songs: the store's, each with its row of the box's list where the box has it; then the box's other tunes.
  function songEntries(){
   const selection=tunes(),listed=selection?.songs??[],rows=[],taken=[];
   for(const record of p.rows.filter(row=>row.folder===SONGS)){
    const filename=oddballzSongPath(record.name),song=listed.find(row=>same(row.filename,filename));taken.push(filename);
    rows.push({id:'own:'+record.key,key:record.key,name:record.name,size:record.size,filename,status:'own',ticks:Boolean(song),off:Boolean(song)&&!song.selected,waiting:!song,current:false,failed:null});
   }
   for(const song of listed){
    if(taken.some(filename=>same(filename,song.filename)))continue;
    rows.push({id:'game:'+song.filename.toLowerCase(),key:null,name:song.filename.slice(song.filename.lastIndexOf('\\')+1),size:0,filename:song.filename,status:selection.stock(song.filename)?'original':'old',ticks:true,off:!song.selected,waiting:false,current:false,failed:null});
   }
   return rows.sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})||(a.id<b.id?-1:1));
  }
  // Egg Profiles: the crate's eggs in the tray's order, each with where it is.
  const profileEntries=()=>world?oddballzEggProfileRows(world,t).map(({egg,key,label})=>({id:'egg:'+key,key:'egg:'+key,name:label,egg,size:0,status:world.crate.out.some(out=>out.tray===egg.tray&&out.slot+1===egg.slot)?'out':'tray',waiting:false,current:false,failed:null})):[];
  // Palettes: the store's, the ticked one on and the others off; one waits while its tick is not the running game's.
  const paletteEntries=()=>p.rows.filter(row=>row.folder===PALETTES).map(record=>{const on=palette!==null&&same(record.name,palette);return{id:'own:'+record.key,key:record.key,name:record.name,size:record.size,status:'own',off:!on,waiting:on!==(shown!==null&&same(record.name,shown)),current:false,failed:null};});
  // Skinz and Toyz: the player's pictures, each in the place of the game's of its name; then the game's other pictures.
  function pictureEntries(folder){
   const own=p.rows.filter(row=>row.folder===folder);
   const rows=own.map(record=>{const on=ticked.includes(record.name);return{id:'own:'+record.key,key:record.key,name:record.name,size:record.size,status:'replaced',off:!on,waiting:changed.has(record.name)||on!==applied.includes(record.name),current:false,failed:null};});
   for(const stem of ODDBALLZ_PICTURE_STEMS[folder]){
    const name=stem+BMP;
    if(pictures?.has(stem)&&!own.some(record=>record.name===name))rows.push({id:'game:'+name,key:'game:'+name,stem,name,size:0,status:'original',waiting:applied.includes(name),current:false,failed:null});
   }
   return rows.sort((a,b)=>a.name<b.name?-1:1);
  }
  function splashEntries(){
   const own=p.rows.filter(row=>row.folder===SPLASH).map(record=>({id:'own:'+record.key,key:record.key,name:record.name,size:record.size,status:'own',waiting:false,current:splash!==null&&same(record.name,splash),failed:null}));
   const hasCustomCurrent=own.some(row=>row.current);
   const builtIn={id:'game:default.bmp',key:'default:splash',name:LOADING_SCREEN_DEFAULT_NAME,size:0,status:'original',defaultSplash:true,waiting:false,current:!hasCustomCurrent,failed:null};
   return[...own,builtIn].sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})||(a.id<b.id?-1:1));
  }
  function textureEntries(){
   const own=p.rows.filter(row=>row.folder===TEXTURES);
   const rows=own.map(record=>{
    const stem=record.name.slice(0,-BMP.length).toUpperCase(),replaces=Boolean(textures?.has?.(stem));
    const on=tickedTex.some(n=>same(n,record.name)),wasApplied=appliedTex.includes(record.name.toUpperCase());
    return{id:'own:'+record.key,key:record.key,stem,name:record.name,size:record.size,status:replaces?'replaced':'own',off:!on,waiting:changedTex.has(record.name.toUpperCase())||on!==wasApplied,current:false,failed:null};
   });
   for(const stem of textures?.stems??[]){
    const name=stem+BMP;
    if(!own.some(record=>same(record.name,name)))rows.push({id:'game:'+name,key:'game:'+name,stem,name,size:0,status:'original',waiting:appliedTex.includes(name.toUpperCase()),current:false,failed:null});
   }
   return rows.sort((a,b)=>a.name.localeCompare(b.name,'en',{sensitivity:'base'})||(a.id<b.id?-1:1));
  }
  const entries=folder=>folder===PROFILES?profileEntries():folder===PALETTES?paletteEntries():folder===TEXTURES?textureEntries():folder===SPLASH?splashEntries():pictured(folder)?pictureEntries(folder):songEntries();
  const texts=entry=>p.folder===PROFILES?[entry.name,t('localFiles.type.profiles'),'',t('oddballz.localFiles.status.'+entry.status)]
   :p.folder===SPLASH?[entry.name,t('localFiles.type.splash'),entry.size?size(entry.size):'',t('localFiles.status.'+entry.status)]
   :p.folder===TEXTURES||pictured(p.folder)?[entry.name,t('localFiles.type.'+p.folder),entry.size?size(entry.size):'',entry.waiting?t('localFiles.status.waiting',{status:t('localFiles.status.'+entry.status)}):t('localFiles.status.'+entry.status)]
   :p.folder===PALETTES?[entry.name,t('localFiles.type.'+PALETTES),size(entry.size),entry.waiting?t('localFiles.status.waiting',{status:t('localFiles.status.own')}):t('localFiles.status.own')]
   :[entry.name,t('localFiles.type.songs'),entry.size?size(entry.size):'',entry.status==='old'?t('oddballz.localFiles.status.old'):entry.waiting?t('oddballz.localFiles.status.nextStart'):t('localFiles.status.'+entry.status)];
  const check=entry=>p.folder===SPLASH?entry.current===true:p.folder===PALETTES?!entry.off:(p.folder===TEXTURES||pictured(p.folder))?entry.status==='original'?null:!entry.off:p.folder===SONGS&&entry.ticks&&tunes()?!entry.off:null;
  function folderAction(id,files){
   // A palette is an exclusive choice. Pictures, textures and tunes can be combined.
   if(!pictured(p.folder)&&p.folder!==TEXTURES&&p.folder!==SONGS)return null;
   return folderSwitchAction(id,files,grouped,row=>groupKey(p.folder,row.name),row=>check(row)!==null);
  }
  function folderSpace(id,files){
   const action=folderAction(id,files),folder=p.folder;
   if(!action)return false;
   const {checked,rows}=action;
   void run(async()=>{
    if(folder===SONGS){
     const selection=tunes(),songs=selection.songs;
     const names=new Set(rows.map(row=>row.filename.toUpperCase()));
     const selected=songs.filter(song=>names.has(song.filename.toUpperCase())?!checked:song.selected).map(song=>song.filename);
     if(!selected.length){
      if(rows.length===1)throw new LocalFileError('song-last');
      const last=rows.pop();
      selected.push(songs.find(song=>same(song.filename,last.filename)).filename);
     }
     try{await selection.accept(selected);}catch(error){throw boxed(error);}
    }else if(folder===TEXTURES){
     const uppers=new Set(rows.map(row=>row.name.toUpperCase()));
     tickedTex=checked?tickedTex.filter(name=>!uppers.has(name.toUpperCase())):tickedTex.concat(rows.map(r=>r.name).filter(n=>!tickedTex.some(x=>same(x,n))));
     keepOddballzPreference(storage,ODDBALLZ_TEXTURES_PREFERENCE,tickedTex.join(','));
    }else{
     const names=new Set(rows.map(row=>row.name));
     ticked=checked?ticked.filter(name=>!names.has(name)):ticked.concat([...names]);
     keepOddballzPreference(storage,ODDBALLZ_PICTURES_PREFERENCE,ticked.join(','));
    }
    for(const row of rows){
     const key=groupKey(folder,row.name);
     const directory=id??action.folders.get(row);
     if(checked&&directory)grouped.set(key,directory);else grouped.delete(key);
    }
    saveGroups();
   }).then(()=>{if(alive())focusList();});
   return true;
  }
  function toggle(entry){
   if(p.folder===SPLASH){
    delete status.dataset.code;
    if(entry.current){message(t('localFiles.splashKeep'));return;}
    void run(async()=>{
     if(entry.defaultSplash){
      selectSplash(null);await clearCustomLoadingScreenCache(win,'oddballz');
      p.chosen=entry.id;return t('localFiles.done.splashDefault');
     }
     const file=await p.store.read(entry.key);if(!file)throw new LocalFileError('missing');
     selectSplash(file.name);await cacheCustomLoadingScreen(win,'oddballz',file.name,file.bytes);
     p.chosen=entry.id;return t('localFiles.done.splashUsed',{name:file.name});
    }).then(()=>{if(alive())focusList();});
    return;
   }
   if(p.folder===TEXTURES){
    delete status.dataset.code;
    const on=entry.off,replaces=Boolean(textures?.has?.(entry.stem));
    void run(async()=>{
     tickTexture(entry.name,on);carry(TEXTURES,entry.name);
     p.chosen=entry.id;
     return t(on?'oddballz.localFiles.done.textureOn':replaces?'oddballz.localFiles.done.textureOff':'oddballz.localFiles.done.textureOffOwn',{name:entry.name});
    }).then(()=>{if(alive())focusList();});
    return;
   }
   if(pictured(p.folder)){
    delete status.dataset.code;
    const on=entry.off;
    void run(async()=>{
     tickPicture(entry.name,on);carry(p.folder,entry.name);
     p.chosen=entry.id;return t(on?'oddballz.localFiles.done.pictureOn':'oddballz.localFiles.done.pictureOff',{name:entry.name});
    }).then(()=>{if(alive())focusList();});
    return;
   }
   if(p.folder===PALETTES){
    delete status.dataset.code;
    const on=entry.off;
    void run(async()=>{
     tickPalette(on?entry.name:null);
     p.chosen=entry.id;return t(on?'oddballz.localFiles.done.paletteOn':'oddballz.localFiles.done.paletteOff',{name:entry.name});
    }).then(()=>{if(alive())focusList();});
    return;
   }
   const selection=tunes();if(!selection)return;
   delete status.dataset.code;
   const songs=selection.songs,want=entry.off;
   if(!want&&!songs.some(song=>song.selected&&!same(song.filename,entry.filename))){message(t('oddballz.toys.lastTune'));status.dataset.code='kept';return;}
   const ticked=songs.filter(song=>same(song.filename,entry.filename)?want:song.selected).map(song=>song.filename);
   void run(async()=>{
    try{await selection.accept(ticked);}catch(error){throw boxed(error);}
    carry(SONGS,entry.name);
    p.chosen=entry.id;return t(want?'oddballz.localFiles.done.songOn':'oddballz.localFiles.done.songOff',{name:entry.name});
   }).then(()=>{if(alive())focusList();});
  }
  // The egg an added profile updates: the row chosen in Egg Profiles when the files were given.
  let target=null,profiles=0,from=null; //from: the folder shown when the files were given
  async function addSong(file,given){
   const selection=tunes();if(!selection)throw new LocalFileError('song-unavailable');
   let stored;
   // The panel's Add Song, with the file's bytes as the window read them.
   try{stored=await selection.addSong({name:file.name,size:file.size,arrayBuffer:async()=>given.buffer});}catch(error){throw boxed(error);}
   const name=stored.slice(stored.lastIndexOf('\\')+1);
   result('added',name,t('localFiles.result.added',{name,folder:t('localFiles.folder.'+SONGS),note:t('oddballz.localFiles.note.songReady')}),{folder:SONGS,ready:true});
   p.folder=SONGS;p.chosen='own:'+localFileKey(SONGS,name);
  }
  // A palette is stored, then ticked, for the next start.
  async function addPalette(file,given){
   const {name}=await addOddballzLocalPalette(open,file.name,given);
   tickPalette(name);
   result('added',name,t('localFiles.result.added',{name,folder:t('localFiles.folder.'+PALETTES),note:t('oddballz.localFiles.note.paletteReady')}),{folder:PALETTES,ready:false});
   p.folder=PALETTES;p.chosen='own:'+localFileKey(PALETTES,name);
  }
  // A picture is checked against the game's own of its name (its sheet's size, then the whole cut into frames) and
  // asked about: it takes the place of the game's, or of the player's earlier one.
  async function addPicture(found,conflicts){
   const {stem,width,height}=found.info;
   if(!pictures?.has(stem))throw new LocalFileError('picture-unavailable');
   const needed=await pictures.size(stem);
   if(width!==needed.width||height!==needed.height)throw new LocalFileError('picture-size',needed.width+' × '+needed.height);
   try{await pictures.frames(stem,found.bytes,world.scene.rgb,world.scene.colours);}catch{throw new LocalFileError('picture-format');}
   const key=localFileKey(found.folder,found.name),mine=p.rows.some(row=>row.key===key);
   conflicts.push({found:{...found,mine},key,mine,game:true});
  }
  async function saveSplash(found,replace){
   await putSplash(found,replace);
   selectSplash(found.name);
   await cacheCustomLoadingScreen(win,'oddballz',found.name,found.bytes);
   const notes=(found.converted?t('localFiles.note.convertedSplash'):'')+t('localFiles.note.splashReady');
   result(replace?'replaced':'added',found.name,t(replace?'localFiles.result.replaced':'localFiles.result.added',{name:found.name,folder:t('localFiles.folder.'+SPLASH),note:notes}),{folder:SPLASH,ready:true});
   p.folder=SPLASH;p.chosen='own:'+localFileKey(SPLASH,found.name);
  }
  async function addTexture(found,conflicts){
   const key=localFileKey(TEXTURES,found.name),mine=p.rows.some(row=>row.key===key),replacesGame=Boolean(textures?.has?.(found.info.stem));
   if(mine||replacesGame){
    conflicts.push({found:{...found,mine,replacesGame},key,mine,game:replacesGame});
    return;
   }
   await putOddballzLocalTexture(open,found,{replace:false});
   tickTexture(found.name,true);
   result('added',found.name,t('localFiles.result.added',{name:found.name,folder:t('localFiles.folder.'+TEXTURES),note:t('oddballz.localFiles.note.textureOwnReady')}),{folder:TEXTURES,ready:false});
   p.folder=TEXTURES;p.chosen='own:'+key;
  }
  async function addFile(file,given,conflicts){
   if(from===SPLASH&&((given[0]===0x42&&given[1]===0x4d)||isPngBytes(given)||isJxlCandidate(file.name,given)||/\.(?:bmp|png|jxl)$/i.test(file.name))){
    const prepared=await prepareLoadingScreenUpload(file.name,given);
    const fileName=localFileNameWith(prepared.name,ODDBALLZ_LOCAL_FILE_KINDS.splash.extension);
    const key=localFileKey(SPLASH,fileName),mine=p.rows.some(row=>row.key===key);
    const found={kind:'splash',folder:SPLASH,name:fileName,bytes:prepared.bytes,converted:prepared.converted||fileName!==file.name,mine};
    if(mine||conflicts.some(c=>c.key===key)){conflicts.push({found,key,mine:true,game:false});return;}
    await saveSplash(found,false);
    return;
   }
   if(localWaveFile(given)){await addSong(file,given);return;}
   if(!oddballzEggProfileLike(file.name,given)){
    if(from===TEXTURES&&!oddballzPictureTarget(file.name)){
     const found=identifyOddballzLocalFile(file.name,given,{folder:TEXTURES});
     await addTexture(found,conflicts);
     return;
    }
    // A bitmap given in Skinz or Toyz is meant as a picture: under a name that is no picture's it is not taken for a palette.
    if(pictured(from)&&given[0]===66&&given[1]===77&&!oddballzPictureTarget(file.name))throw new LocalFileError('picture-name');
    const found=identifyOddballzLocalFile(file.name,given); //compressed music and a bitmap that is neither are refused in their checks' words
    if(found.kind==='palette'){await addPalette(file,given);return;}
    if(pictured(found.folder)){await addPicture(found,conflicts);return;}
    throw new LocalFileError('unknown');
   }
   const blocked=world?oddballzEggProfileBlocked(world):'unavailable';if(blocked)throw new LocalFileError('profile-'+blocked);
   if(given.length>ODDBALLZ_EGG_PROFILE_MAX_BYTES)throw new LocalFileError('profile-large');
   let profile;try{profile=readAnyOddballzEggProfile(given);}catch(error){throw new LocalFileError('profile-invalid',String(error?.message??error));}
   if(!target?.egg)throw new LocalFileError('profile-target');
   if(profiles++)throw new LocalFileError('profile-one');
   conflicts.push({found:{kind:'profile',folder:PROFILES,name:file.name,profile,egg:target.egg,label:target.name,row:target.id},key:target.key,mine:true,game:false});
  }
  // Replace was answered for a profile: the write, after asking the scene again whether it can be made now.
  async function keep(found){
   if(found.folder===SPLASH){await saveSplash(found,true);return;}
   if(found.folder===TEXTURES){
    await putOddballzLocalTexture(open,found);tickTexture(found.name,true);carry(TEXTURES,found.name);
    if(found.replacesGame)changedTex.add(found.name.toUpperCase());
    const note=t(found.replacesGame?'oddballz.localFiles.note.pictureReady':'oddballz.localFiles.note.textureOwnReady');
    result(found.mine?'replaced':'added',found.name,t(found.mine?'localFiles.result.replaced':'localFiles.result.added',{name:found.name,folder:t('localFiles.folder.'+TEXTURES),note}),{folder:TEXTURES,ready:!found.replacesGame});
    p.folder=TEXTURES;p.chosen='own:'+localFileKey(TEXTURES,found.name);
    return;
   }
   if(pictured(found.folder)){
    // Replace was answered for a picture: stored in the place of the one of its name, ticked, for the next start.
    await putOddballzLocalPicture(open,found);tickPicture(found.name,true);carry(found.folder,found.name);changed.add(found.name);
    result(found.mine?'replaced':'added',found.name,t(found.mine?'localFiles.result.replaced':'localFiles.result.added',{name:found.name,folder:t('localFiles.folder.'+found.folder),note:t('oddballz.localFiles.note.pictureReady')}),{folder:found.folder,ready:false});
    p.folder=found.folder;p.chosen='own:'+localFileKey(found.folder,found.name);
    return;
   }
   const blocked=world?oddballzEggProfileBlocked(world):'unavailable';if(blocked)throw new LocalFileError('profile-'+blocked);
   try{await importOddballzEggProfile(world,found.egg,found.profile,win);}
   catch(error){if(!(error instanceof OddballzEggVisitDateConflict))try{onError(error);}catch{}throw new LocalFileError(error instanceof OddballzEggVisitDateConflict?'profile-date':'profile-save');}
   result('replaced',found.name,t('oddballz.localFiles.result.profile',{name:found.name,egg:found.label}),{folder:PROFILES,ready:true});
   p.folder=PROFILES;p.chosen=found.row;
  }
  // Copy Egg and a copy's Delete (egg-copies.js): the refusal in the window's words; a save that failed is told to
  // the page. The page is guarded against being left while the write is on its way, as for a profile.
  async function copies(work){
   const release=guardPendingEggWrite(win);let done;
   try{done=await work();}catch(error){try{onError(error);}catch{}throw new LocalFileError('copy-save');}
   finally{release();}
   if(done.refused)throw new LocalFileError('copy-'+done.refused);
   return done;
  }
  // Copy Egg, the game's own button at the toolbar's other end: another egg of the type of the egg chosen in Egg
  // Profiles, in the crate at once (the game runs on). With no egg chosen the window says where to choose one.
  copyButton?.addEventListener('click',()=>{
   const entry=p.folder===PROFILES?chosen():null;
   if(!entry?.egg){message(t('oddballz.localFiles.copy.choose'));return;}
   void run(async()=>{
    const {egg}=await copies(()=>copyOddballzEgg(world,entry.egg));
    p.chosen='egg:'+egg.tray+'/'+egg.slot;
    return t('oddballz.localFiles.done.copied',{breed:egg.name,tray:egg.tray});
   }).then(()=>{if(alive())focusList();});
  });
  // What a song's rename or delete needs of the box: the song's row there, which the box must not be playing.
  function free(entry){
   const selection=tunes(),slot=selection?.slot(entry.filename)??-1;
   if(slot>=0&&boxes().some(box=>oddballzPopBoxSongPlaying(box,slot)))throw new LocalFileError('song-playing');
   return selection;
  }
  // The saved ticks follow a song: names leaves the list or joins it for each name of changes (storage.js
  // writePopBoxSelection). A failure leaves the file as it was stored and is told to the page, as Petz 5's.
  async function ticks(names,changes){try{await world?.scene?.writePopBoxSelection?.(names,changes);}catch(reason){try{onError(reason);}catch{}}}
  // A palette's rename and delete: the tick goes with the renamed palette, and the ticked palette deleted leaves
  // none ticked. The running playpen keeps its colours: a deleted palette it has is gone from its next start.
  const running=entry=>shown!==null&&same(entry.name,shown);
  async function renamePalette(entry,typed){
   const ending=/\.palette\.json$/i.test(entry.name)?'.palette.json':BMP;
   const name=oddballzPaletteFileName((typed.toLowerCase().endsWith(ending)?typed.slice(0,-ending.length):typed)+ending);
   if(name===entry.name)return'';
   await p.store.rename({key:entry.key,name});
   if(running(entry))shown=name;
   if(!entry.off)tickPalette(name);
   p.chosen='own:'+localFileKey(PALETTES,name);
   return t('localFiles.done.renamed',{old:entry.name,name});
  }
  async function removePalette(entry){
   await p.store.remove(entry.key);
   const restored=running(entry)&&!entry.off; //the playpen has it and no other is ticked: the game's colours are next
   if(running(entry))shown=null;
   if(!entry.off)tickPalette(null);
   p.chosen=null;
   return t(restored?'oddballz.localFiles.done.paletteDeleted':'localFiles.done.deleted',{name:entry.name});
  }
  async function renameTexture(entry,typed){
   if(entry.status!=='own')throw new LocalFileError('unknown');
   const name=oddballzTextureFileName((typed.toLowerCase().endsWith(BMP)?typed.slice(0,-BMP.length):typed)+BMP);
   if(name===entry.name)return'';
   await p.store.rename({key:entry.key,name});
   if(!entry.off){tickTexture(entry.name,false);tickTexture(name,true);}
   carry(TEXTURES,entry.name,name);
   p.chosen='own:'+localFileKey(TEXTURES,name);
   return t('localFiles.done.renamed',{old:entry.name,name});
  }
  async function rename(entry,typed){
   if(p.folder===SPLASH){
    const name=localFileNameWith((typed.toLowerCase().endsWith(BMP)?typed.slice(0,-BMP.length):typed)+BMP,BMP);
    if(name===entry.name)return'';
    if(name.toLowerCase()===LOADING_SCREEN_DEFAULT_NAME.toLowerCase())throw new LocalFileError('original-name');
    await p.store.rename({key:entry.key,name});
    if(splash!==null&&same(entry.name,splash)){
     selectSplash(name);
     const renamedFile=await p.store.read(localFileKey(SPLASH,name));
     if(renamedFile)await cacheCustomLoadingScreen(win,'oddballz',renamedFile.name,renamedFile.bytes);
    }
    carry(SPLASH,entry.name,name);
    p.chosen='own:'+localFileKey(SPLASH,name);
    return t('localFiles.done.renamed',{old:entry.name,name});
   }
   if(p.folder===PALETTES)return renamePalette(entry,typed);
   if(p.folder===TEXTURES)return renameTexture(entry,typed);
   const name=localFileNameWith((typed.toLowerCase().endsWith(ENDING)?typed.slice(0,-ENDING.length):typed)+ENDING,ENDING);
   if(name===entry.name)return'';
   try{popBoxSongPath(name);}catch(error){throw boxed(error);}
   const selection=free(entry),to=oddballzSongPath(name);
   if(!same(to,entry.filename)&&selection&&selection.slot(to)>=0)throw new LocalFileError('exists');
   await p.store.rename({key:entry.key,name});
   const row=selection?.renameSong(entry.filename,to)??null;
   if(row)for(const box of boxes())oddballzPopBoxSongChanged(box,world,row.slot,false);
   if(!same(to,entry.filename))await ticks(row&&!row.selected?[to.toUpperCase()]:[],[entry.filename.toUpperCase(),to.toUpperCase()]);
   carry(SONGS,entry.name,name);
   p.chosen='own:'+localFileKey(SONGS,name);
   return t('localFiles.done.renamed',{old:entry.name,name});
  }
  async function remove(question){
   if(p.folder===SPLASH){
    await p.store.remove(question.entry.key);
    if(splash!==null&&same(question.entry.name,splash)){selectSplash(null);await clearCustomLoadingScreenCache(win,'oddballz');}
    carry(SPLASH,question.entry.name);
    p.chosen=null;
    return t('localFiles.done.deleted',{name:question.entry.name});
   }
   if(p.folder===PALETTES)return removePalette(question.entry);
   if(p.folder===TEXTURES){
    const entry=question.entry,replaces=entry.status==='replaced';
    await p.store.remove(entry.key);tickTexture(entry.name,false);carry(TEXTURES,entry.name);
    if(replaces)changedTex.delete(entry.name.toUpperCase());
    p.chosen=null;
    return t(replaces?'oddballz.localFiles.done.pictureDeleted':'localFiles.done.deleted',{name:entry.name});
   }
   if(p.folder===PROFILES){
    // A copy of an egg deleted with everything it saved; the game's own eggs have no Delete.
    await copies(()=>deleteOddballzEggCopy(world,question.entry.egg));
    p.chosen=null;
    return t('oddballz.localFiles.done.copyDeleted',{name:question.entry.name});
   }
   if(pictured(p.folder)){
    // A picture deleted: the game's own is back from the next start.
    await p.store.remove(question.entry.key);tickPicture(question.entry.name,false);carry(p.folder,question.entry.name);
    p.chosen=null;
    return t('oddballz.localFiles.done.pictureDeleted',{name:question.entry.name});
   }
   const entry=question.entry,selection=free(entry);
   if(selection?.songs.some(song=>song.selected&&same(song.filename,entry.filename))&&!selection.songs.some(song=>song.selected&&!same(song.filename,entry.filename)))throw new LocalFileError('song-last');
   await p.store.remove(entry.key);
   const row=selection?.removeSong(entry.filename)??null;
   if(row)for(const box of boxes())oddballzPopBoxSongChanged(box,world,row.slot,true);
   await ticks([],[entry.filename.toUpperCase()]);
   carry(SONGS,entry.name);
   p.chosen=null;
   return t('localFiles.done.deleted',{name:entry.name});
  }
  async function read(entry){
   if(p.folder===SPLASH&&entry.defaultSplash)return{name:LOADING_SCREEN_DEFAULT_NAME,bytes:await readBundledLoadingScreenBmp('/oddballz/loading.jxl',{view:win})};
   // The game's own picture or texture: its bitmap with the game's colours, the file to paint over.
   if(p.folder===TEXTURES&&entry.status==='original')return{name:entry.name,bytes:await textures.sheet(entry.stem)};
   if(pictured(p.folder)&&entry.status==='original')return{name:entry.name,bytes:await pictures.sheet(entry.stem,world.scene.rgb)};
   if(p.folder!==PROFILES)return p.store.read(entry.key);
   if(oddballzEggProfileBlocked(world)==='out')throw new LocalFileError('profile-out-download');
   try{return exportOddballzEggProfile(world,entry.egg);}
   catch(error){const reason=String(error?.message??error);throw new LocalFileError(reason.startsWith('No supported fields')?'profile-empty':'profile-export',reason);}
  }
  // Delete, F2 or Enter on a row that has no such action: the window says why.
  function keyRefused(entry,key){
   if(entry.defaultSplash){if(key==='Enter')return false;message(t('localFiles.readonlySplash'));return true;}
   if(p.folder===PROFILES){if(key==='Enter'||key==='Delete'&&entry.egg?.key)return false;message(t(entry.egg?.key?'oddballz.localFiles.readonlyCopy':'oddballz.localFiles.readonlyProfile'));return true;}
   if(p.folder===TEXTURES){if(key==='Enter'||key==='Delete'&&entry.status!=='original'||key==='F2'&&entry.status==='own')return false;message(t('oddballz.localFiles.readonlyTexture'));return true;}
   if(pictured(p.folder)){if(key==='Enter'||key==='Delete'&&entry.status!=='original')return false;message(t('oddballz.localFiles.readonlyPicture'));return true;}
   if(!entry.key){message(t(entry.status==='old'?'oddballz.localFiles.readonlyOld':'oddballz.localFiles.readonlyStock'));return true;}
   return false;
  }
  function usage(){
   const songs=p.rows.filter(row=>row.folder===SONGS),stock=tunes()?.songs.filter(song=>tunes().stock(song.filename)).length??0;
   return t(globalThis.__REFRAMED_DESKTOP__===true?'oddballz.localFiles.desktopUsage':'oddballz.localFiles.usage',{files:t('localFiles.count',{count:songs.length}),size:megabytes(songs.reduce((sum,row)=>sum+row.size,0)),limit:popBoxImportBytes/MiB,songs:Math.max(0,popBoxCapacity-stock)})+(p.store?.path?' '+t('localFiles.desktopPath',{path:p.store.path}):'');
  }
  return{entries,texts,check,keyRefused,addFile,keep,rename,remove,read,usage,
   folderCheck:(id,files)=>folderAction(id,files)?.checked??null,folderSpace,
   fileKey:entry=>entry.egg?entry.id:entry.name,
   refresh:async()=>{p.rows=await p.store.list();splash=readSelectedLoadingScreen(storage,ODDBALLZ_LOADING_PICTURE_NAME);},
   addBegin:()=>{target=p.folder===PROFILES?chosen():null;profiles=0;from=p.folder;},
   count:folder=>folder.id===PROFILES?0:p.rows.filter(row=>row.folder===folder.id).length,
   pressed:(entry,{boxed:onBox,twice})=>{if(p.folder===SPLASH&&(onBox||twice)){p.clicked=null;toggle(entry);}else if(onBox&&check(entry)!==null)toggle(entry);},
   space:entry=>{if(check(entry)===null)return false;toggle(entry);return true;},
   statusColumn:folder=>folder===PROFILES?'localFiles.column.where':'localFiles.column.status',
   // A profile's question is this game's; a picture's is the window's own (Petz 5's two sentences), also beside a profile's.
   replaceQuestion:question=>{
    const isPicOrTex=found=>pictured(found.folder)||found.folder===TEXTURES;
    const pictureNames=mine=>question.conflicts.filter(({found,mine:own})=>isPicOrTex(found)&&own===mine).map(({found})=>found.name),theirs=pictureNames(false),own=pictureNames(true);
    const splashOwn=question.conflicts.filter(({found})=>found.folder===SPLASH).map(({found})=>found.name);
    if(theirs.length+own.length+splashOwn.length===question.conflicts.length)return null;
    return[...question.conflicts.filter(({found})=>!isPicOrTex(found)&&found.folder!==SPLASH).map(({found})=>t('oddballz.localFiles.confirm.profile',{name:found.name,egg:found.label,values:describeOddballzEggProfile(found.profile,t)})),
     theirs.length?t('localFiles.confirm.replaceOriginal',{names:list(theirs)}):'',own.length?t('localFiles.confirm.replaceOwn',{names:list(own)}):''].filter(Boolean).join('\n');
   },
   deleteQuestion:question=>p.folder===PROFILES?t('oddballz.localFiles.confirm.deleteCopy',{name:question.entry.name}):(pictured(p.folder)||p.folder===TEXTURES&&question.entry.status==='replaced')?t('oddballz.localFiles.confirm.deletePicture',{name:question.entry.name}):null,
   // In Egg Profiles Delete is for a copy of an egg (egg-copies.js): the game's own eggs stay.
   renames:folder=>folder===TEXTURES?chosen()?.status==='own':folder!==PROFILES&&!pictured(folder),deletes:folder=>folder===PROFILES?Boolean(chosen()?.egg?.key):!((pictured(folder)||folder===TEXTURES)&&chosen()?.status==='original')};
 };
 // The window's toolbar is made before its session is asked for: the button made here is the one the session binds.
 let copyButton=null;
 const panel=createLocalFilesWindow({container,tree:createFileManagerFolders({storage,game:'oddballz'}),tool:toolbarDoc=>copyButton=classicPushButton(toolbarDoc,t('oddballz.localFiles.action.copy')),folders:ODDBALLZ_LOCAL_FILE_FOLDERS,bounds:{fileBytes:LOCAL_FILE_LIMITS.fileBytes,nameLength:NAME_LENGTH},
  openStore:async()=>oddballzLocalFilesWindowStore(open),download,reload:false,refusal:oddballzLocalFilesRefusal,session,introKey:globalThis.__REFRAMED_DESKTOP_RESOURCES__===true?'localFiles.desktopIntro':'oddballz.localFiles.intro',i18n:{t,list},onError});
 control.addEventListener('click',()=>{if(!panel.isOpen)void panel.open();},{signal});
 signal?.addEventListener('abort',()=>panel.close());
 control.hidden=false;
 return panel;
}
