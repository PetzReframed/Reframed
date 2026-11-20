import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';
// Original AsianTemple.env Area_AsianTemple constructor 10001dc0..10001ec0. GetSprite
// 10002bb0 allocates 0xca0 bytes and calls it with virtualBase 1.
export const NATIVE_ASIAN_TEMPLE_MODULE_SHA256='bc42c77221875530082ed476d0dcfe0b2df1608b79ed53443180a905d73f4e55';
const modules=new WeakMap(),roots=new WeakSet();
export const isNativeAsianTempleAreaTable=t=>roots.has(t);
// Tables: root 4fcc, +ae8 4fc0, +c18 4fb0, virtual base 4fa0, vbtable 5120 (-4,
// 0xc90), the secondary XDownload 512c, the host XTSmartPtr 5110 (+c6c, pointer
// +c78), Sprite_SleepingMonkey 45f0/45bc/45ac/459c (vbtables 48dc/48d4),
// Sprite_AT_Weather 496c/4938/4928/4918 (4c50/4c48), Sprite_DayToCloudy_AT
// 4cb0/4c7c/4c6c/4c5c (4f94/4f8c) and their Petz5Filmstrip subclass 490c/48e8.
export function nativeAsianTempleTables(module){
 if(module?.container!=='Area/AsianTemple.env'||module.sha256!==NATIVE_ASIAN_TEMPLE_MODULE_SHA256)throw Error('Native AsianTemple requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),vb=(rva,field0,field4)=>Object.freeze({module,rva,field0,field4}),row=Object.freeze({root:t(0x4fcc),download:t(0x4fc0),banner:t(0x4fb0),head:t(0x4fa0),secondary:t(0x512c),
  hostLink:t(0x5110),monkey:t(0x45f0),monkeyHost:t(0x45bc),monkeyMember:t(0x45ac),monkeyHead:t(0x459c),monkeyVb:vb(0x48dc,-0x130,0x3b38),monkeyHostVb:vb(0x48d4,-4,0x834),
  weather:t(0x496c),weatherHost:t(0x4938),weatherMember:t(0x4928),weatherHead:t(0x4918),weatherVb:vb(0x4c50,-0x130,0x3b58),weatherHostVb:vb(0x4c48,-4,0x854),
  cloudy:t(0x4cb0),cloudyHost:t(0x4c7c),cloudyMember:t(0x4c6c),cloudyHead:t(0x4c5c),cloudyVb:vb(0x4f94,-0x130,0x3b30),cloudyHostVb:vb(0x4f8c,-4,0x82c),
  film:t(0x490c),filmTexture:t(0x48e8),vb:vb(0x5120,-4,0xc90)});
  modules.set(module,row);roots.add(row.root);registerNativeSceneAreaTables('asianTemple',row,{extendsWorldTop:true});registerNativeModuleReleasingReferenceTable(row.hostLink);}
 return modules.get(module);
}
export function createNativeAsianTempleConstruction(world){
 function construct(raw,module,virtualBase=1){
  const t=nativeAsianTempleTables(module),h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native AsianTemple construction requires shared allocation.');
  const area=createNativeAreaStorage(h,raw,'asianTemple');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldc94;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(e){if(Number.isInteger(e?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw e;}
  // XTSmartPtr host link at +c6c (pointer +c78), then the derived tables.
  const link=area.fieldc6c;link.field8=link;link.field4=link;link.fieldc=null;link.field0=t.hostLink;
  const vb=area.field4;area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(vb.field4+4).toString(16)].field0=t.head;
  // +21c (the mini-game sprite) and the three weather sprites cleared; mini-game flag +9d8 and type
  // +ae0 = 1; day/night +694, night backdrop +6a9 and the four weather bytes +9bc..+9bf.
  area.field21c=null;area.fieldc88=null;area.fieldc8c=null;area.fieldc90=null;area.flag9d8=1;area.fieldae0=1;area.flag694=1;area.flag6a9=1;area.flag9bc=1;area.flag9bd=1;area.flag9be=1;area.flag9bf=1;
  return area;
 }
 return{construct};
}
