import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeLnzStorage} from './native-lnz-storage.js';
const views=new WeakMap();
// Pointer publication can precede a typed LnZ view. Reconstruct that layout
// only at a known LnZ consumer; vector/row pointers retain their own layouts.
export function nativeLnzPointerView(pointer){
 if(!(pointer instanceof Uint8Array))return pointer;
 let view=views.get(pointer);
 if(!view){const heap=nativeRuntimeMemoryFor(pointer),owner=heap.owner(pointer),offset=heap.bytes(pointer).byteOffset-heap.bytes(owner).byteOffset;view=createNativeLnzStorage(heap,owner,offset);views.set(pointer,view);}
 return view;
}
