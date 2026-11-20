import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeShellMenuBitmap} from './native-shell-menu-bitmap.js';

// Startup bitmap group4d6f60, label group4d70f0 and owning ANSI assignment4911d0.
// Bitmap scaling uses the original loader and explicit owned GDI services.
export function createNativeShellStartupMedia(world){
 const fail=detail=>{throw Error(`Native shell startup media requires ${detail}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 const nil=value=>value===null||value===0;
 function owner(value,size){const heap=nativeRuntimeMemoryFor(value);if(!heap)fail('shared owner');const views=createNativeHeapRecordViews(heap,value);for(let i=0;i<size;i+=4)views.pointers.add(i);return{heap,views,record:views.record(0,size)};}
 function sourceBytes(value){return nativeRuntimeMemoryFor(value)?.bytes(value)??(value instanceof Uint8Array?value:fail('ANSI bytes'));}
 function size(value){const end=sourceBytes(value).indexOf(0);if(end<0)fail('terminated ANSI string');return end+1;}
 function assignString(cell,source){
  const heap=nativeRuntimeMemoryFor(cell);if(!heap)fail('shared string cell');
  const destination=call('allocateNativePetConstruction',size(source)),input=sourceBytes(source),length=size(source),output=heap.bytes(destination);
  if(length>output.length)fail('native string copy within allocated storage');
  const from=new DataView(input.buffer,input.byteOffset,input.length),to=new DataView(output.buffer,output.byteOffset,output.length);let at=0;
  for(;at+4<=length;at+=4)to.setUint32(at,from.getUint32(at,true),true);for(;at<length;at++)output[at]=input[at];
  const old=cell.field0;if(!nil(old)){call('freeNativePetConstruction',old);cell.field0=null;}
  cell.field0=destination;return cell;
 }
 function initializeBitmaps(value){
  const {heap,record}=owner(value,12),remove=world.deleteObject;if(typeof remove!=='function')fail('deleteObject');
  for(const key of ['field0','field4','field8']){const bitmap=record[key];if(!nil(bitmap)){const result=remove.call(world,bitmap);if(result?.then)fail('synchronous deleteObject');record[key]=null;}}
  for(let i=0;i<3;i++){const module=call('getShlGlobals').field518;record[`field${(i*4).toString(16)}`]=world.loadNativeShellMenuBitmap4d6bf0===undefined?createNativeShellMenuBitmap(world,heap).load(module,0x1f8+i,0):call('loadNativeShellMenuBitmap4d6bf0',module,0x1f8+i,0);}
  return value;
 }
 function initializeLabels(value){
  const {heap,views}=owner(value,16),input=call('getNativeShellStartupMediaStackBytes',256);if(!(input instanceof Uint8Array)||input.length!==256)fail('actual256-byte scratch');
  const text=heap.registerStackStorage(input);
  try{
   for(let i=0;i<2;i++){
    if(world.loadNativeShellString441950===undefined)createNativeLoadStringA(world).loadStringA(call('getShlGlobals').field518,0x1bf5+i,text,256);
    else call('loadNativeShellString441950',call('getShlGlobals').field518,0x1bf5+i,text,256);
    assignString(views.record(i*8,4),text);assignString(views.record(i*8+4,4),text);
   }
   heap.releaseStackStorage(text);return value;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(text);throw error;}
 }
 return{assignString,initializeBitmaps,initializeLabels};
}
