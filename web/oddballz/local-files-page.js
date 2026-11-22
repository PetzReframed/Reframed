// File > Local Files... in Oddballz (port addition; owner, 2026-11-21: "You should use the same system", the same
// Local Files window as Petz 5 and no look-alike). The window is Petz 5's own, ../shared/browser-local-files-window.js:
// its frame, its two lists, Upload..., Download, Rename, Delete, the questions, the keys, the results list and the
// layout. This module is Oddballz's part of it: the folders (local-files-types.js) and what each action does here.
// Like every window of the page it does not stop the playpen, and a press beside it is the playpen's (style.css lets
// it through the layer the options panels use). Oddballz has no Reload game: everything here applies at once.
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
// Eggs (a fan-made egg's .esp) is a folder to come (local-files-types.js).
import {createLocalFilesWindow} from '../shared/browser-local-files-window.js';
import {LOCAL_FILE_LIMITS,LocalFileError,localFileNameWith,localWaveFile} from '../shared/browser-local-files-core.js';
import {localFileKey} from '../shared/browser-local-files-store-core.js';
import {ODDBALLZ_LOCAL_FILE_FOLDERS,ODDBALLZ_LOCAL_FILE_KINDS,identifyOddballzLocalFile,oddballzLocalFileRefusal,oddballzSongPath} from './local-files-types.js';
import {popBoxCapacity,popBoxImportBytes,popBoxSongPath} from './pop-box-tunes.js';
import {oddballzPopBoxSongPlaying,oddballzPopBoxSongChanged} from './pop-box.js';
import {readOddballzEggProfile,OddballzEggVisitDateConflict,ODDBALLZ_EGG_PROFILE_MAX_BYTES} from './egg-profile-import.js';
import {oddballzEggProfileRows,oddballzEggProfileBlocked,oddballzEggProfileLike,describeOddballzEggProfile,importOddballzEggProfile,exportOddballzEggProfile} from './egg-profile-page.js';
const MiB=1024*1024,SONGS='songs',PROFILES='profiles',ENDING=ODDBALLZ_LOCAL_FILE_KINDS.music.extension;
// The longest name the rename box takes: what the box's list holds with ".wav" (pop-box-tunes.js popBoxSongPath).
const NAME_LENGTH=63-7-ENDING.length;
// The refusals with a sentence of Oddballz's own (oddballz.localFiles.refused.<code>); the store's and the song
// checks' are Petz 5's (local-files-types.js). 'song-box' carries the Pop Box's own sentence as its detail.
export const ODDBALLZ_LOCAL_FILES_REFUSALS=new Set(['unknown','song-playing','song-last','song-unavailable','profile-out','profile-out-download','profile-unavailable','profile-large','profile-invalid','profile-target','profile-one','profile-date','profile-save','profile-empty','profile-export']);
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
 async function use(work,none){
  let store=null;
  try{store=await open({create:false});}catch(error){if(absent(error))return none();throw error;}
  try{return await work(store);}finally{try{store.close();}catch{}}
 }
 const gone=()=>{throw new LocalFileError('missing');};
 return{list:()=>use(store=>store.list(),()=>[]),read:key=>use(store=>store.read(key),()=>null),
  rename:request=>use(store=>store.rename(request),gone),remove:key=>use(store=>store.remove(key),gone),close(){}};
}
// open: as above. download({name, bytes}): gives the player a file, or null. win: the page's window (the guard of a
// profile write). onError(reason): told of a failure that is no refusal. Answers the window ({open, close, isOpen}),
// or null where the page has no place or no command for it.
export function bindOddballzLocalFiles(doc,world,t,{open,download=null,win=doc.defaultView??null,signal=null,list=names=>names.join(', '),onError=reason=>globalThis.console?.warn('Oddballz Local Files:',reason)}={}){
 const control=doc.getElementById('oddballz-local-files'),container=doc.getElementById('oddballz-window')?.parentElement;
 if(!control||!container?.ownerDocument||typeof open!=='function')return null;
 const tunes=()=>world.openPopBoxTuneSelection?.()??null,box=world.jack??null;
 const same=(a,b)=>a.toUpperCase()===b.toUpperCase();
 const boxed=error=>error?.name==='LocalFileError'?error:new LocalFileError('song-box',String(error?.message??error));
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
  const profileEntries=()=>oddballzEggProfileRows(world,t).map(({egg,key,label})=>({id:'egg:'+key,key:'egg:'+key,name:label,egg,size:0,status:world.crate.out.some(out=>out.tray===egg.tray&&out.slot+1===egg.slot)?'out':'tray',waiting:false,current:false,failed:null}));
  const entries=folder=>folder===PROFILES?profileEntries():songEntries();
  const texts=entry=>p.folder===PROFILES?[entry.name,t('localFiles.type.profiles'),'',t('oddballz.localFiles.status.'+entry.status)]
   :[entry.name,t('localFiles.type.songs'),entry.size?size(entry.size):'',entry.status==='old'?t('oddballz.localFiles.status.old'):entry.waiting?t('oddballz.localFiles.status.nextStart'):t('localFiles.status.'+entry.status)];
  // A song's box is the Pop Box's tick, kept as it is changed; the last ticked tune stays ticked (pop-box-jukebox.js).
  const check=entry=>p.folder===SONGS&&entry.ticks&&tunes()?!entry.off:null;
  function toggle(entry){
   const selection=tunes();if(!selection)return;
   delete status.dataset.code;
   const songs=selection.songs,want=entry.off;
   if(!want&&!songs.some(song=>song.selected&&!same(song.filename,entry.filename))){message(t('oddballz.toys.lastTune'));status.dataset.code='kept';return;}
   const ticked=songs.filter(song=>same(song.filename,entry.filename)?want:song.selected).map(song=>song.filename);
   void run(async()=>{
    try{await selection.accept(ticked);}catch(error){throw boxed(error);}
    p.chosen=entry.id;return t(want?'oddballz.localFiles.done.songOn':'oddballz.localFiles.done.songOff',{name:entry.name});
   }).then(()=>{if(alive())focusList();});
  }
  // The egg an added profile updates: the row chosen in Egg Profiles when the files were given.
  let target=null,profiles=0;
  async function addSong(file,given){
   const selection=tunes();if(!selection)throw new LocalFileError('song-unavailable');
   let stored;
   // The panel's Add Song, with the file's bytes as the window read them.
   try{stored=await selection.addSong({name:file.name,size:file.size,arrayBuffer:async()=>given.buffer});}catch(error){throw boxed(error);}
   const name=stored.slice(stored.lastIndexOf('\\')+1);
   result('added',name,t('localFiles.result.added',{name,folder:t('localFiles.folder.'+SONGS),note:t('oddballz.localFiles.note.songReady')}),{folder:SONGS,ready:true});
   p.folder=SONGS;p.chosen='own:'+localFileKey(SONGS,name);
  }
  async function addFile(file,given,conflicts){
   if(localWaveFile(given)){await addSong(file,given);return;}
   if(!oddballzEggProfileLike(file.name,given)){identifyOddballzLocalFile(file.name,given);throw new LocalFileError('unknown');} //compressed music is refused in the song check's words
   const blocked=oddballzEggProfileBlocked(world);if(blocked)throw new LocalFileError('profile-'+blocked);
   if(given.length>ODDBALLZ_EGG_PROFILE_MAX_BYTES)throw new LocalFileError('profile-large');
   let profile;try{profile=readOddballzEggProfile(given);}catch(error){throw new LocalFileError('profile-invalid',String(error?.message??error));}
   if(!target?.egg)throw new LocalFileError('profile-target');
   if(profiles++)throw new LocalFileError('profile-one');
   conflicts.push({found:{kind:'profile',folder:PROFILES,name:file.name,profile,egg:target.egg,label:target.name,row:target.id},key:target.key,mine:true,game:false});
  }
  // Replace was answered for a profile: the write, after asking the scene again whether it can be made now.
  async function keep(found){
   const blocked=oddballzEggProfileBlocked(world);if(blocked)throw new LocalFileError('profile-'+blocked);
   try{await importOddballzEggProfile(world,found.egg,found.profile,win);}
   catch(error){if(!(error instanceof OddballzEggVisitDateConflict))try{onError(error);}catch{}throw new LocalFileError(error instanceof OddballzEggVisitDateConflict?'profile-date':'profile-save');}
   result('replaced',found.name,t('oddballz.localFiles.result.profile',{name:found.name,egg:found.label}),{folder:PROFILES,ready:true});
   p.folder=PROFILES;p.chosen=found.row;
  }
  // What a song's rename or delete needs of the box: the song's row there, which the box must not be playing.
  function free(entry){
   const selection=tunes(),slot=selection?.slot(entry.filename)??-1;
   if(box&&slot>=0&&oddballzPopBoxSongPlaying(box,slot))throw new LocalFileError('song-playing');
   return selection;
  }
  // The saved ticks follow a song: names leaves the list or joins it for each name of changes (storage.js
  // writePopBoxSelection). A failure leaves the file as it was stored and is told to the page, as Petz 5's.
  async function ticks(names,changes){try{await world.scene.writePopBoxSelection?.(names,changes);}catch(reason){try{onError(reason);}catch{}}}
  async function rename(entry,typed){
   const name=localFileNameWith((typed.toLowerCase().endsWith(ENDING)?typed.slice(0,-ENDING.length):typed)+ENDING,ENDING);
   if(name===entry.name)return'';
   try{popBoxSongPath(name);}catch(error){throw boxed(error);}
   const selection=free(entry),to=oddballzSongPath(name);
   if(!same(to,entry.filename)&&selection&&selection.slot(to)>=0)throw new LocalFileError('exists');
   await p.store.rename({key:entry.key,name});
   const row=selection?.renameSong(entry.filename,to)??null;
   if(row&&box)oddballzPopBoxSongChanged(box,world,row.slot,false);
   if(!same(to,entry.filename))await ticks(row&&!row.selected?[to.toUpperCase()]:[],[entry.filename.toUpperCase(),to.toUpperCase()]);
   p.chosen='own:'+localFileKey(SONGS,name);
   return t('localFiles.done.renamed',{old:entry.name,name});
  }
  async function remove(question){
   const entry=question.entry,selection=free(entry);
   if(selection?.songs.some(song=>song.selected&&same(song.filename,entry.filename))&&!selection.songs.some(song=>song.selected&&!same(song.filename,entry.filename)))throw new LocalFileError('song-last');
   await p.store.remove(entry.key);
   const row=selection?.removeSong(entry.filename)??null;
   if(row&&box)oddballzPopBoxSongChanged(box,world,row.slot,true);
   await ticks([],[entry.filename.toUpperCase()]);
   p.chosen=null;
   return t('localFiles.done.deleted',{name:entry.name});
  }
  async function read(entry){
   if(p.folder!==PROFILES)return p.store.read(entry.key);
   if(oddballzEggProfileBlocked(world)==='out')throw new LocalFileError('profile-out-download');
   try{return exportOddballzEggProfile(world,entry.egg);}
   catch(error){const reason=String(error?.message??error);throw new LocalFileError(reason.startsWith('No supported fields')?'profile-empty':'profile-export',reason);}
  }
  // Delete, F2 or Enter on a row that has no such action: the window says why.
  function keyRefused(entry,key){
   if(p.folder===PROFILES){if(key==='Enter')return false;message(t('oddballz.localFiles.readonlyProfile'));return true;}
   if(!entry.key){message(t(entry.status==='old'?'oddballz.localFiles.readonlyOld':'oddballz.localFiles.readonlyStock'));return true;}
   return false;
  }
  function usage(){
   const songs=p.rows.filter(row=>row.folder===SONGS),stock=tunes()?.songs.filter(song=>tunes().stock(song.filename)).length??0;
   return t('oddballz.localFiles.usage',{files:t('localFiles.count',{count:songs.length}),size:megabytes(songs.reduce((sum,row)=>sum+row.size,0)),limit:popBoxImportBytes/MiB,songs:Math.max(0,popBoxCapacity-stock)});
  }
  return{entries,texts,check,keyRefused,addFile,keep,rename,remove,read,usage,
   refresh:async()=>{p.rows=await p.store.list();},
   addBegin:()=>{target=p.folder===PROFILES?chosen():null;profiles=0;},
   count:folder=>folder.id===SONGS?p.rows.filter(row=>row.folder===SONGS).length:0,
   pressed:(entry,{boxed:onBox})=>{if(onBox&&check(entry)!==null)toggle(entry);},
   space:entry=>{if(check(entry)===null)return false;toggle(entry);return true;},
   statusColumn:folder=>folder===PROFILES?'localFiles.column.where':'localFiles.column.status',
   replaceQuestion:question=>question.conflicts.map(({found})=>t('oddballz.localFiles.confirm.profile',{name:found.name,egg:found.label,values:describeOddballzEggProfile(found.profile,t)})).join('\n'),
   renames:folder=>folder===SONGS,deletes:folder=>folder===SONGS};
 };
 const panel=createLocalFilesWindow({container,folders:ODDBALLZ_LOCAL_FILE_FOLDERS,bounds:{fileBytes:LOCAL_FILE_LIMITS.fileBytes,nameLength:NAME_LENGTH},
  openStore:async()=>oddballzLocalFilesWindowStore(open),download,reload:false,refusal:oddballzLocalFilesRefusal,session,introKey:'oddballz.localFiles.intro',i18n:{t,list},onError});
 control.addEventListener('click',()=>{if(!panel.isOpen)void panel.open();});
 signal?.addEventListener('abort',()=>panel.close());
 control.hidden=false;
 return panel;
}
