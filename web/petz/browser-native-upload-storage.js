// Browser-kept uploads (port): the files the page file picker put into the game's folders, kept in this browser as
// the rest of the game's files are. Two folders hold them:
// - Uploads (C:\Uploads\<name>): the picker's answer for Editor Load Bitmap (Browse), Postcards' Browse For Picture
//   and File > Import From;
// - Playscene Editor (C:\Petz\Resource\Playscene Editor\<name>): the .wav files of the Editor's Add Sound Files panel.
// At startup the stored files return to their folder before native startup; a file already there (a shipped one) is
// never replaced. Each record holds one file's bytes, SHA-256 content ID and signed 32-bit file times; ordinals keep
// the order the folder lists them in. A commit replaces a record only while it still names the content its writer
// started from, and a removal removes it only then, so two tabs cannot silently undo each other's copy; a failed or
// conflicting write keeps the prior record (browser-native-photo-storage.js). A file deleted from its folder in the
// game (DeleteFileA, or MoveFileA away) is removed from the store, so it stays gone after a reload.
// A picture in Uploads (a BMP; a PNG or GIF chosen past the dialog's filter) is kept only as its JPEG XL package
// ({jxl, sum, size} in place of bytes, browser-picture-keep.js), packed before it is written: until then it is in
// memory only (the game's file). Its content ID stays the file's SHA-256, and the game, the backup and loadFiles get
// the file's own bytes. One the packer cannot describe exactly (a BMP with run-length coding, 2 bits, another header,
// over 16 MB or 4096 pixels a side; a PNG or GIF the game's photo writers did not make) is not kept: the game has it
// until it is closed, and the console says so. A record stored before this form holds bytes and is packed after a
// start.
// A sound (a RIFF/WAVE file, in either folder) is kept as its sound package (PZSF, browser-sound-flac.js; the same
// keeper and the same {jxl, sum, size}) where that is smaller than the file, which only a PCM sound's is. Any other
// sound (ADPCM) stays as its bytes, marked plain once it was tried; one stored before is tried after a start.
import {canEncodeStorageName,nativeStorageName as nativeName,browserStorageName as browserName} from '../shared/browser-storage-filename.js';
import {browserSoundFile,browserSoundKept,browserPictureKeeper,browserPictureKeptCheck,browserPictureKeptSize,browserPictureKeptForm,createBrowserPictureFiles,createBrowserPictureConversion,restoreBrowserPictureFiles} from '../shared/browser-picture-keep.js';
import {BrowserRefusal} from '../shared/browser-refusal.js';
export const BROWSER_UPLOAD_DATABASE='petz-native.uploads.v1';
export const BROWSER_UPLOAD_FOLDERS=Object.freeze({'Uploads':'C:\\Uploads','Playscene Editor':'C:\\Petz\\Resource\\Playscene Editor'});
export const BROWSER_UPLOAD_MAX_BYTES=64*1024*1024;
const STORE='files',BACKUP_PREFIX=Object.freeze({'Uploads':'Uploads\\','Playscene Editor':'Resource\\Playscene Editor\\'});
const hash=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
function folderName(folder){if(!Object.hasOwn(BROWSER_UPLOAD_FOLDERS,folder))throw Error('Upload storage requires the Uploads or Playscene Editor folder.');return folder;}
function filename(name){if(typeof name!=='string'||!name||name.length>240||/[\x00-\x1f\\/:*?"<>|]/.test(name)||name.trim()!==name||!canEncodeStorageName(name))throw Error('Upload storage requires a bounded ANSI filename.');return name.toLowerCase();}
const keyOf=(folder,name)=>folderName(folder)+'\\'+filename(name);
function timestamps(stat){if(!stat||!['mtime','ctime'].every(k=>Number.isInteger(stat[k])&&stat[k]>=-0x80000000&&stat[k]<=0x7fffffff))throw new BrowserRefusal('store.uploads.times');return{mtime:stat.mtime,ctime:stat.ctime};}
// The Add Sound Files panel keeps only files CWave::QuickCheckValid 43c180 accepts (RIFF....WAVE).
function contents(folder,bytes){if(!(bytes instanceof Uint8Array)||bytes.length>BROWSER_UPLOAD_MAX_BYTES)throw new BrowserRefusal('store.uploads.size');if(folder==='Playscene Editor'&&!(bytes.length>=12&&String.fromCharCode(...bytes.subarray(0,4))==='RIFF'&&String.fromCharCode(...bytes.subarray(8,12))==='WAVE'))throw new BrowserRefusal('store.uploads.wave');}
function record(row){if(!row||!Number.isSafeInteger(row.ordinal)||row.ordinal<1||keyOf(row.folder,row.name)!==row.key||!hash(row.id))throw Error('Invalid upload storage record.');return{ordinal:row.ordinal,key:row.key,folder:row.folder,name:row.name,id:row.id,stat:timestamps(row.stat),path:BROWSER_UPLOAD_FOLDERS[row.folder]+'\\'+nativeName(row.name)};}
// A picture: a BMP, PNG or GIF file (by its signature).
const picture=(folder,bytes)=>folder==='Uploads'&&[[0x42,0x4d],[0x89,0x50,0x4e,0x47],[0x47,0x49,0x46,0x38]].some(sign=>sign.every((x,i)=>bytes?.[i]===x)),waits=row=>row?.bytes instanceof Uint8Array&&(picture(row.folder,row.bytes)||browserSoundFile(row.bytes)&&row.plain!==true);
// A row at rest: its record, and that it holds the file of its ID (a package by its own SHA-256, not decoded).
async function rested(row){const entry=record(row);if(row.jxl===undefined)contents(entry.folder,row.bytes);else if(entry.folder!=='Uploads'&&!browserSoundKept(row.jxl)||browserPictureKeptSize(row)===null)throw Error('Invalid upload storage record.');if(!await browserPictureKeptCheck(row,entry.id))throw Error('Stored upload checksum mismatch.');return entry;}
async function verified(row,keeper){const entry=await rested(row);if(row.bytes)return{...entry,bytes:row.bytes.slice()};let bytes;try{bytes=await keeper.unpack(row.jxl);}catch(error){throw error?.reason?Error('Stored upload checksum mismatch.'):error;}contents(entry.folder,bytes);return{...entry,bytes};}
const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()===[...keys].sort().join();
// A backup names each file by its folder: Uploads\<name> (C:\Uploads) or Resource\Playscene Editor\<name> (below
// C:\Petz); one name component only, so no entry can leave its folder.
export const browserUploadBackupPath=(folder,name)=>BACKUP_PREFIX[folderName(folder)]+name;
function backupName(path){for(const [folder,prefix]of Object.entries(BACKUP_PREFIX))if(typeof path==='string'&&path.startsWith(prefix)){const name=path.slice(prefix.length);try{filename(name);}catch{break;}return{folder,name};}throw new BrowserRefusal('restore.check.uploads.paths');}
// Checks a backup's upload entries and their bytes before anything is written (the player backup, browser-player-backup.js).
// Its refusals are the catalog's (../shared/browser-refusal.js: restore.check.uploads.* and the store's store.uploads.*).
export async function browserUploadBackupEntries(list,files){
 if(!Array.isArray(list))throw new BrowserRefusal('restore.check.uploads.entries');
 const entries=[],keys=new Set();
 for(const entry of list){
  if(!exactKeys(entry,['id','path','size','ctime','mtime'])||!hash(entry.id)||!files.has(entry.id))throw new BrowserRefusal('restore.check.uploads.entries');
  const {folder,name}=backupName(entry.path),key=keyOf(folder,name),bytes=files.get(entry.id);if(keys.has(key))throw new BrowserRefusal('restore.check.uploads.names');keys.add(key);
  if(bytes.length!==entry.size)throw new BrowserRefusal('restore.check.uploads.size');contents(folder,bytes);if(await digest(bytes)!==entry.id)throw new BrowserRefusal('restore.check.uploads.checksum');
  entries.push({key,folder,name,id:entry.id,bytes:bytes.slice(),stat:timestamps(entry)});
 }
 return entries;
}
// keeper: the codec service that packs and unpacks (browser-picture-keep.js).
export async function openBrowserNativeUploadStorage({name=BROWSER_UPLOAD_DATABASE,indexedDB=globalThis.indexedDB,keeper=browserPictureKeeper()}={}){
 if(!indexedDB||typeof name!=='string'||!name)throw Error('Upload storage requires IndexedDB and a database name.');
 const db=await new Promise((resolve,reject)=>{const request=indexedDB.open(name,1);let failed=false;
  const fail=e=>{failed=true;reject(e);};request.onblocked=()=>fail(Error('Upload storage is blocked by another tab.'));request.onerror=()=>fail(request.error);
  request.onupgradeneeded=()=>{if(failed){request.transaction.abort();return;}request.result.createObjectStore(STORE,{keyPath:'ordinal',autoIncrement:true}).createIndex('key','key',{unique:true});};
  request.onsuccess=()=>{if(failed)request.result.close();else resolve(request.result);};
 });
 let closed=false;const active=new Set();
 function transaction(mode,work){if(closed)return Promise.reject(Error('Upload storage is closed.'));return new Promise((resolve,reject)=>{
  let tx;try{tx=db.transaction(STORE,mode);}catch(e){reject(e);return;}active.add(tx);let result,failure;
  const abort=e=>{failure=e;try{tx.abort();}catch(cause){if(cause.name!=='InvalidStateError')throw cause;}};
  const observe=(request,fn)=>{request.onsuccess=()=>{try{fn(request.result);}catch(e){abort(e);}};};
  tx.oncomplete=()=>{active.delete(tx);resolve(result);};tx.onabort=()=>{active.delete(tx);reject(failure??tx.error??Error('Upload storage transaction aborted.'));};tx.onerror=()=>{};
  try{work(tx.objectStore(STORE),v=>{result=v;},observe);}catch(e){abort(e);}
 });}
 function close(){if(closed)return;closed=true;for(const tx of active){try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}}db.close();}
 db.onversionchange=close;
 async function loadFiles({budget=null}={}){if(budget){const records=await transaction('readonly',(store,done,observe)=>{const out=[];observe(store.openCursor(),function next(cursor){if(!cursor){done(out);return;}budget.count();budget.reserve(browserPictureKeptSize(cursor.value)??undefined);out.push(cursor.value);cursor.continue();});});const files=[];for(const row of records)files.push(await verified(row,keeper));return files;}return Promise.all((await transaction('readonly',(store,done,observe)=>observe(store.getAll(),done))).map(row=>verified(row,keeper)));}
 // The stored files as a starting game mounts them: a packed bitmap is listed with its size and rebuilt when the game
 // opens it (createBrowserPictureFiles). The bitmaps still kept as BMP are packed afterwards.
 async function mountFiles(){
  const rows=await transaction('readonly',(store,done,observe)=>observe(store.getAll(),done)),lazy=createBrowserPictureFiles({keeper}),files=[],legacy=[];let packed=false;
  for(const row of rows){const entry=await rested(row);
   if(waits(row))legacy.push(row.ordinal);
   if(row.bytes)files.push({...entry,bytes:row.bytes,owned:true});else{if(!browserSoundKept(row.jxl))packed=true;files.push({...entry,...lazy.file({path:entry.path,size:row.size,stat:entry.stat,packed:row.jxl})});}}
  // Without the decoder the game starts all the same: a packed bitmap stays listed and opens as a missing file,
  // reported as a picture that does not unpack (createBrowserPictureFiles).
  if(packed){try{await keeper.ready();}catch(error){console.warn('Stored uploads kept as JPEG XL cannot be opened: the picture decoder did not load.',error);}}
  if(legacy.length)keeper.later(()=>convert(legacy));
  return files;
 }
 // convert() packs every bitmap of Uploads a start finds still kept as bytes, convert([ordinal, ...]) those
 // (createBrowserPictureConversion); the bytes go only once their package has been rebuilt exactly.
 const convert=createBrowserPictureConversion({keeper,stopped:()=>closed,
  plain:(ordinal,value)=>transaction('readwrite',(store,_done,observe)=>observe(store.get(ordinal),now=>{if(waits(now)&&now.id===value.id)store.put({...now,plain:true});})),
  pending:()=>transaction('readonly',(store,done,observe)=>observe(store.getAll(),rows=>done(rows.filter(waits).map(row=>row.ordinal)))),
  read:async ordinal=>{const row=await transaction('readonly',(store,done,observe)=>observe(store.get(ordinal),done));return waits(row)?{id:row.id,bytes:row.bytes}:null;},
  write:(ordinal,value,form)=>transaction('readwrite',(store,done,observe)=>observe(store.get(ordinal),now=>{if(!waits(now)||now.id!==value.id||!form.jxl)return;const {bytes:_bytes,plain:_plain,...rest}=now;store.put({...rest,...form});}))});
 // A bitmap's package; null, and said on the console, for one the packer cannot describe exactly.
 async function form(bytes,name){const made=await keeper.pack(bytes);if(made===undefined)throw Object.assign(Error('The picture codec is unavailable.'),{unavailable:true});if(made.reason){console.warn('C:\\Uploads\\'+name+' is not kept in this browser: it cannot be kept as JPEG XL ('+made.reason+').');return null;}return browserPictureKeptForm(made.packed);}
 // A sound's package where it is kept (smaller, rebuilt exactly), else its bytes (plain: it was tried).
 async function sound(bytes){const made=await keeper.pack(bytes);return made?.packed?browserPictureKeptForm(made.packed):{bytes,...(made?.reason?{plain:true}:{})};}
 // A bitmap of Uploads is packed before it is written; null when it cannot be kept (form).
 const commit=file=>write(file);
 async function write({folder,name,bytes,stat,expectedId}){
  if(closed)throw Error('Upload storage is closed.');
  const key=keyOf(folder,name),times=timestamps(stat);if(expectedId!==null&&!hash(expectedId))throw Error('Upload commit requires its expected prior content ID.');contents(folder,bytes);
  const owned=bytes.slice(),id=await digest(owned),kept=picture(folder,owned)?await form(owned,name):browserSoundFile(owned)?await sound(owned):{bytes:owned};if(!kept)return null;
  return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),previous=>{
   const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw Error('Upload save conflicts with a newer browser copy.');
   const next={key,folder,name,id,stat:times,...kept};if(old)next.ordinal=old.ordinal;
   observe(store.put(next),ordinal=>done(record({...next,ordinal})));
  }));
 }
 function remove({folder,name,expectedId}){
  const key=keyOf(folder,name);if(!hash(expectedId))throw Error('Upload removal requires its expected content ID.');
  return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),previous=>{
   if(previous===undefined||record(previous).id!==expectedId)throw Error('Upload removal conflicts with a newer browser copy.');
   observe(store.delete(previous.ordinal),()=>done(true));
  }));
 }
 // Player-backup restore of checked entries: every name not stored yet is added in one transaction, a bitmap of
 // Uploads packed first (one the packer cannot describe is left out and named in skipped); a stored name is kept,
 // whatever its content.
 function restoreFiles(entries){
  return restoreBrowserPictureFiles(entries,transaction,record,async({key,folder,name,id,stat,bytes})=>{
   const kept=picture(folder,bytes)?await form(bytes,name):browserSoundFile(bytes)?await sound(bytes):{bytes};
   return kept?{key,folder,name,id,stat,...kept}:null;
  });
 }
 return{loadFiles,mountFiles,convert,commit,remove,restoreFiles,close};
}
// Startup restore, the picker's files and their deletion. Stored files enter their folder before native startup
// (a file already there is kept). added(path, bytes, stat) commits a file the page put into one of the two folders;
// a file removed from its folder (the filesystem's change notification) is removed from the store. Writes run in
// order and settled() resolves once they have completed; a failure is reported once through onFailure.
export async function createBrowserNativeUploadPersistence({store,filesystem,onFailure=null}){
 const heads=new Map(),files=await(store.mountFiles?store.mountFiles():store.loadFiles());
 for(const folder of Object.values(BROWSER_UPLOAD_FOLDERS))if(files.some(f=>BROWSER_UPLOAD_FOLDERS[f.folder]===folder)&&!filesystem.directoryExists(folder)&&!filesystem.createDirectory(folder))throw Error('Upload restore requires its folder.');
 for(const file of files){if(filesystem.fileExists(file.path))continue;filesystem.mountFile(file);heads.set(file.key,file);}
 const place=path=>{for(const [folder,directory]of Object.entries(BROWSER_UPLOAD_FOLDERS)){const prefix=directory.toLowerCase()+'\\';if(path.toLowerCase().startsWith(prefix)&&!path.slice(prefix.length).includes('\\'))return{folder,name:browserName(path.slice(prefix.length))};}return null;};
 let queue=Promise.resolve(),failure=null;
 const run=work=>{queue=queue.then(async()=>{if(!failure)await work();}).catch(error=>{failure=error;if(typeof onFailure==='function')onFailure(error);});};
 function added(path,bytes,stat){const at=place(path);if(!at)throw Error('Upload persistence requires a file in the Uploads or Playscene Editor folder.');const key=keyOf(at.folder,at.name),copy=bytes.slice();
  run(async()=>{const prior=heads.get(key),entry=await store.commit({folder:at.folder,name:at.name,bytes:copy,stat,expectedId:prior?.id??null});if(entry)heads.set(key,entry);});} //null: a bitmap that cannot be kept (the store says why)
 const unsubscribe=filesystem.subscribeDirectoryChanges(event=>{if(event.kind!=='file'||event.action!=='remove')return;const at=place(event.path);if(!at)return;let key;try{key=keyOf(at.folder,at.name);}catch{return;} //a name the store cannot hold was never stored
  run(async()=>{const prior=heads.get(key);if(!prior)return;heads.delete(key);await store.remove({folder:prior.folder,name:prior.name,expectedId:prior.id});});});
 async function settled(){await queue;if(failure)throw failure;}
 return{added,settled,dispose:unsubscribe};
}
