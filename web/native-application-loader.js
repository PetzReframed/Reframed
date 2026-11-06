//Resource transport ends before the synchronous native runtime starts.
// onProgress receives real transport events for the page's loading display:
// {stage:'download'|'verify',file,files:{done,count},bytes:{loaded,total}}.
// Without an injected fetchImpl, packet bodies use XMLHttpRequest progress
// events. (A fetch body stream read to its end can still be reported as an
// aborted request by Chromium.) An injected fetchImpl reports whole files.
// Scene packets added after the original set; a bundle prepared before a scene
// was added still loads, without that scene in the Area catalog.
const SCENE_KEYS=['kitchen','arabia','backYard','asianTemple','fantasyCastle','beach','salon','hauntedMansion','southSeas','snowScene','circus','wildWest','miniGames','scarabCrunch','mrBonez','mrKnight','obstacleCourse','garments','bunnyLooks'];
const KEYS=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes'];
const validFile=(entry,extension='.json')=>entry&&Number.isSafeInteger(entry.size)&&entry.size>0&&(/^[a-f0-9]{64}$/).test(entry.sha256)&&entry.file===entry.sha256+extension;
// The byte table is {size,parts}, its files in order, or one file (older preparations); null if invalid.
const byteParts=bytes=>bytes===undefined?[]:validFile(bytes,'.bin')?[bytes]:Array.isArray(bytes?.parts)&&bytes.parts.length>0&&bytes.parts.every(part=>validFile(part,'.bin'))&&bytes.parts.reduce((sum,part)=>sum+part.size,0)===bytes.size?bytes.parts:null;
// Checked transfer of manifest-listed files below base, with shared progress.
function createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files}){
 const xhr=fetchImpl===undefined&&typeof XMLHttpRequest==='function';fetchImpl??=fetch;
 const request=async url=>{const response=await fetchImpl(url,{signal});if(!response.ok)throw Error(`Cannot load native application resources (${response.status}).`);return response;};
 const progress={files:{done:0,count:files.length},bytes:{loaded:0,total:files.reduce((sum,entry)=>sum+entry.size,0)}};
 const report=(stage,file)=>onProgress({stage,file,files:{...progress.files},bytes:{...progress.bytes}});
 const received=new Map(),count=(entry,name,loaded)=>{loaded=Math.min(loaded,entry.size);progress.bytes.loaded+=loaded-(received.get(entry)??0);received.set(entry,loaded);report('download',name);};
 const receive=(url,entry,name)=>xhr?new Promise((resolve,reject)=>{
  const transfer=new XMLHttpRequest();transfer.responseType='arraybuffer';
  transfer.onprogress=event=>count(entry,name,event.loaded);
  transfer.onload=()=>{if(transfer.status<200||transfer.status>299){reject(Error(`Cannot load native application resources (${transfer.status}).`));return;}count(entry,name,transfer.response.byteLength);resolve(transfer.response);};
  transfer.onerror=()=>reject(Error('Cannot load native application resources (network error).'));transfer.onabort=()=>reject(signal?.reason??Error('Native application resource loading was aborted.'));
  signal?.addEventListener('abort',()=>transfer.abort(),{once:true});transfer.open('GET',url);transfer.send();
 }):request(url).then(response=>response.arrayBuffer()).then(bytes=>{count(entry,name,bytes.byteLength);return bytes;});
 async function fetchChecked(entry,name){
  report('download',name);const bytes=await receive(base+entry.file,entry,name);
  if(bytes.byteLength!==entry.size)throw Error(`Native application resource size mismatch: ${name}.`);
  report('verify',name);const hash=Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  if(hash!==entry.sha256)throw Error(`Native application resource checksum mismatch: ${name}.`);
  progress.files.done++;return bytes;
 }
 const read=async(entry,name)=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await fetchChecked(entry,name)));
 return{request,fetchChecked,read};
}
// Restores shared strings and transported bytes inside one packet tree.
function createRestore(strings,table){
 const blobs=new Map();
 return function restore(value){
  if(!value||typeof value!=='object')return value;
  if(Object.hasOwn(value,'$nativeString')){const key=value.$nativeString;if(Object.keys(value).length!==1||!strings||!Object.hasOwn(strings,key))throw Error('Missing native application resource string.');return strings[key];}
  // Each transported resource owns its buffer; repeated references share it.
  if(Object.hasOwn(value,'$nativeBytes')){
   const [offset,size]=Array.isArray(value.$nativeBytes)&&value.$nativeBytes.length===2?value.$nativeBytes:[];
   if(Object.keys(value).length!==1||!table||!Number.isSafeInteger(offset)||!Number.isSafeInteger(size)||offset<0||size<1||offset+size>table.byteLength)throw Error('Missing native application resource bytes.');
   const key=offset+':'+size;if(!blobs.has(key))blobs.set(key,new Uint8Array(table.slice(offset,offset+size)));return blobs.get(key);
  }
  for(const key of Object.keys(value))value[key]=restore(value[key]);return value;
 };
}
// A bundle may list scene-scoped packets (manifest `scenes`): each is fetched
// when its scene is first entered. Its startup entry keeps the scene in the
// catalog; the deferred resources stay null until loadNativeApplicationScene.
// payload.scenes carries the descriptors (JSON, so a worker can receive it).
export async function loadNativeApplicationPayload({manifestUrl='/api/native-application/manifest.json',fetchImpl,cryptoImpl=globalThis.crypto,signal,onProgress=()=>{}}={}){
 const base=manifestUrl.slice(0,manifestUrl.lastIndexOf('/')+1);
 const manifest=await(await createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files:[]}).request(manifestUrl)).json();
 if(manifest?.format!=='petz-native-application-v1'||!Array.isArray(manifest.entries)||manifest.entries.length!==KEYS.length+manifest.entries.filter(e=>SCENE_KEYS.includes(e?.key)).length)throw Error('Invalid native application manifest.');
 const seen=new Set();
 if(!validFile(manifest.strings))throw Error('Invalid native application string table.');
 // Bundles without a byte table (older preparations) carry all resources as base64 text.
 const parts=byteParts(manifest.bytes);if(!parts)throw Error('Invalid native application byte table.');
 for(const entry of manifest.entries){
  if(!(KEYS.includes(entry?.key)||SCENE_KEYS.includes(entry?.key))||seen.has(entry.key)||!validFile(entry))throw Error('Invalid native application resource entry.');
  seen.add(entry.key);
 }
 // Bundles without `scenes` (prepared earlier) carry every scene at startup.
 const scenes=manifest.scenes??[],deferred=new Set();
 if(!Array.isArray(scenes))throw Error('Invalid native application scene packet.');
 for(const scene of scenes){
  if(!SCENE_KEYS.includes(scene?.key)||!seen.has(scene.key)||deferred.has(scene.key)||deferred.has(scene.container)||typeof scene.container!=='string'||!/^Area\/[ -~]+\.env$/.test(scene.container)||typeof scene.name!=='string'||!validFile(scene.packet)||!validFile(scene.bytes,'.bin'))throw Error('Invalid native application scene packet.');
  deferred.add(scene.key);deferred.add(scene.container);
 }
 const transport=createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files:[manifest.strings,...parts,...manifest.entries]}),payload={};let next=0;
 // Parts load one after another into the joined table, so $nativeBytes offsets are unchanged.
 async function byteTable(){
  if(parts.length<2)return parts.length?transport.fetchChecked(parts[0],'bytes'):undefined;
  const table=new Uint8Array(manifest.bytes.size);let at=0;
  for(const part of parts){table.set(new Uint8Array(await transport.fetchChecked(part,'bytes')),at);at+=part.size;}
  return table.buffer;
 }
 const [strings,table]=await Promise.all([transport.read(manifest.strings,'strings'),byteTable()]);
 if(!strings||Array.isArray(strings)||typeof strings!=='object'||Object.entries(strings).some(([key,value])=>!(/^[a-f0-9]{64}$/).test(key)||typeof value!=='string'))throw Error('Invalid native application string table.');
 const restore=createRestore(strings,table);
 async function worker(){
  while(next<manifest.entries.length){
   const entry=manifest.entries[next++];payload[entry.key]=restore(await transport.read(entry,entry.key));
  }
 }
 await Promise.all(Array.from({length:4},worker));
 if(scenes.length)payload.scenes=scenes.map(({key,name,container,packet,bytes})=>({key,name,container,base,packet:{...packet},bytes:{...bytes}}));
 return payload;
}
// One scene's deferred packets: {packets:{[key]:packet},files:[{path,encoded}]},
// each size and SHA-256 checked like the startup packets. Packets are immutable
// and content-addressed, so the browser cache can keep them across sessions.
export async function loadNativeApplicationScene(scene,{fetchImpl,cryptoImpl=globalThis.crypto,signal,onProgress=()=>{}}={}){
 if(!scene||typeof scene.base!=='string'||!validFile(scene.packet)||!validFile(scene.bytes,'.bin'))throw Error('Invalid native application scene packet.');
 const transport=createTransport({base:scene.base,fetchImpl,cryptoImpl,signal,onProgress,files:[scene.packet,scene.bytes]});
 const [packet,table]=await Promise.all([transport.read(scene.packet,scene.key),transport.fetchChecked(scene.bytes,scene.key+' data')]);
 if(!packet||typeof packet!=='object'||!packet.packets||typeof packet.packets!=='object'||!Array.isArray(packet.files)||Object.keys(packet.packets).some(key=>key!==scene.key))throw Error('Invalid native application scene packet.');
 return createRestore(null,table)(packet);
}
