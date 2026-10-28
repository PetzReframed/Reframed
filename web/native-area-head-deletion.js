import {nativeNurseryTables} from './native-nursery-construction.js';
import {createNativeNurseryDestruction} from './native-nursery-destruction.js';
import {createNativeEditorAreaDestruction} from './native-editor-area-destruction.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeAreaConstruction,NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,nativeAdoptionAreaTables} from './native-download-area-construction.js';
import {nativeFamilyRoomTables} from './native-family-room-construction.js';
import {nativeEditorAreaTables} from './native-editor-area-construction.js';
import {createNativeDownloadAreaDestruction} from './native-download-area-destruction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {nativeKitchenTables} from './native-kitchen-construction.js';
import {nativeArabiaTables} from './native-arabia-construction.js';
import {nativeBackYardTables} from './native-back-yard-construction.js';
// Scene modules' deleting heads (head table +8): Kitchen.env 10003580 -> 10002440,
// Arabia.env 10002760 -> 10001230 (10001270 unlinks the toy link +c98 and the host
// link +c6c), Back Yard.env 100043a0 -> 10001a70 (10001ab0 unlinks the host link
// +cb8); each then runs ~DownloadArea 4afee0, the head and, with bit 0, PetzDelete.
const SCENES=Object.freeze({'Area/Kitchen.env':[nativeKitchenTables,0xcb4,[]],'Area/Arabia.env':[nativeArabiaTables,0xca8,[0xc98,0xc6c]],'Area/Back Yard.env':[nativeBackYardTables,0xcf4,[0xcb8]]});
// Original deleting head thunks preserve the complete allocation separately
// from secondary+ae8 destructor receivers. Unknown heads remain explicit.
export function createNativeAreaHeadDeletion(world){
 const fail=n=>{throw Error(`Native Area head deletion requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const links=createNativeReferenceLink(world);
 const base=area=>world.destroyNativeAreaBase4ad5d0===undefined?createNativeAreaConstruction(world).destroyConstructed(area):call('destroyNativeAreaBase4ad5d0',area);
 const download=area=>world.destroyNativeAreaDownload4afee0===undefined?createNativeDownloadAreaDestruction(world).destroy(area):call('destroyNativeAreaDownload4afee0',area);
 const owned=target=>{const table=(target.execution??target).field0;return world.invokeNativeDerivedAreaOwnedVirtual===undefined?createNativeActorDeletion(world).invoke(target,table,0,1):call('invokeNativeDerivedAreaOwnedVirtual',target,table,0,1);};
 function headDestroy(head){
  head.field0=NATIVE_AREA_TABLES.linkHead;
  try{while(head.field4!==head){const ref=head.field4,table=ref.field0;if(table?.address===0x5b5fec){links.detach(ref);ref.fieldc=null;}else call('unlinkReferenceLink',ref,table);}}
  catch(error){if(Number.isInteger(error?.nativeCode)){head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);}throw error;}
  head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);
 }
 function kind(table){
  if(table===NATIVE_AREA_TABLES.head||table===NATIVE_AREA_TABLES.cribHead)return{type:'base',offset:0xae8};
  if(table===NATIVE_DOWNLOAD_AREA_TABLES.head)return{type:'download',offset:0xc6c};
  if(table===NATIVE_SPECIAL_AREA_TABLES.screenSaverHead)return{type:'special',offset:0xb28};
  if(table===NATIVE_SPECIAL_AREA_TABLES.transitoryHead)return{type:'special',offset:0xafc};
  const module=table?.module;if(module?.container==='Area/Family Room.env'){const tables=nativeFamilyRoomTables(module);if(table===tables.head)return{type:'family',offset:0xc80,tables};}
  if(module?.container==='Area/Adoption Center.env'){const tables=nativeAdoptionAreaTables(module);if(table===tables.head)return{type:'adoption',offset:0xc78,tables};}
  if(module?.container==='Area/Nursery.env'){const tables=nativeNurseryTables(module);if(table===tables.head)return{type:'nursery',offset:0xc78,tables};}
  const scene=SCENES[module?.container];if(scene){const tables=scene[0](module);if(table===tables.head)return{type:'scene',offset:scene[1],links:scene[2],tables};}
  if(module?.container==='Area/Editor.env'){const tables=nativeEditorAreaTables(module);if(table===tables.head)return{type:'editor',offset:0x1020,tables};}
  return null;
 }
 function derived(area,definition){
  const t=definition.tables;area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+((area.field4.field4+4)|0).toString(16)].field0=t.head;
  let active=true;try{
   if(definition.type==='family'){for(const offset of[0xc74,0xc78,0xc7c]){const key='field'+offset.toString(16),target=area[key];if(!nil(target)){owned(target);area[key]=null;}}}
   else{const reference=world.global66aac0;if(reference===undefined)fail('global66aac0');const target=reference.fieldc;if(!nil(target))owned(target);}
   active=false;download(area);
  }catch(error){if(Number.isInteger(error?.nativeCode)&&active)download(area);throw error;}
 }
 function invoke(area,head,table,slot,flags){
  const definition=kind(table);if(!definition||slot!==8)return call('invokeUnknownNativeAreaHeadVirtual',area,head,table,slot,flags);
  const heap=nativeRuntimeMemoryFor(area);if(!heap)fail('shared Area allocation');
  const owner=heap.owner(area),expected=area['field'+definition.offset.toString(16)];if(head!==expected)fail('exact adjusted deleting receiver');
  if(definition.type==='nursery')return createNativeNurseryDestruction(world).deleteArea(area,flags,definition.tables.root);
  if(definition.type==='editor'){if(world.destroyNativeEditorArea1000b610===undefined)createNativeEditorAreaDestruction(world).destroy(area,definition.tables.root);else call('destroyNativeEditorArea1000b610',area);}
  else if(definition.type==='family'||definition.type==='adoption')derived(area,definition);
  else if(definition.type==='scene'){for(const offset of definition.links){const link=area['field'+offset.toString(16)];link.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(link.field4!==link){link.field4.field8=link.field8;link.field8.field4=link.field4;link.field8=link;link.field4=link;}}download(area);}
  else if(definition.type==='download')download(area);
  else{if(definition.type==='special'){const reference=area.fieldae8;reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(reference);}base(area);}
  headDestroy(head);if(Number(flags)&1)call('freeNativePetConstruction',owner);return area;
 }
 return{invoke,headDestroy};
}
