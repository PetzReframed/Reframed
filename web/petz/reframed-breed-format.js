// Modern human- and machine-editable custom breed format (reframed-breed-v1).
// Supports pure UTF-8 JSON (.breed.json, .cat.json, .dog.json, .pig.json, .bunny.json) for LNZ/text/identity
// edits and flat bounded ZIP packages (.breed.zip, .cat.zip, .dog.zip, .pig.zip, .bunny.zip) bundling
// breed.json + lnz/ + texts/ + bitmaps/ + sprites/ + sounds/ (.flac PZSF or .wav).
// Inspection requires zero PE32 parsing and zero 3-section x86 masking/SHA-256 hashing. Startup packet
// preparation reuses pre-verified unmodified parent resources from payload.breeds and synthesizes only
// the changed resource section onto the stock parent module. Compiles back into Petz 5 and Petz 4 .cat / .dog PE32 DLLs.
import {isZipBytes,readReframedZip,writeReframedZip} from '../shared/reframed-package-zip.js';
import {packBrowserSound,unpackBrowserSound} from '../shared/browser-sound-flac.js';
const browserSoundKept=b=>b instanceof Uint8Array&&b.length>=12&&b[0]===0x50&&b[1]===0x5a&&b[2]===0x53&&b[3]===0x46;
import {decodeNativeBase64} from './native-base64.js';
import {NATIVE_BREED_CODE_EVIDENCE,NATIVE_PETZ4_BREED_CODE_EVIDENCE} from './native-breed-code-evidence.js';
import {PETZ_HOSTED_SPECIES} from './species.js';
import {nativeLnzInventory,validateNativeResourceBitmap} from './native-resource-inspection.js';
import {inspectBreedLayoutForModule,replaceModuleResourceTree} from './breed-file.js';
import {
 CUSTOM_BREED_LIMITS,
 CustomBreedError,
 createBreedStockIndex,
 customBreedClash,
 customBreedSha256,
 encodeIdentityStringsBlock,
 identityStrings,
 lnzSections,
 matchBreedProgram,
 readBreedModule,
} from './custom-breed-file.js';

export const REFRAMED_BREED_FORMAT='reframed-breed-v1';
export const REFRAMED_BREED_MANIFEST='breed.json';

const encoder=new TextEncoder();
const utf8Decoder=new TextDecoder('utf-8',{fatal:true});
const latin1Decoder=new TextDecoder('latin1');
const PACKET_NAME=/^[\x20-\x7e]{1,123}$/;
const OWN_KINDS=new Set(['BHD','BDT','SCP','TXT','SPR','BMP','WAV','LNZ']);
const keyOf=r=>r.type+':'+r.name.toUpperCase();
const refuse=(code,detail='')=>{throw new CustomBreedError(code,detail);};
const subtleDigest=typeof globalThis.crypto?.subtle?.digest==='function'
 ?async bytes=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 :async bytes=>customBreedSha256(bytes);

function asciiAt(bytes,at,text){
 if(bytes.length<at+text.length)return false;
 for(let i=0;i<text.length;i++)if(bytes[at+i]!==text.charCodeAt(i))return false;
 return true;
}

export function isReframedBreedJsonBytes(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<24||bytes.length>CUSTOM_BREED_LIMITS.fileBytes)return false;
 let at=bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf?3:0;
 while(at<bytes.length&&(bytes[at]===0x20||bytes[at]===0x09||bytes[at]===0x0a||bytes[at]===0x0d))at++;
 if(bytes[at]!==0x7b)return false;
 const limit=Math.min(bytes.length,at+256)-REFRAMED_BREED_FORMAT.length;
 for(let i=at;i<=limit;i++)if(bytes[i]===0x72&&asciiAt(bytes,i,REFRAMED_BREED_FORMAT))return true;
 return false;
}

export function isReframedBreedZipBytes(bytes){
 if(!isZipBytes(bytes)||bytes.length<30+REFRAMED_BREED_MANIFEST.length||bytes.length>CUSTOM_BREED_LIMITS.fileBytes)return false;
 const nameLen=bytes[26]|(bytes[27]<<8);
 return nameLen===REFRAMED_BREED_MANIFEST.length&&asciiAt(bytes,30,REFRAMED_BREED_MANIFEST);
}

export function isReframedBreedBytes(bytes){
 return isReframedBreedJsonBytes(bytes)||isReframedBreedZipBytes(bytes);
}

function encodeLatin1(text){
 const out=new Uint8Array(text.length);
 for(let i=0;i<text.length;i++){
  const code=text.charCodeAt(i);
  if(code>255)refuse('lnz','character encoding');
  out[i]=code;
 }
 return out;
}

function decodeBase64(value){
 if(typeof value!=='string'||!value.length||value.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))refuse('file','base64');
 const raw=atob(value),out=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);
 return out;
}

function encodeBase64(bytes){
 let text='';
 for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(text);
}

function normalizeLanguage(value,key){
 if(value===undefined)return '1033';
 const n=typeof value==='string'&&/^\d{1,5}$/.test(value)?Number(value):value;
 if(!Number.isInteger(n)||n<0||n>65535)refuse('resource-language',key);
 return String(n);
}

function parseTextResource(entry,key){
 if(typeof entry==='string')return {language:'1033',bytes:encodeLatin1(entry)};
 if(Array.isArray(entry)){
  if(!entry.every(line=>typeof line==='string'))refuse('lnz',key);
  return {language:'1033',bytes:encodeLatin1(entry.join('\r\n')+(entry.length?'\r\n':''))};
 }
 if(!entry||typeof entry!=='object')refuse('lnz',key);
 const language=normalizeLanguage(entry.language,key);
 if(Array.isArray(entry.lines)){
  if(!entry.lines.every(line=>typeof line==='string'))refuse('lnz',key);
  return {language,bytes:encodeLatin1(entry.lines.join('\r\n')+(entry.lines.length?'\r\n':''))};
 }
 if(typeof entry.text!=='string')refuse('lnz',key);
 return {language,bytes:encodeLatin1(entry.text)};
}

function parseBinaryResource(entry,key){
 if(typeof entry==='string')return {language:'1033',bytes:decodeBase64(entry)};
 if(!entry||typeof entry!=='object'||Array.isArray(entry))refuse('file',key);
 return {language:normalizeLanguage(entry.language,key),bytes:decodeBase64(entry.base64)};
}

function stripModernBreedExtension(fileName){
 const leaf=String(fileName??'').replace(/^.*[\\/]/,'');
 return leaf.replace(/\.(?:breed\.)?(?:json|zip)$/i,'');
}

function readReframedBreedPackage(bytes){
 if(isReframedBreedJsonBytes(bytes)){
  let doc;
  try{doc=JSON.parse(utf8Decoder.decode(bytes));}
  catch{refuse('file','json');}
  if(!doc||typeof doc!=='object'||Array.isArray(doc)||doc.format!==REFRAMED_BREED_FORMAT)refuse('file','format');
  const own=new Map();
  const addSection=(section,type,parser)=>{
   if(section===undefined)return;
   if(!section||typeof section!=='object'||Array.isArray(section))refuse('file',type);
   for(const [name,entry] of Object.entries(section)){
    if(!PACKET_NAME.test(name)||/[\\/]/.test(name))refuse('resource-name',type);
    const key=type+':'+name.toUpperCase();
    if(own.has(key))refuse('resource-duplicate',key);
    const parsed=parser(entry,key);
    let data=parsed.bytes;
    if(type==='WAV'&&browserSoundKept(data)){
     try{data=unpackBrowserSound(data);}catch{refuse('file',key);}
    }
    if(data.length<1||data.length>CUSTOM_BREED_LIMITS.resourceBytes)refuse('resource-size',key);
    own.set(key,{type,name,language:parsed.language,size:data.length,bytes:data});
   }
  };
  addSection(doc.lnz,'LNZ',parseTextResource);
  addSection(doc.texts,'TXT',parseTextResource);
  addSection(doc.bitmaps,'BMP',parseBinaryResource);
  addSection(doc.sprites,'SPR',parseBinaryResource);
  addSection(doc.sounds,'WAV',parseBinaryResource);
  addSection(doc.scripts,'SCP',parseBinaryResource);
  addSection(doc.animations,'BDT',parseBinaryResource);
  addSection(doc.headers,'BHD',parseBinaryResource);
  return {doc,own,zipped:false};
 }
 if(isReframedBreedZipBytes(bytes)){
  let entries;
  try{
   entries=readReframedZip(bytes,{
    maxArchiveBytes:CUSTOM_BREED_LIMITS.fileBytes,
    maxTotalBytes:CUSTOM_BREED_LIMITS.packetBytes,
    maxEntryBytes:CUSTOM_BREED_LIMITS.resourceBytes,
    maxEntries:CUSTOM_BREED_LIMITS.resources,
   });
  }catch{refuse('file','zip');}
  const manifest=entries.get(REFRAMED_BREED_MANIFEST);
  if(!manifest)refuse('file','breed.json');
  let doc;
  try{doc=JSON.parse(utf8Decoder.decode(manifest));}
  catch{refuse('file','breed.json');}
  if(!doc||typeof doc!=='object'||Array.isArray(doc)||doc.format!==REFRAMED_BREED_FORMAT)refuse('file','format');
  const languages=doc.languages&&typeof doc.languages==='object'&&!Array.isArray(doc.languages)?doc.languages:{};
  const own=new Map();
  for(const [path,entryBytes] of entries){
   if(path===REFRAMED_BREED_MANIFEST)continue;
   const match=/^(lnz|texts|bitmaps|sprites|sounds|scripts|animations|headers)\/([^/]+)\.(lnz|txt|bmp|spr|wav|flac|pzsf|scp|bdt|bhd)$/i.exec(path);
   if(!match)refuse('resource-name',path);
   const folder=match[1].toLowerCase(),name=match[2],ext=match[3].toLowerCase();
   const type=folder==='lnz'&&ext==='lnz'?'LNZ'
    :folder==='texts'&&ext==='txt'?'TXT'
    :folder==='bitmaps'&&ext==='bmp'?'BMP'
    :folder==='sprites'&&ext==='spr'?'SPR'
    :folder==='sounds'&&(ext==='wav'||ext==='flac'||ext==='pzsf')?'WAV'
    :folder==='scripts'&&ext==='scp'?'SCP'
    :folder==='animations'&&ext==='bdt'?'BDT'
    :folder==='headers'&&ext==='bhd'?'BHD':null;
   if(!type||!PACKET_NAME.test(name)||/[\\/]/.test(name))refuse('resource-name',path);
   const key=type+':'+name.toUpperCase();
   if(own.has(key))refuse('resource-duplicate',key);
   let data=new Uint8Array(entryBytes);
   if(type==='WAV'&&(ext==='flac'||ext==='pzsf'||browserSoundKept(data))){
    try{data=unpackBrowserSound(data);}catch{refuse('file',key);}
   }
   if(data.length<1||data.length>CUSTOM_BREED_LIMITS.resourceBytes)refuse('resource-size',key);
   own.set(key,{type,name,language:normalizeLanguage(languages[key],key),size:data.length,bytes:data});
  }
  return {doc,own,zipped:true};
 }
 refuse('module','not a Reframed breed file');
}

function paletteNameFromSections(sections){
 const row=sections?.get('palette')?.[0]??null;
 return row!==null&&/^[\x20-\x7e]{1,96}$/.test(row)&&!/[\\/:*?"<>|]/.test(row)?row:null;
}

function textureListFromRows(rows){
 if(rows.length>256)refuse('lnz','texture list');
 return rows.map((row,index)=>{
  const match=/^(\S+\.bmp)\s+(-?\d+)(?:\s.*)?$/i.exec(row);if(!match)refuse('lnz','texture list row '+(index+1));
  const file=match[1].slice(Math.max(match[1].lastIndexOf('\\'),match[1].lastIndexOf('/'))+1),name=file.slice(0,-4).toUpperCase(),mode=Number(match[2]);
  if(!PACKET_NAME.test(name)||!Number.isInteger(mode)||mode<0||mode>=150||(mode>=2&&mode<10))refuse('lnz','texture list row '+(index+1));
  return{index,name,type:'BMP',mode};
 });
}

function analyseReframedBreed(fileName,bytes){
 const {doc,own,zipped}=readReframedBreedPackage(bytes);
 const parentName=typeof doc.parent==='string'?doc.parent.trim():'';
 const parent=NATIVE_BREED_CODE_EVIDENCE.find(row=>row.name.toLowerCase()===parentName.toLowerCase()||row.name.slice(0,-4).toLowerCase()===parentName.toLowerCase());
 if(!parent)refuse('code',parentName);
 const hosted=PETZ_HOSTED_SPECIES.find(s=>s.original===parent.name),species=parent.name.slice(-3);
 const base=stripModernBreedExtension(fileName);
 const explicitMatch=/^([\x20-\x7e]+)\.(cat|dog|pig|bunny|horse)$/i.exec(base);
 const breedName=typeof doc.breedName==='string'?doc.breedName:(typeof doc.name==='string'?doc.name:'');
 const stem=explicitMatch?explicitMatch[1]:base||breedName;
 const animal=doc.animal==='horse'?'horse':hosted?.animal??species;
 const ext=explicitMatch?explicitMatch[2].toLowerCase():animal;
 if(!stem||stem.length>CUSTOM_BREED_LIMITS.name||/[\\/:*?"<>|]/.test(stem)||/^ | $|\.$/.test(stem))refuse('file-name',String(fileName));
 if(ext!==species&&ext!==animal&&!(ext==='horse'&&species==='cat'))refuse('species',parent.name);
 const petName=typeof doc.petName==='string'?doc.petName:breedName;
 const listedName=typeof doc.listedName==='string'?doc.listedName:breedName;
 const id=doc.id;
 if(!Number.isInteger(id))refuse('id-range',String(id));
 const removed=Array.isArray(doc.removed)?new Set(doc.removed.map(k=>String(k).toUpperCase())):new Set();
 for(const req of parent.required){
  if(removed.has(req))refuse('resource-missing',req);
 }
 return {stem,species,animal,parent,petz4:Boolean(doc.petz4),own,removed,zipped,doc,breedName,petName,listedName,id,flags:parent.flags};
}

export function inspectReframedBreed(fileName,bytes,verifiedSha256=null){
 const found=analyseReframedBreed(fileName,bytes);
 return describeReframedBreed(bytes,found,typeof verifiedSha256==='string'&&/^[0-9a-f]{64}$/.test(verifiedSha256)?verifiedSha256:null);
}

function describeReframedBreed(bytes,found,knownSha256=null){
 const {stem,species,animal,parent,own,breedName,petName,listedName}=found;
 const sha256=knownSha256??customBreedSha256(bytes);
 const isHorse=animal==='horse';
 const canonicalName=stem+'.'+animal,moduleName=isHorse?stem+'.horse':stem+'.'+species;
 for(const text of [breedName,petName,listedName])if(!/^[\x20-\x7e]{1,96}$/.test(text))refuse('identity','names');
 if(breedName.toLowerCase()!==stem.toLowerCase())refuse('name-mismatch',breedName);
 if(found.id<1||found.id>32767)refuse('id-range',String(found.id));
 const sameFile=NATIVE_BREED_CODE_EVIDENCE.find(row=>row.name.toLowerCase()===moduleName.toLowerCase());
 const sameId=NATIVE_BREED_CODE_EVIDENCE.find(row=>row.id===found.id);
 if(sameFile&&((sameFile.flags^parent.flags)&8))refuse('parent-special',sameFile.name);
 if(sameFile&&sameFile.id!==found.id)refuse('replace-id',String(sameFile.id));
 if(!sameFile&&sameId)refuse('id-taken',sameId.name.replace(/\.(cat|dog)$/,''));
 if(!own.size&&sameFile&&sameFile.name===parent.name&&listedName===stem)refuse('unchanged',parent.name);
 let adults=0,palette=typeof found.doc.palette==='string'&&found.doc.palette?found.doc.palette:null,main=false;
 const lnzResources=[...own.values()].filter(r=>r.type==='LNZ');
 for(const resource of own.values()){
  if(resource.type==='LNZ'){
   let inv;
   try{inv=nativeLnzInventory(resource.bytes);}
   catch(error){refuse('lnz',resource.name+' ('+String(error?.message??error).replace(/^Native texture resources: /,'').replace(/\.$/,'')+')');}
   adults+=Number(inv.adult);
   const sections=main?null:lnzSections(resource.bytes);
   if(sections?.has('ballz info')){main=true;palette=paletteNameFromSections(sections)??palette;}
  }else if(resource.type==='BMP'){
   try{validateNativeResourceBitmap(resource.bytes);}catch{refuse('picture',resource.name);}
  }
 }
 // If the Reframed package only overrides textures/sounds/identity and inherits parent LNZs, parent always has an adult LNZ.
 const parentHasLnz=parent.required.some(k=>k.startsWith('LNZ:')&&!own.has(k));
 if(!adults&&(!lnzResources.length?!parentHasLnz:true))refuse('lnz','no adult definition');
 const folder=isHorse?'Horsez':species==='cat'?'Catz':'Dogz';
 const counts={};
 for(const r of own.values())counts[r.type]=(counts[r.type]??0)+1;
 return Object.freeze({
  fileName:canonicalName,
  species,
  animal,
  folder,
  path:`C:\\Petz\\Resource\\${folder}\\${moduleName}`,
  container:`${folder}/${moduleName}`,
  size:bytes.length,
  sha256,
  parent:parent.name,
  parentSha256:parent.sha256,
  petz4:found.petz4,
  breedName,
  petName,
  listedName,
  id:found.id,
  replaces:sameFile?sameFile.name:null,
  palette,
  reframed:found.zipped?'zip':'json',
  resources:Object.freeze(counts),
 });
}

const cachedParentLayouts=new WeakMap();
function getParentModuleInfo(parentPacket){
 let cached=cachedParentLayouts.get(parentPacket);
 if(cached)return cached;
 const raw=parentPacket?.breedModule?.encoded;
 const parentBytes=raw instanceof Uint8Array?raw:decodeNativeBase64(raw,parentPacket?.modules?.[0]?.size);
 if(!(parentBytes instanceof Uint8Array))refuse('game','parent module bytes');
 const layout=inspectBreedLayoutForModule(parentBytes);
 const prehashed=new Map();
 for(const r of parentPacket.modules?.[0]?.resources??[]){
  const bytes=r.encoded instanceof Uint8Array?r.encoded:decodeNativeBase64(r.encoded,r.size);
  if(bytes instanceof Uint8Array)prehashed.set(keyOf(r),{...r,encoded:bytes});
 }
 cached={parentBytes,layout,prehashed};
 cachedParentLayouts.set(parentPacket,cached);
 return cached;
}

function buildUpdatedIdentityResources(parentBytes,layout,found){
 const blockRes=layout.inspection.resources.find(r=>r.kind===6&&r.name===63);
 const recRes=layout.inspection.resources.find(r=>r.kind===10&&r.name===1003);
 if(!blockRes||!recRes||recRes.byteLength!==76)refuse('game','parent identity resources');
 const strings=identityStrings(parentBytes.subarray(blockRes.offset,blockRes.offset+blockRes.byteLength));
 strings.set(1000,found.petName);
 strings.set(1001,found.breedName);
 strings.set(1004,found.listedName);
 const blockBytes=encodeIdentityStringsBlock(strings);
 const recBytes=parentBytes.slice(recRes.offset,recRes.offset+76);
 const recView=new DataView(recBytes.buffer);
 recView.setInt32(0,1,true);
 recView.setInt32(68,found.id,true);
 recView.setInt32(72,found.parent.flags,true);
 return {
  block:{type:'6',name:'63',language:String(blockRes.language),bytes:blockBytes},
  record:{type:'10',name:'1003',language:String(recRes.language),bytes:recBytes},
 };
}

function synthesizeBreedModule(parentInfo,found){
 const {parentBytes,layout}=parentInfo;
 const identity=buildUpdatedIdentityResources(parentBytes,layout,found);
 const overrides=new Map(found.own);
 overrides.set('6:63',identity.block);
 overrides.set('10:1003',identity.record);
 const entries=[],seen=new Set();
 for(const res of layout.inspection.resources){
  const typeStr=String(res.kind),nameStr=String(res.name),key=typeStr+':'+nameStr.toUpperCase();
  if(found.removed.has(key))continue;
  const override=overrides.get(key);
  if(override){
   entries.push({kind:res.kind,name:res.name,language:Number(override.language??res.language),codePage:res.codePage,bytes:override.bytes});
   seen.add(key);
  }else{
   entries.push({kind:res.kind,name:res.name,language:res.language,codePage:res.codePage,bytes:parentBytes.subarray(res.offset,res.offset+res.byteLength)});
  }
 }
 for(const [key,override] of overrides){
  if(seen.has(key))continue;
  entries.push({
   kind:/^\d+$/.test(override.type)?Number(override.type):override.type,
   name:/^\d+$/.test(override.name)?Number(override.name):override.name,
   language:Number(override.language??1033),
   bytes:override.bytes,
  });
 }
 const moduleBytes=replaceModuleResourceTree(parentBytes,entries);
 return {moduleBytes,overrides};
}

function buildSynthesizedPacket(found,stockPackets,stockIndex,moduleBytes,moduleSha256,parentInfo,overrides,hashFn){
 const {stem,species,animal,parent}=found;
 const isHorse=animal==='horse';
 const engineFolder=species==='cat'?'Catz':'Dogz';
 const fileName=isHorse?stem+'.horse':stem+'.'+species;
 const folder=isHorse?'Horsez':engineFolder,containers=[`${folder}/${fileName}`,`${engineFolder} 5 Rez.dll`,'Petz 5 Rez.dll'];
 const index=stockIndex??createBreedStockIndex(stockPackets);
 const parentPacket=index.bySha256.get(parent.sha256);if(!parentPacket)refuse('game',parent.name);
 const shared=[null,index.sharedByContainer.get(containers[1]),index.sharedByContainer.get(containers[2])];
 const heads=[null,index.headsByContainer.get(containers[1]),index.headsByContainer.get(containers[2])];
 if(!heads[1]||!heads[2]||!shared[1]||!shared[2]||parentPacket.modules[1].container!==containers[1])refuse('game','shared module');
 const module=readBreedModule(moduleBytes);
 const own=new Map();
 for(const res of module.resources){
  if(OWN_KINDS.has(res.type)||(res.type==='6'&&res.name==='63')||(res.type==='10'&&res.name==='1003'))own.set(keyOf(res),res);
 }
 for(const req of parent.required)if(!own.has(req))refuse('resource-missing',req);
 const rowCache=new Map();
 const rowOf=res=>{
  const key=keyOf(res);
  let row=rowCache.get(key);
  if(row)return row;
  // Reuse pre-verified SHA-256 for unmodified parent resources!
  const inherited=!overrides.has(key)?parentInfo.prehashed.get(key):null;
  const data=moduleBytes.slice(res.offset,res.offset+res.size);
  const sha=inherited&&inherited.size===res.size?inherited.sha256:hashFn(data,key);
  row={type:res.type,name:res.name,language:res.language,offset:res.offset,size:res.size,sha256:sha,encoded:data};
  rowCache.set(key,row);
  return row;
 };
 const lnz=[...own.values()].filter(r=>r.type==='LNZ');
 const inventories=new Map(lnz.map(r=>{
  try{return [r,nativeLnzInventory(moduleBytes.subarray(r.offset,r.offset+r.size))];}
  catch(error){return refuse('lnz',r.name+' ('+String(error?.message??error).replace(/^Native texture resources: /,'').replace(/\.$/,'')+')');}
 }));
 const main=lnz.map(r=>lnzSections(moduleBytes.subarray(r.offset,r.offset+r.size))).find(s=>s.has('ballz info'));
 if(!main)refuse('lnz','no adult definition');
 const textures=textureListFromRows(main.get('texture list')??[]),names=new Set(textures.map(t=>t.name));
 const rows=[[],[],[]],present=[new Set(),new Set(),new Set()];
 const add=(idx,row)=>{const k=keyOf(row);if(present[idx].has(k))return;present[idx].add(k);rows[idx].push(row);};
 for(const r of own.values())if(r.type==='BMP'&&names.has(r.name.toUpperCase()))add(0,rowOf(r));
 for(const slot of [1,2])for(const k of [...shared[slot].keys()].filter(k=>k.startsWith('BMP:')&&names.has(k.slice(4))).sort())add(slot,shared[slot].get(k));
 const pending=lnz.map(r=>[0,r.name.toUpperCase()]),adults=[],visited=new Set(),defaults=new Map();
 const lnzAt=(slot,name)=>slot===0?own.get('LNZ:'+name):shared[slot].get('LNZ:'+name);
 while(pending.length){
  const [slot,name]=pending.shift(),identity=slot+':'+name;if(visited.has(identity))continue;visited.add(identity);
  let inventory;
  if(slot===0){const r=own.get('LNZ:'+name);inventory=inventories.get(r);if(inventory.adult)adults.push(r.name);add(0,rowOf(r));}
  else{
   const row=shared[slot].get('LNZ:'+name);
   inventory=index.lnzInventories.get(row);
   if(!inventory){
    try{const data=row.encoded;inventory=nativeLnzInventory(data instanceof Uint8Array?data:Uint8Array.from(atob(data),c=>c.charCodeAt(0)));index.lnzInventories.set(row,inventory);}
    catch{refuse('game','shared definition');}
   }
   add(slot,row);
  }
  for(const [section,target] of inventory.references){
   const owner=[0,1,2].find(c=>lnzAt(c,target));if(owner===undefined)refuse('lnz-missing',target);
   pending.push([owner,target]);if(section==='[Default Linez File]')defaults.set(identity,owner+':'+target);
  }
 }
 for(let identity of defaults.keys()){const chain=new Set();while(defaults.has(identity)){if(chain.has(identity))refuse('lnz','default definition cycle');chain.add(identity);identity=defaults.get(identity);}}
 if(!adults.length)refuse('lnz','no adult definition');
 for(const r of module.resources)if((OWN_KINDS.has(r.type)||(r.type==='6'&&r.name==='63')||(r.type==='10'&&r.name==='1003'))&&r.type!=='LNZ')add(0,rowOf(r));
 for(const idx of [1,2])for(const row of parentPacket.modules[idx].resources)if(['BHD','BDT','SCP','TXT'].includes(row.type)||(idx===1&&row.type==='BMP'&&row.name.toUpperCase()==='LOGO'))add(idx,row);
 const extras={};
 if(parent.flags&8)for(const k of ['restored','port']){
  const selected=parentPacket[k]?.filter(row=>!own.has(keyOf(row))&&(row.type!=='BMP'||names.has(row.name.toUpperCase())));
  if(selected?.length)extras[k]=selected;
 }
 const allResources=[...rows,...Object.values(extras)].flat(),count=allResources.length;
 const total=moduleBytes.length+allResources.reduce((sum,row)=>sum+row.size,0);
 if(count>CUSTOM_BREED_LIMITS.resources)refuse('too-many',String(count));
 if(total>CUSTOM_BREED_LIMITS.packetBytes)refuse('too-large',String(total));
 return {
  version:1,
  scope:'breed-startup-resources',
  breedId:`${isHorse?'horse':species}-${customBreedSha256(Uint8Array.from(fileName.toLowerCase(),c=>c.charCodeAt(0))).slice(0,16)}`,
  species:isHorse?'horse':species,
  textures,
  modules:[
   {container:containers[0],size:moduleBytes.length,sha256:moduleSha256,resources:rows[0]},
   {...heads[1],resources:rows[1]},
   {...heads[2],resources:rows[2]},
  ],
  lnz:{entry:adults.length===1?adults[0]+'.lnz':null,entries:adults.map(n=>n+'.lnz')},
  breedModule:{encoded:moduleBytes},
  ...extras,
 };
}

export function prepareReframedBreed({fileName,bytes,stockPackets,stockIndex=null},others=[]){
 const found=analyseReframedBreed(fileName,bytes),description=describeReframedBreed(bytes,found);
 const clash=customBreedClash(description,others);
 if(clash)refuse(clash.code,clash.detail);
 const index=stockIndex??createBreedStockIndex(stockPackets);
 const parentPacket=index.bySha256.get(found.parent.sha256);if(!parentPacket)refuse('game',found.parent.name);
 const parentInfo=getParentModuleInfo(parentPacket);
 const {moduleBytes,overrides}=synthesizeBreedModule(parentInfo,found);
 const moduleSha256=customBreedSha256(moduleBytes);
 const packet=buildSynthesizedPacket(found,stockPackets,index,moduleBytes,moduleSha256,parentInfo,overrides,data=>customBreedSha256(data));
 return {description:{...description,moduleSha256},packet};
}

export async function prepareReframedBreedAsync({fileName,bytes,stockPackets,stockIndex=null},others=[]){
 const found=analyseReframedBreed(fileName,bytes);
 const description=describeReframedBreed(bytes,found,await subtleDigest(bytes));
 const clash=customBreedClash(description,others);
 if(clash)refuse(clash.code,clash.detail);
 const index=stockIndex??createBreedStockIndex(stockPackets);
 const parentPacket=index.bySha256.get(found.parent.sha256);if(!parentPacket)refuse('game',found.parent.name);
 const parentInfo=getParentModuleInfo(parentPacket);
 const {moduleBytes,overrides}=synthesizeBreedModule(parentInfo,found);
 const overrideDigests=new Map(await Promise.all([...overrides.entries()].map(async([k,r])=>[k,await subtleDigest(r.bytes)])));
 const moduleSha256=await subtleDigest(moduleBytes);
 const packet=buildSynthesizedPacket(found,stockPackets,index,moduleBytes,moduleSha256,parentInfo,overrides,(data,k)=>overrideDigests.get(k)??customBreedSha256(data));
 return {description:{...description,moduleSha256},packet};
}

// Compile a reframed-breed-v1 (.breed.json / .breed.zip) back into a Petz 5 or Petz 4 .cat / .dog PE32 DLL.
export function compileReframedBreedToPe(reframedBytes,parentPeBytes,{target='petz5',fileName=null}={}){
 if(target!=='petz5'&&target!=='petz4')refuse('file','target');
 const found=analyseReframedBreed(fileName??'breed',reframedBytes);
 describeReframedBreed(reframedBytes,found);
 const parentModule=readBreedModule(parentPeBytes);
 const matched=matchBreedProgram(parentModule,parentPeBytes);
 if(matched.parent.name!==found.parent.name)refuse('code',matched.parent.name);
 if(target==='petz4'&&!matched.petz4)refuse('code','Supply a Petz 4 parent breed template for Petz 4 export');
 if(target==='petz5'&&matched.petz4)refuse('code','Supply a Petz 5 parent breed template for Petz 5 export');
 const layout=inspectBreedLayoutForModule(parentPeBytes);
 const {moduleBytes}=synthesizeBreedModule({parentBytes:parentPeBytes,layout,prehashed:new Map()},found);
 return moduleBytes;
}

function linesFromTextBytes(bytes){
 const text=latin1Decoder.decode(bytes).replace(/\r\n/g,'\n').replace(/\r/g,'\n');
 return text.endsWith('\n')?text.slice(0,-1).split('\n'):text.split('\n');
}

// Convert a verified PE32 custom breed file into reframed-breed-v1 JSON or flat ZIP bytes by diffing against its parent PE32 bytes.
export function decompilePeBreedToReframed(fileName,peBytes,parentPeBytes,{zip=null,packSounds=true}={}){
 const childModule=readBreedModule(peBytes);
 const {parent,petz4}=matchBreedProgram(childModule,peBytes);
 const parentModule=readBreedModule(parentPeBytes);
 const parentMatch=matchBreedProgram(parentModule,parentPeBytes);
 if(parentMatch.parent.name!==parent.name)refuse('code',parent.name);
 const parentMap=new Map();
 for(const res of parentModule.resources){
  if(OWN_KINDS.has(res.type))parentMap.set(keyOf(res),parentPeBytes.subarray(res.offset,res.offset+res.size));
 }
 const childOwn=new Map();
 for(const res of childModule.resources){
  if(OWN_KINDS.has(res.type)||(res.type==='6'&&res.name==='63')||(res.type==='10'&&res.name==='1003'))childOwn.set(keyOf(res),res);
 }
 const strings=identityStrings(peBytes.subarray(childOwn.get('6:63').offset,childOwn.get('6:63').offset+childOwn.get('6:63').size));
 const rec=childOwn.get('10:1003');
 const id=new DataView(peBytes.buffer,peBytes.byteOffset+rec.offset,rec.size).getInt32(68,true);
 const hosted=PETZ_HOSTED_SPECIES.find(s=>s.original===parent.name),species=parent.name.slice(-3);
 const isHorse=/\.horse$/i.test(stripModernBreedExtension(fileName));
 const animal=isHorse?'horse':(hosted?.animal??species);
 const breedName=strings.get(1001)??stripModernBreedExtension(fileName).replace(/\.(cat|dog|pig|bunny|horse)$/i,'');
 const petName=strings.get(1000)??breedName;
 const listedName=strings.get(1004)??breedName;
 const diffs=[],removed=[];
 let palette=null,hasMain=false;
 for(const [key,res] of childOwn){
  if(key==='6:63'||key==='10:1003')continue;
  const slice=peBytes.subarray(res.offset,res.offset+res.size);
  if(res.type==='LNZ'&&!hasMain){
   const sections=lnzSections(slice);
   if(sections.has('ballz info')){hasMain=true;palette=paletteNameFromSections(sections);}
  }
  const orig=parentMap.get(key);
  if(orig&&orig.length===slice.length&&orig.every((b,i)=>b===slice[i]))continue;
  diffs.push({type:res.type,name:res.name,language:res.language,bytes:slice});
 }
 for(const key of parentMap.keys()){
  if(!childOwn.has(key))removed.push(key);
 }
 const hasBinary=diffs.some(r=>r.type!=='LNZ'&&r.type!=='TXT');
 const useZip=zip===null?hasBinary:Boolean(zip);
 const doc={
  format:REFRAMED_BREED_FORMAT,
  species,
  animal,
  parent:parent.name,
  id,
  breedName,
  petName,
  listedName,
  ...(palette?{palette}:{}),
  ...(petz4?{petz4:true}:{}),
  ...(removed.length?{removed}:{}),
 };
 if(useZip){
  const languages={},zipEntries=[];
  for(const row of diffs){
   const key=keyOf(row);
   if(String(row.language)!=='1033')languages[key]=Number(row.language);
   if(row.type==='WAV'&&packSounds){
    let packed=null;
    try{packed=packBrowserSound(row.bytes);}catch{}
    if(packed instanceof Uint8Array&&packed.length<row.bytes.length){
     zipEntries.push({path:`sounds/${row.name}.flac`,bytes:packed});
     continue;
    }
   }
   const folder=row.type==='LNZ'?'lnz':row.type==='TXT'?'texts':row.type==='BMP'?'bitmaps':row.type==='SPR'?'sprites':row.type==='WAV'?'sounds':row.type==='SCP'?'scripts':row.type==='BDT'?'animations':'headers';
   const ext=row.type==='LNZ'?'.lnz':row.type==='TXT'?'.txt':row.type==='BMP'?'.bmp':row.type==='SPR'?'.spr':row.type==='WAV'?'.wav':row.type==='SCP'?'.scp':row.type==='BDT'?'.bdt':'.bhd';
   zipEntries.push({path:`${folder}/${row.name}${ext}`,bytes:row.bytes});
  }
  if(Object.keys(languages).length)doc.languages=languages;
  const manifestBytes=encoder.encode(JSON.stringify(doc,null,2)+'\n');
  return writeReframedZip([{path:REFRAMED_BREED_MANIFEST,bytes:manifestBytes},...zipEntries]);
 }
 const sections={LNZ:'lnz',TXT:'texts',BMP:'bitmaps',SPR:'sprites',WAV:'sounds',SCP:'scripts',BDT:'animations',BHD:'headers'};
 for(const row of diffs){
  const prop=sections[row.type];
  doc[prop]??={};
  const lang=String(row.language);
  if(row.type==='LNZ'||row.type==='TXT'){
   const lines=linesFromTextBytes(row.bytes);
   doc[prop][row.name]=lang==='1033'?lines:{language:Number(lang),lines};
  }else{
   const b64=encodeBase64(row.bytes);
   doc[prop][row.name]=lang==='1033'?b64:{language:Number(lang),base64:b64};
  }
 }
 return encoder.encode(JSON.stringify(doc,null,2)+'\n');
}
