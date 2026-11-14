import {browserPictureKeeper,browserPictureKeptCheck,browserPictureKeptBytes,browserPictureKeptSize,createBrowserPictureFiles,createBrowserPictureConversion} from './browser-picture-keep.js';
// Imported pictures are separate from native pet saves. Immutable content paths
// keep existing frames valid when another picture with the same name is chosen.
// A row is one picture: {id, time} and the game's normalized BMP, kept as {bytes} when it is committed and as its
// JPEG XL package {jxl, sum, size} once it was packed (browser-picture-keep.js); id is the BMP's SHA-256 either way,
// and the game, a backup and loadFiles get the BMP. plain marks a picture that does not pack. A BMP the player chose
// that is not already that normalized BMP is kept beside it, to be given back exactly: upload {id, size, name} with
// its own bytes or package (a PNG is not kept: its picture leaves as the game's BMP).
export const BROWSER_PICTURE_DATABASE='petz-native.pictures.v1';
export const BROWSER_PICTURE_ROOT='C:\\Petz\\Pictures';
export const BROWSER_PICTURE_MAX_BYTES=16*1024*1024;
export function validateBrowserPicture(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<54||bytes.length>BROWSER_PICTURE_MAX_BYTES)throw Error('Choose a BMP picture smaller than 16 MB.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=d.getInt32(18,true),h=d.getInt32(22,true);
 if(d.getUint16(0,true)!==0x4d42||d.getUint32(14,true)!==40||d.getUint32(10,true)!==54||d.getUint32(2,true)!==bytes.length||d.getUint16(26,true)!==1||d.getUint16(28,true)!==24||d.getUint32(30,true)!==0||w<=0||h<=0||w>4096||h>4096||w*h>4194304||w%4||54+w*h*3!==bytes.length)throw Error('The picture is not a supported normalized BMP.');
 return{width:w,height:h};
}
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
// The player backup's frame pictures (browser-player-backup.js). backup.json's framePictures section, {version, files},
// lists each stored picture by its path below C:\Petz (Pictures\<SHA-256>.bmp) with its size, content ID and file
// time, and the ZIP holds it as Frame Pictures/<SHA-256>.bmp. A backup is untrusted data: a section of another version,
// more pictures or more bytes than the limits, a name that is not its picture's content ID or a picture that is not
// exactly the BMP the picker stores refuses the backup, before anything is written. Each picture is read and checked
// alone (its size before its bytes, the ZIP's CRC-32, the header, SHA-256) and only its slice of the backup is kept,
// so no more than one picture is held at a time.
// A picture whose uploaded BMP is kept (see above) makes the section version 2: {version, files, uploads}, uploads
// listing each such file as {id, name, picture, size} (its own SHA-256, its file name, the picture it belongs to), held
// as Frame Pictures/Uploads/<picture's SHA-256>.bmp with the bytes the player chose. An upload is never read by the
// game: it is checked as a file of the picker's size bounds that begins "BM" and has its SHA-256, and counts in the
// byte limit. A backup without one is written as version 1.
export const BROWSER_PICTURE_BACKUP_VERSION=1,BROWSER_PICTURE_BACKUP_UPLOADS_VERSION=2,BROWSER_PICTURE_BACKUP_LIMITS=Object.freeze({files:1000,totalBytes:1024*1024*1024});
export const browserPictureBackupPath=id=>'Pictures\\'+id+'.bmp',browserPictureBackupMember=id=>'Frame Pictures/'+id+'.bmp',browserPictureUploadMember=id=>'Frame Pictures/Uploads/'+id+'.bmp';
// The file name an upload is given back under: as chosen, without characters a file name cannot have, at most 240.
export const browserPictureUploadName=name=>String(name??'').replace(/[\x00-\x1f\\/:*?"<>|]/g,'_').slice(0,240)||'picture.bmp';
const uploadBytes=bytes=>bytes instanceof Uint8Array&&bytes.length>=54&&bytes.length<=BROWSER_PICTURE_MAX_BYTES&&bytes[0]===0x42&&bytes[1]===0x4d;
// The store's check and the header normalizeBrowserPicture writes (browser-picture-picker.js): only the fields it sets.
function pickerPicture(bytes){const {width,height}=validateBrowserPicture(bytes),d=new DataView(bytes.buffer,bytes.byteOffset,54);if(d.getUint32(6,true)||d.getUint32(34,true)!==width*height*3||[38,42,46,50].some(at=>d.getUint32(at,true)))throw Error('The picture is not a supported normalized BMP.');}
// read(member) answers that backup member ({size, read(), blob()}: openBackupArchive, browser-file-backup.js) or null.
export async function browserPictureBackupEntries(section,read,limits=BROWSER_PICTURE_BACKUP_LIMITS){
 const malformed=()=>{throw Error('Frame pictures backup has missing or malformed entries.');};
 const keys=section===null||typeof section!=='object'||Array.isArray(section)?'':Object.keys(section).sort().join();
 if(!['files,version','files,uploads,version'].includes(keys)||!Array.isArray(section.files))malformed();
 if(section.version!==(keys==='files,version'?BROWSER_PICTURE_BACKUP_VERSION:BROWSER_PICTURE_BACKUP_UPLOADS_VERSION))throw Error('Its frame pictures are in a form this game does not read.');
 const list=section.files,ids=new Set(),entries=[],uploads=new Map();let total=0;
 if(keys!=='files,version'&&(!Array.isArray(section.uploads)||!section.uploads.length))malformed();
 if(list.length>limits.files)throw Error(`It has ${list.length} frame pictures, and a backup carries at most ${limits.files} of them.`);
 for(const entry of list){
  if(entry===null||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).sort().join()!=='ctime,id,mtime,path,size'||typeof entry.id!=='string'||!/^[0-9a-f]{64}$/.test(entry.id)||entry.path!==browserPictureBackupPath(entry.id)||!Number.isSafeInteger(entry.size)||entry.size<54||entry.size>BROWSER_PICTURE_MAX_BYTES||!Number.isInteger(entry.mtime)||entry.mtime<-0x80000000||entry.mtime>0x7fffffff||entry.ctime!==entry.mtime)malformed();
  if(ids.has(entry.id))throw Error('Frame pictures backup has duplicate pictures.');ids.add(entry.id);
  if((total+=entry.size)>limits.totalBytes)throw Error(`Its frame pictures take more than ${limits.totalBytes/1048576} MB together, and a backup carries at most that.`);
 }
 for(const upload of section.uploads??[]){
  if(upload===null||typeof upload!=='object'||Array.isArray(upload)||Object.keys(upload).sort().join()!=='id,name,picture,size'||typeof upload.id!=='string'||!/^[0-9a-f]{64}$/.test(upload.id)||!ids.has(upload.picture)||upload.id===upload.picture||uploads.has(upload.picture)||typeof upload.name!=='string'||upload.name!==browserPictureUploadName(upload.name)||!Number.isSafeInteger(upload.size)||upload.size<54||upload.size>BROWSER_PICTURE_MAX_BYTES)malformed();
  uploads.set(upload.picture,upload);if((total+=upload.size)>limits.totalBytes)throw Error(`Its frame pictures take more than ${limits.totalBytes/1048576} MB together, and a backup carries at most that.`);
 }
 for(const entry of list){
  const member=browserPictureBackupMember(entry.id),found=await read(member);if(!found)throw Error('Player backup files do not match its backup.json list.');
  if(found.size!==entry.size)throw Error('Frame pictures backup size mismatch.');
  const bytes=await found.read();try{pickerPicture(bytes);}catch{throw Error('Frame pictures backup holds a picture the game cannot use.');}
  if(await digest(bytes)!==entry.id)throw Error('Frame pictures backup checksum mismatch.');
  const upload=uploads.get(entry.id);let original=null;
  if(upload){const from=browserPictureUploadMember(entry.id),kept=await read(from);if(!kept)throw Error('Player backup files do not match its backup.json list.');
   if(kept.size!==upload.size)throw Error('Frame pictures backup size mismatch.');
   const given=await kept.read();if(!uploadBytes(given))throw Error('Frame pictures backup holds a picture the game cannot use.');
   if(await digest(given)!==upload.id)throw Error('Frame pictures backup checksum mismatch.');
   original={id:upload.id,size:upload.size,name:upload.name,member:from,blob:kept.blob()??new Blob([given])};}
  entries.push({id:entry.id,member,size:entry.size,time:entry.mtime,blob:found.blob()??new Blob([bytes]),...(original?{upload:original}:{})});
 }
 return entries;
}
// keeper: the codec service that packs and unpacks (browser-picture-keep.js).
export async function openBrowserPictureStorage({name=BROWSER_PICTURE_DATABASE,indexedDB=globalThis.indexedDB,keeper=browserPictureKeeper()}={}){
 if(!indexedDB)throw Error('Picture storage requires IndexedDB.');
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);let failed=false;r.onupgradeneeded=()=>{if(failed)r.transaction.abort();else r.result.createObjectStore('pictures',{keyPath:'id'});};r.onerror=()=>reject(r.error);r.onblocked=()=>{failed=true;reject(Error('Picture storage is blocked by another game tab.'));};r.onsuccess=()=>{if(failed)r.result.close();else resolve(r.result);};});
 let closed=false;const active=new Set();
 // work(store) makes one request; its result, or what then(result, store) answers (it may queue more requests), is the
 // transaction's. A throw in then aborts the transaction.
 function transaction(mode,work,then=null){if(closed)return Promise.reject(Error('Picture storage is closed.'));return new Promise((resolve,reject)=>{const tx=db.transaction('pictures',mode);active.add(tx);let result,failure=null;tx.oncomplete=()=>{active.delete(tx);resolve(result);};tx.onabort=()=>{active.delete(tx);reject(failure??tx.error??Error('Picture storage transaction failed.'));};tx.onerror=()=>{};try{const store=tx.objectStore('pictures'),r=work(store);r.onsuccess=()=>{try{result=then?then(r.result,store):r.result;}catch(error){failure=error;tx.abort();}};}catch(error){tx.abort();reject(error);}});}
 function close(){if(closed)return;closed=true;for(const tx of active)tx.abort();db.close();}db.onversionchange=close;
 const pathOf=id=>BROWSER_PICTURE_ROOT+'\\'+id+'.bmp',damaged=()=>Error('Stored picture checksum mismatch.');
 // A row at rest: its shape, and that it holds the picture of its ID (a package by its own SHA-256, not decoded).
 async function checked(row){if(!row||!/^[0-9a-f]{64}$/.test(row.id)||!Number.isInteger(row.time)||browserPictureKeptSize(row)===null)throw Error('Invalid stored picture.');if(row.bytes)validateBrowserPicture(row.bytes);if(!await browserPictureKeptCheck(row,row.id))throw damaged();return row;}
 // Its BMP; a package that does not unpack is a damaged picture.
 async function bitmap(row){await checked(row);if(row.bytes)return row.bytes;let bytes;try{bytes=await keeper.unpack(row.jxl);}catch(error){throw error?.unavailable?error:damaged();}validateBrowserPicture(bytes);return bytes;}
 const file=async row=>({path:pathOf(row.id),bytes:(await bitmap(row)).slice(),stat:{ctime:row.time,mtime:row.time}});
 // picked: the normalized BMP, or the picker's {picture, upload} with the file the player chose ({name, bytes}; null
 // for a PNG). A picture already stored keeps its stored form and takes the new time.
 async function commit(picked){
  const picture=picked instanceof Uint8Array?picked:picked?.picture,given=picked instanceof Uint8Array?null:picked?.upload??null;validateBrowserPicture(picture);
  const owned=picture.slice(),id=await digest(owned),time=Math.trunc(Date.now()/1000)|0;let upload=null;
  if(given&&uploadBytes(given.bytes)){const from=await digest(given.bytes);if(from!==id)upload={id:from,size:given.bytes.length,name:browserPictureUploadName(given.name),bytes:given.bytes.slice()};}
  await transaction('readwrite',store=>store.get(id),(old,store)=>{const next=old?.id===id&&browserPictureKeptSize(old)!==null?{...old,time}:{id,bytes:owned,time};if(upload&&!next.upload)next.upload=upload;store.put(next);});
  keeper.later(()=>convert([id+':picture',id+':upload']));return{path:pathOf(id),bytes:owned,stat:{ctime:time,mtime:time}};
 }
 async function loadFiles(){const rows=await transaction('readonly',store=>store.getAll()),files=[];for(const row of rows)files.push(await file(row));return files;}
 // The stored pictures as a starting game mounts them (browser-runtime-filesystem.js mountFile), newest first: a BMP
 // with its bytes, a package as a file that is rebuilt when the game opens it, and ahead of that in the background
 // (createBrowserPictureFiles). The pictures still kept as BMP are packed afterwards (convert).
 async function mountFiles(){
  const rows=(await transaction('readonly',store=>store.getAll())).sort((a,b)=>b.time-a.time),lazy=createBrowserPictureFiles({keeper}),files=[];let packed=false;
  for(const row of rows){await checked(row);const path=pathOf(row.id),stat={ctime:row.time,mtime:row.time};
   if(row.bytes)files.push({path,bytes:row.bytes,stat,owned:true});else{packed=true;files.push(lazy.file({path,size:row.size,stat,packed:row.jxl,check:validateBrowserPicture}));}}
  // Without the decoder the game starts all the same: a packed picture stays listed and opens as a missing file,
  // reported as a picture that does not unpack (createBrowserPictureFiles).
  if(packed){try{await keeper.ready();void lazy.warm();}catch(error){console.warn('Stored pictures kept as JPEG XL cannot be opened: the picture decoder did not load.',error);}}
  keeper.later(()=>convert());return files;
 }
 // The pictures (and kept uploads) still stored as BMP are packed in the background (createBrowserPictureConversion):
 // convert() all of them, convert(tokens) those ('<id>:picture', '<id>:upload'). A picture that does not pack is
 // marked plain.
 const part=(row,token)=>token.endsWith(':upload')?row?.upload:row,waits=value=>value?.bytes instanceof Uint8Array&&!value.plain;
 const convert=createBrowserPictureConversion({keeper,stopped:()=>closed,
  pending:async()=>(await list()).flatMap(id=>[id+':picture',id+':upload']),
  read:async token=>{const value=part(await transaction('readonly',store=>store.get(token.slice(0,64))),token);return waits(value)?{id:value.id,bytes:value.bytes}:null;},
  write:(token,value,form)=>transaction('readwrite',store=>store.get(token.slice(0,64)),(now,store)=>{const target=part(now,token);if(!waits(target)||target.id!==value.id)return;const {bytes,...rest}=target,next=form?{...rest,...form}:{...target,plain:true};store.put(token.endsWith(':upload')?{...now,upload:next}:next);})});
 // For the player backup. list answers the stored IDs. backupEntry answers one stored picture, checked as loadFiles
 // checks it, with its CRC-32 and as the Blob that becomes its ZIP member, so that the pictures are read one at a time;
 // null when it is not stored. A kept upload comes with it ({id, size, name, crc, blob}). restoreFiles adds checked
 // backup entries, one picture and one transaction at a time: an ID not stored yet is added, and a stored ID, which is
 // that same picture (the ID is its content), is kept as it is.
 const list=()=>transaction('readonly',store=>store.getAllKeys());
 async function backupEntry(id){const row=await transaction('readonly',store=>store.get(id));if(row===undefined)return null;const bytes=await bitmap(row),{crc32}=await import('./browser-file-backup.js'),entry={id:row.id,size:bytes.length,time:row.time,crc:crc32(bytes),blob:new Blob([bytes])};
  if(row.upload!==undefined){const u=row.upload;let given;try{if(u===null||typeof u!=='object'||typeof u.name!=='string'||u.name!==browserPictureUploadName(u.name)||browserPictureKeptSize(u)!==u.size)throw damaged();given=await browserPictureKeptBytes(u,u.id,keeper);}catch{throw damaged();}if(!uploadBytes(given))throw damaged();entry.upload={id:u.id,size:given.length,name:u.name,crc:crc32(given),blob:new Blob([given])};}
  return entry;}
 async function restoreFiles(entries){let imported=0;
  for(const entry of entries){if(await transaction('readonly',store=>store.getKey(entry.id))!==undefined)continue;
   const bytes=new Uint8Array(await entry.blob.arrayBuffer());pickerPicture(bytes);if(await digest(bytes)!==entry.id)throw Error('Frame pictures backup checksum mismatch.');
   const row={id:entry.id,bytes,time:entry.time};
   if(entry.upload){const given=new Uint8Array(await entry.upload.blob.arrayBuffer());if(!uploadBytes(given)||await digest(given)!==entry.upload.id)throw Error('Frame pictures backup checksum mismatch.');row.upload={id:entry.upload.id,size:given.length,name:browserPictureUploadName(entry.upload.name),bytes:given};}
   await transaction('readwrite',store=>store.put(row));imported++;}
  return{imported,duplicates:entries.length-imported,kept:0,total:entries.length};}
 return{commit,loadFiles,mountFiles,convert,list,backupEntry,restoreFiles,close};
}
