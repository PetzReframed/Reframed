import {canEncodeStorageName,nativeStorageName as nativeName,browserStorageName} from '../shared/browser-storage-filename.js';
import {openBrowserFileLibrary} from './browser-file-library.js';
import {inspectPetAppearance} from './pet-save.js';
// Immutable, SHA-verified native PET bytes live in the existing file library.
// Native-owned blob storage is separate from the prototype library, whose
// explicit Delete action must not invalidate active native filename heads.
// A separate IndexedDB transaction publishes the current filename only after
// that blob is committed. Failed/conflicting writes never replace its prior head.
const STORE='heads',ROOT='C:\\Petz\\',DIRECTORIES=['Adopted Petz','RunAway Petz','Invalid Petz II Petz','Petz Missing Breedz','Returned Petz']; //Returned Petz: the Petz Profile's Return (40def0)
const hash=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
function filename(name){if(typeof name!=='string'||name.length>240||!/^.+\.pet$/i.test(name)||/[\x00-\x1f\\/:*?"<>|]/.test(name)||name.endsWith(' ')||!canEncodeStorageName(name)||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])\./i.test(name))throw Error('Native pet storage requires a bounded ANSI .pet filename.');return name.toLowerCase();}
function timestamps(stat){if(!stat||!['mtime','ctime'].every(k=>Number.isInteger(stat[k])&&stat[k]>=-0x80000000&&stat[k]<=0x7fffffff))throw Error('Native pet storage requires explicit signed32-bit file times.');return{mtime:stat.mtime,ctime:stat.ctime};}
const moveError=(message,win32Error)=>Object.assign(Error(message),{win32Error});
const headKey=(directory,name)=>directory==='Adopted Petz'?filename(name):directory.toLowerCase()+'/'+filename(name);
function location(path){if(typeof path!=='string'||!path.toLowerCase().startsWith(ROOT.toLowerCase()))throw Error('Native pet move requires its bounded storage path.');const parts=path.slice(ROOT.length).split('\\'),directory=DIRECTORIES.find(d=>d.toLowerCase()===parts[0]?.toLowerCase());if(parts.length!==2||!directory||[...parts[1]].some(c=>c.charCodeAt(0)>255))throw Error('Native pet move requires its bounded storage path.');const name=browserStorageName(parts[1]);return{directory,name,key:headKey(directory,name)};}
function record(row){const directory=row?.directory??'Adopted Petz';if(!row||!DIRECTORIES.includes(directory)||!Number.isSafeInteger(row.ordinal)||row.ordinal<1||headKey(directory,row.name)!==row.key||!hash(row.id))throw Error('Invalid native pet storage head.');return{ordinal:row.ordinal,key:row.key,directory,name:row.name,id:row.id,stat:timestamps(row.stat),path:ROOT+directory+'\\'+nativeName(row.name)};}
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join()===[...keys].sort().join();
// Player backup (browser-player-backup.js): each pet is named by its path below
// C:\Petz, one stored folder and one filename component, so no entry can leave
// the pet folders. Every entry and its bytes are checked before anything is written.
export async function browserNativePetBackupEntries(list,files){
 if(!Array.isArray(list))throw Error('Pet backup has missing or malformed entries.');
 const entries=[],keys=new Set();
 for(const entry of list){
  if(!exactKeys(entry,['id','path','size','ctime','mtime'])||!hash(entry.id)||!files.has(entry.id))throw Error('Pet backup has missing or malformed entries.');
  const parts=typeof entry.path==='string'?entry.path.split('\\'):[],directory=DIRECTORIES.find(d=>d===parts[0]);let key;
  try{if(parts.length!==2||!directory)throw Error();key=headKey(directory,parts[1]);}catch{throw Error('Pet backup paths must be <pet folder>\\<name>.pet.');}
  if(keys.has(key))throw Error('Pet backup has duplicate filenames.');keys.add(key);
  const bytes=files.get(entry.id);if(bytes.length!==entry.size)throw Error('Pet backup size mismatch.');if(await digest(bytes)!==entry.id)throw Error('Pet backup checksum mismatch.');
  try{inspectPetAppearance(bytes);}catch(error){throw Error('Pet backup holds a file that is not a saved pet: '+error.message);}
  entries.push({key,directory,name:parts[1],id:entry.id,bytes,stat:timestamps(entry)});
 }
 return entries;
}
export const browserNativePetStorageLockName=name=>'petz-native-pet-storage:'+name;
export async function openBrowserNativePetStorage({library,name='petz-native.pet-heads.v1'}={}){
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
 async function commit({name,bytes,stat,expectedId}){
  if(closed)throw Error('Native pet storage is closed.');
  const key=filename(name),times=timestamps(stat);if(expectedId!==null&&!hash(expectedId))throw Error('Native pet commit requires its expected prior content ID.');if(!(bytes instanceof Uint8Array))throw Error('Native pet commit requires exact serialized bytes.');
  const saved=await library.importFile(new File([bytes],name));
  return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),previous=>{
   const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw Error('Native pet save conflicts with a newer browser copy.');
   const next={key,name,id:saved.entry.id,stat:times};if(old)next.ordinal=old.ordinal;
   observe(store.put(next),ordinal=>done(record({...next,ordinal})));
  }));
 }
 async function remove({name,path,expectedId}){const key=path===undefined?filename(name):location(path).key;if(expectedId!==null&&!hash(expectedId))throw Error('Native pet removal requires its expected prior content ID.');return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),previous=>{const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw moveError('Native pet removal conflicts with a newer browser copy.',32);if(old)store.delete(old.ordinal);done(Boolean(old));}));}
 async function move({source,target,expectedId}){
  const from=location(source),to=location(target);if(expectedId!==null&&!hash(expectedId))throw Error('Native pet move requires its expected prior content ID.');
  return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(from.key),previous=>{
   const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw moveError('Native pet move conflicts with a newer browser copy.',32);if(!old)throw moveError('Native pet move source is missing.',2);
   observe(store.index('key').get(to.key),destination=>{if(destination!==undefined)throw moveError('Native pet move destination already exists.',183);const next={ordinal:old.ordinal,key:to.key,directory:to.directory,name:to.name,id:old.id,stat:old.stat};observe(store.put(next),()=>done(record(next)));});
  }));
 }
 // Player-backup restore of checked entries: the bytes enter the library first,
 // then one head transaction adds every name not stored yet. A stored name is
 // kept, whatever its content.
 async function restoreFiles(entries){
  if(closed)throw Error('Native pet storage is closed.');
  for(const entry of entries)if((await library.importFile(new File([entry.bytes],entry.name))).entry.id!==entry.id)throw Error('Pet backup content identity mismatch.');
  return transaction('readwrite',(store,done,observe)=>{let index=0,imported=0,duplicates=0,kept=0;
   const next=()=>{if(index===entries.length){done({imported,duplicates,kept,total:entries.length});return;}const {key,directory,name,id,stat}=entries[index++];
    observe(store.index('key').get(key),previous=>{if(previous===undefined){store.put({key,directory,name,id,stat});imported++;}else if(record(previous).id===id)duplicates++;else kept++;next();});};
   next();
  });
 }
 let maintenanceError=null;
 async function collect(){
  if(!owned||!coordinated)return;
  try{
   const rows=await transaction('readonly',(store,done,observe)=>observe(store.getAll(),done)),keep=new Set(rows.map(row=>record(row).id));
   for(const entry of await library.listFiles())if(!keep.has(entry.id))await library.deleteFile(entry.id);
   maintenanceError=null;
  }catch(error){maintenanceError=String(error?.message??error);}
 }
 function boundary(mode,action,maintenance=false){return(...args)=>{
  const run=async()=>{if(closed)throw Error('Native pet storage is closed.');const result=await action(...args);if(maintenance)await collect();return result;};
  return coordinated?locks.request(browserNativePetStorageLockName(name),{mode},run):run();
 };}
 return{loadFiles:boundary('shared',options=>loadFiles(options)),
  ...(owned?{mountFiles:boundary('shared',options=>loadFiles(options,true))}:{}),
  withBreedPaths:boundary('shared',withBreedPaths),commit:boundary('exclusive',commit,true),remove:boundary('exclusive',remove,true),move:boundary('exclusive',move,true),restoreFiles:boundary('exclusive',restoreFiles,true),close,diagnostics:()=>({version:db.version,coordinated,owned,maintenanceError})};
}
