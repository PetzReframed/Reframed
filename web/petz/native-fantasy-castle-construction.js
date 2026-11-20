import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';
// Original Fantasy Castle.env Area_FantasyCastle constructor 100021a0..100022b7. GetSprite
// 10002f00 allocates 0xca8 bytes and calls it with virtualBase 1.
export const NATIVE_FANTASY_CASTLE_MODULE_SHA256='b207f8ccfa6d69a8b964524dc589e79e1112cf236ca7372c980015cebb1a71d6';
const modules=new WeakMap(),roots=new WeakSet();
export const isNativeFantasyCastleAreaTable=t=>roots.has(t);
// Tables: root 5328, +ae8 531c, +c18 530c, virtual base 52fc, vbtable 5488 (-4, 0xc98), the
// secondary XDownload 5494, the host XTSmartPtr<AlpoSprite> 5478 (+c70, pointer +c7c), the toy
// XTSmartPtr<ToySprite> 5464 (+c8c, pointer +c98); Sprite_Armor 4cc0/4c8c/4c7c/4c6c (vbtables
// 4fac/4fa4), its KnightHostArm 4978/4944/4934/4924 (4c60/4c58) and KnightHostHead
// 4600/45cc/45bc/45ac (48e8/48e0), Sprite_SpellBook 500c/4fd8/4fc8/4fb8 (52f0/52e8) and their
// Petz5Filmstrip subclass 4918/48f4.
export function nativeFantasyCastleTables(module){
 if(module?.container!=='Area/Fantasy Castle.env'||module.sha256!==NATIVE_FANTASY_CASTLE_MODULE_SHA256)throw Error('Native Fantasy Castle requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),vb=(rva,field0,field4)=>Object.freeze({module,rva,field0,field4}),row=Object.freeze({root:t(0x5328),download:t(0x531c),banner:t(0x530c),head:t(0x52fc),secondary:t(0x5494),
  hostLink:t(0x5478),toyLink:t(0x5464),
  armor:t(0x4cc0),armorHost:t(0x4c8c),armorMember:t(0x4c7c),armorHead:t(0x4c6c),armorVb:vb(0x4fac,-0x130,0x3b40),armorHostVb:vb(0x4fa4,-4,0x83c),
  arm:t(0x4978),armHost:t(0x4944),armMember:t(0x4934),armHead:t(0x4924),armVb:vb(0x4c60,-0x130,0x3b38),armHostVb:vb(0x4c58,-4,0x834),
  knight:t(0x4600),knightHost:t(0x45cc),knightMember:t(0x45bc),knightHead:t(0x45ac),knightVb:vb(0x48e8,-0x130,0x3b38),knightHostVb:vb(0x48e0,-4,0x834),
  book:t(0x500c),bookHost:t(0x4fd8),bookMember:t(0x4fc8),bookHead:t(0x4fb8),bookVb:vb(0x52f0,-0x130,0x3b30),bookHostVb:vb(0x52e8,-4,0x82c),
  film:t(0x4918),filmTexture:t(0x48f4),vb:vb(0x5488,-4,0xc98)});
  modules.set(module,row);roots.add(row.root);registerNativeSceneAreaTables('fantasyCastle',row);registerNativeModuleReleasingReferenceTable(row.hostLink);registerNativeModuleReleasingReferenceTable(row.toyLink);}
 return modules.get(module);
}
export function createNativeFantasyCastleConstruction(world){
 function construct(raw,module,virtualBase=1){
  const t=nativeFantasyCastleTables(module),h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native Fantasy Castle construction requires shared allocation.');
  const area=createNativeAreaStorage(h,raw,'fantasyCastle');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldc9c;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(e){if(Number.isInteger(e?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw e;}
  // XTSmartPtr links: the host at +c70 (pointer +c7c) and the themed toy at +c8c (pointer +c98).
  for(const [link,table] of [[area.fieldc70,t.hostLink],[area.fieldc8c,t.toyLink]]){link.field8=link;link.field4=link;link.fieldc=null;link.field0=table;}
  const vb=area.field4;area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(vb.field4+4).toString(16)].field0=t.head;
  // No day/night (+694 = 0); the host link is released if set (it is not), the made-this-visit
  // flag +c80 and the spell book +c6c cleared, the mini-game flag +9d8 with type +ae0 = 7, +21c cleared.
  area.flag694=0;const host=area.fieldc70;if(host.fieldc!==null&&host.fieldc!==0){createNativeReferenceLink(world).detach(host);host.fieldc=null;}
  area.flagc80=0;area.fieldc6c=null;area.flag9d8=1;area.fieldae0=7;area.field21c=null;
  return area;
 }
 return{construct};
}
