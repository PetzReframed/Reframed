import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind,nativeKitchenPropHostTable} from './native-kitchen-prop-tables.js';
import {isNativeKitchenCabinetTable,NATIVE_KITCHEN_CABINET_TABLES} from './native-kitchen-cabinet.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyModuleSpeed} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
//Alpo+3244b5390..4b5483: captured mouse origin, fresh destination shell,
//wrapped squared distance and native rounding; target speed truncates instead.
//MouseSprite 5b7124 inherits +27c 420b50 (FLD [ecx+3bd0]) like the other Alpo tables.
//Flowers butterfly, Surprise bubble and Red Toy Car answer their module's own +27c constant instead.
//The Enchanted and Haunted Box roots import GetSpeed 420b50 (ordinal 4905).
export function createNativePetTargetMotion(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native target motion requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native target motion requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,pet=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),speedKnown=t=>nativeFamilyRoomToyKind(t)||isNativeEnchantedBoxTable(t)||isNativePictureFrameTable(t)||nativeFamilyRoomBackgroundKind(t)||isNativeLairTable(t)||isNativeKitchenCabinetTable(t)||nativeKitchenPropKind(t)||isNativeCaseTable(t)||pet(t)||nativeStarterToyKind(t)||nativeAdoptionBallKind(t)||t===NATIVE_MOUSE_SPRITE_TABLES.root||([0x5b5510,0x5b7648,0x5bbe20,0x5b64c8].includes(t?.address)||isNativeUtilitySpriteSubclass(t));
 function child(a,t,s,...args){if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',a,t,s,...args);if(pet(t)&&s===0x330)return createNativePetCaseZSort(world).invoke(a,t,s,...args);if(s===0x27c&&speedKnown(t)){const own=nativeFamilyRoomToyModuleSpeed(t);if(own!==undefined)return own;const b=nativeRuntimeMemoryFor(a).bytes(a,0x3bd0,8);return new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true);}return call('invokeUnknownNativePetTargetMotionVirtual',a,t,s,...args);}
 const field=(s,offset)=>{const h=nativeRuntimeMemoryFor(s);if(h){const b=h.bytes(s,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return s[`field${offset.toString(16)}`];};
 function measure(actor,target){if(nil(target))return 0;if(Number(child(actor,actor.execution.field0,0x330,target))&255){const first=call('getShlGlobals'),x=field(first,0x2f8),y=field(first,0x2fc),second=call('getShlGlobals'),dx=(x-field(second,0x300))|0,dy=(y-field(second,0x304))|0,squared=(Math.imul(dx,dx)+Math.imul(dy,dy))|0,value=Math.sqrt(squared);return Number.isNaN(value)?0:(Math.trunc(value)+(value%1>=0.5?1:0))|0;}return Math.trunc(child(target,target.execution.field0,0x27c))|0;}
 function invoke(actor,table,slot,...args){if(pet(table)&&slot===0x324)return measure(actor,...args);return child(actor,table,slot,...args);}
 return{measure,invoke};
}
