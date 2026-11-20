import {nativeRoomHostAllowed,nativeRoomHostKey} from './native-room-host-policy.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {createNativeRoomHostList,nativeRoomHostsParked,nativeRoomHostBannersWaiting} from './native-room-host-list.js';
// Apply room settings at the normal update boundary, using each room's original
// retirement routine for held gifts, smart references and arrival-banner state.
// With Most hosts at once above 1 (native-room-host-list.js) a room may also hold hosts
// its pointer let go: No hosts sends them all, and a waiting arrival banner is handed on here.
export function reconcileNativeRoomHost(world,area){
 if(nativeRoomHostBannersWaiting(world))createNativeRoomHostList(world).feedArrivalBanner();
 if(nativeRoomHostAllowed(world,area)!==false)return false;
 const key=nativeRoomHostKey(area),link=key==='backYard'?area.fieldcb8:['arabia','snowScene','circus','southSeas','wildWest'].includes(key)?area.fieldc6c:null;
 if(!link||(link.fieldc===null||link.fieldc===0)&&!nativeRoomHostsParked(world,area))return false;
 createNativeSceneAreaVirtuals(world).invoke(area,area.field0,0x13c);
 return true;
}
