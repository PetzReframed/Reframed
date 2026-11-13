// Mods (port addition, mods.md): the installer behind Options > Mods... It plans (dependencies, conflicts, full
// download size), downloads within the deployment's ceilings, checks each package hash, decodes and validates
// it, stages every needed version in the store and only then publishes the new active selection in one
// transaction. Anything that fails before that leaves the active selection as it was. The running game is never
// changed: a new selection is used by the next start. It runs in its own worker (browser-mod-worker.js) or,
// without one, on the page; all arguments and results are plain data.
import {createModPackStore,openModPackBackend,MOD_STORE_LIMITS} from './browser-mod-store.js';
import {decodeModArchive,modPackLimits,MOD_ENGINE_UNKNOWN} from './browser-mod-pack.js';
import {createModCatalog,modCatalogSource,modAllowedOrigins,modReleaseSupport,compareModVersions,openModCatalogCache} from './browser-mod-catalog.js';
import {resolveModInstall,resolveModRemoval,MOD_RESOLVER_LIMITS} from './browser-mod-resolver.js';
import {modContentPath,modContentLabel,modMountedLockName} from './browser-mod-runtime.js';
import {parseModManifest,sha256} from './browser-mod-music-storage.js';
import {ModPackError} from './browser-mod-content-types.js';
const reject=(code,detail)=>{throw new ModPackError(code,detail);};
const STORE_LOCK='petz-mods.store';
// The deployment's settings as /api/runtime-config gives them (petz/mods.py), checked again here.
export function modServiceConfiguration(config={}){
 const limits=modPackLimits({archiveBytes:config.maxDownloadBytes,expandedBytes:config.maxExpandedBytes,files:config.maxFiles});
 const engineVersion=config.engineVersion??MOD_ENGINE_UNKNOWN;if(typeof engineVersion!=='string'||!/^git-[a-f0-9]{40}$/.test(engineVersion))reject('engine-identity');
 return Object.freeze({limits,engineVersion,localImport:config.localImport===true,catalogUrl:typeof config.catalogUrl==='string'&&config.catalogUrl?config.catalogUrl:null,allowedOrigins:modAllowedOrigins(config.allowedOrigins??[])});
}
export async function createBrowserModService({config,indexedDB=globalThis.indexedDB,fetch:fetchImpl,locks=globalThis.navigator?.locks,origin=globalThis.location?.origin,catalogCache,sleep,backend=null}={}){
 const settings=modServiceConfiguration(config),engine=settings.engineVersion,limits=settings.limits;
 const store=createModPackStore(backend??await openModPackBackend({indexedDB}),{limits});
 // The last good catalog index is kept in its own small database unless the caller supplies the cache (or null).
 if(catalogCache===undefined)catalogCache=settings.catalogUrl?await openModCatalogCache({indexedDB}).catch(()=>null):null;
 const catalog=settings.catalogUrl?createModCatalog({source:modCatalogSource(settings.catalogUrl,settings.allowedOrigins,origin),fetch:fetchImpl,cache:catalogCache,...(sleep?{sleep}:{})}):null;
 // One change at a time across tabs; the store's revision check still decides when no lock manager exists.
 const exclusive=work=>typeof locks?.request==='function'?locks.request(STORE_LOCK,{mode:'exclusive'},work):work();
 const releaseOf=s=>({key:s.key,id:s.id,version:s.version,dependencies:s.dependencies,conflicts:s.conflicts});
 const stopped=signal=>{if(signal?.aborted)reject('cancelled');};
 async function state(){
  const o=await store.overview(),active=o.entries.map(e=>e.key),installed=new Set(o.packs.map(p=>p.key));
  return{revision:o.revision,generation:o.generation,active,previous:o.previous,quota:{bytes:o.bytes,maxBytes:o.maxBytes,count:o.count,maxPacks:MOD_STORE_LIMITS.packs},engineVersion:engine,localImport:settings.localImport,catalog:catalog!==null,
   packs:o.packs.map(p=>({key:p.key,id:p.id,version:p.version,name:p.name,description:p.description,authors:p.authors,license:p.license,categories:p.categories,storedBytes:p.storedBytes,enabled:active.includes(p.key),retained:o.retained.includes(p.key),source:p.origin.source,dependencies:p.dependencies,conflicts:p.conflicts,
    content:p.content.map(c=>({type:c.type,label:modContentLabel(p.key,c.target)})),preview:p.preview!==null,missing:p.dependencies.filter(d=>!d.optional&&!installed.has(d.id+'@'+d.version)).map(d=>d.id+'@'+d.version)}))};
 }
 // Paths of saved references (the page reads them from its settings) that name this version's mounted files.
 async function inUse(summary,references){
  const wanted=new Set((references??[]).map(p=>String(p).toLowerCase()));if(!wanted.size)return;
  for(const item of summary.content)if(wanted.has((await modContentPath(summary.key,item)).toLowerCase()))reject('in-use',modContentLabel(summary.key,item.target));
 }
 async function browse({refresh=false,signal}={}){
  if(!catalog)return{configured:false,projects:[]};
  const index=await catalog.index({refresh,signal});
  return{configured:true,stale:index.stale,error:index.error,revision:index.revision,fetchedAt:index.fetchedAt,supportedAssetTypes:index.supportedAssetTypes,projects:index.projects.map(p=>({id:p.id,name:p.name.en.slice(0,200),categories:p.categories}))};
 }
 const support=(release,index)=>modReleaseSupport(release,{engineVersion:engine,catalogTypes:index.supportedAssetTypes,limits});
 async function details(id,{signal}={}){
  if(!catalog)reject('catalog-source');
  const index=await catalog.index({signal}),record=await catalog.project(id,{signal}),o=await store.overview(),active=o.entries.map(e=>e.key),p=record.project;
  return{id:p.id,name:p.name.en.slice(0,200),description:p.description.en.slice(0,2000),authors:p.authors.slice(0,8).map(a=>a.name),license:p.license,categories:p.categories,links:p.links??{},
   releases:record.releases.map(r=>({version:r.version,bytes:r.bytes,expandedBytes:r.expandedBytes,published:r.published??null,changelog:r.changelog??null,types:r.types??[],dependencies:r.dependencies??[],conflicts:r.conflicts??[],support:{...support(r,index),note:r.unsupportedReason??null},installed:o.packs.some(s=>s.key===r.id+'@'+r.version),enabled:active.includes(r.id+'@'+r.version)}))};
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
   if(stored){
    // A published (id, version, hash) never changes: a catalog that now disagrees with the installed bytes is refused.
    if(release&&stored.origin.source==='catalog'&&release.manifestSha256!==stored.manifestSha256)reject('catalog-changed',key);
    releases.set(key,{key,installed:true,bytes:0,release:null});names.set(key,stored.name);
    for(const dep of stored.dependencies)if(!dep.optional)await gather(dep.id,dep.version,depth+1);return;
   }
   if(!release){if(depth===0)reject('unknown-release',key);return;} //a missing dependency is reported by the resolver
   const can=support(release,index);if(!can.installable)reject(depth===0?can.reason:'dependency-unavailable',key+(depth===0?'':' '+can.reason));
   releases.set(key,{key,installed:false,bytes:release.bytes,release});available.set(key,{key,id:release.id,version:release.version,dependencies:release.dependencies,conflicts:release.conflicts});
   for(const dep of release.dependencies)if(!dep.optional)await gather(dep.id,dep.version,depth+1);
  }
  await gather(id,version,0);
  const resolved=resolveModInstall(id+'@'+version,o.entries.map(e=>e.key),available),needed=resolved.order.filter(key=>releases.has(key)&&!releases.get(key).installed);
  const downloadBytes=needed.reduce((n,key)=>n+releases.get(key).bytes,0);
  if(o.count+needed.length>MOD_STORE_LIMITS.packs||o.bytes+needed.reduce((n,key)=>n+releases.get(key).release.expandedBytes,0)>o.maxBytes)reject('store-quota');
  return{resolved,needed,releases,names,downloadBytes,index,overview:o};
 }
 async function plan(id,version,options){
  const p=await planned(id,version,options);
  return{root:id+'@'+version,downloadBytes:p.downloadBytes,selection:p.resolved.selection,replaced:p.resolved.replaced,overrides:[],packs:p.resolved.order.filter(key=>p.resolved.added.includes(key)||p.needed.includes(key)).map(key=>({key,name:p.names.get(key)??key,download:p.needed.includes(key),bytes:p.releases.get(key)?.bytes??0}))};
 }
 const sameRows=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 async function install(id,version,{signal,onProgress,references}={}){return exclusive(async()=>{
  const p=await planned(id,version,{signal}),progress=value=>{try{onProgress?.(value);}catch{}};
  for(const key of p.resolved.replaced)await inUse(p.overview.packs.find(s=>s.key===key),references);
  let done=0;
  for(const key of p.needed){
   stopped(signal);const {release}=p.releases.get(key),before=done;
   const bytes=await catalog.download(release,{signal,maxBytes:limits.archiveBytes,onProgress:loaded=>progress({stage:'download',key,loaded:before+loaded,total:p.downloadBytes})});done+=bytes.length;
   stopped(signal);progress({stage:'verify',key,loaded:done,total:p.downloadBytes});
   const decoded=await decodeModArchive(new File([bytes],'package.petzmod'),{limits,expectedSha256:release.sha256});
   // The record the plan was made from must describe exactly this manifest.
   let manifest;try{manifest=parseModManifest(new TextDecoder('utf-8',{fatal:true}).decode(decoded.manifestBytes));}catch{reject('manifest-json');}
   if(manifest?.id!==release.id||manifest.version!==release.version||!sameRows(manifest.dependencies,release.dependencies)||!sameRows(manifest.conflicts,release.conflicts))reject('catalog-mismatch',key);
   stopped(signal);
   await store.stage({manifestBytes:decoded.manifestBytes,files:decoded.files,expectedManifestSha256:release.manifestSha256,engineVersion:engine},{expectedRevision:(await store.overview()).revision,origin:{source:'catalog',packageSha256:release.sha256,packageBytes:release.bytes,catalog:catalog.source.index,catalogRevision:p.index.revision}});
  }
  stopped(signal);progress({stage:'activate',key:id+'@'+version,loaded:done,total:p.downloadBytes});
  const selected=await store.select(p.resolved.selection,{expectedRevision:(await store.overview()).revision,currentEngineVersion:engine});
  return{key:id+'@'+version,generation:selected.generation,added:p.resolved.added,replaced:p.resolved.replaced};
 });}
 // A package file the player chose. It is staged; it is enabled as well when the installed packs satisfy it.
 async function importLocal(file,{signal}={}){return exclusive(async()=>{
  if(!settings.localImport)reject('local-import-disabled');
  if(typeof File==='undefined'||!(file instanceof File))reject('archive','file');if(file.size<22||file.size>limits.archiveBytes)reject('archive-size');
  const digest=await sha256(new Uint8Array(await file.arrayBuffer()));stopped(signal);
  const decoded=await decodeModArchive(file,{limits,expectedSha256:digest});stopped(signal);
  const staged=await store.stage({manifestBytes:decoded.manifestBytes,files:decoded.files,expectedManifestSha256:null,engineVersion:engine},{expectedRevision:(await store.overview()).revision,origin:{source:'local',packageSha256:digest,packageBytes:file.size}});
  try{const o=await store.overview(),resolved=resolveModInstall(staged.key,o.entries.map(e=>e.key),new Map(o.packs.map(s=>[s.key,releaseOf(s)])));if(resolved.replaced.length)return{key:staged.key,enabled:false,reason:'version-conflict'};
   const selected=await store.select(resolved.selection,{expectedRevision:o.revision,currentEngineVersion:engine});return{key:staged.key,enabled:true,generation:selected.generation,reason:null};
  }catch(error){if(!(error instanceof ModPackError))throw error;return{key:staged.key,enabled:false,reason:error.code,detail:error.detail};}
 });}
 async function enable(key,{references}={}){return exclusive(async()=>{
  const o=await store.overview();if(!o.packs.some(s=>s.key===key))reject('missing-pack',String(key));
  const resolved=resolveModInstall(key,o.entries.map(e=>e.key),new Map(o.packs.map(s=>[s.key,releaseOf(s)])));
  for(const old of resolved.replaced)await inUse(o.packs.find(s=>s.key===old),references);
  const selected=await store.select(resolved.selection,{expectedRevision:o.revision,currentEngineVersion:engine});return{generation:selected.generation,added:resolved.added,replaced:resolved.replaced};
 });}
 // Refused while a saved reference names the version's content or another enabled pack requires it.
 async function disable(key,{references}={}){return exclusive(async()=>{
  const o=await store.overview(),summary=o.packs.find(s=>s.key===key);if(!summary)reject('missing-pack',String(key));
  const resolved=resolveModRemoval(key,o.entries.map(e=>e.key),new Map(o.packs.map(s=>[s.key,releaseOf(s)])));await inUse(summary,references);
  const selected=await store.select(resolved.selection,{expectedRevision:o.revision,currentEngineVersion:engine});return{generation:selected.generation};
 });}
 // Refused while the version is enabled, a saved reference names its content, or a running game has it mounted.
 async function remove(key,{references}={}){return exclusive(async()=>{
  const o=await store.overview(),summary=o.packs.find(s=>s.key===key);if(!summary)reject('missing-pack',String(key));
  if(o.entries.some(e=>e.key===key))reject('enabled',key);await inUse(summary,references);
  const erase=()=>store.remove(key,{expectedRevision:o.revision,release:true});
  if(typeof locks?.request!=='function')return erase();
  return locks.request(modMountedLockName(key),{mode:'exclusive',ifAvailable:true},lock=>{if(!lock)reject('in-use-running',key);return erase();});
 });}
 const rollback=()=>exclusive(async()=>{const selected=await store.rollback({expectedRevision:(await store.overview()).revision,currentEngineVersion:engine});return{generation:selected.generation,keys:selected.keys};});
 // Asked for by the player only: reads the records of installed catalog packs and nothing else.
 async function checkUpdates({signal}={}){
  if(!catalog)return{configured:false,updates:[],notices:[]};
  const index=await catalog.index({refresh:true,signal}),o=await store.overview(),updates=[],notices=[],ids=new Map();
  for(const s of o.packs)if(s.origin.source==='catalog'&&s.origin.catalog===catalog.source.index){const best=ids.get(s.id);if(!best||compareModVersions(s.version,best.version)>0)ids.set(s.id,s);}
  for(const [id,newest]of ids){
   stopped(signal);if(!index.projects.some(p=>p.id===id)){notices.push({key:newest.key,code:'not-in-catalog'});continue;}
   const record=await catalog.project(id,{signal});
   for(const s of o.packs.filter(x=>x.id===id&&x.origin.source==='catalog')){const row=record.releases.find(r=>r.version===s.version);if(row?.yanked===true)notices.push({key:s.key,code:'yanked'});else if(row&&row.manifestSha256!==s.manifestSha256)notices.push({key:s.key,code:'catalog-changed'});}
   const latest=record.releases.find(r=>support(r,index).installable);
   if(latest&&compareModVersions(latest.version,newest.version)>0)updates.push({id,name:newest.name,installed:newest.version,latest:latest.version,bytes:latest.bytes,enabled:o.entries.some(e=>e.key===newest.key)});
  }
  return{configured:true,stale:index.stale,updates,notices};
 }
 // An installed pack's preview picture (a checked PNG) and its notices, for the details view.
 async function preview(key){const pack=await store.read(key,{currentEngineVersion:engine});if(!pack||pack.manifest.preview===undefined)return null;return new Map(pack.files).get(pack.manifest.preview)??null;}
 async function notices(key){const pack=await store.read(key,{currentEngineVersion:engine});if(!pack)return[];const files=new Map(pack.files);return pack.manifest.notices.slice(0,16).map(path=>({path,text:new TextDecoder().decode(files.get(path)).slice(0,20000)}));}
 // Calls that read or change the store run one after another: the window may ask for two things at once.
 let tail=Promise.resolve();const queued=work=>(...args)=>{const run=tail.then(()=>work(...args));tail=run.catch(()=>{});return run;};
 return Object.freeze({browse,...Object.fromEntries(Object.entries({state,details,plan,install,importLocal,enable,disable,remove,rollback,checkUpdates,preview,notices}).map(([name,work])=>[name,queued(work)])),close:()=>store.close()});
}
// A copyable local report of one failure: the code, the pack and version, the detail and this build. Nothing
// here is sent anywhere; local paths are not included.
export function modFailureReport(error,{action='',key='',engineVersion=''}={}){
 const code=error instanceof ModPackError||typeof error?.code==='string'?error.code:'unexpected',detail=String(error?.detail??(code==='unexpected'?error?.message??error:'')).replace(/[A-Za-z]:\\[^\s"']*/g,'<path>').slice(0,300);
 return['Petz 5 Reframed Mods report','code: '+code,...(action?['action: '+action]:[]),...(key?['pack: '+key]:[]),...(detail?['detail: '+detail]:[]),...(engineVersion?['engine: '+engineVersion]:[])].join('\n');
}
