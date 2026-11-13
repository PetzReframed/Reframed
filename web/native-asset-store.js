// Load on demand (port addition, deployment setting PETZ_ASSET_DELIVERY; docs assets-and-running.md).
// 'all' (the default) is the unchanged start: every byte file of the bundle before the game is made.
// The plan: a room's byte files (its Area/<room>.env and the Petz 5 Rez.dll segments of its host and mini-game)
// are the only files that may arrive after the start; every other file is in the start set. A room's files are
// needed from the moment its Area is entered (virtual +0x70), which happens in two places only: Oberon initialize
// (the room named by the option "Oberon's Area") and the update that follows SetArea (native-world-update.js
// transitionOrPauseTask). Head rows (what initialize reads of every room: its surface map, text lists and Go To
// icon; the Salon's closet buttons, the Editor's icons) are present for every room from the start: the bundle
// carries a copy of each as a `files` row under HEADS, in the small start file '@heads'.
// 'rooms': the start loads the start set and the Family Room; the saved room is loaded before initialize and any
// other room in the update that builds it (an 'assets' task intent: the world is held, nothing is replayed). A
// row or file of a room that is not loaded cannot be read: the registry and the filesystem throw.
// 'shadow' loads everything as 'all' does and only keeps the ledger a 'rooms' session would have: a native read
// of a row or file outside it is recorded (diagnostics().violations) and the game goes on with the real bytes.
import {loadNativeApplicationPayload,openNativeApplicationBundle} from './native-application-loader.js';
// 'rooms' is implemented below and exercised by tests, but is not an accepted setting yet: a start reads the first
// DWORD of every room file (UserAreaFindFiles::Accept), which needs a head copy the bundle does not carry.
export const NATIVE_ASSET_DELIVERY=Object.freeze(['all','shadow']);
const HEADS='C:/Petz/Resource/@heads/',PACKET_CACHE='petz-native-application-packets-v2',VERIFIED='X-Petz-Verified-Sha256';
// Packet key of each room and the packets whose Petz 5 Rez.dll segments its mini-game reads (Scarab Crunch also
// reads SCARBSMOKE of the shared miniGames packet, so every mini-game room takes that segment).
const ROOM_PACKETS=Object.freeze({family:[],adoption:[],nursery:[],kitchen:[],arabia:['scarabCrunch','miniGames'],backYard:[],asianTemple:['obstacleCourse','miniGames'],fantasyCastle:['mrKnight','miniGames'],beach:[],salon:[],hauntedMansion:['mrBonez','miniGames'],southSeas:[],snowScene:[],circus:[],wildWest:['miniGames'],editor:[]});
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
export function deferNativeAssetRows(payload,heads,plan){
 const pending=new Map(),changes=[],fail=what=>{throw Error(`Native asset plan cannot defer ${what}.`);};
 const hold=(file,item)=>{if(!plan.deferred.has(file))fail(`a reference into ${file}`);let list=pending.get(file);if(!list)pending.set(file,list=[]);list.push(item);};
 const walk=(value,module)=>{
  if(!value||typeof value!=='object'||ArrayBuffer.isView(value))return;
  if(Array.isArray(value)){for(const item of value)walk(item,module);return;}
  if(typeof value.container==='string'&&Array.isArray(value.resources))module=value;
  if(unresolved(value.encoded)){
   const reference=value.encoded.$nativeBytes,file=reference[0];
   if(typeof value.path==='string'){if(!plan.deferred.has(file))fail(`the file ${value.path}`);const head=value.path.startsWith(RESOURCE)?fileHead(heads,value.path.slice(RESOURCE.length)):null;if(head===null)fail(`the file ${value.path} without its head`);changes.push(()=>{value.size=reference[2];value.encoded=null;value.head=head;});}
   else{
    if(module===null||typeof value.type!=='string'||typeof value.name!=='string'||!Number.isSafeInteger(module.size)||typeof module.sha256!=='string')fail('a reference outside a module row');
    const head=heads.get(rowKey(module.container,value.type,value.name))?.encoded,keeper={sha256:value.sha256,encoded:value.encoded};
    const metadata={type:value.type,name:value.name,language:value.language,offset:value.offset,size:value.size,sha256:value.sha256,...(Object.hasOwn(value,'conversion')?{conversion:value.conversion}:{}),container:module.container};
    const copy=head instanceof Uint8Array?head:null;changes.push(()=>{value.encoded=copy;});
    hold(file,{module:Object.freeze({container:module.container,size:module.size,sha256:module.sha256}),metadata:Object.freeze(metadata),keeper,proven:reference.length===4&&typeof value.sha256==='string',head:copy!==null});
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
export function createNativeAssetStore({mode,plan,index,heads=new Map(),bundle=null,pending=new Map(),present=plan.start,base='/api/native-application/',cryptoImpl=globalThis.crypto,fetchImpl=(...args)=>fetch(...args),cacheStorage=(()=>{try{return globalThis.caches;}catch{return null;}})(),clock=globalThis,onStatus=()=>{}}){
 const rooms=mode==='rooms',ledger=new Set(present),violations=[],known=new WeakMap(),installing=new Map(),controller=new AbortController();
 let world=null,sceneName=null,register=null,registry=null,freeze=null,thaw=null,reads=0,waits=0,waited=0,gates=0,background=null,backgroundState='idle',wanted=null;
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
  if(!rooms){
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
  const entries=new Map();
  for(const item of pending.get(file)??[]){
   if(item.head)continue; // already registered with its head copy
   bundle.attach(item.keeper);const bytes=item.keeper.encoded;
   if(!(bytes instanceof Uint8Array)||bytes.length!==item.metadata.size)throw Error(`Native asset row ${item.metadata.container}:${item.metadata.type}:${item.metadata.name} did not arrive with ${file}.`);
   if(!item.proven&&hex(await cryptoImpl.subtle.digest('SHA-256',bytes))!==item.metadata.sha256)throw Error(`Native asset row ${item.metadata.container}:${item.metadata.type}:${item.metadata.name} checksum mismatch.`);
   let entry=entries.get(item.module.container);if(!entry)entries.set(item.module.container,entry={module:item.module,resources:[]});
   entry.resources.push({metadata:item.metadata,bytes});
  }
  if(entries.size)register(registry,[...entries.values()]);
  pending.delete(file);ledger.add(file);
 }
 // rooms: resolves when every named file is loaded and registered. A transfer that fails is tried again for as
 // long as the store lives (2 s, then up to 30 s apart): the caller is a held world, which must not go on without.
 async function require(files,what){
  const missing=files.filter(file=>!ledger.has(file));if(!missing.length)return;
  for(let delay=2000;;delay=Math.min(delay*2,30000)){
   try{onStatus({state:'loading',room:what,files:missing.slice()});await bundle.loadModules(missing.filter(file=>!bundle.present(file)));break;}
   catch(error){if(controller.signal.aborted||error?.name==='AbortError')throw error;onStatus({state:'waiting',room:what,error:String(error?.message??error)});await new Promise((resolve,reject)=>{const timer=clock.setTimeout(resolve,delay);controller.signal.addEventListener('abort',()=>{clock.clearTimeout(timer);reject(controller.signal.reason);},{once:true});});}
  }
  for(const file of missing){let job=installing.get(file);if(!job){job=install(file).finally(()=>installing.delete(file));installing.set(file,job);}await job;}
  onStatus({state:'ready',room:what});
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
  if(!rooms){for(const file of files)ledger.add(file);return undefined;}
  return require(files,entries.at(-1)?.name??null);
 }
 // The update that follows SetArea, before the old room is left: `scene` is the pending Area, `custom` whether it
 // is an Editor-class Area (a custom playscene). shadow: nothing to wait for. rooms: null when the room's files
 // are registered, else the task intent the update yields; resolve(intent) is its asynchronous answer.
 function sceneGate(scene,custom){
  const entry=custom?room('Editor'):room(sceneName(scene));if(!entry)return null;
  if(!rooms){for(const file of entry.files)ledger.add(file);return null;}
  const missing=entry.files.filter(file=>!ledger.has(file));gates++;
  return missing.length?Object.freeze({kind:'assets',room:entry.name,files:Object.freeze(missing)}):null;
 }
 // rooms: what a scene will need soon (the travel command has been given): the background queue fetches it first.
 function sceneRequested(scene,custom){if(!rooms)return;const entry=custom?room('Editor'):room(sceneName(scene));if(entry&&entry.files.some(file=>!ledger.has(file)))wanted=entry;}
 async function resolve(intent){
  if(intent?.kind!=='assets'||!Array.isArray(intent.files))throw Error('Native asset store requires its own intent.');
  const started=clock.performance?.now?.()??Date.now();waits++;if(freeze)freeze();
  try{await require(intent.files,intent.room);}
  finally{waited+=(clock.performance?.now?.()??Date.now())-started;if(thaw)thaw();}
  return true;
 }
 // rooms, background: the files no gate has asked for yet are fetched one at a time into the loader's own cache
 // (verified; not into memory), the room last asked for first, so that a later gate reads them from the device.
 const cacheUrl=file=>new URL(base+file,globalThis.location?.href??'http://localhost/').href;
 async function prefetch(part){
  const cache=await cacheStorage.open(PACKET_CACHE),url=cacheUrl(part.file),stored=await cache.match(url);
  if(stored?.headers.get(VERIFIED)===part.sha256)return false;
  let response=await fetchImpl(base+part.file+'?nostore',{signal:controller.signal});if(response.status===400)response=await fetchImpl(base+part.file,{signal:controller.signal});
  if(!response.ok)throw Error(`Cannot load native application resources (${response.status}).`);
  const bytes=await response.arrayBuffer();
  if(bytes.byteLength!==part.size||hex(await cryptoImpl.subtle.digest('SHA-256',bytes))!==part.sha256)throw Error(`Native application resource checksum mismatch: ${part.name}.`);
  await cache.put(url,new Response(bytes,{headers:{'Content-Type':'application/octet-stream',[VERIFIED]:part.sha256}}));return true;
 }
 function startBackground({delay=5000}={}){
  if(!rooms||background||!cacheStorage)return background;
  const parts=new Map(bundle.files.map(part=>[part.name,part])),done=new Set();
  const next=()=>{const order=[...(wanted?wanted.files:[]),...[...plan.rooms.values()].flatMap(entry=>entry.files)];return order.find(file=>!ledger.has(file)&&!done.has(file)&&!bundle.present(file))??null;};
  background=(async()=>{
   backgroundState='waiting';await new Promise(resolve=>clock.setTimeout(resolve,delay));
   for(let failures=0,file;!controller.signal.aborted&&(file=next())!==null;){
    backgroundState='loading';
    try{await prefetch(parts.get(file));done.add(file);failures=0;}
    catch(error){if(controller.signal.aborted)break;backgroundState='retrying';await new Promise(resolve=>clock.setTimeout(resolve,Math.min(5000*2**failures++,300000)));}
   }
   backgroundState=controller.signal.aborted?'stopped':'complete';
  })();
  return background;
 }
 function dispose(){controller.abort(new DOMException('Native asset store was closed.','AbortError'));}
 const store=Object.freeze({mode,bindRuntime,beforeInitialize,sceneGate,sceneRequested,resolve,resident,startBackground,dispose,
  diagnostics:()=>({mode,reads,gates,waits,waitedMs:Math.round(waited),background:backgroundState,ledger:[...ledger],pending:[...pending.keys()],violations:[...violations]})});
 return store;
}
// The start's payload and, unless the delivery is 'all' (or the bundle cannot be loaded on demand), its asset store.
export async function loadNativeApplicationAssets({delivery='all',onStatus,...options}={}){
 if(!NATIVE_ASSET_DELIVERY.includes(delivery)&&!(delivery==='rooms'&&options.unreleased===true))throw Error('Invalid asset delivery setting.');
 if(delivery==='all'){const payload=await loadNativeApplicationPayload(options);takeNativeAssetHeads(payload);return{payload,assets:null};}
 const base=(options.manifestUrl??'/api/native-application/manifest.json').replace(/[^/]*$/,''),sizes=new Map();let skipped=0,skippedFiles=0;
 // The transport's totals count every file of the manifest: the files this start leaves out are taken off.
 const onProgress=typeof options.onProgress==='function'?progress=>options.onProgress(progress?.bytes?{...progress,files:{done:progress.files.done,count:Math.max(progress.files.done,progress.files.count-skippedFiles)},bytes:{loaded:progress.bytes.loaded,total:Math.max(progress.bytes.loaded,progress.bytes.total-skipped)}}:progress):undefined;
 const bundle=await openNativeApplicationBundle({...options,...(onProgress?{onProgress}:{})});
 if(!bundle.files.length){await bundle.loadModules();const payload=bundle.payload();takeNativeAssetHeads(payload);return{payload,assets:null};}
 const payload=bundle.payload({partial:true}),heads=takeNativeAssetHeads(payload),index=indexNativeAssetReferences(payload),plan=createNativeAssetPlan(bundle);
 const everything=async()=>{skipped=0;skippedFiles=0;await bundle.loadModules();bundle.attach(payload);for(const row of heads.values())bundle.attach(row);};
 if(delivery==='shadow'||!heads.size||!plan.rooms.has('family room')){await everything();return{payload,assets:delivery==='shadow'?createNativeAssetStore({mode:'shadow',plan,index,heads}):null};}
 for(const part of bundle.files)sizes.set(part.name,part.size);
 const start=[...new Set([...plan.start,...plan.rooms.get('family room').files])];
 for(const [name,size] of sizes)if(!start.includes(name)){skipped+=size;skippedFiles++;}
 await bundle.loadModules(start);bundle.attach(payload);for(const row of heads.values())bundle.attach(row);
 let pending;
 try{pending=deferNativeAssetRows(payload,heads,plan);}catch(error){console.warn(error);await everything();return{payload,assets:null};}
 const assets=createNativeAssetStore({mode:'rooms',plan,index,heads,bundle,pending,present:start,base,...(options.fetchImpl?{fetchImpl:options.fetchImpl}:{}),...(options.cryptoImpl?{cryptoImpl:options.cryptoImpl}:{}),...(options.cacheStorage!==undefined?{cacheStorage:options.cacheStorage}:{}),...(typeof onStatus==='function'?{onStatus}:{})});
 return{payload,assets};
}
