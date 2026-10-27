//Resource transport ends before the synchronous native runtime starts.
const KEYS=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes'];
export async function loadNativeApplicationPayload({manifestUrl='/api/native-application/manifest.json',fetchImpl=fetch,cryptoImpl=globalThis.crypto,signal}={}){
 const request=async url=>{const response=await fetchImpl(url,{signal});if(!response.ok)throw Error(`Cannot load native application resources (${response.status}).`);return response;};
 const manifest=await(await request(manifestUrl)).json();
 if(manifest?.format!=='petz-native-application-v1'||!Array.isArray(manifest.entries)||manifest.entries.length!==KEYS.length)throw Error('Invalid native application manifest.');
 const seen=new Set();
 const validFile=entry=>entry&&Number.isSafeInteger(entry.size)&&entry.size>0&&(/^[a-f0-9]{64}$/).test(entry.sha256)&&entry.file===entry.sha256+'.json';
 if(!validFile(manifest.strings))throw Error('Invalid native application string table.');
 for(const entry of manifest.entries){
  if(!KEYS.includes(entry?.key)||seen.has(entry.key)||!validFile(entry))throw Error('Invalid native application resource entry.');
  seen.add(entry.key);
 }
 const base=manifestUrl.slice(0,manifestUrl.lastIndexOf('/')+1),payload={};let next=0;
 async function read(entry){
  const bytes=await(await request(base+entry.file)).arrayBuffer();
  if(bytes.byteLength!==entry.size)throw Error(`Native application resource size mismatch: ${entry.key??'strings'}.`);
  const hash=Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  if(hash!==entry.sha256)throw Error(`Native application resource checksum mismatch: ${entry.key??'strings'}.`);
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 }
 const strings=await read(manifest.strings);
 if(!strings||Array.isArray(strings)||typeof strings!=='object'||Object.entries(strings).some(([key,value])=>!(/^[a-f0-9]{64}$/).test(key)||typeof value!=='string'))throw Error('Invalid native application string table.');
 function restore(value){
  if(!value||typeof value!=='object')return value;
  if(Object.hasOwn(value,'$nativeString')){const key=value.$nativeString;if(Object.keys(value).length!==1||!Object.hasOwn(strings,key))throw Error('Missing native application resource string.');return strings[key];}
  for(const key of Object.keys(value))value[key]=restore(value[key]);return value;
 }
 async function worker(){
  while(next<manifest.entries.length){
   const entry=manifest.entries[next++];payload[entry.key]=restore(await read(entry));
  }
 }
 await Promise.all(Array.from({length:4},worker));return payload;
}
