import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativeEditorMedia} from '../web/native-editor-media.js';
import {createNativeRawMemory} from '../web/native-raw-memory.js';
import {nativeMemoryStorage} from '../web/native-memory-storage.js';
import {nativeEditorOutlineTables,nativeEditorOutlineKind,nativeEditorOutlineHead} from '../web/native-editor-outline.js';

// Real heap, raw memory and Editor media bodies.
const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'};
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),handles=new Map(),calls=[];
 const world={...heap.hostServices,getShlGlobals:()=>({}),updateInitGasGuage(){},getNativeEditorMediaStackBytes:(_o,n)=>new Uint8Array(n),
  globalAlloc:(_f,n)=>{const h={n};handles.set(h,heap.registerStaticStorage(new Uint8Array(n)));return h;},globalLock:h=>{calls.push('lock');return handles.get(h);},globalUnlock:()=>{calls.push('unlock');return 1;},globalFree:h=>handles.delete(h),getLastError:()=>0};
 return{heap,world,calls,media:createNativeEditorMedia(world)};}
function output(){const bytes=[];return{bytes,write:(b,n)=>{for(let i=0;i<n;i++)bytes.push(b[i]);}};}

test('XMemory::StreamOut 442820 writes 0x15aa7, the size and the bytes, locking only an unlocked memory',()=>{const f=fixture(),raw=createNativeRawMemory(f.world),m=raw.construct(nativeMemoryStorage(new Uint8Array(32)),null);
 raw.allocate(m,5,0);raw.lock(m,0,0);f.world.globalLock;f.heap.bytes(m.field4).set([1,2,3,4,5]);raw.unlock(m);f.calls.length=0;
 const out=output();f.media.streamOutMemory(m,out);
 assert.deepEqual(out.bytes,[0xa7,0x5a,1,0,5,0,0,0,1,2,3,4,5]);assert.deepEqual(f.calls,['lock','unlock']);assert.equal(m.fieldc,0);assert.equal(m.field4,null);
 raw.lock(m,0,0);f.calls.length=0;const again=output();f.media.streamOutMemory(m,again);assert.deepEqual(again.bytes,out.bytes);assert.deepEqual(f.calls,[]);assert.equal(m.fieldc,1);
 const empty=raw.construct(nativeMemoryStorage(new Uint8Array(32)),null),none=output();f.media.streamOutMemory(empty,none);assert.deepEqual(none.bytes,[0xa7,0x5a,1,0,0,0,0,0]);});

test('XFrameRect 43ed40 width 2 draws the Windows 11 GDI footprint of Rectangle(l+1, t+1, r, b) with the palette colour',()=>{const f=fixture(),port=f.world.allocateNativePetConstruction(0xac),v=createNativeHeapRecordViews(f.heap,port);v.pointers.add(0x94);const p=v.record(0,0xac);
 const W=20,H=20,pitch=60;p.field14=W;p.field18=H;p.field1c=pitch;p.fieldc=0;p.field10=0;p.flag4=0;p.field94=f.world.allocateNativePetConstruction(pitch*H);
 const palette=new Uint8Array(1024);palette.set([0x11,0x22,0x33,0],0xf9*4);f.world.global662cd8=palette;
 f.media.frameRect(port,{field0:4,field4:4,field8:11,fieldc:9},0xf9,2);
 const bits=f.heap.bytes(p.field94),lit=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=(H-1-y)*pitch+x*3;if(bits[o]){assert.deepEqual([...bits.subarray(o,o+3)],[0x11,0x22,0x33]);lit.push(`${x},${y}`);}}
 // Measured: Rectangle(5,5,11,9) with a 2-pixel PS_SOLID pen and NULL_BRUSH on a 24-bit DIB section.
 const measured=[[4,4],[4,5],[4,6],[4,7],[4,8],[5,4],[5,5],[5,6],[5,7],[5,8],[6,4],[6,5],[6,7],[6,8],[7,4],[7,5],[7,7],[7,8],[8,4],[8,5],[8,7],[8,8],[9,4],[9,5],[9,6],[9,7],[9,8],[10,4],[10,5],[10,6],[10,7],[10,8]];
 assert.deepEqual(lit.sort(),measured.map(([x,y])=>`${x},${y}`).sort());
 p.flag4=1;assert.throws(()=>f.media.frameRect(port,{field0:4,field4:4,field8:11,fieldc:9},0xf9,2),/screen port/);
 p.flag4=0;assert.throws(()=>f.media.frameRect(port,{field0:4,field4:4,field8:6,fieldc:9},0xf9,2),/at least 2 by 2/);});

test('Petz5Filmstrip::GetBounds 439490 of a loaded bitmap is (0, 0, width +120, height +11c)',()=>{const f=fixture(),strip=f.world.allocateNativePetConstruction(0x150),d=new DataView(f.heap.bytes(strip).buffer,f.heap.bytes(strip).byteOffset,0x150);
 d.setInt32(0xc,2,true);d.setInt32(0x120,36,true);d.setInt32(0x11c,24,true);assert.deepEqual(f.media.filmBounds(strip,{}),{field0:0,field4:0,field8:36,fieldc:24});
 d.setInt32(0xc,0,true);assert.throws(()=>f.media.filmBounds(strip,{}),/uninitialized/);});

test('the interaction Sprite_BMP is an Editor.env kind with its own tables and its base at +3ca0',()=>{const t=nativeEditorOutlineTables(module).bmp;
 assert.equal(nativeEditorOutlineKind(t.root),'bmp');assert.deepEqual([t.root.rva,t.host.rva,t.member.rva,t.head.rva],[0x1ff98,0x1ff64,0x1ff54,0x1ff44]);
 assert.deepEqual([t.vb.rva,t.vb.field0,t.vb.field4,t.hostvb.rva,t.hostvb.field0,t.hostvb.field4],[0x20288,-0x130,0x3b70,0x20280,-4,0x86c]);assert.equal(nativeEditorOutlineHead('bmp'),0x3ca0);});
