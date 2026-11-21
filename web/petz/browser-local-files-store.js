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
import {browserPictureKeeper,browserPictureKeptInfo,createBrowserPictureConversion} from '../shared/browser-picture-keep.js';
import {browserContainerKept,unpackBrowserContainer,packBrowserBreedFile,createBrowserContainerConversion} from './browser-container-form.js';
// The folders whose files are pictures, kept as packages.
const pictured=folder=>['skin','palette'].includes(localFileFolder(folder)?.accepts);
// The folder whose files are sounds, kept as packages where those are smaller.
const sounded=folder=>localFileFolder(folder)?.accepts==='music';
import {LOCAL_FILE_FOLDERS,LOCAL_FILE_LIMITS,LOCAL_FILE_HEAD_BYTES,localFileLimits,LocalFileError,checkLocalFile,checkLocalFileHead,checkStoredLocalFile,identifyLocalFile,localFileFolder,localFilesOff,localFileOffKey,loadLocalBreedTools,localFolderNeedsBreedTools} from './browser-local-files-types.js';
export const BROWSER_LOCAL_FILES_DATABASE='petz-local-files.v1',BROWSER_LOCAL_FILES_ACTIVE_KEY='petz-local-files.active';
const FILES='files',BYTES='bytes';
const hash=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const reject=(code,detail)=>{throw new LocalFileError(code,detail);};
const asBytes=async value=>value instanceof Blob?new Uint8Array(await value.arrayBuffer()):value,asBlob=value=>value instanceof Blob?value:new Blob([value]);
// Restore can revisit the same archive after confirmation. Cache only the
// checked native identity of its immutable Blob. Directory presence stays live.
const checkedBackupBreeds=new WeakMap();
export const localFileKey=(folder,name)=>folder+'\\'+String(name).toLowerCase();
// A breed or palette file is checked by the breed loader's own modules, fetched before the first such check.
const toolsFor=async folders=>{if(folders.some(localFolderNeedsBreedTools))await loadLocalBreedTools();},folderOf=key=>String(key).slice(0,Math.max(0,String(key).indexOf('\\')));
function timestamps(stat){if(!stat||!['mtime','ctime'].every(k=>Number.isInteger(stat[k])&&stat[k]>=-0x80000000&&stat[k]<=0x7fffffff))reject('stored','times');return{mtime:stat.mtime,ctime:stat.ctime};}
const kept=folder=>{const place=localFileFolder(folder);return Boolean(place?.accepts)&&!place.external;}; //a folder whose files this store holds
function record(row){if(!row||typeof row.name!=='string'||!kept(row.folder)||localFileKey(row.folder,row.name)!==row.key||!hash(row.id)||!Number.isSafeInteger(row.size)||row.size<1)reject('stored','record');return{key:row.key,folder:row.folder,name:row.name,id:row.id,size:row.size,stat:timestamps(row.stat),...(row.packed===true?{packed:true}:{})};}
// Keeps the start-up key in step with the store (the window after each change and each time it opens, Restore).
// The content switched off in the window (localFilesOff in browser-local-files-types.js), one settings key. Its name
// has the prefix of the port's settings, so Back Up carries it and Restore brings it back with the game settings.
export const BROWSER_LOCAL_FILES_OFF_KEY='petz-port.local-files-off';
export function readBrowserLocalFilesOff(storage){try{const value=JSON.parse(storage?.getItem(BROWSER_LOCAL_FILES_OFF_KEY)??'null');return localFilesOff(value?.version===1?value.off:null);}catch{return new Set();}}
export function writeBrowserLocalFilesOff(storage,off){const list=[...localFilesOff([...off])].sort();if(list.length)storage.setItem(BROWSER_LOCAL_FILES_OFF_KEY,JSON.stringify({version:1,off:list}));else storage.removeItem(BROWSER_LOCAL_FILES_OFF_KEY);return new Set(list);}
// Players' breed and palette files (the prepared folders): one more key tells a starting game that the breed loader
// has files to take (native-custom-breeds.js is not fetched without it). rows: the store's list().
export const BROWSER_LOCAL_BREEDS_ACTIVE_KEY='petz-custom-breeds.active';
export function setBrowserLocalBreedsActive(storage,rows){const count=rows.filter(row=>localFolderNeedsBreedTools(row.folder)).length;try{if(count>0)storage?.setItem(BROWSER_LOCAL_BREEDS_ACTIVE_KEY,String(count));else storage?.removeItem(BROWSER_LOCAL_BREEDS_ACTIVE_KEY);}catch{}}
export function setBrowserLocalFilesActive(storage,count){try{if(count>0)storage?.setItem(BROWSER_LOCAL_FILES_ACTIVE_KEY,String(count));else storage?.removeItem(BROWSER_LOCAL_FILES_ACTIVE_KEY);}catch{}}
export const browserLocalFileBackupPath=(folder,name)=>localFileFolder(folder).backup+'\\'+name;
// Checks a backup's local files before anything is written (browser-player-backup.js), one file at a time:
// read(member) answers the bytes of that backup member ('Local Files/<folder>/<name>') and the Blob to store them as
// (a slice of the backup where it can be), or null. limits: the store's (the deployment's); a backup with more files,
// or whose files take more, is refused whole, saying both, before any file is read. Each entry keeps its Blob, not its
// bytes, and its member and checked content ID; a breed or palette file the game cannot use is in skipped, by name.
export const browserLocalFileBackupMember=(folder,name)=>{const path=browserLocalFileBackupPath(folder,name).split('\\');return'Local Files/'+path.at(-2)+'/'+path.at(-1);};
export async function browserLocalFileBackupEntries(list,read,limits=LOCAL_FILE_LIMITS){
 if(!Array.isArray(list))throw Error('Local files backup has missing or malformed entries.');
 if(list.length>limits.files)throw Error(`It has ${list.length} local files, and this game keeps at most ${limits.files} of them.`);
 const listed=list.reduce((n,e)=>n+(Number.isSafeInteger(e?.size)&&e.size>0?e.size:0),0);
 if(listed>limits.totalBytes)throw Error(`Its local files take ${(listed/1048576).toFixed(1)} MB together, and this game keeps at most ${limits.totalBytes/1048576} MB of them.`);
 const entries=[],keys=new Set(),skipped=[];let total=0;
 if(list.some(entry=>typeof entry?.path==='string'&&LOCAL_FILE_FOLDERS.some(f=>f.prepared&&entry.path.startsWith(f.backup+'\\'))))await loadLocalBreedTools();
 for(const entry of list){
  if(entry===null||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).sort().join()!=='ctime,id,mtime,path,size'||!hash(entry.id)||typeof entry.path!=='string')throw Error('Local files backup has missing or malformed entries.');
  const folder=LOCAL_FILE_FOLDERS.find(f=>kept(f.id)&&entry.path.startsWith(f.backup+'\\')&&!entry.path.slice(f.backup.length+1).includes('\\'));if(!folder)throw Error('Local files backup paths must be Skinz\\<name> or Resource\\Songz\\<name>.');
  const name=entry.path.slice(folder.backup.length+1),key=localFileKey(folder.id,name),member=browserLocalFileBackupMember(folder.id,name);if(keys.has(key))throw Error('Local files backup has duplicate filenames.');keys.add(key);
  const found=await read(member);if(!found)throw Error('Player backup files do not match its backup.json list.');
  // A member read only as a Blob ({blob, crc}: a stored one) is checked a piece at a time: its size, CRC-32, content ID
  // and header; a breed or palette file, or a member given as bytes, whole.
  let bytes=found.bytes??null;if(!bytes&&folder.prepared)bytes=new Uint8Array(await found.blob.arrayBuffer());
  const size=bytes?bytes.length:found.blob.size;if(size!==entry.size)throw Error('Local files backup size mismatch.');
  if(bytes){if(await digest(bytes)!==entry.id)throw Error('Local files backup checksum mismatch.');}
  else{const {crc32Update,createSha256,readBlobInPieces}=await import('../shared/browser-file-backup.js'),sha=createSha256();let crc=0;await readBlobInPieces(found.blob,piece=>{sha.update(piece);crc=crc32Update(crc,piece);});if(crc!==found.crc)throw Error('Invalid file library backup: ZIP CRC mismatch.');if(sha.hex()!==entry.id)throw Error('Local files backup checksum mismatch.');}
  let checked;
  try{if(bytes)checked=checkStoredLocalFile(folder.id,name,bytes);else try{checkLocalFileHead(folder.id,name,new Uint8Array(await found.blob.slice(0,LOCAL_FILE_HEAD_BYTES).arrayBuffer()),size);}catch{checkLocalFile(folder.id,name,new Uint8Array(await found.blob.arrayBuffer()));}}
  catch(error){if(folder.prepared){skipped.push({folder:folder.id,name,id:entry.id,member});continue;} /*a breed or palette file the game cannot use is left out by name; the rest is restored*/throw Error('Local files backup holds a file the game cannot use: '+name+' ('+(error?.code??'unreadable')+').');}
  if((total+=size)>limits.totalBytes)throw Error(`Its local files take ${(listed/1048576).toFixed(1)} MB together, and this game keeps at most ${limits.totalBytes/1048576} MB of them.`);
  let stat;try{stat=timestamps(entry);}catch{throw Error('Local files backup has malformed file times.');}
  const blob=found.blob??new Blob([bytes]);
  if((folder.id==='catz'||folder.id==='dogz')&&(!found.blob||!found.bytes)){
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
 if(!indexedDB||typeof name!=='string'||!name)reject('store','unavailable');
 const db=await new Promise((resolve,fail)=>{const request=indexedDB.open(name,1);let failed=false;
  const stop=e=>{failed=true;fail(e);};request.onblocked=()=>stop(new LocalFileError('store','blocked'));request.onerror=()=>stop(request.error);
  request.onupgradeneeded=()=>{if(failed){request.transaction.abort();return;}request.result.createObjectStore(FILES,{keyPath:'key'});request.result.createObjectStore(BYTES);};
  request.onsuccess=()=>{if(failed)request.result.close();else resolve(request.result);};
 });
 let closed=false;const active=new Set();
 // work(files, bytes, done, observe) queues requests; a throw inside it or inside an observed result aborts the lot.
 function transaction(mode,work){if(closed)return Promise.reject(new LocalFileError('store','closed'));return new Promise((resolve,fail)=>{
  let tx;try{tx=db.transaction([FILES,BYTES],mode);}catch(e){fail(e);return;}active.add(tx);let result,failure;
  const abort=e=>{failure=e;try{tx.abort();}catch(cause){if(cause.name!=='InvalidStateError')throw cause;}};
  const observe=(request,fn)=>{request.onsuccess=()=>{try{fn(request.result);}catch(e){abort(e);}};};
  tx.oncomplete=()=>{active.delete(tx);resolve(result);};tx.onabort=()=>{active.delete(tx);const cause=failure??tx.error;fail(cause?.name==='QuotaExceededError'?new LocalFileError('browser-quota'):cause??new LocalFileError('store','aborted'));};tx.onerror=()=>{};
  try{work(tx.objectStore(FILES),tx.objectStore(BYTES),v=>{result=v;},observe);}catch(e){abort(e);}
 });}
 function close(){if(closed)return;closed=true;for(const tx of active){try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}}db.close();}
 db.onversionchange=close;
 const order=(a,b)=>a.key<b.key?-1:a.key>b.key?1:0;
 // Every record, no bytes.
 const list=()=>transaction('readonly',(files,_bytes,done,observe)=>observe(files.getAll(),rows=>done(rows.map(record).sort(order))));
 // A stored value (a Blob, or bytes stored before) as checked bytes, with the Blob a backup can take as it is.
 // A packed skin's package must name this record's file and unpack to it.
 async function verified(row,value,breedIdentityOnly=false){const entry=record(row);let bytes=await asBytes(value);
  if(entry.packed){try{if(browserContainerKept(bytes))bytes=await unpackBrowserContainer(bytes,entry.size,keeper);else{const info=browserPictureKeptInfo(bytes);if(info.sha256!==entry.id||info.size!==entry.size)throw Object.assign(Error('record'),{reason:'record'});bytes=await keeper.unpack(bytes);}}
   // A package that is not the file's has a reason (the readers' and unpackers' Error.reason). Any other failure is the
   // codec's (its deadline, a closed keeper, a decoder that did not load): the file may be whole, so it is not called damaged.
   catch(error){if(error?.reason)reject('stored','checksum');reject('store','codec');}} //a breed file's form: the check below admits the rebuilt file
  if(!(bytes instanceof Uint8Array)||bytes.length!==entry.size||await digest(bytes)!==entry.id)reject('stored','checksum');
  const found=checkStoredLocalFile(entry.folder,entry.name,bytes);
  if(breedIdentityOnly){const {fileName,id,listedName}=found.info;return{fileName,id,listedName};}
  return{...entry,bytes,blob:!entry.packed&&value instanceof Blob?value:null};}
 // What a packed skin's package says of its BMP, read from the start of its Blob without the picture.
 async function packedInfo(blob){const start=new Uint8Array(await blob.slice(0,12).arrayBuffer());if(start.length<12)reject('stored','checksum');const length=new DataView(start.buffer).getUint32(8,true);if(length>1048576)reject('stored','checksum');try{return browserPictureKeptInfo(new Uint8Array(await blob.slice(0,12+length).arrayBuffer()));}catch{reject('stored','checksum');}}
 // One file with its bytes; null when the name is not stored.
 async function read(key){await toolsFor([folderOf(key)]);const pair=await transaction('readonly',(files,bytes,done,observe)=>observe(files.get(key),row=>{if(row===undefined){done(null);return;}observe(bytes.get(key),data=>done([row,data]));}));return pair?verified(pair[0],pair[1]):null;}
 // Every record, no bytes, as a start takes them: one that is not a record of this store is named in damaged and left
 // out, and the others are listed.
 const records=()=>transaction('readonly',(files,_bytes,done,observe)=>observe(files.getAll(),rows=>{const out=[],damaged=[];for(const row of rows){try{out.push(record(row));}catch(error){damaged.push(damage(row,error));}}done({rows:out.sort(order),damaged});}));
 const stored=(folders,keys)=>transaction('readonly',(files,bytes,done,observe)=>observe(files.getAll(),all=>{const rows=all.filter(row=>(folders===null||folders.includes(row?.folder))&&(keys===null||keys.includes(row?.key))),out=[];let left=rows.length;if(!left)done(out);for(const row of rows)observe(bytes.get(row.key),data=>{out.push([row,data]);if(!--left)done(out);});}));
 const damage=(row,error)=>({folder:String(row?.folder??''),name:String(row?.name??''),code:error?.code??'stored'});
 // Every file with its bytes, read one after the other. A record that fails its checks is named in damaged and left
 // out; the rest load.
 async function loadFiles({folders=null}={}){
  const pairs=await stored(folders,null),files=[],damaged=[];await toolsFor(pairs.map(([row])=>row?.folder));
  for(const [row,data]of pairs){try{files.push(await verified(row,data));}catch(error){damaged.push(damage(row,error));}}
  return{files:files.sort(order),damaged};
 }
 async function breedInventory(){
  const pairs=await stored(['catz','dogz'],null);
  await toolsFor(pairs.map(([row])=>row.folder));
  const identities=[];
  for(const [row,bytes]of pairs)identities.push(await verified(row,bytes,true));
  return identities;
 }
 // A game start that reads a file only when the game opens it (browser-local-files-runtime.js): these files' records,
 // each with its bytes as a Blob nothing has read, checked by their size and their first bytes (checkLocalFileHead:
 // for a skin or a song that decides what checking the whole file decides). Bytes stored as an array become a Blob
 // here and are kept so. A file that fails is named in damaged and left out.
 async function handles(keys){
  const pairs=await stored(null,keys),files=[],damaged=[];
  for(const [row,data]of pairs){try{const entry=record(row);let blob=data;
   if(!(blob instanceof Blob)){if(!(data instanceof Uint8Array))reject('stored','bytes');blob=asBlob(data);await transaction('readwrite',(files,bytes,done,observe)=>observe(files.get(entry.key),now=>{if(now?.id!==entry.id){done(false);return;}observe(bytes.put(blob,entry.key),()=>done(true));}));}
   if(entry.packed){const info=await packedInfo(blob);if(info.sha256!==entry.id||info.size!==entry.size)reject('stored','checksum');const head=new Uint8Array(LOCAL_FILE_HEAD_BYTES);head.set(info.head.subarray(0,LOCAL_FILE_HEAD_BYTES));checkLocalFileHead(entry.folder,entry.name,head,entry.size);} //the header is the recipe's; pixels may be any bytes
   else{if(blob.size!==entry.size)reject('stored','checksum');checkLocalFileHead(entry.folder,entry.name,new Uint8Array(await blob.slice(0,LOCAL_FILE_HEAD_BYTES).arrayBuffer()),entry.size);}
   files.push({...entry,blob});}catch(error){damaged.push(damage(row,error));}}
  return{files:files.sort(order),damaged};
 }
 // A stored file for Back Up: checked as read() checks it (its content ID, and its kind by its header), with its
 // CRC-32, but read a piece at a time into one buffer, so that no more than that is held. Answers its record, the Blob
 // it is kept as and its CRC-32; null when the name is not stored. A breed or palette file (small, and checked by the
 // breed loader's modules) is read whole, as are bytes stored as an array.
 async function backupEntry(key){
  await toolsFor([folderOf(key)]);
  const pair=await transaction('readonly',(files,bytes,done,observe)=>observe(files.get(key),row=>{if(row===undefined){done(null);return;}observe(bytes.get(key),data=>done([row,data]));}));if(!pair)return null;
  const {crc32,crc32Update,createSha256,readBlobInPieces}=await import('../shared/browser-file-backup.js'),entry=record(pair[0]),value=pair[1];
  if(!(value instanceof Blob)||localFolderNeedsBreedTools(entry.folder)||entry.packed){const file=await verified(pair[0],value);return{...entry,blob:file.blob??asBlob(file.bytes),crc:crc32(file.bytes)};}
  if(value.size!==entry.size)reject('stored','checksum');
  checkLocalFileHead(entry.folder,entry.name,new Uint8Array(await value.slice(0,LOCAL_FILE_HEAD_BYTES).arrayBuffer()),entry.size);
  const sha=createSha256();let crc=0;await readBlobInPieces(value,piece=>{sha.update(piece);crc=crc32Update(crc,piece);});
  if(sha.hex()!==entry.id)reject('stored','checksum');
  return{...entry,blob:value,crc};
 }
 // A deployment may set the bounds below what is stored: nothing is deleted and every stored file stays usable, but
 // nothing is added while the others already pass one (store-count-over, store-over). Adding nothing is never refused;
 // a file larger than the whole total (a total under the 32 MiB of one file) is too large, whatever is stored.
 const bounded=(rows,adding)=>{if(!adding.length)return;const kept=rows.filter(row=>!adding.some(a=>a.key===row.key)),held=kept.reduce((n,row)=>n+row.size,0),total=String(limits.totalBytes/1048576);if(kept.length+adding.length>limits.files)reject(kept.length>limits.files?'store-count-over':'store-count',String(limits.files));if(adding.some(a=>a.size>limits.totalBytes))reject('too-large',total);if(held+adding.reduce((n,a)=>n+a.size,0)>limits.totalBytes)reject(held>limits.totalBytes?'store-over':'store-quota',total);};
 // A picture's package as the Blob it is kept as; a picture the packer cannot describe exactly is refused ('store').
 async function packedBlob(bytes){const made=await keeper.pack(bytes);if(made===undefined)reject('store','codec');if(made.reason)reject('store','picture');return new Blob([made.packed]);}
 // A song's package as the Blob it is kept as; null for one that stays as its WAV (plain: it was tried).
 async function soundBlob(bytes){const made=await keeper.pack(bytes);return{blob:made?.packed?new Blob([made.packed]):null,plain:Boolean(made?.reason)};}
 // A breed file's form as the Blob it is kept as; null for one that stays as its bytes (plain: it was tried).
 async function breedBlob(bytes){const form=await packBrowserBreedFile(bytes,keeper);return{blob:form?new Blob([form]):null,plain:form===null};}
 // Adds a file, or with replace takes the place of the stored file of that name (whatever its capitals). A picture, a
 // song or a breed file is packed first.
 async function put({folder,name,bytes,stat,replace=false}){
  await toolsFor([folder]);checkLocalFile(folder,name,bytes);const times=timestamps(stat),owned=bytes.slice(),id=await digest(owned),key=localFileKey(folder,name),tried=sounded(folder)?await soundBlob(owned):breedFolder(folder)?await breedBlob(owned):null,packed=pictured(folder)||Boolean(tried?.blob),next={key,folder,name,id,size:owned.length,stat:times,...(packed?{packed:true}:{}),...(tried?.plain?{plain:true}:{})};
  const value=tried?tried.blob??asBlob(owned):packed?await packedBlob(owned):asBlob(owned);
  return transaction('readwrite',(files,data,done,observe)=>observe(files.getAll(),rows=>{
   if(!replace&&rows.some(row=>row.key===key))reject('exists',name);bounded(rows,[next]);
   files.put(next);observe(data.put(value,key),()=>done(record(next)));
  }));
 }
 // The same bytes under another name of the same folder: the file is read and checked under its new name first, and
 // moved only if it is still the file that was read.
 async function rename({key,name}){
  const current=await read(key);if(!current)reject('missing');
  if(current.name!==name)checkLocalFile(current.folder,name,current.bytes);
  return transaction('readwrite',(files,data,done,observe)=>observe(files.get(key),row=>{
   if(row===undefined)reject('missing');const old=record(row),target=localFileKey(old.folder,name);if(old.name===name){done(old);return;}if(old.id!==current.id)reject('missing');
   observe(data.get(key),value=>{
    observe(files.get(target),taken=>{if(taken!==undefined&&target!==key)reject('exists',name);const next={...old,key:target,name};
     if(target!==key){files.delete(key);data.delete(key);}files.put(next);observe(data.put(value,target),()=>done(record(next)));});});
  }));
 }
 const remove=key=>transaction('readwrite',(files,data,done,observe)=>observe(files.get(key),row=>{if(row===undefined)reject('missing');files.delete(key);observe(data.delete(key),()=>done(true));}));
 // Whether restoreFiles(entries) would fit; changes nothing.
 const fits=entries=>transaction('readonly',(files,_data,done,observe)=>observe(files.getAll(),rows=>{const have=new Set(rows.map(row=>row.key));bounded(rows,entries.filter(entry=>!have.has(entry.key)));done(true);}));
 // Player-backup restore of checked entries: every name not stored yet is added in one transaction; a stored name is
 // kept, whatever its content. Nothing is added when the additions would not fit the store. An entry carries its
 // bytes as a Blob (a slice of the backup file), which the browser copies into the store without this page reading it;
 // a picture (a skin, a palette), a song and a breed file are read and packed first (a song or a breed file that does
 // not pack smaller is copied).
 async function restoreFiles(entries){
  const packed=new Map();
  for(;;){
   const missing=[];
   const result=await transaction('readwrite',(files,data,done,observe)=>observe(files.getAll(),rows=>{
    const have=new Map();
    for(const row of rows)have.set(row.key,record(row));
    const adding=entries.filter(entry=>!have.has(entry.key));
    for(const entry of adding)if((pictured(entry.folder)||sounded(entry.folder)||breedFolder(entry.folder))&&!packed.has(entry.key))missing.push(entry);
    // A codec operation yields to other tabs. Publish nothing until every
    // picture missing in this transaction has its package ready.
    if(missing.length)return;
    bounded(rows,adding);
    let duplicates=0,kept=0;
    for(const entry of entries){
     const old=have.get(entry.key);
     if(old){if(old.id===entry.id)duplicates++;else kept++;continue;}
     const value=packed.get(entry.key)?.blob;
     files.put({key:entry.key,folder:entry.folder,name:entry.name,id:entry.id,size:entry.size,stat:entry.stat,...(value?{packed:true}:{}),...(packed.get(entry.key)?.plain?{plain:true}:{})});
     data.put(value??asBlob(entry.blob??entry.bytes),entry.key);
    }
    done({imported:adding.length,duplicates,kept,total:entries.length});
   }));
   if(!missing.length)return result;
   for(const entry of missing){const bytes=await asBytes(entry.blob??entry.bytes);packed.set(entry.key,sounded(entry.folder)?await soundBlob(bytes):breedFolder(entry.folder)?await breedBlob(bytes):{blob:await packedBlob(bytes)});}
  }
 }
 // convert() packs every skin and palette a start finds still kept as its BMP, convert([key, ...]) those
 // (createBrowserPictureConversion): the record and the bytes change in one transaction, only while the record is still
 // that file, and the BMP goes only once its package has been rebuilt exactly. The same for every song still kept as
 // its WAV that was not tried yet; one whose package is not smaller is marked plain and stays.
 // The same for every breed file still kept as its bytes that was not tried yet, with its form
 // (createBrowserContainerConversion).
 const breedFolder=folder=>folder==='catz'||folder==='dogz';
 const converting=waits=>({keeper,stopped:()=>closed,
  plain:(key,value)=>transaction('readwrite',(files,_data,_done,observe)=>observe(files.get(key),now=>{if(waits(now)&&now.id===value.id)files.put({...now,plain:true});})),
  pending:()=>transaction('readonly',(files,_bytes,done,observe)=>observe(files.getAll(),rows=>done(rows.filter(waits).map(row=>row.key)))),
  read:async key=>{const pair=await transaction('readonly',(files,bytes,done,observe)=>observe(files.get(key),row=>{if(!waits(row)){done(null);return;}observe(bytes.get(key),data=>done([row,data]));}));if(!pair)return null;const bytes=await asBytes(pair[1]);return bytes instanceof Uint8Array?{id:pair[0].id,bytes}:null;},
  write:(key,value,form)=>transaction('readwrite',(files,data,done,observe)=>observe(files.get(key),now=>{if(!waits(now)||now.id!==value.id||!form.jxl)return;const {plain:_plain,...rest}=now;files.put({...rest,packed:true});data.put(new Blob([form.jxl]),key);}))});
 const convertPictures=createBrowserPictureConversion(converting(row=>(pictured(row?.folder)||sounded(row?.folder)&&row.plain!==true)&&row.packed!==true));
 const breeds=converting(row=>breedFolder(row?.folder)&&row.plain!==true&&row.packed!==true),convertBreeds=createBrowserContainerConversion({...breeds,pack:bytes=>packBrowserBreedFile(bytes,keeper,{background:true}),write:(key,value,form)=>breeds.write(key,value,{jxl:form})});
 const convert=async keys=>{await convertPictures(keys);await convertBreeds(keys);};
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
 const guardedRestore=entries=>{
  if(!protectBreedOwners||!entries.some(entry=>breedFolder(entry.folder)))return restoreFiles(entries);
  const snapshot=entries.map(entry=>breedFolder(entry.folder)?{...entry,blob:asBlob(entry.blob??entry.bytes)}:entry);
  return protectOwnership(async check=>{
   for(const info of await incomingBreedInventory(snapshot))check(info);
   return restoreFiles(snapshot);
  });
 };
 // A case-only rename preserves the embedded native identity. Serialize it and
 // removals with Restore so its skipped existing rows stay present until commit.
 async function withBreedKey(key,work){
  if(!protectBreedOwners||!breedFolder(folderOf(key)))return work();
  const {withModBreedOwnership}=await import('./browser-mod-store.js');
  return withModBreedOwnership(locks,work);
 }
 return{list,records,read,loadFiles,breedInventory,handles,backupEntry,put:guardedPut,
  ...(protectBreedOwners?{incomingBreedInventory,preflightBreedRestore}:{}),
  rename:entry=>withBreedKey(entry.key,()=>rename(entry)),remove:key=>withBreedKey(key,()=>remove(key)),
  fits,restoreFiles:guardedRestore,convert,close,limits};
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
  if(damaged.some(row=>row.folder==='catz'||row.folder==='dogz'))onDamagedBreeds?.();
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
