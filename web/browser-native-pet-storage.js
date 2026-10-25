import {openBrowserFileLibrary} from './browser-file-library.js';
// Immutable, SHA-verified native PET bytes live in the existing file library.
// Native-owned blob storage is separate from the prototype library, whose
// explicit Delete action must not invalidate active native filename heads.
// A separate IndexedDB transaction publishes the current filename only after
// that blob is committed. Failed/conflicting writes never replace its prior head.
const STORE='heads',ROOT='C:\\Petz\\Adopted Petz\\';
const ansi=new Map(Array.from({length:256},(_,n)=>[new TextDecoder('windows-1252').decode(Uint8Array.of(n)),n]));
const nativeName=name=>Array.from(name,c=>String.fromCharCode(ansi.get(c))).join('');
const hash=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
function filename(name){if(typeof name!=='string'||name.length>240||!/^.+\.pet$/i.test(name)||/[\x00-\x1f\\/:*?"<>|]/.test(name)||name.endsWith(' ')||[...name].some(c=>!ansi.has(c))||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])\./i.test(name))throw Error('Native pet storage requires a bounded ANSI .pet filename.');return name.toLowerCase();}
function timestamps(stat){if(!stat||!['mtime','ctime'].every(k=>Number.isInteger(stat[k])&&stat[k]>=-0x80000000&&stat[k]<=0x7fffffff))throw Error('Native pet storage requires explicit signed32-bit file times.');return{mtime:stat.mtime,ctime:stat.ctime};}
function record(row){if(!row||!Number.isSafeInteger(row.ordinal)||row.ordinal<1||filename(row.name)!==row.key||!hash(row.id))throw Error('Invalid native pet storage head.');return{ordinal:row.ordinal,key:row.key,name:row.name,id:row.id,stat:timestamps(row.stat),path:ROOT+nativeName(row.name)};}
export async function openBrowserNativePetStorage({library,name='petz-native.pet-heads.v1'}={}){
 if(!globalThis.indexedDB||typeof name!=='string'||!name)throw Error('Native pet storage requires IndexedDB and a database name.');
 const owned=!library;library??=await openBrowserFileLibrary({name:name+'.blobs'});let db;
 try{db=await new Promise((resolve,reject)=>{const request=indexedDB.open(name,1);let failed=false;
  const fail=e=>{failed=true;reject(e);};request.onblocked=()=>fail(Error('Native pet storage is blocked by another tab.'));request.onerror=()=>fail(request.error);
  request.onupgradeneeded=()=>{if(failed){request.transaction.abort();return;}request.result.createObjectStore(STORE,{keyPath:'ordinal',autoIncrement:true}).createIndex('key','key',{unique:true});};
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
 async function loadFiles(){const rows=await transaction('readonly',(store,done,observe)=>observe(store.getAll(),done));return Promise.all(rows.map(async row=>{const entry=record(row),file=await library.getFile(entry.id);return{...entry,path:ROOT+nativeName(entry.name),bytes:new Uint8Array(await file.arrayBuffer())};}));}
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
 async function remove({name,expectedId}){const key=filename(name);if(expectedId!==null&&!hash(expectedId))throw Error('Native pet removal requires its expected prior content ID.');return transaction('readwrite',(store,done,observe)=>observe(store.index('key').get(key),previous=>{const old=previous===undefined?null:record(previous);if((old?.id??null)!==expectedId)throw Error('Native pet removal conflicts with a newer browser copy.');if(old)store.delete(old.ordinal);done(Boolean(old));}));}
 return{loadFiles,commit,remove,close};
}
