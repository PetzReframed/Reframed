import {NATIVE_ROOM_HOSTS,nativeRoomHostKey as roomKeyFromName} from './native-room-hosts.js';
import {nativeSceneOfAreaTable} from './native-scene-area-tables.js';
import {restoredExclusiveRooms} from './native-restored-area-tables.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
const roomsByKey=new Map(NATIVE_ROOM_HOSTS.map(row=>[row.key,row]));
export function nativeRoomHostKey(room){
 if(typeof room==='string')return roomKeyFromName(room);
 if(!room||typeof room!=='object')return null;
 const table=room.field0,key=nativeSceneOfAreaTable(table);
 if(key!==null)return roomsByKey.has(key)?key:null;
 return isNativeFamilyRoomAreaTable(table)?'familyRoom':isNativeNurseryAreaTable(table)?'nursery':isNativeAdoptionAreaTable(table)?'adoptionCenter':null;
}
// Null preserves legacy behavior for callers which do not install the settings service.
export function nativeRoomHostAllowed(world,area){
 // The two closet modules and five travel transitions have no visitor or host setting.
 if(restoredExclusiveRooms.includes(typeof area==='string'?area:nativeSceneOfAreaTable(area?.field0)))return false;
 const key=nativeRoomHostKey(area);if(!key||!world.nativeHostOptions?.get)return null;
 const room=roomsByKey.get(key),mode=world.nativeHostOptions.get(key);
 return mode==='all'?room.original.length+room.modded.length>0:mode==='original'?room.original.length>0:mode==='modded'?room.modded.length>0:false;
}
