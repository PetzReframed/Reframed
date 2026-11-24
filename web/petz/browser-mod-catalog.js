// Mods (port addition, petz/interface/mods.md): the catalog client. It reads one generated index and, on demand, a project's
// record; it never crawls a repository or calls a hosting API. The source is the deployment's
// (PETZ_MODS_CATALOG_URL): this module accepts no address from the player or from catalog data other than
// relative paths below the catalog directory and https package addresses on an approved origin.
// Every response is read with a byte ceiling and checked against a fixed shape before use. The last good
// index is kept in this browser and used, marked stale, when the catalog cannot be reached.
import schema from './browser-mod-manifest-schema.js';
import {checkModManifestSchema,modPortablePath,parseModManifest,sha256} from './browser-mod-music-storage.js';
import {MOD_SUPPORTED_ASSET_TYPES,ModPackError} from './browser-mod-content-types.js';
import {MOD_PACK_LIMITS} from './browser-mod-pack.js';
const MiB=1024*1024,P=schema.properties,HEX={type:'string',minLength:64,maxLength:64,pattern:'^[0-9a-f]{64}$'};
export const MOD_CATALOG_LIMITS=Object.freeze({indexBytes:4*MiB,recordBytes:MiB,projects:4096,releases:1024,retryDelays:Object.freeze([500,2000]),requestMs:20000,packageMs:600000});
export const MOD_CATALOG_CACHE_DATABASE='petz-mods.catalog-cache.v1';
const reject=(code,detail)=>{throw new ModPackError(code,detail);};
// The catalog repository's catalog-v1 and project-record-v1 shapes. A release row may also carry what the
// installer must know before a download (dependencies, conflicts, compatibility, the asset types contained),
// its review state (installable, yanked) and display notes.
const INDEX={type:'object',properties:{catalogVersion:{const:1},supportedAssetTypes:{type:'array',items:P.categories.items,minItems:0,maxItems:12,uniqueItems:true},
 projects:{type:'array',items:{type:'object',properties:{id:P.id,name:P.name,categories:P.categories,record:{type:'string',minLength:1,maxLength:240}},required:['id','name','categories','record'],additionalProperties:false},minItems:0,maxItems:MOD_CATALOG_LIMITS.projects,uniqueItems:true}},required:['catalogVersion','supportedAssetTypes','projects'],additionalProperties:false};
const RELEASE={type:'object',properties:{id:P.id,version:P.version,package:{type:'string',minLength:1,maxLength:2048},sha256:HEX,bytes:{type:'integer',minimum:22,maximum:268435456},expandedBytes:{type:'integer',minimum:0,maximum:268435456},manifestSha256:HEX,sourceCommit:{type:'string',minLength:40,maxLength:40,pattern:'^[0-9a-f]{40}$'},
 installable:{type:'boolean'},validation:{enum:['structure-only','engine-adapters']},unsupportedReason:{type:'string',minLength:1,maxLength:240},dependencies:P.dependencies,conflicts:P.conflicts,compatibility:P.compatibility,types:P.categories,yanked:{type:'boolean'},published:{type:'string',minLength:1,maxLength:40},changelog:{type:'string',minLength:1,maxLength:4000}},
 required:['id','version','package','sha256','bytes','expandedBytes','manifestSha256','sourceCommit','installable','validation'],additionalProperties:false};
const RECORD={type:'object',properties:{project:{type:'object',properties:{id:P.id,name:P.name,description:P.description,authors:P.authors,categories:P.categories,license:P.license,links:P.links},required:['id','name','description','authors','categories','license'],additionalProperties:false},
 releases:{type:'array',items:RELEASE,minItems:0,maxItems:MOD_CATALOG_LIMITS.releases,uniqueItems:true}},required:['project','releases'],additionalProperties:false};
function shaped(bytes,shape,code){
 let value;try{value=parseModManifest(new TextDecoder('utf-8',{fatal:true}).decode(bytes));checkModManifestSchema(value,shape);}catch(error){reject(code,String(error?.message??'').replace(/^Music pack: /,'').slice(0,120));}
 return value;
}
const loopback=url=>url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname);
// Origins are "https://host[:port]"; plain http only for this machine (development and the checks).
export function modAllowedOrigins(list){
 if(!Array.isArray(list)||list.length>16)reject('catalog-source','origins');
 return Object.freeze(list.map(text=>{let url;try{url=new URL(text);}catch{reject('catalog-source','origin');}if(url.origin!==text||(url.protocol!=='https:'&&!loopback(url)))reject('catalog-source','origin');return url.origin;}));
}
// The deployment's catalog address: an absolute path on the game's own origin, or an address on an approved origin.
export function modCatalogSource(address,allowedOrigins,pageOrigin){
 if(typeof address!=='string'||!address||address.length>2048)reject('catalog-source','address');
 let url;try{url=new URL(address,pageOrigin);}catch{reject('catalog-source','address');}
 const own=address.startsWith('/')&&!address.startsWith('//')&&url.origin===pageOrigin;
 if(url.username||url.password||url.hash||url.search||!url.pathname.endsWith('.json'))reject('catalog-source','address');
 if(!own&&!(allowedOrigins.includes(url.origin)&&(url.protocol==='https:'||loopback(url))))reject('catalog-source','origin');
 return Object.freeze({index:url.href,base:url.href.slice(0,url.href.lastIndexOf('/')+1),origins:Object.freeze([...new Set([url.origin,...allowedOrigins])])});
}
// SemVer precedence (build metadata ignored).
export function compareModVersions(a,b){
 const parse=v=>{const [core,pre]=v.split('+')[0].split(/-(.*)/s);return{n:core.split('.').map(Number),pre:pre===undefined?null:pre.split('.')};},x=parse(a),y=parse(b);
 for(let i=0;i<3;i++)if(x.n[i]!==y.n[i])return x.n[i]<y.n[i]?-1:1;
 if(x.pre===null||y.pre===null)return x.pre===y.pre?0:x.pre===null?1:-1;
 for(let i=0;i<Math.max(x.pre.length,y.pre.length);i++){const p=x.pre[i],q=y.pre[i];if(p===undefined)return -1;if(q===undefined)return 1;if(p===q)continue;const pn=/^\d+$/.test(p),qn=/^\d+$/.test(q);if(pn&&qn)return Number(p)<Number(q)?-1:1;if(pn!==qn)return pn?-1:1;return p<q?-1:1;}
 return 0;
}
// Whether this build can install a release, and the stable reason when it cannot.
export function modReleaseSupport(release,{engineVersion,catalogTypes=MOD_SUPPORTED_ASSET_TYPES,limits=MOD_PACK_LIMITS}={}){
 const no=reason=>({installable:false,reason});
 if(release.installable!==true||release.validation!=='engine-adapters')return no('not-installable');if(release.yanked===true)return no('yanked');
 if(!release.dependencies||!release.conflicts||!release.compatibility||!release.types)return no('incomplete-record');
 if(release.types.some(type=>!MOD_SUPPORTED_ASSET_TYPES.includes(type)||!catalogTypes.includes(type)))return no('unsupported-type');
 if(release.compatibility.assetApi!==1||release.compatibility.capabilities.length)return no('unsupported-capability');
 if(release.compatibility.engine!=='*'&&release.compatibility.engine!==engineVersion)return no('engine-mismatch');
 if(release.bytes>limits.archiveBytes||release.expandedBytes>limits.expandedBytes)return no('too-large');
 return{installable:true,reason:null};
}
// The last good index, one record in its own small database.
export async function openModCatalogCache({indexedDB=globalThis.indexedDB,name=MOD_CATALOG_CACHE_DATABASE}={}){
 const db=await new Promise((resolve,reject)=>{const q=indexedDB.open(name,1);q.onupgradeneeded=()=>q.result.createObjectStore('index');q.onerror=()=>reject(q.error);q.onblocked=()=>reject(Error('Mod catalog cache blocked'));q.onsuccess=()=>resolve(q.result);});
 const run=(mode,work)=>new Promise((resolve,reject)=>{const t=db.transaction('index',mode);let result;t.oncomplete=()=>resolve(result);t.onabort=()=>reject(t.error??Error('Mod catalog cache aborted'));t.onerror=()=>{};const q=work(t.objectStore('index'));q.onsuccess=()=>{result=q.result;};});
 return{read:()=>run('readonly',s=>s.get('last')),write:value=>run('readwrite',s=>s.put(value,'last')),close:()=>db.close()};
}
export function createModCatalog({source,fetch:fetchImpl=globalThis.fetch?.bind(globalThis),cache=null,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)),now=Date.now,limits=MOD_CATALOG_LIMITS}={}){
 if(!source?.index||!source.base||!Array.isArray(source.origins)||typeof fetchImpl!=='function')reject('catalog-source');
 const records=new Map();let current=null,latestRequest=0;
 const allowed=address=>{let url;try{url=new URL(address);}catch{return false;}return source.origins.includes(url.origin);};
 // One bounded GET: no credentials, no referrer; a redirect must end on an approved origin; the body is read
 // in chunks and abandoned as soon as it passes the ceiling.
 async function once(address,maxBytes,{signal:outer,onProgress,cacheMode,budgetMs=limits.requestMs,exactSize=false}){
  // The time budget of one request, headers and body together; the caller's signal cancels it too.
  const control=new AbortController(),signal=control.signal,stop=()=>control.abort();let late=false;
  const timer=setTimeout(()=>{late=true;stop();},budgetMs);if(outer?.aborted)stop();outer?.addEventListener?.('abort',stop,{once:true});
  try{return await read();}
  catch(error){stop();if(late&&!outer?.aborted)reject('timeout');throw error;}
  finally{clearTimeout(timer);outer?.removeEventListener?.('abort',stop);}
  async function read(){
  let response;try{response=await fetchImpl(address,{method:'GET',mode:'cors',credentials:'omit',redirect:'follow',referrerPolicy:'no-referrer',cache:cacheMode,signal});}catch(error){if(signal?.aborted)reject('cancelled');throw Object.assign(new ModPackError('network',String(error?.message??error).slice(0,120)),{retry:true});}
  if(response.url&&!allowed(response.url))reject('origin-not-allowed');
  if(response.status===429||(response.status===403&&response.headers?.get?.('x-ratelimit-remaining')==='0'))reject('rate-limited');
  if(!response.ok)throw Object.assign(new ModPackError('http-status',String(response.status)),{retry:response.status>=500});
  const declared=Number(response.headers?.get?.('content-length')??NaN);if(Number.isFinite(declared)&&declared>maxBytes)reject('download-size');
  const reader=response.body?.getReader?.();
  if(!reader){const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.length>maxBytes)reject('download-size');onProgress?.(bytes.length);return bytes;}
  // Package manifests specify the exact byte count. Fill the final buffer
  // as chunks arrive so a large download need not retain a second copy.
  const chunks=exactSize?null:[];
  let output=null,total=0;
  try{for(;;){
   const {done,value}=await reader.read();if(done)break;
   const next=total+value.length;
   if(next>maxBytes){await reader.cancel().catch(()=>{});reject('download-size');}
   if(exactSize){
    if(value.length){output??=new Uint8Array(maxBytes);output.set(value,total);}
   }else chunks.push(value);
   total=next;onProgress?.(total);
  }}
  catch(error){if(error instanceof ModPackError)throw error;if(signal?.aborted)reject('cancelled');throw Object.assign(new ModPackError('network','interrupted'),{retry:true});}
  if(exactSize){if(total!==maxBytes)reject('download-size','length');return output;}
  const bytes=new Uint8Array(total);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}return bytes;
  }
 }
 async function get(address,maxBytes,options={}){
  if(!allowed(address))reject('origin-not-allowed');
  for(let attempt=0;;attempt++){
   try{return await once(address,maxBytes,{cacheMode:'default',...options});}
   catch(error){if(!(error instanceof ModPackError)||error.retry!==true||attempt>=limits.retryDelays.length)throw error;await sleep(limits.retryDelays[attempt]);if(options.signal?.aborted)reject('cancelled');}
  }
 }
 const below=(path,code)=>{try{modPortablePath(path);}catch{reject(code,'path');}return source.base+path;};
 function accept(bytes){
  const index=shaped(bytes,INDEX,'catalog-index');if(new Set(index.projects.map(p=>p.id)).size!==index.projects.length)reject('catalog-index','duplicate project');
  for(const project of index.projects)below(project.record,'catalog-index');return index;
 }
 // The index. A failed refresh falls back to the last good copy from this source, marked stale. A refresh also
 // forgets the project records read so far: a record can gain a release without the index changing.
 async function index({refresh=false,signal}={}){
  if(current&&!refresh)return current;
  const request=++latestRequest;
  let failure=null;
  try{const bytes=await get(source.index,limits.indexBytes,{signal,cacheMode:'no-cache'}),value=accept(bytes),revision=await sha256(bytes);
   const fresh={...value,revision,stale:false,fetchedAt:now(),error:null};
   // An older cold request may still provide the first usable offline copy.
   if(request!==latestRequest&&current)return current;
   records.clear();current=fresh;
   try{await cache?.write({source:source.index,bytes,revision,fetchedAt:current.fetchedAt});}catch{}
   return current;
  }catch(error){failure=error;if(error instanceof ModPackError&&error.code==='cancelled')throw error;}
  if(request!==latestRequest&&current)return current;
  const beforeRead=current;
  let fallback=beforeRead,kept=null;try{kept=await cache?.read();}catch{}
  if(kept&&kept.source===source.index&&kept.bytes instanceof Uint8Array&&kept.bytes.length<=limits.indexBytes){
   try{
    const value=accept(kept.bytes),revision=await sha256(kept.bytes);
    if(revision===kept.revision&&(!fallback||kept.fetchedAt>=fallback.fetchedAt)){
     fallback={...value,revision,fetchedAt:kept.fetchedAt};
    }
   }catch{}
  }
  if(request!==latestRequest&&current)return current;
  // A pending Browse can publish the first verified index during the cache read or digest.
  if(current&&current!==beforeRead&&(!fallback||current.fetchedAt>=fallback.fetchedAt))fallback=current;
  if(!fallback)throw failure;
  const stale={...fallback,stale:true,error:failure.code??'network'};
  if(request===latestRequest){
   if(current&&current.revision!==stale.revision)records.clear();
   current=stale;
  }
  return stale;
 }
 // One project's record, fetched when the player opens it or a plan needs it.
 async function project(id,{signal}={}){
  const list=await index({signal}),entry=list.projects.find(p=>p.id===id);if(!entry)reject('unknown-project',String(id).slice(0,120));
  if(records.has(id))return records.get(id);
  const value=shaped(await get(below(entry.record,'catalog-index'),limits.recordBytes,{signal,cacheMode:'no-cache'}),RECORD,'catalog-record');
  if(value.project.id!==id||value.releases.some(r=>r.id!==id)||new Set(value.releases.map(r=>r.version)).size!==value.releases.length)reject('catalog-record','identity');
  value.releases.sort((a,b)=>compareModVersions(b.version,a.version));
  if(current===list)records.set(id,value);
  return value;
 }
 // The package bytes of a release: its exact declared size, from a relative path or an approved https origin.
 async function download(release,{signal,onProgress,maxBytes=MOD_PACK_LIMITS.archiveBytes}={}){
  if(!Number.isSafeInteger(release.bytes)||release.bytes<1||release.bytes>maxBytes||release.bytes>MOD_PACK_LIMITS.archiveBytes)reject('download-size');
  const address=/^https:\/\//.test(release.package)?release.package:below(release.package,'catalog-record');
  const bytes=await get(address,release.bytes,{signal,budgetMs:limits.packageMs,exactSize:true,onProgress:onProgress?loaded=>onProgress(loaded,release.bytes):undefined});
  if(bytes.length!==release.bytes)reject('download-size','length');return bytes;
 }
 return Object.freeze({source,index,project,download});
}
