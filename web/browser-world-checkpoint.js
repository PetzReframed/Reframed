import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeOptionWriting} from './native-option-writing.js';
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
export function createBrowserWorldCheckpoint(world){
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
  if(shell.flag2da||shell.flag2d0||!nil(held)||(cs&&cs.field3430.field114>0))return{captured:false,reason:'pointer-capture'};
  const targets=[],pictures=[],seen=new Map(),temporary=new Set();let areas=0,actors=0;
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
   const poster=nativeKitchenPropKind(s.field0)==='westposter';
   if(poster||(isNativePictureFrameTable(s.field0)&&shell.flag2d&&s.flag366a&&!(s.field39a8&0x200))){
    const name=heap.bytes(actor,0x3696,256),nameEnd=name.indexOf(0),filename=heap.bytes(actor,0x3c78,260),end=filename.indexOf(0);
    if(nameEnd<0||end<0)fail('terminated picture name and filename');
    const key=String.fromCharCode(...name.subarray(0,nameEnd))+' '+((s.field3694<<16)>>16)+"'s PictFile";
    if(key.length>=256)fail('bounded native picture option key');
    // Even an empty filename is a native REG_SZ write, not a removed option.
    pictures.push({key,bytes:filename.slice(0,end+1)});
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
  for(const host of targets)saving.save(host,1);
  const options=createNativeOptionWriting(world);
  for(const picture of pictures)options.write(world.global6658d0,picture.key,picture.bytes,picture.bytes.length,1);
  return{captured:true,areas,actors};
 }
 return{capture};
}
