import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';
// Original Haunted Mansion.env Area_HauntedMansion constructor 10003210..100032fc. GetSprite
// 10003e70 allocates 0xc8c bytes and calls it with virtualBase 1.
export const NATIVE_HAUNTED_MANSION_MODULE_SHA256='68806b18bd2afa3a3ad2d128b23e7d1f912eda746a3bba529ff351082b7c0c5b';
const modules=new WeakMap(),roots=new WeakSet();
export const isNativeHauntedMansionAreaTable=t=>roots.has(t);
// Tables: root 7030, +ae8 7024, +c18 7014, virtual base 7004, vbtable 7168 (-4, 0xc7c), the
// secondary XDownload 7174. The module's AlpoSprite classes (root, Host, +364c, head; vbtables
// as each constructor stores them): Sprite_HauntedClock 6d14/6ce0/6cd0/6cc0 (6ff8/6ff0) with
// Sprite_HC_MinuteHand 69d0/699c/698c/697c (6cb4/6cac), Sprite_HC_HourHand 668c/6658/6648/6638
// (6970/6968), Sprite_HC_Pendulum 6348/6314/6304/62f4 (662c/6624) and Sprite_HC_Drawer
// 6004/5fd0/5fc0/5fb0 (62e8/62e0); Sprite_Eyes 5600/55cc/55bc/55ac (58e4/58dc), Sprite_Bat
// 5974/5940/5930/5920 (5c58/5c50), Sprite_SleepingMrBonez 5cb8/5c84/5c74/5c64 (5fa4/5f9c), and
// the module's Petz5Filmstrip subclass 5914/58f0.
export function nativeHauntedMansionTables(module){
 if(module?.container!=='Area/Haunted Mansion.env'||module.sha256!==NATIVE_HAUNTED_MANSION_MODULE_SHA256)throw Error('Native Haunted Mansion requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),vb=(rva,field0,field4)=>Object.freeze({module,rva,field0,field4}),
  cls=(name,root,host,member,head,vbRva,size,hostVbRva,hostSize)=>({[name]:t(root),[name+'Host']:t(host),[name+'Member']:t(member),[name+'Head']:t(head),[name+'Vb']:vb(vbRva,-0x130,size),[name+'HostVb']:vb(hostVbRva,-4,hostSize)}),
  row=Object.freeze({root:t(0x7030),download:t(0x7024),banner:t(0x7014),head:t(0x7004),secondary:t(0x7174),
  ...cls('clock',0x6d14,0x6ce0,0x6cd0,0x6cc0,0x6ff8,0x3b40,0x6ff0,0x83c),
  ...cls('minute',0x69d0,0x699c,0x698c,0x697c,0x6cb4,0x3b30,0x6cac,0x82c),
  ...cls('hour',0x668c,0x6658,0x6648,0x6638,0x6970,0x3b30,0x6968,0x82c),
  ...cls('pendulum',0x6348,0x6314,0x6304,0x62f4,0x662c,0x3b30,0x6624,0x82c),
  ...cls('drawer',0x6004,0x5fd0,0x5fc0,0x5fb0,0x62e8,0x3b38,0x62e0,0x834),
  ...cls('eyes',0x5600,0x55cc,0x55bc,0x55ac,0x58e4,0x3b30,0x58dc,0x82c),
  ...cls('bat',0x5974,0x5940,0x5930,0x5920,0x5c58,0x3b40,0x5c50,0x83c),
  ...cls('bonez',0x5cb8,0x5c84,0x5c74,0x5c64,0x5fa4,0x3b40,0x5f9c,0x83c),
  film:t(0x5914),filmTexture:t(0x58f0),vb:vb(0x7168,-4,0xc7c)});
  modules.set(module,row);roots.add(row.root);registerNativeSceneAreaTables('hauntedMansion',row);}
 return modules.get(module);
}
export function createNativeHauntedMansionConstruction(world){
 function construct(raw,module,virtualBase=1){
  const t=nativeHauntedMansionTables(module),h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native Haunted Mansion construction requires shared allocation.');
  const area=createNativeAreaStorage(h,raw,'hauntedMansion');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldc80;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(e){if(Number.isInteger(e?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw e;}
  const vb=area.field4;area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(vb.field4+4).toString(16)].field0=t.head;
  // The clock +c6c, the hourly toy +c78, the host +21c, the bat +c70 and the eyes +c74 cleared;
  // the clock flag +c7d, +c7e (read by nothing) and the hourly flag +c7c (written, never read)
  // set; the mini-game flag +9d8 with type +ae0 = 3; no day and night (+694 = 0).
  area.fieldc6c=null;area.flagc7d=1;area.flagc7e=1;area.fieldc78=null;area.flagc7c=1;area.field21c=null;area.fieldc70=null;area.fieldc74=null;
  area.flag9d8=1;area.fieldae0=3;area.flag694=0;
  return area;
 }
 return{construct};
}
