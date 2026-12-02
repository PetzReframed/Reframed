import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';
// Original Arabia.env Area_Arabia constructor 10001110..1000120c. GetSprite
// 10002240 allocates 0xcb4 bytes and calls it with virtualBase 1.
export const NATIVE_ARABIA_MODULE_SHA256='2fb85d035cd03e9f726e352b93f74701a840df33407f3d59a82095ea8aa31809';
const modules=new WeakMap(),roots=new WeakSet();
export const isNativeArabiaAreaTable=t=>roots.has(t);
export function nativeArabiaTables(module){
 if(module?.container!=='Area/Arabia.env'||module.sha256!==NATIVE_ARABIA_MODULE_SHA256)throw Error('Native Arabia requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(0x45b8),download:t(0x45ac),banner:t(0x459c),head:t(0x458c),ledge:t(0x4a30),secondary:t(0x4a54),
  hostLink:t(0x4710),toyLink:t(0x46fc),vb:Object.freeze({module,rva:0x4720,field0:-4,field4:0xca4})});
  modules.set(module,row);roots.add(row.root);registerNativeSceneAreaTables('arabia',row,{extendsWorldTop:true});registerNativeModuleReleasingReferenceTable(row.hostLink);registerNativeModuleReleasingReferenceTable(row.toyLink);}
 return modules.get(module);
}
export function createNativeArabiaConstruction(world){
 function construct(raw,module,virtualBase=1){
  const t=nativeArabiaTables(module),h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native Arabia construction requires shared allocation.');
  const area=createNativeAreaStorage(h,raw,'arabia');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldca8;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(e){if(Number.isInteger(e?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw e;}
  // XTSmartPtr links: the host at +c6c (pointer +c78) and the themed toy at +c98 (pointer +ca4).
  for(const [link,table] of [[area.fieldc6c,t.hostLink],[area.fieldc98,t.toyLink]]){link.field8=link;link.field4=link;link.fieldc=null;link.field0=table;}
  const vb=area.field4;area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(vb.field4+4).toString(16)].field0=t.head;
  if(!world.restoredRoomSet?.['Arabia']){area.flag9d8=1;area.fieldae0=4;area.flag694=1;}for(let o=0xc88;o<=0xc94;o+=4)area['field'+o.toString(16)]=null;
  return area;
 }
 return{construct};
}
