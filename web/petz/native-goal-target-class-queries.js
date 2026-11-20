import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
// Verified target-class slots only: Kitchen Sprite_Sink+1e4 reads its live
//BYTE3c62; Sprite_Bask+240 returns1; these classes inherit explicit false
//implementations for the other slot. Module tables retain owner identity.
const identities=new WeakMap(),tables=new WeakMap();
const modules=Object.freeze({
 sink:Object.freeze({container:'Area/Kitchen.env',sha256:'809e31bd1088d43b273eb05dd6be84c4f171544735530b17c5867d728ba0b6e2',rva:0x5a2c}),
 basket:Object.freeze({container:'Toyz/Wicker Basket.toy',sha256:'75107ff500c637bf03c7632e656cdd8af6ec2d633fed4e17f90b676028e74b9b',rva:0x24ac}),
});
// Table provisioning does not construct or initialize either actor. Original
//Sink/Basket constructor integration must install this exact owned identity.
export function getNativeGoalTargetClassTable(module,kind){
 const entry=modules[kind];if(!entry||module?.container!==entry.container||module.sha256!==entry.sha256)throw Error('Native target-class table requires its verified original resource module.');
 let owned=tables.get(module);if(!owned){owned=new Map();tables.set(module,owned);}if(!owned.has(kind)){const table=Object.freeze({module,rva:entry.rva});owned.set(kind,table);identities.set(table,kind);}return owned.get(kind);
}
//Live Kitchen tables (native-kitchen-props.js): Sprite_Sink+1e4 10001b60 reads 3c62; the window's 10001210 reads its open byte 3c60.
//Sprite_Cabn (EXE 5ba224, Kitchen root 61c0) imports the false 4b2670 for both slots.
//MouseSprite (EXE 5b7124) has the false 4b2670 at both slots: a mouse from the hole is never a basket.
//Module-built Sprite_Bask roots (Wicker Basket 24ac, Nest Bed 24fc) import EXE 4cfdb0 at +240 and 4b2670 at +1e4, as the EXE root 5abcd0.
function kind(table){const prop=nativeKitchenPropKind(table);return identities.get(table)??(table?.address===0x5abcd0||nativeFamilyRoomToyKind(table)==='bask'?'basket':table?.address===0x5ba5c8?'case':table?.address===0x5b7124?'mouse':prop==='salondoor'||prop==='window'?'salondoor':prop==='sink'?'sink':isNativeKitchenCabinetTable(table)?'cabinet':null);}
// Wild West's four Pump roots and Circus WagonShelves import EXE4b2670
// (AlpoSprite::GetActive, returns false) at +1e4. Match only
// registered identities and this verified slot; never infer from a live receiver.
const sceneFalse=(table,slot)=>slot===0x1e4&&['westpump','westhandle','westtrough','westwater','circuswagon'].includes(nativeKitchenPropKind(table));
export function supportsNativeGoalTargetClassQuery(table,slot){return sceneFalse(table,slot)||((slot===0x1e4||slot===0x240)&&kind(table)!==null);}
export function createNativeGoalTargetClassQueries(world){
 function invoke(actor,table,slot,...args){
  if(sceneFalse(table,slot))return 0;
  const type=kind(table);if(type&&(slot===0x1e4||slot===0x240)){
   if(slot===0x240)return type==='basket'?1:0;
   if(type==='salondoor')return nativeRuntimeMemoryFor(actor).bytes(actor,0x3c60,1)[0]; //Salon window +1e4 100016c0, Kitchen window 10001210: its open byte
   if(type!=='sink')return 0;
   const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native Sink query requires allocated receiver bytes.');return heap.bytes(actor,0x3c62,1)[0];
  }
  const callback=world.invokeUnknownNativeGoalTargetClassQuery;if(typeof callback!=='function')throw Error('Native target-class query requires invokeUnknownNativeGoalTargetClassQuery.');const result=callback.call(world,actor,table,slot,...args);if(result?.then)throw Error('Native target-class query requires synchronous dispatch.');return result;
 }
 return{invoke};
}
