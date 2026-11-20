import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
export const NATIVE_NURSERY_MODULE_SHA256='20619f5e170eed6e904ce025948c3c3c7dc4dab5e6a7f4afceb98751e90f0bcd';
const modules=new WeakMap(),roots=new WeakSet(),downloads=new WeakSet(),banners=new WeakSet(),ledges=new WeakSet();
export const isNativeNurseryAreaTable=t=>roots.has(t);
export const isNativeNurseryDownloadTable=t=>downloads.has(t);
export const isNativeNurseryBannerTable=t=>banners.has(t);
export const isNativeNurseryLedgeTable=t=>ledges.has(t);
export function nativeNurseryTables(module){
 if(module?.container!=='Area/Nursery.env'||module.sha256!==NATIVE_NURSERY_MODULE_SHA256)throw Error('Native Nursery requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(0x5024),download:t(0x5018),banner:t(0x5008),head:t(0x4ff8),ledge:t(0x5168),secondary:t(0x5178),vb:Object.freeze({module,rva:0x515c,field0:-4,field4:0xc74})});modules.set(module,row);roots.add(row.root);downloads.add(row.download);banners.add(row.banner);ledges.add(row.ledge);}return modules.get(module);
}
// Separate constructor2980..2a39 has head EH; GetSprite's inline constructor does not.
export function createNativeNurseryConstruction(world){
 function construct(raw,module,virtualBase=1,inline=false){
  const t=nativeNurseryTables(module),h=nativeRuntimeMemoryFor(raw),area=createNativeAreaStorage(h,raw,'nursery');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldc78;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}catch(e){if(!inline&&Number.isInteger(e?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw e;}
  const vb=area.field4;area.field0=t.root;
  if(inline){area.fieldc18.field0=t.banner;area.fieldae8.field0=t.download;}else{area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;}
  area['field'+(vb.field4+4).toString(16)].field0=t.head;area.flag694=1;area.fieldc74=0;return area;
 }
 return{construct};
}
