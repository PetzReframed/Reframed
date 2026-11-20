import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
// Original4b0390 replaces three owning pointers, but4ad5d0/4afee0 never
// destroy them. Correct that lifetime gap on reload and final Area retirement.
// Clear only after successful destruction so failures retain the reached owner.
export function retireNativeAreaBackdrops(world,area){
 const heap=nativeRuntimeMemoryFor(area);if(!heap)throw Error('Area backdrop retirement requires shared Area storage.');
 const bitmap=createNativeTextureBitmap(world);
 for(const offset of[0x698,0x69c,0x6a0]){const owner=heap.readPointer(area,offset);if(owner!==null&&owner!==0){bitmap.destroy(owner,1);heap.writePointer(area,offset,null);}}
}
