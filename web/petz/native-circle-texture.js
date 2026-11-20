import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';
import {NATIVE_TEXTURE_VTABLE} from './native-texture-images.js';
import {nativeDrawRecordSpan,spanInt,spanSetInt,spanPointer} from './native-draw-spans.js';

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
 const textureVirtual=(texture,slot,...args)=>world.invokeNativeTextureSurfaceVirtual===undefined?textures.invoke(texture,record(texture,4,[0]).field0,slot,...args):call('invokeNativeTextureSurfaceVirtual',texture,record(texture,4,[0]).field0,slot,...args);
 const FIELD={0:'field0',4:'field4',8:'field8',0xc:'fieldc'};
 // prepare's body over validated spans of the pen (64, pointers +10/+30), the
 // surface (0x20, pointer +0) and its own automatic bytes. A known texture's
 // +c and +10 virtuals read its descriptor directly; anything else uses the
 // same virtual call as prepare. 0xc results are read as field readers.
 function prepareSpans(surface,pen,size,outStride,output,P,S,Out){
  const read=(texture,slot)=>{
   if(world.invokeNativeTextureSurfaceVirtual===undefined){
    const T=nativeDrawRecordSpan(texture,4);
    if(T){
     const table=spanPointer(T,0);
     if((table===NATIVE_TEXTURE_VTABLE||table?.address===0x5ab550)&&T.length>=24){
      T.access();const data=T.data,at=T.offset;
      if(slot===0x10)return data.getInt32(at+20,true);
      spanSetInt(Out,0x14,data.getInt32(at+4,true));spanSetInt(Out,0x18,data.getInt32(at+8,true));spanSetInt(Out,0x1c,data.getInt32(at+12,true));spanSetInt(Out,0x20,data.getInt32(at+16,true));
      return o=>spanInt(Out,0x14+o);
     }
     if(slot===0x10)return textures.invoke(texture,table,slot);
     const r=record(textures.invoke(texture,table,slot,output),16);return o=>r[FIELD[o]];
    }
   }
   if(slot===0x10)return textureVirtual(texture,slot);
   const r=record(textureVirtual(texture,slot,output),16);return o=>r[FIELD[o]];
  };
  const texture=spanPointer(P,0x10),buffer=textureVirtual(texture,4);
  const stride=spanPointer(S,0)?.address===0x5aa34c?spanInt(S,0x1c):call('invokeNativeCircleTextureSurfaceVirtual',surface,spanPointer(S,0),0x10);
  outStride.field0=(read(texture,0x10)-Math.trunc(stride/3))|0;
  const extent=(spanInt(P,0xc)+size)|0;
  let r=read(texture,0xc),x=half(((r(8)-r(0))|0)-extent|0);r=read(texture,0xc);
  let y=half(((r(0xc)-r(4))|0)-extent|0);
  const anglePointer=spanPointer(P,0x30);
  if(anglePointer!==null&&anglePointer!==0){
   const A=nativeDrawRecordSpan(anglePointer,8),angles=A?null:record(anglePointer,8),angle=o=>A?spanInt(A,o):angles[FIELD[o]];
   if(angle(0)!==0||angle(4)!==0){
    const centerX=x,centerY=y,dx=Math.trunc(Math.imul(angle(0),extent)/128),dy=Math.trunc(Math.imul(angle(4),extent)/128);
    x=(x+dx)|0;y=(y+dy)|0;
    const period=offset=>{const T=nativeDrawRecordSpan(texture,0x138),owner=T?spanPointer(T,0x134):record(texture,0x138,[0x134]).field134,O=nativeDrawRecordSpan(owner,0x184);return O?spanInt(O,offset):record(owner,0x184)[`field${offset.toString(16)}`];};
    if(x<0){const step=period(0x17c);if(step<=0)fail('positive horizontal repeat period');do{x=(x+step)|0;}while(x<0);}
    r=read(texture,0xc);while(((x+extent)|0)>((r(8)-r(0))|0)){const step=period(0x17c);if(step<=0)fail('positive horizontal repeat period');x=(x-step)|0;r=read(texture,0xc);}
    if(y<0){const step=period(0x180);if(step<=0)fail('positive vertical repeat period');do{y=(y+step)|0;}while(y<0);}
    r=read(texture,0xc);while(((y+extent)|0)>((r(0xc)-r(4))|0)){const step=period(0x180);if(step<=0)fail('positive vertical repeat period');y=(y-step)|0;r=read(texture,0xc);}
    if(x!==((centerX+dx)|0)||y!==((centerY+dy)|0)){
     const live=spanPointer(P,0x30),L=nativeDrawRecordSpan(live,8),liveAngles=L?null:record(live,8);
     const ax=Math.trunc((((x-centerX)|0)<<7)/extent)|0;if(L)spanSetInt(L,0,ax);else liveAngles.field0=ax;
     const ay=Math.trunc((((y-centerY)|0)<<7)/extent)|0;if(L)spanSetInt(L,4,ay);else liveAngles.field4=ay;
    }
   }
  }
  const offset=(Math.imul(read(texture,0x10),y)+x)|0;
  const owner=nativeRuntimeMemoryFor(buffer);if(!owner)fail('actual texture pixels');
  return owner.bytes(buffer,offset);
 }
 function prepare(surface,pen,size,outStride){
  const memory=nativeRuntimeMemoryFor(surface);if(!memory)fail('shared surface');
  const raw=call('getNativeCircleTextureStackBytes',0x24);if(!(raw instanceof Uint8Array)||raw.length!==0x24)fail('actual36-byte automatic storage');
  return registered(surface,pen,size,outStride,memory,memory.registerStackStorage(raw));
 }
 // prepare after its automatic bytes are registered; also the checked
 // continuation of the Ballz drawing kernel (native-ballz-draw-kernel.js).
 function registered(surface,pen,size,outStride,memory,stack){
  const views=createNativeHeapRecordViews(memory,stack),output=views.record(0x14,16);
  try{
   const P=nativeDrawRecordSpan(pen,64),S=nativeDrawRecordSpan(surface,0x20),Out=nativeDrawRecordSpan(stack,0x24);
   if(P&&S&&Out){const result=prepareSpans(surface,pen,size,outStride,output,P,S,Out);memory.releaseStackStorage(stack);return result;}
   const p=record(pen,64,[0x10,0x30]),texture=p.field10,buffer=textureVirtual(texture,4),s=record(surface,0x20,[0]);
   const stride=s.field0?.address===0x5aa34c?s.field1c:call('invokeNativeCircleTextureSurfaceVirtual',surface,s.field0,0x10);
   outStride.field0=(textureVirtual(texture,0x10)-Math.trunc(stride/3))|0;
   const extent=(p.fieldc+size)|0;
   const bounds=()=>record(textureVirtual(texture,0xc,output),16);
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
   const offset=(Math.imul(textureVirtual(texture,0x10),y)+x)|0;
   const owner=nativeRuntimeMemoryFor(buffer);if(!owner)fail('actual texture pixels');
   const result=owner.bytes(buffer,offset);memory.releaseStackStorage(stack);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))memory.releaseStackStorage(stack);throw error;}
 }
 return {prepare,registered,hostServices:{prepareNativeFilledCircleTexture4643d0:prepare}};
}
