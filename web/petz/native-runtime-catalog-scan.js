import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
export function createNativeRuntimeCatalogScan(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native runtime catalog scan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native runtime catalog scan requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const string=b=>typeof b==='string'?b.split('\0')[0]:String.fromCharCode(...b.subarray(0,b.indexOf(0)<0?b.length:b.indexOf(0)));
 function load(vector,type,path){const module=createNativeModuleLoading(world).load(call('getShlGlobals'),path,0,-1,-1);if(nil(module))return;const entry=call('getProcAddress',module,'GetLoadInfo');if(nil(entry)){call('freeLibrary',module);return;}const libraries=createNativeResourceLibrary(world),raw=libraries.allocateObject(28);if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter='28';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native catalog library allocation failed'),{nativeCode:e.code});}const library=libraries.constructSmall(raw,module,null);return call('invokeNativeCatalogLoadInfoExport',module,entry,vector,type,path,library);}
 function scan(vector,directory,pattern,type){const heap=nativeRuntimeMemoryFor(vector.field0);if(!heap)throw Error('Native runtime catalog scan requires owned catalog storage.');const automatic=call('getNativeRuntimeCatalogStackBytes',0x528);if(!(automatic instanceof Uint8Array)||automatic.length!==0x528)throw Error('Native runtime catalog scan requires exact automatic bytes.');const scratch=heap.registerStackStorage(automatic),at=(o,n)=>heap.bytes(scratch,o,n),files=at(0x108,0x218),api=createNativePetSaveFileList(world);let constructed=false;
  try{api.construct(files);constructed=true;api.enumerate(files,directory,pattern,0);const compare=api.count(files)>0?world.stricmp:undefined;for(let i=0;i<api.count(files);i++){const name=at(4,260);api.filename(files,i,name);if(!string(name).includes('.'))continue;const full=string(directory)+'\\'+string(name),path=at(0x424,260);if(full.length>=path.length)throw Error('Native catalog path exceeds automatic buffer.');for(let j=0;j<full.length;j++)path[j]=full.charCodeAt(j);path[full.length]=0;
    if(type===4){let j=0;for(;j<api.count(world.global66a360);j++){api.filename(world.global66a360,j,at(0x320,260));if(typeof compare!=='function')throw Error('Native runtime catalog scan requires stricmp.');if(compare.call(world,name,at(0x320,260))===0)break;}if(j!==api.count(world.global66a360))continue;}
    load(vector,type,path);
   }api.destroy(files);constructed=false;heap.releaseStackStorage(scratch);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(constructed)api.destroy(files);heap.releaseStackStorage(scratch);}throw error;}
 }
 return{scan,load};
}
