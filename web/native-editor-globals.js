import {nativeEditorAreaTables} from './native-editor-area-construction.js';

// Verified Editor PE data: option-name pointer24154 ->243b0, advanced flag
//state-key pointer2416c ->2431c, advanced flag24ed4, active custom Editor24ed8 and cached Icons24f44. Relocations use shared heap addresses.
const heaps=new WeakMap();
export function createNativeEditorGlobals(heap,module){
 nativeEditorAreaTables(module);
 let modules=heaps.get(heap);if(!modules){modules=new WeakMap();heaps.set(heap,modules);}if(modules.has(module))return modules.get(module);
 const sections=new Map([[0x1d8c8,heap.registerStaticStorage(Uint8Array.of(15,0,0,0,42,0,0,0,62,0,0,0,85,0,0,0))],[0x24154,heap.registerStaticStorage(new Uint8Array(4))],[0x2416c,heap.registerStaticStorage(new Uint8Array(4))],[0x24164,heap.registerStaticStorage(new Uint8Array(4))],
  [0x2434c,heap.registerStaticStorage(Uint8Array.from('Playscene Editor Name\0',c=>c.charCodeAt(0)))],[0x24f50,heap.registerStaticStorage(new Uint8Array(1))],
  [0x2431c,heap.registerStaticStorage(Uint8Array.from('Playscene State\0',c=>c.charCodeAt(0)))],
  [0x243b0,heap.registerStaticStorage(Uint8Array.from('Playscene Editor Advanced\0',c=>c.charCodeAt(0)))],
  [0x24eb0,heap.registerStaticStorage(new Uint8Array(4))],[0x24ec0,heap.registerStaticStorage(new Uint8Array(4))],[0x24ee8,heap.registerStaticStorage(new Uint8Array(4))],
  [0x24ed4,heap.registerStaticStorage(new Uint8Array(1))],[0x24ed8,heap.registerStaticStorage(new Uint8Array(4))],[0x24f44,heap.registerStaticStorage(new Uint8Array(4))],
  // Sprite_Ledge's starting rectangle 24f30: the module's CRT initializer 10007a50 (table 10024024) stores 200,150,270,158.
  [0x24f30,heap.registerStaticStorage(Uint8Array.of(200,0,0,0,150,0,0,0,0x0e,1,0,0,158,0,0,0))]]);
 for(const [pointer,address,name]of[[0x24158,0x24394,'Playscene Editor State Size'],[0x2415c,0x24378,'Playscene Editor State Data'],[0x24160,0x24364,'Playscene Wiz Page']]){sections.set(pointer,heap.registerStaticStorage(new Uint8Array(4)));sections.set(address,heap.registerStaticStorage(Uint8Array.from(name+'\0',c=>c.charCodeAt(0))));heap.writePointer(sections.get(pointer),0,sections.get(address));}
 heap.writePointer(sections.get(0x24164),0,sections.get(0x2434c));heap.writePointer(sections.get(0x24154),0,sections.get(0x243b0));heap.writePointer(sections.get(0x2416c),0,sections.get(0x2431c));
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
