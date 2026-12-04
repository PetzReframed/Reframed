import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';
// Original South Seas.env Area_SouthSeas constructor 10001550..10001641. GetSprite 10002710
// allocates 0xcac bytes and calls it with virtualBase 1.
export const NATIVE_SOUTH_SEAS_MODULE_SHA256='975c169e1bfa9bcb55297514dc0cfb97ee75dbd0c6b15573f19d950b4daea6d1';
const modules=new WeakMap(),roots=new WeakSet();
export const isNativeSouthSeasAreaTable=t=>roots.has(t);
// Tables: root 4994, +ae8 4988, +c18 4978, virtual base 4968, vbtable 4afc (-4, 0xc9c), the
// secondary XDownload 4b1c, the host XTSmartPtr<PetSprite> 4aec (+c6c, pointer +c78) and the
// themed toy XTSmartPtr<ToySprite> 4ad8 (+c90, pointer +c9c); both release like the EXE links
// (unlink, the +c RET, clear: 10002b00/10002af0 and 10002d00/10002cf0). The ship (the module's
// Sprite_Ship, 0x3c74 bytes): 4640/460c/45fc/45ec (vbtables 492c/4924) with the module's
// Petz5Filmstrip subclass 495c/4938.
export function nativeSouthSeasTables(module){
 if(module?.container!=='Area/South Seas.env'||module.sha256!==NATIVE_SOUTH_SEAS_MODULE_SHA256)throw Error('Native South Seas requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),vb=(rva,field0,field4)=>Object.freeze({module,rva,field0,field4}),row=Object.freeze({root:t(0x4994),download:t(0x4988),banner:t(0x4978),head:t(0x4968),secondary:t(0x4b1c),
  hostLink:t(0x4aec),toyLink:t(0x4ad8),
  ship:t(0x4640),shipHost:t(0x460c),shipMember:t(0x45fc),shipHead:t(0x45ec),shipVb:vb(0x492c,-0x130,0x3b38),shipHostVb:vb(0x4924,-4,0x834),
  film:t(0x495c),filmTexture:t(0x4938),vb:vb(0x4afc,-4,0xc9c)});
  modules.set(module,row);roots.add(row.root);registerNativeSceneAreaTables('southSeas',row,{extendsWorldTop:true});registerNativeModuleReleasingReferenceTable(row.hostLink);registerNativeModuleReleasingReferenceTable(row.toyLink);}
 return modules.get(module);
}
export function createNativeSouthSeasConstruction(world){
 function construct(raw,module,virtualBase=1){
  const t=nativeSouthSeasTables(module),h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native South Seas construction requires shared allocation.');
  const area=createNativeAreaStorage(h,raw,'southSeas');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldca0;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(e){if(Number.isInteger(e?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw e;}
  for(const [link,table] of[[area.fieldc6c,t.hostLink],[area.fieldc90,t.toyLink]]){link.field8=link;link.field4=link;link.fieldc=null;link.field0=table;}
  const vb=area.field4;area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(vb.field4+4).toString(16)].field0=t.head;
  // The RunUpdate countdown +c88 and the ship +c8c are cleared; day/night (+694), the night
  // backdrop (+6a9) and weather +9bd set, +9bc cleared. No CRT draw. The made-this-visit flag
  // +c84 is left to RealInitArea.
  area.fieldc88=0;area.fieldc8c=null;
  if(!world.restoredRoomSet?.['South Seas Island']){area.flag694=1;area.flag6a9=1;}
  area.flag9bc=0;area.flag9bd=1;
  return area;
 }
 return{construct};
}
