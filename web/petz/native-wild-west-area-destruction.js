import {nativeWildWestAreaTables,isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeDownloadAreaDestruction} from './native-download-area-destruction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';

// WildWest4bb0..4d45 receives the +ae8 subobject. Public API takes its complete
// Area; the deleting thunk/head cleanup remains the caller's responsibility.
// EH80c9: state1 -> host link -> state0 -> DownloadArea. No remaining owned
// sprites are visited if one sprite destructor raises a native exception.
export const nativeWildWestOwnedActorOffsets=Object.freeze([0x21c,0xca0]);
export function createNativeWildWestAreaDestruction(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Wild West destruction requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Wild West destruction requires synchronous ${name}.`);return r;};
 const nil=x=>x===null||x===0;
 function destroy(area,table=area.field0){
  if(!isNativeWildWestAreaTable(table))throw Error('Native Wild West destruction requires canonical Area table.');
  const t=nativeWildWestAreaTables(table.module);
  area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;area['field'+(area.field4.field4+4).toString(16)].field0=t.head;
  const unlink=()=>{const link=area.fieldc6c;link.field0=t.hostLink;link.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(link.field4!==link){link.field4.field8=link.field8;link.field8.field4=link.field4;link.field8=link;link.field4=link;}};
  const base=()=>world.destroyNativeAreaDownload4afee0===undefined?createNativeDownloadAreaDestruction(world).destroy(area):call('destroyNativeAreaDownload4afee0',area);
  let stage=1;
  try{
   for(const offset of nativeWildWestOwnedActorOffsets){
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
