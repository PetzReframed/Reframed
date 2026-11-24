// Mods (port addition, petz/interface/mods.md): validation of one resource pack, and bounded decoding of its .petzmod archive.
// A pack is hostile input. Order of work: byte budgets, exact JSON (no duplicate members), the pinned v1 schema,
// compatibility, then every listed file's path, type, size and header before any bulk copy; the caller's bytes
// are then copied once (later changes by the caller cannot reach the result), hashed and checked again.
// The result is what the store keeps (browser-mod-store.js). Nothing is mounted or executed here.
import schema from './browser-mod-manifest-schema.js';
import {decodeBackupArchive} from '../shared/browser-file-backup.js';
import {checkModManifestSchema,modPortablePath,parseModManifest,sha256} from './browser-mod-music-storage.js';
import {MOD_FILE_TYPES,MOD_FORBIDDEN_EXTENSIONS,ModPackError,modPlaysceneFileName} from './browser-mod-content-types.js';
const MiB=1024*1024;
// Breed-pack admission is exercised independently of the catalog until adoption and save reopening pass.
const breedMember=Object.freeze({content:true,extensions:['.cat','.dog'],maxBytes:4*MiB,perPack:16});
// Hard ceilings of the browser installer. A deployment (PETZ_MODS_MAX_*) and a caller may only tighten them.
export const MOD_PACK_LIMITS=Object.freeze({manifestBytes:MiB,files:64,fileBytes:64*MiB,expandedBytes:128*MiB,archiveBytes:129*MiB,decodedBytes:256*MiB});
export {MOD_ENGINE_UNKNOWN} from './browser-mod-engine.js';
const reject=(code,detail)=>{throw new ModPackError(code,detail);};
export function modPackLimits(overrides={}){
 if(overrides===null||typeof overrides!=='object'||Array.isArray(overrides))reject('limits');
 const limits={...MOD_PACK_LIMITS};
 for(const key of Object.keys(overrides)){if(overrides[key]===undefined)continue;if(!Object.hasOwn(MOD_PACK_LIMITS,key)||!Number.isSafeInteger(overrides[key])||overrides[key]<1||overrides[key]>MOD_PACK_LIMITS[key])reject('limits',key);limits[key]=overrides[key];}
 return Object.freeze(limits);
}
const owned=(b,max)=>b instanceof Uint8Array&&b.buffer instanceof ArrayBuffer&&!b.buffer.resizable&&b.length<=max;
const engine=value=>typeof value==='string'&&/^git-[a-f0-9]{40}$/.test(value);
const extension=path=>{const name=path.slice(path.lastIndexOf('/')+1),dot=name.lastIndexOf('.');return dot<0?'':name.slice(dot).toLowerCase();};
function portable(value,code='unsafe-path'){try{return modPortablePath(value);}catch{reject(code,typeof value==='string'?value.slice(0,80):'');}}
// Called for downloaded content and an installed copy reused by a catalog plan. An author may
// allow every engine while a review covers only one. A review cannot widen the author's range.
export function checkModCatalogRelease(release,pack){
 const mismatch=()=>reject('catalog-mismatch',release.id+'@'+release.version);
 if(release.id!==pack.id||release.version!==pack.version||release.dependencies.length!==pack.dependencies.length||
    release.conflicts.length!==pack.conflicts.length||release.conflicts.some((id,i)=>id!==pack.conflicts[i]))mismatch();
 if(release.dependencies.some((dep,i)=>{
  const other=pack.dependencies[i];
  return dep.id!==other.id||dep.version!==other.version||dep.optional!==other.optional;
 }))mismatch();
 if(release.compatibility&&pack.engine!=='*'&&release.compatibility.engine!==pack.engine)mismatch();
 if(release.types&&(release.types.length!==pack.types.size||release.types.some(type=>!pack.types.has(type))))mismatch();
 if(release.expandedBytes!==undefined&&release.expandedBytes!==pack.expandedBytes)mismatch();
}
// One validation at a time in this realm bounds concurrent copies of pack bytes.
let busy=false;
export async function admitModWork(work){if(busy)reject('busy');busy=true;try{return await work();}finally{busy=false;}}
// manifestBytes: the exact manifest.json bytes. files: Map of listed path to bytes. expectedManifestSha256: the
// catalog's value, or null for a local package (the hash found is then the pack's identity).
// engineVersion: this build ("git-<commit>", or MOD_ENGINE_UNKNOWN).
export function validateModPack(input){return validatePack(input);}
async function validatePack({manifestBytes,files,expectedManifestSha256=null,engineVersion,limits=MOD_PACK_LIMITS,allowBreedPacks=false}={},catalogRelease){
 if(!owned(manifestBytes,limits.manifestBytes))reject('manifest-size');
 if(expectedManifestSha256!==null&&!/^[a-f0-9]{64}$/.test(String(expectedManifestSha256)))reject('expected-identity');
 if(!engine(engineVersion))reject('engine-identity');
 const ownedManifest=manifestBytes.slice();let manifest;
 try{manifest=parseModManifest(new TextDecoder('utf-8',{fatal:true}).decode(ownedManifest));}catch{reject('manifest-json');}
 try{checkModManifestSchema(manifest,schema);}catch(error){reject('manifest-schema',String(error?.message??'').replace(/^Music pack: /,''));}
 const c=manifest.compatibility;
 if(c.assetApi!==1||c.capabilities.length)reject('unsupported-capability');
 if(c.engine!=='*'&&c.engine!==engineVersion)reject('engine-mismatch');
 if(manifest.overrides.length)reject('unsupported-override');
 if(manifest.conflicts.includes(manifest.id))reject('manifest-schema','self conflict');
 if(new Set(manifest.dependencies.map(d=>d.id)).size!==manifest.dependencies.length||manifest.dependencies.some(d=>d.id===manifest.id))reject('manifest-schema','dependency ids');
 if(!(files instanceof Map)||files.size!==manifest.files.length||files.size>limits.files)reject('file-count');
 const fileType=type=>type==='breeds'&&allowBreedPacks===true?breedMember:Object.hasOwn(MOD_FILE_TYPES,type)?MOD_FILE_TYPES[type]:null;
 let total=ownedManifest.length,contents=0;const paths=new Set(),targets=new Set(),counts={};
 for(const row of manifest.files){
  const key=portable(row.path);if(key==='manifest.json'||paths.has(key))reject('duplicate-path',row.path);paths.add(key);
  const type=fileType(row.type);if(!type)reject('unsupported-type',row.type);
  const ending=extension(row.path);if(MOD_FORBIDDEN_EXTENSIONS.includes(ending)||!type.extensions.includes(ending))reject('file-extension',row.path);
  if(row.behaviorFamily!==undefined)reject('unsupported-behavior');
  if(row.bytes>Math.min(type.maxBytes,limits.fileBytes))reject('file-size',row.path);
  total+=row.bytes;if(total>limits.expandedBytes)reject('expanded-size');
  counts[row.type]=(counts[row.type]??0)+1;if(counts[row.type]>(type.perPack??limits.files))reject('type-count',row.type);
  if(type.content){
   contents++;if(!manifest.categories.includes(row.type))reject('type-not-in-categories',row.type);
   if(typeof row.target!=='string'||!row.target.startsWith(manifest.id+':'))reject('target-namespace',row.path);
   const label=row.target.slice(manifest.id.length+1);portable(label,'target-namespace');
   if(row.type==='playscenes')modPlaysceneFileName(label,row.target);
   const folded=row.target.toLowerCase();if(targets.has(folded))reject('duplicate-target',row.target);targets.add(folded);
  }else if(row.target!==undefined)reject('metadata-target',row.path);
  if(!files.has(row.path))reject('missing-file',row.path);
 }
 if(!contents)reject('no-content');
 if(catalogRelease)checkModCatalogRelease(catalogRelease,{...manifest,engine:c.engine,expandedBytes:total,
  types:new Set(Object.keys(counts).filter(type=>fileType(type).content))});
 for(const path of manifest.notices)if(!manifest.files.some(r=>r.path===path&&r.type==='notice'))reject('notice-not-listed',path);
 if(manifest.preview!==undefined&&!manifest.files.some(r=>r.path===manifest.preview&&r.type==='preview'))reject('preview-not-listed');
 // Sizes and headers before the bulk copies; the copies are checked again after hashing.
 const inspect=(row,b)=>{
  if(!owned(b,row.bytes)||b.length!==row.bytes)reject('declared-size',row.path);
  if(b.length>=4&&b[0]===0x50&&b[1]===0x4b&&(b[2]===3&&b[3]===4||b[2]===5&&b[3]===6))reject('nested-archive',row.path);
  if(b.length>=40&&String.fromCharCode(...b.subarray(0,40)).startsWith('version https://git-lfs.github.com/spec'))reject('lfs-pointer',row.path);
  // The breed inspector reads the complete module. Run it once on the verified, owned copy.
  return row.type==='breeds'?{}:fileType(row.type).check(b);
 };
 let decoded=0;
 for(const row of manifest.files){decoded+=inspect(row,files.get(row.path)).decodedBytes??0;if(decoded>limits.decodedBytes)reject('decoded-size');}
 // Copy every caller byte synchronously, before the first await.
 const copies=new Map();for(const row of manifest.files){const b=files.get(row.path);if(!owned(b,row.bytes)||b.length!==row.bytes)reject('declared-size',row.path);copies.set(row.path,b.slice());}
 const manifestSha256=await sha256(ownedManifest);if(expectedManifestSha256!==null&&manifestSha256!==expectedManifestSha256)reject('manifest-hash');
 const content=[],breedOwners=[];decoded=0;
 for(const row of manifest.files){
  const b=copies.get(row.path);if(await sha256(b)!==row.sha256)reject('file-hash',row.path);
  let info=inspect(row,b);
  if(row.type==='breeds'){
   const {inspectCustomBreedFile,additiveBreedClash}=await import('./custom-breed-file.js');
   const name=row.path.slice(row.path.lastIndexOf('/')+1);
   try{info=inspectCustomBreedFile(name,b);}catch(error){reject('invalid-breed',error.code??name);}
   const clash=additiveBreedClash(info,breedOwners);
   if(info.replaces||clash)reject('path-collision',clash?.detail??name);
   breedOwners.push(info);
  }
  decoded+=info.decodedBytes??0;if(decoded>limits.decodedBytes)reject('decoded-size');
  if(fileType(row.type).content)content.push({type:row.type,target:row.target,path:row.path,sha256:row.sha256,bytes:row.bytes,info});
 }
 return{key:manifest.id+'@'+manifest.version,id:manifest.id,version:manifest.version,manifest,manifestBytes:ownedManifest,manifestSha256,files:[...copies],storedBytes:total,decodedBytes:decoded,content,engineVersion};
}
// Reads a .petzmod File with the bounded archive policy: STORE members only, portable case-distinct paths, the
// manifest and every member within the limits before extraction, optional exact archive SHA-256.
export async function decodeModArchive(file,{limits=MOD_PACK_LIMITS,expectedSha256=null,includeArchiveSha256=false}={}){
 if(typeof File==='undefined'||!(file instanceof File))reject('archive','file');
 if(file.size<22||file.size>limits.archiveBytes)reject('archive-size');
 const paths={test(value){try{modPortablePath(value);return true;}catch{return false;}}};
 try{
  const decoded=await decodeBackupArchive(file,'manifest.json',paths,{archiveBytes:limits.archiveBytes,fileBytes:limits.expandedBytes,manifestBytes:limits.manifestBytes,files:limits.files,nameBytes:240,memberBytes:limits.fileBytes,methods:[0],caseFoldPaths:true,includeManifestBytes:true,includeArchiveSha256,...(expectedSha256===null?{}:{expectedSha256})});
  return{manifestBytes:decoded.manifestBytes,files:decoded.members,...(includeArchiveSha256?{archiveSha256:decoded.archiveSha256}:{})};
 }catch(error){
  if(error instanceof ModPackError)throw error;
  const text=String(error?.message??error);reject(text.includes('SHA-256 mismatch')?'archive-hash':'archive',text.replace(/^Invalid file library backup: /,'').slice(0,160));
 }
}

// Installer requests validate the bounded ZIP before anything leaves the worker. The decoded
// STORE slices share the ZIP; only the validator's standalone manifest/member copies leave this call.
export async function readModPackageFile(file,options){
 const decoded=await decodeModArchive(file,options);
 if(!options?.validation)return decoded;
 const {engineVersion,expectedManifestSha256,catalogRelease,allowBreedPacks}=options.validation;
 const pack=await validatePack({manifestBytes:decoded.manifestBytes,files:decoded.files,
  expectedManifestSha256,engineVersion,allowBreedPacks,limits:options.limits},catalogRelease);
 return {pack,archiveSha256:decoded.archiveSha256};
}
