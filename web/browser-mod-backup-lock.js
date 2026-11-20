// Portable metadata for the v1 active selection produced by browser-mod-store.
// An absent backup section has no bytes. An explicit empty selection does.
import manifestSchema from './browser-mod-manifest-schema.js';
import {checkModManifestSchema,parseModManifest} from './browser-mod-music-storage.js';
import {MOD_PACK_LIMITS} from './browser-mod-pack.js';
import {MOD_RESOLVER_LIMITS,checkModSelection} from './browser-mod-resolver.js';

export const MOD_BACKUP_LOCK_MAX_BYTES=MOD_PACK_LIMITS.manifestBytes;
const fail=part=>{throw Error('Invalid mod backup lockfile: '+part);};
const hash=s=>typeof s==='string'&&s.length===64&&/^[a-f0-9]{64}$/.test(s);
const fields=(value,names)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===names.length&&names.every(name=>Object.hasOwn(value,name));
const packFields=['key','id','version','manifestSha256','source','packageSha256','packageBytes','dependencies'];
export function validateBrowserModBackupLock(lock){
 if(!fields(lock,['lockVersion','assetApi','engineVersion','order','overrides','packs'])||lock.lockVersion!==1||lock.assetApi!==1)fail('version');
 if(typeof lock.engineVersion!=='string'||!/^git-[a-f0-9]{40}$/.test(lock.engineVersion)||!Array.isArray(lock.overrides)||lock.overrides.length)fail('engine or overrides');
 if(!Array.isArray(lock.packs)||lock.packs.length>MOD_RESOLVER_LIMITS.packs||!Array.isArray(lock.order)||lock.order.length!==lock.packs.length)fail('selection size');
 const available=new Map(),packs=[];
 for(const row of lock.packs){
  const catalog=row?.source==='catalog';
  if(!fields(row,catalog?[...packFields,'catalog','catalogRevision']:packFields)||(!catalog&&row.source!=='local'))fail('pack fields');
  checkModManifestSchema(row.id,manifestSchema.properties.id);checkModManifestSchema(row.version,manifestSchema.properties.version);
  if(row.key!==row.id+'@'+row.version||available.has(row.key)||!hash(row.manifestSha256)||!hash(row.packageSha256))fail('pack identity');
  if(!Number.isSafeInteger(row.packageBytes)||row.packageBytes<0||row.packageBytes>MOD_PACK_LIMITS.archiveBytes)fail('package size');
  if(catalog&&(typeof row.catalog!=='string'||!row.catalog||row.catalog.length>2048||!hash(row.catalogRevision)))fail('catalog provenance');
  if(catalog){
   let url;try{url=new URL(row.catalog);}catch{fail('catalog URL');}
   if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.search||url.hash||!url.pathname.endsWith('.json'))fail('catalog URL');
  }
  if(!Array.isArray(row.dependencies)||row.dependencies.length>=MOD_RESOLVER_LIMITS.packs||new Set(row.dependencies).size!==row.dependencies.length)fail('dependencies');
  const pack={key:row.key,id:row.id,version:row.version,manifestSha256:row.manifestSha256,source:row.source,packageSha256:row.packageSha256,packageBytes:row.packageBytes,
   ...(catalog?{catalog:row.catalog,catalogRevision:row.catalogRevision}:{}),dependencies:[...row.dependencies]};
  packs.push(pack);available.set(pack.key,{key:pack.key,id:pack.id,version:pack.version,conflicts:[],dependencies:[]});
 }
 for(const pack of packs)for(const dependency of pack.dependencies){
  const dep=available.get(dependency);if(!dep)fail('unselected dependency');
  available.get(pack.key).dependencies.push({id:dep.id,version:dep.version,optional:false});
 }
 const order=checkModSelection([...available.keys()],available);
 if(order.some((key,i)=>key!==lock.order[i]))fail('mount order');
 packs.sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
 return {lockVersion:1,assetApi:1,engineVersion:lock.engineVersion,order,overrides:[],packs};
}

export function encodeBrowserModBackupLock(lock){
 if(lock===undefined)return undefined;
 const bytes=new TextEncoder().encode(JSON.stringify(validateBrowserModBackupLock(lock)));
 if(bytes.length>MOD_BACKUP_LOCK_MAX_BYTES)fail('byte limit');
 return bytes;
}
export function decodeBrowserModBackupLock(bytes){
 if(bytes===undefined)return undefined;
 if(!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>MOD_BACKUP_LOCK_MAX_BYTES)fail('byte limit');
 return validateBrowserModBackupLock(parseModManifest(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
}
