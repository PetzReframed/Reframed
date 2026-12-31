import {canEncodeStorageName,nativeStorageName as nativeName,browserStorageName} from '../shared/browser-storage-filename.js';
import {nativeUnixTime} from '../shared/browser-system-time.js';
import {NATIVE_RUNTIME_AREA_SIGNATURE} from './native-runtime-area-file-filter.js';
import {browserPictureKeeper,restoreBrowserPictureFiles} from '../shared/browser-picture-keep.js';
import {browserContainerKeptForm,browserContainerKeptCheck,unpackBrowserContainer,packBrowserPlaysceneFile,createBrowserContainerConversion} from './browser-container-form.js';
import {BrowserRefusal} from '../shared/browser-refusal.js';
import {EDITOR_PLAYSCENE_MOUNT_HEAD,compileReframedPlaysceneToEnv,isReframedPlaysceneBytes} from './reframed-playscene-format.js';
// Browser-saved Editor playscenes (C:\Petz\Resource\Area\<name>.env), kept
// apart from the native pet store. Each record holds one file's current bytes,
// SHA-256 content ID and signed 32-bit file times; ordinals keep the order the
// virtual directory lists them in. A commit replaces a record only while it
// still names the content its writer started from, so two tabs cannot silently
// overwrite each other's newer copy; a failed or conflicting commit keeps the
// prior record. The ZIP backup uses the file library's container
// (browser-file-backup.js), loaded only when a backup is made or restored.
// A playscene holds its pictures and sounds inside it. Where that is smaller by the form's margin it is kept as its
// form (browser-container-form.js: {jxl, sum, size} in place of bytes: the form, its SHA-256 and the file's length),
// rebuilt and checked against its content ID for the game, a backup and every other reader. An Editor save is written
// as its bytes at once, so that it never waits for the codec, and exchanged for its form after the keeper's quiet
// time; a restored backup's playscene is packed before it is written. A playscene with too little to gain stays as
// its bytes, marked plain once it was tried; one stored before this form is tried after a start.
export const BROWSER_PLAYSCENE_DATABASE='petz-native.playscenes.v1';
export const BROWSER_PLAYSCENE_DIRECTORY='C:\\Petz\\Resource\\Area';
export const BROWSER_PLAYSCENE_MAX_BYTES=64*1024*1024;
export const BROWSER_PLAYSCENE_BACKUP_FORMAT='petz-playscenes',BROWSER_PLAYSCENE_BACKUP_VERSION=1;
const STORE='files',PREFIX='Resource\\Area\\';
const hash=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
function filename(name){if(typeof name!=='string'||name.length>240||!/^.+\.env$/i.test(name)||/[\x00-\x1f\\/:*?"<>|]/.test(name)||!canEncodeStorageName(name))throw Error('Playscene storage requires a bounded ANSI .env filename.');return name.toLowerCase();}
function timestamps(stat){if(!stat||!['mtime','ctime'].every(k=>Number.isInteger(stat[k])&&stat[k]>=-0x80000000&&stat[k]<=0x7fffffff))throw new BrowserRefusal('store.playscenes.times');return{mtime:stat.mtime,ctime:stat.ctime};}
// UserAreaFindFiles::Accept 4bb290 lists a file as a playscene only when it
// begins with 0x05000000 and the Playscene Editor signature string.
function playscene(bytes){const sig=NATIVE_RUNTIME_AREA_SIGNATURE;if(!(bytes instanceof Uint8Array)||bytes.length<8+sig.length||bytes.length>BROWSER_PLAYSCENE_MAX_BYTES)throw Error('Playscene storage requires a saved Editor playscene of at most 64 MiB.');const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(d.getUint32(0,true)!==0x05000000||d.getInt32(4,true)!==sig.length||[...sig].some((c,i)=>bytes[8+i]!==c.charCodeAt(0)))throw Error('Playscene storage requires a saved Editor playscene.');}
function record(row){if(!row||!Number.isSafeInteger(row.ordinal)||row.ordinal<1||filename(row.name)!==row.key||!hash(row.id))throw Error('Invalid playscene storage record.');return{ordinal:row.ordinal,key:row.key,name:row.name,id:row.id,stat:timestamps(row.stat),path:BROWSER_PLAYSCENE_DIRECTORY+'\\'+nativeName(row.name)};}
const waits=row=>row?.bytes instanceof Uint8Array&&row.plain!==true&&row.reframed===undefined;
async function verified(row,keeper,forMount=false){
 const entry=record(row);
 if(row.reframed instanceof Uint8Array){
  if(!Number.isSafeInteger(row.size)||row.size<EDITOR_PLAYSCENE_MOUNT_HEAD.length||row.size>BROWSER_PLAYSCENE_MAX_BYTES||
     !hash(row.sum)||await digest(row.reframed)!==row.sum){
   throw Error('Stored playscene checksum mismatch.');
  }
  const reframedCopy=new Uint8Array(row.reframed);
  if(forMount){
   return {
    ...entry,
    size:row.size,
    head:EDITOR_PLAYSCENE_MOUNT_HEAD,
    reframed:reframedCopy,
    load:()=>{try{const {bytes}=compileReframedPlaysceneToEnv(reframedCopy);return bytes.length===row.size?bytes:null;}catch{return null;}},
   };
  }
  let compiled;
  try{compiled=compileReframedPlaysceneToEnv(reframedCopy).bytes;}
  catch{throw Error('Stored playscene checksum mismatch.');}
  playscene(compiled);
  if(compiled.length!==row.size||await digest(compiled)!==entry.id)throw Error('Stored playscene checksum mismatch.');
  return {...entry,bytes:compiled,reframed:reframedCopy};
 }
 if(row.jxl!==undefined){
  if(!await browserContainerKeptCheck(row))throw Error('Stored playscene checksum mismatch.');
  let rebuilt;try{rebuilt=await unpackBrowserContainer(row.jxl,row.size,keeper,entry.id);}catch(error){if(!error?.reason)throw error;throw Error('Stored playscene checksum mismatch.');}
  playscene(rebuilt);return{...entry,bytes:rebuilt,...(forMount?{owned:true}:{})};
 }
 const bytes=row.bytes;playscene(bytes);
 if(await digest(bytes)!==entry.id)throw Error('Stored playscene checksum mismatch.');
 if(!forMount)return {...entry,bytes:new Uint8Array(bytes)};
 // IndexedDB deserializes a private copy. Compact older subviews before retaining them for the session.
 const full=bytes.buffer instanceof ArrayBuffer&&bytes.byteLength===bytes.buffer.byteLength;
 return {...entry,bytes:full?bytes:new Uint8Array(bytes),owned:true};
}
const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()===[...keys].sort().join();
// A backup names each file by its game-relative path; only one Resource\Area
// component is accepted, so no entry can leave the playscene folder. A refusal of the backup is the catalog's
// (../shared/browser-refusal.js: restore.check.playscenes.*).
function backupName(path){const name=typeof path==='string'&&path.startsWith(PREFIX)?path.slice(PREFIX.length):null;if(name===null||!/^[^\\/]+\.env$/i.test(name))throw new BrowserRefusal('restore.check.playscenes.paths');return name;}
// Why a playscene of a backup is left out, from the strict reader's refusal (browser-playscene-file.js), in the
// words the page has a sentence for (restore.skipped.reason.<reason>): damaged, picture, sound, size, name.
const SKIPPED=Object.freeze({size:'size',picture:'picture',icon:'picture',sound:'sound','sound-missing':'sound'});
// Checks a backup's playscene entries and their bytes before anything is
// written; also used by the player backup (browser-player-backup.js). Answers
// {entries, skipped}. Two kinds of fault are told apart:
// - the section does not describe the archive (not a list of exact entries, a file that is not in the archive, a
//   size, checksum, time or path that is wrong, two entries of one name): the backup is refused, as for every other
//   section, because an archive that disagrees with its own list is not one Back Up wrote;
// - the archive is whole but one playscene's content is not something the game can use (the strict reader refuses
//   it, it lacks the Editor's header, or its name is not one the store can hold): that playscene is left out with
//   its reason ({name, id, reason} in skipped) and the others are restored.
export async function browserPlaysceneBackupEntries(list,files){
 if(!Array.isArray(list))throw new BrowserRefusal('restore.check.playscenes.entries');
 // A backup is a file the player supplies: each playscene is read whole by the strict reader.
 const {readEditorPlayscene}=list.length?await import('./browser-playscene-file.js'):{};
 const entries=[],skipped=[],keys=new Set();
 for(const entry of list){
  if(!exactKeys(entry,['id','path','size','ctime','mtime'])||!hash(entry.id)||!files.has(entry.id))throw new BrowserRefusal('restore.check.playscenes.entries');
  const name=backupName(entry.path),bytes=files.get(entry.id);let key=null;try{key=filename(name);}catch{}
  if(keys.has(key??name.toLowerCase()))throw new BrowserRefusal('restore.check.playscenes.names');keys.add(key??name.toLowerCase());
  if(bytes.length!==entry.size)throw new BrowserRefusal('restore.check.playscenes.size');if(await digest(bytes)!==entry.id)throw new BrowserRefusal('restore.check.playscenes.checksum');
  const stat=timestamps(entry);let reason=key===null?'name':null;
  if(!reason)try{playscene(bytes);}catch{reason=bytes.length>BROWSER_PLAYSCENE_MAX_BYTES?'size':'damaged';}
  if(!reason)try{readEditorPlayscene(bytes);}catch(error){reason=SKIPPED[error?.reason]??'damaged';}
  if(reason)skipped.push({name,id:entry.id,reason});else entries.push({key,name,id:entry.id,bytes:bytes.slice(),stat});
 }
 return{entries,skipped};
}
// keeper: the codec service that packs and unpacks (browser-picture-keep.js).
async function exportSceneBackup(loadFiles){
  const [{encodeFileBackup},files]=await Promise.all([import('../shared/browser-file-backup.js'),loadFiles()]),contents=new Map();
  for(const file of files)contents.set(file.id,file.bytes);
  const manifest={format:BROWSER_PLAYSCENE_BACKUP_FORMAT,version:BROWSER_PLAYSCENE_BACKUP_VERSION,playscenes:files.map(f=>({id:f.id,path:PREFIX+f.name,size:f.bytes.length,ctime:f.stat.ctime,mtime:f.stat.mtime}))};
  const zip=encodeFileBackup(manifest,[...contents].map(([id,bytes])=>({id,bytes})));
  return new File([zip],'petz-playscenes.zip',{type:'application/zip',lastModified:0});
 }
 // Restore validates the whole archive first, then adds every new filename in
 // one transaction. A stored file with the same name and other content is kept.
 // A playscene the game cannot use is left out and named in the result's skipped.
async function restoreSceneBackup(file,restoreFiles){
  const {decodeFileBackup}=await import('../shared/browser-file-backup.js'),{manifest,files}=await decodeFileBackup(file);
  if(!exactKeys(manifest,['format','version','playscenes'])||manifest.format!==BROWSER_PLAYSCENE_BACKUP_FORMAT||manifest.version!==BROWSER_PLAYSCENE_BACKUP_VERSION||!Array.isArray(manifest.playscenes))throw Error('Unsupported or malformed playscene backup manifest.');
  const {entries,skipped}=await browserPlaysceneBackupEntries(manifest.playscenes,files);
  if(new Set([...entries,...skipped].map(e=>e.id)).size!==files.size)throw Error('Playscene backup has extra file entries.');
  const restored=await restoreFiles(entries);
  return skipped.length?{...restored,skipped:skipped.map(({name,reason})=>({name,reason}))}:restored;
 }

export async function openBrowserNativePlaysceneStorage({name=BROWSER_PLAYSCENE_DATABASE,indexedDB=globalThis.indexedDB,keeper=browserPictureKeeper(),desktop=globalThis.__REFRAMED_DESKTOP_RESOURCES__===true}={}){
 if(desktop){
  const {openDesktopNativeSaveStore}=await import('./desktop-native-save-store.js');
  const disk=await openDesktopNativeSaveStore({name,sceneDirectory:BROWSER_PLAYSCENE_DIRECTORY,validateName:filename,validateBytes:playscene});
  return {...disk,exportBackup:()=>exportSceneBackup(disk.loadFiles),restoreBackup:file=>restoreSceneBackup(file,disk.restoreFiles)};
 }
 if(!indexedDB||typeof name!=='string'||!name)throw Error('Playscene storage requires IndexedDB and a database name.');
 const db=await new Promise((resolve,reject)=>{const request=indexedDB.open(name,1);let failed=false;
  const fail=e=>{failed=true;reject(e);};request.onblocked=()=>fail(Error('Playscene storage is blocked by another tab.'));request.onerror=()=>fail(request.error);
  request.onupgradeneeded=()=>{if(failed){request.transaction.abort();return;}request.result.createObjectStore(STORE,{keyPath:'ordinal',autoIncrement:true}).createIndex('key','key',{unique:true});};
  request.onsuccess=()=>{if(failed)request.result.close();else resolve(request.result);};
 });
 let closed=false;const active=new Set();
 function transaction(mode,work){if(closed)return Promise.reject(Error('Playscene storage is closed.'));return new Promise((resolve,reject)=>{
  let tx;try{tx=db.transaction(STORE,mode);}catch(e){reject(e);return;}active.add(tx);let result,failure;
  const abort=e=>{failure=e;try{tx.abort();}catch(cause){if(cause.name!=='InvalidStateError')throw cause;}};
  const observe=(request,fn)=>{request.onsuccess=()=>{try{fn(request.result);}catch(e){abort(e);}};};
  tx.oncomplete=()=>{active.delete(tx);resolve(result);};tx.onabort=()=>{active.delete(tx);reject(failure??tx.error??Error('Playscene storage transaction aborted.'));};tx.onerror=()=>{};
  try{work(tx.objectStore(STORE),v=>{result=v;},observe);}catch(e){abort(e);}
 });}
 function close(){if(closed)return;closed=true;for(const tx of active){try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}}db.close();}
 db.onversionchange=close;
 // Names only: room collision preflight must not load the players' pictures and sounds.
 function listNames(){return transaction('readonly',(store,done,observe)=>{
  const names=[];observe(store.index('key').openKeyCursor(),function next(cursor){
   if(!cursor){done(names);return;}names.push(cursor.key);cursor.continue();
  });
 });}
 const rows=()=>transaction('readonly',(store,done,observe)=>observe(store.getAll(),done));
 async function loadFiles({budget=null}={}){if(budget){const records=await transaction('readonly',(store,done,observe)=>{const out=[];observe(store.openCursor(),function next(cursor){if(!cursor){done(out);return;}budget.count();budget.reserve(cursor.value.jxl===undefined&&cursor.value.reframed===undefined?cursor.value.bytes?.byteLength:cursor.value.size);out.push(cursor.value);cursor.continue();});});const files=[];for(const row of records)files.push(await verified(row,keeper));return files;}return Promise.all((await rows()).map(row=>verified(row,keeper)));}
 // The stored files as a starting game mounts them, each form rebuilt; those still kept as their bytes and not tried
 // yet are packed afterwards.
 async function mountFiles(){const all=await rows(),legacy=all.filter(waits).map(row=>row.ordinal);if(legacy.length)keeper.later(()=>convert(legacy));return Promise.all(all.map(row=>verified(row,keeper,true)));}
 // A playscene as a row keeps it: its form, or its bytes (plain: it was tried and gains too little).
 async function kept(bytes){const form=await packBrowserPlaysceneFile(bytes,keeper);return form?browserContainerKeptForm(form,bytes.length):{bytes,...(form===null?{plain:true}:{})};}
 // convert() packs every playscene still kept as its bytes that was not tried yet, convert([ordinal, ...]) those
 // (createBrowserContainerConversion): the row changes in one transaction, only while it is still that file.
 const convert=createBrowserContainerConversion({stopped:()=>closed,pack:bytes=>packBrowserPlaysceneFile(bytes,keeper,{background:true}),
  pending:()=>transaction('readonly',(store,done,observe)=>observe(store.getAll(),all=>done(all.filter(waits).map(row=>row.ordinal)))),
  read:async ordinal=>{const row=await transaction('readonly',(store,done,observe)=>observe(store.get(ordinal),done));return waits(row)?{id:row.id,bytes:row.bytes}:null;},
  plain:(ordinal,value)=>transaction('readwrite',(store,_done,observe)=>observe(store.get(ordinal),now=>{if(waits(now)&&now.id===value.id)store.put({...now,plain:true});})),
  write:async(ordinal,value,form)=>{const made=await browserContainerKeptForm(form,value.bytes.length);return transaction('readwrite',(store,_done,observe)=>observe(store.get(ordinal),now=>{if(!waits(now)||now.id!==value.id)return;const {bytes:_bytes,plain:_plain,...rest}=now;store.put({...rest,...made});}));}});
 async function commit({name,bytes,stat,expectedId}){
  if(closed)throw Error('Playscene storage is closed.');
  const key=filename(name),times=timestamps(stat);if(expectedId!==null&&!hash(expectedId))throw Error('Playscene commit requires its expected prior content ID.');
  if(isReframedPlaysceneBytes(bytes)){
   const {bytes:envBytes}=compileReframedPlaysceneToEnv(bytes);
   playscene(envBytes);
   const reframedOwned=bytes.slice(),sum=await digest(reframedOwned),id=await digest(envBytes),size=envBytes.length;
   return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),previous=>{
    const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw Error('Playscene save conflicts with a newer browser copy.');
    const next={key,name,id,reframed:reframedOwned,sum,size,plain:true,stat:times};if(old)next.ordinal=old.ordinal;
    observe(store.put(next),ordinal=>done({...record({...next,ordinal}),reframed:reframedOwned,size}));
   }));
  }
  playscene(bytes);
  const owned=bytes.slice(),id=await digest(owned);
  const entry=await transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),previous=>{
   const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw Error('Playscene save conflicts with a newer browser copy.');
   const next={key,name,id,bytes:owned,stat:times};if(old)next.ordinal=old.ordinal;
   observe(store.put(next),ordinal=>done(record({...next,ordinal})));
  }));
  keeper.later(()=>convert([entry.ordinal])); //the save is stored; its form takes its place after the quiet time
  return entry;
 }
 async function remove({name,expectedId}){
  const key=filename(name);if(!hash(expectedId))throw Error('Playscene removal requires its expected prior content ID.');
  return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),previous=>{
   const old=previous===undefined?null:record(previous);if(!old||old.id!==expectedId)throw Error('Playscene removal conflicts with a newer or missing browser copy.');
   observe(store.delete(old.ordinal),()=>done(old));
  }));
 }
 async function rename({name,to,expectedId,stat}){
  const source=filename(name),key=filename(to),times=timestamps(stat);
  if(!hash(expectedId))throw Error('Playscene rename requires its expected prior content ID.');
  return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(source),previous=>{
   if(!previous||record(previous).id!==expectedId||previous.name!==name)throw Error('Playscene rename conflicts with a newer or missing browser copy.');
   const next={...previous,name:to,key,stat:times};
   const extra=previous.reframed instanceof Uint8Array?{reframed:previous.reframed,size:previous.size}:{};
   if(source===key){observe(store.put(next),()=>done({...record(next),...extra}));return;}
   // The unique filename index rejects a destination created by another tab.
   // Both requests roll back together if either fails.
   delete next.ordinal;
   observe(store.add(next),ordinal=>observe(store.delete(previous.ordinal),()=>done({...record({...next,ordinal}),...extra})));
  }));
 }
 // Adds every checked entry whose name is not stored yet, in one transaction, each packed first (kept).
 function restoreFiles(entries){
  return restoreBrowserPictureFiles(entries,transaction,record,async({key,name,id,stat,bytes})=>({key,name,id,stat,...await kept(bytes)}));
 }
 return{loadFiles,mountFiles,listNames,convert,commit,remove,rename,exportBackup:()=>exportSceneBackup(loadFiles),restoreBackup:file=>restoreSceneBackup(file,restoreFiles),restoreFiles,close};
}
// Startup restore and the Editor's ofstream close. Stored playscenes enter the
// virtual Resource\Area folder before native startup, after the shipped
// modules. A shipped module is never replaced: the Editor's save refuses to
// overwrite a file without a playscene header (10010550, answer 7). Closing a
// binary ofstream on Resource\Area\<name>.env commits its bytes; commits run in
// close order and settled() resolves once they have completed.
export async function createBrowserNativePlayscenePersistence({store,filesystem,now=Date.now,onFailure=null}){
 const heads=new Map();
 for(const file of await (store.mountFiles?store.mountFiles():store.loadFiles())){if(filesystem.fileExists(file.path))continue;if(!filesystem.directoryExists(BROWSER_PLAYSCENE_DIRECTORY)&&!filesystem.createDirectory(BROWSER_PLAYSCENE_DIRECTORY))throw Error('Playscene restore requires its folder.');filesystem.mountFile(file);heads.set(file.key,file);}
 const pattern=/^C:\\Petz\\Resource\\Area\\([^\\]+\.env)$/i;let queue=Promise.resolve(),failure=null;
 function closed({path,bytes}){const match=pattern.exec(path);if(!match)return;
  const name=browserStorageName(match[1]),key=name.toLowerCase(),seconds=nativeUnixTime(now());
  queue=queue.then(async()=>{if(failure)return;const prior=heads.get(key);heads.set(key,await store.commit({name,bytes,stat:{ctime:prior?.stat.ctime??seconds,mtime:seconds},expectedId:prior?.id??null}));})
   .catch(error=>{failure=error;if(typeof onFailure==='function')onFailure(error);});
 }
 // Resolve the head only after earlier ofstream commits have completed. Only
 // files mounted/committed by this persistence owner are eligible, never a
 // shipped module that startup deliberately left in place.
 function owns(name){try{const prior=heads.get(filename(name));return !!prior&&filesystem.fileExists(prior.path);}catch{return false;}}
 // Local Files (port addition, native-playscene-files.js): the stored playscenes this game holds, one of them by name,
 // and put(), which stores a checked playscene and then adds it to the folder, or with replace takes the place of the
 // stored one of that name. As for remove(), nothing of the running game changes before the store holds the change.
 const shown=head=>({name:head.name,id:head.id,path:head.path});
 const list=()=>[...heads.values()].filter(head=>filesystem.fileExists(head.path)).map(shown);
 function find(name){try{const head=heads.get(filename(name));return head&&filesystem.fileExists(head.path)?shown(head):null;}catch{return null;}}
 function readRaw(name){try{const head=heads.get(filename(name));return head&&filesystem.fileExists(head.path)&&head.reframed instanceof Uint8Array?new Uint8Array(head.reframed):null;}catch{return null;}}
 function put(name,bytes,{replace=false}={}){
  let key,content,reframedInput=false;
  try{
   key=filename(name);
   if(isReframedPlaysceneBytes(bytes)){
    reframedInput=true;
    compileReframedPlaysceneToEnv(bytes);
    content=new Uint8Array(bytes);
   }else{
    playscene(bytes);
    content=new Uint8Array(bytes);
   }
  }catch(error){return Promise.reject(error);}
  const operation=queue.then(async()=>{
   if(failure)throw failure;
   const prior=heads.get(key)??null,path=BROWSER_PLAYSCENE_DIRECTORY+'\\'+nativeName(name);
   if(prior?!replace:filesystem.fileExists(path))throw Error('A playscene or a file of the game already has that name.');
   const seconds=nativeUnixTime(now()),head=await store.commit({name,bytes:content,stat:{ctime:prior?.stat.ctime??seconds,mtime:seconds},expectedId:prior?.id??null});
   if(prior&&prior.path!==head.path)filesystem.removeFile(prior.path);
   if(reframedInput&&Number.isSafeInteger(head.size)){
    const reframedCopy=new Uint8Array(content);
    filesystem.mountFile({
     path:head.path,
     size:head.size,
     head:EDITOR_PLAYSCENE_MOUNT_HEAD,
     stat:head.stat,
     load:()=>{try{const {bytes:compiled}=compileReframedPlaysceneToEnv(reframedCopy);return compiled.length===head.size?compiled:null;}catch{return null;}},
    });
   }else{
    const envBytes=reframedInput?compileReframedPlaysceneToEnv(content).bytes:content;
    filesystem.mountFile({path:head.path,bytes:envBytes,stat:head.stat});
   }
   heads.set(key,head);return shown(head);
  });
  queue=operation.catch(()=>{});
  return operation;
 }
 function remove(name,{returnFile=true}={}){
  let key;try{key=filename(name);}catch(error){return Promise.reject(error);}
  const operation=queue.then(async()=>{
   if(failure)throw failure;
   const prior=heads.get(key);if(!prior)throw Error('Only an owned browser-saved playscene can be deleted.');
   if(!filesystem.fileExists(prior.path))throw Error('The saved playscene is no longer mounted.');
   let removed=returnFile?prior:undefined;
   if(returnFile&&prior.owned===true){const {owned,bytes,...entry}=prior;removed={...entry,bytes:new Uint8Array(bytes)};}
   await store.remove({name:prior.name,expectedId:prior.id});
   if(filesystem.removeFile(prior.path)!==1)throw Error('The deleted playscene could not be removed from the running game.');
   heads.delete(key);return removed;
  });
  // Keep the queue usable after a rejected delete; the caller receives the
  // original rejection and no mounted state is removed before durable success.
  queue=operation.catch(()=>{}); // The explicit Delete caller presents recoverable errors.
  return operation;
 }
 function rename(name,to){
  const source=filename(name),key=filename(to);
  const operation=queue.then(async()=>{
   if(failure)throw failure;
   const prior=heads.get(source),bytes=prior&&filesystem.fileBytes(prior.path);
   if(!bytes)throw Error('The saved playscene is no longer mounted.');
   if(source!==key&&(heads.has(key)||filesystem.fileExists(BROWSER_PLAYSCENE_DIRECTORY+'\\'+nativeName(to))))throw Error('A playscene or a file of the game already has that name.');
   const seconds=nativeUnixTime(now()),stat={ctime:source===key?prior.stat.ctime:seconds,mtime:seconds};
   const head=await store.rename({name:prior.name,to,expectedId:prior.id,stat});
   filesystem.removeFile(prior.path);
   filesystem.mountFile({path:head.path,bytes,stat:head.stat});
   if(source!==key)heads.delete(source);
   heads.set(key,head);return shown(head);
  });
  queue=operation.catch(()=>{});
  return operation;
 }
 async function settled(){await queue;if(failure)throw failure;}
 return{closed,owns,remove,settled,list,find,readRaw,put,rename};
}
