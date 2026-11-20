import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from './native-actor-storage.js';
import {nativeEditorOutlineTables} from './native-editor-outline.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES,createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeEditorMedia} from './native-editor-media.js';
import {x87Atan2,x87SinCos,x87Store,x87Multiply,x87Ftol} from './native-x87-math.js';

// Editor.env Sprite_StaticBMP, the bitmap a path flies (vtable 1f190, a 0x3c84 AlpoSprite; virtual base +3c78, vbtables
// 1f470/1f468): constructor 100052d0(names, memories, path, mostDerived), destructor 100056f0 with its deleting entry
// 10005680, Draw +74 100057d0, GetClassID +188 10005660 (0xd1), +1e4 10005670 (true); its Host is AlpoSprite's
// (RunClicks 4a7070, RunAlways 4a7500, RunUpdate 4a7670). Fields: the path +3c60, one Petz5Filmstrip per bitmap +3c64
// (pfvector), the current one +3c70.
// Sprite_Path::UpdateBMPSprite 100069c0 (+314): the gate, the launch (10006a68..10006d80) and the flight
// (10006d94..1000770e), and InsertPtAt's sprite branch (100067fe). Its floating point is x87 under the game's control
// word 0x27f: native-x87-math.js gives FPATAN/FSIN/FCOS as the FPU does; every other operation is a double operation.
export function createNativeEditorPathSprite(world){
 const nil=x=>x===null||x===0||x===undefined,fail=n=>{throw Error(`Native Editor path sprite requires ${n}.`);};
 const captured=(fn,n,...a)=>{if(typeof fn!=='function')fail(n);const r=fn.call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},call=(n,...a)=>captured(world[n],n,...a),use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const heap=p=>nativeRuntimeMemoryFor(p)??fail('shared Editor owner'),byte=x=>Number(x)&255,native=e=>Number.isInteger(e?.nativeCode);
 const view=(p,o,n)=>{const b=heap(p).bytes(p,o,n);return new DataView(b.buffer,b.byteOffset,n);},get=(p,o)=>view(p,o,4).getInt32(0,true),set=(p,o,x)=>view(p,o,4).setInt32(0,x|0,true),ptr=(p,o)=>heap(p).readPointer(p,o),put=(p,o,x)=>heap(p).writePointer(p,o,x),flag=(p,o)=>heap(p).bytes(p,o,1)[0],setFlag=(p,o,x)=>{heap(p).bytes(p,o,1)[0]=x&255;};
 const real=(p,o)=>view(p,o,8).getFloat64(0,true),setReal=(p,o,x)=>view(p,o,8).setFloat64(0,x,true);
 const actorOf=p=>p?.execution?p:createNativeActorStorage(heap(p),heap(p).owner(p),'alpo');
 const record=(p,o,n,pointers=[])=>{const r=createNativeHeapRecordViews(heap(p),p);for(const q of pointers)r.pointers.add(o+q);return r.record(o,n);};
 const media=()=>createNativeEditorMedia(world),film=()=>createNativeTextureBitmap(world),shell=()=>call('getShlGlobals'),global=n=>world[n]===undefined?fail(n):world[n];
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p))return p;const e=call('getRawMemoryErrorState');e.parameter=String(n>>>0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Editor path sprite allocation failed'),{nativeCode:e.code});} //PetzNew
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function automatic(owner,n,body){const h=heap(owner),b=call('getNativeEditorMediaStackBytes',owner,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);try{const r=body(h,raw);h.releaseStackStorage(raw);return r;}catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}}
 const tables=module=>nativeEditorOutlineTables(module).staticbmp;
 const films=b=>record(b,0x3c64,12,[0]);
 function publish(s,t){s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s.field3c78.field0=t.head;}
 // 100052d0 on a 0x3c84 allocation; locals are the 0x450-byte frame (bounds +8, LoadInfo +20). Unwind 1001ae6d: state 0
 // ~XSmartObject(+3c78) when most derived, 1 ~AlpoSprite, 2 the filmstrip storage. The names (the Editor) or the embedded
 // memories (a custom scene) each load a filmstrip with the Editor's tables (LoadBMP(name or memory, 0, 1, 0)); the draw
 // rectangle is the first one's size at 0,0.
 function construct(raw,names,memories,path,mostDerived=1){
  const h=heap(raw),module=ptr(path,0x3cbc).field0.module,t=tables(module);if(h.bytes(raw).length!==0x3c84)fail('actual0x3c84 Sprite_StaticBMP allocation');
  const actor=createNativeActorStorage(h,raw,'alpo'),s=actor.execution,rv=createNativeHeapRecordViews(h,raw);for(const o of[0x3c60,0x3c64,0x3c78,0x3c7c,0x3c80])rv.pointers.add(o);
  const head=rv.record(0x3c78,12),filmVector=rv.record(0x3c64,12);Object.defineProperty(s,'field3c78',{configurable:true,value:head});
  return automatic(actor,0x450,(fh,frame)=>{let stage=-1;
   try{
    if(byte(mostDerived)){s.field130=t.vb;s.field3434=t.hostvb;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;stage=0;}
    createNativeAlpoConstruction(actor,world).construct(0);stage=1;
    filmVector.field0=null;filmVector.field4=0;filmVector.field8=0;filmVector.field0=allocate(0);
    publish(s,t);stage=2;
    for(const o of[0x365c,0x365d,0x365e,0x365f,0x3660,0x3661,0x3662,0x3663])setFlag(raw,o,0);setFlag(raw,0x3664,1);setFlag(raw,0x3665,0);setFlag(raw,0x3667,0);setFlag(raw,0x3668,1);setFlag(raw,0x3669,0);setFlag(raw,0x366a,0);
    put(raw,0x3c60,path);set(raw,0x3c70,0);
    const source=nil(names)?memories:names;
    for(let i=0;i<source.field4;i++){const strip=media().newFilm(module),item=heap(source.field0).readPointer(source.field0,i*4);
     if(!nil(names))use('loadNativeEditorBitmap4361b0',(...a)=>film().load(...a),strip,item,0,1,0);else use('loadNativeEditorBitmapMemory436380',(...a)=>film().loadMemory(...a),strip,item,0,1,0);
     heap(strip).bytes(strip,0x112,2).fill(0);media().appendFilm(films(actor),strip);}
    const info=createNativeBreedLoadInfo(world).construct(fh.bytes(frame,0x20,0x430),call('mapNativeLoadInfoId',4000),'Static BMP Sprite'); //GetNewSessionID(4000), LoadInfo
    createNativeAlpoInitialization(actor,world).initAlpoSprite(info,5); //AlpoSprite::InitAlpoSprite (a direct call)
    s.field3b6c=-70000;s.flag3b78=1;
    createNativePetUtilitySprites(actor,world).register(actor); //Oberon::AddAlpo
    createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1); //MoveAlpoToHere(-1)
    if(films(actor).field4<1)fail('a loaded filmstrip (100052d0 reads the first one)');
    const b=media().filmBounds(ptr(films(actor).field0,0),record(frame,8,16)),w=(b.field8-b.field0)|0,hgt=(b.fieldc-b.field4)|0;b.field0=0;b.field4=0;b.field8=w;b.fieldc=hgt;
    createNativeAlpoDrawPoint(actor,world).setDrawRect(b); //AlpoSprite::SetDrawRect 4a8040 (a direct call)
    return actor;
   }catch(e){if(native(e)){if(stage>=2){free(filmVector.field0);filmVector.field0=null;}if(stage>=1)createNativeAlpoDestruction(world).destroy(actor);if(stage>=0)createNativeReferenceHeadDestruction(world).destroy(head);}throw e;}
  });
 }
 // 100056f0: the tables again, each filmstrip through its +0(1), the storage, then ~AlpoSprite; 10005680 adds
 // ~XSmartObject(+3c78) and PetzDelete for flag 1.
 function destroy(actor,module=actor.execution.field0.module){publish(actor.execution,tables(module));const f=films(actor);
  for(let i=0;i<f.field4;i++){const p=ptr(f.field0,i*4);if(!nil(p)){media().deleteFilm(p);put(f.field0,i*4,null);}}
  f.field4=0;if(!nil(f.field0)){free(f.field0);f.field0=null;}createNativeAlpoDestruction(world).destroy(actor);}
 function deleteActor(actor,flags=1){actor=actorOf(actor);destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution.field3c78??record(actor,0x3c78,12,[0,4,8]));if(flags&1)free(actor);return actor;}
 // +74 100057d0(clip, area, port): the current filmstrip, when there is one, with the path's transparent colour +3ce4.
 function draw(actor,clip,area,port){const strip=ptr(films(actor).field0,get(actor,0x3c70)*4);if(nil(strip))return;
  return use('drawNativeEditorBitmap435540',(...a)=>film().draw(...a),strip,view(strip,0x112,2).getInt16(0,true),port,area,clip,get(ptr(actor,0x3c60),0x3ce4));}
 function invoke(actor,table,slot,...args){actor=actorOf(actor);
  if(slot===0)return deleteActor(actor,...args);if(slot===0x74)return draw(actor,...args);if(slot===0x188)return 0xd1;if(slot===0x1e4)return 1;
  if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args); //AlpoSprite::SetDrawPoint 4a80a0
  if(slot>=0x2d8)return call('invokeUnknownNativeEditorBitmapVirtual',actor,table,slot,...args); //past the vtable's end
  return media().invoke(actor,table,slot,...args);} //the AlpoSprite slots Sprite_BMP also inherits
 const v=(p,slot,...a)=>{const actor=actorOf(p);return invoke(actor,actor.execution.field0,slot,...a);};

 // ---- Sprite_Path::UpdateBMPSprite 100069c0
 // 10019900 (and its inlined copies): half away from zero; NaN and 0 give 0.
 function round(x){if(x>0){const t=x87Ftol(x);return x-t>=0.5?(t+1)|0:t;}if(x<0||x!==x){const t=x87Ftol(x);return t-x>=0.5?(t-1)|0:t;}return 0;}
 const length=(ax,ay,bx,by)=>{const dx=(ax-bx)|0,dy=(ay-by)|0;return round(Math.sqrt((Math.imul(dy,dy)+Math.imul(dx,dx))|0));}; //FILD of the int32 sum, FSQRT
 // GetOffscreenPauseSeconds 10005fa0 inlined: Editor +f14[(+f18 * +3cc4)/101] * 1000.
 function pauseMs(path){const editor=ptr(path,0x3cbc),table=ptr(editor,0xf14),index=Math.trunc(Math.imul(get(editor,0xf18),get(path,0x3cc4))/101);return Math.imul(get(table,index*4),1000);}
 // The direction switch on +3cc8: Left to Right 1, Right to Left -1, Back and Forth the other sign, Random by CRT rand
 // (odd -1, even 1); otherwise the given value.
 function direction(path,otherwise){switch(get(path,0x3cc8)){case 0:return 1;case 1:return -1;case 2:return -get(path,0x3d1c)|0;case 3:return (call('nextRandom')%2)!==0?-1:1;default:return otherwise;}}
 const screen=()=>{const r=shell().field2ac;return[r.field0??r.left,r.field4??r.top,r.field8??r.right,r.fieldc??r.bottom];};
 const onEdge=(x,y)=>{const s=screen();return x===s[0]||x===s[2]||y===s[1]||y===s[3];};
 // 10006a68..10006d80 (frame 0x58: SetDrawPoint's result +14/+24, the stored cos +24 and sin +1c, the expanded screen +30).
 function launch(path,frame){const n=get(path,0x3c68),P=ptr(path,0x3c64),X=i=>get(P,i*8),Y=i=>get(P,i*8+4);
  set(path,0x3d1c,direction(path,get(path,0x3d1c)));
  const raw=allocate(0x3c84);let sprite; //PetzNew(0x3c84); a constructor throw deletes it (EH states 0 and 1)
  try{sprite=get(ptr(path,0x3cbc),0xdd4)===0x16?construct(raw,null,record(path,0x3cd8,12,[0]),path,1):construct(raw,record(path,0x3ccc,12,[0]),null,path,1);}catch(e){if(native(e))free(raw);throw e;}
  put(path,0x3cf0,sprite);const sign=get(path,0x3d1c),at=sign===1?0:n-1,x0=X(at),y0=Y(at);
  v(sprite,0x38,record(frame,0x24,8),x0,y0);set(path,0x3cf8,sign===1?0:n-2);
  const d0=sign===1?0:length(X(n-2),Y(n-2),X(n-1),Y(n-1));setFlag(path,0x3d18,0);setReal(path,0x3d10,d0);
  if(!onEdge(x0,y0))return;
  // From an edge point the sprite starts its own diagonal behind it and steps one unit at a time until it touches the
  // screen grown by 1 (an original loop with no other exit).
  const r=v(sprite,0x28),right=r.field8,bottom=r.fieldc,again=v(sprite,0x28),diagonal=length(again.field0,again.field4,right,bottom);
  setReal(path,0x3d10,real(path,0x3d10)-Math.imul(diagonal,get(path,0x3d1c)));
  const i=get(path,0x3cf8),A=x87Store(x87Atan2((Y(i+1)-Y(i))|0,(X(i+1)-X(i))|0)),[left,top,sr,sb]=screen(),L=(left-1)|0,T=(top-1)|0,R=(sr+1)|0,B=(sb+1)|0;
  const sc=x87SinCos(A),C=x87Store(sc.cos),S=x87Store(sc.sin);setReal(frame,0x24,C);setReal(frame,0x1c,S);
  for(;;){const d=get(path,0x3d1c)+real(path,0x3d10);setReal(path,0x3d10,d);const j=get(path,0x3cf8),x=x87Ftol(C*d+X(j)),y=x87Ftol(S*d+Y(j));
   v(sprite,0x38,record(frame,0x14,8),x,y);const q=v(sprite,0x28);if(!(L>=q.field8||T>=q.fieldc||R<=q.field0||B<=q.field4))return;}}
 // +314 100069c0 (each Editor update, 1000c030; frame 0x58 with the end flag +13).
 function update(path){return automatic(path,0x58,(h,frame)=>{
  if(nil(ptr(path,0x3cf0))){
   if(get(path,0x3cd0)<=0&&get(path,0x3cdc)<=0)return;
   const ms=pauseMs(path),now=call('getTickCount')>>>0;if((((get(path,0x3cf4)+ms)|0)>>>0)>=now)return; //an unsigned compare
   launch(path,frame);}
  const P=()=>ptr(path,0x3c64),X=i=>get(P(),i*8),Y=i=>get(P(),i*8+4),n=()=>get(path,0x3c68);let finished=0;
  // 10006d94: the segment's angle and rounded length, then the distance grows by ((speed + 1) * 0.02)^2 * 5 per update.
  let i=get(path,0x3cf8);const A=x87Store(x87Atan2((Y(i+1)-Y(i))|0,(X(i+1)-X(i))|0)),L=length(X(i),Y(i),X(i+1),Y(i+1)),sign=get(path,0x3d1c);setReal(frame,0x1c,A);
  let speed=(get(path,0x3cc0)+1)*0.02;speed=speed*speed*5*sign;const d=speed+real(path,0x3d10);setReal(path,0x3d10,d);
  const sc=x87SinCos(A),x=x87Ftol(x87Multiply(sc.cos,d)+X(i)),y=x87Ftol(x87Multiply(sc.sin,d)+Y(i));set(frame,0x20,y);
  if(sign>0&&length(X(i),Y(i),x,y)>L){ //past the segment's end
   if(i<n()-2){const step=length(X(i),Y(i),X(i+1),Y(i+1));set(path,0x3cf8,i+1);setReal(path,0x3d10,real(path,0x3d10)-step);}
   else if(onEdge(X(n()-1),Y(n()-1)))setFlag(path,0x3d18,1);else finished=1;}
  if(get(path,0x3d1c)<0){i=get(path,0x3cf8);
   if(length(X(i+1),Y(i+1),x,y)>L){
    if(i>0){const step=length(X(i),Y(i),X(i-1),Y(i-1));set(path,0x3cf8,i-1);setReal(path,0x3d10,step+real(path,0x3d10));}
    else if(onEdge(X(0),Y(0)))setFlag(path,0x3d18,1);else finished=1;}}
  // 100071f1: every (100 - frame rate) / 5 updates the next filmstrip, at the end wrapping (Forwards) or turning back.
  const sprite=ptr(path,0x3cf0),t=get(path,0x3d20);set(path,0x3d20,t+1);
  if(t>=Math.trunc(((100-get(path,0x3ce8))|0)/5)){set(path,0x3d20,0);const count=get(sprite,0x3c68);set(sprite,0x3c70,get(sprite,0x3c70)+get(path,0x3d24));
   if(get(path,0x3d24)>0&&get(sprite,0x3c70)>=count){if(!flag(path,0x3cec))set(sprite,0x3c70,0);else{set(path,0x3d24,-get(path,0x3d24));set(sprite,0x3c70,count-2);}}
   if(get(path,0x3d24)<0&&get(sprite,0x3c70)<0){set(path,0x3d24,-get(path,0x3d24));set(sprite,0x3c70,1);}
   if(get(sprite,0x3c70)<0)set(sprite,0x3c70,0);if(get(sprite,0x3c70)>=count)set(sprite,0x3c70,count-1);
   const b=media().filmBounds(ptr(ptr(sprite,0x3c64),get(sprite,0x3c70)*4),record(frame,0x30,16)),r=record(frame,0x40,16);r.field0=b.field0;r.fieldc=b.fieldc;r.field8=b.field8;r.field4=b.field4;
   const half=s=>((s-(s>>31))|0)>>1,dx=(x-half((r.field8+r.field0)|0))|0,dy=(y-half((r.field4+r.fieldc)|0))|0;
   r.field0=(r.field0+dx)|0;r.field4=(r.field4+dy)|0;r.field8=(r.field8+dx)|0;r.fieldc=(r.fieldc+dy)|0;v(sprite,0x2c,r);} //100185a0
  const p=v(sprite,0x34,record(frame,0x24,8));if(p.field0!==x||p.field4!==y)v(sprite,0x38,record(frame,0x24,8),x,y);
  const [left,top,right,bottom]=screen(),q=v(sprite,0x28),off=left>=q.field8||top>=q.fieldc||right<=q.field0||bottom<=q.field4;
  if(!((off&&flag(path,0x3d18))||finished))return;
  // 100073cb: a path that does not close (its ends more than 12 apart) or has an offscreen pause deletes the sprite and
  // restarts the pause; a closed one without a pause turns or starts again from its first or last segment.
  setFlag(path,0x3d18,0);const span=length(X(0),Y(0),X(n()-1),Y(n()-1));
  if(pauseMs(path)!==0||span>12){const s=ptr(path,0x3cf0);if(!nil(s)){v(s,0,1);put(path,0x3cf0,null);}set(path,0x3cf4,call('getTickCount'));return;}
  const old=get(path,0x3d1c),next=direction(path,0);if(old!==next){set(path,0x3d1c,next);return;}
  if(old===1){const k=get(path,0x3cf8),step=length(X(k),Y(k),X(k+1),Y(k+1));set(path,0x3cf8,0);setReal(path,0x3d10,real(path,0x3d10)-step);return;}
  const k=n()-2;set(path,0x3cf8,k);const step=length(X(k),Y(k),X(k+1),Y(k+1));setReal(path,0x3d10,step+real(path,0x3d10));
 });}
 // InsertPtAt 100067d0's sprite branch (100067fe; frame 8): a point inserted just after the sprite's segment start moves
 // the sprite to the new segment when it is already past the new point.
 function insertedPoint(path,index){const sprite=ptr(path,0x3cf0);if(nil(sprite))return;return automatic(path,8,(h,frame)=>{
  const p=v(sprite,0x34,record(frame,0,8)),px=p.field0,py=p.field4,i=get(path,0x3cf8);if(index!==((i+1)|0))return;
  const P=ptr(path,0x3c64),X=k=>get(P,k*8),Y=k=>get(P,k*8+4),a=length(X(i),Y(i),px,py),b=length(X(i),Y(i),X(i+1),Y(i+1));setReal(frame,0,b);
  if(a>b){setReal(path,0x3d10,real(path,0x3d10)-b);set(path,0x3cf8,i+1);}});}
 return{construct,destroy,deleteActor,draw,invoke,update,insertedPoint,round};
}
