import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
import {createNativeRuntimeCatalogScan} from './native-runtime-catalog-scan.js';
import {createNativeAreaDirectoryRefresh} from './native-area-directory-refresh.js';
import {PETZ_HOSTED_SPECIES} from './species.js';
// Full toy/clothes41d490..41d798 and breed41d7a0..41daa5. Both scan
// captured old rows, but breeds mark only the first matching path; toys mark
// every match. Missing rows are removed only from the selected native category.
export function createNativeCatalogDirectoryRefresh(world){
 const fail=n=>{throw Error(`Native catalog directory refresh requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const text=b=>typeof b==='string'?b.split('\0')[0]:String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 function refresh(directory,kind,breed,replaced=null){
  const base=breed?0x66a598:0x66a348,vector={};for(let i=0;i<3;i++){const name=`global${(base+i*4).toString(16)}`;if(world[name]===undefined)fail(name);Object.defineProperty(vector,`field${(i*4).toString(16)}`,{get:()=>world[name],set:x=>{world[name]=x;}});}
  const h=nativeRuntimeMemoryFor(vector.field0);if(!h)fail('shared catalog storage');const bytes=call('getNativeCatalogDirectoryRefreshStackBytes',0x428);if(!(bytes instanceof Uint8Array)||bytes.length!==0x428)fail('actual0x428 automatic bytes');
  const frame=h.registerStackStorage(bytes),at=(o,n)=>h.bytes(frame,o,n),files=at(breed?0x210:0x10c,0x218),name=at(breed?8:0x324,260),path=at(breed?0x10c:8,260),api=createNativePetSaveFileList(world);let live=false;
  try{
   // GetLoadInfo rejects duplicate IDs. Retire the old rows for a
   // replacement before loading the new module under the same path.
   function erase(i){
    vector.field4--;
    if(i<vector.field4)h.bytes(vector.field0).copyWithin(i*0x430,(i+1)*0x430,(vector.field4+1)*0x430);
   }
   if(replaced){
    const path=(text(directory)+'\\'+replaced).toLowerCase();
    for(let i=vector.field4-1;i>=0;i--)if(text(nativeLoadInfoRows(vector.field0)[i].field202).toLowerCase()===path)erase(i);
   }
   const root=breed?text(directory).toLowerCase()+'\\':'';
   const hosted=breed&&PETZ_HOSTED_SPECIES.find(s=>root.endsWith('\\'+s.key+'\\'));
   api.construct(files);live=true;const captured=vector.field4;api.enumerate(files,directory,breed?(hosted?'*'+hosted.extension:kind===1?'*.dog':'*.cat'):((kind&255)?'*.clo':'*.toy'),0);
   for(let i=0;i<captured;i++)nativeLoadInfoRows(vector.field0)[i].field314&=~0x100;
   for(let i=0;i<api.count(files);i++){
    api.filename(files,i,name);const full=text(directory)+'\\'+text(name);if(full.length>=path.length)fail('bounded native sprintf destination');for(let j=0;j<=full.length;j++)path[j]=j===full.length?0:full.charCodeAt(j);
    let found=false;for(let j=0;j<captured;j++){if(call('stricmp',path,nativeLoadInfoRows(vector.field0)[j].field202)===0){nativeLoadInfoRows(vector.field0)[j].field314|=0x100;found=true;if(breed)break;}}
    if(!found){if(world.nativeApplicationMessage463790!==undefined)call('nativeApplicationMessage463790',vector,breed?kind:2,path);else createNativeRuntimeCatalogScan(world).load(vector,breed?kind:2,path);}
   }
   // Engine and hosted breeds can have the same type. Remove only rows from the scanned directory.
   for(let i=captured-1;i>=0;i--){const row=nativeLoadInfoRows(vector.field0)[i];if(row.field314&0x100)row.field314&=~0x100;else if(breed?row.field310===kind&&text(row.field202).toLowerCase().startsWith(root):Number(row.field0>=15000)===(kind&255))erase(i);}
   const catalogs=createNativeAreaDirectoryRefresh(world);catalogs.shrink(vector);catalogs.sort();live=false;api.destroy(files);h.releaseStackStorage(frame);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(live)api.destroy(files);h.releaseStackStorage(frame);}throw error;}
 }
 return{toys:(_owner,directory,clothes,replaced)=>refresh(directory,clothes,false,replaced),breeds:(_owner,directory,species,replaced)=>refresh(directory,species,true,replaced)};
}
