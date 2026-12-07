import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';
import {registerNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
// Original Back Yard.env Area_BackYard constructor 10001960..10001a46. GetSprite
// 10003bb0 allocates 0xd00 bytes and calls it with virtualBase 1.
export const NATIVE_BACK_YARD_MODULE_SHA256='0b1f5bb6861adaca9ed4e721a206ffd60b17682861d34bfc69c842b4bafbe459';
const modules=new WeakMap(),roots=new WeakSet();
export const isNativeBackYardAreaTable=t=>roots.has(t);
// Tables: root 6a20, +ae8 6a14, +c18 6a04, virtual base 69f4, vbtable 6b60
// (-4, 0xcf0), Ledge 716c, the secondary XDownload 748c, the host XTSmartPtr
// 6670 (+cb8, pointer +cc4), the Sprite_Lair subclass 6e88/6e78/6e68, the
// Sprite_Util subclass 6b8c/6b7c/6b6c (DistantDog), the Sprite_Prop subclass
// 719c/718c/717c (blinds), Sprite_BackyardProp 66d8/66a4/6694/6684 with its
// vbtables 69b8/69b0 and Petz5Filmstrip subclass 69e8/69c4, and the goal 665c.
export function nativeBackYardTables(module){
 if(module?.container!=='Area/Back Yard.env'||module.sha256!==NATIVE_BACK_YARD_MODULE_SHA256)throw Error('Native Back Yard requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(0x6a20),download:t(0x6a14),banner:t(0x6a04),head:t(0x69f4),ledge:t(0x716c),secondary:t(0x748c),
  hostLink:t(0x6670),lair:t(0x6e88),lairMember:t(0x6e78),lairHead:t(0x6e68),util:t(0x6b8c),utilMember:t(0x6b7c),utilHead:t(0x6b6c),
  prop:t(0x719c),propMember:t(0x718c),propHead:t(0x717c),leaf:t(0x66d8),leafHost:t(0x66a4),leafMember:t(0x6694),leafHead:t(0x6684),
  leafVb:Object.freeze({module,rva:0x69b8,field0:-0x130,field4:0x3b30}),leafHostVb:Object.freeze({module,rva:0x69b0,field0:-4,field4:0x82c}),
  film:t(0x69e8),filmTexture:t(0x69c4),goal:t(0x665c),vb:Object.freeze({module,rva:0x6b60,field0:-4,field4:0xcf0})});
  modules.set(module,row);roots.add(row.root);registerNativeSceneAreaTables('backYard',row,{extendsWorldTop:true});registerNativeModuleReleasingReferenceTable(row.hostLink);registerNativeUtilitySpriteSubclass(row.util);}
 return modules.get(module);
}
export function createNativeBackYardConstruction(world){
 function construct(raw,module,virtualBase=1){
  const t=nativeBackYardTables(module),h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native Back Yard construction requires shared allocation.');
  const area=createNativeAreaStorage(h,raw,'backYard');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldcf4;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(e){if(Number.isInteger(e?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw e;}
  // XTSmartPtr host link at +cb8 (pointer +cc4), then the derived tables.
  const link=area.fieldcb8;link.field8=link;link.field4=link;link.fieldc=null;link.field0=t.hostLink;
  const vb=area.field4;area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(vb.field4+4).toString(16)].field0=t.head;
  if(!world.restoredRoomSet?.['Back Yard']){area.flag694=1;area.flag6a9=1;}
  area.flag9bc=1;area.flag9bd=1;
  area.fieldc6c=null;area.fieldc70=null;area.fieldc74=null;area.fieldc78=null;
  return area;
 }
 return{construct};
}
