import {nativeCircusAreaTables,isNativeCircusAreaTable} from './native-circus-area-construction.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeDownloadAreaDestruction} from './native-download-area-destruction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';

// Circus2f50..30e3 receives the +ae8 subobject. Public API takes its complete
// Area; the deleting thunk/head cleanup remains the caller's responsibility.
// EH7eb0: state1 -> host link -> state0 -> DownloadArea. No remaining owned
// sprites are visited if one sprite destructor raises a native exception.
export const nativeCircusOwnedActorOffsets=Object.freeze([0xc8c,0xc90,0xc94,0xc88,0xc98,0xc9c,0xca0,0xca4,0xca8,0xcac,0xcb0,0xcb4]);
export function createNativeCircusAreaDestruction(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Circus destruction requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Circus destruction requires synchronous ${name}.`);return r;};
 const nil=x=>x===null||x===0;
 function destroy(area,table=area.field0){
  if(!isNativeCircusAreaTable(table))throw Error('Native Circus destruction requires canonical Area table.');
  const t=nativeCircusAreaTables(table.module);
  area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(area.field4.field4+4).toString(16)].field0=t.head;
  const unlink=()=>{const link=area.fieldc6c;link.field0=t.hostLink;link.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(link.field4!==link){link.field4.field8=link.field8;link.field8.field4=link.field4;link.field8=link;link.field4=link;}};
  const base=()=>world.destroyNativeAreaDownload4afee0===undefined?createNativeDownloadAreaDestruction(world).destroy(area):call('destroyNativeAreaDownload4afee0',area);
  let stage=1;
  try{
   for(const offset of nativeCircusOwnedActorOffsets){
    const key='field'+offset.toString(16),actor=area[key];if(nil(actor))continue;
    const captured=(actor.execution??actor).field0;
    if(world.invokeNativeDerivedAreaOwnedVirtual===undefined)createNativeActorDeletion(world).invoke(actor,captured,0,1);
    else call('invokeNativeDerivedAreaOwnedVirtual',actor,captured,0,1);
    area[key]=null;
   }
   unlink();stage=-1;base();
  }catch(error){if(Number.isInteger(error?.nativeCode)&&stage===1){unlink();stage=-1;base();}throw error;}
 }
 return{destroy};
}
