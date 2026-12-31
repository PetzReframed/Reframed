import {canEncodeStorageName,nativeStorageName as nativeName,browserStorageName} from './browser-storage-filename.js';
import {validateEncodedPhoto} from './browser-photo-encoding.js';
import {nativeUnixTime} from './browser-system-time.js';
import {browserPictureKeeper,browserPictureKeptCheck,browserPictureKeptSize,browserPictureKeptForm,browserPictureKeptInfo,createBrowserPictureFiles,createBrowserPictureConversion,restoreBrowserPictureFiles} from './browser-picture-keep.js';
import {BROWSER_PICTURE_JXL_THUMB,browserPictureJxlFile,browserPictureJxlFileInfo} from './browser-picture-jxl.js';
import {BrowserRefusal} from './browser-refusal.js';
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
// A photo, BMP, PNG or GIF, is kept only as its JPEG XL package ({jxl, sum, size} in place of bytes, with its thumbnail
// thumb; browser-picture-keep.js), packed before it is written: its file is in memory only until then (the game's own,
// which the page also downloaded when the game saved it). Its content ID stays the file's SHA-256, and the game, the
// backup and loadFiles get the file's own bytes. A record stored before this form holds bytes and is packed after a
// start (plain marked a BMP that did not pack then; it is tried again), and a package without a thumbnail is given one.
// A photo taken in the JPEG XL format (petz<n>.jxl) is no package: its record holds the .jxl file itself as bytes, with
// its thumbnail and alpha (true when it has transparent pixels: a Transparent photo). The game writes such a photo as
// the photo writer's PNG for the moment; its commit makes the lossless JPEG XL file of it in the codec worker
// (browser-picture-keep.js photo), stores that, and answers it as file, which then replaces the PNG in the game's folder.
// A record may also hold what the Picture Gallery knows of the photo: room (the room it was taken in, written with
// the photo), petNames (the pictured pets at capture), label (the name the player gave it) and fav (a favorite). They are no part of the file: a photo written
// again under the same name starts without a label or star.
// The store's sentences and the checks of a backup's photos are refusals of the catalog (browser-refusal.js:
// store.photos.*, restore.check.photos.*), which the Picture Gallery and the page say in their words; the refusal of a
// favorite's deletion keeps its code, which the gallery says itself.
export const BROWSER_PHOTO_DATABASE='petz-native.photos.v1';
export const BROWSER_PHOTO_DIRECTORY='C:\\Petz\\PetzPix';
export const BROWSER_PHOTO_MAX_BYTES=64*1024*1024;
const STORE='files',PREFIX='PetzPix\\';
const hash=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
function filename(name){if(typeof name!=='string'||name.length>240||!/^.+\.(?:bmp|gif|png|jxl)$/i.test(name)||/[\x00-\x1f\\/:*?"<>|]/.test(name)||!canEncodeStorageName(name))throw new BrowserRefusal('store.photos.filename');return name.toLowerCase();}
const jpegxl=name=>/\.jxl$/i.test(String(name));
function timestamps(stat){if(!stat||!['mtime','ctime'].every(k=>Number.isInteger(stat[k])&&stat[k]>=-0x80000000&&stat[k]<=0x7fffffff))throw new BrowserRefusal('store.photos.times');return{mtime:stat.mtime,ctime:stat.ctime};}
// WriteDIB 43cd10 writes "BM", a size field of the whole file, then the DIB. A .jxl photo is a JPEG XL file whose header
// is within the codec's bounds (browserPictureJxlFileInfo; nothing is decoded here).
function photo(bytes,name){const extension=name.split('.').at(-1).toLowerCase();if(extension==='jxl'){try{browserPictureJxlFileInfo(bytes);}catch{throw new BrowserRefusal('store.photos.malformed',{format:'jxl'});}return;}if(extension!=='bmp'){validateEncodedPhoto(bytes,extension);return;}if(!(bytes instanceof Uint8Array)||bytes.length<14||bytes.length>BROWSER_PHOTO_MAX_BYTES||bytes[0]!==0x42||bytes[1]!==0x4d||new DataView(bytes.buffer,bytes.byteOffset,14).getUint32(2,true)!==bytes.length)throw new BrowserRefusal('store.photos.bitmap');}
function record(row){if(!row||!Number.isSafeInteger(row.ordinal)||row.ordinal<1||filename(row.name)!==row.key||!hash(row.id))throw new BrowserRefusal('store.photos.invalid');return{ordinal:row.ordinal,key:row.key,name:row.name,id:row.id,stat:timestamps(row.stat),path:BROWSER_PHOTO_DIRECTORY+'\\'+nativeName(row.name)};}
const waits=row=>row?.bytes instanceof Uint8Array&&!jpegxl(row.name)||row?.jxl instanceof Uint8Array&&!(row.thumb instanceof Uint8Array); //a .jxl photo is kept as its own file
const unavailable=()=>Object.assign(new BrowserRefusal('store.pictureCodec'),{unavailable:true});
// A row at rest: its record, and that it holds the photo of its ID (a package by its own SHA-256, not decoded).
async function rested(row){const entry=record(row);if(row.jxl===undefined)photo(row.bytes,row.name);else if(browserPictureKeptSize(row)===null)throw new BrowserRefusal('store.photos.invalid');if(!await browserPictureKeptCheck(row,entry.id))throw new BrowserRefusal('store.photos.checksum');return entry;}
async function verified(row,keeper){const entry=await rested(row);if(row.bytes)return{...entry,bytes:row.bytes.slice()};let bytes;try{bytes=await keeper.unpack(row.jxl);}catch(error){throw error?.unavailable?error:new BrowserRefusal('store.photos.checksum');}photo(bytes,row.name);return{...entry,bytes};}
const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()===[...keys].sort().join();
// A backup names each photo by its path below C:\Petz; only one PetzPix
// component is accepted, so no entry can leave the photo folder.
function backupName(path){const name=typeof path==='string'&&path.startsWith(PREFIX)?path.slice(PREFIX.length):null;try{filename(name);}catch{throw new BrowserRefusal('restore.check.photos.paths');}return name;}
// Checks a backup's photo entries and their bytes before anything is written
// (the player backup, browser-player-backup.js).
export async function browserPhotoBackupEntries(list,files){
 if(!Array.isArray(list))throw new BrowserRefusal('restore.check.photos.entries');
 const entries=[],keys=new Set();
 for(const entry of list){
  if(!exactKeys(entry,['id','path','size','ctime','mtime'])||!hash(entry.id)||!files.has(entry.id))throw new BrowserRefusal('restore.check.photos.entries');
  const name=backupName(entry.path),key=filename(name),bytes=files.get(entry.id);if(keys.has(key))throw new BrowserRefusal('restore.check.photos.names');keys.add(key);
  if(bytes.length!==entry.size)throw new BrowserRefusal('restore.check.photos.size');photo(bytes,name);if(await digest(bytes)!==entry.id)throw new BrowserRefusal('restore.check.photos.checksum');
  entries.push({key,name,id:entry.id,bytes:bytes.slice(),stat:timestamps(entry)});
 }
 return entries;
}
// keeper: the codec service that packs and unpacks (browser-picture-keep.js).
export async function openBrowserNativePhotoStorage({name=BROWSER_PHOTO_DATABASE,indexedDB=globalThis.indexedDB,keeper=browserPictureKeeper(),archiveImports=false}={}){
 if(!indexedDB||typeof name!=='string'||!name)throw new BrowserRefusal('store.photos.indexedDb');
 const db=await new Promise((resolve,reject)=>{const request=indexedDB.open(name,archiveImports?2:1);let failed=false;
  const fail=e=>{failed=true;reject(e);};request.onblocked=()=>fail(new BrowserRefusal('store.photos.blocked'));request.onerror=()=>fail(request.error);
  request.onupgradeneeded=event=>{if(failed){request.transaction.abort();return;}
   if(!event?.oldVersion)request.result.createObjectStore(STORE,{keyPath:'ordinal',autoIncrement:true}).createIndex('key','key',{unique:true});
   if(archiveImports)request.result.createObjectStore('imports',{keyPath:'source'});};
  request.onsuccess=()=>{if(failed)request.result.close();else resolve(request.result);};
 });
 let closed=false;const active=new Set();
 function transaction(mode,work,scope=STORE){if(closed)return Promise.reject(new BrowserRefusal('store.photos.closed'));return new Promise((resolve,reject)=>{
  let tx;try{tx=db.transaction(scope,mode);}catch(e){reject(e);return;}active.add(tx);let result,failure;
  const abort=e=>{failure=e;try{tx.abort();}catch(cause){if(cause.name!=='InvalidStateError')throw cause;}};
  const observe=(request,fn)=>{request.onsuccess=()=>{try{fn(request.result);}catch(e){abort(e);}};};
  tx.oncomplete=()=>{active.delete(tx);resolve(result);};tx.onabort=()=>{active.delete(tx);reject(failure??tx.error??new BrowserRefusal('store.photos.transaction'));};tx.onerror=()=>{};
  try{work(tx.objectStore(Array.isArray(scope)?scope[0]:scope),v=>{result=v;},observe,tx);}catch(e){abort(e);}
 });}
 function close(){if(closed)return;closed=true;for(const tx of active){try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}}db.close();}
 db.onversionchange=close;
 async function loadFiles({budget=null}={}){if(budget){const records=await transaction('readonly',(store,done,observe)=>{const out=[];observe(store.openCursor(),function next(cursor){if(!cursor){done(out);return;}budget.count();budget.reserve(browserPictureKeptSize(cursor.value)??undefined);out.push(cursor.value);cursor.continue();});});const files=[];for(const row of records)files.push(await verified(row,keeper));return files;}return Promise.all((await transaction('readonly',(store,done,observe)=>observe(store.getAll(),done))).map(row=>verified(row,keeper)));}
 // The stored photos as a starting game mounts them: a packed photo is listed with its size and rebuilt only if the
 // game opens it (createBrowserPictureFiles; the game itself only looks for the names). The photos still kept as BMP
 // are packed afterwards.
 async function mountFiles(){
  const rows=await transaction('readonly',(store,done,observe)=>observe(store.getAll(),done)),lazy=createBrowserPictureFiles({keeper}),files=[],legacy=[];let packed=false;
  for(const row of rows){const entry=await rested(row);
   if(waits(row))legacy.push(row.ordinal);
   if(row.bytes)files.push({...entry,bytes:row.bytes,owned:true});else{packed=true;files.push({...entry,...lazy.file({path:entry.path,size:row.size,stat:entry.stat,packed:row.jxl,check:bytes=>photo(bytes,row.name)})});}}
  if(packed)void keeper.ready().catch(()=>{});
  if(legacy.length)keeper.later(()=>convert(legacy));
  return files;
 }
 // convert() packs every photo a start finds still kept as bytes, and gives a package stored without a thumbnail one;
 // convert([ordinal, ...]) those (createBrowserPictureConversion). The bytes go only once their package has been
 // rebuilt exactly; a file the packer cannot describe is said on the console and stays.
 const convert=createBrowserPictureConversion({keeper,stopped:()=>closed,thumb:BROWSER_PICTURE_JXL_THUMB,
  pending:()=>transaction('readonly',(store,done,observe)=>observe(store.getAll(),rows=>done(rows.filter(waits).map(row=>row.ordinal)))),
  read:async ordinal=>{const row=await transaction('readonly',(store,done,observe)=>observe(store.get(ordinal),done));return!waits(row)?null:row.bytes?{id:row.id,bytes:row.bytes}:{id:row.id,jxl:row.jxl,sum:row.sum};},
  write:(ordinal,value,form)=>transaction('readwrite',(store,done,observe)=>observe(store.get(ordinal),now=>{if(!waits(now)||now.id!==value.id||value.jxl&&now.sum!==value.sum)return;const {bytes:_bytes,plain:_plain,...rest}=now;store.put(form.jxl?{...rest,...form}:{...now,thumb:form.thumb});}))});
 // A photo's package and thumbnail: the form it is stored in. A .jxl photo: its JPEG XL file (made from the photo
 // writer's PNG, or the file given), its thumbnail and alpha.
 async function form(bytes,name){
  if(jpegxl(name)){const made=await keeper.photo(bytes,{thumb:BROWSER_PICTURE_JXL_THUMB});if(made===undefined)throw unavailable();if(made.reason)throw new BrowserRefusal('store.photos.notKept',{name,reason:made.reason});return{bytes:made.file,...(made.thumb?{thumb:made.thumb}:{}),...(made.alpha?{alpha:true}:{})};}
  const made=await keeper.pack(bytes,{thumb:BROWSER_PICTURE_JXL_THUMB});if(made===undefined)throw unavailable();if(made.reason)throw new BrowserRefusal('store.photos.notKept',{name,reason:made.reason});return{...await browserPictureKeptForm(made.packed),...(made.thumb?{thumb:made.thumb}:{})};
 }
 const commit=file=>write(file);
 // Select the first unused name in the same transaction as the insert. Two
 // browser tabs can encode independently without racing for the same number.
 function commitNumbered({prefix,limit,source=null,preferred=0,...file}){
  if(typeof prefix!=='string'||!/^[a-z][a-z0-9_-]{0,79}$/i.test(prefix)||!Number.isSafeInteger(limit)||limit<0||limit>32767||!Number.isSafeInteger(preferred)||preferred<0)throw RangeError('Invalid numbered photo range.');
  if(source!==null&&(!archiveImports||typeof source!=='string'||!source))throw Error('Invalid photo archive source.');
  return limit?write({...file,name:prefix+'0.jxl',expectedId:null},{prefix,limit,source,preferred}):Promise.resolve(null);
 }
 const hasImported=source=>transaction('readonly',(store,done,observe)=>observe(store.getKey(source),key=>done(key!==undefined)),'imports');
 // A .jxl photo's bytes are its JPEG XL file or, from the game, the photo writer's PNG of it: then the record answered
 // also holds file, the JPEG XL file stored in its place.
 async function write({name,bytes,stat,expectedId,room=null,petNames=null},numbered=null){
  if(closed)throw new BrowserRefusal('store.photos.closed');
  const key=filename(name),times=timestamps(stat),momentary=jpegxl(name)&&!browserPictureJxlFile(bytes);if(expectedId!==null&&!hash(expectedId))throw Error('Photo commit requires its expected prior content ID.');if(momentary)validateEncodedPhoto(bytes,'png');else photo(bytes,name);
  const owned=bytes.slice(),kept=await form(owned,name),id=await digest(kept.bytes??owned);
  const source=numbered?.source;
  return transaction('readwrite',(store,done,observe,tx)=>{
   function save(name,key,previous){
    const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw new BrowserRefusal('store.photos.conflict');
    const next={key,name,id,stat:times,...kept};if(old)next.ordinal=old.ordinal;if(typeof room==='string'&&room&&room.length<=64)next.room=room;
    if(typeof petNames==='string'&&petNames)next.petNames=petNames;
    if(source)tx.objectStore('imports').put({source});
    observe(store.put(next),ordinal=>done({...record({...next,ordinal}),...(momentary||numbered?{file:kept.bytes}:{})}));
   }
   const index=store.index('key');
   if(!numbered){observe(index.get(key),previous=>save(name,key,previous));return;}
   function probe(n,prefer=false){
    if(n===numbered.limit){done(null);return;}
    const candidate=numbered.prefix+n+'.jxl',key=filename(candidate);
    observe(index.getKey(key),ordinal=>{if(ordinal===undefined)save(candidate,key,undefined);else probe(prefer?0:n+1);});
   }
   if(source)observe(tx.objectStore('imports').getKey(source),existing=>{
    if(existing!==undefined){done({imported:true});return;}
    probe(numbered.preferred<numbered.limit?numbered.preferred:0,numbered.preferred>0&&numbered.preferred<numbered.limit);
   });else probe(0);
  },source?[STORE,'imports']:STORE);
 }
 // Player-backup restore of checked entries: every name not stored yet is packed, then all are added in one
 // transaction; a stored name is kept, whatever its content. A photo the packer cannot describe exactly (one another
 // program wrote) is left out and named in skipped.
 function restoreFiles(entries,{beforeCommit}={}){
  return restoreBrowserPictureFiles(entries,transaction,record,async({key,name,id,stat,bytes})=>{
   try{return {key,name,id,stat,...await form(bytes,name)};}
   catch(error){if(error?.unavailable)throw error;console.warn(error?.message??error);return null;}
  },beforeCommit);
 }
 // The Picture Gallery (browser-picture-gallery.js). catalog(): every photo without its package, one row read at a time:
 // {key, ordinal, name, id, time, size, width, height, alpha (a Transparent photo), room, label, favorite, thumb,
 // packed, damaged}. read(key): its file ({id, bytes}), or with
 // {packed: true} its package as stored ({id, jxl}; a row of the old form {id, bytes}); null when it is not stored. id
 // says which photo the name holds now: a deleted photo's name is free for the game's next one.
 // remove({key, expectedId}): the row deleted only while it still holds that content; answers whether it was.
 // annotate({key, expectedId, label, favorite}): the gallery's name (a string; null or '' takes it away) and star for
 // the photo, each only when given, written only while the row still holds that content; answers whether it was.
 function catalog(){const out=[];return transaction('readonly',(store,done,observe)=>observe(store.openCursor(),cursor=>{if(!cursor){done(out);return;}out.push(described(cursor.value));cursor.continue();}));}
 function described(row){const kept=browserPictureKeptSize(row),entry={key:row.key,ordinal:row.ordinal,name:row.name,id:row.id,time:row.stat?.mtime??0,size:kept??0,width:null,height:null,alpha:false,room:typeof row.room==='string'?row.room:null,label:typeof row.label==='string'?row.label:null,favorite:row.fav===true,thumb:row.thumb instanceof Uint8Array?row.thumb:null,packed:row.jxl instanceof Uint8Array,damaged:kept===null};
  if(typeof row.petNames==='string'&&row.petNames)entry.petNames=row.petNames;
  try{if(entry.packed){const info=browserPictureKeptInfo(row.jxl);entry.width=info.width;entry.height=info.height;entry.alpha=info.alpha;}else if(row.bytes&&jpegxl(row.name)){const info=browserPictureJxlFileInfo(row.bytes);entry.width=info.width;entry.height=info.height;entry.alpha=row.alpha===true;}else if(row.bytes){const b=row.bytes,v=new DataView(b.buffer,b.byteOffset,b.byteLength);if(b[0]===0x42){entry.width=v.getInt32(18,true);entry.height=Math.abs(v.getInt32(22,true));}else if(b[0]===0x89){entry.width=v.getUint32(16);entry.height=v.getUint32(20);entry.alpha=b[25]===6;}else{entry.width=v.getUint16(6,true);entry.height=v.getUint16(8,true);}}}catch{entry.damaged=true;}return entry;}
 async function read(key,{packed=false}={}){const row=await transaction('readonly',(store,done,observe)=>observe(store.index('key').get(key),done));if(row===undefined)return null;if(packed)return row.jxl instanceof Uint8Array?{id:row.id,jxl:row.jxl}:{id:row.id,bytes:row.bytes};return{id:row.id,bytes:(await verified(row,keeper)).bytes};}
 const remove=({key,expectedId})=>transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),row=>{if(row===undefined||row.id!==expectedId){done(false);return;}if(row.fav===true)throw Object.assign(Error('Remove the favorite mark before deleting this picture.'),{code:'favorite'});observe(store.delete(row.ordinal),()=>done(true));}));
 const annotate=({key,expectedId,label,favorite})=>transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),row=>{if(row===undefined||row.id!==expectedId){done(false);return;}
  const next={...row};if(label!==undefined){if(typeof label==='string'&&label)next.label=label.slice(0,80);else delete next.label;}if(favorite!==undefined){if(favorite===true)next.fav=true;else delete next.fav;}
  observe(store.put(next),()=>done(true));}));
 return{loadFiles,mountFiles,convert,commit,commitNumbered,hasImported,restoreFiles,catalog,read,remove,annotate,close};
}
// Startup restore and the photo file close. Stored photos enter the virtual
// PetzPix folder before native startup. CRT fclose of a "wb" file in that
// folder (browser-runtime-filesystem.js onOutputClose) commits its bytes;
// commits run in close order and settled() resolves once they have completed.
// room(): the name of the room the player is in, kept with a photo written now (the Picture Gallery's Show list).
export async function createBrowserNativePhotoPersistence({store,filesystem,now=Date.now,onFailure=null,room=null}){
 const heads=new Map(),files=await(store.mountFiles?store.mountFiles():store.loadFiles());
 if(files.length&&!filesystem.directoryExists(BROWSER_PHOTO_DIRECTORY)&&!filesystem.createDirectory(BROWSER_PHOTO_DIRECTORY))throw Error('Photo restore requires its folder.');
 for(const file of files){if(filesystem.fileExists(file.path))continue;filesystem.mountFile(file);heads.set(file.key,file);}
 const pattern=/^C:\\Petz\\PetzPix\\([^\\]+)$/i;let queue=Promise.resolve(),failure=null;
 // A .jxl photo the game wrote as the photo writer's PNG: once its JPEG XL file is stored (file), that file takes the
 // PNG's place in the game's folder, only while the game's file is still the one closed.
 // closed() answers the file as it was stored (that JPEG XL file, else the bytes closed), or null when it was not.
 function stillCurrent(path,expected){
  if(filesystem.fileMatches)return filesystem.fileMatches(path,expected);
  if(!filesystem.fileExists(path))return false;
  const bytes=filesystem.fileBytes?.(path);
  return bytes instanceof Uint8Array&&bytes.length===expected.length&&bytes.every((value,index)=>value===expected[index]);
 }
 function closed({path,bytes},petNames=null){const match=pattern.exec(path);if(!match)return null;
  const name=browserStorageName(match[1]),key=name.toLowerCase(),seconds=nativeUnixTime(now());let where=null,stored=null;try{where=typeof room==='function'?room():null;}catch{}
  queue=queue.then(async()=>{if(failure)return;const prior=heads.get(key),{file,...head}=await store.commit({name,bytes,petNames,stat:{ctime:prior?.stat.ctime??seconds,mtime:seconds},expectedId:prior?.id??null,...(typeof where==='string'&&where?{room:where}:{})});heads.set(key,head);stored=file instanceof Uint8Array?file:bytes.slice();
   if(file instanceof Uint8Array&&stillCurrent(path,bytes))filesystem.mountFile({path,bytes:file,stat:head.stat,owned:true});})
   .catch(error=>{failure=error;if(typeof onFailure==='function')onFailure(error);});
  return queue.then(()=>stored);
 }
 async function settled(){await queue;if(failure)throw failure;}
 // A photo the Picture Gallery deleted leaves the game's folder, and this record of it with it, so that the game may
 // save a new photo under that name (its free-name search reuses the number, as in the original).
 function forget(key){const head=heads.get(key);if(!head)return false;heads.delete(key);if(filesystem.fileExists(head.path))filesystem.removeFile(head.path);return true;}
 return{closed,settled,forget};
}

export function createBrowserPhotoOutputClose({closed,onFileDownload,keeping}){
 return file=>{
  const kept=closed(file);
  if(!/^c:\\petz\\petzpix\\[^\\]+$/i.test(file.path)||typeof onFileDownload!=='function'||keeping())return;
  const name=file.path.slice(file.path.lastIndexOf('\\')+1);
  const output=/\.jxl$/i.test(name)&&kept?kept:file.bytes.slice();
  Promise.resolve(output).then(bytes=>{if(bytes)return onFileDownload({name,bytes});}).catch(error=>console.error(error));
 };
}
