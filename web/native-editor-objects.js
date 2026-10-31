import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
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
// The debug dprintf 10001810 is a verified RET; its "random included
// coordinate" arguments (100022e0, 10003240) still draw CRT rand.
export function createNativeEditorObjects(world){
 const nil=x=>x===null||x===0||x===undefined,fail=n=>{throw Error(`Native Editor objects require ${n}.`);};
 const captured=(fn,n,...a)=>{if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a);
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
   sh=shell();let r=v(actor,0x28);if(!(sh.field2ac<r.field8&&sh.field2b0<r.fieldc&&sh.field2b4>r.field0&&sh.field2b8>r.field4))s.flag3cac=1;
   r=v(actor,0x28);if(((r.field8-r.field0)|0)<0x14){r=v(actor,0x28);if(((r.fieldc-r.field4)|0)<0x14)s.flag3cac=1;}
  }
  if(!empty(old)&&empty(A))include(B,old);
  if(hover>=0&&s.field3c78===-1){box(local,X(s,hover),Y(s,hover),4);if(!empty(local))include(B,local);}
  sh=shell();mouse.field0=sh.field2f8;mouse.field4=sh.field2fc;
  if(byte(s.flag3c70)){let x=mouse.field0;const k=s.field3c74;
   if(byte(s.flag3c63)){if(k>0&&X(s,k-1)>x)x=X(s,k-1);const last=(s.field3c68-1)|0;if(k<last&&X(s,k+1)<x)x=X(s,k+1);if(k===0)x=0;if(k===last)x=shell().field2b4;mouse.field0=x;}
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
  const s=actor.execution,cand=record(raw,0,16),scr=record(raw,0x14,16),pt=record(raw,0x24,8),over=record(raw,0x2c,16),bb=record(raw,0x40,16),dialog=record(raw,0x54,16),window=record(raw,0x74,16),out=record(raw,0x84,16);
  copy(cand,rect);let sh=shell();scr.field0=sh.field2ac;scr.field4=sh.field2b0;scr.field8=sh.field2b4;scr.fieldc=sh.field2b8;
  const vector=pageVector(s.field3cbc);let attempt=0;
  scr.field0=(scr.field0+10)|0;scr.field4=(scr.field4+10)|0;scr.field8=(scr.field8-10)|0;scr.fieldc=(scr.fieldc-10)|0;if(byte(shell().flag3f1))scr.fieldc=(scr.fieldc-0x23)|0;
  const intersects=(a,b)=>!(a.field0>=b.field8||a.field4>=b.fieldc||a.field8<=b.field0||a.fieldc<=b.field4); //10017db0
  const within=(r,o)=>r.field0>=o.field0&&r.field0<=o.field8&&r.field4>=o.field4&&r.field4<=o.fieldc&&r.field8>=o.field0&&r.field8<=o.field8&&r.fieldc>=o.field4&&r.fieldc<=o.fieldc;
  for(;;){let ok=true;if(vector===null)fail('Editor page vector (10001c80 dereferences it)');
   for(let j=0;j<vector.field4;j++){const o=child(vector,j).execution;if(o.field3c68!==5)continue;bb.field0=0;bb.field4=0;bb.field8=0;bb.fieldc=0;
    for(let k=0;k<o.field3c68;k++){const x=X(o,k),y=Y(o,k);if(x===0&&y===0)continue;if(empty(bb)){bb.field0=x;bb.field4=y;bb.field8=x;bb.fieldc=y;}else{bb.field0=Math.min(x,bb.field0);bb.field4=Math.min(y,bb.field4);bb.field8=Math.max(x,bb.field8);bb.fieldc=Math.max(y,bb.fieldc);}}
    if(cand.field0===bb.field0&&cand.field4===bb.field4&&cand.field8===bb.field8&&cand.fieldc===bb.fieldc)ok=false;}
   const ref=createNativePetStartupWorldReferences(world).caseReference(record(raw,0x64,16,[0,4,8,0xc])); //Get_g_Case 4e0950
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
  const actor=createNativeActorStorage(h,raw,'alpo'),s=actor.execution,rv=createNativeHeapRecordViews(h,raw);for(const o of[0x3cc8,0x3ccc,0x3cd0])rv.pointers.add(o);const head=rv.record(0x3cc8,12),own=rv.record(0x3cc0,8);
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
 // Dialog New Area (1683e) off page 12: PetzNew(0x3cd4) then 10003e20(area, +d18, 1, 1).
 function newArea(area){const raw=allocate(0x3cd4);return constructAbove(raw,area,record(area,0xd18,12,[0]),1,1);}
 // 1000d910's +d18 row: construct (fresh 0), +3cc0, +3cc1, then StreamIn +2e0.
 // A constructor failure deletes the allocation (EH state 3).
 function readAbove(area,input,read){const raw=allocate(0x3cd4);let actor;try{actor=constructAbove(raw,area,record(area,0xd18,12,[0]),0,1);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}
  const h=heap(actor);read(input,h.bytes(actor,0x3cc0,1),1);read(input,h.bytes(actor,0x3cc1,1),1);v(actor,0x2e0,input);return actor;}
 // 1000cf75's row: +3cc0, +3cc1, then StreamOut +2dc.
 function saveAbove(object,out){const b=heap(object).bytes(object,0x3cc0,2);out.write(b.subarray(0,1),1);out.write(b.subarray(1,2),1);}
 const castAbove=p=>{if(nil(p)||nativeEditorOutlineKind(actorOf(p).execution.field0)!=='above')fail('Sprite_Surface_Above RTTI result (the original dereferences it)');return actorOf(p);};
 // WM_COMMAND from a popup (lParam 0) whose row reads Editor +f74.
 function command(area,id){const h=heap(area),target=()=>h.readPointer(area,0xf74);
  if(id>=0x4e6d&&id<=0x4e70){const above=castAbove(target()),flag=id<0x4e6f?'flag3cc1':'flag3cc0',on=id===0x4e6d||id===0x4e6f;const s=above.execution;
   if(on?byte(s[flag])!==1:byte(s[flag])!==0){if(!nil(target()))randomPoint(actorOf(target()));}s[flag]=on?1:0;return true;}
  if((id>=0x4e4f&&id<=0x4e51)||id===0x4e86||id===0x4ef6){actorOf(target()).execution.flag3cac=1;h.writePointer(area,0xf74,null);return true;} //16474
  if(id===0x4e8a){const sel=actorOf(target()),s=sel.execution;if(!byte(s.flag3cb4)){const vector=pageVector(s.field3cbc);if(vector===null)fail('Editor page vector (16594 dereferences it)');for(let i=0;i<vector.field4;i++){child(vector,i).execution.flag3cb4=0;v(child(vector,i),0x4c,1);}s.flag3cb4=1;}h.writePointer(area,0xf74,null);return true;}
  return false;}
 // Outline virtuals not owned by native-editor-outline.js.
 function invoke(actor,table,slot,...args){actor=actorOf(actor);const s=actor.execution,kind=nativeEditorOutlineKind(table);if(!kind)fail('captured Editor outline table');
  if(slot===0x74)return draw(actor,...args);
  if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);return createNativeFrameReference(actor,world).advanceToNextBallState(true);} //ScriptSprite::SetClean then +120(1)
  if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,...args); //AlpoSprite::SetDirty(rect,bool) 4207b0
  if(slot===0x180)return s.field366c; //GetGrabCurs 4206a0
  if(slot===0x21c)return s.field3c38; //GetGrabbing
  if(slot===0x2e4||slot===0x2f4)return; //100014a0 RET4, 100014f0 RETC
  if(slot===0x2e8)return contains(actor,...args);
  if(slot===0x308)return 1; //10001520
  if(slot===0x30c)return removePoint(s,...args);
  if(slot===0x310)return insertPoint(s,...args);
  if(slot===0x304)return kind==='above'?abovePopup(actor):popup(actor);
  if(kind==='above'&&slot===0x300)return; //10003c90 RET
  if(kind==='above'&&slot===0x314)return v(actor,0x2d8,'Surface',args[0]); //10003e00
  return call('invokeUnknownNativeEditorOutlineVirtual',actor,table,slot,...args);}
 return{invoke,runClicks,draw,contains,select,placement,constructAbove,newArea,readAbove,saveAbove,command,pageVector};
}
