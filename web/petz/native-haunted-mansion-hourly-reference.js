import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// Original-game correction: Mansion +c78 is a raw hourly-toy pointer, unlike
// the linked toy references in other Areas. Keep its lifetime outside native
// layouts and clear it before either allocation dies. No actor ownership or
// save bytes are added; moved gifts still follow the original minute-1 rule.
const gifts=new WeakMap(),rooms=new WeakMap(),consumed=new WeakSet();
const key=value=>nativeRuntimeMemoryFor(value)?.owner(value)??value;
export function setNativeHauntedHourlyToy(area,toy){
 const room=key(area),previous=rooms.get(room);
 if(previous){gifts.delete(previous);rooms.delete(room);}
 consumed.delete(room);
 area.fieldc78=toy;
 if(toy!==null&&toy!==0){const gift=key(toy);rooms.set(room,gift);gifts.set(gift,area);}
}
export function forgetNativeHauntedHourlyToy(toy){
 const area=gifts.get(key(toy));
 if(area){setNativeHauntedHourlyToy(area,null);consumed.add(key(area));}
}
// The original dangling pointer stayed nonzero until a minute-1 update. Keep
// that occupied-slot behavior without retaining an invalid native pointer.
export const nativeHauntedHourlySlotConsumed=area=>consumed.has(key(area));
