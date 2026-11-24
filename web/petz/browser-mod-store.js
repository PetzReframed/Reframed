// Mods (port addition, petz/interface/mods.md): the installed-pack store. Its own IndexedDB database, apart from pets, photos,
// playscenes and uploads, on the music storage component's backend (browser-mod-music-storage.js): immutable
// pack versions, a revision counter every write compares and swaps, the active selection with its generation
// and lockfile published in one transaction with the previous selection and the retention list, and
// transaction rollback on any failure. This store adds the general validator (browser-mod-pack.js), selection
// checks (browser-mod-resolver.js), a listing without pack bytes, per-pack verification at startup, return to the
// previous selection and the explicit release of a deselected version.
import {modPortablePath,openMusicPackBackend} from './browser-mod-music-storage.js';
import {validateModPack,admitModWork,MOD_PACK_LIMITS} from './browser-mod-pack.js';
import {createModArchiveReader} from './browser-mod-archive-client.js';
import {checkModSelection,MOD_RESOLVER_LIMITS} from './browser-mod-resolver.js';
import {ModPackError} from './browser-mod-content-types.js';
import {playsceneLookupKeys} from './browser-playscene-file.js';
const MiB=1024*1024;
export const MOD_STORE_DATABASE='petz-mods.packs.v1';
export const MOD_STORE_LIMITS=Object.freeze({packs:64,installedBytes:256*MiB,selected:MOD_RESOLVER_LIMITS.packs,selectedBytes:256*MiB,selectedDecodedBytes:256*MiB});
const reject=(code,detail)=>{throw new ModPackError(code,detail);};
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const text=(value,max)=>typeof value==='string'&&value.length<=max;
const count=value=>Number.isSafeInteger(value)&&value>=0;
// Where a version came from. A local package has no catalog and its archive hash is what the player imported.
function originOf(origin){
 const o=origin??{};if(!['catalog','local'].includes(o.source)||!hex(o.packageSha256)||!count(o.packageBytes)||o.packageBytes>MOD_PACK_LIMITS.archiveBytes)reject('origin');
 if(o.source==='catalog'&&(!text(o.catalog,2048)||!o.catalog||!hex(o.catalogRevision)))reject('origin');
 return o.source==='catalog'?{source:'catalog',packageSha256:o.packageSha256,packageBytes:o.packageBytes,catalog:o.catalog,catalogRevision:o.catalogRevision}:{source:'local',packageSha256:o.packageSha256,packageBytes:o.packageBytes};
}
// What a listing shows without reading pack bytes. Kept beside the pack and compared with it whenever the pack is verified.
export function modPackSummary(pack){
 const m=pack.manifest;
 return{key:pack.key,manifestSha256:pack.manifestSha256,storedBytes:pack.storedBytes,decodedBytes:pack.decodedBytes,id:m.id,version:m.version,name:m.name.en.slice(0,200),description:m.description.en.slice(0,2000),authors:m.authors.slice(0,8).map(a=>a.name),license:m.license,categories:[...m.categories],
  dependencies:m.dependencies.map(d=>({id:d.id,version:d.version,optional:d.optional})),conflicts:[...m.conflicts],content:pack.content.map(c=>({type:c.type,target:c.target,sha256:c.sha256,...(c.type==='breeds'?{path:c.path}:{})})),preview:m.preview??null,notices:[...m.notices],engine:m.compatibility.engine,origin:originOf(pack.origin)};
}
function checkSummary(s,key){
 if(!s||s.key!==key||!hex(s.manifestSha256)||!count(s.storedBytes)||s.storedBytes<1||s.storedBytes>MOD_PACK_LIMITS.expandedBytes||!count(s.decodedBytes)||s.decodedBytes>MOD_PACK_LIMITS.decodedBytes)reject('stored-summary',String(key));
 if(!text(s.id,120)||!text(s.version,80)||s.id+'@'+s.version!==key||!text(s.name,200)||!text(s.description,2000)||!text(s.license,240)||!text(s.engine,120))reject('stored-summary',key);
 for(const [rows,max,ok]of [[s.authors,8,x=>text(x,120)],[s.categories,12,x=>text(x,40)],[s.dependencies,64,x=>x&&text(x.id,120)&&text(x.version,80)&&typeof x.optional==='boolean'],[s.conflicts,64,x=>text(x,120)],[s.content,MOD_PACK_LIMITS.files,x=>x&&text(x.type,40)&&text(x.target,240)&&hex(x.sha256)],[s.notices,64,x=>text(x,240)]])if(!Array.isArray(rows)||rows.length>max||!rows.every(ok))reject('stored-summary',key);
 if(s.preview!==null&&!text(s.preview,240))reject('stored-summary',key);
 try{
  originOf(s.origin);
  for(const item of s.content)if(item.type==='breeds'&&!/\.(cat|dog)$/.test(modPortablePath(item.path)))reject('stored-summary',key);
 }catch{reject('stored-summary',key);}
 return s;
}
function checkSummaryBudget(summaries){let bytes=0,decoded=0;for(const s of summaries){bytes+=s.storedBytes;decoded+=s.decodedBytes;}if(summaries.length>MOD_STORE_LIMITS.selected||bytes>MOD_STORE_LIMITS.selectedBytes||decoded>MOD_STORE_LIMITS.selectedDecodedBytes)reject('selection-size');}
export const MOD_STORE_PROFILE=Object.freeze({installedBytes:MOD_STORE_LIMITS.installedBytes,packs:MOD_STORE_LIMITS.packs,selected:MOD_STORE_LIMITS.selected,summaryOf:modPackSummary,checkSummary,checkSummaryBudget});
export async function openModPackBackend({indexedDB=globalThis.indexedDB,name=MOD_STORE_DATABASE}={}){
 try{return await openMusicPackBackend({indexedDB,name,profile:MOD_STORE_PROFILE});}
 catch(error){if(error?.name==='QuotaExceededError')throw coded(error);throw error;}
}
// The backend reports its own failures as plain errors; give the ones a player can meet a stable code.
function coded(error){
 if(error instanceof ModPackError)return error;const message=String(error?.message??error);
 const code=/revision conflict/.test(message)?'revision-conflict':/retained by selection/.test(message)?'retained':/installed quota|stored quota/.test(message)?'store-quota':error?.name==='QuotaExceededError'?'browser-quota':/immutable version already installed/.test(message)?'already-installed':/blocked|closed|aborted/i.test(message)||error?.name==='AbortError'?'store-unavailable':'store';
 return Object.assign(new ModPackError(code,message.replace(/^Music pack: /,'').slice(0,160)),{cause:error});
}
const guarded=work=>admitModWork(async()=>{try{return await work();}catch(error){throw coded(error);}});
const release=summary=>({key:summary.key,id:summary.id,version:summary.version,dependencies:summary.dependencies,conflicts:summary.conflicts});
async function checkSelectedBreedOwners(packs,readInventory,incomingLocalBreeds){
 let occupied,clash;
 const identity=row=>typeof row?.fileName==='string'&&/\.(cat|dog)$/i.test(row.fileName)&&
  typeof row.listedName==='string'&&row.listedName.length>0&&Number.isInteger(row.id)&&row.id>0&&row.id<=32767;
 for(const pack of packs)for(const item of pack.content)if(item.type==='breeds'){
  function fail(code,detail){throw Object.assign(new ModPackError(code,detail),{packKey:pack.key});}
  if(!occupied){
   try{
    const local=await readInventory();
    const incoming=incomingLocalBreeds?await incomingLocalBreeds():[];
    if(!Array.isArray(local)||!local.every(identity)||!Array.isArray(incoming)||!incoming.every(identity))throw Error();
    occupied=[...local,...incoming];
   }catch{fail('breed-inventory',pack.key);}
   ({additiveBreedClash:clash}=await import('./custom-breed-file.js'));
  }
  const breed=item.info;
  if(!identity(breed)||breed.fileName!==item.path.split('/').pop())fail('invalid-breed',item.path);
  const conflict=clash(breed,occupied);
  if(conflict||breed.replaces!==null)fail('path-collision',conflict?.detail??breed.fileName);
  occupied.push(breed);
 }
}
export function withModBreedOwnership(locks,work){
 if(typeof locks?.request!=='function')reject('breed-inventory','Browser ownership lock unavailable');
 return locks.request('petz-mods.breed-owners.v1',{mode:'exclusive'},work);
}
// Called under the ownership lock by an independent Local Files writer. Reverify
// the selected archive members and their native identities, including disabled-engine
// upgrades: the original selection still owns its breeds until it is replaced.
export async function readSelectedModBreedInventory(indexedDB){
 const backend=await openModPackBackend({indexedDB}),store=createModPackStore(backend,{allowBreedPacks:true});
 try{
  const {entries}=await store.overview(),owners=[];
  for(const entry of entries){
   const pack=await store.read(entry.key,{currentEngineVersion:entry.engineVersion});
   if(!pack||pack.manifestSha256!==entry.manifestSha256)reject('breed-inventory',entry.key);
   for(const item of pack.content)if(item.type==='breeds')owners.push(item.info);
  }
  return owners;
 }finally{store.close();}
}
export function createModPackStore(backend,{maxBytes=MOD_STORE_LIMITS.installedBytes,limits=MOD_PACK_LIMITS,roomNames=null,breedInventory=null,allowBreedPacks=false,locks=globalThis.navigator?.locks}={}){
 let archives=null,closed=false;
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>MOD_STORE_LIMITS.installedBytes)reject('limits','store quota');
 const engineOf=value=>{if(typeof value!=='string'||!/^git-[a-f0-9]{40}$/.test(value))reject('engine-identity');return value;};
 // Checks a stored record again in full (every hash and header) against this build and its summary.
 async function verify(record,summary,engine,admitStoredBreed=false){
  if(!record||record.key!==summary.key)reject('missing-pack',summary.key);
  // A file kept as a package is rebuilt first; one that does not unpack is a file that is not the manifest's.
  try{record=await backend.restore(record);}catch(error){if(error?.path===undefined)throw error;reject('file-hash',error.path);}
  const pack=await validateModPack({manifestBytes:record.manifestBytes,files:new Map(record.files),expectedManifestSha256:summary.manifestSha256,engineVersion:engine,limits,
   allowBreedPacks:allowBreedPacks||(admitStoredBreed&&summary.origin.source==='local')});
  pack.origin=originOf(record.origin);if(pack.key!==summary.key||JSON.stringify(modPackSummary(pack))!==JSON.stringify(summary))reject('stored-summary',summary.key);
  return pack;
 }
 // Staging: validates one pack and adds it as an immutable version. The active selection is not touched.
 async function commitPack(pack,{expectedRevision,origin,expectedKey,signal}){
  if(closed||signal?.aborted)reject('cancelled');
  pack.origin=originOf(origin);checkSummary(modPackSummary(pack),pack.key);
  if(expectedKey!==undefined&&pack.key!==expectedKey)reject('package-identity',expectedKey);
  const record=await backend.keep(pack);
  const meta=await backend.change(pack.key,expectedRevision,(current,old)=>{if(signal?.aborted)reject('cancelled');if(old)reject('already-installed',pack.key);const total=current.bytes+pack.storedBytes;if(total>maxBytes||current.count>=MOD_STORE_LIMITS.packs)reject('store-quota');return{record,meta:{revision:current.revision+1,bytes:total,count:current.count+1}};});
  return{key:pack.key,revision:meta.revision};
 }
 function stage(input,commit={}){return guarded(async()=>commitPack(await validateModPack({...input,limits,allowBreedPacks}),commit));}
 function stageArchive(file,{engineVersion,expectedManifestSha256=null,catalogRelease=null}={},commit={}){return guarded(async()=>{
  const {expectedKey,expectedRevision,signal}=commit,origin={...commit.origin};
  if(closed||signal?.aborted)reject('cancelled');
  if(typeof File==='undefined'||!(file instanceof File))reject('archive','file');
  if(origin.packageBytes!==file.size)reject('archive-size');
  if(origin.source==='catalog'&&!hex(origin.packageSha256))reject('origin');
  const expectedSha256=origin.packageSha256??null;
  const validation={engineVersion,expectedManifestSha256,catalogRelease:catalogRelease&&structuredClone(catalogRelease),allowBreedPacks};
  archives??=createModArchiveReader();
  const {pack,archiveSha256}=await archives.read(file,{limits,expectedSha256,includeArchiveSha256:true,validation},signal);
  origin.packageSha256=archiveSha256;
  return commitPack(pack,{expectedKey,expectedRevision,signal,origin});
 });}
 function overview(){return guarded(async()=>{const o=await backend.overview();return{revision:o.meta.revision,bytes:o.meta.bytes,count:o.meta.count,maxBytes,generation:o.active.generation,entries:o.active.entries,lock:o.active.lock??null,previous:o.previous?{generation:o.previous.generation,keys:o.previous.entries.map(e=>e.key)}:null,retained:o.retained,packs:o.summaries};});}
 // Publishes keys as the active selection (the lockfile) only when every one verifies and the set is consistent.
 async function checkedSelection(keys,{expectedRevision,currentEngineVersion}={}){
  const engine=engineOf(currentEngineVersion);if(!Array.isArray(keys)||keys.some(k=>typeof k!=='string')||new Set(keys).size!==keys.length||keys.length>MOD_STORE_LIMITS.selected)reject('selection-size');
  const wanted=[...keys].sort();if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)reject('revision-conflict');
  const snapshot=await backend.selectionSnapshot(wanted);if(snapshot.meta.revision!==expectedRevision)reject('revision-conflict');
  const packs=[];for(let i=0;i<wanted.length;i++){
   const summary=snapshot.summaries[i];
   const retained=snapshot.active.entries.some(e=>e.key===summary.key&&e.manifestSha256===summary.manifestSha256);
   try{packs.push(await verify(snapshot.records[i],summary,engine,retained));}
   catch(error){if(error instanceof ModPackError)error.packKey=wanted[i];throw error;}
  }
  const available=new Map(snapshot.summaries.map(s=>[s.key,release(s)])),order=checkModSelection(wanted,available);
  let occupied=null;
  for(const pack of packs)for(const item of pack.content)if(item.type==='playscenes'){
   if(!occupied){
    try{
     const names=await roomNames();
     if(!Array.isArray(names)||!names.every(name=>typeof name==='string'))throw Error();
     occupied=new Set(names.flatMap(playsceneLookupKeys));
    }catch{const error=new ModPackError('room-inventory',pack.key);error.packKey=pack.key;throw error;}
   }
   const keys=playsceneLookupKeys(item.target.slice(pack.id.length+1)+'.env');
   // SetAreaByMenuText (409900) prefers an already registered <name>Trn. Player keys are case-folded.
   if(keys.some(key=>occupied.has(key))){
    const error=new ModPackError('path-collision',item.target);error.packKey=pack.key;throw error;
   }
   for(const key of keys)occupied.add(key);
  }
  const entries=packs.map(p=>({key:p.key,manifestSha256:p.manifestSha256,engineVersion:engine}));
  // The lockfile: exact versions and hashes, where each came from, its resolved dependencies, the mount order.
  const lock={lockVersion:1,assetApi:1,engineVersion:engine,order,overrides:[],packs:packs.map(p=>({key:p.key,id:p.id,version:p.version,manifestSha256:p.manifestSha256,...p.origin,dependencies:p.manifest.dependencies.filter(d=>available.has(d.id+'@'+d.version)).map(d=>d.id+'@'+d.version)}))};
  return {entries,lock,packs};
 }
 function inspectSelection(keys,options){return guarded(async()=>{
  const {packs,lock}=await checkedSelection(keys,options);
  await checkSelectedBreedOwners(packs,breedInventory,options?.incomingLocalBreeds);return lock;
 });}
 function select(keys,{expectedRevision,currentEngineVersion,signal,incomingLocalBreeds}={}){return guarded(async()=>{
  if(signal?.aborted)reject('cancelled');
  const {entries,lock,packs}=await checkedSelection(keys,{expectedRevision,currentEngineVersion});
  async function publish(){
   await checkSelectedBreedOwners(packs,breedInventory,incomingLocalBreeds);
   if(signal?.aborted)reject('cancelled');
   let published;
   try{published=await backend.publishSelection(entries,expectedRevision,lock,signal);}
   catch(error){if(signal?.aborted)reject('cancelled');throw error;}
   return{revision:published.revision,generation:published.generation,keys:entries.map(e=>e.key)};
  }
  return packs.some(pack=>pack.content.some(item=>item.type==='breeds'))?withModBreedOwnership(locks,publish):publish();
 });}
 // The active selection for a starting game. Each pack is verified on its own: one that fails (and every pack
 // that requires it) is reported in failed and left out; the others are returned in mount order.
 function activeSnapshot({currentEngineVersion}={}){return guarded(async()=>{
  const engine=engineOf(currentEngineVersion),snapshot=await backend.selectionSnapshot(null),good=new Map(),failed=[];
  // selectionSnapshot(null) checks every active entry's immutable manifest hash.
  // A later intake policy change must not strand pets using that selected file.
  for(let i=0;i<snapshot.summaries.length;i++){const summary=snapshot.summaries[i];try{good.set(summary.key,await verify(snapshot.records[i],summary,engine,true));}catch(error){failed.push({key:summary.key,code:error instanceof ModPackError?error.code:'store',detail:String(error?.detail??error?.message??'').slice(0,160)});}}
  const available=new Map(snapshot.summaries.map(s=>[s.key,release(s)]));let order=[];
  try{order=checkModSelection(snapshot.summaries.map(s=>s.key),available);}catch(error){for(const key of good.keys())failed.push({key,code:error.code??'store',detail:String(error.detail??'')});good.clear();}
  for(const key of order){const pack=good.get(key);if(!pack)continue;const missing=pack.manifest.dependencies.find(d=>!d.optional&&!good.has(d.id+'@'+d.version));if(missing){good.delete(key);failed.push({key,code:'dependency-failed',detail:missing.id+'@'+missing.version});}}
  return{revision:snapshot.meta.revision,generation:snapshot.active.generation,engineVersion:engine,entries:snapshot.active.entries,lock:snapshot.active.lock??null,packs:order.filter(key=>good.has(key)).map(key=>good.get(key)),failed};
 });}
 async function readVerified(key,currentEngineVersion,forCredits=false){
  const engine=engineOf(currentEngineVersion),o=await backend.overview(),summary=o.summaries.find(s=>s.key===key);
  if(!summary)return null;
  // A version installed by an earlier build can still be credited. Mounting always checks the current build.
  // Reading the verified bytes for an installed preview or its notices grants
  // no activation. checkedSelection independently enforces closed breed intake.
  return verify(await backend.read(key),summary,forCredits&&summary.engine!=='*'?engineOf(summary.engine):engine,true);
 }
 function read(key,{currentEngineVersion}={}){return guarded(()=>readVerified(key,currentEngineVersion));}
 function credits(key,{currentEngineVersion,allowMissing=false}={}){return guarded(async()=>{
  const pack=await readVerified(key,currentEngineVersion,true);
  if(!pack){if(allowMissing)return null;reject('missing-pack',key);}
  const {manifest}=pack,files=new Map(pack.files),decoder=new TextDecoder('utf-8',{fatal:true});
  return{authors:manifest.authors.map(author=>author.name),license:manifest.license,
   notices:manifest.notices.map(path=>({path,text:decoder.decode(files.get(path))}))};
 });}
 // release:true also ends a deselected version's retention; the caller has checked saves and running games.
 function remove(key,{expectedRevision,release:released=false}={}){return guarded(async()=>{
  const meta=await backend.change(key,expectedRevision,(current,old)=>{if(!old)reject('missing-pack',String(key));if(!count(old.storedBytes)||old.storedBytes<1||old.storedBytes>current.bytes||current.count<1)reject('stored-summary',String(key));return{record:null,release:released===true,meta:{revision:current.revision+1,bytes:current.bytes-old.storedBytes,count:current.count-1}};});
  return{revision:meta.revision};
 });}
 // Returns to the selection published before the current one (the explicit rollback path).
 async function rollback({expectedRevision,currentEngineVersion}={}){
  const o=await overview();if(!o.previous)reject('no-previous');if(o.revision!==expectedRevision)reject('revision-conflict');
  return select(o.previous.keys,{expectedRevision,currentEngineVersion});
 }
 return Object.freeze({stage,stageArchive,overview,select,inspectSelection,activeSnapshot,read,credits,remove,rollback,close:()=>{closed=true;archives?.close();backend.close();}});
}
