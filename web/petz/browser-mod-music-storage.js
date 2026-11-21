import {decodeBackupArchive} from '../shared/browser-file-backup.js';
import schema from './browser-mod-manifest-schema.js';
import {validateModMusicPcm16} from './browser-mod-music-profile.js';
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
const emptySelection=()=>({generation:0,entries:[]});
const selectionOf=(a,max)=>checkSelection(a,max),keysOf=(keys,max)=>selectionKeys(keys,max),retainedOf=(active,value,max)=>retainedFor(active,value,max);
function currentEngine(value){if(typeof value!=='string'||!/^git-[a-f0-9]{40}$/.test(value))fail('current engine required');return value;}
function summaryOf(pack){const decodedBytes=pack.tracks.reduce((n,t)=>n+t.decodedBytes,0),musicBytes=pack.tracks.reduce((n,t)=>n+t.fileBytes,0);return {key:pack.key,manifestSha256:pack.manifestSha256,storedBytes:pack.storedBytes,decodedBytes,musicBytes,tracks:pack.tracks.length};}
function checkSummary(s,key){if(!s)fail('selection summary missing; migration required');if(s.key!==key||typeof s.manifestSha256!=='string'||!/^[a-f0-9]{64}$/.test(s.manifestSha256)||!['storedBytes','decodedBytes','musicBytes','tracks'].every(k=>Number.isSafeInteger(s[k])&&s[k]>0)||s.storedBytes>MUSIC_PACK_LIMITS.packBytes||s.decodedBytes>MUSIC_PACK_LIMITS.decodedBytes||s.musicBytes>s.storedBytes||s.tracks>MUSIC_PACK_LIMITS.tracks)fail('stored selection summary');return s;}
function selectionKeys(keys,max=8){if(!Array.isArray(keys)||keys.length>max||keys.some(k=>typeof k!=='string'||k.length>201||!k.includes('@'))||new Set(keys).size!==keys.length)fail('selection keys');return [...keys].sort();}
function checkSelection(a,max=8){if(!plain(a)||!Number.isSafeInteger(a.generation)||a.generation<0||!Array.isArray(a.entries))fail('active selection metadata');selectionKeys(a.entries.map(x=>x.key),max);for(const x of a.entries)if(typeof x.manifestSha256!=='string'||!/^[a-f0-9]{64}$/.test(x.manifestSha256)||typeof x.engineVersion!=='string'||!/^git-[a-f0-9]{40}$/.test(x.engineVersion))fail('active entry metadata');return a;}
function checkRetained(value,max=MUSIC_PACK_LIMITS.packs){if(!Array.isArray(value)||value.length>max||value.some(x=>typeof x!=='string'||x.length>201)||new Set(value).size!==value.length)fail('retained metadata');return value;}
function retainedFor(active,value,max=MUSIC_PACK_LIMITS.packs){const retained=checkRetained(value??[],max);if(active.entries.some(x=>!retained.includes(x.key)))fail('active retention inconsistent');return retained;}
function checkSummaryBudget(summaries){let bytes=0,decoded=0,tracks=0;for(const s of summaries){bytes+=s.storedBytes;decoded+=s.decodedBytes;tracks+=s.tracks;}if(bytes>MUSIC_PACK_LIMITS.packBytes||decoded>MUSIC_PACK_LIMITS.decodedBytes||tracks>MUSIC_PACK_LIMITS.tracks)fail('selected aggregate before records');}
async function verifySelection(snapshot,engineVersion){
 const packs=[],ids=new Set(),targets=new Set();checkSummaryBudget(snapshot.summaries);
 for(let i=0;i<snapshot.records.length;i++){const p=snapshot.records[i],summary=snapshot.summaries[i];if(!p)fail('selected record missing');if(p.key!==summary.key||JSON.stringify(summaryOf(p))!==JSON.stringify(summary))fail('record summary mismatch');const verified=await validateOwnedPack({manifestBytes:p.manifestBytes,files:new Map(p.files),expectedManifestSha256:summary.manifestSha256,engineVersion});if(verified.key!==summary.key||ids.has(verified.manifest.id))fail('selected pack identity');ids.add(verified.manifest.id);for(const t of verified.tracks){if(targets.has(t.target))fail('selected target collision');targets.add(t.target);}if(JSON.stringify(summaryOf(verified))!==JSON.stringify(summary))fail('verified summary mismatch');packs.push(verified);}
 return packs;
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
 // Selected versions are retained transactionally; native save association is not implemented.
 function remove(key,{expectedRevision}={}){return admitted(()=>backend.change(key,expectedRevision,(meta,old)=>{if(!old)fail('missing version');if(!Number.isSafeInteger(old.storedBytes)||old.storedBytes<1||old.storedBytes>meta.bytes||meta.count<1)fail('stored pack metadata');return{record:null,meta:{revision:meta.revision+1,bytes:meta.bytes-old.storedBytes,count:meta.count-1}};}));}
 function select(keys,{expectedRevision,currentEngineVersion}={}){return admitted(async()=>{
  const engine=currentEngine(currentEngineVersion),wanted=selectionKeys(keys);if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0)fail('revision conflict');
  const snapshot=await backend.selectionSnapshot(wanted);if(snapshot.meta.revision!==expectedRevision)fail('revision conflict');
  const packs=await verifySelection(snapshot,engine),entries=packs.map(p=>({key:p.key,manifestSha256:p.manifestSha256,engineVersion:engine}));
  return backend.publishSelection(entries,expectedRevision);
 });}
 function activeSnapshot({currentEngineVersion}={}){return admitted(async()=>{const engine=currentEngine(currentEngineVersion),snapshot=await backend.selectionSnapshot(null),packs=await verifySelection(snapshot,engine);return {revision:snapshot.meta.revision,generation:snapshot.active.generation,validatedEngineVersion:engine,entries:snapshot.active.entries,packs,validationOnly:true};});}
 return Object.freeze({install,installArchive,read,remove,select,activeSnapshot,metadata:()=>backend.metadata(),close:()=>backend.close()});
}
// The general Mods store (browser-mod-store.js) opens this backend with its own profile: quota, selection size and the
// summary kept beside each pack. The default profile is the music subset's.
const MUSIC_PROFILE=Object.freeze({installedBytes:MUSIC_PACK_LIMITS.installedBytes,packs:MUSIC_PACK_LIMITS.packs,selected:8,summaryOf,checkSummary,checkSummaryBudget});
export {contract as checkModManifestSchema,path as modPortablePath,parseManifest as parseModManifest};
// A stored version keeps its files in converted forms where those are smaller (keeper: browser-picture-keep.js, the
// one place that packs and unpacks): a PCM track as its sound package, a Windows bitmap (a skin) as its JPEG XL
// package. record.packed lists [path, the package's SHA-256] for the files whose bytes are a package (an empty list:
// tried, nothing was smaller); a record without it was stored before this form and is packed by convert(). A package
// is checked against its SHA-256 before it is unpacked, so damage is found whatever the decoder would make of it. keep(record) answers the record to store, each package rebuilt and compared before it takes its file's
// place; restore(record) answers the record with every file as its own bytes, which the pack's validation then checks
// against the manifest's sizes and hashes, and throws 'file hash' (path: the file) for a package that does not unpack.
// The manifest, the summaries and the quota count the files' own sizes, as before. The general Mods store
// (browser-mod-store.js) is what keeps and restores; the music-only store above stores records as they are. The
// keeper's module is fetched when a pack is first kept or restored: this module's helpers are imported widely.
export async function openMusicPackBackend({indexedDB=globalThis.indexedDB,name='petz-mods.music-candidate.v1',profile=MUSIC_PROFILE,keeper=null}={}){
 const db=await new Promise((resolve,reject)=>{const q=indexedDB.open(name,2);let failed=false;q.onupgradeneeded=event=>{if(failed)q.transaction.abort();else if(event.oldVersion===0)q.result.createObjectStore('records');};q.onerror=()=>reject(q.error);q.onblocked=()=>{failed=true;reject(Error('Music store blocked'));};q.onsuccess=()=>{if(failed)q.result.close();else resolve(q.result);};});
 let closed=false;const active=new Set();const close=()=>{closed=true;for(const tx of active)try{tx.abort();}catch{}db.close();};db.onversionchange=close;
 function tx(mode,work,signal){
  if(closed)return Promise.reject(Error('Music store closed'));
  if(signal?.aborted)return Promise.reject(signal.reason);
  return new Promise((resolve,reject)=>{
   const t=db.transaction('records',mode);active.add(t);let result,fault;
   const abort=e=>{fault=e;try{t.abort();}catch{}};
   const cancel=()=>abort(signal.reason);
   const finish=()=>{active.delete(t);signal?.removeEventListener('abort',cancel);};
   const observe=(q,f)=>{q.onsuccess=()=>{try{f(q.result);}catch(e){abort(e);}};};
   t.oncomplete=()=>{finish();resolve(result);};
   t.onabort=()=>{finish();reject(fault??t.error??new DOMException('Music store aborted','AbortError'));};
   t.onerror=()=>{};
   signal?.addEventListener('abort',cancel,{once:true});
   try{work(t.objectStore('records'),observe,x=>{result=x;});}catch(e){abort(e);}
  });
 }
 let codec=null;const keeping=()=>codec??=Promise.all([import('../shared/browser-picture-keep.js'),import('./browser-container-form.js')]).then(([m,forms])=>({keeper:keeper??m.browserPictureKeeper(),packable:bytes=>m.browserSoundFile(bytes)||bytes[0]===0x42&&bytes[1]===0x4d,forms,containers:{breeds:forms.packBrowserBreedFile,playscenes:forms.packBrowserPlaysceneFile}}));
 // A package takes its file's place only where it is smaller (the keeper has rebuilt and compared it). A breed file or
 // a playscene (by its manifest row's type) is kept as its form where that is smaller by the form's margin
 // (browser-container-form.js); its entry in packed is the form's SHA-256, and its size is the manifest row's. A file
 // the record already lists as packed is left as it is, so a record kept before containers had forms (packed, no
 // forms: 1) is kept again for its containers only.
 async function keep(record,background=false){
  const packed=[],files=[],{keeper,packable,containers}=await keeping(),before=new Map((record.packed??[]).filter(Array.isArray)),types=new Map((record.manifest?.files??[]).map(row=>[row.path,row.type]));let asked=true;
  for(const [path,bytes]of record.files){
   if(before.has(path)){packed.push([path,before.get(path)]);files.push([path,bytes]);continue;}
   const container=containers[types.get(path)],made=container?await container(bytes,keeper,{background}):packable(bytes)?await keeper.pack(bytes,{background}):null,kept=container?made:made?.packed?.length<bytes.length?made.packed:null;
   if(made===undefined)asked=false;if(kept)packed.push([path,await sha256(kept)]);files.push([path,kept||bytes]);
  }
  return{...record,files,...(asked||packed.length?{packed}:{}),...(asked?{forms:1}:{})}; //not asked (no codec now): convert() tries again
 }
 async function restore(record){
  if(!record||!Array.isArray(record.packed)||!Array.isArray(record.files))return record;
  const {packed,forms:_forms,...rest}=record,sums=new Map(packed.filter(Array.isArray));if(!packed.length)return rest;
  const {keeper,forms}=await keeping(),damaged=path=>Object.assign(Error('Music pack: file hash'),{path});
  return{...rest,files:await Promise.all(record.files.map(async([path,bytes])=>{
   if(!sums.has(path))return[path,bytes];
   if(!(bytes instanceof Uint8Array)||await sha256(bytes)!==sums.get(path))throw damaged(path);
   try{return[path,forms.browserContainerKept(bytes)?await forms.unpackBrowserContainer(bytes,record.manifest?.files?.find(row=>row.path===path)?.bytes,keeper):await keeper.unpack(bytes)];}catch(error){if(!error?.reason)throw error;throw damaged(path);}
  }))};
 }
 // Packs the versions stored before this form, one after the other, in the background: a version is replaced in one
 // transaction, only while it is still the record that was read, and each package was rebuilt and compared first.
 async function convert(){
  try{
   const keys=(await tx('readonly',(s,observe,done)=>observe(s.getAllKeys(),done))).filter(k=>typeof k==='string'&&k.startsWith('pack:'));
   for(const key of keys){
    const record=await tx('readonly',(s,observe,done)=>observe(s.get(key),done));const done=row=>row.packed!==undefined&&row.forms===1; //forms: 1 marks a record whose containers were tried too
    if(!record||done(record)||!Array.isArray(record.files))continue;
    const kept=await keep(record,true);if(closed)return;if(!done(kept))continue;
    await tx('readwrite',(s,observe)=>observe(s.get(key),now=>{if(now&&!done(now)&&now.manifestSha256===record.manifestSha256)s.put(kept,key);}));
   }
  }catch{} //left for the next start
 }
 const initial=()=>({revision:0,bytes:0,count:0});
 function metaValue(m){const value=m??initial();if(!['revision','bytes','count'].every(k=>Number.isSafeInteger(value[k])&&value[k]>=0)||value.bytes>profile.installedBytes||value.count>profile.packs)fail('stored quota metadata');return value;}
 const checkSelection=a=>selectionOf(a,profile.selected),selectionKeys=keys=>keysOf(keys,profile.selected),retainedFor=(active,value)=>retainedOf(active,value,profile.packs),{summaryOf,checkSummary,checkSummaryBudget}=profile;
 function revision(meta,expected){if(!Number.isSafeInteger(expected)||expected<0||meta.revision!==expected||meta.revision===Number.MAX_SAFE_INTEGER)fail('revision conflict');}
 function many(s,observe,keys,done){const result=[];let index=0;function next(){if(index===keys.length){done(result);return;}const key=keys[index++];observe(s.get(key),value=>{result.push(value);next();});}next();}
 return {close,keep,restore,convert,read:key=>tx('readonly',(s,observe,done)=>observe(s.get('pack:'+key),done)),metadata:()=>tx('readonly',(s,observe,done)=>observe(s.get('meta'),m=>done(metaValue(m)))),
  change:(key,expected,mutate)=>tx('readwrite',(s,observe,done)=>many(s,observe,['meta','active','retained','pack:'+key,'previous-active'],([m,a,r,old,previous])=>{
   const meta=metaValue(m);revision(meta,expected);const active=checkSelection(a??emptySelection()),retained=retainedFor(active,r),next=mutate(meta,old);
   if(next.record===null){if(active.entries.some(x=>x.key===key)||(retained.includes(key)&&next.release!==true))fail('version retained by selection');if(retained.includes(key)){s.put(retained.filter(k=>k!==key),'retained');if(previous?.entries?.some?.(x=>x.key===key))s.delete('previous-active');}s.delete('pack:'+key);s.delete('summary:'+key);}
   else {if(old)fail('immutable version already installed');const summary=checkSummary(summaryOf(next.record),key);s.put(next.record,'pack:'+key);s.put(summary,'summary:'+key);}
   s.put(next.meta,'meta');done(next.meta);
  })),
  overview:()=>tx('readonly',(s,observe,done)=>many(s,observe,['meta','active','retained','previous-active'],([m,a,r,previous])=>{
   const meta=metaValue(m),active=checkSelection(a??emptySelection()),retained=retainedFor(active,r);
   observe(s.getAllKeys(),all=>{const names=all.filter(k=>typeof k==='string'&&k.startsWith('summary:'));if(names.length>profile.packs)fail('stored summary count');many(s,observe,names,raw=>done({meta,active,retained,previous:previous??null,summaries:raw.map((v,i)=>checkSummary(v,names[i].slice(8)))}));});
  })),
  selectionSnapshot:requested=>tx('readonly',(s,observe,done)=>many(s,observe,['meta','active','retained'],([m,a,r])=>{
   const meta=metaValue(m),active=checkSelection(a??emptySelection());retainedFor(active,r);const keys=selectionKeys(requested===null?active.entries.map(x=>x.key):requested);
   many(s,observe,keys.map(k=>'summary:'+k),raw=>{const summaries=raw.map((v,i)=>checkSummary(v,keys[i]));checkSummaryBudget(summaries);
    if(requested===null)for(const summary of summaries)if(active.entries.find(x=>x.key===summary.key)?.manifestSha256!==summary.manifestSha256)fail('active summary identity');
    many(s,observe,keys.map(k=>'pack:'+k),records=>done({meta,active,summaries,records}));
   });
  })),
  publishSelection:(entries,expected,lock,signal)=>tx('readwrite',(s,observe,done)=>many(s,observe,['meta','active','retained'],([m,a,r])=>{
   const meta=metaValue(m);revision(meta,expected);const prior=checkSelection(a??emptySelection()),oldRetained=retainedFor(prior,r),keys=selectionKeys(entries.map(x=>x.key));
   many(s,observe,keys.map(k=>'summary:'+k),raw=>{const summaries=raw.map((v,i)=>checkSummary(v,keys[i]));checkSummaryBudget(summaries);for(const summary of summaries)if(entries.find(x=>x.key===summary.key)?.manifestSha256!==summary.manifestSha256)fail('selection identity changed');
    // Two open Installed panels can confirm the same enabled set. Preserve the last distinct set for rollback.
    if(lock!==undefined&&JSON.stringify(lock)===JSON.stringify(prior.lock)&&JSON.stringify(entries)===JSON.stringify(prior.entries)){
     done({revision:meta.revision,...prior});return;
    }
    if(prior.generation===Number.MAX_SAFE_INTEGER)fail('selection generation limit');
    const next=checkSelection({generation:prior.generation+1,entries:entries.map(x=>({...x})),...(lock===undefined?{}:{lock})});
    const retained=checkRetained([...new Set([...oldRetained,...keys])],profile.packs);s.put(prior,'previous-active');s.put(next,'active');s.put(retained,'retained');s.put({...meta,revision:meta.revision+1},'meta');done({revision:meta.revision+1,...next});
   });
  }),signal)};
}
