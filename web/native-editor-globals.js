import {nativeEditorAreaTables} from './native-editor-area-construction.js';

// Verified Editor PE data: option-name pointer24154 ->243b0, advanced flag
//24ed4, active custom Editor24ed8 and cached Icons24f44. Relocations use shared heap addresses.
const heaps=new WeakMap();
export function createNativeEditorGlobals(heap,module){
 nativeEditorAreaTables(module);
 let modules=heaps.get(heap);if(!modules){modules=new WeakMap();heaps.set(heap,modules);}if(modules.has(module))return modules.get(module);
 const sections=new Map([[0x24154,heap.registerStaticStorage(new Uint8Array(4))],
  [0x243b0,heap.registerStaticStorage(Uint8Array.from('Playscene Editor Advanced\0',c=>c.charCodeAt(0)))],
  [0x24ed4,heap.registerStaticStorage(new Uint8Array(1))],[0x24ed8,heap.registerStaticStorage(new Uint8Array(4))],[0x24f44,heap.registerStaticStorage(new Uint8Array(4))]]);
 heap.writePointer(sections.get(0x24154),0,sections.get(0x243b0));
 function bytes(rva,size){
  if(!Number.isInteger(rva)||!Number.isInteger(size)||size<0)throw Error('Native Editor globals require an exact byte range.');
  for(const [base,raw]of sections){const offset=rva-base;if(offset>=0&&offset+size<=raw.length)return heap.bytes(raw,offset,size);}
  throw Error(`Native Editor globals require recovered data at RVA${rva.toString(16)}.`);
 }
 const readPointer=rva=>heap.readPointer(bytes(rva,4),0);
 const verify=m=>{if(m!==module)throw Error('Native Editor globals require their canonical module.');};
 const api={bytes,readPointer,hostServices:{getNativeEditorModuleStaticBytes(m,rva,size){verify(m);return bytes(rva,size);},readNativeEditorModulePointer(m,rva){verify(m);return readPointer(rva);}}};
 modules.set(module,api);return api;
}
