import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {createNativeEditorOutline,nativeEditorOutlineKind,nativeEditorOutlineTables} from './native-editor-outline.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeDrawPortLine} from './native-draw-port-line.js';
import {invokeNativeFramePublicationVirtual} from './native-surface-virtuals.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {createNativeFamilyRoomLair} from './native-family-room-lair.js';
import {createNativeEditorAreaInitialization} from './native-editor-area-initialization.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_SCENE_KIND_PREDICATE} from './native-scene-candidate-query.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeMouseTarget} from './native-mouse-target.js';
import {createNativeSpriteBoundary} from './native-sprite-boundary.js';
import {nativeEditorAreaTables,NATIVE_EDITOR_MEMORY_VTABLE} from './native-editor-area-construction.js';
import {createNativeRawMemory} from './native-raw-memory.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {nativeMemoryStorage} from './native-memory-storage.js';
import {createNativeEditorMenuIcon} from './native-editor-menu-icon.js';
import {createNativeMenuStrings} from './native-menu-strings.js';
import {createNativeOberonAreaLoading} from './native-oberon-area-loading.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {createNativeFootprint,registerNativeEditorFootprintRoot} from './native-footprint.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeEditorBitmap} from './native-editor-bitmap.js';
import {createNativeEditorMedia} from './native-editor-media.js';
import {createNativeEditorSounds} from './native-editor-sounds.js';
import {createNativeEditorPathSprite} from './native-editor-path-sprite.js';

// Editor.env outline editing shared by every object class, and the complete
// Sprite_Surface_Above (page 13, Area +d18):
// - Sprite_Outline Host +0 RunClicks 100025a0..1000320c, Draw +74 100032d0,
//   Contains +2e8 10001a60, +308 10001520 (true), RemovePoint +30c 10001530,
//   InsertPoint +310 10001580, base popup +304 10002340, Select 10001990,
//   KeepShape 10002220, the page vector 1000ede0 and the starting placement
//   10001c80 (with its rectangle helpers 10017b60..10018550);
// - Sprite_Surface_Above constructor 10003e20 (unwind 1001aca6), popup +304
//   10015150, +300 10003c90 (RET), +314 10003e00, and its destructor 10004090
//   (100040c0 is byte-identical to the Outline destructor 100016e0);
// - the dialog's object commands (15c30): Hangable/Gazeable 16307/1638e/16490/
//   16516, delete 16474, select 16594, New Area 1683e (Above arm) and the
//   WM_MENUSELECT arm 16c5f; the read row of 1000d910 and the save row 1000cf75.
// - Sprite_Mousehole_Outline (page 17, Area +d00): constructor 10004980
//   (unwind 1001adad) with its Editor Sprite_Lair (1eaac, appended to Area
//   +680 and hosted by the Area), ComputeBounds +2fc 100051c0, the deleting
//   destructor 10004d90/10004df0 (unwind 1001ae02), New Mousehole 167a6
//   (0x4df) and the +d00 read row; the popup is the base one (exe menu 202).
// - Sprite_Ledge (page 3, Area +cf4): constructor 10007a80 (unwind 1001affd)
//   with its exe Ledge in Area +658 (Editor subclass 1f834), ComputeBounds +2fc
//   10008080, the deleting destructor 10007ea0/10007ed0 (unwind 1001b02f), New
//   Ledge 16748 (0x4d6) and the +cf4 read row; the popup is the base one (exe
//   menu 200).
// - Sprite_Surface_Below (page 12, Area +d0c): constructor 100041f0 (unwind 1001ad28) with its
//   BelowSurfaceDesc (10018970(0), Reset 100044e0), +2e4 HandleOutlineMenu 10004800, popup +304
//   10015210 with the contact-sound submenu 10017650, +300 10003c90 (RET), +314 10003e00, the deleting
//   destructor 10004600/10004680, the dialog's Footprint 15d97, UpdateHole 10012560, Rollable/Growable
//   16093/16263/1615d/161e4, the 15e80 range for +2e4, New Area 1683e (page-12 arm, EH state 2), and the
//   +d0c rows of 1000d910 and 1000cee4. Add / Remove Sounds (1643b, DialogBoxParamA 0xd0, run by the dialog's
//   commandTask), XSoundPlay 1000ec30 and XSoundStopMine on Editor +ae8 are native-editor-sounds.js.
// - Area_Editor::PlayFootstep 1000ee80 (Editor +10c): the contact sounds and footprints of the point.
// - Sprite_Path (page 14, Area +d24): constructor 10005820 (unwind 1001af01), the deleting destructor
//   10005c80/10005cd0, +304 InitOutlineMenu 100064d0 (exe menu 220), +2f4 ProcessOutlineMenu 100078c0
//   (the 15c30 arm 165f4), +30c RemovePt 10006770, +310 InsertPtAt 100067d0, the gate of +314
//   UpdateBMPSprite 100069c0, +318 StreamIn 10005fe0, +31c StreamOut 10006320, New Path 168e9 (0x4ec)
//   and the +d24 read row of 1000d910. UpdateBMPSprite past its gate, the flying Sprite_StaticBMP (100052d0..) and
//   InsertPtAt's sprite branch are native-editor-path-sprite.js; Load Bitmap and Specify... are native-editor-media.js.
// - Sprite_Interaction (page 15, Area +d30): constructor 10008190 (unwind 1001b080), the deleting destructor
//   100084a0/100084d0, +4c SetDirty 10008ab0, +2e4 HandleOutlineMenu 10008c10, +2ec ShowSprite 10008ec0, +2f0
//   HideSprite 10008fd0, +2f4 ProcessOutlineMenu 10008ae0, +304 InitOutlineMenu 10008690 (exe menu 207), +308
//   OKToDrag 10008e50, +314 StreamIn 10008840, +318 StreamOut 100089d0, New Interaction 16923 (0x4f3) and the +d30
//   read row of 1000d910. Its Sprite_BMP (+3cc8, 10009030..), Load Bitmap (Browse 10013cb0), Specify... (dialog
//   0xdd) and Add / Remove Sounds (dialog 0xd0) remain explicit boundaries.
// The debug dprintf 10001810 is a verified RET; its "random included
// coordinate" arguments (100022e0, 10003240) still draw CRT rand.
export function createNativeEditorObjects(world){
 const nil=x=>x===null||x===0||x===undefined,fail=n=>{throw Error(`Native Editor objects require ${n}.`);};
 const captured=(fn,n,...a)=>{if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a),use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const global=n=>world[n]===undefined?fail(n):world[n],heap=p=>nativeRuntimeMemoryFor(p)??fail('shared Editor owner'),byte=x=>Number(x)&255;
 const actorOf=p=>p?.execution?p:createNativeActorStorage(heap(p),heap(p).owner(p),'alpo');
 const outline=()=>createNativeEditorOutline(world),links=createNativeReferenceLink(world),shell=()=>call('getShlGlobals');
 const v=(actor,slot,...a)=>outline().invoke(actor,actor.execution.field0,slot,...a);
 const view=p=>{const b=heap(p).bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);};
 const X=(s,i)=>view(s.field3c64).getInt32(i*8,true),Y=(s,i)=>view(s.field3c64).getInt32(i*8+4,true);
 const setPoint=(s,i,x,y)=>{const d=view(s.field3c64);d.setInt32(i*8,x|0,true);d.setInt32(i*8+4,y|0,true);};
 const record=(p,o,n,pointers=[])=>{const r=createNativeHeapRecordViews(heap(p),p);for(const q of pointers)r.pointers.add(o+q);return r.record(o,n);};
 const empty=r=>r.field0===0&&r.field8===0&&r.field4===0&&r.fieldc===0;
 const copy=(to,from)=>{to.field0=from.field0;to.field8=from.field8;to.field4=from.field4;to.fieldc=from.fieldc;};
 const box=(r,x,y,d)=>{r.field0=(x-d)|0;r.field4=(y-d)|0;r.field8=(x+d)|0;r.fieldc=(y+d)|0;return r;};
 // 10017c10 then 10017e00 or 10017d60: an empty rectangle takes the other one,
 // otherwise it grows (min left/top, max right/bottom).
 const include=(to,from)=>{if(empty(to)){copy(to,from);return;}to.field0=Math.min(from.field0,to.field0);to.field4=Math.min(from.field4,to.field4);to.field8=Math.max(from.field8,to.field8);to.fieldc=Math.max(from.fieldc,to.fieldc);};
 const abs=x=>x<0?(-x)|0:x,div=(a,b)=>{if(b===0)fail('nonzero native IDIV divisor');return Math.trunc(a/b)|0;};
 function automatic(actor,n,body){const h=heap(actor),b=call('getNativeEditorObjectsStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p))return p;const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor object allocation failed'),{nativeCode:e.code});} //PetzNew
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 const PAGES={3:0xcf4,12:0xd0c,13:0xd18,14:0xd24,15:0xd30,17:0xd00};
 // 1000ede0(page): -1 is the current page; other pages have no vector.
 function pageVector(editor,page=-1){const o=PAGES[page===-1?editor.fielddd4:page];return o===undefined?null:record(editor,o,12,[0]);}
 const child=(vector,i)=>actorOf(heap(vector.field0).readPointer(vector.field0,i*4));
 // 10001990: deselect the page's objects and select this one.
 function select(actor){const s=actor.execution;if(byte(s.flag3cb4))return;const vector=pageVector(s.field3cbc);if(vector===null)fail('Editor page vector (10001990 dereferences it)');
  for(let i=0;i<vector.field4;i++){child(vector,i).execution.flag3cb4=0;const c=child(vector,i);v(c,0x4c,1);}s.flag3cb4=1;}
 // 10002220: a rectangle outline (+3c60) keeps its corners square; a closed one
 // (+3c61) repeats its first point.
 function keepShape(s){if(byte(s.flag3c60)){const d=view(s.field3c64),g=o=>d.getInt32(o,true),p=(o,x)=>d.setInt32(o,x,true);switch(s.field3c74){case 0:p(0xc,g(4));p(0x18,g(0));break;case 1:p(0x10,g(8));p(4,g(0xc));break;case 2:p(8,g(0x10));p(0x1c,g(0x14));break;case 3:p(0x14,g(0x1c));p(0,g(0x18));break;}}
  if(byte(s.flag3c61)){const d=view(s.field3c64),n=s.field3c68;d.setInt32(n*8-8,d.getInt32(0,true),true);d.setInt32(n*8-4,d.getInt32(4,true),true);}}
 // +2e8 10001a60: the draw rectangle for a rectangle outline, otherwise an odd
 // number of edge crossings on the right or on the left.
 function contains(actor,x,y){const s=actor.execution;if(byte(s.flag3c60)){const r=v(actor,0x28);return Number(x>=r.field0&&x<r.field8&&y>=r.field4&&y<r.fieldc);}
  let right=0,left=0;const n=(s.field3c68-1)|0;
  for(let i=0;i<n;i++){const ax=X(s,i),ay=Y(s,i),bx=X(s,i+1),by=Y(s,i+1);if((ay>y)===(by>y))continue;const at=()=>(div(Math.imul((bx-ax)|0,(y-ay)|0),(by-ay)|0)+ax)|0;
   if(ax>x){if(bx>x)right++;else if(at()>x)right++;}else if(bx>x&&at()>x)right++;
   if(ax<x){if(bx<x)left++;else if(at()<x)left++;}else if(bx<x&&at()<x)left++;}
  return Number(right%2!==0||left%2!==0);}
 // +30c 10001530 and +310 10001580 (growth max(count+1, 2*capacity, 1)).
 function removePoint(s,i){const n=(s.field3c68-1)|0;s.field3c68=n;if(i<n){const b=heap(s.field3c64).bytes(s.field3c64);b.copyWithin(i*8,(i+1)*8,(i+1)*8+(n-i)*8);}}
 function insertPoint(s,i,point){const count=s.field3c68;
  if(((count+1)|0)>s.field3c6c){let cap=Math.max(s.field3c6c<<1,1);if(((count+1)|0)>cap)cap=(count+1)|0;const old=s.field3c64;s.field3c6c=cap;const fresh=allocate(cap<<3);s.field3c64=fresh;const fb=heap(fresh).bytes(fresh);fb.fill(0,0,s.field3c68*8);if(s.field3c68>0)fb.set(heap(old).bytes(old).subarray(0,s.field3c68*8));free(old);} //10018740 is RET8; 10019980 frees the old block
  const n=(s.field3c68+1)|0;s.field3c68=n;if(i<n-1){const b=heap(s.field3c64).bytes(s.field3c64);b.copyWithin((i+1)*8,i*8,i*8+(n-(i+1))*8);}
  setPoint(s,i,0,0);setPoint(s,i,point.field0,point.field4);}
 // 100022e0: the dprintf argument draws rand only for a nonzero right/bottom.
 function randomPoint(actor){const r=v(actor,0x28),left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc;if(right!==0)div(call('nextRandom')>>2,(right-left)|0);if(bottom!==0)div(call('nextRandom')>>2,(bottom-top)|0);}
 // Shell +2ac..+2b8 is the screen rectangle (a record).
 const screenRect=()=>{const r=shell().field2ac;return{field0:r.field0??r.left,field4:r.field4??r.top,field8:r.field8??r.right,fieldc:r.fieldc??r.bottom};};
 const grabbed=()=>global('global66a088'),stopped=()=>global('global66a098');
 // Press: JumpCutToCursor(0,0), PushTransitionToNeutral(GetGrabCurs), drag,
 // s_UserStop, +2f8(4), select when the page has a vector.
 function grab(actor){const s=actor.execution;call('resetNativeAlpoInputCursor',global('global663238'),0,0);call('setNativeAlpoInputCursor',global('global663238'),v(actor,0x180));s.flag3c70=1;links.assign(stopped(),actor);v(actor,0x2f8,4);if(pageVector(s.field3cbc)!==null)select(actor);}
 // Host +0 100025a0 (this is Host +3430; locals in a 0x44 frame).
 function runClicks(actor){return automatic(actor,0x44,(h,raw)=>{
  const s=actor.execution,A=record(actor,0x3c7c,16),B=record(actor,0x3c8c,16),local=record(raw,0x34,16),mouse=record(raw,0x1c,8);
  let sh=shell();mouse.field0=sh.field2f8;mouse.field4=sh.field2fc;const mx=mouse.field0,my=mouse.field4;
  const old={field0:A.field0,field4:A.field4,field8:A.field8,fieldc:A.fieldc},hover=s.field3c78;let hit=-1;s.field3c78=-1;
  for(const r of[A,B]){r.field0=0;r.field4=0;r.field8=0;r.fieldc=0;}
  const blink=()=>{const t=s.field3c9c;s.field3c9c=(t-1)|0;if(t>=0)return false;s.field3c9c=1;s.field3ca0=(s.field3ca0+1)|0;return true;};
  gate:if(nil(v(actor,0x21c))&&nil(grabbed().fieldc)&&nil(stopped().fieldc)){
   sh=shell();const r=v(actor,0x28);if(!(sh.field2f8>=r.field0&&sh.field2f8<r.field8&&sh.field2fc>=r.field4&&sh.field2fc<r.fieldc))break gate;
   for(let i=0;i<s.field3c68;i++){const x=X(s,i),y=Y(s,i);box(local,x,y,4);if(mx>=x-4&&mx<x+4&&my>=y-4&&my<y+4){s.field3c78=i;if(blink()&&!empty(local))include(B,local);break;}}
   if(byte(s.flag3c62)){const n=(s.field3c68-1)|0;
    for(let i=0;i<n;i++){const ax=X(s,i),ay=Y(s,i),bx=X(s,i+1),by=Y(s,i+1);let px=null,py=null;
     if((mx>ax)!==(mx>bx)){const yy=(div(Math.imul((by-ay)|0,(mx-ax)|0),(bx-ax)|0)+ay)|0;
      if(my>yy-4&&my<yy+4){hit=i;const dy=(by-ay)|0,dx=(bx-ax)|0;if(abs(dy)>abs(dx)){px=(div(Math.imul((my-ay)|0,dx),dy)+ax)|0;py=my;}else{px=mx;py=(div(Math.imul((mx-ax)|0,dy),dx)+ay)|0;}}}
     if(px===null&&abs((ax-bx)|0)<((Math.trunc((abs((ay-by)|0)<<2)/200)+4)|0)&&(my>ay)!==(my>by)&&abs((mx-ax)|0)<=4){hit=i;px=(div(Math.imul((my-ay)|0,(bx-ax)|0),(by-ay)|0)+ax)|0;py=my;}
     if(px===null)continue;
     if(s.field3c78===-1){box(A,px,py,4);if(blink()&&!empty(A))include(B,A);}
     break;}
   }
   sh=shell();if(byte(sh.flag2da)!==1||byte(sh.flag2db)!==0)break gate;
   if(s.field3c78>=0){s.field3c74=s.field3c78;grab(actor);break gate;}
   if(hit>=0&&byte(s.flag3c62)){s.field3c74=(hit+1)|0;v(actor,0x310,(hit+1)|0,mouse);grab(actor);break gate;}
   if(!byte(s.flag3c61))break gate;
   if(!(byte(v(actor,0x2e8,mx,my)))||!(byte(v(actor,0x308,mx,my))))break gate;
   s.field3ca4=mx;s.field3ca8=my;s.field3c74=-1;grab(actor);
  }
  const quiet=()=>{const q=shell();return !byte(s.flag3c70)&&nil(grabbed().fieldc)&&nil(stopped().fieldc)&&byte(q.flag2d0)===1&&byte(q.flag2d1)===0;};
  if(byte(s.flag3c61)){if(quiet()){const table=s.field0,q=shell();if(byte(outline().invoke(actor,table,0x2e8,q.field2f8,q.field2fc)))v(actor,0x304);}}
  else if(quiet()&&A.field0<A.field8&&A.field4<A.fieldc)v(actor,0x304);
  if(byte(s.flag3c70)===1&&byte(shell().flag2da)===0){
   s.flag3c70=0;links.assign(stopped(),actor);s.field3b6c=-52000;v(actor,0x2f8,5);call('setNativeAlpoInputCursor',global('global663238'),0);
   if(s.field3c74>=0){const n=(s.field3c68-(byte(s.flag3c61)?1:0))|0;
    for(let j=0;j<n;j++){if(j===s.field3c74)continue;const x=X(s,j),y=Y(s,j);
     if(!byte(s.flag3c61)&&s.field3c68>2){if(s.field3c74===0&&j===n-1)continue;if(s.field3c74===n-1&&j===0)continue;}
     if(mx>=x-8&&mx<x+8&&my>=y-8&&my<y+8){if(!byte(s.flag3c60))v(actor,0x30c,j);keepShape(s);break;} //'removing duplicate point'
    }}
   v(actor,0x300);s.field3c9c=0;s.field3ca0=0;v(actor,0x4c,1);
   const screen=screenRect();let r=v(actor,0x28);if(!(screen.field0<r.field8&&screen.field4<r.fieldc&&screen.field8>r.field0&&screen.fieldc>r.field4))s.flag3cac=1;
   r=v(actor,0x28);if(((r.field8-r.field0)|0)<0x14){r=v(actor,0x28);if(((r.fieldc-r.field4)|0)<0x14)s.flag3cac=1;}
  }
  if(!empty(old)&&empty(A))include(B,old);
  if(hover>=0&&s.field3c78===-1){box(local,X(s,hover),Y(s,hover),4);if(!empty(local))include(B,local);}
  sh=shell();mouse.field0=sh.field2f8;mouse.field4=sh.field2fc;
  if(byte(s.flag3c70)){let x=mouse.field0;const k=s.field3c74;
   if(byte(s.flag3c63)){if(k>0&&X(s,k-1)>x)x=X(s,k-1);const last=(s.field3c68-1)|0;if(k<last&&X(s,k+1)<x)x=X(s,k+1);if(k===0)x=0;if(k===last)x=screenRect().field8;mouse.field0=x;}
   if(k>=0){setPoint(s,k,x,mouse.field4);keepShape(s);}
   else{sh=shell();const dx=(sh.field2f8-s.field3ca4)|0,dy=(sh.field2fc-s.field3ca8)|0;for(let i=0;i<s.field3c68;i++)setPoint(s,i,X(s,i)+dx,Y(s,i)+dy);sh=shell();s.field3ca4=sh.field2f8;s.field3ca8=sh.field2fc;}
   const table=s.field0;outline().invoke(actor,table,0x2c,outline().invoke(actor,table,0x2fc,local));s.field3c78=-1;A.field0=0;A.field4=0;A.field8=0;A.fieldc=0;
  }
  if(!empty(A))v(actor,0x48,A,1);
  if(!empty(B))v(actor,0x48,B,1);
 });}
 // +74 100032d0: the outline in 0xf4 (0xf9 when selected), point boxes, and
 // the blinking hover box; fills are the port's +18.
 function draw(actor,_clip,_bounds,port){return automatic(actor,0x14,(h,raw)=>{
  const s=actor.execution,r=record(raw,4,16),color=byte(s.flag3cb4)?0xf9:0xf4,fill=c=>invokeNativeFramePublicationVirtual(world,port,record(port,0,4,[0]).field0,0x18,r,c),line=createNativeDrawPortLine(world);
  for(let i=0;i<(s.field3c68-1)|0;i++)line.draw(port,record(s.field3c64,i*8,8),record(s.field3c64,i*8+8,8),color,2);
  const odd=()=>s.field3ca0%2!==0,n=(s.field3c68-(byte(s.flag3c61)?1:0))|0;
  for(let i=0;i<n;i++){box(r,X(s,i),Y(s,i),4);const end=!byte(s.flag3c61)&&(i===0||i===s.field3c68-1);
   if(i!==s.field3c78){if(end)box(r,X(s,i),Y(s,i),5);fill(byte(s.flag3cb4)?0xf9:color);box(r,X(s,i),Y(s,i),3);fill(0xf5);}
   else{if(end)box(r,X(s,i),Y(s,i),5);fill(odd()?0xf5:color);box(r,X(s,i),Y(s,i),3);fill(odd()?color:0xf5);}}
  const A=record(actor,0x3c7c,16);if(!empty(A)){copy(r,A);fill(odd()?0xf5:color);r.field0=(r.field0+1)|0;r.field4=(r.field4+1)|0;r.field8=(r.field8-1)|0;r.fieldc=(r.fieldc-1)|0;fill(odd()?color:0xf5);}
 });}
 // +304 10002340 (and 10015150 for Surface_Above): menu +3cb0 from the
 // resource instance into Editor +f64 (its submenu 0; the loaded parent handle
 // is never destroyed), Editor +f74 = this, +f68 asks the timer to track it.
 function popup(actor){const s=actor.execution;if(s.field3cb0===0)return null;const editor=s.field3cbc,h=heap(editor);
  if(!nil(h.readPointer(editor,0xf64))){call('destroyMenu',h.readPointer(editor,0xf64));h.writePointer(editor,0xf64,null);}
  const loaded=call('loadMenuA',shell().field518,s.field3cb0&65535);h.writePointer(editor,0xf64,loaded);h.writePointer(editor,0xf64,call('getSubMenu',loaded,0));
  h.writePointer(s.field3cbc,0xf74,actor);heap(s.field3cbc).bytes(s.field3cbc,0xf68,1)[0]=1;return h.readPointer(editor,0xf64);}
 function abovePopup(actor){const s=actor.execution,menu=popup(actor),check=world.checkMenuItem;captured(check,'CheckMenuItem',menu,0x4e6d+(byte(s.flag3cc1)===0?1:0),8);captured(check,'captured CheckMenuItem',menu,0x4e6f+(byte(s.flag3cc0)===0?1:0),8);return menu;}
 // 10001c80: the first free spot for a new outline's rectangle. A spot fails
 // when a five-point object of the page has exactly these bounds, when it lies
 // inside the Case's draw rectangle, or when its overlap with the screen (less
 // 10, and 0x23 more at the bottom with Shell +3f1) lies inside the dialog.
 // It moves by 20 diagonally, then to the next column (width + 25), and gives
 // up at the original rectangle. The outline becomes that rectangle (5 points).
 function placement(actor,rect){return automatic(actor,0x98,(h,raw)=>{
  const s=actor.execution,cand=record(raw,0,16),scr=record(raw,0x14,16),pt=record(raw,0x24,8),over=record(raw,0x2c,16),bb=record(raw,0x40,16),dialog=record(raw,0x54,16),window=record(raw,0x74,16),out=record(raw,0x84,16),caseLink=record(raw,0x64,16,[0,4,8,0xc]);
  copy(cand,rect);copy(scr,screenRect());
  const vector=pageVector(s.field3cbc);let attempt=0;
  scr.field0=(scr.field0+10)|0;scr.field4=(scr.field4+10)|0;scr.field8=(scr.field8-10)|0;scr.fieldc=(scr.fieldc-10)|0;if(byte(shell().flag3f1))scr.fieldc=(scr.fieldc-0x23)|0;
  const intersects=(a,b)=>!(a.field0>=b.field8||a.field4>=b.fieldc||a.field8<=b.field0||a.fieldc<=b.field4); //10017db0
  const within=(r,o)=>r.field0>=o.field0&&r.field0<=o.field8&&r.field4>=o.field4&&r.field4<=o.fieldc&&r.field8>=o.field0&&r.field8<=o.field8&&r.fieldc>=o.field4&&r.fieldc<=o.fieldc;
  for(;;){let ok=true;if(vector===null)fail('Editor page vector (10001c80 dereferences it)');
   for(let j=0;j<vector.field4;j++){const o=child(vector,j).execution;if(o.field3c68!==5)continue;bb.field0=0;bb.field4=0;bb.field8=0;bb.fieldc=0;
    for(let k=0;k<o.field3c68;k++){const x=X(o,k),y=Y(o,k);if(x===0&&y===0)continue;if(empty(bb)){bb.field0=x;bb.field4=y;bb.field8=x;bb.fieldc=y;}else{bb.field0=Math.min(x,bb.field0);bb.field4=Math.min(y,bb.field4);bb.field8=Math.max(x,bb.field8);bb.fieldc=Math.max(y,bb.fieldc);}}
    if(cand.field0===bb.field0&&cand.field4===bb.field4&&cand.field8===bb.field8&&cand.fieldc===bb.fieldc)ok=false;}
   const ref=createNativePetStartupWorldReferences(world).caseReference(caseLink); //Get_g_Case 4e0950; one view of +64 for every retry, so its self-links resolve to it
   if(nil(ref.fieldc))fail('g_Case (10001c80 reads its draw rectangle)');
   const caseRect=record(actorOf(ref.fieldc),0x140,16),inCase=within(cand,caseRect);links.detach(ref); //+28 XSprite::GetDrawRect 420c10; ~XDLink
   if(inCase)ok=false;
   copy(over,cand);if(intersects(over,scr)){over.field0=Math.max(scr.field0,over.field0);over.field4=Math.max(scr.field4,over.field4);over.field8=Math.min(scr.field8,over.field8);over.fieldc=Math.min(scr.fieldc,over.fieldc);}else{over.field0=0;over.field4=0;over.field8=0;over.fieldc=0;}
   pt.field0=0;pt.field4=0;call('getWindowRect',heap(s.field3cbc).readPointer(s.field3cbc,0xf60),h.bytes(raw,0x74,16));call('screenToClient',shell().field540,h.bytes(raw,0x24,8));
   copy(dialog,window);dialog.field0=(dialog.field0+pt.field0)|0;dialog.field4=(dialog.field4+pt.field4)|0;dialog.field8=(dialog.field8+pt.field0)|0;dialog.fieldc=(dialog.fieldc+pt.field4)|0;
   if(within(over,dialog))ok=false;
   if(scr.field0<cand.field8&&scr.field4<cand.fieldc&&scr.field8>cand.field0&&scr.fieldc>cand.field4&&ok)break;
   for(const k of['field0','field4','field8','fieldc'])cand[k]=(cand[k]+20)|0;
   if(scr.field0<cand.field8&&scr.field4<cand.fieldc&&scr.field8>cand.field0&&scr.fieldc>cand.field4)continue;
   attempt=(attempt+1)|0;const dx=Math.imul((rect.field8-rect.field0+0x19)|0,attempt),dy=(0x14-rect.field4)|0;
   cand.field0=(rect.field0+dx)|0;cand.field4=(rect.field4+dy)|0;cand.field8=(rect.field8+dx)|0;cand.fieldc=(rect.fieldc+dy)|0;
   if(intersects(scr,cand))continue;
   copy(cand,rect);break; //"can't find unique starting location -- I give up!!!"
  }
  s.field3c68=0;const corners=[[cand.field0,cand.field4],[cand.field8,cand.field4],[cand.field8,cand.fieldc],[cand.field0,cand.fieldc],[cand.field0,cand.field4]];
  for(const [x,y]of corners)insertPoint(s,s.field3c68,{field0:x,field4:y}); //10017ee0(0), five 10017fb0 appends
  const table=s.field0;outline().invoke(actor,table,0x2c,outline().invoke(actor,table,0x2fc,out));copy(rect,cand);
 });}
 const publish=(s,t)=>{s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s[`field${(s.field130.field4+0x130).toString(16)}`].field0=t.head;};
 // 10019840-shaped append to a pfvector<Sprite_Outline*>.
 function append(vector,actor){const wanted=(vector.field4+1)|0;if(wanted>vector.field8){let cap=Math.max(vector.field8<<1,1);if(wanted>cap)cap=wanted;const old=vector.field0;vector.field8=cap;const fresh=allocate(cap<<2),h=heap(fresh);vector.field0=fresh;for(let i=0;i<vector.field4;i++)h.writePointer(fresh,i*4,null);for(let i=0;i<vector.field4;i++)h.writePointer(fresh,i*4,heap(old).readPointer(old,i*4));free(old);}
  const n=(vector.field4+1)|0;vector.field4=n;heap(vector.field0).writePointer(vector.field0,(n-1)*4,null);heap(vector.field0).writePointer(vector.field0,(n-1)*4,actor);}
 // 10003e20(editor, vector, fresh, mostDerived) on a 0x3cd4 allocation.
 function constructAbove(raw,editor,vector,fresh,mostDerived=1){
  const h=heap(raw),module=editor.field0.module,tables=nativeEditorOutlineTables(module);if(h.bytes(raw).length!==0x3cd4)fail('actual0x3cd4 Sprite_Surface_Above allocation');
  const actor=createNativeActorStorage(h,raw,'alpo'),s=actor.execution,rv=createNativeHeapRecordViews(h,raw);for(const o of[0x3cc8,0x3ccc,0x3cd0])rv.pointers.add(o);const head=rv.record(0x3cc8,12),own=rv.record(0x3cc0,8);Object.defineProperty(s,'field3cc8',{configurable:true,value:head});
  for(const o of[0,1])Object.defineProperty(s,`flag3cc${o}`,{configurable:true,get:()=>own[`flag${o}`],set:x=>{own[`flag${o}`]=x;}});
  let stage=-1;
  try{
   if(byte(mostDerived)){s.field130=tables.above.vb;s.field3434=tables.above.hostvb;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;stage=0;}
   outline().construct(raw,module,editor,'outline',0,0x3cc8);
   publish(s,tables.surface);s.flag3c60=0;s.flag3c61=1;s.flag3c62=1;s.flag3c63=0;s.flag3cc0=0;s.flag3cc1=0;
   publish(s,tables.above);stage=2;s.field3cb8=0xc;s.field3cb0=0xcd;
   if(byte(fresh))automatic(actor,0x20,(fh,frame)=>{const point=record(frame,8,8),r=record(frame,0x10,16);point.field0=100;point.field4=0;r.field0=100;r.field4=0;r.field8=200;r.fieldc=100;
    const y=createNativePetRestoredAdmission(world).floor(editor,editor.field0,point);r.field4=(r.field4+y)|0;r.fieldc=(r.fieldc+y)|0;placement(actor,r);}); //Editor +bc GetHorizonAt
   v(actor,0x2d8,'Surface',fresh);s.field3b6c=-52000;s.flag3b78=1;
   createNativePetUtilitySprites(actor,world).register(actor); //Oberon::AddAlpo
   createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1); //MoveAlpoToHere(-1)
   if(!byte(fresh))createNativeAlpoDestruction(world).unregister(actor); //RemAlpo
   else{const defaults=heap(editor).bytes(editor,0xc80,2);s.flag3cc0=defaults[0];s.flag3cc1=defaults[1];}
   append(vector,actor);return actor;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage>=2)outline().destroy(actor,module); //10003cd0
    if(stage>=0)createNativeReferenceHeadDestruction(world).destroy(head);}throw e;}
 }
 // Dialog New Area (1683e) off page 12: PetzNew(0x3cd4) then 10003e20(area, +d18, 1, 1);
 // EH state 3 (1001bfa1) deletes the allocation (10017b00).
 function newArea(area){const raw=allocate(0x3cd4);try{return constructAbove(raw,area,record(area,0xd18,12,[0]),1,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}}
 // 1000d910's +d18 row: construct (fresh 0), +3cc0, +3cc1, then StreamIn +2e0.
 // A constructor failure deletes the allocation (EH state 3).
 function readAbove(area,input,read){const raw=allocate(0x3cd4);let actor;try{actor=constructAbove(raw,area,record(area,0xd18,12,[0]),0,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}
  const h=heap(actor);read(input,h.bytes(actor,0x3cc0,1),1);read(input,h.bytes(actor,0x3cc1,1),1);v(actor,0x2e0,input);return actor;}
 // 1000cf75's row: +3cc0, +3cc1, then StreamOut +2dc.
 function saveAbove(object,out){const b=heap(object).bytes(object,0x3cc0,2);out.write(b.subarray(0,1),1);out.write(b.subarray(1,2),1);}
 const lairVirtual=(lair,slot,...a)=>{const l=actorOf(lair);return createNativeFamilyRoomLair(world).invoke(l,l.execution.field0,slot,...a);};
 // The Lair rectangle of 100051c0 and of 10004980's tail: the bounds less 8
 // on each side (10017ca0(-8,-8)), at least one pixel wide and high.
 function lairRect(r,bounds){copy(r,bounds);r.field0=(r.field0+8)|0;r.field4=(r.field4+8)|0;r.field8=(r.field8-8)|0;r.fieldc=(r.fieldc-8)|0;if(((r.field8-r.field0)|0)<=0)r.field8=(r.field0+1)|0;if(((r.fieldc-r.field4)|0)<=0)r.fieldc=(r.field4+1)|0;return r;}
 // +2fc 100051c0: the Outline bounds (points, +-9), the Lair's +2c when it exists.
 function mouseholeBounds(actor,out){return automatic(actor,0x34,(h,raw)=>{const s=actor.execution,b=outline().bounds(actor,record(raw,0x14,16)),lair=s.field3cc0;
  if(!nil(lair))lairVirtual(lair,0x2c,lairRect(record(raw,0x24,16),b));copy(out,b);return out;});}
 // 10004980(editor, lairs, vector, fresh, mostDerived) on a 0x3cd4 allocation;
 // locals are the 0x494-byte frame (rect +1c, point +c, LoadInfo +64).
 function constructMousehole(raw,editor,lairs,vector,fresh,mostDerived=1){
  const h=heap(raw),module=editor.field0.module,tables=nativeEditorOutlineTables(module);if(h.bytes(raw).length!==0x3cd4)fail('actual0x3cd4 Sprite_Mousehole_Outline allocation');
  const actor=createNativeActorStorage(h,raw,'alpo'),s=actor.execution,rv=createNativeHeapRecordViews(h,raw);for(const o of[0x3cc0,0x3cc4,0x3cc8,0x3ccc,0x3cd0])rv.pointers.add(o);const head=rv.record(0x3cc8,12),own=rv.record(0x3cc0,8);Object.defineProperty(s,'field3cc8',{configurable:true,value:head});
  for(const o of[0,4])Object.defineProperty(s,`field3cc${o}`,{configurable:true,get:()=>own[`field${o}`],set:x=>{own[`field${o}`]=x;}});
  return automatic(actor,0x494,(fh,frame)=>{let stage=-1;
   try{
    if(byte(mostDerived)){s.field130=tables.mousehole.vb;s.field3434=tables.mousehole.hostvb;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;stage=0;}
    outline().construct(raw,module,editor,'outline',0,0x3cc8);stage=1;
    s.field3cc4=lairs;publish(s,tables.mousehole);s.field3cc0=null;s.flag3c60=1;s.flag3c61=1;s.flag3c62=0;s.flag3c63=0;s.field3cb0=0xca;s.field3cb8=0xb;
    const rect=record(frame,0x1c,16);rect.field0=100;rect.field4=100;rect.field8=0x8c;rect.fieldc=0x8c;
    if(byte(fresh)){const point=record(frame,0xc,8);point.field0=100;point.field4=100;const y=createNativePetRestoredAdmission(world).floor(editor,editor.field0,point);rect.fieldc=(rect.fieldc+y)|0;rect.field4=(rect.field4+y)|0;placement(actor,rect);} //Editor +bc GetHorizonAt
    const lairRaw=allocate(0x3c6c);let lair;stage=2;
    try{lair=createNativeFamilyRoomLair(world).construct(lairRaw,module);}catch(e){if(Number.isInteger(e?.nativeCode))free(lairRaw);throw e;} //Sprite_Lair(1), Editor tables 1eaac/1ea9c/1ea8c; state 2 is 10017b00
    stage=1;s.field3cc0=lair;const library=s.field4;lairVirtual(s.field3cc0,0x2d8,call('mapNativeLoadInfoId',1000),library,0,rect); //GetNewSessionID(1000), InitLair
    append(s.field3cc4,s.field3cc0); //10018770, 10018810
    createNativeEditorAreaInitialization(world).invoke(s.field3cbc,s.field3cbc.field0,0x14,s.field3cc0,0);
    let table=s.field0;const info=createNativeBreedLoadInfo(world).construct(h.bytes(frame,0x64,0x430),call('mapNativeLoadInfoId',4000),'Lair_Outline');outline().invoke(actor,table,0x1f4,info,5);
    table=s.field0;s.field3b6c=-52000;s.flag3b78=1;outline().invoke(actor,table,0x2c,outline().invoke(actor,table,0x2fc,record(frame,0x50,16)));
    if(byte(fresh))select(actor); //10001990
    v(actor,0x2f8,0);s.field3b6c=-52000;s.flag3b78=1;
    createNativePetUtilitySprites(actor,world).register(actor); //Oberon::AddAlpo
    createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1); //MoveAlpoToHere(-1)
    if(!byte(fresh))createNativeAlpoDestruction(world).unregister(actor); //RemAlpo
    append(vector,actor); //100197a0/100197e0
    // Inlined bounds (10017c00, 10017cd0 per point, 10017ca0(9,9)): the Lair's
    // +2c, then AlpoSprite::SetDrawRect 4a8040 directly.
    const bounds=outline().bounds(actor,record(frame,0x30,16));if(!nil(s.field3cc0))lairVirtual(s.field3cc0,0x2c,lairRect(record(frame,0xc,16),bounds));
    const r=record(frame,0x40,16);copy(r,bounds);createNativeAlpoDrawPoint(actor,world).setDrawRect(r);
    return actor;
   }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage>=1)outline().destroy(actor,module); //state1 100016e0
    if(stage>=0)createNativeReferenceHeadDestruction(world).destroy(head);}throw e;}
  });
 }
 // Dialog New Mousehole (167a6, 0x4df): PetzNew(0x3cd4), 10004980(area, +680,
 // +d00, 1, 1); EH state 4 deletes the allocation.
 function newMousehole(area){const raw=allocate(0x3cd4);try{return constructMousehole(raw,area,record(area,0x680,12,[0]),record(area,0xd00,12,[0]),1,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}}
 // 1000d910's +d00 row: construct (fresh 0), then StreamIn +2e0.
 function readMousehole(area,input){const raw=allocate(0x3cd4);let actor;try{actor=constructMousehole(raw,area,record(area,0x680,12,[0]),record(area,0xd00,12,[0]),0,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}
  v(actor,0x2e0,input);return actor;}
 // 10004df0 (frame 0x38: vector +18, Match +28). Unless Shell +2d, the Lair
 // leaves Area +680: a single Lair is moved just off a random side of the
 // screen and kept; otherwise it is removed, each mouse whose lair index is
 // now out of range (+3d60) picks again (+4ac), rand is drawn per mouse, the
 // Lair is deleted and the mice are listed once more (casts unused). The
 // Outline destructor body follows (the same as 100016e0 from 10005121).
 function destroyMousehole(actor,module=actor.execution.field0.module){return automatic(actor,0x38,(h,raw)=>{
  const s=actor.execution,frames=createNativeWorldFrameOutput(world);publish(s,nativeEditorOutlineTables(module).mousehole);
  const vector=record(raw,0x18,12,[0]),match=record(raw,0x28,16,[0,4,8]);let stage=0;
  const mice=()=>{const manager=global('global66a810'),projected={get field110(){return manager.field4c;},get field114(){return manager.field50;},flag109:0}; //ScreenList4c9720(g_Oberon+4c, vector, 0)
   frames.constructPredicate(match,0);match.field0=NATIVE_SCENE_KIND_PREDICATE;stage=2;createNativeSceneCandidateQuery(world).enumerate(projected,vector,match,0);stage=1;frames.destroyPredicate(match);};
  const mouse=i=>{const m=actorOf(h.readPointer(vector.field0,i*4));return m.execution.field0===NATIVE_MOUSE_SPRITE_TABLES.root?m:null;}; //10019d5a dynamic_cast<MouseSprite*>
  try{
   if(!byte(shell().flag2d)){const lairs=s.field3cc4;
    if(lairs.field4===1){const r=record(raw,0x18,16);copy(r,screenRect());r.field4=(r.fieldc-10)|0;
     if(((call('nextRandom')>>2)&1)!==0){const left=r.field0;r.field0=(left-20)|0;r.field8=(left+10-20)|0;}else{const right=r.field8;r.field0=(right+10)|0;r.field8=(right+20)|0;}
     lairVirtual(s.field3cc0,0x2c,r);}
    else{
     let i=0;const n=lairs.field4;for(;i<n;i++)if(heap(lairs.field0).readPointer(lairs.field0,i*4)===s.field3cc0)break;
     if(i<n){if(i>=((lairs.field4-1)|0))lairs.field4=(lairs.field4-1)|0; //10018800
      else{const old=record(raw,0x10,4,[0]);old.field0=lairs.field0;const fresh=allocate(lairs.field8<<2),count=(lairs.field4-1)|0;lairs.field0=fresh;lairs.field4=count;const fh=heap(fresh);
       for(let j=0;j<count;j++)fh.writePointer(fresh,j*4,null); //10018810
       for(let j=0;j<i;j++)fh.writePointer(fresh,j*4,heap(old.field0).readPointer(old.field0,j*4));for(let j=0;j<count-i;j++)fh.writePointer(fresh,(i+j)*4,heap(old.field0).readPointer(old.field0,(i+j+1)*4)); //10018840 twice
       free(old.field0);old.field0=null;}} //10019980
     vector.field4=0;vector.field8=0;vector.field0=allocate(0);stage=1;
     mice();
     for(let j=0;j<vector.field4;j++){const m=mouse(j);if(m===null)fail('MouseSprite cast result (10004df0 dereferences it)');if(m.execution.field3d60>=s.field3cc4.field4)m.execution.field3d60=createNativeMouseTarget(world).index();call('nextRandom');} //+4ac
     if(!nil(s.field3cc0)){const lair=actorOf(s.field3cc0);createNativeActorDeletion(world).invoke(lair,lair.execution.field0,0,1);s.field3cc0=null;}
     mice();for(let j=0;j<vector.field4;j++)mouse(j);
     stage=0;free(vector.field0);vector.field0=null;
    }
   }
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage>=2)frames.destroyPredicate(match);if(stage>=1)free(vector.field0);outline().destroy(actor,module);}throw e;} //states 2..1, then 100016e0
  outline().destroy(actor,module);
 });}
 // Ledge::SetBounds 4c6cc0 on Sprite_Ledge +3cc0, the exe Ledge pets stand on.
 const setLedge=(ledge,r)=>createNativeSpriteBoundary(world).setRectangle(ledge,r);
 // +2fc 10008080: 100051c0's body with Ledge::SetBounds in place of the Lair's +2c.
 function ledgeBounds(actor,out){return automatic(actor,0x34,(h,raw)=>{const s=actor.execution,b=outline().bounds(actor,record(raw,0x14,16)),ledge=s.field3cc0;
  if(!nil(ledge))setLedge(ledge,lairRect(record(raw,0x24,16),b));copy(out,b);return out;});}
 // 10007a80(editor, ledges, vector, fresh, mostDerived) on a 0x3cd4 allocation;
 // locals are the 0x494-byte frame (Ledge rect +8, rect +20, bounds +30, LoadInfo +64).
 // A fresh outline is selected before it has points, then placed from the static
 // rectangle 24f30 (no Horizon offset). The first Area +658 Ledge exactly one pixel
 // wide (a deleted Sprite_Ledge's) is reused; otherwise a Ledge(rect, 1, 1) is built.
 function constructLedge(raw,editor,ledges,vector,fresh,mostDerived=1){
  const h=heap(raw),module=editor.field0.module,tables=nativeEditorOutlineTables(module);if(h.bytes(raw).length!==0x3cd4)fail('actual0x3cd4 Sprite_Ledge allocation');
  const actor=createNativeActorStorage(h,raw,'alpo'),s=actor.execution,rv=createNativeHeapRecordViews(h,raw);for(const o of[0x3cc0,0x3cc8,0x3ccc,0x3cd0])rv.pointers.add(o);const head=rv.record(0x3cc8,12),own=rv.record(0x3cc0,4);Object.defineProperty(s,'field3cc8',{configurable:true,value:head});
  Object.defineProperty(s,'field3cc0',{configurable:true,get:()=>own.field0,set:x=>{own.field0=x;}});
  return automatic(actor,0x494,(fh,frame)=>{let stage=-1;
   try{
    if(byte(mostDerived)){s.field130=tables.ledge.vb;s.field3434=tables.ledge.hostvb;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;stage=0;}
    outline().construct(raw,module,editor,'outline',0,0x3cc8);
    publish(s,tables.ledge);stage=1;s.flag3c60=1;s.flag3c61=1;s.flag3c62=0;s.flag3c63=0;s.field3cc0=null;s.field3cb0=0xc8;s.field3cb8=2;
    let table=s.field0;const info=createNativeBreedLoadInfo(world).construct(h.bytes(frame,0x64,0x430),call('mapNativeLoadInfoId',4000),'Ledge');outline().invoke(actor,table,0x1f4,info,5);
    table=s.field0;s.field3b6c=-52000;s.flag3b78=1;outline().invoke(actor,table,0x2c,outline().invoke(actor,table,0x2fc,record(frame,0x50,16)));
    if(byte(fresh))select(actor); //1000ede0(-1)'s result is unused, then 10001990
    v(actor,0x2f8,0);
    const rect=record(frame,0x20,16),start=new DataView(call('getNativeEditorModuleStaticBytes',module,0x24f30,16).slice().buffer);
    rect.field0=start.getInt32(0,true);rect.field4=start.getInt32(4,true);rect.field8=start.getInt32(8,true);rect.fieldc=start.getInt32(12,true);
    if(byte(fresh))placement(actor,rect); //10001c80
    const item=j=>heap(ledges.field0).readPointer(ledges.field0,j*4);let i=0;
    for(const n=ledges.field4;i<n;i++){const l=item(i);if(((l.field14-l.fieldc)|0)===1){s.field3cc0=item(i);setLedge(s.field3cc0,rect);break;}}
    if(i===ledges.field4){const p=allocate(0x30);stage=2;let ledge;
     try{ledge=createNativeSpriteBoundary(world).construct(p,rect,1,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(p);throw e;} //Ledge::Ledge 4c6b50; state 2 is 10017b00
     ledge.field0=nativeEditorAreaTables(module).ledge;s.field3cc0=ledge;stage=1;
     append(ledges,s.field3cc0);} //100194c0/10019500, 100190f0
    s.field3b6c=-52000;s.flag3b78=1;
    createNativePetUtilitySprites(actor,world).register(actor); //Oberon::AddAlpo
    createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1); //MoveAlpoToHere(-1)
    if(!byte(fresh))createNativeAlpoDestruction(world).unregister(actor); //RemAlpo
    append(vector,actor); //10019740
    // Inlined bounds (10017c00, 10017cd0 per point, 10017ca0(9,9)): Ledge::SetBounds
    // with the bounds less 8, then AlpoSprite::SetDrawRect 4a8040 directly.
    const bounds=outline().bounds(actor,record(frame,0x30,16));if(!nil(s.field3cc0))setLedge(s.field3cc0,lairRect(record(frame,8,16),bounds));
    const r=record(frame,0x40,16);copy(r,bounds);createNativeAlpoDrawPoint(actor,world).setDrawRect(r);
    return actor;
   }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage>=1)outline().destroy(actor,module); //state1 100016e0
    if(stage>=0&&byte(mostDerived))createNativeReferenceHeadDestruction(world).destroy(head);}throw e;} //state0 tests the most-derived flag
  });
 }
 // Dialog New Ledge (16748, 0x4d6, on any page): PetzNew(0x3cd4), 10007a80(area,
 // +658, +cf4, 1, 1); EH state 1 (1001bf80) deletes the allocation.
 function newLedge(area){const raw=allocate(0x3cd4);try{return constructLedge(raw,area,record(area,0x658,12,[0]),record(area,0xcf4,12,[0]),1,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}}
 // 1000d910's +cf4 row: construct (fresh 0), then StreamIn +2e0; EH state 0
 // (1001ba60) deletes the allocation.
 function readLedge(area,input){const raw=allocate(0x3cd4);let actor;try{actor=constructLedge(raw,area,record(area,0x658,12,[0]),record(area,0xcf4,12,[0]),0,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}
  v(actor,0x2e0,input);return actor;}
 // 10007ed0 (frame 0x20 with its pushes: rectangle +10). The exe Ledge is never
 // removed from Area +658: Ledge::SetBounds moves it to the bottom-right screen
 // pixel (Shell +2ac's right-1, bottom-1, right, bottom), where the next
 // Sprite_Ledge finds it by its width; Shell +2d is not tested. dprintf
 // "deleting ledge" is the RET 10001810. The Outline destructor body follows
 // (inlined; the same as 100016e0), and EH state 0 runs 100016e0.
 function destroyLedge(actor,module=actor.execution.field0.module){return automatic(actor,0x20,(h,raw)=>{const s=actor.execution;publish(s,nativeEditorOutlineTables(module).ledge);
  try{const sc=screenRect(),r=record(raw,0x10,16);copy(r,sc);r.field0=(sc.field8-1)|0;r.field4=(sc.fieldc-1)|0;setLedge(s.field3cc0,r);}
  catch(e){if(Number.isInteger(e?.nativeCode))outline().destroy(actor,module);throw e;}
  outline().destroy(actor,module);
 });}
 // Sprite_Surface_Below: BelowSurfaceDesc at +3cc0 (footprint +0, hole +4, rollable +8, growable +9,
 // bounciness +c) and its contact sounds, a pfvector<mystring> at +3cd0.
 const descOf=p=>record(actorOf(p),0x3cc0,0x10),soundVector=p=>record(actorOf(p),0x3cd0,12,[0]),strings=()=>createNativeMenuStrings(world);
 // 10004490/10004630: each row's string, then the array.
 function freeSounds(sounds){const n=sounds.field4,data=sounds.field0;for(let i=0;i<n;i++){const row=strings().row(data,i);if(!nil(row.field0)){free(row.field0);row.field0=null;}}if(!nil(sounds.field0)){free(sounds.field0);sounds.field0=null;}}
 // 10018a80: grow (the 409cf0 shape), count+1, the new row an empty mystring (10018c40(row,1)).
 function appendString(sounds){const t=strings();t.ensure(sounds,(sounds.field4+1)|0);const n=(sounds.field4+1)|0;sounds.field4=n;t.construct(heap(sounds.field0).bytes(sounds.field0,(n-1)*4,4),1);return t.row(sounds.field0,n-1);}
 // 100041f0(editor, vector, fresh, mostDerived) on a 0x3cec allocation. Unwind 1001ad28: state 0
 // ~XSmartObject(+3ce0) when most derived, 2 10003cd0, 3 10004490 and 4 10004630 (the sound vector),
 // 5 ~mystring of the copied default. A fresh area takes the Editor's scene defaults (+c84..+c9f).
 function constructBelow(raw,editor,vector,fresh,mostDerived=1){
  const h=heap(raw),module=editor.field0.module,tables=nativeEditorOutlineTables(module);if(h.bytes(raw).length!==0x3cec)fail('actual0x3cec Sprite_Surface_Below allocation');
  const actor=createNativeActorStorage(h,raw,'alpo'),s=actor.execution,rv=createNativeHeapRecordViews(h,raw);for(const o of[0x3cd0,0x3ce0,0x3ce4,0x3ce8])rv.pointers.add(o);const head=rv.record(0x3ce0,12),desc=rv.record(0x3cc0,0x10),sounds=rv.record(0x3cd0,12);
  Object.defineProperty(s,'field3ce0',{configurable:true,value:head});
  let stage=-1;
  try{
   if(byte(mostDerived)){s.field130=tables.below.vb;s.field3434=tables.below.hostvb;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;stage=0;}
   outline().construct(raw,module,editor,'outline',0,0x3ce0);
   publish(s,tables.surface);s.flag3c60=0;s.flag3c61=1;s.flag3c62=1;s.flag3c63=0;stage=2;
   sounds.field8=0;sounds.field0=null;sounds.field4=0;sounds.field0=allocate(0);stage=3; //10018970(0)
   // 100044e0: capacity and count are both 0 after 10018970(0), so its reserve and release loops do nothing.
   desc.fieldc=0x32;desc.field0=0;desc.field4=0;desc.flag8=0;desc.flag9=0;sounds.field4=0;
   publish(s,tables.below);stage=4;s.field3cb8=0xd;s.field3cb0=0xcc;
   if(byte(fresh))automatic(actor,0x20,(fh,frame)=>{const point=record(frame,8,8),r=record(frame,0x10,16);point.field0=100;point.field4=0;r.field0=100;r.field4=0;r.field8=200;r.fieldc=100;
    const y=createNativePetRestoredAdmission(world).floor(editor,editor.field0,point);r.field4=(r.field4+y)|0;r.fieldc=(r.fieldc+y)|0;placement(actor,r);}); //Editor +bc GetHorizonAt
   v(actor,0x2d8,'Surface',fresh);s.field3b6c=-52000;s.flag3b78=1;
   createNativePetUtilitySprites(actor,world).register(actor); //Oberon::AddAlpo
   createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1); //MoveAlpoToHere(-1)
   if(!byte(fresh))createNativeAlpoDestruction(world).unregister(actor); //RemAlpo
   else{const ed=record(s.field3cbc,0xc84,0x1c,[0x10]);desc.field0=ed.field0;desc.field4=ed.field4;desc.flag8=ed.flag8;desc.flag9=ed.flag9;desc.fieldc=ed.fieldc;
    for(let i=0;i<ed.field14;i++)automatic(actor,4,(th,frame)=>{const temp=record(frame,0,4,[0]);let live=false; //the mostDerived argument slot holds the temporary
     try{createNativeOberonAreaLoading(world).constructString(temp,heap(ed.field10).readPointer(ed.field10,i*4));live=true;strings().assign(appendString(sounds),temp);}
     finally{if(live&&!nil(temp.field0)){free(temp.field0);temp.field0=null;}}});} //mystring(const char*), 10018a80, operator=, ~mystring
   append(vector,actor);return actor; //10018e50
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage>=3)freeSounds(sounds);if(stage>=2)outline().destroy(actor,module);
    if(stage>=0)createNativeReferenceHeadDestruction(world).destroy(head);}throw e;}
 }
 // Dialog New Area (1683e) on page 12: PetzNew(0x3cec) then 100041f0(area, +d0c, 1, 1);
 // EH state 2 (1001bf96) deletes the allocation (10017b00).
 function newBelowArea(area){const raw=allocate(0x3cec);try{return constructBelow(raw,area,record(area,0xd0c,12,[0]),1,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}}
 // 1000d910's +d0c row: construct (fresh 0), +3cc0 (4), +3cc4 (4), +3cc8 (1), +3cc9 (1), +3ccc (4),
 // the sound vector (count, 10018110, mystring::StreamIn per row: the caller's readSounds), then +2e0.
 function readBelow(area,input,read,readSounds){const raw=allocate(0x3cec);let actor;try{actor=constructBelow(raw,area,record(area,0xd0c,12,[0]),0,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}
  const h=heap(actor);for(const [o,n]of[[0,4],[4,4],[8,1],[9,1],[0xc,4]])read(input,h.bytes(actor,0x3cc0+o,n),n);readSounds(soundVector(actor));v(actor,0x2e0,input);return actor;}
 // 1000cee4's row: +3cc0, +3cc4, +3cc8, +3cc9, +3ccc; then 10018340 (the sounds) and StreamOut +2dc.
 function saveBelow(object,out){const b=heap(object).bytes(object,0x3cc0,0x10);for(const [o,n]of[[0,4],[4,4],[8,1],[9,1],[0xc,4]])out.write(b.subarray(o,o+n),n);}
 // 10004680 (10004600 then ~XSmartObject(+3ce0) and PetzDelete): ~BelowSurfaceDesc (each row with
 // 10017b00, then the array), then the Outline destructor body (inlined; the same as 100016e0).
 function destroyBelow(actor,module=actor.execution.field0.module){freeSounds(soundVector(actor));outline().destroy(actor,module);}
 // 10004800 HandleOutlineMenu (and Sprite_Interaction's 10008c10, the same body on its +3ccc sounds): 0x2ee0+i plays sound i (XSoundPlay 1000ec30, flag 1), 0x32c8+i stops
 // the Editor's sounds (XSound::XSoundStopMine on +ae8), 0x36b0+i removes row i: a row at or past
 // the last pops the last one; any other rebuilds the array (capacity kept, 10018c40, operator= for
 // the rows before and after it, then every old row and the old array are deleted).
 function belowMenu(actor,id,sounds=soundVector(actor)){const s=actor.execution;
  if(id>=0x2ee0&&id<0x32c8)use('playNativeEditorSound1000ec30',(a,n,f)=>createNativeEditorSounds(world).play(a,n,f),s.field3cbc,heap(sounds.field0).readPointer(sounds.field0,(id-0x2ee0)*4),1);
  if(id>=0x32c8&&id<0x36b0)use('stopNativeEditorSoundsXSoundStopMine',a=>createNativeEditorSounds(world).stop(a),s.field3cbc);
  if(id<0x36b0||id>=0x3a98)return;const index=(id-0x36b0)|0,t=strings();
  if(index>=((sounds.field4-1)|0)){const n=(sounds.field4-1)|0;sounds.field4=n;const row=t.row(sounds.field0,n);if(!nil(row.field0)){free(row.field0);row.field0=null;}return;} //10019010(0)
  const old=sounds.field0,fresh=allocate(sounds.field8<<2),n=(sounds.field4-1)|0;sounds.field0=fresh;sounds.field4=n;t.construct(fresh,n);
  for(let j=0;j<index;j++)t.assign(t.row(fresh,j),t.row(old,j));for(let j=index;j<n;j++)t.assign(t.row(fresh,j),t.row(old,j+1));
  for(let j=0;j<=n;j++){const row=t.row(old,j);if(!nil(row.field0)){free(row.field0);row.field0=null;}}free(old);}
 // 10017650(menu, sounds, 7): the three row labels (strings 0x2048..0x204a), then per sound a
 // CreatePopupMenu with Play/Stop/separator/Remove (ids 0x2ee0/0x32c8/0x36b0 + i) inserted into
 // submenu 7 under the sound's name; without sounds, string 0x2041 as row 10. Frame 0x4dc:
 // MENUITEMINFOA rows at +0 (the sound), +2c, +58, +84, +b0 (separator), strings +dc, +1dc, +2dc, +3dc.
 function soundMenu(actor,menu,sounds,position){return automatic(actor,0x4dc,(h,raw)=>{
  const b=h.bytes(raw),d=new DataView(b.buffer,b.byteOffset,b.length),span=(o,n)=>h.bytes(raw,o,n),load=world.loadStringA,insert=world.insertMenuItemA;
  const strlen=x=>{const t=heap(x).bytes(x),n=t.indexOf(0);if(n<0)fail('terminated menu text');return n;};
  captured(load,'LoadStringA',shell().field518,0x2048,span(0x1dc,0x100),0x100);captured(load,'captured LoadStringA',shell().field518,0x2049,span(0x2dc,0x100),0x100);captured(load,'captured LoadStringA',shell().field518,0x204a,span(0x3dc,0x100),0x100);
  b.fill(0,0,0x2c);d.setUint32(0,0x2c,true);d.setUint32(4,0x16,true);d.setUint32(8,0,true);d.setUint32(0x10,0xa,true);for(const o of[0x2c,0x58,0x84,0xb0])b.copyWithin(o,0,0x2c);
  h.writePointer(raw,0x50,span(0x1dc,0x100));d.setUint32(0x54,strlen(span(0x1dc,0x100)),true);h.writePointer(raw,0x7c,span(0x2dc,0x100));d.setUint32(0x80,strlen(span(0x2dc,0x100)),true);
  d.setUint32(0xb4,0x10,true);d.setUint32(0xb8,0x800,true);h.writePointer(raw,0xa8,span(0x3dc,0x100));d.setUint32(0xac,strlen(span(0x3dc,0x100)),true);
  let i=0;
  for(;i<sounds.field4;i++){const sub=captured(world.createPopupMenu,'CreatePopupMenu');d.setUint32(0x3c,i+0x2ee0,true);d.setUint32(0x68,i+0x32c8,true);d.setUint32(0x94,i+0x36b0,true);
   for(const o of[0x2c,0x58,0xb0,0x84])captured(insert,'InsertMenuItemA',sub,-1,1,span(o,0x2c));
   const name=heap(sounds.field0).readPointer(sounds.field0,i*4);h.writePointer(raw,0x24,name);d.setUint32(0x28,strlen(name),true);h.writePointer(raw,0x14,sub);
   captured(insert,'captured InsertMenuItemA',captured(world.getSubMenu,'GetSubMenu',menu,position),-1,1,span(0,0x2c));}
  if(i!==0)return;
  const none=span(0xdc,0x100);none[0]=call('getNativeEditorModuleStaticBytes',actor.execution.field0.module,0x24f50,1)[0];none.fill(0,1);
  captured(load,'captured LoadStringA',shell().field518,0x2041,none,0x100);h.writePointer(raw,0x24,none);d.setUint32(0x28,strlen(none),true);
  captured(insert,'captured InsertMenuItemA',captured(world.getSubMenu,'GetSubMenu',menu,position),-1,1,span(0,0x2c));
 });}
 // +304 10015210: the base popup, then CheckMenuItem (one captured import) for footprint 0x4e57+n,
 // hole 0x4e5e+n, Rollable and Growable Yes/No, and 10017650 for submenu 7 (Contact Soundz).
 function belowPopup(actor){const d=descOf(actor),menu=popup(actor),check=world.checkMenuItem;
  captured(check,'CheckMenuItem',menu,(d.field0+0x4e57)|0,8);captured(check,'captured CheckMenuItem',menu,(d.field4+0x4e5e)|0,8);captured(check,'captured CheckMenuItem',menu,0x4e62+(byte(d.flag8)===0?1:0),8);captured(check,'captured CheckMenuItem',menu,0x4e64+(byte(d.flag9)===0?1:0),8);
  soundMenu(actor,menu,soundVector(actor),7);return menu;}
 const castBelow=p=>{if(nil(p)||nativeEditorOutlineKind(actorOf(p).execution.field0)!=='below')fail('Sprite_Surface_Below RTTI result (the original dereferences it)');return actorOf(p);};
 // PushEventToAllPetz(event, Get_EmptySprite(), Get_g_CursorSprite(), 0), as page 9's 166df.
 function pushEvent(event){const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'),empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');if(world.notifyNativeEditorEvent4cefd0===undefined)createNativeAlpoDestruction(world).notify(event,empty,cursor,0);else call('notifyNativeEditorEvent4cefd0',event,empty,cursor,0);}
 // EditorMessage 10017920 and the inline diagnostics: the RET dprintf 10001810, then the
 // "random included coordinate" rand draws of the outline (100022e0's shape).
 const diagnostic=p=>{if(!nil(p))randomPoint(actorOf(p));};
 // UpdateHole 10012560: making a hole where there was none first pushes event 0x35 to every pet.
 function updateHole(area,n){const target=()=>heap(area).readPointer(area,0xf74),d=descOf(castBelow(target())),old=d.field4;
  if(old!==0&&n===0)diagnostic(target());else if(old===0&&n!==0){pushEvent(0x35);diagnostic(target());}else if(old!==n)diagnostic(target());
  d.field4=n;}
 // Area_Editor::PlayFootstep 1000ee80 (Editor +10c; locals: the letters "\0CDSW\0" of 24d54 at +0,
 // the name at +8). One of the point's contact sounds (GetPropertyAt -9912) plays at random through
 // XSoundPlay 1000ec30 (flag 0), which is not recovered. Unless the foot is 2 or the flag is set, a
 // footprint (-9910) letter makes "%c1" and an exe Sprite_Foot 4e8140 with the Editor's tables,
 // GetNewSessionID(4000), InitFoot 4e8220 and Oberon::MoveAlpoToHost(foot, area, -1). Unlike
 // DownloadArea's 4b0530 it plays no footstep sound.
 function playFootstep(area,point,_dog,kind,flag){return automatic(area,0x3c,(h,raw)=>{
  const property=key=>createNativeAlpoPhysicsArea(world).editorProperty(area,key,point),sounds=property(-9912),count=new DataView(sounds.buffer,sounds.byteOffset,8).getInt32(4,true);
  if(count>0){const index=((call('nextRandom')>>2)%count)|0,data=h.readPointer(sounds,0);use('playNativeEditorSound1000ec30',(a,n,f)=>createNativeEditorSounds(world).play(a,n,f),area,heap(data).readPointer(data,index*4),0);}
  if(kind===2||(Number(flag)&255))return;
  const footprint=property(-9910),letters=h.bytes(raw,0,6);letters.set(call('getNativeEditorModuleStaticBytes',area.field0.module,0x24d54,6));
  if(footprint<0||footprint>5)fail('footprint letter index within 24d54');if(!letters[footprint])return;
  const name=h.bytes(raw,8,3);name.set([letters[footprint],0x31,0]); //sprintf "%c1"
  const pending=call('allocateNativePetConstruction',0x3c6c);if(nil(pending))return;
  let foot;try{foot=use('constructNativeFootprint4e8140',(r,f)=>createNativeFootprint(world).construct(r,f),pending,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(pending);throw e;}
  const t=nativeEditorAreaTables(area.field0.module),s=foot.execution;registerNativeEditorFootprintRoot(t.footprint);s.field0=t.footprint;s.field364c.field0=t.footprintMember;s.field3c60.field0=t.footprintHead;
  const id=use('allocateNativeFootprintId4ac930',n=>createNativeAlpoIdAllocation(null,world).getUniqueId(n),4000);
  use('initializeNativeFootprint4e8220',(...a)=>createNativeFootprint(world).initialize(...a),foot,id,point,name);
  use('addNativeFootprint4cdf00',(...a)=>createNativeSceneMembership(world).moveToArea(...a),global('global66a810'),foot,area,-1);
 });}
 // Sprite_Path fields after the Outline: speed +3cc0, offscreen pause +3cc4 (an index into Editor +f14 by /101),
 // direction +3cc8, the bitmap names +3ccc (pfvector<mystring>), embedded bitmaps +3cd8 (pfvector<XMemory*>),
 // transparency +3ce4 (-1 none, -2 upper left), frame rate +3ce8, frame direction +3cec, the flying
 // Sprite_StaticBMP +3cf0, the next start tick +3cf4, its segment +3cf8, travel sign +3d1c, +3d20, frame step +3d24.
 const PATH_FIELDS=[0x3cc0,0x3cc4,0x3cc8,0x3cd0,0x3ce4,0x3ce8,0x3cf0,0x3cf4,0x3cf8,0x3d1c,0x3d20,0x3d24];
 const pathVector=(p,o)=>record(actorOf(p),o,12,[0]);
 // 10017ee0 SetSize: grow to max(n, 2*capacity or 1), zero the added points, count n.
 function setPointCount(s,n){if(n>s.field3c6c){let cap=Math.max(s.field3c6c<<1,1);if(n>cap)cap=n;const old=s.field3c64;s.field3c6c=cap;const fresh=allocate(cap<<3),fb=heap(fresh).bytes(fresh);if(s.field3c68>0)fb.set(heap(old).bytes(old).subarray(0,s.field3c68*8));s.field3c64=fresh;free(old);}
  if(n>s.field3c68)heap(s.field3c64).bytes(s.field3c64).fill(0,s.field3c68*8,n*8);s.field3c68=n;}
 // GetOffscreenPauseSeconds 10005fa0 (inlined by StreamIn and UpdateBMPSprite): Editor +f14[(+f18 * +3cc4)/101] * 1000.
 function pauseMs(s){const table=record(s.field3cbc,0xf14,12,[0]),index=Math.trunc(Math.imul(table.field4,s.field3cc4)/101),b=heap(table.field0).bytes(table.field0,index*4,4);return Math.imul(new DataView(b.buffer,b.byteOffset,4).getInt32(0,true),1000);}
 // 10005820(editor, vector, fresh, mostDerived) on a 0x3d34 allocation; locals are the 0x458-byte frame
 // (bounds +18, LoadInfo +28). Unwind 1001af01: state 0 ~XSmartObject(+3d28) when most derived, 1 100016e0,
 // 2 10004490 (+3ccc), 3 10005cb0 (+3cd8). A fresh path is the line (0,75)-(1024,75), moved down by 40 while a
 // two-point object of the page has the same points, and back to 75 once it passes the screen bottom less 10.
 function constructPath(raw,editor,vector,fresh,mostDerived=1){
  const h=heap(raw),module=editor.field0.module,tables=nativeEditorOutlineTables(module);if(h.bytes(raw).length!==0x3d34)fail('actual0x3d34 Sprite_Path allocation');
  const actor=createNativeActorStorage(h,raw,'alpo'),s=actor.execution,rv=createNativeHeapRecordViews(h,raw);for(const o of[0x3ccc,0x3cd8,0x3cf0,0x3d28,0x3d2c,0x3d30])rv.pointers.add(o);
  const head=rv.record(0x3d28,12),own=rv.record(0x3cc0,0x68),bitmaps=rv.record(0x3ccc,12),memories=rv.record(0x3cd8,12);Object.defineProperty(s,'field3d28',{configurable:true,value:head});
  for(const o of PATH_FIELDS){const local=`field${(o-0x3cc0).toString(16)}`;Object.defineProperty(s,`field${o.toString(16)}`,{configurable:true,get:()=>own[local],set:x=>{own[local]=x;}});}
  Object.defineProperty(s,'flag3cec',{configurable:true,get:()=>own.flag2c,set:x=>{own.flag2c=x;}});
  return automatic(actor,0x458,(fh,frame)=>{let stage=-1;
   try{
    if(byte(mostDerived)){s.field130=tables.path.vb;s.field3434=tables.path.hostvb;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;stage=0;}
    outline().construct(raw,module,editor,'outline',0,0x3d28);stage=1;
    bitmaps.field8=0;bitmaps.field0=null;bitmaps.field4=0;bitmaps.field0=allocate(0);stage=2; //10018970(0)
    memories.field8=0;memories.field0=null;memories.field4=0;memories.field0=allocate(0); //10018d90(0)
    publish(s,tables.path);stage=3;s.field3cf0=null;s.field3cf4=0;s.flag3c60=0;s.flag3c61=0;s.flag3c62=1;s.flag3c63=0;s.field3ce4=-1;
    const r=call('nextRandom');s.field3cb8=0xe;s.field3cb0=0xdc;s.field3d1c=(r&1)!==0?-1:1;s.field3cc0=0x32;s.field3ce8=0x32;s.field3cc8=0;s.field3cc4=0xe;s.field3d20=0;s.flag3cec=0;s.field3d24=1; //CRT rand
    if(byte(fresh)){insertPoint(s,s.field3c68,{field0:0,field4:0x4b});insertPoint(s,s.field3c68,{field0:0x400,field4:0x4b}); //100188b0 twice
     const page=pageVector(s.field3cbc);if(page===null)fail('Editor page vector (10005820 dereferences it)');
     search:for(;;){let unique=true;
      for(let i=0;i<page.field4;i++){const o=child(page,i).execution;if(o.field3c68!==2)continue;
       if(X(o,0)===X(s,0)&&Y(o,0)===Y(s,0)&&X(o,1)===X(s,1)&&Y(o,1)===Y(s,1)){unique=false;setPoint(s,0,X(s,0),Y(s,0)+0x28);setPoint(s,1,X(s,1),Y(s,1)+0x28);
        if(Y(s,0)>((screenRect().fieldc-10)|0)){setPoint(s,0,0,0x4b);setPoint(s,1,0x400,0x4b);break search;}}} //Shell +2b8
      if(unique)break;}}
    let table=s.field0;const info=createNativeBreedLoadInfo(world).construct(h.bytes(frame,0x28,0x430),call('mapNativeLoadInfoId',4000),'Path');outline().invoke(actor,table,0x1f4,info,5);
    table=s.field0;s.field3b6c=-52000;s.flag3b78=1;outline().invoke(actor,table,0x2c,outline().invoke(actor,table,0x2fc,record(frame,0x18,16)));
    if(byte(fresh))select(actor); //10001990
    v(actor,0x2f8,0);s.field3b6c=-52000;s.flag3b78=1;
    createNativePetUtilitySprites(actor,world).register(actor); //Oberon::AddAlpo
    createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1); //MoveAlpoToHere(-1)
    if(!byte(fresh))createNativeAlpoDestruction(world).unregister(actor); //RemAlpo
    append(vector,actor);return actor;
   }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage>=3)free(memories.field0); //10005cb0
     if(stage>=2)freeSounds(bitmaps);if(stage>=1)outline().destroy(actor,module); //10004490, 100016e0
     if(stage>=0)createNativeReferenceHeadDestruction(world).destroy(head);}throw e;}
  });
 }
 // Dialog New Path (168e9, 0x4ec): PetzNew(0x3d34), 10005820(area, +d24, 1, 1); EH state 0 (1001bfac) deletes it.
 function newPath(area){const raw=allocate(0x3d34);try{return constructPath(raw,area,record(area,0xd24,12,[0]),1,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}}
 // 1000d910's +d24 row (1000df51): construct (fresh 0; EH state 5, 1001ba97, deletes the allocation),
 // then +318 StreamIn(input, flag). readStrings(vector, count) is the reader's 10018110 and mystring::StreamIn rows.
 function readPath(area,input,flag,readStrings){const raw=allocate(0x3d34);let actor;try{actor=constructPath(raw,area,record(area,0xd24,12,[0]),0,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}
  streamInPath(actor,input,flag,readStrings);return actor;}
 // +318 10005fe0(istream, flag); frame 0x28: bitmap count +0, XMemory count +4, bounds +8 and +18. The point
 // count is read into the istream argument slot. With flag 1 (the Editor) a bitmap name that fails
 // Petz5Filmstrip::CheckForValidBitmap 436ef0(name, 1, 0) drops every name. Then +3cf4 is the tick count plus
 // rand % (the offscreen pause in ms + 1).
 function streamInPath(actor,input,flag,readStrings){return automatic(actor,0x28,(h,raw)=>{
  const s=actor.execution,rd=(out,n)=>call('readNativePetSaveStream',input,out,n),at=(o,n)=>h.bytes(actor,o,n),local=o=>{const b=h.bytes(raw,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
  const slot=new Uint8Array(4);rd(slot,4);setPointCount(s,new DataView(slot.buffer).getInt32(0,true));rd(heap(s.field3c64).bytes(s.field3c64).subarray(0,s.field3c68*8),s.field3c68*8);rd(at(0x3cb4,1),1);
  let table=s.field0;outline().invoke(actor,table,0x2c,outline().invoke(actor,table,0x2fc,record(raw,8,16)));
  for(const o of[0x3cc0,0x3cc4,0x3cc8])rd(at(o,4),4);
  rd(h.bytes(raw,0,4),4);const bitmaps=pathVector(actor,0x3ccc);readStrings(bitmaps,local(0));
  rd(at(0x3ce8,4),4);rd(at(0x3cec,1),1);rd(at(0x3ce4,4),4);
  if(byte(flag))for(let i=0;i<bitmaps.field4;i++){const name=strings().row(bitmaps.field0,i).field0,valid=world.validateNativeEditorPathBitmap436ef0===undefined?createNativeEditorBitmap(world).check(actor,name,1,0):call('validateNativeEditorPathBitmap436ef0',name,1,0);
   if(valid!==0){for(let j=0;j<bitmaps.field4;j++){const row=strings().row(bitmaps.field0,j);if(!nil(row.field0)){free(row.field0);row.field0=null;}}bitmaps.field4=0;break;}} //10019010(0) per row
  // The embedded bitmaps (100061d5): PetzNew(0x20), XMemory(0) with the Editor's table 1f804 and XMemory::StreamIn; flag 0
  // appends it to +3cd8 (growth 100196a0/100196e0, the null row 10019040); flag 1 (1000620c..10006262) keeps it nowhere. The Editor
  // reads a saved playscene's file with flag 1 (1000fc80 -> 100101a0(1)), and that file carries the embedded bitmaps, so
  // the original loses one XMemory for each picture of a flying sprite whenever a playscene is chosen; here it is deleted
  // through its own +0 (10006300), as the path's destructor deletes the kept ones.
  rd(h.bytes(raw,4,4),4);for(let i=0;i<local(4);i++){const p=allocate(0x20);let memory;try{memory=createNativeRawMemory(world).construct(nativeMemoryStorage(p),null);memory.field0=NATIVE_EDITOR_MEMORY_VTABLE;}catch(e){if(Number.isInteger(e?.nativeCode))free(p);throw e;}
   createNativeEditorMenuIcon(world).streamMemory(memory,input);
   if(!byte(flag)){const v=pathVector(actor,0x3cd8),wanted=(v.field4+1)|0;if(wanted>v.field8){const capacity=Math.max(wanted,v.field8<<1>=1?v.field8<<1:1),old=v.field0;v.field8=capacity;const fresh=allocate(capacity<<2);heap(fresh).bytes(fresh,0,v.field4*4).fill(0);v.field0=fresh;for(let k=0;k<v.field4;k++)heap(fresh).writePointer(fresh,k*4,heap(old).readPointer(old,k*4));free(old);}
    v.field4=wanted;heap(v.field0).writePointer(v.field0,(wanted-1)*4,null);heap(v.field0).writePointer(v.field0,(wanted-1)*4,memory);}
   else createNativeActorDeletion(world).invoke(memory,memory.field0,0,1);}
  const ms=(pauseMs(s)+1)|0,r=call('nextRandom');if(ms===0)fail('nonzero native IDIV divisor');s.field3cf4=((r%ms)+(call('getTickCount')>>>0))|0; //CRT rand, then GetTickCount
  table=s.field0;outline().invoke(actor,table,0x2c,outline().invoke(actor,table,0x2fc,record(raw,0x18,16)));
 });}
 // +31c 10006320(ostream, flag): the points, +3cb4, +3cc0, +3cc4, +3cc8, the names (mystring::StreamOut, the
 // caller's writeString), +3ce8, +3cec, +3ce4, then the embedded bitmap count: 0 unless flag 0 has names, which
 // embeds each file (CheckForValidBitmap, XMemory::XLoadFromFile "rb", XMemory::StreamOut).
 function streamOutPath(actor,out,flag,writeString){const s=actor.execution,h=heap(actor),w=(o,n)=>out.write(h.bytes(actor,o,n),n),bitmaps=pathVector(actor,0x3ccc);
  w(0x3c68,4);out.write(nil(s.field3c64)?new Uint8Array(0):heap(s.field3c64).bytes(s.field3c64),s.field3c68<<3);w(0x3cb4,1);
  for(const o of[0x3cc0,0x3cc4,0x3cc8,0x3cd0])w(o,4);for(let i=0;i<bitmaps.field4;i++)writeString(out,strings().row(bitmaps.field0,i).field0);
  w(0x3ce8,4);w(0x3cec,1);w(0x3ce4,4);
  // 1000640f (frame 0x30, XMemory +10): the count, then each file's embedded copy (CheckForValidBitmap(name, 1, 1),
  // XMemory(0), XLoadFromFile(name, "rb", 0, 1), StreamOut, ~XMemory).
  if(!byte(flag)&&bitmaps.field4!==0){const n=new Uint8Array(4);new DataView(n.buffer).setInt32(0,bitmaps.field4,true);out.write(n,4);for(let i=0;i<bitmaps.field4;i++)automatic(actor,0x30,(hh,raw)=>media().embedFile(actor,strings().row(bitmaps.field0,i).field0,out,hh.bytes(raw,0x10,0x20)));return;}
  out.write(new Uint8Array(4),4);}
 // 10005cd0 (from 10005c80, which then runs ~XSmartObject(+3d28) and PetzDelete): the flying sprite and each
 // embedded bitmap through their +0, the names, then the Outline destructor body (the same as 100016e0).
 function destroyPath(actor,module=actor.execution.field0.module){const s=actor.execution,memories=pathVector(actor,0x3cd8);publish(s,nativeEditorOutlineTables(module).path);
  if(!nil(s.field3cf0)){const sprite=actorOf(s.field3cf0);createNativeEditorPathSprite(world).invoke(sprite,sprite.execution.field0,0,1);s.field3cf0=null;} //+0(1): 10005680
  for(let i=0;i<memories.field4;i++){const m=heap(memories.field0).readPointer(memories.field0,i*4);if(!nil(m)){createNativeActorDeletion(world).invoke(m,m.field0,0,1);heap(memories.field0).writePointer(memories.field0,i*4,null);}} //+0(1): 10006300
  memories.field4=0;if(!nil(memories.field0)){free(memories.field0);memories.field0=null;}
  freeSounds(pathVector(actor,0x3ccc));outline().destroy(actor,module);}
 // +30c 10006770: RemovePoint, then the sprite's segment +3cf8 steps back when the point is at or before it.
 function removePathPoint(s,i){removePoint(s,i);if(i<=s.field3cf8)s.field3cf8=(s.field3cf8-1)|0;}
 // +310 100067d0: 100183b0 (InsertPoint's growth), then only a flying sprite (+3cf0) adjusts its segment (100067fe).
 function insertPathPoint(actor,i,point){insertPoint(actor.execution,i,point);createNativeEditorPathSprite(world).insertedPoint(actor,i);}
 // +314 100069c0 (each Editor update, 1000c030): no sprite and no bitmaps returns; otherwise the next start
 // (+3cf4 plus the offscreen pause) is compared with GetTickCount before a Sprite_StaticBMP is launched and flown.
 function updatePathSprite(actor){return createNativeEditorPathSprite(world).update(actor);}
 // +304 100064d0 (frame 0x30: this +0, MENUITEMINFOA +4): the base popup, Travel Direction and Transparent
 // Color checks; without bitmaps Travel Speed, Offscreen Pause and Start Sprite Now and the submenus holding
 // 0x4eec and 0x4ef3 are grayed; with at most one the Frame Direction submenu and Frame Rate are removed;
 // then the Frame Direction check (which RemoveMenu has already taken out).
 function pathPopup(actor){return automatic(actor,0x30,(h,raw)=>{const s=actor.execution,menu=popup(actor),check=world.checkMenuItem,enable=world.enableMenuItem,remove=world.removeMenu,info=h.bytes(raw,4,0x2c),d=new DataView(info.buffer,info.byteOffset,0x2c);
  captured(check,'CheckMenuItem',menu,(s.field3cc8+0x4eec)|0,8);captured(check,'captured CheckMenuItem',menu,s.field3ce4===-1?0x4ef3:s.field3ce4===-2?0x4ef4:0x4ef5,8);
  // The position of the submenu holding id: GetMenuItemInfoA(MIIM_SUBMENU) by position, GetMenuItemID until -1.
  const holder=id=>{for(let pos=0;;pos++){d.setUint32(0,0x2c,true);d.setUint32(4,4,true);if(!captured(world.getMenuItemInfoA,'GetMenuItemInfoA',menu,pos,0x400,info))return -1;const sub=h.readPointer(raw,4+0x14);if(nil(sub))continue;
   for(let i=0;;i++){const item=captured(world.getMenuItemID,'GetMenuItemID',sub,i);if(item===id)return pos;if(item===-1)break;}}};
  if(s.field3cd0===0){for(const id of[0x4eea,0x4eeb,0x4ee8])captured(enable,'EnableMenuItem',menu,id,1);captured(enable,'captured EnableMenuItem',menu,holder(0x4eec),0x401);captured(enable,'captured EnableMenuItem',menu,holder(0x4ef3),0x401);}
  if(s.field3cd0<=1){captured(remove,'RemoveMenu',menu,holder(0x4ef2),0x400);captured(remove,'captured RemoveMenu',menu,0x4ef0,0);}
  captured(check,'captured CheckMenuItem',menu,0x4ef1+(byte(s.flag3cec)!==0?1:0),8);return menu;});}
 // +2f4 100078c0(hwnd, wParam, lParam) for 0x4ee8..0x4ef5: Start Sprite Now clears +3cf4; Load Bitmap is the
 // Editor's 10013cb0(hwnd); Travel Direction sets +3cc8 and the sign +3d1c (Random draws it: odd 1, even -1);
 // Frame Direction sets +3cec (Forwards also +3d24 = 1); Transparent Color None/Upper Left set +3ce4, and
 // Specify... is DialogBoxParamA(0xdd, GetRGBDialogProc 10007750) under s_EditorDialogBoxActive (10024f20).
 function pathMenu(actor,hwnd,wParam){const s=actor.execution,id=wParam&65535;
  switch(id-0x4ee8){
   case 0:s.field3cf4=0;return;
   case 1:return call('loadNativeEditorPathBitmap10013cb0',s.field3cbc,hwnd);
   case 4:case 5:case 6:case 7:{const k=id-0x4eec;if(k===s.field3cc8)return;if(k===0)s.field3d1c=1;else if(k===1)s.field3d1c=-1;else if(k===3)s.field3d1c=(call('nextRandom')&1)!==0?1:-1;s.field3cc8=k;return;}
   case 9:s.flag3cec=0;s.field3d24=1;return;
   case 10:s.flag3cec=1;return;
   case 11:s.field3ce4=-1;return;
   case 12:s.field3ce4=-2;return;
   case 13:if(call('getNativeEditorModuleStaticBytes',s.field3cbc.field0.module,0x24f20,1)[0])return;return call('chooseNativeEditorPathColor10007925',actor,hwnd);
  }}
 // Sprite_Interaction fields after the Outline: shown in its host +3cc0 (byte), Show Bitmap +3cc4 (0 Toggle on Click,
 // 1 Show While Clicked, 2 Play Animation Once), its Sprite_BMP +3cc8, the sounds +3ccc (pfvector<mystring>) and
 // the transparent colour +3cd8 (-1 none, -2 upper left). A Sprite_BMP needs a loaded bitmap (Browse 10013cb0 or a
 // saved one), so every branch that reaches one is an explicit boundary.
 const interactionSounds=p=>record(actorOf(p),0x3ccc,12,[0]);
 const i32=(p,o)=>{const b=heap(p).bytes(p,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},bv=(p,slot,...a)=>v(actorOf(p),slot,...a);
 const media=()=>createNativeEditorMedia(world),hostName=a=>world.getNativeEditorObjectHostName4a6de0===undefined?heap(a).readPointer(a,0x3b64):call('getNativeEditorObjectHostName4a6de0',a); //AlpoSprite::GetInHostName 4a6de0
 // 10008190(editor, vector, fresh, mostDerived) on a 0x3cec allocation; locals are the 0x464-byte frame (rectangle and
 // bounds +0, draw rectangle +20, LoadInfo +34). Unwind 1001b080: state 0 ~XSmartObject(+3ce0) when most derived,
 // 1 100016e0, 2 10004490 (+3ccc). A fresh interaction is placed from 100,100,200,200 (no Horizon offset); the
 // bounds go straight to AlpoSprite::SetDrawRect before InitAlpoSprite.
 function constructInteraction(raw,editor,vector,fresh,mostDerived=1){
  const h=heap(raw),module=editor.field0.module,tables=nativeEditorOutlineTables(module);if(h.bytes(raw).length!==0x3cec)fail('actual0x3cec Sprite_Interaction allocation');
  const actor=createNativeActorStorage(h,raw,'alpo'),s=actor.execution,rv=createNativeHeapRecordViews(h,raw);for(const o of[0x3cc8,0x3ccc,0x3ce0,0x3ce4,0x3ce8])rv.pointers.add(o);
  const head=rv.record(0x3ce0,12),own=rv.record(0x3cc0,0x1c),sounds=rv.record(0x3ccc,12);Object.defineProperty(s,'field3ce0',{configurable:true,value:head});
  for(const o of[4,8,0x18]){const local=`field${o.toString(16)}`;Object.defineProperty(s,`field${(0x3cc0+o).toString(16)}`,{configurable:true,get:()=>own[local],set:x=>{own[local]=x;}});}
  Object.defineProperty(s,'flag3cc0',{configurable:true,get:()=>own.flag0,set:x=>{own.flag0=x;}});
  return automatic(actor,0x464,(fh,frame)=>{let stage=-1;
   try{
    if(byte(mostDerived)){s.field130=tables.interaction.vb;s.field3434=tables.interaction.hostvb;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;stage=0;}
    outline().construct(raw,module,editor,'outline',0,0x3ce0);stage=1;
    sounds.field0=null;sounds.field4=0;sounds.field8=0;sounds.field0=allocate(0); //pfvector<mystring>(0) inlined: PetzNew(0)
    publish(s,tables.interaction);stage=2;
    s.field3cc8=null;s.flag3c60=0;s.flag3c61=1;s.flag3c62=1;s.flag3c63=0;s.flag3cc0=0;s.field3cd8=-1;s.field3cc4=0;s.field3cb0=0xcf;s.field3cb8=0xf;
    if(byte(fresh)){const r=record(frame,0,16);r.field0=100;r.field4=100;r.field8=200;r.fieldc=200;placement(actor,r);} //10001c80
    // Inlined bounds (10017cd0 per point, then -9/+9), then AlpoSprite::SetDrawRect 4a8040 directly.
    const r=record(frame,0x20,16);copy(r,outline().bounds(actor,record(frame,0,16)));createNativeAlpoDrawPoint(actor,world).setDrawRect(r);
    let table=s.field0;const info=createNativeBreedLoadInfo(world).construct(h.bytes(frame,0x34,0x430),call('mapNativeLoadInfoId',4000),'Interaction');outline().invoke(actor,table,0x1f4,info,5);
    table=s.field0;s.field3b6c=-52000;s.flag3b78=1;outline().invoke(actor,table,0x2c,outline().invoke(actor,table,0x2fc,record(frame,0x20,16)));
    if(byte(fresh))select(actor); //1000ede0(-1)'s result is unused, then 10001990
    v(actor,0x2f8,0);s.field3b6c=-52000;s.flag3b78=1;
    createNativePetUtilitySprites(actor,world).register(actor); //Oberon::AddAlpo
    createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1); //MoveAlpoToHere(-1)
    if(!byte(fresh))createNativeAlpoDestruction(world).unregister(actor); //RemAlpo
    append(vector,actor);return actor; //100198a0
   }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage>=2)freeSounds(sounds);if(stage>=1)outline().destroy(actor,module); //10004490, 100016e0
    if(stage>=0&&byte(mostDerived))createNativeReferenceHeadDestruction(world).destroy(head);}throw e;} //state0 tests the most-derived flag
  });
 }
 // Dialog New Interaction (16923, 0x4f3, on any page): PetzNew(0x3cec), 10008190(area, +d30, 1, 1); EH state 5 deletes it.
 function newInteraction(area){const raw=allocate(0x3cec);try{return constructInteraction(raw,area,record(area,0xd30,12,[0]),1,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}}
 // 1000d910's +d30 row (1000de77): construct (fresh 0; EH state 4 deletes the allocation), then +314 StreamIn(input, flag).
 // readStrings(vector, count) is the reader's 10018110 and mystring::StreamIn rows.
 function readInteraction(area,input,flag,readStrings){const raw=allocate(0x3cec);let actor;try{actor=constructInteraction(raw,area,record(area,0xd30,12,[0]),0,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}
  streamInInteraction(actor,input,flag,readStrings);return actor;}
 // +314 10008840(istream, flag); frame 0x28: point count +0, sound count +4, bounds +8 and +18. The points (10017ee0),
 // +3cb4, +2c(+2fc), +3cd8, the sounds, +3cc4, then a byte: set, a Sprite_BMP (PetzNew(0x3cac), 10009030(this, 0, 1))
 // reads itself (+2d8 10009660) and is deleted again when it has no frames (+3c74).
 function streamInInteraction(actor,input,flag,readStrings){return automatic(actor,0x28,(h,raw)=>{
  const s=actor.execution,rd=(out,n)=>call('readNativePetSaveStream',input,out,n),at=(o,n)=>h.bytes(actor,o,n),local=o=>{const b=h.bytes(raw,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
  rd(h.bytes(raw,0,4),4);setPointCount(s,local(0));rd(heap(s.field3c64).bytes(s.field3c64).subarray(0,s.field3c68*8),s.field3c68*8);rd(at(0x3cb4,1),1);
  let table=s.field0;outline().invoke(actor,table,0x2c,outline().invoke(actor,table,0x2fc,record(raw,8,16)));
  rd(at(0x3cd8,4),4);rd(h.bytes(raw,4,4),4);readStrings(interactionSounds(actor),local(4));rd(at(0x3cc4,4),4);
  const has=new Uint8Array(1);rd(has,1); //read into the istream argument slot
  if(has[0]){const bmp=media().create(actor,0);s.field3cc8=bmp;bv(bmp,0x2d8,input,flag,readStrings); //PetzNew(0x3cac), 10009030(this, 0, 1), +2d8
   if(i32(s.field3cc8,0x3c74)===0){bv(s.field3cc8,0,1);s.field3cc8=null;}} //no names: +0(1)
  table=s.field0;outline().invoke(actor,table,0x2c,outline().invoke(actor,table,0x2fc,record(raw,0x18,16)));
 });}
 // +318 100089d0(ostream, flag): the points, +3cb4, +3cd8, the sounds (count, mystring::StreamOut: the caller's
 // writeString), +3cc4, then 0, or 1 and the Sprite_BMP's +2dc.
 function streamOutInteraction(actor,out,_flag,writeString){const s=actor.execution,h=heap(actor),w=(o,n)=>out.write(h.bytes(actor,o,n),n),sounds=interactionSounds(actor);
  w(0x3c68,4);out.write(nil(s.field3c64)?new Uint8Array(0):heap(s.field3c64).bytes(s.field3c64),s.field3c68<<3);w(0x3cb4,1);w(0x3cd8,4);
  w(0x3cd0,4);for(let i=0;i<sounds.field4;i++)writeString(out,strings().row(sounds.field0,i).field0);w(0x3cc4,4);
  if(nil(s.field3cc8)){out.write(Uint8Array.of(0),1);return;}
  out.write(Uint8Array.of(1),1);bv(s.field3cc8,0x2dc,out,_flag,writeString);} //the Sprite_BMP's +2dc(ostream, flag)
 // 100084d0 (from 100084a0, which then runs ~XSmartObject(+3ce0) and PetzDelete): the Sprite_BMP through its +0,
 // each sound and the array, then the Outline destructor body (inlined; the same as 100016e0).
 function destroyInteraction(actor,module=actor.execution.field0.module){const s=actor.execution;publish(s,nativeEditorOutlineTables(module).interaction);
  if(!nil(s.field3cc8)){bv(s.field3cc8,0,1);s.field3cc8=null;} //its +0(1)
  freeSounds(interactionSounds(actor));outline().destroy(actor,module);}
 // +4c 10008ab0: AlpoSprite::SetDirty, then the Sprite_BMP's +4c(1).
 function interactionDirty(actor,...args){const r=createNativeAlpoDrawPoint(actor,world).dirty(...args);if(!nil(actor.execution.field3cc8))bv(actor.execution.field3cc8,0x4c,1);return r;}
 // +2ec 10008ec0: MoveAlpoToHere(-1), +4c(1), +3b6c and +3b78 (the Outline's 100014b0), then the Sprite_BMP is shown.
 function showInteraction(actor){const s=actor.execution;createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1);v(actor,0x4c,1);s.field3b6c=-52000;s.flag3b78=1;
  if(!nil(s.field3cc8)){const bmp=actorOf(s.field3cc8);s.flag3cc0=Number(!nil(hostName(bmp)));bv(bmp,0x2e0);if(!byte(heap(bmp).bytes(bmp,0x3667,1)[0]))automatic(bmp,0x20,(h,raw)=>media().placeHandle(bmp,raw,0));}} //GetInHostName, +2e0, then the handle
 // +2f0 10008fd0: the Sprite_BMP is hidden (HideGrab 10009c90), then RemAlpo (the Outline's 100014e0).
 function hideInteraction(actor){const s=actor.execution;if(!nil(s.field3cc8)){if(s.field3cc4!==0)s.flag3cc0=0;if(!nil(hostName(actor))&&!byte(s.flag3cc0))bv(s.field3cc8,0x2e4);media().reset(actorOf(s.field3cc8));}createNativeAlpoDestruction(world).unregister(actor);} //GetInHostName of the interaction, +2e4, 10009c90
 // +308 10008e50(x, y): false when the point is inside any page-15 Sprite_BMP's image rectangle (+228).
 function interactionDrag(actor,x,y){const vector=record(actor.execution.field3cbc,0xd30,12,[0]);for(let i=0;i<vector.field4;i++){const bmp=child(vector,i).execution.field3cc8;if(nil(bmp))continue;const g=bv(bmp,0x228);if(x>=g.field0&&x<g.field8&&y>=g.field4&&y<g.fieldc)return 0;}return 1;} //each page-15 Sprite_BMP's GetGrabRect +228
 // +304 10008690 (frame 0x38: the Show Bitmap ids +0, MENUITEMINFOA +c): the base popup, 10017650(menu, sounds, 0) (submenu 0
 // is the Select row, so GetSubMenu is null and no sound row is inserted), Transparent Color and Show Bitmap checks;
 // without a Sprite_BMP of two frames Frame Rate and Play Animation Once are removed, and without one the Transparent
 // Color submenu (the one holding 0x4e8c) is grayed by position.
 function interactionPopup(actor){return automatic(actor,0x38,(h,raw)=>{const s=actor.execution,menu=popup(actor),check=world.checkMenuItem,remove=world.removeMenu,info=h.bytes(raw,0xc,0x2c),d=new DataView(info.buffer,info.byteOffset,0x2c);
  soundMenu(actor,menu,interactionSounds(actor),0);
  captured(check,'CheckMenuItem',menu,s.field3cd8===-1?0x4e8c:s.field3cd8===-2?0x4e8d:0x4e8e,8);
  const ids=new DataView(h.bytes(raw).buffer,h.bytes(raw).byteOffset,0x38);ids.setUint32(0,0x4e88,true);ids.setUint32(4,0x4e89,true);ids.setUint32(8,0x4e8f,true);
  if(s.field3cc4<0||s.field3cc4*4+4>0x38)fail('Show Bitmap row within the 10008690 frame');captured(check,'captured CheckMenuItem',menu,ids.getUint32(s.field3cc4*4,true),8);
  const frames=nil(s.field3cc8)?0:i32(s.field3cc8,0x3c8c);
  if(nil(s.field3cc8)||frames<2){captured(remove,'RemoveMenu',menu,0x4e8b,0);captured(remove,'captured RemoveMenu',menu,0x4e8f,0);}
  if(!nil(s.field3cc8))return menu;
  let at=-1;for(let pos=0;at===-1;pos++){d.setUint32(0,0x2c,true);d.setUint32(4,4,true);if(!captured(world.getMenuItemInfoA,'GetMenuItemInfoA',menu,pos,0x400,info))break;const sub=h.readPointer(raw,0xc+0x14);if(nil(sub))continue;
   for(let i=0;at===-1;i++){const item=captured(world.getMenuItemID,'GetMenuItemID',sub,i);if(item===0x4e8c)at=pos;else if(item===-1)break;}}
  call('enableMenuItem',menu,at,0x401);return menu;});}
 // +2f4 10008ae0(hwnd, wParam, lParam) for 0x4e87..0x4e8f: Load Bitmap is the Editor's Browse 10013cb0(hwnd); Show Bitmap
 // sets +3cc4 (Toggle on Click 0, Show While Clicked 1, Play Animation Once 2); Transparent Color None/Upper Left set
 // +3cd8 and dirty the Sprite_BMP; Specify... is DialogBoxParamA(0xdd, GetRGBDialogProc 10007750, +3cd8) under
 // s_EditorDialogBoxActive (10024f20). 0x4e8a, 0x4e8b and every other id do nothing.
 function interactionMenu(actor,hwnd,wParam){const s=actor.execution,id=wParam&65535;
  switch(id-0x4e87){
   case 0:return call('loadNativeEditorPathBitmap10013cb0',s.field3cbc,hwnd);
   case 1:s.field3cc4=0;return;
   case 2:s.field3cc4=1;return;
   case 8:s.field3cc4=2;return;
   case 5:case 6:s.field3cd8=id===0x4e8c?-1:-2;if(!nil(s.field3cc8))bv(s.field3cc8,0x4c,1);return;
   case 7:if(call('getNativeEditorModuleStaticBytes',s.field3cbc.field0.module,0x24f20,1)[0])return;return call('chooseNativeEditorInteractionColor10008b8a',actor,hwnd);
  }}
 const castAbove=p=>{if(nil(p)||nativeEditorOutlineKind(actorOf(p).execution.field0)!=='above')fail('Sprite_Surface_Above RTTI result (the original dereferences it)');return actorOf(p);};
 // WM_COMMAND from a popup (lParam 0) whose row reads Editor +f74.
 function command(area,id,hwnd=null,wParam=id){const h=heap(area),target=()=>h.readPointer(area,0xf74);
  if(id>=0x4e6d&&id<=0x4e70){const above=castAbove(target()),flag=id<0x4e6f?'flag3cc1':'flag3cc0',on=id===0x4e6d||id===0x4e6f;const s=above.execution;
   if(on?byte(s[flag])!==1:byte(s[flag])!==0){if(!nil(target()))randomPoint(actorOf(target()));}s[flag]=on?1:0;return true;}
  // 15d97 Footprint NONE..Water: a change to NONE is the inline diagnostic, any other change
  // EditorMessage(3, Changed/Created); 15e72 Hole is UpdateHole.
  if(id>=0x4e57&&id<0x4e5c){const d=descOf(castBelow(target())),n=id-0x4e57,old=d.field0;if(old!==0){if(n===0)diagnostic(target());else if(old!==n)diagnostic(target());}else if(n!==0)diagnostic(target());d.field0=n;return true;}
  if(id>=0x4e5e&&id<0x4e62){updateHole(area,id-0x4e5e);return true;}
  // 15e80: 0x2ee0..0x3a97 reach the +2e4 HandleOutlineMenu of the +f74 outline (base 100014a0 is RET4).
  if(id>=0x2ee0&&id<0x3a98){if(nil(target()))fail('Editor +f74 outline (15e80 dereferences it)');v(actorOf(target()),0x2e4,id);return true;}
  // 16093/16263 Rollable Yes/No, 1615d/161e4 Growable Yes/No. Rollable pushes event 0x36 only when
  // the old byte is nonzero after a change, so only Rollable No ever pushes it (an original finding).
  if(id>=0x4e62&&id<=0x4e65){const d=descOf(castBelow(target())),key=id<0x4e64?'flag8':'flag9',on=id===0x4e62||id===0x4e64?1:0;
   if(byte(d[key])!==on){diagnostic(target());if(key==='flag8'&&byte(d[key])!==0)pushEvent(0x36);}d[key]=on;return true;}
  if(id===0x4e6c)return true; //Bounciness: no WM_COMMAND row (its slider is WM_MENUSELECT's 100159c0)
  // 1001642e Add / Remove Sounds (0x4e6b, and the interaction's 0x4e71 through the >0x4e6e table) waits for its dialog,
  // so the Editor dialog's commandTask runs it (native-editor-sounds.js showTask).
  // 165f4: the interaction and path rows reach +2f4(hwnd, wParam, 0) of the +f74 outline (base 100014f0 is RETC);
  // 0x4eea Travel Speed, 0x4eeb Offscreen Pause, 0x4e8b Frame Rate and every other unlisted id above 0x4e6e have no row (16e4d).
  if([0x4e84,0x4e87,0x4e88,0x4e89,0x4e8c,0x4e8d,0x4e8e,0x4e8f,0x4ee8,0x4ee9,0x4eec,0x4eed,0x4eee,0x4eef,0x4ef0,0x4ef1,0x4ef2,0x4ef3,0x4ef4,0x4ef5].includes(id)){if(nil(target()))fail('Editor +f74 outline (165f4 dereferences it)');v(actorOf(target()),0x2f4,hwnd,wParam,0);return true;}
  if(id===0x4eea||id===0x4eeb||id===0x4e8b)return true;
  if((id>=0x4e4f&&id<=0x4e51)||id===0x4e86||id===0x4ef6){actorOf(target()).execution.flag3cac=1;h.writePointer(area,0xf74,null);return true;} //16474
  if(id===0x4e8a){const sel=actorOf(target()),s=sel.execution;if(!byte(s.flag3cb4)){const vector=pageVector(s.field3cbc);if(vector===null)fail('Editor page vector (16594 dereferences it)');for(let i=0;i<vector.field4;i++){child(vector,i).execution.flag3cb4=0;v(child(vector,i),0x4c,1);}s.flag3cb4=1;}h.writePointer(area,0xf74,null);return true;}
  return false;}
 // Outline virtuals not owned by native-editor-outline.js.
 function invoke(actor,table,slot,...args){actor=actorOf(actor);const s=actor.execution,kind=nativeEditorOutlineKind(table);if(!kind)fail('captured Editor outline table');if(kind==='bmp')return media().invoke(actor,table,slot,...args);if(kind==='staticbmp')return createNativeEditorPathSprite(world).invoke(actor,table,slot,...args);
  if(slot===0x74)return draw(actor,...args);
  if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);return createNativeFrameReference(actor,world).advanceToNextBallState(true);} //ScriptSprite::SetClean then +120(1)
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args); //AlpoSprite::SetDirty(rect,bool) 4207b0
  if(slot===0x180)return s.field366c; //GetGrabCurs 4206a0
  if(slot===0x21c)return s.field3c38; //GetGrabbing
  if(kind==='below'&&slot===0x2e4)return belowMenu(actor,...args);
  if(kind==='interaction'){if(slot===0x2e4)return belowMenu(actor,args[0],interactionSounds(actor));if(slot===0x2f4)return interactionMenu(actor,...args);if(slot===0x304)return interactionPopup(actor);if(slot===0x308)return interactionDrag(actor,...args);
   if(slot===0x4c)return interactionDirty(actor,...args);if(slot===0x2ec)return showInteraction(actor);if(slot===0x2f0)return hideInteraction(actor);if(slot===0x314)return streamInInteraction(actor,...args);if(slot===0x318)return streamOutInteraction(actor,...args);}
  if(kind==='path'){if(slot===0x2f4)return pathMenu(actor,...args);if(slot===0x30c)return removePathPoint(s,...args);if(slot===0x310)return insertPathPoint(actor,...args);if(slot===0x304)return pathPopup(actor);if(slot===0x314)return updatePathSprite(actor);if(slot===0x318)return streamInPath(actor,...args);if(slot===0x31c)return streamOutPath(actor,...args);}
  if(slot===0x2e4||slot===0x2f4)return; //100014a0 RET4, 100014f0 RETC
  if(slot===0x2e8)return contains(actor,...args);
  if(slot===0x308)return 1; //10001520
  if(slot===0x30c)return removePoint(s,...args);
  if(slot===0x310)return insertPoint(s,...args);
  if(slot===0x304)return kind==='above'?abovePopup(actor):kind==='below'?belowPopup(actor):popup(actor);
  if(kind==='mousehole'&&slot===0x2fc)return mouseholeBounds(actor,...args);
  if(kind==='ledge'&&slot===0x2fc)return ledgeBounds(actor,...args);
  if((kind==='above'||kind==='below')&&slot===0x300)return; //10003c90 RET
  if((kind==='above'||kind==='below')&&slot===0x314)return v(actor,0x2d8,'Surface',args[0]); //10003e00
  return call('invokeUnknownNativeEditorOutlineVirtual',actor,table,slot,...args);}
 return{randomOutlinePoint:p=>randomPoint(actorOf(p)),invoke,runClicks,draw,contains,select,placement,constructAbove,newArea,readAbove,saveAbove,command,pageVector,constructMousehole,newMousehole,readMousehole,destroyMousehole,mouseholeBounds,constructLedge,newLedge,readLedge,destroyLedge,ledgeBounds,constructBelow,newBelowArea,readBelow,saveBelow,destroyBelow,playFootstep,constructPath,newPath,readPath,streamInPath,streamOutPath,destroyPath,constructInteraction,newInteraction,readInteraction,streamInInteraction,streamOutInteraction,destroyInteraction};
}
