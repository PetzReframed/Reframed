import {canEncodeStorageName,nativeStorageName as nativeName,browserStorageName} from '../shared/browser-storage-filename.js';
import {openBrowserFileLibrary} from './browser-file-library.js';
import {inspectPetAppearance} from './pet-save.js';
import {LEGACY_PET_STORAGE_FILENAME_MAX,NATIVE_ADOPTED_PET_FILENAME_MAX} from './native-pet-save-path.js';
import {BrowserRefusal} from '../shared/browser-refusal.js';
import {notifyPetzCaseBridgeChanged} from '../shared/browser-petz-case-bridge.js';
// Immutable, SHA-verified native PET bytes live in the existing file library.
// Native-owned blob storage is separate from the prototype library, whose
// explicit Delete action must not invalidate active native filename heads.
// A separate IndexedDB transaction publishes the current filename only after
// that blob is committed. Failed/conflicting writes never replace its prior head.
const STORE='heads',ROOT='C:\\Petz\\',DIRECTORIES=['Adopted Petz','RunAway Petz','Invalid Petz II Petz','Petz Missing Breedz','Returned Petz']; //Returned Petz: the Petz Profile's Return (40def0)
const hash=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
function filename(name){if(typeof name!=='string'||name.length>LEGACY_PET_STORAGE_FILENAME_MAX||!/^.+\.pet$/i.test(name)||/[\x00-\x1f\\/:*?"<>|]/.test(name)||name.endsWith(' ')||!canEncodeStorageName(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])\./i.test(name))throw Error('Native pet storage requires a bounded ANSI .pet filename.');return name.toLowerCase();}
function checkNewAdoptedFilename(name){
 if(name.length>NATIVE_ADOPTED_PET_FILENAME_MAX)throw Error('Native pet storage requires an adopted filename that fits the native save path.');
}
function timestamps(stat){if(!stat||!['mtime','ctime'].every(k=>Number.isInteger(stat[k])&&stat[k]>=-0x80000000&&stat[k]<=0x7fffffff))throw new BrowserRefusal('store.pets.times');return{mtime:stat.mtime,ctime:stat.ctime};}
const moveError=(message,win32Error)=>Object.assign(Error(message),{win32Error});
const headKey=(directory,name)=>directory==='Adopted Petz'?filename(name):directory.toLowerCase()+'/'+filename(name);
function location(path){if(typeof path!=='string'||!path.toLowerCase().startsWith(ROOT.toLowerCase()))throw Error('Native pet move requires its bounded storage path.');const parts=path.slice(ROOT.length).split('\\'),directory=DIRECTORIES.find(d=>d.toLowerCase()===parts[0]?.toLowerCase());if(parts.length!==2||!directory||[...parts[1]].some(c=>c.charCodeAt(0)>255))throw Error('Native pet move requires its bounded storage path.');const name=browserStorageName(parts[1]);return{directory,name,key:headKey(directory,name)};}
function record(row){const directory=row?.directory??'Adopted Petz';if(!row||!DIRECTORIES.includes(directory)||!Number.isSafeInteger(row.ordinal)||row.ordinal<1||headKey(directory,row.name)!==row.key||!hash(row.id))throw Error('Invalid native pet storage head.');return{ordinal:row.ordinal,key:row.key,directory,name:row.name,id:row.id,stat:timestamps(row.stat),path:ROOT+directory+'\\'+nativeName(row.name)};}
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
// Recycled pets use the same filename rules and checked payload as a backup.
// A returned filename can have a numerical suffix absent from the pet's name.
export async function browserReturnedPetEntry(name,bytes,stat){
 const directory='Returned Petz',key=headKey(directory,name);
 inspectPetAppearance(bytes);
 return{key,directory,name,id:await digest(bytes),bytes,stat,path:ROOT+directory+'\\'+nativeName(name)};
}
const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()===[...keys].sort().join();
// Player backup (browser-player-backup.js): each pet is named by its path below
// C:\Petz, one stored folder and one filename component, so no entry can leave
// the pet folders. Every entry and its bytes are checked before anything is written. Its refusals are the catalog's
// (../shared/browser-refusal.js: restore.check.pets.*), the reader's reason for a file that is not a saved pet in them.
export async function browserNativePetBackupEntries(list,files){
 if(!Array.isArray(list))throw new BrowserRefusal('restore.check.pets.entries');
 const entries=[],keys=new Set();
 for(const entry of list){
  if(!exactKeys(entry,['id','path','size','ctime','mtime'])||!hash(entry.id)||!files.has(entry.id))throw new BrowserRefusal('restore.check.pets.entries');
  const parts=typeof entry.path==='string'?entry.path.split('\\'):[],directory=DIRECTORIES.find(d=>d===parts[0]);let key;
  try{if(parts.length!==2||!directory)throw Error();key=headKey(directory,parts[1]);}catch{throw new BrowserRefusal('restore.check.pets.paths');}
  if(keys.has(key))throw new BrowserRefusal('restore.check.pets.names');keys.add(key);
  const bytes=files.get(entry.id);if(bytes.length!==entry.size)throw new BrowserRefusal('restore.check.pets.size');if(await digest(bytes)!==entry.id)throw new BrowserRefusal('restore.check.pets.checksum');
  try{inspectPetAppearance(bytes);}catch(error){throw new BrowserRefusal('restore.check.pets.notPet',{reason:error});}
  entries.push({key,directory,name:parts[1],id:entry.id,bytes,stat:timestamps(entry)});
 }
 return entries;
}

// Validate every candidate and stage the blobs that may serve a head. Keep
// lookups and final writes in one transaction per pass so an occupied name
// is rechecked after asynchronous blob work, even without Web Locks.
export async function restoreNativePetFiles(entries,transaction,stage){
 const candidates=Array.from(entries,({key,directory,name,id,bytes,stat})=>{
  const head={key,directory,name,id,stat:{...stat}};
  record({...head,ordinal:1});
  return{head,bytes,verified:false,stored:false};
 });
 for(;;){
  const pending=[];
  const result=await transaction('readwrite',(store,done,observe)=>{
   const index=store.index('key'),heads=new Map(),writes=[];
   let position=0,duplicates=0,kept=0;
   function visit(candidate,previous){
    const {head}=candidate,wantsBlob=previous===undefined||previous.id===head.id;
    if(wantsBlob?!candidate.stored:!candidate.verified)pending.push({candidate,wantsBlob});
    if(previous===undefined){heads.set(head.key,head);writes.push(head);}
    else{heads.set(head.key,previous);if(wantsBlob)duplicates++;else kept++;}
   }
   function next(){
    while(position<candidates.length){
     const candidate=candidates[position++],{key}=candidate.head;
     if(heads.has(key)){visit(candidate,heads.get(key));continue;}
     observe(index.get(key),row=>{visit(candidate,row===undefined?undefined:record(row));next();});
     return;
    }
    if(pending.length){done();return;}
    for(const row of writes)store.put(row);
    done({imported:writes.length,duplicates,kept,total:candidates.length});
   }
   next();
  });
  if(!pending.length)return result;
  for(const {candidate,wantsBlob} of pending){
   const {head,bytes}=candidate;
   let id;
   if(wantsBlob)id=(await stage(head.name,bytes)).entry.id;
   else{
    const file=new File([bytes],head.name),snapshot=new Uint8Array(await file.arrayBuffer());
    inspectPetAppearance(snapshot);
    id=await digest(snapshot);
   }
   if(id!==head.id)throw new BrowserRefusal('restore.check.pets.identity');
   candidate.verified=true;
   if(wantsBlob)candidate.stored=true;
  }
 }
}

export const browserNativePetStorageLockName=name=>'petz-native-pet-storage:'+name;
export async function openBrowserNativePetStorage({library,name='petz-native.pet-heads.v1',desktop=globalThis.__REFRAMED_DESKTOP_RESOURCES__===true}={}){
 if(desktop){
  const {openDesktopNativeSaveStore}=await import('./desktop-native-save-store.js');
  return openDesktopNativeSaveStore({name,locatePet:location,validateName:filename,validateNewName:checkNewAdoptedFilename,validateBytes:inspectPetAppearance});
 }
 if(!globalThis.indexedDB||typeof name!=='string'||!name)throw Error('Native pet storage requires IndexedDB and a database name.');
 const locks=globalThis.navigator?.locks,coordinated=typeof locks?.request==='function';
 const owned=!library;library??=await openBrowserFileLibrary({name:name+'.blobs'});let db;
 try{db=await new Promise((resolve,reject)=>{const request=indexedDB.open(name,coordinated?2:1);let failed=false;
  const fail=e=>{failed=true;reject(e);};request.onblocked=()=>fail(Error('Native pet storage is blocked by another tab.'));request.onerror=()=>fail(!coordinated&&request.error?.name==='VersionError'?Error('Native pet storage requires Web Locks after its version-2 upgrade. Close older tabs and use a supported secure browser context.'):request.error);
  request.onupgradeneeded=event=>{if(failed){request.transaction.abort();return;}if(event.oldVersion===0)request.result.createObjectStore(STORE,{keyPath:'ordinal',autoIncrement:true}).createIndex('key','key',{unique:true});};
  request.onsuccess=()=>{if(failed)request.result.close();else resolve(request.result);};
 });}catch(error){if(owned)library.close();throw error;}
 let closed=false;const active=new Set();
 function transaction(mode,work){if(closed)return Promise.reject(Error('Native pet storage is closed.'));return new Promise((resolve,reject)=>{
  let tx;try{tx=db.transaction(STORE,mode);}catch(e){reject(e);return;}active.add(tx);let result,failure;
  const abort=e=>{failure=e;try{tx.abort();}catch(cause){if(cause.name!=='InvalidStateError')throw cause;}};
  const observe=(request,fn)=>{request.onsuccess=()=>{try{fn(request.result);}catch(e){abort(e);}};};
  tx.oncomplete=()=>{active.delete(tx);resolve(result);};tx.onabort=()=>{active.delete(tx);reject(failure??tx.error??Error('Native pet storage transaction aborted.'));};tx.onerror=()=>{};
  try{work(tx.objectStore(STORE),v=>{result=v;},observe);}catch(e){abort(e);}
 });}
 function close(){if(closed)return;closed=true;for(const tx of active){try{tx.abort();}catch(e){if(e.name!=='InvalidStateError')throw e;}}db.close();if(owned)library.close();}
 db.onversionchange=close;
 async function readBytes(id,budget){
  if(owned)return library.getFileBytes(id,budget?{budget}:undefined);
  const file=budget?await library.getFile(id,{budget}):await library.getFile(id);
  return new Uint8Array(await file.arrayBuffer());
 }
 async function loadFiles({budget=null}={},mount=false){
  async function load(row){
   const entry=record(row),bytes=await readBytes(entry.id,budget);
   return mount?{...entry,bytes,owned:true}:{...entry,bytes};
  }
  if(budget){
   const rows=await transaction('readonly',(store,done,observe)=>{
    const out=[];
    observe(store.openCursor(),function next(cursor){
     if(!cursor){done(out);return;}
     budget.count();out.push(cursor.value);cursor.continue();
    });
   });
   const files=[];for(const row of rows)files.push(await load(row));
   return files;
  }
  const rows=await transaction('readonly',(store,done,observe)=>observe(store.getAll(),done));
  // Read and verify at most two pets at once. Keep the shared storage lock
  // through both reads on failure, before another tab can collect their blobs.
  const files=new Array(rows.length);
  let next=0,firstFailure;
  async function readNext(){
   while(next<rows.length){
    const index=next++;
    try{files[index]=await load(rows[index]);}
    catch(reason){firstFailure??={reason};next=rows.length;}
   }
  }
  await Promise.all([readNext(),readNext()]);
  if(firstFailure)throw firstFailure.reason;
  return files;
 }
 // Hold the shared head lock through the caller's selection change. Reading one
 // verified blob at a time avoids retaining the whole pet library in memory.
 async function withBreedPaths(action){
  const {readSavedPetBreedPaths}=await import('./browser-rehoming-pet-file.js');
  const rows=await transaction('readonly',(store,done,observe)=>observe(store.getAll(),done));
  const paths=new Set(),seen=new Set();
  for(const row of rows){
   const {id}=record(row);
   if(seen.has(id))continue;
   seen.add(id);
   for(const path of readSavedPetBreedPaths(await readBytes(id)))paths.add(path);
  }
  return action(paths);
 }
 const stageBytes=owned?library.importBytes:(name,bytes)=>library.importFile(new File([bytes],name));
 async function commit({name,bytes,stat,expectedId}){
  if(closed)throw Error('Native pet storage is closed.');
  const key=filename(name),times=timestamps(stat);if(expectedId!==null&&!hash(expectedId))throw Error('Native pet commit requires its expected prior content ID.');if(!(bytes instanceof Uint8Array))throw Error('Native pet commit requires exact serialized bytes.');
  if(expectedId===null)checkNewAdoptedFilename(name); // existing heads remain readable and writable by content ID
  const saved=await stageBytes(name,bytes);
  return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),previous=>{
   const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw Error('Native pet save conflicts with a newer browser copy.');
   const next={key,name,id:saved.entry.id,stat:times};if(old)next.ordinal=old.ordinal;
   observe(store.put(next),ordinal=>done(record({...next,ordinal})));
  }));
 }
 async function rename({source,target,bytes,stat,expectedId}){
  const from=location(source),to=location(target),times=timestamps(stat);
  if(from.directory!=='Adopted Petz'||to.directory!=='Adopted Petz')throw Error('Profile Rename requires adopted pets.');
  checkNewAdoptedFilename(to.name);
  if(!hash(expectedId))throw moveError('Profile Rename requires the saved source pet.',2);
  if(!(bytes instanceof Uint8Array))throw Error('Profile Rename requires exact serialized bytes.');
  const saved=await stageBytes(to.name,bytes);
  return transaction('readwrite',(store,done,observe)=>{
   const index=store.index('key');
   observe(index.get(from.key),row=>{
    if(!row)throw moveError('Profile Rename source is missing.',2);
    const old=record(row);
    if(old.id!==expectedId)throw moveError('Profile Rename conflicts with a newer browser copy.',32);
    const next={ordinal:old.ordinal,key:to.key,name:to.name,id:saved.entry.id,stat:{mtime:times.mtime,ctime:old.stat.ctime}};
    function publish(){observe(store.put(next),()=>done(record(next)));}
    if(from.key===to.key){publish();return;}
    observe(index.get(to.key),destination=>{
     if(destination!==undefined)throw moveError('Profile Rename destination already exists.',183);
     publish();
    });
   });
  });
 }
 async function remove({name,path,expectedId}){const key=path===undefined?filename(name):location(path).key;if(expectedId!==null&&!hash(expectedId))throw Error('Native pet removal requires its expected prior content ID.');return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),previous=>{const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw moveError('Native pet removal conflicts with a newer browser copy.',32);if(old)store.delete(old.ordinal);done(Boolean(old));}));}
 async function move({source,target,expectedId}){
  const from=location(source),to=location(target);if(expectedId!==null&&!hash(expectedId))throw Error('Native pet move requires its expected prior content ID.');
  return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(from.key),previous=>{
   const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw moveError('Native pet move conflicts with a newer browser copy.',32);if(!old)throw moveError('Native pet move source is missing.',2);
   observe(store.index('key').get(to.key),destination=>{if(destination!==undefined)throw moveError('Native pet move destination already exists.',183);const next={ordinal:old.ordinal,key:to.key,directory:to.directory,name:to.name,id:old.id,stat:old.stat};observe(store.put(next),()=>done(record(next)));});
  }));
 }
 // Restore publishes all new filename heads together. Existing matching IDs still
 // verify or repair their immutable blobs. Other occupied names need no blob write.
 const restoreFiles=entries=>restoreNativePetFiles(entries,transaction,stageBytes);
 let maintenanceError=null;
 async function collect(){
  if(!owned||!coordinated)return;
  try{
   const rows=await transaction('readonly',(store,done,observe)=>observe(store.getAll(),done)),keep=new Set(rows.map(row=>record(row).id));
   for(const entry of await library.listFiles())if(!keep.has(entry.id))await library.deleteFile(entry.id);
   maintenanceError=null;
  }catch(error){maintenanceError=String(error?.message??error);}
 }
 function boundary(mode,action,{collectAfterSuccess=false,collectAfterFailure=false}={}){return(...args)=>{
  const run=async()=>{
   if(closed)throw Error('Native pet storage is closed.');
   let completed=false;
   try{const result=await action(...args);completed=true;if(mode==='exclusive')notifyPetzCaseBridgeChanged('pets-changed');return result;}
   finally{if(!closed&&(completed?collectAfterSuccess:collectAfterFailure))await collect();}
  };
  return coordinated?locks.request(browserNativePetStorageLockName(name),{mode},run):run();
 };}
 return{loadFiles:boundary('shared',options=>loadFiles(options)),
  ...(owned?{mountFiles:boundary('shared',options=>loadFiles(options,true))}:{}),
  withBreedPaths:boundary('shared',withBreedPaths),
  // Saves and restores can commit immutable blobs before their head transaction fails.
  // Collect unreferenced blobs while the same exclusive lock still protects the heads.
  commit:boundary('exclusive',commit,{collectAfterSuccess:true,collectAfterFailure:true}),
  rename:boundary('exclusive',rename,{collectAfterSuccess:true,collectAfterFailure:true}),
  remove:boundary('exclusive',remove,{collectAfterSuccess:true}),move:boundary('exclusive',move,{collectAfterSuccess:true}),
  restoreFiles:boundary('exclusive',restoreFiles,{collectAfterSuccess:true,collectAfterFailure:true}),
  close,diagnostics:()=>({version:db.version,coordinated,owned,maintenanceError})};
}
