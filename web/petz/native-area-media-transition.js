import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeWorldBackdrop } from './native-world-backdrop.js';

// Original4ad7c0..4ad9d7 and child4ada10..4ada86. Float stores round to
// binary32 at every native FSTP; unordered comparison follows x87 status bits.
// Original backdrop conversion48df40 defaults to its owned surface pipeline.
// The renderer singleton668e30 and all receivers use shared heap.
const dataFor = owner => {
  const heap=nativeRuntimeMemoryFor(owner);
  if(!heap)throw new Error('Native Area media transition requires shared heap receiver.');
  const bytes=heap.bytes(owner);return new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
};
export function updateNativeAreaMediaTransition(area,world){
  const d=dataFor(area),get=o=>d.getInt32(o,true),put=(o,v)=>d.setInt32(o,v,true),byte=o=>d.getUint8(o),flag=(o,v)=>d.setUint8(o,v),float=o=>d.getFloat32(o,true),store=(o,v)=>d.setFloat32(o,v,true);
  const heap=nativeRuntimeMemoryFor(area);
  function apply(){ //4ada10
    const state=get(0x6a4),offset=[0x698,0x69c,0x6a0,0x69c][state];
    if(offset!==undefined&&d.getUint32(offset,true)!==0){
      const source=heap.readPointer(area,offset);
      const result=world.setNativeAreaMediaBackdrop48df40===undefined
        ? createNativeWorldBackdrop(world).set(world.global668e30,source)
        : world.setNativeAreaMediaBackdrop48df40(world.global668e30,source);
      if(result?.then)throw new Error('Native Area media transition requires synchronous backdrop conversion.');
    }
    const reloaded=get(0x6a4);flag(0x220,Number(reloaded===1||reloaded===3));
  }
  const mode=get(0x9c0);
  function select(request){if(request>=1&&request<=4){put(0x9cc,0);put(0x6a4,request-1);}}
  if(mode===4){
    const request=get(0x9c4);
    if(request!==0){select(request);flag(0x9c9,0);apply();put(0x9c4,0);}
    put(0x9c0,0);return;
  }
  if(mode===2){select(get(0x9c4));flag(0x9c9,0);apply();put(0x9c4,0);return;}
  if(mode!==0)return;
  const request=get(0x9c4);if(request===0)return;
  if(request>0&&request<=4){
    const fadingOut=byte(0x9c8);
    if(fadingOut)store(0x9cc,float(0x9cc)-float(0x9d0));
    if(byte(0x9c9))store(0x9cc,float(0x9d0)+float(0x9cc));
    if(fadingOut&&!(float(0x9cc)>=0)){
      flag(0x9c8,0);put(0x9cc,0);select(request);flag(0x9c9,1);apply();
    }
    if(byte(0x9c9)&&float(0x9cc)>1){flag(0x9c9,0);store(0x9cc,1);put(0x9c4,0);}
  }
  const level=float(0x9cc); //captured before reading global renderer pointer
  dataFor(world.global668e30).setFloat32(0xb8,level,true);
}
export function createNativeAreaMediaTransition(world){
  const applyNativeAreaMediaTransition=area=>updateNativeAreaMediaTransition(area,world);
  return {applyNativeAreaMediaTransition,hostServices:{applyNativeAreaMediaTransition}};
}
