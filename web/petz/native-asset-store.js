// Load on demand (port addition, deployment setting PETZ_ASSET_DELIVERY; docs setup/assets-and-running.md).
// 'all' (the default) is the unchanged start: every byte file of the bundle before the game is made. A byte file that
// travels only as its JPEG XL form (docs formats/jpeg-xl-pictures.md, "Shipped pictures") and that a room owns is downloaded
// then but rebuilt only when its room is first entered, through the same gate as 'rooms' (store mode 'all', without
// the background queue: nothing is left to download).
// The plan: a room's byte files (its Area/<room>.env and the Petz 5 Rez.dll segments of its host and mini-game)
// are the only files that may arrive after the start; every other file is in the start set. A room's files are
// needed from the moment its Area is entered (virtual +0x70), which happens in two places only: Oberon initialize
// (the room named by the option "Oberon's Area") and the update that follows SetArea (native-world-update.js
// transitionOrPauseTask). Head rows (what initialize reads of every room: its surface map, text lists and Go To
// icon; the Salon's closet buttons, the Editor's icons) are present for every room from the start: the bundle
// carries a copy of each as a `files` row under HEADS, in the small start file '@heads'.
// 'rooms': the start loads the start set and the Family Room; the saved room is loaded before initialize and any
// other room in the update that builds it (an 'assets' task intent: the world is held, nothing is replayed). A
// row or file of a room that is not loaded cannot be read: the registry and the filesystem throw. After the start
// the other rooms' files are fetched in the background into the loader's cache (not into memory), unless the
// player's switch, the deployment (PETZ_ASSET_BACKGROUND) or a Save-Data connection says no.
// 'shadow' loads everything as 'all' does and only keeps the ledger a 'rooms' session would have: a native read
// of a row or file outside it is recorded (diagnostics().violations) and the game goes on with the real bytes.
import {openNativeApplicationBundle} from './native-application-loader.js';
export const NATIVE_ASSET_DELIVERY=Object.freeze(['all','shadow','rooms']);
// General Options > "Download rooms in the background" (rooms delivery): on unless the deployment turns it off
// or the connection asks to save data; the player's own choice is kept per browser and wins over both.
export const NATIVE_ASSET_BACKGROUND_KEY='petz-port.asset-background';
export function createNativeAssetBackgroundSetting({storage=null,fallback=true,saveData=globalThis.navigator?.connection?.saveData===true}={}){
 let chosen=null;try{chosen=storage?.getItem(NATIVE_ASSET_BACKGROUND_KEY)??null;}catch{}
 let enabled=chosen==='true'||(chosen!=='false'&&fallback===true&&!saveData);const listeners=new Set();
 return Object.freeze({get enabled(){return enabled;},set(value){value=value===true;if(value===enabled)return;enabled=value;try{storage?.setItem(NATIVE_ASSET_BACKGROUND_KEY,String(value));}catch{}for(const listener of listeners)listener(value);},subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}});
}
// Both runtime hosts create their General Options dialog on the thread that owns the room store.
export function createNativeRoomDownloads(assets,options){
 if(assets?.mode!=='rooms')return null;
 const preference=createNativeAssetBackgroundSetting(options);
 assets.setBackground(preference.enabled);
 return Object.freeze({
  snapshot:()=>assets.snapshot(),
  setBackground(value,{preview=false}={}){if(!preview)preference.set(value);assets.setBackground(value);},
  downloadAll:()=>assets.downloadAll(),
  subscribe:listener=>assets.subscribe(listener),
 });
}
// A manifest-listed file the server no longer has (404/410; the development server answers 422): a later release
// replaced the bundle and the copies kept for running sessions (deploy/bundle_retention.py) are gone too.
const gone=error=>[404,410,422].includes(error?.status);
const HEADS='C:/Petz/Resource/@heads/',PACKET_CACHE='petz-native-application-packets-v2',VERIFIED='X-Petz-Verified-Sha256';
// Packet key of each room and the packets its props or mini-game read. South Seas reuses the Beach wave.
// Scarab Crunch also reads SCARBSMOKE of the shared miniGames packet, so every mini-game room takes that segment.
const ROOM_PACKETS=Object.freeze({family:[],adoption:[],nursery:[],kitchen:[],arabia:['scarabCrunch','miniGames'],backYard:[],asianTemple:['obstacleCourse','miniGames'],fantasyCastle:['mrKnight','miniGames'],beach:[],salon:[],hauntedMansion:['mrBonez','miniGames'],southSeas:['beach'],snowScene:[],circus:[],wildWest:['miniGames'],editor:[]});
const ROOM_FILE=/^Area\/([^/]+)\.env$/,SEGMENT_FILE=/^Petz 5 Rez\.dll#(?!core$)/;
const deferrable=name=>ROOM_FILE.test(name)||SEGMENT_FILE.test(name);
// {rooms: lower-case room name -> {key,name,container,files}, deferred: the files some room owns, start: the rest}.
export function createNativeAssetPlan({files,refers}){
 const rooms=new Map(),deferred=new Set();
 for(const [key,extra] of Object.entries(ROOM_PACKETS)){
  const own=(refers[key]??[]).filter(name=>ROOM_FILE.test(name));if(own.length!==1)continue; // a bundle without this room
  const container=own[0],name=ROOM_FILE.exec(container)[1],list=[...new Set([key,...extra].flatMap(packet=>refers[packet]??[]).filter(deferrable))];
  rooms.set(name.toLowerCase(),Object.freeze({key,name,container,files:Object.freeze(list)}));for(const file of list)deferred.add(file);
 }
 return Object.freeze({rooms,deferred,start:Object.freeze(files.map(file=>file.name).filter(name=>!deferred.has(name)))});
}
const HEAD_TYPES=new Set(['SRF','TXT','6','10']);
export const nativeAssetHeadRow=(type,name)=>HEAD_TYPES.has(type)||(type==='BMP'&&name.startsWith('ICON_'))||(type==='SPR'&&(name==='CLOSETBUTTONS'||name==='ICONS'));
const rowKey=(container,type,name)=>`${String(container).toLowerCase()}|${String(type).toUpperCase()}|${String(name).toUpperCase()}`;
const pathKey=path=>String(path).split('\0')[0].replaceAll('/','\\').toLowerCase();
const unresolved=value=>Array.isArray(value?.$nativeBytes);
// The head of a room FILE (its first FILE_HEAD bytes, a `<container>|FILE|HEAD` row carried as base64 text): what
// UserAreaFindFiles::Accept 4bb290 reads of every Area\*.env. Without the row (an older bundle) shadow mode assumes it.
const FILE_HEAD=64,RESOURCE='C:/Petz/Resource/';
function fileHead(heads,container){const text=heads.get(rowKey(container,'FILE','HEAD'))?.encoded;if(text instanceof Uint8Array)return text;if(typeof text!=='string')return null;try{return Uint8Array.from(atob(text),c=>c.charCodeAt(0));}catch{return null;}}
// The head-row copies of a payload, by row; they leave payload.files (they are never mounted as files).
export function takeNativeAssetHeads(payload){
 const heads=new Map();if(!Array.isArray(payload?.files))return heads;
 payload.files=payload.files.filter(row=>{
  if(typeof row?.path!=='string'||!row.path.startsWith(HEADS))return true;
  const parts=row.path.slice(HEADS.length).split('|');if(parts.length===3)heads.set(rowKey(parts[0].replaceAll('>','/'),parts[1],parts[2]),row);return false;
 });
 return heads;
}
// Which byte file each resource row and each mounted file of a payload refers into (taken while the references are
// still unresolved: bundle.payload({partial:true}) before any byte file is loaded).
export function indexNativeAssetReferences(payload){
 const rows=new Map(),paths=new Map();
 const walk=(value,container)=>{
  if(!value||typeof value!=='object'||ArrayBuffer.isView(value))return;
  if(Array.isArray(value)){for(const item of value)walk(item,container);return;}
  if(typeof value.container==='string'&&Array.isArray(value.resources))container=value.container;
  const reference=value.encoded?.$nativeBytes;
  if(Array.isArray(reference)){if(typeof value.path==='string')paths.set(pathKey(value.path),reference[0]);else if(container!==null&&typeof value.type==='string'&&value.name!==undefined)rows.set(rowKey(container,value.type,value.name),reference[0]);}
  for(const key of Object.keys(value))if(key!=='encoded')walk(value[key],container);
 };
 for(const key of Object.keys(payload))walk(payload[key],null);
 return{rows,paths};
}
// 'rooms', after the start files are attached: every reference still unresolved must be a row of a room's module
// or a room's mounted file. A row keeps its reference aside (pending, by byte file) and is handed to its provider
// with its head copy, or null (a deferred registry row); a file is handed over as {path,size,encoded:null} (a
// deferred filesystem file: listed, never opened). Anything else unresolved is an error (the caller loads all).
// discard, when supplied by the owning loader, retires only replaced references after the whole plan validates.
export function deferNativeAssetRows(payload,heads,plan,discard=null){
 const pending=new Map(),moduleDescriptors=new WeakMap(),changes=[],fail=what=>{throw Error(`Native asset plan cannot defer ${what}.`);};
 const hold=(file,item)=>{if(!plan.deferred.has(file))fail(`a reference into ${file}`);let list=pending.get(file);if(!list)pending.set(file,list=[]);list.push(item);};
 const walk=(value,module)=>{
  if(!value||typeof value!=='object'||ArrayBuffer.isView(value))return;
  if(Array.isArray(value)){for(const item of value)walk(item,module);return;}
  if(typeof value.container==='string'&&Array.isArray(value.resources))module=value;
  if(unresolved(value.encoded)){
   const reference=value.encoded.$nativeBytes,file=reference[0];
   if(typeof value.path==='string'){if(!plan.deferred.has(file))fail(`the file ${value.path}`);const head=value.path.startsWith(RESOURCE)?fileHead(heads,value.path.slice(RESOURCE.length)):null;if(head===null)fail(`the file ${value.path} without its head`);changes.push(()=>{discard?.({sha256:value.sha256,encoded:value.encoded});value.size=reference[2];value.encoded=null;value.head=head;});}
   else{
    if(module===null||typeof value.type!=='string'||typeof value.name!=='string'||!Number.isSafeInteger(module.size)||typeof module.sha256!=='string')fail('a reference outside a module row');
    const head=heads.get(rowKey(module.container,value.type,value.name))?.encoded,keeper={sha256:value.sha256,encoded:value.encoded};
    const metadata={type:value.type,name:value.name,language:value.language,offset:value.offset,size:value.size,sha256:value.sha256,...(Object.hasOwn(value,'conversion')?{conversion:value.conversion}:{}),container:module.container};
    const copy=head instanceof Uint8Array?head:null;changes.push(()=>{if(copy!==null)discard?.(keeper);value.encoded=copy;});
    let descriptor=moduleDescriptors.get(module);
    if(!descriptor){
     descriptor=Object.freeze({container:module.container,size:module.size,sha256:module.sha256});
     moduleDescriptors.set(module,descriptor);
    }
    hold(file,{module:descriptor,metadata:Object.freeze(metadata),keeper,proven:reference.length===4&&typeof value.sha256==='string',head:copy!==null});
   }
  }
  for(const key of Object.keys(value))if(key!=='encoded')walk(value[key],module);
 };
 for(const key of Object.keys(payload))walk(payload[key],null);
 for(const change of changes)change(); // nothing was changed if anything could not be deferred
 return pending;
}
const ansi=bytes=>{const end=bytes.indexOf(0);return String.fromCharCode(...bytes.subarray(0,end<0?bytes.length:end));};
const hex=buffer=>Array.from(new Uint8Array(buffer),byte=>byte.toString(16).padStart(2,'0')).join('');
// bundle (rooms): the opened bundle {files,present,loadModules,attach}; pending: deferNativeAssetRows' result;
// heads: the head rows (shadow: which rows are heads; without any, the rule nativeAssetHeadRow).
export function createNativeAssetStore({mode,plan,index,heads=new Map(),bundle=null,pending=new Map(),present=plan.start,base='/api/native-application/',cryptoImpl=globalThis.crypto,cacheStorage=(()=>{try{return globalThis.caches;}catch{return null;}})(),clock=globalThis,events=globalThis,onStatus=()=>{},disposeBundle=null}){
 // gated: a room's files are registered when it is entered ('rooms'; 'all' for the rooms' JPEG XL forms).
 const rooms=mode==='rooms',gated=rooms||mode==='all',ledger=new Set(present),violations=[],known=new WeakMap(),installing=new Map(),controller=new AbortController(),onDevice=new Set(),lost=new Set(),listeners=new Set(),resume=[];
 let world=null,sceneName=null,register=null,registry=null,freeze=null,thaw=null,reads=0,waits=0,waited=0,gates=0,holding=0,queue=null,enabled=true,started=false,forced=false,backgroundState='idle',wanted=null,wire=null,seeded=null;
 const checkOpen=()=>{if(controller.signal.aborted)throw controller.signal.reason;};
 const notify=()=>{for(const listener of listeners)try{listener();}catch{}};
 // A pause that ends early when the browser reports a connection again, and with a rejection when the store closes.
 const backgroundRetry={},startupDelay={};
 const pause=(ms,wait=null)=>new Promise((resolve,reject)=>{
  if(controller.signal.aborted){reject(controller.signal.reason);return;}
  const clear=()=>{clock.clearTimeout(timer);controller.signal.removeEventListener('abort',stop);events.removeEventListener?.('online',end);if(wait?.end===end)delete wait.end;};
  const end=()=>{clear();resolve();},stop=()=>{clear();reject(controller.signal.reason);},timer=clock.setTimeout(end,ms);
  if(wait)wait.end=end;
  controller.signal.addEventListener('abort',stop,{once:true});events.addEventListener?.('online',end,{once:true});
 });
 const room=name=>plan.rooms.get(String(name).toLowerCase())??null;
 const resident=file=>ledger.has(file);
 const where=()=>{let tick=null,area=null;try{tick=world?.getShlGlobals?.()?.field368??null;const scene=world?.global66a820;area=scene&&sceneName?sceneName(scene):null;}catch{}return{tick,area};};
 function violation(file,what){if(violations.length<256)violations.push(Object.freeze({file,...what,...where(),stack:String(Error().stack??'').split('\n').slice(2,26).join('\n')}));}
 const headRow=resource=>heads.size?heads.has(rowKey(resource.container,resource.type,resource.name)):nativeAssetHeadRow(String(resource.type).toUpperCase(),String(resource.name).toUpperCase());
 // shadow: a native FindResource/SizeofResource/LoadResource read of row `resource` (the registry's metadata object).
 function read(resource){
  reads++;let file=known.get(resource);
  if(file===undefined){file=index.rows.get(rowKey(resource.container,resource.type,resource.name))??null;if(file!==null&&(!plan.deferred.has(file)||headRow(resource)))file=null;known.set(resource,file);}
  if(file!==null&&!ledger.has(file))violation(file,{container:resource.container,type:resource.type,name:resource.name});
 }
 function open(path,service){const file=index.paths.get(pathKey(path));if(file!==undefined&&plan.deferred.has(file)&&!ledger.has(file))violation(file,{path:pathKey(path),service});}
 // shadow, the filesystem's guard: the bytes a rooms session could read of a file now (its head; null: all of it).
 const guard={head(key){const file=index.paths.get(key);if(file===undefined||!plan.deferred.has(file)||ledger.has(file))return null;return fileHead(heads,key.slice(RESOURCE.length).replaceAll('\\','/'))?.length??FILE_HEAD;},beyond:(key,service)=>open(key,service)};
 // The application's runtime: the registry (shadow: its read observer; rooms: where arrived rows are registered),
 // the filesystem (shadow: its fopen is what CreateFile and the CRT reads go through), the world (the gate below
 // is called from the update) and freeze()/thaw(), which stop the tick clock while a gate waits.
 function bindRuntime({registry:owner,observe,register:fill,filesystem,world:game,sceneName:name,freeze:stop=null,thaw:go=null}){
  world=game;sceneName=name;registry=owner;register=fill;freeze=stop;thaw=go;
  if(!gated){
   observe(owner,read);
   // The runtime filesystem reports every accessor of a file's bytes (fopen, which CreateFile and the CRT reads go
   // through; the ifstream input past the head; fileBytes). An injected filesystem without the guard: its fopen.
   if(typeof filesystem.guardAssetFiles==='function')filesystem.guardAssetFiles(guard);
   else{const fopen=filesystem.hostServices.fopen;filesystem.hostServices.fopen=function(file,...rest){try{open(typeof file==='string'?file:ansi(file),'fopen');}catch{}return fopen.call(this,file,...rest);};}
  }
  game.nativeAssets=store;
 }
 // rooms: the rows of one arrived byte file become readable (a later registration fills a deferred row in place).
 async function install(file){
  checkOpen();
  const entries=new Map();
  for(const item of pending.get(file)??[]){
   if(item.head)continue; // already registered with its head copy
   bundle.attach(item.keeper);const bytes=item.keeper.encoded;
   if(!(bytes instanceof Uint8Array)||bytes.length!==item.metadata.size)throw Error(`Native asset row ${item.metadata.container}:${item.metadata.type}:${item.metadata.name} did not arrive with ${file}.`);
   if(!item.proven){const hash=hex(await cryptoImpl.subtle.digest('SHA-256',bytes));checkOpen();if(hash!==item.metadata.sha256)throw Error(`Native asset row ${item.metadata.container}:${item.metadata.type}:${item.metadata.name} checksum mismatch.`);}
   let entry=entries.get(item.module.container);if(!entry)entries.set(item.module.container,entry={module:item.module,resources:[]});
   entry.resources.push({metadata:item.metadata,bytes});
  }
  checkOpen();if(entries.size)register(registry,[...entries.values()]);
  pending.delete(file);ledger.add(file);
 }
 // rooms: resolves when every named file is loaded and registered. A transfer that fails is tried again for as
 // long as the store lives (2 s, then up to 30 s apart, at once when the browser is online again): the caller is
 // a held world, which must not go on without. onStatus: loading (with percent), waiting (no connection),
 // updated (the server no longer has the file: only a reload helps), ready. The background queue starts no
 // transfer meanwhile. A JPEG XL form that does not rebuild its file (Error.jxl: the loader has named the file on the
 // console) is no transfer failure: it is thrown, so the held world fails and the page reports the error.
 async function require(files,what){
  checkOpen();
  const missing=files.filter(file=>!ledger.has(file));if(!missing.length)return;
  holding++;
  try{
   for(let delay=2000;;delay=Math.min(delay*2,30000)){
    try{
     checkOpen();const names=missing.filter(file=>!bundle.present(file));
     let lastPercent=0;
     onStatus({state:'loading',room:what,files:missing.slice(),percent:0});checkOpen();
     if(names.length)await bundle.loadModules(names,{onProgress:event=>{
      if(controller.signal.aborted||!(event?.bytes?.total>0))return;
      const percent=Math.min(100,Math.floor(event.bytes.loaded*100/event.bytes.total));
      if(percent===lastPercent)return;
      lastPercent=percent;onStatus({state:'loading',room:what,files:missing.slice(),percent});
     }});
     checkOpen();
     break;
    }catch(error){if(controller.signal.aborted||error?.name==='AbortError'||error?.jxl===true)throw error;onStatus({state:gone(error)?'updated':'waiting',room:what,error:String(error?.message??error)});await pause(delay);}
   }
   for(const file of missing){checkOpen();let job=installing.get(file);if(!job){job=install(file).finally(()=>installing.delete(file));installing.set(file,job);}await job;checkOpen();}
  }finally{if(!--holding)for(const go of resume.splice(0))go();}
  onStatus({state:'ready',room:what});notify();
 }
 // Before Oberon initialize: the rooms it can enter are the Family Room (its fallback) and the saved room; a
 // name that is no room of the game is a custom playscene, an Area of the Editor's module.
 function startRooms(){
  let saved='Family Room';
  try{const handle={field0:null};if(world.regOpenKeyExA(0x80000002,'Software\\StudioMythos\\Petz 5\\4.00.00',0,0x20019,handle)===0){const out=new Uint8Array(256),count=new Uint32Array([256]);if(world.regQueryValueExA(handle.field0,"Oberon's Area",null,null,out,count)===0)saved=ansi(out)||saved;world.regCloseKey(handle.field0);}}catch{}
  return[room('Family Room'),room(saved)??room('Editor')].filter(Boolean);
 }
 function beforeInitialize(){
  const entries=startRooms(),files=[...new Set(entries.flatMap(entry=>entry.files))];
  if(!gated){for(const file of files)ledger.add(file);return undefined;}
  return require(files,entries.at(-1)?.name??null);
 }
 // The update that follows SetArea, before the old room is left: `scene` is the pending Area, `custom` whether it
 // is an Editor-class Area (a custom playscene). shadow: nothing to wait for. rooms: null when the room's files
 // are registered, else the task intent the update yields; resolve(intent) is its asynchronous answer.
 function sceneGate(scene,custom){
  const entry=custom?room('Editor'):room(sceneName(scene));if(!entry)return null;
  if(!gated){for(const file of entry.files)ledger.add(file);return null;}
  const missing=entry.files.filter(file=>!ledger.has(file));gates++;
  return missing.length?Object.freeze({kind:'assets',room:entry.name,files:Object.freeze(missing)}):null;
 }
 // rooms: what a scene will need soon (the travel command has been given): the background queue fetches it first.
 function sceneRequested(scene,custom){if(rooms)wanted=custom?room('Editor'):room(sceneName(scene));}
 async function resolve(intent){
  if(intent?.kind!=='assets'||!Array.isArray(intent.files))throw Error('Native asset store requires its own intent.');
  const started=clock.performance?.now?.()??Date.now();waits++;if(freeze)freeze();
  try{await require(intent.files,intent.room);}
  finally{waited+=(clock.performance?.now?.()??Date.now())-started;if(thaw)thaw();}
  return true;
 }
 // rooms, background: the files no gate has asked for yet are fetched one at a time into the loader's own cache
 // (bundle.prefetch: verified, not into memory), the room last asked for first, so that a later gate reads them
 // from the device. `kept`: loaded, or known to be in that cache (an earlier visit's copy is found by its
 // verified mark, asked once; without a working cache nothing is fetched ahead: it would be thrown away).
 const cacheUrl=file=>new URL(base+file,globalThis.location?.href??'http://localhost/').href;
 const kept=file=>ledger.has(file)||onDevice.has(file);
 // A file that travels as its JPEG XL form (part.jxl) is on the device as that form.
 // The browser cannot cancel CacheStorage.open or Cache.match. Stop waiting on
 // Close or the packet loader's 60-second cache deadline; only the winner
 // may inspect the result or schedule the next read.
 async function discover(read){
  checkOpen();
  let timer,onAbort;
  try{
   const stop=new Promise((_,reject)=>{
    timer=clock.setTimeout(()=>reject(new DOMException('Room cache discovery timed out.','TimeoutError')),60000);
    onAbort=()=>reject(controller.signal.reason);
    controller.signal.addEventListener('abort',onAbort,{once:true});
   });
   return await Promise.race([stop,Promise.resolve().then(()=>{checkOpen();return read();})]);
  }finally{clock.clearTimeout(timer);controller.signal.removeEventListener('abort',onAbort);}
 }
 let discoveryFailure=null,sizesRequested=false;
 const seed=()=>controller.signal.aborted?Promise.resolve(false):seeded??=(async()=>{
  try{
   if(!sizesRequested){
    sizesRequested=true;
    Promise.resolve(bundle.sizes?.()).then(value=>{if(!controller.signal.aborted&&value?.files&&typeof value.files==='object'){wire=value.files;notify();}},()=>{});
   }
   const cache=await discover(()=>cacheStorage.open(PACKET_CACHE));checkOpen();
   for(const part of bundle.files)if(plan.deferred.has(part.name)&&!kept(part.name)){
    const file=part.jxl??part,response=await discover(()=>cache.match(cacheUrl(file.file)));checkOpen();
    if(response?.headers.get(VERIFIED)===file.sha256)onDevice.add(part.name);
   }
   return true;
  }catch(error){discoveryFailure=error?.name==='TimeoutError'?'cacheTimeout':'unavailable';return false;}finally{if(!controller.signal.aborted)notify();}
 })();
 const needed=file=>!kept(file)&&!lost.has(file);
 let ordinaryOrder,ordinary;
 function next(){
  if(wanted){
   const priority=wanted.files.find(needed);
   if(priority!==undefined)return priority;
   wanted=null;
  }
  // Kept and unavailable files stay settled for this store's lifetime.
  // Retain the first unresolved file across a retry, pause or priority change.
  if(!ordinaryOrder){
   ordinaryOrder=plan.deferred.values();
   ordinary=ordinaryOrder.next();
  }
  while(!ordinary.done&&!needed(ordinary.value))ordinary=ordinaryOrder.next();
  return ordinary.done?null:ordinary.value;
 }
 // The queue runs from the game's start (startBackground) while the switch is on (setBackground; on unless told
 // otherwise), or until everything is there once "Download everything now" was pressed (downloadAll). A failure
 // is tried again 5 s to 5 min later, at once when the browser is online again; a file the server no longer has
 // is left out.
 function run(retryDiscovery=false){
  if(!rooms||controller.signal.aborted)return queue??Promise.resolve();
  if(!cacheStorage||typeof bundle.prefetch!=='function'){forced=false;backgroundState='unavailable';notify();return Promise.resolve();}
  return queue??=(async()=>{
   try{
    // A status refresh never reopens the cache. An explicit download or re-enable may retry a timeout.
    if(retryDiscovery&&discoveryFailure==='cacheTimeout'){seeded=null;discoveryFailure=null;}
    backgroundState='loading';
    const available=await seed();if(controller.signal.aborted)throw controller.signal.reason;
    if(!available){backgroundState=discoveryFailure;return;}
    for(let failures=0,file;(enabled||forced)&&(file=next())!==null;){
     if(controller.signal.aborted)throw controller.signal.reason;
     if(holding){backgroundState='paused';await new Promise(resolve=>{resume.push(resolve);notify();});continue;}
     if(bundle.canCache?.()===false){backgroundState='unavailable';return;}
     backgroundState='loading';notify();
     if(controller.signal.aborted)throw controller.signal.reason;
     try{
      const stored=await bundle.prefetch([file],{confirmStorage:true});
      if(controller.signal.aborted)throw controller.signal.reason;
      // A foreground cut can use the same bytes even when the cache is full.
      // Only the foreground ledger can count that copy once it is admitted.
      if(stored===false){backgroundState='unavailable';return;}
      onDevice.add(file);failures=0;
     }
     catch(error){
      if(controller.signal.aborted)throw error;
      if(gone(error)){lost.add(file);continue;}
      if(!enabled&&!forced)continue;
      backgroundState='retrying';
      const retry=pause(Math.min(5000*2**failures++,300000),backgroundRetry);
      notify();await retry;
     }
    }
    backgroundState=next()!==null?'off':lost.size?'updated':'complete';
   }catch{backgroundState='stopped';}
   finally{forced=false;queue=null;if(!controller.signal.aborted)notify();}
  })();
 }
 function startBackground({delay=5000}={}){
  started=true;
  if(!enabled)return Promise.resolve();
  return delay>0?pause(delay,startupDelay).then(()=>enabled?run():undefined,()=>{}):run();
 }
 function setBackground(value){
  if(enabled===(value===true))return;
  enabled=value===true;
  if(!enabled)startupDelay.end?.();
  if(!enabled&&!forced){backgroundRetry.end?.();for(const go of resume.splice(0))go();}
  notify();if(enabled&&started)void run(true);
 }
 function downloadAll(){if(controller.signal.aborted)return Promise.resolve();forced=true;const work=run(true);if(queue)notify();return work;}
 // For the options panel: bytes of the bundle's byte files on this device and in all (as they travel, when the
 // server tells: bundle.sizes(); else raw; a file with a JPEG XL form by its form), and what the queue is doing.
 let totals=null;
 function snapshot(){
  if(rooms&&cacheStorage)void seed();
  // Both sets only gain files. Queue state can change between byte updates.
  if(!totals||totals.residentCount!==ledger.size||totals.cachedCount!==onDevice.size||totals.wire!==wire){
   let loaded=0,total=0;
   for(const part of bundle?.files??[]){
    const shipped=part.jxl??part,size=wire?.[shipped.file]??shipped.size;
    total+=size;
    if(!plan.deferred.has(part.name)||kept(part.name))loaded+=size;
   }
   totals={loaded,total,residentCount:ledger.size,cachedCount:onDevice.size,wire};
  }
  const {loaded,total}=totals,complete=loaded===total,downloading=queue!==null;
  let background=backgroundState;
  if(rooms&&!downloading&&!forced){
   if(controller.signal.aborted)background='stopped';
   else if(complete)background='complete';
   else if(!cacheStorage||typeof bundle?.prefetch!=='function'||bundle.canCache?.()===false)background='unavailable';
   else if(discoveryFailure)background=discoveryFailure;
   else if(!enabled&&background==='idle')background='off';
  }
  return{loaded,total,complete,background,enabled,forced,downloading};
 }
 // Only a factory-owned bundle supplies this callback; injected/shared bundles keep their own lifetime.
 function dispose(reason=new DOMException('Native asset store was closed.','AbortError')){if(controller.signal.aborted)return;controller.abort(reason);disposeBundle?.(controller.signal.reason);for(const go of resume.splice(0))go();}
 const store=Object.freeze({mode,bindRuntime,beforeInitialize,sceneGate,sceneRequested,resolve,resident,startBackground,setBackground,downloadAll,snapshot,subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);},dispose,
  diagnostics:()=>({mode,reads,gates,waits,waitedMs:Math.round(waited),background:backgroundState,ledger:[...ledger],onDevice:[...onDevice],pending:[...pending.keys()],violations:[...violations]})});
 return store;
}
// The start's payload and, unless the delivery is 'all' with no JPEG XL form (or the bundle cannot be loaded on
// demand), its asset store. A plan that cannot defer the other rooms' rows (deferNativeAssetRows) loads every file
// instead and gives no store: an error the game recovers from, passed to onRecoveredError(error, where) (port
// addition: the page's calm report window), or to the console without one.
export async function loadNativeApplicationAssets({delivery='all',onStatus,onRecoveredError=null,startupSignal,...options}={}){
 if(!NATIVE_ASSET_DELIVERY.includes(delivery))throw Error('Invalid asset delivery setting.');
 // Own this transport through confirmed store disposal, without aborting the caller's signal.
 let ownedStore=null;
 const transport=new AbortController(),signals=[...new Set([options.signal,startupSignal].filter(Boolean))],forward=event=>{transport.abort(event.target.reason);if(event.target===options.signal)ownedStore?.dispose(event.target.reason);};
 const stopped=signals.find(signal=>signal.aborted);if(stopped)transport.abort(stopped.reason);else for(const signal of signals)signal.addEventListener('abort',forward,{once:true});
 let retained=false;
 const unlink=()=>{for(const signal of signals)signal.removeEventListener('abort',forward);},disposeBundle=reason=>{transport.abort(reason);unlink();};
 try{
 const base=(options.manifestUrl??'/api/native-application/manifest.json').replace(/[^/]*$/,'');let skipped=0,skippedFiles=0;
 // The transport's totals count every file of the manifest: the files this start leaves out are taken off.
 const onProgress=typeof options.onProgress==='function'?progress=>options.onProgress(progress?.bytes?{...progress,files:{done:progress.files.done,count:Math.max(progress.files.done,progress.files.count-skippedFiles)},bytes:{loaded:progress.bytes.loaded,total:Math.max(progress.bytes.loaded,progress.bytes.total-skipped)}}:progress):undefined;
 const bundle=await openNativeApplicationBundle({...options,signal:transport.signal,...(onProgress?{onProgress}:{})});
 if(!bundle.files.length||delivery==='all'&&!bundle.files.some(part=>part.jxl)){await bundle.loadModules();if(transport.signal.aborted)throw transport.signal.reason;const payload=bundle.payload();takeNativeAssetHeads(payload);return{payload,assets:null};}
 const payload=bundle.payload({partial:true}),heads=takeNativeAssetHeads(payload),index=indexNativeAssetReferences(payload),plan=createNativeAssetPlan(bundle);
 const everything=async()=>{skipped=0;skippedFiles=0;await bundle.loadModules();if(transport.signal.aborted)throw transport.signal.reason;bundle.attach(payload);for(const row of heads.values())bundle.attach(row);};
 if(delivery==='shadow'||!heads.size||!plan.rooms.has('family room')){await everything();if(transport.signal.aborted)throw transport.signal.reason;return{payload,assets:delivery==='shadow'?createNativeAssetStore({mode:'shadow',plan,index,heads}):null};}
 // Keep manifest order. In all-files mode the remaining room forms are
 // downloaded now, then rebuilt when the player enters the room.
 const familyFiles=new Set(plan.rooms.get('family room').files),start=[],ahead=[];
 for(const part of bundle.files){
  if(!plan.deferred.has(part.name)||familyFiles.has(part.name)||(delivery==='all'&&!part.jxl))start.push(part.name);
  else if(delivery==='all')ahead.push(part.name);
  else{skipped+=part.size;skippedFiles++;}
 }
 await Promise.all([bundle.loadModules(start),ahead.length?bundle.prefetch(ahead,{hold:true}):undefined]);bundle.attach(payload);for(const row of heads.values())bundle.attach(row);
 let pending;
 try{pending=deferNativeAssetRows(payload,heads,plan,bundle.discard);}catch(error){if(onRecoveredError)onRecoveredError(error,'asset deferral plan');else console.warn(error);await everything();if(transport.signal.aborted)throw transport.signal.reason;return{payload,assets:null};}
 if(transport.signal.aborted)throw transport.signal.reason;
 const assets=ownedStore=createNativeAssetStore({mode:delivery,plan,index,heads,bundle,pending,present:start,base,disposeBundle,...(options.cryptoImpl?{cryptoImpl:options.cryptoImpl}:{}),...(options.cacheStorage!==undefined?{cacheStorage:options.cacheStorage}:{}),...(options.clock?{clock:options.clock}:{}),...(typeof onStatus==='function'?{onStatus}:{})});
 retained=true;return{payload,assets};
 }catch(error){transport.abort(error);throw error;}
 finally{if(!retained)unlink();}
}

// Keep assets owned while imports/storage and the application constructor run in parallel.
// A successful constructor takes the store; a failed handoff cancels its load and disposes even a late result.
export async function withNativeApplicationAssets(options,construct){
 const startup=new AbortController();let assets=null;
 const loading=loadNativeApplicationAssets({...options,startupSignal:startup.signal}).then(result=>{
  assets=result.assets;if(startup.signal.aborted){assets?.dispose();throw startup.signal.reason;}return result;
 });
 try{const [,application]=await Promise.all([loading,Promise.resolve().then(()=>construct(loading))]);return application;}
 catch(error){startup.abort(error);assets?.dispose();throw error;}
}
