import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// MMouse.VxD controller52e520,52e620,52e6c0. These are DeviceIoControl
// requests, not audio mixer operations. A null handle has no platform effects.
const nil=x=>x===null||x===0;
const bytes=(controller,offset,length)=>{const heap=nativeRuntimeMemoryFor(controller);if(!heap)throw Error('Native device control requires shared controller storage.');return heap.bytes(controller,offset,length);};
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
export function readNativeDeviceRate(controller){return view(bytes(controller,0x1c,4)).getFloat32(0,true);}
// CRT59461c selects53-bit precision before FILD unsigned DWORD/FMUL float32.
// Round the product at that precision, then FTOL truncates toward zero to
// signed64. Masked invalid conversion produces integer indefinite64 (low0).
function productLowWord(scale,value){
 const product=(scale>>>0)*value;
 if(!Number.isFinite(product)||product<-(2**63)||product>=2**63)return 0;
 return Number(BigInt.asUintN(32,BigInt(Math.trunc(product))));
}
export function createNativeDeviceControl(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native device control requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native device control requires synchronous ${name}.`);return r;};
 function setRate(controller,rate){
  const handle=controller.field0;if(nil(handle))return 0;
  let input;if(typeof rate==='number'){input=new Uint8Array(4);view(input).setFloat32(0,rate,true);}else if(ArrayBuffer.isView(rate)&&rate.byteLength===4)input=new Uint8Array(rate.buffer,rate.byteOffset,4);else throw Error('Native device control requires float32 rate storage.');
  const data=view(input),value=data.getFloat32(0,true);
  if(value<=1||Number.isNaN(value)){
   const payload=new Uint8Array(4);view(payload).setUint32(0,productLowWord(controller.fieldc,value),true);
   const result=call('deviceIoControl',handle,3,payload,4,null,0,null,null);
   controller.field4=Number((result|0)===0);
  }
  const result=controller.field4;
  if(result!==0)view(bytes(controller,0x1c,4)).setUint32(0,data.getUint32(0,true),true);
  return result;
 }
 function command6(controller){const handle=controller.field0;return nil(handle)?0:call('deviceIoControl',handle,6,null,0,null,0,null,null);}
 function command7(controller){const handle=controller.field0;return nil(handle)?0:call('deviceIoControl',handle,7,null,0,null,0,null,null);}
 function initialize(controller,name=null){
  const path='\\\\.\\'+(nil(name)?'MMouse.VxD':name);
  const handle=call('createFileA',path,0,0,null,1,0x4000000,null);controller.field0=typeof handle==='number'?handle>>>0:handle;
  if(handle===-1||handle===0xffffffff){
   if(call('getLastError')===0x32)call('outputDebugStringA','MMouse.VxD is claiming to not support DeviceIoControl.\n');
   if(call('getLastError')===2)call('outputDebugStringA','File Not Found, MMouse.VxD\n');
   controller.field0=null;return 0;
  }
  const result=call('deviceIoControl',handle,1,null,0,bytes(controller,8,4),4,new Uint8Array(4),null);
  controller.field4=Number((result|0)===0);return controller.field4;
 }
 return{initialize,setRate,command6,command7,readRate:readNativeDeviceRate};
}
