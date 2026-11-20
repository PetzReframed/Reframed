import {nativeMemoryStorage} from './native-memory-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeLnzAggregateReading} from './native-lnz-aggregate-reading.js';
import {NATIVE_RUNTIME_AREA_SIGNATURE} from './native-runtime-area-file-filter.js';
import {createNativeRawMemory,NATIVE_RAW_MEMORY_VTABLE} from './native-raw-memory.js';
import {NATIVE_EDITOR_MEMORY_VTABLE} from './native-editor-area-construction.js'; //its +4 is the XAllocate thunk 1001a720
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {createNativeAdoptionThumbnailBitmap} from './native-adoption-thumbnail-bitmap.js';
import {createNativeOberonMenuBitmap} from './native-oberon-menu-bitmap.js';
// Complete Editor.env11fa0..122b8 and saved-header0d830..0d903.
// Stream signature4bb4d0 and XMemory4428d0 preserve their consumed input
// and lock count. Native ErrorType failures unwind only completed owners.
export function createNativeEditorMenuIcon(world){
 const fail=n=>{throw Error(`Native Editor menu icon requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),nil=x=>x===null||x===0;
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??x,text=x=>{if(typeof x==='string')return x.split('\0')[0];const b=bytes(x);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI bytes');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));},ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const owned=createNativeOberonAreaLoading(world),strings=createNativeMenuStrings(world),reader=createNativeLnzAggregateReading(world),memory=createNativeRawMemory(world),destroy=createNativeMemoryDestruction(world);
 function automatic(heap,size){const b=call('getNativeEditorMenuIconStackBytes',size);if(!(b instanceof Uint8Array)||b.length!==size)fail('actual automatic storage');return heap.registerStackStorage(b);}
 const read=(input,out,n)=>call('readNativePetSaveStream',input,out,n);
 function error9(parameter){const state=call('getRawMemoryErrorState');state.parameter=text(parameter).slice(0,1023);state.code=9;throw Object.assign(Error('Native Editor scene data failure.'),{nativeCode:state.code,parameter:state.parameter});}
 function valid(heap,input){const raw=automatic(heap,8),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0);const name=v.record(0,4),word=heap.bytes(raw,4,4),d=new DataView(word.buffer,word.byteOffset,4);let active=false;
  try{owned.constructString(name,ansi(''));active=true;d.setInt32(0,-1,true);read(input,word,4);let result=false;if(d.getUint32(0,true)===0x05000000){reader.readString(name.backing,input);result=text(name.field0)===text(world.global648660??NATIVE_RUNTIME_AREA_SIGNATURE);}active=false;owned.destroyString(name);heap.releaseStackStorage(raw);return result;}
  catch(e){if(Number.isInteger(e?.nativeCode)){if(active)owned.destroyString(name);heap.releaseStackStorage(raw);}throw e;}
 }
 function streamMemory(target,input){const heap=nativeRuntimeMemoryFor(target),raw=automatic(heap,8),signature=heap.bytes(raw,0,4),length=heap.bytes(raw,4,4);try{read(input,signature,4);if(new DataView(signature.buffer,signature.byteOffset,4).getUint32(0,true)!==0x15aa7)error9(ansi(''));read(input,length,4);const n=new DataView(length.buffer,length.byteOffset,4).getInt32(0,true);if(target.field0!==NATIVE_RAW_MEMORY_VTABLE&&target.field0!==NATIVE_EDITOR_MEMORY_VTABLE)call('invokeNativeEditorIconMemoryVirtual',target,target.field0,4,n,0);else memory.allocate(target,n,0);const data=memory.lock(target,0,0);read(input,bytes(data),n);heap.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function header(record,input,liveMemory){const heap=nativeRuntimeMemoryFor(record);if(!valid(heap,input))error9(ansi(''));const b=heap.bytes(record),memoryRecord=b.subarray(0x14,0x34);read(input,b.subarray(4,5),1);reader.readString(b.subarray(0,4),input);reader.readString(b.subarray(12,16),input);const raw=automatic(heap,4),flag=heap.bytes(raw,0,1);try{read(input,flag,1);if(flag[0])streamMemory(liveMemory??nativeMemoryStorage(memoryRecord),input);reader.readString(b.subarray(8,12),input);reader.readString(b.subarray(16,20),input);read(input,b.subarray(0x34,0x38),4);heap.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function icon(area,input){const heap=nativeRuntimeMemoryFor(area),raw=automatic(heap,0x1ac),b=heap.bytes(raw),views=createNativeHeapRecordViews(heap,raw);for(const at of[0x160,0x164,0x16c,0x170,0x174,0x1a4])views.pointers.add(at);const path=views.record(0x1a4,4),empty=views.record(0x160,4),headerRecord=views.record(0x164,0x38),slots=[0x164,0x16c,0x170,0x174].map(at=>views.record(at,4)),name=b.subarray(0,260);let pathLive=false,emptyLive=false,fileLive=false,file,constructed=0,memLive=false,inside=false,mem;
  const freeHeader=()=>{if(memLive){memLive=false;destroy.destroy(mem);}while(constructed){constructed--;owned.destroyString(slots[constructed]);}};
  try{area.flagf44=0;owned.constructString(path,call('getShlGlobals').field38);pathLive=true;inside=true;owned.constructString(empty,ansi(''));emptyLive=true;const source=text(input);if(source.length>=name.length)fail('260-byte scene name');name.set(ansi(source));const comparison=world.compareNativeEditorIconNames===undefined?(()=>{if([...source].some(c=>c.charCodeAt(0)>127))fail('CRT locale comparison');return source.toLowerCase()==='editor'?0:1;})():call('compareNativeEditorIconNames',name,ansi('Editor'));
   let result;if(comparison===0){area.flagf44=1;result=createNativeOberonMenuBitmap(world).downloadIcon(area,name);}
   else{for(const suffix of['\\Resource\\Area\\',source,'.env'])strings.appendText(path,ansi(suffix));file=call('constructNativePetSaveFileInput',bytes(path.field0),0xa1,call('getNativePetSaveFileOpenProtection'),1);fileLive=true;for(const slot of slots){owned.constructString(slot,ansi(''));constructed++;}mem=memory.construct(b.subarray(0x178,0x198),null);memLive=true;new DataView(b.buffer,b.byteOffset+0x198,4).setInt32(0,0,true);b[0x168]=0;header(headerRecord,file,mem);
    result=nil(mem.field18)?null:createNativeAdoptionThumbnailBitmap(world).bitmap(mem,world.global6626a8);if(nil(result))result=createNativeOberonMenuBitmap(world).lookup(world.global66a810,ansi('Editor'));area.flagf44=1;freeHeader();fileLive=false;call('closeNativePetSaveFileInput',file);call('destroyNativePetSaveFileInput',file);
   }
   emptyLive=false;owned.destroyString(empty);inside=false;pathLive=false;owned.destroyString(path);heap.releaseStackStorage(raw);return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)){freeHeader();if(fileLive)call('destroyNativePetSaveFileInput',file);if(emptyLive)owned.destroyString(empty);let outgoing=e;if(inside){const state=call('getRawMemoryErrorState');world.global6696c4=world.global6696c0;world.global6696c0=0;state.parameter=text(path.field0).slice(0,1023);state.code=9;outgoing=Object.assign(Error('Native Editor icon load failure.'),{nativeCode:9,parameter:state.parameter});}if(pathLive)owned.destroyString(path);heap.releaseStackStorage(raw);throw outgoing;}throw e;}
 }
 return{icon,header,valid,streamMemory};
}
