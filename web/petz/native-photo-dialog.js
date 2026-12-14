import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput,NATIVE_WORLD_OUTPUT_PREDICATE} from './native-world-frame-output.js';
import {createNativeWorldFrameActorDrawing} from './native-world-frame-actor-drawing.js';
import {createNativeWorldFrameDrawing} from './native-world-frame-drawing.js';
import {invokeNativeFramePublicationVirtual} from './native-surface-virtuals.js';
import {createNativeSurfaceDibExport} from './native-surface-dib-export.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {createNativeSurfaceBlit} from './native-surface-blit.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {createNativeApplicationUpdate} from './native-application-update.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeErrorMessage} from './native-error-message.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {createNativeAreaLookup} from './native-area-lookup.js';
import {createNativeIntroBitmap} from './native-intro-bitmap.js';
import {createNativeApplicationSplashBitmap} from './native-application-splash-bitmap.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {NATIVE_HELP_UNAVAILABLE_DIALOG} from './native-application-help.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativePostcardDialog,NATIVE_POSTCARD_DIALOG} from './native-postcard-dialog.js';
// Petz Photo. The Case's camera button (Shell request 5, 402fb0) and the space
// bar (403590 WM_KEYDOWN 0x20) set DlgGlobals +29; the next WM_TIMER (404310)
// runs DoPhotoDialog 418900..419218 with DlgGlobals +38 when no photo dialog is
// open (+28). The photo dialog 135's own Take buttons call 418900 directly.
// 418900: retail check (Shell +30, demo dialog 172/40cb30 string 0x1ba3), the
// scene's pets (41b6b0, PetzMatch, flags 8), the photographed pet Shell +2c8,
// Adoption Center refusal (0x26), type 1 (the next pet in adopted order, then
// the first host character), type 2 (all pets' draw rectangles), the shutter
// sound (cursor +2a8 event 0xf), the control sprite and every photable sprite
// touching the pet (418670), the capture (48eb40: the sprites alone on palette
// colour 0xf5 in the renderer buffer, or with Shell +3e5 the screen through
// 440750), DlgGlobals +34, PushEventToAllPetz 0x30, then Auto Save (Shell +3e4:
// the first free <root>\PetzPix\petz<n>.bmp, at most DlgGlobals +2c, message
// 0x21) or the modeless dialog 135 (procedure 417d50, parameter the pet count).
// 417d50: WM_INITDIALOG/DESTROY ("Photo Dialog Position"), WM_PAINT (41a390 the
// photo into 0x456, 41a0a0 bitmap 234 into 0x51e), WM_ACTIVATEAPP, WM_COMMAND
// (Save 417b30+417920, Cancel, Take Another/Other Petz/Both Petz, Postcards:
// the Postcards dialog 225, native-postcard-dialog.js)
// and 0x85d (the pets changed). 417920 checks the drive (GetDriveTypeA,
// GetDiskFreeSpaceA) before WriteDIB 43cd10. Messages 401220/4012c0/401380.
// Globals: the photo 65975c and the camera bitmap 658fcc (loader zero).
// Port changes (the dialog's boxes are browser-photo-format-settings.js's):
// - Every photo is kept. Auto Save (Shell +3e4) is no longer read or shown: each photo taken is saved at once
//   as the first free PetzPix\petz<n> file by the original's own Auto Save step (so it is in the Picture
//   Gallery), and the dialog then opens with it, as it did with Auto Save off. The dialog has no Save or Cancel
//   button any more (both are in the template, not shown): its close box closes it, and the photo stays kept. The
//   Background box (Shell +3e5) is stored as it is marked, where the original stored it at Save or a Take button.
// - Toyz unticked: sprites whose class comes from a .toy file are left out (toy). Without background they are not
//   gathered (collect); with it, the photo is the room drawn again without them (room) instead of the screen.
// - Transparent (without background): the same sprites are drawn a second time on another colour, and a pixel
//   that took both fills had nothing drawn on it (browserPhotoMask, the alpha channel of a PNG or JPEG XL photo).
export const NATIVE_PHOTO_DIALOG=Object.freeze({address:0x417d50});
export {NATIVE_POSTCARD_DIALOG};
const TITLE=0x158c,PREFIX=0x1589;
// 418900 Take Other Petz (type 1): the scene's pets in roster row order (a row's +0 id against the pet's +3694), then
// the host characters (AmIHostChar 4cfe90, +930). The original takes the first host and stops, so a second host would
// read its uninitialized slot; every host follows here, in scene order (Most hosts at once, native-room-host-list.js).
// Port change: more than two pets can be out here, and the step after the last pet is the first
// again, so the button reads Take Next Petz Photo (its caption is the catalog's, browser-native-resource-labels.js).
export function nativePhotoPetOrder(count,rowIds,petId,isHost){const order=[];for(const id of rowIds)for(let i=0;i<count;i++)if(petId(i)===id){order.push(i);break;}for(let i=0;i<count;i++)if(isHost(i))order.push(i);return order;}
export function createNativePhotoDialog(world){
 const fail=n=>{throw Error(`Native photo dialog requires ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const heap=()=>call('getNativeRuntimeMemory'),shell=()=>call('getShlGlobals'),dlg=()=>call('getNativeApplicationGlobals');
 const global=n=>{if(world[n]===undefined)fail(n);return world[n];},zero=n=>world[n]??0;
 const byte=(owner,offset)=>heap().bytes(owner,offset,1);
 const text=b=>{const n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,n));};
 const put=(b,s)=>{if(s.length+1>b.length)fail('original buffer bounds');for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)&255;b[s.length]=0;};
 const root=()=>text(heap().bytes(shell(),0x38,260));
 const photoFormat=()=>{const value=world.getBrowserPhotoFormat?.()??'bmp';if(!['bmp','gif','png','jxl'].includes(value))fail('supported photo format');return value;};
 const photoOptions=()=>{const o=world.getBrowserPhotoOptions?.();return{toys:o?.toys!==false,transparent:o?.transparent===true&&['png','jxl'].includes(photoFormat()),nameTags:o?.nameTags===true};}; //port additions: the Toyz, Transparent and Name tags boxes (transparency is the PNG and JPEG XL photos')
 // Port addition (Name tags ticked; tagged is browser-pet-name-tags.js's camera part): the name tags of the photo's pets
 // laid over the photo's own pixels, so the dialog, the kept file and a postcard all show them. The photo's corner in
 // the room is the rectangle's, clamped to the client as the two captures with background clamp it. A pixel a tag
 // took is not a clear pixel of a Transparent photo.
 function stampNameTags(tagged,area,background){
  const corner=Number(background)&255?automatic(16,raw=>{const client=rect(raw,0);call('getClientRect',shell().field540,client);const clamp=(v,low,high)=>v<low?low:high<v?high:v;return{x:clamp(area.field0,client.field0,client.field8),y:clamp(area.field4,client.field4,client.fieldc)};}):{x:area.field0,y:area.field4};
  const tags=tagged.tags(area,corner);if(!tags.length)return;
  const dib=world.global65975c,locked=call('globalLock',dib);let taken;
  try{taken=tagged.stamp(heap().bytes(locked,0,call('globalSize',dib)),tags);}finally{call('globalUnlock',dib);}
  const mask=world.browserPhotoMask;
  if(taken&&mask&&mask.clear.length===taken.length)for(let i=0;i<taken.length;i++)if(taken[i])mask.clear[i]=0;
 }
 const toy=actor=>/\.toy$/i.test(String(nativeRuntimeMemoryFor(actor)?.readPointer(actor,0)?.module?.container??'')); //a sprite whose class table is a .toy file's: the Case's toys and what they make
 const forgetMask=()=>{world.browserPhotoMask=null;};
 const item=(h,id)=>call('getDlgItem',h,id);
 const string=(id,b,size)=>call('loadStringA',shell().field518,id,b,size); //GetPetzString 441950
 const write=(name,offset,size)=>{const source=heap().bytes(shell(),offset,size);if(world.writeNativeShellOption477ab0===undefined)createNativeOptionWriting(world).write(world.global6658d0,name,source,size,3);else call('writeNativeShellOption477ab0',world.global6658d0,name,source,size,3);}; //CDataFile::SetInstData 477ab0
 const automatic=(size,body)=>{const h=heap(),raw=h.registerStackStorage(new Uint8Array(size));try{const r=body(raw,h);h.releaseStackStorage(raw);return r;}catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}};
 function* automaticTask(size,body){const h=heap(),raw=h.registerStackStorage(new Uint8Array(size));try{const r=yield* body(raw,h);h.releaseStackStorage(raw);return r;}catch(error){if(Number.isInteger(error?.nativeCode))h.releaseStackStorage(raw);throw error;}}
 const rect=(raw,offset)=>{const views=createNativeHeapRecordViews(heap(),raw);return views.record(offset,16);};
 const drawRect=actor=>createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16); //XSprite::GetDrawRect 420c10 (+28)
 const pointerAt=(array,index)=>heap().readPointer(array,index*4);
 // 401220 (no texts) and 4012c0 (one "%d" text): inside DoWM_TIMER (6587d0) the
 // error is queued as Shell request 6, otherwise ErrorMessage 401000.
 function* message(code,number,flags){
  world.global6696c0=code;const first=global('global6444a8');if(number===undefined)first[0]=0;else put(first,String(number|0));global('global6448a8')[0]=0;
  if(Number(global('global6587d0'))&255){const h=heap(),row=h.registerStackStorage(new Uint8Array(20)),d=new DataView(row.buffer,row.byteOffset,20);world.global658638=PREFIX;world.global65863c=TITLE;world.global65864c=flags===0x84a50000?0:flags;d.setInt32(0,6,true);try{createNativeApplicationNotice(world).queue(global('global6587e0'),row);}finally{h.releaseStackStorage(row);}world.global658688=world.global6696c0;return -2;}
  return yield* createNativeErrorMessage(world).message(TITLE,PREFIX,flags===0x84a50000?0x10:flags,1);
 }
 // 4ba5a0()->+2a8(0xf,-1): the cursor's Alpo event sound 4a8ce0 (the shutter).
 function cursorVirtual(actor,table,slot,...args){
  if(slot===0x34)return createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args); //48d490
  if(slot===0x2ac)return createNativeAlpoEventSound(world,cursorVirtual).surface(actor); //4a9320
  if(slot===0x18c)return actor.execution['field'+(0x3ac4+Math.imul(args[0]|0,4)).toString(16)]; //4206c0
  return call('invokeNativeAdoptionDialogCursorVirtual',actor,table,slot,...args);
 }
 const shutter=()=>createNativeAlpoEventSound(world,cursorVirtual).handle(global('global66a338'),0xf,-1);
 const emptySprite=()=>world.getNativeNullSprite===undefined?global('global66acf8'):call('getNativeNullSprite');
 function vector(raw,offset){const views=createNativeHeapRecordViews(heap(),raw);views.pointers.add(offset);const v=views.record(offset,12);v.field0=call('allocateNativePetConstruction',1);if(nil(v.field0)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native photo PetzNew failed.'),{nativeCode:error.code});}heap().bytes(v.field0).fill(0);v.field4=0;v.field8=0;return v;}
 const release=v=>{if(!nil(v.field0))call('freeNativePetConstruction',v.field0);v.field0=null;};
 // 41b6b0/41b990 (host, &vector, &Match, flags): the scene's snapshot query.
 function query(output,table,flags){
  return automatic(16,(raw,h)=>{
   const views=createNativeHeapRecordViews(h,raw);for(const n of[0,4,8])views.pointers.add(n);const predicate=views.record(0,16),predicates=createNativeWorldFrameOutput(world);
   predicates.constructPredicate(predicate,0);predicate.field0=table;predicate.fieldc=0;
   const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return predicates.invokePredicate;const x=Reflect.get(o,k,o);return typeof x==='function'?x.bind(o):x;}});
   try{const found=createNativeSceneCandidateQuery(adapter).query(world.global66a820,output,predicate,flags);predicates.destroyPredicate(predicate);return found;}
   catch(error){if(Number.isInteger(error?.nativeCode))predicates.destroyPredicate(predicate);throw error;}
  });
 }
 // Host::GetHostSize 4c13d0(PetzMatch, 2): the pets in the scene and inside its hosts.
 function hostSize(){return automatic(16,(raw,h)=>{const views=createNativeHeapRecordViews(h,raw);for(const n of[0,4,8])views.pointers.add(n);const predicate=views.record(0,16),predicates=createNativeWorldFrameOutput(world);predicates.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;predicate.fieldc=0;try{const n=createNativeSceneCandidateQuery(world).count(world.global66a820,predicate,2);predicates.destroyPredicate(predicate);return n;}catch(error){if(Number.isInteger(error?.nativeCode))predicates.destroyPredicate(predicate);throw error;}});}
 // 418670(control, &rect, &list): every photable (+168 GetPhotable, +3668)
 // sprite whose draw rectangle, joined with its dirty rectangle +17c, overlaps
 // the starting rectangle joins the list and widens the rectangle; the right
 // edge is then rounded up to a multiple of 4.
 function collect(control,area,list,toys=true){
  automatic(12,(raw)=>{
   const all=vector(raw,0),left=area.field0,top=area.field4,right=area.field8,bottom=area.fieldc;
   try{
    if(!nil(control)&&(toys||!toy(control))){const r=drawRect(control);area.field0=r.field0<area.field0?r.field0:area.field0;area.field4=r.field4<area.field4?r.field4:area.field4;area.field8=r.field8>area.field8?r.field8:area.field8;area.fieldc=r.fieldc>area.fieldc?r.fieldc:area.fieldc;}
    query(all,NATIVE_WORLD_OUTPUT_PREDICATE,0); //41b990 with Match(0)
    for(let i=0;i<all.field4;i++){
     const actor=pointerAt(all.field0,i);if(!(Number(actor.execution.flag3668)&255))continue;
     if((!toys&&toy(actor))||tips(actor))continue; //port additions: Toyz unticked; the tips are never in a photo
     const d=drawRect(actor);let l=d.field0,t=d.field4,r=d.field8,b=d.fieldc;
     const dirty=createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x17c,16);
     if(dirty.field0!==0||dirty.field8!==0||dirty.field4!==0||dirty.fieldc!==0){
      if(l===0&&r===0&&t===0&&b===0){l=dirty.field0;t=dirty.field4;r=dirty.field8;b=dirty.fieldc;} //41b230, 4063a0
      else{l=dirty.field0<l?dirty.field0:l;t=dirty.field4<t?dirty.field4:t;r=dirty.field8>r?dirty.field8:r;b=dirty.fieldc>b?dirty.fieldc:b;} //41b260
     }
     if(!(left<r&&top<b&&l<right&&t<bottom))continue;
     append(list,actor);
     area.field0=l<area.field0?l:area.field0;area.field4=t<area.field4?t:area.field4;area.field8=r>area.field8?r:area.field8;area.fieldc=b>area.fieldc?b:area.fieldc;
    }
    const edge=area.field8;if(edge%4!==0)area.field8=(Math.imul(Math.trunc(edge/4),4)+4)|0;
   }finally{release(all);}
  });
 }
 // 434070 then one zeroed slot (481f90) that takes the actor.
 function append(list,actor){
  const needed=(list.field4+1)|0;
  if(list.field8<needed){const doubled=Math.imul(list.field8,2),capacity=Math.max(doubled>0?doubled:1,needed),old=list.field0,next=call('allocateNativePetConstruction',Math.imul(capacity,4));if(nil(next)){const error=call('getRawMemoryErrorState');error.parameter=String(capacity*4);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native photo PetzNew failed.'),{nativeCode:error.code});}heap().bytes(next).fill(0);for(let i=0;i<list.field4;i++)heap().writePointer(next,i*4,pointerAt(old,i));list.field8=capacity;list.field0=next;if(!nil(old))call('freeNativePetConstruction',old);}
  list.field4=needed;heap().writePointer(list.field0,(needed-1)*4,null);heap().writePointer(list.field0,(needed-1)*4,actor);
 }
 const surfaceVirtual=(surface,slot,...args)=>{const views=createNativeHeapRecordViews(nativeRuntimeMemoryFor(surface),surface);views.pointers.add(0);return invokeNativeFramePublicationVirtual(world,surface,views.record(0,4).field0,slot,...args);};
 // 48eb40(this renderer 668e30, &list, &rect, &Shell +3e5).
 // Port addition (Transparent): where two photos of one size differ, {width, height, clear}: clear holds 1 for each
 // such pixel, rows from the top.
 function difference(a,b){
  const la=call('globalLock',a),lb=call('globalLock',b);
  try{
   const pa=heap().bytes(la,0,call('globalSize',a)),pb=heap().bytes(lb,0,call('globalSize',b)),d=new DataView(pa.buffer,pa.byteOffset,40),width=d.getInt32(4,true),height=d.getInt32(8,true),stride=Math.imul(width+1,3)&-4,clear=new Uint8Array(Math.imul(width,height));
   for(let y=0;y<height;y++)for(let x=0,s=40+Math.imul(height-1-y,stride);x<width;x++,s+=3)if(pa[s]!==pb[s]||pa[s+1]!==pb[s+1]||pa[s+2]!==pb[s+2])clear[y*width+x]=1;
   return{width,height,clear};
  }finally{call('globalUnlock',b);call('globalUnlock',a);}
 }
 // Port addition (Toyz unticked, with background): that part of the game window drawn again as a frame draws it
 // (48e350: the wallpaper 48e040 or the fill, then every sprite of the scene in the scene's order, those of the
 // background layer +136 first), but without the toys, in the renderer buffer at the frame's origin, and cut from
 // it as the photo without background is. The rectangle is clamped to the client as 48eb40 clamps the screen's.
 // A room that is fading is drawn at full brightness (the frame's 43e770 is not run).
 function room(renderer,area,toys=false){
  return automatic(0x2c,(raw)=>{
   const all=vector(raw,0),r=rect(raw,12),client=rect(raw,28);
   const state=createNativeHeapRecordViews(nativeRuntimeMemoryFor(renderer),renderer);for(const o of[0,4,8,0xc])state.pointers.add(o);const s=state.record(0,0xbc),port=s.fieldc;
   const frame=(name,...args)=>{const service=world[name]??createNativeWorldFrameDrawing(world).hostServices[name];if(typeof service!=='function')fail(name);return service.call(world,...args);};
   try{
    call('getClientRect',shell().field540,client);
    const clamp=(v,low,high)=>v<low?low:high<v?high:v;
    r.field0=clamp(area.field0,client.field0,client.field8);r.field8=clamp(area.field8,client.field0,client.field8);r.field4=clamp(area.field4,client.field4,client.fieldc);r.fieldc=clamp(area.fieldc,client.field4,client.fieldc);
    if(r.field8===r.field0){if(r.field8===0)r.field8=1;else r.field0=(r.field0-1)|0;}
    if(r.fieldc===r.field4){if(r.fieldc===0)r.fieldc=1;else r.field4=(r.field4-1)|0;}
    query(all,NATIVE_WORLD_OUTPUT_PREDICATE,0);
    if(!nil(s.field4)&&s.flagb4===0)frame('drawNativeFramePublicationBackground',renderer,port,r);else if(shell().field274!==3)surfaceVirtual(port,0x18,r,s.fieldb0);
    const drawing=createNativeWorldFrameActorDrawing(world);
    for(const layer of[true,false])for(let i=0;i<all.field4;i++){
     const actor=pointerAt(all.field0,i);if(Boolean(nativeRuntimeMemoryFor(actor).bytes(actor,0x136,1)[0])!==layer||(!toys&&toy(actor))||tips(actor))continue;
     const d=drawRect(actor);if(d.field0<r.field8&&d.field4<r.fieldc&&r.field0<d.field8&&r.field4<d.fieldc)drawing.drawChild(actor,port,0);
    }
    return createNativeSurfaceDibExport(world).exportBitmap(port,r);
   }finally{release(all);}
  });
 }
 // Port addition: the tips Banner (66a240, in the scene while Show On-screen Tips is on) is left out of a photo.
 const tips=actor=>actor===zero('global66a240');
 function tipsIn(area){
  if(nil(zero('global66a240')))return false;
  return automatic(12,(raw)=>{
   const all=vector(raw,0);
   try{
    query(all,NATIVE_WORLD_OUTPUT_PREDICATE,0);
    for(let i=0;i<all.field4;i++){const actor=pointerAt(all.field0,i);if(!tips(actor))continue;const d=drawRect(actor);return d.field0<area.field8&&d.field4<area.fieldc&&area.field0<d.field8&&area.field4<d.fieldc;}
    return false;
   }finally{release(all);}
  });
 }
 function capture(renderer,list,area,background,{toys=true,transparent=false}={}){
  forgetMask();
  if(!(Number(background)&255)){
   const views=createNativeHeapRecordViews(nativeRuntimeMemoryFor(renderer),renderer);views.pointers.add(0xc);const owner=views.record(0,0x10);
   surfaceVirtual(owner.fieldc,0x20,(-area.field0)|0,(-area.field4)|0);
   surfaceVirtual(owner.fieldc,0x18,area,0xf5);
   const drawing=createNativeWorldFrameActorDrawing(world);
   for(let i=0;i<list.field4;i++)drawing.drawChild(pointerAt(list.field0,i),owner.fieldc,0); //+74(+140,+140,port,0)
   const dib=createNativeSurfaceDibExport(world).exportBitmap(owner.fieldc,area); //MakePictureFromBuffer 440a60
   const mode=global('global668e20');surfaceVirtual(owner.fieldc,0x20,mode,mode);
   // Port addition (Transparent): the same drawing once more on palette colour 0; where the two pictures differ, the
   // fill showed, so nothing was drawn there (a sprite's own pixel of colour 0xf5, a white eye, is the same in both).
   if(transparent&&!nil(dib)){
    surfaceVirtual(owner.fieldc,0x20,(-area.field0)|0,(-area.field4)|0);surfaceVirtual(owner.fieldc,0x18,area,0);
    for(let i=0;i<list.field4;i++)drawing.drawChild(pointerAt(list.field0,i),owner.fieldc,0);
    const other=createNativeSurfaceDibExport(world).exportBitmap(owner.fieldc,area);surfaceVirtual(owner.fieldc,0x20,mode,mode);
    if(!nil(other)){world.browserPhotoMask=difference(dib,other);call('globalFree',other);}
   }
   return dib;
  }
  if(!toys||tipsIn(area))return room(renderer,area,toys); //port addition: the on-screen tips are not part of a photo
  return automatic(0x38,(raw,h)=>{
   const views=createNativeHeapRecordViews(h,raw),point=views.record(0,8),near=views.record(8,8),far=views.record(16,8),client=views.record(24,16),screen=views.record(40,16),window=shell().field540;
   point.field0=area.field0;point.field4=area.field4;call('clientToScreen',window,point);
   screen.field0=point.field0;screen.field8=(point.field0+((area.field8-area.field0)|0))|0;screen.field4=point.field4;screen.fieldc=(((area.fieldc-area.field4)|0)+point.field4)|0;
   call('getClientRect',shell().field540,client);
   near.field0=client.field0;near.field4=client.field4;call('clientToScreen',shell().field540,near);
   far.field0=client.field8;far.field4=client.fieldc;call('clientToScreen',shell().field540,far);
   if(screen.field0<near.field0)screen.field0=near.field0;else if(far.field0<screen.field0)screen.field0=far.field0;
   if(screen.field4<near.field4)screen.field4=near.field4;else if(far.field4<screen.field4)screen.field4=far.field4;
   if(far.field0<screen.field8)screen.field8=far.field0;else if(screen.field8<near.field0)screen.field8=near.field0;
   if(far.field4<screen.fieldc)screen.fieldc=far.field4;else if(screen.fieldc<near.field4)screen.fieldc=near.field4;
   return picture(screen);
  });
 }
 // 440750: the screen rectangle copied (XCopyBits) from XDrawPort::theirScreenDrawPort,
 // sized for the moment to Shell +288..+294, into a 24-bit port, then a 24-bit DIB in a
 // GlobalAlloc(0x42) block 0x13c8 bytes longer than its pixels. Native errors are
 // caught (440a2f, diagnostic 63e648) and the same unlock tail returns the handle.
 function picture(area){
  return automatic(0x68,(raw,h)=>{
   const views=createNativeHeapRecordViews(h,raw),unused=views.record(0,16),saved=views.record(16,16),r=views.record(32,16),bounds=views.record(48,16);
   const screen=global('global663500'),surfaces=createNativeWorldRendererSurfaces(world),screenState=createNativeHeapRecordViews(nativeRuntimeMemoryFor(screen),screen).record(0,0x24);
   surfaceVirtual(screen,0xc,unused);
   r.field0=area.field0;r.field4=area.field4;r.field8=area.field8;r.fieldc=area.fieldc;
   if(r.field8===r.field0){if(r.field8===0)r.field8=1;else r.field0=(r.field0-1)|0;}
   if(r.fieldc===r.field4){if(r.fieldc===0)r.fieldc=1;else r.field4=(r.field4-1)|0;}
   const stride=Math.imul(((r.field8-r.field0)|0)+1,3)&-4;let temporary=null,unfinished=null,handle=null;
   try{
    const allocation=call('allocateNativePetConstruction',0xac);unfinished=allocation;
    const port=nil(allocation)?null:surfaces.constructSurface(allocation);unfinished=null;temporary=port;
    bounds.field0=0;bounds.field4=0;bounds.field8=(r.field8-r.field0)|0;bounds.fieldc=(r.fieldc-r.field4)|0;
    surfaces.initializeSurface(port,bounds,24,0,1,0);
    surfaceVirtual(port,0x20,(-r.field0)|0,(-r.field4)|0);
    surfaceVirtual(screen,0xc,saved);
    const size=(s,width,height)=>{s.field14=width;s.field18=height;s.field1c=(Math.imul(Math.trunc(s.field8/8),s.field14)+3)&-4;s.field20=Math.imul(s.field1c,s.field18);};
    size(screenState,(shell().field290-shell().field288)|0,(shell().field294-shell().field28c)|0);
    createNativeSurfaceBlit(world).blit(screen,port,r,r,0);
    size(screenState,(saved.field8-saved.field0)|0,(saved.fieldc-saved.field4)|0);
    const bytes=(Math.imul((r.fieldc-r.field4)|0,stride)+0x428+0xfa0)>>>0;
    handle=call('globalAlloc',0x42,bytes);
    if(nil(handle)){const error=call('getRawMemoryErrorState');error.parameter=String(bytes|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x63e49c,0x75f,1);throw Object.assign(Error('Native photo allocation failure.'),{nativeCode:error.code});}
    const output=call('globalLock',handle),info=h.bytes(raw,0x40,40),d=new DataView(info.buffer,info.byteOffset,40);info.fill(0);
    d.setInt32(4,(r.field8-r.field0)|0,true);d.setInt32(8,(r.fieldc-r.field4)|0,true);d.setUint32(0,40,true);d.setUint16(12,1,true);d.setUint16(14,24,true);d.setUint32(20,Math.imul((r.fieldc-r.field4)|0,stride)>>>0,true);
    heap().bytes(output,0,40).set(info);
    const count=Math.imul((r.fieldc-r.field4)|0,stride)>>>0,owner=createNativeHeapRecordViews(nativeRuntimeMemoryFor(port),port);owner.pointers.add(0x94);
    heap().bytes(output,40,count).set(heap().bytes(owner.record(0x94,4).field0,0,count));
   }catch(error){
    if(!Number.isInteger(error?.nativeCode))throw error;
    if(!nil(unfinished))call('freeNativePetConstruction',unfinished);
    const state=call('getRawMemoryErrorState'),previous=state.code;state.previousCode=previous;state.code=0;call('reportRawMemoryDiagnostic',0x63e648);
   }
   if(!nil(temporary))createNativeSurfaceDestruction(world).invoke(temporary,temporary.field0,0,1);
   call('globalUnlock',handle);return handle;
  });
 }
 // 460070 palette bytes and WriteDIB 43cd10: "wb", a 14-byte file header whose
 // size is GlobalSize + 14, then the whole GlobalSize block. Its two failure
 // returns after GlobalLock leave the block locked, as the original does.
 // Port addition: a .gif or .png path gets the photo writers' file (browser-photo-encoding.js); a .jxl path gets the
 // PNG writer's file for the moment, which the photo store turns into the JPEG XL file in the codec worker and puts in
 // its place (browser-native-photo-storage.js), so the game's step takes no codec time.
 function writeDib(path,dib){
  if(nil(dib))return 0;
  const pathBytes=nativeRuntimeMemoryFor(path)?.bytes(path)??path,extension=text(pathBytes).split('.').at(-1).toLowerCase();
  if(extension==='gif'||extension==='png'||extension==='jxl'){
   const writer=extension==='jxl'?'png':extension,locked=call('globalLock',dib);let encoded;try{encoded=call('encodeBrowserPhotoDib',heap().bytes(locked,0,call('globalSize',dib)),writer,maskFor(dib,extension));}finally{call('globalUnlock',dib);}
   if(!(encoded instanceof Uint8Array)||!encoded.length)fail('encoded photo bytes');
   const output=call('fopen',path,Uint8Array.from('wb\0',c=>c.charCodeAt(0)));if(nil(output))return 0;
   try{return call('fwrite',encoded,1,encoded.length,output)===encoded.length?1:0;}finally{call('fclose',output);}
  }
  const file=call('fopen',path,Uint8Array.from('wb\0',c=>c.charCodeAt(0)));if(nil(file))return 0;
  const locked=call('globalLock',dib);
  return automatic(16,(raw,h)=>{
   const head=h.bytes(raw,0,14),d=new DataView(head.buffer,head.byteOffset,14),info=heap().bytes(locked,0,40),i=new DataView(info.buffer,info.byteOffset,40);
   d.setUint16(0,0x4d42,true);d.setUint32(2,(call('globalSize',dib)+14)>>>0,true);d.setUint16(6,0,true);d.setUint16(8,0,true);
   d.setUint32(10,(((createNativeApplicationSplashBitmap(world).paletteBytes(info)&65535)+14+i.getUint32(0,true))>>>0),true);
   if(call('fwrite',head,1,14,file)!==14){call('fclose',file);return 0;}
   const size=call('globalSize',dib),written=call('fwrite',heap().bytes(locked,0,size),1,size,file);
   if(call('globalSize',dib)===written){call('globalUnlock',dib);call('fclose',file);return 1;}
   call('fclose',file);return 0;
  });
 }
 // Port addition. maskFor: the photo's own PNG or JPEG XL file carries its Transparent mask (a postcard, another DIB, has none).
 const maskFor=(dib,extension)=>(extension==='png'||extension==='jxl')&&dib===zero('global65975c')?world.browserPhotoMask??null:null;
 // 417920(path, dib): an unknown, fixed or remote drive with fewer than 0x200 free
 // clusters and under 512 KB free is error 0x4a; a failed WriteDIB is error 0x1f
 // with "<GetLastError> = <FormatMessageA text>".
 function* save(path,dib,quiet=false){
  return yield* automaticTask(0x110,function*(raw,h){
   const local=h.bytes(raw,0x10,0x100),numbers=createNativeHeapRecordViews(h,raw),free=numbers.record(0,4),bytes=numbers.record(4,4),sectors=numbers.record(8,4),total=numbers.record(12,4);
   const source=nativeRuntimeMemoryFor(path)?.bytes(path)??path,n=source.indexOf(0);if(n<0||n+1>0x100)fail('terminated photo path');local.set(source.subarray(0,n+1));
   const slash=local.subarray(0,n).indexOf(92);if(slash>=0)local[slash+1]=0;
   const kind=call('getDriveTypeA',local);
   if(kind===0||kind===3||kind===4){
    call('getDiskFreeSpaceA',local,sectors,bytes,free,total);
    if((free.field0>>>0)<0x200){const kb=Math.imul(Math.imul(sectors.field0,bytes.field0)>>>10,free.field0)>>>0;free.field0=kb|0;
     if(kb<0x200){put(local,String(kb|0));if(shell().field550!==0)return;yield* createNativeErrorMessage(world).show(0x4a,local,TITLE,PREFIX,0x10,1);return;}}
   }else free.field0=0x200;
   if(quiet)world.browserPhotoKeeping=true; //port: a photo kept at once is not also handed to the computer (the file close reads this)
   let written;try{written=writeDib(path,dib);}finally{if(quiet)world.browserPhotoKeeping=false;}
   if(written)return;
   let code=call('getLastError');put(local,`${code|0} = `);const end=local.indexOf(0),room=(0x100-end)|0;code=call('getLastError');
   local[end]=0;if(code!==0)call('formatMessageA',0x1000,null,code,0x400,local.subarray(end),room,null);
   if(shell().field550!==0)return;
   yield* createNativeErrorMessage(world).show(0x1f,local,TITLE,PREFIX,0x10,1);
  });
 }
 // The first missing <root>\PetzPix\petz<n>.bmp ("rb" probes; the probe after
 // index DlgGlobals +2c + 50 stops the search), with <root>\PetzPix created first.
 function freeName(path){
  automatic(0x100,(raw,h)=>{const folder=h.bytes(raw,0,0x100);put(folder,`${root()}\\PetzPix\\.`);call('createDirectoryA',folder,null);});
  const extension=photoFormat();let index=0;put(path,`${root()}\\PetzPix\\petz0.${extension}`);let file=call('fopen',path,Uint8Array.from('rb\0',c=>c.charCodeAt(0)));
  if(!nil(file)){let previous=0;do{call('fclose',file);if(previous===(dlg().field2c+0x32|0))break;index=(index+1)<<16>>16;previous=index;put(path,`${root()}\\PetzPix\\petz${previous}.${extension}`);file=call('fopen',path,Uint8Array.from('rb\0',c=>c.charCodeAt(0)));}while(!nil(file));}
  return index;
 }
 // 417b30(file, owner): GetSaveFileNameA for the next free petz<n>.bmp in PetzPix.
 function* chooseDestination(file,owner){
  return yield* automaticTask(0x200,function*(raw,h){
   const found=h.bytes(raw,0,0x100);freeName(found);
   const n=found.indexOf(0),cut=found.subarray(0,n).lastIndexOf(92),base=found.subarray(cut<0?0:cut+1,n+1);file.set(base);
   const initial=`${root()}\\PetzPix\\.`;
   if(world.getSaveFileNameATask!==undefined)fail('a photo GetSaveFileNameA host');
   const chosen=yield Object.freeze({kind:'save-file',owner:'photo',title:'Select Photo Destination',filter:photoFormat()==='bmp'?'Windows Bitmap\0*.bmp;\0\0':photoFormat()==='gif'?'GIF Image\0*.gif;\0\0':photoFormat()==='jxl'?'JPEG XL Image\0*.jxl;\0\0':'PNG Image\0*.png;\0\0',initialDirectory:initial,initialFile:text(file),defaultExtension:photoFormat(),flags:0xe,maxFile:0x100,hwndOwner:owner});
   if(chosen===null)return 0;const path=typeof chosen==='string'?chosen:text(chosen);if(path.length>=0x100)fail('a destination within nMaxFile');put(file,path);return 1;
  });
 }
 // DoPhotoDialog 418900(type): 0 this pet, 1 the next pet, 2 every pet.
 function* photoTask(type){
  type|=0;
  yield* automaticTask(0x60,function*(raw,h){
   const pets=vector(raw,0),list=vector(raw,12),views=createNativeHeapRecordViews(h,raw),area=views.record(24,16),order=[];
   try{
    if(!nil(shell())&&shell().field30===0){ //demo build: dialog 172 (40cb30, string 0x1ba3)
     const window=shell().field540;{const s=shell();s.field550=(s.field550+1)|0;}world.global6587ec=0;world.global6587ed=0;{const d=dlg();d.field34=(d.field34+1)|0;}
     const result=yield Object.freeze({kind:'dialog',module:shell().field518,id:0xac,parent:window,procedure:NATIVE_HELP_UNAVAILABLE_DIALOG,param:0x1ba3});
     {const s=shell();s.field550=(s.field550-1)|0;}if(result===0x419)fail('the demo build\'s DoIntroExitDialogs(3,1,0) (419980)');return;
    }
    query(pets,NATIVE_PET_SCENE_PREDICATE,8);
    {const d=dlg();d.field34=(d.field34+1)|0;}
    const target=()=>heap().readPointer(shell(),0x2c8),setTarget=pet=>heap().writePointer(shell(),0x2c8,pet);
    // Port addition: with nothing to photograph the camera opens its dialog without a photo (no
    // shutter, no capture, no pet told of a photo) where the original only gave message 0x20 or 0x47, so the camera's
    // options can be changed without a pet: the size line says that no Petz are out (sizeText), the Take buttons are
    // disabled by the dialog's own rule for no pets (initialize) and Save stores the options alone (command). A Take
    // button of an open dialog still gives the message.
    const none=function*(){if(!dlg().flag28){world.browserPhotoDialogEmpty=true;dlg().field24=call('createDialogParamA',shell().field518,0x87,shell().field540,NATIVE_PHOTO_DIALOG,0);return;}const code=hostSize()!==0?0x47:0x20;if(shell().field550===0)yield* message(code,undefined,0x40);};
    if(nil(target())){if(pets.field4===0){yield* none();return;}setTarget(pointerAt(pets.field0,0));}
    else{let i=0;for(;i<pets.field4;i++)if(pointerAt(pets.field0,i)===target())break;
     if(i>=pets.field4){if(pets.field4===0){yield* none();return;}setTarget(pointerAt(pets.field0,0));}}
    if(world.global66a820===createNativeAreaLookup(world).find(world.global66a810,'Adoption Center')){if(shell().field550===0)yield* message(0x26,undefined,0x40);return;}
    dlg().field34=-1;
    if(type===1&&pets.field4>1){
     const rows=global('global66aa04');
     const ids=Array.from({length:rows},(_,row)=>{const word=heap().bytes(global('global66aa00'),Math.imul(row,0x430),2);return word[0]|word[1]<<8;}); //LoadInfo row +0
     order.push(...nativePhotoPetOrder(pets.field4,ids,i=>pointerAt(pets.field0,i).execution.field3694&65535,i=>Number(pointerAt(pets.field0,i).execution.flag3e14)&255));
     const slot=i=>{if(order[i]===undefined)fail('an initialized pet order slot (418900 reads its uninitialized stack array)');return order[i];};
     let i=0;for(;i<pets.field4;i++)if(pointerAt(pets.field0,slot(i))===target())break;
     i++;if(i>=pets.field4)i=0;setTarget(pointerAt(pets.field0,slot(i)));
    }
    shutter();
    {const r=drawRect(target());area.field0=r.field0;area.field8=r.field8;area.field4=r.field4;area.fieldc=r.fieldc;}
    if(type===2)for(let i=0;i<pets.field4;i++){const r=drawRect(pointerAt(pets.field0,i));if(r.field0<area.field0)area.field0=r.field0;area.field4=r.field4<area.field4?r.field4:area.field4;area.field8=r.field8>area.field8?r.field8:area.field8;area.fieldc=r.fieldc>area.fieldc?r.fieldc:area.fieldc;}
    const chosen=photoOptions();collect(target().execution.field32fc,area,list,chosen.toys); //ScriptSprite::GetControlSprite 420d10 (+100)
    const tagged=chosen.nameTags?world.nativePetNameTags?.photo??null:null;if(tagged)area.field4=(area.field4-tagged.room(area))|0; //port addition (Name tags ticked): the photo is taller by the room the tags need above the heads
    if(!nil(zero('global65975c'))){call('globalFree',world.global65975c);world.global65975c=0;}
    const update=createNativeApplicationUpdate(world);update.acquireDisplay(); //OpenScreenDrawPort 43e220
    world.global65975c=capture(global('global668e30'),list,area,byte(shell(),0x3e5)[0],chosen)??0;
    update.releaseDisplay(); //CloseScreenDrawPort 43e3a0
    if(tagged&&!nil(world.global65975c))stampNameTags(tagged,area,byte(shell(),0x3e5)[0]);
    dlg().field34=0;
    {const cursor=global('global66a338');createNativeAlpoDestruction(world).notify(0x30,emptySprite(),cursor,0);} //PushEventToAllPetz 4cefd0
    if(nil(world.global65975c)){if(shell().field550===0)yield* message(0x1e,undefined,0x10);return;}
    world.browserPhotoDialogEmpty=false; //port addition: a dialog opened without a photo has one from here on
    // Port change: the original's Auto Save step, for every photo (it ran only with Shell +3e4, then freed the photo
    // and opened nothing): the first free PetzPix\petz<n> file, written quietly (kept in this browser, not handed to
    // the computer), its name remembered for the size line; past DlgGlobals +2c photos the original's
    // message 0x21 instead. The dialog then opens with the photo, as it did with Auto Save off.
    world.browserPhotoKept=null;
    yield* automaticTask(0x100,function*(buffer,m){
     const file=m.bytes(buffer,0,0x100),index=freeName(file);
     if(index<dlg().field2c){
      // A background shot includes the room inside the crop. A cutout draws only the collected sprites.
      const drawn=byte(shell(),0x3e5)[0]?null:new Set(Array.from({length:list.field4},(_,i)=>pointerAt(list.field0,i)));
      world.browserPhotoPetNames=world.getBrowserPhotoPetNames?.(area,drawn);
      try{yield* save(file,world.global65975c,true);}finally{world.browserPhotoPetNames=null;}
      const probe=call('fopen',file,Uint8Array.from('rb\0',c=>c.charCodeAt(0)));if(!nil(probe)){call('fclose',probe);const path=text(file);world.browserPhotoKept=path.slice(path.lastIndexOf('\\')+1);}
     }else{const held=dlg().flag28;dlg().flag28=1;yield* message(0x21,(dlg().field2c+1)|0,0x40);dlg().flag28=held;}
    });
    {
     if(dlg().flag28){
      const box=dlg().field24;call('bringWindowToTop',box);
      automatic(0x28,(buffer,m)=>{
       const v=createNativeHeapRecordViews(m,buffer),window=v.record(0,16),frame=v.record(16,16),origin=v.record(32,8);
       const clientGlobal=(hwnd,out)=>{origin.field0=0;origin.field4=0;call('clientToScreen',hwnd,origin);call('getClientRect',hwnd,out);call('offsetRect',out,origin.field0,origin.field4);}; //GetClientRectGlobal 405370(.., 0)
       clientGlobal(box,window);clientGlobal(item(box,0x456),frame);call('offsetRect',frame,-window.field0,-window.field4);
       frame.field4=(frame.field4+1)|0;frame.field0=(frame.field0+1)|0;frame.fieldc=(frame.fieldc-1)|0;frame.field8=(frame.field8-1)|0;call('invalidateRect',box,frame,1);
      });
     }else dlg().field24=call('createDialogParamA',shell().field518,0x87,shell().field540,NATIVE_PHOTO_DIALOG,pets.field4);
    }
   }finally{release(list);release(pets);}
  });
 }
 // The photo-size line: string 0x1b5e with GlobalSize(photo)/1000 (GlobalSize(NULL) is 0).
 // Port change: a photo that was kept says so (getBrowserPhotoKeptText: it is in the Picture Gallery); one that could
 // not be kept has the original's line.
 // Port addition: a dialog opened without a photo (photoTask) says why instead, with the camera's own message for no
 // pets (error 0x20: string 0x15df + the code, as ErrorMessage 401000 loads it; the one for hidden pets does not fit).
 function sizeText(h){automatic(0x200,(raw,m)=>{const format=m.bytes(raw,0,0x100),out=m.bytes(raw,0x100,0x100);if(world.browserPhotoDialogEmpty){string(0x15ff,out,0x100);call('setDlgItemTextA',h,0x455,out);return;}const kept=world.browserPhotoKept?world.getBrowserPhotoKeptText?.():null;if(typeof kept==='string'&&kept.length<0x100){put(out,kept);call('setDlgItemTextA',h,0x455,out);return;}string(0x1b5e,format,0x100);const size=nil(zero('global65975c'))?0:call('globalSize',world.global65975c);let used=false;put(out,text(format).replace(/%(%|d)/g,(_m,c)=>{if(c==='%')return '%';if(used)fail('one photo size argument');used=true;return String(Math.floor((size>>>0)/1000));}));call('setDlgItemTextA',h,0x455,out);});}
 // Port change: Take Both Petz Photo (0x41e, type 2) frames every pet, so with more than two pets
 // out it reads Take All Petz Photo, and Take Both Petz Photo again when two are left (WM_SETTEXT, where the buttons
 // are enabled: WM_INITDIALOG and 0x85d).
 const allCaption=(h,count)=>automatic(0x20,(raw,m)=>{const out=m.bytes(raw,0,0x20);put(out,count>2?'Take A&ll Petz Photo':'Take &Both Petz Photo');call('setDlgItemTextA',h,0x41e,out);});
 function initialize(h,count){
  dlg().flag28=1;
  automatic(16,(raw,m)=>{const r=rect(raw,0);call('getWindowRect',h,r);const at=o=>new DataView(m.bytes(dlg(),o,4).buffer,m.bytes(dlg(),o,4).byteOffset,4).getInt32(0,true),left=at(0x3c),top=at(0x40),right=at(0x44);
   if(((right-left)|0)!==0&&left>=0&&top>=0&&left<((shell().field2a4-0x28)|0)&&top<((shell().field2a8-0x28)|0))call('moveWindow',h,left,top,(r.field8-r.field0)|0,(r.fieldc-r.field4)|0,0);});
  call('checkDlgButton',h,0x41f,byte(shell(),0x3e5)[0]); //the Auto Save box 0x41b is no longer shown or read (port change)
  sizeText(h);
  call('enableWindow',item(h,0x41c),Number(count>0));const two=Number(count>1);call('enableWindow',item(h,0x41d),two);call('enableWindow',item(h,0x41e),two);
  if(count>2)allCaption(h,count);
  if(world.browserPhotoDialogEmpty)call('enableWindow',item(h,0x4f3),0); //port addition: no photo, no postcard of it
  world.global658fcc=world.loadNativePhotoBitmap43d350===undefined?createNativeApplicationSplashBitmap(world).load(shell().field518,0xea,world.global6626a8):call('loadNativePhotoBitmap43d350',shell().field518,0xea,world.global6626a8);
  return 1;
 }
 function destroy(h){
  automatic(16,(raw,m)=>{const r=rect(raw,0);call('getWindowRect',h,r);const d=new DataView(m.bytes(dlg(),0x3c,16).buffer,m.bytes(dlg(),0x3c,16).byteOffset,16);d.setInt32(0,r.field0,true);d.setInt32(8,r.field8,true);d.setInt32(4,r.field4,true);d.setInt32(12,r.fieldc,true);});
  if(world.writeNativeShellOption477ab0===undefined)createNativeOptionWriting(world).write(world.global6658d0,'Photo Dialog Position',heap().bytes(dlg(),0x3c,16),0x10,3);else call('writeNativeShellOption477ab0',world.global6658d0,'Photo Dialog Position',heap().bytes(dlg(),0x3c,16),0x10,3);
  dlg().flag28=0;dlg().field24=null;world.browserPhotoDialogEmpty=false;world.browserPhotoKept=null;forgetMask();
  if(!nil(zero('global65975c'))){call('globalFree',world.global65975c);world.global65975c=0;}
  // Original WM_DESTROY leaks this owned bitmap; painting only borrows it.
  if(!nil(zero('global658fcc'))){call('deleteObject',world.global658fcc);world.global658fcc=0;}
 }
 const information=(dib,out)=>createNativeIntroBitmap(world,heap()).information(dib,out); //DibInfo 43ce10
 function paint(h){
  if(nil(zero('global65975c')))return;
  automatic(0x90,(raw,m)=>{
   const info=m.bytes(raw,0,40),d=new DataView(info.buffer,info.byteOffset,40),r=rect(raw,0x40),ps=m.bytes(raw,0x50,0x40);
   information(world.global65975c,info);call('getWindowRect',item(h,0x456),r);
   const mode=d.getInt32(4,true)>((r.field8-r.field0)|0)||d.getInt32(8,true)>((r.fieldc-r.field4)|0)?2:0;
   call('beginPaint',h,ps);const dc=m.readPointer(ps,0);
   if(world.drawNativeIntroBitmap41a390===undefined)createNativeIntroBitmap(world,heap()).draw(world.global65975c,h,dc,0x456,0,mode);else call('drawNativeIntroBitmap41a390',world.global65975c,h,dc,0x456,0,mode); //PaintDIBToDlgItemHANDLE
   const bitmap=zero('global658fcc');if(!nil(bitmap))(world.nativeAdoptionDialogGdi??fail('nativeAdoptionDialogGdi')).drawBitmap(bitmap,h,dc,0x51e,0,1); //41a0a0 returns at once for a null bitmap
   call('endPaint',h,ps);
  });
 }
 // 0x85d (wParam 0x84a50000): the scene's pets again; Shell +2c8 kept, else the first pet or none.
 function refresh(h){
  automatic(12,(raw)=>{
   const pets=vector(raw,0);
   try{
    query(pets,NATIVE_PET_SCENE_PREDICATE,8);const count=pets.field4;let i=0;
    for(;i<count;i++)if(pointerAt(pets.field0,i)===heap().readPointer(shell(),0x2c8))break;
    if(i>=count)heap().writePointer(shell(),0x2c8,count===0?null:pointerAt(pets.field0,0));
    call('enableWindow',item(h,0x41c),Number(count>=0));const two=Number(count>1);call('enableWindow',item(h,0x41d),two);call('enableWindow',item(h,0x41e),two);allCaption(h,count);
   }finally{release(pets);}
  });
 }
 function* retake(h,id,type,repeat){
  byte(shell(),0x3e5)[0]=call('isDlgButtonChecked',h,0x41f)?1:0;write('Photo Has Background',0x3e5,1);
  dlg().field38=repeat;call('sendMessageA',h,0x401,id,0);
  const empty=world.browserPhotoDialogEmpty;
  yield* photoTask(type);sizeText(h);
  if(empty&&!world.browserPhotoDialogEmpty)call('enableWindow',item(h,0x4f3),Number(!nil(zero('global65975c')))); //port addition: the dialog has its first photo
  return 0;
 }
 function* command(h,id){
  // Port change: the dialog has no Save or Cancel button (both stay in the template, not shown): the original's Save
  // chose a file name (417b30) and wrote the photo (417920), which is kept already (photoTask). The close box and Escape
  // arrive as Cancel. The Background box is stored as it is marked.
  if(id===1||id===2){call('destroyWindow',h);return 0;}
  if(id===0x41f){byte(shell(),0x3e5)[0]=call('isDlgButtonChecked',h,0x41f)?1:0;write('Photo Has Background',0x3e5,1);return 0;}
  if(id===0x41c)return yield* retake(h,0x41c,0,0);
  if(id===0x41d)return yield* retake(h,0x41d,1,0);
  if(id===0x41e)return yield* retake(h,0x41e,2,2);
  // Postcards: a photo of at most 432 by 306 hides this dialog and opens the
  // modeless Postcard dialog 225 (417010); a larger one is MessageBoxA(string 0x20a3).
  if(id===0x4f3){
   yield* automaticTask(0x400,function*(raw,m){
    const info=m.bytes(raw,0,40),d=new DataView(info.buffer,info.byteOffset,40);
    if(!information(zero('global65975c'),info))fail('a photo for the Postcards size check (DibInfo of NULL leaves the stack)');
    if(d.getInt32(4,true)<=0x1b0&&d.getInt32(8,true)<=0x132){call('showWindow',h,0);call('createDialogParamA',shell().field518,0xe1,shell().field540,NATIVE_POSTCARD_DIALOG,0);return;}
    const note=m.bytes(raw,0x200,0x200);string(0x20a3,note,0x200);
    yield Object.freeze({kind:'message-box',parent:h,message:note.slice(0,note.indexOf(0)+1),title:Uint8Array.from('Error\0',c=>c.charCodeAt(0)),flags:0x30}); //NULL caption: Windows shows "Error"
   });
   return 0;
  }
  return 0;
 }
 function* procedureTask(h,message,wp,lp){
  if(message>0x110){
   if(message===0x111)return yield* command(h,wp&65535);
   if(message===0x85d&&(wp>>>0)===0x84a50000)refresh(h);
   return 0;
  }
  if(message===0x110)return initialize(h,lp|0);
  if(message===2){destroy(h);return 0;}
  if(message===0xf){paint(h);return 0;}
  if(message===0x1c){call('invalidateRect',h,null,0);return 0;}
  return 0;
 }
 // A Take button's message boxes and Save's file choice suspend the procedure.
 async function drive(task){
  if(typeof world.runNativeDialogPersistence==='function')return world.runNativeDialogPersistence(task,{resolveDialog:intent=>{if(typeof world.dialogBoxParamA!=='function')fail('dialogBoxParamA');return world.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param);},resolveMessageBox:intent=>{if(typeof world.resolveNativeMessageBox!=='function')fail('MessageBox continuation owner');return world.resolveNativeMessageBox(intent);}});
  let step=task.next();
  while(!step.done){const intent=step.value;let answer;
   try{if(intent?.kind==='message-box'){if(typeof world.resolveNativeMessageBox!=='function')fail('MessageBox continuation owner');answer=await world.resolveNativeMessageBox(intent);}
    else if(intent?.kind==='dialog'){if(typeof world.dialogBoxParamA!=='function')fail('dialogBoxParamA');answer=await world.dialogBoxParamA(intent.module,intent.id,intent.parent,intent.procedure,intent.param);}
    else fail('recovered photo dialog intent');}
   catch(error){step=task.throw(error);continue;}
   step=task.next(answer);
  }
  return step.value;
 }
 const procedure=(...args)=>runNativeSynchronousTask(procedureTask(...args));
 const procedureAsync=(...args)=>drive(procedureTask(...args));
 const postcard=()=>createNativePostcardDialog(world,{save,chooseDestination});
 const resolve=entry=>entry===NATIVE_PHOTO_DIALOG?{procedure,procedureAsync}:entry===NATIVE_POSTCARD_DIALOG?{procedure:(...args)=>runNativeSynchronousTask(postcard().procedureTask(...args)),procedureAsync:(...args)=>drive(postcard().procedureTask(...args))}:null;
 return{photoTask,procedureTask,procedure,procedureAsync,resolve,capture,collect,save,writeDib,chooseDestination,freeName,picture,hostServices:{}};
}
