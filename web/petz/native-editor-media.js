import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {nativeEditorOutlineTables,nativeEditorOutlineKind} from './native-editor-outline.js';
import {nativeEditorAreaTables} from './native-editor-area-construction.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES,createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryLoading} from './native-memory-loading.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {nativeMemoryStorage} from './native-memory-storage.js';
import {createNativeEditorBitmap} from './native-editor-bitmap.js';
import {createNativeEditorBackdrop} from './native-editor-backdrop.js';
import {createNativeEditorMenuIcon} from './native-editor-menu-icon.js';
import {createNativeEditorTimer} from './native-editor-timer.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeLnzAggregateReading} from './native-lnz-aggregate-reading.js';
import {invokeNativeFramePublicationVirtual} from './native-surface-virtuals.js';
import {createNativeEditorOutline} from './native-editor-outline.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {createNativeEditorAreaExit} from './native-editor-area-exit.js';
import {createNativePictureFrameBitmap} from './native-picture-frame-bitmap.js';
import {createNativeAdoptionThumbnailBitmap} from './native-adoption-thumbnail-bitmap.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';

// Editor.env bitmap loading and embedding:
// - Browse 10013cb0..1001440f (the Load Bitmap command of pages 1, 14, 15 and 18, the 0x4c5 button
//   and the path/interaction popups' Load Bitmap through their +2f4). GetOpenFileNameA with template
//   0xfa and hook 100170c0 (10014500, native-editor-browse-hook.js): the browser intent
//   {kind:'open-file',owner:'editor',hook,template,module,parent} opens the dialog platform's Explorer Open
//   window on C:\Uploads (browser-intro-dialog-platform.js openFileName), whose child dialog 250 runs the
//   hook while it is open. It answers the chosen C:\Uploads\<name> path, or with OFN_ALLOWMULTISELECT
//   (pages 14 and 15) the list of chosen paths in the file name edit's order; Editor +f88 holds the names
//   as the hook left them after its last WM_NOTIFY.
// - XMemory::StreamOut 442820 and the saved file's backdrop row 1000d0d8..1000d131.
// - Sprite_BMP (vtable 1001ff98, a 0x3cac AlpoSprite; virtual base +3ca0): constructor 10009030,
//   destructor 100092e0 with its deleting entry 100092b0, Load 10009410, StreamIn +2d8 10009660,
//   StreamOut +2dc 10009970, Draw +74 1000a240, Show +2e0 10009270, Hide +2e4 100092a0, GetClassID
//   +188 10009250 (0xd1), +1e4 10009260 (true), the Host RunUpdate 1000a000 (Host+8; Host+0 is
//   AlpoSprite::RunClicks 4a7070 and Host+4 AlpoSprite::RunAlways), the frame step 10009e70, its
//   image-rectangle reset 10009c90 and the press activation 10009de0. Its frames are Petz5Filmstrip
//   objects with the Editor's own tables 1f130/1f10c, one per bitmap file.
// - XDrawPort::XFrameRect 43ed40 (the page-15 frame around a Sprite_BMP), drawn into the 24-bit port.
// - Import Icon (page 18): its page setup 10011bea, the preview 10012420 and its paint 100138f0, the saved icon
//   1000d742 with XDibInfo 45ffc0 and XResizeDib 460290.
// - Specify... (dialog 0xdd): GetRGBDialogProc 10007750 and its callers 10007925 (path) and 10008b8a (interaction).
// - Pages 5 and 6 (dialogs 257, 258): their arms of the page setup 10011780 (10011931, 10011998), the footprint and
//   hole combo boxes' preview 100130d0 (also the WM_COMMAND arm 100167e7 of 0x4da and 0x4e5) and the sprite branch
//   of the paint (10013aaa).
// Editor.env GetRGBDialogProc, the procedure of dialog 0xdd (Specify...).
export const NATIVE_EDITOR_RGB_DIALOG=Object.freeze({address:0x10007750});
export function createNativeEditorMedia(world){
 const nil=x=>x===null||x===0||x===undefined,fail=n=>{throw Error(`Native Editor media requires ${n}.`);};
 const captured=(fn,n,...a)=>{if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a),use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const heap=p=>nativeRuntimeMemoryFor(p)??fail('shared Editor owner'),bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p,byte=x=>Number(x)&255;
 const view=(p,o,n)=>{const b=heap(p).bytes(p,o,n);return new DataView(b.buffer,b.byteOffset,n);},get=(p,o)=>view(p,o,4).getInt32(0,true),set=(p,o,x)=>view(p,o,4).setInt32(0,x|0,true),ptr=(p,o)=>heap(p).readPointer(p,o),put=(p,o,x)=>heap(p).writePointer(p,o,x),flag=(p,o)=>heap(p).bytes(p,o,1)[0],setFlag=(p,o,x)=>{heap(p).bytes(p,o,1)[0]=x&255;};
 const length=p=>{const b=bytes(p),n=b.indexOf(0);if(n<0)fail('terminated ANSI string');return n;},text=p=>String.fromCharCode(...bytes(p).subarray(0,length(p))),ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
 const actorOf=p=>p?.execution?p:createNativeActorStorage(heap(p),heap(p).owner(p),'alpo');
 const strings=createNativeMenuStrings(world),owned=createNativeOberonAreaLoading(world),film=()=>createNativeTextureBitmap(world),rawMemory=createNativeRawMemory(world),memoryDestruction=createNativeMemoryDestruction(world);
 const shell=()=>call('getShlGlobals'),global=n=>world[n]===undefined?fail(n):world[n];
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p))return p;const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor media allocation failed'),{nativeCode:e.code});} //PetzNew
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 const native=e=>Number.isInteger(e?.nativeCode);
 function automatic(owner,n,body){const h=heap(owner),b=call('getNativeEditorMediaStackBytes',owner,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}}
 function* automaticTask(owner,n,body){const h=heap(owner),b=call('getNativeEditorMediaStackBytes',owner,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);try{const r=yield* body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}}
 const record=(p,o,n,pointers=[])=>{const r=createNativeHeapRecordViews(heap(p),p);for(const q of pointers)r.pointers.add(o+q);return r.record(o,n);};
 const vector=(p,o)=>record(p,o,12,[0]);
 const check=(owner,name,show,throwing)=>world.validateNativeEditorBitmap436ef0===undefined?createNativeEditorBitmap(world).check(owner,name,show,throwing):call('validateNativeEditorBitmap436ef0',name,show,throwing); //Petz5Filmstrip::CheckForValidBitmap
 const diagnostic=()=>{}; //10001810 is the verified diagnostic RET

 // XMemory::StreamOut 442820(ostream): lock an unlocked memory with a handle (GlobalLock), then the signature
 // 0x15aa7 (5a8ba4), the size +8 and its bytes, then unlock what it locked.
 function streamOutMemory(memory,out){const locked=memory.fieldc===0;if(locked)rawMemory.lock(memory,0,0);
  const int32=n=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,n|0,true);return b;};
  out.write(int32(0x15aa7),4);out.write(int32(memory.field8),4);const n=memory.field8|0;out.write(n>0?bytes(memory.field4).subarray(0,n):new Uint8Array(0),n);
  if(locked)rawMemory.unlock(memory);}
 // The embedded copy of a bitmap file: CheckForValidBitmap(name, 1, 1), XMemory(0), XLoadFromFile(name, "rb", 0, 1),
 // StreamOut, ~XMemory (the backdrop row 1000d0d8, Sprite_BMP StreamOut 10009aaa and the path's 1000640f).
 function embedFile(owner,name,out,storage){check(owner,name,1,1);const memory=rawMemory.construct(nativeMemoryStorage(storage),null);
  try{use('loadNativeEditorEmbeddedFile441ce0',(m,p,mode,f,t)=>createNativeMemoryLoading(world).load(m,p,mode,f,t),memory,name,'rb',0,1);streamOutMemory(memory,out);}
  finally{memoryDestruction.destroy(memory);}}
 // 1000cd50's flag-0 backdrop row: 1, then the embedded +ce8 file (1000d0d8); storage is that frame's XMemory (+3c).
 function streamBackdrop(area,out,storage){embedFile(area,ptr(area,0xce8),out,storage);}

 // pfvector<mystring> operator= 10018b80 (this = source): grow (10019320/10019360), construct or free the
 // rows past the old count (10018c40, 10019980), then mystring::operator= 491240 per row.
 function assignStrings(target,source){const n=source.field4;strings.ensure(target,n);const count=target.field4;
  if(n>count)strings.construct(heap(target.field0).bytes(target.field0,count*4,(n-count)*4),n-count);else for(let i=n;i<count;i++){const row=strings.row(target.field0,i);if(!nil(row.field0)){free(row.field0);row.field0=null;}}
  target.field4=n;for(let i=0;i<n;i++)strings.assign(strings.row(target.field0,i),strings.row(source.field0,i));}
 // 10018870(data, count): each filmstrip through its +0(1) (100056d0: ~Petz5Filmstrip, PetzDelete).
 function deleteFilms(data,count){for(let i=0;i<count;i++){const p=ptr(data,i*4);if(!nil(p)){deleteFilm(p);put(data,i*4,null);}}}
 const deleteFilm=p=>{if(world.deleteNativeEditorFilmstrip100056d0!==undefined)return call('deleteNativeEditorFilmstrip100056d0',p);film().destroy(p,1);};
 // PetzNew(0x150), Petz5Filmstrip(0), then the Editor's tables 1f130/1f10c.
 function newFilm(module){const raw=allocate(0x150);let strip;try{strip=film().construct(raw,null);}catch(e){if(native(e))free(raw);throw e;}const t=nativeEditorAreaTables(module);put(strip,0,t.icons);put(strip,8,t.iconsDrawing);return strip;}
 // 100191b0/10019560 reserve(n): grow to max(2*capacity or 1, n), copy and free the old storage; then
 // 10019240 zeroes the appended slot before the filmstrip is stored.
 function appendFilm(films,strip){const wanted=(films.field4+1)|0;if(wanted>films.field8){const cap=Math.max(films.field8<<1>=1?films.field8<<1:1,wanted),old=films.field0;films.field8=cap;const fresh=allocate(cap<<2);heap(fresh).bytes(fresh).fill(0);for(let i=0;i<films.field4;i++)put(fresh,i*4,ptr(old,i*4));films.field0=fresh;free(old);}
  const n=(films.field4+1)|0;films.field4=n;put(films.field0,(n-1)*4,null);put(films.field0,(n-1)*4,strip);}
 // Petz5Filmstrip::GetBounds 439490 (the +8 XAbstractDraw interface, +c): a sprite strip's frame 0, a bitmap's
 // (0, 0, width +120, height +11c).
 function filmBounds(strip,out){const kind=get(strip,0xc);if(kind===1)return createNativeFilmstripFrames(world).rectangle(strip,out,0);if(kind!==2)fail('a loaded Petz5Filmstrip for its bounds (439490 returns uninitialized stack)');out.field0=0;out.field4=0;out.field8=get(strip,0x120);out.fieldc=get(strip,0x11c);return out;}

 // ---- Sprite_BMP
 const bmpTables=module=>nativeEditorOutlineTables(module).bmp;
 const names=b=>vector(b,0x3c70),films=b=>vector(b,0x3c88),owner=b=>ptr(b,0x3c80),editorOf=b=>ptr(owner(b),0x3cbc),page=b=>get(editorOf(b),0xdd4);
 const lastFilm=b=>{const f=films(b);return ptr(f.field0,(f.field4-1)*4);};
 const rect=(p,o)=>record(p,o,16);
 const copy=(to,from)=>{to.field0=from.field0;to.field4=from.field4;to.field8=from.field8;to.fieldc=from.fieldc;return to;};
 function v(actor,slot,...args){actor=actorOf(actor);return invoke(actor,actor.execution.field0,slot,...args);}
 function publish(s,t){s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s.field3ca0.field0=t.head;}
 // 10009030(interaction, shown, mostDerived) on a 0x3cac allocation; locals are the 0x438-byte frame (LoadInfo +8).
 // Unwind 1001b162: state 0 ~XSmartObject(+3ca0) when most derived, 1 ~AlpoSprite, 2 the names, 3 the filmstrips.
 function construct(raw,interaction,shown,mostDerived=1){
  const h=heap(raw),editor=ptr(interaction,0x3cbc),module=editor.field0.module,t=bmpTables(module);if(h.bytes(raw).length!==0x3cac)fail('actual0x3cac Sprite_BMP allocation');
  const actor=createNativeActorStorage(h,raw,'alpo'),s=actor.execution,rv=createNativeHeapRecordViews(h,raw);for(const o of[0x3c70,0x3c80,0x3c88,0x3ca0,0x3ca4,0x3ca8])rv.pointers.add(o);
  const head=rv.record(0x3ca0,12),nameVector=rv.record(0x3c70,12),filmVector=rv.record(0x3c88,12);Object.defineProperty(s,'field3ca0',{configurable:true,value:head});
  return automatic(actor,0x438,(fh,frame)=>{let stage=-1;
   try{
    if(byte(mostDerived)){s.field130=t.vb;s.field3434=t.hostvb;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;stage=0;}
    createNativeAlpoConstruction(actor,world).construct(0);stage=1;
    nameVector.field0=null;nameVector.field4=0;nameVector.field8=0;nameVector.field0=allocate(0);stage=2;
    filmVector.field0=null;filmVector.field4=0;filmVector.field8=0;filmVector.field0=allocate(0);
    publish(s,t);stage=3;
    for(const o of[0x365c,0x365d,0x365e,0x365f,0x3660,0x3661,0x3662,0x3663,0x3664])setFlag(raw,o,0);setFlag(raw,0x3665,1);setFlag(raw,0x3667,0);setFlag(raw,0x3668,1);setFlag(raw,0x3669,0);setFlag(raw,0x366a,0);setFlag(raw,0x3bac,0);
    rv.record(0x3c80,4).field0=interaction;set(raw,0x3c7c,0x32);set(raw,0x3c84,1);set(raw,0x3c98,-1);set(raw,0x3c94,0);
    const info=createNativeBreedLoadInfo(world).construct(fh.bytes(frame,8,0x430),call('mapNativeLoadInfoId',4000),'BMP Sprite'); //GetNewSessionID(4000), LoadInfo
    createNativeAlpoInitialization(actor,world).initAlpoSprite(info,5); //AlpoSprite::InitAlpoSprite (a direct call)
    s.field3b6c=-90000;s.flag3b78=1;
    createNativePetUtilitySprites(actor,world).register(actor); //Oberon::AddAlpo
    createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1); //MoveAlpoToHere(-1)
    if(!byte(shown))createNativeAlpoDestruction(world).unregister(actor); //RemAlpo
    return actor;
   }catch(e){if(native(e)){if(stage>=3){free(filmVector.field0);filmVector.field0=null;}if(stage>=2){free(nameVector.field0);nameVector.field0=null;}if(stage>=1)createNativeAlpoDestruction(world).destroy(actor);if(stage>=0)createNativeReferenceHeadDestruction(world).destroy(head);}throw e;}
  });
 }
 // PetzNew(0x3cac) and 10009030; a constructor throw deletes the allocation (the callers' EH states).
 function create(interaction,shown){const raw=allocate(0x3cac);try{return construct(raw,interaction,shown,1);}catch(e){if(native(e))free(raw);throw e;}}
 // 100092e0: the tables again, each filmstrip through its +0(1), the filmstrip storage, each name and the name
 // storage, then ~AlpoSprite. The deleting entry 100092b0 adds ~XSmartObject(+3ca0) and PetzDelete.
 function destroy(actor,module=actor.execution.field0.module){const s=actor.execution;publish(s,bmpTables(module));const f=films(actor),n=names(actor);
  deleteFilms(f.field0,f.field4);f.field4=0;if(!nil(f.field0)){free(f.field0);f.field0=null;}
  for(let i=0;i<n.field4;i++){const row=strings.row(n.field0,i);if(!nil(row.field0)){free(row.field0);row.field0=null;}}
  if(!nil(n.field0)){free(n.field0);n.field0=null;}
  createNativeAlpoDestruction(world).destroy(actor);}
 function deleteActor(actor,flags=1){actor=actorOf(actor);destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field3ca0??record(actor,0x3ca0,12,[0,4,8]));if(flags&1)free(actor);return actor;}
 // The image rectangle +3c60 is the last filmstrip's bounds at the interaction's draw rectangle; the draw rectangle
 // is that rectangle grown by 2 united with the 50x32 handle above it, which is also the grab rectangle (+22c).
 function placeHandle(actor,frame,at){const s=actor.execution,image=rect(actor,0x3c60),box=rect(frame,at,16),handle=rect(frame,at+0x10,16);
  box.field0=(image.field0-2)|0;box.field4=(image.field4-2)|0;box.field8=(image.field8+2)|0;box.fieldc=(image.fieldc+2)|0;
  handle.field0=box.field0;handle.field4=(box.field4-0x20)|0;handle.field8=(box.field0+0x32)|0;handle.fieldc=box.field4;
  setFlag(actor,0x3667,0);const u=unite(box,handle);v(actor,0x2c,u);v(actor,0x22c,handle);setFlag(actor,0x3667,1);void s;}
 // 10017d60: the union (min left/top, max right/bottom) in place.
 function unite(to,from){to.field0=Math.min(from.field0,to.field0);to.field4=Math.min(from.field4,to.field4);to.field8=Math.max(from.field8,to.field8);to.fieldc=Math.max(from.fieldc,to.fieldc);return to;}
 // 10009410(name, unused): the names become the Editor's +f88 (10018b80); the old filmstrips are deleted and one
 // filmstrip per name is loaded (LoadBMP(name, 0, 1, 0)); the image rectangle is the last one's bounds at the
 // interaction's draw rectangle.
 function load(actor){return automatic(actor,0x48,(h,frame)=>{const module=actor.execution.field0.module;
  assignStrings(names(actor),vector(editorOf(actor),0xf88));const f=films(actor);deleteFilms(f.field0,f.field4);f.field4=0;
  for(let i=0;i<names(actor).field4;i++){const strip=newFilm(module),name=strings.row(names(actor).field0,i).field0;use('loadNativeEditorBitmap4361b0',(...a)=>film().load(...a),strip,name,0,1,0);heap(strip).bytes(strip,0x112,2).fill(0);appendFilm(films(actor),strip);}
  if(films(actor).field4<1)fail('a loaded filmstrip (10009410 reads the last one at index -1)');
  const b=filmBounds(lastFilm(actor),rect(frame,0x38,16)),io=callOutline(owner(actor),0x28),image=rect(actor,0x3c60);
  image.field0=(b.field0+io.field0)|0;image.field4=(b.field4+io.field4)|0;image.field8=(b.field8+io.field0)|0;image.fieldc=(b.fieldc+io.field4)|0;
  const r=rect(frame,8,16);copy(r,image);v(actor,0x2c,r);copy(image,r);placeHandle(actor,frame,0x18);
 });}
 // +2d8 10009660(istream, flag): the image rectangle (then +2c), +3c7c and the names; with flag 1 (the Editor) a
 // filmstrip per name (CheckForValidBitmap(name, 1, 0); a failure drops every name); then the embedded bitmaps,
 // which only flag 0 (a custom scene) loads (LoadBMP(XMemory, 0, 1, 0)); +3c94 is the last index.
 function streamIn(actor,input,flag,readStrings){return automatic(actor,0x30,(h,frame)=>{const module=actor.execution.field0.module,rd=(o,b,n)=>call('readNativePetSaveStream',input,b,n),image=rect(actor,0x3c60);
  rd(0,h.bytes(actor,0x3c60,16),16);v(actor,0x2c,image);rd(0,h.bytes(actor,0x3c7c,4),4);
  const count=h.bytes(frame,4,4);rd(0,count,4);readStrings(names(actor),new DataView(count.buffer,count.byteOffset,4).getInt32(0,true));
  const f=films(actor);deleteFilms(f.field0,f.field4);f.field4=0;
  if(byte(flag))for(let i=0;i<names(actor).field4;i++){const name=strings.row(names(actor).field0,i).field0;
   if(check(actor,name,1,0)!==0){const n=names(actor);for(let j=0;j<n.field4;j++){const row=strings.row(n.field0,j);if(!nil(row.field0)){free(row.field0);row.field0=null;}}n.field4=0;break;} //10019010(0) per row
   const strip=newFilm(module);use('loadNativeEditorBitmap4361b0',(...a)=>film().load(...a),strip,name,0,1,0);heap(strip).bytes(strip,0x112,2).fill(0);appendFilm(films(actor),strip);}
  const embedded=h.bytes(frame,8,4);rd(0,embedded,4);const n=new DataView(embedded.buffer,embedded.byteOffset,4).getInt32(0,true);
  for(let i=0;i<n;i++){const memory=rawMemory.construct(nativeMemoryStorage(h.bytes(frame,0x10,0x20)),null);
   try{createNativeEditorMenuIcon(world).streamMemory(memory,input); //XMemory::StreamIn 4428d0
    if(!byte(flag)){const strip=newFilm(module);use('loadNativeEditorBitmapMemory436380',(...a)=>film().loadMemory(...a),strip,memory,0,1,0);heap(strip).bytes(strip,0x112,2).fill(0);appendFilm(films(actor),strip);}}
   finally{memoryDestruction.destroy(memory);}}
  set(actor,0x3c94,(films(actor).field4-1)|0);
 });}
 // The saved rectangle: the image rectangle recomputed from the draw rectangle while the handle is placed (+3667),
 // otherwise the draw rectangle.
 function savedRect(actor,frame,at){const r=v(actor,0x28),out=rect(frame,at,16);let left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc;
  if(flag(actor,0x3667)){left=(left+2)|0;top=(top+0x22)|0;const b=filmBounds(lastFilm(actor),rect(frame,at+0x10,16));right=(b.field8-b.field0+left)|0;const c=filmBounds(lastFilm(actor),rect(frame,at+0x10,16));bottom=(c.fieldc-c.field4+top)|0;}
  out.field0=left;out.field4=top;out.field8=right;out.fieldc=bottom;return out;}
 // +2dc 10009970(ostream, flag): the rectangle, +3c7c, the names (mystring::StreamOut); then flag 1 writes 0 and
 // flag 0 the count and each embedded file (CheckForValidBitmap(name, 1, 1) is ignored, XLoadFromFile, StreamOut).
 function streamOut(actor,out,flagValue,writeString){return automatic(actor,0x40,(h,frame)=>{const r=savedRect(actor,frame,0);
  out.write(h.bytes(frame,0,16),16);out.write(h.bytes(actor,0x3c7c,4),4);out.write(h.bytes(actor,0x3c74,4),4);
  for(let i=0;i<names(actor).field4;i++)writeString(out,strings.row(names(actor).field0,i).field0);
  const int32=x=>{const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,x|0,true);return b;};
  if(byte(flagValue)){out.write(int32(0),4);return;}
  out.write(int32(names(actor).field4),4);
  for(let i=0;i<names(actor).field4;i++){const name=strings.row(names(actor).field0,i).field0;check(actor,name,1,1);const memory=rawMemory.construct(nativeMemoryStorage(h.bytes(frame,0x20,0x20)),null);
   try{use('loadNativeEditorEmbeddedFile441ce0',(m,p,mode,f,t)=>createNativeMemoryLoading(world).load(m,p,mode,f,t),memory,name,'rb',0,1);streamOutMemory(memory,out);}finally{memoryDestruction.destroy(memory);}}
});}
 // +74 1000a240(clip, area, port): outside page 15 the current filmstrip at the area; on page 15 a 2-pixel frame
 // (0xf9 when the interaction is selected, otherwise 0xf4) around the image box, the last filmstrip inset by 2 and
 // the 50x32 handle (0xfb) clipped to the clip rectangle, the frame and handle only while not grabbed.
 function draw(actor,clip,area,port){const interaction=owner(actor),color=get(interaction,0x3cd8);
  if(page(actor)!==15){const f=films(actor),strip=ptr(f.field0,get(actor,0x3c94)*4);return use('drawNativeEditorBitmap435540',(...a)=>film().draw(...a),strip,view(strip,0x112,2).getInt16(0,true),port,area,clip,color);}
  return automatic(actor,0x30,(h,frame)=>{const inner=rect(frame,0x10,16),box=rect(frame,0x20,16),handle=rect(frame,0,16);
   inner.field0=area.field0;inner.field4=(area.field4+0x20)|0;inner.field8=area.field8;inner.fieldc=area.fieldc;copy(box,inner);
   inner.field0=(inner.field0+2)|0;inner.field4=(inner.field4+2)|0;inner.field8=(inner.field8-2)|0;inner.fieldc=(inner.fieldc-2)|0; //10017ca0(-2,-2)
   handle.field0=area.field0;handle.field4=area.field4;handle.field8=(area.field0+0x32)|0;handle.fieldc=(area.field4+0x20)|0;
   if(!(handle.field0>=clip.field8||handle.field4>=clip.fieldc||handle.field8<=clip.field0||handle.fieldc<=clip.field4)){handle.field0=Math.max(handle.field0,clip.field0);handle.field4=Math.max(handle.field4,clip.field4);handle.field8=Math.min(handle.field8,clip.field8);handle.fieldc=Math.min(handle.fieldc,clip.fieldc);}else{handle.field0=0;handle.field4=0;handle.field8=0;handle.fieldc=0;} //10017db0
   if(box.field0<=box.field8&&box.field4<=box.fieldc&&nil(v(actor,0x21c)))frameRect(port,box,byte(flag(interaction,0x3cb4))?0xf9:0xf4,2);
   if(inner.field0<=inner.field8&&inner.field4<=inner.fieldc){const strip=lastFilm(actor);use('drawNativeEditorBitmap435540',(...a)=>film().draw(...a),strip,view(strip,0x112,2).getInt16(0,true),port,inner,clip,color);}
   if(handle.field0<=handle.field8&&handle.field4<=handle.fieldc&&nil(v(actor,0x21c))){const table=record(port,0,4,[0]).field0;invokeNativeFramePublicationVirtual(world,port,table,0x18,handle,0xfb);}
  });}
 // XDrawPort::XFrameRect 43ed40(rect, colour, width) on an offscreen port (+4 clear): GDI Rectangle on the shared
 // memory DC 6626b8 holding the port's bitmap (+9c), with a PS_SOLID pen of the palette colour (RGBQUAD 662cd8) and
 // NULL_BRUSH, on (left+w/2, top+w/2, right-w/2+1, bottom-w/2+1) offset by the port origin (+c, +10). The width-2
 // footprint, measured with Windows 11 GDI on a 24-bit DIB section for GDI rectangles of at least 2 by 2: columns
 // gl-1..gr-1 of rows gt-1, gt, gb-2 and gb-1, and rows gt-1..gb-1 of columns gl-1, gl, gr-2 and gr-1 (gl..gb the GDI
 // rectangle). Thinner rectangles draw less and are an explicit boundary, as is a screen port (+4 set: the window DC).
 function frameRect(port,r,index,width){const p=record(port,0,0xa0,[0x94]);if(byte(p.flag4))fail('XFrameRect on a screen port (43ed40 draws into the window DC)');if(width!==2)fail('the measured width-2 XFrameRect footprint');
  if(world.frameNativeEditorRect43ed40!==undefined)return call('frameNativeEditorRect43ed40',port,r,index,width);
  const palette=bytes(world.global662cd8??call('getNativeBitmapDibPalette')),bgr=[palette[index*4],palette[index*4+1],palette[index*4+2]];
  const half=width>>1,left=(r.field0+half+p.fieldc)|0,top=(r.field4+half+p.field10)|0,right=(r.field8-half+p.fieldc+1)|0,bottom=(r.fieldc-half+p.field10+1)|0;
  const pixels=bytes(p.field94),pitch=p.field1c,w=p.field14,hgt=p.field18;
  if(((right-left)|0)<2||((bottom-top)|0)<2)fail('a GDI rectangle of at least 2 by 2 for the measured XFrameRect footprint');
  const dot=(x,y)=>{if(x<0||y<0||x>=w||y>=hgt)return;const o=(hgt-1-y)*pitch+x*3;pixels[o]=bgr[0];pixels[o+1]=bgr[1];pixels[o+2]=bgr[2];};
  for(let x=left-1;x<=right-1;x++){dot(x,top-1);dot(x,top);dot(x,bottom-2);dot(x,bottom-1);}
  for(let y=top-1;y<=bottom-1;y++){dot(left-1,y);dot(left,y);dot(right-2,y);dot(right-1,y);}
 }
 // +2e0 10009270: MoveAlpoToHere(-1), +4c(1), +3b6c and +3b78.
 function show(actor){const s=actor.execution;createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1);v(actor,0x4c,1);s.field3b6c=-90000;s.flag3b78=1;}
 // +2e4 100092a0: RemAlpo.
 const hide=actor=>createNativeAlpoDestruction(world).unregister(actor);
 // 10009e70: off page 15 a running counter (+3c98 >= 0) steps the filmstrip every (100 - rate) / 5 updates by
 // +3c84. Past either end it stops (+3c98 -1); before the first it hides; past the last it holds the last and, for
 // Play Animation Once (+3cc4 2), hides. The draw rectangle is the filmstrip's bounds centred on the draw point.
 function step(actor){return automatic(actor,0x20,(h,frame)=>{
  if(page(actor)===15){set(actor,0x3c98,-1);return;}
  const counter=get(actor,0x3c98);if(counter<0)return;const next=(counter+1)|0;set(actor,0x3c98,next);
  if(next<Math.trunc(((100-get(actor,0x3c7c))|0)/5))return;
  let index=(get(actor,0x3c94)+get(actor,0x3c84))|0;set(actor,0x3c98,0);set(actor,0x3c94,index);
  if(index<0||index>=films(actor).field4){set(actor,0x3c98,-1);if(index<0){set(actor,0x3c94,0);v(actor,0x2e4);}
   if(get(actor,0x3c94)>=films(actor).field4){set(actor,0x3c94,(films(actor).field4-1)|0);if(get(owner(actor),0x3cc4)===2)v(actor,0x2e4);}}
  const strip=ptr(films(actor).field0,get(actor,0x3c94)*4),b=filmBounds(strip,rect(frame,0,16)),r=rect(frame,0x10,16);copy(r,b);
  const point=v(actor,0x34,rect(frame,0,8)),cx=point.field0,cy=point.field4,mx=((r.field0+r.field8)-((r.field0+r.field8)>>31))>>1,my=((r.field4+r.fieldc)-((r.field4+r.fieldc)>>31))>>1,dx=(cx-mx)|0,dy=(cy-my)|0;
  r.field0=(r.field0+dx)|0;r.field8=(r.field8+dx)|0;r.field4=(r.field4+dy)|0;r.fieldc=(r.fieldc+dy)|0;v(actor,0x2c,r);
 });}
 // 10009c90 (HideSprite's Sprite_BMP branch): while the handle is placed, the current filmstrip is centred on the
 // image rectangle (from the draw rectangle +2/+0x22 and the last filmstrip's size), +3c94 moves to the last one
 // when it is nonzero, and the handle is removed (+3667 clear).
 function reset(actor){if(!flag(actor,0x3667))return;return automatic(actor,0x30,(h,frame)=>{
  const d=v(actor,0x28),left=(d.field0+2)|0,top=(d.field4+0x22)|0,last=filmBounds(lastFilm(actor),rect(frame,0,16)),right=(last.field8-last.field0+left)|0,lastAgain=filmBounds(lastFilm(actor),rect(frame,0,16)),bottom=(lastAgain.fieldc-lastAgain.field4+top)|0;
  if(get(actor,0x3c94)!==0)set(actor,0x3c94,(films(actor).field4-1)|0);
  const r=filmBounds(ptr(films(actor).field0,get(actor,0x3c94)*4),rect(frame,0x10,16)),half=x=>((x-(x>>31))|0)>>1,dx=(half((right+left)|0)-half((r.field0+r.field8)|0))|0,dy=(half((bottom+top)|0)-half((r.fieldc+r.field4)|0))|0;
  r.field0=(r.field0+dx)|0;r.field4=(r.field4+dy)|0;r.field8=(r.field8+dx)|0;r.fieldc=(r.fieldc+dy)|0;v(actor,0x2c,r);setFlag(actor,0x3667,0);});}
 // 10009de0 (a press in an interaction outside page 15): a sprite in a host stops (+3c84 -1); otherwise it is shown
 // from the first frame at the image rectangle; then one step.
 function activate(actor){if(page(actor)===15)return;set(actor,0x3c98,0x65);
  if(!nil(world.getNativeEditorObjectHostName4a6de0===undefined?ptr(actor,0x3b64):call('getNativeEditorObjectHostName4a6de0',actor))){set(actor,0x3c84,-1);set(actor,0x3c98,0x65);return step(actor);}
  set(actor,0x3c84,1);set(actor,0x3c94,-1);v(actor,0x2e0);v(actor,0x2c,rect(actor,0x3c60));step(actor);}
 // Host+8 1000a000: AlpoSprite::RunUpdate, then a press (+1d0) keeps the update depth, a release (+1d4) moves the
 // handle to the drop point and the image rectangle under it; then the frame step. The diagnostics draw rand.
 function hostUpdate(actor,runAlpoUpdate){runAlpoUpdate();const s=actor.execution,mod=(a,b)=>{if(b===0)fail('nonzero native IDIV divisor');return a%b;},randomPoint=r=>{const left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc;if(right!==0)mod(call('nextRandom')>>2,(right-left)|0);if(bottom!==0)mod(call('nextRandom')>>2,(bottom-top)|0);};
  if(byte(v(actor,0x1d0))){s.field3b6c=-90000;s.flag3b78=1;diagnostic();const o=owner(actor);if(!nil(o))randomPoint(callOutline(o,0x28));}
  if(byte(v(actor,0x1d4))){diagnostic();const o=owner(actor);if(!nil(o))randomPoint(callOutline(o,0x28));
   automatic(actor,0x34,(h,frame)=>{const d=v(actor,0x28),handle=rect(frame,0x10,16);handle.field0=d.field0;handle.field4=d.field4;handle.field8=(d.field0+0x32)|0;handle.fieldc=(d.field4+0x20)|0;v(actor,0x22c,handle);v(actor,0x4c,1);
    const r=v(actor,0x28);let left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc;
    if(flag(actor,0x3667)){left=(left+2)|0;top=(top+0x22)|0;const b=filmBounds(lastFilm(actor),rect(frame,0x20,16));right=(b.field8-b.field0+left)|0;const c=filmBounds(lastFilm(actor),rect(frame,0x20,16));bottom=(c.fieldc-c.field4+top)|0;}
    const image=rect(actor,0x3c60);image.field0=left;image.field8=right;image.field4=top;image.fieldc=bottom;});}
  step(actor);}
 // Sprite_BMP virtuals: its own bodies, then the AlpoSprite ones it inherits.
 function invoke(actor,table,slot,...args){actor=actorOf(actor);const s=actor.execution;
  if(slot===0)return deleteActor(actor,...args);
  if(slot===0x74)return draw(actor,...args);
  if(slot===0x188)return 0xd1;if(slot===0x1e4)return 1;
  if(slot===0x2d8)return streamIn(actor,...args);if(slot===0x2dc)return streamOut(actor,...args);
  if(slot===0x2e0)return show(actor);if(slot===0x2e4)return hide(actor);
  if(slot===0x28||slot===0x228||slot===0x22c||slot===0x208)return createNativeAlpoDrawPointVirtual(actor,slot,...args);
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args); //4a8040
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args); //4a7d00
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args); //4207b0
  if(slot===0x34){const out=args[0],mid=(a,b)=>{const x=(a+b)|0;return((x-(x>>31))|0)>>1;};out.field0=mid(s.field148,s.field140);out.field4=mid(s.field144,s.field14c);return out;} //48d490
  if(slot===0x180)return s.field366c; //4206a0
  if(slot===0x21c)return s.field3c38; //420960
  if(slot===0x1d0)return !nil(s.field3c38)&&nil(s.field3c48)?1:0; //420710
  if(slot===0x1d4)return nil(s.field3c38)&&!nil(s.field3c48)?1:0; //420740
  if(slot===0x160)return s.flag3665; //420620
  if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);return createNativeFrameReference(actor,world).advanceToNextBallState(true);} //ScriptSprite::SetClean 47e770, then +120(1)
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  return call('invokeUnknownNativeEditorBitmapVirtual',actor,table,slot,...args);}
 function createNativeAlpoDrawPointVirtual(actor,slot,...args){const s=actor.execution;
  if(slot===0x28)return record(actor,0x140,16); //420c10
  if(slot===0x208)return createNativeAlpoDrawPoint(actor,world).clip();
  const grab=record(actor,0x3bb0,16);
  if(slot===0x228)return grab.field0||grab.field8||grab.field4||grab.fieldc?grab:record(actor,0x140,16); //420970
  copy(grab,args[0]);void s;return grab;} //4209a0

 // ---- Browse 10013cb0(hwnd): frame 0x5cc (multiple +3, temporary mystring +4, row +8, an unused PetzNew(1)
 // string +c, OFN +18, filter tail +64, title +98, lpstrFile +cc, filter +2cc, initial directory +3cc).
 function* browseTask(area,hwnd){return yield* automaticTask(area,0x5cc,function*(h,frame){
  const fv=createNativeHeapRecordViews(h,frame);for(const o of[4,0xc,0x18+4,0x18+8])fv.pointers.add(o);const temp=fv.record(4,4),unused=fv.record(0xc,4);
  const file=h.bytes(frame,0xcc,0x200),initial=h.bytes(frame,0x3cc,0x200),filter=h.bytes(frame,0x2cc,0x100),title=h.bytes(frame,0x98,0x32),tail=h.bytes(frame,0x64,0x32);
  const module=area.field0.module,staticBytes=(r,n)=>call('getNativeEditorModuleStaticBytes',module,r,n),empty=staticBytes(0x24f50,1);
  file.fill(0);file[0]=empty[0];initial.fill(0);initial[0]=empty[0];tail.fill(0);tail.set(staticBytes(0x24e54,10));let multiple=0;h.bytes(frame,3,1)[0]=0;
  unused.field0=allocate(1);bytes(unused.field0)[0]=0;
  try{
   const loadText=world.loadStringA;captured(loadText,'LoadStringA',shell().field518,0x2046,title,0x32);captured(loadText,'captured LoadStringA',shell().field518,0x2047,filter,0x100);
   strings.assignText(record(area,0xf48,4,[0]),empty); //+f48 = ""
   filter.set(tail,length(filter)); //the 0x2047 text, then "\0*.bmp;\0\0" from 10024e54
   const f88=vector(area,0xf88);for(let i=0;i<f88.field4;i++){const row=strings.row(f88.field0,i);if(!nil(row.field0)){free(row.field0);row.field0=null;}}f88.field4=0; //10018cc0
   const hint=record(area,0x1004,4,[0]);strings.assignText(hint,empty);
   let initialName=null,hintId=null;const pageNumber=get(area,0xdd4);
   if(pageNumber===1){initialName=ptr(area,0xce8);hintId=0x2050;}
   else if(pageNumber===18){initialName=ptr(area,0xd40);hintId=0x2052;}
   else if(pageNumber===14){const path=castOutline(area,'path');if(get(path,0x3cd0)!==0)initialName=strings.row(ptr(path,0x3ccc),0).field0;multiple=1;hintId=0x2051;}
   else if(pageNumber===15){const interaction=castOutline(area,'interaction'),bmp=ptr(interaction,0x3cc8);if(!nil(bmp))initialName=strings.row(ptr(bmp,0x3c70),0).field0;multiple=1;hintId=0x2051;}
   h.bytes(frame,3,1)[0]=multiple;
   if(hintId!==null)loadString(area,hint,hintId); //mystring::Load(id, 0)
   if(!nil(initialName)&&bytes(initialName)[0]!==0){initial.set(bytes(initialName).subarray(0,length(initialName)+1));const cut=text(initial).lastIndexOf('\\');if(cut<0)fail('a backslash in the initial name (10013f40 writes through strrchr)');initial[cut]=0;}
   else{const root=ansi(text(shell().field38));initial.set(root);initial.set(staticBytes(0x24e38,28),root.length-1);} //Shell+38, then ".\resource\Playscene Editor"
   h.bytes(frame,0x18,0x4c).fill(0);const ofn=fv.record(0x18,0x4c),flags=multiple?0x81a6e:0x8186e;ofn.field0=0x4c;ofn.field4=hwnd;ofn.field8=shell().field518;ofn.field44=0x100170c0;ofn.field48=0xfa;ofn.field34=flags;
   const filterText=String.fromCharCode(...filter.subarray(0,filter.indexOf(0)+1+filter.subarray(filter.indexOf(0)+1).indexOf(0)+1)),dir=text(initial);
   const chosen=yield Object.freeze({kind:'open-file',owner:'editor',title:text(title),filter:filterText,initialDirectory:dir,initialFile:'',defaultExtension:null,flags,maxFile:0x200,multiple:Boolean(multiple),hook:0x100170c0,template:0xfa,module:shell().field518,parent:hwnd});
   if(chosen===null||chosen===undefined||(Array.isArray(chosen)&&chosen.length===0))return finish();
   const paths=(Array.isArray(chosen)?chosen:[chosen]).map(p=>typeof p==='string'?p:text(p));if(!multiple&&paths.length!==1)fail('one chosen file');
   // lpstrFile: one full path, or with several the directory, then each name (the explorer multiple-selection list).
   const cut=paths[0].lastIndexOf('\\');if(cut<0)fail('a chosen path with a directory');const directory=paths[0].slice(0,cut);
   if(paths.some(p=>p.lastIndexOf('\\')!==cut||p.slice(0,cut).toLowerCase()!==directory.toLowerCase()))fail('chosen files in one directory');
   const list=paths.length===1?ansi(paths[0]):Uint8Array.from(directory+'\0'+paths.map(p=>p.slice(cut+1)).join('\0')+'\0\0',c=>c.charCodeAt(0));if(list.length>0x200)fail('a chosen list within nMaxFile');file.fill(0);file.set(list);
   diagnostic(); //+f88 is the hook's (10014500)
   if(multiple){
    if(f88.field4===1)strings.assignText(strings.row(f88.field0,0),file);
    else for(let i=0;i<f88.field4;i++){owned.constructString(temp,file);strings.appendText(temp,staticBytes(0x24e28,2));strings.appendText(temp,strings.row(f88.field0,i).field0);strings.assign(strings.row(f88.field0,i),temp);free(temp.field0);temp.field0=null;}
    for(let i=0;i<f88.field4;i++)if(check(area,strings.row(f88.field0,i).field0,1,0)!==0)return finish();
   }else if(check(area,file,1,0)!==0)return finish();
   if(pageNumber===1){strings.assignText(record(area,0xce8,4,[0]),file);use('updateNativeEditorBackdrop1000f300',(a,force)=>createNativeEditorBackdrop(world).update(a,force),area,0);diagnostic();} //Area+9c is 1000f2f0
   else if(pageNumber===14){const path=castOutline(area,'path');set(path,0x3cf4,0);callOutline(path,0x2f8,1);const sprite=ptr(path,0x3cf0);if(!nil(sprite)){callOutline(sprite,0,1);put(path,0x3cf0,null);} //its +0(1), 10005680
    assignStrings(vector(path,0x3ccc),vector(ptr(path,0x3cbc),0xf88));}
   else if(pageNumber===15){const interaction=castOutline(area,'interaction');if(nil(ptr(interaction,0x3cc8))){put(interaction,0x3cc8,create(interaction,1));callOutline(interaction,0x2f8,1);}
    load(actorOf(ptr(interaction,0x3cc8)));if(films(ptr(interaction,0x3cc8)).field4<2&&get(interaction,0x3cc4)===2)set(interaction,0x3cc4,1);}
   else if(pageNumber===18){strings.assignText(record(area,0xd40,4,[0]),file);loadIconPreview(area,hwnd);createNativeEditorTimer(world).invalidateControl(area,hwnd,0x55f,0);}
   call('setDlgItemTextA',hwnd,0x55e,file);
   return finish();
  }catch(e){if(native(e))free(unused.field0);throw e;}
  function finish(){free(unused.field0);unused.field0=null;return 0;}
 });}
 // mystring::Load 491410(id, 0): LoadStringA(Shell+518, id, buffer, 0x200) in its own 0x204 frame; a nonzero count replaces the text.
 function loadString(area,out,id){automatic(area,0x204,(h,raw)=>{const buffer=h.bytes(raw,4,0x200),n=call('loadStringA',shell().field518,id,buffer,0x200);set(raw,0,n);if(n>0)strings.assignText(out,buffer);});}
 // __RTDynamicCast(Editor +f74, Sprite_Outline -> Sprite_Path/Sprite_Interaction): the original dereferences the result.
 function castOutline(area,kind){const p=ptr(area,0xf74);if(nil(p)||nativeEditorOutlineKind(actorOf(p).execution.field0)!==kind)fail(`a ${kind} at Editor +f74 (Browse dereferences the cast)`);return p;}
 const callOutline=(p,slot,...a)=>{const actor=actorOf(p);return createNativeEditorOutline(world).invoke(actor,actor.execution.field0,slot,...a);};
 // ---- Import Icon (page 18)
 // 10012420(hwnd): the old preview (+d3c) through its +0(1); an icon name (+d40) that fails CheckForValidBitmap(name, 1, 0)
 // becomes "" and the preview control 0x55f is invalidated (false); otherwise a Petz5Filmstrip with the Editor's tables loads
 // it (LoadBMP(name, 0, 1, 1)), shows frame 0, and +de0/+de4 keep the left and top of its bounds (true).
 function loadIconPreview(area,hwnd){return automatic(area,0x10,(h,frame)=>{const old=ptr(area,0xd3c);if(!nil(old)){deleteFilm(old);put(area,0xd3c,null);}
  const name=ptr(area,0xd40);if(bytes(name)[0]===0)return 1;
  if(check(area,name,1,0)!==0){strings.assignText(record(area,0xd40,4,[0]),call('getNativeEditorModuleStaticBytes',area.field0.module,0x24f50,1));createNativeEditorTimer(world).invalidateControl(area,hwnd,0x55f,0);return 0;}
  const strip=newFilm(area.field0.module);put(area,0xd3c,strip);use('loadNativeEditorBitmap4361b0',(...a)=>film().load(...a),strip,ptr(area,0xd40),0,1,1);heap(strip).bytes(strip,0x112,2).fill(0);
  const b=filmBounds(ptr(area,0xd3c),rect(frame,0,16));set(area,0xde0,b.field0);set(area,0xde4,b.field4);return 1;});}
 // The page-18 arm of the page setup 10011780 (10011bea): 10012420(hwnd), then a non-empty icon name in control 0x55e.
 function initializeIconPage(area,hwnd){loadIconPreview(area,hwnd);const name=ptr(area,0xd40);if(bytes(name)[0]!==0)call('setDlgItemTextA',hwnd,0x55e,name);}
 // Copy From Background (page 18, 0x4fc, 10016990): the icon name becomes the backdrop's (mystring::operator= 491240,
 // +d40 = +ce8); a non-empty name is shown in 0x55e of the page; the preview reloads (10012420(Editor +f60)) and its
 // control is invalidated (10013630(+f60, 0x55f, 0)). The saved icon is then the backdrop shrunk to 32x32 (1000d742).
 function copyIconFromBackground(area,hwnd){strings.assign(record(area,0xd40,4,[0]),record(area,0xce8,4,[0]));const name=ptr(area,0xd40);if(bytes(name)[0]!==0)call('setDlgItemTextA',hwnd,0x55e,name);
  loadIconPreview(area,ptr(area,0xf60));createNativeEditorTimer(world).invalidateControl(area,ptr(area,0xf60),0x55f,0);}
 // ---- Pages 5 and 6: the footprint (0x4da, +c84) and hole (0x4e5, +c88) previews
 // sprintf with the one conversion these formats hold (%c of a char, %s of a string).
 function format(out,f,arg){let at=0;for(let i=0;f[i]!==0;i++){if(f[i]!==0x25){out[at++]=f[i];continue;}const c=f[++i];
  if(c===0x63)out[at++]=arg&255;else if(c===0x73){for(let j=0;arg[j]!==0;j++)out[at++]=arg[j];}else fail('a %c or %s sprintf conversion');}out[at]=0;}
 // 100130d0(hwnd, id, unused, force) in its 0x260 frame: CB_GETCURSEL of the combo becomes +c84 (0x4da) or +c88 (0x4e5); a
 // hole turned on or changed pushes event 0x35 to every pet (the footprint and "turned off" rows are only diagnostics,
 // 10001810 RET). On its own page (5 or 6), when the value changed or force is set: the old preview (+d3c) through its
 // +0(1); the letter of the value (footprints 24d54 " CDSW ", holes 24d30 " SDG ") gives "<letter>1" and the path
 // \Art\Sprites\Foot\Foot_<..>.spr or \Art\Sprites\Hole\Hole_<..>.spr, loaded into a new filmstrip with the Editor's
 // tables (LoadFilmstrip 434c40, its result unused) at frame 0, whose bounds' left and top are kept in +de0/+de4; a zero
 // letter loads nothing. Then the preview control 0x55f is invalidated with erase.
 function selectSprite(area,hwnd,id,force){id&=65535;if(id!==0x4da&&id!==0x4e5)return;const foot=id===0x4da,field=foot?0xc84:0xc88;
  return automatic(area,0x260,(h,frame)=>{const old=get(area,field),selected=call('sendDlgItemMessageA',hwnd,id,0x147,0,0)|0;set(area,field,selected);diagnostic();
   if(!foot&&selected!==0&&old!==selected){const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'),empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
    if(world.notifyNativeEditorEvent4cefd0===undefined)createNativeAlpoDestruction(world).notify(0x35,empty,cursor,0);else call('notifyNativeEditorEvent4cefd0',0x35,empty,cursor,0);}
   if(get(area,0xdd4)!==(foot?5:6))return;if(old===get(area,field)&&!byte(force))return;
   const module=area.field0.module,staticBytes=(r,n)=>call('getNativeEditorModuleStaticBytes',module,r,n),path=h.bytes(frame,foot?0x160:0x60,0x100);path.fill(0);path[0]=staticBytes(0x24f50,1)[0];
   const old3c=ptr(area,0xd3c);if(!nil(old3c)){deleteFilm(old3c);put(area,0xd3c,null);}
   h.bytes(frame,0,foot?6:5).set(staticBytes(foot?0x24d54:0x24d30,foot?6:5));const index=get(area,field);if(index<0||index>=0x260)fail('a combo value inside the 100130d0 frame (it indexes the letter table on the stack)');
   const letter=h.bytes(frame,index,1)[0];
   if(letter!==0){const name=h.bytes(frame,foot?0x24:8,0x1c);format(name,staticBytes(0x24d2c,4),letter);format(path,staticBytes(foot?0x24de8:0x24e08,0x1e),name);
    const strip=newFilm(module);put(frame,0,strip);put(area,0xd3c,strip);use('loadNativeEditorFilmstrip434c40',(f,p)=>createNativeFilmstripLoading(world).load(f,p),strip,path);heap(strip).bytes(strip,0x112,2).fill(0);
    const b=filmBounds(strip,rect(frame,foot?0x40:0x50,16));set(area,0xde0,b.field0);set(area,0xde4,b.field4);}
   createNativeEditorTimer(world).invalidateControl(area,hwnd,0x55f,1);});}
 // The page-5 (10011931) and page-6 (10011998) arms of the page setup 10011780: +dd8 1 and +ddc 0 (the timer's step and
 // counter), the combo's rows (CB_ADDSTRING: the five +fc8 footprint names or the four +fd4 hole names), CB_SETCURSEL of
 // +c84 or +c88, then 100130d0(hwnd, id, 0, 1). Page 11 runs both arms (id 0x4da, then 0x4e5).
 function initializeSpritePage(area,hwnd,id=get(area,0xdd4)===5?0x4da:0x4e5){const foot=id===0x4da,names=ptr(area,foot?0xfc8:0xfd4);set(area,0xdd8,1);set(area,0xddc,0);
  for(let i=0;i<(foot?5:4);i++)call('sendDlgItemMessageA',hwnd,id,0x143,0,heap(names).readPointer(names,i*4));
  call('sendDlgItemMessageA',hwnd,id,0x14e,get(area,foot?0xc84:0xc88),0);selectSprite(area,hwnd,id,1);}
 // The sprite branch of the paint (10013aaa, pages 5 and 6): frame 0's bounds (435080) are centred in the control
 // (10017b20, 100185a0) and the shown frame keeps its offset from frame 0's left and top (+de0, +de4); it is drawn
 // (DrawFilmstripImage 435540, 0xfd) unless its index was negative (the timer's pause, drawn as frame 0's empty box).
 function paintSprite(area,strip,port,raw,index,low,b,fill){const dx=(b.field0-get(area,0xde0))|0,dy=(b.field4-get(area,0xde4))|0,first=use('getNativeEditorFilmBounds435080',(s,o,i)=>createNativeFilmstripFrames(world).rectangle(s,o,i),strip,rect(raw,0x30,16),0);
  const half=x=>((x-(x>>31))|0)>>1,from=record(raw,0x50,8),to=record(raw,0x60,8),delta=record(raw,0xb8,8);
  from.field0=half((first.field0+first.field8)|0);from.field4=half((first.field4+first.fieldc)|0);to.field0=half((fill.field0+fill.field8)|0);to.field4=half((fill.field4+fill.fieldc)|0);
  delta.field0=(to.field0-from.field0)|0;delta.field4=(to.field4-from.field4)|0;first.field0=(first.field0+delta.field0)|0;first.field4=(first.field4+delta.field4)|0;first.field8=(first.field8+delta.field0)|0;first.fieldc=(first.fieldc+delta.field4)|0;
  const width=(b.field8-b.field0)|0,height=(b.fieldc-b.field4)|0;b.field0=(first.field0+dx)|0;b.field4=(first.field4+dy)|0;b.field8=(width+first.field0+dx)|0;b.fieldc=(height+first.field4+dy)|0;
  if(!low)use('drawNativeEditorBitmap435540',(...a)=>film().draw(...a),strip,index,port,b,b,0xfd);}
 // The preview branch of the dialog's WM_PAINT (100138f0..10013cad), in its 0xc0 frame: the clamped current frame of +d3c;
 // the preview control 0x55f is filled with 0xe7 in the Editor's draw port (+f24, hi-colour for a deep bitmap); on page 18 the
 // icon is drawn scaled into the whole control (DrawBitmapScaled, -1, 1) -- its bounds, cut to 32x32 when larger, are centred
 // and unused; pages 5 and 6 draw their sprite frame (paintSprite); then the port is copied to the control (BitBlt SRCCOPY)
 // and the paint ends.
 function paintPreview(area,hwnd,raw,paintStruct){const h=heap(area),f=(o,n=16)=>rect(raw,o,n),ps=paintStruct??fail('the PAINTSTRUCT BeginPaint filled (+78)'),strip=ptr(area,0xd3c),port=ptr(area,0xf24);
  const client=f(0x40),point=f(0x58,8);point.field0=0;point.field4=0;
  call('getClientRect',call('getDlgItem',hwnd,0x55f),h.bytes(raw,0x40,16));
  let index=view(strip,0x112,2).getInt16(0,true),low=false;h.bytes(raw,3,1)[0]=0;const count=createNativeEditorTimer(world).frameCount(strip);if(index>=count)index=(count-1)|0;if(((index<<16)>>16)<0){index=0;low=true;h.bytes(raw,3,1)[0]=1;}set(raw,0x14,index);
  const b=createNativeFilmstripFrames(world).rectangle(strip,f(4),index),fill=f(0x20);fill.field0=0;fill.field4=0;fill.field8=(client.field8-client.field0)|0;fill.fieldc=(client.fieldc-client.field4)|0;
  const deep=createNativeEditorBitmap(world).depth(strip,0)>8;createNativeEditorAreaExit(world).enableHiColor(port,deep?1:0);invokeNativeFramePublicationVirtual(world,port,record(port,0,4,[0]).field0,0x18,fill,0xe7);
  if(get(area,0xdd4)!==18)paintSprite(area,strip,port,raw,index,low,b,fill);
  else{if(((b.field8-b.field0)|0)>0x20||((b.fieldc-b.field4)|0)>0x20){b.field0=0;b.field4=0;b.field8=0x20;b.fieldc=0x20;}
   const half=x=>((x-(x>>31))|0)>>1,dx=(half((fill.field0+fill.field8)|0)-half((b.field0+b.field8)|0))|0,dy=(half((fill.field4+fill.fieldc)|0)-half((b.field4+b.fieldc)|0))|0; //10017b20, 100185a0
   b.field0=(b.field0+dx)|0;b.field8=(b.field8+dx)|0;b.field4=(b.field4+dy)|0;b.fieldc=(b.fieldc+dy)|0;
   use('drawNativeEditorIconScaled436820',(...a)=>createNativePictureFrameBitmap(world).scaled(...a),strip,record(port,0,0xac,[0,0x94]),fill,-1,1);}
  const window=f(0x68);call('getWindowRect',call('getDlgItem',ptr(area,0xf60),0x55f),h.bytes(raw,0x68,16));call('screenToClient',ptr(area,0xf60),h.bytes(raw,0x58,8));
  const hdc=h.readPointer(ps,0),dc=call('createCompatibleDC',hdc),old=call('selectObject',dc,h.readPointer(port,createNativeEditorBitmap(world).depth(strip,0)>8?0xa0:0x9c));
  call('bitBlt',hdc,(window.field0+point.field0)|0,(window.field4+point.field4)|0,client.field8,client.fieldc,dc,0,0,0xcc0020);call('selectObject',dc,old);call('deleteDC',dc);
  const palette=h.readPointer(raw,0x1c);if(!nil(palette))call('selectPalette',hdc,palette,0);call('endPaint',ptr(area,0xf60),ps);}
 // XDibInfo 45ffc0(memory, header): the first 40 bytes; outside a 12-byte header a zero image size is
 // ((bits*width+31)/32)*height*4 and a zero colour count follows the bit count (1:2, 4:16, 8:256).
 function dibInfo(memory,out){if(nil(memory))return 0;const p=bytes(rawMemory.lock(memory,0,0));out.set(p.subarray(0,40));const d=new DataView(out.buffer,out.byteOffset,40);
  if(d.getUint32(0,true)!==12){if(d.getUint32(20,true)===0){const n=(Math.imul(d.getUint16(14,true),d.getInt32(4,true))+31)|0;d.setUint32(20,Math.imul(Math.imul(((n+((n>>31)&31))|0)>>5,d.getInt32(8,true)),4)>>>0,true);}
   if(d.getUint32(32,true)===0){const bits=d.getUint16(14,true);d.setUint32(32,bits===1?2:bits===4?16:bits===8?256:0,true);}}
  rawMemory.unlock(memory);return 1;}
 const paletteBytes=d=>{const size=d.getUint32(0,true);let n;if(size!==12&&d.getUint32(32,true)!==0)n=d.getUint16(32,true);else{const bits=d.getUint16(size===12?10:14,true);n=bits===1?2:bits===4?16:bits===8?256:0;}return (size===12?n*3:n*4)&0xffff;};
 // XResizeDib 460290(memory, rect): nearest-sample resize to the rect's size (source column x*srcW/dstW, row y*srcH/dstH),
 // 1 to 4 bytes per pixel copied by bit count (others copy nothing), row padding left as allocated; the memory is
 // reallocated (XAllocate) to the header, palette and pixels; the copied header has the new width and height but keeps its
 // old image size.
 function resizeDib(memory,r){const p=bytes(rawMemory.lock(memory,0,0)),d=new DataView(p.buffer,p.byteOffset,p.length),srcW=d.getInt32(4,true),srcH=d.getInt32(8,true),dstW=(r.field8-r.field0)|0,dstH=(r.fieldc-r.field4)|0;
  const header=p.slice(0,40),hd=new DataView(header.buffer),bits=d.getUint16(14,true),bpp=bits>>3,srcStride=(Math.imul(bpp,srcW)+3)&~3,dstStride=(Math.imul(bpp,dstW)+3)&~3,dstSize=Math.imul(dstStride,dstH);hd.setInt32(8,dstH,true);hd.setInt32(4,dstW,true);
  const headerSize=(paletteBytes(d)+d.getUint32(0,true))>>>0,pixels=allocate(dstSize),out=bytes(pixels),width=bits===8?1:bits===16?2:bits===24?3:bits===32?4:0;let at=0;const pad=(dstStride-Math.imul(bpp,dstW))|0;
  const div=(a,b)=>{if(b===0)fail('nonzero native IDIV divisor');return Math.trunc(a/b);};
  for(let y=0,yacc=0;y<dstH;y++,yacc=(yacc+srcH)|0){const row=Math.imul(div(yacc,dstH),srcStride)+headerSize;for(let x=0,xacc=0;x<dstW;x++,xacc=(xacc+srcW)|0){const s=row+Math.imul(div(xacc,dstW),bpp);for(let k=0;k<width;k++)out[at++]=p[s+k];}at+=pad;}
  const copy=allocate(headerSize),cb=bytes(copy);cb.set(p.subarray(0,headerSize));rawMemory.unlock(memory);
  rawMemory.allocate(memory,(headerSize+dstSize)|0,0);const q=bytes(rawMemory.lock(memory,0,0)),size=hd.getUint32(0,true);q.set(header.subarray(0,size));
  const pal=paletteBytes(new DataView(cb.buffer,cb.byteOffset,cb.length));q.set(cb.subarray(size,size+pal),size);q.set(out.subarray(0,dstSize),headerSize);free(copy);free(pixels);rawMemory.unlock(memory);}
 // The saved file's icon (1000d742, after the header's 1): CheckForValidBitmap(icon, 1, 1), XOpenDIB(icon, 0, 0), XDibInfo;
 // wider or taller than 32 is XResizeDib to (0, 0, 32, 32); then XMemory::StreamOut and the DIB's deleting destructor.
 function streamIcon(area,out,icon){return automatic(area,0x40,(h,frame)=>{check(area,icon,1,1);
  const memory=use('openNativeEditorIconDib45fce0',(p,l,t)=>createNativeAdoptionThumbnailBitmap(world).load(p,l,t),icon,null,0);
  const info=h.bytes(frame,0x18,40);dibInfo(memory,info);const d=new DataView(info.buffer,info.byteOffset,40);
  if(d.getInt32(4,true)>0x20||d.getInt32(8,true)>0x20){const r=rect(frame,0,16);r.field0=0;r.field4=0;r.field8=0x20;r.fieldc=0x20;resizeDib(memory,r);}
  streamOutMemory(memory,out);if(!nil(memory)){memoryDestruction.destroy(memory);free(memory);}});}
 // ---- Specify... (dialog 0xdd, GetRGBDialogProc 10007750)
 // CXRGBColor(int) 490da0: a negative value is 0xRRGGBB in its low three bytes; 0..255 is that palette entry (RGBQUAD
 // 662cd8: red +2, green +1, blue +0); larger values leave the colour uninitialized (an explicit boundary here).
 function rgbOf(n){n|=0;if(n<0)return[(n>>16)&255,(n>>8)&255,n&255];if(n<256){const p=bytes(world.global662cd8??call('getNativeBitmapDibPalette'));return[p[n*4+2],p[n*4+1],p[n*4]];}fail('a CXRGBColor value below 256 (490da0 leaves larger ones uninitialized)');}
 // operator int 490df0: 0x80000000 | r<<16 | g<<8 | b.
 const rgbValue=(r,g,b)=>(0x80000000|(r<<16)|(g<<8)|b)|0;
 const rgbStatic=()=>call('getNativeEditorModuleStaticBytes',global('global66a820').field0.module,0x24ebc,4);
 const setInt=(hwnd,id,value)=>world.setDlgItemInt!==undefined?call('setDlgItemInt',hwnd,id,value,1):call('setDlgItemTextA',hwnd,id,ansi(String(value|0))); //SetDlgItemInt(signed)
 // 10007750(hwnd, message, wParam, lParam): WM_INITDIALOG keeps lParam in 10024ebc and shows its red (0x516), green (0x514)
 // and blue (0x515); IDOK reads them (GetDlgItemInt, signed, each 0..255, otherwise MessageBeep(-1) and the dialog stays) and
 // ends with the colour value; IDCANCEL ends with the kept value. It always returns 0.
 function rgbProcedure(hwnd,message,wParam,lParam){
  if((message>>>0)===0x110){const s=rgbStatic();new DataView(s.buffer,s.byteOffset,4).setInt32(0,lParam|0,true);const [r,g,b]=rgbOf(lParam);setInt(hwnd,0x516,r);setInt(hwnd,0x514,g);setInt(hwnd,0x515,b);return 0;}
  if((message>>>0)!==0x111)return 0;
  if((wParam>>>0)===1){const ok=new Uint8Array(4),read=id=>{const v=call('getDlgItemInt',hwnd,id,ok,1);return new DataView(ok.buffer).getInt32(0,true)!==0&&v>=0&&v<=255?v:null;};
   const r=read(0x516);if(r===null){call('messageBeep',-1);return 0;}const g=read(0x514);if(g===null){call('messageBeep',-1);return 0;}const b=read(0x515);if(b===null){call('messageBeep',-1);return 0;}
   call('endDialog',hwnd,rgbValue(r,g,b));return 0;}
  if((wParam>>>0)===2){const s=rgbStatic();call('endDialog',hwnd,new DataView(s.buffer,s.byteOffset,4).getInt32(0,true));}
  return 0;}
 // Path 10007925 (+3ce4) and interaction 10008b8a (+3cd8, then its Sprite_BMP's +4c(1)): unless s_EditorDialogBoxActive
 // (10024f20) is set, set it, DialogBoxParamA(Shell+518, 0xdd, Editor+f60, 10007750, the current value), store the result
 // and clear it.
 function* chooseColorTask(outline,kind){const flag=call('getNativeEditorModuleStaticBytes',outline.field0?.module??actorOf(outline).execution.field0.module,0x24f20,1);if(flag[0])return;flag[0]=1;
  const field=kind==='path'?0x3ce4:0x3cd8,editor=ptr(outline,0x3cbc);let result;
  try{result=yield Object.freeze({kind:'dialog',module:shell().field518,id:0xdd,parent:ptr(editor,0xf60),procedure:NATIVE_EDITOR_RGB_DIALOG,param:get(outline,field)});}finally{flag[0]=0;}
  set(outline,field,result|0);flag[0]=0;if(kind==='interaction'&&!nil(ptr(outline,0x3cc8)))v(ptr(outline,0x3cc8),0x4c,1);}
 return{newFilm,appendFilm,deleteFilm,copyIconFromBackground,browseTask,streamOutMemory,streamBackdrop,embedFile,construct,create,destroy,deleteActor,load,streamIn,streamOut,draw,frameRect,show,hide,step,reset,activate,hostUpdate,invoke,filmBounds,assignStrings,placeHandle,loadIconPreview,initializeIconPage,selectSprite,initializeSpritePage,paintSprite,paintPreview,dibInfo,resizeDib,streamIcon,rgbProcedure,chooseColorTask};
}
