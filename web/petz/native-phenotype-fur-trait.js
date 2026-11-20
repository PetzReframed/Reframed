import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLnzFurAllocationView,nativeLnzFurAllocationOwner} from './native-lnz-fur-storage.js';
// GetFurColorTraitArea486d30..486d69 (57 bytes). The following static
// initializers at486d70/486d90/486db0 are separate functions.
export function nativePhenotypeFurTraitArea(source,index){
 const captured=source.field3214;
 if(captured!==null&&captured!==0){const fur=nativeLnzFurAllocationView(captured,'fur');let pointer=fur.field94.field0;const owner=nativeRuntimeMemoryFor(nativeLnzFurAllocationOwner(captured));if(typeof pointer==='number'&&pointer!==0&&owner)pointer=owner.resolvePointer(pointer);const h=nativeRuntimeMemoryFor(pointer);let value;if(h){const b=h.bytes(pointer,Math.imul(index,4),4);value=new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}else{const values=nativeLnzFurAllocationView(pointer,'ints');if(!Number.isInteger(index)||index<0||index>=values.length)throw Error('Native phenotype fur trait requires an allocated DWORD.');value=values[index];}return(value-14)|0;}
 const h=nativeRuntimeMemoryFor(source);let value;if(h){const b=h.bytes(source,(0xf7d4+Math.imul(index,4))|0,4);value=new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}else{const values=source.fieldf7d4;if(!Number.isInteger(index)||index<0||index>=values.length)throw Error('Native phenotype fur trait requires an allocated DWORD.');value=values[index];}return value>=0?0:-1;
}
