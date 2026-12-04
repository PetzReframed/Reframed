import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';

// Original Family Room.env10003400..100034dc. This constructs ownership only;
// RealInitArea, OnceOnly and RealGoTo remain distinct native operations.
export const NATIVE_FAMILY_ROOM_MODULE_SHA256='aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb';
const modules=new WeakMap(),roots=new WeakSet(),downloads=new WeakSet(),banners=new WeakSet();
export const isNativeFamilyRoomAreaTable=table=>roots.has(table);
export const isNativeFamilyRoomDownloadTable=table=>downloads.has(table);
export const isNativeFamilyRoomBannerTable=table=>banners.has(table);
export function nativeFamilyRoomTables(module){
  if(module?.container!=='Area/Family Room.env'||module.sha256!==NATIVE_FAMILY_ROOM_MODULE_SHA256)
    throw new Error('Native Family Room construction requires verified original module.');
  if(!modules.has(module)){
    const opaque=rva=>Object.freeze({module,rva});
    const tables=Object.freeze({root:opaque(0x73e0),download:opaque(0x73d4),banner:opaque(0x73c4),head:opaque(0x73b4),
      vb:Object.freeze({module,rva:0x7518,field0:-4,field4:0xc7c})});
    modules.set(module,tables);roots.add(tables.root);downloads.add(tables.download);banners.add(tables.banner);
  }
  return modules.get(module);
}
export function createNativeFamilyRoomConstruction(world){
  function construct(raw,module,virtualBase=1){
    const tables=nativeFamilyRoomTables(module),heap=nativeRuntimeMemoryFor(raw);
    if(!heap)throw new Error('Native Family Room construction requires shared allocation.');
    const area=createNativeAreaStorage(heap,raw,'familyRoom');let head;
    if(virtualBase!==0){
      area.field4=tables.vb;head=area.fieldc80;
      head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;
      head.field0=NATIVE_AREA_TABLES.linkHead;
    }
    try{createNativeDownloadAreaConstruction(world).construct(area,0);}
    catch(error){
      if(Number.isInteger(error?.nativeCode)&&head){
        head.field0=NATIVE_AREA_TABLES.linkHead;
        while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);
        head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);
      }
      throw error;
    }
    const vb=area.field4;
    area.field0=tables.root;area.fieldae8.field0=tables.download;area.fieldc18.field0=tables.banner;
    area[`field${(vb.field4+4).toString(16)}`].field0=tables.head;
    area.fieldc74=null;area.fieldc78=null;area.fieldc7c=null;
    if(world.restoredFamilyRoom!==true){
      area.flag694=1;area.flag6a9=1;area.flag9bf=1;
    }
    // Indoor makers supply the weather state for the window sprites.
    area.flag9bc=1;area.flag9bd=1;area.flag9be=1;
    return area;
  }
  return {construct};
}
