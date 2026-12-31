// Local Files (port addition), the store no game owns: a player's own content files, kept in this browser in a
// database of the game's own (IndexedDB; Petz 5: "petz-local-files.v1", petz/browser-local-files-store.js; Oddballz:
// "oddballz.local-files.v1", oddballz/local-files-runtime.js). Nothing is uploaded. This module asks no browser for
// its storage: it works on the indexedDB it is given.
// - "files" holds one small record per file: its folder (the game's table), name, SHA-256 content ID, size and signed
//   32-bit file times, keyed by folder and lower-case name, as Windows compares names. "bytes" holds the file's bytes
//   under the same key, so a window lists a folder without reading any file. They are kept as a Blob, which the browser
//   reads only when asked; bytes stored as an array before are read the same way and turned into a Blob at a start
//   (handles).
// - Every write checks the file again (kinds.check) and the store's bounds (limits, and a folder's own:
//   kinds.folderLimits) inside its own transaction; a failed write changes nothing. Reads verify the bytes against
//   their content ID.
// - A picture (kinds.pictured) is kept only as its JPEG XL package (browser-picture-keep.js), packed before it is
//   written: the record says packed, "bytes" holds the package, and id and size stay the file's, so the bounds, a
//   window, a download and a backup see the file. One stored as its file before this form is packed after a start
//   (plain marked one that did not pack then; it is tried again).
// - A sound (kinds.sounded) is kept as its sound package (PZSF, browser-sound-flac.js; the same keeper) where that is
//   smaller than its WAV, in the same way: packed, id and size the WAV's, rebuilt for the game, a download and a backup.
//   One whose package is not smaller stays as its WAV (plain marks one that was tried, so a start does not try it
//   again), and one stored before this form is packed after a start.
// - A game may have a form of its own for a folder (kinds.container: Petz 5's breed files, browser-container-form.js),
//   kept where it is smaller in the same way.
// kinds, the game's table as the store asks it (every folder is the game's id for it):
//   kept(folder): whether this store holds the folder's files.
//   check(folder, name, bytes): the file as it is written (throws LocalFileError); checkStored(folder, name, bytes): a
//   stored file's bytes, the same verdict; checkHead(folder, name, head, size): a stored file by its first
//   LOCAL_FILE_HEAD_BYTES bytes and its size.
//   pictured(folder), sounded(folder): the kept form, as above.
//   prepare(folders): awaited before a check of these folders (modules a check needs); whole(folder): a file of the
//   folder is read whole for a backup (it is small, or its check needs all of it).
//   container: {folder(folder), kept(bytes), unpack(bytes, size, keeper), pack(bytes, keeper, options),
//   conversion(options)}, or none.
//   folderLimits(folder): {files, totalBytes} a folder may hold (either may be absent), or null; none when absent.
import {browserPictureKeptInfo,createBrowserPictureConversion} from './browser-picture-keep.js';
import {LOCAL_FILE_HEAD_BYTES,LocalFileError} from './browser-local-files-core.js';
const FILES='files',BYTES='bytes';
export const localFileIdValid=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
export const localFileDigest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const hash=localFileIdValid,digest=localFileDigest;
const reject=(code,detail)=>{throw new LocalFileError(code,detail);};
export const localFileBytes=async value=>value instanceof Blob?new Uint8Array(await value.arrayBuffer()):value,localFileBlob=value=>value instanceof Blob?value:new Blob([value]);
const asBytes=localFileBytes,asBlob=localFileBlob;
export const localFileKey=(folder,name)=>folder+'\\'+String(name).toLowerCase();
export const localFileKeyFolder=key=>String(key).slice(0,Math.max(0,String(key).indexOf('\\')));
const folderOf=localFileKeyFolder;
export function localFileTimes(stat){if(!stat||!['mtime','ctime'].every(k=>Number.isInteger(stat[k])&&stat[k]>=-0x80000000&&stat[k]<=0x7fffffff))reject('stored','times');return{mtime:stat.mtime,ctime:stat.ctime};}
const timestamps=localFileTimes;
async function mapConcurrent(items,limit,fn){
 const out=new Array(items.length);let next=0;
 async function worker(){while(next<items.length){const i=next++;out[i]=await fn(items[i],i);}}
 await Promise.all(Array.from({length:Math.min(limit,items.length)},worker));
 return out;
}
// limits: the store's bounds (browser-local-files-core.js localFileLimits). keeper: the codec service that packs and
// unpacks (browser-picture-keep.js).
// create: false opens the database only where the browser already has it and makes none (the upgrade of a missing one
// is aborted): the open is then refused with 'store' and the detail 'absent', and nothing was stored.
export async function openLocalFilesStoreCore({name,indexedDB,limits,keeper,kinds,create=true}){
 if(!indexedDB||typeof name!=='string'||!name)reject('store','unavailable');
 const {kept,pictured,sounded,container=null}=kinds,toolsFor=async folders=>{await kinds.prepare?.(folders);},shaped=(folder,name)=>container?.folder(folder,name)===true;
 function record(row){if(!row||typeof row.name!=='string'||!kept(row.folder)||localFileKey(row.folder,row.name)!==row.key||!hash(row.id)||!Number.isSafeInteger(row.size)||row.size<1)reject('stored','record');return{key:row.key,folder:row.folder,name:row.name,id:row.id,size:row.size,stat:timestamps(row.stat),...(row.packed===true?{packed:true}:{})};}
 const db=await new Promise((resolve,fail)=>{const request=indexedDB.open(name,1);let failed=false,absent=false;
  const stop=e=>{failed=true;fail(e);};request.onblocked=()=>stop(new LocalFileError('store','blocked'));request.onerror=event=>{if(absent)event?.preventDefault?.();stop(absent?new LocalFileError('store','absent'):request.error);};
  request.onupgradeneeded=()=>{if(failed){request.transaction.abort();return;}if(!create){absent=true;request.transaction.abort();return;}request.result.createObjectStore(FILES,{keyPath:'key'});request.result.createObjectStore(BYTES);};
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
 // A packed file's package must name this record's file and unpack to it. pick(found, entry): what to answer in
 // place of the file (found: the check's own answer), so that a caller that wants a fact keeps no bytes.
 async function unpackedBytes(entry,value){
  let bytes=await asBytes(value);
  if(entry.packed){try{if(container?.kept(bytes))bytes=await container.unpack(bytes,entry.size,keeper);else{const info=browserPictureKeptInfo(bytes);if(info.sha256!==entry.id||info.size!==entry.size)throw Object.assign(Error('record'),{reason:'record'});bytes=await keeper.unpack(bytes);}}
   // A package that is not the file's has a reason (the readers' and unpackers' Error.reason). Any other failure is the
   // codec's (its deadline, a closed keeper, a decoder that did not load): the file may be whole, so it is not called damaged.
   catch(error){if(error?.reason)reject('stored','checksum');reject('store','codec');}} //a container's form: the check below admits the rebuilt file
  if(!(bytes instanceof Uint8Array)||bytes.length!==entry.size||await digest(bytes)!==entry.id)reject('stored','checksum');
  return bytes;
 }
 async function verified(row,value,pick=null){const entry=record(row),bytes=await unpackedBytes(entry,value);
  const found=kinds.checkStored(entry.folder,entry.name,bytes,entry.id);
  if(pick)return pick(found,entry);
  return{...entry,bytes,blob:!entry.packed&&value instanceof Blob?value:null};}
 // What a packed file's package says of its file, read from the start of its Blob without the picture or the samples.
 async function packedInfo(blob){const start=new Uint8Array(await blob.slice(0,12).arrayBuffer());if(start.length<12)reject('stored','checksum');const length=new DataView(start.buffer).getUint32(8,true);if(length>1048576)reject('stored','checksum');try{return browserPictureKeptInfo(new Uint8Array(await blob.slice(0,12+length).arrayBuffer()));}catch{reject('stored','checksum');}}
 // One file with its bytes; null when the name is not stored.
 async function read(key){await toolsFor([folderOf(key)]);const pair=await transaction('readonly',(files,bytes,done,observe)=>observe(files.get(key),row=>{if(row===undefined){done(null);return;}observe(bytes.get(key),data=>done([row,data]));}));return pair?verified(pair[0],pair[1]):null;}
 // Every record, no bytes, as a start takes them: one that is not a record of this store is named in damaged and left
 // out, and the others are listed.
 const records=()=>transaction('readonly',(files,_bytes,done,observe)=>observe(files.getAll(),rows=>{const out=[],damaged=[];for(const row of rows){try{out.push(record(row));}catch(error){damaged.push(damage(row,error));}}done({rows:out.sort(order),damaged});}));
 const stored=(folders,keys)=>{
  if(Array.isArray(keys)&&!keys.length)return Promise.resolve([]);
  const keySet=keys===null?null:new Set(keys),folderSet=folders===null?null:new Set(folders);
  return transaction('readonly',(files,bytes,done,observe)=>observe(files.getAll(),all=>{const rows=all.filter(row=>(folderSet===null||folderSet.has(row?.folder))&&(keySet===null||keySet.has(row?.key))),out=[];let left=rows.length;if(!left)done(out);for(const row of rows)observe(bytes.get(row.key),data=>{out.push([row,data]);if(!--left)done(out);});}));
 };
 const damage=(row,error)=>({folder:String(row?.folder??''),name:String(row?.name??''),code:error?.code??'stored'});
 // Every file with its bytes. A record that fails its checks is named in damaged and left out; the rest load.
 async function loadFiles({folders=null,keys=null}={}){
  const pairs=(await stored(folders,keys)).sort(([a],[b])=>order(a,b)),files=[],damaged=[];
  await toolsFor([...new Set(pairs.map(([row])=>row?.folder))]);
  const outcomes=await mapConcurrent(pairs,8,async([row,data])=>{try{return{file:await verified(row,data)};}catch(error){return{damaged:damage(row,error)};}});
  for(const outcome of outcomes){if(outcome.file)files.push(outcome.file);else damaged.push(outcome.damaged);}
  return{files:files.sort(order),damaged};
 }
 // Batched content-ID verified byte reads without re-running kinds.checkStored when the caller's own loader
 // immediately parses and validates the payload once (items, pet sound packs).
 async function readVerifiedBytes(keys){
  const pairs=(await stored(null,keys)).sort(([a],[b])=>order(a,b)),files=[],damaged=[];
  const outcomes=await mapConcurrent(pairs,8,async([row,data])=>{
   try{const entry=record(row),bytes=await unpackedBytes(entry,data);return{file:{...entry,bytes,blob:!entry.packed&&data instanceof Blob?data:null}};}
   catch(error){return{damaged:damage(row,error)};}
  });
  for(const outcome of outcomes){if(outcome.file)files.push(outcome.file);else damaged.push(outcome.damaged);}
  return{files:files.sort(order),damaged};
 }
 // What pick(found, entry) answers of every file of these folders, each read, verified and checked as read() does,
 // one after the other; the first file that fails its checks fails the lot.
 async function inspect(folders,pick){
  const pairs=await stored(folders,null);
  await toolsFor(pairs.map(([row])=>row.folder));
  const answers=[];
  for(const [row,bytes]of pairs)answers.push(await verified(row,bytes,pick));
  return answers;
 }
 // A game start that reads a file only when the game opens it: these files' records, each with its bytes as a Blob
 // nothing has read, checked by their size and their first bytes (kinds.checkHead). Bytes stored as an array become a
 // Blob here and are kept so. A file that fails is named in damaged and left out.
 async function handles(keys){
  const pairs=await stored(null,keys),files=[],damaged=[];
  for(const [row,data]of pairs){try{const entry=record(row);let blob=data;
   if(!(blob instanceof Blob)){if(!(data instanceof Uint8Array))reject('stored','bytes');blob=asBlob(data);await transaction('readwrite',(files,bytes,done,observe)=>observe(files.get(entry.key),now=>{if(now?.id!==entry.id){done(false);return;}observe(bytes.put(blob,entry.key),()=>done(true));}));}
   if(entry.packed){const info=await packedInfo(blob);if(info.sha256!==entry.id||info.size!==entry.size)reject('stored','checksum');const head=new Uint8Array(LOCAL_FILE_HEAD_BYTES);head.set(info.head.subarray(0,LOCAL_FILE_HEAD_BYTES));kinds.checkHead(entry.folder,entry.name,head,entry.size);} //the header is the recipe's; pixels may be any bytes
   else{if(blob.size!==entry.size)reject('stored','checksum');kinds.checkHead(entry.folder,entry.name,new Uint8Array(await blob.slice(0,LOCAL_FILE_HEAD_BYTES).arrayBuffer()),entry.size);}
   files.push({...entry,blob});}catch(error){damaged.push(damage(row,error));}}
  return{files:files.sort(order),damaged};
 }
 // A stored file for Back Up: checked as read() checks it (its content ID, and its kind by its header), with its
 // CRC-32, but read a piece at a time into one buffer, so that no more than that is held. Answers its record, the Blob
 // it is kept as and its CRC-32; null when the name is not stored. A file of a folder that is read whole
 // (kinds.whole) is, as are a packed file and bytes stored as an array.
 async function backupEntry(key){
  await toolsFor([folderOf(key)]);
  const pair=await transaction('readonly',(files,bytes,done,observe)=>observe(files.get(key),row=>{if(row===undefined){done(null);return;}observe(bytes.get(key),data=>done([row,data]));}));if(!pair)return null;
  const {crc32,crc32Update,createSha256,readBlobInPieces}=await import('./browser-file-backup.js'),entry=record(pair[0]),value=pair[1];
  if(!(value instanceof Blob)||kinds.whole?.(entry.folder)===true||entry.packed){const file=await verified(pair[0],value);return{...entry,blob:file.blob??asBlob(file.bytes),crc:crc32(file.bytes)};}
  if(value.size!==entry.size)reject('stored','checksum');
  kinds.checkHead(entry.folder,entry.name,new Uint8Array(await value.slice(0,LOCAL_FILE_HEAD_BYTES).arrayBuffer()),entry.size);
  const sha=createSha256();let crc=0;await readBlobInPieces(value,piece=>{sha.update(piece);crc=crc32Update(crc,piece);});
  if(sha.hex()!==entry.id)reject('stored','checksum');
  return{...entry,blob:value,crc};
 }
 // A deployment may set the bounds below what is stored: nothing is deleted and every stored file stays usable, but
 // nothing is added while the others already pass one (store-count-over, store-over). Adding nothing is never refused;
 // a file larger than the whole total (a total under the 32 MiB of one file) is too large, whatever is stored.
 // A folder with bounds of its own (kinds.folderLimits) is held to them as well, by the files of that folder alone
 // (folder-count, folder-quota).
 const bounded=(rows,adding)=>{if(!adding.length)return;const kept=rows.filter(row=>!adding.some(a=>a.key===row.key)),held=kept.reduce((n,row)=>n+row.size,0),total=String(limits.totalBytes/1048576);if(kept.length+adding.length>limits.files)reject(kept.length>limits.files?'store-count-over':'store-count',String(limits.files));if(adding.some(a=>a.size>limits.totalBytes))reject('too-large',total);if(held+adding.reduce((n,a)=>n+a.size,0)>limits.totalBytes)reject(held>limits.totalBytes?'store-over':'store-quota',total);
  if(kinds.folderLimits)for(const folder of new Set(adding.map(a=>a.folder))){const most=kinds.folderLimits(folder);if(!most)continue;const here=[...kept,...adding].filter(row=>row.folder===folder);if(Number.isInteger(most.files)&&here.length>most.files)reject('folder-count',String(most.files));if(Number.isFinite(most.totalBytes)&&here.reduce((n,row)=>n+row.size,0)>most.totalBytes)reject('folder-quota',String(most.totalBytes/1048576));}};
 // A picture's package as the Blob it is kept as; a picture the packer cannot describe exactly is refused ('store').
 async function packedBlob(bytes){const made=await keeper.pack(bytes);if(made===undefined)reject('store','codec');if(made.reason)reject('store','picture');return new Blob([made.packed]);}
 // A song's package as the Blob it is kept as; null for one that stays as its WAV (plain: it was tried).
 async function soundBlob(bytes){const made=await keeper.pack(bytes);return{blob:made?.packed?new Blob([made.packed]):null,plain:Boolean(made?.reason)};}
 // A container's form as the Blob it is kept as; null for one that stays as its bytes (plain: it was tried).
 async function shapedBlob(bytes){const form=await container.pack(bytes,keeper);return{blob:form?new Blob([form]):null,plain:form===null};}
 // Adds a file, or with replace takes the place of the stored file of that name (whatever its capitals). A picture, a
 // song or a container is packed first.
 async function put({folder,name,bytes,stat,replace=false}){
  await toolsFor([folder]);kinds.check(folder,name,bytes);const times=timestamps(stat),owned=bytes.slice(),id=await digest(owned),key=localFileKey(folder,name),tried=sounded(folder,name)?await soundBlob(owned):shaped(folder,name)?await shapedBlob(owned):null,packed=Boolean(pictured(folder,name))||Boolean(tried?.blob),next={key,folder,name,id,size:owned.length,stat:times,...(packed?{packed:true}:{}),...(tried?.plain?{plain:true}:{})};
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
  if(current.name!==name)kinds.check(current.folder,name,current.bytes);
  return transaction('readwrite',(files,data,done,observe)=>observe(files.get(key),row=>{
   if(row===undefined)reject('missing');const old=record(row),target=localFileKey(old.folder,name);if(old.name===name){done(old);return;}if(old.id!==current.id)reject('missing');
   observe(data.get(key),value=>{
    observe(files.get(target),taken=>{if(taken!==undefined&&target!==key)reject('exists',name);const next={...old,key:target,name};
     if(target!==key){files.delete(key);data.delete(key);}files.put(next);observe(data.put(value,target),()=>done(record(next)));});});
  }));
 }
 // A Recycle Bin copy may have taken time to store. Compare and delete in the same transaction.
 const remove=(key,expectedId)=>transaction('readwrite',(files,data,done,observe)=>observe(files.get(key),row=>{
  if(row===undefined)reject('missing');
  if(expectedId!==undefined&&row.id!==expectedId)reject('file-changed');
  files.delete(key);observe(data.delete(key),()=>done(true));
 }));
 // Whether restoreFiles(entries) would fit; changes nothing.
 const fits=entries=>transaction('readonly',(files,_data,done,observe)=>observe(files.getAll(),rows=>{const have=new Set(rows.map(row=>row.key));bounded(rows,entries.filter(entry=>!have.has(entry.key)));done(true);}));
 // Player-backup restore of checked entries: every name not stored yet is added in one transaction; a stored name is
 // kept, whatever its content. Nothing is added when the additions would not fit the store. An entry carries its
 // bytes as a Blob (a slice of the backup file), which the browser copies into the store without this page reading it;
 // a picture, a song and a container are read and packed first (a song or a container that does not pack smaller is
 // copied).
 async function restoreFiles(entries,{exclusive=false}={}){
  const packed=new Map();
  for(;;){
   const missing=[];
   const result=await transaction('readwrite',(files,data,done,observe)=>observe(files.getAll(),rows=>{
    const have=new Map();
    for(const row of rows)have.set(row.key,record(row));
    // A confirmed installation must still have every new name available
    // in the transaction that publishes the files, including after packing.
    if(exclusive)for(const entry of entries)if(have.has(entry.key))reject('exists',entry.name);
    const adding=entries.filter(entry=>!have.has(entry.key));
    for(const entry of adding)if((pictured(entry.folder,entry.name)||sounded(entry.folder,entry.name)||shaped(entry.folder,entry.name))&&!packed.has(entry.key))missing.push(entry);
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
   for(const entry of missing){const bytes=await asBytes(entry.blob??entry.bytes);packed.set(entry.key,sounded(entry.folder,entry.name)?await soundBlob(bytes):shaped(entry.folder,entry.name)?await shapedBlob(bytes):{blob:await packedBlob(bytes)});}
  }
 }
 // convert() packs every picture a start finds still kept as its file, convert([key, ...]) those
 // (createBrowserPictureConversion): the record and the bytes change in one transaction, only while the record is still
 // that file, and the file goes only once its package has been rebuilt exactly. The same for every song still kept as
 // its WAV that was not tried yet; one whose package is not smaller is marked plain and stays.
 // The same for every container still kept as its bytes that was not tried yet, with its form (container.conversion).
 const converting=waits=>({keeper,stopped:()=>closed,
  plain:(key,value)=>transaction('readwrite',(files,_data,_done,observe)=>observe(files.get(key),now=>{if(waits(now)&&now.id===value.id)files.put({...now,plain:true});})),
  pending:()=>transaction('readonly',(files,_bytes,done,observe)=>observe(files.getAll(),rows=>done(rows.filter(waits).map(row=>row.key)))),
  read:async key=>{const pair=await transaction('readonly',(files,bytes,done,observe)=>observe(files.get(key),row=>{if(!waits(row)){done(null);return;}observe(bytes.get(key),data=>done([row,data]));}));if(!pair)return null;const bytes=await asBytes(pair[1]);return bytes instanceof Uint8Array?{id:pair[0].id,bytes}:null;},
  write:(key,value,form)=>transaction('readwrite',(files,data,done,observe)=>observe(files.get(key),now=>{if(!waits(now)||now.id!==value.id||!form.jxl)return;const {plain:_plain,...rest}=now;files.put({...rest,packed:true});data.put(new Blob([form.jxl]),key);}))});
 const convertPictures=createBrowserPictureConversion(converting(row=>(pictured(row?.folder,row?.name)||sounded(row?.folder,row?.name)&&row.plain!==true)&&row.packed!==true));
 let convertShaped=null;
 if(container){const waiting=converting(row=>shaped(row?.folder,row?.name)&&row.plain!==true&&row.packed!==true);convertShaped=container.conversion({...waiting,pack:bytes=>container.pack(bytes,keeper,{background:true}),write:(key,value,form)=>waiting.write(key,value,{jxl:form})});}
 const convert=async keys=>{await convertPictures(keys);await convertShaped?.(keys);};
 return{list,records,read,loadFiles,readVerifiedBytes,inspect,handles,backupEntry,put,rename,remove,fits,restoreFiles,convert,close,limits};
}
