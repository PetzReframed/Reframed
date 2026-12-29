import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetSaveOutput,nativePetSaveOutputHostServices} from './native-pet-save-output.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from './native-pet-save-input.js';
import {createNativePetSaveWriting} from './native-pet-save-writing.js';
import {createNativeGenomeReading} from './native-genome-reading.js';
import {createNativeGenomeStartup} from './native-genome-startup.js';
import {createNativePetIdentityReading} from './native-pet-identity-reading.js';
import {createNativeAncestryCopy} from './native-ancestry-copy.js';
import {createNativePetzInfoOwnedDestruction} from './native-petz-info-owned-destruction.js';
import {createNativeLnzObjectConstruction} from './native-lnz-object-construction.js';
import {createNativeLnzSaveReading} from './native-lnz-save-reading.js';
import {createNativeLnzSaveWriting} from './native-lnz-save-writing.js';

// Behavior Options > Affinity Goals > Parents: Multi-Father Litters (port addition, petz/pets/affinity.md).
// A pregnant female's PetzInfo keeps one unborn Genome (+5bb90) and one unborn Ancestry (+5bb94) in the .pet layout,
// alongside up to four unborn LnZ aggregates (+5bba0..+5bbac). When a later male adds unborn young to open slots
// (1..3), each added slot carries its own serialized Genome and Ancestry as `;` comment lines at the end of its adult
// LnZ text stream (+1e274 +8b4). Original Petz 5 StreamIn/StreamOut (4d8150, 46f330, 46f4d0) round-trips the stream
// verbatim so payload checksums match, and LnzParser (433450) skips `;` lines. At delivery (57eb70), the child factory
// reconstructs that slot's Genome and Ancestry for the newborn and strips the comment lines from the newborn's LnZ.
const BEGIN='; reframed-sire-begin',PREFIX='; reframed-sire ',END='; reframed-sire-end';
const MAX_LNZ=65536,GENOME_BYTES=2*(3*4+(41+22+25)*15),MAX_ANCESTRY=1024,MAX_DEPTH=64,MAX_TEXT=255,CHUNK=72;
const liveSireBytes=new WeakMap(),liveMotherSires=new WeakMap();
const nil=x=>x===null||x===0||x===undefined;
const backingOf=value=>{const h=nativeRuntimeMemoryFor(value);return h?h.bytes(value):value;};
const toBase64=bytes=>{let text='';for(let i=0;i<bytes.length;i+=0x4000)text+=String.fromCharCode(...bytes.subarray(i,i+0x4000));return btoa(text);};
const BASE64_CHARS=new Set([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=']);
function fromBase64(text){
 if(!text.length||text.length%4!==0)return null;
 const pad=text.indexOf('=');
 if(pad>=0&&(pad<text.length-2||[...text.slice(pad)].some(c=>c!=='=')))return null;
 for(const c of text)if(!BASE64_CHARS.has(c))return null;
 try{const raw=atob(text),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;}
 catch{return null;}
}

// Strict structural walk of serialized Genome + Ancestry bytes (matching browser-rehoming-pet-file.js and
// server/petz/pet_file.py). Returns {breed, fatherGuid, nodes} or null when malformed.
export function inspectNativeUnbornSireBytes(data,{maxNodes=MAX_ANCESTRY}={}){
 if(!(data instanceof Uint8Array)||data.length<GENOME_BYTES+33)return null;
 const view=new DataView(data.buffer,data.byteOffset,data.byteLength);let at=0,nodes=0;
 const take=n=>{if(n<0||at+n>data.length)return -1;const start=at;at+=n;return start;};
 for(let half=0;half<2;half++)for(const count of [41,22,25]){
  const p=take(4);if(p<0||view.getInt32(p,true)!==count||take(count*15)<0)return null;
 }
 function walkAncestry(depth){
  if(depth>MAX_DEPTH||++nodes>maxNodes)return null;
  const guidAt=take(16);if(guidAt<0)return null;
  const texts=[];
  for(let k=0;k<3;k++){
   const lenAt=take(4);if(lenAt<0)return null;
   const len=view.getInt32(lenAt,true);if(len<0||len>MAX_TEXT)return null;
   const strAt=take(len);if(strAt<0)return null;
   const slice=data.subarray(strAt,strAt+len);
   if(slice.some(c=>c<0x20||c===0x7f))return null;
   texts.push([lenAt,len,slice]);
  }
  if(take(12)<0)return null;
  const flagsAt=take(1);if(flagsAt<0||data[flagsAt]>3)return null;
  const parents=[null,null];
  for(let i=0;i<2;i++){
   const flagAt=take(1);if(flagAt<0||data[flagAt]>1)return null;
   if(data[flagAt]===1){parents[i]=walkAncestry(depth+1);if(!parents[i])return null;}
  }
  return{guid:data.subarray(guidAt,guidAt+16),name:texts[0],breed:texts[1],adopter:texts[2],parents};
 }
 const root=walkAncestry(0);
 if(!root||at!==data.length)return null;
 return{breed:root.breed,fatherGuid:root.parents[1]?.guid??null,nodes,root};
}

export function formatNativeUnbornSireComment(bytes){
 const encoded=toBase64(bytes),lines=[BEGIN];
 for(let i=0;i<encoded.length;i+=CHUNK)lines.push(PREFIX+encoded.slice(i,i+CHUNK));
 lines.push(END);
 return'\r\n'+lines.join('\r\n')+'\r\n';
}

// Finds and splits a `; reframed-sire-begin ... ; reframed-sire-end` block in NUL-free adult LnZ bytes.
// Returns {cleanBytes, sireBytes} when a block is present (sireBytes is null if malformed), or null when absent.
export function extractNativeUnbornSireFromLnzBytes(textBytes){
 const text=String.fromCharCode(...textBytes);
 if(!text.includes('reframed-sire'))return null;
 const rawLines=text.split('\n'),kept=[];let inside=false,found=false,closed=false,chunks='';
 for(const raw of rawLines){
  const line=raw.endsWith('\r')?raw.slice(0,-1):raw,trimmed=line.trim();
  if(!inside){
   if(trimmed===BEGIN){if(found)return{cleanBytes:null,sireBytes:null};inside=true;found=true;continue;}
   if(trimmed.includes('reframed-sire'))return{cleanBytes:null,sireBytes:null};
   kept.push(line);continue;
  }
  if(trimmed===END){inside=false;closed=true;continue;}
  if(!trimmed.startsWith(PREFIX))return{cleanBytes:null,sireBytes:null};
  chunks+=trimmed.slice(PREFIX.length).trim();
 }
 if(!found)return{cleanBytes:null,sireBytes:null};
 if(inside||!closed||!chunks.length)return{cleanBytes:null,sireBytes:null};
 while(kept.length>1&&kept.at(-1)===''&&kept.at(-2)==='')kept.pop();
 const cleanText=kept.join('\r\n'),cleanBytes=Uint8Array.from(cleanText,c=>c.charCodeAt(0));
 return{cleanBytes,sireBytes:fromBase64(chunks)};
}

function ancestryRecord(p){
 const h=nativeRuntimeMemoryFor(p),v=createNativeHeapRecordViews(h,h.bytes(p,0,52));
 for(const o of [0,4,8,12,16])v.pointers.add(o);
 return v.record(0,52);
}
function trimAncestryDepth(world,p,keep){
 const r=ancestryRecord(p);let most=0;
 for(const key of ['field0','field4']){
  const parent=r[key];if(nil(parent))continue;
  if(keep>0){most=Math.max(most,trimAncestryDepth(world,parent,keep-1));continue;}
  createNativePetzInfoOwnedDestruction(null,world).destroyAncestry(parent);
  world.freeNativePetConstruction(parent);r[key]=null;
 }
 r.field2c=most+1;return most+1;
}

export function encodeNativeUnbornSireBytes(world,genome,ancestry){
 const writerWorld=Object.assign(Object.create(world),nativePetSaveOutputHostServices);
 writerWorld.getNativePetSaveStackBytes=world.getNativePetSaveStackBytes??(n=>new Uint8Array(n));
 const out=createNativePetSaveOutput(),writer=createNativePetSaveWriting(writerWorld);
 writer.writeGenome(genome,out);
 writer.writeAncestry(ancestry,out);
 return out.copyBytes();
}

function replaceAdultStreamText(world,lnz,bytesWithoutNul){
 createNativeLnzSaveReading(world).construct(lnz);
 const stream=lnz.field8b4;
 if(bytesWithoutNul.length>0)world.writeNativeLnzOutputStream(stream,bytesWithoutNul,bytesWithoutNul.length);
 world.putNativeLnzOutputStream(stream,0);
}

export function attachNativeUnbornSire(world,aggregate,genome,ancestry){
 const view=aggregate instanceof Uint8Array?createNativeLnzObjectConstruction(world).view(aggregate):aggregate;
 let bytes=encodeNativeUnbornSireBytes(world,genome,ancestry);
 liveSireBytes.set(backingOf(view),bytes);
 const h=nativeRuntimeMemoryFor(view);
 if(!h||typeof world.constructNativeLnzOutputStream!=='function'||typeof world.getNativeLnzLoadingText!=='function')return;
 const adult=view.field1e274;
 if(nil(adult.field8b4)&&h.bytes(adult,4,1)[0]===0)return;
 const writerWorld=Object.assign(Object.create(world),nativePetSaveOutputHostServices);
 writerWorld.getNativePetSaveStackBytes=world.getNativePetSaveStackBytes??(n=>new Uint8Array(n));
 createNativeLnzSaveWriting(writerWorld).writeAggregate(view,createNativePetSaveOutput());
 if(nil(adult.field8b4))return;
 const rawText=world.getNativeLnzLoadingText(adult.field8b4),end=rawText.indexOf(0);
 if(end<0)return;
 const current=rawText.subarray(0,end),extracted=extractNativeUnbornSireFromLnzBytes(current),baseBytes=extracted?.cleanBytes??current;
 let comment=formatNativeUnbornSireComment(bytes);
 if(baseBytes.length+comment.length>MAX_LNZ){
  for(let keep=16;keep>=1&&baseBytes.length+comment.length>MAX_LNZ;keep=keep>1?Math.floor(keep/2):0){
   const cloned=createNativeAncestryCopy(world).clone(ancestry);
   try{
    trimAncestryDepth(world,cloned,Math.max(1,keep));
    bytes=encodeNativeUnbornSireBytes(world,genome,cloned);
    comment=formatNativeUnbornSireComment(bytes);
   }finally{
    createNativePetzInfoOwnedDestruction(null,world).destroyAncestry(cloned);
    world.freeNativePetConstruction(cloned);
   }
   if(keep===1)break;
  }
  liveSireBytes.set(backingOf(view),bytes);
 }
 if(baseBytes.length+comment.length>MAX_LNZ)return;
 const commentBytes=Uint8Array.from(comment,c=>c.charCodeAt(0)),combined=new Uint8Array(baseBytes.length+commentBytes.length);
 combined.set(baseBytes,0);combined.set(commentBytes,baseBytes.length);
 replaceAdultStreamText(world,adult,combined);
}

export function detachNativeUnbornSire(aggregate){
 if(nil(aggregate))return;
 liveSireBytes.delete(backingOf(aggregate));
}

function readSlotSireBytes(world,aggregate){
 if(nil(aggregate))return null;
 const view=aggregate instanceof Uint8Array?createNativeLnzObjectConstruction(world).view(aggregate):aggregate;
 const h=nativeRuntimeMemoryFor(view),adult=view.field1e274;
 if(h&&!nil(adult?.field8b4)&&typeof world.getNativeLnzLoadingText==='function'){
  const rawText=world.getNativeLnzLoadingText(adult.field8b4),end=rawText?.indexOf(0)??-1;
  if(end>0){
   const extracted=extractNativeUnbornSireFromLnzBytes(rawText.subarray(0,end));
   if(extracted?.sireBytes&&inspectNativeUnbornSireBytes(extracted.sireBytes))return extracted.sireBytes;
  }
 }
 const cached=liveSireBytes.get(backingOf(view));
 return cached&&inspectNativeUnbornSireBytes(cached)?cached:null;
}

export function rememberNativePregnancySire(motherInfo,fatherInfo,{reset=false}={}){
 if(nil(motherInfo)||nil(fatherInfo))return;
 const key=backingOf(motherInfo);
 let set=liveMotherSires.get(key);
 if(!set||reset){set=new WeakSet();liveMotherSires.set(key,set);}
 set.add(backingOf(fatherInfo));
}
export function forgetNativePregnancySire(motherInfo,fatherInfo){
 if(nil(motherInfo)||nil(fatherInfo))return;
 liveMotherSires.get(backingOf(motherInfo))?.delete(backingOf(fatherInfo));
}
export function clearNativePregnancySires(motherInfo){
 if(nil(motherInfo))return;
 liveMotherSires.delete(backingOf(motherInfo));
}

function petGuid(pet){
 const info=pet?.execution?.field4b64,ancestry=info?.field5bbb4,h=ancestry&&nativeRuntimeMemoryFor(ancestry);
 if(h){const g=h.bytes(ancestry,0x1c,16);if(g.some(b=>b!==0))return g;}
 const actorHeap=nativeRuntimeMemoryFor(pet);
 if(actorHeap&&actorHeap.bytes(pet).length>=0x39c4){const g=actorHeap.bytes(pet,0x39b4,16);if(g.some(b=>b!==0))return g;}
 return null;
}
const sameGuid=(a,b)=>a!==null&&b!==null&&a.length===16&&b.length===16&&a.every((v,i)=>v===b[i]);

export function pregnancyHasNativeUnbornSire(world,motherInfo,father){
 if(nil(motherInfo)||nil(father))return false;
 const fatherInfo=father.execution?.field4b64;
 if(!nil(motherInfo.field5bb90)&&fatherInfo&&liveMotherSires.get(backingOf(motherInfo))?.has(backingOf(fatherInfo)))return true;
 const guid=petGuid(father);
 if(!guid)return false;
 const h=nativeRuntimeMemoryFor(motherInfo);
 if(h&&!nil(motherInfo.field5bb94)){
  const firstSire=h.readPointer(motherInfo.field5bb94,4);
  if(!nil(firstSire)&&sameGuid(guid,h.bytes(firstSire,0x1c,16)))return true;
 }
 const count=motherInfo.field5bb8c|0;
 for(let i=1;i<Math.min(count,4);i++){
  const slot=motherInfo['field'+(0x5bba0+i*4).toString(16)];
  const bytes=readSlotSireBytes(world,slot),inspected=bytes&&inspectNativeUnbornSireBytes(bytes);
  if(inspected?.fatherGuid&&sameGuid(guid,inspected.fatherGuid))return true;
 }
 return false;
}

export function readNativeUnbornSire(world,aggregate,mother=null){
 const bytes=readSlotSireBytes(world,aggregate);
 if(!bytes)return null;
 const readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);
 readerWorld.getNativePetSaveStackBytes=world.getNativePetSaveStackBytes??(n=>new Uint8Array(n));
 const input=createNativePetSaveInput(bytes),genomeReader=createNativeGenomeReading(readerWorld),identityReader=createNativePetIdentityReading(readerWorld);
 const rawGenome=world.allocateNativePetConstruction(24);
 if(nil(rawGenome))return null;
 let genome=null,ancestry=null;
 try{
  genome=genomeReader.construct(rawGenome);
  genomeReader.read(genome,input);
  ancestry=identityReader.create('ancestry');
  identityReader.readAncestry(ancestry,input);
  if(input.failed)throw Error('Invalid unborn sire record.');
 }catch(error){
  if(!nil(ancestry)){createNativePetzInfoOwnedDestruction(null,world).destroyAncestry(ancestry);world.freeNativePetConstruction(ancestry);}
  if(!nil(genome)){createNativeGenomeStartup(mother,world).destroy(genome);world.freeNativePetConstruction(genome);}
  else world.freeNativePetConstruction(rawGenome);
  if(Number.isInteger(error?.nativeCode))throw error;
  return null;
 }
 return{
  genome,
  ancestry,
  release(){
   if(!nil(ancestry)){createNativePetzInfoOwnedDestruction(null,world).destroyAncestry(ancestry);world.freeNativePetConstruction(ancestry);ancestry=null;}
   if(!nil(genome)){createNativeGenomeStartup(mother,world).destroy(genome);world.freeNativePetConstruction(genome);genome=null;}
  },
 };
}

export function stripNativeUnbornSireComment(world,aggregate){
 if(nil(aggregate)||typeof world.getNativeLnzLoadingText!=='function'||typeof world.constructNativeLnzOutputStream!=='function')return;
 const view=aggregate instanceof Uint8Array?createNativeLnzObjectConstruction(world).view(aggregate):aggregate;
 const adult=view.field1e274;
 if(nil(adult?.field8b4))return;
 const rawText=world.getNativeLnzLoadingText(adult.field8b4),end=rawText?.indexOf(0)??-1;
 if(end<=0)return;
 const extracted=extractNativeUnbornSireFromLnzBytes(rawText.subarray(0,end));
 if(!extracted?.cleanBytes)return;
 replaceAdultStreamText(world,adult,extracted.cleanBytes);
}
