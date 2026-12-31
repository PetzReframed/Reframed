//Resource transport ends before the synchronous native runtime starts.
// onProgress receives real transport events for the page's loading display:
// {stage:'download'|'verify'|'rebuild',file,files:{done,count},bytes:{loaded,total}}.
// Verification/rebuild events identify resource; rebuild also has images:{done,count}
// for completed picture packages. A checked file reports completed:true after its count advances.
// {stage:'retry',file:null,files,bytes,attempt,attempts} precedes the wait for the fourth and later attempts of a
// network error or a 502, 503 or 504, which only the start of the game has (until the bundle's first loadModules is in).
// Without an injected fetchImpl, packet bodies use XMLHttpRequest progress
// events. (A fetch body stream read to its end can still be reported as an
// aborted request by Chromium.) An injected fetchImpl reports whole files.
// Scene packets added after the original set; a bundle prepared before a scene
// was added still loads, without that scene in the Area catalog.
const SCENE_KEYS=['kitchen','arabia','backYard','asianTemple','fantasyCastle','beach','salon','hauntedMansion','southSeas','snowScene','circus','wildWest','miniGames','scarabCrunch','mrBonez','mrKnight','obstacleCourse','garments','bunnyLooks'];
const KEYS=['breeds','case','family','adoption','nursery','enchantedBox','commands','familyToys','adoptionToys','sounds','application','media','files','gotoIcons','intro','editor','suitcase','mouse','icon','ui','splash','palette','fonts','cursor','clothes'];
const HEX_DIGITS='0123456789abcdef';
const utf8Decoder=new TextDecoder('utf-8',{fatal:true});
const stringDigest=/^[a-f0-9]{64}$/;
function validStringTable(table){
 if(!table||Array.isArray(table)||typeof table!=='object')return false;
 for(const key in table){
  if(Object.hasOwn(table,key)&&(!stringDigest.test(key)||typeof table[key]!=='string'))return false;
 }
 return true;
}
const validFile=(entry,extension='.json')=>entry&&Number.isSafeInteger(entry.size)&&entry.size>0&&(/^[a-f0-9]{64}$/).test(entry.sha256)&&entry.file===entry.sha256+extension;
// The byte table is {size,parts}, its files in order, or one file (older preparations); null if invalid.
const byteParts=bytes=>bytes===undefined?[]:validFile(bytes,'.bin')?[bytes]:Array.isArray(bytes?.parts)&&bytes.parts.length>0&&bytes.parts.every(part=>validFile(part,'.bin'))&&bytes.parts.reduce((sum,part)=>sum+part.size,0)===bytes.size?bytes.parts:null;
// A v2 bundle has one byte file per module, {size,files:[{name,file,size,sha256}]}; a reference names its file:
// {$nativeBytes:[name,offset,size]}, with a fourth element 1 when the builder checked that the SHA-256 of those
// bytes is the `sha256` beside the reference. null if invalid.
// A byte file that holds pictures of the game travels only as its JPEG XL form (../shared/browser-packet-form.js; docs
// formats/jpeg-xl-pictures.md, "Shipped pictures"): its row is {name,size,sha256,jxl:{file,size,sha256}}, the size and SHA-256
// of the byte file the form rebuilds, and names no plain file (tools/petz/bundle_jxl.py).
const formOf=row=>row?.jxl??null;
const validRow=row=>(row?.jxl===undefined?validFile(row,'.bin'):row.file===undefined&&validFile(row.jxl,'.bin')&&Number.isSafeInteger(row.size)&&row.size>0&&(/^[a-f0-9]{64}$/).test(row.sha256))&&typeof row.name==='string'&&row.name.length>0;
function indexByteFiles(bytes,named){
 if(bytes===undefined)return [];
 const files=bytes?.files;
 if(!Array.isArray(files)||!files.length)return null;
 let size=0;
 for(const part of files){
  if(!validRow(part)||named.has(part.name))return null;
  named.set(part.name,{part,cuts:null});
  size+=part.size;
 }
 return size===bytes.size?files:null;
}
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
// fetch fallback bodies use the overall deadline. At most three attempts (seven for network errors and 502/503/504 while the game starts).
function createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files,clock=globalThis,cacheStorage,keepFiles,verifyStored=false,pictureKeeper=null}){
 const privateNetworkBytes=fetchImpl===undefined&&cryptoImpl===globalThis.crypto;
 const xhr=fetchImpl===undefined&&typeof XMLHttpRequest==='function';fetchImpl??=fetch;
 const aborted=()=>signal?.reason??new DOMException('Native application resource loading was aborted.','AbortError');
 const transient=message=>Object.assign(Error(message),{retryable:true});
 const statusError=status=>Object.assign(Error(`Cannot load native application resources (${status}).`),{status,retryable:status===408||status===429||(status>=500&&status<=599),away:status>=502&&status<=504});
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
 // Waits before the next attempt. Timeouts, stalls and the other retryable statuses stop after three attempts.
 // While the game starts, a server that is away (a network error: no answer at all; or its proxy's 502, 503 or
 // 504, as while the server is being replaced) gets seven, about 33 seconds of waiting; from its third failure on, a {stage:'retry',attempt,attempts} event lets the loading line
 // say so. settle() ends that: later loads (rooms) have an owner that waits and asks again by itself.
 const RETRY_WAITS=[250,750,2000,5000,10000,15000];let patient=true;
 async function retry(work){
  for(let index=0;;index++){
   try{return await attempt(work);}catch(error){
    checkAbort();if(error?.name==='AbortError'||!(error?.retryable===true||error instanceof TypeError))throw error;
    const attempts=patient&&(error?.away===true||error instanceof TypeError)?RETRY_WAITS.length+1:3;
    if(index>=attempts-1)throw Error(`Cannot load native application resources after ${index+1} attempts. Check your connection and reload. ${error.message}`,{cause:error});
    if(index>=2)onProgress({stage:'retry',file:null,files:{...progress.files},bytes:{...progress.bytes},attempt:index+2,attempts});
    await delay(RETRY_WAITS[index]);
   }
  }
 }
 const request=async(url,read,packet=false)=>retry(async(attemptSignal,beginBody)=>{
  const response=await fetchImpl(url,{signal:attemptSignal});
  // A fetch that answers after its attempt ended must not read a body or restart its deadline.
  if(attemptSignal.aborted)throw attemptSignal.reason;
  if(!response.ok)throw statusError(response.status);beginBody(packet);return read(response);
 });
 const progress={files:{done:0,count:files.length},bytes:{loaded:0,total:files.reduce((sum,entry)=>sum+entry.size,0)}};
 const observers=new Set(),finished=new Set(),received=new Map();
 function report(stage,file,details={}){
  if(signal?.aborted)return;
  const event={stage,file,files:{...progress.files},bytes:{...progress.bytes},...details};
  onProgress(event);
  for(const observer of observers)observer.tell(event);
 }
 function finish(entry,name){
  if(!finished.has(entry)){
   finished.add(entry);progress.files.done++;
   for(const observer of observers)observer.done+=observer.weights.get(entry)??0;
   report('verify',name,{resource:entry.name??name,completed:true});
  }
  checkAbort();
 }
 function count(entry,name,loaded){
  const previous=received.get(entry)??0;
  loaded=Math.max(previous,Math.min(loaded,entry.size));
  const delta=loaded-previous;
  received.set(entry,loaded);progress.bytes.loaded+=delta;
  if(delta)for(const observer of observers)observer.loaded+=delta*(observer.weights.get(entry)??0);
  report('download',name);
 }
 // scale: received bytes count as this many bytes of entry (a JPEG XL form stands for its larger byte file).
 const receive=(url,entry,name,scale=1)=>xhr?retry((attemptSignal,beginBody)=>new Promise((resolve,reject)=>{
  const transfer=new XMLHttpRequest();transfer.responseType='arraybuffer';let idleTimer;
  const finish=(error,bytes)=>{clock.clearTimeout(idleTimer);attemptSignal.removeEventListener('abort',onAbort);transfer.onload=transfer.onerror=transfer.onabort=transfer.onprogress=transfer.onreadystatechange=null;if(error)reject(error);else resolve(bytes);};
  const onAbort=()=>{transfer.abort();};
  const activity=()=>{beginBody(true);clock.clearTimeout(idleTimer);idleTimer=clock.setTimeout(()=>{finish(transient('Native application resource body stalled for 60 seconds.'));transfer.abort();},60000);};
  transfer.onreadystatechange=()=>{if(transfer.readyState===2)activity();};
  transfer.onprogress=event=>{activity();count(entry,name,Math.floor(event.loaded*scale));};
  transfer.onload=()=>{if(transfer.status<200||transfer.status>299){finish(statusError(transfer.status));return;}const bytes=transfer.response;count(entry,name,Math.floor(bytes.byteLength*scale));finish(null,bytes);};
  transfer.onerror=()=>finish(Object.assign(transient('Cannot load native application resources (network error).'),{away:true}));transfer.onabort=()=>finish(attemptSignal.reason??aborted());
  transfer.open('GET',url);attemptSignal.addEventListener('abort',onAbort,{once:true});
  if(attemptSignal.aborted){finish(attemptSignal.reason??aborted());return;}
  try{transfer.send();}catch(error){finish(error);}
 })):request(url,response=>response.arrayBuffer(),true).then(bytes=>{count(entry,name,Math.floor(bytes.byteLength*scale));return bytes;});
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
 // A full packet cache can still serve hits. Avoid making another Response copy for
 // each later file after the browser has refused a write for lack of space.
 let cacheFull=false,streamWrites=true;
 async function storeVerified(cache,url,bytes,sha256){
  if(!cache||cacheFull)return false;
  let releaseSource;
  try{return await cacheCall(async guard=>{
   if(cacheFull)return false;
   try{
    const options={headers:{'Content-Type':'application/octet-stream',[VERIFIED]:sha256}};
    let response,controller,complete=false;
    if(streamWrites&&privateNetworkBytes&&bytes instanceof ArrayBuffer&&!bytes.resizable&&bytes.byteLength>=256*1024&&typeof ReadableStream==='function'){
     // A BufferSource Response eagerly snapshots the entire packet. Only the
     // native transport owns these network bytes until this write returns.
     // Queue independent chunks on demand; the loader can then transfer the
     // original even when a timed-out cache write still holds delivered chunks.
     let source=new Uint8Array(bytes),position=0;
     releaseSource=()=>{source=null;};
     try{const stream=new ReadableStream({
      start(value){controller=value;},
      pull(value){
       // A pending write outlived its deadline. Reject a late pull instead
       // of handing the cache a truncated packet with a verified header.
       if(!source){controller=null;value.error(new DOMException('Cache write interrupted.','AbortError'));return;}
       const end=Math.min(position+64*1024,source.length);
       value.enqueue(source.slice(position,end));position=end;
       if(end===source.length){complete=true;value.close();source=null;controller=null;}
      },
      cancel(){source=null;controller=null;}
     },{highWaterMark:0});
     const candidate=new Response(stream,options);if(candidate.body===stream)response=candidate;
     }catch{/* Older Response implementations accept only a BufferSource here. */}
     if(!response)streamWrites=false;
    }
    try{
     if(response){
      try{await cache.put(url,response);if(complete)return true;}
      catch(error){if(error?.name!=='TypeError')throw error;}
      guard();streamWrites=false;
     }
    }finally{
     // Once put has settled, erroring an abandoned reader can surface as
     // an unrelated unhandled rejection in the application worker.
     controller?.close();
    }
    await cache.put(url,new Response(bytes,options));
    return true;
   }catch(error){
    if(error?.name==='QuotaExceededError')cacheFull=true;
    throw error;
   }
  })===true;}finally{releaseSource?.();}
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
 // Transport deadlines end at receipt. Hashing and image reconstruction can
 // also stop answering: cancel the decoder and surface the resource/phase,
 // rather than leave the last verification count on screen indefinitely.
 async function verify(entry,name,phase,work){
  checkAbort();const controller=new AbortController();let timer,onAbort,alive;
  try{return await Promise.race([new Promise((resolve,reject)=>{
   const stop=error=>{controller.abort(error);reject(error);};
   onAbort=()=>stop(aborted());signal?.addEventListener('abort',onAbort,{once:true});
   alive=()=>{if(controller.signal.aborted)throw controller.signal.reason;clock.clearTimeout(timer);timer=clock.setTimeout(()=>stop(Object.assign(Error(`Native application resource ${entry.name??name}: ${phase} timed out after 120 seconds without progress.`),{name:'TimeoutError',verification:true})),120000);};alive();
  }),Promise.resolve().then(()=>{checkAbort();return work(controller.signal,alive);})]);}
  finally{clock.clearTimeout(timer);signal?.removeEventListener('abort',onAbort);}
 }
 async function matchesDigest(bytes,entry,name,expected){
  const actual=new Uint8Array(await verify(entry,name,'checksum',()=>cryptoImpl.subtle.digest('SHA-256',bytes)));
  if(actual.length!==32||expected.length!==64)return false;
  for(let i=0;i<actual.length;i++){
   const byte=actual[i];
   if(expected[i*2]!==HEX_DIGITS[byte>>>4]||expected[i*2+1]!==HEX_DIGITS[byte&15])return false;
  }
  return true;
 }
 async function readVerifiedPacket(cache,url,file,entry,name){
  const bytes=await cacheCall(async guard=>{
   const response=await cache.match(url);guard();
   if(!response)return undefined;
   // A mismarked entry needs eviction even if its body is unreadable.
   if(response.headers.get(VERIFIED)!==file.sha256)return null;
   return response.arrayBuffer();
  });
  checkAbort();
  if(bytes===undefined)return;
  if(bytes!==null&&bytes.byteLength===file.size&&(!verifyStored||await matchesDigest(bytes,entry,name,file.sha256))){
   checkAbort();return bytes;
  }
  await cacheCall(()=>cache.delete(url));
 }
 // A byte file that travels only as its JPEG XL form (docs formats/jpeg-xl-pictures.md, "Shipped pictures"): the form is taken
 // from this cache, or fetched and checked against its size and SHA-256 and kept there as it is (marked with its own
 // SHA-256), like any other file; the byte file is then rebuilt from it by the picture keeper (browser-picture-keep.js,
 // the pictures in its codec worker) and admitted only when its size and SHA-256 are the manifest's. A rebuilt file is
 // never stored: it lives in the game's memory only. A prefetch (wanted() false once the form is there) answers null;
 // with hold, a form this cache did not keep is then held in memory until the file is asked for. A form that does not
 // rebuild its file (the picture decoder does not load, a picture does not unpack, the rebuilt file is not the
 // manifest's) is an error the console names with the file (Error.jxl true): there is no other copy of the file to load.
 // warm(): the form reader and the keeper are imported while the first files download.
 // Unconsumed forms belong to this transport; listen for cancellation only while it holds any.
 const held=new Map(),clearHeld=()=>{held.clear();signal?.removeEventListener('abort',clearHeld);};let coder=null;
 const codec=()=>coder??=Promise.all([import('../shared/browser-packet-form.js'),pictureKeeper??import('../shared/browser-picture-keep.js').then(m=>m.browserPictureKeeper())]).catch(error=>{coder=null;throw error;});
 const rebuild=async(form,size,options)=>{const [{rebuildNativeApplicationJxl},keeper]=await codec();return rebuildNativeApplicationJxl(form,size,keeper,options);};
 const unusable=(entry,name,reason,cause)=>{const error=Object.assign(Error(`Native application resource ${entry.name??name}: its JPEG XL form does not rebuild the file (${reason}).`,...(cause?[{cause}]:[])),{jxl:true});console.error(error.message,...(cause?[cause]:[]));return error;};
 async function fromForm(entry,name,cache,wanted,receipt){
  const form=formOf(entry),url=cacheBase+form.file,scale=entry.size/form.size;let bytes=held.get(entry)??null,kept=false;held.delete(entry);if(!held.size)signal?.removeEventListener('abort',clearHeld);
  if(!bytes&&cache){
   bytes=await readVerifiedPacket(cache,url,form,entry,name);
   kept=Boolean(bytes);
  }
  if(!bytes){
   const nostore=cache&&!cacheDisabled&&!unkept;
   bytes=await receive(base+form.file+(nostore?'?nostore':''),entry,name,scale).catch(error=>{if(!nostore||error?.status!==400)throw error;unkept=true;return receive(base+form.file,entry,name,scale);});checkAbort();
   if(bytes.byteLength!==form.size)throw Error(`Native application resource size mismatch: ${name}.`);
   report('verify',name,{resource:entry.name??name});const verified=await matchesDigest(bytes,entry,name,form.sha256);checkAbort();
   if(!verified)throw Error(`Native application resource checksum mismatch: ${name}.`);
   kept=await storeVerified(cache,url,bytes,form.sha256);
   if(cache&&!kept)unkept=true;checkAbort();
  }
  if(receipt)receipt.stored=kept===true;
  count(entry,name,entry.size);checkAbort();if(!wanted()){if(!kept&&receipt?.hold){if(!held.size)signal?.addEventListener('abort',clearHeld,{once:true});held.set(entry,bytes);}finish(entry,name);return null;}
  report('verify',name,{resource:entry.name??name});let made;
  try{made=await verify(entry,name,'image preparation',(stop,alive)=>rebuild(new Uint8Array(bytes),entry.size,{signal:stop,onProgress:images=>{alive();report('rebuild',name,{resource:entry.name??name,images});}}));}
  catch(error){checkAbort();if(error?.name==='AbortError'||error?.verification)throw error;throw unusable(entry,name,error?.name==='TimeoutError'?'picture decoding timed out':error?.reason==='form'?'it is not a form':error?.reason?`a picture does not unpack: ${error.reason}`:'the picture decoder did not load',error);}
  checkAbort();if(made.length!==entry.size||!await matchesDigest(made,entry,name,entry.sha256))throw unusable(entry,name,'the rebuilt file is not the one the manifest names');
  checkAbort();finish(entry,name);return made.buffer;
 }
 async function fetchChecked(entry,name,wanted=()=>true,receipt=null){
  checkAbort();report('download',name);const cache=await packetCache();
  if(formOf(entry))return fromForm(entry,name,cache,wanted,receipt);
  const url=cacheBase+entry.file;
  const stored=cache?await readVerifiedPacket(cache,url,entry,entry,name):undefined;
  if(stored){
   if(receipt)receipt.stored=true;
   checkAbort();count(entry,name,stored.byteLength);report('verify',name,{resource:entry.name??name});finish(entry,name);return stored;
  }
  // A server from before ?nostore refuses the query (400): its files are asked for by their plain names.
  const nostore=cache&&!cacheDisabled&&!unkept,bytes=await receive(base+entry.file+(nostore?'?nostore':''),entry,name).catch(error=>{if(!nostore||error?.status!==400)throw error;unkept=true;return receive(base+entry.file,entry,name);});checkAbort();
  if(bytes.byteLength!==entry.size)throw Error(`Native application resource size mismatch: ${name}.`);
  report('verify',name,{resource:entry.name??name});const verified=await matchesDigest(bytes,entry,name,entry.sha256);checkAbort();
  if(!verified)throw Error(`Native application resource checksum mismatch: ${name}.`);
  // A file this cache could not keep (no room) is lost to the next visit; later files go to the HTTP cache instead.
  const kept=cache?await storeVerified(cache,url,bytes,entry.sha256):false;
  if(cache&&!kept)unkept=true;
  if(receipt)receipt.stored=kept;
  checkAbort();finish(entry,name);return bytes;
 }
 const read=async(entry,name)=>JSON.parse(utf8Decoder.decode(await fetchChecked(entry,name)));
 // Opening the application or one deferred scene requires all its packets.
 // Stop sibling reads on failure. The caller still owns its original signal.
 async function readGroup(work){
  checkAbort();
  const owner=signal,batch=new AbortController(),cancel=()=>batch.abort(owner.reason);
  owner?.addEventListener('abort',cancel,{once:true});
  signal=batch.signal;
  try{
   const result=await work();
   checkAbort();signal=owner;return result;
  }catch(error){
   batch.abort(error);
   throw error;
  }finally{owner?.removeEventListener('abort',cancel);}
 }
 // Seed from transfers already in progress. Subsequent updates only touch the file that advanced.
 function observe(weights,onUpdate){
  let count=0,total=0;
  const observer={weights,done:0,loaded:0,tell(event){
   onUpdate({...event,files:{done:observer.done,count},bytes:{loaded:observer.loaded,total}});
  }};
  for(const [entry,times] of weights){
   count+=times;total+=times*entry.size;
   if(finished.has(entry))observer.done+=times;
   observer.loaded+=times*(received.get(entry)??0);
  }
  observers.add(observer);
  return completed=>{
   observers.delete(observer);
   if(completed)observer.tell({stage:'verify',file:'bytes'});
  };
 }
 return{request,fetchChecked,read,readGroup,observe,checkAbort,settle:()=>{patient=false;},canCache:()=>!cacheFull&&!cacheDisabled,warm:()=>{codec().catch(()=>{});}};
}
// Freshly parsed JSON fields are enumerable. Check only own fields so an
// inherited property cannot invalidate or become part of a resource.
function extraReferenceField(value,marker){
 for(const key in value)if(key!==marker&&Object.hasOwn(value,key))return true;
 return false;
}
// Restores shared strings and transported bytes inside one packet tree.
function createRestore(strings,table){
 const blobs=new Map();
 return function restore(value){
  if(!value||typeof value!=='object')return value;
  if(Object.hasOwn(value,'$nativeString')){const key=value.$nativeString;if(extraReferenceField(value,'$nativeString')||!strings||!Object.hasOwn(strings,key))throw Error('Missing native application resource string.');return strings[key];}
  // Each transported resource owns its buffer; repeated references share it.
  if(Object.hasOwn(value,'$nativeBytes')){
   const [offset,size]=Array.isArray(value.$nativeBytes)&&value.$nativeBytes.length===2?value.$nativeBytes:[];
   if(extraReferenceField(value,'$nativeBytes')||!table||!Number.isSafeInteger(offset)||!Number.isSafeInteger(size)||offset<0||size<1||offset+size>table.byteLength)throw Error('Missing native application resource bytes.');
   const key=offset+':'+size;
   if(!blobs.has(key)){
    const whole=offset===0&&size===table.byteLength;
    blobs.set(key,new Uint8Array(whole?table:table.slice(offset,offset+size)));
   }
   return blobs.get(key);
  }
  if(Array.isArray(value)){
   for(let index=0;index<value.length;index++)value[index]=restore(value[index]);
  }else{
   for(const key in value)if(Object.hasOwn(value,key))value[key]=restore(value[key]);
  }
  return value;
 };
}
// A bundle may list scene-scoped packets (manifest `scenes`): each is fetched
// when its scene is first entered. Its startup entry keeps the scene in the
// catalog; the deferred resources stay null until loadNativeApplicationScene.
// payload.scenes carries the descriptors (JSON, so a worker can receive it).
export async function loadNativeApplicationPayload(options){const bundle=await openNativeApplicationBundle(options);await bundle.loadModules();return bundle.payload();}
// The same load in steps, for loading on demand: opening reads and checks the manifest, the strings and every
// packet; byte files are then fetched by name. The returned bundle has
//  files     [{name,file,size,sha256}] the byte files (v2; {name,size,sha256,jxl} for one that travels only as its
//            JPEG XL form, jxl {file,size,sha256}), modules {install path:[file name,offset,size,sha256]} and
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
//            prefetch(names,{hold:true}) also holds in memory the JPEG XL form of a file that cache did not keep;
//  sizes() what each file weighs on the wire for this browser, {coding,files:{file:bytes}} from the server's
//            <base>sizes.json (deploy/server.py, from its compression sidecars), or null when the server has none
//            to tell: the manifest's sizes are the raw ones. Nothing here needs it to load.
// An open bundle holds an array only until every reference to it is restored: after that its holders own it.
// A v1 bundle is one table: loadModules loads all of it, present answers for all of it.
// pictureKeeper (tests): what rebuilds the pictures of a JPEG XL form, browser-picture-keep.js's shared keeper by default.
// A prefetched file that travels as its JPEG XL form is kept as the form: loadModules rebuilds it when it is asked for.
export async function openNativeApplicationBundle({manifestUrl='/api/native-application/manifest.json',fetchImpl,cryptoImpl=globalThis.crypto,signal,onProgress=()=>{},clock=globalThis,cacheStorage=browserPacketCacheStorage(),verifyStored=storedVerification(),pictureKeeper=null}={}){
 const base=manifestUrl.slice(0,manifestUrl.lastIndexOf('/')+1);
 const manifest=await createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files:[],clock}).request(manifestUrl,response=>response.json());
 const v2=manifest?.format==='petz-native-application-v2';
 if(!(v2||manifest?.format==='petz-native-application-v1')||!Array.isArray(manifest.entries)||manifest.entries.length!==KEYS.length+manifest.entries.filter(e=>SCENE_KEYS.includes(e?.key)).length)throw Error('Invalid native application manifest.');
 const seen=new Set();
 if(!validFile(manifest.strings))throw Error('Invalid native application string table.');
 // Bundles without a byte table (older preparations) carry all resources as base64 text.
 const named=new Map();
 const parts=v2?indexByteFiles(manifest.bytes,named):byteParts(manifest.bytes);if(!parts)throw Error('Invalid native application byte table.');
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
 const transport=createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files:[manifest.strings,...parts,...manifest.entries],clock,cacheStorage,verifyStored,pictureKeeper,keepFiles:[manifest.strings,...parts.map(part=>formOf(part)??part),...manifest.entries,...scenes.flatMap(scene=>[scene.packet,scene.bytes])]}),payload={};
 if(parts.some(formOf))transport.warm();
 const strings=await transport.read(manifest.strings,'strings');
 if(!validStringTable(strings))throw Error('Invalid native application string table.');
 // The packets (small) load before the byte table (large), and every $nativeBytes they hold is recorded. Each
 // table part is then cut into those arrays as it arrives and let go: the table is never held whole beside its
 // copies (it was, which doubled what a start holds; a phone's browser ends a page that holds too much).
 const tableSize=parts.reduce((sum,part)=>sum+part.size,0),wanted=new Map();
 // v2: a reference the builder marked is known by its content (the SHA-256 beside it and its size), so equal
 // resources of different byte files are one array, as they were one range of the v1 table (readers keep what
 // they decode per array); any other reference is known by its range of its file.
 const identity=(ref,parent)=>parent!==undefined&&ref.length===4&&typeof parent.sha256==='string'?'#'+parent.sha256+':'+ref[2]:ref[1]+':'+ref[2]+':'+ref[0];
 function collect(value,parent){
  if(!value||typeof value!=='object')return;
  if(v2&&Object.hasOwn(value,'$nativeBytes')){
   const ref=Array.isArray(value.$nativeBytes)?value.$nativeBytes:[],[name,offset,size]=ref,file=typeof name==='string'?named.get(name):undefined;
   if(extraReferenceField(value,'$nativeBytes')||!(ref.length===3||(ref.length===4&&ref[3]===1))||!file||!Number.isSafeInteger(offset)||!Number.isSafeInteger(size)||offset<0||size<1||offset+size>file.part.size)throw Error('Missing native application resource bytes.');
   const key=identity(ref,parent);let blob=wanted.get(key);if(blob)blob.count++;else wanted.set(key,blob={size,count:1,restored:0,bytes:null});
   // The array is cut from whichever of its files arrives first.
   const cuts=file.cuts??=new Map();
   if(!cuts.has(blob))cuts.set(blob,offset);return;
  }
  if(Object.hasOwn(value,'$nativeBytes')){
   const [offset,size]=Array.isArray(value.$nativeBytes)&&value.$nativeBytes.length===2?value.$nativeBytes:[];
   if(extraReferenceField(value,'$nativeBytes')||!parts.length||!Number.isSafeInteger(offset)||!Number.isSafeInteger(size)||offset<0||size<1||offset+size>tableSize)throw Error('Missing native application resource bytes.');
   const key=offset+':'+size,blob=wanted.get(key);if(blob)blob.count++;else wanted.set(key,{offset,size,count:1,restored:0,bytes:null});return;
  }
  if(Object.hasOwn(value,'$nativeString'))return;
  if(Array.isArray(value)){
   for(let index=0;index<value.length;index++)collect(value[index]);
  }else{
   for(const key in value)if(Object.hasOwn(value,key))collect(value[key],key==='encoded'?value:undefined);
  }
 }
 let next=0;
 async function worker(){
  while(next<manifest.entries.length){
   const entry=manifest.entries[next++],packet=await transport.read(entry,entry.key);
   transport.checkAbort();collect(packet);payload[entry.key]=packet;
  }
 }
 await transport.readGroup(()=>Promise.all(Array.from({length:4},worker)));
 transport.checkAbort();
 // v2: byte files are fetched by name, each once, and cut into their arrays as they arrive; the first array that
 // is a whole file is the file itself. Large and small files take turns, so connections waiting for the answers
 // of small files do not leave the line idle.
 // A JPEG XL packet remains live while its reconstructed file is allocated.
 // Charge both buffers before starting it, including packets waiting for a codec.
 const workingBytes=part=>part.size+(part.jxl?.size??0);
 const loading=new Map(),resident=new Map(),uncut=new Set(),queue=[];let active=0,flying=0,turn=false,table=null,tableReady=false;
 const pump=()=>{
  while(queue.length&&active<BYTE_FILE_CONNECTIONS){
   const large=(turn=!turn)&&(active===0||flying+workingBytes(queue[0])<=BYTES_IN_FLIGHT),part=large?queue[0]:queue.at(-1),weight=workingBytes(part);
   if(active>0&&flying+weight>BYTES_IN_FLIGHT)break;
   if(large)queue.shift();else queue.pop();active++;flying+=weight;const waiting=loading.get(part.name);
   transport.fetchChecked(part,'bytes',()=>!uncut.has(part.name),waiting).then(async buffer=>{
    transport.checkAbort();
    if(uncut.delete(part.name)){loading.delete(part.name);waiting.resolve(waiting.stored===true);return;}
    buffer??=await transport.fetchChecked(part,'bytes',undefined,waiting); //kept as its JPEG XL form by a prefetch, and asked for since
    transport.checkAbort();
    let taken=false;
    const file=named.get(part.name);
    if(file.cuts)for(const [blob,offset] of file.cuts){
     if(blob.bytes||blob.restored===blob.count)continue;const whole=!taken&&offset===0&&blob.size===buffer.byteLength;if(whole)taken=true;
     blob.bytes=whole?new Uint8Array(buffer):new Uint8Array(buffer.slice(offset,offset+blob.size));
    }
    file.cuts=null; // The descriptor remains available for later lookups. Only successful cuts retire the ranges.
    const stored=waiting.stored===true;
    resident.set(part.name,stored);loading.delete(part.name);waiting.resolve(stored);
   }).catch(error=>{loading.delete(part.name);uncut.delete(part.name);waiting.reject(error);}).finally(()=>{active--;flying-=weight;pump();});
  }
 };
 // v1: each transported resource owns its buffer; one that lies across two parts is filled from both.
 let tablePart=0,verifiedThrough=0;
 async function loadTable(){
  const blobs=[...wanted.values()].sort((a,b)=>a.offset-b.offset);
  for(;tablePart<parts.length;tablePart++){
   const part=parts[tablePart],start=verifiedThrough;
   const buffer=await transport.fetchChecked(part,'bytes'),end=start+part.size;let bytes=null,taken=false;
   transport.checkAbort();
   for(const blob of blobs){
    if(blob.offset>=end)break;if(blob.restored===blob.count||blob.offset+blob.size<=start)continue;
    if(blob.offset>=start&&blob.offset+blob.size<=end){const whole=!taken&&blob.offset===start&&blob.size===buffer.byteLength;if(whole)taken=true;blob.bytes=whole?new Uint8Array(buffer):new Uint8Array(buffer.slice(blob.offset-start,blob.offset-start+blob.size));continue;}
    const from=Math.max(blob.offset,start),to=Math.min(blob.offset+blob.size,end);
    (blob.bytes??=new Uint8Array(blob.size)).set((bytes??=new Uint8Array(buffer)).subarray(from-start,to-start),from-blob.offset);
   }
   // A range spanning parts stays private until all bytes through its end are verified and copied.
   verifiedThrough=end;
  }
  tableReady=true;
 }
 function loadModules(names,cut=true,own,hold=false,confirmStorage=false){
  if(!v2){
   if(!cut)return Promise.resolve();
   // A progress listener can request the same table as soon as its first download starts.
   return table??=Promise.resolve().then(loadTable).catch(error=>{table=null;throw error;});
  }
  // Validate the whole request before it can queue a transfer or change an existing prefetch.
  // Reuse this array for the promises once all names have resolved.
  const batch=[],weights=typeof own==='function'?new Map():null;
  for(const name of names??named.keys()){
   const part=named.get(name)?.part;
   if(!part)throw Error(`Unknown native application byte file: ${name}.`);
   batch.push(part);
   if(weights)weights.set(part,(weights.get(part)??0)+1);
  }
  for(let i=0;i<batch.length;i++){
   const part=batch[i],name=part.name,stored=resident.get(name);
   if(stored!==undefined){batch[i]=stored;continue;}
   let waiting=loading.get(name);
   if(!waiting){
    waiting={};waiting.promise=new Promise((resolve,reject)=>{waiting.resolve=resolve;waiting.reject=reject;});waiting.promise.catch(()=>{});
    loading.set(name,waiting);queue.push(part);if(!cut)uncut.add(name);
   }else if(cut)uncut.delete(name);
   // A joining caller can request retention while this transfer's cache write is pending.
   if(hold&&uncut.has(name))waiting.hold=true;
   batch[i]=waiting.promise;
  }
  queue.sort((a,b)=>b.size-a.size);pump();const all=Promise.all(batch).then(receipts=>confirmStorage?receipts.every(stored=>stored===true):undefined);if(!weights)return all;
  const end=transport.observe(weights,own);
  return all.then(()=>end(true),error=>{end(false);throw error;});
 }
 // Restores shared strings and the cut arrays, in place; repeated references share one array.
 function restore(value,parent,partial,drop){
  if(!value||typeof value!=='object'||ArrayBuffer.isView(value))return value;
  if(Object.hasOwn(value,'$nativeString')){const key=value.$nativeString;if(!Object.prototype.propertyIsEnumerable.call(value,'$nativeString')||extraReferenceField(value,'$nativeString')||!Object.hasOwn(strings,key))throw Error('Missing native application resource string.');return strings[key];}
  if(Object.hasOwn(value,'$nativeBytes')){
   const ref=value.$nativeBytes,key=Array.isArray(ref)?(v2?identity(ref,parent):ref[0]+':'+ref[1]):null;
   const blob=wanted.get(key);
   let result=null;
   if(drop){
    if(!blob)return null;
    blob.count--;
    if(blob.count===1&&blob.restored===1&&blob.bytes)unshared.add(blob.bytes);
   }else{
    if(!blob?.bytes||(!v2&&blob.offset+blob.size>verifiedThrough)){if(partial)return value;throw Error('Native application resource bytes are not loaded.');}
    result=blob.bytes;if(blob.count===1)unshared.add(result);
    blob.restored++;
   }
   if(blob.restored===blob.count){blob.bytes=null;wanted.delete(key);}
   return result;
  }
  if(Array.isArray(value)){
   for(let index=0;index<value.length;index++)value[index]=restore(value[index],undefined,partial,drop);
   return value;
  }
  // A v2 reference's fourth element: the builder checked that these bytes have the SHA-256 written beside them.
  for(const key in value){if(!Object.hasOwn(value,key))continue;const child=value[key],restored=value[key]=restore(child,key==='encoded'?value:undefined,partial,drop);if(v2&&key==='encoded'&&restored!==child&&restored instanceof Uint8Array&&child.$nativeBytes.length===4&&typeof value.sha256==='string')proven.set(restored,value.sha256);}return value;
 }
 function restored({partial=false}={}){
  for(const entry of manifest.entries)payload[entry.key]=restore(payload[entry.key],undefined,partial);
  if(scenes.length)payload.scenes=scenes.map(({key,name,container,packet,bytes})=>({key,name,container,base,packet:{...packet},bytes:{...bytes}}));
  return payload;
 }
 async function sizes(){
  let value;try{value=await transport.request(base+'sizes.json',response=>response.json());}catch(error){if(signal?.aborted)throw error;return null;}
  if(value?.format!=='petz-native-application-sizes-v1'||!['identity','gzip','br'].includes(value.coding)||!value.files||typeof value.files!=='object')return null;
  const files={};for(const entry of[manifest.strings,...parts.map(part=>formOf(part)??part),...manifest.entries]){const size=Object.hasOwn(value.files,entry.file)?value.files[entry.file]:undefined;if(Number.isSafeInteger(size)&&size>0&&size<=entry.size)files[entry.file]=size;}
  return{coding:value.coding,files};
 }
 return{format:manifest.format,files:v2?parts.map(part=>{const {name,file,size,sha256}=part,form=formOf(part);return form?{name,size,sha256,jxl:{file:form.file,size:form.size,sha256:form.sha256}}:{name,file,size,sha256};}):[],modules:v2&&manifest.modules&&typeof manifest.modules==='object'?manifest.modules:{},
  refers:Object.fromEntries(manifest.entries.map(entry=>[entry.key,Array.isArray(entry.refers)?[...entry.refers]:[]])),
  present:name=>v2?resident.has(name):tableReady,loadModules:(names,options)=>{const loaded=loadModules(names,true,options?.onProgress);loaded.then(transport.settle,()=>{});return loaded;},prefetch:(names,options)=>loadModules(names,false,undefined,options?.hold===true,options?.confirmStorage===true),canCache:transport.canCache,sizes,payload:restored,attach:value=>restore(value,undefined,true),discard:value=>restore(value,undefined,true,true)};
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
// Inspect a possible handoff without changing retryable packet state. Its owner
// must keep the packet exclusively until it either commits the take or abandons startup.
export function uniqueNativeApplicationBytes(holder,key){
 const value=holder?.[key];return value instanceof Uint8Array&&unshared.has(value)?value:null;
}
export function takeNativeApplicationBytes(holder,key){
 const value=uniqueNativeApplicationBytes(holder,key);if(!value)return null;
 unshared.delete(value);holder[key]=null;return value;
}
// Resource providers validate all rows before offering a retirement callback.
// Before the application releases its owned payload, a failed preparation can
// retry these rows. A failure after payload release requires a fresh load.
export function stageNativeApplicationByteRows(onReady){
 if(!onReady)return null;
 const pending=[];
 return {
  snapshot(row,raw){
   if(uniqueNativeApplicationBytes(row,'encoded')!==raw||!(raw.buffer instanceof ArrayBuffer)||raw.buffer.resizable||
      raw.byteOffset!==0||raw.byteLength!==raw.buffer.byteLength)return raw.slice();
   pending.push(row,raw);return raw;
  },
  validated(){onReady(()=>{
   for(let i=0;i<pending.length;i+=2){
    const row=pending[i];if(row.encoded===pending[i+1])takeNativeApplicationBytes(row,'encoded');
   }
   pending.length=0;
  });}
 };
}
// One scene's deferred packets: {packets:{[key]:packet},files:[{path,encoded}]},
// each size and SHA-256 checked like the startup packets. Packets are immutable
// and content-addressed, so the browser cache can keep them across sessions.
export async function loadNativeApplicationScene(scene,{fetchImpl,cryptoImpl=globalThis.crypto,signal,onProgress=()=>{},clock=globalThis,cacheStorage=browserPacketCacheStorage()}={}){
 if(!scene||typeof scene.base!=='string'||!validFile(scene.packet)||!validFile(scene.bytes,'.bin'))throw Error('Invalid native application scene packet.');
 const transport=createTransport({base:scene.base,fetchImpl,cryptoImpl,signal,onProgress,files:[scene.packet,scene.bytes],clock,cacheStorage});
 async function readPacket(){
  const packet=await transport.read(scene.packet,scene.key);
  if(!packet||typeof packet!=='object'||!packet.packets||typeof packet.packets!=='object'||!Array.isArray(packet.files)||Object.keys(packet.packets).some(key=>key!==scene.key))throw Error('Invalid native application scene packet.');
  return packet;
 }
 const [packet,table]=await transport.readGroup(()=>Promise.all([readPacket(),transport.fetchChecked(scene.bytes,scene.key+' data')]));
 transport.checkAbort();
 return createRestore(null,table)(packet);
}

const cachedStockModules=new Map();
let cachedManifestPromise=null;
// Load a single verified stock PE32 module (Catz/*.cat, Dogz/*.dog, Toyz/*.toy, Clothes/*.clo) on demand for Petz 5 PE export.
export async function loadNativeStockModuleBytes(container,{manifestUrl='/api/native-application/manifest.json',fetchImpl,cryptoImpl=globalThis.crypto,signal,onProgress=()=>{},clock=globalThis,cacheStorage=browserPacketCacheStorage(),verifyStored=storedVerification(),pictureKeeper=null}={}){
 const want=String(container??'').replaceAll('\\','/').toLowerCase();
 if(!want)return null;
 const useDefaultCache=manifestUrl==='/api/native-application/manifest.json'&&fetchImpl===undefined&&pictureKeeper===null&&!signal;
 if(useDefaultCache&&cachedStockModules.has(want))return cachedStockModules.get(want);
 const base=manifestUrl.slice(0,manifestUrl.lastIndexOf('/')+1);
 const manifest=await (useDefaultCache
  ?(cachedManifestPromise??=createTransport({base,fetchImpl,cryptoImpl,onProgress,files:[],clock}).request(manifestUrl,response=>response.json()).catch(err=>{cachedManifestPromise=null;throw err;}))
  :createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files:[],clock}).request(manifestUrl,response=>response.json()));
 if(manifest?.format!=='petz-native-application-v2'||!manifest.modules||typeof manifest.modules!=='object')return null;
 const named=new Map(),parts=indexByteFiles(manifest.bytes,named);
 if(!parts)return null;
 const key=Object.keys(manifest.modules).find(k=>k.toLowerCase()===want||(!want.includes('/')&&k.toLowerCase().endsWith('/'+want)));
 const row=key?manifest.modules[key]:null;
 if(!Array.isArray(row)||row.length!==4)return null;
 const [partName,offset,size,sha256]=row,part=typeof partName==='string'?named.get(partName)?.part:null;
 if(!part||!Number.isSafeInteger(offset)||!Number.isSafeInteger(size)||offset<0||size<1||offset+size>part.size||typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256))return null;
 if(useDefaultCache&&cachedStockModules.has(key.toLowerCase()))return cachedStockModules.get(key.toLowerCase());
 const transport=createTransport({base,fetchImpl,cryptoImpl,signal,onProgress,files:[part],clock,cacheStorage,verifyStored,pictureKeeper});
 const buffer=await transport.fetchChecked(part,key);
 const slice=offset===0&&size===buffer.byteLength?new Uint8Array(buffer):new Uint8Array(buffer.slice(offset,offset+size));
 const digest=Array.from(new Uint8Array(await cryptoImpl.subtle.digest('SHA-256',slice)),b=>HEX_DIGITS[b>>>4]+HEX_DIGITS[b&15]).join('');
 if(digest!==sha256)return null;
 if(useDefaultCache){
  cachedStockModules.set(key.toLowerCase(),slice);
  cachedStockModules.set(want,slice);
 }
 return slice;
}
