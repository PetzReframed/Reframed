import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';
// Original Kitchen.env Area_Kitchen constructor 10002310..10002428.
// GetSprite 10003260 calls it with virtualBase 1; RealInitArea is separate.
export const NATIVE_KITCHEN_MODULE_SHA256='809e31bd1088d43b273eb05dd6be84c4f171544735530b17c5867d728ba0b6e2';
const modules=new WeakMap(),roots=new WeakSet(),downloads=new WeakSet(),banners=new WeakSet(),ledges=new WeakSet();
export const isNativeKitchenAreaTable=t=>roots.has(t);
export const isNativeKitchenDownloadTable=t=>downloads.has(t);
export const isNativeKitchenBannerTable=t=>banners.has(t);
export const isNativeKitchenLedgeTable=t=>ledges.has(t);
export function nativeKitchenTables(module){
 if(module?.container!=='Area/Kitchen.env'||module.sha256!==NATIVE_KITCHEN_MODULE_SHA256)throw Error('Native Kitchen requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(0x5d48),download:t(0x5d3c),banner:t(0x5d2c),head:t(0x5d1c),ledge:t(0x6190),secondary:t(0x64a4),
  lair:t(0x5eac),lairMember:t(0x5e9c),lairHead:t(0x5e8c),vb:Object.freeze({module,rva:0x5e80,field0:-4,field4:0xcb0})});
  modules.set(module,row);roots.add(row.root);downloads.add(row.download);banners.add(row.banner);ledges.add(row.ledge);registerNativeSceneAreaTables('kitchen',row);}
 return modules.get(module);
}
export function createNativeKitchenConstruction(world){
 function construct(raw,module,virtualBase=1){
  const t=nativeKitchenTables(module),h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native Kitchen construction requires shared allocation.');
  const area=createNativeAreaStorage(h,raw,'kitchen');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldcb4;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(e){if(Number.isInteger(e?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw e;}
  // Inline DxSHandle at +ca0 (the refrigerator hum), then the derived tables.
  area.fieldca0=0;area.fieldca4=0;area.flagca8=0;area.fieldcac=0;area.fieldcb0=0;
  const vb=area.field4;area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(vb.field4+4).toString(16)].field0=t.head;
  area.flag694=world.restoredRoomSet?.Kitchen?0:1;for(let o=0xc6c;o<=0xc90;o+=4)area['field'+o.toString(16)]=null;area.flagc94=0;area.fieldc98=0;area.fieldc9c=0;
  return area;
 }
 return{construct};
}
