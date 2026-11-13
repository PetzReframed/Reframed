// Mods (port addition, mods.md): the installed-pack store. Its own IndexedDB database, apart from pets, photos,
// playscenes and uploads, on the music storage component's backend (browser-mod-music-storage.js): immutable
// pack versions, a revision counter every write compares and swaps, the active selection with its generation
// and lockfile published in one transaction with the previous selection and the retention list, and
// transaction rollback on any failure. This store adds the general validator (browser-mod-pack.js), selection
// checks (browser-mod-resolver.js), a listing without pack bytes, per-pack verification at startup, return to the
// previous selection and the explicit release of a deselected version.
import {openMusicPackBackend} from './browser-mod-music-storage.js';
import {validateModPack,admitModWork,MOD_PACK_LIMITS} from './browser-mod-pack.js';
import {checkModSelection,MOD_RESOLVER_LIMITS} from './browser-mod-resolver.js';
import {ModPackError} from './browser-mod-content-types.js';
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
  dependencies:m.dependencies.map(d=>({id:d.id,version:d.version,optional:d.optional})),conflicts:[...m.conflicts],content:pack.content.map(c=>({type:c.type,target:c.target,sha256:c.sha256})),preview:m.preview??null,notices:[...m.notices],engine:m.compatibility.engine,origin:originOf(pack.origin)};
}
function checkSummary(s,key){
 if(!s||s.key!==key||!hex(s.manifestSha256)||!count(s.storedBytes)||s.storedBytes<1||s.storedBytes>MOD_PACK_LIMITS.expandedBytes||!count(s.decodedBytes)||s.decodedBytes>MOD_PACK_LIMITS.decodedBytes)reject('stored-summary',String(key));
 if(!text(s.id,120)||!text(s.version,80)||s.id+'@'+s.version!==key||!text(s.name,200)||!text(s.description,2000)||!text(s.license,240)||!text(s.engine,120))reject('stored-summary',key);
 for(const [rows,max,ok]of [[s.authors,8,x=>text(x,120)],[s.categories,12,x=>text(x,40)],[s.dependencies,64,x=>x&&text(x.id,120)&&text(x.version,80)&&typeof x.optional==='boolean'],[s.conflicts,64,x=>text(x,120)],[s.content,MOD_PACK_LIMITS.files,x=>x&&text(x.type,40)&&text(x.target,240)&&hex(x.sha256)],[s.notices,64,x=>text(x,240)]])if(!Array.isArray(rows)||rows.length>max||!rows.every(ok))reject('stored-summary',key);
 if(s.preview!==null&&!text(s.preview,240))reject('stored-summary',key);
 try{originOf(s.origin);}catch{reject('stored-summary',key);}
 return s;
}
function checkSummaryBudget(summaries){let bytes=0,decoded=0;for(const s of summaries){bytes+=s.storedBytes;decoded+=s.decodedBytes;}if(summaries.length>MOD_STORE_LIMITS.selected||bytes>MOD_STORE_LIMITS.selectedBytes||decoded>MOD_STORE_LIMITS.selectedDecodedBytes)reject('selection-size');}
export const MOD_STORE_PROFILE=Object.freeze({installedBytes:MOD_STORE_LIMITS.installedBytes,packs:MOD_STORE_LIMITS.packs,selected:MOD_STORE_LIMITS.selected,summaryOf:modPackSummary,checkSummary,checkSummaryBudget});
export const openModPackBackend=({indexedDB=globalThis.indexedDB,name=MOD_STORE_DATABASE}={})=>openMusicPackBackend({indexedDB,name,profile:MOD_STORE_PROFILE});
// The backend reports its own failures as plain errors; give the ones a player can meet a stable code.
function coded(error){
 if(error instanceof ModPackError)return error;const message=String(error?.message??error);
 const code=/revision conflict/.test(message)?'revision-conflict':/retained by selection/.test(message)?'retained':/installed quota|stored quota/.test(message)?'store-quota':error?.name==='QuotaExceededError'?'browser-quota':/immutable version already installed/.test(message)?'already-installed':/blocked|closed|aborted/i.test(message)||error?.name==='AbortError'?'store-unavailable':'store';
 return Object.assign(new ModPackError(code,message.replace(/^Music pack: /,'').slice(0,160)),{cause:error});
}
const guarded=work=>admitModWork(async()=>{try{return await work();}catch(error){throw coded(error);}});
const release=summary=>({key:summary.key,id:summary.id,version:summary.version,dependencies:summary.dependencies,conflicts:summary.conflicts});
export function createModPackStore(backend,{maxBytes=MOD_STORE_LIMITS.installedBytes,limits=MOD_PACK_LIMITS}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>MOD_STORE_LIMITS.installedBytes)reject('limits','store quota');
 const engineOf=value=>{if(typeof value!=='string'||!/^git-[a-f0-9]{40}$/.test(value))reject('engine-identity');return value;};
 // Checks a stored record again in full (every hash and header) against this build and its summary.
 async function verify(record,summary,engine){
  if(!record||record.key!==summary.key)reject('missing-pack',summary.key);
  const pack=await validateModPack({manifestBytes:record.manifestBytes,files:new Map(record.files),expectedManifestSha256:summary.manifestSha256,engineVersion:engine,limits});
  pack.origin=originOf(record.origin);if(pack.key!==summary.key||JSON.stringify(modPackSummary(pack))!==JSON.stringify(summary))reject('stored-summary',summary.key);
  return pack;
 }
 // Staging: validates one pack and adds it as an immutable version. The active selection is not touched.
 function stage(input,{expectedRevision,origin}={}){return guarded(async()=>{
  const pack=await validateModPack({...input,limits});pack.origin=originOf(origin);checkSummary(modPackSummary(pack),pack.key);
  const meta=await backend.change(pack.key,expectedRevision,(current,old)=>{if(old)reject('already-installed',pack.key);const total=current.bytes+pack.storedBytes;if(total>maxBytes||current.count>=MOD_STORE_LIMITS.packs)reject('store-quota');return{record:pack,meta:{revision:current.revision+1,bytes:total,count:current.count+1}};});
  return{key:pack.key,revision:meta.revision};
 });}
 function overview(){return guarded(async()=>{const o=await backend.overview();return{revision:o.meta.revision,bytes:o.meta.bytes,count:o.meta.count,maxBytes,generation:o.active.generation,entries:o.active.entries,lock:o.active.lock??null,previous:o.previous?{generation:o.previous.generation,keys:o.previous.entries.map(e=>e.key)}:null,retained:o.retained,packs:o.summaries};});}
 // Publishes keys as the active selection (the lockfile) only when every one verifies and the set is consistent.
 function select(keys,{expectedRevision,currentEngineVersion}={}){return guarded(async()=>{
  const engine=engineOf(currentEngineVersion);if(!Array.isArray(keys)||keys.some(k=>typeof k!=='string')||new Set(keys).size!==keys.length||keys.length>MOD_STORE_LIMITS.selected)reject('selection-size');
  const wanted=[...keys].sort();if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)reject('revision-conflict');
  const snapshot=await backend.selectionSnapshot(wanted);if(snapshot.meta.revision!==expectedRevision)reject('revision-conflict');
  const packs=[];for(let i=0;i<wanted.length;i++)packs.push(await verify(snapshot.records[i],snapshot.summaries[i],engine));
  const available=new Map(snapshot.summaries.map(s=>[s.key,release(s)])),order=checkModSelection(wanted,available);
  const entries=packs.map(p=>({key:p.key,manifestSha256:p.manifestSha256,engineVersion:engine}));
  // The lockfile: exact versions and hashes, where each came from, its resolved dependencies, the mount order.
  const lock={lockVersion:1,assetApi:1,engineVersion:engine,order,overrides:[],packs:packs.map(p=>({key:p.key,id:p.id,version:p.version,manifestSha256:p.manifestSha256,...p.origin,dependencies:p.manifest.dependencies.filter(d=>available.has(d.id+'@'+d.version)).map(d=>d.id+'@'+d.version)}))};
  const published=await backend.publishSelection(entries,expectedRevision,lock);return{revision:published.revision,generation:published.generation,keys:wanted};
 });}
 // The active selection for a starting game. Each pack is verified on its own: one that fails (and every pack
 // that requires it) is reported in failed and left out; the others are returned in mount order.
 function activeSnapshot({currentEngineVersion}={}){return guarded(async()=>{
  const engine=engineOf(currentEngineVersion),snapshot=await backend.selectionSnapshot(null),good=new Map(),failed=[];
  for(let i=0;i<snapshot.summaries.length;i++){const summary=snapshot.summaries[i];try{good.set(summary.key,await verify(snapshot.records[i],summary,engine));}catch(error){failed.push({key:summary.key,code:error instanceof ModPackError?error.code:'store',detail:String(error?.detail??error?.message??'').slice(0,160)});}}
  const available=new Map(snapshot.summaries.map(s=>[s.key,release(s)]));let order=[];
  try{order=checkModSelection(snapshot.summaries.map(s=>s.key),available);}catch(error){for(const key of good.keys())failed.push({key,code:error.code??'store',detail:String(error.detail??'')});good.clear();}
  for(const key of order){const pack=good.get(key);if(!pack)continue;const missing=pack.manifest.dependencies.find(d=>!d.optional&&!good.has(d.id+'@'+d.version));if(missing){good.delete(key);failed.push({key,code:'dependency-failed',detail:missing.id+'@'+missing.version});}}
  return{revision:snapshot.meta.revision,generation:snapshot.active.generation,engineVersion:engine,entries:snapshot.active.entries,lock:snapshot.active.lock??null,packs:order.filter(key=>good.has(key)).map(key=>good.get(key)),failed};
 });}
 function read(key,{currentEngineVersion}={}){return guarded(async()=>{const engine=engineOf(currentEngineVersion),o=await backend.overview(),summary=o.summaries.find(s=>s.key===key);if(!summary)return null;return verify(await backend.read(key),summary,engine);});}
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
 return Object.freeze({stage,overview,select,activeSnapshot,read,remove,rollback,close:()=>backend.close()});
}
