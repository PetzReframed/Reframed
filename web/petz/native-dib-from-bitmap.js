import {nativeDibPaletteSize} from './native-texture-dib.js';

// DibFromBitmap43d030..43d289: native HBITMAP -> movable packed DIB HGLOBAL.
// The caller owns the returned handle; platform calls retain their native order.
// A failed second GetDIBits leaves the allocated (unlocked) handle live, as source.
export function createNativeDibFromBitmap(world,memory){
 const fail=name=>{throw Error(`Native DibFromBitmap requires ${name}.`);};
 const nil=v=>v===null||v===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 function convert(bitmap,compression,depth,palette){
  if(!memory?.registerStackStorage)fail('explicit shared heap');
  const scratch=call('getNativeDibFromBitmapStackBytes',0x44);
  if(!(scratch instanceof Uint8Array)||scratch.length!==0x44)fail('68 automatic bytes');
  const stack=memory.registerStackStorage(scratch),object=memory.bytes(stack,4,24),header=memory.bytes(stack,28,40),bm=new DataView(object.buffer,object.byteOffset,24),info=new DataView(header.buffer,header.byteOffset,40);
  const finish=value=>{memory.releaseStackStorage(stack);return value;};
  try{
   if(nil(bitmap))return finish(null);
   if(nil(palette))palette=call('getStockObject',15);
   call('getObjectA',bitmap,24,object);
   let bits=depth|0;if((bits&65535)===0)bits=Math.imul(bm.getInt32(18,true),bm.getInt32(16,true));
   info.setUint32(0,40,true);info.setInt32(4,bm.getInt32(4,true),true);info.setInt32(8,bm.getInt32(8,true),true);info.setUint16(12,1,true);info.setUint16(14,bits&65535,true);info.setUint32(16,compression>>>0,true);for(const at of [20,24,28,32,36])info.setUint32(at,0,true);
   const size=(info.getUint32(0,true)+(nativeDibPaletteSize(header)&65535))>>>0;
   const dc=call('getDC',null),previous=call('selectPalette',dc,palette,0);call('realizePalette',dc);
   const restore=()=>{call('selectPalette',dc,previous,0);call('releaseDC',null,dc);};
   const initial=call('globalAlloc',0x42,size);
   if(nil(initial)){restore();return finish(null);}
   let bytes=call('globalLock',initial);bytes.set(header);
   call('getDIBits',dc,bitmap,0,info.getUint32(8,true)&65535,null,bytes,0);
   header.set(bytes.subarray(0,40));call('globalUnlock',initial);
   if(info.getUint32(20,true)===0){
    let amount=Math.imul(((Math.imul(bits&65535,bm.getInt32(4,true))+31)>>>0)>>>5,bm.getInt32(8,true));amount=(amount<<2)>>>0;
    if((compression|0)!==0)amount=(Math.imul(amount,3)>>>0)>>>1;
    info.setUint32(20,amount,true);
   }
   const total=((nativeDibPaletteSize(header)&65535)+info.getUint32(20,true)+info.getUint32(0,true))>>>0;
   const result=call('globalReAlloc',initial,total,0);
   if(nil(result)){call('globalFree',initial);restore();return finish(null);}
   bytes=call('globalLock',result);
   const prefix=(new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint16(0,true)+(nativeDibPaletteSize(bytes)&65535))>>>0;
   const copied=call('getDIBits',dc,bitmap,0,info.getUint32(8,true)&65535,bytes.subarray(prefix),bytes,0);
   if(copied===0){call('globalUnlock',result);restore();return finish(null);}
   header.set(bytes.subarray(0,40));call('globalUnlock',result);restore();return finish(result);
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(stack);throw error;}
 }
 return {convert,hostServices:{dibFromBitmap:convert}};
}
