import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {copyNativeLoadInfoBytes,nativeLoadInfoRows} from './native-breed-load-info.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {createNativeOberonInitialization} from './native-oberon-initialization.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {createNativeEditorAreaInitialization} from './native-editor-area-initialization.js';
import {NATIVE_PLAYPEN_NAME} from './native-playpen-area-tables.js';
// Full Oberon4ce860..4ceb08, AreaFileList4bb460..4bb4c5,
// basename478610..478647 and owned CString490ef0..490f38.
// The catalog and file counts are live at loop tails. Scene scans capture
// their base/count, then reload the matching reference before deciding to load.
export function createNativeOberonAreaLoading(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native Oberon area loading requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??x;
 const length=x=>{const b=bytes(x);if(!(b instanceof Uint8Array))fail('ANSI byte storage');const n=b.indexOf(0);if(n<0)fail('NUL terminator');return n;};
 const copy=(out,input)=>copyNativeLoadInfoBytes(out,bytes(input),length(input)+1);
 const equal=(a,b)=>{a=bytes(a);b=bytes(b);const n=length(a);if(n!==length(b))return false;for(let i=0;i<n;i++)if(a[i]!==b[i])return false;return true;};
 function automatic(heap,size){const b=call('getNativeOberonAreaLoadingStackBytes',size);if(!(b instanceof Uint8Array)||b.length!==size)fail(`actual${size}-byte automatic storage`);return heap.registerStackStorage(b);}
 function constructString(out,name){const allocation=call('allocateNativePetConstruction',length(name)+1);copy(allocation,name);out.field0=allocation;return out;}
 function destroyString(out){if(!nil(out.field0)){call('freeNativePetConstruction',out.field0);out.field0=null;}}
 function filename(list,out,index){
  const heap=nativeRuntimeMemoryFor(list);if(!heap)fail('shared FileList');const raw=automatic(heap,0x108),name=heap.bytes(raw,4,260),data=new DataView(heap.bytes(raw).buffer,heap.bytes(raw).byteOffset,0x108);data.setInt32(0,0,true);
  //478610 copies only the first260-byte filename cell, without its directory.
  copy(name,heap.bytes(heap.readPointer(list,4),Math.imul(index,0x208),260));
  const strchr=world.findNativeOberonAreaCharacter,find=()=>strchr===undefined?name.subarray(0,length(name)).indexOf(46):strchr.call(world,name,46);
  if(find()!==-1){const at=find();if(!Number.isInteger(at)||at<0||at>=name.length)fail('CRT strchr result');name[at]=0;}
  constructString(out,name);heap.releaseStackStorage(raw);return out;
 }
 const areaName=area=>{const heap=nativeRuntimeMemoryFor(area);return heap?heap.bytes(area,0x32a,50):area.field32a;};
 // Port addition (docs petz/world/playpen.md#a-playscene-named-playpen): a custom scene named Playpen in any letter
 // case is not loaded. The byte-exact search above already passes over "Playpen" itself, the built-in Playpen's name;
 // another case would load as a second room whose stored options (case-insensitive names) are the Playpen's.
 const playpenName=name=>{const b=bytes(name),n=length(b);return n===NATIVE_PLAYPEN_NAME.length&&String.fromCharCode(...b.subarray(0,n)).toLowerCase()===NATIVE_PLAYPEN_NAME.toLowerCase();};
 function found(manager,name){const count=manager.field38,base=manager.field34;let index=0;
  if(count>0){const rows=nativeOberonSceneReferences(base);for(;index<count;index++){const area=rows[index].fieldc;if(!nil(area)&&equal(name,areaName(area)))break;}}
  return index<count&&!nil(nativeOberonSceneReferences(manager.field34)[index].fieldc);
 }
 function load(manager){
  const heap=nativeRuntimeMemoryFor(manager);if(!heap)fail('shared Oberon');const raw=automatic(heap,0x310),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0);v.pointers.add(12);const local=v.record(0,16),name=heap.bytes(raw,0x10,256),translated=heap.bytes(raw,0x110,256),saved=heap.bytes(raw,0x210,256),api=createNativeOberonInitialization(world);let owned=false;
  local.field0=manager;local.field4=0;local.field8=0;
  const translate=buffer=>use('translateNativeOberonAreaName',(shell,b)=>api.translate(shell,b),call('getShlGlobals'),buffer);
  try{
   while(local.field4<world.global66a57c){
    const source=world.global66a578,row=Array.isArray(source)?source[local.field8/0x430]:nativeLoadInfoRows(source)[local.field8/0x430];local.fieldc=row;
    copy(saved,row.field102);copy(translated,saved);translate(translated);
    // The captured pointer can resolve to the catalog's raw allocation
    // (especially row zero) when startup already tokenized that address.
    if(!found(manager,translated)){const path=heap.bytes(local.fieldc,0x202,260),download=use('loadNativeOberonArea463600',(type,path,selector)=>createNativeDownloadLoading(world,heap).load(type,path,selector),4,path,0);use('castNativeOberonDownloadArea',value=>api.castDownload(value),download,'XDownload','Area');}
    local.field4=(local.field4+1)|0;local.field8=(local.field8+0x430)|0;
   }
   local.field4=0;
   while(local.field4<world.global66a368){
    use('getNativeOberonAreaFilename4bb460',filename,world.global66a360,local,local.field4);owned=true;copy(name,local.field0);translate(name);
    if(!found(world.global66a810,name)&&!playpenName(name)){const application=world.global66a800,table=application.field0;if(world.invokeNativeOberonAreaApplicationVirtual===undefined&&isNativeEditorAreaTable(table))createNativeEditorAreaInitialization(world).invoke(application,table,0x98,local.field0);else call('invokeNativeOberonAreaApplicationVirtual',application,table,0x98,local.field0);}
    owned=false;destroyString(local);local.field4=(local.field4+1)|0;
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(owned)destroyString(local);heap.releaseStackStorage(raw);}throw error;}
 }
 return{load,filename,constructString,destroyString};
}
