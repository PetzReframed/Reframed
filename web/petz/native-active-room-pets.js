import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from './native-pet-construction.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {isNativeLairTable,NATIVE_LAIR_TABLES} from './native-family-room-lair.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';

// StateEnterBasket moves a resting pet into Basket/Lair/Chest Host +3430. Only
// these canonical, reciprocal, live ancestors count; Case/cursor/off-room
// ownership never turns a retained registry actor into a pet in the current room.
function inActiveRoom(actor,world,heap){
 let child=actor,host=actor.execution.field3b58?.fieldc;const seen=new Set();
 try{
  while(host!==world.global66a820){
   if(!host||nativeRuntimeMemoryFor(host)!==heap)return false;
   const token=heap.token(host);if(seen.has(token))return false;seen.add(token);
   heap.bytes(host,0,0x118);
   const allocation=heap.owner(host),ownerBytes=heap.bytes(allocation),hostBytes=heap.bytes(host);
   const offset=hostBytes.byteOffset-ownerBytes.byteOffset-0x3430;
   if(offset<0)return false;
   const parent=createNativeActorStorage(heap,heap.bytes(allocation,offset)),s=parent.execution;
   if(heap.token(s.field3430)!==token||(s.flag1c8&255))return false;
   const kind=nativeFamilyRoomToyKind(s.field0);
   if(!(isNativeLairTable(s.field0)&&host.field0===NATIVE_LAIR_TABLES.host)&&
      !(['bask','chest'].includes(kind)&&nativeFamilyRoomToyHostKind(host.field0)===kind))return false;
   const count=host.field114;if(!Number.isInteger(count)||count<1||count>heap.pointerWordCount(host.field110))return false;
   const childToken=heap.token(child);let matches=0;
   for(let i=0;i<count;i++)if(heap.token(heap.readPointer(host.field110,i*4))===childToken)matches++;
   if(matches!==1)return false;
   child=parent;host=s.field3b58?.fieldc;
  }
  return true;
 }catch{return false;} // Stale/freed or malformed ownership is not active.
}

// Select from the whole live registry, including pets beyond the visible Case slots.
export function activeRoomPetz(world){
 const pets=[],heap=nativeRuntimeMemoryFor(world.global66a85c);
 if(!world.global66a820||!heap)return pets;
 for(let i=0;i<world.global66a860;i++){
  const actor=heap.readPointer(world.global66a85c,i*4);
  if(!actor)continue;
  const s=actor.execution;
  if(!isNativeBreedVtable(s.field0)&&s.field0!==NATIVE_PET_CONSTRUCTION_VTABLES.root)continue;
  const id=s.field3694&65535;
  if(id<3000||id>3999||(s.field39a8&0x200)||(s.flag1c8&255))continue;
  if(inActiveRoom(actor,world,heap))pets.push(actor);
 }
 return pets;
}
