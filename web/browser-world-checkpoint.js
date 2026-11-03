import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {nativeRuntimeMemoryFor,nativeRuntimePointerSlots} from './native-runtime-memory.js';
import {createNativeActorStorage,nativePlainHeapRecord} from './native-actor-storage.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeHostObjectSaving,NATIVE_HOST_SAVE_PROPERTIES} from './native-host-object-saving.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';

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
 const text=x=>{const b=bytes(x),end=b.indexOf(0);if(end<0)fail('terminated ANSI text');
  const known=texts.get(x);if(known!==undefined&&known.bytes.length===end){const k=known.bytes;let i=0;while(i<end&&k[i]===b[i])i++;if(i===end)return known.text;}
  const value=String.fromCharCode(...b.subarray(0,end));texts.set(x,{bytes:b.slice(0,end),text:value});return value;};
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
 function capture({unchangedStorage=false}={}){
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
  const targets=[],pictures=[],clocks=[],carpets=[],trees=[],lights=[],paints=[],seen=new Map(),temporary=new Set();let areas=0,actors=0,hasTree=false;
  const trusted=world.invokeNativeHostSaveVirtual===undefined&&world.invokeNativeSceneCandidateActorVirtual===undefined&&world.invokeUnknownNativeGoalTargetTypes===undefined;
  const last=trusted&&clean&&accepted?.cast===world.castNativeHost?accepted:null,next={cast:world.castNativeHost,areas:new Map(),actors:new Map(),hosts:new Map()};
  // place: an actor's reuse record, which keeps its Host's fixed owner and offset.
  function add(host,kind,place=null){
   if(nativeRuntimeMemoryFor(host)!==heap)fail('Host in the application heap');
   const initialized=host.flag8;
   if(!Number.isInteger(initialized))fail('initialized Host flag');
   if(!initialized)return;
   if(place!==null&&place.owner===undefined){place.owner=heap.owner(host);place.offset=heap.bytes(host).byteOffset-heap.bytes(place.owner).byteOffset;}
   const owner=place!==null?place.owner:heap.owner(host),offset=place!==null?place.offset:heap.bytes(host).byteOffset-heap.bytes(owner).byteOffset;
   let offsets=seen.get(owner);if(!offsets){offsets=new Set();seen.set(owner,offsets);}if(offsets.has(offset))return;offsets.add(offset);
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
     if(!nil(parent)){const owner=castNativeStartupArea(parent,world);if(!nil(owner)&&nativeRuntimeMemoryFor(owner)===heap&&heap.token(owner)===heap.token(area))temporary.add(heap.token(found));}
    }
    const tortoise=area.fieldc98;if(!nil(tortoise))temporary.add(heap.token(tortoise));
   }
   add(area,'area');
  }
  const registry=world.global66a85c,n=count(world.global66a860,nil(registry)?0:heap.bytes(registry).length/4);
  // Registry slots are read through its pointer slots, fetched again after
  // each cast (the only call here that may run other code).
  let registrySlots=nativeRuntimePointerSlots(registry);
  for(let i=0;i<n;i++){
   const pointer=registrySlots!==null&&i<registrySlots.count?registrySlots.read(i*4):heap.readPointer(registry,i*4);if(nil(pointer))continue;
   const actor=pointer.execution?pointer:createNativeActorStorage(heap,pointer),s=actor.execution;
   if(!nil(cursor)&&s.field3c38===cursor)return{captured:false,reason:'pointer-capture'};
   const host=s.field3430,table=s.field0,hostTable=host.field0,known=last?.actors.get(pointer);
   const same=known!==undefined&&known.actor===actor&&known.s===s&&known.host===host&&known.table===table&&known.hostTable===hostTable;
   if(!same){
    const cast=world.castNativeHost(actor,host,'AlpoSprite');registrySlots=nativeRuntimePointerSlots(registry);
    if(nativeRuntimeMemoryFor(cast)!==heap||heap.token(cast)!==heap.token(actor))fail('canonical registered actor Host');
   }
   const place=same?known:{actor,s,host,table,hostTable,owner:undefined,offset:undefined};next.actors.set(pointer,place);
   add(host,'actor',place);
   const kind=nativeFamilyRoomToyKind(table);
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
   if(kind==='xmastree'&&s.flag366a&&!(s.field39a8&0x200)){
    hasTree=true;const size=count(s.field3c6c,s.field3c70);
    // Original Tree retirement writes only positive lists. Its 24-byte rows
    // include borrowed pointers that LoadState replaces with fresh children.
    if(size)trees.push({size,state:heap.bytes(actor,0x3c75,257).slice(),rows:heap.bytes(s.field3c68,0,size*24).slice()});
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
  // Preflight every owner before the first write. Native exceptions remain
  // visible to the caller, which must abort its storage transaction.
  const temporal=actor=>temporary.size>0&&nativeRuntimeMemoryFor(actor)===heap&&temporary.has(heap.token(actor));
  const scoped=temporary.size?Object.create(world):world;
  if(temporary.size)Object.defineProperty(scoped,'invokeNativeHostSaveVirtual',{value:(actor,table,slot,...args)=>{
   if(slot===0x178&&temporal(actor))return 0;
   return original.dispatchVirtual(actor,table,slot,...args);
  }});
  const saving=temporary.size?createNativeHostObjectSaving(scoped):original;
  const previousTreeCount=new Uint8Array(4),hadTreeState=createNativeOptionStorage(world).read(world.global6658d0,"Tree 0's OrnamentListSizeKey",previousTreeCount,4,3,0);
  // The save inputs of host in Host::Save's read order (see Reuse above),
  // for the toys selection holds.
  function inputs(host,name,selection){
   const out=[];
   const put=value=>{out.push(value);return true;};
   if(!put(name))return null;
   const n=host.field114;if(!put(n))return null;
   // Child reads as the predicate's walk makes them (native-scene-candidate-query.js at).
   if(n!==0){const list=host.field110,slots=nativeRuntimePointerSlots(list);for(let i=0;i<n;i++){const child=slots!==null&&i<slots.count?slots.read(i*4):heap.readPointer(list,i*4);if(!put(child))return null;if(!nil(child)){const s=child.execution;if(!put(s.field0)||!put(s.flag1c8))return null;}}}
   for(const actor of selection){
    const s=actor.execution,eligible=temporal(actor)?0:s.flag366a,flags=s.field39a8;if(!put(eligible)||!put(flags))return null;
    if(!(eligible&255)||(flags&0x200))continue;
    if(!put(text(s.field3896))||!put(text(s.field3696))||!put(s.field399c)||!put(s.field3694))return null;
    const r=nativePlainHeapRecord(heap,actor,0x140,16);if(!put(r.field0)||!put(r.field8)||!put(r.field4)||!put(r.fieldc))return null;
    for(const name of NATIVE_HOST_SAVE_PROPERTIES)if(!put(s[name]))return null;
   }
   return out;
  }
  // Whether host's save inputs still equal memo's: inputs(host,name,
  // memo.selection,memo.inputs)!==null, without building the list. The reads
  // are inputs()'s, in its order; a difference or a failed read ends the walk.
  function same(host,name,memo){
   const expected=memo.inputs;let k=0;
   if(expected[k++]!==name)return false;
   const n=host.field114;if(expected[k++]!==n)return false;
   if(n!==0){const list=host.field110,slots=nativeRuntimePointerSlots(list);for(let i=0;i<n;i++){const child=slots!==null&&i<slots.count?slots.read(i*4):heap.readPointer(list,i*4);if(expected[k++]!==child)return false;if(!nil(child)){const s=child.execution;if(expected[k++]!==s.field0||expected[k++]!==s.flag1c8)return false;}}}
   for(const actor of memo.selection){
    const s=actor.execution,eligible=temporal(actor)?0:s.flag366a,flags=s.field39a8;if(expected[k++]!==eligible||expected[k++]!==flags)return false;
    if(!(eligible&255)||(flags&0x200))continue;
    if(expected[k++]!==text(s.field3896)||expected[k++]!==text(s.field3696)||expected[k++]!==s.field399c||expected[k++]!==s.field3694)return false;
    const r=nativePlainHeapRecord(heap,actor,0x140,16);if(expected[k++]!==r.field0||expected[k++]!==r.field8||expected[k++]!==r.field4||expected[k++]!==r.fieldc)return false;
    if(!sameProperties(s,expected,k))return false;k+=37;
   }
   return k===expected.length;
  }
  // Targets that may write the same registry value or .lkv file.
  const writers=new Map(),shared=new Set(),names=new Map();
  if(trusted)for(const host of targets){
   let name,keys;try{name=text(host.field9);keys=filedNames(name);}catch{shared.add(host);continue;}names.set(host,name);
   for(const key of keys){const other=writers.get(key);if(other===undefined)writers.set(key,host);else if(other!==host){shared.add(host);shared.add(other);}}
  }
  for(const host of targets){
   const memo=last?.hosts.get(host),name=names.get(host);
   if(memo&&!shared.has(host)){let unchanged=false;try{unchanged=same(host,name,memo);}catch{}if(unchanged){next.hosts.set(host,memo);reused++;continue;}}
   const selection=[];saving.save(host,1,selection);
   if(trusted&&!shared.has(host)){let values=null;try{values=inputs(host,name,selection);}catch{}if(values!==null)next.hosts.set(host,{selection,inputs:values});}
  }
  const options=createNativeOptionWriting(world);
  for(const picture of pictures){if(picture.physical)options.write(world.global6658d0,picture.physical.key,picture.physical.bytes,1,3);options.write(world.global6658d0,picture.key,picture.bytes,picture.bytes.length,1);}
  for(const clock of clocks)options.write(world.global6658d0,clock.key,clock.bytes,1,3);
  for(const carpet of carpets)options.write(world.global6658d0,carpet.key,carpet.bytes,4,3);
  for(const paint of paints)options.write(world.global6658d0,paint.key,paint.bytes,4,3);
  for(const light of lights)options.write(world.global6658d0,light.key,light.bytes,light.bytes.length,3);
  if(hasTree||hadTreeState){
   const word=value=>{const bytes=new Uint8Array(4);new DataView(bytes.buffer).setInt32(0,value,true);return bytes;};
   for(let i=0;i<trees.length;i++){
    const tree=trees[i];options.write(world.global6658d0,`Tree ${i}'s OrnamentListSizeKey`,word(tree.size),4,3);
    options.write(world.global6658d0,`Tree ${i}'s TreeInfoKey`,tree.state,257,3);
    options.write(world.global6658d0,`Tree ${i}'s OrnamentInfoKey`,tree.rows,tree.rows.length,3);
   }
   // Stop the original sequential reader before any stale later tree rows.
   options.write(world.global6658d0,`Tree ${trees.length}'s OrnamentListSizeKey`,word(0),4,3);
   options.write(world.global6658d0,'Tree IDCurrent Key',word(0),4,3);
   // -1 is the native reset sentinel. The reader accepts it; a later normal
   // Close starts its native writer at0 instead of appending behind stale data.
   options.write(world.global6658d0,'Tree IDTotal Key',word(-1),4,3);
  }
  proposed=next;
  return{captured:true,areas,actors};
 }
 // The caller's storage transaction committed the last capture.
 function accept(){if(proposed!==null){accepted=proposed;acceptedWrites=writes;}proposed=null;}
 return{capture,accept,get reused(){return reused;}};
}
