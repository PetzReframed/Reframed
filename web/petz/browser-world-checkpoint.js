import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {snapshotTree} from './native-tree-host-payload.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {isNativeFantasyCastleAreaTable} from './native-fantasy-castle-construction.js';
import {isNativeArabiaAreaTable} from './native-arabia-construction.js';
import {isNativeSouthSeasAreaTable} from './native-south-seas-construction.js';
import {isNativeSalonAreaTable} from './native-salon-construction.js';
import {isNativeBeachAreaTable} from './native-beach-construction.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {nativeRuntimeMemoryFor,nativeRuntimeOptionalOwner,nativeRuntimePointerSlots,nativeRuntimePointerKey,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,nativeActorStorageExecution,nativePlainHeapRecord,nativeHeapRecordHasDirectFields} from './native-actor-storage.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeHostObjectSaving,NATIVE_HOST_SAVE_PROPERTIES} from './native-host-object-saving.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {isBackYardRoot} from './native-carrot-seed.js';
import {isSavedGardenPlant} from './native-restored-host-rows.js';
import {isNativeSnowSceneAreaTable} from './native-snow-scene-construction.js';
import {createNativeWorldControllerDestruction} from './native-world-controller-destruction.js';
import {nativeCoalColor} from './native-coal.js';

// Browser refresh has no native shutdown. Capture the existing Host::Save
// format at a completed application task boundary, without destroying actors.
// The caller owns scheduling and an atomic option-storage transaction. Case
// filenames already use native immediate writes; its session ID list is not a
// saved inventory. Picture filenames otherwise write only during destruction;
// capture those same option keys without retiring or changing their owners.
// Clock495d00 and Carpet4984a0 likewise write native state only at destruction.
// Shell +2d is set by cleanup402b60 immediately before actor destruction; it
// is zero during normal play. A live checkpoint saves eligible state without
// consulting or changing that shutdown flag. Reset disables the world/caller.
// A capture leaves pointer numbering as it found it: it runs inside the heap's
// scratchTokens (the numbers of Host::Save's vectors and frame are handed back)
// and compares pointers by nativeRuntimePointerKey, never by asking for a token.
// So the tokens native code stores do not depend on when a checkpoint ran.
//
// Reuse (port addition, checkpoint cost), with createBrowserWorldCheckpoint(
// world,{reuse:true}): capture({unchangedStorage:true}) says the caller's
// journal is clean, and every world registry/option-file call that can store
// (create key, set/delete value, create directory, fopen for writing and its
// fclose) is counted. When the journal is clean and no such call ran since the
// last accept()ed capture, option storage holds what that capture left. A
// Host whose save inputs all equal that capture's would then rewrite
// only equal bytes, so its save is skipped. The inputs are those
// Host::Save4c18d0 reads with no host-supplied virtuals (otherwise every Host
// is saved): its name, its child list with each child's table and +1c8 (the
// Case toy predicate5b696c), and for each toy that predicate selected its
// +178 and +39a8 and, when snapshotted, every snapshot field. Equal tables and
// +1c8 give the same selection: the toy class predicates read registries that
// only gain tables. A Host is skipped only while no other target can write
// its ListSize/AlpoInfo value or .lkv file (case-insensitive name after the
// file-name filtering), so no value it would rewrite can have been replaced.
// The preflight casts of an unchanged registered actor or Area are not repeated.
// The 37 Host::Save properties (NATIVE_HOST_SAVE_PROPERTIES, +3ac4..+3b54) of
// s equal expected[k..k+36], read in that order by literal names (a computed
// name at this site is a megamorphic keyed load).
const LITERAL_PROPERTIES=Object.freeze(Array.from({length:37},(_,i)=>`field${(0x3ac4+i*4).toString(16)}`));
const TYPED_ARRAY_LENGTH=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype),'length').get;
const CHILD_SCAN_FIELDS=Object.freeze(['field0','flag1c8']),FLAG1C8_ONLY=Object.freeze(['flag1c8']);
const FIELD0_ONLY=Object.freeze(['field0']),FIELD3C38_ONLY=Object.freeze(['field3c38']),FIELD110_ONLY=Object.freeze(['field110']);
const REGISTRY_ACTOR_FIELDS=Object.freeze(['field0','field3c38']);
const REGISTRY_HOST_FIELDS=Object.freeze(['field0','flag8']),FLAG8_ONLY=Object.freeze(['flag8']);
const HOST_LIST_FIELDS=Object.freeze(['field110','field114']),HOST_COUNT_ONLY=Object.freeze(['field114']);
const directChildren=new WeakMap();
function getDirectChildSpan(heap,child){
 if(!child||typeof child!=='object')return null;
 let entry=directChildren.get(child);
 if(entry!==undefined){
  if(!entry.span.life.freed&&entry.span.memory===heap&&entry.span.direct()&&
     TYPED_ARRAY_LENGTH.call(entry.raw)>=0x1c9&&
     Object.getOwnPropertyDescriptor(child,'execution')?.value===entry.s&&
     nativeHeapRecordHasDirectFields(entry.s,CHILD_SCAN_FIELDS)&&
     nativeHeapRecordHasDirectFields(entry.s,FLAG1C8_ONLY,true)&&
     !nativeHeapRecordHasDirectFields(entry.s,FIELD0_ONLY,true))return entry.span;
  return null;
 }
 const s=nativeActorStorageExecution(child);
 if(!s||nativeRuntimeMemoryFor(child)!==heap)return null;
 const raw=nativeRuntimeOptionalOwner(heap,child);
 if(!(raw instanceof Uint8Array))return null;
 const backing=Object.getOwnPropertyDescriptor(s,'backing')?.value;
 if(!(backing instanceof Uint8Array)||backing.buffer!==raw.buffer||backing.byteOffset!==raw.byteOffset||backing.byteLength<0x1c9)return null;
 const span=nativeRuntimeSpan(raw);
 if(!span||span.life.freed||span.memory!==heap||!span.direct()||(raw.byteOffset&3)!==0||span.length<0x1c9)return null;
 if(!nativeHeapRecordHasDirectFields(s,CHILD_SCAN_FIELDS)||!nativeHeapRecordHasDirectFields(s,FLAG1C8_ONLY,true)||nativeHeapRecordHasDirectFields(s,FIELD0_ONLY,true))return null;
 entry={raw,s,span};
 directChildren.set(child,entry);
 return span;
}
function attachRegistryPlaceSpan(heap,pointer,actor,s,host,table,place){
 if(pointer!==actor||nativeActorStorageExecution(pointer)!==s)return;
 const raw=heap.owner(pointer);
 if(!(raw instanceof Uint8Array)||(raw.byteOffset&3)!==0||TYPED_ARRAY_LENGTH.call(raw)<0x3c6c)return;
 const span=nativeRuntimeSpan(raw);
 if(!span||span.life.freed||span.memory!==heap||!span.direct()||span.length<0x3c6c)return;
 const sBack=Object.getOwnPropertyDescriptor(s,'backing')?.value;
 if(!(sBack instanceof Uint8Array)||sBack.buffer!==raw.buffer||sBack.byteOffset!==raw.byteOffset||sBack.byteLength<0x3c6c)return;
 if(Object.getOwnPropertyDescriptor(s,'field3430')?.value!==host)return;
 const hBack=Object.getOwnPropertyDescriptor(host,'backing')?.value;
 if(!(hBack instanceof Uint8Array)||hBack.buffer!==raw.buffer||hBack.byteOffset!==raw.byteOffset+0x3430||hBack.byteLength<0x21c)return;
 const nameBytes=Object.getOwnPropertyDescriptor(host,'field9')?.value;
 if(!(nameBytes instanceof Uint8Array)||nameBytes.buffer!==raw.buffer||nameBytes.byteOffset!==raw.byteOffset+0x3439||nameBytes.byteLength!==256)return;
 if(!nativeHeapRecordHasDirectFields(s,REGISTRY_ACTOR_FIELDS)||nativeHeapRecordHasDirectFields(s,FIELD0_ONLY,true)||nativeHeapRecordHasDirectFields(s,FIELD3C38_ONLY,true))return;
 if(!nativeHeapRecordHasDirectFields(host,REGISTRY_HOST_FIELDS)||!nativeHeapRecordHasDirectFields(host,FLAG8_ONLY,true)||nativeHeapRecordHasDirectFields(host,FIELD0_ONLY,true))return;
 place.span=span;place.owner=raw;place.offset=0x3430;place.hostNameBytes=nameBytes;
 if(table&&typeof table==='object'&&Object.isFrozen(table)&&
    nativeNurseryPropKind(table)!=='window'&&!nativeFamilyRoomToyKind(table)&&
    nativeKitchenPropKind(table)!=='westposter'&&!isNativePictureFrameTable(table)){
  place.plainActor=true;
 }
}
function validRegistryPlaceSpan(heap,pointer,known){
 const span=known.span;
 return span!==undefined&&!span.life.freed&&span.memory===heap&&span.direct()&&
  TYPED_ARRAY_LENGTH.call(known.owner)>=0x3c6c&&
  Object.getOwnPropertyDescriptor(pointer,'execution')?.value===known.s&&
  Object.getOwnPropertyDescriptor(known.s,'field3430')?.value===known.host&&
  Object.getOwnPropertyDescriptor(known.host,'field9')?.value===known.hostNameBytes&&
  nativeHeapRecordHasDirectFields(known.s,REGISTRY_ACTOR_FIELDS)&&
  !nativeHeapRecordHasDirectFields(known.s,FIELD0_ONLY,true)&&
  !nativeHeapRecordHasDirectFields(known.s,FIELD3C38_ONLY,true)&&
  nativeHeapRecordHasDirectFields(known.host,REGISTRY_HOST_FIELDS)&&
  nativeHeapRecordHasDirectFields(known.host,FLAG8_ONLY,true)&&
  !nativeHeapRecordHasDirectFields(known.host,FIELD0_ONLY,true);
}
function getHostListSpan(heap,host){
 if(!host||typeof host!=='object'||!nativeHeapRecordHasDirectFields(host,HOST_LIST_FIELDS)||
    nativeHeapRecordHasDirectFields(host,FIELD110_ONLY,true)||!nativeHeapRecordHasDirectFields(host,HOST_COUNT_ONLY,true))return null;
 const backing=Object.getOwnPropertyDescriptor(host,'backing')?.value;
 if(!(backing instanceof Uint8Array)||nativeRuntimeMemoryFor(host)!==heap)return null;
 const raw=nativeRuntimeOptionalOwner(heap,host);
 if(!(raw instanceof Uint8Array))return null;
 const span=nativeRuntimeSpan(raw);
 if(!span||span.life.freed||span.memory!==heap||!span.direct()||(raw.byteOffset&3)!==0)return null;
 const hostOffset=backing.byteOffset-raw.byteOffset;
 if(backing.buffer!==raw.buffer||hostOffset<0||(hostOffset&3)!==0||hostOffset+0x118>span.length)return null;
 if(span.data.getInt32(hostOffset+0x114,true)!==host.field114||
    span.resolvePointer(span.data.getUint32(hostOffset+0x110,true))!==host.field110)return null;
 return {raw,span,hostOffset};
}
function validHostListSpan(heap,host,memo){
 const hs=memo.hostList;
 return hs!==null&&!hs.span.life.freed&&hs.span.memory===heap&&hs.span.direct()&&
  TYPED_ARRAY_LENGTH.call(hs.raw)>=hs.hostOffset+0x118&&
  Object.getOwnPropertyDescriptor(host,'backing')?.value?.byteOffset===hs.raw.byteOffset+hs.hostOffset&&
  nativeHeapRecordHasDirectFields(host,HOST_LIST_FIELDS)&&
  !nativeHeapRecordHasDirectFields(host,FIELD110_ONLY,true)&&
  nativeHeapRecordHasDirectFields(host,HOST_COUNT_ONLY,true);
}
const sameProperties=NATIVE_HOST_SAVE_PROPERTIES.length===37&&NATIVE_HOST_SAVE_PROPERTIES.every((name,i)=>name===LITERAL_PROPERTIES[i])?(s,e,k)=>
 e[k]===s.field3ac4&&e[k+1]===s.field3ac8&&e[k+2]===s.field3acc&&e[k+3]===s.field3ad0&&e[k+4]===s.field3ad4&&e[k+5]===s.field3ad8&&e[k+6]===s.field3adc&&e[k+7]===s.field3ae0&&
 e[k+8]===s.field3ae4&&e[k+9]===s.field3ae8&&e[k+10]===s.field3aec&&e[k+11]===s.field3af0&&e[k+12]===s.field3af4&&e[k+13]===s.field3af8&&e[k+14]===s.field3afc&&e[k+15]===s.field3b00&&
 e[k+16]===s.field3b04&&e[k+17]===s.field3b08&&e[k+18]===s.field3b0c&&e[k+19]===s.field3b10&&e[k+20]===s.field3b14&&e[k+21]===s.field3b18&&e[k+22]===s.field3b1c&&e[k+23]===s.field3b20&&
 e[k+24]===s.field3b24&&e[k+25]===s.field3b28&&e[k+26]===s.field3b2c&&e[k+27]===s.field3b30&&e[k+28]===s.field3b34&&e[k+29]===s.field3b38&&e[k+30]===s.field3b3c&&e[k+31]===s.field3b40&&
 e[k+32]===s.field3b44&&e[k+33]===s.field3b48&&e[k+34]===s.field3b4c&&e[k+35]===s.field3b50&&e[k+36]===s.field3b54
 :(s,e,k)=>{for(const name of NATIVE_HOST_SAVE_PROPERTIES)if(e[k++]!==s[name])return false;return true;};
export function createBrowserWorldCheckpoint(world,{buttonDown=()=>true,reuse=false}={}){
 const nil=x=>x===null||x===0;
 const fail=detail=>{throw Error(`Browser world checkpoint requires ${detail}.`);};
 const count=(n,capacity)=>{if(!Number.isInteger(n)||n<0||n>capacity)fail('bounded native registry count');return n;};
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??(x instanceof Uint8Array?x:fail('byte backing'));
 // A text depends only on its bytes up to the terminator: each byte view's
 // last text is kept and returned while those bytes are unchanged.
 const texts=new WeakMap();
 const text=x=>{const b=bytes(x);if(b.length>0&&b[0]===0)return '';const end=b.indexOf(0);if(end<0)fail('terminated ANSI text');
  const known=texts.get(x);if(known!==undefined&&known.bytes.length===end){const k=known.bytes;let i=0;while(i<end&&k[i]===b[i])i++;if(i===end)return known.text;}
  const value=String.fromCharCode(...b.subarray(0,end));texts.set(x,{bytes:b.slice(0,end),text:value});return value;};
 const scratchSeen=new Map(),scratchTemporary=new Set(),scratchWriters=new Map(),scratchShared=new Set(),scratchNames=new Map();
 let scratchBusy=false;
 const original=createNativeHostObjectSaving(world);
 // A Host name's registry value keys ignore case; its .lkv file name also
 // drops the characters option writing filters out (native-option-writing.js).
 const filedKeys=new Map(),filedNames=name=>{let keys=filedKeys.get(name);if(keys===undefined){const file=name.replace(/[\\/:*?<>|"]/g,'');keys=['U'+file.toUpperCase(),'L'+file.toLowerCase()];if(filedKeys.size<4096)filedKeys.set(name,keys);}return keys;};
 let accepted=null,proposed=null,reused=0,writes=0,acceptedWrites=-1;
 const observed=new Map(),opened=new Set(),reading=mode=>{const m=typeof mode==='string'?mode:mode instanceof Uint8Array&&mode.indexOf(0)>=0?String.fromCharCode(...mode.subarray(0,mode.indexOf(0))):null;return m==='rb'||m==='r';};
 if(reuse)for(const name of ['regCreateKeyExA','regSetValueExA','regDeleteValueA','createDirectoryA','fopen','fclose']){
  const f=world[name];if(typeof f!=='function')continue;
  const counted=name==='fopen'?function(path,mode,...rest){const h=f.call(this,path,mode,...rest);if(!reading(mode)){writes++;if(h!==null&&typeof h==='object')opened.add(h);}return h;}
   :name==='fclose'?function(h,...rest){if(opened.delete(h))writes++;return f.call(this,h,...rest);}
   :function(...args){writes++;return f.apply(this,args);};
  observed.set(name,counted);world[name]=counted;
 }
 const unobserved=()=>{if(!reuse)return true;for(const [name,f] of observed)if(world[name]!==f)return true;return false;};
 function savedDecorationsIn(names){
  const reader=createNativeOptionStorage(world),visited=new Set();
  function visit(name){
   if(visited.has(name))return false;visited.add(name);const cell=new Uint8Array(4);
   if(!reader.read(world.global6658d0,`Host ${name}'s ListSize`,cell,4,3,0))return false;
   const n=new DataView(cell.buffer).getInt32(0,true);if(n<=0)return false;if(n>0x7fffffff/0x2b4)fail('bounded saved Host decoration rows');
   const bytes=new Uint8Array(n*0x2b4);if(!reader.read(world.global6658d0,`Host ${name}'s AlpoInfo`,bytes,bytes.length,3,0))return false;
   const d=new DataView(bytes.buffer);
   for(let i=0;i<n;i++){const at=i*0x2b4,path=text(bytes.subarray(at,at+260)).replaceAll('\\','/').toLowerCase(),toyName=text(bytes.subarray(at+260,at+520));
    if(d.getInt32(at+0x208,true)===1){
     // A custom bag has its own filename, but its selector 1 is still Coal.
     if(path.endsWith('/coal bag.toy')||(toyName==='Coal'&&path.endsWith('.toy')))return true;
     if(path.endsWith('/carrot seeds.toy')&&(name!=='Back Yard'||!isSavedGardenPlant(bytes.subarray(at,at+0x2b4),world)))return true;
    }
    if(visit(`${toyName} ${d.getInt16(at+0x20c,true)}`))return true;
   }return false;
  }return names.some(visit);
 }
 function currentUnloadedNames(){
  const manager=world.global66a810,heap=nativeRuntimeMemoryFor(manager),names=[],refs=nativeOberonSceneReferences(manager.field34);
  for(let i=0;i<manager.field38;i++){const area=refs[i].fieldc;if(!nil(area)&&!area.flag8)names.push(text(area.field9));}
  for(let i=0;i<world.global66a860;i++){const actor=heap.readPointer(world.global66a85c,i*4);if(nil(actor)||world.isDormantRoomActor?.(actor))continue;const s=actor.execution??createNativeActorStorage(heap,actor).execution;if(!s.field3430.flag8)names.push(text(s.field3430.field9));}
  return names;
 }
 function capture(options){const heap=nativeRuntimeMemoryFor(world.global66a810);return heap?heap.scratchTokens(()=>captureWorld(options)):captureWorld(options);}
 function captureWorld({unchangedStorage=false}={}){
  proposed=null;reused=0;const clean=unchangedStorage===true&&writes===acceptedWrites&&!unobserved();
  const shell=world.getShlGlobals();
  if(nil(shell)||!shell.flag2c||!shell.field30||world.getNativeShellGlobalStorage().global668a84.flag10)return{captured:false,reason:'not-ready'};
  const manager=world.global66a810,heap=nativeRuntimeMemoryFor(manager);
  if(!heap)fail('shared Oberon storage');
  const pending=manager.field14.fieldc;
  if(!nil(pending)&&manager.field4.fieldc!==pending)return{captured:false,reason:'scene-transition'};
  // 66a098 is only the hovered actor: it must not suppress a checkpoint.
  const held=world.global66a088===undefined?world.global66a094:world.global66a088.fieldc;
  if(held===undefined)fail('native held-actor reference');
  const cursor=world.global66a338,cs=cursor?.execution;
  // A popup opened by a press can leave the native flag set after release (403e2c); only a held button blocks.
  if((shell.flag2da&&buttonDown(1))||(shell.flag2d0&&buttonDown(2))||!nil(held)||(cs&&cs.field3430.field114>0))return{captured:false,reason:'pointer-capture'};
  const ownScratch=!scratchBusy;
  if(ownScratch)scratchBusy=true;
  const seen=ownScratch?scratchSeen:new Map(),temporary=ownScratch?scratchTemporary:new Set();
  const writers=ownScratch?scratchWriters:new Map(),shared=ownScratch?scratchShared:new Set(),names=ownScratch?scratchNames:new Map();
  try{
  const targets=[],pictures=[],nurseryWindows=[],clocks=[],carpets=[],lights=[],paints=[],coalColors=[],roots=[],unloaded=[];let areas=0,actors=0,snowLoaded=false,liveDecoration=false,unloadedEmpty=false;
  const trusted=world.invokeNativeHostSaveVirtual===undefined&&world.invokeNativeSceneCandidateActorVirtual===undefined&&world.invokeUnknownNativeGoalTargetTypes===undefined;
  const last=trusted&&clean&&accepted?.cast===world.castNativeHost?accepted:null,next={cast:world.castNativeHost,areas:new Map(),actors:new Map(),hosts:new Map()};
  function recordSeen(owner,offset){
   const prev=seen.get(owner);
   if(prev===offset)return false;
   if(prev===undefined){seen.set(owner,offset);return true;}
   if(typeof prev==='number'){seen.set(owner,new Set([prev,offset]));return true;}
   if(prev.has(offset))return false;
   prev.add(offset);return true;
  }
  function pushUnloaded(uName){
   if(uName===''){if(!unloadedEmpty){unloadedEmpty=true;unloaded.push('');}return;}
   unloaded.push(uName);
  }
  // place: an actor's reuse record, which keeps its Host's fixed owner and offset.
  function add(host,kind,place=null){
   if(nativeRuntimeMemoryFor(host)!==heap)fail('Host in the application heap');
   const initialized=host.flag8;
   if(!Number.isInteger(initialized))fail('initialized Host flag');
   if(!initialized){pushUnloaded(text(host.field9));return;}
   if(kind==='area'){roots.push(host);if(isNativeSnowSceneAreaTable(host.field0))snowLoaded=true;}
   if(place!==null&&place.owner===undefined){place.owner=heap.owner(host);place.offset=heap.bytes(host).byteOffset-heap.bytes(place.owner).byteOffset;}
   const owner=place!==null?place.owner:heap.owner(host),offset=place!==null?place.offset:heap.bytes(host).byteOffset-heap.bytes(owner).byteOffset;
   if(!recordSeen(owner,offset))return;
   targets.push(host);if(kind==='area')areas++;else actors++;
  }
  const references=nativeOberonSceneReferences(manager.field34);
  for(let i=0,n=count(manager.field38,references.length);i<n;i++){
   const area=references[i].fieldc;if(nil(area))continue;
   // These registered special Areas use scoped RTTI during native startup;
   // both original tables inherit Host::Save4c18d0 at +10.
   const table=area.field0;
   if(table!==NATIVE_SPECIAL_AREA_TABLES.screenSaver&&table!==NATIVE_SPECIAL_AREA_TABLES.transitory&&last?.areas.get(area)!==table&&castNativeStartupArea(area,world)!==area)fail('canonical registered Area');
   next.areas.set(area,table);
   // Native Wild West KillTemp5e40 runs before shutdown Host saving. A live
   // browser checkpoint must not restore those exact ephemeral owners beside
   // the next InitTemp creations. Exported finds and unrelated same-class toys
   // remain eligible; Tumbleweed+c9c is deliberately not retired by KillTemp.
   if(isNativeWildWestAreaTable(table)){
    const found=area.fieldc90;
    if(!nil(found)){
     const parent=found.execution.field3b64;
     if(!nil(parent)){const owner=castNativeStartupArea(parent,world);if(!nil(owner)&&nativeRuntimeMemoryFor(owner)===heap&&nativeRuntimePointerKey(owner)===nativeRuntimePointerKey(area))temporary.add(nativeRuntimePointerKey(found));}
    }
    const tortoise=area.fieldc98;if(!nil(tortoise))temporary.add(nativeRuntimePointerKey(tortoise));
   }
   // Castle KillTemp100026f0 retires only its linked theme while this Area
   // directly hosts it. Carried/exported toys survive; class/name is irrelevant.
   if(isNativeFantasyCastleAreaTable(table)){
    const toy=area.fieldc8c.fieldc;
    if(!nil(toy)&&toy.execution.field3b64===area)temporary.add(nativeRuntimePointerKey(toy));
   }
   // Arabia KillTemp10001c30 has the same direct-parent test at its own link.
   if(isNativeArabiaAreaTable(table)){
    const toy=area.fieldc98.fieldc;
    if(!nil(toy)&&toy.execution.field3b64===area)temporary.add(nativeRuntimePointerKey(toy));
   }
   // South Seas KillTemp100020d0 additionally checks both original Host casts.
   if(isNativeSouthSeasAreaTable(table)){
    const toy=area.fieldc90.fieldc;
    if(!nil(toy)){
     const parent=toy.execution.field3b64;
     if(!nil(parent)&&castNativeStartupArea(parent,world)===area&&nil(world.castNativeHost(toy,parent,'AlpoSprite')))temporary.add(nativeRuntimePointerKey(toy));
    }
   }
   // Salon KillTemp10004b70 destroys these exact Sponge/Towel owners even
   // when another Host carries them. Other brushes retain normal eligibility.
   if(isNativeSalonAreaTable(table)){
    for(const toy of[area.fieldc6c,area.fieldc70])if(!nil(toy))temporary.add(nativeRuntimePointerKey(toy));
   }
   // Beach KillTemp100035c0: its exact crab dies even while carried; shells
   // (including a player's Diamond) match adjective 2 == 26 in the direct
   // Host list only. Match(0) skips unavailable actors through their +68.
   if(isNativeBeachAreaTable(table)){
    if(!nil(area.fieldca4))temporary.add(nativeRuntimePointerKey(area.fieldca4));
    const base=createNativeSceneCandidateQuery(world),matching=Object.create(world);
    Object.defineProperty(matching,'invokeNativeSceneCandidatePredicate',{value:(_p,_t,slot,actor)=>{
     if(slot===0x14)return 1;
     if(slot!==0xc)fail('Beach Match(0) predicate slot');
     return nil(actor)||(Number(base.invokeActor(actor,0x68))&255)?null:actor;
    }});
    const vector={field0:world.allocateNativePetConstruction(0),field4:0,field8:0};
    try{
     createNativeSceneCandidateQuery(matching).enumerate(area,vector,{field0:{address:0x5a79b8},fieldc:0},0);
     // Original +18c(2) is 4206c0's stored-array read at +3acc in all 612
     // audited AlpoSprite tables (test_native_alpo_sprite_tables.py).
     for(let j=0;j<vector.field4;j++){const actor=heap.readPointer(vector.field0,j*4);if((actor.execution.field3acc|0)===26)temporary.add(nativeRuntimePointerKey(actor));}
    }finally{world.freeNativePetConstruction(vector.field0);}
    const toy=area.fieldc6c.fieldc;
    if(!nil(toy)){
     const parent=toy.execution.field3b64;
     if(!nil(parent)&&castNativeStartupArea(parent,world)===area&&nil(world.castNativeHost(toy,parent,'AlpoSprite')))temporary.add(nativeRuntimePointerKey(toy));
    }
   }
   add(area,'area');
  }
  const registry=world.global66a85c,n=count(world.global66a860,nil(registry)?0:heap.bytes(registry).length/4);
  // Registry slots are read through its pointer slots, fetched again after
  // each cast (the only call here that may run other code).
  let registrySlots=nativeRuntimePointerSlots(registry),isDormant=world.isDormantRoomActor;
  for(let i=0;i<n;i++){
   const pointer=registrySlots!==null&&i<registrySlots.count?registrySlots.read(i*4):heap.readPointer(registry,i*4);
   if(nil(pointer)||(isDormant!==undefined&&isDormant.call(world,pointer)))continue;
   const known=last?.actors.get(pointer);
   let actor,s,host,table,place;
   if(known!==undefined&&validRegistryPlaceSpan(heap,pointer,known)){
    const d=known.span.data,rawBytes=known.owner,resolve=known.span.resolvePointer;
    if(!nil(cursor)){
     const hw=d.getUint32(0x3c38,true);
     if(hw!==0&&resolve(hw)===cursor)return{captured:false,reason:'pointer-capture'};
    }
    const curTable=resolve(d.getUint32(0,true)),curHostTable=resolve(d.getUint32(0x3430,true));
    if(curTable===known.table&&curHostTable===known.hostTable){
     next.actors.set(pointer,known);
     if(rawBytes[0x3438]===0){
      if(rawBytes[0x3439]===0)pushUnloaded('');
      else pushUnloaded(text(known.hostNameBytes));
     }else if(recordSeen(rawBytes,0x3430)){
      targets.push(known.host);actors++;
     }
     if(known.plainActor)continue;
     actor=known.actor;s=known.s;host=known.host;table=curTable;place=known;
    }
   }
   if(place===undefined){
    actor=pointer.execution?pointer:createNativeActorStorage(heap,pointer);s=actor.execution;
    if(!nil(cursor)&&s.field3c38===cursor)return{captured:false,reason:'pointer-capture'};
    host=s.field3430;table=s.field0;const hostTable=host.field0;
    const sameActor=known!==undefined&&known.actor===actor&&known.s===s&&known.host===host&&known.table===table&&known.hostTable===hostTable;
    if(!sameActor){
     const cast=world.castNativeHost(actor,host,'AlpoSprite');
     registrySlots=nativeRuntimePointerSlots(registry);isDormant=world.isDormantRoomActor;
     if(nativeRuntimeMemoryFor(cast)!==heap||nativeRuntimePointerKey(cast)!==nativeRuntimePointerKey(actor))fail('canonical registered actor Host');
    }
    if(sameActor){
     place=known;
    }else{
     place={actor,s,host,table,hostTable,owner:undefined,offset:undefined,span:undefined,hostNameBytes:undefined,plainActor:false};
     attachRegistryPlaceSpan(heap,pointer,actor,s,host,table,place);
    }
    next.actors.set(pointer,place);
    add(host,'actor',place);
    if(place.plainActor)continue;
   }
   // Nursery Window destruction writes this byte unconditionally, independently
   // of Toy saveability. Capture the same key without retiring the live prop.
   if(nativeNurseryPropKind(table)==='window'){
    const name=heap.bytes(actor,0x3696,256),end=name.indexOf(0);if(end<0)fail('terminated Nursery Window name');
    const key=String.fromCharCode(...name.subarray(0,end))+' '+((s.field3694<<16)>>16)+"'s Open";
    if(key.length>=256)fail('bounded native Nursery Window option key');
    nurseryWindows.push({key,bytes:heap.bytes(actor,0x3c60,1).slice()});
   }
   const kind=nativeFamilyRoomToyKind(table);
   if(kind==='coalbag'&&s.flag366a&&!(s.field39a8&0x200)){
    const name=heap.bytes(actor,0x3696,256),end=name.indexOf(0);if(end<0)fail('terminated Coal Bag name');
    const key=String.fromCharCode(...name.subarray(0,end))+' '+((s.field3694<<16)>>16)+"'s Coal Color",bytes=new Uint8Array(4);new DataView(bytes.buffer).setInt32(0,nativeCoalColor(actor),true);coalColors.push({key,bytes});
   }
   if(s.flag366a&&!(s.field39a8&0x200)&&(kind==='coal'||(kind==='seed'&&table.module.container==='Toyz/Carrot Seeds.toy'&&!s.flag3c68&&!s.flag3669&&!isBackYardRoot(s))))liveDecoration=true;
   if(kind==='clock'&&s.flag366a&&!(s.field39a8&0x200)){
    const name=heap.bytes(actor,0x3696,256),end=name.indexOf(0);if(end<0)fail('terminated clock name');
    const key=String.fromCharCode(...name.subarray(0,end))+' '+((s.field3694<<16)>>16)+"'s Physical";
    if(key.length>=256)fail('bounded native clock option key');
    clocks.push({key,bytes:heap.bytes(actor,0x3669,1).slice()});
   }
   if(kind==='carpet'&&s.flag366a&&!(s.field39a8&0x200)){
    const name=heap.bytes(actor,0x3696,256),end=name.indexOf(0);if(end<0)fail('terminated carpet name');
    const key=String.fromCharCode(...name.subarray(0,end))+' '+((s.field3694<<16)>>16)+"'s rolled";
    if(key.length>=256)fail('bounded native carpet option key');
    // The destructor stores1 only for rolled state5; every other state stores2.
    // Snapshot the value without changing the live actor's saved-value field.
    const bytes=new Uint8Array(4);new DataView(bytes.buffer).setInt32(0,s.field3c6c===5?1:2,true);
    carpets.push({key,bytes});
   }
   if(kind==='xmaslight'&&s.flag366a&&!(s.field39a8&0x200)){
    const prefix=`Light ${(s.field3694<<16)>>16}'s `;
    for(const [name,offset,size]of[['HungKey',0x3c6c,1],['ColorKey',0x3c68,4],['PhysicalKey',0x3669,1]])lights.push({key:prefix+name,bytes:heap.bytes(actor,offset,size).slice()});
   }
   if((kind==='paintcan'||kind==='paintbrush')&&s.flag366a&&!(s.field39a8&0x200)){
    const name=heap.bytes(actor,0x3696,256),end=name.indexOf(0);if(end<0)fail('terminated Paint name');
    const key=String.fromCharCode(...name.subarray(0,end))+' '+((s.field3694<<16)>>16)+"'s Paint Color";
    if(key.length>=256)fail('bounded native Paint option key');
    paints.push({key,bytes:heap.bytes(actor,kind==='paintcan'?0x3c7c:0x3c6c,4).slice()});
   }
   const poster=nativeKitchenPropKind(table)==='westposter';
   if(poster||(isNativePictureFrameTable(table)&&s.flag366a&&!(s.field39a8&0x200))){
    const name=heap.bytes(actor,0x3696,256),nameEnd=name.indexOf(0),filename=heap.bytes(actor,0x3c78,260),end=filename.indexOf(0);
    if(nameEnd<0||end<0)fail('terminated picture name and filename');
    const key=String.fromCharCode(...name.subarray(0,nameEnd))+' '+((s.field3694<<16)>>16)+"'s PictFile";
    if(key.length>=256)fail('bounded native picture option key');
    // Even an empty filename is a native REG_SZ write, not a removed option.
    pictures.push({key,bytes:filename.slice(0,end+1),physical:poster?null:{key:key.slice(0,-8)+"Physical",bytes:heap.bytes(actor,0x3669,1).slice()}});
   }
  }
  // An uninitialized Host may still own durable decorations. Never replace
  // their global sequential/location namespace from a partial live graph.
  // Unrelated room checkpoints continue when no live namespace needs rebuilding.
  let rebuildDecorations=liveDecoration||snowLoaded||!!accepted?.decorationPrefixes?.length;
  if(rebuildDecorations&&savedDecorationsIn(unloaded)){
   if(liveDecoration)return{captured:false,reason:'unloaded-decoration-host'};
   rebuildDecorations=false;
  }
  // Preflight every owner before the first write. Native exceptions remain
  // visible to the caller, which must abort its storage transaction.
  const temporal=actor=>temporary.size>0&&nativeRuntimeMemoryFor(actor)===heap&&temporary.has(nativeRuntimePointerKey(actor));
  const scoped=temporary.size?Object.create(world):world;
  if(temporary.size)Object.defineProperty(scoped,'invokeNativeHostSaveVirtual',{value:(actor,table,slot,...args)=>{
   if(slot===0x178&&temporal(actor))return 0;
   return original.dispatchVirtual(actor,table,slot,...args);
  }});
  const saving=temporary.size?createNativeHostObjectSaving(scoped):original;
  // The save inputs of host in Host::Save's read order (see Reuse above),
  // for the toys selection holds.
  function inputs(host,name,selection){
   const out=[];
   const put=value=>{out.push(value);return true;};
   if(!put(name))return null;
   const n=host.field114;if(!put(n))return null;
   // Child reads as the predicate's walk makes them (native-scene-candidate-query.js at).
   if(n!==0){
    const list=host.field110,slots=nativeRuntimePointerSlots(list);
    for(let i=0;i<n;i++){
     const child=slots!==null&&i<slots.count?slots.read(i*4):heap.readPointer(list,i*4);
     if(!put(child))return null;
     if(!nil(child)){
      const cSpan=getDirectChildSpan(heap,child);
      if(cSpan!==null){
       if(!put(cSpan.resolvePointer(cSpan.data.getUint32(0,true)))||!put(cSpan.bytes[0x1c8]))return null;
      }else{
       const s=child.execution;if(!put(s.field0)||!put(s.flag1c8))return null;
      }
     }
    }
   }
   for(const actor of selection){
    const s=actor.execution,eligible=temporal(actor)?0:s.flag366a,flags=s.field39a8;if(!put(eligible)||!put(flags))return null;
    if(!(eligible&255)||(flags&0x200))continue;
    if(!put(text(s.field3896))||!put(text(s.field3696))||!put(s.field399c)||!put(s.field3694))return null;
    const r=nativePlainHeapRecord(heap,actor,0x140,16);if(!put(r.field0)||!put(r.field8)||!put(r.field4)||!put(r.fieldc))return null;
    for(const name of NATIVE_HOST_SAVE_PROPERTIES)if(!put(s[name]))return null;
    if(nativeFamilyRoomToyKind(s.field0)==='xmastree'){const tree=snapshotTree(actor);out.push(tree.count);for(const b of tree.state)out.push(b);for(const b of tree.rows)out.push(b);}
   }
   return out;
  }
  // Whether host's save inputs still equal memo's: inputs(host,name,
  // memo.selection,memo.inputs)!==null, without building the list. The reads
  // are inputs()'s, in its order; a difference or a failed read ends the walk.
  function same(host,name,memo){
   const expected=memo.inputs;let k=0;
   if(expected[k++]!==name)return false;
   let n,list;
   if(validHostListSpan(heap,host,memo)){
    const hd=memo.hostList.span.data,ho=memo.hostList.hostOffset;
    n=hd.getInt32(ho+0x114,true);
    if(expected[k++]!==n)return false;
    if(n!==0)list=memo.hostList.span.resolvePointer(hd.getUint32(ho+0x110,true));
   }else{
    n=host.field114;if(expected[k++]!==n)return false;
    if(n!==0)list=host.field110;
   }
   if(n!==0){
    const slots=nativeRuntimePointerSlots(list);
    for(let i=0;i<n;i++){
     const child=slots!==null&&i<slots.count?slots.read(i*4):heap.readPointer(list,i*4);
     if(expected[k++]!==child)return false;
     if(!nil(child)){
      const cSpan=getDirectChildSpan(heap,child);
      if(cSpan!==null){
       if(expected[k++]!==cSpan.resolvePointer(cSpan.data.getUint32(0,true))||expected[k++]!==cSpan.bytes[0x1c8])return false;
      }else{
       const s=child.execution;
       if(expected[k++]!==s.field0||expected[k++]!==s.flag1c8)return false;
      }
     }
    }
   }
   for(const actor of memo.selection){
    const s=actor.execution,eligible=temporal(actor)?0:s.flag366a,flags=s.field39a8;if(expected[k++]!==eligible||expected[k++]!==flags)return false;
    if(!(eligible&255)||(flags&0x200))continue;
    if(expected[k++]!==text(s.field3896)||expected[k++]!==text(s.field3696)||expected[k++]!==s.field399c||expected[k++]!==s.field3694)return false;
    const r=nativePlainHeapRecord(heap,actor,0x140,16);if(expected[k++]!==r.field0||expected[k++]!==r.field8||expected[k++]!==r.field4||expected[k++]!==r.fieldc)return false;
    if(!sameProperties(s,expected,k))return false;k+=37;
    if(nativeFamilyRoomToyKind(s.field0)==='xmastree'){const tree=snapshotTree(actor);if(expected[k++]!==tree.count)return false;for(const b of tree.state)if(expected[k++]!==b)return false;for(const b of tree.rows)if(expected[k++]!==b)return false;}
   }
   return k===expected.length;
  }
  // Targets that may write the same registry value or .lkv file.
  if(trusted)for(let t=0;t<targets.length;t++){
   const host=targets[t];
   let name,keys;try{name=text(host.field9);keys=filedNames(name);}catch{shared.add(host);continue;}names.set(host,name);
   for(let j=0;j<keys.length;j++){const key=keys[j],other=writers.get(key);if(other===undefined)writers.set(key,host);else if(other!==host){shared.add(host);shared.add(other);}}
  }
  if(rebuildDecorations&&shared.size)return{captured:false,reason:'ambiguous-decoration-host'};
  const serialized=rebuildDecorations?new Map():null;
  for(let t=0;t<targets.length;t++){
   const host=targets[t],memo=last?.hosts.get(host),name=names.get(host);
   if(memo&&!shared.has(host)){let unchanged=false;try{unchanged=same(host,name,memo);}catch{}if(unchanged){next.hosts.set(host,memo);if(serialized!==null)serialized.set(host,memo.selection);reused++;continue;}}
   const selection=[];saving.save(host,1,selection);
   if(serialized!==null)serialized.set(host,selection);
   if(trusted&&!shared.has(host)){let values=null;try{values=inputs(host,name,selection);}catch{}if(values!==null)next.hosts.set(host,{selection,inputs:values,hostList:getHostListSpan(heap,host)});}
  }
  const options=createNativeOptionWriting(world);
  next.decorationPrefixes=[];
  if(rebuildDecorations){
   const decorationRead=createNativeOptionStorage(world),word=value=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,value,true);return b;};
   const readWord=key=>{const b=new Uint8Array(4);return decorationRead.read(world.global6658d0,key,b,4,3,0)?new DataView(b.buffer).getInt32(0,true):null;};
   const rows={Coal:[],Carrot:[]},walked=new Set();
   function walk(host){if(walked.has(host))return;walked.add(host);
    for(const actor of serialized.get(host)??[]){const s=actor.execution;if(temporal(actor)||!(s.flag366a&255)||(s.field39a8&0x200))continue;
     const kind=nativeFamilyRoomToyKind(s.field0),prefix=kind==='coal'?'Coal':kind==='seed'&&s.field0.module.container==='Toyz/Carrot Seeds.toy'&&!s.flag3c68&&!s.flag3669&&!isBackYardRoot(s)?'Carrot':null;
     if(prefix){if(text(s.field3696)!==prefix)fail('canonical decoration option name');rows[prefix].push(actor);}
     walk(s.field3430);
    }
   }for(const root of roots)walk(root);
   // A separately restored actor root is not interchangeable with Area replay
   // order. Refuse an incomplete namespace instead of silently losing it.
   for(const [host,selection] of serialized)if(!walked.has(host))for(const actor of selection){const s=actor.execution,kind=nativeFamilyRoomToyKind(s.field0);
    if(!temporal(actor)&&(s.flag366a&255)&&!(s.field39a8&0x200)&&(kind==='coal'||(kind==='seed'&&s.field0.module.container==='Toyz/Carrot Seeds.toy'&&!s.flag3c68&&!s.flag3669&&!isBackYardRoot(s))))fail('decoration outside the saved Area replay graph');
   }
   const remove=createNativeCaseOptions(world).removeOption;
   for(const prefix of ['Coal','Carrot']){
    const list=rows[prefix],total=readWord(prefix+' IDTotal Key'),current=readWord(prefix+' IDCurrent Key');
    if(!list.length&&total===null&&current===null)continue;
    const fields=prefix==='Coal'?['Physical','Size','Color']:['Physical','Orientation','Location'];
    const old=Math.max(total??0,current??0,accepted?.decorationCounts?.[prefix]??0,0);
    for(let i=list.length;i<old;i++)for(const field of fields)remove(world.global6658d0,`${prefix} ${i}'s ${field}`);
    list.forEach((actor,i)=>{const s=actor.execution,key=field=>`${prefix} ${i}'s ${field}`;
     options.write(world.global6658d0,key('Physical'),heap.bytes(actor,0x3669,1),1,3);
     options.write(world.global6658d0,key(prefix==='Coal'?'Size':'Orientation'),heap.bytes(actor,prefix==='Coal'?0x3c68:0x3c90,4),4,3);
     if(prefix==='Coal')options.write(world.global6658d0,key('Color'),word(nativeCoalColor(actor)),4,3);
     if(prefix==='Carrot'){const point=new Uint8Array(8),d=new DataView(point.buffer);d.setInt32(0,Math.trunc(((s.field140+s.field148)|0)/2),true);d.setInt32(4,Math.trunc(((s.field144+s.field14c)|0)/2),true);options.write(world.global6658d0,key('Location'),point,8,3);}
    });
    options.write(world.global6658d0,prefix+' IDCurrent Key',word(0),4,3);
    options.write(world.global6658d0,prefix+' IDTotal Key',word(list.length),4,3);
    next.decorationPrefixes.push(prefix);(next.decorationCounts??={})[prefix]=list.length;
   }
  }
  for(const picture of pictures){if(picture.physical)options.write(world.global6658d0,picture.physical.key,picture.physical.bytes,1,3);options.write(world.global6658d0,picture.key,picture.bytes,picture.bytes.length,1);}
  for(const window of nurseryWindows)options.write(world.global6658d0,window.key,window.bytes,1,3);
  for(const clock of clocks)options.write(world.global6658d0,clock.key,clock.bytes,1,3);
  for(const carpet of carpets)options.write(world.global6658d0,carpet.key,carpet.bytes,4,3);
  for(const paint of paints)options.write(world.global6658d0,paint.key,paint.bytes,4,3);
  for(const coal of coalColors)options.write(world.global6658d0,coal.key,coal.bytes,4,3);
  for(const light of lights)options.write(world.global6658d0,light.key,light.bytes,light.bytes.length,3);
  proposed=next;
  return{captured:true,areas,actors};
  }finally{
   if(ownScratch){
    seen.clear();temporary.clear();writers.clear();shared.clear();names.clear();
    scratchBusy=false;
   }
  }
 }
 // The caller's storage transaction committed the last capture.
 function accept(){if(proposed!==null){accepted=proposed;acceptedWrites=writes;}proposed=null;}
 // Called only after Yes, inside the caller's asynchronous option transaction.
 // Carrot's reader needs a positive count; its destructor instead needs a fresh
 // append cursor. Do not change either original body or publish this reset alone.
 function prepareConfirmedClose(){
  const prefixes=accepted?.decorationPrefixes??[];if(!prefixes.length)return;
  const shell=world.getShlGlobals();if(nil(shell)||!shell.flag2c||!shell.field30||!shell.flag2d||world.getNativeShellGlobalStorage().global668a84.flag10)return;
  if(savedDecorationsIn(currentUnloadedNames())){
   const heap=nativeRuntimeMemoryFor(world.global66a810);
   for(let i=0;i<world.global66a860;i++){const actor=heap.readPointer(world.global66a85c,i*4);if(nil(actor)||world.isDormantRoomActor?.(actor))continue;const s=actor.execution??createNativeActorStorage(heap,actor).execution,kind=nativeFamilyRoomToyKind(s.field0);
    if(s.flag366a&&!(s.field39a8&0x200)&&(kind==='coal'||(kind==='seed'&&s.field0.module.container==='Toyz/Carrot Seeds.toy'&&!s.flag3c68&&!s.flag3669&&!isBackYardRoot(s))))fail('partial unloaded decoration namespace during Close');
   }return;
  }
  const options=createNativeOptionWriting(world),remove=createNativeCaseOptions(world).removeOption;
  const word=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,n,true);return b;};
  for(const prefix of prefixes){for(let i=0;i<(accepted.decorationCounts[prefix]??0);i++)for(const field of prefix==='Coal'?['Physical','Size','Color']:['Physical','Orientation','Location'])remove(world.global6658d0,`${prefix} ${i}'s ${field}`);
   options.write(world.global6658d0,prefix+' IDCurrent Key',word(0),4,3);options.write(world.global6658d0,prefix+' IDTotal Key',word(-1),4,3);
  }
 }
 async function duringConfirmedClose(operation){
  if(!accepted?.decorationPrefixes?.length)return await operation();
  const key='invokeNativeApplicationCleanupVirtual',owned=Object.hasOwn(world,key),previous=world[key];
  world[key]=function(...args){prepareConfirmedClose();if(previous!==undefined)return previous.apply(this,args);if(args[2]!==0)fail('controller deleting virtual');return createNativeWorldControllerDestruction(world).deleteController(args[0],args[3]);};
  try{return await operation();}finally{if(owned)world[key]=previous;else delete world[key];}
 }
 return{capture,accept,prepareConfirmedClose,duringConfirmedClose,get reused(){return reused;}};
}
