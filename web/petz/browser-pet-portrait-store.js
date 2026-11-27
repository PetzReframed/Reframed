// A portrait can outlive its current pet filename. Native saves and clipboard
// exports retain their original DIB. Browser and worker share coverage by DIB.
const bytesInPortrait=40+108*80*3;
const bytesInMask=108*80/8;
let connection;
let pendingWrite=Promise.resolve();
function database(){
 if(!connection){
  connection=new Promise((resolve,reject)=>{
   const request=indexedDB.open('petz-portrait-coverage',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('masks');
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
    const db=request.result;
    db.onversionchange=()=>{db.close();connection=undefined;};
    resolve(db);
   };
  }).catch(error=>{connection=undefined;throw error;});
 }
 return connection;
}
async function pictureKey(dib){
 if(!(dib instanceof Uint8Array)||(dib.byteLength<bytesInPortrait||dib.byteLength>65536))return null;
 const header=new DataView(dib.buffer,dib.byteOffset,40);
 if(header.getUint32(0,true)!==40||header.getInt32(4,true)!==108||header.getInt32(8,true)!==80||
    header.getUint16(12,true)!==1||header.getUint16(14,true)!==24||header.getUint32(16,true)!==0)return null;
 const digest=await crypto.subtle.digest('SHA-256',new Uint8Array(dib));
 return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
}
async function transact(key,mask){
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('masks',mask?'readwrite':'readonly'),store=tx.objectStore('masks');
  const request=mask?store.put(mask,key):store.get(key);
  tx.oncomplete=()=>resolve(request.result);
  tx.onabort=()=>reject(tx.error??new Error('Portrait storage transaction aborted.'));
 });
}
export function flushPetPortraitCoverage(){return pendingWrite;}
export async function readPetPortraitCoverage(dibBytes){
 const pending=pendingWrite,key=await pictureKey(dibBytes);
 if(!key)return null;
 await pending;
 const mask=await transact(key,null);
 return mask instanceof Uint8Array&&mask.length===bytesInMask?mask:null;
}
export async function writePetPortraitCoverage(dibBytes,mask){
 if(!(mask instanceof Uint8Array)||mask.length!==bytesInMask)throw new TypeError('Invalid pet portrait coverage.');
 const copy=new Uint8Array(mask);
 const keyReady=pictureKey(dibBytes);
 const write=Promise.all([keyReady,pendingWrite]).then(([key])=>{
  if(!key)throw new TypeError('Invalid pet portrait DIB.');
  return transact(key,copy);
 });
 pendingWrite=write.catch(()=>{});
 await write;
}

// Storage is optional for original-game saves. Keep the current capture bound
// in memory if a browser has disabled persistent storage or is out of quota.
export function createPetPortraitStorageBridge(bind,{read=readPetPortraitCoverage,write=writePetPortraitCoverage,warn=console.warn}={}){
 const loading=new WeakMap();
 let warned=false;
 function failed(error){
  if(!warned){warned=true;warn('Petz portrait transparency could not be stored or restored.',error);}
 }
 return {
  flushPetPortraitCoverage,
  savePetPortraitCoverage(dib,coverage){write(dib,coverage).catch(failed);},
  pendingPetPortraitCoverage(handle){return loading.get(handle);},
  loadPetPortraitCoverage(dib,handle){
   if(!handle||typeof handle!=='object')return;
   const pending=read(dib).then(mask=>{
    if(loading.get(handle)!==pending)return null;
    if(mask)bind(handle,mask);
    return mask;
   }).catch(error=>{failed(error);return null;}).finally(()=>{
    if(loading.get(handle)===pending)loading.delete(handle);
   });
   loading.set(handle,pending);
  }
 };
}
