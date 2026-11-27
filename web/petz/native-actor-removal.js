import {clearNativePersistentRetirement} from './native-persistent-retirement.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSpriteSpray} from './native-sprite-spray.js';
import {createNativeYellowCatDancer} from './native-yellow-cat-dancer.js';
// Pet+6c4d3cd0..4d3d54 delegates to Alpo4a85e0..4a8620 (which every Family
// Room toy table also holds at +6c) unless the
// screensaver redirects this pet to Crib. Actual destruction is deferred to
// scene processing; a successful redirect does not set the unavailable byte.
export function createNativeActorRemoval(world){
 const pet=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native actor removal requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native actor removal requires synchronous ${n}.`);return r;};
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const byte=(actor,offset)=>{const heap=nativeRuntimeMemoryFor(actor);return heap?heap.bytes(actor,offset,1)[0]:Number(actor.execution['flag'+offset.toString(16)])&255;};
 function child(a,t,s,...args){if(world.invokeNativeActorRemovalVirtual!==undefined)return call('invokeNativeActorRemovalVirtual',a,t,s,...args);if(pet(t)){if(s===0x470)return byte(a,0x3b68);if(s===0x918)return createNativePetAreaExit(world).exit(a);if(s===0x3a0)return createNativeScriptSpriteAttachment(world).invoke(a,t,s,...args);}return call('invokeUnknownNativeActorRemovalVirtual',a,t,s,...args);}
 function move(actor){const target=world.findNativeArea4ced30===undefined?createNativeAreaLookup(world).find(world.global66a810,'Crib'):call('findNativeArea4ced30',world.global66a810,'Crib',-1);return world.moveNativeActorToArea===undefined?createNativeSceneMembership(world).moveToArea(world.global66a810,actor,target,-1):call('moveNativeActorToArea',world.global66a810,actor,target);}
 function removeAlpo(actor,value){const flag=Number(value)&255;if(!flag)clearNativePersistentRetirement(actor);if(flag&&byte(actor,0x3b68))move(actor);actor.execution.flag1c8=flag;if(flag)world.nativePetNameTags?.removed?.(actor);return flag;}
 function removePet(actor,value){const flag=Number(value)&255,s=actor.execution;if(flag){if(Number(child(actor,s.field0,0x470))&255){child(actor,s.field0,0x918);child(actor,s.field0,0x3a0,-1,666);}const first=shell();if(first!==null&&first!==0&&(Number(shell().flag2b)&255)&&!(s.field39a8&0x200)){move(actor);return flag;}}return removeAlpo(actor,value);}
 function invoke(actor,table,slot,...args){if(slot===0x6c){if(pet(table))return removePet(actor,...args);if(nativeFamilyRoomToyKind(table)==='spra')return createNativeSpriteSpray(world).setDeleted(actor,...args); /*499cc0*/if(nativeFamilyRoomToyKind(table)==='danc')return createNativeYellowCatDancer(world).setDeleted(actor,...args); /*Sprite_Danc shares 499cc0*/if(isNativePictureFrameTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||nativeFamilyRoomToyKind(table))return removeAlpo(actor,...args);}return call('invokeUnknownNativeActorRemovalVirtual',actor,table,slot,...args);}
 return{invoke,removePet,removeAlpo};
}
