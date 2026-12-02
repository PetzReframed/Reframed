import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';

// Circus.env2de0..2eec. The original factory allocates cc8; virtual head is cbc.
export const NATIVE_CIRCUS_MODULE_SHA256='3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768';
const modules=new WeakMap(),roots=new WeakSet();
export const isNativeCircusAreaTable=table=>roots.has(table);
export function nativeCircusAreaTables(module){
 if(module?.container!=='Area/Circus.env'||module.sha256!==NATIVE_CIRCUS_MODULE_SHA256)throw Error('Native Circus requires verified original module.');
 if(!modules.has(module)){
  const table=rva=>Object.freeze({module,rva});
  const row=Object.freeze({root:table(0x736c),download:table(0x7360),banner:table(0x7350),head:table(0x7340),secondary:table(0x74e0),hostLink:table(0x74b0),vb:Object.freeze({module,rva:0x74c0,field0:-4,field4:0xcb8})});
  modules.set(module,row);roots.add(row.root);registerNativeModuleReleasingReferenceTable(row.hostLink);registerNativeSceneAreaTables('circus',row,{extendsWorldTop:true});
 }
 return modules.get(module);
}
export function createNativeCircusAreaConstruction(world){
 function construct(raw,module,virtualBase=1){
  const t=nativeCircusAreaTables(module),heap=nativeRuntimeMemoryFor(raw);
  if(!heap)throw Error('Native Circus construction requires shared allocation.');
  const area=createNativeAreaStorage(heap,raw,'circus');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldcbc;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(error){if(Number.isInteger(error?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  const link=area.fieldc6c;link.field8=link;link.field4=link;link.fieldc=null;link.field0=t.hostLink;
  const vb=area.field4;
  for(let offset=0xc88;offset<=0xcb8;offset+=4)area['field'+offset.toString(16)]=null;
  area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(vb.field4+4).toString(16)].field0=t.head;if(!world.restoredRoomSet?.['Gypsy Circus']){area.flag694=1;}
  return area;
 }
 return{construct};
}
