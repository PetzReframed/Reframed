import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
// Area+b0 4ad510..4ad526 returns a borrowed Region from the live field668
// vector. Its field4 is the full signed rectangle count. Modifier+8 belongs
// to the supplied dynamic receiver and remains explicit for foreign tables.
export function createNativeAreaPermissions(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Area permissions require ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Area permissions require synchronous ${name}.`);return r;};
 const known=t=>isNativeAdoptionAreaTable(t)||(isNativeFamilyRoomAreaTable(t)||(isNativeNurseryAreaTable(t)||isNativeSceneAreaTable(t)))||[0x5b590c,0x5b7c54,0x5b5a7c].includes(t?.address);
 function invoke(area,table,slot,index){
  // Area+ec4b2670..4b2673: base/Crib/Download/Adoption/Family Room Areas do not
  // permit wall climbing. Other ENV overrides retain their own dispatch.
  if(slot===0xec&&known(table))return 0;
  if(slot!==0xb0||!known(table))return call('invokeUnknownNativeAreaPermissionVirtual',area,table,slot,index);
  const storage=area.field668,heap=nativeRuntimeMemoryFor(storage),offset=Math.imul(index|0,52);
  if(!heap)throw Error('Native Area permissions require actual Region vector backing.');
  const owner=heap.owner(storage),raw=heap.bytes(storage,offset,52),base=heap.bytes(owner),relative=raw.byteOffset-base.byteOffset,views=createNativeHeapRecordViews(heap,owner);for(const p of[0,12,44])views.pointers.add(relative+p);return views.record(relative,52);
 }
 function modifier(receiver,table,slot,...args){return call('invokeUnknownNativeAreaPermissionModifierVirtual',receiver,table,slot,...args);}
 return{invoke,modifier};
}
