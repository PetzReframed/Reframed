import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativePlainHeapRecord} from '../../web/petz/native-actor-storage.js';
import {createNativeShellOptionsStorage} from '../../web/petz/native-shell-construction.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {createNativePostcardDialog,NATIVE_POSTCARD_PICTURES} from '../../web/petz/native-postcard-dialog.js';
import {createNativePhotoDialog,NATIVE_POSTCARD_DIALOG} from '../../web/petz/native-photo-dialog.js';
import {createNativeOpenDib,nativeDibNumColors} from '../../web/petz/native-open-dib.js';
// The Postcards dialog 225 (417010 with 416d20, 416eb0 and the DIB object
// 4396d0/43a330/43a460/43a4a0/43a5c0) and OpenDIB 43c990, with the real heap,
// global memory, runtime filesystem and (for WM_INITDIALOG) renderer surfaces.
const ansi=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const put=(b,s)=>{for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);b[s.length]=0;};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[];
 const record=(size,pointers=[])=>{const raw=heap.hostServices.allocateNativePetConstruction(size);heap.bytes(raw).fill(0);return nativePlainHeapRecord(heap,raw,0,size,pointers);};
 const shell=record(0x764,[0x518,0x540]);shell.field518={module:'Petz 5.exe'};shell.field540={hwnd:'main'};put(heap.bytes(shell,0x38,260),'C:\\Petz');
 const raw=heap.hostServices.allocateNativePetConstruction(0x18c);heap.bytes(raw).fill(0);const dlg=createNativeShellOptionsStorage(raw);dlg.field24={hwnd:'photo'};
 const world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getNativeApplicationGlobals:()=>dlg,getRawMemoryErrorState:()=>({code:0}),reportRawMemoryDiagnostic:()=>{},
  invalidateRect:(h,r,e)=>calls.push(['invalidate',h,r,e]),showWindow:(h,n)=>calls.push(['show',h,n]),destroyWindow:h=>calls.push(['destroy',h])};
 const saves=[],api=createNativePostcardDialog(world,{save:function*(file,dib,quiet){saves.push([ansi(file),dib]);saves.quiet=quiet;},chooseDestination:function*(file){put(file,'C:\\Petz\\PetzPix\\petz3.bmp');return 1;}});
 return{heap,world,shell,dlg,calls,saves,api,record};
}
// A packed 24-bit DIB (header + rows padded to 4 bytes), bottom-up, from paint(x,y).
function dib(f,width,height,paint,extra=0){const stride=(width*3+3)&~3,h=f.world.globalAlloc(0x42,40+stride*height+extra),b=f.world.globalLock(h),d=new DataView(b.buffer,b.byteOffset,40);d.setUint32(0,40,true);d.setInt32(4,width,true);d.setInt32(8,height,true);d.setUint16(12,1,true);d.setUint16(14,24,true);d.setUint32(20,stride*height,true);for(let y=0;y<height;y++)for(let x=0;x<width;x++)b.set(paint(x,y),40+y*stride+x*3);f.world.globalUnlock(h);return h;}
const read=(f,h)=>{const b=f.world.globalLock(h).slice(0,f.world.globalSize(h));f.world.globalUnlock(h);return b;};
const run=(task,answers=[])=>{const intents=[];let step=task.next();while(!step.done){intents.push(step.value);step=task.next(answers.shift());}return{intents,value:step.value};};

test('416eb0 builds the postcard: the old postcard size cleared to black, the background centred, the photo centred at the offset (43a4a0), packed by 43a5c0',()=>{
 const f=fixture(),card=dib(f,10,6,()=>[9,9,9],0x13c8),photo=dib(f,2,2,(x,y)=>[x+1,y+1,7]),background=dib(f,6,4,(x,y)=>[100+x,100+y,50]);
 Object.assign(f.world,{global659760:card,global65975c:photo,global659770:1,global659774:-1});
 f.api.compose(null,background,0,1);
 const out=f.world.global659760;assert.notEqual(out,card,'the old postcard is freed and replaced');assert.equal(f.world.globalSize(card),0);
 // Reference: rows are bottom-up; the background at ((10-6)/2, (6-4)/2) = (2, 1), the photo at ((10-2)/2+1, (6-2)/2-1) = (5, 1).
 const stride=32,want=new Uint8Array(40+stride*6),d=new DataView(want.buffer);d.setUint32(0,40,true);d.setInt32(4,10,true);d.setInt32(8,6,true);d.setUint16(12,1,true);d.setUint16(14,24,true);d.setUint32(20,stride*6,true);
 for(let y=0;y<4;y++)for(let x=0;x<6;x++)want.set([100+x,100+y,50],40+(1+y)*stride+(2+x)*3);
 for(let y=0;y<2;y++)for(let x=0;x<2;x++)want.set([x+1,y+1,7],40+(1+y)*stride+(5+x)*3);
 assert.deepEqual(read(f,out),want);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('a chosen postcard picture is converted at 24 bits (DibFromBitmap)',()=>{
 const f=fixture(),picture={bitmap:229},converted=[];
 Object.assign(f.world,{global659760:dib(f,4,2,()=>[1,1,1]),global65975c:dib(f,2,2,()=>[5,5,5]),global659770:0,global659774:0,
  dibFromBitmap:(bitmap,compression,depth,palette)=>{converted.push([bitmap,compression,depth,palette]);return dib(f,4,2,()=>[200,201,202]);}});
 f.api.compose(null,0,picture,0);
 assert.deepEqual(converted,[[picture,0,24,0]]);
 const first=read(f,f.world.global659760);assert.deepEqual([...first.subarray(40,52)],[200,201,202,5,5,5,5,5,5,200,201,202]);
});
test('43a4a0 placing a photo partly outside the postcard draws only the pixels inside it (bug fix: the original writes outside its pixels)',()=>{
 // An 8 by 4 postcard and a 6 by 2 photo moved to x -3, y -2: column (8-6)/2-3 = -2, row (4-2)/2-2 = -1.
 const f=fixture(),photo=dib(f,6,2,(x,y)=>[10+x,20+y,30]);Object.assign(f.world,{global659760:dib(f,8,4,()=>[9,9,9]),global65975c:photo,global659770:-3,global659774:-2});
 f.api.compose(null,0,0,0);
 const stride=24,want=new Uint8Array(40+stride*4),d=new DataView(want.buffer);d.setUint32(0,40,true);d.setInt32(4,8,true);d.setInt32(8,4,true);d.setUint16(12,1,true);d.setUint16(14,24,true);d.setUint32(20,stride*4,true);
 for(let x=2;x<6;x++)want.set([10+x,21,30],40+(x-2)*3); //photo row 1 at postcard row 0, columns 2..5 at 0..3; row 0 and columns 0..1 fall outside
 assert.deepEqual(read(f,f.world.global659760),want);
 // The right and top edges clip the same way.
 Object.assign(f.world,{global659760:dib(f,8,4,()=>[9,9,9]),global659770:5,global659774:2});f.api.compose(null,0,0,0);
 const right=read(f,f.world.global659760),px=(x,y)=>[...right.subarray(40+y*stride+x*3,43+y*stride+x*3)];
 assert.deepEqual([px(6,3),px(7,3),px(6,2),px(5,3)],[[10,20,30],[11,20,30],[0,0,0],[0,0,0]]); //column 1+5 = 6, row 1+2 = 3
 // The real case: a 430-pixel photo moved Right reaches x = -3 and still builds a postcard.
 Object.assign(f.world,{global659760:dib(f,432,306,()=>[0,0,0]),global65975c:dib(f,430,10,()=>[1,2,3]),global659770:-3,global659774:0});
 f.api.compose(null,0,0,0);const big=read(f,f.world.global659760);
 assert.deepEqual([...big.subarray(40+148*1296,40+148*1296+6)],[1,2,3,1,2,3]);assert.deepEqual([...big.subarray(40+148*1296+428*3,40+148*1296+432*3)],new Array(12).fill(0));
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('the move buttons step the offset by 4 and keep the photo within the postcard; without a photo only the offset moves',()=>{
 const f=fixture(),h={hwnd:'card'};Object.assign(f.world,{global65975c:dib(f,100,50,()=>[0,0,0]),global659770:0,global659774:0,global63b474:0});
 const press=id=>run(f.api.command(h,id));
 press(0x523);assert.deepEqual([f.world.global659770,f.world.global659774,f.world.global63b474],[4,0,1]);
 assert.deepEqual(f.calls.at(-1),['invalidate',h,null,0]);
 for(let i=0;i<60;i++)press(0x523);assert.equal(f.world.global659770,0xd4-50,'right edge: 212 - width/2');
 for(let i=0;i<200;i++)press(0x524);assert.equal(f.world.global659770,50-0xd4);
 for(let i=0;i<60;i++)press(0x522);assert.equal(f.world.global659774,0x95-25,'Up raises y (bottom-up rows)');
 for(let i=0;i<80;i++)press(0x525);assert.equal(f.world.global659774,25-0x95);
 // A 430-pixel photo: the clamp gives x = -3, outside the postcard (see the 43a4a0 failure).
 f.world.global65975c=dib(f,430,10,()=>[0,0,0]);f.world.global659770=0;press(0x523);assert.equal(f.world.global659770,-3);
 f.world.global65975c=0;f.world.global63b474=0;const before=f.calls.length;press(0x524);assert.deepEqual([f.world.global659770,f.world.global63b474,f.calls.length],[-7,0,before]);
});

test('the strip and the choices: < and > keep the index at 1..2; the choices select pictures index-1, index and index+1',()=>{
 const f=fixture(),h={hwnd:'card'},pictures=[{p:230},{p:229},{p:227},{p:228}];Object.assign(f.world,{global658acc:pictures,global6590c0:1,global65976c:1});
 const press=id=>run(f.api.command(h,id));
 press(0x517);assert.equal(f.world.global6590c0,1);press(0x4f4);assert.equal(f.world.global6590c0,2);press(0x4f4);assert.equal(f.world.global6590c0,2);
 assert.deepEqual(f.calls.map(c=>c[0]),['invalidate','invalidate','invalidate']);
 for(const [id,want] of [[0x519,1],[0x51a,2],[0x51b,3]]){f.world.global63b474=0;f.world.global65976c=1;press(id);assert.equal(f.world.global659764,pictures[want]);assert.deepEqual([f.world.global63b474,f.world.global65976c],[1,0]);}
 press(0x517);press(0x51b);assert.equal(f.world.global659764,pictures[2]);
});

test('WM_DRAWITEM StretchBlts the picture of its choice over the whole item; Cancel and the Close box show the photo dialog again',()=>{
 const f=fixture(),h={hwnd:'card'},items={},item=id=>items[id]??={id},pictures=[{p:230},{p:229},{p:227},{p:228}],calls=[],memory={dc:'memory'},target={dc:'button'};
 Object.assign(f.world,{global658acc:pictures,global6590c0:2,getDlgItem:(w,id)=>item(id),createCompatibleDC:dc=>{calls.push(['dc',dc]);return memory;},selectObject:(dc,b)=>{calls.push(['select',dc,b]);return null;},deleteDC:dc=>calls.push(['delete',dc]),
  getObjectA:(b,size,out)=>{const d=new DataView(f.heap.bytes(out,0,24).buffer,f.heap.bytes(out,0,24).byteOffset,24);d.setInt32(4,432,true);d.setInt32(8,306,true);return 24;},stretchBlt:(...a)=>calls.push(['stretch',...a])});
 const draw=id=>{const raw=f.heap.registerStackStorage(new Uint8Array(48)),d=new DataView(raw.buffer,raw.byteOffset,48);[4,id,0,1,0].forEach((n,i)=>d.setUint32(i*4,n,true));f.heap.writePointer(raw,20,item(id));f.heap.writePointer(raw,24,target);[3,4,143,121].forEach((n,i)=>d.setInt32(28+i*4,n,true));try{return run(f.api.procedureTask(h,0x2b,id,raw)).value;}finally{f.heap.releaseStackStorage(raw);}};
 assert.equal(draw(0x51b),1);
 assert.deepEqual(calls,[['dc',target],['select',memory,pictures[3]],['stretch',target,3,4,140,117,memory,0,0,432,306,0xcc0020],['delete',memory]]);
 calls.length=0;draw(0x519);assert.equal(calls[1][2],pictures[1]);calls.length=0;draw(0x51a);assert.equal(calls[1][2],pictures[2]);
 f.world.deleteObject=()=>1;run(f.api.procedureTask(h,0x111,2,0));assert.deepEqual(f.calls,[['show',f.dlg.field24,1],['destroy',h]]);
 f.calls.length=0;run(f.api.procedureTask(h,0x111,3,0));assert.deepEqual(f.calls,[['show',f.dlg.field24,1],['destroy',h]]);
 f.calls.length=0;run(f.api.procedureTask(h,0x10,0,0));assert.deepEqual(f.calls,[['show',f.dlg.field24,1],['destroy',h]]);
});

test('Save writes the postcard through 417b30 and 417920 (the next free PetzPix name), then shows the photo dialog again',()=>{
 const f=fixture(),h={hwnd:'card'};f.world.global659760={postcard:1};
 run(f.api.command(h,4));assert.deepEqual([...f.saves],[['C:\\Petz\\PetzPix\\petz3.bmp',f.world.global659760]]);assert.deepEqual(f.calls,[['show',f.dlg.field24,1],['destroy',h]]);
 // Port change (owner, 2026-11-22): written quietly, as a photo is, so it is kept in the Picture Gallery and not handed to the computer.
 assert.equal(f.saves.quiet,true);
 // A cancelled destination keeps the dialog open.
 const g=fixture(),cancelled=createNativePostcardDialog(g.world,{save:function*(){assert.fail('no save');},chooseDestination:function*(){return 0;}});run(cancelled.command(h,4));assert.deepEqual(g.calls,[]);
});

test('Browse For Picture: GetOpenFileNameA "Select Photo" (Flags 0xe), OpenDIB; a picture up to 432 by 306 is the background, a larger one is message 0x20a3 and is freed',()=>{
 const f=fixture(),h={hwnd:'card'},fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Uploads'],currentDirectory:'C:\\Petz'});Object.assign(f.world,fs.hostServices);
 const bmp=(w,hh)=>{const stride=(w*3+3)&~3,b=new Uint8Array(54+stride*hh),d=new DataView(b.buffer);b.set([0x42,0x4d]);d.setUint32(2,b.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,w,true);d.setInt32(22,hh,true);d.setUint16(26,1,true);d.setUint16(28,24,true);b.fill(77,54);return b;};
 fs.mountFile({path:'C:\\Uploads\\small.bmp',bytes:bmp(432,306),stat:null});fs.mountFile({path:'C:\\Uploads\\big.bmp',bytes:bmp(433,10),stat:null});
 Object.assign(f.world,{loadStringA:(m,id,out,size)=>{assert.equal(id,0x20a3);put(out,'Postcards are limited to 432 by 306 pixels or less');return 49;}});
 let r=run(f.api.command(h,0x518),['C:\\Uploads\\small.bmp']);
 assert.deepEqual(r.intents,[{kind:'open-file',owner:'postcard',title:'Select Photo',filter:'Windows Bitmap\0*.bmp;\0\0',initialDirectory:'C:\\Petz\\PetzPix\\.',initialFile:'',defaultExtension:'bmp',flags:0xe,maxFile:0x100,hwndOwner:h}]);
 const small=f.world.global659768;assert.ok(small);assert.deepEqual([f.world.global63b474,f.world.global65976c],[1,1]);assert.equal(f.world.globalSize(small),40+432*3*306);
 r=run(f.api.command(h,0x518),['C:\\Uploads\\big.bmp',1]);
 assert.equal(r.intents[1].kind,'message-box');assert.equal(ansi(r.intents[1].message),'Postcards are limited to 432 by 306 pixels or less');assert.equal(r.intents[1].flags,0x30);assert.equal(ansi(r.intents[1].title),'Error');
 assert.equal(f.world.global659768,0);assert.ok(f.world.globalSize(small)>0,'the earlier picture is not freed (as in the original)');
 r=run(f.api.command(h,0x518),[null]);assert.equal(r.intents.length,1);assert.equal(f.world.global659768,0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('OpenDIB 43c990: a file header with bfOffBits, a headerless BITMAPCOREHEADER with RGBTRIPLE colours, and the failures',()=>{
 const f=fixture(),fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});Object.assign(f.world,fs.hostServices);const z=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 // 8-bit, 2 colours used, pixels at offset 70 (6 bytes of padding after the colours).
 const a=new Uint8Array(70+8),d=new DataView(a.buffer);a.set([0x42,0x4d]);d.setUint32(10,70,true);d.setUint32(14,40,true);d.setInt32(18,3,true);d.setInt32(22,2,true);d.setUint16(26,1,true);d.setUint16(28,8,true);d.setUint32(46,2,true);a.set([1,2,3,0,4,5,6,0],54);a.fill(0xee,62,70);a.set([0,1,0,9,1,0,1,9],70);
 fs.mountFile({path:'C:\\Petz\\a.bmp',bytes:a,stat:null});
 const ha=createNativeOpenDib(f.world).open(z('C:\\Petz\\a.bmp')),ra=read(f,ha),ia=new DataView(ra.buffer,ra.byteOffset,40);
 assert.deepEqual([ra.length,ia.getUint32(0,true),ia.getUint32(20,true),ia.getUint32(32,true)],[40+8+8,40,8,2]);
 assert.deepEqual([...ra.subarray(40)],[1,2,3,0,4,5,6,0,0,1,0,9,1,0,1,9]);
 // No "BM": the read restarts at the start; a 12-byte core header, 1 bit, two RGBTRIPLEs.
 const b=new Uint8Array(12+6+24),e=new DataView(b.buffer);e.setUint32(0,12,true);e.setUint16(4,5,true);e.setUint16(6,6,true);e.setUint16(8,1,true);e.setUint16(10,1,true);b.set([10,20,30,40,50,60],12);for(let i=0;i<24;i++)b[18+i]=i*9; //at least the 40 bytes OpenDIB reads before stepping back
 fs.mountFile({path:'C:\\Petz\\core.bmp',bytes:b,stat:null});
 const hb=createNativeOpenDib(f.world).open(z('C:\\Petz\\core.bmp')),rb=read(f,hb),ib=new DataView(rb.buffer,rb.byteOffset,40);
 assert.deepEqual([ib.getUint32(0,true),ib.getInt32(4,true),ib.getInt32(8,true),ib.getUint16(12,true),ib.getUint16(14,true),ib.getUint32(20,true),ib.getUint32(32,true),ib.getUint32(36,true)],[40,5,6,1,1,24,2,2]);
 assert.deepEqual([...rb.subarray(40)],[10,20,30,0,40,50,60,0,...Array.from({length:24},(_,i)=>i*9)]);
 assert.equal(nativeDibNumColors(rb),2);
 // Missing file, a short header, an unknown header size: NULL.
 assert.equal(createNativeOpenDib(f.world).open(z('C:\\Petz\\none.bmp')),null);
 fs.mountFile({path:'C:\\Petz\\short.bmp',bytes:a.subarray(0,30),stat:null});assert.equal(createNativeOpenDib(f.world).open(z('C:\\Petz\\short.bmp')),null);
 const c=a.slice();new DataView(c.buffer).setUint32(14,108,true);fs.mountFile({path:'C:\\Petz\\v5.bmp',bytes:c,stat:null});assert.equal(createNativeOpenDib(f.world).open(z('C:\\Petz\\v5.bmp')),null);
});

test('WM_INITDIALOG loads the four pictures, sizes the preview box, starts from a 0xf8 picture of the box cut from the renderer buffer, and WM_PAINT builds and draws the postcard',()=>{
 const f=fixture(),h={hwnd:'card'},box={id:0x51c},calls=[],platform=createBrowserSurfacePlatform(f.heap);Object.assign(f.world,platform.hostServices);
 f.world.global6626b0=platform.createDisplayContext();f.world.global6626b4=platform.createMemoryContext();f.world.global6626b8=platform.createMemoryContext();
 f.world.global662cb0=f.heap.registerStaticStorage(new Uint8Array(40+1024));{const info=new DataView(f.world.global662cb0.buffer,f.world.global662cb0.byteOffset,1064);info.setUint32(0,40,true);info.setUint16(12,1,true);}
 f.heap.bytes(f.world.global662cb0,40+0xf8*4,4).set([0x11,0x22,0x33,0]);
 Object.assign(f.world,{getNativeSurfaceBlitStackBytes:n=>new Uint8Array(n),getNativeSurfaceDibExportStackBytes:n=>new Uint8Array(n),getNativeSurfaceFillStackBytes:n=>new Uint8Array(n)});
 f.shell.field298=24;f.world.getShell=()=>f.shell;f.world.global668e20=0;
 const surfaces=createNativeWorldRendererSurfaces(f.world),buffer=surfaces.constructSurface(f.world.allocateNativePetConstruction(0xac));surfaces.initializeSurface(buffer,{field0:0,field4:0,field8:640,fieldc:480},24,0,1,0);
 const renderer=f.record(0x20,[0xc]);renderer.fieldc=buffer;f.world.global668e30=renderer;f.world.global6626a8={palette:1};
 Object.assign(f.world,{getDlgItem:(w,id)=>id===0x51c?box:{id},loadBitmapA:(m,id)=>{calls.push(['load',m,id]);return{picture:id};},setWindowPos:(...a)=>calls.push(['pos',...a]),
  getWindowRect:(w,r)=>{r.field0=20;r.field4=40;r.field8=452;r.fieldc=346;return 1;},loadNativePhotoBitmap43d350:(m,id,p)=>{calls.push(['corner',id,p]);return{bitmap:id};}});
 assert.equal(run(f.api.procedureTask(h,0x110,0,0)).value,1);
 assert.deepEqual(calls,[...NATIVE_POSTCARD_PICTURES.map(id=>['load',f.shell.field518,id]),['pos',box,0,15,150,432,306,0x20],['corner',0xe9,f.world.global6626a8]]);
 assert.deepEqual(NATIVE_POSTCARD_PICTURES,[230,229,227,228]);
 assert.deepEqual([f.world.global6590c0,f.world.global659770,f.world.global659774,f.dlg.flag28,f.world.global63b474],[1,0,0,1,1]);
 const start=read(f,f.world.global659760),si=new DataView(start.buffer,start.byteOffset,40);
 assert.deepEqual([si.getInt32(4,true),si.getInt32(8,true),start.length],[432,306,1296*306+0x428+0xfa0]); //440a60's block (the header is inside its 0x13c8 extra bytes)
 assert.deepEqual([...start.subarray(40,46)],[0x11,0x22,0x33,0x11,0x22,0x33],'palette colour 0xf8');
 // WM_PAINT: 63b474 rebuilds (no photo offset, no background: black), then the postcard into 0x51c and bitmap 233 into 0x51f.
 f.world.global65975c=dib(f,2,2,()=>[5,6,7]);const dc={dc:'paint'},drawn=[];
 Object.assign(f.world,{beginPaint:(w,ps)=>{f.heap.writePointer(ps,0,dc);drawn.push('begin');},endPaint:()=>drawn.push('end'),drawNativeIntroBitmap41a390:(...a)=>drawn.push(['card',...a]),nativeAdoptionDialogGdi:{drawBitmap:(...a)=>drawn.push(['corner',...a])}});
 run(f.api.procedureTask(h,0xf,0,0));
 assert.deepEqual(drawn,['begin',['card',f.world.global659760,h,dc,0x51c,0,0],['corner',f.world.global659420,h,dc,0x51f,0,1],'end']);
 const card=read(f,f.world.global659760);assert.equal(card.length,40+1296*306);assert.equal(f.world.global63b474,0);
 assert.deepEqual([...card.subarray(40+152*1296+215*3,40+152*1296+218*3+3)],[5,6,7,5,6,7,0,0,0,0,0,0]);
 // WM_DESTROY deletes the pictures and frees the postcard.
 const deleted=[];f.world.deleteObject=b=>{deleted.push(b);return 1;};run(f.api.procedureTask(h,2,0,0));
 assert.deepEqual(deleted,NATIVE_POSTCARD_PICTURES.map(id=>({picture:id})));assert.equal(f.world.global659760,0);
 // Bug fix: the chosen picture (here the right choice at strip index 2, picture 3) is released with the others, and
 // the next dialog takes the newly loaded picture of the same slot, not the deleted handle.
 run(f.api.procedureTask(h,0x110,0,0));run(f.api.procedureTask(h,0x111,0x4f4,0));run(f.api.procedureTask(h,0x111,0x51b,0));const chosen=f.world.global659764;assert.deepEqual(chosen,{picture:228});
 run(f.api.procedureTask(h,2,0,0));assert.equal(f.world.global659764,0,'the deleted picture is not kept');
 const converted=[];f.world.dibFromBitmap=(bitmap,c,depth,p)=>{converted.push(bitmap);return dib(f,432,306,()=>[7,8,9]);};
 assert.equal(run(f.api.procedureTask(h,0x110,0,0)).value,1);
 assert.equal(f.world.global659764,f.world.global658acc[3]);assert.notEqual(f.world.global659764,chosen);
 run(f.api.procedureTask(h,0xf,0,0));assert.deepEqual(converted,[f.world.global658acc[3]]);
 assert.deepEqual([...read(f,f.world.global659760).subarray(40,46)],[7,8,9,7,8,9],'the chosen picture is under the photo');
 // A browsed file (65976c) stays the background across dialogs, as in the original.
 f.world.global65976c=1;f.world.global659768=dib(f,432,306,()=>[1,1,2]);run(f.api.procedureTask(h,2,0,0));run(f.api.procedureTask(h,0x110,0,0));run(f.api.procedureTask(h,0xf,0,0));
 assert.deepEqual([...read(f,f.world.global659760).subarray(40,43)],[1,1,2]);
 deleted.length=0;run(f.api.procedureTask(h,2,0,0));assert.equal(deleted.length,4);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('the photo dialog resolves the Postcards dialog 225 procedure (417010)',()=>{
 const f=fixture(),resolved=createNativePhotoDialog(f.world).resolve(NATIVE_POSTCARD_DIALOG);
 assert.equal(typeof resolved.procedure,'function');assert.equal(typeof resolved.procedureAsync,'function');assert.equal(NATIVE_POSTCARD_DIALOG.address,0x417010);
});
