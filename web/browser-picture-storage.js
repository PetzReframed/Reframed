// Imported pictures are separate from native pet saves. Immutable content paths
// keep existing frames valid when another picture with the same name is chosen.
export const BROWSER_PICTURE_DATABASE='petz-native.pictures.v1';
export const BROWSER_PICTURE_ROOT='C:\\Petz\\Pictures';
export const BROWSER_PICTURE_MAX_BYTES=16*1024*1024;
export function validateBrowserPicture(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<54||bytes.length>BROWSER_PICTURE_MAX_BYTES)throw Error('Choose a BMP picture smaller than 16 MB.');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=d.getInt32(18,true),h=d.getInt32(22,true);
 if(d.getUint16(0,true)!==0x4d42||d.getUint32(14,true)!==40||d.getUint32(10,true)!==54||d.getUint32(2,true)!==bytes.length||d.getUint16(26,true)!==1||d.getUint16(28,true)!==24||d.getUint32(30,true)!==0||w<=0||h<=0||w>4096||h>4096||w*h>4194304||w%4||54+w*h*3!==bytes.length)throw Error('The picture is not a supported normalized BMP.');
 return{width:w,height:h};
}
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
export async function openBrowserPictureStorage({name=BROWSER_PICTURE_DATABASE,indexedDB=globalThis.indexedDB}={}){
 if(!indexedDB)throw Error('Picture storage requires IndexedDB.');
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);let failed=false;r.onupgradeneeded=()=>{if(failed)r.transaction.abort();else r.result.createObjectStore('pictures',{keyPath:'id'});};r.onerror=()=>reject(r.error);r.onblocked=()=>{failed=true;reject(Error('Picture storage is blocked by another game tab.'));};r.onsuccess=()=>{if(failed)r.result.close();else resolve(r.result);};});
 let closed=false;const active=new Set();
 function transaction(mode,work){if(closed)return Promise.reject(Error('Picture storage is closed.'));return new Promise((resolve,reject)=>{const tx=db.transaction('pictures',mode);active.add(tx);let result;tx.oncomplete=()=>{active.delete(tx);resolve(result);};tx.onabort=()=>{active.delete(tx);reject(tx.error??Error('Picture storage transaction failed.'));};tx.onerror=()=>{};try{const r=work(tx.objectStore('pictures'));r.onsuccess=()=>{result=r.result;};}catch(error){tx.abort();reject(error);}});}
 function close(){if(closed)return;closed=true;for(const tx of active)tx.abort();db.close();}db.onversionchange=close;
 async function file(row){if(!row||!/^[0-9a-f]{64}$/.test(row.id)||!Number.isInteger(row.time))throw Error('Invalid stored picture.');validateBrowserPicture(row.bytes);if(await digest(row.bytes)!==row.id)throw Error('Stored picture checksum mismatch.');return{path:BROWSER_PICTURE_ROOT+'\\'+row.id+'.bmp',bytes:row.bytes.slice(),stat:{ctime:row.time,mtime:row.time}};}
 async function commit(bytes){validateBrowserPicture(bytes);const owned=bytes.slice(),id=await digest(owned),row={id,bytes:owned,time:Math.trunc(Date.now()/1000)|0};await transaction('readwrite',store=>store.put(row));return file(row);}
 async function loadFiles(){const rows=await transaction('readonly',store=>store.getAll());return Promise.all(rows.map(file));}
 return{commit,loadFiles,close};
}
