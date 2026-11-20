import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeTextureImages,NATIVE_TEXTURE_VTABLE} from './native-texture-images.js';
import {createNativeTextureStorage} from './native-texture-ownership.js';
//Canonical XTexture5ab550:4=492410,8=492560,c=4925d0,10=51bc70.
//Lock/variant construction/native EH and unlock are the existing real image
//bodies, operating on the same shared texture and counted source allocation.
export function createNativeTextureSurfaceVirtuals(world){
 const images=createNativeTextureImages(world);
 function invoke(texture,capturedTable,slot,...args){
  if(capturedTable!==NATIVE_TEXTURE_VTABLE&&capturedTable?.address!==0x5ab550){
   if(typeof world.invokeUnknownNativeTextureSurfaceVirtual!=='function')throw new Error('Native texture surface requires captured-table virtual implementation.');
   const value=world.invokeUnknownNativeTextureSurfaceVirtual(texture,capturedTable,slot,...args);if(value?.then)throw new Error('Native texture surface requires synchronous virtual.');return value;
  }
  const memory=nativeRuntimeMemoryFor(texture);if(!memory)throw new Error('Native texture surface requires shared texture.');
  const raw=memory.bytes(texture),data=new DataView(raw.buffer,raw.byteOffset,raw.length);
  if(slot===0xc){const out=args[0];out.field0=data.getInt32(4,true);out.field4=data.getInt32(8,true);out.field8=data.getInt32(12,true);out.fieldc=data.getInt32(16,true);return out;}
  if(slot===0x10)return data.getInt32(20,true);
  const view=createNativeTextureStorage(raw);
  if(slot===4)return images.lockPixels(view);
  if(slot===8)return images.unlockPixels(view);
  throw new Error(`Native texture surface requires slot ${slot.toString(16)} implementation.`);
 }
 return {invoke,hostServices:{invokeNativeTextureSurfaceVirtual:invoke}};
}
