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
// A v2 bundle has one byte file per module, {size,files:[{name,file,size,sha256}]}; a reference names its file:
// {$nativeBytes:[name,offset,size]}, with a fourth element 1 when the builder checked that the SHA-256 of those
// bytes is the `sha256` beside the reference. null if invalid.
const byteFiles=bytes=>bytes===undefined?[]:Array.isArray(bytes?.files)&&bytes.files.length>0&&bytes.files.every(row=>validFile(row,'.bin')&&typeof row.name==='string'&&row.name.length>0)&&new Set(bytes.files.map(row=>row.name)).size===bytes.files.length&&bytes.files.reduce((sum,row)=>sum+row.size,0)===bytes.size?bytes.files:null;
// Byte files load side by side on this many connections (a browser gives one HTTP/1.1 host six; an HTTP/2 host
// multiplexes them), with at most this many bytes in flight so a phone never holds many large files at once.
const BYTE_FILE_CONNECTIONS=4,BYTES_IN_FLIGHT=48*1024*1024;
// The loader's own cache of verified files. A file is written only after its size and SHA-256 were checked, with
// that SHA-256 as a mark; a marked file of the right size is used without hashing it again (verifyStored, or
// ?verifyBundle on a page that loads on its own thread, hashes every stored file again as a diagnostic).
const PACKET_CACHE='petz-native-application-packets-v2',OLD_PACKET_CACHES=['petz-native-application-packets-v1'],VERIFIED='X-Petz-Verified-Sha256';
function storedVerification(){try{return new URLSearchParams(globalThis.location?.search??'').has('verifyBundle');}catch{return false;}}
function browserPacketCacheStorage(){try{return globalThis.caches;}catch{return null;}}
// Checked transfer of manifest-listed files below base, with shared progress.
// Headers have 60 seconds; packet bodies have 10 minutes for large downloads
// on slower connections. XHR also rejects 60 seconds without body progress;
// fetch fallback bodies use the overall deadline. At most three attempts.
function createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files,clock=globalThis,cacheStorage,keepFiles,verifyStored=false}){
 const xhr=fetchImpl===undefined&&typeof XMLHttpRequest==='function';fetchImpl??=fetch;
 const aborted=()=>signal?.reason??new DOMException('Native application resource loading was aborted.','AbortError');
 const transient=message=>Object.assign(Error(message),{retryable:true});
 const statusError=status=>Object.assign(Error(`Cannot load native application resources (${status}).`),{status,retryable:status===408||status===429||(status>=500&&status<=599)});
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
 const finished=new Set(),finish=entry=>{if(!finished.has(entry)){finished.add(entry);progress.files.done++;}};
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
 // Browser HTTP caches may decline large files and evict them at any time. Keep verified
 // content-addressed packets separately; failures never prevent network loading.
 // While that cache works, files are requested as <file>?nostore, which the server answers with
 // Cache-Control: no-store, so the HTTP cache does not keep a second copy of what this cache holds.
 // Native cache calls cannot be cancelled. After timeout/abort, fence their
 // continuations and stop new cache work for this transport.
 const cacheBase=new URL(base,globalThis.location?.href??'http://localhost/').href;
 let cacheDisabled=false,unkept=false;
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
   const cache=await cacheStorage.open(PACKET_CACHE);guard();
   // A returning player's files of an earlier bundle format are removed, not kept beside the new ones.
   for(const name of OLD_PACKET_CACHES){await cacheStorage.delete?.(name);guard();}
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
  const stored=cache?await cacheCall(async guard=>{const response=await cache.match(url);guard();return response&&{marked:response.headers.get(VERIFIED)===entry.sha256,bytes:await response.arrayBuffer()};}):undefined;
  if(stored){
   checkAbort();if(stored.marked&&stored.bytes.byteLength===entry.size&&(!verifyStored||await digest(stored.bytes)===entry.sha256)){checkAbort();count(entry,name,stored.bytes.byteLength);report('verify',name);finish(entry);return stored.bytes;}
   await cacheCall(()=>cache.delete(url));
  }
  // A server from before ?nostore refuses the query (400): its files are asked for by their plain names.
  const nostore=cache&&!cacheDisabled&&!unkept,bytes=await receive(base+entry.file+(nostore?'?nostore':''),entry,name).catch(error=>{if(!nostore||error?.status!==400)throw error;unkept=true;return receive(base+entry.file,entry,name);});checkAbort();
  if(bytes.byteLength!==entry.size)throw Error(`Native application resource size mismatch: ${name}.`);
  report('verify',name);const hash=await digest(bytes);checkAbort();
  if(hash!==entry.sha256)throw Error(`Native application resource checksum mismatch: ${name}.`);
  // A file this cache could not keep (no room) is lost to the next visit; later files go to the HTTP cache instead.
  if(cache&&await cacheCall(async()=>{await cache.put(url,new Response(bytes,{headers:{'Content-Type':'application/octet-stream',[VERIFIED]:entry.sha256}}));return true;})!==true)unkept=true;
  checkAbort();finish(entry);return bytes;
 }
 const read=async(entry,name)=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await fetchChecked(entry,name)));
 // The same counts for some of the files only (a named load): {files:{done,count},bytes:{loaded,total}}.
 const progressOf=entries=>({files:{done:entries.filter(entry=>finished.has(entry)).length,count:entries.length},bytes:{loaded:entries.reduce((sum,entry)=>sum+(received.get(entry)??0),0),total:entries.reduce((sum,entry)=>sum+entry.size,0)}});
 return{request,fetchChecked,read,progressOf};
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
export async function loadNativeApplicationPayload(options){const bundle=await openNativeApplicationBundle(options);await bundle.loadModules();return bundle.payload();}
// The same load in steps, for loading on demand: opening reads and checks the manifest, the strings and every
// packet; byte files are then fetched by name. The returned bundle has
//  files     [{name,file,size,sha256}] the byte files (v2), modules {install path:[file name,offset,size,sha256]} and
//            refers {packet key:[file names it refers into]}, all from the manifest;
//  loadModules(names) fetches the named byte files (every file when names is omitted): each file once, however
//            often it is asked for (one promise per file), verified, kept in the loader's cache; resolves when all
//            named files are in memory. A file that failed can be asked for again. loadModules(names,{onProgress})
//            also reports that load by itself: the transport's events with the counts of the named byte files only
//            (the bundle's own onProgress keeps counting every file of the manifest), the last one when all are in;
//  present(name) whether a byte file's arrays are in memory (synchronous);
//  payload({partial}) the payload: every reference becomes its array. A reference into a file that is not present
//            is an error, or with partial:true stays as it is ({$nativeBytes:[...]}) until
//  attach(value) which restores, in place, the references under value (an object or array of the payload: a
//            reference is known through its holder) whose files have arrived since, and returns value.
//  discard(value) says the references under value will never be attached: each becomes null and stops counting,
//            so its array is not cut (or is let go) unless another reference still waits for it;
//  prefetch(names) fetches and verifies the named byte files into the loader's cache without cutting their
//            arrays (a background download, useful only while that cache works; bounded like loadModules, which
//            later reads them from the cache; a file asked for by loadModules meanwhile is cut as usual);
//  sizes() what each file weighs on the wire for this browser, {coding,files:{file:bytes}} from the server's
//            <base>sizes.json (deploy/server.py, from its compression sidecars), or null when the server has none
//            to tell: the manifest's sizes are the raw ones. Nothing here needs it to load.
// An open bundle holds an array only until every reference to it is restored: after that its holders own it.
// A v1 bundle is one table: loadModules loads all of it, present answers for all of it.
export async function openNativeApplicationBundle({manifestUrl='/api/native-application/manifest.json',fetchImpl,cryptoImpl=globalThis.crypto,signal,onProgress=()=>{},clock=globalThis,cacheStorage=browserPacketCacheStorage(),verifyStored=storedVerification()}={}){
 const base=manifestUrl.slice(0,manifestUrl.lastIndexOf('/')+1);
 const manifest=await createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files:[],clock}).request(manifestUrl,response=>response.json());
 const v2=manifest?.format==='petz-native-application-v2';
 if(!(v2||manifest?.format==='petz-native-application-v1')||!Array.isArray(manifest.entries)||manifest.entries.length!==KEYS.length+manifest.entries.filter(e=>SCENE_KEYS.includes(e?.key)).length)throw Error('Invalid native application manifest.');
 const seen=new Set();
 if(!validFile(manifest.strings))throw Error('Invalid native application string table.');
 // Bundles without a byte table (older preparations) carry all resources as base64 text.
 const parts=v2?byteFiles(manifest.bytes):byteParts(manifest.bytes);if(!parts)throw Error('Invalid native application byte table.');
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
 const watchers=new Set(),transport=createTransport({base,fetchImpl,cryptoImpl,signal,onProgress:event=>{onProgress(event);for(const tell of watchers)tell(event);},files:[manifest.strings,...parts,...manifest.entries],clock,cacheStorage,verifyStored,keepFiles:[manifest.strings,...parts,...manifest.entries,...scenes.flatMap(scene=>[scene.packet,scene.bytes])]}),payload={};let next=0;
 const strings=await transport.read(manifest.strings,'strings');
 if(!strings||Array.isArray(strings)||typeof strings!=='object'||Object.entries(strings).some(([key,value])=>!(/^[a-f0-9]{64}$/).test(key)||typeof value!=='string'))throw Error('Invalid native application string table.');
 // The packets (small) load before the byte table (large), and every $nativeBytes they hold is recorded. Each
 // table part is then cut into those arrays as it arrives and let go: the table is never held whole beside its
 // copies (it was, which doubled what a start holds; a phone's browser ends a page that holds too much).
 const tableSize=parts.reduce((sum,part)=>sum+part.size,0),wanted=new Map(),named=new Map(v2?parts.map(part=>[part.name,{size:part.size,cuts:[],seen:new Set()}]):[]);
 // v2: a reference the builder marked is known by its content (the SHA-256 beside it and its size), so equal
 // resources of different byte files are one array, as they were one range of the v1 table (readers keep what
 // they decode per array); any other reference is known by its range of its file.
 const identity=(ref,parent)=>parent!==undefined&&ref.length===4&&typeof parent.sha256==='string'?'#'+parent.sha256+':'+ref[2]:ref[1]+':'+ref[2]+':'+ref[0];
 function collect(value,parent){
  if(!value||typeof value!=='object')return;
  if(v2&&Object.hasOwn(value,'$nativeBytes')){
   const ref=Array.isArray(value.$nativeBytes)?value.$nativeBytes:[],[name,offset,size]=ref,file=typeof name==='string'?named.get(name):undefined;
   if(Object.keys(value).length!==1||!(ref.length===3||(ref.length===4&&ref[3]===1))||!file||!Number.isSafeInteger(offset)||!Number.isSafeInteger(size)||offset<0||size<1||offset+size>file.size)throw Error('Missing native application resource bytes.');
   const key=identity(ref,parent);let blob=wanted.get(key);if(blob)blob.count++;else wanted.set(key,blob={size,count:1,restored:0,bytes:null});
   // The array is cut from whichever of its files arrives first.
   if(!file.seen.has(key+'@'+offset)){file.seen.add(key+'@'+offset);file.cuts.push({blob,offset});}return;
  }
  if(Object.hasOwn(value,'$nativeBytes')){
   const [offset,size]=Array.isArray(value.$nativeBytes)&&value.$nativeBytes.length===2?value.$nativeBytes:[];
   if(Object.keys(value).length!==1||!parts.length||!Number.isSafeInteger(offset)||!Number.isSafeInteger(size)||offset<0||size<1||offset+size>tableSize)throw Error('Missing native application resource bytes.');
   const key=offset+':'+size,blob=wanted.get(key);if(blob)blob.count++;else wanted.set(key,{offset,size,count:1,restored:0,bytes:null});return;
  }
  if(Object.hasOwn(value,'$nativeString'))return;
  for(const key of Object.keys(value))collect(value[key],key==='encoded'?value:undefined);
 }
 async function worker(){
  while(next<manifest.entries.length){
   const entry=manifest.entries[next++],packet=await transport.read(entry,entry.key);collect(packet);payload[entry.key]=packet;
  }
 }
 await Promise.all(Array.from({length:4},worker));
 // v2: byte files are fetched by name, each once, and cut into their arrays as they arrive; the first array that
 // is a whole file is the file itself. Large and small files take turns, so connections waiting for the answers
 // of small files do not leave the line idle.
 const byName=new Map(v2?parts.map(part=>[part.name,part]):[]),loading=new Map(),resident=new Set(),uncut=new Set(),queue=[];let active=0,flying=0,turn=false,table=null,tableReady=false;
 const pump=()=>{
  while(queue.length&&active<BYTE_FILE_CONNECTIONS){
   const large=(turn=!turn)&&(active===0||flying+queue[0].size<=BYTES_IN_FLIGHT),part=large?queue[0]:queue.at(-1);
   if(active>0&&flying+part.size>BYTES_IN_FLIGHT)break;
   if(large)queue.shift();else queue.pop();active++;flying+=part.size;const waiting=loading.get(part.name);
   transport.fetchChecked(part,'bytes').then(buffer=>{
    if(uncut.delete(part.name)){loading.delete(part.name);waiting.resolve();return;}
    let taken=false;
    for(const {blob,offset} of named.get(part.name).cuts){
     if(blob.bytes||blob.restored===blob.count)continue;const whole=!taken&&offset===0&&blob.size===buffer.byteLength;if(whole)taken=true;
     blob.bytes=whole?new Uint8Array(buffer):new Uint8Array(buffer.slice(offset,offset+blob.size));
    }
    resident.add(part.name);waiting.resolve();
   }).catch(error=>{loading.delete(part.name);uncut.delete(part.name);waiting.reject(error);}).finally(()=>{active--;flying-=part.size;pump();});
  }
 };
 // v1: each transported resource owns its buffer; one that lies across two parts is filled from both.
 async function loadTable(){
  const blobs=[...wanted.values()].sort((a,b)=>a.offset-b.offset);let start=0;
  for(const part of parts){
   const buffer=await transport.fetchChecked(part,'bytes'),end=start+part.size;let bytes=null;
   for(const blob of blobs){
    if(blob.offset>=end)break;if(blob.offset+blob.size<=start)continue;
    if(blob.offset>=start&&blob.offset+blob.size<=end){blob.bytes=new Uint8Array(buffer.slice(blob.offset-start,blob.offset-start+blob.size));continue;}
    const from=Math.max(blob.offset,start),to=Math.min(blob.offset+blob.size,end);
    (blob.bytes??=new Uint8Array(blob.size)).set((bytes??=new Uint8Array(buffer)).subarray(from-start,to-start),from-blob.offset);
   }
   start=end;
  }
  tableReady=true;
 }
 function loadModules(names,cut=true,own){
  if(!v2)return cut?table??=loadTable():Promise.resolve();
  const waits=[];
  for(const name of names??byName.keys()){
   let waiting=loading.get(name);
   if(!waiting){
    const part=byName.get(name);if(!part)throw Error(`Unknown native application byte file: ${name}.`);
    waiting={};waiting.promise=new Promise((resolve,reject)=>{waiting.resolve=resolve;waiting.reject=reject;});waiting.promise.catch(()=>{});
    loading.set(name,waiting);queue.push(part);if(!cut)uncut.add(name);
   }else if(cut)uncut.delete(name);
   waits.push(waiting.promise);
  }
  queue.sort((a,b)=>b.size-a.size);pump();const all=Promise.all(waits).then(()=>{});if(typeof own!=='function')return all;
  const list=[...(names??byName.keys())].map(name=>byName.get(name)),tell=event=>own({stage:event.stage,file:event.file,...transport.progressOf(list)});watchers.add(tell);
  return all.then(()=>{watchers.delete(tell);tell({stage:'verify',file:'bytes'});},error=>{watchers.delete(tell);throw error;});
 }
 // Restores shared strings and the cut arrays, in place; repeated references share one array.
 function restore(value,parent,partial,drop){
  if(!value||typeof value!=='object'||ArrayBuffer.isView(value))return value;
  if(Object.hasOwn(value,'$nativeString')){const key=value.$nativeString;if(Object.keys(value).length!==1||!Object.hasOwn(strings,key))throw Error('Missing native application resource string.');return strings[key];}
  if(Object.hasOwn(value,'$nativeBytes')){
   const ref=value.$nativeBytes,blob=Array.isArray(ref)?wanted.get(v2?identity(ref,parent):ref[0]+':'+ref[1]):undefined;
   if(drop){if(blob&&--blob.count===blob.restored)blob.bytes=null;return null;}
   if(!blob?.bytes){if(partial)return value;throw Error('Native application resource bytes are not loaded.');}
   const bytes=blob.bytes;if(blob.count===1)unshared.add(bytes);if(++blob.restored===blob.count)blob.bytes=null;return bytes;
  }
  // A v2 reference's fourth element: the builder checked that these bytes have the SHA-256 written beside them.
  for(const key of Object.keys(value)){const child=value[key],restored=value[key]=restore(child,key==='encoded'?value:undefined,partial,drop);if(v2&&key==='encoded'&&restored!==child&&restored instanceof Uint8Array&&child.$nativeBytes.length===4&&typeof value.sha256==='string')proven.set(restored,value.sha256);}return value;
 }
 function restored({partial=false}={}){
  for(const entry of manifest.entries)payload[entry.key]=restore(payload[entry.key],undefined,partial);
  if(scenes.length)payload.scenes=scenes.map(({key,name,container,packet,bytes})=>({key,name,container,base,packet:{...packet},bytes:{...bytes}}));
  return payload;
 }
 async function sizes(){
  let value;try{value=await transport.request(base+'sizes.json',response=>response.json());}catch(error){if(signal?.aborted)throw error;return null;}
  if(value?.format!=='petz-native-application-sizes-v1'||!['identity','gzip','br'].includes(value.coding)||!value.files||typeof value.files!=='object')return null;
  const files={};for(const entry of[manifest.strings,...parts,...manifest.entries]){const size=Object.hasOwn(value.files,entry.file)?value.files[entry.file]:undefined;if(Number.isSafeInteger(size)&&size>0&&size<=entry.size)files[entry.file]=size;}
  return{coding:value.coding,files};
 }
 return{format:manifest.format,files:v2?parts.map(({name,file,size,sha256})=>({name,file,size,sha256})):[],modules:v2&&manifest.modules&&typeof manifest.modules==='object'?manifest.modules:{},
  refers:Object.fromEntries(manifest.entries.map(entry=>[entry.key,Array.isArray(entry.refers)?[...entry.refers]:[]])),
  present:name=>v2?resident.has(name):tableReady,loadModules:(names,options)=>loadModules(names,true,options?.onProgress),prefetch:names=>loadModules(names,false),sizes,payload:restored,attach:value=>restore(value,undefined,true),discard:value=>restore(value,undefined,true,true)};
}
// The transported array at holder[key], handed over for keeps when the loaded payload refers to it from that one
// place only: the place is cleared, so nothing else can reach the array and its taker need not copy it. null for
// anything else (text, an array referred to more than once, a payload this loader did not build).
const unshared=new WeakSet();
// The SHA-256 of a transported array, when the bundle's builder checked it against the `sha256` written beside the
// array's reference: the packet that says so was itself checked against the manifest, and the byte file against its
// own SHA-256, so a reader holding that same `sha256` need not hash the array again. undefined for anything else
// (text, a copy of the array, a payload this loader did not build, a reference without the builder's mark).
const proven=new WeakMap();
export function nativeApplicationBytesProof(bytes){return bytes instanceof Uint8Array?proven.get(bytes):undefined;}
// A packet its holder has given up for keeps (the application's own start does, packet by packet, as each reader
// runs): that reader may take the packet's arrays with takeNativeApplicationBytes instead of copying them.
const spent=new WeakSet();
export function spendNativeApplicationPacket(packet){if(packet&&typeof packet==='object')spent.add(packet);return packet;}
export function nativeApplicationPacketSpent(packet){return spent.has(packet);}
export function takeNativeApplicationBytes(holder,key){
 const value=holder?.[key];if(!(value instanceof Uint8Array)||!unshared.has(value))return null;
 unshared.delete(value);holder[key]=null;return value;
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
