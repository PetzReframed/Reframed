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
function browserPacketCacheStorage(){try{return globalThis.caches;}catch{return null;}}
// Checked transfer of manifest-listed files below base, with shared progress.
// Headers have 60 seconds; packet bodies have 10 minutes for large downloads
// on slower connections. XHR also rejects 60 seconds without body progress;
// fetch fallback bodies use the overall deadline. At most three attempts.
function createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files,clock=globalThis,cacheStorage,keepFiles}){
 const xhr=fetchImpl===undefined&&typeof XMLHttpRequest==='function';fetchImpl??=fetch;
 const aborted=()=>signal?.reason??new DOMException('Native application resource loading was aborted.','AbortError');
 const transient=message=>Object.assign(Error(message),{retryable:true});
 const statusError=status=>Object.assign(Error(`Cannot load native application resources (${status}).`),{retryable:status===408||status===429||(status>=500&&status<=599)});
 const checkAbort=()=>{if(signal?.aborted)throw aborted();};
 async function attempt(work){
  checkAbort();const controller=new AbortController();let timer,onAbort,beginBody;
  try{
   return await Promise.race([new Promise((resolve,reject)=>{
    onAbort=()=>{controller.abort(aborted());reject(aborted());};signal?.addEventListener('abort',onAbort,{once:true});
    let bodyStarted=false;
    const deadline=(ms,phase)=>{clock.clearTimeout(timer);timer=clock.setTimeout(()=>{const error=transient(`Native application resource ${phase} timed out after ${ms/1000} seconds.`);controller.abort(error);reject(error);},ms);};
    beginBody=packet=>{if(!bodyStarted){bodyStarted=true;deadline(packet?600000:60000,'body');}};
    deadline(60000,'headers');
   }),Promise.resolve().then(()=>{checkAbort();return work(controller.signal,beginBody);})]);
  }finally{clock.clearTimeout(timer);signal?.removeEventListener('abort',onAbort);}
 }
 function delay(ms){
  checkAbort();return new Promise((resolve,reject)=>{
   const cleanup=()=>{clock.clearTimeout(timer);signal?.removeEventListener('abort',onAbort);};
   const onAbort=()=>{cleanup();reject(aborted());};
   const timer=clock.setTimeout(()=>{cleanup();resolve();},ms);signal?.addEventListener('abort',onAbort,{once:true});
  });
 }
 async function retry(work){
  for(let index=0;index<3;index++){
   try{return await attempt(work);}catch(error){
    checkAbort();if(error?.name==='AbortError'||!(error?.retryable===true||error instanceof TypeError))throw error;
    if(index===2)throw Error(`Cannot load native application resources after 3 attempts. Check your connection and reload. ${error.message}`,{cause:error});
    await delay(index===0?250:750);
   }
  }
 }
 const request=async(url,read,packet=false)=>retry(async(attemptSignal,beginBody)=>{const response=await fetchImpl(url,{signal:attemptSignal});if(!response.ok)throw statusError(response.status);beginBody(packet);return read(response);});
 const progress={files:{done:0,count:files.length},bytes:{loaded:0,total:files.reduce((sum,entry)=>sum+entry.size,0)}};
 const report=(stage,file)=>onProgress({stage,file,files:{...progress.files},bytes:{...progress.bytes}});
 const received=new Map(),count=(entry,name,loaded)=>{loaded=Math.max(received.get(entry)??0,Math.min(loaded,entry.size));progress.bytes.loaded+=loaded-(received.get(entry)??0);received.set(entry,loaded);report('download',name);};
 const receive=(url,entry,name)=>xhr?retry((attemptSignal,beginBody)=>new Promise((resolve,reject)=>{
  const transfer=new XMLHttpRequest();transfer.responseType='arraybuffer';let idleTimer;
  const finish=(error,bytes)=>{clock.clearTimeout(idleTimer);attemptSignal.removeEventListener('abort',onAbort);transfer.onload=transfer.onerror=transfer.onabort=transfer.onprogress=transfer.onreadystatechange=null;if(error)reject(error);else resolve(bytes);};
  const onAbort=()=>{transfer.abort();};
  const activity=()=>{beginBody(true);clock.clearTimeout(idleTimer);idleTimer=clock.setTimeout(()=>{finish(transient('Native application resource body stalled for 60 seconds.'));transfer.abort();},60000);};
  transfer.onreadystatechange=()=>{if(transfer.readyState===2)activity();};
  transfer.onprogress=event=>{activity();count(entry,name,event.loaded);};
  transfer.onload=()=>{if(transfer.status<200||transfer.status>299){finish(statusError(transfer.status));return;}const bytes=transfer.response;count(entry,name,bytes.byteLength);finish(null,bytes);};
  transfer.onerror=()=>finish(transient('Cannot load native application resources (network error).'));transfer.onabort=()=>finish(attemptSignal.reason??aborted());
  transfer.open('GET',url);attemptSignal.addEventListener('abort',onAbort,{once:true});
  if(attemptSignal.aborted){finish(attemptSignal.reason??aborted());return;}
  try{transfer.send();}catch(error){finish(error);}
 })):request(url,response=>response.arrayBuffer(),true).then(bytes=>{count(entry,name,bytes.byteLength);return bytes;});
 // Browser HTTP caches may decline the large byte-table parts. Keep verified
 // content-addressed packets separately; failures never prevent network loading.
 // Native cache calls cannot be cancelled. After timeout/abort, fence their
 // continuations and stop new cache work for this transport.
 const cacheBase=new URL(base,globalThis.location?.href??'http://localhost/').href;
 let cacheDisabled=false;
 const cacheUnavailable=Symbol('cache operation ended');
 async function cacheCall(work){
  checkAbort();if(cacheDisabled)return undefined;
  let timer,onAbort,active=true;
  const guard=()=>{checkAbort();if(!active||cacheDisabled)throw cacheUnavailable;};
  try{return await Promise.race([Promise.resolve().then(()=>{guard();return work(guard);}),new Promise((resolve,reject)=>{
   timer=clock.setTimeout(()=>{active=false;cacheDisabled=true;resolve(undefined);},60000);
   onAbort=()=>{active=false;cacheDisabled=true;reject(aborted());};signal?.addEventListener('abort',onAbort,{once:true});
  })]);}catch(error){checkAbort();return undefined;}
  finally{active=false;clock.clearTimeout(timer);signal?.removeEventListener('abort',onAbort);}
 }
 let cachePromise;
 function packetCache(){
  if(!cacheStorage||cacheDisabled)return Promise.resolve(null);
  return cachePromise??=cacheCall(async guard=>{
   const cache=await cacheStorage.open('petz-native-application-packets-v1');guard();
   if(keepFiles){
    const keep=new Set(keepFiles.map(entry=>cacheBase+entry.file));
    // Remove superseded assets only from this bundle and this dedicated cache.
    for(const request of await cache.keys()){
     guard();if(request.url.startsWith(cacheBase)&&/^[a-f0-9]{64}\.(?:json|bin)$/.test(request.url.slice(cacheBase.length))&&!keep.has(request.url))await cache.delete(request);
    }
   }
   return cache;
  });
 }
 const digest=async bytes=>Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
 async function fetchChecked(entry,name){
  checkAbort();report('download',name);const cache=await packetCache(),url=cacheBase+entry.file;
  const stored=cache?await cacheCall(async guard=>{const response=await cache.match(url);guard();return response?.arrayBuffer();}):undefined;
  if(stored){
   checkAbort();if(stored.byteLength===entry.size&&await digest(stored)===entry.sha256){checkAbort();count(entry,name,stored.byteLength);report('verify',name);progress.files.done++;return stored;}
   await cacheCall(()=>cache.delete(url));
  }
  const bytes=await receive(base+entry.file,entry,name);checkAbort();
  if(bytes.byteLength!==entry.size)throw Error(`Native application resource size mismatch: ${name}.`);
  report('verify',name);const hash=await digest(bytes);checkAbort();
  if(hash!==entry.sha256)throw Error(`Native application resource checksum mismatch: ${name}.`);
  if(cache)await cacheCall(()=>cache.put(url,new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}})));
  checkAbort();progress.files.done++;return bytes;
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
export async function loadNativeApplicationPayload({manifestUrl='/api/native-application/manifest.json',fetchImpl,cryptoImpl=globalThis.crypto,signal,onProgress=()=>{},clock=globalThis,cacheStorage=browserPacketCacheStorage()}={}){
 const base=manifestUrl.slice(0,manifestUrl.lastIndexOf('/')+1);
 const manifest=await createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files:[],clock}).request(manifestUrl,response=>response.json());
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
 const transport=createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files:[manifest.strings,...parts,...manifest.entries],clock,cacheStorage,keepFiles:[manifest.strings,...parts,...manifest.entries,...scenes.flatMap(scene=>[scene.packet,scene.bytes])]}),payload={};let next=0;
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
export async function loadNativeApplicationScene(scene,{fetchImpl,cryptoImpl=globalThis.crypto,signal,onProgress=()=>{},clock=globalThis,cacheStorage=browserPacketCacheStorage()}={}){
 if(!scene||typeof scene.base!=='string'||!validFile(scene.packet)||!validFile(scene.bytes,'.bin'))throw Error('Invalid native application scene packet.');
 const transport=createTransport({base:scene.base,fetchImpl,cryptoImpl,signal,onProgress,files:[scene.packet,scene.bytes],clock,cacheStorage});
 const [packet,table]=await Promise.all([transport.read(scene.packet,scene.key),transport.fetchChecked(scene.bytes,scene.key+' data')]);
 if(!packet||typeof packet!=='object'||!packet.packets||typeof packet.packets!=='object'||!Array.isArray(packet.files)||Object.keys(packet.packets).some(key=>key!==scene.key))throw Error('Invalid native application scene packet.');
 return createRestore(null,table)(packet);
}
