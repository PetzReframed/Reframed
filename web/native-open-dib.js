import {nativeDibPaletteSize} from './native-texture-dib.js';
// OpenDIB 43c990..43cd07 (888 bytes): a .bmp file into a movable packed DIB
// (GlobalAlloc 0x42). fopen "rb"; the file header is optional (without "BM"
// the read restarts at the ftell position and bfOffBits is 0); a 12-byte
// BITMAPCOREHEADER becomes a 40-byte header (the read steps back 28 bytes) and
// its RGBTRIPLE colours RGBQUADs; a zero biSizeImage or biClrUsed is computed;
// the colours are read after the header; a nonzero bfOffBits seeks to the
// pixels; the block grows (GlobalReAlloc 0x42) to header + PaletteSize +
// biSizeImage and the pixels are read into it. The fread counts of the colours
// and pixels are not checked, as in the original (a short file leaves zeros).
// A failed open, ftell, header read, unknown header size or GlobalAlloc
// returns NULL; a failed GlobalReAlloc frees the block and returns NULL.
// DibNumColors 4600d0: a nonzero biClrUsed (all 32 bits), else 2, 16 or 256
// colours for 1, 4 or 8 bits; PaletteSize 460070 (nativeDibPaletteSize), whose
// 16-bit result OpenDIB masks.
export const NATIVE_OPEN_DIB=Object.freeze({address:0x43c990});
export function nativeDibNumColors(header){
 const d=new DataView(header.buffer,header.byteOffset,40);
 if(d.getUint32(0,true)!==12){const used=d.getUint32(32,true);if(used!==0)return used;}
 const bits=d.getUint16(d.getUint32(0,true)===12?10:14,true);
 return bits===1?2:bits===4?16:bits===8?256:0;
}
export function createNativeOpenDib(world){
 const fail=n=>{throw Error(`Native OpenDIB requires ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const rb=Uint8Array.from('rb\0',c=>c.charCodeAt(0));
 function open(path){
  const file=call('fopen',path,rb);if(nil(file))return null;
  const bf=new Uint8Array(14),bi=new Uint8Array(40),f=new DataView(bf.buffer),b=new DataView(bi.buffer);
  const failed=()=>{call('fclose',file);return null;};
  const start=call('ftell',file);if(start<0)return failed();
  if(call('fread',bf,1,14,file)!==14)return failed();
  if(f.getUint16(0,true)!==0x4d42){call('fseek',file,start,0);f.setUint32(10,0,true);}
  if(call('fread',bi,1,40,file)!==40)return failed();
  const colors=nativeDibNumColors(bi),size=b.getUint32(0,true);
  if(size===12){ //BITMAPCOREHEADER: bcWidth, bcHeight, bcPlanes, bcBitCount (16-bit)
   const width=b.getUint16(4,true),height=b.getUint16(6,true),planes=b.getUint16(8,true),bits=b.getUint16(10,true);
   b.setUint32(0,40,true);b.setInt32(4,width,true);b.setInt32(8,height,true);b.setUint16(12,planes,true);b.setUint16(14,bits,true);
   for(const at of[16,20,24,28])b.setUint32(at,0,true);b.setUint32(32,colors&65535,true);b.setUint32(36,colors,true);
   call('fseek',file,-0x1c,1);
  }else if(size!==40)return failed();
  if(b.getUint32(20,true)===0)b.setUint32(20,(Math.imul(((Math.imul(b.getUint16(14,true),b.getInt32(4,true))+31)>>>0)>>>5,b.getInt32(8,true))<<2)>>>0,true);
  if(b.getUint32(32,true)===0)b.setUint32(32,nativeDibNumColors(bi)&65535,true);
  const count=colors&65535,block=call('globalAlloc',0x42,(b.getUint32(0,true)+count*4)>>>0);if(nil(block))return failed();
  {const locked=call('globalLock',block);locked.set(bi);const palette=locked.subarray(b.getUint32(0,true));
   if(count!==0){
    if(size===12){call('fread',palette,1,count*3,file);for(let i=count-1;i>=0;i--){const blue=palette[i*3],green=palette[i*3+1],red=palette[i*3+2];palette[i*4]=blue;palette[i*4+1]=green;palette[i*4+2]=red;palette[i*4+3]=0;}}
    else call('fread',palette,1,count*4,file);
   }}
  if(f.getUint32(10,true)!==0)call('fseek',file,(f.getUint32(10,true)+start)|0,0);
  call('globalUnlock',block);
  const header=new Uint8Array(40),h=new DataView(header.buffer);header.set(call('globalLock',block).subarray(0,40));
  if(h.getUint32(0,true)!==12){
   if(h.getUint32(20,true)===0)h.setUint32(20,(Math.imul(Math.trunc(((Math.imul(h.getUint16(14,true),h.getInt32(4,true))+31)|0)/32)|0,h.getInt32(8,true))<<2)>>>0,true);
   if(h.getUint32(32,true)===0)h.setUint32(32,nativeDibNumColors(header)&65535,true);
  }
  call('globalUnlock',block);
  const image=h.getUint32(20,true),grown=call('globalReAlloc',block,(((nativeDibPaletteSize(header)&65535)+h.getUint32(0,true)+image)>>>0),0x42);
  if(nil(grown)){call('globalFree',block);call('fclose',file);return null;}
  const locked=call('globalLock',grown),d=new DataView(locked.buffer,locked.byteOffset,locked.byteLength),at=(d.getUint16(0,true)+(nativeDibPaletteSize(locked)&65535))>>>0;
  call('fread',locked.subarray(at,at+image),1,image,file);
  call('globalUnlock',grown);call('fclose',file);return grown;
 }
 return{open,hostServices:{openNativeDib43c990:open}};
}
