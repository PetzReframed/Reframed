import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';
// Original Beach.env Area_Beach constructor 10002660..1000277d. GetSprite 100037c0 allocates
// 0xcb4 bytes and calls it with virtualBase 1.
export const NATIVE_BEACH_MODULE_SHA256='593c2ead49deaaf13713323f5764284aa2b0aca5442c7b618ae118e7e33c3f6b';
const modules=new WeakMap(),roots=new WeakSet();
export const isNativeBeachAreaTable=t=>roots.has(t);
// Tables: root 6d3c, +ae8 6d30, +c18 6d20, virtual base 6d10, vbtable 6e88 (-4, 0xca4), the
// secondary XDownload 71e8, the themed toy XTSmartPtr<ToySprite> 6e78 (+c6c, pointer +c78);
// the drifting clouds (the module's "Sprite_Clds" class, 0x3c74 bytes) 668c/6658/6648/6638
// (vbtables 6978/6970), the plane (its "Sprite_Plns" class, 0x3c6c) 6a18/69e4/69d4/69c4
// (6d04/6cfc), the Ocean Wave (Sprite_Wave over Sprite_Prop, 0x3cdc) 6ee8/6eb4/6ea4/6e94
// (71dc/71d4) with its XTSmartPtr<AlpoSprite> 6624 (+3cac, pointer +3cb8), and the module's
// Petz5Filmstrip subclass 69a8/6984. Both XTSmartPtr tables release like the EXE links
// (unlink, the +c RET, clear: 10003c80 and 10003ba0).
export function nativeBeachTables(module){
 if(module?.container!=='Area/Beach.env'||module.sha256!==NATIVE_BEACH_MODULE_SHA256)throw Error('Native Beach requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),vb=(rva,field0,field4)=>Object.freeze({module,rva,field0,field4}),row=Object.freeze({root:t(0x6d3c),download:t(0x6d30),banner:t(0x6d20),head:t(0x6d10),secondary:t(0x71e8),
  toyLink:t(0x6e78),
  cloud:t(0x668c),cloudHost:t(0x6658),cloudMember:t(0x6648),cloudHead:t(0x6638),cloudVb:vb(0x6978,-0x130,0x3b38),cloudHostVb:vb(0x6970,-4,0x834),
  plane:t(0x6a18),planeHost:t(0x69e4),planeMember:t(0x69d4),planeHead:t(0x69c4),planeVb:vb(0x6d04,-0x130,0x3b30),planeHostVb:vb(0x6cfc,-4,0x82c),
  wave:t(0x6ee8),waveHost:t(0x6eb4),waveMember:t(0x6ea4),waveHead:t(0x6e94),waveVb:vb(0x71dc,-0x130,0x3ba0),waveHostVb:vb(0x71d4,-4,0x89c),waveLink:t(0x6624),
  film:t(0x69a8),filmTexture:t(0x6984),vb:vb(0x6e88,-4,0xca4)});
  modules.set(module,row);roots.add(row.root);registerNativeSceneAreaTables('beach',row,{extendsWorldTop:true});registerNativeModuleReleasingReferenceTable(row.toyLink);registerNativeModuleReleasingReferenceTable(row.waveLink);}
 return modules.get(module);
}
export function createNativeBeachConstruction(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Beach construction requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Beach construction requires synchronous ${n}.`);return r;};
 function construct(raw,module,virtualBase=1){
  const t=nativeBeachTables(module),h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native Beach construction requires shared allocation.');
  const area=createNativeAreaStorage(h,raw,'beach');let head;
  if(virtualBase!==0){area.field4=t.vb;head=area.fieldca8;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(e){if(Number.isInteger(e?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw e;}
  const link=area.fieldc6c;link.field8=link;link.field4=link;link.fieldc=null;link.field0=t.toyLink;
  const vb=area.field4;area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(vb.field4+4).toString(16)].field0=t.head;
  // One CRT draw: the gulls start on with (rand>>2)%100 < 25 (+c7c). The timers +c80/+c84, the
  // cloud direction +c88, the cloud and plane timers +c8c/+c90 and the sprite slots
  // +c9c..+ca4 are cleared; day/night (+694), the night backdrop (+6a9) and weather +9bd set,
  // +9bc cleared. (The two cloud slots +c94/+c98 are left to InitTempAlpo.)
  const draw=(call('nextRandom')>>2)%100;
  area.fieldc80=0;area.fieldc84=0;area.flagc88=0;area.fieldc8c=0;area.fieldc90=0;area.fieldc9c=null;area.fieldca0=null;area.fieldca4=null;
  if(!world.restoredRoomSet?.['Beach']){area.flag694=1;area.flag6a9=1;area.flag9bc=0;area.flag9bd=1;}area.flagc7c=Number(draw<25);
  return area;
 }
 return{construct};
}
