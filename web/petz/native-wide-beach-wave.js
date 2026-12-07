import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {CLASSIC_ROOM_WIDTH,WIDE_ROOM_WIDTH} from './wide-room-geometry.js';

export const isWideBeachWave=(world,actor)=>Boolean(world.restoredRoomSet?.Beach&&world.wideRoomActive?.()&&
 nativeKitchenPropKind((actor.execution??actor).field0)==='bhwave');

// Widen the restored wave about its native moving center. Keep its vertical motion
// and frame timing. Old damage uses its own center, including after a new surge starts.
export function wideBeachWaveBounds(world,actor,rect){
 if(!isWideBeachWave(world,actor)||rect.field8<=rect.field0||rect.fieldc<=rect.field4)return rect;
 const width=Math.round((rect.field8-rect.field0)*WIDE_ROOM_WIDTH/CLASSIC_ROOM_WIDTH);
 const left=Math.floor((rect.field0+rect.field8-width)/2);
 return{field0:left,field4:rect.field4,field8:left+width,fieldc:rect.fieldc};
}
