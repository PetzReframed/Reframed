import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLnzConstruction} from './native-lnz-construction.js';
import {createNativeLnzLoading} from './native-lnz-loading.js';
import {copyNativeLoadInfoBytes} from './native-breed-load-info.js';
//4703c0 raw_ lookup/load and470530 fallback. The actual automatic filename
// and XMemory receivers remain live across platform calls.
export function createNativeLnzAppearanceLoading(world){
 const nil=p=>p===null||p===0,fail=n=>{throw Error(`Native LnZ appearance loading requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);return world[n](...a);},libraries=createNativeResourceLibrary(world);
 const bytes=value=>typeof value==='string'?Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0)):value;
 const text=value=>{const b=bytes(value);if(!(b instanceof Uint8Array)||b.indexOf(0)<0)fail('terminated ANSI filename');return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 function exists(memory,path){if(world.nativeGenomeLnzExists!==undefined)return call('nativeGenomeLnzExists',memory,path,'rt',4);const globals=call('getShlGlobals'),absolute=/^[a-zA-Z]:/.test(path)||path.startsWith('\\\\'),full=(absolute?'':text(globals.field38))+path;if(full.length>=300)fail('native filename capacity');const file=call('fopen',full,'rt');if(!nil(file)){call('fclose',file);return 0;}const module={value:null},resource={value:null},modules=nil(memory.field1c)?null:world.getRawMemoryLibraryHandles!==undefined?call('getRawMemoryLibraryHandles',memory.field1c):libraries.handles(memory.field1c);createNativeMemoryLoading(world).findResource(path,module,resource,modules);return nil(resource.value)?6:0;}
 function raw(lnz,name,seed,reference){const h=nativeRuntimeMemoryFor(lnz);if(!h)fail('shared LnZ');const initial=call('getNativeLnzAppearanceRawLoadStackBytes',372);if(!(initial instanceof Uint8Array)||initial.length!==372)fail('372 automatic bytes');const stack=h.registerStackStorage(initial),b=h.bytes(stack);b.set([114,97,119,95,0],0);let memory,active=false,result=0;
  const copy=(offset,source)=>{source=bytes(source);const length=source.indexOf(0)+1;if(length===0)fail('terminated source');copyNativeLoadInfoBytes(h.bytes(stack,offset),source,length);},read=offset=>text(h.bytes(stack,offset));
  try{memory=createNativeRawMemory(world).construct(h.bytes(stack,12,32),lnz.field8b8);active=true;createNativeLnzConstruction(world).reset(lnz);const source=text(name),base=source.slice(source.lastIndexOf('\\')+1);copy(44,base);copy(96,name);let path=read(96);if(path.includes('\\'))path=path.slice(0,path.lastIndexOf('\\')+1);if(path.includes('/'))path=path.slice(0,path.lastIndexOf('/')+1);copy(96,path);copy(96+read(96).length,h.bytes(stack,0));copy(96+read(96).length,h.bytes(stack,44));path=read(96);
   if(exists(memory,path)===0){createNativeLnzLoading(world).loadWithSections(lnz,h.bytes(stack,96),seed,reference,lnz.field8b0);result=1;}active=false;createNativeMemoryDestruction(world).destroy(memory);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)createNativeMemoryDestruction(world).destroy(memory);h.releaseStackStorage(stack);}throw error;}h.releaseStackStorage(stack);return result;
 }
 function load(lnz,name,seed,reference){if(!raw(lnz,name,seed,reference))createNativeLnzLoading(world).loadWithSections(lnz,name,seed,reference,lnz.field8b0);}
 return{raw,load};
}
