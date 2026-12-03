import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';

// Ballz circle lookup tables count 24-bit pixels between rows. Give those
// bitmaps an integral number of BGR triples per DWORD-aligned row.
export function nativeSurfaceBitmapWidth(width,depth,circleTables){
 return depth===24&&(Number(circleTables)&255)?Math.ceil(width/4)*4:width;
}

//43d970..43dbb4. Actual GDI handle acquisition stays with the synchronous
//CreateCompatibleBitmap/CreateDIBSection providers. BITMAPINFO global662cb0
//must already be initialized by its native owner; this body changes only its
//width,height,bitcount. DIB providers write the supplied real pointer cell.
export function createNativeSurfacePlatform(world){
 const fail=n=>{throw new Error(`Native surface platform requires ${n}.`);};
 const invoke=(fn,name,...args)=>{if(typeof fn!=='function')fail(name);const v=fn.call(world,...args);if(v?.then)fail(`synchronous ${name}`);return v;};
 const call=(name,...args)=>invoke(world[name],name,...args);
 const global=name=>{const value=world[name];if(value===undefined)fail(name);return value;};
 const nil=v=>v===null||v===0;
 function initializeNativeSurfacePlatform43d970(s,circleTables,dib,secondary){
  s.field8c=nativeSurfaceBitmapWidth(s.field14,s.field8,circleTables);s.field90=s.field18;s.flag24=Number(dib)&255;
  const info=global('global662cb0'),raw=nativeRuntimeMemoryFor(info)?.bytes(info);if(!raw)fail('shared BITMAPINFO662cb0');
  const d=new DataView(raw.buffer,raw.byteOffset,raw.length);
  d.setInt32(8,s.field90,true);d.setInt32(4,s.field8c,true);d.setUint16(14,s.field8,true);
  function error(parameter,line){
   const state=call('getRawMemoryErrorState');state.parameter=parameter;state.code=2;
   call('reportRawMemoryDiagnostic',0x63ac58,0x63e49c,line,2);
   throw Object.assign(new Error(`Native surface acquisition failed (${state.code}).`),{nativeCode:state.code,code:state.code,parameter:state.parameter});
  }
  if(!s.flag24&&call('getShell').field298===24){
   const height=s.field90,width=s.field8c;
   const handle=call('createCompatibleBitmap',global('global6626b0'),width,height);
   s.field9c=handle;s.field94=null;s.fielda0=null;
   if(nil(handle))error('CreateCompatibleBitmap',0xc6);
  }else{
   const hdc=global('global6626b4'),create=world.createDIBSection;
   const heap=nativeRuntimeMemoryFor(s),views=createNativeHeapRecordViews(heap,s);views.pointers.add(0x94);views.pointers.add(0x98);
   const handle=invoke(create,'createDIBSection',hdc,info,0,views.record(0x94,4),null,0);s.field9c=handle;
   if(nil(handle)){call('getLastError');error('CreateDIBSection',0x9c);}
   if((Number(secondary)&255)&&call('getShell').field298!==s.field8){
    const secondDC=global('global6626b4');d.setUint16(14,24,true);
    const second=invoke(create,'createDIBSection',secondDC,info,0,views.record(0x98,4),null,0);s.fielda0=second;
    if(nil(second))error('CreateDIBSection (Hi Color)',0xb0);
   }else if(s.field8>8)s.fielda0=s.field9c;
  }
  const bits=d.getUint16(14,true),width=d.getInt32(4,true),product=Math.imul(bits,width);
  s.field1c=((Math.trunc(product/8)+3)|0)&-4;
 }
 return {initializeNativeSurfacePlatform43d970,hostServices:{initializeNativeSurfacePlatform43d970}};
}
