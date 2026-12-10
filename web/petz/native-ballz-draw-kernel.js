import {allocateNativeAutomaticBytes,nativeRuntimeSpan,nativeRuntimeMemoryFor,nativeRuntimeByteDataView,nativeByteDataView,nativeRuntimeAttachments,NativeRuntimeView,nativeRuntimeHeldToken,nativeRuntimeKnownPointer} from '../shared/native-runtime-memory.js';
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
import {rotateNativeAddedOffsetInPlace,rotateHeadPointInPlace,rotateNativeActorPointInPlace} from './texture-orientation.js';
import {createNativeSurfaceCircle} from './native-surface-circle.js';
import {createNativeFilledCircle} from './native-filled-circle.js';
import {createNativeThinCircle} from './native-thin-circle.js';
import {createNativeThickCircle} from './native-thick-circle.js';
import {createNativeCircleTexture} from './native-circle-texture.js';
import {createNativeClippedCircle} from './native-clipped-circle.js';
import {createNativeRotatedCircle} from './native-rotated-circle.js';
import {createNativeHighlightCircle} from './native-highlight-circle.js';
import {drawNativeBgrEdge,fillNativePaletteSpan,copyNativeTextureSpan,copyNativeTextureSpanAt,nativeColorTableByte} from './native-palette-spans.js';
import {drawNativeLineRows} from './native-ballz-line-fill.js';
import {spanInt,spanByte,spanSetInt,spanSetByte,spanPointer} from './native-draw-spans.js';
import {nativeSignedRound} from './color-state.js';
import {normalizePetzAngle} from './motion.js';
import {createNativeBallzWhiskers} from './native-ballz-whiskers.js';

// Ballz drawing kernel: the per-ball loop of 459140, the pen 458740, paint
// 458b70, the iris 459ba0, the whiskers 458f00/467e50/467bf0, the line
// routines 458e30/45a570/4684a0, the circle routines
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
//
// A draw over the page's world takes the production-world shortcut (see
// markNativeBallzPageWorld): the same calls, writes, random draws, tokens and
// failures, without the world property reads, repeated texture lock and unlock
// calls and repeated lookups that only instrumentation could see.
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

// The production-world shortcut (docs: petz/performance/ballz-drawing.md). The
// page registers its world with the frame providers and getShell it installed.
// A draw over a registered world takes the shortcut while pageNow finds it so:
// none of the hooks below installed, those providers and getShell unchanged, the
// heap's methods and GlobalUnlock its own, GlobalLock its own or a lock recorder
// registered over it (markNativeBallzLockRecorder), the palette 662cd8 an own
// data property and the destination a plain surface (5aa34c). Its calls, their
// arguments and order, writes, random draws, tokens and failures are the strict
// path's. It skips what only instrumentation sees: hook and palette reads (a
// hook stays absent and the palette the same until a callback runs), repeated
// lock and unlock calls of one texture variant (heldLock) and repeated Ballz
// and frame lookups. Before a callback or a module the draw runs, the deferred
// unlocks are made and the cached lookups dropped (away), and the world is
// checked again after it (back). A fallback to checked module code ends the
// shortcut for the draw (stop). getShell, nextRandom and the providers run
// without a check after them: the page's return a value and change nothing the
// draw reads.
const pageWorlds=new WeakMap();
const PAGE_HOOKS=['drawNativeBallzLines458e30','prepareNativeBallzPen458740','drawNativeSurfaceCircle467500','drawNativeBallzPaint458b70','drawNativeBallzIris459ba0','drawNativeBallzWhiskers458f00',
 'drawNativeWhiskerLine467e50','drawNativeWhiskerRaster467bf0','recolorNativeBallzLineTexture492360','drawNativeSurfaceLine4684a0','invokeNativeTextureSurfaceVirtual','drawNativeClippedCircle466920',
 'drawNativeRotatedCircle4651e0','drawNativeHighlightCircle467360','drawNativeThinCircle465a70','drawNativeFilledCircle4657c0','drawNativeThickCircle466000','prepareNativeFilledCircleTexture4643d0',
 'invokeNativeFilledCircleTextureVirtual','invokeNativeThinCircleTextureVirtual','invokeNativeThickCircleTextureVirtual','invokeNativeClippedCircleTextureVirtual'];
const PAGE_PROVIDERS=['getShell','getNativeBallzIrisStackBytes','getNativeBallzWhiskersStackBytes','getNativeWhiskerLineStackBytes','getNativeBallzLineDrawingStackBytes','getNativeSurfaceLineStackBytes',
 'getNativeBallzPenStackBytes','getNativeBallzPaintStackBytes','getNativeFilledCircleStackBytes','getNativeThinCircleStackBytes','getNativeThickCircleStackBytes','getNativeCircleTextureStackBytes','getNativeClippedCircleStackBytes'];
// The kernel draws that took the shortcut (the pet draw bench prints them).
export let nativeBallzShortcutDraws=0;
// Registers w as the page's world with the providers it holds now. Returns the
// function that removes it again.
export function markNativeBallzPageWorld(w){pageWorlds.set(w,PAGE_PROVIDERS.map(n=>[n,w[n]]));return ()=>{pageWorlds.delete(w);};}
// Lock recorders, each mapped to the function it wraps: the GlobalLock that pose
// capture installs for a pet's draw (recordLocks in browser-ballz-pose-source.js).
// A recorder calls the function it wraps with the this and handle it was called
// with and returns its result. What it does besides changes nothing a draw reads,
// and once a call through it has locked a handle, a later call for that handle
// does nothing besides (recordLocks notes the block of a handle's first lock).
// pageNow takes a recorder registered over the heap's own GlobalLock as that
// function. The shortcut leaves out a GlobalLock call only where a lock takes
// back a deferred unlock (heldLock). Every other lock calls world.globalLock as
// the strict path does, through the raw memory module, on world and with the
// variant's handle, so a recorder sees a handle's first lock of a draw where
// the strict path's sees it. A lock taken back follows a GlobalLock of its
// variant made that way in the same draw after the last flush. Only a callback
// or a module can replace world.globalLock: each one runs after a flush (away),
// and pageNow checks the function again after it (back). So a call left out
// would have reached the function that locked its handle since the last flush,
// and a recorder would have done nothing besides calling the heap's GlobalLock,
// whose part heldLock describes. A recorder over anything else (another
// recorder, a wrapper that is not registered) declines, as any other GlobalLock
// does.
const lockRecorders=new WeakMap();
// Registers recorder, a function to install as world.globalLock, as a lock
// recorder over lock.
export function markNativeBallzLockRecorder(recorder,lock){if(typeof recorder==='function'&&typeof lock==='function')lockRecorders.set(recorder,lock);}
// Whether lock is the heap's own GlobalLock (own) or a recorder registered over it.
const ownLock=(lock,own)=>lock===own||typeof own==='function'&&lockRecorders.get(lock)===own;
// stack is the coordinator's registered 0x294 automatic bytes.
export function createNativeBallzDrawKernel(world,memory,ballz,frame,destination,stack){
 const Z=nativeRuntimeSpan(ballz),S=nativeRuntimeSpan(stack);
 if(!Z||!S||Z.memory!==memory||Z.bytes!==ballz||ballz.byteOffset&3||S.bytes!==stack||nativeRuntimeMemoryFor(destination)!==memory||!nativeBallzAccessorsIntact(ballz,BALLZ_FIELDS))return null;
 const order=ballz.field9a20,active=ballz.field9cc,shade=ballz.fielda220;
 if(!ints(order)||!ints(active)||!ints(shade))return null;
 // The decorated BallFrameEx +544 accessor reads the frame's own pointer word.
 const F=nativeRuntimeSpan(frame),frameDirect=F!==null&&F.bytes===frame&&nativeBallzAccessorsIntact(frame,['field544']);
 // The coordinator's XColor at +40 as a record span (pointers +10, +30, +3c).
 const pen={...S,offset:S.offset+0x40,length:0x40};
 const K={world,memory,ballz,Z,S,pen,order,active,shade,frame,frameDirect,destination,spans:new Map(),v0:null,s0:null,v1:null,s1:null,winBytes:null,winBase:0,winSize:0,
  methods:[memory.bytes,memory.createByteAccess,memory.readPointer,memory.writePointer,memory.bindView],owner:memory.owner,lineDrawing:null,surfaceLine:null,scan:null,textures:null,
  page:false,held:null,epoch:0,model:undefined,list:undefined,points:undefined};
 if(pageWorlds.has(world)&&pageNow(K)){K.page=true;K.held=new Map();nativeBallzShortcutDraws++;}
 return K;
}
// The heap's methods are still the ones the context was made with (which
// nativeRuntimeSpan found to be its own). A page draw found them so at its
// last check, and only a callback could have replaced them since.
const intact=K=>K.page===true||ownMethods(K);
const ownMethods=K=>{const m=K.memory,a=K.methods;return m.bytes===a[0]&&m.createByteAccess===a[1]&&m.readPointer===a[2]&&m.writePointer===a[3]&&m.bindView===a[4];};
// Whether K's world is as the page registered it (see pageWorlds). It only reads.
function pageNow(K){
 const w=K.world,services=K.memory.hostServices,providers=pageWorlds.get(w);
 if(providers===undefined||!ownMethods(K)||services===undefined||!ownLock(w.globalLock,services.globalLock)||w.globalUnlock!==services.globalUnlock)return false;
 for(const n of PAGE_HOOKS)if(w[n]!==undefined)return false;
 for(const [n,f] of providers)if(w[n]!==f)return false;
 const palette=Object.getOwnPropertyDescriptor(w,'global662cd8');if(palette===undefined||!('value' in palette)||palette.value===undefined)return false;
 const S=freshSpan(K,K.destination);if(S===null||S.offset+0xac>S.bytes.length||(S.offset&3)||(S.bytes.byteOffset&3))return false;
 return nativeRuntimeKnownPointer(K.memory,S.data.getUint32(S.offset,true))?.address===0x5aa34c;
}
// Before a callback or a module: the deferred unlocks are made and the cached
// lookups dropped, so that it finds what the strict path leaves.
function away(K){if(K.page!==true)return;if(K.held.size!==0)flushHeld(K);K.model=K.list=K.points=undefined;K.epoch++;}
// After it, the shortcut goes on while the world is as registered.
function back(K){if(K.page===true)K.page=pageNow(K);}
// Before a fallback to checked module code: the strict path for the rest of the draw.
function stop(K){if(K.page===true){away(K);K.page=false;}}
// A module the page's draws run (the rotated and highlight circles, a variant
// build, the scanline vector's growth), between away and back.
function routine(K,run){away(K);try{return run();}finally{back(K);}}
// The span of a base allocation or a record is also kept for later draws:
// nativeRuntimeSpan(value) makes an equal span while the value's allocation
// is live and, for a record, its backing is the one the span holds (a value's
// owner and range and the heap's own lookups do not change). Otherwise, and
// for other views, a draw makes it anew at its first use, as before.
const keptSpans=new WeakMap();
// K.spans.get(v) for the two values looked up last (v0/s0, v1/s1) is kept in
// K, which every K.spans.set below also updates.
function spanOf(K,v){
 if(v===K.v0)return K.s0;
 if(v===K.v1){const s=K.s1;K.v1=K.v0;K.s1=K.s0;K.v0=v;K.s0=s;return s;}
 if(v===null||typeof v!=='object')return null;
 let s=K.spans.get(v);
 if(s===undefined){
  s=keptSpans.get(v);
  if(s===undefined||s.memory!==K.memory||s.life.freed||(s.backed&&v.backing!==s.held)){s=nativeRuntimeSpan(v);if(s!==null&&s.memory!==K.memory)s=null;if(s!==null&&(s.bytes===v||s.backed))keptSpans.set(v,s);}
  K.spans.set(v,s);
 }
 K.v1=K.v0;K.s1=K.s0;K.v0=v;K.s0=s;
 return s;
}
// A span for value as the checked code would project it now, or null.
function freshSpan(K,v){
 let s=spanOf(K,v);
 if(s!==null&&!s.life.freed&&(!s.backed||v.backing===s.held))return s;
 s=v!==null&&typeof v==='object'?nativeRuntimeSpan(v):null;if(s!==null&&s.memory!==K.memory)s=null;
 if(s!==null){K.spans.set(v,s);K.v0=v;K.s0=s;}
 return s;
}
const fits=(s,v,o,n)=>s!==null&&!s.life.freed&&(!s.backed||v.backing===s.held)&&o>=0&&o+n<=s.length&&s.direct();
const I=(K,C,v,o)=>{const s=spanOf(K,v);return fits(s,v,o,4)?s.data.getInt32(s.offset+o,true):C.i(v,o);};
const W=(K,C,v,o)=>{const s=spanOf(K,v);return fits(s,v,o,2)?s.data.getInt16(s.offset+o,true):C.w(v,o);};
const B=(K,C,v,o)=>{const s=spanOf(K,v);return fits(s,v,o,1)?s.data.getUint8(s.offset+o):C.b(v,o);};
// pointerWord: the token word P last read directly (undefined after a checked read).
let pointerWord;
const P=(K,C,v,o)=>{const s=spanOf(K,v);if(fits(s,v,o,4)){const a=s.offset+o;if(!(a&3)&&!(s.bytes.byteOffset&3)){const w=s.data.getUint32(a,true);pointerWord=w;return s.resolvePointer(w);}}pointerWord=undefined;return C.ptr(v,o);};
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
const FRAME_LIVE=Object.freeze({freed:false}),FRAME_FREED=Object.freeze({freed:true});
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
function frameSpan(K,raw,register=false,released=null){
 if(register||!intact(K)||nativeRuntimeAttachments(raw)!==null||!Object.isExtensible(raw)){K.memory.registerStackStorage(raw);return nativeRuntimeSpan(raw);}
 // A completed private line frame was checked out before clearing its bytes.
 // Registration and heap overrides above still take precedence on every reuse.
 if(released){released.life=FRAME_LIVE;return released;}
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
const zByte=(K,C,o)=>!zFreed(K)&&o>=0&&o<K.Z.length?K.Z.data.getUint8(o):C.b(K.ballz,o);
const zInt=(K,o)=>zFreed(K)?K.ballz[`field${o.toString(16)}`]:K.Z.data.getInt32(o,true);
const zModelNow=K=>zFreed(K)||K.memory.readPointer!==K.methods[2]?K.ballz.field184:K.Z.resolvePointer(K.Z.data.getUint32(0x184,true));
const zTexturesNow=K=>zFreed(K)||K.memory.readPointer!==K.methods[2]?K.ballz.field10dc:K.Z.resolvePointer(K.Z.data.getUint32(0x10dc,true));
// A page draw keeps the model, texture list and frame points it read (K.model,
// K.list, K.points) until away: the kernel writes neither pointer word, and only
// a callback can free the Ballz or the frame or replace the heap's methods.
const zModel=K=>K.page===true?(K.model??=zModelNow(K)):zModelNow(K);
const zTextures=K=>K.page===true?(K.list??=zTexturesNow(K)):zTexturesNow(K);
const zActive=K=>zFreed(K)?K.ballz.field9cc:K.active;
const zShade=K=>zFreed(K)?K.ballz.fielda220:K.shade;
const zOrder=K=>zFreed(K)?K.ballz.field9a20:K.order;
const framePoints=(K,C,frame)=>frame===K.frame&&K.frameDirect?(K.page===true?(K.points??=P(K,C,frame,0x544)):P(K,C,frame,0x544)):frame.field544;
const lineDrawing=K=>K.lineDrawing??=createNativeBallzLineDrawing(K.world);
const surfaceLine=K=>K.surfaceLine??=createNativeSurfaceLine(K.world);
const shadeColor=(color,value)=>{if(color<10||color>=150)return color;const band=Math.trunc((color-10)/10);return Math.max(band*10+10,Math.min(band*10+19,(color+value)|0));};

// The 459140 ball loop after sorting. h holds the coordinator's live values:
// its automatic frame (raw/stack, views and records), callbacks and locals.
// Returns whether the clip effect ran.
export function drawNativeBallzKernelLoop(K,h){
 const {world,memory,ballz}=K,{actor,destination,state,frame,total,drawn,stack,views,pen,point,offset,lineFlags,call,invoke,effectDraw}=h,C=DRAWING;
 const S=K.S,sd=S.data,life=S.life,slots=views.pointers;
 const get=o=>{if(life.freed)S.access();return sd.getInt32(o,true);};
 const put=(o,v)=>{if(life.freed)S.access();if(slots.size!==0&&slots.has(o))memory.writePointer(stack,o,v);else sd.setInt32(o,v,true);};
 // Coordinator record offsets: offset +1c, point +2c, pen +40, rect +60, flags +94.
 let effect=false,headStarted=false,headCount=0;
 // A page draw's deferred unlocks are made when the loop ends, also by an exception.
 try{
 for(let position=0;position<total;position++){
  const index=zOrder(K)[position];let model=zModel(K);
  const category=I(K,C,model,0x74+index*4),head=NATIVE_HEAD_FLAGS[category];if(head===undefined)C.fail('native head category');
  if(head){headCount++;
   if(!headStarted){headStarted=true;const r=P(K,C,P(K,C,state,0xe4),0x18);if(!(r===null||r===0)){away(K);invoke(actor,r,0x70,destination,1);back(K);}}
   if(headCount===I(K,C,zModel(K),0x70)){const r=P(K,C,P(K,C,state,0xe4),0x18);if(!(r===null||r===0)){away(K);invoke(actor,r,0x70,destination,2);back(K);}}
  }
  const base=zInt(K,0x150);if(index>=base&&zActive(K)[index-base]<=0)continue;
  model=zModel(K);const iris=index===I(K,C,model,0x8a0)||index===I(K,C,model,0x8a4);
  if(index===I(K,C,model,0x8a8)||index===I(K,C,model,0x8ac))continue;
  if(B(K,C,model,0x35cc+index)){const r=resourceAt(K,C,h,state,index);if(!(r===null||r===0)){away(K);invoke(actor,r,0x70,destination,0);back(K);}continue;}
  const radius=W(K,C,frame,0x144+index*2);if(radius<=0||I(K,C,model,0x74+index*4)===14)continue;
  if(B(K,C,state,0xe8)&&!effect&&W(K,C,framePoints(K,C,frame),index*10+4)<((I(K,C,state,0xec)+I(K,C,state,0x100))|0)){effect=true;away(K);effectDraw();back(K);}
  const points=framePoints(K,C,frame);put(0x2c,(get(0x1c)+W(K,C,points,index*10))|0);put(0x30,(get(0x20)+W(K,C,points,index*10+2))|0);
  put(0x60,(get(0x2c)-radius)|0);put(0x64,(get(0x30)-radius)|0);put(0x68,(get(0x2c)+radius)|0);put(0x6c,(get(0x30)+radius)|0);
  if(I(K,C,zModel(K),0x87d4+index*40)>0){if(K.page===true||world.drawNativeBallzLines458e30===undefined)lines(K,h,index);else call('drawNativeBallzLines458e30',actor,ballz,destination,state,frame,lineFlags,index,offset);}
  const expansion=I(K,C,state,0x78);if(expansion&&iris){put(0x60,(get(0x60)-expansion)|0);put(0x64,(get(0x64)-expansion)|0);put(0x68,(get(0x68)+expansion)|0);put(0x6c,(get(0x6c)+expansion)|0);}
  model=zModel(K);put(0x5c,I(K,C,model,0xefd4+index*4));let color=I(K,C,model,0xd7d4+index*4);
  if(!iris){const shade=zShade(K)[index];if(color>=10&&color<150){const band=Math.trunc((color-10)/10);color=Math.max(band*10+10,Math.min(band*10+19,(color+shade)|0));}}
  put(0x44,color);model=zModel(K);put(0x48,I(K,C,model,0xe7d4+index*4));put(0x4c,(I(K,C,model,0x1da70+index*4)+I(K,C,model,0x1ca70+index*4))|0);
  if(K.page===true||world.prepareNativeBallzPen458740===undefined)penPrepare(K,h,index);else call('prepareNativeBallzPen458740',actor,ballz,pen,state,frame,index);
  if(B(K,C,call('getShell'),4))pen.field10=0;
  const rendered=K.page===true||world.drawNativeSurfaceCircle467500===undefined?circle(K,destination,pen,K.pen):call('drawNativeSurfaceCircle467500',destination,pen);
  if(Number(rendered)&255){
   if(I(K,C,zModel(K),0x8e8+index*20)>0){if(K.page===true||world.drawNativeBallzPaint458b70===undefined)paint(K,h,index);else h.paint(index);}
   // A hook is read three times, as the coordinator's call reads it.
   if(iris){if(world.drawNativeBallzIris459ba0===undefined)drawIris(K,h,index,radius);else callIn(C,world,'drawNativeBallzIris459ba0',actor,ballz,destination,frame,state,index,pen,radius,point);}
   if(I(K,C,zModel(K),0x100d4+index*12)>0){if(world.drawNativeBallzWhiskers458f00===undefined)whiskers(K,h,index);else callIn(C,world,'drawNativeBallzWhiskers458f00',actor,ballz,destination,state,frame,index,offset);}
  }
  drawn[index]=1;
  const r=resourceAt(K,C,h,state,index);if(!(r===null||r===0)){away(K);invoke(actor,r,0x70,destination,0);back(K);}
  model=zModel(K);if(B(K,C,model,0x87f8+index*40)&&I(K,C,model,0x87d4+index*40)>0){if(K.page===true||world.drawNativeBallzLines458e30===undefined)lines(K,h,index);else call('drawNativeBallzLines458e30',actor,ballz,destination,state,frame,lineFlags,index,offset);}
 }
 }finally{if(K.held?.size>0)flushHeld(K);}
 return effect;
}

// 459ba0: the iris and eyelid of eye ball index, with the coordinator's pen as
// the parent and an XColor at +5c of the routine's own 0xac automatic bytes
// (pointers +10, +30, +3c). The frame and the XColor record are made as the
// checked code makes them (a circle can pass the record on). The XColor's
// scalars are written through its span while the record's pointer slots are
// these three (a record store of a heap value adds one), and both circles
// take this 467500.
const irisData=p=>{const h=nativeRuntimeMemoryFor(p);if(!h)IRIS.fail('shared storage');const b=h.bytes(p);return b instanceof Uint8Array?nativeByteDataView(b):new DataView(b.buffer,b.byteOffset,b.length);};
const IRIS={...checked('Native Ballz iris'),data:irisData,i:(p,o)=>irisData(p).getInt32(o,true),w:(p,o)=>irisData(p).getInt16(o,true)};
const IRIS_POINTERS=Object.freeze([0x6c,0x8c,0x98]);
// The coordinator's point record (+2c of its automatic bytes S).
const pointInt=(S,o)=>{if(S.life.freed)S.access();return S.data.getInt32(0x2c+o,true);};
const irisAngle=(a,b,tau)=>a===0&&b===0?0:nativeSignedRound(Math.atan2(a,b)*256/tau),irisLength=v=>nativeSignedRound(Math.sqrt((Math.imul(v[0],v[0])+Math.imul(v[1],v[1]))|0));
function drawIris(K,h,index,radius){
 const {world,memory:heap}=K,C=IRIS,{destination,frame,state,pen:parent}=h,S=K.S;
 const raw=world.getNativeBallzIrisStackBytes?.(0xac);if(!(raw instanceof Uint8Array)||raw.length!==0xac)C.fail('getNativeBallzIrisStackBytes(0xac)');
 const stack=heap.registerStackStorage(raw),views=createNativeHeapRecordViews(heap,stack);for(const o of IRIS_POINTERS)views.pointers.add(o);
 // X is null where the heap's methods are not its own: the record's
 // accessors and the checked circle module then serve.
 const pen=views.record(0x5c,64,{bytes:[0x18]}),X=recordSpan(K,pen,0x40),slots=views.pointers;
 const set=(o,v)=>{if(X!==null&&slots.size===3)spanSetInt(X,o,v);else pen[`field${o.toString(16)}`]=v;};
 let model=zModel(K);const right=index===I(K,C,model,0x8a4),iris=I(K,C,model,right?0x8ac:0x8a8);
 let closure=Math.max(0,Math.min(100,I(K,C,state,right?0x74:0x70))),dx=(W(K,C,framePoints(K,C,frame),iris*10)-W(K,C,framePoints(K,C,frame),index*10))|0,dy=(W(K,C,framePoints(K,C,frame),iris*10+2)-W(K,C,framePoints(K,C,frame),index*10+2))|0;
 const mode=I(K,C,state,0x88);if(mode===2){dx=0;dy=0;}else{
  if(mode===1){dx=(dx+I(K,C,state,0x80))|0;dy=(dy+I(K,C,state,0x84))|0;}
  if(dx||dy){const length=Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);if(length>radius){dx=Math.trunc(dx*radius/length)|0;dy=Math.trunc(dy*radius/length)|0;}}
 }
 set(0,I(K,C,zModel(K),0x3224));set(4,244);set(8,244);set(0xc,0);pen.field10=null;set(0x14,0);if(X!==null)spanSetByte(X,0x18,0);else pen.flag18=0;set(0x1c,-1);
 set(0x20,0);set(0x24,0);set(0x28,0);set(0x2c,0);pen.field30=null;set(0x34,0);set(0x38,0);pen.field3c=null;
 const irisRadius=W(K,C,frame,0x144+iris*2),place=(x,y)=>{set(0x20,(pointInt(S,0)+x-irisRadius)|0);set(0x24,(pointInt(S,4)+y-irisRadius)|0);set(0x28,(pointInt(S,0)+x+irisRadius)|0);set(0x2c,(pointInt(S,4)+y+irisRadius)|0);};place(dx,dy);
 model=zModel(K);set(0x1c,I(K,C,model,0xefd4+iris*4));set(4,I(K,C,model,0xd7d4+iris*4));set(8,I(K,C,model,0xe7d4+iris*4));set(0xc,I(K,C,model,0x1ca70+iris*4));pen.field3c=parent;
 if(closure===0){irisCircle(K,destination,pen,X);heap.releaseStackStorage(stack);return;}
 const up=[0,256,0],across=[256,0,0],otherEye=[0,0,0];
 irisAverage(K,state,frame,up,otherEye);irisAverage(K,state,frame,across,otherEye);
 const tau=world.global6631a0??6.283185307179586;
 const tilt=irisAngle(up[2],irisLength(up),tau)<<2,magnitude=Math.abs(tilt);
 let rotation;
 if(magnitude<=64)rotation=-irisAngle(up[0],up[1],tau);
 else if(magnitude>=192)rotation=irisAngle(across[1],across[0],tau);
 else{
  const upAngle=irisAngle(up[0],up[1],tau),acrossAngle=irisAngle(across[1],across[0],tau);
  rotation=Math.trunc(((Math.imul(acrossAngle,magnitude)-Math.imul(upAngle,256-magnitude))|0)/256);
 }
 const remaining=100-closure,slant=Math.trunc(Math.imul(index===I(K,C,zModel(K),0x8a4)?I(K,C,state,0x60):(-I(K,C,state,0x64))|0,remaining)/100);
 if(Math.abs(slant)>9)rotation=(rotation+slant)|0;else{
  const inclination=irisAngle(across[2],irisLength(across),tau),correction=(Math.trunc(Math.imul(((slant>0?inclination:-inclination)+27)|0,slant)/27)-Math.trunc(inclination/3))|0;rotation=(rotation+correction)|0;
  if(correction>0)closure=nativeSignedRound((Math.imul(Math.imul(Math.abs(Math.imul(correction,3)),remaining),remaining)*Math.fround(.0000015625)+1)*closure);
 }
 closure=Math.max(1,Math.min(100,(closure+Math.trunc(Math.imul(100-closure,tilt)/256))|0));rotation=normalizePetzAngle(rotation);
 const height=Math.trunc(Math.imul((I(K,C,parent,0x2c)-I(K,C,parent,0x24))|0,closure)/100),radians=rotation*(world.global6631a8??0.02454369260617026),sine=Math.sin(radians),negativeCosine=-Math.cos(radians),shift=-(height-radius+dy*negativeCosine+dx*sine);
 if(shift<0)place((dx+nativeSignedRound(shift*sine))|0,(dy+nativeSignedRound(shift*negativeCosine))|0);
 irisCircle(K,destination,pen,X);
 set(0x20,I(K,C,parent,0x20));set(0x28,I(K,C,parent,0x28));set(0x24,I(K,C,parent,0x24));set(0x2c,I(K,C,parent,0x2c));set(4,I(K,C,zModel(K),0x35c0));set(0xc,0);pen.field3c=null;set(0x38,height);set(8,244);set(0x1c,-4);set(0x34,rotation);
 irisCircle(K,destination,pen,X);heap.releaseStackStorage(stack);
}
// One basis vector averaged over both eyes (other is its scratch).
function irisAverage(K,state,frame,vector,other){
 const C=IRIS;
 other[0]=vector[0];other[1]=vector[1];other[2]=vector[2];
 irisBasis(K,state,frame,I(K,C,zModel(K),0x8a4),vector);
 irisBasis(K,state,frame,I(K,C,zModel(K),0x8a0),other);
 for(let axis=0;axis<3;axis++){const sum=(vector[axis]+other[axis])|0;vector[axis]=((sum-(sum>>31))|0)>>1;}
}
function irisBasis(K,state,frame,index,vector){
 const C=IRIS,p=viewOf(K,C,framePoints(K,C,frame)),at=index*10;
 rotateNativeAddedOffsetInPlace(vector,p.getInt8(at+6),p.getInt8(at+7),p.getInt8(at+8));
 const head=NATIVE_HEAD_FLAGS[I(K,C,zModel(K),0x74+index*4)];if(head===undefined)C.fail('native head category');
 if(head&&(index<zInt(K,0x150)||zActive(K)[index-zInt(K,0x150)]>0))rotateHeadPointInPlace(vector,I(K,C,state,0x54),I(K,C,state,0x58),I(K,C,state,0x5c));
 rotateNativeActorPointInPlace(vector,I(K,C,state,0x40),I(K,C,state,0x48),I(K,C,state,0x44),I(K,C,state,0x4c));
}
// The iris routine's circle: 467500 when the world has no hook (the checked
// module where the XColor has no span), else the hook, called without the
// function check of the other routines.
function irisCircle(K,surface,pen,X){
 const {world}=K;
 if(K.page===true||world.drawNativeSurfaceCircle467500===undefined){if(X!==null)return circle(K,surface,pen,X);stop(K);return circleModule(K).draw(surface,pen);}
 const r=world.drawNativeSurfaceCircle467500(surface,pen);if(r?.then)IRIS.fail('synchronous circle');return r;
}

// 458f00: the whisker lines of ball index, with their pen in the routine's
// own 24 automatic bytes, and 467e50/467bf0 for each line, whose two points
// take 20 automatic bytes (the second at +4, the first at +c). Each frame stays
// the provider's own bytes (see FRAME) until a hook, the checked code or an
// exception receives it, and its records are made only then. Once a hook has
// received the pen's record (and may keep it, or store a heap value into it,
// which makes that word a pointer slot), the record serves the pen's stores
// and the module serves its lines.
const WHISKERS=checked('Native Ballz whiskers',p=>{const b=nativeRuntimeMemoryFor(p)?.bytes(p)??p;if(!(b instanceof Uint8Array))WHISKERS.fail('byte storage');return b;},true);
const whiskerModule=K=>K.whiskerModule??=createNativeBallzWhiskers(K.world);
function whiskers(K,h,index){
 const {world,memory,ballz}=K,C=WHISKERS,{destination,state,frame,offset}=h,S=K.S;
 const raw=callIn(C,world,'getNativeBallzWhiskersStackBytes',0x18);if(!(raw instanceof Uint8Array)||raw.length!==0x18)C.fail('actual24-byte automatic storage');
 const Q=frameSpan(K,raw);
 if(Q===null){stop(K);return whiskerModule(K).registered(ballz,destination,state,frame,index,offset,memory,raw);}
 let pen=null;const record=()=>pen??=createNativeHeapRecordViews(memory,escape(K,Q,raw)).record(0,24);
 const put=(o,v)=>{if(pen===null)spanSetInt(Q,o,v);else pen[`field${o.toString(16)}`]=v;};
 try{
  put(0,I(K,C,state,4));put(4,(W(K,C,framePoints(K,C,frame),index*10)+offsetInt(S,0))|0);put(8,(W(K,C,framePoints(K,C,frame),index*10+2)+offsetInt(S,4))|0);
  for(let cursor=I(K,C,zModel(K),0x100d4+index*12)-1;cursor>=0;cursor--){
   const model=zModel(K),id=B(K,C,model,0x100d8+index*12+cursor),row=0x10014+id*12,target=I(K,C,model,row+4);
   put(0xc,(W(K,C,framePoints(K,C,frame),target*10)+offsetInt(S,0))|0);put(0x10,(W(K,C,framePoints(K,C,frame),I(K,C,model,row+4)*10+2)+offsetInt(S,4))|0);put(0x14,I(K,C,model,row+8));
   if(K.page!==true&&world.drawNativeWhiskerLine467e50!==undefined)callIn(C,world,'drawNativeWhiskerLine467e50',destination,record());
   else if(pen!==null){stop(K);whiskerModule(K).line(destination,pen);}
   else whiskerLine(K,destination,Q,record);
  }
  frameRelease(K,Q,raw);
 }catch(error){frameError(K,Q,raw,error,false);throw error;}
}
// 467e50 for the whisker pen's span X (record() makes the pen's record).
function whiskerLine(K,surface,X,record){
 const {world,memory}=K,C=WHISKERS;
 const raw=callIn(C,world,'getNativeWhiskerLineStackBytes',0x14);if(!(raw instanceof Uint8Array)||raw.length!==0x14)C.fail('actual20-byte automatic storage');
 const L=frameSpan(K,raw);
 if(L===null){stop(K);return whiskerModule(K).lineRegistered(surface,record(),memory,raw);}
 try{
  spanSetInt(L,4,spanInt(X,0xc));spanSetInt(L,8,spanInt(X,0x10));spanSetInt(L,0xc,spanInt(X,4));spanSetInt(L,0x10,spanInt(X,8));
  if(spanInt(L,0xc)===spanInt(L,4)&&spanInt(L,0x10)===spanInt(L,8)){frameRelease(K,L,raw);return;}
  if(spanInt(X,0)%6===0){
   const sample=callIn0(C,world,'nextRandom');if(!Number.isInteger(sample)||sample<0||sample>32767)C.fail('CRT rand sample');
   const jitter=((sample>>2)%6)-3,dx=(spanInt(L,0xc)-spanInt(L,4))|0,dy=(spanInt(L,8)-spanInt(L,0x10))|0,denominator=2*Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0),offsetY=nativeSignedRound(Math.imul(dx,jitter)/denominator),offsetX=nativeSignedRound(Math.imul(dy,jitter)/denominator);
   spanSetInt(L,4,(spanInt(L,4)+offsetX)|0);spanSetInt(L,8,(spanInt(L,8)+offsetY)|0);
  }
  if(K.page===true||world.drawNativeWhiskerRaster467bf0===undefined)whiskerRaster(K,surface,L,raw,spanInt(X,0x14));
  else{const v=createNativeHeapRecordViews(memory,escape(K,L,raw)),second=v.record(4,8),first=v.record(12,8);callIn(C,world,'drawNativeWhiskerRaster467bf0',surface,first,second,spanInt(X,0x14));}
  frameRelease(K,L,raw);
 }catch(error){frameError(K,L,raw,error,false);throw error;}
}
// 467bf0 for the line's span L, over a span of the surface (its +0 table and
// +94 pixels are pointers) while the heap's methods, owner() among them, are
// its own. The pixel paths are those of the whiskers module.
function whiskerRaster(K,surface,L,raw,color){
 const {world,memory}=K,C=WHISKERS,S=intact(K)&&memory.owner===K.owner?recordSpan(K,surface,0xa0):null;
 if(S===null){stop(K);const v=createNativeHeapRecordViews(memory,escape(K,L,raw)),second=v.record(4,8),first=v.record(12,8);return whiskerModule(K).raster(surface,first,second,color);}
 let x=spanInt(L,0xc),y=spanInt(L,0x10),endX=spanInt(L,4),endY=spanInt(L,8);
 const left=(-spanInt(S,0xc))|0,right=(spanInt(S,0x14)-spanInt(S,0xc))|0,top=(-spanInt(S,0x10))|0,bottom=(spanInt(S,0x18)-spanInt(S,0x10))|0;
 if(x<left||x>=right||y<top||y>=bottom||endX<left||endX>=right||endY<top||endY>=bottom)return;
 const height=spanInt(S,0x18);x=(x+spanInt(S,0xc))|0;y=(height-((y+spanInt(S,0x10))|0)-1)|0;endX=(endX+spanInt(S,0xc))|0;endY=(height-((endY+spanInt(S,0x10))|0)-1)|0;
 const virtual=slot=>{const table=spanPointer(S,0);if(table?.address===0x5aa34c){if(slot===8)return;if(slot===4)return spanPointer(S,0x94);if(slot===0x10)return spanInt(S,0x1c);}return callIn(C,world,'invokeNativeWhiskerSurfaceVirtual',surface,table,slot);};
 const pixels=C.bytes(virtual(4)),stride=virtual(0x10),dx=(endX-x)|0,dy=(endY-y)|0,ax=(Math.abs(dx)*2)|0,ay=(Math.abs(dy)*2)|0,sx=dx>=0?1:-1,sy=dy>=0?1:-1;
 const palette=C.bytes(world.global662cd8===undefined?callIn0(C,world,'getNativeBitmapDibPalette'):world.global662cd8);
 if(typeof color==='number'&&Number.isInteger(stride)&&stride>0&&stride<=0x7fffffff&&
    x>=0&&endX>=0&&y>=0&&endY>=0&&Math.abs(dx)<=0x1fffffff&&Math.abs(dy)<=0x1fffffff&&
    ArrayBuffer.isView(pixels)&&Object.getPrototypeOf(pixels)===Uint8Array.prototype&&
    ArrayBuffer.isView(palette)&&Object.getPrototypeOf(palette)===Uint8Array.prototype&&
    !Object.hasOwn(pixels,'length')&&!Object.hasOwn(pixels,'buffer')&&
    !Object.hasOwn(palette,'length')&&!Object.hasOwn(palette,'buffer')&&
    pixels.buffer instanceof ArrayBuffer&&palette.buffer instanceof ArrayBuffer&&pixels.buffer!==palette.buffer){
  const last=Math.max(y,endY)*stride+Math.max(x,endX)*3,entry=(color&255)*4;
  if(last<=0x7fffffff&&last+3<=pixels.length&&entry+3<=palette.length){
   drawNativeBgrEdge(pixels,y*stride+x*3,sy*stride,sx*3,ax,ay,palette[entry],palette[entry+1],palette[entry+2]);
   virtual(8);return;
  }
 }
 const paint=()=>fillNativePaletteSpan(pixels,palette,(Math.imul(y,stride)+Math.imul(x,3))|0,1,color);
 if(ax>ay){let error=(ay-(ax>>1))|0;for(;;){paint();if(x===endX)break;if(error>=0){y=(y+sy)|0;error=(error-ax)|0;}x=(x+sx)|0;error=(error+ay)|0;}}
 else{let error=(ax-(ay>>1))|0;for(;;){paint();if(y===endY)break;if(error>=0){x=(x+sx)|0;error=(error-ay)|0;}y=(y+sy)|0;error=(error+ax)|0;}}
 virtual(8);
}

// 458e30 over the coordinator's line flags (+94) and offset (+1c).
function lines(K,h,index){
 const {world}=K,C=LINES;
 if(B(K,C,callIn0(C,world,'getShell'),5)||zByte(K,C,0x9c8))return;
 const S=K.S;
 const list=index*40+0x87d4;let cursor=I(K,C,zModel(K),list)-1;
 for(;cursor>=0;cursor--){
  const model=zModel(K),id=B(K,C,model,list+4+cursor),row=id*40+0x37d4;
  if(S.life.freed)S.access();
  if(S.data.getUint8(0x94+id))continue;
  if(B(K,C,model,row+0x24)&&(!zByte(K,C,0x9014+I(K,C,model,row))||!zByte(K,C,0x9014+I(K,C,model,row+4))))continue;
  line(K,h,id);if(S.life.freed)S.access();S.data.setUint8(0x94+id,1);
 }
}
// 45a570: the line pen at +4 of its own 64 automatic bytes (pointer +10 at +14).
const linePenStackArgs=Object.freeze([0x40]);
function line(K,h,index){
 const {world,memory,ballz}=K,C=LINES,{destination,frame,offset}=h;
 const model=zModel(K),row=index*40+0x37d4,first=I(K,C,model,row),second=I(K,C,model,row+4),style=I(K,C,model,0x3228);
 if(typeof world.getNativeBallzLineDrawingStackBytes!=='function')C.fail('getNativeBallzLineDrawingStackBytes');
 const provide=world.getNativeBallzLineDrawingStackBytes,freshPen=provide===allocateNativeAutomaticBytes;
 let raw,released;
 if(freshPen&&K.releasedLinePen){
  released=K.releasedLinePen;K.releasedLinePen=undefined;raw=released.bytes;
  raw.fill(0);
 }else raw=Reflect.apply(provide,world,linePenStackArgs);
 if(raw?.then)C.fail('synchronous getNativeBallzLineDrawingStackBytes');
 if(!(raw instanceof Uint8Array)||raw.length!==0x40)C.fail('explicit64-byte stack');
 const Q=frameSpan(K,raw,false,released);
 if(Q===null){stop(K);return lineDrawing(K).registered(ballz,destination,frame,offset,model,row,first,second,style,memory,raw);}
 // The pen is Q's bytes from +4 (its fields below are pen offsets plus 4):
 // texture pointer slot +14 and flag byte +1c. No closures are made per line.
 const S=K.S;
 try{
 spanSetInt(Q,4,style);spanSetInt(Q,8,244);spanSetInt(Q,0xc,244);spanSetInt(Q,0x10,0);framePointer(K,Q,raw,0x14,null);spanSetInt(Q,0x18,0);spanSetByte(Q,0x1c,0);
 const base=zInt(K,0x150);
 if((first>=base&&zActive(K)[first-base]<=0)||(second>=base&&zActive(K)[second-base]<=0)){frameRelease(K,Q,raw);return;}
 const colors=zModel(K);
 if(B(K,C,colors,0x35cc+first)||B(K,C,colors,0x35cc+second)||W(K,C,frame,0x144+first*2)<=0||W(K,C,frame,0x144+second*2)<=0){frameRelease(K,Q,raw);return;}
 const points=framePoints(K,C,frame),x=offsetInt(S,0);
 spanSetInt(Q,0x20,(x+W(K,C,points,first*10)-1)|0);const y=offsetInt(S,4);spanSetInt(Q,0x24,(y+W(K,C,points,first*10+2)-1)|0);
 spanSetInt(Q,0x28,(x+W(K,C,points,second*10)-1)|0);spanSetInt(Q,0x2c,(y+W(K,C,points,second*10+2)-1)|0);
 if(spanInt(Q,0x20)===spanInt(Q,0x28)&&spanInt(Q,0x24)===spanInt(Q,0x2c)){frameRelease(K,Q,raw);return;}
 const diameter1=Math.min(W(K,C,frame,0x144+first*2)*2-1,127),diameter2=Math.min(W(K,C,frame,0x144+second*2)*2-1,127);
 const width1=Math.trunc(Math.imul(I(K,C,model,row+0xc),diameter1)/100),width2=Math.trunc(Math.imul(I(K,C,model,row+0x10),diameter2)/100);
 if(width1<1&&width2<1){frameRelease(K,Q,raw);return;}
 spanSetInt(Q,0x30,Math.max(width1,1));spanSetInt(Q,0x34,Math.max(width2,1));
 spanSetInt(Q,8,I(K,C,model,row+0x14));spanSetInt(Q,0xc,I(K,C,model,row+0x18));spanSetInt(Q,0x38,I(K,C,model,row+0x1c));spanSetInt(Q,0x3c,I(K,C,model,row+0x20));
 const color=spanInt(Q,8);
 if(color>=0&&!zByte(K,C,0x78e9+first)&&!zByte(K,C,0x78e9+second))spanSetInt(Q,8,shadeColor(color,Math.trunc(((zShade(K)[second]+zShade(K)[first])|0)/2)));
 else{
  const selected=color===-1?first:second;spanSetInt(Q,8,shadeColor(I(K,C,colors,0xd7d4+selected*4),Math.trunc(((zShade(K)[second]+zShade(K)[first])|0)/2)));
  const texture=P(K,C,zTextures(K),selected*4),word=pointerWord;
  if(!(texture===null||texture===0)&&spanInt(Q,8)>=10&&spanInt(Q,8)<150){
   if(K.page===true||world.recolorNativeBallzLineTexture492360===undefined)recolor(K,texture,spanInt(Q,8));else callIn(C,world,'recolorNativeBallzLineTexture492360',texture,spanInt(Q,8));framePointer(K,Q,raw,0x14,texture,word);
   let value=Math.imul((I(K,C,texture,0x140)+1)|0,10);if(I(K,C,texture,0x120)<0)value=(value-10)|0;
   spanSetInt(Q,0x18,value);spanSetByte(Q,0x1c,Number(I(K,C,texture,0x120)>=0));
  }else{framePointer(K,Q,raw,0x14,null);spanSetInt(Q,0x18,0);spanSetByte(Q,0x1c,0);}
 }
 spanSetInt(Q,0x10,I(K,C,model,row+8));if(B(K,C,callIn0(C,world,'getShell'),4))framePointer(K,Q,raw,0x14,null);
 if(K.page===true||world.drawNativeSurfaceLine4684a0===undefined)surface(K,destination,raw,Q);else callIn(C,world,'drawNativeSurfaceLine4684a0',destination,penRecord(memory,escape(K,Q,raw)));frameRelease(K,Q,raw);
 }catch(error){frameError(K,Q,raw,error,false);throw error;}
 finally{
  if(freshPen&&Q.access===FRAME&&Q.life===FRAME_FREED)K.releasedLinePen=Q;
 }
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
 const {world,memory}=K,C=SURFACE_LINE,bytes=C.bytes;
 if(typeof world.getNativeSurfaceLineStackBytes!=='function')C.fail('getNativeSurfaceLineStackBytes');
 const provide=world.getNativeSurfaceLineStackBytes,freshPolygon=provide===allocateNativeAutomaticBytes;
 let raw,released;
 if(freshPolygon&&K.releasedSurfaceLine){
  released=K.releasedSurfaceLine;K.releasedSurfaceLine=undefined;raw=released.bytes;
  raw.fill(0);
 }else raw=Reflect.apply(provide,world,surfaceLineStackArgs);
 if(raw?.then)C.fail('synchronous getNativeSurfaceLineStackBytes');
 if(!(raw instanceof Uint8Array)||raw.length!==0x94)C.fail('explicit148-byte stack');
 const Q=frameSpan(K,raw,false,released),S=freshSpan(K,destination);
 if(S===null||S.offset+0x1c>S.bytes.length||L.life.freed||!intact(K)||Q===null){stop(K);escape(K,Q,raw);return surfaceLine(K).registered(destination,penRecord(memory,escape(K,L,lineStack)),memory,raw);}
 try{
 // The polygon (Q+34: corners +0..+1c, bounds +20..+2c, thickness +30) is
 // kept in locals: until the polygon call or the bounds adjustment no calls
 // run and only these words and the pen's clamped +c are written, so each
 // word is read once and stored where the checked code stores it (a
 // rounding failure leaves the same bytes).
 const thickness=Math.max(0,Math.min(7,spanInt(L,4+0xc)));spanSetInt(L,4+0xc,thickness);
 const x1=spanInt(L,4+0x1c),y1=spanInt(L,4+0x20),x2=spanInt(L,4+0x24),y2=spanInt(L,4+0x28);
 let q0=x1,q4=y1,q8=x1,qc=y1,q10=x2,q14=y2,q18=x2,q1c=y2;
 spanSetInt(Q,0x34+0,q0);spanSetInt(Q,0x34+8,q8);spanSetInt(Q,0x34+4,q4);spanSetInt(Q,0x34+0xc,qc);spanSetInt(Q,0x34+0x10,q10);spanSetInt(Q,0x34+0x18,q18);spanSetInt(Q,0x34+0x14,q14);spanSetInt(Q,0x34+0x1c,q1c);
 // The default private frame starts zeroed on both allocation and reuse.
 if(!freshPolygon||Q.access!==FRAME){
  spanSetInt(Q,0x34+0x20,0);spanSetInt(Q,0x34+0x24,0);spanSetInt(Q,0x34+0x28,0);spanSetInt(Q,0x34+0x2c,0);
 }
 spanSetInt(Q,0x34+0x30,thickness);
 const dx=(x1-x2)|0,dy=(y2-y1)|0,length=2*Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);
 const w1=spanInt(L,4+0x2c),ax=nativeSignedRound(Math.imul((w1-1)|0,dx)/length),ay=nativeSignedRound(Math.imul((w1-1)|0,dy)/length);
 q0=(q0-ay)|0;q4=(q4-ax)|0;q8=(q8+ay)|0;qc=(qc+ax)|0;spanSetInt(Q,0x34+0,q0);spanSetInt(Q,0x34+4,q4);spanSetInt(Q,0x34+8,q8);spanSetInt(Q,0x34+0xc,qc);
 // A uniform-width pen uses the same perpendicular offset at both ends.
 // Read the second width after the first corner stores, as for a tapered pen.
 const w2=spanInt(L,4+0x30);
 let bx=ax,by=ay;
 if(w2!==w1){
  bx=nativeSignedRound(Math.imul((w2-1)|0,dx)/length);
  by=nativeSignedRound(Math.imul((w2-1)|0,dy)/length);
 }
 q10=(q10+by)|0;q14=(q14+bx)|0;q18=(q18-by)|0;q1c=(q1c-bx)|0;spanSetInt(Q,0x34+0x10,q10);spanSetInt(Q,0x34+0x14,q14);spanSetInt(Q,0x34+0x18,q18);spanSetInt(Q,0x34+0x1c,q1c);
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
  spanSetInt(Q,0x34+0,q0);spanSetInt(Q,0x34+4,q4);spanSetInt(Q,0x34+8,q8);spanSetInt(Q,0x34+0xc,qc);spanSetInt(Q,0x34+0x10,q10);spanSetInt(Q,0x34+0x14,q14);spanSetInt(Q,0x34+0x18,q18);spanSetInt(Q,0x34+0x1c,q1c);
  minX=Math.min(q0,q8,q10,q18);maxX=Math.max(q0,q8,q10,q18);
  minY=Math.min(q4,qc,q14,q1c);maxY=Math.max(q4,qc,q14,q1c);
 }
 // The scanline module's boundsAt(Q,0x34) over the corners above: the same
 // stores (+28, +2c, +24, +20) and result.
 spanSetInt(Q,0x34+0x28,(maxX-minX+thickness+1)|0);spanSetInt(Q,0x34+0x2c,(maxY-minY+1)|0);spanSetInt(Q,0x34+0x24,minY);spanSetInt(Q,0x34+0x20,(minX-Math.trunc(thickness/2))|0);
 if(!(maxX-minX>0||maxY-minY>0)){frameRelease(K,Q,raw);return;}
 // Only a polygon with visible extent needs drawing records and projections.
 const c={K,destination,stack:raw,Q,views:undefined,deferred:undefined,deferredBits:0,surfaceSpan:undefined,textureValue:undefined,textureSpan:undefined,projections:undefined};
 const type=spanInt(L,4+0);if(type!==0){if(type===1||type===2){away(K);callIn(C,world,'drawNativeSurfacePolygon43f670',destination,lineRecord(c,0x34,0x34),type===2?-1:spanInt(L,4+4),type===2?244:spanInt(L,4+8));back(K);}frameRelease(K,Q,raw);return;}
 {const bx=spanInt(Q,0x34+0x20),by=spanInt(Q,0x34+0x24);
  spanSetInt(Q,0x34+0,(q0-bx)|0);spanSetInt(Q,0x34+4,(q4-by)|0);spanSetInt(Q,0x34+8,(q8-bx)|0);spanSetInt(Q,0x34+0xc,(qc-by)|0);spanSetInt(Q,0x34+0x10,(q10-bx)|0);spanSetInt(Q,0x34+0x14,(q14-by)|0);spanSetInt(Q,0x34+0x18,(q18-bx)|0);spanSetInt(Q,0x34+0x1c,(q1c-by)|0);}
 if(!(spanPointer(L,0x14)===null||spanPointer(L,0x14)===0)){
  const width=spanInt(Q,0x34+0x28),r=lineVirtual(c,spanPointer(L,0x14),0xc,0x74);
  if(width>((lineRect(c,r,0x74,8)-lineRect(c,r,0x74,0))|0)){frameRelease(K,Q,raw);return;}
  const height=spanInt(Q,0x34+0x2c),r2=lineVirtual(c,spanPointer(L,0x14),0xc,0x74);
  if(height>((lineRect(c,r2,0x74,0xc)-lineRect(c,r2,0x74,4))|0)){frameRelease(K,Q,raw);return;}
 }
 raster(K,Q,0x34,freshPolygon);
 let stride=lineVirtual(c,destination,0x10),at=(Math.imul((spanInt(S,0x18)-spanInt(S,0x10)-spanInt(Q,0x34+0x2c)-spanInt(Q,0x34+0x24))|0,stride)+Math.imul((spanInt(Q,0x34+0x20)+spanInt(S,0xc))|0,3))|0;
 const pixelValue=lineVirtual(c,destination,4),pixels=bytes(pixelValue),direct=intact(K),fill=lineColor(K,spanInt(L,4+4)),leftColor=spanInt(L,4+8)<0?fill:lineColor(K,spanInt(L,4+8)),rightColor=spanInt(L,4+0x34)<0?fill:lineColor(K,spanInt(L,4+0x34));
 stride=lineVirtual(c,destination,0x10);const rows=viewOf(K,C,lineGlobal(world,'global663488','getNativeLineScanlines')),height=spanInt(Q,0x34+0x2c);
 let paletteOwner,paletteBytes;
 let texture=null,textureStride=0,source=0;const owner=spanPointer(L,0x14);
 if(!(owner===null||owner===0)){
  const width=spanInt(Q,0x34+0x28);texture=bytes(lineVirtual(c,owner,4));textureStride=lineVirtual(c,owner,0x10);
  let r=lineVirtual(c,owner,0xc,0x74),x=Math.trunc((((lineRect(c,r,0x74,8)-lineRect(c,r,0x74,0))|0)-width|0)/2);
  r=lineVirtual(c,owner,0xc,0x84);const y=Math.trunc((((lineRect(c,r,0x84,0xc)-lineRect(c,r,0x84,4))|0)-height|0)/2);
  source=(Math.imul(lineVirtual(c,owner,0x10),y)+x)|0;
 }
 const mode=spanInt(L,4+0x38);
 if(mode===-1||mode===0||mode===1){
  // The pen's +18/+14 are read once (see apartRows).
  const steady=apartRows(K,pixelValue,direct,L,L);let selective,shift;
  const uniform=mode===0&&!texture&&leftColor===fill&&rightColor===fill;
  // Rows the pixel stage can take are collected and drawn after the loop
  // (see lineJob); each other row draws the collected ones first.
  const job=steady?lineJob(pixels,rows,texture,mode,fill,leftColor,rightColor):null;
  try{
  for(let row=height-1;row>=0;row--){const start=rows.getInt32(row*8,true),end=rows.getInt32(row*8+4,true),count=(end-start+1)|0;
   if(!steady||row===height-1){selective=spanByte(L,4+0x18)!==0;shift=spanInt(L,4+0x14);}
   // A page draw reads the palette once a line: the loop makes no call, so it stays the same.
   if(K.page!==true||paletteBytes===undefined){const owner=world.global662cd8;if(owner===undefined||owner!==paletteOwner){if(job!==null)drawLineRows(job,selective,shift);paletteBytes=bytes(lineGlobal(world,'global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;if(job!==null)job.palette=linePalette(paletteBytes,pixels);}}const colors=paletteBytes;
   if(job!==null&&job.palette!==null&&collectLineRow(job,start,end,count,at,source)){source=(source+textureStride)|0;at=(at+stride)|0;continue;}
   if(job!==null)drawLineRows(job,selective,shift);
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
  }finally{if(job!==null){drawLineRows(job,selective,shift);releaseLineJob(job);}}
 }
 if(texture)lineVirtual(c,spanPointer(L,0x14),8);
 if(spanInt(L,4+0x38)===1){
  for(let j=0;j<4;j++){const x=CX[j],y=CY[j];spanSetInt(Q,0x34+x,(spanInt(Q,0x34+x)+spanInt(S,0xc)+spanInt(Q,0x34+0x20))|0);spanSetInt(Q,0x34+y,(spanInt(S,0x18)-((spanInt(Q,0x34+y)+spanInt(S,0x10)+spanInt(Q,0x34+0x24))|0)-1)|0);}
  lineEdge(c,0,3,leftColor);lineEdge(c,1,2,rightColor);
 }
 lineVirtual(c,destination,8);frameRelease(K,Q,raw);
 }catch(error){frameError(K,Q,raw,error,false);throw error;}
 finally{
  // Escaped and diagnostic frames retain their original heap identity. Only
  // this body's successfully released, unregistered default bytes can recur.
  if(freshPolygon&&Q.access===FRAME&&Q.life===FRAME_FREED)K.releasedSurfaceLine=Q;
 }
}

// The row loop of 4684a0 in two stages: surface collects a line's rows into a
// job, and drawNativeLineRows (native-ballz-line-fill.js) writes their pixels.
// Writing a row's pixels later is exact because nothing between the row and
// the draw reads or writes what the row writes or what the draw reads:
// - a row's pixel values depend only on the palette, texture and colours; these
//   and the scan rows lie in other buffers than the pixels;
// - between a row and the draw the loop only reads the scan rows and
//   world.global662cd8 (taken, as apartRows takes it, to touch none of these
//   bytes) and checks later rows;
// - a collected row lies wholly inside the pixels and its texels inside the
//   texture, with a whole palette, so its spans take their checked paths and
//   cannot fail;
// - a palette reacquisition (which can call the world), a row the per-row code
//   draws, the end of the loop and an exception draw the collected rows first,
//   so the pixels are as the per-row loop leaves them wherever anything else
//   can look.
// A job's pixels and texture are plain, unshared, fixed-length byte arrays. Its
// palette is checked to be one at every reacquisition; null sends every row to
// the per-row code.
const lineBytes=view=>ordinaryEdgeBytes(view)&&view.buffer instanceof ArrayBuffer&&!view.buffer.resizable;
// One job waits for the next line. A line drawn while it is in use (from a world
// read) makes its own.
let spareLineJob=null;
function lineJob(pixels,rows,texture,mode,fill,left,right){
 if(!lineBytes(pixels)||rows.buffer===pixels.buffer||texture!==null&&(!lineBytes(texture)||texture.buffer===pixels.buffer))return null;
 const job=spareLineJob??{rows:new Int32Array(64),count:0,pixels:null,palette:null,texture:null,mode:0,fill:0,left:0,right:0};spareLineJob=null;
 job.pixels=pixels;job.palette=null;job.texture=texture;job.mode=mode;job.fill=fill;job.left=left;job.right=right;
 return job;
}
const linePalette=(palette,pixels)=>lineBytes(palette)&&palette.length>=1024&&palette.buffer!==pixels.buffer?palette:null;
// Records a row the pixel stage can draw and returns true; an empty row writes
// nothing either way. count is the loop's (end-start+1)|0.
function collectLineRow(job,start,end,count,at,source){
 if(start>end)return true;
 if(!(at+start*3>=0&&at+end*3+3<=job.pixels.length))return false;
 const texture=job.texture;
 if(texture!==null){
  // The texels the row reads: all of it, or those inside its border pixels.
  let first=start,last=end;
  if(job.mode===0){if(count<=2)last=start-1;else{first=start+1;last=end-1;}}
  if(first<=last&&!(source+first>=0&&source+last<texture.length))return false;
 }
 let rows=job.rows;const n=job.count*4;
 if(n===rows.length){const grown=new Int32Array(n*2);grown.set(rows);job.rows=rows=grown;}
 rows[n]=start;rows[n+1]=end;rows[n+2]=at;rows[n+3]=source;job.count++;
 return true;
}
const drawLineRows=(job,selective,shift)=>{if(job.count!==0){drawNativeLineRows(job,selective,shift);job.count=0;}};
function releaseLineJob(job){job.pixels=job.palette=job.texture=null;job.count=0;spareLineJob=job;}

// The line surface routine's helpers over its call state c (see surface).
// A +c virtual's result is read when used: IN_Q for a rectangle that the
// direct paths left in Q at its output offset, else the returned record.
const IN_Q=Object.freeze({}),RECT_FIELDS={0:'field0',4:'field4',8:'field8',0xc:'fieldc'};
const lineRect=(c,r,at,o)=>r===IN_Q?spanInt(c.Q,at+o):r[RECT_FIELDS[o]];
const lineRecord=(c,at,n)=>(c.views??=createNativeHeapRecordViews(c.K.memory,escape(c.K,c.Q,c.stack))).record(at,n);
const lineGlobal=(world,name,service)=>world[name]===undefined?callIn0(SURFACE_LINE,world,service):world[name];
const lineColor=(K,color)=>{const index=color===255?244:color===0?245:color===8?7:color===9?248:color;return nativeColorTableByte(viewOf(K,SURFACE_LINE,lineGlobal(K.world,'global663388','getNativeBitmapColorMap')),index);};
// Receivers' 0xa0 spans for this call: the surface and the pen's texture.
function lineReceiver(c,value){
 const K=c.K;
 if(value===c.destination){if(c.surfaceSpan===undefined){c.surfaceSpan=freshSpan(K,value);if(c.surfaceSpan!==null&&c.surfaceSpan.offset+0xa0>c.surfaceSpan.bytes.length)c.surfaceSpan=null;}return c.surfaceSpan;}
 if(value!==c.textureValue){c.textureValue=value;c.textureSpan=freshSpan(K,value);if(c.textureSpan!==null&&c.textureSpan.offset+0xa0>c.textureSpan.bytes.length)c.textureSpan=null;}
 return c.textureSpan;
}
// A receiver without a span uses its 0xa0 projection, as the checked code.
function lineProject(c,value){
 const projections=c.projections??=new Map();let r=projections.get(value);
 if(!r){const m=nativeRuntimeMemoryFor(value);if(!m)SURFACE_LINE.fail('shared receiver');const owner=m.owner(value);r=nativePlainHeapRecord(m,owner,m.bytes(value).byteOffset-m.bytes(owner).byteOffset,0xa0,[0,0x94]);projections.set(value,r);}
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
 if(!R){stop(K);return lineDispatch(K,lineProject(c,value),value,slot,...(slot===0xc?[lineRecord(c,at,16)]:[]));}
 const table=spanPointer(R,0);
 if(table?.address===0x5aa34c){
  if(slot===0x10)return spanInt(R,0x1c);if(slot===4)return spanPointer(R,0x94);if(slot===8)return;
  if(slot===0xc){spanSetInt(Q,at,0);spanSetInt(Q,at+4,0);spanSetInt(Q,at+8,spanInt(R,0x14));spanSetInt(Q,at+12,spanInt(R,0x18));return IN_Q;}
 }
 const out=slot===0xc?lineOutput(c,at):undefined;
 if(table?.address===0x5ab550){
  if(K.page===true||world.invokeNativeTextureSurfaceVirtual===undefined){
   if((slot===0xc||slot===0x10)&&R.length>=24){
    R.access();const d=R.data,base=R.offset;
    if(slot===0x10)return d.getInt32(base+20,true);
    spanSetInt(Q,at,d.getInt32(base+4,true));spanSetInt(Q,at+4,d.getInt32(base+8,true));spanSetInt(Q,at+8,d.getInt32(base+12,true));spanSetInt(Q,at+12,d.getInt32(base+16,true));return IN_Q;
   }
   return slot===0xc?textureInvoke(K,value,table,slot,out??lineRecord(c,at,16)):textureInvoke(K,value,table,slot);
  }
  return slot===0xc?callIn(SURFACE_LINE,world,'invokeNativeTextureSurfaceVirtual',value,table,slot,out??lineRecord(c,at,16)):callIn(SURFACE_LINE,world,'invokeNativeTextureSurfaceVirtual',value,table,slot);
 }
 stop(K);return slot===0xc?callIn(SURFACE_LINE,world,'invokeNativeSurfaceLineVirtual',value,table,slot,out??lineRecord(c,at,16)):callIn(SURFACE_LINE,world,'invokeNativeSurfaceLineVirtual',value,table,slot);
}
// The outline edge from corner a to corner b of Q's polygon.
function lineEdge(c,a,b,color){
 const {K,Q,destination}=c,world=K.world,bytes=SURFACE_LINE.bytes;
 const pixels=bytes(lineVirtual(c,destination,4)),stride=lineVirtual(c,destination,0x10),palette=bytes(lineGlobal(world,'global662cd8','getNativeBitmapDibPalette'));let x=spanInt(Q,0x34+CX[a]),y=spanInt(Q,0x34+CY[a]);const tx=spanInt(Q,0x34+CX[b]),ty=spanInt(Q,0x34+CY[b]),dx=Math.abs(tx-x)*2,dy=Math.abs(ty-y)*2,sx=tx>=x?1:-1,sy=ty>=y?1:-1;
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
const recordSpan=(K,v,length)=>{const s=freshSpan(K,v);return s!==null&&s.offset+length<=s.bytes.length?s:null;};
// A base circle already has its XColor. A paint circle carries its original
// row until a checked renderer or host callback needs that record.
const recordOf=pen=>ArrayBuffer.isView(pen)?paintView(pen,0x4c,64,[0x10,0x30,0x3c]):pen;
function circle(K,surface,pen,P){
 const {world}=K,C=SURFACE_CIRCLE,S=recordSpan(K,surface,0x1c);
 if(S===null||P.life.freed||!intact(K)){stop(K);return circleModule(K).draw(surface,recordOf(pen));}
 const get=o=>spanInt(P,o),put=(o,v)=>spanSetInt(P,o,v),half=n=>((n-(n>>31))|0)>>1;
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
  away(K);callIn(C,world,'drawNativeSurfaceEllipse43f8e0',surface,createNativeHeapRecordViews(memory,owner).record(memory.bytes(raw).byteOffset-owner.byteOffset,16),type===2?-1:get(4),type===2?244:get(8));back(K);
  return true;
 }
 if(type!==0)return false;
 let result=true;
 if(!nil(parent))result=K.page===true||world.drawNativeClippedCircle466920===undefined?clipped(K,surface,pen,P):Boolean(Number(callIn(C,world,'drawNativeClippedCircle466920',surface,recordOf(pen)))&255);
 else switch(get(0x1c)){
  case -4:{let n=(128-get(0x34))|0;if(n< -128)n=(n+((((127-n)|0)>>>8)<<8))|0;if(n>128)n=(n+(-(((n+127)|0)>>>8)<<8))|0;put(0x34,n);}
   result=K.page===true||world.drawNativeRotatedCircle4651e0===undefined?routine(K,()=>createNativeRotatedCircle(world).draw(surface,recordOf(pen))):Boolean(Number(callIn(C,world,'drawNativeRotatedCircle4651e0',surface,recordOf(pen)))&255);break;
  case -3:if(K.page===true||world.drawNativeHighlightCircle467360===undefined)routine(K,()=>(K.highlightCircle??=createNativeHighlightCircle(world)).draw(surface,recordOf(pen)));else callIn(C,world,'drawNativeHighlightCircle467360',surface,recordOf(pen));break;
  case -2:case 0:if(K.page===true||world.drawNativeThinCircle465a70===undefined)body(K,surface,pen,P,THIN_BODY);else callIn(C,world,'drawNativeThinCircle465a70',surface,recordOf(pen));break;
  case -1:if(K.page===true||world.drawNativeFilledCircle4657c0===undefined)body(K,surface,pen,P,FILLED_BODY);else callIn(C,world,'drawNativeFilledCircle4657c0',surface,recordOf(pen));break;
  default:if(K.page===true||world.drawNativeThickCircle466000===undefined)body(K,surface,pen,P,THICK_BODY);else callIn(C,world,'drawNativeThickCircle466000',surface,recordOf(pen));break;
 }
 const table=spanPointer(S,0);
 if(table?.address!==0x5aa34c)callIn(C,world,'invokeNativeSurfaceCircleVirtual',surface,table,8);
 return result;
}
// The circle bodies: frame size and stride output, provider, module and hooks.
const FILLED_BODY={C:FILLED,size:0x24,spare:'releasedFilledCircle',out:0x20,name:'getNativeFilledCircleStackBytes',bytes:'actual36-byte automatic storage',module:createNativeFilledCircle,virtual:'invokeNativeFilledCircleVirtual',texture:'invokeNativeFilledCircleTextureVirtual'};
const THIN_BODY={C:THIN,size:0x30,spare:'releasedThinCircle',out:0x1c,name:'getNativeThinCircleStackBytes',bytes:'actual48-byte automatic storage',module:createNativeThinCircle,virtual:'invokeNativeThinCircleVirtual',texture:'invokeNativeThinCircleTextureVirtual'};
const THICK_BODY={C:THICK,size:0x4c,spare:'releasedThickCircle',out:0x28,name:'getNativeThickCircleStackBytes',bytes:'actual76-byte automatic storage',module:createNativeThickCircle,virtual:'invokeNativeThickCircleVirtual',texture:'invokeNativeThickCircleTextureVirtual'};
function body(K,surface,pen,P,kind){
 const {world,memory}=K,C=kind.C;
 if(typeof world[kind.name]!=='function')C.fail(kind.name);
 const provide=world[kind.name],ordinary=provide===allocateNativeAutomaticBytes;
 let raw;
 if(ordinary&&K[kind.spare]){
  raw=K[kind.spare];K[kind.spare]=undefined;raw.fill(0);
 }else raw=Function.prototype.call.call(provide,world,kind.size);
 if(raw?.then)C.fail(`synchronous ${kind.name}`);
 if(!(raw instanceof Uint8Array)||raw.length!==kind.size)C.fail(kind.bytes);
 const O=frameSpan(K,raw),S=recordSpan(K,surface,0xac),scratch=raw;
 if(S===null||P.life.freed||!intact(K)||O===null){stop(K);escape(K,O,scratch);const bodies=K.bodies??=new Map();if(!bodies.has(kind))bodies.set(kind,kind.module(world));return bodies.get(kind).registered(surface,recordOf(pen),memory,raw,scratch);}
 try{
  if(kind===FILLED_BODY)filledBody(K,surface,pen,P,S,O,raw,scratch);else if(kind===THIN_BODY)thinBody(K,surface,pen,P,S,O,raw,scratch);else thickBody(K,surface,pen,P,S,O,raw,scratch);
  frameRelease(K,O,scratch);
  // A texture or fallback receiver can retain a registered frame. Only
  // completed draws whose scratch never escaped the kernel return it here.
  if(ordinary&&O.access===FRAME&&O.life===FRAME_FREED)K[kind.spare]=raw;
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
// A page draw reads it again only after a callback (K.epoch counts them).
function palettes(K,C){let paletteOwner,paletteBytes,epoch=-1;return ()=>{if(epoch===K.epoch&&K.page===true)return paletteBytes;const owner=K.world.global662cd8;if(owner===undefined||owner!==paletteOwner){paletteBytes=C.bytes(bodyGlobal(K,C,'global662cd8','getNativeBitmapDibPalette'));paletteOwner=owner;}if(K.page===true)epoch=K.epoch;return paletteBytes;};}
// The body's texture window (4643d0 into its stride output) and +8 release.
function bodyTexture(K,surface,pen,P,size,O,scratch,kind){
 return K.page===true||K.world.prepareNativeFilledCircleTexture4643d0===undefined?prepareTexture(K,surface,pen,P,size,O,kind.out,scratch,true):callIn(kind.C,K.world,'prepareNativeFilledCircleTexture4643d0',surface,recordOf(pen),size,createNativeHeapRecordViews(K.memory,escape(K,O,scratch)).record(kind.out,4));
}
function releaseTexture(K,C,kind,P){
 const {world}=K,owner=spanPointer(P,0x10),T=recordSpan(K,owner,4),table=T?spanPointer(T,0):plainRecord(C,owner,4,[0]).field0;
 if(K.page!==true&&world[kind.texture]!==undefined)callIn(C,world,kind.texture,owner,table,8);
 else if(K.page!==true&&world.invokeNativeTextureSurfaceVirtual!==undefined)callIn(C,world,'invokeNativeTextureSurfaceVirtual',owner,table,8);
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
 const deltas=data(offset>=0&&offset+12<=S.length?spanPointer(S,offset):plainRecord(C,memory.bytes(surface,offset,12),12,[0]).field0);let deltaOffset=Math.imul(tableIndex,2);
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
   if(!steady||row===0)step=spanInt(O,0x20);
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
 const deltas=data(offset>=0&&offset+12<=S.length?spanPointer(S,offset):plainRecord(C,memory.bytes(surface,offset,12),12,[0]).field0);let deltaOffset=index*2;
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
   delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;if(!steady||row===0)step=spanInt(O,0x1c);source=(source+delta+step)|0;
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
 const vector=(owner,offset)=>{const G=recordSpan(K,owner,0);return G&&G.memory===heap&&offset>=0&&offset+12<=G.length?spanPointer(G,offset):plainRecord(C,heap.bytes(owner,offset,12),12,[0]).field0;};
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
  if(textured){const delta=deltas.getInt16(deltaOffset,true);deltaOffset+=2;destination=(destination+Math.imul(delta,3))|0;if(!steady||row===0)step=spanInt(O,0x28);source=(source+delta+step)|0;}
 }
 if(textured)releaseTexture(K,C,THICK_BODY,P);
}
// 4643d0: the texture window for a body whose stride output is O at outAt.
const FIELDS={0:'field0',4:'field4',8:'field8',0xc:'fieldc'};
function prepareTexture(K,surface,pen,P,size,O,outAt,scratch,window=false){
 const {world,memory}=K,C=TEXTURE;
 const raw=callIn1(C,world,'getNativeCircleTextureStackBytes',0x24);if(!(raw instanceof Uint8Array)||raw.length!==0x24)C.fail('actual36-byte automatic storage');
 const Out=frameSpan(K,raw),S=recordSpan(K,surface,0x20),stack=raw;
 if(S===null||P.life.freed||!intact(K)||Out===null){stop(K);escape(K,Out,stack);return (K.texture??=createNativeCircleTexture(world)).registered(surface,recordOf(pen),size,createNativeHeapRecordViews(memory,escape(K,O,scratch)).record(outAt,4),memory,stack);}
 try{const result=prepareSpans(K,surface,P,size,O,outAt,S,stack,Out,window);frameRelease(K,Out,stack);return result;}
 catch(error){frameError(K,Out,stack,error,true);throw error;}
}
// prepareSpans' helpers over its call state t: the heap context K, the
// automatic frame and its span Out, the texture virtuals and the module's 0x14
// output record, made at first use. A +c read's rectangle is read when used:
// IN_OUT when the direct path left it in Out at +14, else the record.
const IN_OUT=Object.freeze({}),halfDown=n=>((n-(n>>31))|0)>>1;
const prepOut=t=>t.output??=createNativeHeapRecordViews(t.K.memory,escape(t.K,t.Out,t.stack)).record(0x14,16);
// The module's plain field projections.
const prepRecord=(v,length,pointers=[])=>{const m=nativeRuntimeMemoryFor(v);if(!m)TEXTURE.fail('actual shared storage');const owner=m.owner(v),offset=m.bytes(v).byteOffset-owner.byteOffset,views=createNativeHeapRecordViews(m,owner);for(const p of pointers)views.pointers.add(offset+p);return views.record(offset,length);};
// The texture's +0 table pointer, as record(texture,4,[0]).field0 reads it (a
// texture with a span reads the same word; the projection is not kept).
const prepTable=(K,texture)=>{const T=recordSpan(K,texture,4);return T?spanPointer(T,0):prepRecord(texture,4,[0]).field0;};
const prepVirtual=(K,texture,slot,...args)=>K.page===true||K.world.invokeNativeTextureSurfaceVirtual===undefined?textureInvoke(K,texture,prepTable(K,texture),slot,...args):callIn(TEXTURE,K.world,'invokeNativeTextureSurfaceVirtual',texture,prepTable(K,texture),slot,...args);
function prepRead(t,texture,slot){
 const {K,Out}=t;
 if(K.page===true||K.world.invokeNativeTextureSurfaceVirtual===undefined){
  const T=recordSpan(K,texture,4);
  if(T){
   const table=spanPointer(T,0);
   if((table===NATIVE_TEXTURE_VTABLE||table?.address===0x5ab550)&&T.length>=24){
    T.access();const data=T.data,at=T.offset;
    if(slot===0x10)return data.getInt32(at+20,true);
    spanSetInt(Out,0x14,data.getInt32(at+4,true));spanSetInt(Out,0x18,data.getInt32(at+8,true));spanSetInt(Out,0x1c,data.getInt32(at+12,true));spanSetInt(Out,0x20,data.getInt32(at+16,true));
    return IN_OUT;
   }
   stop(K);const receiver=t.textures??=(K.textures??=createNativeTextureSurfaceVirtuals(K.world));
   if(slot===0x10)return receiver.invoke(texture,table,slot);
   return prepRecord(receiver.invoke(texture,table,slot,prepOut(t)),16);
  }
 }
 if(slot===0x10)return prepVirtual(K,texture,slot);
 return prepRecord(prepVirtual(K,texture,slot,prepOut(t)),16);
}
const prepRect=(t,r,o)=>r===IN_OUT?spanInt(t.Out,0x14+o):r[FIELDS[o]];
const prepAngle=(A,angles,o)=>A?spanInt(A,o):angles[FIELDS[o]];
// The texture data's repeat period at offset (+17c horizontal, +180 vertical).
const prepPeriod=(K,texture,offset)=>{const T=recordSpan(K,texture,0x138),owner=T?spanPointer(T,0x134):prepRecord(texture,0x138,[0x134]).field134,D=recordSpan(K,owner,0x184);return D?spanInt(D,offset):prepRecord(owner,0x184)[`field${offset.toString(16)}`];};
function prepareSpans(K,surface,P,size,O,outAt,S,stack,Out,window){
 const {world}=K,C=TEXTURE;
 const t={K,stack,Out,textures:K.textures,output:undefined};
 const texture=spanPointer(P,0x10),buffer=prepVirtual(K,texture,4);
 const stride=spanPointer(S,0)?.address===0x5aa34c?spanInt(S,0x1c):callIn(C,world,'invokeNativeCircleTextureSurfaceVirtual',surface,spanPointer(S,0),0x10);
 spanSetInt(O,outAt,(prepRead(t,texture,0x10)-Math.trunc(stride/3))|0);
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
 stop(K);return (K.textures??=createNativeTextureSurfaceVirtuals(K.world)).invoke(texture,table,slot,...args);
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
 if(D===null||d.getInt32(0x13c,true)>=10){stop(K);return images(K).lockPixels(createNativeTextureStorage(raw));}
 if(T.life.freed)T.access();d.setUint8(0x138,1);
 try{
  let cached=variantAt(T,D,data);
  if(nil(cached)||nil(K.page===true?heldLock(K,cached):xLock(K,cached)))routine(K,()=>images(K).buildVariant(createNativeTextureStorage(raw)));
  cached=variantAt(T,D,data);
  const result=liveRecord(cached).field4;
  if(T.life.freed)T.access();d.setUint8(0x138,0);
  return result;
 }catch(error){
  if(!Number.isInteger(error?.nativeCode))throw error;
  stop(K);const {world}=K,view=createNativeTextureStorage(raw),array=liveRecord(data).field154,index=view.field13c;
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
 if(D===null){stop(K);return images(K).unlockPixels(createNativeTextureStorage(T.bytes));}
 if(D.life.freed)D.access();
 const variant=D.resolvePointer(D.data.getUint32(0x154+index*4,true));if(K.page===true)heldUnlock(K,variant);else xUnlock(K,variant);
}
// Held texture locks in a page draw (K.held: variant XMemory -> {X, pending,
// locked}). A variant is locked, drawn from and unlocked, and the next textured
// primitive often locks it again. heldLock remembers a lock that made the
// variant's GlobalLock (its count went from 0 to 1), and heldUnlock defers the
// unlock that would end it: the count stays 1 and the +4 pointer and the block's
// lock stay, and the next heldLock of the variant takes the deferral back, where
// the strict unlock and lock would have left these same bytes and counts. The
// deferred unlock is made as xUnlock makes it at the next flush (away, the end of
// the loop or an exception), with its lastError write: a strict lock or unlock
// that could write another lastError value comes after the flush (lockSafe,
// heldUnlock), so the last value written is the strict path's. Where the strict
// unlock would not fail, neither does the flush: only this draw's own code ran
// since its lock found the block, and a callback or module flushes first. A lock
// recorder (markNativeBallzLockRecorder) would do nothing for a lock taken back.
function heldLock(K,variant){
 const E=K.held.get(variant);
 if(E!==undefined&&E.pending){E.pending=false;return E.locked;}
 if(K.held.size!==0&&!lockSafe(K,variant))flushHeld(K);
 const X=nativeMemoryStorageSpan(variant),first=X!==null&&X.direct()&&!X.life.freed&&X.data.getInt32(12,true)===0,locked=xLock(K,variant);
 if(first&&!nil(locked)&&X.data.getInt32(12,true)===1)K.held.set(variant,{X,pending:false,locked});
 return locked;
}
// Whether xLock(variant) writes no lastError: it makes no GlobalLock (a nil
// handle, or a count already positive), or the GlobalLock of a live block of
// nonzero size (a handle whose token is held is a live block's).
function lockSafe(K,variant){
 const X=nativeMemoryStorageSpan(variant);if(X===null||!X.direct()||X.life.freed)return false;
 const word=X.data.getUint32(24,true);if(word===0||((X.data.getInt32(12,true)+1)|0)>1)return true;
 const handle=nativeRuntimeKnownPointer(X.memory,word);
 return handle!==null&&typeof handle==='object'&&K.memory.hostServices.globalSize(handle)>0;
}
function heldUnlock(K,variant){
 const E=K.held.get(variant);
 if(E!==undefined&&!E.pending&&E.X.direct()&&!E.X.life.freed&&E.X.data.getInt32(12,true)===1){E.pending=true;return;}
 if(K.held.size!==0)flushHeld(K);
 xUnlock(K,variant);
}
// The deferred unlocks, made now; every remembered lock is forgotten.
function flushHeld(K){for(const [variant,E] of K.held){K.held.delete(variant);if(E.pending)xUnlock(K,variant);}}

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
function penPrepare(K,h,index){
 const {world,memory,ballz}=K,C=PEN,{pen,state,frame}=h,S=K.S;
 if(!intact(K))return (K.penModule??=createNativeBallzPen(world)).prepare(h.actor,ballz,pen,state,frame,index);
 // data(pen): its bytes are checked once; later stores to them are not.
 if(S.life.freed)S.access();
 const p=S.data,at=S.offset+0x40,texture=P(K,C,zTextures(K),index*4),color=p.getInt32(at+4,true);
 if(nil(texture)||color<10||color>=150){p.setInt32(at+0x10,0,true);p.setInt32(at+0x14,0,true);p.setUint8(at+0x18,0);return;}
 recolor(K,texture,color);memory.writePointer(pen,0x10,texture);
 let band=Math.imul((I(K,C,texture,0x140)+1)|0,10);if(I(K,C,texture,0x120)<0)band=(band-10)|0;
 p.setInt32(at+0x14,band,true);p.setUint8(at+0x18,Number(I(K,C,texture,0x120)>=0));
 if(!B(K,C,zModel(K),0x8e0+index*20)){p.setInt32(at+0x30,0,true);return;}
 const provide=world.getNativeBallzPenStackBytes,ordinary=provide===allocateNativeAutomaticBytes;
 let raw,released;
 if(ordinary&&K.releasedBallzPen){
  released=K.releasedBallzPen;K.releasedBallzPen=undefined;raw=released.bytes;
  raw.fill(0);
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
 // data(state) at first use. For a live span whose backing is the one it
 // holds (while the heap's bytes() is its own), that view's bytes are the
 // span's: its words (+40..+5c) are read from the span's data.
 let stateData,stateAt=0;const stateWord=o=>{
  if(stateData===undefined){const s=spanOf(K,state);if(s!==null&&!s.life.freed&&(!s.backed||state.backing===s.held)&&s.length>=0x60&&K.memory.bytes===K.methods[0]){stateData=s.data;stateAt=s.offset;}else stateData=viewOf(K,C,state);}
  return stateData.getInt32(stateAt+o,true);
 };
 for(let row=0;row<3;row++){
  XYZ[0]=sd.getInt32(0x2c+row*12,true);XYZ[1]=sd.getInt32(0x2c+row*12+4,true);XYZ[2]=sd.getInt32(0x2c+row*12+8,true);
  // A zero rotation leaves the three basis words intact. Read each angle in
  // native order so an invalid nonzero angle still faults on the same row.
  const r0=point.getInt8(pointOffset+6),r1=point.getInt8(pointOffset+7),r2=point.getInt8(pointOffset+8);
  if(r0!==0||r1!==0||r2!==0)rotateNativeAddedOffsetInPlace(XYZ,r0,r1,r2);
  const category=I(K,C,zModel(K),0x74+index*4),head=NATIVE_HEAD_FLAGS[category];if(head===undefined)C.fail('native head category');
  if(head&&(index<zInt(K,0x150)||zActive(K)[index-zInt(K,0x150)]>0)){const a0=stateWord(0x54),a1=stateWord(0x58),a2=stateWord(0x5c);if(a0!==0||a1!==0||a2!==0)rotateHeadPointInPlace(XYZ,a0,a1,a2);}
  {const yaw=stateWord(0x40),pitch=stateWord(0x48),roll=stateWord(0x44),tilt=stateWord(0x4c);if(yaw!==0||pitch!==0||roll!==0||tilt!==0)rotateNativeActorPointInPlace(XYZ,yaw,pitch,roll,tilt);}
  for(let c=0;c<3;c++)sd.setInt32(0x2c+row*12+c*4,XYZ[c],true);
 }
 const old=0x10f8+index*52,d=viewOf(K,C,ballz);
 //4589d0 computes transpose(previous)*current, wrapping each product/sum.
 // Each column of the prior orientation is used for three dot products.
 // Its bytes stay fixed only when private and separate from the output frame.
 const privatePrior=d.buffer instanceof ArrayBuffer&&d.buffer!==stackBuffer&&old>=0&&old+36<=d.byteLength;
 if(privatePrior&&stackBuffer instanceof ArrayBuffer&&ArrayBuffer.isView(raw)&&Object.getPrototypeOf(raw)===Uint8Array.prototype&&!Object.hasOwn(raw,'buffer')){
  // The current basis starts at +2c, immediately after the nine output
  // DWORDs. No product store touches it. The final publication below still
  // reads it again after the world's angle-scale lookup can run a callback.
  const xx=sd.getInt32(0x2c,true),xy=sd.getInt32(0x30,true),xz=sd.getInt32(0x34,true);
  const yx=sd.getInt32(0x38,true),yy=sd.getInt32(0x3c,true),yz=sd.getInt32(0x40,true);
  const zx=sd.getInt32(0x44,true),zy=sd.getInt32(0x48,true),zz=sd.getInt32(0x4c,true);
  for(let r=0;r<3;r++){
   const column=old+r*4,a=d.getInt32(column,true),b=d.getInt32(column+12,true),c=d.getInt32(column+24,true),out=8+r*12;
   sd.setInt32(out,penDot(a,b,c,xx,yx,zx),true);
   sd.setInt32(out+4,penDot(a,b,c,xy,yy,zy),true);
   sd.setInt32(out+8,penDot(a,b,c,xz,yz,zz),true);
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
 const angle=(a,b)=>a===0&&b===0?0:nativeSignedRound(Math.atan2(a,b)*256/(world.global6631a0===undefined?6.283185307179586:world.global6631a0));
 const dx=angle(x,z),base=0x10e8+index*52;d.setInt32(base,dx,true);
 const dy=angle(y,z);d.setInt32(base+4,dy,true);d.setInt32(base+8,(d.getInt32(base+8,true)+dx)|0,true);d.setInt32(base+12,(d.getInt32(base+12,true)+dy)|0,true);
 for(let j=0;j<9;j++)d.setInt32(old+j*4,sd.getInt32(0x2c+j*4,true),true);
 // A base Ballz is its own owner, at relative offset 0.
 const owner=memory.owner(ballz),relative=owner===ballz&&intact(K)?0:C.bytes(ballz).byteOffset-C.bytes(owner).byteOffset;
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
const paintView=(p,o,n,pointers=[])=>{const h=nativeRuntimeMemoryFor(p),owner=h.owner(p),at=PAINT.bytes(p).byteOffset-owner.byteOffset+o;return nativePlainHeapRecord(h,owner,at,n,pointers);};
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
const derived=(s,offset,length)=>({...s,offset:s.offset+offset,length});
const round87=n=>{if(Number.isNaN(n))return -2147483648;if(n===0)return 0;const t=Math.trunc(n),integer=Number.isFinite(t)&&t>=-2147483648&&t<=2147483647?t:-2147483648;return n>0?(integer+Number(!(n-integer<0.5)))|0:(integer-Number(!(integer-n<0.5)))|0;};
function paint(K,h,index){
 const {world,memory:heap,ballz}=K,C=PAINT,{destination,state,frame,pen:parentPen}=h;
 const raw=callIn1(C,world,'getNativeBallzPaintStackBytes',0x30);if(!(raw instanceof Uint8Array)||raw.length!==0x30)C.fail('actual48-byte automatic storage');
 const Q=frameSpan(K,raw),stack=raw;
 if(Q===null){stop(K);return (K.paintModule??=createNativeBallzPaint(world)).registered(ballz,destination,index,parentPen,state,frame,heap,stack);}
 // point: the frame's 12-byte record at +24. A row that starts after the
 // heap's methods were replaced is the checked row.
 const pointGet=o=>spanInt(Q,0x24+o),pointSet=(o,v)=>spanSetInt(Q,0x24+o,v);
 let point;const pointRecord=()=>point??=createNativeHeapRecordViews(heap,escape(K,Q,stack)).record(0x24,12);
 try{
  const count=I(K,C,zModel(K),0x8e8+index*20),size=(I(K,C,parentPen,0x28)-I(K,C,parentPen,0x20)-1)|0;
  if(size>=4)for(let row=count-1;row>=0;row--){
   if(!intact(K)){(K.paintModule??=createNativeBallzPaint(world)).drawRow(ballz,destination,index,parentPen,state,frame,heap,pointRecord(),row,size);continue;}
   const storage=P(K,C,zModel(K),0x8e4+index*20),bytes=paintRow(K,storage,row*0x90),R=paintPrepare(K,bytes,size,pointGet,pointSet);
   const p=viewOf(K,C,framePoints(K,C,frame)),offset=index*10;XYZ[0]=pointGet(0);XYZ[1]=pointGet(4);XYZ[2]=pointGet(8);rotateNativeAddedOffsetInPlace(XYZ,p.getInt8(offset+6),p.getInt8(offset+7),p.getInt8(offset+8));
   pointSet(0,XYZ[0]);pointSet(4,XYZ[1]);pointSet(8,XYZ[2]);
   const category=I(K,C,zModel(K),0x74+index*4),head=NATIVE_HEAD_FLAGS[category];if(head===undefined)C.fail('native head category');
   if(head&&(index<zInt(K,0x150)||zActive(K)[index-zInt(K,0x150)]>0)){const a0=I(K,C,state,0x54),a1=I(K,C,state,0x58),a2=I(K,C,state,0x5c);rotateHeadPointInPlace(XYZ,a0,a1,a2);pointSet(0,XYZ[0]);pointSet(4,XYZ[1]);pointSet(8,XYZ[2]);}
   {const yaw=I(K,C,state,0x40),pitch=I(K,C,state,0x48),roll=I(K,C,state,0x44),tilt=I(K,C,state,0x4c);rotateNativeActorPointInPlace(XYZ,yaw,pitch,roll,tilt);}pointSet(0,XYZ[0]);pointSet(4,XYZ[1]);pointSet(8,XYZ[2]);
   // The XColor starts at +4c in this row. Keep using the row's live span
   // until a visible circle actually needs a separate pen projection.
   const override=I(K,C,bytes,0x48);if(override>=0){const color=I(K,C,ballz,0x7aec+override*4);if(color>=0)spanSetInt(R,0x50,color);}
   let color=spanInt(R,0x50);const shade=I(K,C,ballz,0xa220+index*4);if(color>=10&&color<150){const band=Math.trunc((color-10)/10);color=Math.max(band*10+10,Math.min(band*10+19,(color+shade)|0));}spanSetInt(R,0x50,color);
   const textureIndex=I(K,C,bytes,0x34);
   if(textureIndex>=0){
    const textures=P(K,C,zModel(K),0x8cc);
    if(nil(textures)&&textureIndex===0){paintDraw(K,bytes,R,destination,pointGet,parentPen);continue;}
    const texture=P(K,C,textures,textureIndex*4);
    if(nil(texture)||color<10||color>=150){heap.writePointer(bytes,0x5c,null);spanSetInt(R,0x60,0);spanSetByte(R,0x64,0);}
    else{
     recolor(K,texture,color);heap.writePointer(bytes,0x5c,texture);
     let band=Math.imul((I(K,C,texture,0x140)+1)|0,10);if(I(K,C,texture,0x120)<0)band=(band-10)|0;spanSetInt(R,0x60,band);spanSetByte(R,0x64,Number(I(K,C,texture,0x120)>=0));
     if(!nil(P(K,C,parentPen,0x30))&&!nil(spanPointer(R,0x7c))){
      const target=spanPointer(R,0x7c),A=recordSpan(K,target,8),angles=A?null:paintView(target,0,8),base=0x10e8+index*52;
      const get=o=>A?spanInt(A,o):angles[o?'field4':'field0'],set=(o,v)=>{if(A)spanSetInt(A,o,v);else angles[o?'field4':'field0']=v;};
      set(0,(get(0)+I(K,C,ballz,base))|0);set(4,(get(4)+I(K,C,ballz,base+4))|0);
     }
    }
   }
   paintDraw(K,bytes,R,destination,pointGet,parentPen);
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
function paintPrepare(K,bytes,size,pointGet,pointSet){
 const C=PAINT,d=viewOf(K,C,bytes),R=spanOf(K,bytes);
 if(size!==I(K,C,bytes,0x1c)){
  const diameter=Math.trunc(Math.imul(I(K,C,bytes,0x18),size)/100)|0;
  d.setInt32(0x24,diameter,true);d.setInt32(0x6c,0,true);d.setInt32(0x70,0,true);d.setInt32(0x74,(diameter+1)|0,true);d.setInt32(0x78,(diameter+1)|0,true);d.setInt32(0x1c,size,true);
  writeNativePaintOffsets(d,((size-(size>>31))|0)>>1,round87);
 }
 const heap=K.memory;heap.writePointer(bytes,0x7c,tokenView(K,R,bytes,0x3c,8));heap.writePointer(bytes,0x5c,null);
 pointSet(0,I(K,C,bytes,0x28));pointSet(4,I(K,C,bytes,0x2c));pointSet(8,I(K,C,bytes,0x30));d.setInt32(0x50,I(K,C,bytes,0x38),true);
 return R;
}
// 4748d0 placement and 474b30 draw of one paint row.
function paintDraw(K,bytes,R,destination,pointGet,parentPen){
 const {world,memory:heap}=K,C=PAINT,half=n=>((n-(n>>31))|0)>>1;
 // view(parentPen,0x20,16): the coordinator's rectangle; then place's data(paint).
 if(K.S.life.freed)K.S.access();
 viewOf(K,C,bytes);
 const ri=o=>spanInt(R,0x6c+o),rs=(o,v)=>spanSetInt(R,0x6c+o,v),move=(x,y)=>{rs(0,(ri(0)+x)|0);rs(8,(ri(8)+x)|0);rs(4,(ri(4)+y)|0);rs(0xc,(ri(0xc)+y)|0);};
 let projectedExtent;
 if(B(K,C,bytes,0x44)){
  if(pointGet(8)>=0)return;
  const halfSize=I(K,C,bytes,0x20),distance=Math.min(halfSize,(-pointGet(8))|0);if(halfSize===0)C.fail('nonzero projected radius');
  const diameter=Math.trunc(Math.imul(I(K,C,bytes,0x24),distance)/halfSize)|0;if(diameter<=1)return;
  projectedExtent=(diameter+1)|0;
  rs(0,0);rs(4,0);rs(8,projectedExtent);rs(0xc,projectedExtent);
 }
 const privateRow=R.data.buffer instanceof ArrayBuffer;
 let right,left,bottom,top;
 if(privateRow&&projectedExtent!==undefined){
  // Projection just wrote each word. No callback intervenes before centering.
  right=bottom=projectedExtent;left=top=0;
 }else{right=ri(8);left=ri(0);bottom=ri(0xc);top=ri(4);}
 const ownX=half((right+left)|0),ownY=half((bottom+top)|0),centerX=half((spanInt(K.S,0x68)+spanInt(K.S,0x60))|0),centerY=half((spanInt(K.S,0x6c)+spanInt(K.S,0x64))|0);
 const dx=(centerX-ownX)|0,dy=(centerY-ownY)|0;
 if(privateRow){
  // Each coordinate occupies a different word. Reuse the four private
  // values just read for centering and keep the native store order.
  left=(left+dx)|0;rs(0,left);right=(right+dx)|0;rs(8,right);
  top=(top+dy)|0;rs(4,top);bottom=(bottom+dy)|0;rs(0xc,bottom);
 }else move(dx,dy);
 let x=pointGet(0),y=pointGet(4);
 if(pointGet(8)>0){
  if(x===0&&y===0)return;
  const length=Math.sqrt((Math.imul(x,x)+Math.imul(y,y))|0),radius=(I(K,C,bytes,0x20)+pointGet(8))|0;
  y=round87(Math.imul(y,radius)/length);x=round87(Math.imul(x,radius)/length);
  move(x,y);
 }else if(privateRow){
  // The point was sampled after centering, including when it aliases the
  // rectangle. No intervening write can change these four private words.
  rs(0,(left+x)|0);rs(8,(right+x)|0);rs(4,(top+y)|0);rs(0xc,(bottom+y)|0);
 }else move(x,y);
 heap.writePointer(bytes,0x88,parentPen);
 if(K.page===true||world.drawNativeSurfaceCircle467500===undefined)circle(K,destination,bytes,derived(R,0x4c,64));else callIn(C,world,'drawNativeSurfaceCircle467500',destination,recordOf(bytes));
 heap.writePointer(bytes,0x88,null);
}

// 466920 for a base pen or paint row whose XColor span is P.
const CLIPPED=checked('Native clipped circle',p=>nativeRuntimeMemoryFor(p)?.bytes(p)??(p instanceof Uint8Array?p:CLIPPED.fail('explicit bytes')));
function clipped(K,surface,pen,P){
 const {world,memory:heap}=K,C=CLIPPED;
 const raw=callIn1(C,world,'getNativeClippedCircleStackBytes',0x60);if(!(raw instanceof Uint8Array)||raw.length!==0x60)C.fail('actual96-byte automatic storage');
 const Q=frameSpan(K,raw),S=recordSpan(K,surface,0xac),stack=raw;
 // The captured parent: the pen's +3c XColor, read before any write.
 let parentValue,PP;
 try{parentValue=S!==null&&!P.life.freed&&intact(K)&&Q!==null?spanPointer(P,0x3c):null;PP=parentValue===null?null:recordSpan(K,parentValue,64);}catch(error){frameError(K,Q,stack,error,false);throw error;}
 if(PP===null){stop(K);escape(K,Q,stack);return (K.clippedModule??=createNativeClippedCircle(world)).registered(surface,recordOf(pen),heap,raw,stack);}
 const data=v=>viewOf(K,C,v),bytes=C.bytes,pi=o=>spanInt(P,o),si=o=>spanInt(S,o);
 const global=(name,service)=>world[name]===undefined?callIn0(C,world,service):world[name];
 const mapped=n=>nativeColorTableByte(data(global('global663388','getNativeBitmapColorMap')),n===255?244:n===0?245:n===8?7:n===9?248:n);
 const triangle=n=>{const product=Math.imul(n-1,n);return ((product-(product>>31))|0)>>1;};
 const virtual=slot=>{const table=spanPointer(S,0);if(table?.address===0x5aa34c)return slot===0x10?spanInt(S,0x1c):spanPointer(S,0x94);return callIn(C,world,'invokeNativeClippedCircleVirtual',surface,table,slot);};
 // A projection of the live parent, as record(p.field3c,64) at the point of use.
 const parentReader=value=>{const L=value===parentValue?PP:recordSpan(K,value,64);if(L)return o=>spanInt(L,o);const r=plainRecord(C,value,64,[]);return o=>r[`field${o.toString(16)}`];};
 const vectorAt=(owner,offset)=>{const G=recordSpan(K,owner,0);return G&&offset>=0&&offset+12<=G.length?spanPointer(G,offset):plainRecord(C,heap.bytes(owner,offset,12),12,[0]).field0;};
 try{
  const size=(((pi(0x28)-pi(0x20))|0)-1)|0,color=mapped(pi(4));raw[0x48]=color;
  const pixelStart=(get,size)=>{const stride=virtual(0x10);return Math.imul((Math.imul((si(0x18)-get(0x24)-si(0x10)-size)|0,Math.trunc(stride/3))+si(0xc)+get(0x20))|0,3);};
  const wordOffsets=(fuzz,size)=>({data:data(vectorAt(surface,0x2c+Math.imul(fuzz,12))),at:Math.imul(triangle(size),2)});
  let destination=pixelStart(pi,size);const pixelBytes=bytes(virtual(4)),childIndex=triangle(size),widths=data(world.global663530),child=wordOffsets(pi(0xc),size);
  const edge=pi(8)<0?color:mapped(pi(8));raw[0x30]=edge;
  const captured=parentReader(spanPointer(P,0x3c)),thickness=(pi(0x1c)-1)|0,parentSize=(((captured(0x28)-captured(0x20))|0)-1)|0;
  spanSetInt(Q,0x2c,thickness);
  let parentDestination=pixelStart(captured,parentSize);const parentPixels=bytes(virtual(4));
  if(parentPixels.buffer!==pixelBytes.buffer)C.fail('comparable surface pixel addresses');parentDestination=(parentDestination+parentPixels.byteOffset-pixelBytes.byteOffset)|0;
  let parentIndex=triangle(parentSize);const parent=wordOffsets(captured(0xc),parentSize),live=parentReader(spanPointer(P,0x3c)),inset=Math.max(0,(live(0x1c)-1)|0);
  const left=(live(0x20)+inset)|0,top=(live(0x24)+inset)|0,right=(live(0x28)-inset)|0,bottom=(live(0x2c)-inset)|0;
  const skip=Math.max(0,(top-pi(0x24))|0),end=(size-Math.max(0,(pi(0x2c)-bottom)|0))|0;
  if(end<=skip||pi(0x20)>=right||pi(0x24)>=bottom||pi(0x28)<=left||pi(0x2c)<=top){frameRelease(K,Q,stack);return false;}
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
   const pointer=K.page===true||world.prepareNativeFilledCircleTexture4643d0===undefined?prepareTexture(K,surface,pen,P,size,Q,0x2c,stack,true):callIn(C,world,'prepareNativeFilledCircleTexture4643d0',surface,recordOf(pen),size,createNativeHeapRecordViews(heap,escape(K,Q,stack)).record(0x2c,4));
   textureWindow(K,C,pointer);const texture=K.winBytes,textureBase=K.winBase,textureSize=K.winSize;let delta=child.data.getInt16(child.at,true);child.at+=2;let source=delta;destination=(destination+Math.imul(delta,3))|0;
   for(let remaining=size,row=0;remaining>skip;remaining--,row++){
    if(remaining<=end){
     const count=clippedSpan(widths.getUint8(childIndex+row));
     if(count>0){const selective=spanByte(P,0x18)!==0,shift=pi(0x14);copyNativeTextureSpanAt(pixelBytes,palette(),destination+clipStart*3,texture,textureBase,textureSize,source+clipStart,count,selective,shift);}
     parentIndex++;parent.at+=2;
    }
    delta=child.data.getInt16(child.at,true);child.at+=2;destination=(destination+Math.imul(delta,3))|0;source=(source+delta+spanInt(Q,0x2c))|0;
   }
   const owner=spanPointer(P,0x10),T=recordSpan(K,owner,4),table=T?spanPointer(T,0):plainRecord(C,owner,4,[0]).field0;
   if(K.page!==true&&world.invokeNativeClippedCircleTextureVirtual!==undefined)callIn(C,world,'invokeNativeClippedCircleTextureVirtual',owner,table,8);
   else if(K.page!==true&&world.invokeNativeTextureSurfaceVirtual!==undefined)callIn(C,world,'invokeNativeTextureSurfaceVirtual',owner,table,8);
   else textureInvoke(K,owner,table,8);
  }else{
   const outlined=size>Math.imul(thickness,2)&&pi(0x1c)!==-1;
   let innerIndex=0,innerOffset=0,outerOffset=childIndex,offsets=null;
   if(outlined){innerIndex=triangle((size-Math.imul(thickness,2))|0);innerOffset=innerIndex;offsets=data(plainRecord(C,heap.bytes(world.global663328,Math.imul(pi(0xc),12),12),12,[0]).field0);}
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
  frameRelease(K,Q,stack);return true;
 }catch(error){frameError(K,Q,stack,error,true);throw error;}
}

// 468470 for the polygon at base of a span: the scanline module's rasterAt
// with its global vector read through world (as its accessors do) and the
// fuzz vector through a span of the fuzz storage.
const SCAN=checked('Native line scanlines',p=>{const m=nativeRuntimeMemoryFor(p);if(!m)SCAN.fail('actual shared storage');return m.bytes(p);});
// Two little-endian DWORDs (32767, -32768) as one host-endian fill value.
const emptyScanRow=new BigUint64Array(Uint8Array.of(255,127,0,0,0,128,255,255).buffer)[0];
const scanRowViews=new WeakMap();
function clearScanRows(rows,count){
 if(count>=64&&rows.buffer instanceof ArrayBuffer&&!rows.buffer.resizable&&
    rows.byteOffset%8===0&&count*8<=rows.byteLength){
  let pairs=scanRowViews.get(rows);
  if(!pairs){pairs=new BigUint64Array(rows.buffer,rows.byteOffset,Math.floor(rows.byteLength/8));scanRowViews.set(rows,pairs);}
  pairs.fill(emptyScanRow,0,count);
 }else for(let y=count-1;y>=0;y--){rows.setInt32(y*8,32767,true);rows.setInt32(y*8+4,-32768,true);}
}
// The world's scanline vector (global663488 pointer, +48c count, +490
// capacity) read through world as its accessors read it, and one edge visit.
const scanGlobal=(world,C,n)=>{if(world[n]===undefined)C.fail(n);return world[n];};
const scanVector=(world,C)=>({get field0(){return scanGlobal(world,C,'global663488');},set field0(x){world.global663488=x;},get field4(){return scanGlobal(world,C,'global66348c');},set field4(x){world.global66348c=x;},get field8(){return scanGlobal(world,C,'global663490');},set field8(x){world.global663490=x;}});
const visitEdge=(d,x,y)=>{if(x<d.getInt32(y*8,true))d.setInt32(y*8,x,true);if(x>d.getInt32(y*8+4,true))d.setInt32(y*8+4,x,true);};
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
const reserveScanRows=(K,vector,count,width)=>routine(K,()=>(K.scan??=createNativeLineScanlines(K.world)).reserve(vector,count,width));
function raster(K,Q,base,freshPolygon){
 // Up to the fuzz test this makes no closures: the reads, stores and their
 // order are those of the accessor object and once() readers below.
 const {world}=K,C=SCAN;
 if(scanGlobal(world,C,'global66348c')<spanInt(Q,base+0x2c)){const v=scanVector(world,C),wanted=Math.max(spanInt(Q,base+0x2c),v.field4*2|0);reserveScanRows(K,v,wanted,8);if(wanted>v.field4)C.bytes(v.field0).fill(0,v.field4*8,wanted*8);v.field4=wanted;}
 const rowCount=spanInt(Q,base+0x2c);let edges=null;
 if(rowCount>0)clearScanRows(C.data(scanGlobal(world,C,'global663488')),rowCount);
 world.global665620=spanInt(Q,base+0x2c);
 let privateCorners=false,reuseCorners=false,previousX,previousY,firstX,firstY;
 for(let j=3;j>=0;j--){
  const other=j>0?j-1:3;
  let x=reuseCorners?previousX:spanInt(Q,base+CX[j]),y=reuseCorners?previousY:spanInt(Q,base+CY[j]);
  const closing=reuseCorners&&j===0;
  const tx=closing?firstX:spanInt(Q,base+CX[other]),ty=closing?firstY:spanInt(Q,base+CY[other]);
  const dx=Math.abs(tx-x)*2,dy=Math.abs(ty-y)*2,sx=tx>=x?1:-1,sy=ty>=y?1:-1;
  if(edges===null){
   edges=C.data(scanGlobal(world,C,'global663488'));
   privateCorners=Q.access===FRAME&&edges.buffer instanceof ArrayBuffer&&!edges.buffer.resizable;
   // Each edge ends where the next starts. Only a fresh, unescaped polygon
   // has corners that its caller and the row writes cannot change.
   reuseCorners=freshPolygon&&privateCorners;
   firstX=x;firstY=y;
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
 const fuzz=spanInt(Q,base+0x30);if(fuzz<=0)return;
 // vector(global6634a0,fuzz*12): its 12-byte projection (pointer +0, count +4).
 // The scanline accessor object is made only when the fuzz vector grows; the
 // row and offset views are acquired at their first use, as once() did.
 const storage=scanGlobal(world,C,'global6634a0'),at=fuzz*12;
 const G=intact(K)?recordSpan(K,storage,at+12):null,f=G===null?fuzzProjection(C,storage,at):null;
 const oldCount=G?spanInt(G,at+4):f.field4;
 if(oldCount<spanInt(Q,base+0x2c)){const v=scanVector(world,C),r=f??fuzzProjection(C,storage,at),wanted=v.field4;reserveScanRows(K,r,wanted,4);if(wanted>r.field4)C.bytes(r.field0).fill(0,r.field4*4,wanted*4);r.field4=wanted;
  const random=world.nextRandom;if(typeof random!=='function')C.fail('nextRandom');
  for(let j=oldCount;j<r.field4;j++){const level=spanInt(Q,base+0x30),sample=random.call(world);if(!Number.isInteger(sample)||sample<0||sample>32767)C.fail('CRT rand');C.data(r.field0).setInt32(j*4,(sample>>2)%(level+1)-Math.trunc(level/2),true);}
 }
 let rows=null,offsets=null,separate=false,skipUnshifted=false;
 for(let y=spanInt(Q,base+0x2c)-1;y>=0;y--){
  rows??=C.data(scanGlobal(world,C,'global663488'));const low=rows.getInt32(y*8,true);
  if(offsets===null){
   offsets=C.data(G?spanPointer(G,at):f.field0);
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
const fuzzProjection=(C,storage,at)=>{const m=nativeRuntimeMemoryFor(storage);if(!m)C.fail('actual shared storage');const owner=m.owner(storage);return nativePlainHeapRecord(m,owner,m.bytes(storage).byteOffset-owner.byteOffset+at,12,[0]);};
// The attachment at row +c belongs to the vector checked for this ball.
const resourceAt=(K,C,h,state,index)=>{const retained=P(K,C,state,0xe4);return index>=I(K,C,retained,4)?null:h.resourceRow(retained,index);};
