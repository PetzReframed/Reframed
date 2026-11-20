import {decodeBackupArchive} from '../../web/shared/browser-file-backup.js';
import schema from '../../web/petz/browser-mod-manifest-schema.js';
import {validateModMusicPcm16} from '../../web/petz/browser-mod-music-profile.js';
const MiB=1024*1024;
export const MUSIC_PACK_LIMITS=Object.freeze({manifestBytes:MiB,files:32,tracks:8,packBytes:128*MiB,decodedBytes:256*MiB,installedBytes:256*MiB,packs:64});
const fail=message=>{throw Error('Music pack: '+message);};
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>JSON.stringify(Array.isArray(x)?x.map(v=>JSON.parse(canonical(v))):plain(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,JSON.parse(canonical(x[k]))])):x);
function contract(v,s,depth=0){
 if(depth>12)fail('schema depth');
 if(s.const!==undefined&&v!==s.const)fail('manifest constant');if(s.enum&&!s.enum.includes(v))fail('manifest enum');
 if(s.type==='object'){
  if(!plain(v))fail('manifest object');const keys=Object.keys(v);if(keys.length<(s.minProperties??0)||keys.length>(s.maxProperties??1024))fail('manifest property count');
  for(const k of s.required??[])if(!Object.hasOwn(v,k))fail('manifest required '+k);
  for(const k of keys){if(s.propertyNames)contract(k,s.propertyNames,depth+1);if(Object.hasOwn(s.properties??{},k))contract(v[k],s.properties[k],depth+1);else if(s.additionalProperties===false)fail('manifest extra '+k);else if(plain(s.additionalProperties))contract(v[k],s.additionalProperties,depth+1);}
 }else if(s.type==='array'){
  if(!Array.isArray(v)||v.length<(s.minItems??0)||v.length>(s.maxItems??1024))fail('manifest array');if(s.uniqueItems&&new Set(v.map(canonical)).size!==v.length)fail('manifest duplicate');for(const x of v)contract(x,s.items,depth+1);
 }else if(s.type==='integer'){if(!Number.isSafeInteger(v)||v<(s.minimum??-Infinity)||v>(s.maximum??Infinity))fail('manifest integer');}
 else if(s.type==='boolean'&&typeof v!=='boolean')fail('manifest boolean');
 else if(s.type==='string'||s.pattern){if(typeof v!=='string'||v.length<(s.minLength??0)||v.length>(s.maxLength??4096)||s.pattern&&!new RegExp(s.pattern).test(v))fail('manifest string');}
}
function path(p){if(typeof p!=='string'||p.length>240||!/^[A-Za-z0-9._/-]+$/.test(p)||p.split('/').some(x=>!x||x==='.'||x==='..'||x.endsWith('.')||/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(x)))fail('unsafe path');return p.toLowerCase();}
function bytes(b,max){if(!(b instanceof Uint8Array)||!(b.buffer instanceof ArrayBuffer)||b.buffer.resizable||b.length>max)fail('byte budget');}
export async function sha256(b){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');}
// JSON.parse establishes grammar; this token pass rejects duplicate decoded member
// names without interpreting punctuation inside quoted strings as structure.
function parseManifest(text){
 const value=JSON.parse(text),stack=[];
 for(const [token] of text.matchAll(/"(?:\\.|[^"\\])*"|[{}\[\]:,]/g)){
  if(token==='{')stack.push({keys:new Set(),key:true});
  else if(token==='[')stack.push(null);
  else if(token==='}'||token===']')stack.pop();
  else if(token===':'){const top=stack.at(-1);if(top)top.key=false;}
  else if(token===','){const top=stack.at(-1);if(top)top.key=true;}
  else {const top=stack.at(-1);if(top?.key){const key=JSON.parse(token);if(top.keys.has(key))fail('duplicate JSON member');top.keys.add(key);}}
 }
 return value;
}
// Unpacked, bounded entries only. ZIP/network authenticity and activation are separate gates.
let admittedWork=false;
async function admitted(work){if(admittedWork)fail('validation busy');admittedWork=true;try{return await work();}finally{admittedWork=false;}}
export function validateMusicPack(input){return admitted(()=>validateOwnedPack(input));}
async function validateOwnedPack({manifestBytes,files,expectedManifestSha256,engineVersion}){
 bytes(manifestBytes,MUSIC_PACK_LIMITS.manifestBytes);if(!/^[a-f0-9]{64}$/.test(expectedManifestSha256??'')||!/^git-[a-f0-9]{40}$/.test(engineVersion??''))fail('expected identity');
 const ownedManifest=manifestBytes.slice();let manifest;try{manifest=parseManifest(new TextDecoder('utf-8',{fatal:true}).decode(ownedManifest));}catch{fail('manifest JSON');}contract(manifest,schema);
 if(manifest.compatibility.assetApi!==1||!['*',engineVersion].includes(manifest.compatibility.engine)||manifest.compatibility.capabilities.length)fail('engine constraints');
 if(manifest.categories.length!==1||manifest.categories[0]!=='music'||manifest.dependencies.length||manifest.conflicts.length||manifest.overrides.length)fail('first-slice unsupported dependency/category/override');
 if(!(files instanceof Map)||files.size!==manifest.files.length||files.size>MUSIC_PACK_LIMITS.files)fail('file count');
 let total=ownedManifest.length,tracks=0;const paths=new Set(),targets=new Set();
 for(const row of manifest.files){const key=path(row.path);if(paths.has(key))fail('case duplicate');paths.add(key);total+=row.bytes;if(total>MUSIC_PACK_LIMITS.packBytes)fail('pack budget before copies');
  if(row.behaviorFamily!==undefined)fail('behavior unsupported');
  if(row.type==='music'){tracks++;if(!row.path.toLowerCase().endsWith('.wav')||!row.target?.startsWith(manifest.id+':')||targets.has(row.target))fail('music target');path(row.target.slice(manifest.id.length+1));targets.add(row.target);}
  else if(row.type!=='notice'||row.target!==undefined||! /\.(txt|md)$/i.test(row.path)||row.bytes>256*1024)fail('metadata unsupported');
 }
 if(!tracks||tracks>MUSIC_PACK_LIMITS.tracks||manifest.preview!==undefined)fail('track/preview support');
 for(const p of manifest.notices)if(!manifest.files.some(r=>r.path===p&&r.type==='notice'))fail('notice not listed');
 // Header-only preflight before bulk copies; revalidate owned bytes after hashing.
 let preflightDecoded=0;
 for(const row of manifest.files){const b=files.get(row.path);bytes(b,row.bytes);if(b.length!==row.bytes)fail('declared size');if(row.type==='music'){preflightDecoded+=validateModMusicPcm16(b).decodedBytes;if(preflightDecoded>MUSIC_PACK_LIMITS.decodedBytes)fail('decoded pack budget before copies');}}
 // Snapshot all caller bytes synchronously before first await; later caller mutation cannot change committed bytes.
 const owned=new Map();for(const row of manifest.files){const b=files.get(row.path);bytes(b,row.bytes);if(b.length!==row.bytes)fail('declared size');owned.set(row.path,b.slice());}
 if(await sha256(ownedManifest)!==expectedManifestSha256)fail('manifest hash');let decoded=0;const metadata=[];
 for(const row of manifest.files){const b=owned.get(row.path);if(await sha256(b)!==row.sha256)fail('file hash');
  if(row.type==='music'){const pcm=validateModMusicPcm16(b);decoded+=pcm.decodedBytes;if(decoded>MUSIC_PACK_LIMITS.decodedBytes)fail('decoded pack budget');metadata.push({target:row.target,path:row.path,sha256:row.sha256,...pcm});}
  else {try{const text=new TextDecoder('utf-8',{fatal:true}).decode(b);if(text.includes('\0'))fail('notice NUL');}catch{fail('notice text');}}
 }
 return {key:manifest.id+'@'+manifest.version,manifest,manifestBytes:ownedManifest,manifestSha256:expectedManifestSha256,files:[...owned],storedBytes:total,tracks:metadata,engineVersion,validationOnly:true};
}
export function createMusicPackStore(backend,{maxBytes=MUSIC_PACK_LIMITS.installedBytes}={}){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>MUSIC_PACK_LIMITS.installedBytes)fail('store quota');
 function commitValidated(pack,expectedRevision){return backend.change(pack.key,expectedRevision,(meta,old)=>{
  if(old)fail('immutable version already installed');const total=meta.bytes+pack.storedBytes;if(total>maxBytes||meta.count>=MUSIC_PACK_LIMITS.packs)fail('installed quota');return{record:pack,meta:{revision:meta.revision+1,bytes:total,count:meta.count+1}};
 });}
 function install(input,{expectedRevision}={}){return admitted(async()=>commitValidated(await validateOwnedPack(input),expectedRevision));}
 function installArchive(file,expectations={}){return admitted(async()=>{
  const {expectedArchiveBytes,expectedArchiveSha256,expectedManifestSha256,expectedId,expectedVersion,engineVersion,expectedRevision}=expectations;
  if(!(file instanceof File)||!Number.isSafeInteger(expectedArchiveBytes)||expectedArchiveBytes<22||expectedArchiveBytes>129*MiB||file.size!==expectedArchiveBytes)fail('archive size');
  if(typeof expectedArchiveSha256!=='string'||typeof expectedManifestSha256!=='string'||typeof engineVersion!=='string'||!/^[a-f0-9]{64}$/.test(expectedArchiveSha256)||!/^[a-f0-9]{64}$/.test(expectedManifestSha256)||typeof expectedId!=='string'||typeof expectedVersion!=='string'||!/^git-[a-f0-9]{40}$/.test(engineVersion??'')||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)fail('archive expected identity');
  contract(expectedId,schema.properties.id);contract(expectedVersion,schema.properties.version);
  const portable={test(value){try{path(value);return true;}catch{return false;}}};
  let decoded=await decodeBackupArchive(file,'manifest.json',portable,{archiveBytes:129*MiB,fileBytes:MUSIC_PACK_LIMITS.packBytes,manifestBytes:MUSIC_PACK_LIMITS.manifestBytes,files:MUSIC_PACK_LIMITS.files,nameBytes:240,memberBytes:64*MiB,methods:[0],caseFoldPaths:true,includeManifestBytes:true,expectedSha256:expectedArchiveSha256});
  const pack=await validateOwnedPack({manifestBytes:decoded.manifestBytes,files:decoded.members,expectedManifestSha256,engineVersion});
  decoded=null;
  if(pack.manifest.id!==expectedId||pack.manifest.version!==expectedVersion)fail('archive release identity');
  return commitValidated(pack,expectedRevision);
 });}
 function read(key){return admitted(async()=>{const pack=await backend.read(key);if(!pack)return null;const verified=await validateOwnedPack({manifestBytes:pack.manifestBytes,files:new Map(pack.files),expectedManifestSha256:pack.manifestSha256,engineVersion:pack.engineVersion});if(verified.key!==key)fail('stored identity');return verified;});}
 // Store-only removal; a future activation owner MUST enforce save/active references first.
 function remove(key,{expectedRevision}={}){return admitted(()=>backend.change(key,expectedRevision,(meta,old)=>{if(!old)fail('missing version');if(!Number.isSafeInteger(old.storedBytes)||old.storedBytes<1||old.storedBytes>meta.bytes||meta.count<1)fail('stored pack metadata');return{record:null,meta:{revision:meta.revision+1,bytes:meta.bytes-old.storedBytes,count:meta.count-1}};}));}
 return Object.freeze({install,installArchive,read,remove,metadata:()=>backend.metadata(),close:()=>backend.close()});
}
export async function openMusicPackBackend({indexedDB=globalThis.indexedDB,name='petz-mods.music-candidate.v1'}={}){
 const db=await new Promise((resolve,reject)=>{const q=indexedDB.open(name,1);let failed=false;q.onupgradeneeded=()=>{if(failed)q.transaction.abort();else q.result.createObjectStore('records');};q.onerror=()=>reject(q.error);q.onblocked=()=>{failed=true;reject(Error('Music store blocked'));};q.onsuccess=()=>{if(failed)q.result.close();else resolve(q.result);};});
 let closed=false;const active=new Set();const close=()=>{closed=true;for(const tx of active)try{tx.abort();}catch{}db.close();};db.onversionchange=close;
 function tx(mode,work){if(closed)return Promise.reject(Error('Music store closed'));return new Promise((resolve,reject)=>{const t=db.transaction('records',mode);active.add(t);let result,fault;const abort=e=>{fault=e;try{t.abort();}catch{}};const observe=(q,f)=>{q.onsuccess=()=>{try{f(q.result);}catch(e){abort(e);}};};t.oncomplete=()=>{active.delete(t);resolve(result);};t.onabort=()=>{active.delete(t);reject(fault??t.error??new DOMException('Music store aborted','AbortError'));};t.onerror=()=>{};try{work(t.objectStore('records'),observe,x=>{result=x;});}catch(e){abort(e);}});}
 const initial=()=>({revision:0,bytes:0,count:0});
 return {close,read:key=>tx('readonly',(s,observe,done)=>observe(s.get('pack:'+key),done)),metadata:()=>tx('readonly',(s,observe,done)=>observe(s.get('meta'),m=>done(m??initial()))),
  change:(key,expected,mutate)=>tx('readwrite',(s,observe,done)=>observe(s.get('meta'),m=>{const meta=m??initial();if(!['revision','bytes','count'].every(k=>Number.isSafeInteger(meta[k])&&meta[k]>=0)||meta.bytes>MUSIC_PACK_LIMITS.installedBytes||meta.count>MUSIC_PACK_LIMITS.packs)fail('stored quota metadata');if(!Number.isSafeInteger(expected)||expected<0||meta.revision!==expected)fail('revision conflict');observe(s.get('pack:'+key),old=>{const next=mutate(meta,old);if(next.record===null)s.delete('pack:'+key);else s.put(next.record,'pack:'+key);s.put(next.meta,'meta');done(next.meta);});}))};
}
