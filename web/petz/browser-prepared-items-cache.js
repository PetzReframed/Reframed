// Persistent cache of validated, converted custom item appearance deltas (port addition).
// Local Files stores the player's original .toy and .clo PE modules intact for Download and Back Up, while the
// runtime uses only {info, resources, fallback} (catalog identity plus modified SPR/LNZ/CLZ/BMP rows, with legacy
// FLH/FLM filmstrips already converted to SPR). Keying cached deltas by the verified file SHA-256 and stored name
// avoids re-reading, PE-parsing, pure-JS code-hashing and RLE-converting hundreds of items on every start.
// Every cached entry carries its own SHA-256 digest over its header and resource bytes; any mismatch or storage
// failure falls back transparently to reading and preparing the stored item file.
import {localFileDigest,localFileIdValid} from '../shared/browser-local-files-store-core.js';

export const BROWSER_PREPARED_ITEMS_DATABASE='petz-local-files.prepared-items.v1';
export const PREPARED_ITEMS_CACHE_VERSION=2;
const STORE='items';
const encoder=new TextEncoder();

export function preparedItemCacheKey(id,name){
 return localFileIdValid(id)&&typeof name==='string'&&name?`${PREPARED_ITEMS_CACHE_VERSION}:${id}:${name}`:null;
}

function validPreparedShape(entry){
 if(!entry||typeof entry!=='object'||!localFileIdValid(entry.id)||typeof entry.name!=='string'||!entry.name||
    !Number.isSafeInteger(entry.size)||entry.size<1||!entry.info||typeof entry.info!=='object'||
    !Array.isArray(entry.resources)||!Array.isArray(entry.fallback))return false;
 if(entry.fallback.some(name=>typeof name!=='string'))return false;
 for(const row of entry.resources){
  if(!row||typeof row.type!=='string'||typeof row.name!=='string'||typeof row.language!=='string'||
     !(row.bytes instanceof Uint8Array))return false;
 }
 return true;
}

export async function preparedItemDigest({id,name,size,info,resources,fallback}){
 const meta=encoder.encode(JSON.stringify({
  v:PREPARED_ITEMS_CACHE_VERSION,id,name,size,info,fallback,
  resources:resources.map(r=>[r.type,r.name,r.language,r.bytes.byteLength]),
 }));
 let total=meta.byteLength+4;
 for(const r of resources)total+=r.bytes.byteLength;
 const combined=new Uint8Array(total);
 new DataView(combined.buffer).setUint32(0,meta.byteLength,true);
 combined.set(meta,4);
 let offset=4+meta.byteLength;
 for(const r of resources){combined.set(r.bytes,offset);offset+=r.bytes.byteLength;}
 return localFileDigest(combined);
}

async function verifyEntry(row,expectedId,expectedName,expectedSize){
 if(!validPreparedShape(row)||row.id!==expectedId||row.name!==expectedName||row.size!==expectedSize||!localFileIdValid(row.sum))return null;
 if(await preparedItemDigest(row)!==row.sum)return null;
 return {
  info:{...row.info},
  resources:row.resources.map(r=>({type:r.type,name:r.name,language:r.language,bytes:r.bytes})),
  fallback:[...row.fallback],
 };
}

export async function openBrowserPreparedItemsCache({indexedDB=globalThis.indexedDB,name=BROWSER_PREPARED_ITEMS_DATABASE}={}){
 if(!indexedDB||typeof indexedDB.open!=='function'||typeof name!=='string'||!name)return null;
 let db;
 try{
  db=await new Promise((resolve,reject)=>{
   const request=indexedDB.open(name,1);
   let settled=false;
   const fail=err=>{if(!settled){settled=true;reject(err);}};
   request.onblocked=()=>fail(Error('blocked'));
   request.onerror=()=>fail(request.error??Error('open-failed'));
   request.onupgradeneeded=()=>{
    try{if(!request.result.objectStoreNames?.contains?.(STORE))request.result.createObjectStore(STORE,{keyPath:'cacheKey'});}
    catch(err){fail(err);}
   };
   request.onsuccess=()=>{
    if(settled){try{request.result?.close?.();}catch{}return;}
    settled=true;resolve(request.result);
   };
  });
 }catch{return null;}
 if(!db||typeof db.transaction!=='function'||(db.objectStoreNames&&typeof db.objectStoreNames.contains==='function'&&!db.objectStoreNames.contains(STORE))){
  try{db?.close?.();}catch{}
  return null;
 }
 let closed=false;
 function close(){if(closed)return;closed=true;try{db.close();}catch{}}
 db.onversionchange=close;

 async function getMany(rows){
  const hits=new Map();
  if(closed||!Array.isArray(rows)||!rows.length)return hits;
  const queries=[];
  const seen=new Set();
  for(const row of rows){
   const cacheKey=preparedItemCacheKey(row?.id,row?.name);
   if(!cacheKey||seen.has(cacheKey)||!Number.isSafeInteger(row?.size))continue;
   seen.add(cacheKey);
   queries.push({cacheKey,id:row.id,name:row.name,size:row.size});
  }
  if(!queries.length)return hits;
  let rawRows;
  try{
   rawRows=await new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,'readonly'),store=tx.objectStore(STORE),found=new Array(queries.length);
    let left=queries.length;
    tx.oncomplete=()=>resolve(found);
    tx.onabort=()=>reject(tx.error??Error('aborted'));
    tx.onerror=()=>{};
    queries.forEach((q,index)=>{
     const req=store.get(q.cacheKey);
     req.onsuccess=()=>{found[index]=req.result;if(!--left){/* wait for oncomplete */}};
    });
   });
  }catch{return hits;}
  const verified=await Promise.all(queries.map((q,i)=>rawRows[i]?verifyEntry(rawRows[i],q.id,q.name,q.size).catch(()=>null):null));
  queries.forEach((q,i)=>{if(verified[i])hits.set(q.cacheKey,verified[i]);});
  return hits;
 }

 async function putMany(entries,activeCacheKeys=null){
  if(closed)return false;
  const valid=[];
  for(const entry of entries??[]){
   const cacheKey=preparedItemCacheKey(entry?.id,entry?.name);
   if(!cacheKey||!validPreparedShape(entry))continue;
   const resources=entry.resources.map(r=>({type:r.type,name:r.name,language:r.language,bytes:new Uint8Array(r.bytes)}));
   const record={cacheKey,id:entry.id,name:entry.name,size:entry.size,info:{...entry.info},resources,fallback:[...entry.fallback]};
   valid.push(record);
  }
  if(!valid.length&&!(activeCacheKeys instanceof Set))return false;
  try{
   await Promise.all(valid.map(async record=>{record.sum=await preparedItemDigest(record);}));
   if(closed)return false;
   await new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);
    tx.oncomplete=()=>resolve(true);
    tx.onabort=()=>reject(tx.error??Error('aborted'));
    tx.onerror=()=>{};
    if(activeCacheKeys instanceof Set&&(typeof store.getAllKeys==='function'||typeof store.getAll==='function')){
     const req=typeof store.getAllKeys==='function'?store.getAllKeys():store.getAll();
     req.onsuccess=()=>{
      for(const item of req.result??[]){
       const key=typeof item==='string'?item:item?.cacheKey;
       if(typeof key==='string'&&!activeCacheKeys.has(key))store.delete(key);
      }
      for(const record of valid)store.put(record);
     };
    }else{
     for(const record of valid)store.put(record);
    }
   });
   return true;
  }catch{return false;}
 }

 return Object.freeze({getMany,putMany,close});
}
