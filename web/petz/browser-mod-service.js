// Mods (port addition, petz/interface/mods.md): the installer behind Options > Mods... It plans (dependencies, conflicts, full
// download size), downloads within the deployment's ceilings, checks each package hash, decodes and validates
// it, stages every needed version in the store and only then publishes the new active selection in one
// transaction. Anything that fails before that leaves the active selection as it was. The running game is never
// changed: a new selection is used by the next start. Each archive is decoded in a short-lived module worker
// when available. The service retains ownership of the store and activation.
import {createModPackStore,openModPackBackend,MOD_STORE_LIMITS} from './browser-mod-store.js';
import {checkModCatalogRelease,modPackLimits} from './browser-mod-pack.js';
import {MOD_ENGINE_VERSION} from './browser-mod-engine.js';
import {createModCatalog,modCatalogSource,modAllowedOrigins,modReleaseSupport,compareModVersions,openModCatalogCache} from './browser-mod-catalog.js';
import {resolveModInstall,resolveModRemoval,checkModSelection,MOD_RESOLVER_LIMITS} from './browser-mod-resolver.js';
import {modContentPath,modContentLabel,modMountedLockName} from './browser-mod-runtime.js';
import {UNKNOWN_LIVE_MOD_BREEDS,UNKNOWN_LIVE_MOD_ROOMS} from './browser-mod-boot.js';
import {validateBrowserModBackupLock} from './browser-mod-backup-lock.js';
import {ModPackError} from './browser-mod-content-types.js';
const reject=(code,detail)=>{throw new ModPackError(code,detail);};
const STORE_LOCK='petz-mods.store';
// The deployment's settings as /api/runtime-config gives them (server/petz/mods.py), checked again here.
export function modServiceConfiguration(config={}){
 const limits=modPackLimits({archiveBytes:config.maxDownloadBytes,expandedBytes:config.maxExpandedBytes,files:config.maxFiles});
 const engineVersion=config.engineVersion??MOD_ENGINE_VERSION;if(typeof engineVersion!=='string'||!/^git-[a-f0-9]{40}$/.test(engineVersion))reject('engine-identity');
 return Object.freeze({limits,engineVersion,allowBreedPacks:config.allowBreedPacks===true,localImport:config.localImport===true,catalogUrl:typeof config.catalogUrl==='string'&&config.catalogUrl?config.catalogUrl:null,allowedOrigins:modAllowedOrigins(config.allowedOrigins??[])});
}
export {createModArchiveReader} from './browser-mod-archive-client.js';
// Read the current byte-file index, without fetching any native packet. Older manifests with opaque
// binary parts cannot establish which names are reserved. Re-read the player's key index at each check.
export function shippedModRoomNames(manifest){
 const names=[];
 if(manifest?.format!=='petz-native-application-v2'||!Array.isArray(manifest.bytes?.files))throw Error('Room inventory requires the named byte-file manifest.');
 for(const {name} of manifest.bytes.files){
  if(typeof name!=='string')throw Error('Invalid byte-file name.');
  if(/^Area\/[^\\/]+\.env$/i.test(name))names.push(name.slice(5));
 }
 for(const scene of manifest.scenes??[]){
  if(typeof scene.name!=='string'||!/^Area\/[^\\/]+\.env$/i.test(scene.container))throw Error('Invalid scene packet.');
  names.push(scene.name,scene.container.slice(5));
 }
 if(!names.length)throw Error('Room inventory is empty.');
 // Two Areas constructed in Oberon::Initialize (4ccef6 and 4b2580) have no file in Resource\Area.
 // Shell 47b130 also translates menu text before SetArea's case-sensitive registered-name comparison.
 if(!Array.isArray(manifest.reservedRoomTranslations)||!manifest.reservedRoomTranslations.every(name=>typeof name==='string'))throw Error('Room translation inventory is unavailable.');
 return names.concat('Fullscreen','Screen Saver',manifest.reservedRoomTranslations);
}
async function browserModRoomNames({fetch:fetchImpl=globalThis.fetch,indexedDB=globalThis.indexedDB}={}){
 const response=await fetchImpl('/api/native-application/manifest.json');
 if(!response.ok)throw Error('Room inventory is unavailable.');
 const names=shippedModRoomNames(await response.json());
 const {openBrowserNativePlaysceneStorage}=await import('./browser-native-playscene-storage.js');
 const rooms=await openBrowserNativePlaysceneStorage({indexedDB});
 try{return names.concat(await rooms.listNames());}finally{rooms.close();}
}
async function withStoredPetBreeds(action){
 const {openBrowserNativePetStorage}=await import('./browser-native-pet-storage.js');
 const pets=await openBrowserNativePetStorage();
 try{return await pets.withBreedPaths(action);}finally{pets.close();}
}
export async function createBrowserModService({config,indexedDB=globalThis.indexedDB,fetch:fetchImpl,locks=globalThis.navigator?.locks,origin=globalThis.location?.origin,catalogCache,sleep,backend=null,withPetBreedPaths=withStoredPetBreeds,breedInventory=async()=>(await import('./browser-local-files-store.js')).readBrowserLocalBreedInventory({indexedDB}),roomNames=()=>browserModRoomNames({fetch:fetchImpl,indexedDB})}={}){
 const settings=modServiceConfiguration(config),engine=settings.engineVersion,limits=settings.limits;
 const store=createModPackStore(backend??await openModPackBackend({indexedDB}),{limits,roomNames,breedInventory,locks,allowBreedPacks:settings.allowBreedPacks});
 // The last good catalog index is kept in its own small database unless the caller supplies the cache (or null).
 const ownsCatalogCache=catalogCache===undefined;
 if(ownsCatalogCache)catalogCache=settings.catalogUrl?await openModCatalogCache({indexedDB}).catch(()=>null):null;
 const catalog=settings.catalogUrl?createModCatalog({source:modCatalogSource(settings.catalogUrl,settings.allowedOrigins,origin),fetch:fetchImpl,cache:catalogCache,...(sleep?{sleep}:{})}):null;
 // One change at a time across tabs; the store's revision check still decides when no lock manager exists.
 const exclusive=work=>typeof locks?.request==='function'?locks.request(STORE_LOCK,{mode:'exclusive'},work):work();
 const releaseOf=s=>({key:s.key,id:s.id,version:s.version,dependencies:s.dependencies,conflicts:s.conflicts});
 let closed=false;
 const stopped=signal=>{if(closed||signal?.aborted)reject('cancelled');};
 function engineRecovery(o){
  const enabled=new Set(o.entries.map(entry=>entry.key)),selected=o.packs.filter(pack=>enabled.has(pack.key));
  const incompatible=selected.filter(pack=>pack.engine!=='*'&&pack.engine!==engine).map(pack=>pack.key);
  if(!incompatible.length)return null;
  const removed=new Set(incompatible),dependents=[];
  for(let previous=-1;previous!==removed.size;){
   previous=removed.size;
   for(const pack of selected){
    if(!removed.has(pack.key)&&pack.dependencies.some(d=>!d.optional&&removed.has(d.id+'@'+d.version))){
     removed.add(pack.key);dependents.push(pack.key);
    }
   }
  }
  return {revision:o.revision,incompatible,dependents};
 }
 async function state(){
  const o=await store.overview(),active=o.entries.map(e=>e.key),installed=new Set(o.packs.map(p=>p.key));
  return{revision:o.revision,generation:o.generation,active,previous:o.previous,engineRecovery:engineRecovery(o),quota:{bytes:o.bytes,maxBytes:o.maxBytes,count:o.count,maxPacks:MOD_STORE_LIMITS.packs},engineVersion:engine,localImport:settings.localImport,catalog:catalog!==null,
   packs:o.packs.map(p=>({key:p.key,id:p.id,version:p.version,name:p.name,description:p.description,authors:p.authors,license:p.license,categories:p.categories,storedBytes:p.storedBytes,enabled:active.includes(p.key),retained:o.retained.includes(p.key),source:p.origin.source,dependencies:p.dependencies,conflicts:p.conflicts,
    content:p.content.map(c=>({type:c.type,label:modContentLabel(p.key,c.target)})),preview:p.preview!==null,missing:p.dependencies.filter(d=>!d.optional&&!installed.has(d.id+'@'+d.version)).map(d=>d.id+'@'+d.version)}))};
 }
 // Paths of saved references (the page reads them from its settings) that name this version's mounted files.
 async function inUse(summary,references){
  const wanted=new Set((references??[]).map(p=>String(p).toLowerCase()));if(!wanted.size)return;
  for(const item of summary.content){
   if((item.type==='playscenes'&&wanted.has(UNKNOWN_LIVE_MOD_ROOMS))||(item.type==='breeds'&&wanted.has(UNKNOWN_LIVE_MOD_BREEDS))||wanted.has((await modContentPath(summary.key,item)).toLowerCase()))reject('in-use',modContentLabel(summary.key,item.target));
  }
 }
 async function browse({refresh=false,signal}={}){
  if(!catalog)return{configured:false,projects:[]};
  const index=await catalog.index({refresh,signal});
  return{configured:true,stale:index.stale,error:index.error,revision:index.revision,fetchedAt:index.fetchedAt,supportedAssetTypes:index.supportedAssetTypes,projects:index.projects.map(p=>({id:p.id,name:p.name.en.slice(0,200),categories:p.categories}))};
 }
 const changedRelease=(stored,release)=>stored.manifestSha256!==release.manifestSha256||stored.origin.packageSha256!==release.sha256;
 const support=(release,index)=>modReleaseSupport(release,{engineVersion:engine,catalogTypes:index.supportedAssetTypes,limits});
 // Removing a breed provider can strand a pet even while the game is closed.
 // Read the native saves only when this change removes a breed. Keep the
 // shared pet-storage lock until selection publication/removal is complete.
 async function protectSavedPets(removed,apply,incomingBreeds){
  const providers=removed.filter(pack=>pack.content.some(item=>item.type==='breeds'));
  if(!providers.length)return apply();
  if(!withPetBreedPaths||typeof locks?.request!=='function')reject('breed-inventory',providers[0].key);
  async function readPets(){
   let inspected=false;
   try{return await withPetBreedPaths(async paths=>{
    const incoming=incomingBreeds?await incomingBreeds():null;
    inspected=true;
    for(const pack of providers)for(const item of pack.content){
     if(item.type!=='breeds')continue;
     const path=(await modContentPath(pack.key,item)).toLowerCase();
     if(paths.has(path)||incoming?.has(path))reject('saved-breed-in-use',modContentLabel(pack.key,item.target));
    }
    return apply();
   });}catch(error){if(!inspected)reject('breed-inventory',providers[0].key);throw error;}
  }
  function lockProvider(index){
   if(index===providers.length)return readPets();
   const {key}=providers[index];
   return locks.request(modMountedLockName(key),{mode:'exclusive',ifAvailable:true},lock=>{
    if(!lock)reject('in-use-running',key);
    return lockProvider(index+1);
   });
  }
  return lockProvider(0);
 }
 async function details(id,{signal}={}){
  if(!catalog)reject('catalog-source');
  const index=await catalog.index({signal}),record=await catalog.project(id,{signal}),o=await store.overview(),active=o.entries.map(e=>e.key),p=record.project;
  return{id:p.id,name:p.name.en.slice(0,200),description:p.description.en.slice(0,2000),authors:p.authors.slice(0,8).map(a=>a.name),license:p.license,categories:p.categories,links:p.links??{},
   releases:record.releases.map(r=>{
    const key=r.id+'@'+r.version,stored=o.packs.find(pack=>pack.key===key);
    const changed=Boolean(stored&&changedRelease(stored,r)),installed=Boolean(stored)&&!changed;
    const availability=changed?{installable:false,reason:'catalog-changed'}:support(r,index);
    return{version:r.version,bytes:r.bytes,expandedBytes:r.expandedBytes,published:r.published??null,changelog:r.changelog??null,types:r.types??[],dependencies:r.dependencies??[],conflicts:r.conflicts??[],support:{...availability,note:r.unsupportedReason??null},installed,enabled:installed&&active.includes(key)};
   })};
 }
 // What installing id@version would do: every version needed (dependencies first), which must be downloaded
 // and how many bytes that is, the resulting selection and the enabled version it replaces.
 async function planned(id,version,{signal}={}){
  if(!catalog)reject('catalog-source');
  const index=await catalog.index({signal}),o=await store.overview(),available=new Map(o.packs.map(s=>[s.key,releaseOf(s)])),releases=new Map(),names=new Map();
  async function gather(wantId,wantVersion,depth){
   const key=wantId+'@'+wantVersion;if(releases.has(key)||depth>MOD_RESOLVER_LIMITS.depth||releases.size>MOD_RESOLVER_LIMITS.packs)return;stopped(signal);
   const stored=o.packs.find(s=>s.key===key);let release=null;
   if(index.projects.some(p=>p.id===wantId)){const record=await catalog.project(wantId,{signal});release=record.releases.find(r=>r.version===wantVersion)??null;names.set(key,record.project.name.en.slice(0,200));}
   if(!release)reject(depth===0?'unknown-release':'missing-dependency',key);
   if(stored&&changedRelease(stored,release))reject('catalog-changed',key);
   const can=support(release,index);
   if(!can.installable)reject(depth===0?can.reason:'dependency-unavailable',key+(depth===0?'':' '+can.reason));
   if(stored){
    checkModCatalogRelease(release,{...stored,expandedBytes:stored.storedBytes,types:new Set(stored.content.map(row=>row.type))});
    releases.set(key,{key,installed:true,bytes:0,release:null});names.set(key,stored.name);
    for(const dep of stored.dependencies)if(!dep.optional)await gather(dep.id,dep.version,depth+1);return;
   }
   releases.set(key,{key,installed:false,bytes:release.bytes,release});available.set(key,{key,id:release.id,version:release.version,dependencies:release.dependencies,conflicts:release.conflicts});
   for(const dep of release.dependencies)if(!dep.optional)await gather(dep.id,dep.version,depth+1);
  }
  await gather(id,version,0);
  const resolved=resolveModInstall(id+'@'+version,o.entries.map(e=>e.key),available),needed=resolved.order.filter(key=>releases.has(key)&&!releases.get(key).installed);
  const downloadBytes=needed.reduce((n,key)=>n+releases.get(key).bytes,0);
  if(o.count+needed.length>MOD_STORE_LIMITS.packs||o.bytes+needed.reduce((n,key)=>n+releases.get(key).release.expandedBytes,0)>o.maxBytes)reject('store-quota');
  return{resolved,needed,releases,names,downloadBytes,index,overview:o};
 }
 function presentPlan(id,version,p){
  return{root:id+'@'+version,downloadBytes:p.downloadBytes,selection:p.resolved.selection,replaced:p.resolved.replaced,overrides:[],
   archives:p.needed.map(key=>{const {sha256,manifestSha256,bytes}=p.releases.get(key).release;return [key,sha256,manifestSha256,bytes];}),
   packs:p.resolved.order.filter(key=>p.resolved.added.includes(key)||p.needed.includes(key)).map(key=>({key,name:p.names.get(key)??key,download:p.needed.includes(key),bytes:p.releases.get(key)?.bytes??0}))};
 }
 async function plan(id,version,options){return presentPlan(id,version,await planned(id,version,options));}
 const sameRows=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 async function install(id,version,{signal,onProgress,references,approvedPlan}={}){return exclusive(async()=>{
  const p=await planned(id,version,{signal}),progress=value=>{try{onProgress?.(value);}catch{}};
  if(approvedPlan!==undefined&&!sameRows(approvedPlan,presentPlan(id,version,p)))reject('plan-changed');
  for(const key of p.resolved.replaced)await inUse(p.overview.packs.find(s=>s.key===key),references);
  let done=0;
  let expectedRevision=p.overview.revision;
  for(const key of p.needed){
   stopped(signal);const {release}=p.releases.get(key),before=done;
   const bytes=await catalog.download(release,{signal,maxBytes:limits.archiveBytes,onProgress:loaded=>progress({stage:'download',key,loaded:before+loaded,total:p.downloadBytes})});done+=bytes.length;
   stopped(signal);progress({stage:'verify',key,loaded:done,total:p.downloadBytes});
   const {id,version,dependencies,conflicts,types,compatibility,expandedBytes}=release;
   const catalogRelease={id,version,dependencies,conflicts,types,compatibility,expandedBytes};
   const staged=await store.stageArchive(new File([bytes],'package.petzmod'),{catalogRelease,expectedManifestSha256:release.manifestSha256,engineVersion:engine},
    {expectedRevision,signal,origin:{source:'catalog',packageSha256:release.sha256,packageBytes:release.bytes,catalog:catalog.source.index,catalogRevision:p.index.revision}});
   expectedRevision=staged.revision;
  }
  stopped(signal);progress({stage:'activate',key:id+'@'+version,loaded:done,total:p.downloadBytes});
  const replaced=p.overview.packs.filter(pack=>p.resolved.replaced.includes(pack.key));
  const selected=await protectSavedPets(replaced,()=>store.select(p.resolved.selection,{expectedRevision,currentEngineVersion:engine,signal}));
  return{key:id+'@'+version,generation:selected.generation,added:p.resolved.added,replaced:p.resolved.replaced};
 });}
 // A package file the player chose. It is staged; it is enabled as well when the installed packs satisfy it.
 async function importLocal(file,{signal}={}){return exclusive(async()=>{
  if(!settings.localImport)reject('local-import-disabled');
  if(typeof File==='undefined'||!(file instanceof File))reject('archive','file');if(file.size<22||file.size>limits.archiveBytes)reject('archive-size');
  const staged=await store.stageArchive(file,{engineVersion:engine},{expectedRevision:(await store.overview()).revision,signal,origin:{source:'local',packageBytes:file.size}});
  stopped(signal);
  try{const o=await store.overview(),resolved=resolveModInstall(staged.key,o.entries.map(e=>e.key),new Map(o.packs.map(s=>[s.key,releaseOf(s)])));if(resolved.replaced.length)return{key:staged.key,enabled:false,reason:'version-conflict'};
   const selected=await store.select(resolved.selection,{expectedRevision:o.revision,currentEngineVersion:engine,signal});return{key:staged.key,enabled:true,generation:selected.generation,reason:null};
  }catch(error){stopped(signal);if(!(error instanceof ModPackError))throw error;return{key:staged.key,enabled:false,reason:error.code,detail:error.detail};}
 });}
 async function enable(key,{references}={}){return exclusive(async()=>{
  const o=await store.overview();if(!o.packs.some(s=>s.key===key))reject('missing-pack',String(key));
  const resolved=resolveModInstall(key,o.entries.map(e=>e.key),new Map(o.packs.map(s=>[s.key,releaseOf(s)])));
  for(const old of resolved.replaced)await inUse(o.packs.find(s=>s.key===old),references);
  const selected=await protectSavedPets(o.packs.filter(pack=>resolved.replaced.includes(pack.key)),()=>store.select(resolved.selection,{expectedRevision:o.revision,currentEngineVersion:engine}));return{generation:selected.generation,added:resolved.added,replaced:resolved.replaced};
 });}
 // Refused while a saved reference names the version's content or another enabled pack requires it.
 async function disable(key,{references}={}){return exclusive(async()=>{
  const o=await store.overview(),summary=o.packs.find(s=>s.key===key);if(!summary)reject('missing-pack',String(key));
  const resolved=resolveModRemoval(key,o.entries.map(e=>e.key),new Map(o.packs.map(s=>[s.key,releaseOf(s)])));await inUse(summary,references);
  const selected=await protectSavedPets([summary],()=>store.select(resolved.selection,{expectedRevision:o.revision,currentEngineVersion:engine}));return{generation:selected.generation};
 });}
 async function disableIncompatible(approved,{references,signal}={}){return exclusive(async()=>{
  stopped(signal);
  const o=await store.overview(),plan=engineRecovery(o);
  if(!plan||!approved||plan.revision!==approved.revision||!sameRows(plan.incompatible,approved.incompatible)||!sameRows(plan.dependents,approved.dependents))reject('revision-conflict');
  const removed=new Set([...plan.incompatible,...plan.dependents]);
  for(const pack of o.packs)if(removed.has(pack.key))await inUse(pack,references);
  const keys=o.entries.map(entry=>entry.key).filter(key=>!removed.has(key));
  return protectSavedPets(o.packs.filter(pack=>removed.has(pack.key)),()=>store.select(keys,{expectedRevision:plan.revision,currentEngineVersion:engine,signal}));
 });}
 // Refused while the version is enabled, a saved reference names its content, or a running game has it mounted.
 async function remove(key,{references}={}){return exclusive(async()=>{
  const o=await store.overview(),summary=o.packs.find(s=>s.key===key);if(!summary)reject('missing-pack',String(key));
  if(o.entries.some(e=>e.key===key))reject('enabled',key);await inUse(summary,references);
  const erase=()=>protectSavedPets([summary],()=>store.remove(key,{expectedRevision:o.revision,release:true}));
  if(summary.content.some(item=>item.type==='breeds')||typeof locks?.request!=='function')return erase();
  return locks.request(modMountedLockName(key),{mode:'exclusive',ifAvailable:true},lock=>{if(!lock)reject('in-use-running',key);return erase();});
 });}
 function rollback({references}={}){return exclusive(async()=>{
  const o=await store.overview();if(!o.previous)reject('no-previous');
  const previous=new Set(o.previous.keys);
  for(const {key} of o.entries)if(!previous.has(key))await inUse(o.packs.find(pack=>pack.key===key),references);
  const removed=o.packs.filter(pack=>o.entries.some(e=>e.key===pack.key)&&!previous.has(pack.key));
  const selected=await protectSavedPets(removed,()=>store.rollback({expectedRevision:o.revision,currentEngineVersion:engine}));
  return{generation:selected.generation,keys:selected.keys};
 });}
 // Asked for by the player only: reads the records of installed catalog packs and nothing else.
 async function checkUpdates({signal}={}){
  if(!catalog)return{configured:false,updates:[],notices:[]};
  const index=await catalog.index({refresh:true,signal}),o=await store.overview(),updates=[],notices=[],ids=new Map();
  for(const s of o.packs)if(s.origin.source==='catalog'&&s.origin.catalog===catalog.source.index){const best=ids.get(s.id);if(!best||compareModVersions(s.version,best.version)>0)ids.set(s.id,s);}
  for(const [id,newest]of ids){
   stopped(signal);if(!index.projects.some(p=>p.id===id)){notices.push({key:newest.key,code:'not-in-catalog'});continue;}
   const record=await catalog.project(id,{signal});
   for(const s of o.packs.filter(x=>x.id===id&&x.origin.source==='catalog')){const row=record.releases.find(r=>r.version===s.version);if(row?.yanked===true)notices.push({key:s.key,code:'yanked'});else if(row&&changedRelease(s,row))notices.push({key:s.key,code:'catalog-changed'});}
   const latest=record.releases.find(r=>support(r,index).installable);
   if(latest&&compareModVersions(latest.version,newest.version)>0)updates.push({id,name:newest.name,installed:newest.version,latest:latest.version,bytes:latest.bytes,enabled:o.entries.some(e=>e.key===newest.key)});
  }
  return{configured:true,stale:index.stale,updates,notices};
 }
 // An installed pack's preview picture (a checked PNG) and its notices, for the details view.
 async function preview(key){const pack=await store.read(key,{currentEngineVersion:engine});if(!pack||pack.manifest.preview===undefined)return null;return new Map(pack.files).get(pack.manifest.preview)??null;}
 async function notices(key){
  return (await store.credits(key,{currentEngineVersion:engine,allowMissing:true}))?.notices??[];
 }
 // The Licence window reads one installed version on request, including its complete credits.
 const credits=(key,{signal}={})=>{stopped(signal);return store.credits(key,{currentEngineVersion:engine});};
 // Restore only has the generated skin pathname. Search active summaries
 // first, then verify the owning package and its required dependencies one
 // at a time. No catalogue, download, activation or mount is involved.
 async function hasPackSkin(path){
  const o=await store.overview(),selected=o.entries.map(e=>e.key);
  const packs=new Map(o.packs.map(pack=>[pack.key,pack]));
  const order=checkModSelection(selected,new Map(o.packs.map(pack=>[pack.key,releaseOf(pack)])));
  let owner;
  for(const key of order){
   for(const item of packs.get(key).content){
    if(item.type==='skins'&&(await modContentPath(key,item)).toLowerCase()===path.toLowerCase()){owner=key;break;}
   }
   if(owner)break;
  }
  if(!owner)return false;
  const needed=new Set([owner]);
  for(const key of needed)for(const dep of packs.get(key).dependencies)if(!dep.optional)needed.add(dep.id+'@'+dep.version);
  for(const key of order)if(needed.has(key)&&!await store.read(key,{currentEngineVersion:engine}))return false;
  return (await store.overview()).generation===o.generation;
 }
 async function roomPaths(packs){
  const paths=[];
  for(const pack of packs)for(const item of pack.content)if(item.type==='playscenes')paths.push(await modContentPath(pack.key,item));
  return paths;
 }
 async function activePlayscenePaths(){
  const overview=await store.overview(),active=new Set(overview.entries.map(e=>e.key));
  return roomPaths(overview.packs.filter(pack=>active.has(pack.key)));
 }
 async function backupSelection(){return (await store.overview()).lock??undefined;}
 // The chosen archive is an explicit local import. Stage only the requested
 // immutable version; selection remains a separate confirmed restore step.
 function supplyBackupPackage(lock,key,file,{expectedRevision,signal}={}){return exclusive(async()=>{
  if(!settings.localImport)reject('local-import-disabled');
  stopped(signal);
  const item=validateBrowserModBackupLock(lock).packs.find(row=>row.key===key);
  if(!item)reject('package-identity',String(key));
  if(typeof File==='undefined'||!(file instanceof File))reject('archive','file');
  if(file.size!==item.packageBytes||file.size<22||file.size>limits.archiveBytes)reject('archive-size');
  const o=await store.overview();
  if(o.revision!==expectedRevision)reject('revision-conflict');
  if(o.packs.some(p=>p.key===key))reject('already-installed',key);
  return store.stageArchive(file,{expectedManifestSha256:item.manifestSha256,engineVersion:engine},{
   expectedRevision,expectedKey:key,signal,origin:{source:'local',packageSha256:item.packageSha256,packageBytes:item.packageBytes}
  });
 });}
 async function examineBackupSelection(lock,references,expectedRevision,verifyBytes,incomingBreeds,incomingLocalBreeds){
  const o=await store.overview();
  if(expectedRevision!==undefined&&o.revision!==expectedRevision)reject('revision-conflict');
  const keys=lock.order,selected=new Set(keys),packs=new Map(o.packs.map(p=>[p.key,p]));
  const removed=o.entries.map(e=>e.key).filter(key=>!selected.has(key));
  const changed=!o.lock||o.lock.engineVersion!==engine||removed.length>0||keys.length!==o.entries.length;
  const issues=[],skinPaths=[],playscenePaths=[];
  for(const item of lock.packs){
   const p=packs.get(item.key),issue=code=>issues.push({key:item.key,code});
   if(!p){issue('missing-pack');continue;}
   if(p.manifestSha256!==item.manifestSha256||p.origin.packageSha256!==item.packageSha256||p.origin.packageBytes!==item.packageBytes){issue('package-identity');continue;}
   if(p.engine!=='*'&&p.engine!==engine){issue('engine-mismatch');continue;}
   const deps=p.dependencies.map(d=>d.id+'@'+d.version).filter(key=>selected.has(key));
   if(deps.length!==item.dependencies.length||deps.some((key,i)=>key!==item.dependencies[i]))issue('backup-dependencies');
   if(p.dependencies.some(d=>!d.optional&&!selected.has(d.id+'@'+d.version)))issue('missing-dependency');
  }
  for(const key of removed){
   try{
    const pack=packs.get(key);await inUse(pack,references);
    if(verifyBytes)await protectSavedPets([pack],()=>{},incomingBreeds);
   }
   catch(error){if(!['in-use','in-use-running','saved-breed-in-use','breed-inventory'].includes(error?.code))throw error;issues.push({key,code:error.code});}
  }
  if(!issues.length){
   try{
    const available=new Map(o.packs.map(p=>[p.key,releaseOf(p)]));
    checkModSelection(keys,available);
    if(verifyBytes)await store.inspectSelection(keys,{expectedRevision:o.revision,currentEngineVersion:engine,incomingLocalBreeds});
    playscenePaths.push(...await roomPaths(keys.map(key=>packs.get(key))));
    for(const key of keys)for(const item of packs.get(key).content)if(item.type==='skins')skinPaths.push(await modContentPath(key,item));
   }catch(error){
    if(!(error instanceof ModPackError)||error.code==='revision-conflict')throw error;
    issues.push({key:error.packKey??null,code:error.code});
   }
  }
  return {revision:o.revision,generation:o.generation,canSupply:settings.localImport,ready:!issues.length,issues,keys,removed,changed,skinPaths,playscenePaths};
 }
 function planBackupSelection(lock,{references=[],incomingBreeds,incomingLocalBreeds}={}){
  return examineBackupSelection(validateBrowserModBackupLock(lock),references,undefined,true,incomingBreeds,incomingLocalBreeds);
 }
 function applyBackupSelection(lock,{expectedRevision,references=[],confirmEmpty=false,incomingBreeds,incomingLocalBreeds}={}){
  const saved=validateBrowserModBackupLock(lock);
  return exclusive(async()=>{
   if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)reject('revision-conflict');
   const plan=await examineBackupSelection(saved,references,expectedRevision,false);
   if(!plan.ready)reject(plan.issues[0].code,plan.issues[0].key??'');
   if(!plan.keys.length&&plan.removed.length&&confirmEmpty!==true)reject('confirm-empty-selection');
   if(!plan.changed){
    await store.inspectSelection(plan.keys,{expectedRevision,currentEngineVersion:engine,incomingLocalBreeds});
    if((await store.overview()).revision!==expectedRevision)reject('revision-conflict');
    return {generation:plan.generation,keys:plan.keys,changed:false};
   }
   const overview=await store.overview(),removed=overview.packs.filter(pack=>plan.removed.includes(pack.key));
   const next=await protectSavedPets(removed,()=>store.select(plan.keys,{expectedRevision,currentEngineVersion:engine,incomingLocalBreeds}),incomingBreeds);
   return {generation:next.generation,keys:plan.keys,changed:true};
  });
 }
 // Calls that read or change the store run one after another: the window may ask for two things at once.
 let tail=Promise.resolve();const queued=work=>(...args)=>{const run=tail.then(()=>work(...args));tail=run.catch(()=>{});return run;};
 return Object.freeze({browse,...Object.fromEntries(Object.entries({state,details,plan,install,importLocal,enable,disable,disableIncompatible,remove,rollback,checkUpdates,preview,notices,credits,hasPackSkin,activePlayscenePaths,backupSelection,planBackupSelection,applyBackupSelection,supplyBackupPackage}).map(([name,work])=>[name,queued(work)])),close:()=>{closed=true;store.close();if(ownsCatalogCache)catalogCache?.close();}});
}
// A copyable local report of one failure: the code, the pack and version, the detail and this build. Nothing
// here is sent anywhere; local paths are not included.
export function modFailureReport(error,{action='',key='',engineVersion=''}={}){
 const code=error instanceof ModPackError||typeof error?.code==='string'?error.code:'unexpected',detail=String(error?.detail??(code==='unexpected'?error?.message??error:'')).replace(/[A-Za-z]:\\[^\s"']*/g,'<path>').slice(0,300);
 return['Petz 5 Reframed Mods report','code: '+code,...(action?['action: '+action]:[]),...(key?['pack: '+key]:[]),...(detail?['detail: '+detail]:[]),...(engineVersion?['engine: '+engineVersion]:[])].join('\n');
}
