import {nativeRoomHostKey} from './native-room-host-policy.js';
import {NATIVE_ROOM_HOSTS} from './native-room-hosts.js';
const labels=new Map(NATIVE_ROOM_HOSTS.map(row=>[row.key,row.label]));
export function browserCheatCurrentRoom(world){
 const area=world.global66a810?.field4?.fieldc,key=nativeRoomHostKey(area);
 return key&&labels.has(key)?{area,key,label:labels.get(key)}:null;
}
