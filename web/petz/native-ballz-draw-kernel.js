import {allocateNativeAutomaticBytes,nativeRuntimeSpan,nativeRuntimeMemoryFor,nativeRuntimeByteDataView,nativeByteDataView,nativeRuntimeAttachments,NativeRuntimeView,nativeRuntimeHeldToken} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {nativeBallzAccessorsIntact} from './native-ballz-storage.js';
import {NATIVE_HEAD_FLAGS} from './native-base-ball-sizes.js';
import {createNativeBallzLineDrawing} from './native-ballz-line-drawing.js';
import {createNativeSurfaceLine} from './native-surface-line.js';
import {createNativeLineScanlines} from './native-line-scanlines.js';
import {createNativeTextureSurfaceVirtuals} from './native-texture-surface-virtuals.js';
import {NATIVE_TEXTURE_VTABLE,createNativeTextureImages} from './native-texture-images.js';
import {createNativeTextureStorage} from './native-texture-ownership.js';
import {createNativeRawMemory,NATIVE_RAW_MEMORY_VTABLE} from './native-raw-memory.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {nativeMemoryStorageSpan} from './native-memory-storage.js';
import {createNativeBallzPen} from './native-ballz-pen.js';
import {createNativeBallzPaint,writeNativePaintOffsets} from './native-ballz-paint.js';
import {rotateNativeAddedOffsetInPlace,rotateHeadPointInPlace,rotateNativeActorPointInPlace} from '../shared/texture-orientation.js';
import {createNativeSurfaceCircle} from './native-surface-circle.js';
import {createNativeFilledCircle} from './native-filled-circle.js';
import {createNativeThinCircle} from './native-thin-circle.js';
import {createNativeThickCircle} from './native-thick-circle.js';
import {createNativeCircleTexture} from './native-circle-texture.js';
import {createNativeClippedCircle} from './native-clipped-circle.js';
import {createNativeRotatedCircle} from './native-rotated-circle.js';
import {createNativeHighlightCircle} from './native-highlight-circle.js';
import {selectNativePartPalette,transparentNativeColor,drawNativeBgrEdge,fillNativePaletteSpan,copyNativeTextureSpan,copyNativeTextureSpanAt,nativeColorTableByte} from './native-palette-spans.js';
import {spanInt,spanByte,spanSetInt,spanSetByte,spanPointer} from './native-draw-spans.js';
import {nativeSignedRound} from './color-state.js';

// Ballz drawing kernel: the per-ball loop of 459140, the pen 458740, paint
// 458b70, the line routines 458e30/45a570/4684a0, the circle routines
// 467500/4657c0/465a70/466000/466920 with texture preparation 4643d0, and the
// texture lock and unlock 492410/492560, over storage views made once per pet draw.
//
// A draw gets a context (createNativeBallzDrawKernel) when its Ballz is a
// base allocation of the drawing heap whose decorating accessors are its own
// and whose Int32Array members are canonical. Each other storage object the
// draw reads gets one nativeRuntimeSpan per draw, made at its first use.
// Every access repeats what the checked code checks, but without records,
// factories or owner lookups:
// - the owner's freed flag (a freed owner takes the checked access, which
//   raises the same failure);
// - for projections, the backing the span was made with (another backing
//   takes the checked access), where the checked code reads through the
//   value; routines that project once per call re-make their spans at entry;
// - the value's own byte range (an access outside it takes the checked one);
// - for pointer words, that the heap's byte and pointer methods are its own.
// Calls, their arguments, the automatic frames and their bytes, pointer
// writes and random draws are those of the checked code, in the same order.
// Where a routine cannot take its kernel (a world hook is installed, or the
// heap's methods are replaced), it runs the checked module code instead.
const BALLZ_FIELDS=['field9a20','field184','field150','field9cc','fielda220','field10dc'];
const ints=v=>ArrayBuffer.isView(v)&&Object.getPrototypeOf(v)===Int32Array.prototype;
// Each module's checked readers and failure prefix.
function checked(prefix,bytes,plain=false){
 const fail=n=>{throw new Error(`${prefix} requires ${n}.`);};
 bytes??=p=>{const m=nativeRuntimeMemoryFor(p);if(!m)fail('shared storage');return m.bytes(p);};
 const data=plain?p=>nativeByteDataView(bytes(p)):p=>nativeRuntimeByteDataView(p)??nativeByteDataView(bytes(p));
 return {fail,bytes,data,i:(p,o)=>data(p).getInt32(o,true),w:(p,o)=>data(p).getInt16(o,true),b:(p,o)=>data(p).getUint8(o),ptr:(p,o)=>nativeRuntimeMemoryFor(p).readPointer(p,o)};
}
const DRAWING=checked('Native Ballz drawing'),LINES=checked('Native Ballz line drawing');
const SURFACE_LINE=checked('Native surface line',p=>{const m=nativeRuntimeMemoryFor(p);if(m)return m.bytes(p);if(p instanceof Uint8Array)return p;SURFACE_LINE.fail('explicit byte storage');});
const SURFACE_CIRCLE=checked('Native surface circle'),TEXTURE=checked('Native circle texture');
const FILLED=checked('Native filled circle',p=>{const m=nativeRuntimeMemoryFor(p);if(m)return m.bytes(p);if(p instanceof Uint8Array)return p;FILLED.fail('explicit byte storage');});
const bodyBytes=(C,p)=>nativeRuntimeMemoryFor(p)?.bytes(p)??(p instanceof Uint8Array?p:C.fail('byte storage'));
const THIN=checked('Native thin circle',p=>bodyBytes(THIN,p),true),THICK=checked('Native thick circle',p=>bodyBytes(THICK,p));
// The line modules' world calls: a function, called on world, not a promise.
const callIn=(C,world,n,...a)=>{if(typeof world[n]!=='function')C.fail(n);const r=world[n](...a);if(r?.then)C.fail(`synchronous ${n}`);return r;};
// callIn with no argument or one, without the argument array.
const callIn0=(C,world,n)=>{if(typeof world[n]!=='function')C.fail(n);const r=world[n]();if(r?.then)C.fail(`synchronous ${n}`);return r;};
const callIn1=(C,world,n,x)=>{if(typeof world[n]!=='function')C.fail(n);const r=world[n](x);if(r?.then)C.fail(`synchronous ${n}`);return r;};

const framePools=new WeakMap();
function framePoolOf(memory){
 let pool=framePools.get(memory);
 if(pool===undefined){
  pool={linePen:null,surfaceLine:null,ballzPen:null,filledCircle:null,thinCircle:null,thickCircle:null,circleTexture:null,clippedCircle:null};
  framePools.set(memory,pool);
 }
 return pool;
}
function returnFrames(K){
 const pool=K.pool;
 if(!pool)return;
 let f;
 if((f=K.releasedLinePen)&&f.access===FRAME&&f.life===FRAME_FREED){pool.linePen=f;K.releasedLinePen=null;}
 if((f=K.releasedSurfaceLine)&&f.access===FRAME&&f.life===FRAME_FREED){pool.surfaceLine=f;K.releasedSurfaceLine=null;}
 if((f=K.releasedBallzPen)&&f.access===FRAME&&f.life===FRAME_FREED){pool.ballzPen=f;K.releasedBallzPen=null;}
 if((f=K.releasedFilledCircle)&&f.access===FRAME&&f.life===FRAME_FREED){pool.filledCircle=f;K.releasedFilledCircle=null;}
 if((f=K.releasedThinCircle)&&f.access===FRAME&&f.life===FRAME_FREED){pool.thinCircle=f;K.releasedThinCircle=null;}
 if((f=K.releasedThickCircle)&&f.access===FRAME&&f.life===FRAME_FREED){pool.thickCircle=f;K.releasedThickCircle=null;}
 if((f=K.releasedCircleTexture)&&f.access===FRAME&&f.life===FRAME_FREED){pool.circleTexture=f;K.releasedCircleTexture=null;}
 if((f=K.releasedClippedCircle)&&f.access===FRAME&&f.life===FRAME_FREED){pool.clippedCircle=f;K.releasedClippedCircle=null;}
}

// stack is the coordinator's registered 0x294 automatic bytes.
export function createNativeBallzDrawKernel(world,memory,ballz,frame,destination,stack){
 const Z=nativeRuntimeSpan(ballz),S=nativeRuntimeSpan(stack);
 if(!Z||!S||Z.memory!==memory||Z.bytes!==ballz||ballz.byteOffset&3||S.bytes!==stack||nativeRuntimeMemoryFor(destination)!==memory||!nativeBallzAccessorsIntact(ballz,BALLZ_FIELDS))return null;
 const order=ballz.field9a20,active=ballz.field9cc,shade=ballz.fielda220;
 if(!ints(order)||!ints(active)||!ints(shade))return null;
 // The decorated BallFrameEx +544 accessor reads the frame's own pointer word.
 const F=nativeRuntimeSpan(frame),frameDirect=F!==null&&F.bytes===frame&&nativeBallzAccessorsIntact(frame,['field544']);
 // The coordinator's XColor at +40 as a record span (pointers +10, +30, +3c).
 const pen={memory:S.memory,access:S.access,life:S.life,data:S.data,bytes:S.bytes,offset:S.offset+0x40,length:0x40,
  resolvePointer:S.resolvePointer,direct:S.direct,backed:S.backed,held:S.held};
 return {world,memory,ballz,Z,S,pen,order,active,shade,frame,frameDirect,destination,spans:new Map(),
  v0:null,s0:null,v1:null,s1:null,v2:null,s2:null,v3:null,s3:null,
  winBytes:null,winBase:0,winSize:0,
  methods:[memory.bytes,memory.createByteAccess,memory.readPointer,memory.writePointer,memory.bindView],owner:memory.owner,
  pool:framePoolOf(memory),
  releasedLinePen:null,releasedSurfaceLine:null,releasedBallzPen:null,
  releasedFilledCircle:null,releasedThinCircle:null,releasedThickCircle:null,
  releasedCircleTexture:null,releasedClippedCircle:null,
  lineDrawing:null,surfaceLine:null,scan:null,textures:null,
  textureData:null,highlightCircle:null,bodies:null,images:null,raw:null,destruction:null,
  penModule:null,paintModule:null,clippedModule:null,circleModule:null,texture:null};
}
// The heap's methods are still the ones the context was made with (which
// nativeRuntimeSpan found to be its own).
const intact=K=>{const m=K.memory,a=K.methods;return m.bytes===a[0]&&m.createByteAccess===a[1]&&m.readPointer===a[2]&&m.writePointer===a[3]&&m.bindView===a[4];};
const PTR_NONE=Object.freeze([]),PTR_0=Object.freeze([0]),PTR_SURFACE=Object.freeze([0,0x94]),PTR_PEN=Object.freeze([0x10,0x30,0x3c]),PTR_134=Object.freeze([0x134]);
const TYPED_ARRAY=Object.getPrototypeOf(Uint8Array.prototype);
const typedOffset=Object.getOwnPropertyDescriptor(TYPED_ARRAY,'byteOffset').get;
const typedLength=Object.getOwnPropertyDescriptor(TYPED_ARRAY,'length').get;
const typedBuffer=Object.getOwnPropertyDescriptor(TYPED_ARRAY,'buffer').get;
const resizableBuffer=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'resizable')?.get;
const growableBuffer=typeof SharedArrayBuffer==='function'?Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype,'growable')?.get:undefined;
const dvProto=DataView.prototype,origGetI32=dvProto.getInt32,origSetI32=dvProto.setInt32;
const fixedView=v=>{
 if(!(v instanceof Uint8Array))return false;
 const buf=typedBuffer.call(v);
 return buf instanceof ArrayBuffer?!resizableBuffer?.call(buf):typeof SharedArrayBuffer==='function'&&buf instanceof SharedArrayBuffer&&!growableBuffer?.call(buf);
};
// The span of a base allocation, record or fixed Uint8Array view is also kept
// for later draws: nativeRuntimeSpan(value) makes an equal span while live.
const keptSpans=new WeakMap();
// K.spans.get(v) for the four values looked up last (v0..v3) is kept in K.
function spanOf(K,v){
 if(v===null||typeof v!=='object')return null;
 if(v===K.v0)return K.s0;
 if(v===K.v1){const s=K.s1;K.v1=K.v0;K.s1=K.s0;K.v0=v;K.s0=s;return s;}
 if(v===K.v2){const s=K.s2;K.v2=K.v1;K.s2=K.s1;K.v1=K.v0;K.s1=K.s0;K.v0=v;K.s0=s;return s;}
 if(v===K.v3){const s=K.s3;K.v3=K.v2;K.s3=K.s2;K.v2=K.v1;K.s2=K.s1;K.v1=K.v0;K.s1=K.s0;K.v0=v;K.s0=s;return s;}
 let s=K.spans.get(v);
 if(s===undefined){
  s=keptSpans.get(v);
  if(s===undefined||s.memory!==K.memory||s.life.freed||(s.backed&&v.backing!==s.held)){
   s=nativeRuntimeSpan(v);
   if(s!==null&&s.memory!==K.memory)s=null;
   if(s!==null&&(s.bytes===v||s.backed||fixedView(v)))keptSpans.set(v,s);
  }
  K.spans.set(v,s);
 }
 K.v3=K.v2;K.s3=K.s2;K.v2=K.v1;K.s2=K.s1;K.v1=K.v0;K.s1=K.s0;K.v0=v;K.s0=s;
 return s;
}
// A span for value as the checked code would project it now, or null.
function freshSpan(K,v){
 let s=spanOf(K,v);
 if(s!==null&&!s.life.freed&&(!s.backed||v.backing===s.held))return s;
 s=v!==null&&typeof v==='object'?nativeRuntimeSpan(v):null;if(s!==null&&s.memory!==K.memory)s=null;
 if(s!==null){
  K.spans.set(v,s);
  if(s.bytes===v||s.backed||fixedView(v))keptSpans.set(v,s);
  K.v0=v;K.s0=s;
 }
 return s;
}
const fInt=(F,o)=>{if(F.life.freed)F.access();return F.data.getInt32(F.offset+o,true);};
const fits=(s,v,o,n)=>s!==null&&!s.life.freed&&(!s.backed||v.backing===s.held)&&o>=0&&o+n<=s.length&&s.direct();
const fSetInt=(F,o,v)=>{if(F.life.freed)F.access();F.data.setInt32(F.offset+o,v,true);};
const fByte=(F,o)=>{if(F.life.freed)F.access();return F.data.getUint8(F.offset+o);};
const fSetByte=(F,o,v)=>{if(F.life.freed)F.access();F.data.setUint8(F.offset+o,v);};
const fPointer=(F,o)=>{
 if(F.life.freed)F.access();
 const a=F.offset+o,bytes=F.bytes;
 if(!(a&3)&&!(typedOffset.call(bytes)&3)&&a+4<=typedLength.call(bytes)&&F.direct())return F.resolvePointer(F.data.getUint32(a,true));
 return F.memory.readPointer(bytes,a);
};
const I=(K,C,v,o)=>{const s=spanOf(K,v);return fits(s,v,o,4)?s.data.getInt32(s.offset+o,true):C.i(v,o);};
const W=(K,C,v,o)=>{const s=spanOf(K,v);return fits(s,v,o,2)?s.data.getInt16(s.offset+o,true):C.w(v,o);};
const B=(K,C,v,o)=>{const s=spanOf(K,v);return fits(s,v,o,1)?s.bytes[s.offset+o]:C.b(v,o);};
// pointerWord: the token word P last read directly (undefined after a checked read).
let pointerWord;
const P=(K,C,v,o)=>{const s=spanOf(K,v);if(fits(s,v,o,4)){const a=s.offset+o;if(!(a&3)&&!(typedOffset.call(s.bytes)&3)){const w=s.data.getUint32(a,true);pointerWord=w;return s.resolvePointer(w);}}pointerWord=undefined;return C.ptr(v,o);};
// C.data(v) for a live heap view while the heap's bytes() is its own: a
// base allocation's own DataView, or one over the view's bytes (where the
// checked bytes(v) is the view itself, or a Uint8Array over its same range).
// Anything else is C.data(v) itself.
const viewOf=(K,C,v)=>{const s=spanOf(K,v);return s!==null&&!s.backed&&!s.life.freed&&K.memory.bytes===K.methods[0]?(s.bytes===v?s.data:nativeByteDataView(v)):C.data(v);};

// Automatic frames. The checked code registers each provider frame with the
// heap and releases it on return. A frame nothing else can reach stays the
// provider's own bytes, under a span marked by FRAME, and is registered only
// where the checked code lets it escape: a record over it, a pointer write
// the kernel cannot store as its token, a module, hook or fallback it is
// passed to, or an exception that leaves it live (the checked code leaves it
// registered and live; where it releases on a native error, so does this).
// The provider's bytes must then be fresh, as every provider's new array is:
// bytes the heap already registered (or that cannot carry its registration)
// take the checked registration, which fails where it failed. A callback
// cannot release such a frame early, as it can release a registered one.
const FRAME=()=>{throw new Error('Native runtime memory requires allocation that has not been freed.');};
// Private spans consult their current life at each access. Registration switches
// an escaped span to its heap allocation's mutable lifetime.
const FRAME_LIVE={freed:false},FRAME_FREED={freed:true};
// A frame's bytes read and written as its DataView would (little-endian, the
// same RangeError outside them) without the ArrayBuffer: a small new array
// keeps its bytes in the array, and making its buffer cost more than the
// frame's whole use.
// Its length is the frame's at registration, as a DataView's byteLength is.
class FrameBytes{
 constructor(bytes){this.bytes=bytes;this.n=bytes.length;}
 at(o,n){if(!(o>=0&&o+n<=this.n))throw new RangeError('Offset is outside the bounds of the DataView');}
 getUint8(o){this.at(o,1);return this.bytes[o];}
 setUint8(o,v){this.at(o,1);this.bytes[o]=v;}
 getInt16(o){this.at(o,2);const b=this.bytes;return (b[o]|b[o+1]<<8)<<16>>16;}
 getInt32(o){this.at(o,4);const b=this.bytes;return b[o]|b[o+1]<<8|b[o+2]<<16|b[o+3]<<24;}
 getUint32(o){return this.getInt32(o)>>>0;}
 setInt32(o,v){this.at(o,4);const b=this.bytes,x=v|0;b[o]=x;b[o+1]=x>>8;b[o+2]=x>>16;b[o+3]=x>>24;}
 setUint32(o,v){this.setInt32(o,v);}
}
const origFrameGetInt32=FrameBytes.prototype.getInt32;
function frameSpan(K,raw,register=false,released=null){
 if(register||!intact(K)||nativeRuntimeAttachments(raw)!==null||!Object.isExtensible(raw)){K.memory.registerStackStorage(raw);return nativeRuntimeSpan(raw);}
 // A completed private frame was checked out before clearing its bytes.
 // Registration and heap overrides above still take precedence on every reuse.
 if(released){released.life=FRAME_LIVE;if(!released.resolvePointer&&K.Z){released.resolvePointer=K.Z.resolvePointer;released.direct=K.Z.direct;}return released;}
 return {memory:K.memory,access:FRAME,life:FRAME_LIVE,data:new FrameBytes(raw),bytes:raw,offset:0,length:raw.length,
  resolvePointer:K.Z?.resolvePointer,direct:K.Z?.direct,backed:false,held:undefined};
}
// registerStackStorage(raw) where the checked code registered it: the span
// then follows the allocation's lifetime. Returns raw.
function escape(K,F,raw){
 if(F!==null&&F.access===FRAME&&!F.life.freed){
  K.memory.registerStackStorage(raw);const b=NativeRuntimeView.base(K.memory,raw);
  if(b!==null){F.access=b.access;F.life=b.life;}else F.access=()=>K.memory.bytes(raw);
 }
 return raw;
}
function frameRelease(K,F,raw){if(F.access===FRAME){F.life=FRAME_FREED;return;}K.memory.releaseStackStorage(raw);}
// The frame an exception leaves behind: released for a native error where
// the checked code releases it then (native), else as the checked code
// leaves it, registered and live.
function frameError(K,F,raw,error,native){
 if(F===null)return;
 if(native&&Number.isInteger(error?.nativeCode)){if(F.access!==FRAME)K.memory.releaseStackStorage(raw);else if(F.life.freed)FRAME();else F.life=FRAME_FREED;}
 else escape(K,F,raw);
}
// writePointer(raw,o,v) into the frame F: null, or a live base allocation
// whose token word the caller read (writePointer stores that token, and the
// frame holds no temporaries), is stored as the word.
function framePointer(K,F,raw,o,v,word){
 if(F.access===FRAME&&intact(K)){
  if(v===null||v===0){F.data.setUint32(o,0,true);return;}
  const s=word===undefined?null:spanOf(K,v);
  if(s!==null&&s.bytes===v&&!s.life.freed){F.data.setUint32(o,word,true);return;}
  // A live value of this heap whose allocation holds a token for its offset:
  // writePointer stores that token (pointerToken returns it before any other
  // step, a held token is never a temporary, and a fresh frame tracks none).
  if(typeof v==='object'&&spanOf(K,v)!==null){const token=nativeRuntimeHeldToken(v);if(token!==undefined){F.data.setUint32(o,token,true);return;}}
 }
 K.memory.writePointer(escape(K,F,raw),o,v);
}
// Ballz reads: its decorating accessors and direct bytes (a base allocation).
const zFreed=K=>K.Z.life.freed;
const zByte=(K,C,o)=>!zFreed(K)&&o>=0&&o<K.Z.length?K.Z.bytes[o]:C.b(K.ballz,o);
const zInt=(K,o)=>zFreed(K)?K.ballz[`field${o.toString(16)}`]:K.Z.data.getInt32(o,true);
const zModel=K=>zFreed(K)||K.memory.readPointer!==K.methods[2]?K.ballz.field184:K.Z.resolvePointer(K.Z.data.getUint32(0x184,true));
const zTextures=K=>zFreed(K)||K.memory.readPointer!==K.methods[2]?K.ballz.field10dc:K.Z.resolvePointer(K.Z.data.getUint32(0x10dc,true));
const zActive=K=>zFreed(K)?K.ballz.field9cc:K.active;
const zShade=K=>zFreed(K)?K.ballz.fielda220:K.shade;
const zOrder=K=>zFreed(K)?K.ballz.field9a20:K.order;
const framePoints=(K,C,frame)=>frame===K.frame&&K.frameDirect?P(K,C,frame,0x544):frame.field544;
const lineDrawing=K=>K.lineDrawing??=createNativeBallzLineDrawing(K.world);
const surfaceLine=K=>K.surfaceLine??=createNativeSurfaceLine(K.world);
const shadeColor=(color,value)=>{if(color<10||color>=150)return color;const band=Math.trunc((color-10)/10);return Math.max(band*10+10,Math.min(band*10+19,(color+value)|0));};

const directSpan=(K,v)=>{const s=spanOf(K,v);return s!==null&&!s.life.freed&&(!s.backed||v.backing===s.held)&&s.direct()?s:null;};
const half=n=>((n-(n>>31))|0)>>1;

// The 459140 ball loop after sorting. h holds the coordinator's live values:
// its automatic frame (raw/stack, views and records), callbacks and locals.
// Returns whether the clip effect ran.
export function drawNativeBallzKernelLoop(K,h){
 try{return drawNativeBallzKernelBody(K,h);}
 finally{returnFrames(K);}
}
function drawNativeBallzKernelBody(K,h){
 const {world,memory,ballz}=K,{actor,destination,state,frame,total,drawn,stack,views,pen,point,offset,lineFlags,call,invoke,effectDraw}=h,C=DRAWING;
 const S=K.S,sd=S.data,life=S.life,slots=views.pointers;
 const privateStack=sd.buffer instanceof ArrayBuffer,privateBallz=K.Z.data.buffer instanceof ArrayBuffer;
 const get=o=>{if(life.freed)S.access();return sd.getInt32(o,true);};
 const put=(o,v)=>{if(life.freed)S.access();if(slots.size!==0&&slots.has(o))memory.writePointer(stack,o,v);else sd.setInt32(o,v,true);};
 // Coordinator record offsets: offset +1c, point +2c, pen +40, rect +60, flags +94.
 const parts=world.nativePetPalettes?.parts;
 let effect=false,headStarted=false,headCount=0;
 for(let position=0;position<total;position++){
  const index=zOrder(K)[position];
  let model=zModel(K),ms=directSpan(K,model);
  if(parts)selectNativePartPalette(world,parts,parts.balls[index]);
  const catOff=0x74+index*4;
  const category=ms!==null&&catOff>=0&&catOff+4<=ms.length?ms.data.getInt32(ms.offset+catOff,true):C.i(model,catOff);
  const head=NATIVE_HEAD_FLAGS[category];if(head===undefined)C.fail('native head category');
  if(head){headCount++;
   if(!headStarted){headStarted=true;const r=P(K,C,P(K,C,state,0xe4),0x18);if(!(r===null||r===0)){invoke(actor,r,0x70,destination,1);model=null;}}
   if(model===null||!privateBallz){model=zModel(K);ms=directSpan(K,model);}
   const hCount=ms!==null&&0x74<=ms.length?ms.data.getInt32(ms.offset+0x70,true):C.i(model,0x70);
   if(headCount===hCount){const r=P(K,C,P(K,C,state,0xe4),0x18);if(!(r===null||r===0)){invoke(actor,r,0x70,destination,2);model=null;}}
  }
  const base=zInt(K,0x150);if(index>=base&&zActive(K)[index-base]<=0)continue;
  if(model===null||!privateBallz){model=zModel(K);ms=directSpan(K,model);}
  let iris,skipEye,attached;
  if(ms!==null&&0x8b0<=ms.length&&0x35cc+index>=0&&0x35cc+index<ms.length){
   const md=ms.data,mo=ms.offset;
   iris=index===md.getInt32(mo+0x8a0,true)||index===md.getInt32(mo+0x8a4,true);
   skipEye=index===md.getInt32(mo+0x8a8,true)||index===md.getInt32(mo+0x8ac,true);
   attached=ms.bytes[mo+0x35cc+index];
  }else{
   iris=index===I(K,C,model,0x8a0)||index===I(K,C,model,0x8a4);
   skipEye=index===I(K,C,model,0x8a8)||index===I(K,C,model,0x8ac);
   attached=skipEye?0:B(K,C,model,0x35cc+index);
  }
  if(skipEye)continue;
  if(attached){const r=resourceAt(K,C,h,state,index);if(!(r===null||r===0))invoke(actor,r,0x70,destination,0);continue;}
  const radius=W(K,C,frame,0x144+index*2);
  if(radius<=0||(ms!==null&&catOff>=0&&catOff+4<=ms.length?ms.data.getInt32(ms.offset+catOff,true):C.i(model,catOff))===14)continue;
  if(B(K,C,state,0xe8)&&!effect&&W(K,C,framePoints(K,C,frame),index*10+4)<((I(K,C,state,0xec)+I(K,C,state,0x100))|0)){effect=true;effectDraw();model=null;}
  const points=framePoints(K,C,frame),ps=directSpan(K,points),pOff=index*10;
  const wx=ps!==null&&pOff>=0&&pOff+2<=ps.length?ps.data.getInt16(ps.offset+pOff,true):C.w(points,pOff);
  const wy=ps!==null&&pOff+2>=0&&pOff+4<=ps.length?ps.data.getInt16(ps.offset+pOff+2,true):C.w(points,pOff+2);
  const px=(get(0x1c)+wx)|0,py=(get(0x20)+wy)|0;
  put(0x2c,px);put(0x30,py);
  if(privateStack&&slots.size===0){
   put(0x60,(px-radius)|0);put(0x64,(py-radius)|0);put(0x68,(px+radius)|0);put(0x6c,(py+radius)|0);
  }else{
   put(0x60,(get(0x2c)-radius)|0);put(0x64,(get(0x30)-radius)|0);put(0x68,(get(0x2c)+radius)|0);put(0x6c,(get(0x30)+radius)|0);
  }
  if(model===null||!privateBallz){model=zModel(K);ms=directSpan(K,model);}
  const lineOff=0x87d4+index*40;
  if((ms!==null&&lineOff>=0&&lineOff+4<=ms.length?ms.data.getInt32(ms.offset+lineOff,true):C.i(model,lineOff))>0){
   if(world.drawNativeBallzLines458e30===undefined)lines(K,h,index);else call('drawNativeBallzLines458e30',actor,ballz,destination,state,frame,lineFlags,index,offset);
   model=null;
  }
  const expansion=I(K,C,state,0x78);if(expansion&&iris){put(0x60,(get(0x60)-expansion)|0);put(0x64,(get(0x64)-expansion)|0);put(0x68,(get(0x68)+expansion)|0);put(0x6c,(get(0x6c)+expansion)|0);}
  if(model===null||!privateBallz){model=zModel(K);ms=directSpan(K,model);}
  const idx4=index*4;
  if(ms!==null&&idx4>=0&&0x1da70+idx4+4<=ms.length){
   const md=ms.data,mo=ms.offset;
   put(0x5c,md.getInt32(mo+0xefd4+idx4,true));
   let color=md.getInt32(mo+0xd7d4+idx4,true);
   if(!iris){const shade=zShade(K)[index];if(color>=10&&color<150){const band=Math.trunc((color-10)/10);color=Math.max(band*10+10,Math.min(band*10+19,(color+shade)|0));}}
   put(0x44,color);
   if(!privateBallz){model=zModel(K);ms=directSpan(K,model);}
   if(privateBallz){
    put(0x48,md.getInt32(mo+0xe7d4+idx4,true));
    put(0x4c,(md.getInt32(mo+0x1da70+idx4,true)+md.getInt32(mo+0x1ca70+idx4,true))|0);
   }else{
    put(0x48,I(K,C,model,0xe7d4+idx4));
    put(0x4c,(I(K,C,model,0x1da70+idx4)+I(K,C,model,0x1ca70+idx4))|0);
   }
  }else{
   put(0x5c,I(K,C,model,0xefd4+idx4));let color=I(K,C,model,0xd7d4+idx4);
   if(!iris){const shade=zShade(K)[index];if(color>=10&&color<150){const band=Math.trunc((color-10)/10);color=Math.max(band*10+10,Math.min(band*10+19,(color+shade)|0));}}
   put(0x44,color);model=zModel(K);put(0x48,I(K,C,model,0xe7d4+idx4));put(0x4c,(I(K,C,model,0x1da70+idx4)+I(K,C,model,0x1ca70+idx4))|0);
  }
  if(world.prepareNativeBallzPen458740===undefined)penPrepare(K,h,index);else call('prepareNativeBallzPen458740',actor,ballz,pen,state,frame,index);
  if(B(K,C,call('getShell'),4))pen.field10=0;
  const rendered=world.drawNativeSurfaceCircle467500===undefined?circle(K,destination,pen,K.pen):call('drawNativeSurfaceCircle467500',destination,pen);
  model=null;
  if(Number(rendered)&255){
   model=zModel(K);ms=directSpan(K,model);
   const paintOff=0x8e8+index*20;
   if((ms!==null&&paintOff>=0&&paintOff+4<=ms.length?ms.data.getInt32(ms.offset+paintOff,true):C.i(model,paintOff))>0){
    if(world.drawNativeBallzPaint458b70===undefined)paint(K,h,index);else h.paint(index);
    model=null;
   }
   if(iris){call('drawNativeBallzIris459ba0',actor,ballz,destination,frame,state,index,pen,radius,point);model=null;}
   if(model===null||!privateBallz){model=zModel(K);ms=directSpan(K,model);}
   const whiskOff=0x100d4+index*12;
   if((ms!==null&&whiskOff>=0&&whiskOff+4<=ms.length?ms.data.getInt32(ms.offset+whiskOff,true):C.i(model,whiskOff))>0){
    call('drawNativeBallzWhiskers458f00',actor,ballz,destination,state,frame,index,offset);
    model=null;
   }
  }
  drawn[index]=1;
  const r=resourceAt(K,C,h,state,index);if(!(r===null||r===0)){invoke(actor,r,0x70,destination,0);model=null;}
  if(model===null||!privateBallz){model=zModel(K);ms=directSpan(K,model);}
  const postOff=0x87f8+index*40;
  const postFlag=ms!==null&&postOff>=0&&postOff<ms.length?ms.bytes[ms.offset+postOff]:C.b(model,postOff);
  if(postFlag&&(ms!==null&&lineOff>=0&&lineOff+4<=ms.length?ms.data.getInt32(ms.offset+lineOff,true):C.i(model,lineOff))>0){
   if(world.drawNativeBallzLines458e30===undefined)lines(K,h,index);else call('drawNativeBallzLines458e30',actor,ballz,destination,state,frame,lineFlags,index,offset);
  }
 }
 return effect;
}

// 458e30 over the coordinator's line flags (+94) and offset (+1c).
function lines(K,h,index){
 const {world}=K,C=LINES;
 if(B(K,C,callIn0(C,world,'getShell'),5)||zByte(K,C,0x9c8))return;
 const S=K.S,privateBallz=K.Z.data.buffer instanceof ArrayBuffer;
 const list=index*40+0x87d4;
 let model=zModel(K),ms=directSpan(K,model);
 let cursor=(ms!==null&&list>=0&&list+4<=ms.length?ms.data.getInt32(ms.offset+list,true):C.i(model,list))-1;
 for(;cursor>=0;cursor--){
  if(model===null||!privateBallz){model=zModel(K);ms=directSpan(K,model);}
  const idOff=list+4+cursor,id=ms!==null&&idOff>=0&&idOff<ms.length?ms.bytes[ms.offset+idOff]:C.b(model,idOff),row=id*40+0x37d4;
  if(S.life.freed)S.access();
  if(S.bytes[0x94+id])continue;
  const fOff=row+0x24,flag=ms!==null&&fOff>=0&&fOff<ms.length?ms.bytes[ms.offset+fOff]:C.b(model,fOff);
  if(flag){
   const b0=ms!==null&&row>=0&&row+4<=ms.length?ms.data.getInt32(ms.offset+row,true):C.i(model,row);
   if(!zByte(K,C,0x9014+b0))continue;
   const b1=ms!==null&&row+4>=0&&row+8<=ms.length?ms.data.getInt32(ms.offset+row+4,true):C.i(model,row+4);
   if(!zByte(K,C,0x9014+b1))continue;
  }
  const parts=world.nativePetPalettes?.parts;
  if(parts)selectNativePartPalette(world,parts,parts.lines[id]);
  line(K,h,id);
  model=null;
  if(parts)selectNativePartPalette(world,parts,parts.balls[index]);
  if(S.life.freed)S.access();S.bytes[0x94+id]=1;
 }
}
// 45a570: the line pen at +4 of its own 64 automatic bytes (pointer +10 at +14).
const linePenStackArgs=Object.freeze([0x40]);
function line(K,h,index){
 const {world,memory,ballz}=K,C=LINES,{destination,frame,offset}=h;
 const model=zModel(K),ms=directSpan(K,model),row=index*40+0x37d4;
 const first=ms!==null&&row>=0&&row+4<=ms.length?ms.data.getInt32(ms.offset+row,true):C.i(model,row);
 const second=ms!==null&&row+4>=0&&row+8<=ms.length?ms.data.getInt32(ms.offset+row+4,true):C.i(model,row+4);
 const style=ms!==null&&0x322c<=ms.length?ms.data.getInt32(ms.offset+0x3228,true):C.i(model,0x3228);
 if(typeof world.getNativeBallzLineDrawingStackBytes!=='function')C.fail('getNativeBallzLineDrawingStackBytes');
 const provide=world.getNativeBallzLineDrawingStackBytes,freshPen=provide===allocateNativeAutomaticBytes;
 let raw,released;
 if(freshPen){
  released=K.releasedLinePen;
  if(released)K.releasedLinePen=undefined;
  else if(K.pool&&K.pool.linePen){released=K.pool.linePen;K.pool.linePen=null;}
  if(released){raw=released.bytes;raw.fill(0);}
  else raw=Reflect.apply(provide,world,linePenStackArgs);
 }else raw=Reflect.apply(provide,world,linePenStackArgs);
 if(raw?.then)C.fail('synchronous getNativeBallzLineDrawingStackBytes');
 if(!(raw instanceof Uint8Array)||raw.length!==0x40)C.fail('explicit64-byte stack');
 const Q=frameSpan(K,raw,false,released);
 if(Q===null)return lineDrawing(K).registered(ballz,destination,frame,offset,model,row,first,second,style,memory,raw);
 try{
  lineBody(K,h,Q,raw,model,row,first,second,style);
 }catch(error){frameError(K,Q,raw,error,false);throw error;}
 finally{
  if(freshPen&&Q.access===FRAME&&Q.life===FRAME_FREED)K.releasedLinePen=Q;
 }
}
function lineBody(K,h,Q,raw,model,row,first,second,style){
 const {world,memory}=K,C=LINES,{destination,frame}=h,S=K.S;
 const privateQ=Q.access===FRAME&&raw.buffer instanceof ArrayBuffer;
 // The pen is Q's bytes from +4 (its fields below are pen offsets plus 4):
 // texture pointer slot +14 and flag byte +1c. No closures are made per line.
 fSetInt(Q,4,style);fSetInt(Q,8,244);fSetInt(Q,0xc,244);fSetInt(Q,0x10,0);framePointer(K,Q,raw,0x14,null);fSetInt(Q,0x18,0);fSetByte(Q,0x1c,0);
 const base=zInt(K,0x150);
 if((first>=base&&zActive(K)[first-base]<=0)||(second>=base&&zActive(K)[second-base]<=0)){frameRelease(K,Q,raw);return;}
 const colors=zModel(K),cs=directSpan(K,colors),fs=directSpan(K,frame);
 const c1Off=0x35cc+first,c2Off=0x35cc+second,r1Off=0x144+first*2,r2Off=0x144+second*2;
 const hidden1=cs!==null&&c1Off>=0&&c1Off<cs.length?cs.bytes[cs.offset+c1Off]:C.b(colors,c1Off);
 if(hidden1){frameRelease(K,Q,raw);return;}
 const hidden2=cs!==null&&c2Off>=0&&c2Off<cs.length?cs.bytes[cs.offset+c2Off]:C.b(colors,c2Off);
 if(hidden2){frameRelease(K,Q,raw);return;}
 const rad1=fs!==null&&r1Off>=0&&r1Off+2<=fs.length?fs.data.getInt16(fs.offset+r1Off,true):C.w(frame,r1Off);
 if(rad1<=0){frameRelease(K,Q,raw);return;}
 const rad2=fs!==null&&r2Off>=0&&r2Off+2<=fs.length?fs.data.getInt16(fs.offset+r2Off,true):C.w(frame,r2Off);
 if(rad2<=0){frameRelease(K,Q,raw);return;}
 const points=framePoints(K,C,frame),ps=directSpan(K,points),p1=first*10,p2=second*10;
 const x=offsetInt(S,0);
 const x1=(x+(ps!==null&&p1>=0&&p1+2<=ps.length?ps.data.getInt16(ps.offset+p1,true):C.w(points,p1))-1)|0;fSetInt(Q,0x20,x1);
 const y=offsetInt(S,4);
 const y1=(y+(ps!==null&&p1+2>=0&&p1+4<=ps.length?ps.data.getInt16(ps.offset+p1+2,true):C.w(points,p1+2))-1)|0;fSetInt(Q,0x24,y1);
 const x2=(x+(ps!==null&&p2>=0&&p2+2<=ps.length?ps.data.getInt16(ps.offset+p2,true):C.w(points,p2))-1)|0;fSetInt(Q,0x28,x2);
 const y2=(y+(ps!==null&&p2+2>=0&&p2+4<=ps.length?ps.data.getInt16(ps.offset+p2+2,true):C.w(points,p2+2))-1)|0;fSetInt(Q,0x2c,y2);
 if(privateQ?(x1===x2&&y1===y2):(fInt(Q,0x20)===fInt(Q,0x28)&&fInt(Q,0x24)===fInt(Q,0x2c))){frameRelease(K,Q,raw);return;}
 const dRad1=fs!==null&&fs.data.buffer instanceof ArrayBuffer?rad1:W(K,C,frame,r1Off);
 const dRad2=fs!==null&&fs.data.buffer instanceof ArrayBuffer?rad2:W(K,C,frame,r2Off);
 const diameter1=Math.min(dRad1*2-1,127),diameter2=Math.min(dRad2*2-1,127);
 const ms=colors===model?cs:directSpan(K,model);
 const mW1=ms!==null&&row+0xc>=0&&row+0x10<=ms.length?ms.data.getInt32(ms.offset+row+0xc,true):C.i(model,row+0xc);
 const mW2=ms!==null&&row+0x10>=0&&row+0x14<=ms.length?ms.data.getInt32(ms.offset+row+0x10,true):C.i(model,row+0x10);
 const width1=Math.trunc(Math.imul(mW1,diameter1)/100),width2=Math.trunc(Math.imul(mW2,diameter2)/100);
 if(width1<1&&width2<1){frameRelease(K,Q,raw);return;}
 fSetInt(Q,0x30,Math.max(width1,1));fSetInt(Q,0x34,Math.max(width2,1));
 let color=ms!==null&&row+0x14>=0&&row+0x18<=ms.length?ms.data.getInt32(ms.offset+row+0x14,true):C.i(model,row+0x14);
 fSetInt(Q,8,color);
 fSetInt(Q,0xc,ms!==null&&row+0x18>=0&&row+0x1c<=ms.length?ms.data.getInt32(ms.offset+row+0x18,true):C.i(model,row+0x18));
 fSetInt(Q,0x38,ms!==null&&row+0x1c>=0&&row+0x20<=ms.length?ms.data.getInt32(ms.offset+row+0x1c,true):C.i(model,row+0x1c));
 fSetInt(Q,0x3c,ms!==null&&row+0x20>=0&&row+0x24<=ms.length?ms.data.getInt32(ms.offset+row+0x20,true):C.i(model,row+0x20));
 if(!privateQ)color=fInt(Q,8);
 if(color>=0&&!zByte(K,C,0x78e9+first)&&!zByte(K,C,0x78e9+second))fSetInt(Q,8,shadeColor(color,Math.trunc(((zShade(K)[second]+zShade(K)[first])|0)/2)));
 else{
  const selected=color===-1?first:second,selOff=0xd7d4+selected*4;
  const selColor=cs!==null&&selOff>=0&&selOff+4<=cs.length?cs.data.getInt32(cs.offset+selOff,true):C.i(colors,selOff);
  let shaded=shadeColor(selColor,Math.trunc(((zShade(K)[second]+zShade(K)[first])|0)/2));
  fSetInt(Q,8,shaded);
  const texture=P(K,C,zTextures(K),selected*4),word=pointerWord;
  if(!privateQ)shaded=fInt(Q,8);
  if(!(texture===null||texture===0)&&shaded>=10&&shaded<150){
   if(world.recolorNativeBallzLineTexture492360===undefined)recolor(K,texture,shaded);
   else callIn(C,world,'recolorNativeBallzLineTexture492360',texture,privateQ?shaded:fInt(Q,8));
   framePointer(K,Q,raw,0x14,texture,word);
   const ts=directSpan(K,texture);
   const t140=ts!==null&&0x144<=ts.length?ts.data.getInt32(ts.offset+0x140,true):C.i(texture,0x140);
   const t120=ts!==null&&0x124<=ts.length?ts.data.getInt32(ts.offset+0x120,true):C.i(texture,0x120);
   let value=Math.imul((t140+1)|0,10);if(t120<0)value=(value-10)|0;
   fSetInt(Q,0x18,value);
   const t120b=ts!==null&&0x124<=ts.length&&ts.data.buffer instanceof ArrayBuffer&&ts.data.buffer!==raw.buffer?t120:I(K,C,texture,0x120);
   fSetByte(Q,0x1c,Number(t120b>=0));
  }else{framePointer(K,Q,raw,0x14,null);fSetInt(Q,0x18,0);fSetByte(Q,0x1c,0);}
 }
 fSetInt(Q,0x10,I(K,C,model,row+8));if(B(K,C,callIn0(C,world,'getShell'),4))framePointer(K,Q,raw,0x14,null);
 if(world.drawNativeSurfaceLine4684a0===undefined)surface(K,destination,raw,Q);else callIn(C,world,'drawNativeSurfaceLine4684a0',destination,penRecord(memory,escape(K,Q,raw)));frameRelease(K,Q,raw);
}
// The coordinator's offset record (+1c of its automatic bytes S).
const offsetInt=(S,o)=>{if(S.life.freed)S.access();return S.data.getInt32(0x1c+o,true);};
const penRecord=(memory,stack)=>{const views=createNativeHeapRecordViews(memory,stack);views.pointers.add(0x14);return views.record(4,0x3c,{bytes:[0x18]});};
// 492360 texture recoloring (+13c shade, +140 band).
function recolor(K,texture,color){
 const C=LINES,s=spanOf(K,texture),set=(o,v)=>{if(fits(s,texture,o,4))s.data.setInt32(s.offset+o,v,true);else C.data(texture).setInt32(o,v,true);};
 if(color<10||color>=150){set(0x13c,-1);set(0x140,-1);return;}
 const band=B(K,C,texture,0x11c)?Math.trunc((color-10)/10):0;set(0x140,band);set(0x13c,(color-10)%10);
}

// 4684a0 for the line pen at +4 of L, the line's automatic bytes.
const CX=[0,8,0x10,0x18],CY=[4,0xc,0x14,0x1c];
const surfaceLineStackArgs=Object.freeze([0x94]);
function surface(K,destination,lineStack,L){
 const {world,memory}=K,C=SURFACE_LINE;
 if(typeof world.getNativeSurfaceLineStackBytes!=='function')C.fail('getNativeSurfaceLineStackBytes');
 const provide=world.getNativeSurfaceLineStackBytes,freshPolygon=provide===allocateNativeAutomaticBytes;
 let raw,released;
 if(freshPolygon){
  released=K.releasedSurfaceLine;
  if(released)K.releasedSurfaceLine=undefined;
  else if(K.pool&&K.pool.surfaceLine){released=K.pool.surfaceLine;K.pool.surfaceLine=null;}
  if(released){raw=released.bytes;raw.fill(0);}
  else raw=Reflect.apply(provide,world,surfaceLineStackArgs);
 }else raw=Reflect.apply(provide,world,surfaceLineStackArgs);
 if(raw?.then)C.fail('synchronous getNativeSurfaceLineStackBytes');
 if(!(raw instanceof Uint8Array)||raw.length!==0x94)C.fail('explicit148-byte stack');
 const Q=frameSpan(K,raw,false,released),S=freshSpan(K,destination);
 if(S===null||S.offset+0x1c>typedLength.call(S.bytes)||L.life.freed||!intact(K)||Q===null){escape(K,Q,raw);return surfaceLine(K).registered(destination,penRecord(memory,escape(K,L,lineStack)),memory,raw);}
 try{
  surfaceBody(K,destination,raw,Q,S,L,freshPolygon);
 }catch(error){frameError(K,Q,raw,error,false);throw error;}
 finally{
  // Escaped and diagnostic frames retain their original heap identity. Only
  // this body's successfully released, unregistered default bytes can recur.
  if(freshPolygon&&Q.access===FRAME&&Q.life===FRAME_FREED)K.releasedSurfaceLine=Q;
 }
}
function surfaceBody(K,destination,raw,Q,S,L,freshPolygon){
 const {world}=K,C=SURFACE_LINE,bytes=C.bytes;
 // The polygon (Q+34: corners +0..+1c, bounds +20..+2c, thickness +30) is
 // kept in locals: until the polygon call or the bounds adjustment no calls
 // run and only these words and the pen's clamped +c are written, so each
 // word is read once and stored where the checked code stores it (a
 // rounding failure leaves the same bytes).
 const thickness=Math.max(0,Math.min(7,fInt(L,4+0xc)));fSetInt(L,4+0xc,thickness);
 const x1=fInt(L,4+0x1c),y1=fInt(L,4+0x20),x2=fInt(L,4+0x24),y2=fInt(L,4+0x28);
 let q0=x1,q4=y1,q8=x1,qc=y1,q10=x2,q14=y2,q18=x2,q1c=y2;
 fSetInt(Q,0x34+0,q0);fSetInt(Q,0x34+8,q8);fSetInt(Q,0x34+4,q4);fSetInt(Q,0x34+0xc,qc);fSetInt(Q,0x34+0x10,q10);fSetInt(Q,0x34+0x18,q18);fSetInt(Q,0x34+0x14,q14);fSetInt(Q,0x34+0x1c,q1c);
 // The default private frame starts zeroed on both allocation and reuse.
 if(!freshPolygon||Q.access!==FRAME){
  fSetInt(Q,0x34+0x20,0);fSetInt(Q,0x34+0x24,0);fSetInt(Q,0x34+0x28,0);fSetInt(Q,0x34+0x2c,0);
 }
 fSetInt(Q,0x34+0x30,thickness);
 const dx=(x1-x2)|0,dy=(y2-y1)|0,length=2*Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);
 const w1=fInt(L,4+0x2c),ax=nativeSignedRound(Math.imul((w1-1)|0,dx)/length),ay=nativeSignedRound(Math.imul((w1-1)|0,dy)/length);
 q0=(q0-ay)|0;q4=(q4-ax)|0;q8=(q8+ay)|0;qc=(qc+ax)|0;fSetInt(Q,0x34+0,q0);fSetInt(Q,0x34+4,q4);fSetInt(Q,0x34+8,q8);fSetInt(Q,0x34+0xc,qc);
 // A uniform-width pen uses the same perpendicular offset at both ends.
 // Read the second width after the first corner stores, as for a tapered pen.
 const w2=fInt(L,4+0x30);
 let bx=ax,by=ay;
 if(w2!==w1){
  bx=nativeSignedRound(Math.imul((w2-1)|0,dx)/length);
  by=nativeSignedRound(Math.imul((w2-1)|0,dy)/length);
 }
 q10=(q10+by)|0;q14=(q14+bx)|0;q18=(q18-by)|0;q1c=(q1c-bx)|0;fSetInt(Q,0x34+0x10,q10);fSetInt(Q,0x34+0x14,q14);fSetInt(Q,0x34+0x18,q18);fSetInt(Q,0x34+0x1c,q1c);
 const sc=spanInt(S,0xc),s10=spanInt(S,0x10),width=(spanInt(S,0x14)-sc)|0,left=(Math.trunc(thickness/2)-sc)|0,bottom=(spanInt(S,0x18)-s10-1)|0,top=(-s10)|0,right=(Math.trunc(thickness/2)-thickness+width-1)|0;
 let minX,maxX,minY,maxY,interior=false;
 if(freshPolygon&&Q.access===FRAME){
  // The widened corners already occupy this private frame. Reuse their bounds
  // below when clipping would write exactly the same eight DWORDs.
  minX=Math.min(q0,q8,q10,q18);maxX=Math.max(q0,q8,q10,q18);
  minY=Math.min(q4,qc,q14,q1c);maxY=Math.max(q4,qc,q14,q1c);
  interior=minX>=left&&maxX<=right&&minY>=top&&maxY<=bottom;
 }
 if(!interior){
  q0=Math.max(left,Math.min(right,q0));q4=Math.max(top,Math.min(bottom,q4));q8=Math.max(left,Math.min(right,q8));qc=Math.max(top,Math.min(bottom,qc));
  q10=Math.max(left,Math.min(right,q10));q14=Math.max(top,Math.min(bottom,q14));q18=Math.max(left,Math.min(right,q18));q1c=Math.max(top,Math.min(bottom,q1c));
  fSetInt(Q,0x34+0,q0);fSetInt(Q,0x34+4,q4);fSetInt(Q,0x34+8,q8);fSetInt(Q,0x34+0xc,qc);fSetInt(Q,0x34+0x10,q10);fSetInt(Q,0x34+0x14,q14);fSetInt(Q,0x34+0x18,q18);fSetInt(Q,0x34+0x1c,q1c);
  minX=Math.min(q0,q8,q10,q18);maxX=Math.max(q0,q8,q10,q18);
  minY=Math.min(q4,qc,q14,q1c);maxY=Math.max(q4,qc,q14,q1c);
 }
 // The scanline module's boundsAt(Q,0x34) over the corners above: the same
 // stores (+28, +2c, +24, +20) and result.
 const polyW=(maxX-minX+thickness+1)|0,polyH=(maxY-minY+1)|0,polyY=minY,polyX=(minX-Math.trunc(thickness/2))|0;
 fSetInt(Q,0x34+0x28,polyW);fSetInt(Q,0x34+0x2c,polyH);fSetInt(Q,0x34+0x24,polyY);fSetInt(Q,0x34+0x20,polyX);
 if(!(maxX-minX>0||maxY-minY>0)){frameRelease(K,Q,raw);return;}
 // Only a polygon with visible extent needs drawing records and projections.
 const c={K,destination,stack:raw,Q,views:undefined,deferred:undefined,deferredBits:0,surfaceSpan:undefined,textureValue:undefined,textureSpan:undefined,projections:undefined};
 const type=fInt(L,4+0);if(type!==0){if(type===1||type===2)callIn(C,world,'drawNativeSurfacePolygon43f670',destination,lineRecord(c,0x34,0x34),type===2?-1:fInt(L,4+4),type===2?244:fInt(L,4+8));frameRelease(K,Q,raw);return;}
 const privateQ=Q.access===FRAME&&raw.buffer instanceof ArrayBuffer;
 const rx=privateQ?polyX:fInt(Q,0x34+0x20),ry=privateQ?polyY:fInt(Q,0x34+0x24);
 fSetInt(Q,0x34+0,(q0-rx)|0);fSetInt(Q,0x34+4,(q4-ry)|0);fSetInt(Q,0x34+8,(q8-rx)|0);fSetInt(Q,0x34+0xc,(qc-ry)|0);fSetInt(Q,0x34+0x10,(q10-rx)|0);fSetInt(Q,0x34+0x14,(q14-ry)|0);fSetInt(Q,0x34+0x18,(q18-rx)|0);fSetInt(Q,0x34+0x1c,(q1c-ry)|0);
 const tex0=fPointer(L,0x14);
 if(!(tex0===null||tex0===0)){
  const width=privateQ?polyW:fInt(Q,0x34+0x28),r=lineVirtual(c,tex0,0xc,0x74);
  if(width>((lineRect(c,r,0x74,8)-lineRect(c,r,0x74,0))|0)){frameRelease(K,Q,raw);return;}
  const height=freshPolygon&&Q.access===FRAME?polyH:fInt(Q,0x34+0x2c),r2=lineVirtual(c,fPointer(L,0x14),0xc,0x74);
  if(height>((lineRect(c,r2,0x74,0xc)-lineRect(c,r2,0x74,4))|0)){frameRelease(K,Q,raw);return;}
 }
 raster(K,Q,0x34,freshPolygon);
 let stride=lineVirtual(c,destination,0x10);
 const qOpen=freshPolygon&&Q.access===FRAME;
 const curH=qOpen?polyH:fInt(Q,0x34+0x2c),curY=qOpen?polyY:fInt(Q,0x34+0x24),curX=qOpen?polyX:fInt(Q,0x34+0x20);
 let at=(Math.imul((spanInt(S,0x18)-spanInt(S,0x10)-curH-curY)|0,stride)+Math.imul((curX+spanInt(S,0xc))|0,3))|0;
 const pixelValue=lineVirtual(c,destination,4),pixels=bytes(pixelValue),direct=intact(K);
 const fill=lineColor(K,fInt(L,4+4));
 const privateL=L.bytes.buffer instanceof ArrayBuffer;
 const leftRaw=fInt(L,4+8),leftColor=leftRaw<0?fill:lineColor(K,privateL?leftRaw:fInt(L,4+8));
 const rightRaw=fInt(L,4+0x34),rightColor=rightRaw<0?fill:lineColor(K,privateL?rightRaw:fInt(L,4+0x34));
 stride=lineVirtual(c,destination,0x10);const rows=viewOf(K,C,lineGlobal(world,'global663488','getNativeLineScanlines')),height=freshPolygon&&Q.access===FRAME?polyH:fInt(Q,0x34+0x2c);
 let paletteOwner,paletteBytes;
 let texture=null,textureStride=0,source=0;const owner=fPointer(L,0x14);
 if(!(owner===null||owner===0)){
  const width=freshPolygon&&Q.access===FRAME?polyW:fInt(Q,0x34+0x28);texture=bytes(lineVirtual(c,owner,4));textureStride=lineVirtual(c,owner,0x10);
  let r=lineVirtual(c,owner,0xc,0x74),x=Math.trunc((((lineRect(c,r,0x74,8)-lineRect(c,r,0x74,0))|0)-width|0)/2);
  r=lineVirtual(c,owner,0xc,0x84);const y=Math.trunc((((lineRect(c,r,0x84,0xc)-lineRect(c,r,0x84,4))|0)-height|0)/2);
  source=(Math.imul(lineVirtual(c,owner,0x10),y)+x)|0;
 }
 const mode=fInt(L,4+0x38);
 if(mode===-1||mode===0||mode===1){
  // The pen's +18/+14 are read once (see apartRows).
  const steady=apartRows(K,pixelValue,direct,L,L);let selective,shift;
  const uniform=mode===0&&!texture&&leftColor===fill&&rightColor===fill;
  for(let row=height-1;row>=0;row--){const start=rows.getInt32(row*8,true),end=rows.getInt32(row*8+4,true),count=(end-start+1)|0;
   if(!steady||row===height-1){selective=fByte(L,4+0x18)!==0;shift=fInt(L,4+0x14);}
   {const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=bytes(lineGlobal(world,'global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}}const colors=paletteBytes;
   // A complete solid row can sample its single palette entry once. Keep the
   // original span boundaries for aliasing, shared palettes and partial faults.
   const singleFill=uniform&&count>2&&at+start*3>=0&&at+end*3+3<=pixels.length
     &&fill*4+3<=colors.length&&colors.buffer instanceof ArrayBuffer&&colors.buffer!==pixels.buffer;
   const bordered=mode===0&&start<=end&&!singleFill;
   let first=start,last=end;
   if(bordered){if(count<=2){fillNativePaletteSpan(pixels,colors,at+start*3,end-start+1,leftColor);first=end+1;}else{fillNativePaletteSpan(pixels,colors,at+start*3,1,leftColor);first=start+1;last=end-1;}}
   if(texture)copyNativeTextureSpan(pixels,colors,at+first*3,texture,source+first,last-first+1,selective,shift);
   else fillNativePaletteSpan(pixels,colors,at+first*3,last-first+1,fill);
   if(bordered&&count>2)fillNativePaletteSpan(pixels,colors,at+end*3,1,rightColor);
   source=(source+textureStride)|0;at=(at+stride)|0;
  }
 }
 if(texture)lineVirtual(c,fPointer(L,0x14),8);
 if(fInt(L,4+0x38)===1){
  const qx=freshPolygon&&Q.access===FRAME?polyX:fInt(Q,0x34+0x20),qy=freshPolygon&&Q.access===FRAME?polyY:fInt(Q,0x34+0x24);
  for(let j=0;j<4;j++){const x=CX[j],y=CY[j];fSetInt(Q,0x34+x,(fInt(Q,0x34+x)+spanInt(S,0xc)+qx)|0);fSetInt(Q,0x34+y,(spanInt(S,0x18)-((fInt(Q,0x34+y)+spanInt(S,0x10)+qy)|0)-1)|0);}
  lineEdge(c,0,3,leftColor);lineEdge(c,1,2,rightColor);
 }
 lineVirtual(c,destination,8);frameRelease(K,Q,raw);
}

// The line surface routine's helpers over its call state c (see surface).
// A +c virtual's result is read when used: IN_Q for a rectangle that the
// direct paths left in Q at its output offset, else the returned record.
const IN_Q=Object.freeze({}),RECT_FIELDS={0:'field0',4:'field4',8:'field8',0xc:'fieldc'};
const lineRect=(c,r,at,o)=>r===IN_Q?fInt(c.Q,at+o):r[RECT_FIELDS[o]];
const lineRecord=(c,at,n)=>(c.views??=createNativeHeapRecordViews(c.K.memory,escape(c.K,c.Q,c.stack))).record(at,n);
const lineGlobal=(world,name,service)=>world[name]===undefined?callIn0(SURFACE_LINE,world,service):world[name];
const lineColor=(K,color)=>{const index=color===255?244:color===0?245:color===8?7:color===9?248:color;return nativeColorTableByte(viewOf(K,SURFACE_LINE,lineGlobal(K.world,'global663388','getNativeBitmapColorMap')),index);};
// Receivers' 0xa0 spans for this call: the surface and the pen's texture.
function lineReceiver(c,value){
 const K=c.K;
 if(value===c.destination){if(c.surfaceSpan===undefined){c.surfaceSpan=freshSpan(K,value);if(c.surfaceSpan!==null&&c.surfaceSpan.offset+0xa0>typedLength.call(c.surfaceSpan.bytes))c.surfaceSpan=null;}return c.surfaceSpan;}
 if(value!==c.textureValue){c.textureValue=value;c.textureSpan=freshSpan(K,value);if(c.textureSpan!==null&&c.textureSpan.offset+0xa0>typedLength.call(c.textureSpan.bytes))c.textureSpan=null;}
 return c.textureSpan;
}
// A receiver without a span uses its 0xa0 projection, as the checked code.
function lineProject(c,value){
 const projections=c.projections??=new Map();let r=projections.get(value);
 if(!r){const m=nativeRuntimeMemoryFor(value);if(!m)SURFACE_LINE.fail('shared receiver');const owner=m.owner(value);r=nativePlainHeapRecord(m,owner,m.bytes(value).byteOffset-m.bytes(owner).byteOffset,0xa0,PTR_SURFACE);projections.set(value,r);}
 return r;
}
function lineDispatch(K,s,value,slot,...args){
 const world=K.world,table=s.field0;
 if(table?.address===0x5aa34c){if(slot===0x10)return s.field1c;if(slot===4)return s.field94;if(slot===8)return;if(slot===0xc){const out=args[0];out.field0=0;out.field4=0;out.field8=s.field14;out.fieldc=s.field18;return out;}}
 if(table?.address===0x5ab550)return world.invokeNativeTextureSurfaceVirtual===undefined?(K.textures??=createNativeTextureSurfaceVirtuals(world)).invoke(value,table,slot,...args):callIn(SURFACE_LINE,world,'invokeNativeTextureSurfaceVirtual',value,table,slot,...args);
 return callIn(SURFACE_LINE,world,'invokeNativeSurfaceLineVirtual',value,table,slot,...args);
}
// A +c virtual's output record over Q at `at` is made before the table
// checks even where the direct texture path does not pass it: a later
// projection at that offset reuses it, which matters once a callback has
// replaced the heap's view methods. Over a kernel frame, while the heap's
// methods are their own, making it is unobservable: it is made where it is
// passed (only property reads run between), so the direct path makes none,
// and once they are replaced it is made where the checked code first makes it.
// The deferred offsets are bits for the two the routine uses (+74, +84) and a Set for others.
const lineOutput=(c,at)=>{
 const bit=at===0x74?1:at===0x84?2:0;
 if(bit!==0?(c.deferredBits&bit)!==0:c.deferred?.has(at))return;
 if(c.Q.access===FRAME&&intact(c.K)){if(bit!==0)c.deferredBits|=bit;else (c.deferred??=new Set()).add(at);return;}
 return lineRecord(c,at,16);
};
function lineVirtual(c,value,slot,at){
 const {K,Q}=c,world=K.world;
 const R=lineReceiver(c,value);
 if(!R)return lineDispatch(K,lineProject(c,value),value,slot,...(slot===0xc?[lineRecord(c,at,16)]:[]));
 const table=spanPointer(R,0);
 if(table?.address===0x5aa34c){
  if(slot===0x10)return spanInt(R,0x1c);if(slot===4)return spanPointer(R,0x94);if(slot===8)return;
  if(slot===0xc){fSetInt(Q,at,0);fSetInt(Q,at+4,0);fSetInt(Q,at+8,spanInt(R,0x14));fSetInt(Q,at+12,spanInt(R,0x18));return IN_Q;}
 }
 const out=slot===0xc?lineOutput(c,at):undefined;
 if(table?.address===0x5ab550){
  if(world.invokeNativeTextureSurfaceVirtual===undefined){
   if((slot===0xc||slot===0x10)&&R.length>=24){
    R.access();const d=R.data,base=R.offset;
    if(slot===0x10)return d.getInt32(base+20,true);
    fSetInt(Q,at,d.getInt32(base+4,true));fSetInt(Q,at+4,d.getInt32(base+8,true));fSetInt(Q,at+8,d.getInt32(base+12,true));fSetInt(Q,at+12,d.getInt32(base+16,true));return IN_Q;
   }
   return slot===0xc?textureInvoke(K,value,table,slot,out??lineRecord(c,at,16)):textureInvoke(K,value,table,slot);
  }
  return slot===0xc?callIn(SURFACE_LINE,world,'invokeNativeTextureSurfaceVirtual',value,table,slot,out??lineRecord(c,at,16)):callIn(SURFACE_LINE,world,'invokeNativeTextureSurfaceVirtual',value,table,slot);
 }
 return slot===0xc?callIn(SURFACE_LINE,world,'invokeNativeSurfaceLineVirtual',value,table,slot,out??lineRecord(c,at,16)):callIn(SURFACE_LINE,world,'invokeNativeSurfaceLineVirtual',value,table,slot);
}
// The outline edge from corner a to corner b of Q's polygon.
function lineEdge(c,a,b,color){
 const {K,Q,destination}=c,world=K.world,bytes=SURFACE_LINE.bytes;
 const pixels=bytes(lineVirtual(c,destination,4)),stride=lineVirtual(c,destination,0x10),palette=bytes(lineGlobal(world,'global662cd8','getNativeBitmapDibPalette'));let x=fInt(Q,0x34+CX[a]),y=fInt(Q,0x34+CY[a]);const tx=fInt(Q,0x34+CX[b]),ty=fInt(Q,0x34+CY[b]),dx=Math.abs(tx-x)*2,dy=Math.abs(ty-y)*2,sx=tx>=x?1:-1,sy=ty>=y?1:-1;
 if(transparentNativeColor(palette,color))return;
 // A complete horizontal edge in separate ordinary storage writes the same
 // colour throughout. Preserve sequential reads/writes on shared or aliased
 // views, and the precise failing byte and direction for incomplete edges.
 if(y===ty&&x!==tx&&pixels.buffer instanceof ArrayBuffer&&palette.buffer instanceof ArrayBuffer&&pixels.buffer!==palette.buffer){
  const left=Math.min(x,tx),right=Math.max(x,tx),row=Math.imul(y,stride),at=row+left*3;
  if(left>=0&&right*3<=0x7fffffff&&at>=0&&row+right*3+3<=pixels.length&&(color&255)*4+3<=palette.length){
   fillNativePaletteSpan(pixels,palette,at,right-left+1,color);return;
  }
 }
 // Every Bresenham step stays inside the endpoint rectangle. Validate the
 // full byte range and both native signed products before sampling BGR once.
 if(y!==ty&&Number.isInteger(stride)&&stride>0&&stride<=0x7fffffff&&
    Math.min(x,tx)>=0&&Math.max(x,tx)*3<=0x7fffffff&&Math.min(y,ty)>=0&&Math.max(y,ty)*stride<=0x7fffffff&&
    ordinaryEdgeBytes(pixels)&&ordinaryEdgeBytes(palette)&&
    pixels.buffer instanceof ArrayBuffer&&palette.buffer instanceof ArrayBuffer&&pixels.buffer!==palette.buffer){
  const first=y*stride+x*3,entry=(color&255)*4;
  if(Math.max(y,ty)*stride+Math.max(x,tx)*3+3<=pixels.length&&entry+3<=palette.length){
   const blue=palette[entry],green=palette[entry+1],red=palette[entry+2],rowStep=sy*stride;
   if(x===tx){
    const last=ty*stride+x*3;
    for(let at=first;;at+=rowStep){
     pixels[at]=blue;pixels[at+1]=green;pixels[at+2]=red;
     if(at===last)break;
    }
   }else{
    drawNativeBgrEdge(pixels,first,rowStep,sx*3,dx,dy,blue,green,red);
   }
   return;
  }
 }
 fillNativePaletteSpan(pixels,palette,Math.imul(y,stride)+Math.imul(x,3),1,color);
 if(dx>dy){let e=dy-dx/2;while(x!==tx){if(e>=0){y+=sy;e-=dx;}x+=sx;e+=dy;fillNativePaletteSpan(pixels,palette,Math.imul(y,stride)+Math.imul(x,3),1,color);}}else{let e=dx-dy/2;while(y!==ty){if(e>=0){x+=sx;e-=dy;}y+=sy;e+=dx;fillNativePaletteSpan(pixels,palette,Math.imul(y,stride)+Math.imul(x,3),1,color);}}
}
function ordinaryEdgeBytes(view){
 return ArrayBuffer.isView(view)&&Object.getPrototypeOf(view)===Uint8Array.prototype&&
  !Object.hasOwn(view,'length')&&!Object.hasOwn(view,'buffer');
}

// 467500 for a pen record (or a function making it) whose span is P (64
// bytes, pointers +10/+3c).
const circleModule=K=>K.circleModule??=createNativeSurfaceCircle(K.world);
const nil=v=>v===null||v===0;
// The span nativeDrawRecordSpan(value,length) would give now, or null.
const recordSpan=(K,v,length)=>{const s=freshSpan(K,v);return s!==null&&s.offset+length<=typedLength.call(s.bytes)?s:null;};
// A base circle already has its XColor. A paint circle carries its original
// row until a checked renderer or host callback needs that record.
const recordOf=pen=>ArrayBuffer.isView(pen)?paintView(pen,0x4c,64,PTR_PEN):pen;
function circle(K,surface,pen,P){
 const {world}=K,C=SURFACE_CIRCLE,S=recordSpan(K,surface,0x1c);
 if(S===null||P.life.freed||!intact(K))return circleModule(K).draw(surface,recordOf(pen));
 const get=o=>spanInt(P,o),put=(o,v)=>spanSetInt(P,o,v);
 let width=(get(0x28)-get(0x20))|0;
 if(width<=1)return false;
 let fuzz=Math.max(0,Math.min(7,get(0xc)));
 put(0xc,fuzz);
 // The fuzz store and the two rectangle words are disjoint. A shared pen
 // can still change between accesses and must follow the native read order.
 if(!(P.data.buffer instanceof ArrayBuffer)){
  width=(get(0x28)-get(0x20))|0;
  fuzz=get(0xc);
 }
 if(((width+fuzz-1)|0)>127){
  const left=get(0x20),top=get(0x24),right=get(0x28),bottom=get(0x2c),extent=(128-get(0xc))|0;
  put(0x20,0);put(0x24,0);put(0x28,extent);put(0x2c,extent);
  const dx=(half((right+left)|0)-half(extent))|0,dy=(half((bottom+top)|0)-half(extent))|0;
  put(0x20,(get(0x20)+dx)|0);put(0x28,(extent+dx)|0);put(0x24,(get(0x24)+dy)|0);put(0x2c,(get(0x2c)+dy)|0);
 }
 const parent=spanPointer(P,0x3c);
 if(nil(parent)){
  let origin=spanInt(S,0xc);
  if(get(0x20)<(-origin|0)||get(0x28)>((spanInt(S,0x14)-origin)|0))return false;
  origin=spanInt(S,0x10);
  if(get(0x24)<(-origin|0)||get(0x2c)>((spanInt(S,0x18)-origin)|0))return false;
 }
 const type=get(0);
 if(type===1||type===2){
  const record=recordOf(pen),memory=nativeRuntimeMemoryFor(record),raw=memory.bytes(record,0x20,16),owner=memory.owner(raw);
  callIn(C,world,'drawNativeSurfaceEllipse43f8e0',surface,createNativeHeapRecordViews(memory,owner).record(memory.bytes(raw).byteOffset-owner.byteOffset,16),type===2?-1:get(4),type===2?244:get(8));
  return true;
 }
 if(type!==0)return false;
 let result=true;
 if(!nil(parent))result=world.drawNativeClippedCircle466920===undefined?clipped(K,surface,pen,P):Boolean(Number(callIn(C,world,'drawNativeClippedCircle466920',surface,recordOf(pen)))&255);
 else switch(get(0x1c)){
  case -4:{let n=(128-get(0x34))|0;if(n< -128)n=(n+((((127-n)|0)>>>8)<<8))|0;if(n>128)n=(n+(-(((n+127)|0)>>>8)<<8))|0;put(0x34,n);}
   result=world.drawNativeRotatedCircle4651e0===undefined?createNativeRotatedCircle(world).draw(surface,recordOf(pen)):Boolean(Number(callIn(C,world,'drawNativeRotatedCircle4651e0',surface,recordOf(pen)))&255);break;
  case -3:if(world.drawNativeHighlightCircle467360===undefined)(K.highlightCircle??=createNativeHighlightCircle(world)).draw(surface,recordOf(pen));else callIn(C,world,'drawNativeHighlightCircle467360',surface,recordOf(pen));break;
  case -2:case 0:if(world.drawNativeThinCircle465a70===undefined)body(K,surface,pen,P,THIN_BODY);else callIn(C,world,'drawNativeThinCircle465a70',surface,recordOf(pen));break;
  case -1:if(world.drawNativeFilledCircle4657c0===undefined)body(K,surface,pen,P,FILLED_BODY);else callIn(C,world,'drawNativeFilledCircle4657c0',surface,recordOf(pen));break;
  default:if(world.drawNativeThickCircle466000===undefined)body(K,surface,pen,P,THICK_BODY);else callIn(C,world,'drawNativeThickCircle466000',surface,recordOf(pen));break;
 }
 const table=spanPointer(S,0);
 if(table?.address!==0x5aa34c)callIn(C,world,'invokeNativeSurfaceCircleVirtual',surface,table,8);
 return result;
}
// The circle bodies: frame size and stride output, provider, module and hooks.
const FILLED_BODY={C:FILLED,size:0x24,out:0x20,name:'getNativeFilledCircleStackBytes',bytes:'actual36-byte automatic storage',module:createNativeFilledCircle,virtual:'invokeNativeFilledCircleVirtual',texture:'invokeNativeFilledCircleTextureVirtual'};
const THIN_BODY={C:THIN,size:0x30,out:0x1c,name:'getNativeThinCircleStackBytes',bytes:'actual48-byte automatic storage',module:createNativeThinCircle,virtual:'invokeNativeThinCircleVirtual',texture:'invokeNativeThinCircleTextureVirtual'};
const THICK_BODY={C:THICK,size:0x4c,out:0x28,name:'getNativeThickCircleStackBytes',bytes:'actual76-byte automatic storage',module:createNativeThickCircle,virtual:'invokeNativeThickCircleVirtual',texture:'invokeNativeThickCircleTextureVirtual'};
function body(K,surface,pen,P,kind){
 const {world,memory}=K,C=kind.C;
 if(typeof world[kind.name]!=='function')C.fail(kind.name);
 const provide=world[kind.name],ordinary=provide===allocateNativeAutomaticBytes;
 let raw,released;
 if(ordinary){
  if(kind===FILLED_BODY){released=K.releasedFilledCircle;if(released)K.releasedFilledCircle=undefined;else if(K.pool&&K.pool.filledCircle){released=K.pool.filledCircle;K.pool.filledCircle=null;}}
  else if(kind===THIN_BODY){released=K.releasedThinCircle;if(released)K.releasedThinCircle=undefined;else if(K.pool&&K.pool.thinCircle){released=K.pool.thinCircle;K.pool.thinCircle=null;}}
  else{released=K.releasedThickCircle;if(released)K.releasedThickCircle=undefined;else if(K.pool&&K.pool.thickCircle){released=K.pool.thickCircle;K.pool.thickCircle=null;}}
  if(released){raw=released.bytes;raw.fill(0);}
  else raw=Function.prototype.call.call(provide,world,kind.size);
 }else raw=Function.prototype.call.call(provide,world,kind.size);
 if(raw?.then)C.fail(`synchronous ${kind.name}`);
 if(!(raw instanceof Uint8Array)||raw.length!==kind.size)C.fail(kind.bytes);
 const O=frameSpan(K,raw,false,released),S=recordSpan(K,surface,0xac),scratch=raw;
 if(S===null||P.life.freed||!intact(K)||O===null){escape(K,O,scratch);const bodies=K.bodies??=new Map();if(!bodies.has(kind))bodies.set(kind,kind.module(world));return bodies.get(kind).registered(surface,recordOf(pen),memory,raw,scratch);}
 try{
  if(kind===FILLED_BODY)filledBody(K,surface,pen,P,S,O,raw,scratch);else if(kind===THIN_BODY)thinBody(K,surface,pen,P,S,O,raw,scratch);else thickBody(K,surface,pen,P,S,O,raw,scratch);
  frameRelease(K,O,scratch);
  // A texture or fallback receiver can retain a registered frame. Only
  // completed draws whose scratch never escaped the kernel return it here.
  if(ordinary&&O.access===FRAME&&O.life===FRAME_FREED){
   if(kind===FILLED_BODY)K.releasedFilledCircle=O;
   else if(kind===THIN_BODY)K.releasedThinCircle=O;
   else K.releasedThickCircle=O;
  }
 }catch(error){frameError(K,O,scratch,error,true);throw error;}
}
const mapIndex=index=>index===255?244:index===0?245:index===8?7:index===9?248:index;
const bodyGlobal=(K,C,name,service)=>K.world[name]===undefined?callIn0(C,K.world,service):K.world[name];
const plainRecord=(C,raw,length,pointers)=>{const h=nativeRuntimeMemoryFor(raw);if(!h)C.fail(C===FILLED?'actual shared receiver':'shared storage');const owner=h.owner(raw),offset=h.bytes(raw).byteOffset-owner.byteOffset;return nativePlainHeapRecord(h,owner,offset,length,pointers);};
// Whether a primitive's row loop may keep the words it reads from the frames
// F and G before its first row: the loops make no calls and write only the
// pixels, which lie in the allocation of pixelValue, while F's and G's bytes
// are other live allocations (the heap keeps them apart) or fresh frames.
// direct: the heap's methods were its own when the pixels were acquired.
const apartRows=(K,pixelValue,direct,F,G)=>{if(!direct)return false;const s=spanOf(K,pixelValue);return s!==null&&!s.life.freed&&s.bytes!==F.bytes&&s.bytes!==G.bytes;};
// The published palette, reacquired when its owner changes (the paint loops make no calls).
function palettes(K,C){let paletteOwner,paletteBytes;return ()=>{const owner=K.world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=C.bytes(bodyGlobal(K,C,'global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}return paletteBytes;};}
// The body's texture window (4643d0 into its stride output) and +8 release.
function bodyTexture(K,surface,pen,P,size,O,scratch,kind){
 return K.world.prepareNativeFilledCircleTexture4643d0===undefined?prepareTexture(K,surface,pen,P,size,O,kind.out,scratch,true):callIn(kind.C,K.world,'prepareNativeFilledCircleTexture4643d0',surface,recordOf(pen),size,createNativeHeapRecordViews(K.memory,escape(K,O,scratch)).record(kind.out,4));
}
function releaseTexture(K,C,kind,P){
 const {world}=K,owner=spanPointer(P,0x10),T=recordSpan(K,owner,4),table=T?spanPointer(T,0):plainRecord(C,owner,4,PTR_0).field0;
 if(world[kind.texture]!==undefined)callIn(C,world,kind.texture,owner,table,8);
 else if(world.invokeNativeTextureSurfaceVirtual!==undefined)callIn(C,world,'invokeNativeTextureSurfaceVirtual',owner,table,8);
 else textureInvoke(K,owner,table,8);
}
function filledBody(K,surface,pen,P,S,O,raw,scratch){
 const {world,memory}=K,C=FILLED,data=v=>viewOf(K,C,v),bytes=C.bytes;
 const virtual=slot=>{const table=spanPointer(S,0);if(table?.address===0x5aa34c){if(slot===0x10)return spanInt(S,0x1c);if(slot===4)return spanPointer(S,0x94);}return callIn(C,world,FILLED_BODY.virtual,surface,table,slot);};
 const size=((spanInt(P,0x28)-spanInt(P,0x20))|0)-1|0;
 const color=nativeColorTableByte(data(bodyGlobal(K,C,'global663388','getNativeBitmapColorMap')),mapIndex(spanInt(P,4)));
 raw[0x20]=color;
 const stride=virtual(0x10),height=spanInt(S,0x18),top=spanInt(P,0x24),originY=spanInt(S,0x10);
 let destination=(Math.imul((height-top-originY-size)|0,Math.trunc(stride/3)) + spanInt(S,0xc) + spanInt(P,0x20))|0;
 const pixelValue=virtual(4),pixels=bytes(pixelValue),direct=intact(K);destination=Math.imul(destination,3);
 const product=Math.imul((size-1)|0,size),tableIndex=((product-(product>>31))|0)>>1;
 if(world.global663530===undefined)C.fail('initialized global663530 widths');
 const widths=data(world.global663530),offset=0x2c+Math.imul(spanInt(P,0xc),12);
 const deltas=data(offset>=0&&offset+12<=S.length?spanPointer(S,offset):plainRecord(C,memory.bytes(surface,offset,12),12,PTR_0).field0);let deltaOffset=Math.imul(tableIndex,2);
 const palette=palettes(K,C);
 if(!nil(spanPointer(P,0x10))){
  textureWindow(K,C,bodyTexture(K,surface,pen,P,size,O,scratch,FILLED_BODY));const textureBytes=K.winBytes,textureBase=K.winBase,textureSize=K.winSize;let source=0,delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;
  source=(source+delta)|0;destination=(destination+Math.imul(delta,3))|0;
  // P's +18/+14 and O's +20 are read once (see apartRows).
  const steady=apartRows(K,pixelValue,direct,P,O);let selective,shift,step;
  for(let row=0;row<size;row++){
   const count=widths.getUint8(tableIndex+row);if(!steady||row===0){selective=spanByte(P,0x18)!==0;shift=spanInt(P,0x14);}
   copyNativeTextureSpanAt(pixels,palette(),destination,textureBytes,textureBase,textureSize,source,count,selective,shift);
   delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
   if(!steady||row===0)step=fInt(O,0x20);
   source=(source+delta+step)|0;
  }
  releaseTexture(K,C,FILLED_BODY,P);
 }else{
  for(let row=0;row<size;row++){
   const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
   fillNativePaletteSpan(pixels,palette(),destination,widths.getUint8(tableIndex+row),color);
  }
 }
}
function thinBody(K,surface,pen,P,S,O,raw,scratch){
 const {world,memory}=K,C=THIN,data=v=>viewOf(K,C,v),bytes=C.bytes;
 const virtual=slot=>{const table=spanPointer(S,0);if(table?.address===0x5aa34c)return slot===0x10?spanInt(S,0x1c):spanPointer(S,0x94);return callIn(C,world,THIN_BODY.virtual,surface,table,slot);};
 const map=index=>nativeColorTableByte(data(bodyGlobal(K,C,'global663388','getNativeBitmapColorMap')),mapIndex(index));
 const size=(((spanInt(P,0x28)-spanInt(P,0x20))|0)-1)|0,color=map(spanInt(P,4));raw[0x1c]=color;
 const stride=virtual(0x10);let destination=(Math.imul((spanInt(S,0x18)-spanInt(P,0x24)-spanInt(S,0x10)-size)|0,Math.trunc(stride/3))+spanInt(S,0xc)+spanInt(P,0x20))|0;
 const pixelValue=virtual(4),pixels=bytes(pixelValue),direct=intact(K);destination=Math.imul(destination,3);
 const product=Math.imul(size-1,size),index=((product-(product>>31))|0)>>1;
 if(world.global663530===undefined)C.fail('initialized global663530');const widths=data(world.global663530);
 const offset=0x2c+Math.imul(spanInt(P,0xc),12);
 const deltas=data(offset>=0&&offset+12<=S.length?spanPointer(S,offset):plainRecord(C,memory.bytes(surface,offset,12),12,PTR_0).field0);let deltaOffset=index*2;
 const edge=map(spanInt(P,8));raw[0x10]=edge;const left=spanInt(P,0x1c)===0;
 const palette=palettes(K,C),paint=(at,value)=>fillNativePaletteSpan(pixels,palette(),at,1,value);
 if(spanPointer(P,0x10)!==null&&spanPointer(P,0x10)!==0){
  textureWindow(K,C,bodyTexture(K,surface,pen,P,size,O,scratch,THIN_BODY));const texture=K.winBytes,textureBase=K.winBase,textureSize=K.winSize;let delta=deltas.getInt16(deltaOffset,true),source=delta;deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
  // P's +14/+18 and O's +1c are read once (see apartRows).
  const steady=apartRows(K,pixelValue,direct,P,O);let shift,selective,step;
  for(let row=0;row<size;row++){
   if(left)paint(destination,edge);
   const count=widths.getUint8(index+row)-1;if(!steady||row===0){shift=spanInt(P,0x14);selective=spanByte(P,0x18)!==0;}
   copyNativeTextureSpanAt(pixels,palette(),destination+(left?3:0),texture,textureBase,textureSize,source,count,selective,shift);
   if(!left)paint(destination+Math.max(count,0)*3,edge);
   delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;if(!steady||row===0)step=fInt(O,0x1c);source=(source+delta+step)|0;
  }
  releaseTexture(K,C,THIN_BODY,P);
 }else{
  for(let row=0;row<size;row++){
   const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;
   if(left)paint(destination,edge);
   const count=widths.getUint8(index+row)-1;
   fillNativePaletteSpan(pixels,palette(),destination+(left?3:0),count,color);
   if(!left)paint(destination+widths.getUint8(index+row)*3-3,edge);
  }
 }
}
function thickBody(K,surface,pen,P,S,O,raw,scratch){
 const {world,memory}=K,C=THICK,data=v=>viewOf(K,C,v),bytes=C.bytes,heap=memory;
 const virtual=slot=>{const table=spanPointer(S,0);if(table?.address===0x5aa34c)return slot===0x10?spanInt(S,0x1c):spanPointer(S,0x94);return callIn(C,world,THICK_BODY.virtual,surface,table,slot);};
 const map=index=>nativeColorTableByte(data(bodyGlobal(K,C,'global663388','getNativeBitmapColorMap')),mapIndex(index));
 const triangle=n=>{const v=Math.imul(n-1,n);return ((v-(v>>31))|0)>>1;};
 const vector=(owner,offset)=>{const G=recordSpan(K,owner,0);return G&&G.memory===heap&&offset>=0&&offset+12<=G.length?spanPointer(G,offset):plainRecord(C,heap.bytes(owner,offset,12),12,PTR_0).field0;};
 const size=(((spanInt(P,0x28)-spanInt(P,0x20))|0)-1)|0,color=map(spanInt(P,4));raw[0x28]=color;
 const stride=virtual(0x10);let destination=(Math.imul((spanInt(S,0x18)-spanInt(P,0x24)-spanInt(S,0x10)-size)|0,Math.trunc(stride/3))+spanInt(P,0x20)+spanInt(S,0xc))|0;
 const pixelValue=virtual(4),pixels=bytes(pixelValue),direct=intact(K);destination=Math.imul(destination,3);
 const index=triangle(size);if(world.global663530===undefined)C.fail('initialized global663530');const widths=data(world.global663530);
 const deltas=data(vector(surface,0x2c+Math.imul(spanInt(P,0xc),12)));let deltaOffset=index*2;
 const edge=map(spanInt(P,8));raw[8]=edge;const thickness=(spanInt(P,0x1c)-1)|0,double=(thickness*2)|0;
 const palette=palettes(K,C),fill=(at,count,value)=>fillNativePaletteSpan(pixels,palette(),at,count,value),paint=(at,value)=>fill(at,1,value);
 const solid=size<=double;
 const textured=!solid&&spanPointer(P,0x10)!==null&&spanPointer(P,0x10)!==0;
 let texture=null,textureBase=0,textureSize=0,source=0;
 if(textured){
  textureWindow(K,C,bodyTexture(K,surface,pen,P,size,O,scratch,THICK_BODY));texture=K.winBytes;textureBase=K.winBase;textureSize=K.winSize;const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;source=delta;destination=(destination+Math.imul(delta,3))|0;
 }
 let innerIndex=0,innerOffset=0,outerOffset=index,offsets=null;
 if(!solid&&thickness>0){
  innerIndex=triangle((size-double)|0);innerOffset=innerIndex;
  if(world.global663328===undefined)C.fail('initialized global663328');
  offsets=data(vector(world.global663328,Math.imul(spanInt(P,0xc),12)));
 }
 // P's +18/+14 and O's +28 are read once (see apartRows).
 const steady=apartRows(K,pixelValue,direct,P,O);let selective,shift,step,first=true;
 const textureFill=(at,start,count)=>{if(!steady||first){selective=spanByte(P,0x18)!==0;shift=spanInt(P,0x14);first=false;}copyNativeTextureSpanAt(pixels,palette(),at,texture,textureBase,textureSize,start,count,selective,shift);};
 for(let row=0;row<size;row++){
  if(!textured){const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;}
  if(solid)fill(destination,widths.getUint8(index+row),edge);
  else if(thickness<=0){
   paint(destination,edge);const count=widths.getUint8(index+row)-2;
   if(textured){textureFill(destination+3,source+1,count);paint(destination+3+Math.max(count,0)*3,edge);}
   else{fill(destination+3,Math.max(count,0),color);paint(destination+widths.getUint8(index+row)*3-3,edge);}
  }else{
   const width=widths.getUint8(index+row);
   if(row<thickness||row>=size-thickness)fill(destination,width,edge);
   else{
    const difference=(width-widths.getUint8(innerIndex))|0,candidate=(offsets.getInt8(innerOffset)-offsets.getInt8(outerOffset)+thickness)|0;
    const left=candidate<1?1:candidate>difference?difference:candidate,right=(difference-left)|0;
    fill(destination,left,edge);
    const count=widths.getUint8(innerIndex);
    if(textured)textureFill(destination+left*3,source+left,count);else fill(destination+left*3,count,color);
    fill(destination+(width-right)*3,right,edge);innerIndex++;innerOffset++;
   }
   outerOffset++;
  }
  if(textured){const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;if(!steady||row===0)step=fInt(O,0x28);source=(source+delta+step)|0;}
 }
 if(textured)releaseTexture(K,C,THICK_BODY,P);
}
// 4643d0: the texture window for a body whose stride output is O at outAt.
const FIELDS={0:'field0',4:'field4',8:'field8',0xc:'fieldc'};
function prepareTexture(K,surface,pen,P,size,O,outAt,scratch,window=false){
 const {world,memory}=K,C=TEXTURE;
 if(typeof world.getNativeCircleTextureStackBytes!=='function')C.fail('getNativeCircleTextureStackBytes');
 const provide=world.getNativeCircleTextureStackBytes,ordinary=provide===allocateNativeAutomaticBytes;
 let raw,released;
 if(ordinary){
  released=K.releasedCircleTexture;
  if(released)K.releasedCircleTexture=undefined;
  else if(K.pool&&K.pool.circleTexture){released=K.pool.circleTexture;K.pool.circleTexture=null;}
  if(released){raw=released.bytes;raw.fill(0);}
  else raw=Function.prototype.call.call(provide,world,0x24);
 }else raw=Function.prototype.call.call(provide,world,0x24);
 if(raw?.then)C.fail('synchronous getNativeCircleTextureStackBytes');
 if(!(raw instanceof Uint8Array)||raw.length!==0x24)C.fail('actual36-byte automatic storage');
 const Out=frameSpan(K,raw,false,released),S=recordSpan(K,surface,0x20),stack=raw;
 if(S===null||P.life.freed||!intact(K)||Out===null){escape(K,Out,stack);return (K.texture??=createNativeCircleTexture(world)).registered(surface,recordOf(pen),size,createNativeHeapRecordViews(memory,escape(K,O,scratch)).record(outAt,4),memory,stack);}
 try{
  const result=prepareSpans(K,surface,P,size,O,outAt,S,stack,Out,window);
  frameRelease(K,Out,stack);
  // A texture virtual can retain the output rectangle through prepOut.
  if(ordinary&&Out.access===FRAME&&Out.life===FRAME_FREED)K.releasedCircleTexture=Out;
  return result;
 }catch(error){frameError(K,Out,stack,error,true);throw error;}
}
// prepareSpans' helpers over its call state t: the heap context K, the
// automatic frame and its span Out, the texture virtuals and the module's 0x14
// output record, made at first use. A +c read's rectangle is read when used:
// IN_OUT when the direct path left it in Out at +14, else the record.
const IN_OUT=Object.freeze({}),halfDown=n=>((n-(n>>31))|0)>>1;
const prepOut=t=>t.output??=createNativeHeapRecordViews(t.K.memory,escape(t.K,t.Out,t.stack)).record(0x14,16);
// The module's plain field projections.
const prepRecord=(v,length,pointers=PTR_NONE)=>{const m=nativeRuntimeMemoryFor(v);if(!m)TEXTURE.fail('actual shared storage');const owner=m.owner(v),offset=m.bytes(v).byteOffset-owner.byteOffset,views=createNativeHeapRecordViews(m,owner);for(const p of pointers)views.pointers.add(offset+p);return views.record(offset,length);};
// The texture's +0 table pointer, as record(texture,4,[0]).field0 reads it (a
// texture with a span reads the same word; the projection is not kept).
const prepTable=(K,texture)=>{const T=recordSpan(K,texture,4);return T?spanPointer(T,0):prepRecord(texture,4,PTR_0).field0;};
const prepVirtual=(K,texture,slot,...args)=>K.world.invokeNativeTextureSurfaceVirtual===undefined?textureInvoke(K,texture,prepTable(K,texture),slot,...args):callIn(TEXTURE,K.world,'invokeNativeTextureSurfaceVirtual',texture,prepTable(K,texture),slot,...args);
function prepRead(t,texture,slot){
 const {K,Out}=t;
 if(K.world.invokeNativeTextureSurfaceVirtual===undefined){
  const T=recordSpan(K,texture,4);
  if(T){
   const table=spanPointer(T,0);
   if((table===NATIVE_TEXTURE_VTABLE||table?.address===0x5ab550)&&T.length>=24){
    T.access();const data=T.data,at=T.offset;
    if(slot===0x10)return data.getInt32(at+20,true);
    fSetInt(Out,0x14,data.getInt32(at+4,true));fSetInt(Out,0x18,data.getInt32(at+8,true));fSetInt(Out,0x1c,data.getInt32(at+12,true));fSetInt(Out,0x20,data.getInt32(at+16,true));
    return IN_OUT;
   }
   const receiver=t.textures??=(K.textures??=createNativeTextureSurfaceVirtuals(K.world));
   if(slot===0x10)return receiver.invoke(texture,table,slot);
   return prepRecord(receiver.invoke(texture,table,slot,prepOut(t)),16);
  }
 }
 if(slot===0x10)return prepVirtual(K,texture,slot);
 return prepRecord(prepVirtual(K,texture,slot,prepOut(t)),16);
}
const prepRect=(t,r,o)=>r===IN_OUT?fInt(t.Out,0x14+o):r[FIELDS[o]];
const prepAngle=(A,angles,o)=>A?spanInt(A,o):angles[FIELDS[o]];
// The texture data's repeat period at offset (+17c horizontal, +180 vertical).
const prepPeriod=(K,texture,offset)=>{const T=recordSpan(K,texture,0x138),owner=T?spanPointer(T,0x134):prepRecord(texture,0x138,PTR_134).field134,D=recordSpan(K,owner,0x184);return D?spanInt(D,offset):prepRecord(owner,0x184)[`field${offset.toString(16)}`];};
function prepareSpans(K,surface,P,size,O,outAt,S,stack,Out,window){
 const {world}=K,C=TEXTURE;
 const t={K,stack,Out,textures:K.textures,output:undefined};
 const texture=spanPointer(P,0x10),buffer=prepVirtual(K,texture,4);
 const stride=spanPointer(S,0)?.address===0x5aa34c?spanInt(S,0x1c):callIn(C,world,'invokeNativeCircleTextureSurfaceVirtual',surface,spanPointer(S,0),0x10);
 fSetInt(O,outAt,(prepRead(t,texture,0x10)-Math.trunc(stride/3))|0);
 const extent=(spanInt(P,0xc)+size)|0;
 let r=prepRead(t,texture,0xc),x=halfDown(((prepRect(t,r,8)-prepRect(t,r,0))|0)-extent|0);r=prepRead(t,texture,0xc);
 let y=halfDown(((prepRect(t,r,0xc)-prepRect(t,r,4))|0)-extent|0);
 const anglePointer=spanPointer(P,0x30);
 if(!nil(anglePointer)){
  const A=recordSpan(K,anglePointer,8),angles=A?null:prepRecord(anglePointer,8);
  if(prepAngle(A,angles,0)!==0||prepAngle(A,angles,4)!==0){
   const centerX=x,centerY=y,dx=Math.trunc(Math.imul(prepAngle(A,angles,0),extent)/128),dy=Math.trunc(Math.imul(prepAngle(A,angles,4),extent)/128);
   x=(x+dx)|0;y=(y+dy)|0;
   if(x<0){const step=prepPeriod(K,texture,0x17c);if(step<=0)C.fail('positive horizontal repeat period');do{x=(x+step)|0;}while(x<0);}
   r=prepRead(t,texture,0xc);while(((x+extent)|0)>((prepRect(t,r,8)-prepRect(t,r,0))|0)){const step=prepPeriod(K,texture,0x17c);if(step<=0)C.fail('positive horizontal repeat period');x=(x-step)|0;r=prepRead(t,texture,0xc);}
   if(y<0){const step=prepPeriod(K,texture,0x180);if(step<=0)C.fail('positive vertical repeat period');do{y=(y+step)|0;}while(y<0);}
   r=prepRead(t,texture,0xc);while(((y+extent)|0)>((prepRect(t,r,0xc)-prepRect(t,r,4))|0)){const step=prepPeriod(K,texture,0x180);if(step<=0)C.fail('positive vertical repeat period');y=(y-step)|0;r=prepRead(t,texture,0xc);}
   if(x!==((centerX+dx)|0)||y!==((centerY+dy)|0)){
    const live=spanPointer(P,0x30),L=recordSpan(K,live,8),liveAngles=L?null:prepRecord(live,8);
    const ax=Math.trunc((((x-centerX)|0)<<7)/extent)|0;if(L)spanSetInt(L,0,ax);else liveAngles.field0=ax;
    const ay=Math.trunc((((y-centerY)|0)<<7)/extent)|0;if(L)spanSetInt(L,4,ay);else liveAngles.field4=ay;
   }
  }
 }
 const offset=(Math.imul(prepRead(t,texture,0x10),y)+x)|0;
 const owner=nativeRuntimeMemoryFor(buffer);if(!owner)C.fail('actual texture pixels');
 // owner.bytes(buffer,offset) is a new view of bytes(buffer) from offset.
 // For a live span of the heap (its methods its own) whose bytes that is,
 // where those checks pass, a body's window (window) is left in K instead (WINDOW).
 if(window&&owner===K.memory&&offset>=0&&intact(K)){const s=freshSpan(K,buffer);if(s!==null&&offset<=s.length){K.winBytes=s.bytes;K.winBase=s.offset+offset;K.winSize=s.length-offset;return WINDOW;}}
 return owner.bytes(buffer,offset);
}
// The texture bytes a body copies from, as K.winBytes from K.winBase for
// K.winSize bytes: the window prepareSpans left, or bytes(pointer).
const WINDOW=Object.freeze({});
function textureWindow(K,C,pointer){if(pointer===WINDOW)return;const bytes=C.bytes(pointer);K.winBytes=bytes;K.winBase=0;K.winSize=bytes.length;}

// 5ab550 +4/+8 (492410 lock, 492560 unlock) for a texture whose bytes are a
// base 0x144 allocation and whose data is a base 0x184 XTextureData with its
// own variant pointer array. The texture view's and the data's accessors are
// fixed when they are made, so reading their bytes is reading them; the
// XMemory lock and unlock are the raw memory module's own calls. Any other
// texture, data or table takes the texture virtual itself.
const IMAGES=checked('Native texture images');
const images=K=>K.images??=createNativeTextureImages(K.world);
const rawMemory=K=>K.raw??=createNativeRawMemory(K.world);
// The raw memory module's lock and unlock, through its span variants for an
// XMemory whose fields nativeMemoryStorage installed over a span (its
// installed accessors are taken to be its fields, as the XMemory line
// reader's speed pass in native-memory-lines.js takes them).
const xLock=(K,memory)=>{const X=nativeMemoryStorageSpan(memory);return X===null?rawMemory(K).lock(memory,1,0):rawMemory(K).lockSpan(memory,1,0,X);};
const xUnlock=(K,memory)=>{const X=nativeMemoryStorageSpan(memory);return X===null?rawMemory(K).unlock(memory):rawMemory(K).unlockSpan(memory,X);};
const imagesCall=(world,n,...a)=>{if(typeof world?.[n]!=='function')IMAGES.fail(n);const r=world[n].call(world,...a);if(r&&typeof r.then==='function')IMAGES.fail(`synchronous ${n}`);return r;};
const liveRecord=v=>{if(!v||typeof v!=='object'||Array.isArray(v))IMAGES.fail('live receiver');return v;};
function textureInvoke(K,texture,table,slot,...args){
 if((slot===4||slot===8)&&(table===NATIVE_TEXTURE_VTABLE||table?.address===0x5ab550)&&intact(K)){
  const T=freshSpan(K,texture);
  if(T!==null&&T.offset===0&&T.length===0x144&&T.bytes.length===0x144)return slot===4?lockPixels(K,T):unlockPixels(K,T);
 }
 return (K.textures??=createNativeTextureSurfaceVirtuals(K.world)).invoke(texture,table,slot,...args);
}
// The texture's data and its variant array, when canonical (checked once per draw).
function textureData(K,data){
 if(data===null||typeof data!=='object')return null;
 const known=K.textureData??=new Map();let D=known.get(data);
 if(D===undefined){D=nativeRuntimeSpan(data);if(D!==null&&(D.memory!==K.memory||D.bytes!==data||data.length!==0x184||data.byteOffset&3||data.field154!==K.memory.pointerWords(data,0x154,10)))D=null;known.set(data,D);}
 return D;
}
// variant(data,texture) and pointer(array[index]) of 492410/492560.
function variantAt(T,D,data){
 if(T.life.freed)T.access();const index=T.data.getInt32(0x13c,true);liveRecord(data);
 if(index<0||index>=10)IMAGES.fail('allocated variant slot');
 if(D.life.freed)D.access();return D.resolvePointer(D.data.getUint32(0x154+index*4,true));
}
function lockPixels(K,T){
 const d=T.data,raw=T.bytes;
 // The lookups before the first write only read; anything unusual takes the
 // checked lock from the start.
 if(T.life.freed)T.access();
 const plain=d.getUint8(0x138)===0&&d.getInt32(0x13c,true)>=0&&d.getInt32(0x140,true)>=0;
 const data=plain?T.resolvePointer(d.getUint32(0x134,true)):null,D=plain?textureData(K,data):null;
 if(D===null||d.getInt32(0x13c,true)>=10)return images(K).lockPixels(createNativeTextureStorage(raw));
 if(T.life.freed)T.access();d.setUint8(0x138,1);
 try{
  let cached=variantAt(T,D,data);
  if(nil(cached)||nil(xLock(K,cached)))images(K).buildVariant(createNativeTextureStorage(raw));
  cached=variantAt(T,D,data);
  const result=liveRecord(cached).field4;
  if(T.life.freed)T.access();d.setUint8(0x138,0);
  return result;
 }catch(error){
  if(!Number.isInteger(error?.nativeCode))throw error;
  const {world}=K,view=createNativeTextureStorage(raw),array=liveRecord(data).field154,index=view.field13c;
  if(!Array.isArray(array)||index<0||index>=array.length)IMAGES.fail('allocated variant slot');
  const cached=array[index];
  if(!nil(cached)){
   if(world?.destroyRawMemory!==undefined||liveRecord(cached).field0!==NATIVE_RAW_MEMORY_VTABLE)imagesCall(world,'destroyRawMemory',cached,1);
   else (K.destruction??=createNativeMemoryDestruction(world)).deleteMemory(cached,1);
   array[index]=null;
  }
  view.field138=0;
  const state=liveRecord(imagesCall(world,'getRawMemoryErrorState'));
  imagesCall(world,'reportRawMemoryDiagnostic',0x63ac58,0x644e30,0x14d,state.code);
  const current=liveRecord(imagesCall(world,'getRawMemoryErrorState'));
  const raised=new Error(`Native texture lock failed (${current.code}): ${current.parameter}`);
  raised.code=raised.nativeCode=current.code;raised.parameter=current.parameter;
  throw raised;
 }
}
function unlockPixels(K,T){
 const d=T.data;
 if(T.life.freed)T.access();
 const index=d.getInt32(0x13c,true),plain=d.getUint8(0x138)===0&&index>=0&&d.getInt32(0x140,true)>=0&&index<10;
 const data=plain?T.resolvePointer(d.getUint32(0x134,true)):null,D=plain?textureData(K,data):null;
 if(D===null)return images(K).unlockPixels(createNativeTextureStorage(T.bytes));
 if(D.life.freed)D.access();
 xUnlock(K,D.resolvePointer(D.data.getUint32(0x154+index*4,true)));
}

// 458740 on the coordinator's XColor (+40 of its frame).
const PEN=checked('Native Ballz pen');
// The +10f0 rotation pair a pen names: one plain projection per Ballz index.
// Only its token is stored (by owner and offset), so a projection made once
// serves later draws of the same allocation.
const angleViews=new WeakMap();
// The point the pen and paint rotations turn (texture-orientation.js, in place): nothing they call can reenter them.
const XYZ=new Int32Array(3);
const penStackArgs=Object.freeze([0x50]);
const penDot=(a,b,c,x,y,z)=>Math.trunc(((Math.imul(a,x)+Math.imul(b,y)+Math.imul(c,z))|0)/256);
const penAngle=(world,a,b)=>a===0&&b===0?0:nativeSignedRound(Math.atan2(a,b)*256/(world.global6631a0===undefined?6.283185307179586:world.global6631a0));
function penPrepare(K,h,index){
 const {world,memory,ballz}=K,C=PEN,{pen,state,frame}=h,S=K.S;
 if(!intact(K))return (K.penModule??=createNativeBallzPen(world)).prepare(h.actor,ballz,pen,state,frame,index);
 // data(pen): its bytes are checked once; later stores to them are not.
 if(S.life.freed)S.access();
 const p=S.data,at=S.offset+0x40,texture=P(K,C,zTextures(K),index*4),color=p.getInt32(at+4,true);
 if(nil(texture)||color<10||color>=150){p.setInt32(at+0x10,0,true);p.setInt32(at+0x14,0,true);p.setUint8(at+0x18,0);return;}
 recolor(K,texture,color);memory.writePointer(pen,0x10,texture);
 const ts=directSpan(K,texture);
 const t140=ts!==null&&0x144<=ts.length?ts.data.getInt32(ts.offset+0x140,true):C.i(texture,0x140);
 const t120=ts!==null&&0x124<=ts.length?ts.data.getInt32(ts.offset+0x120,true):C.i(texture,0x120);
 let band=Math.imul((t140+1)|0,10);if(t120<0)band=(band-10)|0;
 p.setInt32(at+0x14,band,true);
 p.setUint8(at+0x18,Number((ts!==null&&0x124<=ts.length&&ts.data.buffer instanceof ArrayBuffer&&ts.data.buffer!==p.buffer?t120:I(K,C,texture,0x120))>=0));
 if(!B(K,C,zModel(K),0x8e0+index*20)){p.setInt32(at+0x30,0,true);return;}
 const provide=world.getNativeBallzPenStackBytes,ordinary=provide===allocateNativeAutomaticBytes;
 let raw,released;
 if(ordinary){
  released=K.releasedBallzPen;
  if(released)K.releasedBallzPen=undefined;
  else if(K.pool&&K.pool.ballzPen){released=K.pool.ballzPen;K.pool.ballzPen=null;}
  if(released){raw=released.bytes;raw.fill(0);}
  else raw=Reflect.apply(provide,world,penStackArgs);
 }else if(provide!=null)raw=Reflect.apply(provide,world,penStackArgs);
 if(!(raw instanceof Uint8Array)||raw.length!==0x50)C.fail('getNativeBallzPenStackBytes(0x50)');
 // The frame is the kernel's own unless a callback replaced the heap's methods.
 // A provider can return a fresh view into Ballz. Registration checks its
 // range against live allocations before the first scratch write.
 const stackBuffer=raw.buffer;
 const F=frameSpan(K,raw,stackBuffer===ballz.buffer,released),sd=F===null?new DataView(stackBuffer,raw.byteOffset,raw.length):F.data;
 try{
 const points=framePoints(K,C,frame),point=viewOf(K,C,points),pointOffset=index*10;
 for(let j=0;j<9;j++)sd.setInt32(0x2c+j*4,j%4===0?256:0,true);
 const privatePoint=point.buffer instanceof ArrayBuffer&&point.buffer!==stackBuffer;
 const privateBallz=K.Z.data.buffer instanceof ArrayBuffer&&K.Z.data.buffer!==stackBuffer;
 const unhookedI32=dvProto.getInt32===origGetI32;
 let stateData=null,stateAt=0,privateState=false,privateInputs=false;
 let r0=0,r1=0,r2=0,useHead=false,a0=0,a1=0,a2=0,yaw=0,pitch=0,roll=0,tilt=0;
 let xx=0,xy=0,xz=0,yx=0,yy=0,yz=0,zx=0,zy=0,zz=0;
 for(let row=0;row<3;row++){
  XYZ[0]=sd.getInt32(0x2c+row*12,true);XYZ[1]=sd.getInt32(0x2c+row*12+4,true);XYZ[2]=sd.getInt32(0x2c+row*12+8,true);
  // A zero rotation leaves the three basis words intact. Read each angle in
  // native order so an invalid nonzero angle still faults on the same row.
  if(row===0||!privateInputs){
   r0=point.getInt8(pointOffset+6);r1=point.getInt8(pointOffset+7);r2=point.getInt8(pointOffset+8);
  }
  if(r0!==0||r1!==0||r2!==0)rotateNativeAddedOffsetInPlace(XYZ,r0,r1,r2);
  let privateModel=false;
  if(row===0||!privateInputs){
   const model=zModel(K),ms=directSpan(K,model),catOff=0x74+index*4;
   const category=ms!==null&&catOff>=0&&catOff+4<=ms.length?ms.data.getInt32(ms.offset+catOff,true):C.i(model,catOff);
   const head=NATIVE_HEAD_FLAGS[category];if(head===undefined)C.fail('native head category');
   privateModel=ms!==null&&ms.data.buffer instanceof ArrayBuffer&&ms.data.buffer!==stackBuffer;
   useHead=Boolean(head&&(index<zInt(K,0x150)||zActive(K)[index-zInt(K,0x150)]>0));
   if(useHead){
    if(stateData===null){
     const ss=spanOf(K,state);
     if(ss!==null&&!ss.life.freed&&(!ss.backed||state.backing===ss.held)&&ss.length>=0x60&&K.memory.bytes===K.methods[0]){stateData=ss.data;stateAt=ss.offset;}
     else stateData=viewOf(K,C,state);
     privateState=stateData.buffer instanceof ArrayBuffer&&stateData.buffer!==stackBuffer;
    }
    a0=stateData.getInt32(stateAt+0x54,true);a1=stateData.getInt32(stateAt+0x58,true);a2=stateData.getInt32(stateAt+0x5c,true);
   }
  }
  if(useHead&&(a0!==0||a1!==0||a2!==0))rotateHeadPointInPlace(XYZ,a0,a1,a2);
  if(row===0||!privateInputs){
   if(stateData===null){
    const ss=spanOf(K,state);
    if(ss!==null&&!ss.life.freed&&(!ss.backed||state.backing===ss.held)&&ss.length>=0x60&&K.memory.bytes===K.methods[0]){stateData=ss.data;stateAt=ss.offset;}
    else stateData=viewOf(K,C,state);
    privateState=stateData.buffer instanceof ArrayBuffer&&stateData.buffer!==stackBuffer;
   }
   yaw=stateData.getInt32(stateAt+0x40,true);pitch=stateData.getInt32(stateAt+0x48,true);roll=stateData.getInt32(stateAt+0x44,true);tilt=stateData.getInt32(stateAt+0x4c,true);
   if(row===0)privateInputs=unhookedI32&&privatePoint&&privateBallz&&privateModel&&privateState;
  }
  if(yaw!==0||pitch!==0||roll!==0||tilt!==0)rotateNativeActorPointInPlace(XYZ,yaw,pitch,roll,tilt);
  const x0=XYZ[0],x1=XYZ[1],x2=XYZ[2];
  sd.setInt32(0x2c+row*12,x0,true);sd.setInt32(0x2c+row*12+4,x1,true);sd.setInt32(0x2c+row*12+8,x2,true);
  if(row===0){xx=x0;xy=x1;xz=x2;}else if(row===1){yx=x0;yy=x1;yz=x2;}else{zx=x0;zy=x1;zz=x2;}
 }
 const old=0x10f8+index*52,d=viewOf(K,C,ballz),base=0x10e8+index*52;
 // 4589d0 computes transpose(previous)*current, wrapping each product/sum.
 // Each column of the prior orientation is used for three dot products.
 // Its bytes stay fixed only when private and separate from the output frame.
 const privatePrior=d.buffer instanceof ArrayBuffer&&d.buffer!==stackBuffer&&old>=0&&old+36<=d.byteLength;
 let fastRow2=false;
 if(ordinary&&F!==null&&F.access===FRAME&&privatePrior&&base>=0&&stackBuffer instanceof ArrayBuffer&&FrameBytes.prototype.getInt32===origFrameGetInt32&&unhookedI32){
  const scaleDesc=Object.getOwnPropertyDescriptor(world,'global6631a0');
  fastRow2=scaleDesc!==undefined?('value' in scaleDesc&&(typeof scaleDesc.value==='number'||scaleDesc.value===undefined)):!('global6631a0' in world);
 }
 if(fastRow2){
  // Only row 2 (+20, +24, +28) feeds the angle lookup. An ordinary private
  // frame never escapes after this point.
  const a=d.getInt32(old+8,true),b=d.getInt32(old+20,true),c=d.getInt32(old+32,true);
  const x=penDot(a,b,c,xx,yx,zx),y=penDot(a,b,c,xy,yy,zy),z=penDot(a,b,c,xz,yz,zz);
  const dx=penAngle(world,x,z);d.setInt32(base,dx,true);
  const dy=penAngle(world,y,z);d.setInt32(base+4,dy,true);d.setInt32(base+8,(d.getInt32(base+8,true)+dx)|0,true);d.setInt32(base+12,(d.getInt32(base+12,true)+dy)|0,true);
  d.setInt32(old,xx,true);d.setInt32(old+4,xy,true);d.setInt32(old+8,xz,true);
  d.setInt32(old+12,yx,true);d.setInt32(old+16,yy,true);d.setInt32(old+20,yz,true);
  d.setInt32(old+24,zx,true);d.setInt32(old+28,zy,true);d.setInt32(old+32,zz,true);
 }else{
  if(privatePrior&&stackBuffer instanceof ArrayBuffer&&ArrayBuffer.isView(raw)&&Object.getPrototypeOf(raw)===Uint8Array.prototype&&!Object.hasOwn(raw,'buffer')){
   // The current basis starts at +2c, immediately after the nine output
   // DWORDs. No product store touches it. The final publication below still
   // reads it again after the world's angle-scale lookup can run a callback.
   const mxx=sd.getInt32(0x2c,true),mxy=sd.getInt32(0x30,true),mxz=sd.getInt32(0x34,true);
   const myx=sd.getInt32(0x38,true),myy=sd.getInt32(0x3c,true),myz=sd.getInt32(0x40,true);
   const mzx=sd.getInt32(0x44,true),mzy=sd.getInt32(0x48,true),mzz=sd.getInt32(0x4c,true);
   for(let r=0;r<3;r++){
    const column=old+r*4,a=d.getInt32(column,true),b=d.getInt32(column+12,true),c=d.getInt32(column+24,true),out=8+r*12;
    sd.setInt32(out,penDot(a,b,c,mxx,myx,mzx),true);
    sd.setInt32(out+4,penDot(a,b,c,mxy,myy,mzy),true);
    sd.setInt32(out+8,penDot(a,b,c,mxz,myz,mzz),true);
   }
  }else if(privatePrior){
   for(let r=0;r<3;r++){
    const column=old+r*4,a=d.getInt32(column,true),b=d.getInt32(column+12,true),c=d.getInt32(column+24,true);
    for(let j=0;j<3;j++){
     const p=0x2c+j*4;
     const sum=(Math.imul(a,sd.getInt32(p,true))+Math.imul(b,sd.getInt32(p+12,true))+Math.imul(c,sd.getInt32(p+24,true)))|0;
     sd.setInt32(8+r*12+j*4,Math.trunc(sum/256),true);
    }
   }
  }else for(let r=0;r<3;r++)for(let c=0;c<3;c++){
   let sum=0;for(let k=0;k<3;k++)sum=(sum+Math.imul(d.getInt32(old+k*12+r*4,true),sd.getInt32(0x2c+k*12+c*4,true)))|0;
   sd.setInt32(8+r*12+c*4,Math.trunc(sum/256),true);
  }
  const x=sd.getInt32(0x20,true),y=sd.getInt32(0x24,true),z=sd.getInt32(0x28,true);
  const dx=penAngle(world,x,z);d.setInt32(base,dx,true);
  const dy=penAngle(world,y,z);d.setInt32(base+4,dy,true);d.setInt32(base+8,(d.getInt32(base+8,true)+dx)|0,true);d.setInt32(base+12,(d.getInt32(base+12,true)+dy)|0,true);
  for(let j=0;j<9;j++)d.setInt32(old+j*4,sd.getInt32(0x2c+j*4,true),true);
 }
 // A base Ballz is its own owner, at relative offset 0.
 const owner=K.memory.owner===K.owner&&!K.Z.life.freed?ballz:memory.owner(ballz),relative=owner===ballz&&intact(K)?0:C.bytes(ballz).byteOffset-C.bytes(owner).byteOffset;
 let views=angleViews.get(owner);if(!views)angleViews.set(owner,views=new Map());
 const key=relative+base+8;let view=views.get(key);if(!view)views.set(key,view=nativePlainHeapRecord(memory,owner,key,8));
 memory.writePointer(pen,0x30,view);
 if(F===null)memory.releaseStackStorage(raw);else frameRelease(K,F,raw);
 if(ordinary&&F?.access===FRAME&&F.life===FRAME_FREED)K.releasedBallzPen=F;
 }catch(error){frameError(K,F,raw,error,false);throw error;}
}

// 458b70 PaintBall lists for the coordinator's XColor, with 474640 prepare,
// 4748d0 placement and 474b30 draw. A paint row is the registered byte view
// heap.bytes(storage,row*0x90,0x90), as in the checked code; its XColor at
// +4c (pointers +10/+30/+3c) and rectangle at +6c are spans of that view.
const PAINT=checked('Native Ballz paint');
// The checked module's view(p,o,n,pointers): a plain projection of p's owner.
const paintView=(p,o,n,pointers=PTR_NONE)=>{const h=nativeRuntimeMemoryFor(p),owner=h.owner(p),at=PAINT.bytes(p).byteOffset-owner.byteOffset+o;return nativePlainHeapRecord(h,owner,at,n,pointers);};
// A projection whose only use is its pointer token, which is per owner and
// offset: one is made per owner offset and kept.
const tokenViews=new WeakMap();
// For a live view p whose span is R (the heap's methods as the context found
// them), owner(p) is R's allocation and p starts R.offset into it.
function tokenView(K,R,p,o,n){
 const memory=K.memory,fast=R!==null&&!R.backed&&!R.life.freed&&intact(K)&&memory.owner===K.owner;
 const owner=fast?R.bytes:memory.owner(p),at=fast?R.offset+o:PAINT.bytes(p).byteOffset-owner.byteOffset+o;
 let views=tokenViews.get(owner);if(!views)tokenViews.set(owner,views=new Map());
 let view=views.get(at);if(!view)views.set(at,view=nativePlainHeapRecord(memory,owner,at,n));
 return view;
}
const derived=(s,offset,length)=>({memory:s.memory,access:s.access,life:s.life,data:s.data,bytes:s.bytes,offset:s.offset+offset,length,
 resolvePointer:s.resolvePointer,direct:s.direct,backed:s.backed,held:s.held});
const round87=n=>{if(Number.isNaN(n))return -2147483648;if(n===0)return 0;const t=Math.trunc(n),integer=Number.isFinite(t)&&t>=-2147483648&&t<=2147483647?t:-2147483648;return n>0?(integer+Number(!(n-integer<0.5)))|0:(integer-Number(!(integer-n<0.5)))|0;};
const movePaintRect=(R,x,y)=>{
 spanSetInt(R,0x6c,(spanInt(R,0x6c)+x)|0);spanSetInt(R,0x74,(spanInt(R,0x74)+x)|0);
 spanSetInt(R,0x70,(spanInt(R,0x70)+y)|0);spanSetInt(R,0x78,(spanInt(R,0x78)+y)|0);
};
function paint(K,h,index){
 const {world,memory:heap,ballz}=K,C=PAINT,{destination,state,frame,pen:parentPen}=h;
 const raw=callIn1(C,world,'getNativeBallzPaintStackBytes',0x30);if(!(raw instanceof Uint8Array)||raw.length!==0x30)C.fail('actual48-byte automatic storage');
 const Q=frameSpan(K,raw),stack=raw;
 if(Q===null)return (K.paintModule??=createNativeBallzPaint(world)).registered(ballz,destination,index,parentPen,state,frame,heap,stack);
 // point: the frame's 12-byte record at +24. A row that starts after the
 // heap's methods were replaced is the checked row.
 let point;const pointRecord=()=>point??=createNativeHeapRecordViews(heap,escape(K,Q,stack)).record(0x24,12);
 const privateBallz=K.Z.data.buffer instanceof ArrayBuffer;
 try{
  const count=I(K,C,zModel(K),0x8e8+index*20),size=(I(K,C,parentPen,0x28)-I(K,C,parentPen,0x20)-1)|0;
  if(size>=4)for(let row=count-1;row>=0;row--){
   if(!intact(K)){(K.paintModule??=createNativeBallzPaint(world)).drawRow(ballz,destination,index,parentPen,state,frame,heap,pointRecord(),row,size);continue;}
   let model=zModel(K),ms=directSpan(K,model);
   const storage=P(K,C,model,0x8e4+index*20),bytes=paintRow(K,storage,row*0x90),R=paintPrepare(K,bytes,size,Q);
   const p=viewOf(K,C,framePoints(K,C,frame)),offset=index*10;
   XYZ[0]=fInt(Q,0x24);XYZ[1]=fInt(Q,0x28);XYZ[2]=fInt(Q,0x2c);
   rotateNativeAddedOffsetInPlace(XYZ,p.getInt8(offset+6),p.getInt8(offset+7),p.getInt8(offset+8));
   fSetInt(Q,0x24,XYZ[0]);fSetInt(Q,0x28,XYZ[1]);fSetInt(Q,0x2c,XYZ[2]);
   if(!privateBallz){model=zModel(K);ms=directSpan(K,model);}
   const catOff=0x74+index*4;
   const category=ms!==null&&catOff>=0&&catOff+4<=ms.length?ms.data.getInt32(ms.offset+catOff,true):C.i(model,catOff);
   const head=NATIVE_HEAD_FLAGS[category];if(head===undefined)C.fail('native head category');
   const ss=directSpan(K,state);
   if(head&&(index<zInt(K,0x150)||zActive(K)[index-zInt(K,0x150)]>0)){
    let a0,a1,a2;
    if(ss!==null&&0x60<=ss.length){const sd=ss.data,so=ss.offset;a0=sd.getInt32(so+0x54,true);a1=sd.getInt32(so+0x58,true);a2=sd.getInt32(so+0x5c,true);}
    else{a0=I(K,C,state,0x54);a1=I(K,C,state,0x58);a2=I(K,C,state,0x5c);}
    rotateHeadPointInPlace(XYZ,a0,a1,a2);fSetInt(Q,0x24,XYZ[0]);fSetInt(Q,0x28,XYZ[1]);fSetInt(Q,0x2c,XYZ[2]);
   }
   {
    let yaw,pitch,roll,tilt;
    if(ss!==null&&0x50<=ss.length){const sd=ss.data,so=ss.offset;yaw=sd.getInt32(so+0x40,true);pitch=sd.getInt32(so+0x48,true);roll=sd.getInt32(so+0x44,true);tilt=sd.getInt32(so+0x4c,true);}
    else{yaw=I(K,C,state,0x40);pitch=I(K,C,state,0x48);roll=I(K,C,state,0x44);tilt=I(K,C,state,0x4c);}
    rotateNativeActorPointInPlace(XYZ,yaw,pitch,roll,tilt);
   }
   fSetInt(Q,0x24,XYZ[0]);fSetInt(Q,0x28,XYZ[1]);fSetInt(Q,0x2c,XYZ[2]);
   // The XColor starts at +4c in this row. Keep using the row's live span
   // until a visible circle actually needs a separate pen projection.
   const rDirect=R!==null&&!R.life.freed&&(!R.backed||bytes.backing===R.held)&&R.direct();
   const override=rDirect&&0x4c<=R.length?R.data.getInt32(R.offset+0x48,true):C.i(bytes,0x48);
   if(override>=0){const color=I(K,C,ballz,0x7aec+override*4);if(color>=0)spanSetInt(R,0x50,color);}
   let color=spanInt(R,0x50);const shade=I(K,C,ballz,0xa220+index*4);if(color>=10&&color<150){const band=Math.trunc((color-10)/10);color=Math.max(band*10+10,Math.min(band*10+19,(color+shade)|0));}spanSetInt(R,0x50,color);
   const textureIndex=rDirect&&0x38<=R.length?R.data.getInt32(R.offset+0x34,true):C.i(bytes,0x34);
   if(textureIndex>=0){
    if(!privateBallz)model=zModel(K);
    const textures=P(K,C,model,0x8cc);
    if(nil(textures)&&textureIndex===0){paintDraw(K,bytes,R,destination,Q,parentPen);continue;}
    const texture=P(K,C,textures,textureIndex*4);
    if(nil(texture)||color<10||color>=150){heap.writePointer(bytes,0x5c,null);spanSetInt(R,0x60,0);spanSetByte(R,0x64,0);}
    else{
     recolor(K,texture,color);heap.writePointer(bytes,0x5c,texture);
     const ts=directSpan(K,texture);
     const t140=ts!==null&&0x144<=ts.length?ts.data.getInt32(ts.offset+0x140,true):C.i(texture,0x140);
     const t120=ts!==null&&0x124<=ts.length?ts.data.getInt32(ts.offset+0x120,true):C.i(texture,0x120);
     let band=Math.imul((t140+1)|0,10);if(t120<0)band=(band-10)|0;spanSetInt(R,0x60,band);
     spanSetByte(R,0x64,Number((ts!==null&&0x124<=ts.length&&ts.data.buffer instanceof ArrayBuffer&&ts.data.buffer!==R.data.buffer?t120:I(K,C,texture,0x120))>=0));
     if(!nil(P(K,C,parentPen,0x30))&&!nil(spanPointer(R,0x7c))){
      const target=spanPointer(R,0x7c),A=recordSpan(K,target,8),angles=A?null:paintView(target,0,8),base=0x10e8+index*52;
      if(A){
       spanSetInt(A,0,(spanInt(A,0)+I(K,C,ballz,base))|0);
       spanSetInt(A,4,(spanInt(A,4)+I(K,C,ballz,base+4))|0);
      }else{
       angles.field0=(angles.field0+I(K,C,ballz,base))|0;
       angles.field4=(angles.field4+I(K,C,ballz,base+4))|0;
      }
     }
    }
   }
   paintDraw(K,bytes,R,destination,Q,parentPen);
  }
  frameRelease(K,Q,stack);
 }catch(error){frameError(K,Q,stack,error,true);throw error;}
}
// heap.bytes(storage,at,0x90): a new view of those bytes, registered with
// storage's allocation. While storage has a live span of the heap (its
// methods its own) that holds them, that view is kept for later rows and
// draws at the same absolute offset: a later call would make an equal one
// (same allocation, buffer and range). Otherwise, and where bytes() would
// return storage's own view, it is bytes() itself.
const paintRows=new WeakMap();
function paintRow(K,storage,at){
 const memory=K.memory,s=intact(K)?freshSpan(K,storage):null;
 if(s===null||at<0||at+0x90>s.length||(at===0&&s.length===0x90))return memory.bytes(storage,at,0x90);
 let rows=paintRows.get(storage);if(rows===undefined)paintRows.set(storage,rows=new Map());
 const key=s.offset+at;let view=rows.get(key);if(view===undefined)rows.set(key,view=memory.bytes(storage,at,0x90));
 return view;
}
// 474640 for the paint row bytes; returns the row's span (checked once, as data(paint)).
function paintPrepare(K,bytes,size,Q){
 const C=PAINT,d=viewOf(K,C,bytes),R=spanOf(K,bytes);
 const rDirect=R!==null&&!R.life.freed&&(!R.backed||bytes.backing===R.held)&&R.direct();
 const rData=rDirect?R.data:null,rOff=rDirect?R.offset:0,rLen=rDirect?R.length:0;
 const prevSize=rData!==null&&0x20<=rLen?rData.getInt32(rOff+0x1c,true):C.i(bytes,0x1c);
 if(size!==prevSize){
  const pct=rData!==null&&0x1c<=rLen?rData.getInt32(rOff+0x18,true):C.i(bytes,0x18);
  const diameter=Math.trunc(Math.imul(pct,size)/100)|0;
  d.setInt32(0x24,diameter,true);d.setInt32(0x6c,0,true);d.setInt32(0x70,0,true);d.setInt32(0x74,(diameter+1)|0,true);d.setInt32(0x78,(diameter+1)|0,true);d.setInt32(0x1c,size,true);
  writeNativePaintOffsets(d,half(size),round87);
 }
 const heap=K.memory;heap.writePointer(bytes,0x7c,tokenView(K,R,bytes,0x3c,8));heap.writePointer(bytes,0x5c,null);
 if(rData!==null&&0x3c<=rLen){
  fSetInt(Q,0x24,rData.getInt32(rOff+0x28,true));fSetInt(Q,0x28,rData.getInt32(rOff+0x2c,true));fSetInt(Q,0x2c,rData.getInt32(rOff+0x30,true));
  d.setInt32(0x50,rData.getInt32(rOff+0x38,true),true);
 }else{
  fSetInt(Q,0x24,I(K,C,bytes,0x28));fSetInt(Q,0x28,I(K,C,bytes,0x2c));fSetInt(Q,0x2c,I(K,C,bytes,0x30));d.setInt32(0x50,I(K,C,bytes,0x38),true);
 }
 return R;
}
// 4748d0 placement and 474b30 draw of one paint row.
function paintDraw(K,bytes,R,destination,Q,parentPen){
 const {world,memory:heap}=K,C=PAINT;
 // view(parentPen,0x20,16): the coordinator's rectangle; then place's data(paint).
 if(K.S.life.freed)K.S.access();
 viewOf(K,C,bytes);
 const rDirect=R!==null&&!R.life.freed&&(!R.backed||bytes.backing===R.held)&&R.direct();
 let projectedExtent;
 const projFlag=rDirect&&0x45<=R.length?R.bytes[R.offset+0x44]:C.b(bytes,0x44);
 if(projFlag){
  const pz=fInt(Q,0x2c);if(pz>=0)return;
  const halfSize=rDirect&&0x24<=R.length?R.data.getInt32(R.offset+0x20,true):C.i(bytes,0x20);
  const distance=Math.min(halfSize,(-fInt(Q,0x2c))|0);if(halfSize===0)C.fail('nonzero projected radius');
  const fullDiam=rDirect&&0x28<=R.length?R.data.getInt32(R.offset+0x24,true):C.i(bytes,0x24);
  const diameter=Math.trunc(Math.imul(fullDiam,distance)/halfSize)|0;if(diameter<=1)return;
  projectedExtent=(diameter+1)|0;
  spanSetInt(R,0x6c,0);spanSetInt(R,0x70,0);spanSetInt(R,0x74,projectedExtent);spanSetInt(R,0x78,projectedExtent);
 }
 const privateRow=R.data.buffer instanceof ArrayBuffer;
 let right,left,bottom,top;
 if(privateRow&&projectedExtent!==undefined){
  // Projection just wrote each word. No callback intervenes before centering.
  right=bottom=projectedExtent;left=top=0;
 }else{right=spanInt(R,0x74);left=spanInt(R,0x6c);bottom=spanInt(R,0x78);top=spanInt(R,0x70);}
 const ownX=half((right+left)|0),ownY=half((bottom+top)|0),centerX=half((spanInt(K.S,0x68)+spanInt(K.S,0x60))|0),centerY=half((spanInt(K.S,0x6c)+spanInt(K.S,0x64))|0);
 const dx=(centerX-ownX)|0,dy=(centerY-ownY)|0;
 if(privateRow){
  // Each coordinate occupies a different word. Reuse the four private
  // values just read for centering and keep the native store order.
  left=(left+dx)|0;spanSetInt(R,0x6c,left);right=(right+dx)|0;spanSetInt(R,0x74,right);
  top=(top+dy)|0;spanSetInt(R,0x70,top);bottom=(bottom+dy)|0;spanSetInt(R,0x78,bottom);
 }else movePaintRect(R,dx,dy);
 let x=fInt(Q,0x24),y=fInt(Q,0x28);
 if(fInt(Q,0x2c)>0){
  if(x===0&&y===0)return;
  const length=Math.sqrt((Math.imul(x,x)+Math.imul(y,y))|0);
  const baseRadius=rDirect&&0x24<=R.length?R.data.getInt32(R.offset+0x20,true):C.i(bytes,0x20);
  const radius=(baseRadius+fInt(Q,0x2c))|0;
  y=round87(Math.imul(y,radius)/length);x=round87(Math.imul(x,radius)/length);
  movePaintRect(R,x,y);
 }else if(privateRow){
  // The point was sampled after centering, including when it aliases the
  // rectangle. No intervening write can change these four private words.
  spanSetInt(R,0x6c,(left+x)|0);spanSetInt(R,0x74,(right+x)|0);spanSetInt(R,0x70,(top+y)|0);spanSetInt(R,0x78,(bottom+y)|0);
 }else movePaintRect(R,x,y);
 heap.writePointer(bytes,0x88,parentPen);
 if(world.drawNativeSurfaceCircle467500===undefined)circle(K,destination,bytes,derived(R,0x4c,64));else callIn(C,world,'drawNativeSurfaceCircle467500',destination,recordOf(bytes));
 heap.writePointer(bytes,0x88,null);
}

// 466920 for a base pen or paint row whose XColor span is P.
const CLIPPED=checked('Native clipped circle',p=>nativeRuntimeMemoryFor(p)?.bytes(p)??(p instanceof Uint8Array?p:CLIPPED.fail('explicit bytes')));
function finishClipped(K,Q,stack,ordinary,drawn){
 frameRelease(K,Q,stack);
 if(ordinary&&Q.access===FRAME&&Q.life===FRAME_FREED)K.releasedClippedCircle=Q;
 return drawn;
}
function clipped(K,surface,pen,P){
 const {world,memory:heap}=K,C=CLIPPED;
 if(typeof world.getNativeClippedCircleStackBytes!=='function')C.fail('getNativeClippedCircleStackBytes');
 const provide=world.getNativeClippedCircleStackBytes,ordinary=provide===allocateNativeAutomaticBytes;
 let raw,released;
 if(ordinary){
  released=K.releasedClippedCircle;
  if(released)K.releasedClippedCircle=undefined;
  else if(K.pool&&K.pool.clippedCircle){released=K.pool.clippedCircle;K.pool.clippedCircle=null;}
  if(released){raw=released.bytes;raw.fill(0);}
  else raw=Function.prototype.call.call(provide,world,0x60);
 }else raw=Function.prototype.call.call(provide,world,0x60);
 if(raw?.then)C.fail('synchronous getNativeClippedCircleStackBytes');
 if(!(raw instanceof Uint8Array)||raw.length!==0x60)C.fail('actual96-byte automatic storage');
 const Q=frameSpan(K,raw,false,released),S=recordSpan(K,surface,0xac),stack=raw;
 // The captured parent: the pen's +3c XColor, read before any write.
 let parentValue,PP;
 try{parentValue=S!==null&&!P.life.freed&&intact(K)&&Q!==null?spanPointer(P,0x3c):null;PP=parentValue===null?null:recordSpan(K,parentValue,64);}catch(error){frameError(K,Q,stack,error,false);throw error;}
 if(PP===null){escape(K,Q,stack);return (K.clippedModule??=createNativeClippedCircle(world)).registered(surface,recordOf(pen),heap,raw,stack);}
 const data=v=>viewOf(K,C,v),bytes=C.bytes,pi=o=>spanInt(P,o),si=o=>spanInt(S,o);
 const global=(name,service)=>world[name]===undefined?callIn0(C,world,service):world[name];
 const mapped=n=>nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),n===255?244:n===0?245:n===8?7:n===9?248:n);
 const triangle=n=>{const product=Math.imul(n-1,n);return ((product-(product>>31))|0)>>1;};
 const virtual=slot=>{const table=spanPointer(S,0);if(table?.address===0x5aa34c)return slot===0x10?spanInt(S,0x1c):spanPointer(S,0x94);return callIn(C,world,'invokeNativeClippedCircleVirtual',surface,table,slot);};
 // A projection of the live parent, as record(p.field3c,64) at the point of use.
 const parentReader=value=>{const L=value===parentValue?PP:recordSpan(K,value,64);if(L)return o=>spanInt(L,o);const r=plainRecord(C,value,64,PTR_NONE);return o=>r[`field${o.toString(16)}`];};
 const vectorAt=(owner,offset)=>{const G=recordSpan(K,owner,0);return G&&offset>=0&&offset+12<=G.length?spanPointer(G,offset):plainRecord(C,heap.bytes(owner,offset,12),12,PTR_0).field0;};
 try{
  const size=(((pi(0x28)-pi(0x20))|0)-1)|0,color=mapped(pi(4));raw[0x48]=color;
  const pixelStart=(get,size)=>{const stride=virtual(0x10);return Math.imul((Math.imul((si(0x18)-get(0x24)-si(0x10)-size)|0,Math.trunc(stride/3))+si(0xc)+get(0x20))|0,3);};
  const wordOffsets=(fuzz,size)=>({data:data(vectorAt(surface,0x2c+Math.imul(fuzz,12))),at:Math.imul(triangle(size),2)});
  let destination=pixelStart(pi,size);const pixelBytes=bytes(virtual(4)),childIndex=triangle(size),widths=data(world.global663530),child=wordOffsets(pi(0xc),size);
  const edge=pi(8)<0?color:mapped(pi(8));raw[0x30]=edge;
  const captured=parentReader(spanPointer(P,0x3c)),thickness=(pi(0x1c)-1)|0,parentSize=(((captured(0x28)-captured(0x20))|0)-1)|0;
  fSetInt(Q,0x2c,thickness);
  let parentDestination=pixelStart(captured,parentSize);const parentPixels=bytes(virtual(4));
  if(parentPixels.buffer!==pixelBytes.buffer)C.fail('comparable surface pixel addresses');parentDestination=(parentDestination+parentPixels.byteOffset-pixelBytes.byteOffset)|0;
  let parentIndex=triangle(parentSize);const parent=wordOffsets(captured(0xc),parentSize),live=parentReader(spanPointer(P,0x3c)),inset=Math.max(0,(live(0x1c)-1)|0);
  const left=(live(0x20)+inset)|0,top=(live(0x24)+inset)|0,right=(live(0x28)-inset)|0,bottom=(live(0x2c)-inset)|0;
  const skip=Math.max(0,(top-pi(0x24))|0),end=(size-Math.max(0,(pi(0x2c)-bottom)|0))|0;
  if(end<=skip||pi(0x20)>=right||pi(0x24)>=bottom||pi(0x28)<=left||pi(0x2c)<=top)return finishClipped(K,Q,stack,ordinary,false);
  const advance=(live(0x2c)-pi(0x2c)-end+size)|0;
  for(let i=0;i<advance;i++){parentDestination=(parentDestination+Math.imul(parent.data.getInt16(parent.at,true),3))|0;parent.at+=2;parentIndex++;}
  const palette=palettes(K,C),fill=(at,count,index)=>fillNativePaletteSpan(pixelBytes,palette(),at,count,index);
  let clipStart;
  const clippedSpan=width=>{
   parentDestination=(parentDestination+Math.imul(parent.data.getInt16(parent.at,true),3))|0;
   const offset=(Math.trunc(((parentDestination-destination)|0)/3)+inset)|0,parentWidth=(widths.getUint8(parentIndex)-Math.imul(inset,2))|0;
   clipStart=offset>0?offset:0;
   return offset>0?Math.min((width-offset)|0,parentWidth):Math.min(width,(parentWidth+offset)|0);
  };
  if(!nil(spanPointer(P,0x10))){
   const pointer=world.prepareNativeFilledCircleTexture4643d0===undefined?prepareTexture(K,surface,pen,P,size,Q,0x2c,stack,true):callIn(C,world,'prepareNativeFilledCircleTexture4643d0',surface,recordOf(pen),size,createNativeHeapRecordViews(heap,escape(K,Q,stack)).record(0x2c,4));
   textureWindow(K,C,pointer);const texture=K.winBytes,textureBase=K.winBase,textureSize=K.winSize;let delta=child.data.getInt16(child.at,true);child.at+=2;let source=delta;destination=(destination+Math.imul(delta,3))|0;
   for(let remaining=size,row=0;remaining>skip;remaining--,row++){
    if(remaining<=end){
     const count=clippedSpan(widths.getUint8(childIndex+row));
     if(count>0){const selective=spanByte(P,0x18)!==0,shift=pi(0x14);copyNativeTextureSpanAt(pixelBytes,palette(),destination+clipStart*3,texture,textureBase,textureSize,source+clipStart,count,selective,shift);}
     parentIndex++;parent.at+=2;
    }
    delta=child.data.getInt16(child.at,true);child.at+=2;destination=(destination+Math.imul(delta,3))|0;source=(source+delta+fInt(Q,0x2c))|0;
   }
   const owner=spanPointer(P,0x10),T=recordSpan(K,owner,4),table=T?spanPointer(T,0):plainRecord(C,owner,4,PTR_0).field0;
   if(world.invokeNativeClippedCircleTextureVirtual!==undefined)callIn(C,world,'invokeNativeClippedCircleTextureVirtual',owner,table,8);
   else if(world.invokeNativeTextureSurfaceVirtual!==undefined)callIn(C,world,'invokeNativeTextureSurfaceVirtual',owner,table,8);
   else textureInvoke(K,owner,table,8);
  }else{
   const outlined=size>Math.imul(thickness,2)&&pi(0x1c)!==-1;
   let innerIndex=0,innerOffset=0,outerOffset=childIndex,offsets=null;
   if(outlined){innerIndex=triangle((size-Math.imul(thickness,2))|0);innerOffset=innerIndex;offsets=data(plainRecord(C,heap.bytes(world.global663328,Math.imul(pi(0xc),12),12),12,PTR_0).field0);}
   for(let remaining=size,row=0;remaining>skip;remaining--,row++){
    destination=(destination+Math.imul(child.data.getInt16(child.at,true),3))|0;child.at+=2;
    const innerRow=remaining>thickness&&remaining<=((size-thickness)|0);
    if(remaining<=end){
     const width=widths.getUint8(childIndex+row),spanCount=clippedSpan(width);
     if(spanCount>0){
      if(!outlined)fill(destination+clipStart*3,spanCount,pi(0x1c)===-1?color:edge);
      else if(!innerRow)fill(destination+clipStart*3,spanCount,edge);
      else{
       const difference=(width-widths.getUint8(innerIndex))|0,candidate=(offsets.getInt8(innerOffset)-offsets.getInt8(outerOffset)+thickness)|0;
       const leftEdge=candidate<1?1:candidate>difference?difference:candidate,rightEdge=(difference-leftEdge)|0;
       let at=destination+clipStart*3,count=spanCount,offset=clipStart,leftRemaining=(leftEdge-offset)|0;
       if(leftRemaining>0){const n=Math.min(count,leftRemaining);fill(at,n,edge);at+=n*3;count-=n;offset=0;}else offset=(offset-leftEdge)|0;
       if(count>0){const middle=(width-rightEdge-leftEdge-offset)|0;if(middle>0){const n=Math.min(count,middle);fill(at,n,color);at+=n*3;count-=n;}if(count>0)fill(at,Math.min(count,rightEdge),edge);}
      }
     }
     parentIndex++;parent.at+=2;
    }
    if(outlined&&innerRow){innerIndex++;innerOffset++;}outerOffset++;
   }
  }
  return finishClipped(K,Q,stack,ordinary,true);
 }catch(error){frameError(K,Q,stack,error,true);throw error;}
}

// 468470 for the polygon at base of a span: the scanline module's rasterAt
// with its global vector read through world (as its accessors do) and the
// fuzz vector through a span of the fuzz storage.
const SCAN=checked('Native line scanlines',p=>{const m=nativeRuntimeMemoryFor(p);if(!m)SCAN.fail('actual shared storage');return m.bytes(p);});
// Two little-endian DWORDs (32767, -32768) as one host-endian fill value.
const emptyScanRow=new BigUint64Array(Uint8Array.of(255,127,0,0,0,128,255,255).buffer)[0];
const scanLittleEndian=new Uint16Array(Uint8Array.of(1,0).buffer)[0]===1;
const scanRowViews=new WeakMap(),scanInt32Views=new WeakMap();
function scanData(K,v){
 if(K.spans&&K.methods&&K.memory.bytes===K.methods[0]){
  const s=spanOf(K,v);
  if(s!==null&&!s.backed&&!s.life.freed)return s.bytes===v?s.data:nativeByteDataView(v);
 }
 return SCAN.data(v);
}
function scanInt32(d){
 if(!scanLittleEndian||dvProto.getInt32!==origGetI32||dvProto.setInt32!==origSetI32)return null;
 if(Object.getPrototypeOf(d)!==dvProto||Object.hasOwn(d,'getInt32')||Object.hasOwn(d,'setInt32'))return null;
 const buf=d.buffer;
 if(!(buf instanceof ArrayBuffer)||buf.resizable||(d.byteOffset&3)!==0)return null;
 let arr=scanInt32Views.get(d);
 if(arr===undefined){arr=new Int32Array(buf,d.byteOffset,d.byteLength>>>2);scanInt32Views.set(d,arr);}
 return arr;
}
function clearScanRows(rows,count){
 if(count>=64&&rows.buffer instanceof ArrayBuffer&&!rows.buffer.resizable&&
    rows.byteOffset%8===0&&count*8<=rows.byteLength){
  let pairs=scanRowViews.get(rows);
  if(!pairs){pairs=new BigUint64Array(rows.buffer,rows.byteOffset,Math.floor(rows.byteLength/8));scanRowViews.set(rows,pairs);}
  pairs.fill(emptyScanRow,0,count);
  return;
 }
 const i32=count*8<=rows.byteLength?scanInt32(rows):null;
 if(i32!==null){
  for(let y=count-1;y>=0;y--){const i=y*2;i32[i]=32767;i32[i+1]=-32768;}
  return;
 }
 for(let y=count-1;y>=0;y--){rows.setInt32(y*8,32767,true);rows.setInt32(y*8+4,-32768,true);}
}
// The world's scanline vector (global663488 pointer, +48c count, +490
// capacity) read through world as its accessors read it, and one edge visit.
const scanGlobal=(world,C,n)=>{if(world[n]===undefined)C.fail(n);return world[n];};
const scanVector=(world,C)=>({get field0(){return scanGlobal(world,C,'global663488');},set field0(x){world.global663488=x;},get field4(){return scanGlobal(world,C,'global66348c');},set field4(x){world.global66348c=x;},get field8(){return scanGlobal(world,C,'global663490');},set field8(x){world.global663490=x;}});
const visitEdge=(d,x,y)=>{if(x<d.getInt32(y*8,true))d.setInt32(y*8,x,true);if(x>d.getInt32(y*8+4,true))d.setInt32(y*8+4,x,true);};
const visitEdgeI32=(i32,x,y)=>{const i=y*2;if(x<i32[i])i32[i]=x;if(x>i32[i+1])i32[i+1]=x;};
// Continue a shallow edge after its first point. dx and dy are doubled
// endpoint distances, as in the checked scan converter.
export function extendNativeShallowLineRows(edges,x,y,tx,dx,dy,sx,sy){
 let error=dy-dx/2;
 while(x!==tx){
  if(error<0){
   const steps=Math.min(Math.abs(tx-x),Math.ceil(-error/dy));
   x+=sx*steps;error+=dy*steps;visitEdge(edges,x,y);
   if(x===tx)break;
  }
  x+=sx;y+=sy;error+=dy-dx;visitEdge(edges,x,y);
 }
}
function extendShallowLineRowsI32(i32,x,y,tx,dx,dy,sx,sy){
 let error=dy-dx/2;
 while(x!==tx){
  if(error<0){
   const steps=Math.min(Math.abs(tx-x),Math.ceil(-error/dy));
   x+=sx*steps;error+=dy*steps;visitEdgeI32(i32,x,y);
   if(x===tx)break;
  }
  x+=sx;y+=sy;error+=dy-dx;visitEdgeI32(i32,x,y);
 }
}
const reserveScanRows=(K,vector,count,width)=>(K.scan??=createNativeLineScanlines(K.world)).reserve(vector,count,width);
function raster(K,Q,base,freshPolygon){
 // Up to the fuzz test this makes no closures: the reads, stores and their
 // order are those of the accessor object and once() readers below.
 const {world}=K,C=SCAN;
 if(scanGlobal(world,C,'global66348c')<fInt(Q,base+0x2c)){const v=scanVector(world,C),wanted=Math.max(fInt(Q,base+0x2c),v.field4*2|0);reserveScanRows(K,v,wanted,8);if(wanted>v.field4)C.bytes(v.field0).fill(0,v.field4*8,wanted*8);v.field4=wanted;}
 const rowCount=fInt(Q,base+0x2c);let edges=null,edgeI32=null;
 if(rowCount>0)clearScanRows(scanData(K,scanGlobal(world,C,'global663488')),rowCount);
 world.global665620=fInt(Q,base+0x2c);
 let privateCorners=false,reuseCorners=false,previousX,previousY,firstX,firstY;
 for(let j=3;j>=0;j--){
  const other=j>0?j-1:3;
  let x=reuseCorners?previousX:fInt(Q,base+CX[j]),y=reuseCorners?previousY:fInt(Q,base+CY[j]);
  const closing=reuseCorners&&j===0;
  const tx=closing?firstX:fInt(Q,base+CX[other]),ty=closing?firstY:fInt(Q,base+CY[other]);
  const dx=Math.abs(tx-x)*2,dy=Math.abs(ty-y)*2,sx=tx>=x?1:-1,sy=ty>=y?1:-1;
  if(edges===null){
   edges=scanData(K,scanGlobal(world,C,'global663488'));
   edgeI32=scanInt32(edges);
   privateCorners=Q.access===FRAME&&edges.buffer instanceof ArrayBuffer&&!edges.buffer.resizable;
   // Each edge ends where the next starts. Only a fresh, unescaped polygon
   // has corners that its caller and the row writes cannot change.
   reuseCorners=freshPolygon&&privateCorners;
   firstX=x;firstY=y;
  }
  const minY=y<ty?y:ty,maxY=y<ty?ty:y;
  if(edgeI32!==null&&minY>=0&&(maxY+1)*2<=edgeI32.length){
   if(!privateCorners||x!==previousX||y!==previousY)visitEdgeI32(edgeI32,x,y);
   previousX=tx;previousY=ty;
   if(dy===0&&dx>2){visitEdgeI32(edgeI32,tx,y);continue;}
   if(dy>0&&dx>=4*dy&&edges.byteLength%8===0){
    extendShallowLineRowsI32(edgeI32,x,y,tx,dx,dy,sx,sy);
    continue;
   }
   if(dx>dy){let error=dy-dx/2;while(x!==tx){if(error>=0){y+=sy;error-=dx;}x+=sx;error+=dy;visitEdgeI32(edgeI32,x,y);}}
   else{let error=dx-dy/2;while(y!==ty){if(error>=0){x+=sx;error-=dy;}y+=sy;error+=dx;visitEdgeI32(edgeI32,x,y);}}
   continue;
  }
  // Every edge includes its endpoint. Reread the next corner coordinates:
  // aliased polygon bytes can have changed while writing the preceding row.
  if(!privateCorners||x!==previousX||y!==previousY)visitEdge(edges,x,y);
  previousX=tx;previousY=ty;
  // A horizontal edge visits one row in monotonic x order. Only the two
  // endpoints can extend its final bounds. Shared rows retain every store.
  if(dy===0&&dx>2&&edges.buffer instanceof ArrayBuffer){visitEdge(edges,tx,y);continue;}
  // On a shallow edge, Bresenham advances x on the same row until its
  // error reaches zero. The x samples are monotonic, so their two ends
  // suffice. Keep row transitions in order, including the first access
  // to each row, and keep every visit on shared storage.
  if(dy>0&&dx>=4*dy&&edges.buffer instanceof ArrayBuffer&&edges.byteLength%8===0){
   extendNativeShallowLineRows(edges,x,y,tx,dx,dy,sx,sy);
   continue;
  }
  if(dx>dy){let error=dy-dx/2;while(x!==tx){if(error>=0){y+=sy;error-=dx;}x+=sx;error+=dy;visitEdge(edges,x,y);}}
  else{let error=dx-dy/2;while(y!==ty){if(error>=0){x+=sx;error-=dy;}y+=sy;error+=dx;visitEdge(edges,x,y);}}
 }
 const fuzz=fInt(Q,base+0x30);if(fuzz<=0)return;
 // vector(global6634a0,fuzz*12): its 12-byte projection (pointer +0, count +4).
 // The scanline accessor object is made only when the fuzz vector grows; the
 // row and offset views are acquired at their first use, as once() did.
 const storage=scanGlobal(world,C,'global6634a0'),at=fuzz*12;
 const G=intact(K)?recordSpan(K,storage,at+12):null,f=G===null?fuzzProjection(C,storage,at):null;
 const oldCount=G?spanInt(G,at+4):f.field4;
 if(oldCount<fInt(Q,base+0x2c)){const v=scanVector(world,C),r=f??fuzzProjection(C,storage,at),wanted=v.field4;reserveScanRows(K,r,wanted,4);if(wanted>r.field4)C.bytes(r.field0).fill(0,r.field4*4,wanted*4);r.field4=wanted;
  const random=world.nextRandom;if(typeof random!=='function')C.fail('nextRandom');
  for(let j=oldCount;j<r.field4;j++){const level=fInt(Q,base+0x30),sample=random.call(world);if(!Number.isInteger(sample)||sample<0||sample>32767)C.fail('CRT rand');scanData(K,r.field0).setInt32(j*4,(sample>>2)%(level+1)-Math.trunc(level/2),true);}
 }
 const topY=fInt(Q,base+0x2c)-1;
 if(topY<0)return;
 const rows=scanData(K,scanGlobal(world,C,'global663488'));
 let offsets=null,separate=false,skipUnshifted=false;
 const rowsI32=(topY+1)*8<=rows.byteLength?scanInt32(rows):null;
 if(rowsI32!==null){
  offsets=scanData(K,G?spanPointer(G,at):f.field0);
  const offI32=(topY+1)*4<=offsets.byteLength?scanInt32(offsets):null;
  if(offI32!==null&&offsets.buffer!==rows.buffer){
   for(let y=topY;y>=0;y--){
    const shift=offI32[y];
    if(shift===0)continue;
    const i=y*2;
    rowsI32[i]=(rowsI32[i]+shift)|0;
    rowsI32[i+1]=(rowsI32[i+1]+shift)|0;
   }
   return;
  }
  const buffer=offsets.buffer;
  separate=buffer instanceof ArrayBuffer&&buffer!==rows.buffer;
  skipUnshifted=separate&&rows.buffer instanceof ArrayBuffer&&(topY+1)*8<=rows.byteLength;
 }
 for(let y=topY;y>=0;y--){
  const low=rows.getInt32(y*8,true);
  if(offsets===null){
   offsets=scanData(K,G?spanPointer(G,at):f.field0);
   const buffer=offsets.buffer;
   separate=buffer instanceof ArrayBuffer&&buffer!==rows.buffer;
   // Rows are visited from the highest down. Only a complete private range
   // can omit the original high-edge access and both zero-offset stores.
   skipUnshifted=separate&&rows.buffer instanceof ArrayBuffer&&(y+1)*8<=rows.byteLength;
  }
  const shift=offsets.getInt32(y*4,true);
  if(skipUnshifted&&shift===0)continue;
  rows.setInt32(y*8,(low+shift)|0,true);
  // An overlapping low-edge write or a shared buffer can change the second sample.
  const high=rows.getInt32(y*8+4,true);
  rows.setInt32(y*8+4,(high+(separate?shift:offsets.getInt32(y*4,true)))|0,true);
 }
}
const fuzzProjection=(C,storage,at)=>{const m=nativeRuntimeMemoryFor(storage);if(!m)C.fail('actual shared storage');const owner=m.owner(storage);return nativePlainHeapRecord(m,owner,m.bytes(storage).byteOffset-owner.byteOffset+at,12,PTR_0);};
// The attachment at row +c belongs to the vector checked for this ball.
const resourceAt=(K,C,h,state,index)=>{const retained=P(K,C,state,0xe4);return index>=I(K,C,retained,4)?null:h.resourceRow(retained,index);};
