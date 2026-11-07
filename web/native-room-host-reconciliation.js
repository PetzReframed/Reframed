import {nativeRoomHostAllowed,nativeRoomHostKey} from './native-room-host-policy.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
// Apply room settings at the normal update boundary, using each room's original
// retirement routine for held gifts, smart references and arrival-banner state.
export function reconcileNativeRoomHost(world,area){
 if(nativeRoomHostAllowed(world,area)!==false)return false;
 const key=nativeRoomHostKey(area),link=key==='backYard'?area.fieldcb8:['arabia','snowScene','circus','southSeas','wildWest'].includes(key)?area.fieldc6c:null;
 if(!link||link.fieldc===null||link.fieldc===0)return false;
 createNativeSceneAreaVirtuals(world).invoke(area,area.field0,0x13c);
 return true;
}
