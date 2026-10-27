//Resource transport ends before the synchronous native runtime starts.
const KEYS=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes'];
export async function loadNativeApplicationPayload({manifestUrl='/api/native-application/manifest.json',fetchImpl=fetch,cryptoImpl=globalThis.crypto,signal}={}){
 const request=async url=>{const response=await fetchImpl(url,{signal});if(!response.ok)throw Error(`Cannot load native application resources (${response.status}).`);return response;};
 const manifest=await(await request(manifestUrl)).json();
 if(manifest?.format!=='petz-native-application-v1'||!Array.isArray(manifest.entries)||manifest.entries.length!==KEYS.length)throw Error('Invalid native application manifest.');
 const seen=new Set();
 const validFile=(entry,extension='.json')=>entry&&Number.isSafeInteger(entry.size)&&entry.size>0&&(/^[a-f0-9]{64}$/).test(entry.sha256)&&entry.file===entry.sha256+extension;
 if(!validFile(manifest.strings))throw Error('Invalid native application string table.');
 // Bundles without a byte table (older preparations) carry all resources as base64 text.
 if(manifest.bytes!==undefined&&!validFile(manifest.bytes,'.bin'))throw Error('Invalid native application byte table.');
 for(const entry of manifest.entries){
  if(!KEYS.includes(entry?.key)||seen.has(entry.key)||!validFile(entry))throw Error('Invalid native application resource entry.');
  seen.add(entry.key);
 }
 const base=manifestUrl.slice(0,manifestUrl.lastIndexOf('/')+1),payload={};let next=0;
 async function fetchChecked(entry,name){
  const bytes=await(await request(base+entry.file)).arrayBuffer();
  if(bytes.byteLength!==entry.size)throw Error(`Native application resource size mismatch: ${name}.`);
  const hash=Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  if(hash!==entry.sha256)throw Error(`Native application resource checksum mismatch: ${name}.`);
  return bytes;
 }
 const read=async entry=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await fetchChecked(entry,entry.key??'strings')));
 const [strings,table]=await Promise.all([read(manifest.strings),manifest.bytes&&fetchChecked(manifest.bytes,'bytes')]),blobs=new Map();
 if(!strings||Array.isArray(strings)||typeof strings!=='object'||Object.entries(strings).some(([key,value])=>!(/^[a-f0-9]{64}$/).test(key)||typeof value!=='string'))throw Error('Invalid native application string table.');
 function restore(value){
  if(!value||typeof value!=='object')return value;
  if(Object.hasOwn(value,'$nativeString')){const key=value.$nativeString;if(Object.keys(value).length!==1||!Object.hasOwn(strings,key))throw Error('Missing native application resource string.');return strings[key];}
  // Each transported resource owns its buffer; repeated references share it.
  if(Object.hasOwn(value,'$nativeBytes')){
   const [offset,size]=Array.isArray(value.$nativeBytes)&&value.$nativeBytes.length===2?value.$nativeBytes:[];
   if(Object.keys(value).length!==1||!table||!Number.isSafeInteger(offset)||!Number.isSafeInteger(size)||offset<0||size<1||offset+size>table.byteLength)throw Error('Missing native application resource bytes.');
   const key=offset+':'+size;if(!blobs.has(key))blobs.set(key,new Uint8Array(table.slice(offset,offset+size)));return blobs.get(key);
  }
  for(const key of Object.keys(value))value[key]=restore(value[key]);return value;
 }
 async function worker(){
  while(next<manifest.entries.length){
   const entry=manifest.entries[next++];payload[entry.key]=restore(await read(entry));
  }
 }
 await Promise.all(Array.from({length:4},worker));return payload;
}
