import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';
// Original Salon.env Area_Salon constructor 100042c0..100043d7. GetSprite 100051e0
// allocates 0xca0 bytes and calls it with virtualBase 1.
export const NATIVE_SALON_MODULE_SHA256='a02e67d79f1c1d0a41b8f56291b26e86b88018b750b5299a28f3d3e8a72bc51c';
const modules=new WeakMap(),roots=new WeakSet();
export const isNativeSalonAreaTable=t=>roots.has(t);
// Tables: root 90b4, +ae8 90a8, +c18 9098, virtual base 9088, vbtable 91ec (-4, 0xc90), the
// secondary XDownload 9504, the Ledge subclass 94f4, the closet subclass of the EXE Sprite_CClo
// (root 9218, +364c 9208, +3d28 91f8; its Host table stays the EXE's 5ba968), Sprite_Shower 9080,
// the eight AlpoSprite classes (root, Host, member, head, vbtables at +3434 and +130) and their
// shared Petz5Filmstrip subclass 7984/7960.
const SPRITES={weather:[0x7670,0x763c,0x762c,0x761c,[0x794c,-4,0x854],[0x7954,-0x130,0x3b58]],door:[0x79e4,0x79b0,0x79a0,0x7990,[0x7cc0,-4,0x834],[0x7cc8,-0x130,0x3b38]],
 cloudy:[0x7d28,0x7cf4,0x7ce4,0x7cd4,[0x8004,-4,0x82c],[0x800c,-0x130,0x3b30]],tub:[0x806c,0x8038,0x8028,0x8018,[0x8348,-4,0x834],[0x8350,-0x130,0x3b38]],
 handle:[0x83c4,0x8390,0x8380,0x8370,[0x86a0,-4,0x834],[0x86a8,-0x130,0x3b38]],bubbles:[0x8708,0x86d4,0x86c4,0x86b4,[0x89e4,-4,0x834],[0x89ec,-0x130,0x3b38]],
 suds:[0x8a4c,0x8a18,0x8a08,0x89f8,[0x8d28,-4,0x834],[0x8d30,-0x130,0x3b38]],head:[0x8d90,0x8d5c,0x8d4c,0x8d3c,[0x906c,-4,0x834],[0x9074,-0x130,0x3b38]]};
export const NATIVE_SALON_SPRITE_NAMES=Object.freeze(Object.keys(SPRITES));
export function nativeSalonTables(module){
 if(module?.container!=='Area/Salon.env'||module.sha256!==NATIVE_SALON_MODULE_SHA256)throw Error('Native Salon requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),vb=([rva,field0,field4])=>Object.freeze({module,rva,field0,field4}),row={root:t(0x90b4),download:t(0x90a8),banner:t(0x9098),head:t(0x9088),secondary:t(0x9504),
  ledge:t(0x94f4),closet:t(0x9218),closetMember:t(0x9208),closetHead:t(0x91f8),shower:t(0x9080),film:t(0x7984),filmTexture:t(0x7960),vb:vb([0x91ec,-4,0xc90])};
  for(const [name,[root,host,member,head,hostVb,rootVb]] of Object.entries(SPRITES))Object.assign(row,{[name]:t(root),[name+'Host']:t(host),[name+'Member']:t(member),[name+'Head']:t(head),[name+'HostVb']:vb(hostVb),[name+'Vb']:vb(rootVb)});
  const frozen=Object.freeze(row);modules.set(module,frozen);roots.add(frozen.root);registerNativeSceneAreaTables('salon',frozen);}
 return modules.get(module);
}
export function createNativeSalonConstruction(world){
 function construct(raw,module,virtualBase=1){
  const t=nativeSalonTables(module),h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native Salon construction requires shared allocation.');
  const area=createNativeAreaStorage(h,raw,'salon');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldc94;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(e){if(Number.isInteger(e?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw e;}
  const vb=area.field4;area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(vb.field4+4).toString(16)].field0=t.head;
  // Day and night (+694), the night backdrop (+6a9), the weather bytes +9bc..+9be; the sprite
  // slots cleared (+c84 Snow, +c88 Rain, +c74/+c78 never assigned, +c7c/+c80 the windows, +c6c
  // Sponge, +c70 Towel), g_CClo cleared, +c90 Shower, +c8c cloud, the ledge index +664 = -1, +9bf last.
  area.flag694=1;area.flag6a9=1;area.flag9bc=1;area.flag9bd=1;area.flag9be=1;
  for(const o of [0xc84,0xc88,0xc74,0xc78,0xc7c,0xc80,0xc6c,0xc70])area['field'+o.toString(16)]=null;
  world.global66ab98=null;area.fieldc90=null;area.fieldc8c=null;area.field664=-1;area.flag9bf=1;
  return area;
 }
 return{construct};
}
