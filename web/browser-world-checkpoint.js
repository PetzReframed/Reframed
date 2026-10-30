import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeHostObjectSaving} from './native-host-object-saving.js';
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
export function createBrowserWorldCheckpoint(world,{buttonDown=()=>true}={}){
 const nil=x=>x===null||x===0;
 const fail=detail=>{throw Error(`Browser world checkpoint requires ${detail}.`);};
 const count=(n,capacity)=>{if(!Number.isInteger(n)||n<0||n>capacity)fail('bounded native registry count');return n;};
 function capture(){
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
  function add(host,kind){
   if(nativeRuntimeMemoryFor(host)!==heap)fail('Host in the application heap');
   if(!Number.isInteger(host.flag8))fail('initialized Host flag');
   if(!host.flag8)return;
   const owner=heap.owner(host),offset=heap.bytes(host).byteOffset-heap.bytes(owner).byteOffset;
   let offsets=seen.get(owner);if(!offsets){offsets=new Set();seen.set(owner,offsets);}if(offsets.has(offset))return;offsets.add(offset);
   targets.push(host);if(kind==='area')areas++;else actors++;
  }
  const references=nativeOberonSceneReferences(manager.field34);
  for(let i=0,n=count(manager.field38,references.length);i<n;i++){
   const area=references[i].fieldc;if(nil(area))continue;
   // These registered special Areas use scoped RTTI during native startup;
   // both original tables inherit Host::Save4c18d0 at +10.
   const table=area.field0;
   if(table!==NATIVE_SPECIAL_AREA_TABLES.screenSaver&&table!==NATIVE_SPECIAL_AREA_TABLES.transitory&&castNativeStartupArea(area,world)!==area)fail('canonical registered Area');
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
  for(let i=0;i<n;i++){
   const pointer=heap.readPointer(registry,i*4);if(nil(pointer))continue;
   const actor=pointer.execution?pointer:createNativeActorStorage(heap,pointer),s=actor.execution;
   if(!nil(cursor)&&s.field3c38===cursor)return{captured:false,reason:'pointer-capture'};
   const host=s.field3430;
   const cast=world.castNativeHost(actor,host,'AlpoSprite');
   if(nativeRuntimeMemoryFor(cast)!==heap||heap.token(cast)!==heap.token(actor))fail('canonical registered actor Host');
   add(host,'actor');
   if(nativeFamilyRoomToyKind(s.field0)==='clock'&&s.flag366a&&!(s.field39a8&0x200)){
    const name=heap.bytes(actor,0x3696,256),end=name.indexOf(0);if(end<0)fail('terminated clock name');
    const key=String.fromCharCode(...name.subarray(0,end))+' '+((s.field3694<<16)>>16)+"'s Physical";
    if(key.length>=256)fail('bounded native clock option key');
    clocks.push({key,bytes:heap.bytes(actor,0x3669,1).slice()});
   }
   if(nativeFamilyRoomToyKind(s.field0)==='carpet'&&s.flag366a&&!(s.field39a8&0x200)){
    const name=heap.bytes(actor,0x3696,256),end=name.indexOf(0);if(end<0)fail('terminated carpet name');
    const key=String.fromCharCode(...name.subarray(0,end))+' '+((s.field3694<<16)>>16)+"'s rolled";
    if(key.length>=256)fail('bounded native carpet option key');
    // The destructor stores1 only for rolled state5; every other state stores2.
    // Snapshot the value without changing the live actor's saved-value field.
    const bytes=new Uint8Array(4);new DataView(bytes.buffer).setInt32(0,s.field3c6c===5?1:2,true);
    carpets.push({key,bytes});
   }
   if(nativeFamilyRoomToyKind(s.field0)==='xmastree'&&s.flag366a&&!(s.field39a8&0x200)){
    hasTree=true;const size=count(s.field3c6c,s.field3c70);
    // Original Tree retirement writes only positive lists. Its 24-byte rows
    // include borrowed pointers that LoadState replaces with fresh children.
    if(size)trees.push({size,state:heap.bytes(actor,0x3c75,257).slice(),rows:heap.bytes(s.field3c68,0,size*24).slice()});
   }
   if(nativeFamilyRoomToyKind(s.field0)==='xmaslight'&&s.flag366a&&!(s.field39a8&0x200)){
    const prefix=`Light ${(s.field3694<<16)>>16}'s `;
    for(const [name,offset,size]of[['HungKey',0x3c6c,1],['ColorKey',0x3c68,4],['PhysicalKey',0x3669,1]])lights.push({key:prefix+name,bytes:heap.bytes(actor,offset,size).slice()});
   }
   const paintKind=nativeFamilyRoomToyKind(s.field0);
   if((paintKind==='paintcan'||paintKind==='paintbrush')&&s.flag366a&&!(s.field39a8&0x200)){
    const name=heap.bytes(actor,0x3696,256),end=name.indexOf(0);if(end<0)fail('terminated Paint name');
    const key=String.fromCharCode(...name.subarray(0,end))+' '+((s.field3694<<16)>>16)+"'s Paint Color";
    if(key.length>=256)fail('bounded native Paint option key');
    paints.push({key,bytes:heap.bytes(actor,paintKind==='paintcan'?0x3c7c:0x3c6c,4).slice()});
   }
   const poster=nativeKitchenPropKind(s.field0)==='westposter';
   if(poster||(isNativePictureFrameTable(s.field0)&&s.flag366a&&!(s.field39a8&0x200))){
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
  const original=createNativeHostObjectSaving(world);
  const scoped=temporary.size?Object.create(world):world;
  if(temporary.size)Object.defineProperty(scoped,'invokeNativeHostSaveVirtual',{value:(actor,table,slot,...args)=>{
   if(slot===0x178&&nativeRuntimeMemoryFor(actor)===heap&&temporary.has(heap.token(actor)))return 0;
   return original.dispatchVirtual(actor,table,slot,...args);
  }});
  const saving=temporary.size?createNativeHostObjectSaving(scoped):original;
  const previousTreeCount=new Uint8Array(4),hadTreeState=createNativeOptionStorage(world).read(world.global6658d0,"Tree 0's OrnamentListSizeKey",previousTreeCount,4,3,0);
  for(const host of targets)saving.save(host,1);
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
  return{captured:true,areas,actors};
 }
 return{capture};
}
