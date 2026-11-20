import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeEditorMedia} from '../../web/petz/native-editor-media.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
import {nativeMemoryStorage} from '../../web/petz/native-memory-storage.js';
import {nativeEditorOutlineTables,nativeEditorOutlineKind,nativeEditorOutlineHead} from '../../web/petz/native-editor-outline.js';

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

test('XDibInfo 45ffc0 fills a zero image size and colour count; XResizeDib 460290 samples nearest pixels into the reallocated memory',()=>{const f=fixture(),raw=createNativeRawMemory(f.world),m=raw.construct(nativeMemoryStorage(new Uint8Array(32)),null),W=40,H=40,stride=120;
 raw.allocate(m,40+stride*H,0);const p=f.heap.bytes(raw.lock(m,0,0)),d=new DataView(p.buffer,p.byteOffset,p.length);d.setUint32(0,40,true);d.setInt32(4,W,true);d.setInt32(8,H,true);d.setUint16(12,1,true);d.setUint16(14,24,true);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)p.set([x,y,x^y],40+y*stride+x*3);raw.unlock(m);
 const info=new Uint8Array(40),i=new DataView(info.buffer);assert.equal(f.media.dibInfo(m,info),1);assert.equal(i.getUint32(20,true),stride*H);assert.equal(i.getUint32(32,true),0);assert.equal(f.media.dibInfo(null,info),0);
 f.media.resizeDib(m,{field0:0,field4:0,field8:32,fieldc:32});const q=f.heap.bytes(raw.lock(m,0,0)),e=new DataView(q.buffer,q.byteOffset,q.length);
 assert.equal(m.field8,40+96*32);assert.deepEqual([e.getInt32(4,true),e.getInt32(8,true),e.getUint32(20,true)],[32,32,0]);
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){const sx=Math.trunc(x*W/32),sy=Math.trunc(y*H/32);assert.deepEqual([...q.subarray(40+y*96+x*3,40+y*96+x*3+3)],[sx,sy,sx^sy]);}
 raw.unlock(m);assert.equal(m.fieldc,0);});

test('GetRGBDialogProc 10007750 shows the colour, accepts three 0..255 values as 0x80RRGGBB and cancels to the initial value',async()=>{const f=fixture(),{nativeEditorAreaTables}=await import('../../web/petz/native-editor-area-construction.js'),{createNativeEditorGlobals}=await import('../../web/petz/native-editor-globals.js');
 Object.assign(f.world,createNativeEditorGlobals(f.heap,module).hostServices);f.world.global66a820={field0:nativeEditorAreaTables(module).root};
 const palette=new Uint8Array(1024);palette.set([3,2,1,0],7*4);f.world.global662cd8=palette;const texts=new Map(),calls=[];
 Object.assign(f.world,{setDlgItemTextA:(h,id,t)=>texts.set(id,String.fromCharCode(...t.subarray(0,t.indexOf(0)))),getDlgItemInt:(h,id,ok)=>{const v=Number(texts.get(id));new DataView(ok.buffer).setInt32(0,Number.isInteger(v)?1:0,true);return v|0;},endDialog:(h,r)=>calls.push(['end',r]),messageBeep:n=>calls.push(['beep',n])});
 f.media.rgbProcedure(1,0x110,0,0x80123456|0);assert.deepEqual([texts.get(0x516),texts.get(0x514),texts.get(0x515)],['18','52','86']);
 f.media.rgbProcedure(1,0x110,0,7);assert.deepEqual([texts.get(0x516),texts.get(0x514),texts.get(0x515)],['1','2','3']);
 texts.set(0x514,'300');f.media.rgbProcedure(1,0x111,1,0);assert.deepEqual(calls,[['beep',-1]]);
 texts.set(0x514,'200');f.media.rgbProcedure(1,0x111,1,0);assert.deepEqual(calls.at(-1),['end',(0x80000000|(1<<16)|(200<<8)|3)|0]);
 f.media.rgbProcedure(1,0x111,2,0);assert.deepEqual(calls.at(-1),['end',7]);});

test('deleting an Editor filmstrip (tables 1f130/1f10c) through its +0 is ~Petz5Filmstrip and PetzDelete (100056d0)',async()=>{const f=fixture(),{createNativeTextureBitmap}=await import('../../web/petz/native-texture-bitmap.js'),{createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js'),{nativeEditorAreaTables}=await import('../../web/petz/native-editor-area-construction.js');
 const raw=f.world.allocateNativePetConstruction(0x150),strip=createNativeTextureBitmap(f.world).construct(raw,null),t=nativeEditorAreaTables(module);f.heap.writePointer(strip,0,t.icons);f.heap.writePointer(strip,8,t.iconsDrawing);
 const before=f.heap.diagnostics().heapAllocations;createNativeActorDeletion(f.world).invoke(strip,t.icons,0,1);assert.equal(f.heap.diagnostics().heapAllocations,before-1);});
test('Copy From Background (page 18, 0x4fc, 10016990) makes the backdrop the icon, shows its name, reloads the preview and invalidates it',()=>{const f=fixture(),{world,heap}=f,calls=[];
 const module={container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'},raw=world.allocateNativePetConstruction(0x1020),v=createNativeHeapRecordViews(heap,raw);for(const o of[0,0xce8,0xd3c,0xd40,0xf60])v.pointers.add(o);const area=v.record(0,0x1020);area.field0={module};
 const ansi=t=>{const p=world.allocateNativePetConstruction(t.length+1);heap.bytes(p).set([...t].map(c=>c.charCodeAt(0)).concat(0));return p;},text=p=>{const b=heap.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const editorWindow={hwnd:'editor'};area.fieldce8=ansi('C:\Uploads\backdrop.bmp');area.fieldd40=ansi('');area.fieldf60=editorWindow;
 Object.assign(world,{validateNativeEditorBitmap436ef0:()=>0,loadNativeEditorBitmap4361b0:(strip,name,...a)=>{calls.push(['load',text(name),...a]);const d=new DataView(heap.bytes(strip).buffer,heap.bytes(strip).byteOffset,0x150);d.setInt32(0xc,2,true);d.setInt32(0x120,64,true);d.setInt32(0x11c,48,true);return 1;},
  setDlgItemTextA:(h,id,p)=>calls.push(['text',h,id,text(p)]),getNativeEditorControlInvalidationStackBytes:(_a,n)=>new Uint8Array(n),getDlgItem:(h,id)=>({id}),getClientRect:(h,out)=>1,getWindowRect:(h,out)=>1,screenToClient:()=>1,offsetRect:()=>1,invalidateRect:(...a)=>{calls.push(['invalidate',a[0],a[2]]);return 1;}});
 f.media.copyIconFromBackground(area,'page18');
 assert.equal(text(area.fieldd40),'C:\Uploads\backdrop.bmp');assert.notEqual(area.fieldd40,area.fieldce8);
 assert.deepEqual(calls.slice(0,2),[['text','page18',0x55e,'C:\Uploads\backdrop.bmp'],['load','C:\Uploads\backdrop.bmp',0,1,1]]);assert.ok(area.fieldd3c);assert.equal(calls.at(-1)[0],'invalidate');});

// Pages 5 and 6: an Editor with real heap fields, the module's static data and recording dialog services.
async function spriteFixture(page){const f=fixture(),{world,heap}=f,calls=[],{createNativeEditorGlobals}=await import('../../web/petz/native-editor-globals.js');Object.assign(world,createNativeEditorGlobals(heap,module).hostServices);
 const raw=world.allocateNativePetConstruction(0x1020),v=createNativeHeapRecordViews(heap,raw);for(const o of[0xd3c,0xfc8,0xfd4,0xf60])v.pointers.add(o);const area=v.record(0,0x1020);area.field0={module};area.fielddd4=page;
 const ansi=t=>{const p=world.allocateNativePetConstruction(t.length+1);heap.bytes(p).set([...t].map(c=>c.charCodeAt(0)).concat(0));return p;},text=p=>{const b=p instanceof Uint8Array?p:heap.bytes(p);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));};
 const rows=(o,names)=>{const data=world.allocateNativePetConstruction(names.length*4);names.forEach((n,i)=>heap.writePointer(data,i*4,ansi(n)));heap.writePointer(raw,o,data);};
 rows(0xfc8,['None','Cat','Dog','Shoe','Wet']);rows(0xfd4,['None','Small','Dog','Gopher']);let selection=0;
 Object.assign(world,{global66a338:'cursor',global66acf8:'empty',notifyNativeEditorEvent4cefd0:(...a)=>calls.push(['event',...a]),
  sendDlgItemMessageA:(h,id,m,w,l)=>{calls.push(['send',id,m,w,m===0x143?text(l):l]);return m===0x147?selection:0;},
  loadNativeEditorFilmstrip434c40:(strip,path)=>{calls.push(['load',text(path)]);const d=new DataView(heap.bytes(strip).buffer,heap.bytes(strip).byteOffset,0x150);d.setInt32(0xc,2,true);d.setInt32(0x120,40,true);d.setInt32(0x11c,30,true);d.setInt16(0x112,7,true);return true;},
  deleteNativeEditorFilmstrip100056d0:p=>calls.push(['delete',p]),
  getNativeEditorControlInvalidationStackBytes:(_a,n)=>new Uint8Array(n),getDlgItem:(h,id)=>({id}),getClientRect:()=>1,getWindowRect:()=>1,screenToClient:()=>1,offsetRect:()=>1,invalidateRect:(...a)=>{calls.push(['invalidate',a[2]]);return 1;}});
 return{...f,area,calls,select:n=>{selection=n;}};}

test('page 6 setup (10011998) fills the hole combo, selects +c88 and loads its preview (100130d0 with force)',async()=>{const f=await spriteFixture(6);f.area.fieldc88=3;f.select(3);
 f.media.initializeSpritePage(f.area,'page6');
 assert.equal(f.area.fielddd8,1);assert.equal(f.area.fieldddc,0);
 assert.deepEqual(f.calls.slice(0,6),[['send',0x4e5,0x143,0,'None'],['send',0x4e5,0x143,0,'Small'],['send',0x4e5,0x143,0,'Dog'],['send',0x4e5,0x143,0,'Gopher'],['send',0x4e5,0x14e,3,0],['send',0x4e5,0x147,0,0]]);
 assert.deepEqual(f.calls.slice(6),[['load','\\Art\\Sprites\\Hole\\Hole_G1.spr'],['invalidate',1]]); //unchanged value: no event
 assert.ok(f.area.fieldd3c);assert.equal(new DataView(f.heap.bytes(f.area.fieldd3c).buffer,f.heap.bytes(f.area.fieldd3c).byteOffset).getInt16(0x112,true),0);assert.equal(f.area.fieldde0,0);assert.equal(f.area.fieldde4,0);});

test('the hole combo (100130d0) pushes event 0x35 when turned on or changed, reloads only on a change, and a zero letter loads nothing',async()=>{const f=await spriteFixture(6),media=f.media;
 f.select(1);media.selectSprite(f.area,'page6',0x4e5,0);
 assert.deepEqual(f.calls,[['send',0x4e5,0x147,0,0],['event',0x35,'empty','cursor',0],['load','\\Art\\Sprites\\Hole\\Hole_S1.spr'],['invalidate',1]]);const first=f.area.fieldd3c;
 f.calls.length=0;media.selectSprite(f.area,'page6',0x4e5,0);assert.deepEqual(f.calls,[['send',0x4e5,0x147,0,0]]); //no change, no force
 f.calls.length=0;f.select(2);media.selectSprite(f.area,'page6',0x4e5,0);assert.deepEqual(f.calls.map(c=>c[0]),['send','event','delete','load','invalidate']);assert.equal(f.calls[2][1],first);
 f.calls.length=0;f.select(0);media.selectSprite(f.area,'page6',0x4e5,0);assert.deepEqual(f.calls.map(c=>c[0]),['send','delete','invalidate']);assert.equal(f.area.fieldd3c,null); //turned off: no event, no preview
 f.calls.length=0;f.area.fielddd4=5;f.select(3);media.selectSprite(f.area,'page5',0x4e5,0);assert.deepEqual(f.calls.map(c=>c[0]),['send','event']);assert.equal(f.area.fieldc88,3);}); //another page: only the value and event

test('page 5 setup (10011931) fills the footprint combo with five rows and loads Foot_<letter>1.spr',async()=>{const f=await spriteFixture(5);f.area.fieldc84=3;f.select(3);
 f.media.initializeSpritePage(f.area,'page5');
 assert.deepEqual(f.calls.filter(c=>c[2]===0x143).map(c=>[c[1],c[4]]),[[0x4da,'None'],[0x4da,'Cat'],[0x4da,'Dog'],[0x4da,'Shoe'],[0x4da,'Wet']]);
 assert.deepEqual(f.calls.slice(5),[['send',0x4da,0x14e,3,0],['send',0x4da,0x147,0,0],['load','\\Art\\Sprites\\Foot\\Foot_S1.spr'],['invalidate',1]]);
 f.calls.length=0;f.select(4);f.media.selectSprite(f.area,'page5',0x4da,0);assert.deepEqual(f.calls.map(c=>c[0]),['send','delete','load','invalidate']);assert.equal(f.calls[2][1],'\\Art\\Sprites\\Foot\\Foot_W1.spr');});

test('the page-5/6 paint (10013aaa) centres frame 0 in the control, keeps the frame offset from +de0/+de4 and skips a negative frame',async()=>{const f=await spriteFixture(5),{heap,world}=f,draws=[];
 const frame=world.allocateNativePetConstruction(0xc0),r=(o,n=16)=>createNativeHeapRecordViews(heap,frame).record(o,n),b=r(4),fill=r(0x20);
 Object.assign(world,{getNativeEditorFilmBounds435080:(s,out)=>{out.field0=-10;out.field4=-20;out.field8=10;out.fieldc=20;return out;},drawNativeEditorBitmap435540:(...a)=>draws.push([a[1],a[3].field0,a[3].field4,a[3].field8,a[3].fieldc,a[5]])});
 f.area.fieldde0=-10;f.area.fieldde4=-20;const set=(x,a)=>{x.field0=a[0];x.field4=a[1];x.field8=a[2];x.fieldc=a[3];};
 set(fill,[0,0,100,80]);set(b,[-6,-18,14,22]);f.media.paintSprite(f.area,'strip','port',frame,2,false,b,fill);
 assert.deepEqual(draws,[[2,44,22,64,62,0xfd]]); //frame 0 at (40,20)-(60,60), the frame moved by (4, 2)
 assert.deepEqual([r(0x50,8).field0,r(0x50,8).field4,r(0x60,8).field0,r(0x60,8).field4,r(0xb8,8).field0,r(0xb8,8).field4],[0,0,50,40,50,40]);
 set(b,[-10,-20,10,20]);f.media.paintSprite(f.area,'strip','port',frame,0,true,b,fill);assert.equal(draws.length,1);assert.deepEqual([b.field0,b.field4,b.field8,b.fieldc],[40,20,60,60]);});
