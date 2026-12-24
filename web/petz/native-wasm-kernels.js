// WebAssembly pixel kernels (port performance addition). Display, capture
// and draw checks. Each kernel gives the same result as the JS loop it
// replaces, and callers keep that loop for hosts without WebAssembly. Source:
// wasm/native-wasm-kernels.ts (AssemblyScript); `npm run build:wasm` writes the
// committed native-wasm-kernels.wasm (SIMD) and native-wasm-kernels-scalar.wasm
// beside this file, so serving the game needs no build step.
//
// The display instance owns non-shared scratch memory. A caller copies its
// input in at offsets it chooses from 0 (the views below start at the module's
// scratch base), runs a kernel and copies the output out before the next call.
// Native heap storage never lives here (every native allocation is its own
// ArrayBuffer; pointer DWORDs are tokens), so kernels take resolved byte
// offsets into this scratch only. reserve() may grow the memory, which detaches
// the old buffer; it returns fresh views each time.
const FILES={simd:'./native-wasm-kernels.wasm',scalar:'./native-wasm-kernels-scalar.wasm'},PAGE=65536;
const TRIG_BYTES=(()=>{
 const round=v=>v<0?-Math.floor(-v+0.5):Math.floor(v+0.5);
 const table=new Uint16Array(514);
 for(let a=-128;a<=128;a++){
  const r=a*Math.PI/128;
  table[a+128]=round(Math.cos(r)*256)&65535;
  table[257+a+128]=round(Math.sin(r)*256)&65535;
 }
 return new Uint8Array(table.buffer);
})();
// One request per module. Streaming compile needs the application/wasm
// response type; otherwise the bytes are compiled from a copy of the response.
// Node reads file: URLs directly.
const displayRows=new WeakMap();
const motionScratch=new WeakMap();
// Tiny private bitmap clips can compare their few pixels in place. An adapter
// with a replaced kernel or reserve function still receives every call.
export function nativeMotionInput(adapter,pixels){
 const owned=motionScratch.get(adapter);
 return !!owned&&pixels.buffer!==owned.memory.buffer&&
  Object.getOwnPropertyDescriptor(adapter,'reserve')?.value===owned.reserve&&
  Object.getOwnPropertyDescriptor(adapter,'motionMask')?.value===owned.mask;
}
export function nativeMotionScratch(adapter,reserve,u8,u16,mask){
 const owned=motionScratch.get(adapter);
 return !!owned&&reserve===owned.reserve&&u8===owned.bytes&&u16===owned.words&&
  (mask??Object.getOwnPropertyDescriptor(adapter,'motionMask')?.value)===owned.mask;
}
// Delegated kernels keep each original row callback and receiver, including
// wrappers which spread a real native adapter and replace its converter.
export function nativeDisplayRows(adapter){
 const owned=displayRows.get(adapter);
 if(!owned)return null;
 return Object.getOwnPropertyDescriptor(adapter,'bgrToRgba')?.value===owned.single?owned.rows:null;
}
// A delegated converter or reserve can run user code and supply its own
// storage. Only the adapter that owns these unchanged methods can lend its
// current converted output to a synchronous native canvas writer.
export function nativeDisplayOutput(adapter,clamped,output,offset,length){
 const owned=displayRows.get(adapter);
 return !!owned&&owned.clamped===clamped&&ArrayBuffer.isView(output)&&Object.getPrototypeOf(output)===Uint8ClampedArray.prototype&&
  !Object.hasOwn(output,'buffer')&&!Object.hasOwn(output,'byteOffset')&&!Object.hasOwn(output,'length')&&
  output.length===length&&output.buffer===owned.memory.buffer&&
  output.byteOffset===clamped.byteOffset+offset&&
  Object.getOwnPropertyDescriptor(adapter,'reserve')?.value===owned.reserve&&
  Object.getOwnPropertyDescriptor(adapter,'aliasedCapacity')?.value===owned.capacity&&
  Object.getOwnPropertyDescriptor(adapter,'bgrToRgba')?.value===owned.single;
}
// Only the compiled code travels to a drawing worker. Its bitmap must
// survive unrelated reservations and growth of the display scratch.
export let nativeDrawModule=null;
let comparison;
function drawComparison(){
 if(!nativeDrawModule)return null;
 if(!comparison){
  try{
   const k=new WebAssembly.Instance(nativeDrawModule).exports,base=k.scratchBase();
   comparison={k,base,bytes:new Uint8Array(k.memory.buffer,base)};
  }catch{return null;}
 }
 return comparison;
}
// Keep static pixels and circle tables in one fixed instance per replica.
// The first page takes the current live bytes. Never hand the instance's
// backing buffer to postMessage: a subarray would clone the entire store.
export function createNativeDrawSnapshots(limit){
 if(!nativeDrawModule)return null;
 try{
  const k=new WebAssembly.Instance(nativeDrawModule).exports,base=k.scratchBase();
  const size=k.memory.buffer.byteLength;
  if(size>limit)return null;
  const bytes=new Uint8Array(k.memory.buffer,base);
  let end=PAGE;
  return {size,save(raw){
   const at=end,n=raw.length;
   if(n>PAGE||at+n>bytes.length)return null;
   bytes.set(raw,at);end+=n;
   return {
    copy:()=>bytes.slice(at,at+n),
    matches(live){
     if(live.length!==n)return false;
     bytes.set(live);
     return !!k.equalBytes(base,base+at,n);
    }
   };
  }};
 }catch{return null;}
}
export function nativeDrawBytesEqual(raw,copy){
 const scratch=drawComparison();
 if(!scratch)return null;
 const {k,base,bytes}=scratch,n=raw.length;
 if(n!==copy.length)return false;
 if(2*n>bytes.length)return null;
 bytes.set(raw);bytes.set(copy,n);
 return !!k.equalBytes(base,base+n,n);
}

// Pack the live ranges straight into the second half of the comparison.
// The worker's scanline buffer is cleared before use. Only its neighbours
// need to match. Never retain scratch across calls back into the game.
export function nativeDrawInputsEqual(input,views,layout,total,scan){
 if(!scan||total>input.byteLength)return null;
 const scratch=drawComparison();
 if(!scratch||2*total>scratch.bytes.length)return null;
 const {k,base,bytes}=scratch;
 bytes.set(new Uint8Array(input,0,total));
 let before=-1,after=-1;
 for(let i=0;i<views.length;i++){
  const j=4*i,at=layout[j+1],length=layout[j+3];
  if(views[i].byteLength!==length)return null;
  if(layout[j]===scan){before=at;after=at+length;}
  else bytes.set(views[i],total+at);
 }
 if(before<0||after>total)return null;
 return !!k.equalBytes(base,base+total,before)&&
        !!k.equalBytes(base+after,base+total+after,total-after);
}

async function instantiate(file){
 const url=new URL(file,import.meta.url);
 if(url.protocol==='file:'){const {readFile}=await import('node:fs/promises');return WebAssembly.instantiate(await readFile(url));}
 const response=await fetch(url);if(!response.ok)throw Error(`${url} ${response.status}`);
 const copy=response.clone();
 try{return await WebAssembly.instantiateStreaming(response);}
 catch{return WebAssembly.instantiate(await copy.arrayBuffer());}
}
// Resolves to null when this host has no WebAssembly, cannot load the module,
// or its policy refuses to compile it (a script-src without 'wasm-unsafe-eval');
// callers then run their JS loops. simd:false loads the scalar module; a host
// without SIMD gets it anyway.
export async function createNativeWasmKernels({simd=true}={}){
 if(typeof WebAssembly!=='object'||typeof WebAssembly.instantiate!=='function')return null;
 let k=null;
 for(const name of simd?['simd','scalar']:['scalar']){try{
  const {instance,module}=await instantiate(FILES[name]);
  k=instance.exports;simd=name==='simd';
  if(simd&&k.sameByte&&k.equalBytes)nativeDrawModule=module;
  break;
 }catch{}}
 if(!k)return null;
 const memory=k.memory,base=k.scratchBase(),motion={memory};let views=null;
 // Views over at least size bytes of scratch (grown in whole pages).
 function reserve(size){
  if(base+size>memory.buffer.byteLength)memory.grow(Math.ceil((base+size-memory.buffer.byteLength)/PAGE));
  if(!views||views.u8.buffer!==memory.buffer){
   const b=memory.buffer;views={u8:new Uint8Array(b,base),clamped:new Uint8ClampedArray(b,base),u16:new Uint16Array(b,base),i32:new Int32Array(b,base)};
   motion.bytes=views.u8;motion.words=views.u16;
   display.clamped=views.clamped;
  }
  return views;
 }
 // Inspect the current memory before reserve(), which can detach borrowed views.
 function aliasedCapacity(input,output){
  const buffer=memory.buffer;
  return input===buffer||output===buffer?buffer.byteLength-base:null;
 }
 const adapter={ready:true,simd,reserve,aliasedCapacity,
  bgrToRgba:(src,dst,n)=>k.bgrToRgba(base+src,base+dst,n),
  motionMask:(current,previous,mask,owner,n,z)=>k.motionMask(base+current,base+previous,base+mask,base+owner,n,z),
  blendRawFramePoints:typeof k.blendRawFramePoints==='function'?(sourceBytes,targetBytes,outputBytes,balls,cos,sin,hasAngle,xOffset,yOffset,zOffset,weight,otherWeight)=>{
   const span=balls*10,{u8}=reserve(span*3+16);
   u8.set(sourceBytes,0);u8.set(targetBytes,span);u8.set(outputBytes,span*2);
   k.blendRawFramePoints(base,base+span,base+span*2,balls,cos,sin,hasAngle,xOffset,yOffset,zOffset,weight,otherWeight);
   outputBytes.set(u8.subarray(span*2,span*3));
  }:null,
  diffRawFramePoints:typeof k.diffRawFramePoints==='function'?(sourceBytes,targetBytes,outputBytes,balls,noRotate)=>{
   const span=balls*10,trigAt=(span*3+15)&~15,{u8}=reserve(trigAt+TRIG_BYTES.length+16);
   u8.set(sourceBytes,0);u8.set(targetBytes,span);u8.set(outputBytes,span*2);u8.set(TRIG_BYTES,trigAt);
   k.diffRawFramePoints(base,base+span,base+span*2,base+trigAt,balls,noRotate);
   outputBytes.set(u8.subarray(span*2,span*3));
  }:null,
  shadeWeatherStormRect:typeof k.shadeWeatherStormRect==='function'?(pixelsOff,beforeOff,hasBefore,width,rows,pitch,termsOff)=>
   k.shadeWeatherStormRect(base+pixelsOff,base+beforeOff,hasBefore,width,rows,pitch,base+termsOff):null,
  shadeWeatherFogRect:typeof k.shadeWeatherFogRect==='function'?(pixelsOff,beforeOff,hasBefore,left,right,rows,pitch,alphasOff,cols,blue,green,red)=>
   k.shadeWeatherFogRect(base+pixelsOff,base+beforeOff,hasBefore,left,right,rows,pitch,base+alphasOff,cols,blue,green,red):null};
 const display={single:adapter.bgrToRgba,reserve,capacity:aliasedCapacity,memory,clamped:null,
  rows:typeof k.bgrRowsToRgba==='function'?(src,dst,width,height,pitch)=>k.bgrRowsToRgba(base+src,base+dst,width,height,pitch):null};
 displayRows.set(adapter,display);
 motion.reserve=reserve;motion.mask=adapter.motionMask;motionScratch.set(adapter,motion);
 return adapter;
}
// The shared kernels load in the background: a module worker that awaited them
// at import would install its message handler late and miss the page's first
// messages. Until (or unless) they load, ready is false and callers run their
// JS loops, which give the same bytes.
export const nativeWasmKernels={ready:false,simd:false,reserve:null,bgrToRgba:null,motionMask:null,blendRawFramePoints:null,diffRawFramePoints:null,shadeWeatherStormRect:null,shadeWeatherFogRect:null};
export const nativeWasmKernelsLoaded=createNativeWasmKernels().then(k=>{if(k){
 Object.assign(nativeWasmKernels,k);
 motionScratch.set(nativeWasmKernels,motionScratch.get(k));
 const rows=displayRows.get(k);if(rows)displayRows.set(nativeWasmKernels,rows);
}return k;});
