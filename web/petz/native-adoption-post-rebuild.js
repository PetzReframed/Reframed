import {createNativeDibFromBitmap} from './native-dib-from-bitmap.js';
import {createNativeFilmstripBuildDib} from './native-filmstrip-build-dib.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeAdoptionBackgroundFilmTables} from './native-adoption-background-initialization.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeTextureBitmap,NATIVE_TEXTURE_BITMAP_VTABLE} from './native-texture-bitmap.js';
// ENV1870 owns Filmstrip pointers; its parent's vector instead owns 16-byte
// PetzInfo references. DIB ownership transfers nowhere and ends after append.
export function createNativeAdoptionPostRebuild(world){
 const nil=x=>x===null||x===0,fail=n=>{throw Error(`Native adoption post rebuild requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native post allocation failed'),{nativeCode:e.code});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}
 function rebuild(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor);if(!heap||nativeAdoptionBackgroundKind(s.field0)!=='post')fail('canonical post actor');const tables=nativeAdoptionBackgroundFilmTables(s.field0.module);
  for(let i=0;i<(s.field3c64>>>0);i++){
   const backing=s.field3c60,strip=heap.readPointer(backing,i*4);
   if(!nil(strip)){
    const table=strip.field0;
    if(table===tables.root){strip.field0=NATIVE_TEXTURE_BITMAP_VTABLE;createNativeTextureBitmap(world).destroy(strip,1);}
    else call('invokeUnknownNativePostFilmstripVirtual',strip,table,0,1);
    heap.writePointer(backing,i*4,null);
   }
  }
  s.field3c64=0;
  for(let i=0;i<(s.field3c74.execution.field3c64>>>0);i++){
   const parent=s.field3c74.execution,info=heap.readPointer(parent.field3c60,i*16+12),xdib=heap.readPointer(info,0x1404),bitmap=nil(xdib)?null:heap.readPointer(xdib,0);
   const dib=world.dibFromBitmap===undefined?createNativeDibFromBitmap(world,heap).convert(bitmap,0,24,0):call('dibFromBitmap',bitmap,0,24,0),raw=allocate(0x150);let strip;
   try{strip=world.constructNativeBackgroundFilmstrip===undefined?createNativeFilmstripLoading(world).construct(raw,null):call('constructNativeBackgroundFilmstrip',raw,null);strip.field0=tables.root;strip.field8=tables.member;}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
   if(world.buildNativeFilmstripFromDib438460===undefined)createNativeFilmstripBuildDib(world).build(strip,dib,1);else call('buildNativeFilmstripFromDib438460',strip,dib,1);
   const needed=(s.field3c64+1)|0;
   if(needed>s.field3c68){const old=s.field3c60;s.field3c68=Math.max(needed,1,Math.imul(s.field3c68,2));const next=allocate(s.field3c68*4);s.field3c60=next;heap.bytes(next,0,s.field3c64*4).fill(0);const count=s.field3c64;for(let j=0;j<count;j++)heap.writePointer(next,j*4,heap.readPointer(old,j*4));if(!nil(old))call('freeNativePetConstruction',old);}
   const count=(s.field3c64+1)|0;s.field3c64=count;const backing=s.field3c60;heap.writePointer(backing,count*4-4,null);heap.writePointer(backing,count*4-4,strip);
   if(!nil(dib))call('globalFree',dib);
  }
 }
 return{rebuild,hostServices:{rebuildNativeBackgroundPost1870:rebuild}};
}
