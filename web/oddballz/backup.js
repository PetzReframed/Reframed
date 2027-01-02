// File > Back Up... and Restore... in Oddballz (port additions: the same Back Up and Restore as Petz 5's).
// One ZIP of everything a player would lose with this browser's data, in the container Petz 5's backup uses
// (../shared/browser-file-backup.js), opened and checked with the parts both games share
// (../shared/browser-backup-core.js). The page loads this module when one of the two rows is first used
// (backup-page.js); it touches no browser storage itself and works on the stores it is given.
//
// The archive, readable with any ZIP tool:
// - backup.json, first: {format: "oddballz-player-backup", version: 1, game, songs, photos, settings}. The format is
//   the game's mark: Petz 5's Restore refuses this archive and this Restore refuses Petz 5's, each saying whose it is.
// - Oddballz/Game/saved.json: the player's rows of the game's database (storage.js oddballzBackupRowName: each
//   slot's values, what each egg learned, the coats, the toy options, the tunes left out of the Pop Box, the eggs'
//   names and notes), as {format: "oddballz-saved-rows", version: 1, rows}, one row a line, in the order of their
//   names. A row is the stored record itself; a byte table (what an egg learned) is {"$bytes": "<hex>"}. One list of
//   rows and not an egg profile (.ini) per egg: the original's profile has fields for some of a slot's values only,
//   and none for a brain, a coat or an option, so only the rows themselves give back exactly what was stored.
//   backup.json names the member by SHA-256, size and row count.
// - Oddballz/Songs/<name>.wav: each of the player's own Pop Box songs, the file the Local Files store gives for a
//   download (its WAV, also for a song the store keeps packed), listed in backup.json's songs by its path in the box
//   (songs\<name>), SHA-256, size and file times. A song an older build's row still holds is carried the same way.
// - Oddballz/Palettes/<name>.bmp: each of the player's palettes (Local Files > Palettes), the BMP the store gives for a
//   download, listed in backup.json's palettes (palettes\<name>) as a song is. A backup without palettes has no
//   such list, as before there were any. Which palette is ticked is a preference, carried with the settings.
// - Oddballz/Skinz/<name>.bmp and Oddballz/Toyz/<name>.bmp: each of the player's pictures for the Toy Shelf and the
//   toys (Local Files > Skinz and Toyz), carried and listed (backup.json's pictures: skinz\<name>, toyz\<name>) as
//   the palettes are; which ones are ticked is a preference too.
// - Oddballz/Photos/<name>: each photo of the Picture Gallery as its file, listed in photos (Photos\<name>), as Petz 5's
//   backup lists its photos. A photo's gallery name and star are no part of its file and are not carried.
// - Oddballz/Settings/storage.json: this game's settings keys of the browser's local storage (storage.js
//   oddballzSettingsKey), [key, value] pairs in key order, named in backup.json by SHA-256, size and key count.
// A section with nothing in it has no member: game and settings are then absent from backup.json.
//
// Restore checks the whole archive before it writes: backup.json's shape, every member against its entry (size and
// SHA-256), every row's shape, every song with the store's own checks, every photo, every key; a member backup.json
// does not list refuses the backup, as does one it lists that is missing. Then, in this order:
// 1. songs are added to the Local Files store in one transaction: all of them or none; a stored name is kept; then
//    the palettes, in the same way;
// 2. photos are added to the gallery's store: each whole or not at all; a stored name is kept;
// 3. the player's rows are replaced as one set in one transaction (storage.js replaceOddballzBackupRows): the old set
//    or the backup's, never a mix;
// 4. the settings keys are replaced as one set; a failed write puts the previous keys back.
// A failure, or a page closed, between two steps leaves each store whole in its old or its new state. A backup
// without rows or without settings leaves the ones in this browser as they are.
import {backupArchiveFilename,createBackupArchiveWriter} from '../shared/browser-file-backup.js';
import {GAME_BACKUP_LIST,GAME_BACKUP_FORMATS,backupExactKeys as exactKeys,backupDigest as digest,openGameBackupArchive,backupSettingsBytes,readBackupSettingsMember,localFileBackupEntries} from '../shared/browser-backup-core.js';
import {localFileLimits} from '../shared/browser-local-files-core.js';
import {localFileKey} from '../shared/browser-local-files-store-core.js';
import {browserPhotoBackupEntries} from '../shared/browser-native-photo-storage.js';
import {oddballzBackupRowName,oddballzSettingsKey,oddballzEggCopiesText} from './storage.js';
import {checkOddballzLocalFile,checkOddballzLocalFileHead,oddballzSongName,oddballzSongPath} from './local-files-types.js';
export const ODDBALLZ_BACKUP_FORMAT=GAME_BACKUP_FORMATS.oddballz,ODDBALLZ_BACKUP_VERSION=1;
export const ODDBALLZ_BACKUP_GAME_MEMBER='Oddballz/Game/saved.json',ODDBALLZ_BACKUP_GAME_FORMAT='oddballz-saved-rows';
export const ODDBALLZ_BACKUP_SETTINGS_MEMBER='Oddballz/Settings/storage.json',ODDBALLZ_BACKUP_SETTINGS_FORMAT='oddballz-browser-settings';
export const ODDBALLZ_BACKUP_LIMITS=Object.freeze({rows:4096,rowValues:4096,textLength:1048576,gameBytes:16*1024*1024,settingsKeys:256,settingsBytes:1048576});
const SONGS='songs',SONG_MEMBERS='Oddballz/Songs/',PHOTO_MEMBERS='Oddballz/Photos/',PHOTO_PATHS='Photos\\',SHARED_PHOTO_PATHS='PetzPix\\';
const PALETTES='colours',PALETTE_MEMBERS='Oddballz/Palettes/',PALETTE_PATHS='palettes\\';
const TEXTURES='coats',TEXTURE_MEMBERS='Oddballz/Textures/',TEXTURE_PATHS='textures\\';
// The picture folders (Local Files > Skinz and Toyz), each with its members' folder and its paths' beginning.
const PICTURES=Object.freeze({shelf:Object.freeze({members:'Oddballz/Skinz/',paths:'skinz\\'}),toys:Object.freeze({members:'Oddballz/Toyz/',paths:'toyz\\'}),splash:Object.freeze({members:'Oddballz/Splash/',paths:'splash\\'})});
const MEMBER=/^(?:backup\.json|Oddballz\/Game\/saved\.json|Oddballz\/Songs\/[^/\\\x00-\x1f]+|Oddballz\/Palettes\/[^/\\\x00-\x1f]+|Oddballz\/Textures\/[^/\\\x00-\x1f]+|Oddballz\/(?:Skinz|Toyz|Splash)\/[^/\\\x00-\x1f]+|Oddballz\/Photos\/[^/\\\x00-\x1f]+|Oddballz\/Settings\/storage\.json)$/;
const OTHER_GAME='This is a Petz Reframed backup. Open File > Restore... in Petz Reframed.',BABYZ_GAME='This is a Babyz Reframed backup. Open File > Restore in Babyz Reframed.',NOT_OURS='This file is not an Oddballz backup.';
const songMember=name=>SONG_MEMBERS+name,photoMember=name=>PHOTO_MEMBERS+name;
// A song's path in a backup: its name in the box's list without the leading backslash (songs\<name>).
const songPath=name=>oddballzSongPath(name).slice(1),songOfPath=path=>typeof path==='string'?oddballzSongName('\\'+path):null;
const whole=Number.isSafeInteger,text=value=>typeof value==='string';
const encoder=new TextEncoder();

// A stored value as JSON and back, exactly: null, text, a truth value, a finite number, a list, a plain record and a
// byte table ({"$bytes": "<hex>"}). Anything else (a Map, a file, a number JSON cannot hold) is refused, so a row is
// either carried exactly or left out by name, never changed.
const BYTES='$bytes';
function pack(value,depth=0){
 if(depth>12)throw Error('A saved row is nested too deep.');
 if(value===null||typeof value==='string'||typeof value==='boolean')return value;
 if(typeof value==='number'){if(!Number.isFinite(value)||Object.is(value,-0))throw Error('A saved row has a number a backup cannot hold.');return value;}
 if(value instanceof Uint8Array)return{[BYTES]:Array.from(value,byte=>byte.toString(16).padStart(2,'0')).join('')};
 if(Array.isArray(value)){const out=[];for(let i=0;i<value.length;i++)out.push(pack(value[i],depth+1));return out;}
 if(typeof value==='object'&&[Object.prototype,null].includes(Object.getPrototypeOf(value))){
  const out={};
  for(const [key,item] of Object.entries(value)){if(key.startsWith('$')||key==='__proto__')throw Error('A saved row has a field a backup cannot hold.');out[key]=pack(item,depth+1);}
  return out;
 }
 throw Error('A saved row has a value a backup cannot hold.');
}
function unpack(value,depth=0){
 if(depth>12)throw Error('A saved row is nested too deep.');
 if(value===null||typeof value==='string'||typeof value==='boolean')return value;
 if(typeof value==='number'){if(!Number.isFinite(value)||Object.is(value,-0))throw Error('A saved row has a malformed number.');return value;}
 if(Array.isArray(value))return value.map(item=>unpack(item,depth+1));
 if(typeof value!=='object')throw Error('A saved row has a malformed value.');
 if(Object.hasOwn(value,BYTES)){
  const hex=value[BYTES];
  if(!exactKeys(value,[BYTES])||typeof hex!=='string'||!/^(?:[0-9a-f]{2})*$/.test(hex))throw Error('A saved row has a malformed byte table.');
  const bytes=new Uint8Array(hex.length/2);
  for(let i=0;i<bytes.length;i++)bytes[i]=parseInt(hex.slice(i*2,i*2+2),16);
  return bytes;
 }
 const out={};
 for(const [key,item] of Object.entries(value)){if(key.startsWith('$')||key==='__proto__')throw Error('A saved row has a malformed field.');out[key]=unpack(item,depth+1);}
 return out;
}
// Whether a row is one a backup holds, in the shape the game reads (storage.js readCreatureProfiles), with nothing
// else in it. Back Up leaves out a stored row that is not (and counts it); Restore refuses a backup with one.
const TOY=/^toy\/(?:1|2[1-4]|40|43|46|47|48|50|58|68|96|10[0-8]|129|138|20[0-2])$/,TOY_WORDS=/^toy\/(?:1|201|202)$/;
export function oddballzBackupRowValid(row){
 const id=row?.id,limits=ODDBALLZ_BACKUP_LIMITS;
 if(!oddballzBackupRowName(id)||id.length>200||/[\x00-\x1f]/.test(id))return false;
 if(id.startsWith('slider/'))return /^slider\/\d{1,5}\/\d{1,5}$/.test(id)&&exactKeys(row,['id','values'])&&Array.isArray(row.values)&&row.values.length<=limits.rowValues&&
  row.values.every(pair=>Array.isArray(pair)&&pair.length===2&&whole(pair[0])&&whole(pair[1]))&&new Set(row.values.map(pair=>pair[0])).size===row.values.length;
 if(id.startsWith('brain/'))return exactKeys(row,['id','brain'])&&row.brain!==null&&typeof row.brain==='object'&&!Array.isArray(row.brain)&&!(row.brain instanceof Uint8Array);
 if(id.startsWith('paint/'))return (exactKeys(row,['id','paint'])||exactKeys(row,['id','paint','paintBallIds']))&&text(row.paint)&&row.paint.length<=limits.textLength&&
  (row.paintBallIds===undefined||Array.isArray(row.paintBallIds)&&row.paintBallIds.length<=limits.rowValues&&row.paintBallIds.every(ball=>whole(ball)&&ball>=0));
 if(id.startsWith('toy/')){
  const value=row.value;
  if(id==='toy/203')return exactKeys(row,['id','value'])&&oddballzEggCopiesText(value)&&value.length<=limits.textLength; //the egg copies (egg-copies.js)
  return TOY.test(id)&&exactKeys(row,['id','value'])&&(Number.isFinite(value)||text(value)&&value.length<=limits.textLength||typeof value==='boolean'||
   TOY_WORDS.test(id)&&Array.isArray(value)&&value.length<=limits.rowValues&&value.every(Number.isInteger));
 }
 if(id==='pop-box/excluded')return exactKeys(row,['id','names'])&&Array.isArray(row.names)&&row.names.length<=limits.rowValues&&row.names.every(name=>text(name)&&name.length<=260);
 return exactKeys(row,['id','text'])&&text(row.text)&&row.text.length<=limits.textLength; //egg-name/<tray>/<slot>, egg-notes/<page>
}
const gameBackupBytes=rows=>encoder.encode('{"format":'+JSON.stringify(ODDBALLZ_BACKUP_GAME_FORMAT)+',"version":1,"rows":[\n'+rows.map(row=>JSON.stringify(row)).join(',\n')+'\n]}\n');
// The native live save uses the same editable format as the Game member of a backup.
export function encodeOddballzSavedRows(rows){
 if(rows.length>ODDBALLZ_BACKUP_LIMITS.rows||rows.some(row=>!oddballzBackupRowValid(row)))throw Error('Invalid Oddballz save rows.');
 const bytes=gameBackupBytes(rows.map(row=>pack(row)));
 if(bytes.length>ODDBALLZ_BACKUP_LIMITS.gameBytes)throw Error('Oddballz save is too large.');
 return bytes;
}
export function decodeOddballzSavedRows(bytes){
 if(bytes.length>ODDBALLZ_BACKUP_LIMITS.gameBytes)throw Error('Oddballz save is too large.');
 const record=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 return decodeGameRows(record);
}
function gameBackupRows(meta,bytes,id){
 if(!exactKeys(meta,['id','size','rows'])||!bytes||meta.id!==id||meta.size!==bytes.length||!whole(meta.rows)||meta.rows<1||meta.rows>ODDBALLZ_BACKUP_LIMITS.rows||bytes.length>ODDBALLZ_BACKUP_LIMITS.gameBytes)throw Error('Saved eggs backup has a missing or malformed entry.');
 let record;try{record=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Error('Saved eggs backup is not readable.');}
 if(record?.rows?.length!==meta.rows)throw Error('Saved eggs backup has a missing or malformed entry.');
 return decodeGameRows(record);
}
function decodeGameRows(record){
 if(!exactKeys(record,['format','version','rows'])||record.format!==ODDBALLZ_BACKUP_GAME_FORMAT||record.version!==1||!Array.isArray(record.rows)||record.rows.length>ODDBALLZ_BACKUP_LIMITS.rows)throw Error('Saved eggs backup is not a supported list of rows.');
 const rows=[],names=new Set();
 for(const packed of record.rows){
  let row=null;try{row=unpack(packed);}catch{}
  if(!row||Array.isArray(row)||row instanceof Uint8Array||!oddballzBackupRowValid(row)||names.has(row.id))throw Error('Saved eggs backup has a malformed or duplicate row.');
  names.add(row.id);rows.push(row);
 }
 return rows;
}
// A store that is not there: the Local Files store opened without making it (local-files-runtime.js, create: false).
const absent=error=>error?.code==='store'&&error.detail==='absent';
const unavailable=error=>error?.code==='store'&&error.detail==='unavailable';

// Back Up. game: {read()}, the player's rows and an older build's songs (storage.js readOddballzBackupRows).
// songs: {open({create})}, the Local Files store, refused or null where the browser has none. photos: {open({create})},
// the gallery's photo store, null where the browser has none. settings: the settings backup store, or null. None of
// them is made for the asking. time: the file time, in seconds, of a song an older build's row holds.
// Answers {file, rows, songs, songBytes, photos, settings, leftOut: {rows, songs}}: the ZIP as a File and what it
// holds; leftOut counts the stored rows this build cannot read or a backup cannot hold, and the old songs that cannot
// be used, which stay in this browser as they are.
export async function exportOddballzBackup({game,songs=null,photos=null,settings=null,time=Math.trunc(Date.now()/1000),signal=null}){
 signal?.throwIfAborted();
 const members=new Map(),add=(member,part)=>{if(members.has(member))throw Error('Player backup has two files named '+member+'.');members.set(member,part);};
 const {rows:stored,oldSongs}=await game.read(),rows=[],leftOut={rows:0,songs:0};
 for(const row of stored){
  let packed=null;try{if(oddballzBackupRowValid(row))packed=pack(row);}catch{}
  if(packed)rows.push(packed);else leftOut.rows++;
 }
 if(rows.length>ODDBALLZ_BACKUP_LIMITS.rows)throw Error('This browser holds more saved rows than a backup carries.');
 const gameBytes=rows.length?gameBackupBytes(rows):null;
 if(gameBytes){if(gameBytes.length>ODDBALLZ_BACKUP_LIMITS.gameBytes)throw Error('The saved eggs are larger than a backup carries.');add(ODDBALLZ_BACKUP_GAME_MEMBER,{bytes:gameBytes});}
 const settingEntries=settings?settings.loadEntries():[],settingBytes=settingEntries.length?backupSettingsBytes(ODDBALLZ_BACKUP_SETTINGS_FORMAT,settingEntries):null;
 if(settingBytes)add(ODDBALLZ_BACKUP_SETTINGS_MEMBER,{bytes:settingBytes});
 // The songs one at a time: each is read and checked a piece at a time by the store (backupEntry; one that fails stops
 // the backup by name: nothing is left out silently) and the Blob the store gives becomes its member.
 // The palettes are files of the same store and are carried the same way.
 const songList=[],paletteList=[],textureList=[],pictureList=[],held=new Set();
 let store=null;
 if(songs)try{store=await songs.open({create:false});}catch(error){if(!absent(error)&&!unavailable(error))throw error;}
 if(store)try{
  for(const row of await store.list()){
   signal?.throwIfAborted();
   const pictures=Object.hasOwn(PICTURES,row.folder)?PICTURES[row.folder]:null;
   if(row.folder!==SONGS&&row.folder!==PALETTES&&row.folder!==TEXTURES&&!pictures)continue;
   const what=row.folder===SONGS?'song':row.folder===TEXTURES?'texture':pictures?'picture':'palette';
   let file;
   try{file=await store.backupEntry(row.key);}
   catch(error){
    if(error?.code==='store')throw Error('A '+what+' could not be read just now: '+row.name+'. Nothing was changed. Back up again.');
    throw Error('A '+what+' is damaged: '+row.name+'. Delete it in File > File Manager..., then back up again.');
   }
   if(!file)continue;
   if(pictures){
    pictureList.push({id:file.id,path:pictures.paths+file.name,size:file.size,ctime:file.stat.ctime,mtime:file.stat.mtime});
    add(pictures.members+file.name,{blob:file.blob,size:file.size,crc:file.crc});
    continue;
   }
   if(row.folder===TEXTURES){
    textureList.push({id:file.id,path:TEXTURE_PATHS+file.name,size:file.size,ctime:file.stat.ctime,mtime:file.stat.mtime});
    add(TEXTURE_MEMBERS+file.name,{blob:file.blob,size:file.size,crc:file.crc});
    continue;
   }
   if(row.folder===PALETTES){
    paletteList.push({id:file.id,path:PALETTE_PATHS+file.name,size:file.size,ctime:file.stat.ctime,mtime:file.stat.mtime});
    add(PALETTE_MEMBERS+file.name,{blob:file.blob,size:file.size,crc:file.crc});
    continue;
   }
   held.add(file.key);songList.push({id:file.id,path:songPath(file.name),size:file.size,ctime:file.stat.ctime,mtime:file.stat.mtime});
   add(songMember(file.name),{blob:file.blob,size:file.size,crc:file.crc});
  }
 }finally{try{store.close();}catch{}}
 // A song an older build's row still holds (it is moved to the store in the background after a start): carried as
 // the file it is, under the times its move would give it, unless the store already has that name.
 let at=0;
 for(const [filename,blob] of oldSongs){
  signal?.throwIfAborted();
  const name=oddballzSongName(filename),stamp=time-oldSongs.size+at++;
  if(name!==null&&held.has(localFileKey(SONGS,name)))continue;
  let bytes=null;
  try{if(name===null||!MEMBER.test(songMember(name)))throw Error('name');bytes=new Uint8Array(await blob.arrayBuffer());checkOddballzLocalFile(SONGS,name,bytes);}catch{bytes=null;}
  if(!bytes){leftOut.songs++;continue;}
  held.add(localFileKey(SONGS,name));songList.push({id:await digest(bytes),path:songPath(name),size:bytes.length,ctime:stamp,mtime:stamp});
  add(songMember(name),{bytes});
 }
 let photoFiles=[],album=null;
 if(photos)album=await photos.open({create:false});
 if(album)try{photoFiles=await album.loadFiles();}finally{try{album.close();}catch{}}
 for(const photo of photoFiles)add(photoMember(photo.name),{bytes:photo.bytes});
 signal?.throwIfAborted();
 const manifest={format:ODDBALLZ_BACKUP_FORMAT,version:ODDBALLZ_BACKUP_VERSION,
  ...(gameBytes?{game:{id:await digest(gameBytes),size:gameBytes.length,rows:rows.length}}:{}),
  songs:songList,
  photos:photoFiles.map(photo=>({id:photo.id,path:PHOTO_PATHS+photo.name,size:photo.bytes.length,ctime:photo.stat.ctime,mtime:photo.stat.mtime})),
  ...(paletteList.length?{palettes:paletteList}:{}),
  ...(textureList.length?{textures:textureList}:{}),
  ...(pictureList.length?{pictures:pictureList}:{}),
  ...(settingBytes?{settings:{id:await digest(settingBytes),size:settingBytes.length,keys:settingEntries.length}}:{})};
 const writer=createBackupArchiveWriter();
 writer.add(GAME_BACKUP_LIST,{bytes:encoder.encode(JSON.stringify(manifest))});
 for(const [member,part] of members)writer.add(member,part);
 return{file:new File(writer.finish(),backupArchiveFilename(ODDBALLZ_BACKUP_FORMAT),{type:'application/zip',lastModified:0}),
  rows:rows.length,songs:songList.length,songBytes:songList.reduce((sum,song)=>sum+song.size,0),palettes:paletteList.length,textures:textureList.length,pictures:pictureList.length,photos:photoFiles.length,settings:settingEntries.length,leftOut};
}

// Restore. file: the ZIP. game: {replace(rows)} (storage.js replaceOddballzBackupRows). songs and photos: as for Back
// Up; each is made (create: true) only when the backup has a song or a photo to add. settings: the settings backup
// store. beforeRestore(found): asked once the whole archive is checked and nothing is written yet, with what the
// backup holds ({rows, songs, photos, settings}); the page stops the running playpen's own saving there, so that
// nothing it writes later can cover what is restored. A false answer stops the restore with nothing changed.
// Answers what was done, {songs, photos, rows, settings} (songs and photos as their stores answer: imported,
// duplicates, kept), or null when it was stopped.
export async function restoreOddballzBackup({file,game,songs=null,photos=null,settings=null,beforeRestore=async()=>true}){
 const {manifest:listed,members}=await openGameBackupArchive(file,MEMBER,mark=>mark===ODDBALLZ_BACKUP_FORMAT?null:mark===GAME_BACKUP_FORMATS.petz?OTHER_GAME:mark===GAME_BACKUP_FORMATS.babyz?BABYZ_GAME:NOT_OURS);
 const manifest=listed??{},withGame=Object.hasOwn(manifest,'game'),withSettings=Object.hasOwn(manifest,'settings'),withPalettes=Object.hasOwn(manifest,'palettes'),withTextures=Object.hasOwn(manifest,'textures'),withPictures=Object.hasOwn(manifest,'pictures');
 if(whole(manifest.version)&&manifest.version>ODDBALLZ_BACKUP_VERSION)throw Error('This backup was made by a newer Oddballz than this one. Update the game, then restore again.');
 if(!exactKeys(manifest,['format','version','songs','photos',...(withGame?['game']:[]),...(withSettings?['settings']:[]),...(withPalettes?['palettes']:[]),...(withTextures?['textures']:[]),...(withPictures?['pictures']:[])])||manifest.version!==ODDBALLZ_BACKUP_VERSION)throw Error('This file is not a supported Oddballz backup.');
 // Every member but a song is small and is read now, by its content ID; the songs are read and checked one at a
 // time below, and only their slices of the backup are kept.
 const ids=new Map(),files=new Map(),bytesOf=new Map();
 for(const [member,found] of members){
  if(member.startsWith(SONG_MEMBERS))continue;
  const bytes=await found.read(),id=await digest(bytes);
  ids.set(member,id);files.set(id,bytes);bytesOf.set(member,bytes);
 }
 const rows=withGame?gameBackupRows(manifest.game,bytesOf.get(ODDBALLZ_BACKUP_GAME_MEMBER),ids.get(ODDBALLZ_BACKUP_GAME_MEMBER)):null;
 const songEntries=await localFileBackupEntries(manifest.songs,async member=>{
  const found=members.get(member);if(!found)return null;
  const blob=found.blob();return blob?{blob,crc:found.crc}:{bytes:await found.read()};
 },{limits:songs?.limits??localFileLimits(),check:checkOddballzLocalFile,checkHead:checkOddballzLocalFileHead,
  place:path=>{const name=songOfPath(path);return name?{folder:SONGS,name,member:songMember(name)}:null;}});
 for(const entry of songEntries)ids.set(entry.member,entry.id); //each checked against its content ID as it was read
 // The palettes are small and were read above: each is checked whole, as a stored palette is.
 const paletteEntries=withPalettes?await localFileBackupEntries(manifest.palettes,async member=>{const bytes=bytesOf.get(member);return bytes?{bytes}:null;},
  {limits:songs?.limits??localFileLimits(),check:checkOddballzLocalFile,checkHead:checkOddballzLocalFileHead,
   place:path=>{const name=path.startsWith(PALETTE_PATHS)?path.slice(PALETTE_PATHS.length):'';return name&&!/[\\/]/.test(name)?{folder:PALETTES,name,member:PALETTE_MEMBERS+name}:null;}}):[];
 const textureEntries=withTextures?await localFileBackupEntries(manifest.textures,async member=>{const bytes=bytesOf.get(member);return bytes?{bytes}:null;},
  {limits:songs?.limits??localFileLimits(),check:checkOddballzLocalFile,checkHead:checkOddballzLocalFileHead,
   place:path=>{const name=path.startsWith(TEXTURE_PATHS)?path.slice(TEXTURE_PATHS.length):'';return name&&!/[\\/]/.test(name)?{folder:TEXTURES,name,member:TEXTURE_MEMBERS+name}:null;}}):[];
 // The pictures likewise, each in the folder its path names.
 const pictureEntries=withPictures?await localFileBackupEntries(manifest.pictures,async member=>{const bytes=bytesOf.get(member);return bytes?{bytes}:null;},
  {limits:songs?.limits??localFileLimits(),check:checkOddballzLocalFile,checkHead:checkOddballzLocalFileHead,
   place:path=>{
    const folder=Object.keys(PICTURES).find(id=>path.startsWith(PICTURES[id].paths)),name=folder?path.slice(PICTURES[folder].paths.length):'';
    return name&&!/[\\/]/.test(name)?{folder,name,member:PICTURES[folder].members+name}:null;
   }}):[];
 if(!Array.isArray(manifest.photos))throw Error('Photo backup has missing or malformed entries.');
 const photoEntries=await browserPhotoBackupEntries(manifest.photos.map(entry=>exactKeys(entry,['id','path','size','ctime','mtime'])&&text(entry.path)&&entry.path.startsWith(PHOTO_PATHS)?{...entry,path:SHARED_PHOTO_PATHS+entry.path.slice(PHOTO_PATHS.length)}:null),files);
 const settingEntries=withSettings?readBackupSettingsMember(manifest.settings,bytesOf.get(ODDBALLZ_BACKUP_SETTINGS_MEMBER),ids.get(ODDBALLZ_BACKUP_SETTINGS_MEMBER),{format:ODDBALLZ_BACKUP_SETTINGS_FORMAT,accepts:oddballzSettingsKey}):null;
 if(settingEntries&&(settingEntries.length>ODDBALLZ_BACKUP_LIMITS.settingsKeys||manifest.settings.size>ODDBALLZ_BACKUP_LIMITS.settingsBytes))throw Error('Settings backup holds more than this game keeps.');
 const expected=[...(withGame?[[ODDBALLZ_BACKUP_GAME_MEMBER,manifest.game.id]]:[]),...songEntries.map(entry=>[entry.member,entry.id]),...paletteEntries.map(entry=>[entry.member,entry.id]),...textureEntries.map(entry=>[entry.member,entry.id]),...pictureEntries.map(entry=>[entry.member,entry.id]),...photoEntries.map(entry=>[photoMember(entry.name),entry.id]),...(withSettings?[[ODDBALLZ_BACKUP_SETTINGS_MEMBER,manifest.settings.id]]:[])];
 if(expected.length!==members.size||expected.some(([member,id])=>ids.get(member)!==id))throw Error('Player backup files do not match its backup.json list.');
 if(withGame&&typeof game?.replace!=='function')throw Error('This backup has saved eggs, which need the game\'s storage.');
 if(songEntries.length&&!songs)throw Error('This backup has songs, which need File Manager storage.');
 if(paletteEntries.length&&!songs)throw Error('This backup has palettes, which need File Manager storage.');
 if(textureEntries.length&&!songs)throw Error('This backup has textures, which need File Manager storage.');
 if(pictureEntries.length&&!songs)throw Error('This backup has pictures, which need File Manager storage.');
 if(photoEntries.length&&!photos)throw Error('This backup has photos, which need the photo store.');
 if(withSettings&&!settings)throw Error('This backup has preferences, which need this browser\'s settings storage.');
 // The songs must fit this browser's store beside the ones it holds: found out now, while nothing has changed. A
 // browser without the store has room for what the checks above allowed.
 if(songEntries.length||paletteEntries.length||textureEntries.length||pictureEntries.length){
  let store=null;
  try{store=await songs.open({create:false});}catch(error){if(!absent(error))throw error;}
  if(store)try{await store.fits([...songEntries,...paletteEntries,...textureEntries,...pictureEntries]);}
  catch{throw Error('This browser has no room for the '+(pictureEntries.length||textureEntries.length?'songs, palettes, textures and pictures':paletteEntries.length?'songs and palettes':'songs')+' of this backup. Delete some in File > File Manager..., then restore again.');}
  finally{try{store.close();}catch{}}
 }
 if(!await beforeRestore({rows:rows?.length??0,songs:songEntries.length,photos:photoEntries.length,settings:settingEntries?.length??0}))return null;
 const none={imported:0,duplicates:0,kept:0,total:0},result={songs:none,photos:none,rows:0,settings:0};
 if(songEntries.length){
  const store=await songs.open({create:true});
  try{result.songs=await store.restoreFiles(songEntries);}finally{try{store.close();}catch{}}
 }
 if(paletteEntries.length){
  const store=await songs.open({create:true});
  try{result.palettes=await store.restoreFiles(paletteEntries);}finally{try{store.close();}catch{}}
 }
 if(textureEntries.length){
  const store=await songs.open({create:true});
  try{result.textures=await store.restoreFiles(textureEntries);}finally{try{store.close();}catch{}}
 }
 if(pictureEntries.length){
  const store=await songs.open({create:true});
  try{result.pictures=await store.restoreFiles(pictureEntries);}finally{try{store.close();}catch{}}
 }
 if(photoEntries.length){
  const album=await photos.open({create:true});
  try{result.photos=await album.restoreFiles(photoEntries);}finally{try{album.close();}catch{}}
 }
 if(rows){await game.replace(rows);result.rows=rows.length;}
 if(settingEntries)result.settings=settings.restoreEntries(settingEntries).keys;
 return result;
}

// What the page says of a backup and of a restore, in its words. t and list are the page's i18n.
export const ODDBALLZ_RESTORE_NOTICE_NAMES=5;
export function oddballzBackupItems(result,{t,list}){
 const items=[];
 if(result.rows)items.push(t('oddballz.backup.eggs'));
 if(result.songs)items.push(t('oddballz.count.song',{count:result.songs}));
 if(result.palettes)items.push(t('oddballz.count.palette',{count:result.palettes}));
 if(result.textures)items.push(t('oddballz.count.texture',{count:result.textures}));
 if(result.pictures)items.push(t('oddballz.count.picture',{count:result.pictures}));
 if(result.photos)items.push(t('count.photo',{count:result.photos}));
 if(result.settings)items.push(t('oddballz.backup.settings'));
 return list(items);
}
export const oddballzBackupEmpty=result=>!result.rows&&!result.songs&&!result.palettes&&!result.textures&&!result.pictures&&!result.photos&&!result.settings;
export function oddballzBackupLeftOut(result,{t}){
 return(result.leftOut?.rows?' '+t('oddballz.backup.leftOutRows',{count:result.leftOut.rows}):'')+(result.leftOut?.songs?' '+t('oddballz.backup.leftOutSongs',{count:result.leftOut.songs}):'');
}
export function oddballzRestoreSaid(result,{t,list}){
 const items=[];
 if(result.rows)items.push(t('oddballz.backup.eggs'));
 items.push(t('oddballz.count.song',{count:result.songs.imported}),t('count.photo',{count:result.photos.imported}));
 if(result.palettes)items.push(t('oddballz.count.palette',{count:result.palettes.imported}));
 if(result.textures)items.push(t('oddballz.count.texture',{count:result.textures.imported}));
 if(result.pictures)items.push(t('oddballz.count.picture',{count:result.pictures.imported}));
 if(result.settings)items.push(t('oddballz.backup.settings'));
 const kept=result.songs.duplicates+result.songs.kept+result.photos.duplicates+result.photos.kept+(result.palettes?result.palettes.duplicates+result.palettes.kept:0)+(result.textures?result.textures.duplicates+result.textures.kept:0)+(result.pictures?result.pictures.duplicates+result.pictures.kept:0);
 return t('oddballz.restore.complete',{items:list(items),keptNote:kept?t('restore.kept',{count:kept}):''});
}
