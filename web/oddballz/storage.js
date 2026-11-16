// Everything Oddballz keeps in a browser, by name (port addition). Oddballz and Petz 5 are served from one origin, so
// their data is told apart by name alone: every database, cache and settings key of Oddballz starts with "oddballz."
// and none of Petz 5's does (they start with "petz-"). Petz 5's reset and backup touch only names of their own
// (browser-game-reset.js, browser-player-backup.js), and the reset here touches only names with this prefix.
export const ODDBALLZ_STORAGE_PREFIX='oddballz.';
// The name of a cache or a settings key: "files.v1" -> "oddballz.files.v1".
export const oddballzStorageName=name=>{if(typeof name!=='string'||!/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(name))throw TypeError('Invalid Oddballz storage name.');return ODDBALLZ_STORAGE_PREFIX+name;};
export const ODDBALLZ_DATABASE=oddballzStorageName('game.v1'),ODDBALLZ_STORAGE_FORMAT='oddballz-storage-v1';
const STORE='records',VERSION_RECORD='version';
export async function openOddballzStorage({indexedDB=globalThis.indexedDB}={}){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open(ODDBALLZ_DATABASE,1);
  request.onupgradeneeded=()=>request.result.createObjectStore(STORE,{keyPath:'id'});
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 const run=(mode,work)=>new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode),request=work(tx.objectStore(STORE));
  tx.oncomplete=()=>resolve(request.result);tx.onabort=()=>reject(tx.error??Error('Oddballz storage transaction aborted.'));tx.onerror=()=>{};
 });
 return Object.freeze({
  // The version record says what wrote this database: the storage format and the milestone of the page.
  writeVersion:({milestone})=>run('readwrite',store=>store.put({id:VERSION_RECORD,format:ODDBALLZ_STORAGE_FORMAT,milestone})).then(()=>{}),
  readVersion:()=>run('readonly',store=>store.get(VERSION_RECORD)).then(record=>record??null),
  close:()=>db.close()});
}
// Removes what Oddballz keeps: its database, and every cache and settings key whose name starts with the prefix.
export async function resetOddballzStorage({storage,indexedDB=globalThis.indexedDB,cacheStorage=(()=>{try{return globalThis.caches??null;}catch{return null;}})()}){
 await new Promise((resolve,reject)=>{
  const request=indexedDB.deleteDatabase(ODDBALLZ_DATABASE);
  request.onsuccess=()=>resolve();request.onerror=()=>reject(request.error);request.onblocked=()=>reject(Error('Oddballz storage is in use by another tab.'));
 });
 for(const name of await cacheStorage?.keys()??[])if(name.startsWith(ODDBALLZ_STORAGE_PREFIX))await cacheStorage.delete(name);
 const keys=[];
 for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith(ODDBALLZ_STORAGE_PREFIX))keys.push(key);}
 for(const key of keys)storage.removeItem(key);
}
