import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
// Port addition: the rooms a pet with young may be in. The original keeps a parent and its babies in the Nursery
// (4d1334..4d1374 ask for the Nursery whenever a pet with a child slot is out anywhere else). The port lets the family
// into the indoor home rooms as well. Every other room, the Playpen and the Desktop keep the original rule.
// The names are the installed Area names (Area +0x32a), the same in both room sets.
const ROOMS=new Set(['nursery','family room','kitchen','salon','clothes closet','toy closet']);
export const isNativeYoungPetRoomName=name=>ROOMS.has(String(name).toLowerCase());
function areaName(area){
 if(area===null||area===undefined||area===0)return null;
 const heap=nativeRuntimeMemoryFor(area),name=heap?heap.bytes(area,0x32a,256):area.field32a;
 if(typeof name==='string')return name.split('\0',1)[0];
 if(!(name instanceof Uint8Array))return null;
 const end=name.indexOf(0);return end<0?null:String.fromCharCode(...name.subarray(0,end));
}
// An Area whose name cannot be read is no such room, so the original rule applies to it. General Options > Gameplay >
// Parents And Babies In Every Room (world.nativeGameplay.familiesInAllRooms) makes every room one.
export function nativeAreaAllowsYoungPets(area,world){if(world?.nativeGameplay?.familiesInAllRooms===true)return true;const name=areaName(area);return name!==null&&isNativeYoungPetRoomName(name);}
export function nativeAreaIsNursery(area){return areaName(area)?.toLowerCase()==='nursery';}
// A pet that keeps a litter (PetzInfo +5bc10, its first child slot) or still depends on a parent (+5bbb2).
export function isNativeFamilyPet(actor){
 const info=actor?.execution?.field4b64;if(info===null||info===undefined||info===0)return false;
 const child=info.field5bc10;return (child!==null&&child!==undefined&&child!==0)||(Number(info.flag5bbb2)&255)!==0;
}
