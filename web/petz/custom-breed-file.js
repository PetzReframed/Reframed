// Players' breed files (port addition): reading, admission and the startup packet of a .cat, .dog, .pig or .bunny.
// In the original a breed file is a program module. A breed made by players ("hexed") is a shipped breed's program
// with other resources (LNZ texts, pictures, sounds, scripts, name strings, breed ID), so the port never needs the
// file's program: it finds the shipped module whose program the file carries, binds that module's reconstructed
// factory, and gives it the file's own resources. Nothing of the file is ever executed.
// - readBreedModule(bytes): a strict bounded PE32 reader (headers, section table, three-level resource directory).
//   Every offset and size is checked against the file; a file it cannot follow is refused.
// - matchBreedParent(module, bytes): the shipped module whose .text, .rdata and .data the file carries
//   (native-breed-code-evidence.js). Allowed differences, and only these: the name strings a renaming tool rewrites in
//   place (printable ASCII of the same length) and the debug directory; headers, .rsrc, .reloc and trailing bytes are
//   data and are free. Any other program byte refuses the file. A file that carries a Petz 4 breed's program is the
//   child of the Petz 5 breed of the same file name (petz4 in its description): the port has only Petz 5 breed code,
//   so such a breed behaves as that Petz 5 breed does, with its own looks, sounds and name.
// - inspectCustomBreedFile(fileName, bytes): everything above plus the breed's identity and its rules. Synchronous and
//   self-contained (no game, no server), for a window that accepts files and for a restore.
// - buildBreedStartupPacket(...): the packet native-texture-resources.js loads, built as the server builds it for a
//   shipped breed (server/petz/native_texture_resources.py native_startup_resource_packet): the file's own rows are cut from
//   its bytes; the rows of the two shared Rez modules come from the shipped packets the game already holds.
//   tests/petz/custom-breed-file.test.mjs proves the result equal to the server's packet for all 32 shipped files.
import {NATIVE_BREED_CODE_EVIDENCE,NATIVE_PETZ4_BREED_CODE_EVIDENCE} from './native-breed-code-evidence.js';
import {PETZ_HOSTED_SPECIES} from './species.js';
import {nativeLnzInventory,validateNativeResourceBitmap} from './native-resource-inspection.js';
import {
 compileReframedBreedToPe,
 decompilePeBreedToReframed,
 inspectReframedBreed,
 isReframedBreedBytes,
 prepareReframedBreed,
 prepareReframedBreedAsync,
} from './reframed-breed-format.js';
export {compileReframedBreedToPe,decompilePeBreedToReframed,isReframedBreedBytes} from './reframed-breed-format.js';

export const CUSTOM_BREED_LIMITS=Object.freeze({fileBytes:4*1024*1024,resourceBytes:4*1024*1024,packetBytes:16*1024*1024,resources:768,sections:16,entries:4096,name:96});
// code: why the file is refused (a window shows the sentence of ui-en.json customBreeds.refused.<code>); detail: the name or number the sentence carries.
export class CustomBreedError extends Error{constructor(code,detail=''){super(`Breed file refused (${code})${detail===''?'':': '+detail}.`);this.name='CustomBreedError';this.code=code;this.detail=String(detail);}}
const refuse=(code,detail='')=>{throw new CustomBreedError(code,detail);};

const K=new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
// SHA-256 without awaiting, so a file can be checked inside a storage transaction.
export function customBreedSha256(bytes){
 const h=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]),w=new Uint32Array(64),length=bytes.length,total=(length+9+63>>>6)*64,data=new Uint8Array(total),view=new DataView(data.buffer);
 data.set(bytes);data[length]=0x80;view.setUint32(total-8,Math.floor(length/0x20000000));view.setUint32(total-4,length*8>>>0);
 for(let at=0;at<total;at+=64){
  for(let i=0;i<16;i++)w[i]=view.getUint32(at+i*4);
  for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2];w[i]=w[i-16]+((x>>>7|x<<25)^(x>>>18|x<<14)^x>>>3)+w[i-7]+((y>>>17|y<<15)^(y>>>19|y<<13)^y>>>10);}
  let a=h[0],b=h[1],c=h[2],d=h[3],e=h[4],f=h[5],g=h[6],k=h[7];
  for(let i=0;i<64;i++){const t=k+((e>>>6|e<<26)^(e>>>11|e<<21)^(e>>>25|e<<7))+(e&f^~e&g)+K[i]+w[i]|0,u=((a>>>2|a<<30)^(a>>>13|a<<19)^(a>>>22|a<<10))+(a&b^a&c^b&c)|0;k=g;g=f;f=e;e=d+t|0;d=c;c=b;b=a;a=t+u|0;}
  h[0]+=a;h[1]+=b;h[2]+=c;h[3]+=d;h[4]+=e;h[5]+=f;h[6]+=g;h[7]+=k;
 }
 return Array.from(h,x=>x.toString(16).padStart(8,'0')).join('');
}

// The module's sections and resources. A resource is {type, name, language, offset, size}: type and name are the
// directory's name string or the decimal of its number (as the server's reader names them), offset is in the file.
export function readBreedModule(bytes){
 return readModule(bytes,CUSTOM_BREED_LIMITS.fileBytes);
}

// Enchanted Box is larger than the breed import limit. The desktop editor
// verifies item edits against an installed module before applying them.
export function readItemModule(bytes){
 return readModule(bytes,8*1024*1024);
}

function readModule(bytes,maxBytes){
 if(!(bytes instanceof Uint8Array))refuse('file');
 const length=bytes.length;if(length<512||length>maxBytes)refuse('size',String(length));
 const view=new DataView(bytes.buffer,bytes.byteOffset,length);
 const need=(offset,size)=>{if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(size)||offset<0||size<0||offset>length-size)refuse('module','truncated');return offset;};
 const u16=offset=>view.getUint16(need(offset,2),true),u32=offset=>view.getUint32(need(offset,4),true);
 if(u16(0)!==0x5a4d)refuse('module','not a Windows module');
 const pe=u32(60);if(u32(pe)!==0x4550||u16(pe+4)!==0x14c)refuse('module','not a 32-bit Windows module');
 const count=u16(pe+6),optionalSize=u16(pe+20),optional=pe+24;
 if(optionalSize<96||u16(optional)!==0x10b)refuse('module','optional header');
 const directories=u32(optional+92);if(directories<3||directories>16||optionalSize<96+directories*8)refuse('module','data directories');
 if(count<1||count>CUSTOM_BREED_LIMITS.sections)refuse('module','section count');
 const table=need(optional+optionalSize,count*40),sections=[];
 for(let index=0;index<count;index++){
  const entry=table+index*40;let name='';for(let i=0;i<8&&bytes[entry+i];i++)name+=String.fromCharCode(bytes[entry+i]);
  const section={name,virtualSize:u32(entry+8),rva:u32(entry+12),rawSize:u32(entry+16),offset:u32(entry+20),flags:u32(entry+36)};
  if(section.rawSize){need(section.offset,section.rawSize);if(section.offset<table+count*40)refuse('module','section data inside the headers');}
  if(sections.some(other=>other.rawSize&&section.rawSize&&section.rva<other.rva+other.rawSize&&other.rva<section.rva+section.rawSize))refuse('module','overlapping sections');
  sections.push(Object.freeze(section));
 }
 // The file offset of size bytes at a virtual address: inside one section's stored bytes, or the file is refused.
 const mapped=(rva,size)=>{for(const section of sections){const delta=rva-section.rva;if(delta>=0&&delta<section.rawSize&&size<=section.rawSize-delta)return section.offset+delta;}return refuse('module','address outside the file');};
 const directory=index=>index<directories?{rva:u32(optional+96+index*8),size:u32(optional+100+index*8)}:{rva:0,size:0};
 const root=directory(2);if(!root.rva||root.size<16)refuse('resources','none');
 const base=mapped(root.rva,root.size),inside=(offset,size)=>{if(offset<0||size<0||offset>root.size-size)refuse('resources','directory outside its bounds');return base+offset;};
 function identifier(value){
  if(!(value&0x80000000))return String(value);
  const offset=value&0x7fffffff,units=u16(inside(offset,2));if(units<1||units>255)refuse('resources','name length');
  const start=inside(offset+2,units*2);let text='';for(let i=0;i<units;i++)text+=String.fromCharCode(view.getUint16(start+i*2,true));
  return text;
 }
 const resources=[];let entries=0;
 (function visit(offset,trail){
  const header=inside(offset,16),total=u16(header+12)+u16(header+14);
  if((entries+=total)>CUSTOM_BREED_LIMITS.entries)refuse('resources','too many entries');
  inside(offset+16,total*8);
  for(let index=0;index<total;index++){
   const path=[...trail,identifier(u32(header+16+index*8))],child=u32(header+20+index*8);
   if(child&0x80000000){if(path.length>2)refuse('resources','directory depth');visit(child&0x7fffffff,path);}
   else{if(path.length!==3)refuse('resources','directory depth');const leaf=inside(child,16),size=u32(leaf+4);resources.push(Object.freeze({type:path[0],name:path[1],language:path[2],offset:mapped(u32(leaf),size),size}));}
  }
 })(0,[]);
 return Object.freeze({sections:Object.freeze(sections),resources:Object.freeze(resources)});
}

const CODE=['.text','.rdata','.data'];
// The row of rows whose program sections these are, or null.
function programRow(rows,code,bytes){
 for(const row of rows){
  if(!row.sections.every(([,rva,size],index)=>code[index].rva===rva&&code[index].virtualSize===size&&code[index].rawSize>=size))continue;
  let same=true;
  for(let index=0;index<3&&same;index++){
   const body=bytes.slice(code[index].offset,code[index].offset+row.sections[index][2]);
   for(const [section,offset,length,kind]of row.masks){
    if(section!==index)continue;
    if(kind===0)for(let i=0;i<length;i++)if(body[offset+i]<32||body[offset+i]>126)same=false;
    body.fill(0,offset,offset+length);
   }
   same&&=customBreedSha256(body)===row.sections[index][3];
  }
  if(same)return row;
 }
 return null;
}
// The Petz 5 evidence row this file is the child of, and whether the program it carries is the Petz 4 breed's.
export function matchBreedProgram(module,bytes){
 const code=CODE.map(name=>{const found=module.sections.filter(section=>section.name===name);if(found.length!==1)refuse('code','sections');return found[0];});
 const own=programRow(NATIVE_BREED_CODE_EVIDENCE,code,bytes);if(own)return{parent:own,petz4:false};
 const older=programRow(NATIVE_PETZ4_BREED_CODE_EVIDENCE,code,bytes),parent=older&&NATIVE_BREED_CODE_EVIDENCE.find(row=>row.name===older.name);
 return parent?{parent,petz4:true}:refuse('code');
}
export const matchBreedParent=(module,bytes)=>matchBreedProgram(module,bytes).parent;

const PACKET_NAME=/^[\x20-\x7e]{1,123}$/,keyOf=resource=>resource.type+':'+resource.name.toUpperCase();
const OWN_KINDS=new Set(['BHD','BDT','SCP','TXT','SPR','BMP','WAV','LNZ']);
const carried=resource=>OWN_KINDS.has(resource.type)||(resource.type==='6'&&resource.name==='63')||(resource.type==='10'&&resource.name==='1003');
// A row of the packet for one resource of the file (server/petz/native_texture_resources.py _encoded_resource).
function checkedResource(resource){
 if(!PACKET_NAME.test(resource.name)||/[\\/]/.test(resource.name))refuse('resource-name',resource.type);
 if(!/^[0-9]{1,5}$/.test(resource.language)||Number(resource.language)>65535)refuse('resource-language',keyOf(resource));
 if(resource.size<1||resource.size>CUSTOM_BREED_LIMITS.resourceBytes)refuse('resource-size',keyOf(resource));
 return resource;
}
// Python lnz_sections without a variation seed: the rows of each section's first appearance, variation branches left out.
// The pet editor's preview reads a pet's definitions with it too (editor/preview-model.js).
export function lnzSections(bytes){
 const sections=new Map();let current=null,variation=false,text='';for(const byte of bytes)text+=String.fromCharCode(byte);
 for(const raw of text.split(/\r\n|\r|\n/)){
  if(!/[^ \t]/.test(raw)){current=null;continue;}
  const line=raw.split(/;|\/\//,1)[0].replace(/^[ \t]+|[ \t]+$/g,'');if(!line)continue;
  const header=/^\[([^\]]+)\]/.exec(line);
  if(header){const name=header[1].toLowerCase();current=null;if(!sections.has(name))sections.set(name,current=[]);variation=false;}
  else if(line.startsWith('#'))variation=line!=='##';
  else if(current!==null&&!variation)current.push(line);
 }
 return sections;
}
// server/petz/textures.py texture_list; a row may carry the width and height the original's reader also accepts.
function textureList(rows){
 if(rows.length>256)refuse('lnz','texture list');
 return rows.map((row,index)=>{
  const match=/^(\S+\.bmp)\s+(-?\d+)(?:\s.*)?$/i.exec(row);if(!match)refuse('lnz','texture list row '+(index+1));
  const file=match[1].slice(Math.max(match[1].lastIndexOf('\\'),match[1].lastIndexOf('/'))+1),name=file.slice(0,-4).toUpperCase(),mode=Number(match[2]);
  if(!PACKET_NAME.test(name)||!Number.isInteger(mode)||mode<0||mode>=150||(mode>=2&&mode<10))refuse('lnz','texture list row '+(index+1));
  return{index,name,type:'BMP',mode};
 });
}
// The palette the adult definition names ([Palette], then the name on the next line; native-pet-palettes.js), or null.
function paletteName(sections){
 const row=sections?.get('palette')?.[0]??null;
 return row!==null&&/^[\x20-\x7e]{1,96}$/.test(row)&&!/[\\/:*?"<>|]/.test(row)?row:null;
}
function lnzInventory(resource,bytes){
 try{return nativeLnzInventory(bytes.subarray(resource.offset,resource.offset+resource.size));}
 catch(error){return refuse('lnz',resource.name+' ('+String(error?.message??error).replace(/^Native texture resources: /,'').replace(/\.$/,'')+')');}
}
// RT_STRING block 63 holds strings 992..1007: 1000 the default pet name, 1001 the breed name, 1004 the listed name.
export function identityStrings(block){
 const view=new DataView(block.buffer,block.byteOffset,block.length),out=new Map();let at=0;
 for(let index=0;index<16;index++){
  if(at>block.length-2)refuse('identity','strings');const units=view.getUint16(at,true);at+=2;if(units>(block.length-at)/2)refuse('identity','strings');
  let text='';for(let i=0;i<units;i++)text+=String.fromCharCode(view.getUint16(at+i*2,true));
  if(units)out.set(992+index,text);at+=units*2;
 }
 return out;
}

// Encode RT_STRING block 63 (string IDs 992..1007) as 16 UTF-16LE length-prefixed entries.
export function encodeIdentityStringsBlock(stringsMap){
 let total=32;
 for(let i=0;i<16;i++){
  const text=stringsMap.get(992+i)??'';
  total+=text.length*2;
 }
 const out=new Uint8Array(total),view=new DataView(out.buffer);
 let at=0;
 for(let i=0;i<16;i++){
  const text=stringsMap.get(992+i)??'';
  view.setUint16(at,text.length,true);
  at+=2;
  for(let j=0;j<text.length;j++){
   view.setUint16(at,text.charCodeAt(j),true);
   at+=2;
  }
 }
 return out;
}

// Everything the file is, without any policy: sections, resources by identity, parent, identity strings and record.
function analyse(fileName,bytes){
 const named=typeof fileName==='string'?/^([\x20-\x7e]+)\.(cat|dog|pig|bunny|horse)$/i.exec(fileName):null;
 if(!named||named[1].length>CUSTOM_BREED_LIMITS.name||/[\\/:*?"<>|]/.test(named[1])||/^ | $|\.$/.test(named[1]))refuse('file-name',String(fileName));
 const stem=named[1],ext=named[2].toLowerCase(),module=readBreedModule(bytes),{parent,petz4}=matchBreedProgram(module,bytes);
 // Only the verified parent determines the animal. Old breed files use the engine extension.
 const hosted=PETZ_HOSTED_SPECIES.find(s=>s.original===parent.name),species=parent.name.slice(-3);
 const isHorse=ext==='horse'&&species==='cat'&&!(parent.flags&8);
 const animal=isHorse?'horse':(hosted?.animal??species);
 if(ext!==species&&ext!==animal)refuse('species',parent.name);
 const own=new Map();
 for(const resource of module.resources){if(!carried(resource))continue;checkedResource(resource);if(own.has(keyOf(resource)))refuse('resource-duplicate',keyOf(resource));own.set(keyOf(resource),resource);}
 for(const key of parent.required)if(!own.has(key))refuse('resource-missing',key);
 const strings=identityStrings(bytes.subarray(own.get('6:63').offset,own.get('6:63').offset+own.get('6:63').size));
 const record=own.get('10:1003'),view=new DataView(bytes.buffer,bytes.byteOffset+record.offset,record.size);
 if(record.size!==76||view.getInt32(0,true)!==1)refuse('identity','breed record');
 return{stem,species,animal,module,parent,petz4,own,strings,id:view.getInt32(68,true),flags:view.getInt32(72,true)};
}

const verifiedStoredBreeds=new WeakMap();
const validDigest=value=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value);
const subtleDigest=typeof globalThis.crypto?.subtle?.digest==='function'
 ?async bytes=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
 :async bytes=>customBreedSha256(bytes);

// What a player's breed file is, or a CustomBreedError saying why it cannot be used. Changes nothing.
export function inspectCustomBreedFile(fileName,bytes,verifiedSha256=null){
 if(isReframedBreedBytes(bytes))return inspectReframedBreed(fileName,bytes,verifiedSha256);
 const found=analyse(fileName,bytes),description=describeBreed(bytes,found,validDigest(verifiedSha256)?verifiedSha256:null);
 if(validDigest(verifiedSha256))verifiedStoredBreeds.set(bytes,{fileName,length:bytes.length,found,description});
 return description;
}
function describeBreed(bytes,found,knownSha256=null){
 const {stem,species,animal,parent,own,strings}=found,sha256=knownSha256??customBreedSha256(bytes);
 const isHorse=animal==='horse';
 const fileName=stem+'.'+animal,moduleName=isHorse?stem+'.horse':stem+'.'+species;
 if(sha256===parent.sha256)refuse('unchanged',parent.name);
 const breedName=strings.get(1001)??'',petName=strings.get(1000)??'',listedName=strings.get(1004)??breedName;
 for(const text of [breedName,petName,listedName])if(!/^[\x20-\x7e]{1,96}$/.test(text))refuse('identity','names');
 if(breedName.toLowerCase()!==stem.toLowerCase())refuse('name-mismatch',breedName); //GetLoadInfo 463880 lists a file only under its own breed name
 if(found.id<1||found.id>32767)refuse('id-range',String(found.id));
 if((found.flags&9)!==(parent.flags&9))refuse('identity','flags');
 const sameFile=NATIVE_BREED_CODE_EVIDENCE.find(row=>row.name.toLowerCase()===moduleName.toLowerCase()),sameId=NATIVE_BREED_CODE_EVIDENCE.find(row=>row.id===found.id);
 if(sameFile&&((sameFile.flags^parent.flags)&8))refuse('parent-special',sameFile.name);
 if(sameFile&&sameFile.id!==found.id)refuse('replace-id',String(sameFile.id));
 if(!sameFile&&sameId)refuse('id-taken',sameId.name.replace(/\.(cat|dog)$/,''));
 let adults=0,palette=null,main=false;
 for(const resource of own.values()){
  if(resource.type==='LNZ'){adults+=Number(lnzInventory(resource,bytes).adult);const sections=main?null:lnzSections(bytes.subarray(resource.offset,resource.offset+resource.size));if(sections?.has('ballz info')){main=true;palette=paletteName(sections);}}
  else if(resource.type==='BMP'){try{validateNativeResourceBitmap(bytes.subarray(resource.offset,resource.offset+resource.size));}catch{refuse('picture',resource.name);}}
 }
 if(!adults)refuse('lnz','no adult definition');
 const folder=isHorse?'Horsez':species==='cat'?'Catz':'Dogz';
 return Object.freeze({fileName,species,animal,folder,path:`C:\\Petz\\Resource\\${folder}\\${moduleName}`,container:`${folder}/${moduleName}`,size:bytes.length,sha256,
  parent:parent.name,parentSha256:parent.sha256,petz4:found.petz4,breedName,petName,listedName,id:found.id,replaces:sameFile?sameFile.name:null,palette,
  resources:Object.freeze(Object.fromEntries([...new Set([...own.values()].map(r=>r.type))].map(type=>[type,[...own.values()].filter(r=>r.type===type).length])))});
}

// Two accepted breed files cannot share a name or an ID: the original lists the first it finds and skips the other.
export function customBreedClash(description,others){
 for(const other of others){
  if(other.fileName.toLowerCase()===description.fileName.toLowerCase())continue; //the same file again takes its own place
  if(description.container&&description.container.toLowerCase()===other.container?.toLowerCase())return{code:'name-clash',detail:other.fileName};
  if(other.id===description.id)return{code:'id-clash',detail:other.fileName};
  if(other.listedName.toLowerCase()===description.listedName.toLowerCase())return{code:'name-clash',detail:other.fileName};
 }
 return null;
}

// Local Files may replace its own file. An independent pack must own every adoption identity it offers.
export function additiveBreedClash(description,others){
 const file=description.fileName.toLowerCase(),listed=description.listedName.toLowerCase();
 // STRINGTABLE/63, slots 1004 (listed name) and 1001 (fallback), in all 32 retail modules:
 // each displayed name matches its filename stem. The IDs are 10:1003 +68.
 for(const stock of NATIVE_BREED_CODE_EVIDENCE){
  const name=stock.name.toLowerCase();
  if(name===file||name.slice(0,-4)===listed)return{code:'name-clash',detail:stock.name};
  if(stock.id===description.id)return{code:'id-clash',detail:stock.name};
 }
 const same=others.find(other=>other.fileName.toLowerCase()===file);
 return same?{code:'name-clash',detail:same.fileName}:customBreedClash(description,others);
}

// Pre-indexed shared Rez module resources across all 32 stock breed packets, reusable across a batch of custom breeds.
export function createBreedStockIndex(stockPackets){
 if(!Array.isArray(stockPackets))refuse('game','packets');
 const bySha256=new Map(),sharedByContainer=new Map(),headsByContainer=new Map(),lnzInventories=new WeakMap();
 for(const packet of stockPackets){
  const primary=packet?.modules?.[0];
  if(primary?.sha256&&!bySha256.has(primary.sha256))bySha256.set(primary.sha256,packet);
  for(const index of [1,2]){
   const row=packet?.modules?.[index];
   if(!row?.container||!Array.isArray(row.resources))continue;
   const head=headsByContainer.get(row.container);
   if(head&&(head.size!==row.size||head.sha256!==row.sha256))refuse('game','shared module');
   if(!head)headsByContainer.set(row.container,{container:row.container,size:row.size,sha256:row.sha256});
   let map=sharedByContainer.get(row.container);
   if(!map){map=new Map();sharedByContainer.set(row.container,map);}
   for(const resource of row.resources){const key=keyOf(resource);if(!map.has(key))map.set(key,resource);}
  }
 }
 return {bySha256,sharedByContainer,headsByContainer,lnzInventories};
}

// The startup packet for a breed file. stockPackets: the shipped breeds' packets (the game's payload.breeds).
// No policy here: the shipped files themselves build their own packets through it (the test of this builder).
export function buildBreedStartupPacket({fileName,bytes,stockPackets}){
 if(isReframedBreedBytes(bytes))return prepareReframedBreed({fileName,bytes,stockPackets}).packet;
 return startupPacket(bytes,stockPackets,analyse(fileName,bytes));
}

// Analyse this input on each admission. The checked resource offsets and digest stay within this synchronous call.
export function prepareCustomBreedFile({fileName,bytes,stockPackets},others=[]){
 if(isReframedBreedBytes(bytes))return prepareReframedBreed({fileName,bytes,stockPackets},others);
 const found=analyse(fileName,bytes),description=describeBreed(bytes,found);
 const clash=customBreedClash(description,others);
 if(clash)refuse(clash.code,clash.detail);
 return {description,packet:startupPacket(bytes,stockPackets,found,description.sha256)};
}

// Startup batch preparation: reuses verified store inspection when bytes came directly from verified Local Files
// storage, pre-indexes stockPackets once, and hashes resource slices concurrently through WebCrypto.
export async function prepareCustomBreedFileAsync({fileName,bytes,stockPackets,stockIndex=null},others=[]){
 if(isReframedBreedBytes(bytes))return prepareReframedBreedAsync({fileName,bytes,stockPackets,stockIndex},others);
 const cached=verifiedStoredBreeds.get(bytes);
 const reuse=cached&&cached.fileName===fileName&&cached.length===bytes.length;
 const found=reuse?cached.found:analyse(fileName,bytes);
 const description=reuse?cached.description:describeBreed(bytes,found,await subtleDigest(bytes));
 const clash=customBreedClash(description,others);
 if(clash)refuse(clash.code,clash.detail);
 const index=stockIndex??createBreedStockIndex(stockPackets);
 const resourcesToHash=[];
 for(const resource of found.own.values())if(resource.type==='BMP'||resource.type==='LNZ')resourcesToHash.push(resource);
 for(const resource of found.module.resources)if(carried(resource)&&resource.type!=='LNZ')resourcesToHash.push(resource);
 const uniqueResources=[...new Set(resourcesToHash)];
 const prehashed=new Map(await Promise.all(uniqueResources.map(async resource=>{
  const data=bytes.slice(resource.offset,resource.offset+resource.size);
  return [resource,{type:resource.type,name:resource.name,language:resource.language,offset:resource.offset,size:resource.size,sha256:await subtleDigest(data),encoded:data}];
 })));
 return {description,packet:startupPacket(bytes,stockPackets,found,description.sha256,index,prehashed)};
}

function startupPacket(bytes,stockPackets,{stem,species,animal,module,parent,own},sha256,stockIndex=null,prehashed=null){
 const isHorse=animal==='horse';
 const engineFolder=species==='cat'?'Catz':'Dogz';
 const fileName=isHorse?stem+'.horse':stem+'.'+species;
 const folder=isHorse?'Horsez':engineFolder,containers=[`${folder}/${fileName}`,`${engineFolder} 5 Rez.dll`,'Petz 5 Rez.dll'];
 if(!Array.isArray(stockPackets))refuse('game','packets');
 const index=stockIndex??createBreedStockIndex(stockPackets);
 const parentPacket=index.bySha256.get(parent.sha256);if(!parentPacket)refuse('game',parent.name);
 const shared=[null,index.sharedByContainer.get(containers[1]),index.sharedByContainer.get(containers[2])];
 const heads=[null,index.headsByContainer.get(containers[1]),index.headsByContainer.get(containers[2])];
 if(!heads[1]||!heads[2]||!shared[1]||!shared[2]||parentPacket.modules[1].container!==containers[1])refuse('game','shared module');
 const encoded=prehashed?new Map(prehashed):new Map(),rowOf=resource=>{let row=encoded.get(resource);if(!row){const data=bytes.slice(resource.offset,resource.offset+resource.size);encoded.set(resource,row={type:resource.type,name:resource.name,language:resource.language,offset:resource.offset,size:resource.size,sha256:customBreedSha256(data),encoded:data});}return row;};
 const lnz=[...own.values()].filter(resource=>resource.type==='LNZ'),inventories=new Map(lnz.map(resource=>[resource,lnzInventory(resource,bytes)]));
 // The texture list of the first definition with [Ballz Info] (AssetStore.breed_definition).
 const main=lnz.map(resource=>lnzSections(bytes.subarray(resource.offset,resource.offset+resource.size))).find(sections=>sections.has('ballz info'));
 if(!main)refuse('lnz','no adult definition');
 const textures=textureList(main.get('texture list')??[]),names=new Set(textures.map(texture=>texture.name));
 const rows=[[],[],[]],present=[new Set(),new Set(),new Set()];
 const add=(index,row)=>{const key=keyOf(row);if(present[index].has(key))return;present[index].add(key);rows[index].push(row);};
 // 1. The textures the list names, where each module has them (directory order; the shared modules' directories are sorted by name).
 for(const resource of own.values())if(resource.type==='BMP'&&names.has(resource.name.toUpperCase()))add(0,rowOf(resource));
 for(const slot of [1,2])for(const key of [...shared[slot].keys()].filter(key=>key.startsWith('BMP:')&&names.has(key.slice(4))).sort())add(slot,shared[slot].get(key));
 // 2. Every definition of the file and what each names as its default or its young, breadth first.
 const pending=lnz.map(resource=>[0,resource.name.toUpperCase()]),adults=[],visited=new Set(),defaults=new Map();
 const lnzAt=(slot,name)=>slot===0?own.get('LNZ:'+name):shared[slot].get('LNZ:'+name);
 while(pending.length){
  const [slot,name]=pending.shift(),identity=slot+':'+name;if(visited.has(identity))continue;visited.add(identity);
  let inventory;
  if(slot===0){const resource=own.get('LNZ:'+name);inventory=inventories.get(resource);if(inventory.adult)adults.push(resource.name);add(0,rowOf(resource));}
  else{
   const row=shared[slot].get('LNZ:'+name);
   inventory=index.lnzInventories.get(row);
   if(!inventory){try{const data=row.encoded;inventory=nativeLnzInventory(data instanceof Uint8Array?data:Uint8Array.from(atob(data),c=>c.charCodeAt(0)));index.lnzInventories.set(row,inventory);}catch{refuse('game','shared definition');}}
   add(slot,row);
  }
  for(const [section,target]of inventory.references){
   const owner=[0,1,2].find(candidate=>lnzAt(candidate,target));if(owner===undefined)refuse('lnz-missing',target);
   pending.push([owner,target]);if(section==='[Default Linez File]')defaults.set(identity,owner+':'+target);
  }
 }
 for(let identity of defaults.keys()){const chain=new Set();while(defaults.has(identity)){if(chain.has(identity))refuse('lnz','default definition cycle');chain.add(identity);identity=defaults.get(identity);}}
 if(!adults.length)refuse('lnz','no adult definition');
 // 3. The file's own startup rows in directory order, then the shared modules' as the parent's packet has them.
 for(const resource of module.resources)if(carried(resource)&&resource.type!=='LNZ')add(0,rowOf(resource));
 for(const index of [1,2])for(const row of parentPacket.modules[index].resources)if(['BHD','BDT','SCP','TXT'].includes(row.type)||(index===1&&row.type==='BMP'&&row.name.toUpperCase()==='LOGO'))add(index,row);
 // A hosted breed keeps any of its own resources in preference to the port's
 // restored artwork and rabbit sounds. The loader checks each inherited hash.
 const extras={};
 if(sha256&&(parent.flags&8))for(const key of ['restored','port']){
  const selected=parentPacket[key]?.filter(row=>!own.has(keyOf(row))&&(row.type!=='BMP'||names.has(row.name.toUpperCase())));
  if(selected?.length)extras[key]=selected;
 }
 const resources=[...rows,...Object.values(extras)].flat(),count=resources.length,total=bytes.length+resources.reduce((sum,row)=>sum+row.size,0);
 if(count>CUSTOM_BREED_LIMITS.resources)refuse('too-many',String(count));
 if(total>CUSTOM_BREED_LIMITS.packetBytes)refuse('too-large',String(total));
 return{version:1,scope:'breed-startup-resources',breedId:`${isHorse?'horse':species}-${customBreedSha256(Uint8Array.from(fileName.toLowerCase(),c=>c.charCodeAt(0))).slice(0,16)}`,species:isHorse?'horse':species,textures,
  modules:[{container:containers[0],size:bytes.length,sha256:sha256??customBreedSha256(bytes),resources:rows[0]},{...heads[1],resources:rows[1]},{...heads[2],resources:rows[2]}],
  lnz:{entry:adults.length===1?adults[0]+'.lnz':null,entries:adults.map(name=>name+'.lnz')},breedModule:{encoded:bytes.slice()},...extras};
}
