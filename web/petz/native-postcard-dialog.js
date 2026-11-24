import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {invokeNativeFramePublicationVirtual} from './native-surface-virtuals.js';
import {createNativeSurfaceDibExport} from './native-surface-dib-export.js';
import {createNativeIntroBitmap} from './native-intro-bitmap.js';
import {createNativeApplicationSplashBitmap} from './native-application-splash-bitmap.js';
import {createNativeFilmstripBuildDib} from './native-filmstrip-build-dib.js';
import {createNativeDibFromBitmap} from './native-dib-from-bitmap.js';
import {createNativeOpenDib} from './native-open-dib.js';
// Postcards: dialog 225, procedure 417010..4178f4 (jump table 4178f8, index
// bytes 417910), opened by the Petz Photo dialog's Postcards button (0x4f3,
// 417d50) for a photo of at most 432 by 306, which hides the photo dialog.
// A postcard is the photo (65975c) laid over one of four 432 by 306 postcard
// pictures (bitmaps 230, 229, 227 and 228, word table 63b478) or over a .bmp
// the player browses for; Save writes it as the next free PetzPix\petz<n>.bmp
// (417b30, 417920), exactly as a photo is saved. The original has no printing,
// mail or other output: no print or MAPI import exists in Petz 5.exe.
// - WM_INITDIALOG: strip index 6590c0 = 1, the photo offset 659770/659774 = 0;
//   the four pictures LoadBitmapA into 658acc..658adb; the preview box 0x51c
//   SetWindowPos(15, 150, 432, 306, SWP_FRAMECHANGED); the box's window
//   rectangle (screen coordinates) filled with palette colour 0xf8 in the
//   renderer buffer (668e30 +c, +18) and cut from it (MakePictureFromBuffer
//   440a60) as the starting postcard 659760; bitmap 233 (LoadBitmapWithPalette
//   43d350) into 659420 (never freed); DlgGlobals +28 = 1; the redraw flag 63b474.
// - WM_PAINT: with 659760, a set 63b474 rebuilds the postcard (416eb0) first;
//   then the postcard into 0x51c (PaintDIBToDlgItemHANDLE 41a390, stretch mode 2
//   when larger than the box) and bitmap 233 into 0x51f (41a0a0 mode 1).
// - WM_DRAWITEM: the owner-drawn choices 0x519, 0x51a and 0x51b show pictures
//   index-1, index and index+1, StretchBlt over the whole item.
// - WM_COMMAND: Cancel (2, 3) shows the photo dialog again (DlgGlobals +24) and
//   destroys this one; Save (4) does the same after 417b30 and 417920 succeed;
//   < (0x517) and > (0x4f4) scroll the strip (index 1..2) and invalidate; a
//   choice (0x519..0x51b) selects its picture (659764, 65976c = 0); Browse For
//   Picture (0x518, 416d20 GetOpenFileNameA "Select Photo", OpenDIB 43c990)
//   makes the file the background (659768, 65976c = 1) when it is at most 432 by
//   306, else MessageBoxA string 0x20a3 and the file is freed; Up/Right/Left/Down
//   (0x522..0x525) move the photo by 4 pixels within the postcard (x within
//   +-(212 - width/2), y within +-(149 - height/2)).
// - WM_CLOSE: the Cancel body, then the WM_DESTROY body again; WM_DESTROY:
//   DeleteObject the four pictures (when the first is loaded) and free 659760;
//   WM_ACTIVATEAPP: InvalidateRect.
// 416eb0 (DIB 4396d0/4396f0, load 43a330, clear 43a460, place 43a4a0, export
// 43a5c0): the old postcard's size, cleared to black, the background centred
// at (0, 0) (DibFromBitmap 43d030 of 659764 at 24 bits, or 659768), then the
// photo centred at (659770, 659774); the result replaces 659760.
// Globals 658acc (four HBITMAPs), 6590c0, 659420, 659760, 659764, 659768,
// 65976c, 659770, 659774 load as zero; 63b474 loads as 1.
export const NATIVE_POSTCARD_DIALOG=Object.freeze({address:0x417010});
export const NATIVE_POSTCARD_PICTURES=Object.freeze([230,229,227,228]);
// Bug fix (petz/interface/bugs/original/postcards-dialog-uses-a-deleted-picture.md): the original keeps
// 659764 (the chosen picture) across Postcards dialogs, as it keeps the browsed
// file 659768 and 65976c, but WM_DESTROY deletes the pictures, so the next
// dialog's first rebuild converted a deleted HBITMAP (Windows NT GDI: NULL, the
// photo on black). WM_DESTROY now remembers the chosen picture's slot and clears
// 659764 with the pictures; WM_INITDIALOG points it at the newly loaded picture
// of that slot, so the next dialog starts with the same picture under the photo.
export function createNativePostcardDialog(world,{save,chooseDestination}={}){
 const fail=n=>{throw Error(`Native postcard dialog requires ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 if(typeof save!=='function'||typeof chooseDestination!=='function')fail('the photo save (417920) and destination (417b30) tasks');
 const heap=()=>call('getNativeRuntimeMemory'),shell=()=>call('getShlGlobals'),dlg=()=>call('getNativeApplicationGlobals');
 const zero=n=>world[n]??0,global=n=>{if(world[n]===undefined)fail(n);return world[n];};
 const dirty=()=>world.global63b474??1;
 const frames=()=>world.global658acc??=[0,0,0,0];
 const text=b=>{const n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,n));};
 const put=(b,s)=>{if(s.length+1>b.length)fail('original buffer bounds');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;b[s.length]=0;};
 const root=()=>text(heap().bytes(shell(),0x38,260));
 const item=(h,id)=>call('getDlgItem',h,id);
 const automatic=(size,body)=>{const h=heap(),raw=h.registerStackStorage(new Uint8Array(size));try{const r=body(raw,h);h.releaseStackStorage(raw);return r;}catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}};
 function* automaticTask(size,body){const h=heap(),raw=h.registerStackStorage(new Uint8Array(size));try{const r=yield* body(raw,h);h.releaseStackStorage(raw);return r;}catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}}
 const information=(dib,out)=>createNativeIntroBitmap(world,heap()).information(dib,out); //DibInfo 43ce10
 const info=b=>{const d=new DataView(b.buffer,b.byteOffset,40);return{width:d.getInt32(4,true),height:d.getInt32(8,true)};};
 const surfaceVirtual=(surface,slot,...args)=>{const views=createNativeHeapRecordViews(nativeRuntimeMemoryFor(surface),surface);views.pointers.add(0);return invokeNativeFramePublicationVirtual(world,surface,views.record(0,4).field0,slot,...args);};
 const invalidate=h=>call('invalidateRect',h,null,0);
 const showPhoto=()=>call('showWindow',dlg().field24,1);
 // The DIB object (4396d0): +0 height, +4 width, +8 bits, +c packed rows, +20 loaded.
 const dibObject=()=>({field0:0,field4:0,field8:0,fieldc:null,field10:0,field14:0,field18:0,field1c:0,field20:0,field21:0,field24:0});
 const bytes=p=>nativeRuntimeMemoryFor(p).bytes(p);
 const load=(dib,handle)=>createNativeFilmstripBuildDib(world).load(dib,handle); //43a330 (keeps its GlobalLock)
 function release(dib){for(const k of[0x24,0x14,0x10,0x1c,0x18,0x20,0x21])dib['field'+k.toString(16)]=0;if(!nil(dib.fieldc))call('freeNativePetConstruction',dib.fieldc);dib.fieldc=null;} //4396f0
 function clear(dib){if(dib.field20&255)bytes(dib.fieldc).fill(0,0,(Math.imul(Math.imul(dib.field8,dib.field4),dib.field0)>>>3));} //43a460
 // 43a4a0(source, x, y): the source's rows centred in this DIB, moved by (x, y).
 function place(target,source,x,y){
  if(!(target.field20&255)||(source.field20&255)!==1||source.field8!==target.field8)return false;
  const sourceRow=Math.imul(source.field4,source.field8)>>>3,targetRow=Math.imul(target.field4,target.field8)>>>3;
  if(sourceRow>targetRow||(source.field0>>>0)>(target.field0>>>0))return false;
  const left=((Math.trunc(((target.field4-source.field4)|0)/2)|0)+x)|0,bottom=((Math.trunc(((target.field0-source.field0)|0)/2)|0)+y)|0;
  const out=bytes(target.fieldc),input=bytes(source.fieldc),rows=source.field0>>>0;
  // Bug fix (petz/interface/bugs/original/wide-photo-drawn-outside-the-postcard.md): a photo 425 or more pixels
  // wide (299 or more high) moved to the edge gets an offset outside the postcard,
  // where the original (no bounds check, the column shifted unsigned) writes
  // outside its pixels. Pixels outside the postcard are not drawn; a placement
  // inside it copies exactly the original's rows.
  if(left<0||bottom<0||left+source.field4>target.field4||bottom+source.field0>target.field0){
   const unit=target.field8>>>3;if(target.field8&7)fail('a whole-byte pixel size for a clipped postcard placement');
   const first=Math.max(0,-left),last=Math.min(source.field4,target.field4-left);
   for(let i=Math.max(0,-bottom);i<rows&&bottom+i<target.field0;i++)if(first<last)out.set(input.subarray(i*sourceRow+first*unit,i*sourceRow+last*unit),(bottom+i)*targetRow+(left+first)*unit);
   return true;
  }
  const start=(Math.imul(left,target.field8)>>>3)+Math.imul(bottom,targetRow);
  for(let i=0;i<rows;i++)out.set(input.subarray(i*sourceRow,(i+1)*sourceRow),start+i*targetRow);
  return true;
 }
 // 43a5c0: a packed DIB (GlobalAlloc 0x42, header + rows padded to 4 bytes).
 function exportDib(dib){
  if(!(dib.field20&255))return null;
  const packed=Math.imul(dib.field4,dib.field8)>>>3,stride=(packed+3)&~3,size=(Math.imul(dib.field0,stride)+0x28)>>>0;
  const handle=call('globalAlloc',0x42,size),out=call('globalLock',handle),d=new DataView(out.buffer,out.byteOffset,40);
  out.fill(0,0,40);d.setUint32(0,0x28,true);d.setInt32(4,dib.field4,true);d.setInt32(8,dib.field0,true);d.setUint16(12,1,true);d.setUint16(14,dib.field8,true);d.setUint32(20,Math.imul(dib.field0,stride)>>>0,true);
  const input=bytes(dib.fieldc);
  if(stride===packed)out.set(input.subarray(0,Math.imul(Math.imul(dib.field4,dib.field8),dib.field0)>>>3),40);
  else for(let y=0;y<(dib.field0>>>0);y++)out.set(input.subarray(y*packed,(y+1)*packed),40+y*stride);
  call('globalUnlock',handle);return handle;
 }
 // 416eb0(item, file DIB 659768, picture 659764, 65976c).
 function compose(_item,file,picture,useFile){
  const photo=dibObject(),card=dibObject(),background=dibObject();let converted=null;
  try{
   load(photo,zero('global65975c'));load(card,zero('global659760'));clear(card);clear(background);
   let source=null;
   if(Number(useFile)&255)source=file;
   else if(!nil(picture)){converted=world.dibFromBitmap===undefined?createNativeDibFromBitmap(world,heap()).convert(picture,0,24,0):call('dibFromBitmap',picture,0,24,0);source=converted;}
   if(!nil(source))load(background,source);
   place(card,background,0,0);place(card,photo,world.global659770|0,world.global659774|0);
   call('globalFree',zero('global659760'));world.global659760=exportDib(card)??0;
   if(!nil(converted))call('globalFree',converted);
  }finally{release(background);release(card);release(photo);}
 }
 function initialize(h){
  world.global6590c0=1;world.global659770=0;world.global659774=0;
  const list=frames();for(let i=0;i<4;i++){list[i]=0;list[i]=call('loadBitmapA',shell().field518,NATIVE_POSTCARD_PICTURES[i])??0;}
  if(world.nativePostcardChosenSlot!==undefined){world.global659764=list[world.nativePostcardChosenSlot];world.nativePostcardChosenSlot=undefined;} //bug fix: the same picture, newly loaded
  const box=item(h,0x51c),previous=zero('global659760');call('setWindowPos',box,0,0xf,0x96,0x1b0,0x132,0x20);
  automatic(32,(raw,m)=>{
   const v=createNativeHeapRecordViews(m,raw),window=v.record(0,16),area=v.record(16,16);call('getWindowRect',box,window);
   area.field0=window.field0;area.field4=window.field4;area.field8=window.field8;area.fieldc=window.fieldc;
   const renderer=createNativeHeapRecordViews(nativeRuntimeMemoryFor(global('global668e30')),global('global668e30'));renderer.pointers.add(0xc);const buffer=renderer.record(0,0x10).fieldc;
   surfaceVirtual(buffer,0x18,area,0xf8);
   if(!nil(previous))call('globalFree',previous);
   world.global659760=createNativeSurfaceDibExport(world).exportBitmap(buffer,area)??0; //MakePictureFromBuffer 440a60
  });
  world.global659420=world.loadNativePhotoBitmap43d350===undefined?createNativeApplicationSplashBitmap(world).load(shell().field518,0xe9,world.global6626a8):call('loadNativePhotoBitmap43d350',shell().field518,0xe9,world.global6626a8);
  dlg().flag28=1;world.global63b474=1;return 1;
 }
 function destroy(){
  const list=frames();if(!nil(list[0])){const slot=list.indexOf(world.global659764);if(slot>=0){world.nativePostcardChosenSlot=slot;world.global659764=0;} //bug fix: the chosen picture is released with the others
   for(let i=0;i<4;i++){call('deleteObject',list[i]);list[i]=0;}}
  if(!nil(zero('global659760'))){call('globalFree',world.global659760);world.global659760=0;}
 }
 function paint(h){
  if(nil(zero('global659760')))return;
  if(dirty()&255){compose(item(h,0x51c),zero('global659768'),zero('global659764'),world.global65976c??0);world.global63b474=0;}
  automatic(0x90,(raw,m)=>{
   const header=m.bytes(raw,0,40),r=createNativeHeapRecordViews(m,raw).record(0x40,16),ps=m.bytes(raw,0x50,0x40);
   information(world.global659760,header);call('getWindowRect',item(h,0x51c),r);const size=info(header);
   const mode=size.width>((r.field8-r.field0)|0)||size.height>((r.fieldc-r.field4)|0)?2:0;
   call('beginPaint',h,ps);const dc=m.readPointer(ps,0);
   if(world.drawNativeIntroBitmap41a390===undefined)createNativeIntroBitmap(world,heap()).draw(world.global659760,h,dc,0x51c,0,mode);else call('drawNativeIntroBitmap41a390',world.global659760,h,dc,0x51c,0,mode); //PaintDIBToDlgItemHANDLE
   const bitmap=zero('global659420');if(!nil(bitmap))(world.nativeAdoptionDialogGdi??fail('nativeAdoptionDialogGdi')).drawBitmap(bitmap,h,dc,0x51f,0,1); //41a0a0
   call('endPaint',h,ps);
  });
 }
 // WM_DRAWITEM (DRAWITEMSTRUCT +14 hwndItem, +18 hDC, +1c rcItem).
 function drawItem(h,lp){
  const m=heap(),window=m.readPointer(lp,0x14),dc=m.readPointer(lp,0x18),d=new DataView(m.bytes(lp,0x1c,16).buffer,m.bytes(lp,0x1c,16).byteOffset,16);
  const memory=call('createCompatibleDC',dc),index=window===item(h,0x519)?world.global6590c0-1:window===item(h,0x51a)?world.global6590c0:world.global6590c0+1,bitmap=frames()[index];
  if(nil(bitmap))fail('a loaded postcard picture for its choice');
  automatic(24,(raw,n)=>{call('getObjectA',bitmap,0x18,raw);const bm=new DataView(n.bytes(raw,0,24).buffer,n.bytes(raw,0,24).byteOffset,24);call('selectObject',memory,bitmap);
   const left=d.getInt32(0,true),top=d.getInt32(4,true);call('stretchBlt',dc,left,top,(d.getInt32(8,true)-left)|0,(d.getInt32(12,true)-top)|0,memory,0,0,bm.getInt32(4,true),bm.getInt32(8,true),0xcc0020);});
  call('deleteDC',memory);return 1;
 }
 const strip=index=>{world.global6590c0=index<=1?1:2;};
 // Up (0x522), Right (0x523), Left (0x524), Down (0x525): the offset moves first;
 // with a photo it is kept within the postcard and the postcard is rebuilt.
 function move(h,dx,dy){
  world.global659770=(zero('global659770')+dx)|0;world.global659774=(zero('global659774')+dy)|0;
  if(nil(zero('global65975c')))return 0;
  automatic(40,(raw,m)=>{
   information(world.global65975c,m.bytes(raw,0,40));const size=info(m.bytes(raw,0,40)),halfWidth=Math.trunc(size.width/2)|0,halfHeight=Math.trunc(size.height/2)|0;
   if(world.global659770<((halfWidth-0xd4)|0))world.global659770=(halfWidth-0xd4)|0;if(world.global659770>((0xd4-halfWidth)|0))world.global659770=(0xd4-halfWidth)|0;
   if(world.global659774<((halfHeight-0x95)|0))world.global659774=(halfHeight-0x95)|0;if(world.global659774>((0x95-halfHeight)|0))world.global659774=(0x95-halfHeight)|0;
  });
  world.global63b474=1;invalidate(h);return 0;
 }
 const choose=(h,index,redraw)=>{world.global63b474=1;world.global659764=frames()[index]??0;world.global65976c=0;if(redraw)invalidate(h);return 0;};
 // 416d20(file, owner): GetOpenFileNameA "Select Photo" in PetzPix (Flags 0xe).
 function* browse(file,owner){
  file[0]=0; //the basename of its empty starting path
  if(world.getOpenFileNameATask!==undefined)fail('a postcard GetOpenFileNameA host');
  const chosen=yield Object.freeze({kind:'open-file',owner:'postcard',title:'Select Photo',filter:'Windows Bitmap\0*.bmp;\0\0',initialDirectory:`${root()}\\PetzPix\\.`,initialFile:'',defaultExtension:'bmp',flags:0xe,maxFile:0x100,hwndOwner:owner});
  if(chosen===null)return 0;const path=typeof chosen==='string'?chosen:text(chosen);if(path.length>=0x100)fail('a file within nMaxFile');put(file,path);return 1;
 }
 function* command(h,id){
  if(id===2||id===3){showPhoto();call('destroyWindow',h);return 0;}
  if(id===4){
   // Port change: the postcard is written quietly, as a photo is (native-photo-dialog.js save,
   // quiet): kept in this browser, where the Picture Gallery has it to download, and not also handed to the computer.
   return yield* automaticTask(0x100,function*(raw,m){const file=m.bytes(raw,0,0x100);if(!(yield* chooseDestination(file,h)))return 0;yield* save(file,zero('global659760'),true);showPhoto();call('destroyWindow',h);return 0;});
  }
  if(id===0x4f4){invalidate(h);strip((world.global6590c0+1)|0);return 0;}
  if(id===0x517){invalidate(h);strip((world.global6590c0-1)|0);return 0;}
  if(id===0x518){
   return yield* automaticTask(0x300,function*(raw,m){
    const file=m.bytes(raw,0,0x100),header=m.bytes(raw,0x100,40);if(!(yield* browse(file,h)))return 0;
    world.global659768=(world.openNativeDib43c990===undefined?createNativeOpenDib(world).open(file):call('openNativeDib43c990',file))??0;
    if(nil(world.global659768))return 0;
    information(world.global659768,header);const size=info(header);
    if(size.width<=0x1b0&&size.height<=0x132){world.global63b474=1;world.global65976c=1;return 0;}
    const note=m.bytes(raw,0x100,0x200);call('loadStringA',shell().field518,0x20a3,note,0x200); //GetPetzString 441950
    yield Object.freeze({kind:'message-box',parent:h,message:note.slice(0,note.indexOf(0)+1),title:Uint8Array.from('Error\0',c=>c.charCodeAt(0)),flags:0x30}); //NULL caption: Windows shows "Error"
    call('globalFree',world.global659768);world.global659768=0;return 0;
   });
  }
  if(id===0x519)return choose(h,world.global6590c0-1,true);
  if(id===0x51a)return choose(h,world.global6590c0,true);
  if(id===0x51b)return choose(h,world.global6590c0+1,true);
  if(id===0x522)return move(h,0,4);
  if(id===0x523)return move(h,4,0);
  if(id===0x524)return move(h,-4,0);
  if(id===0x525)return move(h,0,-4);
  return 0;
 }
 function* procedureTask(h,message,wp,lp){
  if(message>0x1c){
   if(message===0x2b)return drawItem(h,lp);
   if(message===0x110)return initialize(h);
   if(message===0x111)return yield* command(h,wp&65535);
   return 0;
  }
  if(message===0x1c){invalidate(h);return 0;}
  if(message===2){destroy();return 0;}
  if(message===0xf){paint(h);return 0;}
  if(message===0x10){showPhoto();call('destroyWindow',h);destroy();return 0;}
  return 0;
 }
 return{procedureTask,compose,place,exportDib,initialize,destroy,drawItem,command};
}
