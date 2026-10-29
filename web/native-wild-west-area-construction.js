import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';

// Wild West.env4990..4b27. The original factory allocates cb0; virtual head is ca4.
export const NATIVE_WILD_WEST_MODULE_SHA256='8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c';
const modules=new WeakMap(),roots=new WeakSet();
export const isNativeWildWestAreaTable=table=>roots.has(table);
export function nativeWildWestAreaTables(module){
 if(module?.container!=='Area/Wild West.env'||module.sha256!==NATIVE_WILD_WEST_MODULE_SHA256)throw Error('Native Wild West requires verified original module.');
 if(!modules.has(module)){
  const table=rva=>Object.freeze({module,rva});
  const row=Object.freeze({root:table(0xb494),download:table(0xb488),banner:table(0xb478),head:table(0xb468),secondary:table(0xb618),ledge:table(0xb5f4),hostLink:table(0xb5d8),vb:Object.freeze({module,rva:0xb5e8,field0:-4,field4:0xca0})});
  modules.set(module,row);roots.add(row.root);registerNativeModuleReleasingReferenceTable(row.hostLink);registerNativeSceneAreaTables('wildWest',row,{extendsWorldTop:false});
 }
 return modules.get(module);
}
export function createNativeWildWestAreaConstruction(world){
 function construct(raw,module,virtualBase=1){
  const t=nativeWildWestAreaTables(module),heap=nativeRuntimeMemoryFor(raw);
  if(!heap)throw Error('Native Wild West construction requires shared allocation.');
  const area=createNativeAreaStorage(heap,raw,'wildWest');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldca4;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(error){if(Number.isInteger(error?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  const link=area.fieldc6c;link.field8=link;link.field4=link;link.fieldc=null;link.field0=t.hostLink;
  for(const offset of [0xc88,0xc8c,0xc90,0xc98,0xc9c])area['field'+offset.toString(16)]=null;
  area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(area.field4.field4+4).toString(16)].field0=t.head;area.flag694=1;area.flag9d8=1;area.fieldae0=5;area.field21c=null;area.fieldc94=null;area.fieldca0=null;
  return area;
 }
 return{construct};
}
