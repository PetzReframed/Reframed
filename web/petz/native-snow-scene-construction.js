import {registerNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {createNativeDownloadAreaConstruction} from './native-download-area-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {registerNativeSceneAreaTables} from './native-scene-area-tables.js';

// Snow Scene.env2360..2438. GetSprite55e0 allocates0xcf4 and returns+ae8.
export const NATIVE_SNOW_SCENE_MODULE_SHA256='3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63';
const modules=new WeakMap(),roots=new WeakSet(),goalUtilities=new WeakSet(),goalHosts=new WeakSet();
export const isNativeSnowSceneGoalUtilityHostTable=table=>goalHosts.has(table);
export const isNativeSnowSceneGoalUtilityTable=table=>goalUtilities.has(table);
export const isNativeSnowSceneAreaTable=table=>roots.has(table);
export function nativeSnowSceneTables(module){
 if(module?.container!=='Area/Snow Scene.env'||module.sha256!==NATIVE_SNOW_SCENE_MODULE_SHA256)throw Error('Native Snow Scene requires verified original module.');
 if(!modules.has(module)){
  const table=rva=>Object.freeze({module,rva}),row=Object.freeze({root:table(0x8760),download:table(0x8754),banner:table(0x8744),head:table(0x8734),secondary:table(0x9294),hostLink:table(0x88a4),vb:Object.freeze({module,rva:0x88b4,field0:-4,field4:0xce4}),
   lair:table(0x8f80),lairMember:table(0x8f70),lairHead:table(0x8f60),util:table(0x8c84),utilMember:table(0x8c74),utilHead:table(0x8c64),
   goalUtil:table(0x8978),goalUtilHost:table(0x8944),goalUtilMember:table(0x8934),goalUtilHead:table(0x8924),goalUtilVb:Object.freeze({module,rva:0x8c58,field0:-0x130,field4:0x3b38}),goalUtilHostVb:Object.freeze({module,rva:0x8c50,field0:-4,field4:0x834})});
  modules.set(module,row);roots.add(row.root);registerNativeUtilitySpriteSubclass(row.util);registerNativeUtilitySpriteSubclass(row.goalUtil);goalUtilities.add(row.goalUtil);goalHosts.add(row.goalUtilHost);registerNativeSceneAreaTables('snowScene',row,{extendsWorldTop:true});registerNativeModuleReleasingReferenceTable(row.hostLink);
 }
 return modules.get(module);
}
export function createNativeSnowSceneConstruction(world){
 function construct(raw,module,virtualBase=1){
  const tables=nativeSnowSceneTables(module),heap=nativeRuntimeMemoryFor(raw);if(!heap)throw Error('Native Snow Scene construction requires shared allocation.');
  const area=createNativeAreaStorage(heap,raw,'snowScene');let head;
  if(virtualBase!==0){area.field4=tables.vb;head=area.fieldce8;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_AREA_TABLES.linkHead;}
  try{createNativeDownloadAreaConstruction(world).construct(area,0);}
  catch(error){if(Number.isInteger(error?.nativeCode)&&head){head.field0=NATIVE_AREA_TABLES.linkHead;while(head.field4!==head)world.unlinkReferenceLink(head.field4,head.field4.field0);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  const link=area.fieldc6c;link.field8=link;link.field4=link;link.fieldc=null;link.field0=tables.hostLink;
  const vb=area.field4;area.field0=tables.root;area.fieldae8.field0=tables.download;area.fieldc18.field0=tables.banner;area['field'+(vb.field4+4).toString(16)].field0=tables.head;
  area.fieldce0=null;area.fieldce4=null;
  if(!world.restoredRoomSet?.['Snow Scene'])area.flag694=1;
  area.flag9bc=1;area.flag9bd=1;
  return area;
 }
 return{construct};
}
