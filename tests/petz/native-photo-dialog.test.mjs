import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativePlainHeapRecord} from '../../web/petz/native-actor-storage.js';
import {createNativeShellOptionsStorage} from '../../web/petz/native-shell-construction.js';
import {createNativeShellTimer} from '../../web/petz/native-shell-timer.js';
import {createNativeApplicationCommands} from '../../web/petz/native-application-commands.js';
import {initializeNativeErrorMessageGlobals} from '../../web/petz/native-error-message.js';
import {claimNativeTaskContinuation,isNativeTaskContinuation} from '../../web/petz/native-runtime-continuation.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createNativeWorldRendererSurfaces} from '../../web/petz/native-world-renderer-surfaces.js';
import {invokeNativeFramePublicationVirtual} from '../../web/petz/native-surface-virtuals.js';
import {createNativePhotoDialog,NATIVE_PHOTO_DIALOG} from '../../web/petz/native-photo-dialog.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
// Petz Photo (web/petz/native-photo-dialog.js) with the real timer, command list,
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
test('the Case camera (Shell request 5) reaches DoPhotoDialog on the next WM_TIMER; with no pets out it opens dialog 135 without a photo (port change), whose Take and Postcards buttons are disabled and whose Background box is stored as it is marked',()=>{
 for(const requested of [false,true]){ //a stored Auto Save value (Shell +3e4), off or on, is neither read nor written
  const f=fixture(),calls=[],h={hwnd:'photo'},items=new Map(),item=id=>{if(!items.has(id))items.set(id,{id});return items.get(id);};
  f.shell.field2a4=1024;f.shell.field2a8=768;f.world.global6626a8={palette:1};f.heap.bytes(f.shell,0x3e4,1)[0]=Number(requested);
  Object.assign(f.world,{getWindowRect:(w,r)=>{r.field0=7;r.field4=8;r.field8=507;r.fieldc=338;return 1;},getDlgItem:(w,id)=>item(id),checkDlgButton:(w,id,v)=>calls.push(['check',id,v]),isDlgButtonChecked:(w,id)=>Number(id===0x41f),setDlgItemTextA:(w,id,b)=>calls.push(['text',id,ansi(b)]),enableWindow:(c,v)=>calls.push(['enable',c.id,v]),
   loadNativePhotoBitmap43d350:(m,id)=>{calls.push(['bitmap',id]);return {bitmap:234};},deleteObject:b=>calls.push(['delete',b]),destroyWindow:w=>calls.push(['destroy',w]),writeNativeShellOption477ab0:(file,name,bytes,size,type)=>calls.push(['option',name,[...bytes],size,type]),
   createDialogParamA:(module,id,parent,procedure,param)=>{calls.push(['dialog',module===f.shell.field518,id,parent===f.shell.field540,procedure===NATIVE_PHOTO_DIALOG,param]);return h;}});
  // Sprite_Case button 2 queued request 5 (4e17a0 -> 406280); 402fb0 sets DlgGlobals +29.
  const row=f.world.allocateNativePetConstruction(20);f.heap.bytes(row).fill(0);f.heap.bytes(row,0,4).set([5,0,0,0]);f.app.field20=row;f.app.field24=1;
  createNativeApplicationCommands(f.world).processNativeApplicationCommands402fb0(f.app);
  assert.equal(f.dlg.flag29,1);
  // Before the port, this dispatch failed "Native shell timer requires applyNativeTimerOption418900."
  f.dlg.field38=0;createNativeShellTimer(f.world).dispatch(f.app);
  assert.equal(f.events.some(isNativeTaskContinuation),false,'no message box: the original gave message 0x20 here');assert.deepEqual(calls,[['dialog',true,0x87,true,true,0]],'no shutter, no capture: the dialog alone, for no pets');
  assert.deepEqual(f.events.filter(e=>typeof e==='string'),['update']);
  assert.equal(f.dlg.field24,h);assert.equal(f.world.global65975c??0,0,'no photo');assert.equal(f.dlg.flag29,0);assert.equal(f.dlg.field34,1); //418900 raises +34; the timer counts it down
  const dialog=createNativePhotoDialog(f.world);calls.length=0;assert.equal(dialog.procedure(h,0x110,0,0),1);
  assert.deepEqual(calls,[['check',0x41f,0],['text',0x455,STRINGS[0x15ff]],['enable',0x41c,0],['enable',0x41d,0],['enable',0x41e,0],['enable',0x4f3,0],['bitmap',0xea]]);
  calls.length=0;assert.equal(dialog.procedure(h,0xf,0,0),0);assert.deepEqual(calls,[],'nothing to paint');
  // The Background box marked: stored at once (ticked here); the close box then only closes the dialog.
  assert.equal(dialog.procedure(h,0x111,0x41f,0),0);assert.deepEqual(calls,[['option','Photo Has Background',[1],1,3]]);calls.length=0;
  assert.equal(dialog.procedure(h,0x111,2,0),0);assert.deepEqual(calls,[['destroy',h]]);
  assert.deepEqual([...f.heap.bytes(f.shell,0x3e4,2)],[Number(requested),1]);calls.length=0;dialog.procedure(h,2,0,0);assert.equal(f.world.browserPhotoDialogEmpty,false);assert.deepEqual([f.dlg.flag28,f.dlg.field24],[0,null]);assert.equal(f.heap.stackDiagnostics().frames,0);
  // A Take button of an open dialog (enabled again by 0x85d when the pets change) with no pets is the original's message 0x20.
  calls.length=0;f.dlg.flag28=1;const it=dialog.photoTask(0);let step=it.next();
  assert.equal(step.value.kind,'message-box');assert.equal(ansi(step.value.title),'Petz 5 Photo');assert.equal(ansi(step.value.message),'Sorry:  '+STRINGS[0x15ff]);assert.equal(step.value.flags,0x2040);
  step=it.next(1);assert.equal(step.done,true);assert.deepEqual(calls,[]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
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
for(const native of [false,true])test('with background the photo is the screen rectangle (440750) clamped to the client, read from the display'+(native?' using one bounded native canvas read':''),t=>{
 const width=64,height=48,rgba=new Uint8ClampedArray(width*height*4),reads=[];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)rgba.set([x*3,y*5,(x+y)&255,255],(y*width+x)*4);
 class CanvasFixture{
  constructor(){this.canvas={width,height};}
  createImageData(w,h){return{data:new Uint8ClampedArray(w*h*4),width:w,height:h};}
  putImageData(){}
  getImageData(x,y,w,h){
   reads.push([x,y,w,h]);
   const image=this.createImageData(w,h);
   for(let row=0;row<h;row++){
    const start=((y+row)*width+x)*4;
    image.data.set(rgba.subarray(start,start+w*4),row*w*4);
   }
   return image;
  }
 }
 if(native){
  const original=Object.getOwnPropertyDescriptor(globalThis,'CanvasRenderingContext2D');
  Object.defineProperty(globalThis,'CanvasRenderingContext2D',{configurable:true,value:CanvasFixture});
  t.after(()=>{if(original)Object.defineProperty(globalThis,'CanvasRenderingContext2D',original);else delete globalThis.CanvasRenderingContext2D;});
 }
 const context=native?new CanvasFixture():{canvas:{width,height},createImageData:CanvasFixture.prototype.createImageData,
  putImageData:CanvasFixture.prototype.putImageData,getImageData(x,y,w,h){reads.push([x,y,w,h]);return{data:rgba.slice(),width,height};}};
 const f=fixture(),g=graphics(f);
 const hwnd={hwnd:'main'};f.shell.field540=hwnd;g.platform.bindWindow(hwnd,context);g.platform.setDesktopWindow(hwnd);
 const screens=createNativeWorldRendererSurfaces(f.world),screen=screens.constructSurface(f.world.allocateNativePetConstruction(0xac));screen.flag4=1;screen.field8=24;screen.field14=width;screen.field18=height;f.world.global663500=screen;
 f.shell.field288=0;f.shell.field28c=0;f.shell.field290=width;f.shell.field294=height;
 Object.assign(f.world,{clientToScreen:(h,p)=>{assert.equal(h,hwnd);return true;},getClientRect:(h,r)=>{r.field0=0;r.field4=0;r.field8=width;r.fieldc=height;return true;}});
 const area=f.record(16);area.field0=50;area.field4=-4;area.field8=72;area.fieldc=10; //clamped to 50,0..64,10
 const handle=createNativePhotoDialog(f.world).capture(g.renderer,vector(f,[]),area,1);
 assert.deepEqual(reads,[native?[50,0,14,10]:[0,0,width,height]]);
 assert.deepEqual(dib(f,handle),expected(14,10,(x,y)=>{const p=((y)*width+x+50)*4;return[rgba[p+2],rgba[p+1],rgba[p]];}));
 assert.deepEqual([screen.field14,screen.field18],[width,height]);
});
test('the first free PetzPix\\petz<n>.bmp is named and WriteDIB writes the 14-byte header and the whole GlobalSize block',()=>{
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
test('dialog 135: WM_INITDIALOG restores the saved position, the background option, the size line and the Take buttons; WM_DESTROY stores the position and frees the photo',()=>{
 const f=fixture(),calls=[],h={hwnd:'photo'},items=new Map(),item=id=>{if(!items.has(id))items.set(id,{id});return items.get(id);};
 f.shell.field2a4=1024;f.shell.field2a8=768;f.heap.bytes(f.shell,0x3e4,2).set([0,1]);
 const at=new DataView(f.heap.bytes(f.dlg,0x3c,16).buffer,f.heap.bytes(f.dlg,0x3c,16).byteOffset,16);[100,50,600,420].forEach((n,i)=>at.setInt32(i*4,n,true));
 const photo=f.world.globalAlloc(0x42,240123);f.world.global65975c=photo;f.world.global6626a8={palette:1};
 Object.assign(f.world,{getWindowRect:(w,r)=>{if(w===h){r.field0=7;r.field4=8;r.field8=507;r.fieldc=338;}else{r.field0=1;r.field4=2;r.field8=3;r.fieldc=4;}return 1;},getDlgItem:(w,id)=>item(id),moveWindow:(...a)=>calls.push(['move',...a]),checkDlgButton:(w,id,v)=>calls.push(['check',id,v]),setDlgItemTextA:(w,id,b)=>calls.push(['text',id,ansi(b)]),enableWindow:(c,v)=>calls.push(['enable',c.id,v]),
  loadNativePhotoBitmap43d350:(m,id,p)=>{calls.push(['bitmap',id,p]);return {bitmap:234};},deleteObject:b=>calls.push(['delete',b]),destroyWindow:w=>calls.push(['destroy',w]),writeNativeShellOption477ab0:(file,name,bytes,size,type)=>calls.push(['option',name,[...bytes],size,type])});
 const dialog=createNativePhotoDialog(f.world);
 assert.equal(dialog.procedure(h,0x110,0,2),1);
 assert.deepEqual(calls,[['move',h,100,50,500,330,0],['check',0x41f,1],['text',0x455,'Do you want to save this photo?\n  It will take 240K of disk space.'],['enable',0x41c,1],['enable',0x41d,1],['enable',0x41e,1],['bitmap',0xea,f.world.global6626a8]]); //the Postcards button (0x4f3) stays enabled: dialog 225 is native-postcard-dialog.js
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
test('Transparent (port addition): the sprites drawn a second time on colour 0 tell where nothing was drawn; a sprite\'s own pixel in the fill colour stays; the photo itself is unchanged',()=>{
 const f=fixture(),g=graphics(f),fill=[0xf0,0xfb,0xff],eye=g.sprite(32,14,36,18,fill) /*drawn in palette 245's own colour, as a white eye is*/,body=g.sprite(10,12,30,30,[1,2,3]),list=vector(f,[body,eye]),area=f.record(16);
 area.field0=8;area.field4=10;area.field8=44;area.fieldc=32;
 const api=createNativePhotoDialog(f.world),plain=api.capture(g.renderer,list,area,0);assert.equal(f.world.browserPhotoMask,null,'no mask unless asked');
 const want=dib(f,plain),handle=api.capture(g.renderer,list,area,0,{transparent:true});assert.deepEqual(dib(f,handle),want);
 const mask=f.world.browserPhotoMask;assert.deepEqual([mask.width,mask.height,mask.clear.length],[36,22,36*22]);
 for(let y=0;y<22;y++)for(let x=0;x<36;x++){const X=x+8,Y=y+10,drawn=X>=10&&X<30&&Y>=12&&Y<30||X>=32&&X<36&&Y>=14&&Y<18;assert.equal(mask.clear[y*36+x],drawn?0:1,`${X},${Y}`);}
 assert.deepEqual([g.buffer.fieldc,g.buffer.field10],[128,128]);
 api.capture(g.renderer,list,area,0);assert.equal(f.world.browserPhotoMask,null,'the next photo without the box has none');assert.equal(f.heap.stackDiagnostics().frames,0);
});
import {encodePhoto,validateEncodedPhoto} from '../../web/shared/browser-photo-encoding.js';
test('a photo is kept quietly; the dialog has no Save or Cancel: its boxes are stored as they are marked and closing writes nothing (port change)',()=>{
 for(const format of ['bmp','png','gif','jxl']){
  const f=formatFixture(format),name=new Uint8Array(256),seen=[];
  // The quiet flag is up only while the file is written and closed (the page's download of PetzPix files reads it).
  const close=f.world.fclose;f.world.fclose=x=>{seen.push(f.world.browserPhotoKeeping===true);return close(x);};
  put(name,`C:\\Petz\\PetzPix\\petz4.${format}`);assert.equal(f.api.save(name,f.handle,true).next().done,true);assert.deepEqual(seen,[true]);assert.equal(f.world.browserPhotoKeeping,false);
  put(name,`C:\\Petz\\PetzPix\\petz5.${format}`);assert.equal(f.api.save(name,f.handle).next().done,true);assert.deepEqual(seen,[true,false],'a save that is not asked to be quiet is not (a postcard\'s Save asks, since 2026-11-22: native-postcard-dialog.test.mjs)');assert.equal(f.done.length,2);
  // The Background box (0x41f) is stored at each mark; the close box (as Cancel) and the unseen Save only close.
  const calls=[],h={hwnd:'photo'};let ticked=1;Object.assign(f.world,{isDlgButtonChecked:(w,id)=>{assert.equal(id,0x41f);return ticked;},writeNativeShellOption477ab0:(file,option,bytes)=>calls.push([option,[...bytes]]),destroyWindow:w=>calls.push(w),downloadBrowserPhoto:()=>assert.fail('nothing is handed over')});
  f.world.global65975c=f.handle;f.world.browserPhotoKept='petz4.png';
  assert.equal(f.api.procedure(h,0x111,0x41f,0),0);ticked=0;assert.equal(f.api.procedure(h,0x111,0x41f,0),0);assert.deepEqual(calls,[['Photo Has Background',[1]],['Photo Has Background',[0]]]);assert.equal(f.heap.bytes(f.shell,0x3e5,1)[0],0);
  calls.length=0;assert.equal(f.api.procedure(h,0x111,2,0),0);assert.equal(f.api.procedure(h,0x111,1,0),0);assert.deepEqual(calls,[h,h]);assert.equal(f.done.length,2,'nothing is written or stored again');assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('a Transparent photo\'s mask goes into its own PNG only: RGBA with alpha 0 where nothing was drawn; another bitmap (a postcard), GIF and BMP get none',()=>{
 const f=formatFixture('png'),name=new Uint8Array(256),mask={width:3,height:1,clear:Uint8Array.of(1,0,1)};f.world.global65975c=f.handle;f.world.browserPhotoMask=mask;
 put(name,'C:\\Petz\\PetzPix\\clear.png');assert.equal(f.api.writeDib(name,f.handle),1);const png=f.done.at(-1).bytes;validateEncodedPhoto(png,'png');assert.equal(png[25],6);assert.deepEqual(png,encodePhoto(dib(f,f.handle),'png',mask));
 put(name,'C:\\Petz\\PetzPix\\clear.gif');assert.equal(f.api.writeDib(name,f.handle),1);assert.deepEqual(f.done.at(-1).bytes,encodePhoto(dib(f,f.handle),'gif'));
 put(name,'C:\\Petz\\PetzPix\\clear.bmp');assert.equal(f.api.writeDib(name,f.handle),1);assert.deepEqual(f.done.at(-1).bytes.subarray(14),dib(f,f.handle));
 const other=f.world.globalAlloc(0x42,52);f.world.globalLock(other).set(f.world.globalLock(f.handle));f.world.globalUnlock(other);f.world.globalUnlock(f.handle);
 put(name,'C:\\Petz\\PetzPix\\card.png');assert.equal(f.api.writeDib(name,other),1);assert.equal(f.done.at(-1).bytes[25],2,'not the photo: no mask');
 // The dialog's size line for a kept photo, and WM_DESTROY forgets the mask and the name with the photo.
 const calls=[],h={hwnd:'photo'};Object.assign(f.world,{getWindowRect:(w,r)=>{r.field0=0;r.field4=0;r.field8=500;r.fieldc=330;return 1;},getDlgItem:(w,id)=>({id}),checkDlgButton:()=>{},enableWindow:()=>{},setDlgItemTextA:(w,id,b)=>calls.push([id,ansi(b)]),loadNativePhotoBitmap43d350:()=>0,writeNativeShellOption477ab0:()=>{},getBrowserPhotoKeptText:()=>'This photo is in your Picture Gallery.\n  Open the gallery to download or delete it.'});
 f.shell.field2a4=1024;f.shell.field2a8=768;f.world.browserPhotoKept='petz0.png';f.api.procedure(h,0x110,0,1);assert.deepEqual(calls,[[0x455,'This photo is in your Picture Gallery.\n  Open the gallery to download or delete it.']]);
 calls.length=0;f.world.browserPhotoKept=null;f.api.procedure(h,0x110,0,1);assert.deepEqual(calls,[[0x455,'Do you want to save this photo?\n  It will take 0K of disk space.']],'a photo that was not kept has the original line');
 f.world.browserPhotoKept='petz0.png';f.api.procedure(h,2,0,0);assert.deepEqual([f.world.browserPhotoMask,f.world.browserPhotoKept,f.world.global65975c],[null,null,0]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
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
test('JPEG XL photos: their own numbering up to the same 256, the save filter, and the photo writer\'s PNG written for the moment under the .jxl name (the photo store makes the JPEG XL file of it), with a Transparent photo\'s mask',()=>{
 const f=formatFixture('jxl'),name=new Uint8Array(256);assert.equal(f.api.freeName(name),1);assert.equal(ansi(name),'C:\\Petz\\PetzPix\\petz1.jxl','petz1.bmp is another format\'s');
 assert.equal(f.api.save(name,f.handle,true).next().done,true);assert.equal(f.done[0].path,'C:\\Petz\\PetzPix\\petz1.jxl');assert.deepEqual(f.done[0].bytes,encodePhoto(dib(f,f.handle),'png'));
 const mask={width:3,height:1,clear:Uint8Array.of(0,1,0)};f.world.global65975c=f.handle;f.world.browserPhotoMask=mask;put(name,'C:\\Petz\\PetzPix\\petz2.jxl');assert.equal(f.api.writeDib(name,f.handle),1);assert.deepEqual(f.done.at(-1).bytes,encodePhoto(dib(f,f.handle),'png',mask));
 const other=f.world.globalAlloc(0x42,52);f.world.globalLock(other).set(f.world.globalLock(f.handle));f.world.globalUnlock(other);f.world.globalUnlock(f.handle);put(name,'C:\\Petz\\PetzPix\\card.jxl');assert.equal(f.api.writeDib(name,other),1);assert.equal(f.done.at(-1).bytes[25],2,'a postcard has no mask');
 const manual=new Uint8Array(256),task=f.api.chooseDestination(manual,f.shell.field540),intent=task.next().value;assert.deepEqual([intent.defaultExtension,intent.initialFile,intent.filter],['jxl','petz3.jxl','JPEG XL Image\0*.jxl;\0\0']);assert.deepEqual(task.next(null),{done:true,value:0});
 // The numbering of each format stops at the same place: with 256 JPEG XL photos the next index is DlgGlobals +2c, so the original's message 0x21 instead of a 257th.
 for(let n=3;n<256;n++)f.fs.mountFile({path:`C:\\Petz\\PetzPix\\petz${n}.jxl`,bytes:Uint8Array.of(n&255)});assert.equal(f.api.freeName(name),256);assert.equal(f.world.getNativeApplicationGlobals().field2c,256);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
import {readFileSync} from 'node:fs';
test('retained browser FREE_NAME helper returns actual native index, not the destination buffer',async()=>{
 const f=formatFixture('gif'),python=readFileSync(new URL('./check_browser_native_photo.py',import.meta.url),'utf8'),line=python.split(/\r?\n/).find(x=>x.startsWith('FREE_NAME = '));assert.ok(line);const source=JSON.parse(line.slice('FREE_NAME = '.length)).replace("'/petz/native-photo-dialog.js'",JSON.stringify(new URL('../../web/petz/native-photo-dialog.js',import.meta.url).href));const probe=new Function('return ('+source+');')();const value=await probe({owners:{world:f.world}});assert.equal(typeof value,'number');assert.equal(value,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
