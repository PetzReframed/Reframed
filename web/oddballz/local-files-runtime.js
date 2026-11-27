// Local Files in Oddballz, the game's side (port addition: a player's files use the same system as
// Petz 5's, and inside the game only converted forms). A player's own Pop Box songs are kept in the Local Files store
// both games share (../shared/browser-local-files-store-core.js), in a database of this game's own
// (storage.js ODDBALLZ_LOCAL_FILES_DATABASE, "oddballz.local-files.v1"), with this game's table of kinds
// (local-files-types.js). A song is kept there as its sound package (PZSF, FLAC: ../shared/browser-sound-flac.js,
// through the shared keeper) where that is smaller than its WAV, else as its WAV; its record's content ID and size are
// the WAV's, and the WAV is rebuilt and checked against that ID whenever it is read.
// - A playpen that starts gets every stored song as the PCM WAV the box's sound code plays
//   (scene.customPopBoxWaves: '\songs\<name>' to bytes), in the order the songs were added. A song that fails its
//   checks (a damaged package, a record that is not one) is left out for the visit, said once
//   (oddballz.popBoxFilesUnavailable) and never deleted; the box never gets bytes that are not the stored song's.
// - Add Song (pop-box-tunes.js addSong, through scene.addPopBoxSong) stores a new song here and answers the file the
//   store keeps, which the box plays at once.
// - The songs a player added with an earlier build are in a row of the game's own database (storage.js takePopBoxImport).
//   A start still reads that row, after the store, for every name the store did not give: nothing depends on the move.
//   The move itself (migrateOddballzPopBoxSongs) runs in the background a while after a start, one song at a time: the
//   song is put in the store byte for byte under its own name, read back from there (which rebuilds a package and
//   verifies the SHA-256), compared with the SHA-256 of the old file, and only then taken out of the old row, in one
//   transaction of that database. A page that closes between two steps leaves the song in both places; the next
//   start finds the copy, verifies it again and takes the old one out. A song the store does not take, or whose old
//   file cannot be read, stays in the old row and keeps loading from it. Two pages may do this at once: the second
//   finds each copy made and each old song gone. Names do not change, so the box's ticks (the row 'pop-box/excluded',
//   which stays where it is: it is a setting, not a file) still match.
// - removeOddballzLocalSong deletes a stored song (the old row had no way to remove one). No window calls it yet.
// - Palettes (the folder 'colours', local-files-types.js): the one palette a player ticked is the colours the playpen
//   is shown in. Its file name is a preference of the page (ODDBALLZ_PALETTE_PREFERENCE: "oddballz.palette" among the
//   browser's settings, which a backup carries). A starting playpen with none ticked opens no store and has the game's
//   colours; with one it reads that file alone (loadOddballzTickedPalette). The colours are for the picture only
//   (art.js oddballzShownPalette): the game's palette, its look-up and every index it draws stay as they are.
//   It is read at a start only, as Petz 5's palettes are: a tick changed in the window is the
//   next start's, and the running playpen keeps its colours.
// - Skinz and Toyz (the folders 'shelf' and 'toys', local-files-types.js): a player's pictures in place of the game's
//   own filmstrips. The ticked ones' file names are a preference of the page (ODDBALLZ_PICTURES_PREFERENCE:
//   "oddballz.pictures", a list, which a backup carries). A starting game with none ticked opens no store and reads
//   the served bundle as it is; with some it reads those files (withOddballzPlayerPictures) and its bundle gives each
//   one's filmstrip, cut by the game's own frame table, where the game's would be. A picture that is no longer stored,
//   fails its checks or is not of the sheet's size is left out, said in the console, and the game's own is shown.
//   They are used from a start on, not at once: the toys copy and repaint their frames while they are out
//   (food-filmstrip.js), so a filmstrip changed under a running playpen would show both.
// Only storage.js touches browser storage in this game: the store works on the indexedDB the page hands this module.
import {openLocalFilesStoreCore,localFileKey,localFileDigest} from '../shared/browser-local-files-store-core.js';
import {localFileLimits,LocalFileError} from '../shared/browser-local-files-core.js';
import {browserPictureKeeper} from '../shared/browser-picture-keep.js';
import {ODDBALLZ_LOCAL_FILES_DATABASE} from './storage.js';
import {identifyOddballzLocalFile,checkOddballzLocalFile,oddballzLocalFileKinds,oddballzSongPath,oddballzSongName,oddballzPictureTarget} from './local-files-types.js';
import {oddballzShownPalette,readOddballzPalette,oddballzColourLookup,readOddballzFrameTable,readOddballzFilmstrip,oddballzPlayerSheetFrames,oddballzSheetWithColours,oddballzSheetSize} from './art.js';
const SONGS='songs',PALETTES='colours',UNAVAILABLE='Saving songs is unavailable in this browser.';
const reject=(code,detail)=>{throw new LocalFileError(code,detail);};
const seconds=()=>Math.trunc(Date.now()/1000);
// The store, on the IndexedDB it is given. stockSongs: the served box's own tunes, for the songs folder's bounds
// (local-files-types.js oddballzLocalFileKinds); without it the folder has none. create: false makes no database in a
// browser that has none (the open is then refused: absentStore): a player without songs of their own gets no database.
export async function openOddballzLocalFilesStore({indexedDB,keeper=browserPictureKeeper(),limits=localFileLimits(),stockSongs=null,create=true}={}){
 const options={name:ODDBALLZ_LOCAL_FILES_DATABASE,indexedDB,limits,keeper,create,kinds:oddballzLocalFileKinds({stockSongs,totalSongBytes:Number.isFinite(limits.totalBytes)?undefined:Infinity})};
 if(globalThis.__REFRAMED_DESKTOP_RESOURCES__===true)return (await import('../shared/desktop-local-files.js')).createDesktopLocalFiles(options);
 return openLocalFilesStoreCore(options);
}
const storeError=(error,detail)=>error instanceof LocalFileError&&error.code==='store'&&error.detail===detail,absentStore=error=>storeError(error,'absent');
// The store's songs for the box: songs, each {filename, bytes} with its PCM WAV, in the order they were added (their
// records' creation times, then their names); damaged, the songs that failed their checks, {filename, code}.
export async function loadOddballzLocalSongs(store){
 const {files,damaged}=await store.loadFiles({folders:[SONGS]});
 files.sort((a,b)=>a.stat.ctime-b.stat.ctime||(a.key<b.key?-1:a.key>b.key?1:0));
 return{songs:files.map(file=>({filename:oddballzSongPath(file.name),bytes:file.bytes})),damaged:damaged.map(row=>({filename:oddballzSongPath(row.name),code:row.code}))};
}
// Stores a file a player adds as a song (local-files-types.js identifyOddballzLocalFile: the rule for new songs).
// open({stockSongs}) answers the store. Answers the song as it is kept: its name in the box's list and its bytes.
export async function addOddballzLocalSong(open,name,bytes,{stockSongs=null,time=seconds()}={}){
 const found=identifyOddballzLocalFile(name,bytes);let store=null;
 try{store=await open({stockSongs});const record=await store.put({folder:found.folder,name:found.name,bytes:found.bytes,stat:{mtime:time,ctime:time}});return{filename:oddballzSongPath(record.name),bytes:found.bytes};}
 finally{try{store?.close();}catch{}}
}
// Deletes a stored song by its name in the box's list; 'missing' for one that is not stored.
export async function removeOddballzLocalSong(open,filename){
 const name=oddballzSongName(filename);if(name===null)reject('missing');let store=null;
 try{store=await open();return await store.remove(localFileKey(SONGS,name));}
 finally{try{store?.close();}catch{}}
}
// The ticked palette's file name, or null for none. storage: the page's preferences (storage.js
// oddballzPreferenceStorage), or none.
export const ODDBALLZ_PALETTE_PREFERENCE='palette';
export const oddballzTickedPalette=storage=>{const name=storage?.getItem(ODDBALLZ_PALETTE_PREFERENCE);return typeof name==='string'&&name?name:null;};
// A stored palette as the colours to show, 256 x (red, green, blue); null when no palette of that name is stored.
// It rejects for a file that fails its checks, and where the store cannot be opened.
export async function readOddballzLocalPalette(open,name){
 let store=null;
 try{store=await open({create:false});}catch(error){if(absentStore(error))return null;throw error;}
 try{const file=await store.read(localFileKey(PALETTES,name));return file?oddballzShownPalette(checkOddballzLocalFile(PALETTES,file.name,file.bytes).info.table):null;}
 finally{try{store.close();}catch{}}
}
// The ticked palette for a starting playpen: its colours, or null (none is ticked, the ticked one is no longer
// stored, or it cannot be read now: that is said in the console, the playpen has the game's colours and the tick stays).
export async function loadOddballzTickedPalette({open,storage}){
 const name=oddballzTickedPalette(storage);if(name===null)return null;
 try{return await readOddballzLocalPalette(open,name);}
 catch(error){if(!storeError(error,'unavailable'))globalThis.console?.warn('Oddballz could not read the palette '+name+'. The playpen has the game\'s colours.',error);return null;}
}
// Stores a file a player adds as a palette (local-files-types.js identifyOddballzLocalFile); answers its record.
export async function addOddballzLocalPalette(open,name,bytes,{time=seconds()}={}){
 const found=identifyOddballzLocalFile(name,bytes);if(found.kind!=='palette')reject('unknown');let store=null;
 try{store=await open();return await store.put({folder:found.folder,name:found.name,bytes:found.bytes,stat:{mtime:time,ctime:time}});}
 finally{try{store?.close();}catch{}}
}
// The ticked pictures' file names (SHLF.bmp, ...), in the order they were ticked; none for no preference.
export const ODDBALLZ_PICTURES_PREFERENCE='pictures';
export const oddballzTickedPictures=storage=>{const names=storage?.getItem(ODDBALLZ_PICTURES_PREFERENCE);return typeof names==='string'&&names?[...new Set(names.split(',').filter(name=>oddballzPictureTarget(name)?.name===name))]:[];};
// The game's own pictures a player's can replace, of the served bundle. has(stem): the bundle has that filmstrip (an
// older bundle lacks some). size(stem): its sheet's {width, height}, which a picture in its place must have.
// frames(stem, bytes, rgb, colours): a player's picture as its FLM bytes (art.js oddballzPlayerSheetFrames; it throws
// for one that cannot be). sheet(stem, rgb): its sheet with those colours as its colour table, the file a player
// starts from (Download on a game's row: local-files-page.js).
export function oddballzGamePictures(bundle){
 const item=stem=>'filmstrips/'+stem,files=bundle.manifest.files??{},table=async stem=>readOddballzFrameTable(await bundle.file(item(stem)+'.flh'));
 return{has:stem=>Boolean(files[item(stem)+'.flh']&&files[item(stem)+'.flm']),
  size:async stem=>oddballzSheetSize(await table(stem)),
  frames:async(stem,bytes,rgb,colours)=>oddballzPlayerSheetFrames(await table(stem),bytes,rgb,colours),
  sheet:async(stem,rgb)=>oddballzSheetWithColours(await bundle.file(item(stem)+'.flm'),rgb)};
}
// The bundle a starting game reads, with the ticked pictures: {bundle, applied}, applied being the file names in use.
// names: oddballzTickedPictures, not empty. bundle.filmstrip gives a player's filmstrip new each time, as the served
// bundle gives its own. With nothing to use the bundle is the served one itself.
export async function withOddballzPlayerPictures(bundle,{names,open}){
 const strips=new Map(),applied=[],game=oddballzGamePictures(bundle);let store=null,rgb=null,colours=null;
 try{
  store=await open({create:false});
  for(const name of names)try{
   const target=oddballzPictureTarget(name);if(!game.has(target.stem))continue;
   const file=await store.read(localFileKey(target.folder,name));if(!file)continue;
   checkOddballzLocalFile(target.folder,file.name,file.bytes);
   rgb??=readOddballzPalette(await bundle.file('palette'));colours??=oddballzColourLookup(rgb);
   const flh=await bundle.file('filmstrips/'+target.stem+'.flh'),flm=oddballzPlayerSheetFrames(readOddballzFrameTable(flh),file.bytes,rgb,colours);
   strips.set('filmstrips/'+target.stem,()=>readOddballzFilmstrip(flh,flm.slice()));applied.push(name);
  }catch(error){globalThis.console?.warn('Oddballz could not use the picture '+name+'. The game\'s own is shown.',error);}
 }catch(error){if(!absentStore(error)&&!storeError(error,'unavailable'))globalThis.console?.warn('Oddballz could not read its pictures. The game\'s own are shown.',error);}
 finally{try{store?.close();}catch{}}
 return{bundle:strips.size?{...bundle,filmstrip:async name=>strips.get(name)?.()??bundle.filmstrip(name)}:bundle,applied};
}
// Stores a picture a player adds (found: local-files-types.js identifyOddballzLocalFile, of the kind shelf or toy),
// in the place of the one stored under its name; answers its record.
export async function putOddballzLocalPicture(open,found,{time=seconds()}={}){
 let store=null;
 try{store=await open();return await store.put({folder:found.folder,name:found.name,bytes:found.bytes,stat:{mtime:time,ctime:time},replace:true});}
 finally{try{store?.close();}catch{}}
}
// Moves the songs of the old row into the store (see above). files: the old row's Map of '\songs\<name>' to Blob;
// take(filename, size): takes one out of the old row (storage.js takePopBoxImport). store: opened without the songs
// folder's bounds, so that no song a player already has is refused by them. A song keeps its place in the order: its
// record's time is its place before time. Answers {moved: [filename], left: [{filename, code}]}; it never rejects
// for a song.
export async function migrateOddballzPopBoxSongs({store,files,take,time=seconds()}){
 const moved=[],left=[],count=files.size;let place=0;
 for(const [filename,blob]of files){
  const at=time-count+place++;
  try{
   const name=oddballzSongName(filename);if(name===null)reject('stored','name');
   const bytes=new Uint8Array(await blob.arrayBuffer()),id=await localFileDigest(bytes),key=localFileKey(SONGS,name);
   // A copy made by an earlier run, or by another page, is not written again: it is verified like a new one.
   try{await store.put({folder:SONGS,name,bytes,stat:{mtime:at,ctime:at}});}catch(error){if(error?.code!=='exists')throw error;}
   const copy=await store.read(key);
   if(!copy||copy.id!==id||copy.size!==bytes.length)reject('exists',name);
   await take(filename,blob.size);
   moved.push(filename);
  }catch(error){left.push({filename:String(filename),code:typeof error?.code==='string'?error.code:String(error?.name??'unreadable')});}
 }
 return{moved,left};
}
// What the box says of a song that was not stored: its own sentences where it has them (pop-box-tunes.js), else the
// store's refusal, which the panel words (local-files-types.js oddballzLocalFileRefusal).
function boxRefusal(error){
 const code=error?.code;
 if(code==='exists')return Error('A song with this name already exists.');
 if(code==='folder-count')return Error('The Pop Box song list is full.');
 if(code==='folder-quota')return Error('The Pop Box can keep up to 64 MiB of imported songs.');
 if(code==='unknown')return Error('Choose an 8-bit or 16-bit mono or stereo PCM WAV.');
 if(storeError(error,'unavailable'))return Error(UNAVAILABLE);
 return error;
}
// Gives a starting playpen its player's songs and its way to add one.
// open({stockSongs, create}): the store (openOddballzLocalFilesStore on the page's IndexedDB).
// old: the old row, {files, take} (take absent: nothing is moved), or null.
// onFailure(key, error): the page's notice. stopped(): the playpen's storage was retired.
// later(work): runs the background move (default: the keeper's quiet delay after a start, as Petz 5's conversion).
// Answers {unreadable: [FILENAME, ...]}, the songs (upper case) that could not be read for this visit; null when the
// playpen was retired meanwhile.
export async function bindOddballzLocalSongs(scene,{open,old=null,onFailure=()=>{},stopped=()=>false,later=work=>browserPictureKeeper().later(work),time=seconds}){
 const waves=new Map(),loaded=new Set(),unreadable=[],failed=[];let failure=null,store=null,available=true;
 const give=(filename,bytes)=>{waves.set(filename,bytes);loaded.add(filename.toUpperCase());};
 const lost=(filename,error)=>{failure??=error;unreadable.push(filename.toUpperCase());};
 // A browser that has no database yet has no stored song, and none is made for the asking.
 try{store=await open({create:false});}
 catch(error){
  if(!absentStore(error)){
   available=false;
   // A browser without IndexedDB has no store and nothing in it: that is not worth a word.
   if(!storeError(error,'unavailable'))globalThis.console?.warn('Oddballz could not open its Local Files store. Songs added before stay where they were.',error);
  }
 }
 if(store)try{
  const {songs,damaged}=await loadOddballzLocalSongs(store);
  for(const song of songs)give(song.filename,song.bytes);
  failed.push(...damaged);
 }catch(error){failure??=error;}
 finally{try{store.close();}catch{}}
 if(stopped())return null;
 // The old row, as before: every song the store did not give.
 for(const [filename,blob]of old?.files??[]){
  if(loaded.has(filename.toUpperCase()))continue;
  try{give(filename,new Uint8Array(await blob.arrayBuffer()));}
  catch(error){lost(filename,error);}
  if(stopped())return null;
 }
 // A stored song that failed its checks is lost for the visit, unless the old row still had it.
 for(const song of failed)if(!loaded.has(song.filename.toUpperCase()))lost(song.filename,new LocalFileError(song.code,song.filename));
 scene.customPopBoxWaves=waves;
 if(failure)onFailure('oddballz.popBoxFilesUnavailable',failure);
 scene.addPopBoxSong=async(filename,file,stockCount)=>{
  if(stopped()||!available)throw Error(UNAVAILABLE);
  const name=oddballzSongName(filename);if(name===null)reject('name','characters');
  const bytes=new Uint8Array(await file.arrayBuffer());
  try{return await addOddballzLocalSong(open,name,bytes,{stockSongs:stockCount,time:time()});}
  catch(error){throw boxRefusal(error);}
 };
 later(async()=>{
  if(stopped()||!available)return;
  const moving=Boolean(old?.take&&old.files?.size);let quiet=null;
  try{
   quiet=await open({create:moving});
   if(moving){
    const {left}=await migrateOddballzPopBoxSongs({store:quiet,files:old.files,take:old.take,time:time()});
    if(left.length)globalThis.console?.warn('Oddballz keeps '+left.length+' Pop Box song(s) in their old place: '+left.map(row=>row.filename+' ('+row.code+')').join(', '));
   }
   // A song stored while the codec could not run is still its WAV and was not tried: it is packed now.
   await quiet.convert();
  }catch(error){if(!absentStore(error))globalThis.console?.warn('Oddballz could not move its Pop Box songs now. They stay where they were.',error);}
  finally{try{quiet?.close();}catch{}}
 });
 return{unreadable};
}
