// Players' breed files (port addition): where this browser kept them before File > Local Files... did, IndexedDB
// "petz-custom-breeds.v1". Nothing writes here any more: the files are Local Files' (browser-local-files-store.js),
// and this module is fetched only to move a browser's earlier files there once (migrateBrowserCustomBreedFiles).
// Nothing is uploaded. "files" holds what inspectCustomBreedFile says of each file (custom-breed-file.js), keyed by its
// lower-case name as Windows compares names; "bytes" holds the file under the same key.
// A palette file (name.bmp, browser-palette-file.js) a breed names is kept the same way, with kind "palette".
// - put() checks the file again, then its name and breed ID against the other stored breeds and the store's bounds,
//   inside its own transaction; a refused file changes nothing. A file of a stored name takes that file's place.
// - loadFiles() reads every file for a starting game (native-custom-breeds.js), which checks each again.
// One settings key says whether the store holds anything; a game start reads it and loads no breed module without
// it. It is not a player setting, so its name is outside the prefixes Back Up, Restore and the resets carry.
import {CustomBreedError,customBreedClash,customBreedSha256,inspectCustomBreedFile} from './custom-breed-file.js';
import {PaletteFileError as PetPaletteError,paletteFileName as petPaletteName,readPaletteFile as readPetPaletteFile} from '../shared/browser-palette-file.js';
export const BROWSER_CUSTOM_BREEDS_DATABASE='petz-custom-breeds.v1',BROWSER_CUSTOM_BREEDS_ACTIVE_KEY='petz-custom-breeds.active';
export const BROWSER_CUSTOM_BREED_STORE_LIMITS=Object.freeze({files:64,palettes:255,totalBytes:64*1024*1024});
// What a file is to this store: a breed's description, or a palette's {kind:'palette', fileName, name, size, sha256}.
export function describeCustomBreedStoreFile(fileName,bytes){
 if(!/\.(?:bmp|palette\.json)$/i.test(String(fileName)))return inspectCustomBreedFile(fileName,bytes);
 try{const name=petPaletteName(fileName);readPetPaletteFile(bytes);return Object.freeze({kind:'palette',fileName,name,size:bytes.length,sha256:customBreedSha256(bytes)});}
 catch(error){if(error instanceof PetPaletteError)throw new CustomBreedError(error.code,error.detail);throw error;}
}
const FILES='files',BYTES='bytes',keyOf=fileName=>String(fileName).toLowerCase();
const refuse=(code,detail)=>{throw new CustomBreedError(code,detail);};
// Keeps the start-up key in step with the store (after each change, and after a restore).
export function setBrowserCustomBreedsActive(storage,count){try{if(count>0)storage?.setItem(BROWSER_CUSTOM_BREEDS_ACTIVE_KEY,String(count));else storage?.removeItem(BROWSER_CUSTOM_BREEDS_ACTIVE_KEY);}catch{}}
export async function openBrowserCustomBreedStore({name=BROWSER_CUSTOM_BREEDS_DATABASE,indexedDB=globalThis.indexedDB,limits=BROWSER_CUSTOM_BREED_STORE_LIMITS}={}){
 if(!indexedDB||typeof name!=='string'||!name)refuse('store','unavailable');
 const db=await new Promise((resolve,fail)=>{const request=indexedDB.open(name,1);let failed=false;
  const stop=error=>{failed=true;fail(error);};request.onblocked=()=>stop(new CustomBreedError('store','blocked'));request.onerror=()=>stop(request.error);
  request.onupgradeneeded=()=>{if(failed){request.transaction.abort();return;}request.result.createObjectStore(FILES,{keyPath:'key'});request.result.createObjectStore(BYTES);};
  request.onsuccess=()=>{if(failed)request.result.close();else resolve(request.result);};
 });
 let closed=false;const close=()=>{if(!closed){closed=true;db.close();}};db.onversionchange=close;
 // work(files, bytes, done, observe) queues requests; a throw inside it or inside an observed result aborts the lot.
 function transaction(mode,work){if(closed)return Promise.reject(new CustomBreedError('store','closed'));return new Promise((resolve,fail)=>{
  let tx;try{tx=db.transaction([FILES,BYTES],mode);}catch(error){fail(error);return;}let result,failure;
  const abort=error=>{failure=error;try{tx.abort();}catch(cause){if(cause.name!=='InvalidStateError')throw cause;}};
  const observe=(request,then)=>{request.onsuccess=()=>{try{then(request.result);}catch(error){abort(error);}};};
  tx.oncomplete=()=>resolve(result);tx.onabort=()=>{const cause=failure??tx.error;fail(cause?.name==='QuotaExceededError'?new CustomBreedError('store','browser quota'):cause??new CustomBreedError('store','aborted'));};tx.onerror=()=>{};
  try{work(tx.objectStore(FILES),tx.objectStore(BYTES),value=>{result=value;},observe);}catch(error){abort(error);}
 });}
 const order=(a,b)=>a.key<b.key?-1:a.key>b.key?1:0;
 // What is stored, no bytes: [{key, description}].
 const list=()=>transaction('readonly',(files,_bytes,done,observe)=>observe(files.getAll(),rows=>done(rows.sort(order))));
 // Every stored file: {fileName, bytes}, breeds and palettes. The starting game checks each one again.
 const loadFiles=()=>transaction('readonly',(files,bytes,done,observe)=>observe(files.getAll(),rows=>{const out=[];let left=rows.length;if(!left)done(out);for(const row of rows.sort(order))observe(bytes.get(row.key),data=>{out.push({fileName:row.description.fileName,bytes:data});if(!--left)done(out.sort((a,b)=>order({key:keyOf(a.fileName)},{key:keyOf(b.fileName)})));});}));
 // Adds a breed file; one of a stored name takes that file's place. Answers its description.
 function put({fileName,bytes}){
  const description=describeCustomBreedStoreFile(fileName,bytes),owned=bytes.slice(),key=keyOf(fileName),palette=description.kind==='palette',kind=row=>row.description.kind==='palette';
  return transaction('readwrite',(files,data,done,observe)=>observe(files.getAll(),rows=>{
   const others=rows.filter(row=>row.key!==key),clash=palette?null:customBreedClash(description,others.filter(row=>!kind(row)).map(row=>row.description));if(clash)refuse(clash.code,clash.detail);
   if(others.filter(row=>kind(row)===palette).length+1>(palette?limits.palettes:limits.files))refuse('store-count',String(palette?limits.palettes:limits.files));
   if(others.reduce((sum,row)=>sum+row.description.size,0)+owned.length>limits.totalBytes)refuse('store-quota',String(limits.totalBytes/1048576));
   files.put({key,description});observe(data.put(owned,key),()=>done(description));
  }));
 }
 const remove=fileName=>transaction('readwrite',(files,data,done,observe)=>observe(files.get(keyOf(fileName)),row=>{if(row===undefined)refuse('store','missing');files.delete(row.key);observe(data.delete(row.key),()=>done(true));}));
 return{list,loadFiles,put,remove,close,limits};
}
