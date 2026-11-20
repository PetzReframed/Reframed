import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';

// Renderer48daa0..48dc0f, allocated0xbc at4f1f21, published668e30 at4f1f52.
// Three regions each own50 rectangles and50 DWORD areas. Region7c bounds are
// deliberately untouched. Surface setup48dd40 follows construction separately;
// construction does not claim that any window/buffer surface was initialized.
export const NATIVE_WORLD_RENDERER_VTABLE=Object.freeze({address:0x5ab490});
export function constructNativeWorldRenderer(allocation,world){
  const heap=nativeRuntimeMemoryFor(allocation);
  if(!heap||heap.bytes(allocation).length!==0xbc)throw new Error('Native renderer construction requires shared0xbc allocation.');
  const views=createNativeHeapRecordViews(heap,allocation);
  for(const offset of [0,4,8,12])views.pointers.add(offset);
  const renderer=views.record(0,0xbc),regions=[];
  const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native renderer construction requires ${name}.`);const result=world[name](...args);if(result?.then)throw new Error(`Native renderer construction requires synchronous ${name}.`);return result;};
  const allocate=size=>{
    const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));
    if(raw!==null&&raw!==0){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}
    const errorState=call('getRawMemoryErrorState');errorState.parameter=String(size|0);errorState.code=1;
    call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
    throw Object.assign(new Error(`Native renderer allocation failed (${errorState.code}).`),{nativeCode:errorState.code,code:errorState.code,parameter:errorState.parameter});
  };
  let stage=-1;
  function free(region,offset){const value=region[`field${offset.toString(16)}`];if(value!==null&&value!==0){call('freeNativePetConstruction',value);region[`field${offset.toString(16)}`]=null;}}
  try{
    for(let index=0;index<3;index++){
      const offset=0x14+index*0x34;
      for(const relative of [0,0xc,0x2c])views.pointers.add(offset+relative);
      const region=views.record(offset,0x34);regions.push(region);
      Object.defineProperty(renderer,`field${offset.toString(16)}`,{value:region,configurable:true});
      //48d270: capacity and empty pointer/count precede allocation.
      region.field8=50;region.field0=null;region.field4=0;
      region.field0=allocate(800);stage=index*2;
      //First member inlines4cf360 with a different store order.
      if(index===0){region.fieldc=null;region.field10=0;region.field14=50;}
      else{region.field14=50;region.fieldc=null;region.field10=0;}
      region.fieldc=allocate(200);
      region.field18=2000;region.field2c=null;region.field30=-1;stage=index*2+1;
    }
    renderer.field0=NATIVE_WORLD_RENDERER_VTABLE;renderer.field4=null;renderer.field8=null;renderer.fieldc=null;
    renderer.flag10=1;renderer.flag11=1;
    for(const region of regions.slice(0,2)){
      //519180 is RET8,406460 clears area count,439310 clears bounds.
      region.field4=0;region.field10=0;region.field1c=0;region.field20=0;region.field24=0;region.field28=0;
    }
    renderer.fieldb0=244;renderer.flagb4=0;renderer.fieldb8=0x3f800000;
    return renderer;
  }catch(error){
    if(Number.isInteger(error?.nativeCode)){
      const index=stage>>1;
      for(let i=index;i>=0;i--){if(i!==index||(stage&1))free(regions[i],0xc);free(regions[i],0);}
    }
    throw error;
  }
}
