import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeLightFrameHost} from './native-light-frame-host.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeCaseHostAdd} from './native-case-host-add.js';
import {createNativeWorldFrameActorDrawing} from './native-world-frame-actor-drawing.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
// EXE Sprite_Bask (a ToySprite and Host pets and toys can lie in), built by Nest
// Bed.toy (GetSprite 10001440: 0x3c84 bytes, the Sprite_Bask constructor
// 4931e0, then the module tables). Its rectangle +3c68..+3c74 is the inside of
// the basket. Sprite_Bask bodies: Draw +74 493ac0, GetDropTest +1a4 493450,
// +1a8/+240/+244 4cfdb0 (true), FixRects +1ac 493730, PutStuffInShelf +1cc
// 493560, +200 RemInHostExtraCode 4a07b0, GetInBasketPoint +248 4932c0,
// GetCenterLipPoint +24c 4932f0, InitToyHostStuff +2e8 4933e0, GetCleanUpOrder
// +2ec 4932b0 (2), SetRects +2f0 4939c0; Host RunUpdate +8 493400,
// MoveAlpoInside +14 493530, AddAlpoExtraCode +28 4936d0, RemAlpoExtraCode +2c
// 493700. Nest Bed's own: +40 10001560 (centre the sprite on a point), +2a8
// PlayFoleySound 10001360, +2e0 InitToyResources 10001110 (fixed name
// Bask_N1), +2e4 InitToy 100012e0.
export const NATIVE_SPRITE_BASK_SLOTS=Object.freeze([0x40,0x1a4,0x1a8,0x1ac,0x1cc,0x240,0x244,0x248,0x24c,0x2a8,0x2e8,0x2ec,0x2f0]);
export function createNativeSpriteBask(world,virtual){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Sprite_Bask requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Sprite_Bask requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0,rand=()=>call('nextRandom')>>2,half=x=>{x|=0;return((x-(x>>31))|0)>>1;};
 const v=(actor,slot,...args)=>virtual(actor,actor.execution.field0,slot,...args);
 const frames=createNativeFilmstripFrames(world);
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeSpriteBaskStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Sprite_Bask requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 // The automatic pfvector filled by Host::GetHostList 4c0c90 with Match(0) and flags 0.
 function children(actor,views,offset,body){const h=nativeRuntimeMemoryFor(actor);for(const n of[0,12,16,20])views.pointers.add(offset+n);
  const vector=views.record(offset,12),p=views.record(offset+12,16),out=createNativeWorldFrameOutput(world);vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',0);
  try{out.constructPredicate(p,0);try{if(world.enumerateNativeSpriteBaskChildren4c0c90!==undefined)call('enumerateNativeSpriteBaskChildren4c0c90',actor.execution.field3430,vector,p,0);else{const adapter=world.invokeNativeSceneCandidatePredicate!==undefined?world:new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return out.invokePredicate;const value=Reflect.get(o,k,o);return typeof value==='function'?value.bind(world):value;}});createNativeSceneCandidateQuery(adapter).enumerate(actor.execution.field3430,vector,p,0);}}finally{out.destroyPredicate(p);}
   const list=[];for(let i=0;i<(vector.field4|0);i++)list.push(h.readPointer(vector.field0,i*4));const r=body(list);free(vector.field0);vector.field0=null;return r;}
  catch(e){if(Number.isInteger(e?.nativeCode))free(vector.field0);throw e;}}
 const box=s=>[s.field3c68|0,s.field3c6c|0,s.field3c70|0,s.field3c74|0];
 const childRect=c=>{const r=createNativeFramePointVirtuals(world).invoke(c,c.execution.field0,0x28);return{field0:r.left|0,field4:r.top|0,field8:r.right|0,fieldc:r.bottom|0};};
 const childPoint=c=>createNativeFramePointVirtuals(world).invoke(c,c.execution.field0,0x34);
 const point=a=>{const p=createNativeFramePointVirtuals(world).invoke(a,a.execution.field0,0x34);return{x:p.x|0,y:p.y|0};};
 const hostArea=s=>!nil(s.field3b64)&&!nil(castNativeStartupArea(s.field3b64,world));
 // __RTDynamicCast(Host -> AlpoSprite) on the basket's Host: true inside another sprite (the Case).
 const insideSprite=actor=>{const s=actor.execution;if(nil(s.field3b64)||hostArea(s))return false;return !nil(call('castNativeHost',actor,s.field3b64,'AlpoSprite'));};
 // Nest Bed +40 10001560: move the draw rectangle so its centre is (x, y), SetDirty(1).
 function centre(actor,out,x,y){const s=actor.execution,left=s.field140,right=s.field148,bottom=s.field14c,cx=half(left+right),cy=half(s.field144+bottom),dx=(x-cx)|0,dy=(y-cy)|0;
  s.field140=(left+dx)|0;s.field144=(s.field144+dy)|0;s.field148=(right+dx)|0;s.field14c=(bottom+dy)|0;v(actor,0x4c,1);out.field0=x;out.field4=y;return out;}
 // 4932c0 / 4932f0: the centre (+34), 50 or 35 pixels lower.
 function basketPoint(actor,out,drop){const p=point(actor);out.field0=p.x;out.field4=(p.y+drop)|0;return out;}
 // GetDropTest 493450: 0 unless the target's centre or the cursor is inside the
 // basket and the basket lies in an Area; then 2 for a Baskable target (+140,
 // GetBaskable 4205a0 = +365c) when +1a8 agrees, else 1.
 function dropTest(actor,target){const s=actor.execution,[l,t,r,b]=box(s),inside=(x,y)=>x>=l&&x<r&&y>=t&&y<b,p=childPoint(target);
  if(!inside(p.x|0,p.y|0)){const shell=call('getShlGlobals');if(!inside(shell.field2f8|0,shell.field2fc|0))return 0;}
  if(!hostArea(s))return 0;
  return low(target.execution.flag365c)&&low(v(actor,0x1a8))?2:1;}
 // FixRects 493730(force): when moved or forced, force becomes 1 (493842 stores
 // 1 in the argument, read back at 4938d4), so every toy child is SetRects(child, 1) after a move.
 function fixRects(actor,force){const s=actor.execution;return frame(actor,0x34,(h,raw,views)=>children(actor,views,0,list=>{
  if(low(v(actor,0x238))&&(s.field3ba4|0)!==0&&list.length>0){ //moved: carry the children along by the centre's travel since the last history rectangle (439320)
   const r=createNativeHeapRecordViews(h,s.field3ba0).record(0,16),px=half(r.field0+r.field8),py=half(r.field4+r.fieldc),c=point(actor),dx=(c.x-px)|0,dy=(c.y-py)|0;
   for(const child of list){const p=childPoint(child),x=(p.x+dx)|0,y=(p.y+dy)|0;createNativeAlpoDrawPoint(child,world).setDrawPoint(views.record(0x20,8),x,y);}}
  if(low(v(actor,0x238))||low(force)){force=1;v(actor,0x23c,0);const r=v(actor,0x28);s.field3c68=r.field0;s.field3c70=r.field8;s.field3c6c=r.field4;s.field3c74=r.fieldc;
   if(insideSprite(actor))s.field3c74=s.field3c6c;else{s.field3c6c=(s.field3c6c+0x37)|0;s.field3c74=(s.field3c6c+0x28)|0;}}
  for(const child of list){if(low(childIsToy(child)))setRects(actor,child,force);
   createNativeAlpoDrawPoint(actor,world).forwardDirty(0x48,childRect(child),0);
   const mh=nativeRuntimeMemoryFor(child),base=mh.bytes(child).byteOffset-mh.bytes(mh.owner(child)).byteOffset;createNativeAlpoDrawPoint(actor,world).forwardDirty(0x44,createNativeHeapRecordViews(mh,mh.owner(child)).record(base+0x160,0x34),0);}
  const clip=createNativeHeapRecordViews(h,h.owner(actor)).record(0x3bb0,16);
  if(hostArea(s)){const r=v(actor,0x28);clip.field0=r.field0;clip.field8=r.field8;clip.field4=r.field4;clip.fieldc=r.fieldc;clip.fieldc=s.field3c6c;}
  else{clip.field0=0;clip.field4=0;clip.field8=0;clip.fieldc=0;}}));}
 // +20: GetIsToyz (4cfdb0 for every ToySprite class, 4b2670 for pets and the rest).
 const childIsToy=child=>{const t=child.execution.field0;return nativeStarterToyKind(t)||nativeAdoptionBallKind(t)||nativeFamilyRoomToyKind(t)||isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t)?1:0;};
 // SetRects 4939c0(child, clamp): keep a toy at least 20 pixels inside the
 // sides and the bottom band, then give the child the basket's bottom as its grab rectangle.
 function setRects(actor,child,clamp){const s=actor.execution;let[left,top,right,bottom]=Object.values(childRect(child));
  if(low(clamp)){if(left<s.field3c68+20){const d=(s.field3c68-left+20)|0;left+=d;right+=d;}
   if(right>s.field3c70-20){const d=(s.field3c70-right-20)|0;left+=d;right+=d;}
   if(top>s.field3c74-20){const d=(s.field3c74-top-20)|0;top+=d;bottom+=d;}
   if(top<s.field3c6c){const d=(s.field3c6c-top)|0;top+=d;bottom+=d;}
   if(bottom>s.field3c74+10){const d=(s.field3c74+10-bottom)|0;top+=d;bottom+=d;}
   createNativeAlpoDrawPoint(child,world).setDrawRect({field0:left|0,field4:top|0,field8:right|0,fieldc:bottom|0});}
  const mh=nativeRuntimeMemoryFor(child),base=mh.bytes(child).byteOffset-mh.bytes(mh.owner(child)).byteOffset,grab=createNativeHeapRecordViews(mh,mh.owner(child)).record(base+0x3bb0,16); //SetGrabRect 4209a0
  grab.field0=left|0;grab.field4=top|0;grab.field8=right|0;grab.fieldc=s.field3c74;}
 // Host +14 493530: SetRects(sprite, 1), then Host::MoveAlpoInside 4c1c60.
 function moveInside(actor,sprite,from){setRects(actor,sprite,1);createNativeSceneMembership(world).moveToArea(world.global66a810,sprite,actor.execution.field3430,-1);return 1;}
 // Host +28 4936d0 / +2c 493700: the basket's +138 follows its children's, then AlpoSprite 4a7e00.
 function extra(actor,sprite,sign){const s=actor.execution;s.field138=(s.field138+sign*(sprite.execution.field138|0))|0;}
 // PutStuffInShelf 493560: with children (Host +8), each caseable one goes into
 // the Case (Case Host +14); the others, and any the Case refuses, move into the current Area.
 function putStuffInShelf(actor){const s=actor.execution;if(!low(s.field3430.flag8))return;return frame(actor,0x1c,(h,raw,views)=>children(actor,views,0,list=>{
  for(const child of list){let placed=false;if(low(child.execution.flag365d)){const caseActor=world.global66ab54;placed=low(createNativeCaseHostAdd(world).add(caseActor.execution.field3430,child,actor));}
   if(!placed)createNativeSceneMembership(world).addToCurrent(world.global66a810,child,-1);}}));}
 // Host RunUpdate 493400: while held (+3c38), once the strip has played out, GrabbedA again.
 function runUpdate(actor,base,child){const s=actor.execution;base(actor);if(!nil(s.field3c38)){const stack=s.field3c24.field114;if((stack.field90|0)<=(stack.field98|0))createNativeFilmstripPlayback(world).selectNamed(s.field3c24,'GrabbedA');}return child(actor,0x1f8);}
 // Draw 493ac0: the basket, each child (+70 with the destination), then, when
 // the current group comes after TakeOutA, its front lip: the frame that many
 // frames on (the group's length) moved onto the current frame's place, key 253.
 function draw(actor,clip,bounds,destination,flags){const s=actor.execution;createNativeToyDrawing(world).drawAlpo(actor,clip,bounds,destination,flags);
  return frame(actor,0x30,(h,raw,views)=>{children(actor,views,0,list=>{for(const child of list)createNativeWorldFrameActorDrawing(world).drawChild(child,destination,0);});
   const film=s.field3c24,name=film.field10,current=frames.find(film,name),take=frames.find(film,'TakeOutA');if(current<=take)return;
   const rect=views.record(0x20,16),b=v(actor,0x28);rect.field0=b.field0;rect.field8=b.field8;rect.field4=b.field4;rect.fieldc=b.fieldc;
   const at=(film.field112<<16)>>16,front=(frames.count(film,frames.find(film,name))+at)|0,from=frames.rectangle(film,{},at),to=frames.rectangle(film,{},front);
   rect.field0=(rect.field0+to.field0-from.field0)|0;rect.field4=(rect.field4+to.field4-from.field4)|0;rect.field8=(rect.field0-to.field0+to.field8)|0;rect.fieldc=(rect.field4-to.field4+to.fieldc)|0; //MoveFrameRect 435b30
   createNativeTextureDrawing(world).draw(film,front,destination,rect,rect,0xfd);});}
 // Nest Bed +2a8 10001360: lifting (0) plays 3 or 4; drops and slides (1, 4) the
 // surface sound (+2ac) then 0..2; the rest are AlpoSprite::PlayFoleySound 4a8ce0.
 function foley(actor,event,flavor){return frame(actor,0x28,(h,raw,views)=>{
  if(event!==0&&event!==1&&event!==4)return createNativeAlpoEventSound(world,virtual).handle(actor,event,flavor);
  if(event!==0)v(actor,0x2ac);
  const table=actor.execution.field0,index=event===0?(3+(rand()%2))|0:rand()%3;
  return virtual(actor,table,0x2a4,views.record(event===0?20:0,20),index,0,100,0,0);
 });}
 // Nest Bed +2e4 100012e0(first): adjectives 2, 6..10, 19 and 26.
 function properties(actor,first,set){if(!low(first))return;set(2,2);set(6,9);set(7,12);set(8,100);set(9,40);set(10,30);set(0x13,20);set(0x1a,20);}
 function invoke(actor,table,slot,...args){
  if(slot===0x40)return table.module.container==='Toyz/Wicker Basket.toy'?createNativeLightFrameHost(world).invoke(actor,table,slot,...args):centre(actor,...args);
  if(slot===0x1a4)return dropTest(actor,...args);
  if(slot===0x1a8||slot===0x240||slot===0x244)return 1; //4cfdb0
  if(slot===0x1ac)return fixRects(actor,...args);
  if(slot===0x1cc)return putStuffInShelf(actor);
  if(slot===0x248)return basketPoint(actor,args[0],0x32);
  if(slot===0x24c)return basketPoint(actor,args[0],0x23);
  if(slot===0x2a8)return foley(actor,...args);
  if(slot===0x2e8)return createNativeHostInitialization(actor,world).init(actor.execution.field3430,3,0,0); //Host::InitHost(3,0,0)
  if(slot===0x2ec)return 2;
  if(slot===0x2f0)return setRects(actor,...args);
  throw Error(`Native Sprite_Bask slot 0x${slot.toString(16)} is not routed.`);
 }
 return{invoke,draw,runUpdate,moveInside,extra,properties,fixRects,setRects,dropTest,centre,putStuffInShelf,foley};
}
