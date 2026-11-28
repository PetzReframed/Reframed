import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {wideRoomActorRoot,isWideRoomFixture} from './native-wide-room-fixture.js';

export function wideRoomActorAnchor(actor){
 const root=wideRoomActorRoot(actor)??actor,s=root?.execution;
 if(s)return {x:(s.field140+s.field148)/2,y:s.field14c};
 const memory=nativeRuntimeMemoryFor(root);
 if(!memory)return null;
 const bytes=memory.bytes(root,0x140,16),d=new DataView(bytes.buffer,bytes.byteOffset,16);
 return {x:(d.getInt32(0,true)+d.getInt32(8,true))/2,y:d.getInt32(12,true)};
}
export function wideRoomActorProjection(world,actor){
 const scale=world.wideRoomForegroundScale?.()??1;
 if(!(scale>0&&scale<1)||isWideRoomFixture(actor))return null;
 const anchor=wideRoomActorAnchor(actor);
 return anchor?{...anchor,scale}:null;
}
export function wideRoomProjectPoint(p,x,y){
 return p?{x:p.x+(x-p.x)*p.scale,y:p.y+(y-p.y)*p.scale}:{x,y};
}
export function wideRoomUnprojectPoint(p,x,y){
 return p?{x:p.x+(x-p.x)/p.scale,y:p.y+(y-p.y)/p.scale}:{x,y};
}
