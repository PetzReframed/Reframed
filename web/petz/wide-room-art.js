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

// The restored rooms and the Nursery, which both room sets share, open the wider view. The other stock rooms keep
// their wide artwork and the code that draws it, and show the classic room.
export function wideRoomOffered(key){
 const base=wideRoomArtBase(key);
 return Boolean(base?.startsWith('p4-'))||base==='nursery';
}
