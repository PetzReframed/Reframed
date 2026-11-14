import {validateEncodedPhoto} from './browser-photo-encoding.js';
import {nativeUnixTime} from './browser-system-time.js';
import {browserPictureKeeper,browserPictureKeptCheck,browserPictureKeptSize,createBrowserPictureFiles,createBrowserPictureConversion} from './browser-picture-keep.js';
// Browser-saved Petz Photo files (C:\Petz\PetzPix\<name>.bmp: the photo and
// postcard saves, 417920/WriteDIB 43cd10), kept apart from the native pet
// store. The original only writes this folder; its free-name search (417b30,
// 418900) reads whether petz<n>.bmp exists, so the stored files return to the
// folder at startup and the numbering continues from them. Each record holds
// one file's current bytes, SHA-256 content ID and signed 32-bit file times;
// ordinals keep the order the folder lists them in. A commit replaces a record
// only while it still names the content its writer started from, so two tabs
// cannot silently overwrite each other's newer copy; a failed or conflicting
// commit keeps the prior record (browser-native-playscene-storage.js).
// A BMP photo is committed with its bytes and kept as its JPEG XL package afterwards ({jxl, sum, size} in place of
// bytes, browser-picture-keep.js; plain marks one that does not pack); its content ID stays the BMP's SHA-256, and
// the game, the backup and loadFiles get the BMP. GIF and PNG photos are kept as they are.
export const BROWSER_PHOTO_DATABASE='petz-native.photos.v1';
export const BROWSER_PHOTO_DIRECTORY='C:\\Petz\\PetzPix';
export const BROWSER_PHOTO_MAX_BYTES=64*1024*1024;
const STORE='files',PREFIX='PetzPix\\';
const ansi=new Map(Array.from({length:256},(_,n)=>[new TextDecoder('windows-1252').decode(Uint8Array.of(n)),n]));
const nativeName=name=>Array.from(name,c=>String.fromCharCode(ansi.get(c))).join('');
const hash=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
function filename(name){if(typeof name!=='string'||name.length>240||!/^.+\.(?:bmp|gif|png)$/i.test(name)||/[\x00-\x1f\\/:*?"<>|]/.test(name)||[...name].some(c=>!ansi.has(c)))throw Error('Photo storage requires a bounded ANSI BMP, GIF or PNG filename.');return name.toLowerCase();}
function timestamps(stat){if(!stat||!['mtime','ctime'].every(k=>Number.isInteger(stat[k])&&stat[k]>=-0x80000000&&stat[k]<=0x7fffffff))throw Error('Photo storage requires explicit signed32-bit file times.');return{mtime:stat.mtime,ctime:stat.ctime};}
// WriteDIB 43cd10 writes "BM", a size field of the whole file, then the DIB.
function photo(bytes,name){const extension=name.split('.').at(-1).toLowerCase();if(extension!=='bmp'){validateEncodedPhoto(bytes,extension);return;}if(!(bytes instanceof Uint8Array)||bytes.length<14||bytes.length>BROWSER_PHOTO_MAX_BYTES||bytes[0]!==0x42||bytes[1]!==0x4d||new DataView(bytes.buffer,bytes.byteOffset,14).getUint32(2,true)!==bytes.length)throw Error('Photo storage requires a saved Petz Photo bitmap of at most 64 MiB.');}
function record(row){if(!row||!Number.isSafeInteger(row.ordinal)||row.ordinal<1||filename(row.name)!==row.key||!hash(row.id))throw Error('Invalid photo storage record.');return{ordinal:row.ordinal,key:row.key,name:row.name,id:row.id,stat:timestamps(row.stat),path:BROWSER_PHOTO_DIRECTORY+'\\'+nativeName(row.name)};}
const bitmapName=name=>/\.bmp$/i.test(String(name)),waits=row=>row?.bytes instanceof Uint8Array&&!row.plain&&bitmapName(row.name);
// A row at rest: its record, and that it holds the photo of its ID (a package by its own SHA-256, not decoded).
async function rested(row){const entry=record(row);if(row.jxl===undefined)photo(row.bytes,row.name);else if(!bitmapName(row.name)||browserPictureKeptSize(row)===null)throw Error('Invalid photo storage record.');if(!await browserPictureKeptCheck(row,entry.id))throw Error('Stored photo checksum mismatch.');return entry;}
async function verified(row,keeper){const entry=await rested(row);if(row.bytes)return{...entry,bytes:row.bytes.slice()};let bytes;try{bytes=await keeper.unpack(row.jxl);}catch(error){throw error?.unavailable?error:Error('Stored photo checksum mismatch.');}photo(bytes,row.name);return{...entry,bytes};}
const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()===[...keys].sort().join();
// A backup names each photo by its path below C:\Petz; only one PetzPix
// component is accepted, so no entry can leave the photo folder.
function backupName(path){const name=typeof path==='string'&&path.startsWith(PREFIX)?path.slice(PREFIX.length):null;try{filename(name);}catch{throw Error('Photo backup paths must be PetzPix\\<name>.bmp, .gif or .png.');}return name;}
// Checks a backup's photo entries and their bytes before anything is written
// (the player backup, browser-player-backup.js).
export async function browserPhotoBackupEntries(list,files){
 if(!Array.isArray(list))throw Error('Photo backup has missing or malformed entries.');
 const entries=[],keys=new Set();
 for(const entry of list){
  if(!exactKeys(entry,['id','path','size','ctime','mtime'])||!hash(entry.id)||!files.has(entry.id))throw Error('Photo backup has missing or malformed entries.');
  const name=backupName(entry.path),key=filename(name),bytes=files.get(entry.id);if(keys.has(key))throw Error('Photo backup has duplicate filenames.');keys.add(key);
  if(bytes.length!==entry.size)throw Error('Photo backup size mismatch.');photo(bytes,name);if(await digest(bytes)!==entry.id)throw Error('Photo backup checksum mismatch.');
  entries.push({key,name,id:entry.id,bytes:bytes.slice(),stat:timestamps(entry)});
 }
 return entries;
}
// keeper: the codec service that packs and unpacks (browser-picture-keep.js).
export async function openBrowserNativePhotoStorage({name=BROWSER_PHOTO_DATABASE,indexedDB=globalThis.indexedDB,keeper=browserPictureKeeper()}={}){
 if(!indexedDB||typeof name!=='string'||!name)throw Error('Photo storage requires IndexedDB and a database name.');
 const db=await new Promise((resolve,reject)=>{const request=indexedDB.open(name,1);let failed=false;
  const fail=e=>{failed=true;reject(e);};request.onblocked=()=>fail(Error('Photo storage is blocked by another tab.'));request.onerror=()=>fail(request.error);
  request.onupgradeneeded=()=>{if(failed){request.transaction.abort();return;}request.result.createObjectStore(STORE,{keyPath:'ordinal',autoIncrement:true}).createIndex('key','key',{unique:true});};
  request.onsuccess=()=>{if(failed)request.result.close();else resolve(request.result);};
 });
 let closed=false;const active=new Set();
 function transaction(mode,work){if(closed)return Promise.reject(Error('Photo storage is closed.'));return new Promise((resolve,reject)=>{
  let tx;try{tx=db.transaction(STORE,mode);}catch(e){reject(e);return;}active.add(tx);let result,failure;
  const abort=e=>{failure=e;try{tx.abort();}catch(cause){if(cause.name!=='InvalidStateError')throw cause;}};
  const observe=(request,fn)=>{request.onsuccess=()=>{try{fn(request.result);}catch(e){abort(e);}};};
  tx.oncomplete=()=>{active.delete(tx);resolve(result);};tx.onabort=()=>{active.delete(tx);reject(failure??tx.error??Error('Photo storage transaction aborted.'));};tx.onerror=()=>{};
  try{work(tx.objectStore(STORE),v=>{result=v;},observe);}catch(e){abort(e);}
 });}
 function close(){if(closed)return;closed=true;for(const tx of active){try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}}db.close();}
 db.onversionchange=close;
 async function loadFiles({budget=null}={}){if(budget){const records=await transaction('readonly',(store,done,observe)=>{const out=[];observe(store.openCursor(),function next(cursor){if(!cursor){done(out);return;}budget.count();budget.reserve(browserPictureKeptSize(cursor.value)??undefined);out.push(cursor.value);cursor.continue();});});const files=[];for(const row of records)files.push(await verified(row,keeper));return files;}return Promise.all((await transaction('readonly',(store,done,observe)=>observe(store.getAll(),done))).map(row=>verified(row,keeper)));}
 // The stored photos as a starting game mounts them: a packed photo is listed with its size and rebuilt only if the
 // game opens it (createBrowserPictureFiles; the game itself only looks for the names). The photos still kept as BMP
 // are packed afterwards.
 async function mountFiles(){
  const rows=await transaction('readonly',(store,done,observe)=>observe(store.getAll(),done)),lazy=createBrowserPictureFiles({keeper}),files=[];let packed=false;
  for(const row of rows){const entry=await rested(row);if(row.bytes)files.push({...entry,bytes:row.bytes,owned:true});else{packed=true;files.push({...entry,...lazy.file({path:entry.path,size:row.size,stat:entry.stat,packed:row.jxl,check:bytes=>photo(bytes,row.name)})});}}
  if(packed)void keeper.ready().catch(()=>{});keeper.later(()=>convert());return files;
 }
 // convert() packs every BMP photo still kept as bytes, convert([ordinal, ...]) those (createBrowserPictureConversion).
 const convert=createBrowserPictureConversion({keeper,stopped:()=>closed,
  pending:()=>transaction('readonly',(store,done,observe)=>observe(store.getAll(),rows=>done(rows.filter(waits).map(row=>row.ordinal)))),
  read:async ordinal=>{const row=await transaction('readonly',(store,done,observe)=>observe(store.get(ordinal),done));return waits(row)?{id:row.id,bytes:row.bytes}:null;},
  write:(ordinal,value,form)=>transaction('readwrite',(store,done,observe)=>observe(store.get(ordinal),now=>{if(!waits(now)||now.id!==value.id)return;const {bytes,...rest}=now;store.put(form?{...rest,...form}:{...now,plain:true});}))});
 async function commit(file){const entry=await write(file);if(bitmapName(entry.name))keeper.later(()=>convert([entry.ordinal]));return entry;}
 async function write({name,bytes,stat,expectedId}){
  if(closed)throw Error('Photo storage is closed.');
  const key=filename(name),times=timestamps(stat);if(expectedId!==null&&!hash(expectedId))throw Error('Photo commit requires its expected prior content ID.');photo(bytes,name);
  const owned=bytes.slice(),id=await digest(owned);
  return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),previous=>{
   const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw Error('Photo save conflicts with a newer browser copy.');
   const next={key,name,id,bytes:owned,stat:times};if(old)next.ordinal=old.ordinal;
   observe(store.put(next),ordinal=>done(record({...next,ordinal})));
  }));
 }
 // Player-backup restore of checked entries: every name not stored yet is
 // added in one transaction; a stored name is kept, whatever its content.
 function restoreFiles(entries){
  return transaction('readwrite',(store,done,observe)=>{let index=0,imported=0,duplicates=0,kept=0;
   const next=()=>{if(index===entries.length){done({imported,duplicates,kept,total:entries.length});return;}const entry=entries[index++];
    observe(store.index('key').get(entry.key),previous=>{if(previous===undefined){store.put({key:entry.key,name:entry.name,id:entry.id,bytes:entry.bytes,stat:entry.stat});imported++;}else if(record(previous).id===entry.id)duplicates++;else kept++;next();});};
   next();
  });
 }
 return{loadFiles,mountFiles,convert,commit,restoreFiles,close};
}
// Startup restore and the photo file close. Stored photos enter the virtual
// PetzPix folder before native startup. CRT fclose of a "wb" file in that
// folder (browser-runtime-filesystem.js onOutputClose) commits its bytes;
// commits run in close order and settled() resolves once they have completed.
export async function createBrowserNativePhotoPersistence({store,filesystem,now=Date.now,onFailure=null}){
 const heads=new Map(),files=await(store.mountFiles?store.mountFiles():store.loadFiles());
 if(files.length&&!filesystem.directoryExists(BROWSER_PHOTO_DIRECTORY)&&!filesystem.createDirectory(BROWSER_PHOTO_DIRECTORY))throw Error('Photo restore requires its folder.');
 for(const file of files){if(filesystem.fileExists(file.path))continue;filesystem.mountFile(file);heads.set(file.key,file);}
 const pattern=/^C:\\Petz\\PetzPix\\([^\\]+)$/i;let queue=Promise.resolve(),failure=null;
 function closed({path,bytes}){const match=pattern.exec(path);if(!match)return;
  const name=new TextDecoder('windows-1252').decode(Uint8Array.from(match[1],c=>c.charCodeAt(0))),key=name.toLowerCase(),seconds=nativeUnixTime(now());
  queue=queue.then(async()=>{if(failure)return;const prior=heads.get(key);heads.set(key,await store.commit({name,bytes,stat:{ctime:prior?.stat.ctime??seconds,mtime:seconds},expectedId:prior?.id??null}));})
   .catch(error=>{failure=error;if(typeof onFailure==='function')onFailure(error);});
 }
 async function settled(){await queue;if(failure)throw failure;}
 return{closed,settled};
}
