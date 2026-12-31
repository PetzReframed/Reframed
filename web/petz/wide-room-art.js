import {restoredRoomInventory} from './native-restored-room-inventory.js';

const stock=/^(?:(adoptioncenter|asiantemple|backyard|beach|familyroom|salon|southseas)[nr]?|(arabia|circus|kitchen|nursery|snowscene|wildwest)n?|(hauntedmansion|fantasycastle))$/;
const restored=new Map();
for(const {day} of Object.values(restoredRoomInventory)){
 const stem=day.toLowerCase(),base='p4-'+stem;
 restored.set(base,base);
 for(const suffix of ['n','r'])if(stock.test(stem+suffix))restored.set(base+suffix,base);
}

export function wideRoomArtBase(key){
 if(restored.has(key))return restored.get(key);
 const match=stock.exec(key);
 return match?match[1]??match[2]??match[3]:null;
}

// Both room sets offer their authored backdrops. Custom rooms keep their own dimensions.
export function wideRoomOffered(key){
 return wideRoomArtBase(key)!==null;
}
