// WebAssembly pixel kernels (port performance addition). Presentation and
// capture loops only; each kernel gives the same bytes as the JS loop it
// replaces, and callers keep that loop for hosts without WebAssembly (or
// without SIMD for the SIMD kernel). The module is emitted here as bytes, so
// there is no build step and no .wasm file to serve.
//
// The module owns one non-shared memory used as scratch: a caller copies its
// input in at offsets it chooses from 0, runs a kernel and copies the output
// out before the next call. Native heap storage never lives here (every native
// allocation is its own ArrayBuffer; pointer DWORDs are tokens), so kernels take
// resolved byte offsets into this scratch only. reserve() may grow the memory,
// which detaches the old buffer; it returns fresh views each time.
const uleb=v=>{const o=[];do{let b=v&0x7f;v>>>=7;if(v)b|=0x80;o.push(b);}while(v);return o;};
const sleb=v=>{const o=[];for(;;){const b=v&0x7f;v>>=7;if((v===0&&!(b&0x40))||(v===-1&&(b&0x40))){o.push(b);return o;}o.push(b|0x80);}};
const name=s=>[...uleb(s.length),...[...s].map(c=>c.charCodeAt(0))];
const section=(id,body)=>[id,...uleb(body.length),...body];
// Instructions. get/set/tee take a local index; memory ops take (align, offset).
const get=i=>[0x20,i],set=i=>[0x21,i],tee=i=>[0x22,i],i32=v=>[0x41,...sleb(v)];
const load8=(o=0)=>[0x2d,0,...uleb(o)],load16=(o=0)=>[0x2f,1,...uleb(o)],store=(o=0)=>[0x36,2,...uleb(o)],store8=(o=0)=>[0x3a,0,...uleb(o)],store16=(o=0)=>[0x3b,1,...uleb(o)];
const block=[0x02,0x40],loop=[0x03,0x40],end=[0x0b],br=d=>[0x0c,d],brIf=d=>[0x0d,d],ifThen=[0x04,0x40],orElse=[0x05];
const eqz=[0x45],ne=[0x47],ltU=[0x49],add=[0x6a],sub=[0x6b],and=[0x71],or=[0x72],shl=[0x74],select=[0x1b];
const v128load=(o=0)=>[0xfd,0x00,0,...uleb(o)],v128store=(o=0)=>[0xfd,0x0b,0,...uleb(o)],v128const=bytes=>[0xfd,0x0c,...bytes],swizzle=[0xfd,0x0e],v128or=[0xfd,0x50];
const load64Zero=(o=0)=>[0xfd,0x5d,0,...uleb(o)],store64Lane=(o=0)=>[0xfd,0x5b,0,...uleb(o),0],i8x16ne=[0xfd,0x24],i16x8splat=[0xfd,0x10],extractI32=[0xfd,0x1b,0],bitselect=[0xfd,0x52];
const I32=0x7f,V128=0x7b;
// funcs: [{name, params, results, locals:[i32 count, v128 count], body}] -> module bytes (memory exported as "memory").
function moduleBytes(funcs,pages){
 const types=funcs.map(f=>[0x60,...uleb(f.params),...Array(f.params).fill(I32),...uleb(f.results),...Array(f.results).fill(I32)]);
 const exports=[...name('memory'),2,0,...funcs.flatMap((f,i)=>[...name(f.name),0,...uleb(i)])];
 const bodies=funcs.map(f=>{const groups=[[f.locals?.[0]??0,I32],[f.locals?.[1]??0,V128]].filter(([count])=>count);const b=[...uleb(groups.length),...groups.flatMap(([count,type])=>[...uleb(count),type]),...f.body,...end];return [...uleb(b.length),...b];});
 return new Uint8Array([0,0x61,0x73,0x6d,1,0,0,0,
  ...section(1,[...uleb(types.length),...types.flat()]),
  ...section(3,[...uleb(funcs.length),...funcs.map((_,i)=>i)]),
  ...section(5,[1,0,...uleb(pages)]),
  ...section(7,[...uleb(funcs.length+1),...exports]),
  ...section(10,[...uleb(bodies.length),...bodies.flat()])]);
}

// bgrToRgba(src,dst,n): n pixels of BGR bytes at src become the opaque RGBA
// bytes R,G,B,255 at dst (the display StretchBlt word 0xff000000|b<<16|g<<8|r
// stored little-endian). Locals: 0 src, 1 dst, 2 n.
const bgrToRgbaScalar=[...block,...loop,...get(2),...eqz,...brIf(1),
 ...get(1),...i32(0xff000000|0),...get(0),...load8(0),...i32(16),...shl,...or,...get(0),...load8(1),...i32(8),...shl,...or,...get(0),...load8(2),...or,...store(0),
 ...get(0),...i32(3),...add,...set(0),...get(1),...i32(4),...add,...set(1),...get(2),...i32(1),...sub,...set(2),...br(0),...end,...end];
// SIMD: four pixels per step (a 16-byte load of which 12 bytes are used, so
// the caller leaves 4 readable bytes after the input), then the scalar tail.
const bgrToRgbaSimd=[...block,...loop,...get(2),...i32(4),...ltU,...brIf(1),
 ...get(1),...get(0),...v128load(0),...v128const([2,1,0,16,5,4,3,16,8,7,6,16,11,10,9,16]),...swizzle,...v128const([0,0,0,255,0,0,0,255,0,0,0,255,0,0,0,255]),...v128or,...v128store(0),
 ...get(0),...i32(12),...add,...set(0),...get(1),...i32(16),...add,...set(1),...get(2),...i32(4),...sub,...set(2),...br(0),...end,...end,
 ...bgrToRgbaScalar];
// motionMask(current,previous,mask,owner,n,z) -> any: over n packed pixels,
// a pixel whose BGR bytes differ gets mask byte 1 and owner word z, otherwise
// mask byte 0 and its owner word unchanged. Returns nonzero when any pixel
// differed. Locals: 0 current, 1 previous, 2 mask, 3 owner, 4 n, 5 z, 6 any,
// 7 differs; SIMD also 8 per-pixel lanes, 9 z in every 16-bit lane.
const motionMaskScalar=[...block,...loop,...get(4),...eqz,...brIf(1),
 ...get(0),...load8(0),...get(1),...load8(0),...ne,...get(0),...load8(1),...get(1),...load8(1),...ne,...or,...get(0),...load8(2),...get(1),...load8(2),...ne,...or,...set(7),
 ...get(2),...get(7),...store8(0),...get(3),...get(5),...get(3),...load16(0),...get(7),...select,...store16(0),...get(6),...get(7),...or,...set(6),
 ...get(0),...i32(3),...add,...set(0),...get(1),...i32(3),...add,...set(1),...get(2),...i32(1),...add,...set(2),...get(3),...i32(2),...add,...set(3),...get(4),...i32(1),...sub,...set(4),...br(0),...end,...end,...get(6)];
// SIMD: four pixels per step (16-byte loads of which 12 bytes are used, so the
// caller leaves 4 readable bytes after both inputs), then the scalar tail.
const lanes=(...picks)=>[...picks,...Array(16-picks.length).fill(16)];
const motionMaskSimd=[...get(5),...i16x8splat,...set(9),
 ...block,...loop,...get(4),...i32(4),...ltU,...brIf(1),
 ...get(0),...v128load(0),...get(1),...v128load(0),...i8x16ne,...set(8),
 ...get(8),...v128const(lanes(0,3,6,9)),...swizzle,...get(8),...v128const(lanes(1,4,7,10)),...swizzle,...v128or,...get(8),...v128const(lanes(2,5,8,11)),...swizzle,...v128or,...set(8),
 ...get(2),...get(8),...extractI32,...tee(7),...i32(0x01010101),...and,...store(0),...get(6),...get(7),...or,...set(6),
 ...get(3),...get(9),...get(3),...load64Zero(0),...get(8),...v128const(lanes(0,0,1,1,2,2,3,3)),...swizzle,...bitselect,...store64Lane(0),
 ...get(0),...i32(12),...add,...set(0),...get(1),...i32(12),...add,...set(1),...get(2),...i32(4),...add,...set(2),...get(3),...i32(8),...add,...set(3),...get(4),...i32(4),...sub,...set(4),...br(0),...end,...end,
 ...motionMaskScalar];

const PAGE=65536;
function instantiate(simd){
 const bytes=moduleBytes([
  {name:'bgrToRgba',params:3,results:0,body:simd?bgrToRgbaSimd:bgrToRgbaScalar},
  {name:'motionMask',params:6,results:1,locals:[2,simd?2:0],body:simd?motionMaskSimd:motionMaskScalar}],32);
 return new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
}
// null when this host has no WebAssembly or its policy refuses to compile it
// (a page or worker whose script-src lacks 'wasm-unsafe-eval'); callers then
// run their JS loops. simd:false forces the scalar module; a host without SIMD
// gets it anyway.
export function createNativeWasmKernels({simd=true}={}){
 if(typeof WebAssembly!=='object'||typeof WebAssembly.Instance!=='function')return null;
 let k;try{k=instantiate(simd);}catch{if(!simd)return null;try{k=instantiate(false);simd=false;}catch{return null;}}
 const memory=k.memory;let views=null;
 // Views over at least size bytes of scratch (grown in whole pages).
 function reserve(size){
  if(size>memory.buffer.byteLength)memory.grow(Math.ceil((size-memory.buffer.byteLength)/PAGE));
  if(!views||views.u8.buffer!==memory.buffer)views={u8:new Uint8Array(memory.buffer),clamped:new Uint8ClampedArray(memory.buffer),u16:new Uint16Array(memory.buffer)};
  return views;
 }
 return {simd,reserve,bgrToRgba:k.bgrToRgba,motionMask:k.motionMask};
}
export const nativeWasmKernels=createNativeWasmKernels();
