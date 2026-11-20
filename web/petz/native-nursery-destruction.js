import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeNurseryTables,isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeDownloadAreaDestruction} from './native-download-area-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
// Nursery2a90..2ac4 publishes derived tables and tailcalls4afee0.
// Deleting secondary thunk2a50..2a85 then destroys fixed headc78 and testsbit0.
// Temp props90 is a separate scene-exit operation, not part of these bodies.
export function createNativeNurseryDestruction(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Nursery destruction requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Nursery destruction requires synchronous ${n}.`);return r;};
 function destroy(area,table=area.field0){if(!isNativeNurseryAreaTable(table))throw Error('Native Nursery destruction requires canonical table.');const t=nativeNurseryTables(table.module);area.field0=t.root;area.fieldae8.field0=t.download;area.fieldc18.field0=t.banner;const vb=area.field4;area['field'+(vb.field4+4).toString(16)].field0=t.head;return world.destroyNativeNurseryDownload===undefined?createNativeDownloadAreaDestruction(world).destroy(area):call('destroyNativeNurseryDownload',area);}
 function deleteArea(area,flags,table=area.field0){const owner=nativeRuntimeMemoryFor(area).owner(area);destroy(area,table);createNativeReferenceHeadDestruction(world).destroy(area.fieldc78);if(Number(flags)&1)call('freeNativePetConstruction',owner);return area;}
 return{destroy,deleteArea};
}
