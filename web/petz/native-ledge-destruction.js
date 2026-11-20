import {isNativeNurseryLedgeTable} from './native-nursery-construction.js';
import {isNativeSceneLedgeTable} from './native-scene-area-tables.js';
import {NATIVE_SPRITE_BOUNDARY_TABLE} from './native-sprite-boundary.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {isNativeAdoptionLedgeTable} from './native-adoption-area-initialization.js';
import {isNativeFamilyRoomLedgeTable} from './native-family-room-initialization.js';
import {isNativeEditorLedgeTable} from './native-editor-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
// Ledge4c6c00..4c6cac owns a captured forward reference range, then its head.
// EH state0 destroys head even if a vector callback fails; no vector retry.
// The scene modules' Ledge subclasses (Kitchen 6190, Arabia 4a30, Back Yard 716c)
// delete through their +8 (10002ab0, 10001a40, 10002f10): Ledge::~Ledge, then PetzDelete.
// The Editor's (1f834, Sprite_Ledge's exe Ledge) is 10007e80, the same body.
export function createNativeLedgeDestruction(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Ledge destruction requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Ledge destruction requires synchronous ${name}.`);return r;};
 function invoke(ledge,table,slot,flags){
  if(slot!==8||table!==NATIVE_SPRITE_BOUNDARY_TABLE&&!isNativeAdoptionLedgeTable(table)&&!isNativeFamilyRoomLedgeTable(table)&&!isNativeNurseryLedgeTable(table)&&!isNativeSceneLedgeTable(table)&&!isNativeEditorLedgeTable(table))throw Error('Native Ledge destruction requires canonical captured table slot8.');
  const head=createNativeReferenceHeadDestruction(world);
  try{const count=ledge.field20>>>0,raw=ledge.field1c;if(count){const heap=nativeRuntimeMemoryFor(raw),owner=heap.owner(raw),offset=heap.bytes(raw).byteOffset-heap.bytes(owner).byteOffset,views=createNativeHeapRecordViews(heap,owner);for(let i=0;i<count;i++){const at=offset+i*16;for(const n of [0,4,8,12])views.pointers.add(at+n);const projected=views.record(at,16),ref=heap.resolvePointer(heap.token(projected)),captured=ref.field0;if(world.invokeNativeLedgeReferenceDestructor!==undefined)call('invokeNativeLedgeReferenceDestructor',ref,captured,8,0);else if(captured===NATIVE_SPRITE_REFERENCE_LINK_VTABLE)createNativeReferenceLink(world).destroy(ref,0);else call('invokeUnknownNativeLedgeReferenceDestructor',ref,captured,8,0);}}
   const storage=ledge.field1c;if(!nil(storage)){call('freeNativePetConstruction',storage);ledge.field1c=null;}
  }catch(error){if(Number.isInteger(error?.nativeCode))head.destroy(ledge);throw error;}
  head.destroy(ledge);if(flags&1)call('freeNativePetConstruction',ledge);return ledge;
 }
 return{invoke};
}
