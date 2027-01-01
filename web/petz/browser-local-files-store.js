// Local Files (port addition): the player's own content files, kept in this browser in a database of their own
// (IndexedDB "petz-local-files.v1"). It is apart from the uploads store on purpose: a crash report's saved-game
// attachment exports that store under a small byte budget, which a few songs would exceed. Nothing is uploaded.
// - "files" holds one small record per file: its folder (browser-local-files-types.js), name, SHA-256 content ID,
//   size and signed 32-bit file times, keyed by folder and lower-case name, as Windows compares names. "bytes" holds
//   the file's bytes under the same key, so the window lists a folder without reading any file. They are kept as a
//   Blob, which the browser reads only when asked (a game start in a worker reads a file only when the game opens it);
//   bytes stored as an array before are read the same way and turned into a Blob at a start (handles).
// - Every write checks the file again (checkLocalFile) and the store's bounds (LOCAL_FILE_LIMITS, with the deployment's
//   total: localFileLimits) inside its own transaction; a failed write changes nothing. Reads verify the bytes against
//   their content ID.
// - A backup names each file by its path below C:\Petz (Skinz\<name>, Resource\Songz\<name>).
// - A Case skin and a palette bitmap are kept only as their JPEG XL package (browser-picture-keep.js), packed before
//   they are written: the record says packed, "bytes" holds the package, and id and size stay the BMP's, so the bounds,
//   the window, a download and a backup see the BMP. One stored as its BMP before this form is packed after a start
//   (plain marked a skin that did not pack then; it is tried again).
// - A song is kept as its sound package (PZSF, browser-sound-flac.js; the same keeper) where that is smaller than its
//   WAV, in the same way: packed, id and size the WAV's, rebuilt for the game, a download and a backup. A song whose
//   package is not smaller stays as its WAV (plain marks one that was tried, so a start does not try it again), and
//   one stored before this form is packed after a start.
// - A breed file is kept as its form (browser-container-form.js: the module with its bitmaps and PCM sounds as
//   packages) where that is smaller by the form's margin, in the same way: packed, id and size the file's, rebuilt and
//   checked against its content ID for the breed loader at a start, a download and a backup. Most breed files gain too
//   little (their sounds are ADPCM) and stay as their bytes, marked plain; one stored before is tried after a start.
// One settings key says whether the store holds anything: a game start reads it and loads no Local Files module
// without it (browser-local-files-runtime.js). It is not a player setting, so its name is outside the prefixes
// Back Up, Restore and the resets carry.
// The store itself (the two object stores, the transactions, the kept forms, the bounds, the background conversion,
// the backup entry of a file) is the shared core's (../shared/browser-local-files-store-core.js), which Oddballz's Local
// Files opens too. What is Petz 5's stays here: the database's name, the table of kinds the core asks (PETZ_KINDS),
// the start-up keys, the off list's key, a backup's paths and its check, the breed ownership kept with Mods, the
// breed inventory and the move from the breed files' first store.
import {BROWSER_PET_SOUND_LIMITS} from './browser-pet-sounds.js';
import {browserPictureKeeper} from '../shared/browser-picture-keep.js';
import {browserContainerKept,unpackBrowserContainer,packBrowserBreedFile,createBrowserContainerConversion} from './browser-container-form.js';
import {openLocalFilesStoreCore,localFileKey,localFileDigest,localFileIdValid,localFileTimes,localFileBytes,localFileBlob} from '../shared/browser-local-files-store-core.js';
export {localFileKey} from '../shared/browser-local-files-store-core.js';
// The folders whose files are pictures, kept as packages (.palette.json stays direct UTF-8 JSON).
const pictured=(folder,name)=>['skin','splash','palette','texture'].includes(localFileFolder(folder)?.accepts)&&!/\.json$/i.test(String(name??''));
// The folder whose files are sounds, kept as packages where those are smaller.
const sounded=folder=>localFileFolder(folder)?.accepts==='music';
import {LOCAL_FILE_FOLDERS,LOCAL_FILE_LIMITS,LOCAL_FILE_HEAD_BYTES,localFileLimits,LocalFileError,checkLocalFile,checkLocalFileHead,checkStoredLocalFile,identifyLocalFile,localFileFolder,localFilesOff,localFileOffKey,loadLocalBreedTools,localFolderNeedsBreedTools} from './browser-local-files-types.js';
import {createBrowserI18n} from '../shared/browser-i18n.js';
import {BrowserRefusal} from '../shared/browser-refusal.js';
export const BROWSER_LOCAL_FILES_DATABASE='petz-local-files.v1',BROWSER_LOCAL_FILES_ACTIVE_KEY='petz-local-files.active';
const hash=localFileIdValid,digest=localFileDigest,timestamps=localFileTimes;
const reject=(code,detail)=>{throw new LocalFileError(code,detail);};
const asBytes=localFileBytes,asBlob=localFileBlob;
// Restore can revisit the same archive after confirmation. Cache only the
// checked native identity of its immutable Blob. Directory presence stays live.
const checkedBackupBreeds=new WeakMap();
// A breed or palette file is checked by the breed loader's own modules, fetched before the first such check.
const toolsFor=async folders=>{if(folders.some(localFolderNeedsBreedTools))await loadLocalBreedTools();},folderOf=key=>String(key).slice(0,Math.max(0,String(key).indexOf('\\')));
const kept=folder=>{const place=localFileFolder(folder);return Boolean(place?.accepts)&&!place.external;}; //a folder whose files this store holds
const breedFolders=LOCAL_FILE_FOLDERS.filter(f=>f.prepared&&f.offer).map(f=>f.id);
const breedFolder=folder=>breedFolders.includes(folder);
// Petz 5's kinds as the core asks them. A breed file is kept as its form (browser-container-form.js: the module with
// its bitmaps and PCM sounds as packages) where that is smaller by the form's margin; a breed or palette file is read
// whole for a backup (small, and checked by the breed loader's modules).
const PETZ_KINDS=Object.freeze({kept,check:checkLocalFile,checkStored:checkStoredLocalFile,checkHead:checkLocalFileHead,pictured,sounded,prepare:toolsFor,whole:folder=>folder==='sounds'||localFolderNeedsBreedTools(folder),
 folderLimits:folder=>folder==='sounds'?BROWSER_PET_SOUND_LIMITS:null,
 container:Object.freeze({folder:breedFolder,kept:browserContainerKept,unpack:unpackBrowserContainer,pack:packBrowserBreedFile,conversion:createBrowserContainerConversion})});
// Keeps the start-up key in step with the store (the window after each change and each time it opens, Restore).
// The content switched off in the window (localFilesOff in browser-local-files-types.js), one settings key. Its name
// has the prefix of the port's settings, so Back Up carries it and Restore brings it back with the game settings.
export const BROWSER_LOCAL_FILES_OFF_KEY='petz-port.local-files-off';
export function readBrowserLocalFilesOff(storage,grouped=null){
 grouped?.clear();
 try{
  const value=JSON.parse(storage?.getItem(BROWSER_LOCAL_FILES_OFF_KEY)??'null'),off=localFilesOff(value?.version===1?value.off:null);
  if(grouped&&Array.isArray(value?.grouped))for(const pair of value.grouped.slice(0,off.size)){
   if(Array.isArray(pair)&&off.has(pair[0])&&typeof pair[1]==='string'&&pair[1].length<=128)grouped.set(pair[0],pair[1]);
  }
  return off;
 }catch{return new Set();}
}
export function writeBrowserLocalFilesOff(storage,off,grouped=null){
 const saved=localFilesOff([...off]),record={version:1,off:[...saved].sort()};
 // The game reads only off. Saving both in one write also keeps the restore
 // choices with the checkboxes in a settings backup or quota failure.
 const pairs=grouped?[...grouped].filter(([key])=>saved.has(key)):[];
 if(pairs.length)record.grouped=pairs;
 if(saved.size)storage.setItem(BROWSER_LOCAL_FILES_OFF_KEY,JSON.stringify(record));else storage.removeItem(BROWSER_LOCAL_FILES_OFF_KEY);
 return new Set(record.off);
}
// Players' breed and palette files (the prepared folders): one more key tells a starting game that the breed loader
// has files to take (native-custom-breeds.js is not fetched without it). rows: the store's list().
export const BROWSER_LOCAL_BREEDS_ACTIVE_KEY='petz-custom-breeds.active';
export function setBrowserLocalBreedsActive(storage,rows){const count=rows.filter(row=>localFileFolder(row.folder)?.prepared).length;try{if(count>0)storage?.setItem(BROWSER_LOCAL_BREEDS_ACTIVE_KEY,String(count));else storage?.removeItem(BROWSER_LOCAL_BREEDS_ACTIVE_KEY);}catch{}}
export function setBrowserLocalFilesActive(storage,count){try{if(count>0)storage?.setItem(BROWSER_LOCAL_FILES_ACTIVE_KEY,String(count));else storage?.removeItem(BROWSER_LOCAL_FILES_ACTIVE_KEY);}catch{}}
export const browserLocalFileBackupPath=(folder,name)=>localFileFolder(folder).backup+'\\'+name;
// Checks a backup's local files before anything is written (browser-player-backup.js), one file at a time:
// read(member) answers the bytes of that backup member ('Local Files/<folder>/<name>') and the Blob to store them as
// (a slice of the backup where it can be), or null. limits: the store's (the deployment's); a backup with more files,
// or whose files take more, is refused whole, saying both, before any file is read (in the page's words, i18n:
// restore.reason.localFileCount and localFileSize; without it, the English catalog's). Each entry keeps its Blob, not its
// bytes, and its member and checked content ID; a breed or palette file the game cannot use is in skipped, by name. A
// list that does not describe the backup is refused with a refusal of the catalog (../shared/browser-refusal.js:
// restore.check.*).
export const browserLocalFileBackupMember=(folder,name)=>{const path=browserLocalFileBackupPath(folder,name).split('\\');return'Local Files/'+path.at(-2)+'/'+path.at(-1);};
export async function browserLocalFileBackupEntries(list,read,limits=localFileLimits(),i18n=createBrowserI18n()){
 if(!Array.isArray(list))throw new BrowserRefusal('restore.check.localFiles.entries');
 if(list.length>limits.files)throw Error(i18n.t('restore.reason.localFileCount',{count:list.length,limit:limits.files}));
 const listed=list.reduce((n,e)=>n+(Number.isSafeInteger(e?.size)&&e.size>0?e.size:0),0),over=()=>Error(i18n.t('restore.reason.localFileSize',{size:(listed/1048576).toFixed(1),limit:limits.totalBytes/1048576}));
 if(listed>limits.totalBytes)throw over();
 const entries=[],keys=new Set(),skipped=[];let total=0;
 if(list.some(entry=>typeof entry?.path==='string'&&LOCAL_FILE_FOLDERS.some(f=>localFolderNeedsBreedTools(f.id)&&entry.path.startsWith(f.backup+'\\'))))await loadLocalBreedTools();
 for(const entry of list){
  if(entry===null||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).sort().join()!=='ctime,id,mtime,path,size'||!hash(entry.id)||typeof entry.path!=='string')throw new BrowserRefusal('restore.check.localFiles.entries');
  const folder=LOCAL_FILE_FOLDERS.find(f=>kept(f.id)&&entry.path.startsWith(f.backup+'\\')&&!entry.path.slice(f.backup.length+1).includes('\\'));if(!folder)throw new BrowserRefusal('restore.check.localFiles.paths');
  const name=entry.path.slice(folder.backup.length+1),key=localFileKey(folder.id,name),member=browserLocalFileBackupMember(folder.id,name);
  if(folder.item&&!name.toLowerCase().endsWith(folder.id==='toyz'?'.toy':'.clo'))throw new BrowserRefusal('restore.check.localFiles.paths');
  if(keys.has(key))throw new BrowserRefusal('restore.check.localFiles.names');keys.add(key);
  const found=await read(member);if(!found)throw new BrowserRefusal('restore.check.members');
  // Check the size, CRC-32 and content ID of a stored member. Breeds and palettes need whole bytes for the parser;
  // other stored files can be checked a piece at a time. Members supplied as bytes already passed the ZIP CRC check.
  if(folder.id==='sounds'&&(found.bytes?.length??found.blob.size)>BROWSER_PET_SOUND_LIMITS.packBytes)throw new BrowserRefusal('restore.check.localFiles.size');
  let bytes=found.bytes??null;if(!bytes&&PETZ_KINDS.whole(folder.id))bytes=new Uint8Array(await found.blob.arrayBuffer());
  const size=bytes?bytes.length:found.blob.size;if(size!==entry.size)throw new BrowserRefusal('restore.check.localFiles.size');
  if(bytes){
   if(!found.bytes){const {crc32}=await import('../shared/browser-file-backup.js');if(crc32(bytes)!==found.crc)throw new BrowserRefusal('restore.check.zipCrc');}
   if(await digest(bytes)!==entry.id)throw new BrowserRefusal('restore.check.localFiles.checksum');
  }
  else{const {crc32Update,createSha256,readBlobInPieces}=await import('../shared/browser-file-backup.js'),sha=createSha256();let crc=0;await readBlobInPieces(found.blob,piece=>{sha.update(piece);crc=crc32Update(crc,piece);});if(crc!==found.crc)throw new BrowserRefusal('restore.check.zipCrc');if(sha.hex()!==entry.id)throw new BrowserRefusal('restore.check.localFiles.checksum');}
  let stat;try{stat=timestamps(entry);}catch{throw new BrowserRefusal('restore.check.localFiles.times');}
  let checked;
  try{if(bytes)checked=checkStoredLocalFile(folder.id,name,bytes);else try{checkLocalFileHead(folder.id,name,new Uint8Array(await found.blob.slice(0,LOCAL_FILE_HEAD_BYTES).arrayBuffer()),size);}catch{checkLocalFile(folder.id,name,new Uint8Array(await found.blob.arrayBuffer()));}}
  catch(error){if(localFolderNeedsBreedTools(folder.id)){skipped.push({folder:folder.id,name,id:entry.id,member});continue;} /*a breed or palette file the game cannot use is left out by name; the rest is restored*/throw new BrowserRefusal('restore.check.localFiles.unusable',{name,code:error?.code??'unreadable'});}
  if((total+=size)>limits.totalBytes)throw over();
  const blob=found.blob??new Blob([bytes]);
  if(breedFolder(folder.id)&&(!found.blob||!found.bytes)){
   const {fileName,listedName,id}=checked.info;
   checkedBackupBreeds.set(blob,{folder:folder.id,name,info:Object.freeze({fileName,listedName,id})});
  }
  entries.push({key,folder:folder.id,name,id:entry.id,size,blob,stat,member});
 }
 return Object.assign(entries,{skipped});
}
// configuration: the page's deployment settings, whose Local Files total and number of files set limits (localFileLimits).
// keeper: the codec service that packs and unpacks skins (browser-picture-keep.js).
export async function openBrowserLocalFilesStore({name=BROWSER_LOCAL_FILES_DATABASE,indexedDB=globalThis.indexedDB,configuration=null,limits=localFileLimits(configuration),keeper=browserPictureKeeper(),allowBreedPacks=configuration?.mods?.enabled===true&&configuration.mods.allowBreedPacks===true,locks=globalThis.navigator?.locks,selectedBreedInventory=null}={}){
 const options={name,indexedDB,limits,keeper,kinds:PETZ_KINDS};
 const core=globalThis.__REFRAMED_DESKTOP_RESOURCES__===true?
  (await import('../shared/desktop-local-files.js')).createDesktopLocalFiles(options):
  await openLocalFilesStoreCore(options);
 const {list,records,read,loadFiles,readVerifiedBytes,handles,backupEntry,put,rename,remove,fits,restoreFiles,convert,close}=core;
 // What the breed loader's inspection says of every stored breed file (the core reads, verifies and checks each): its
 // file name, breed ID and listed name, which Mods checks a pack's breeds against, and petz4, whether its program is a
 // Petz 4 breed's (the files for the original Petz 5 leave such a file out: browser-export-target.js).
 const breedInventory=()=>core.inspect(breedFolders,found=>{const {fileName,id,listedName,petz4}=found.info;return{fileName,id,listedName,petz4};});
 // A previously selected pack still supplies saved pets when new imports are disabled.
 const protectBreedOwners=allowBreedPacks||configuration?.mods?.enabled===true;
 async function incomingBreedInventory(entries){
  const have=new Set((await list()).map(row=>row.key));
  const incoming=[];
  await loadLocalBreedTools();
  for(const entry of entries)if(breedFolder(entry.folder)&&!have.has(entry.key)){
   const checked=checkedBackupBreeds.get(entry.blob);
   if(checked?.name===entry.name&&checked.folder===entry.folder)incoming.push(checked.info);
   else incoming.push(checkLocalFile(entry.folder,entry.name,await asBytes(entry.blob??entry.bytes)).info);
  }
  return incoming;
 }
 async function protectOwnership(work){
  const {withModBreedOwnership,readSelectedModBreedInventory}=await import('./browser-mod-store.js');
  if(typeof locks?.request!=='function')reject('store','Breed ownership lock unavailable');
  return withModBreedOwnership(locks,async()=>{
   let selected;
   try{selected=await (selectedBreedInventory??readSelectedModBreedInventory)(indexedDB);}
   catch{reject('store','Selected breed inventory unavailable');}
   const tools=await loadLocalBreedTools();
   function check(info){
    const same=selected.find(other=>other.fileName.toLowerCase()===info.fileName.toLowerCase());
    if(same)reject('breed:name-clash',same.fileName);
    const clash=tools.clash(info,selected);
    if(clash)reject('breed:'+clash.code,clash.detail);
   }
   return work(check);
  });
 }
 const guardedPut=entry=>{
  if(!protectBreedOwners||!breedFolder(entry.folder))return put(entry);
  const owned={...entry,bytes:entry.bytes.slice()};
  return protectOwnership(check=>{check(checkLocalFile(owned.folder,owned.name,owned.bytes).info);return put(owned);});
 };
 const preflightBreedRestore=entries=>protectOwnership(async check=>{
  for(const info of await incomingBreedInventory(entries))check(info);
 });
 const guardedRestore=(entries,options)=>{
  if(!protectBreedOwners||!entries.some(entry=>breedFolder(entry.folder)))return restoreFiles(entries,options);
  const snapshot=entries.map(entry=>breedFolder(entry.folder)?{...entry,blob:asBlob(entry.blob??entry.bytes)}:entry);
  return protectOwnership(async check=>{
   for(const info of await incomingBreedInventory(snapshot))check(info);
   return restoreFiles(snapshot,options);
  });
 };
 // A case-only rename preserves the embedded native identity. Serialize it and
 // removals with Restore so its skipped existing rows stay present until commit.
 async function withBreedKey(key,work){
  if(!protectBreedOwners||!breedFolder(folderOf(key)))return work();
  const {withModBreedOwnership}=await import('./browser-mod-store.js');
  return withModBreedOwnership(locks,work);
 }
 return{list,records,read,loadFiles,readVerifiedBytes,breedInventory,handles,backupEntry,put:guardedPut,
  ...(protectBreedOwners?{incomingBreedInventory,preflightBreedRestore}:{}),
  rename:entry=>withBreedKey(entry.key,()=>rename(entry)),remove:(key,expectedId)=>withBreedKey(key,()=>remove(key,expectedId)),
  fits,restoreFiles:guardedRestore,convert,close,limits,get path(){return core.path;}};
}
export async function readBrowserLocalBreedInventory({indexedDB=globalThis.indexedDB}={}){
 const store=await openBrowserLocalFilesStore({indexedDB});
 try{return await store.breedInventory();}finally{store.close();}
}
// The breed and palette files a starting game hands to its breed loader: [{fileName, bytes}], each verified against
// its content ID and checked again. A palette that is switched off is left out (its breeds keep the game's colours);
// a breed's box switches off only the offer (native-content-switch.js), so every breed file is handed over.
export async function loadBrowserLocalBreedFiles({open=()=>openBrowserLocalFilesStore(),off=null,onDamagedBreeds=null}={}){
 const unticked=localFilesOff(off),folders=LOCAL_FILE_FOLDERS.filter(f=>f.prepared).map(f=>f.id);let store=null;
 try{store=await open();const {files,damaged=[]}=await store.loadFiles({folders});
  if(damaged.some(row=>breedFolder(row.folder)))onDamagedBreeds?.();
  return files.filter(f=>!(localFileFolder(f.folder).switch===true&&unticked.has(localFileOffKey(f.folder,f.name)))).map(f=>({fileName:f.name,bytes:f.bytes}));}
 finally{try{store?.close();}catch{}}
}
// The breed files' first store (browser-custom-breed-store.js, IndexedDB petz-custom-breeds.v1), from before they were
// kept here: retire the old database once every source file exists intact in Local Files. Conflicting names and
// failed writes remain available for a later attempt. Answers {moved, left:[{name, code}]}.
export async function migrateBrowserCustomBreedFiles({indexedDB=globalThis.indexedDB,configuration=null,open=()=>openBrowserLocalFilesStore({indexedDB,configuration}),time=Math.trunc(Date.now()/1000)}={}){
 const OLD='petz-custom-breeds.v1',listed=typeof indexedDB?.databases==='function'?await indexedDB.databases():null;if(listed&&!listed.some(row=>row.name===OLD))return{moved:0,left:[]};
 const old=await import('./browser-custom-breed-store.js'),left=[];let from=null,to=null,moved=0;
 try{
  from=await old.openBrowserCustomBreedStore({indexedDB});const files=await from.loadFiles();
  if(files.length){await loadLocalBreedTools();to=await open();}
  for(const file of files){
   let found;
   try{
    found=identifyLocalFile(file.fileName,file.bytes);
    await to.put({folder:found.folder,name:found.name,bytes:found.bytes,stat:{mtime:time,ctime:time}});
    moved++;
   }catch(error){
    if(found&&error?.code==='exists'){
     const existing=await to.read(localFileKey(found.folder,found.name));
     if(existing&&existing.id===await digest(found.bytes))continue;
    }
    left.push({name:String(file.fileName),code:String(error?.code??'store')});
   }
  }
 }finally{try{from?.close();}catch{}try{to?.close();}catch{}}
 if(left.length)return{moved,left};
 await new Promise(resolve=>{const request=indexedDB.deleteDatabase(OLD);request.onsuccess=request.onerror=request.onblocked=()=>resolve();});
 return{moved,left};
}
