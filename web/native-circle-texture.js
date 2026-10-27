import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';

//4643d0..4645c5: locks the captured texture, centers the sampling window,
//wraps against its live repeat periods and rewrites both accumulated angles
//when either axis wraps. The caller owns the later texture+8 release.
// Private layout adapters only; native values and pointer targets stay live.
// Exact owner identity separates replacement allocations and automatic frames.
const recordAdapters=new WeakMap();
export function createNativeCircleTexture(world){
 const fail=n=>{throw new Error(`Native circle texture requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const r=world[name](...args);if(r?.then)fail(`synchronous ${name}`);return r;};
 const record=(raw,length,pointers=[])=>{const memory=nativeRuntimeMemoryFor(raw);if(!memory)fail('actual shared storage');const owner=memory.owner(raw),offset=memory.bytes(raw).byteOffset-owner.byteOffset;let cache=recordAdapters.get(owner);if(!cache){cache=new Map();recordAdapters.set(owner,cache);}const layout=`${offset}:${length}:${pointers.join(',')}`;let adapter=cache.get(layout);if(!adapter){const views=createNativeHeapRecordViews(memory,owner);for(const p of pointers)views.pointers.add(offset+p);adapter=views.record(offset,length);cache.set(layout,adapter);}return adapter;};
 const half=n=>((n-(n>>31))|0)>>1;
 const textures=createNativeTextureSurfaceVirtuals(world);
 function prepare(surface,pen,size,outStride){
  const memory=nativeRuntimeMemoryFor(surface);if(!memory)fail('shared surface');
  const raw=call('getNativeCircleTextureStackBytes',0x24);if(!(raw instanceof Uint8Array)||raw.length!==0x24)fail('actual36-byte automatic storage');
  const stack=memory.registerStackStorage(raw),views=createNativeHeapRecordViews(memory,stack),output=views.record(0x14,16);
  try{
   // Adapters never expire, so one lookup per prepare returns the same views.
   const p=record(pen,64,[0x10,0x30]),texture=p.field10,textureRecord=record(texture,4,[0]);
   const virtual=(slot,...args)=>world.invokeNativeTextureSurfaceVirtual===undefined?textures.invoke(texture,textureRecord.field0,slot,...args):call('invokeNativeTextureSurfaceVirtual',texture,textureRecord.field0,slot,...args);
   const buffer=virtual(4),s=record(surface,0x20,[0]);
   const stride=s.field0?.address===0x5aa34c?s.field1c:call('invokeNativeCircleTextureSurfaceVirtual',surface,s.field0,0x10);
   outStride.field0=(virtual(0x10)-Math.trunc(stride/3))|0;
   const extent=(p.fieldc+size)|0;
   // The rectangle virtual returns its output argument; other results are projected.
   const bounds=()=>{const r=virtual(0xc,output);return r===output?output:record(r,16);};
   let r=bounds(),x=half(((r.field8-r.field0)|0)-extent|0);r=bounds();
   let y=half(((r.fieldc-r.field4)|0)-extent|0);
   const anglePointer=p.field30;
   if(anglePointer!==null&&anglePointer!==0){
    const angles=record(anglePointer,8);
    if(angles.field0!==0||angles.field4!==0){
     const centerX=x,centerY=y,dx=Math.trunc(Math.imul(angles.field0,extent)/128),dy=Math.trunc(Math.imul(angles.field4,extent)/128);
     x=(x+dx)|0;y=(y+dy)|0;
     const period=offset=>{const owner=record(texture,0x138,[0x134]).field134;return record(owner,0x184)[`field${offset.toString(16)}`];};
     if(x<0){const step=period(0x17c);if(step<=0)fail('positive horizontal repeat period');do{x=(x+step)|0;}while(x<0);}
     r=bounds();while(((x+extent)|0)>((r.field8-r.field0)|0)){const step=period(0x17c);if(step<=0)fail('positive horizontal repeat period');x=(x-step)|0;r=bounds();}
     if(y<0){const step=period(0x180);if(step<=0)fail('positive vertical repeat period');do{y=(y+step)|0;}while(y<0);}
     r=bounds();while(((y+extent)|0)>((r.fieldc-r.field4)|0)){const step=period(0x180);if(step<=0)fail('positive vertical repeat period');y=(y-step)|0;r=bounds();}
     if(x!==((centerX+dx)|0)||y!==((centerY+dy)|0)){
      const liveAngles=record(p.field30,8);liveAngles.field0=Math.trunc((((x-centerX)|0)<<7)/extent)|0;liveAngles.field4=Math.trunc((((y-centerY)|0)<<7)/extent)|0;
     }
    }
   }
   const offset=(Math.imul(virtual(0x10),y)+x)|0;
   const owner=nativeRuntimeMemoryFor(buffer);if(!owner)fail('actual texture pixels');
   const result=owner.bytes(buffer,offset);memory.releaseStackStorage(stack);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(stack);throw error;}
 }
 return {prepare,hostServices:{prepareNativeFilledCircleTexture4643d0:prepare}};
}
