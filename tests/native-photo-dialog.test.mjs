import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {nativePlainHeapRecord} from '../web/native-actor-storage.js';
import {createNativeShellOptionsStorage} from '../web/native-shell-construction.js';
import {createNativeShellTimer} from '../web/native-shell-timer.js';
import {createNativeApplicationCommands} from '../web/native-application-commands.js';
import {initializeNativeErrorMessageGlobals} from '../web/native-error-message.js';
import {claimNativeTaskContinuation,isNativeTaskContinuation} from '../web/native-runtime-continuation.js';
import {createBrowserSurfacePlatform} from '../web/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../web/native-world-renderer-surfaces.js';
import {invokeNativeFramePublicationVirtual} from '../web/native-surface-virtuals.js';
import {createNativePhotoDialog} from '../web/native-photo-dialog.js';
import {createBrowserRuntimeFilesystem} from '../web/browser-runtime-filesystem.js';
// Petz Photo (web/native-photo-dialog.js) with the real timer, command list,
// heap, surfaces, browser GDI and runtime filesystem.
const STRINGS={0x158c:'Petz 5 Photo',0x1589:'Sorry:  ',0x15ff:'There are no Petz out to photograph. Please bring one out before you start taking pictures.',0x1626:'There are Petz out to photograph but they are all behind the door or hidden inside something. At least one Petz must be not hidden before you start taking pictures.',0x1b5e:'Do you want to save this photo?\n  It will take %dK of disk space.'};
const ansi=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const put=(b,s)=>{for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);b[s.length]=0;};
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
 const record=(size,pointers=[])=>{const raw=heap.hostServices.allocateNativePetConstruction(size);heap.bytes(raw).fill(0);return nativePlainHeapRecord(heap,raw,0,size,pointers);};
 const shell=record(0x764,[0x2c8,0x518,0x540,0x544]);shell.field30=1;shell.field518={module:'Petz 5.exe'};shell.field540={hwnd:'main'};shell.field544=shell.field540;
 put(heap.bytes(shell,0x38,260),'C:\\Petz');
 const raw=heap.hostServices.allocateNativePetConstruction(0x18c);heap.bytes(raw).fill(0);const dlg=createNativeShellOptionsStorage(raw);dlg.field2c=256;
 const app=record(0x40,[0x20]);
 const world={...heap.hostServices,getNativeRuntimeMemory:()=>heap,getShlGlobals:()=>shell,getShell:()=>shell,getPetLifecycleGlobals:()=>dlg,getNativeApplicationGlobals:()=>dlg,
  getNativeShellGlobalStorage:()=>({global668a84:null}),getNativeErrorMessageStackBytes:n=>new Uint8Array(n),
  loadStringA:(module,id,out,size)=>{assert.equal(module,shell.field518);const s=STRINGS[id]??'';put(out.subarray(0,size),s.slice(0,size-1));return s.length;},
  global66a820:{field114:0,field10c:3,field110:null,flag109:0},global6587d0:0,
  updateNativeApplication402f30:()=>events.push('update'),queueNativeApplicationTask:c=>events.push(c)};
 initializeNativeErrorMessageGlobals(world,heap);
 return{heap,events,shell,dlg,app,world,record};
}
test('the Case camera (Shell request 5) reaches DoPhotoDialog on the next WM_TIMER and no pets is message 0x20, not a missing host',()=>{
 const f=fixture();
 // Sprite_Case button 2 queued request 5 (4e17a0 -> 406280); 402fb0 sets DlgGlobals +29.
 const row=f.world.allocateNativePetConstruction(20);f.heap.bytes(row).fill(0);f.heap.bytes(row,0,4).set([5,0,0,0]);f.app.field20=row;f.app.field24=1;
 createNativeApplicationCommands(f.world).processNativeApplicationCommands402fb0(f.app);
 assert.equal(f.dlg.flag29,1);
 // Before the port, this dispatch failed "Native shell timer requires applyNativeTimerOption418900."
 f.dlg.field38=0;createNativeShellTimer(f.world).dispatch(f.app);
 const continuation=f.events.find(isNativeTaskContinuation);assert.ok(continuation,'the photo task suspends on its MessageBox');
 const it=claimNativeTaskContinuation(continuation);let step=it.next();
 assert.equal(step.value.kind,'message-box');assert.equal(ansi(step.value.title),'Petz 5 Photo');
 assert.equal(ansi(step.value.message),'Sorry:  '+STRINGS[0x15ff]);assert.equal(step.value.flags,0x2040);
 step=it.next(1);assert.equal(step.done,true);
 assert.deepEqual(f.events.filter(e=>typeof e==='string'),['update']);
 assert.equal(f.dlg.flag29,0);assert.equal(f.dlg.field34,2); //418900 and its MessageBox each raise +34; the timer counts it down
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
// A renderer buffer and two fake sprites whose +74 paints a solid rectangle at
// +140 through the buffer origin: the photo is the rectangle's region after the
// palette 0xf5 fill and the sprites in list order (48eb40, 440a60).
function graphics(f){
 const platform=createBrowserSurfacePlatform(f.heap);Object.assign(f.world,platform.hostServices);
 f.world.global6626b0=platform.createDisplayContext();f.world.global6626b4=platform.createMemoryContext();f.world.global6626b8=platform.createMemoryContext();
 f.world.global662cb0=f.heap.registerStaticStorage(new Uint8Array(40+1024));const info=new DataView(f.world.global662cb0.buffer,f.world.global662cb0.byteOffset,1064);info.setUint32(0,40,true);info.setUint16(12,1,true);
 f.heap.bytes(f.world.global662cb0,40+0xf5*4,4).set([0xf0,0xfb,0xff,0]); //palette 245 (BGR)
 Object.assign(f.world,{getNativeSurfaceBlitStackBytes:n=>new Uint8Array(n),getNativeSurfaceDibExportStackBytes:n=>new Uint8Array(n),getNativeSurfaceFillStackBytes:n=>new Uint8Array(n),getRawMemoryErrorState:()=>({code:0}),reportRawMemoryDiagnostic:()=>{}});
 f.shell.field298=24;f.world.global668e20=128;
 const surfaces=createNativeWorldRendererSurfaces(f.world),buffer=surfaces.constructSurface(f.world.allocateNativePetConstruction(0xac));
 surfaces.initializeSurface(buffer,{field0:0,field4:0,field8:64+256,fieldc:48+256},24,0,1,0);buffer.fieldc=128;buffer.field10=128;
 const renderer=f.record(0x20,[0xc]);renderer.fieldc=buffer;
 const SPRITE=Object.freeze({address:0x7e57});
 const sprite=(l,t,r,b,rgb)=>{const s=f.record(0x200,[0]);s.field0=SPRITE;s.field140=l;s.field144=t;s.field148=r;s.field14c=b;s.rgb=rgb;return s;};
 const base=Object.create(f.world);base.invokeNativeFramePublicationVirtual=undefined;
 f.world.invokeNativeFramePublicationVirtual=(receiver,table,slot,...args)=>{
  if(table!==SPRITE)return invokeNativeFramePublicationVirtual(base,receiver,table,slot,...args);
  assert.equal(slot,0x74);const [clip,bounds,port,flags]=args;assert.equal(flags,0);assert.equal(clip.field0,receiver.field140);assert.equal(bounds.field8,receiver.field148);
  const pixels=f.heap.bytes(port.field94),h=port.field18,stride=port.field1c;
  for(let y=receiver.field144;y<receiver.field14c;y++)for(let x=receiver.field140;x<receiver.field148;x++){const px=x+port.fieldc,py=y+port.field10;if(px<0||py<0||px>=port.field14||py>=h)continue;pixels.set(receiver.rgb,(h-1-py)*stride+px*3);}
 };
 return{platform,buffer,renderer,sprite};
}
const vector=(f,actors)=>{const v=f.record(12,[0]);v.field0=f.world.allocateNativePetConstruction(Math.max(4,actors.length*4));actors.forEach((a,i)=>f.heap.writePointer(v.field0,i*4,a));v.field4=actors.length;v.field8=actors.length;return v;};
function dib(f,handle){const size=f.world.globalSize(handle),b=f.world.globalLock(handle).slice(0,size);f.world.globalUnlock(handle);return b;}
function expected(width,height,paint){const stride=Math.imul(width+1,3)&-4,out=new Uint8Array(height*stride+0x13c8),d=new DataView(out.buffer);d.setUint32(0,40,true);d.setInt32(4,width,true);d.setInt32(8,height,true);d.setUint16(12,1,true);d.setUint16(14,24,true);d.setUint32(20,height*stride,true);for(let y=0;y<height;y++)for(let x=0;x<width;x++)out.set(paint(x,y),40+(height-1-y)*stride+x*3);return out;}
test('without background the photo is the sprites alone on palette colour 0xf5, in list order, cut from the renderer buffer',()=>{
 const f=fixture(),g=graphics(f),under=g.sprite(10,12,30,30,[1,2,3]),over=g.sprite(20,20,40,26,[4,5,6]),list=vector(f,[under,over]),area=f.record(16);
 area.field0=8;area.field4=10;area.field8=44;area.fieldc=29;
 const handle=createNativePhotoDialog(f.world).capture(g.renderer,list,area,0);
 const want=expected(36,19,(x,y)=>{const X=x+8,Y=y+10;if(X>=20&&X<40&&Y>=20&&Y<26)return[4,5,6];if(X>=10&&X<30&&Y>=12&&Y<30)return[1,2,3];return[0xf0,0xfb,0xff];});
 assert.deepEqual(dib(f,handle),want);
 assert.deepEqual([g.buffer.fieldc,g.buffer.field10],[128,128]); //origin restored to 668e20
});
test('with background the photo is the screen rectangle (440750) clamped to the client, read from the display',()=>{
 const f=fixture(),g=graphics(f),width=64,height=48,rgba=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)rgba.set([x*3,y*5,(x+y)&255,255],(y*width+x)*4);
 const canvas={width,height},context={canvas,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),putImageData:()=>{},getImageData:(x,y,w,h)=>{assert.deepEqual([x,y,w,h],[0,0,width,height]);return{data:rgba.slice(),width,height};}};
 const hwnd={hwnd:'main'};f.shell.field540=hwnd;g.platform.bindWindow(hwnd,context);g.platform.setDesktopWindow(hwnd);
 const screens=createNativeWorldRendererSurfaces(f.world),screen=screens.constructSurface(f.world.allocateNativePetConstruction(0xac));screen.flag4=1;screen.field8=24;screen.field14=width;screen.field18=height;f.world.global663500=screen;
 f.shell.field288=0;f.shell.field28c=0;f.shell.field290=width;f.shell.field294=height;
 Object.assign(f.world,{clientToScreen:(h,p)=>{assert.equal(h,hwnd);return true;},getClientRect:(h,r)=>{r.field0=0;r.field4=0;r.field8=width;r.fieldc=height;return true;}});
 const area=f.record(16);area.field0=50;area.field4=-4;area.field8=72;area.fieldc=10; //clamped to 50,0..64,10
 const handle=createNativePhotoDialog(f.world).capture(g.renderer,vector(f,[]),area,1);
 assert.deepEqual(dib(f,handle),expected(14,10,(x,y)=>{const p=((y)*width+x+50)*4;return[rgba[p+2],rgba[p+1],rgba[p]];}));
 assert.deepEqual([screen.field14,screen.field18],[width,height]);
});
test('Auto Save names the first free PetzPix\\petz<n>.bmp and WriteDIB writes the 14-byte header and the whole GlobalSize block',()=>{
 const f=fixture(),done=[];
 const fs=createBrowserRuntimeFilesystem({files:[{path:'C:\\Petz\\PetzPix\\petz0.bmp',bytes:new Uint8Array(3)},{path:'C:\\Petz\\PetzPix\\petz1.bmp',bytes:new Uint8Array(3)}],directories:['C:\\Petz'],currentDirectory:'C:\\Petz',onOutputClose:file=>done.push(file)});
 Object.assign(f.world,fs.hostServices);
 const api=createNativePhotoDialog(f.world),name=new Uint8Array(0x100);assert.equal(api.freeName(name),2);assert.equal(ansi(name),'C:\\Petz\\PetzPix\\petz2.bmp');
 const handle=f.world.globalAlloc(0x42,40+12+0x13c8),b=f.world.globalLock(handle),d=new DataView(b.buffer,b.byteOffset,40);d.setUint32(0,40,true);d.setInt32(4,3,true);d.setInt32(8,1,true);d.setUint16(12,1,true);d.setUint16(14,24,true);b.set([1,2,3,4,5,6,7,8,9],40);f.world.globalUnlock(handle);
 const task=api.save(name,handle);assert.equal(task.next().done,true);
 assert.equal(done.length,1);assert.equal(done[0].path,'C:\\Petz\\PetzPix\\petz2.bmp');
 const file=done[0].bytes,h=new DataView(file.buffer,file.byteOffset,14);
 assert.deepEqual([h.getUint16(0,true),h.getUint32(2,true),h.getUint32(6,true),h.getUint32(10,true),file.length],[0x4d42,40+12+0x13c8+14,0,54,40+12+0x13c8+14]);
 assert.deepEqual([...file.subarray(14,14+49)],[...f.world.globalLock(handle).subarray(0,49)]);
 assert.deepEqual([...fs.fileBytes('C:\\Petz\\PetzPix\\petz2.bmp')],[...file]);
});
test('a failed WriteDIB is error 0x1f with the GetLastError text',()=>{
 const f=fixture();const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'});Object.assign(f.world,fs.hostServices);
 STRINGS[0x15fe]='A Windows error (%s) occurred while saving your picture.  Please verify you have enough hard disk space available.';
 const handle=f.world.globalAlloc(0x42,64),task=createNativePhotoDialog(f.world).save(Uint8Array.from('C:\\Missing\\petz0.bmp\0',c=>c.charCodeAt(0)),handle),step=task.next();
 assert.equal(ansi(step.value.message),'Sorry:  A Windows error (3 = The system cannot find the path specified.\r\n) occurred while saving your picture.  Please verify you have enough hard disk space available.');
 assert.equal(task.next(1).done,true);
});
test('dialog 135: WM_INITDIALOG restores the saved position, the two options, the size line and the Take buttons; WM_DESTROY stores the position and frees the photo',()=>{
 const f=fixture(),calls=[],h={hwnd:'photo'},items=new Map(),item=id=>{if(!items.has(id))items.set(id,{id});return items.get(id);};
 f.shell.field2a4=1024;f.shell.field2a8=768;f.heap.bytes(f.shell,0x3e4,2).set([0,1]);
 const at=new DataView(f.heap.bytes(f.dlg,0x3c,16).buffer,f.heap.bytes(f.dlg,0x3c,16).byteOffset,16);[100,50,600,420].forEach((n,i)=>at.setInt32(i*4,n,true));
 const photo=f.world.globalAlloc(0x42,240123);f.world.global65975c=photo;f.world.global6626a8={palette:1};
 Object.assign(f.world,{getWindowRect:(w,r)=>{if(w===h){r.field0=7;r.field4=8;r.field8=507;r.fieldc=338;}else{r.field0=1;r.field4=2;r.field8=3;r.fieldc=4;}return 1;},getDlgItem:(w,id)=>item(id),moveWindow:(...a)=>calls.push(['move',...a]),checkDlgButton:(w,id,v)=>calls.push(['check',id,v]),setDlgItemTextA:(w,id,b)=>calls.push(['text',id,ansi(b)]),enableWindow:(c,v)=>calls.push(['enable',c.id,v]),
  loadNativePhotoBitmap43d350:(m,id,p)=>{calls.push(['bitmap',id,p]);return {bitmap:234};},deleteObject:b=>calls.push(['delete',b]),destroyWindow:w=>calls.push(['destroy',w]),writeNativeShellOption477ab0:(file,name,bytes,size,type)=>calls.push(['option',name,[...bytes],size,type])});
 const dialog=createNativePhotoDialog(f.world);
 assert.equal(dialog.procedure(h,0x110,0,2),1);
 assert.deepEqual(calls,[['move',h,100,50,500,330,0],['check',0x41b,0],['check',0x41f,1],['text',0x455,'Do you want to save this photo?\n  It will take 240K of disk space.'],['enable',0x41c,1],['enable',0x41d,1],['enable',0x41e,1],['bitmap',0xea,f.world.global6626a8]]); //the Postcards button (0x4f3) stays enabled: dialog 225 is native-postcard-dialog.js
 assert.equal(f.dlg.flag28,1);assert.deepEqual(f.world.global658fcc,{bitmap:234});
 calls.length=0;f.dlg.field24=h;assert.equal(dialog.procedure(h,0x111,2,0),0);assert.deepEqual(calls,[['destroy',h]]);
 calls.length=0;assert.equal(dialog.procedure(h,2,0,0),0);
 assert.deepEqual(calls,[['option','Photo Dialog Position',[7,0,0,0,8,0,0,0,251,1,0,0,82,1,0,0],16,3],['delete',{bitmap:234}]]);
 assert.deepEqual([f.dlg.flag28,f.dlg.field24,f.world.global65975c],[0,null,0]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('dialog 135 WM_PAINT draws the photo into 0x456 (stretch mode 2 only when larger than the box) and the camera bitmap into 0x51e',()=>{
 for(const [width,mode] of [[200,0],[400,2]]){
  const f=fixture(),calls=[],h={hwnd:'photo'},photo=f.world.globalAlloc(0x42,40+0x13c8),b=f.world.globalLock(photo),d=new DataView(b.buffer,b.byteOffset,40);d.setUint32(0,40,true);d.setInt32(4,width,true);d.setInt32(8,100,true);d.setUint16(12,1,true);d.setUint16(14,24,true);f.world.globalUnlock(photo);
  const dc={dc:'paint'};f.world.global65975c=photo;f.world.global658fcc={bitmap:234};
  Object.assign(f.world,{getDlgItem:(w,id)=>({id}),getWindowRect:(c,r)=>{r.field0=10;r.field4=20;r.field8=310;r.fieldc=220;return 1;},beginPaint:(w,ps)=>{f.heap.writePointer(ps,0,dc);calls.push('begin');},endPaint:()=>calls.push('end'),
   drawNativeIntroBitmap41a390:(...a)=>calls.push(['photo',...a]),nativeAdoptionDialogGdi:{drawBitmap:(...a)=>calls.push(['camera',...a])}});
  assert.equal(createNativePhotoDialog(f.world).procedure(h,0xf,0,0),0);
  assert.deepEqual(calls,['begin',['photo',photo,h,dc,0x456,0,mode],['camera',{bitmap:234},h,dc,0x51e,0,1],'end']);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('the desktop DC reads the workspace with the game window client laid over it, and a shrinking copy samples the nearest pixel',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),game={hwnd:'game'},desk={hwnd:'desk'};
 const canvas=(w,h,rgb)=>{const data=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++)data.set([...rgb(i%w,Math.floor(i/w)),255],i*4);const c={width:w,height:h},written=[];return{canvas:c,written,createImageData:(a,b)=>({data:new Uint8ClampedArray(a*b*4),width:a,height:b}),putImageData:(img,x,y)=>written.push({img,x,y}),getImageData:()=>({data:data.slice(),width:w,height:h})};};
 const workspace=canvas(8,6,()=>[1,1,1]),client=canvas(4,2,(x,y)=>[x*10,y*10,7]);
 const platform=createBrowserSurfacePlatform(heap,{screenWindow:h=>h===game?{x:3,y:2}:null});platform.bindWindow(desk,workspace);platform.bindWindow(game,client);platform.setDesktopWindow(desk);
 const h=platform.hostServices,alloc=n=>heap.hostServices.allocateNativePetConstruction(n),info=alloc(1064);info.fill(0);const d=new DataView(info.buffer,info.byteOffset,40);d.setUint32(0,40,true);d.setInt32(4,4,true);d.setInt32(8,-3,true);d.setUint16(12,1,true);d.setUint16(14,24,true);
 const cell=alloc(4),bmp=h.createDIBSection(null,info,0,cell,null,0),dc=platform.createMemoryContext();h.selectObject(dc,bmp);
 const desktop=h.getDC(null);h.stretchBlt(dc,0,0,4,3,desktop,2,1,4,3,0xcc0020);h.releaseDC(null,desktop);
 const px=platform.bitmapPixels(bmp),at=(x,y)=>[...px.subarray(y*12+x*3,y*12+x*3+3)];
 assert.deepEqual(at(0,0),[1,1,1]);assert.deepEqual(at(1,1),[7,0,0]);assert.deepEqual(at(3,2),[7,10,20]); //BGR; client (2,1) at screen (5,3)
 const window=h.getDC(game);h.stretchBlt(window,0,0,2,1,dc,0,1,4,2,0xcc0020);h.releaseDC(game,window);
 const shown=client.written.at(-1);assert.deepEqual([shown.x,shown.y,shown.img.width,shown.img.height],[0,0,2,1]);assert.deepEqual([...shown.img.data.subarray(0,8)],[1,1,1,255,10,0,7,255]);
 void cell;
});


test('photo dialog owns its 42x42 camera bitmap: repeated closes release it even without a photo DIB',()=>{
 const f=fixture(),platform=createBrowserSurfacePlatform(f.heap),dc=platform.createDisplayContext(),h={hwnd:'photo'},loaded=[];
 Object.assign(f.world,platform.hostServices,{
  getWindowRect:(_h,r)=>{r.field0=0;r.field4=0;r.field8=500;r.fieldc=330;return 1;},
  getDlgItem:(_h,id)=>({id}),checkDlgButton:()=>{},setDlgItemTextA:()=>{},enableWindow:()=>{},
  writeNativeShellOption477ab0:()=>{},
  loadNativePhotoBitmap43d350:(_module,id)=>{assert.equal(id,0xea);const b=platform.hostServices.createCompatibleBitmap(dc,42,42);loaded.push(b);return b;}
 });
 const dialog=createNativePhotoDialog(f.world);
 for(let i=0;i<4;i++){
  dialog.procedure(h,0x110,0,1);
  assert.deepEqual(platform.diagnostics(),{ownedBitmaps:1,ownedBytes:5376});
  assert.equal(platform.bitmapPixels(loaded[i]).length,5376);
  // Alternate a real photo DIB and no photo: icon ownership is independent.
  if(i%2)f.world.global65975c=f.world.globalAlloc(0x42,128);
  dialog.procedure(h,2,0,0);
  assert.deepEqual(platform.diagnostics(),{ownedBitmaps:0,ownedBytes:0});
  assert.equal(f.world.global658fcc,0);
  assert.throws(()=>platform.bitmapPixels(loaded[i]),/live owned bitmap/);
  dialog.procedure(h,2,0,0); // No duplicate DeleteObject after destruction.
  assert.deepEqual(platform.diagnostics(),{ownedBitmaps:0,ownedBytes:0});
 }
 assert.equal(new Set(loaded).size,4);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
import {encodePhoto,validateEncodedPhoto} from '../web/browser-photo-encoding.js';
function formatFixture(format){const f=fixture(),done=[],fs=createBrowserRuntimeFilesystem({files:[{path:`C:\\Petz\\PetzPix\\petz0.${format}`,bytes:Uint8Array.of(1)},{path:'C:\\Petz\\PetzPix\\petz1.bmp',bytes:Uint8Array.of(2)}],directories:['C:\\Petz'],currentDirectory:'C:\\Petz',onOutputClose:file=>done.push(file)});Object.assign(f.world,fs.hostServices,{getBrowserPhotoFormat:()=>format,encodeBrowserPhotoDib:encodePhoto});const handle=f.world.globalAlloc(0x42,52),b=f.world.globalLock(handle),v=new DataView(b.buffer,b.byteOffset,b.length);v.setUint32(0,40,true);v.setInt32(4,3,true);v.setInt32(8,1,true);v.setUint16(12,1,true);v.setUint16(14,24,true);b.set([1,2,3,4,5,6,7,8,9],40);f.world.globalUnlock(handle);return{...f,fs,done,handle,api:createNativePhotoDialog(f.world)};}
test('native PNG/GIF free names, manual intents and writer use actual24-bit DIB and selected extension',()=>{
 for(const format of ['png','gif']){const f=formatFixture(format),name=new Uint8Array(256);assert.equal(f.api.freeName(name),1);assert.equal(ansi(name),`C:\\Petz\\PetzPix\\petz1.${format}`);assert.equal(f.api.save(name,f.handle).next().done,true);validateEncodedPhoto(f.done[0].bytes,format);assert.deepEqual(f.done[0].bytes,encodePhoto(dib(f,f.handle),format));
  const manual=new Uint8Array(256),task=f.api.chooseDestination(manual,f.shell.field540),intent=task.next().value;assert.equal(intent.defaultExtension,format);assert.equal(intent.initialFile,`petz2.${format}`);assert.ok(intent.filter.includes('*.'+format));const selected=`C:\\Petz\\PetzPix\\custom.${format.toUpperCase()}`;assert.deepEqual(task.next(selected),{done:true,value:1});assert.equal(ansi(manual),selected);assert.equal(f.api.save(manual,f.handle).next().done,true);validateEncodedPhoto(f.done.at(-1).bytes,format);
  const cancel=f.api.chooseDestination(new Uint8Array(256),f.shell.field540);cancel.next();assert.deepEqual(cancel.next(null),{done:true,value:0});assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('actual requested filename overrides format preference; BMP keeps original complete block and encoded failures unlock/close',()=>{
 const f=formatFixture('png'),name=new Uint8Array(256);put(name,'C:\\Petz\\PetzPix\\explicit.bmp');assert.equal(f.api.writeDib(name,f.handle),1);assert.deepEqual(f.done[0].bytes.subarray(14),dib(f,f.handle));
 put(name,'C:\\Petz\\PetzPix\\explicit.gif');assert.equal(f.api.writeDib(name,f.handle),1);validateEncodedPhoto(f.done.at(-1).bytes,'gif');
 let locks=0,closes=0;const lock=f.world.globalLock,unlock=f.world.globalUnlock,close=f.world.fclose;f.world.globalLock=x=>{locks++;return lock(x);};f.world.globalUnlock=x=>{locks--;return unlock(x);};f.world.fclose=x=>{closes++;return close(x);};f.world.encodeBrowserPhotoDib=()=>{throw Error('encode failed');};assert.throws(()=>f.api.writeDib(name,f.handle),/encode failed/);assert.equal(locks,0);assert.equal(closes,0);
 f.world.encodeBrowserPhotoDib=encodePhoto;f.world.fwrite=()=>{throw Error('write failed');};assert.throws(()=>f.api.writeDib(name,f.handle),/write failed/);assert.equal(locks,0);assert.equal(closes,1);
});
import {readFileSync} from 'node:fs';
test('retained browser FREE_NAME helper returns actual native index, not the destination buffer',async()=>{
 const f=formatFixture('gif'),python=readFileSync(new URL('./check_browser_native_photo.py',import.meta.url),'utf8'),line=python.split(/\r?\n/).find(x=>x.startsWith('FREE_NAME = '));assert.ok(line);const source=JSON.parse(line.slice('FREE_NAME = '.length)).replace("'/native-photo-dialog.js'",JSON.stringify(new URL('../web/native-photo-dialog.js',import.meta.url).href));const probe=new Function('return ('+source+');')();const value=await probe({owners:{world:f.world}});assert.equal(typeof value,'number');assert.equal(value,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
