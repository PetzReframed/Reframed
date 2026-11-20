import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput,NATIVE_WORLD_OUTPUT_PREDICATE} from './native-world-frame-output.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativePettingCursor} from './native-petting-cursor.js';
import {createNativeWorldCursor} from './native-world-cursor.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeSpriteCarpet,nativeCarpetFloatTable} from './native-sprite-carpet.js';
// Genie Lamp.toy Sprite_GLmp_X1: a ToySprite (constructor 10001110 over
// ToySprite 4eb7d0) with the rub countdown at +3c68 (-1) and the rubbing flag
// at byte +3c6c. Its own bodies: InitToy +2e4 100012e0, MagicNearbyToyz +2ec
// 10001490, Host RunClicks +0 10001820, Host RunUpdate +8 10001760 (the rub
// outcome inline, as TriggerRubbingEffect 100016e0) and FloatCarpets 10001360.
// Its XTSmartPtr<AlpoSprite*> table 37f8 has 10001cf0 (a byte copy of 406470)
// at +0 and the 10001ce0 RET at +c, so it releases like the EXE links.
const RADIUS=200; //float 100037e4
const SPEED=5; //SetSpeed double 0x40140000:00000000
const TOYZ_MATCH=Object.freeze({address:0x5b696c});
const smartTables=new WeakMap();
export const nativeGenieLampSmartPointerTable=module=>{if(!smartTables.has(module))smartTables.set(module,registerNativeModuleReleasingReferenceTable(Object.freeze({module,rva:0x37f8})));return smartTables.get(module);};
export function createNativeToyGenieLamp(world,virtual){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Genie Lamp requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Genie Lamp requires synchronous ${n}.`);return r;};
 const nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0,shell=()=>call('getShlGlobals'),rand=()=>call('nextRandom')>>2,links=createNativeReferenceLink(world);
 const v=(actor,slot,...args)=>virtual(actor,actor.execution.field0,slot,...args);
 function frame(actor,n,body){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeGenieLampStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Genie Lamp requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function allocate(n){const p=call('allocateNativePetConstruction',n>>>0);if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Genie Lamp allocation failed.'),{nativeCode:e.code});}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 // 100012e0(first): adjectives 6..8 fixed, 9 and 10 drawn; nothing when first is false.
 function properties(actor,first,set){if(!low(first))return;set(6,4);set(7,13);set(8,100);set(9,50+rand()%11);set(10,50+rand()%5);}
 // 10001760 (receiver actor+3430): AlpoSprite::RunUpdate; count +3c68 down and,
 // when it reaches 0, the rub outcome; then the Host's +1f8.
 function runUpdate(actor,base,child){const s=actor.execution;base(actor);
  if((s.field3c68|0)>=0){s.field3c68=(s.field3c68-1)|0;if(s.field3c68===0){rub(actor);s.field3c68=-1;}}
  return child(actor,0x1f8);}
 // The outcome (100017a3.., the same body as TriggerRubbingEffect 100016e0):
 // (rand>>2)%5 below 2 does nothing; otherwise sound 0 at volume 100, then
 // 2: MagicNearbyToyz (+2ec), 3: FloatCarpets, 4: PushEventToAllPetz(9).
 function rub(actor){const r=(rand()%5)|0;if(r<2)return;frame(actor,0x14,(h,raw,views)=>v(actor,0x2a4,views.record(0,20),0,0,100,0,0));
  if(r===2)return v(actor,0x2ec);
  if(r===3)return floatCarpets(actor);
  if(r===4){const empty='global66acf8' in world?world.global66acf8:call('getNativeNullSprite');return world.notifyNativeToyEvent4cefd0===undefined?createNativeAlpoDestruction(world).notify(9,actor,empty,0):call('notifyNativeToyEvent4cefd0',9,actor,empty,0);}}
 // Petz5Filmstrip::MoveFrameRect 435b30(rect,to,from) on the lamp's strip.
 function moveFrameRect(film,rect,to,from){const frames=createNativeFilmstripFrames(world),a=frames.rectangle(film,{},from),b=frames.rectangle(film,{},to);
  rect.field0=(rect.field0+b.field0-a.field0)|0;rect.field4=(rect.field4+b.field4-a.field4)|0;rect.field8=(rect.field0-b.field0+b.field8)|0;rect.fieldc=(rect.field4-b.field4+b.fieldc)|0;return rect;}
 // AlpoSprite::WasClicked 4ac810: a fresh press inside +28 with nothing held
 // (+21c, s_UserGrab 66a094) and no s_UserStop (66a0a4) makes the sprite
 // s_UserStop and sets Shell +514 to 10.
 function wasClicked(actor){if(!nil(v(actor,0x21c))||!nil(world.global66a094)||!nil(world.global66a0a4))return 0;if(!low(shell().flag2da)||low(shell().flag2db))return 0;
  const r=v(actor,0x28),left=r.field0,top=r.field4,right=r.field8,bottom=r.fieldc,x=shell().field2f8,y=shell().field2fc;if(x<left||x>=right||y<top||y>=bottom)return 0;
  links.assign(world.global66a098,actor);shell().field514=10;return 1;}
 const cursor=()=>'global66a338' in world?world.global66a338:call('getCursorSprite');
 const manager=()=>world.global663238;
 const stackEmpty=()=>{const q=manager().field124;return (q.field90|0)<=(q.field98|0)?1:0;}; //XCursor::IsCursorStackEmpty 45f4b0
 const rubCursor=()=>createNativePettingCursor(cursor(),world).setPettingCursorAction(cursor(),11); //CursorSprite +2dc 4ba970
 // 10001820 (receiver actor+3430). base is AlpoSprite::RunClicks 4a7070.
 function runClicks(actor,base){const s=actor.execution,x=shell().field2f8,y=shell().field2fc;
  if(low(wasClicked(actor))){const film=s.field3c24,handle=createNativeFilmstripFrames(world).find(film,'HandleLoc');
   const inside=frame(actor,0x18,(h,raw,views)=>{const rect=views.record(0,16),b=v(actor,0x28);rect.field0=b.field0;rect.field4=b.field4;rect.field8=b.field8;rect.fieldc=b.fieldc;
    moveFrameRect(film,rect,handle,(film.field112<<16)>>16);return x>=rect.field0&&x<rect.field8&&y>=rect.field4&&y<rect.fieldc;});
   // On the handle: drop s_UserStop so the lamp can be picked up.
   if(inside){const stop=world.global66a098;if(nil(stop.fieldc))return base(actor);if(stop.field4!==stop)links.detach(stop);stop.fieldc=null;return base(actor);}
   // Anywhere else on the lamp starts rubbing; AlpoSprite::RunClicks is skipped.
   s.flag3c6c=1;rubCursor();s.field3c68=(5+rand()%10)|0;return;}
  if(!low(s.flag3c6c))return base(actor);
  const b=v(actor,0x28);
  if(x>=b.field0&&x<b.field8&&y>=b.field4&&y<b.fieldc&&low(shell().flag2da)){
   if((s.field3c68|0)>=0){if(stackEmpty())rubCursor();return base(actor);}
   s.flag3c6c=stackEmpty()?0:1;return base(actor);}
  createNativeWorldCursor(world).resetInput(manager(),0,0);s.field3c68=-1;return base(actor);} //XCursor::JumpCutToCursor 45f0f0(0,0)
 // A toy's own class bodies. Every ported toy root keeps AlpoSprite::GetGrabable
 // 420940 (+214), SetSpeed 420b60 (+280), SetAngle 420b80 (+288) and the
 // SetMagicked 594140 RET 4 (+278); +274 is each class's SetUsed.
 function toyVirtual(toy,slot,...args){const table=toy.execution.field0;
  if(slot===0x214||slot===0x280||slot===0x288)return createNativePetPickupAttachment(world).invoke(toy,table,slot,...args);
  if(slot===0x278)return;
  if(world.invokeNativeGenieLampToyVirtual!==undefined)return call('invokeNativeGenieLampToyVirtual',toy,slot,...args);
  return createNativeToyUpdateVirtuals(world)(toy,table,slot,...args);}
 const isToy=t=>Boolean(nativeStarterToyKind(t)||nativeAdoptionBallKind(t)||nativeFamilyRoomToyKind(t)||isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t));
 // Host::GetHostList 4c0c90 on the current Area (g_Oberon+10) into a pointer vector.
 function hostList(h,views,offset,matcher,flags,toyKind){const vector=views.record(offset,12),out=createNativeWorldFrameOutput(world),p=views.record(offset+12,16);vector.field0=allocate(0);vector.field4=0;vector.field8=0;
  out.constructPredicate(p,0);p.field0=matcher;
  const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return(filter,table,slot,a)=>{const toyz=table===TOYZ_MATCH||table?.address===TOYZ_MATCH.address,any=table?.address===NATIVE_WORLD_OUTPUT_PREDICATE.address;
   if(!toyz&&!any)return call('invokeNativeSceneCandidatePredicate',filter,table,slot,a);if(nil(a)||low(a.execution.flag1c8))return null;return any||toyKind(a.execution.field0)?a:null;};const x=Reflect.get(o,k);return typeof x==='function'?x.bind(world):x;}}); //ToyzMatch +14 4c1c50 asks +20 (4cfdb0 for ToySprites, 4b2670 otherwise)
  try{if(world.enumerateNativeGenieLampHostList4c0c90!==undefined)call('enumerateNativeGenieLampHostList4c0c90',world.global66a820,vector,p,flags);else createNativeSceneCandidateQuery(adapter).enumerate(world.global66a820,vector,p,flags);}finally{out.destroyPredicate(p);}
  return vector;}
 // MagicNearbyToyz 10001490: every toy lying in the Area (ToyzMatch, flags 0x10,
 // collected as XTSmartPtrs by 10001f40) whose centre is closer than 200 to the
 // lamp's and that is grabbable is sent off at speed 5 in the direction away
 // from the lamp (atan2 of the offset, 0.0 when they coincide, so the lamp
 // itself is included), then SetUsed and SetMagicked with the lamp.
 function magic(actor,toyKind=isToy){const module=actor.execution.field0.module,table=nativeGenieLampSmartPointerTable(module);
  return frame(actor,0x40,(h,raw,views)=>{for(const n of[0,0xc,0x10,0x14])views.pointers.add(n);
   const found=hostList(h,views,0,TOYZ_MATCH,0,toyKind),count=found.field4|0;let block=null;
   try{const refs=[];if(count>0)block=allocate(Math.imul(count,16));const bv=count>0?createNativeHeapRecordViews(h,block):null;
    for(let i=0;i<count;i++){for(const n of[0,4,8,12])bv.pointers.add(i*16+n);const ref=bv.record(i*16,16);ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=table;refs.push(ref);}
    for(let i=0;i<count;i++){const target=h.readPointer(found.field0,i*4),ref=refs[i];ref.fieldc=target;if(!nil(target)){const s=target.execution,head=s['field'+((s.field130.field4+0x130)|0).toString(16)];links.link(ref,head);}}
    free(found.field0);found.field0=null;
    for(const ref of refs){const toy=ref.fieldc;if(nil(toy))continue;
     const p=views.record(0x20,8),q=views.record(0x28,8);toyVirtual(toy,0x34,p);v(actor,0x34,q);
     const dx=(p.field0-q.field0)|0,dy=(p.field4-q.field4)|0;if(!(Math.sqrt(dx*dx+dy*dy)<RADIUS))continue; //10001d70 (sqrt on the x87 stack) against the float
     const host=ref.fieldc.execution.field3b64;if(nil(host)||nil(castNativeStartupArea(host,world)))continue;
     if(!low(toyVirtual(ref.fieldc,0x214)))continue;
     toyVirtual(ref.fieldc,0x34,p);v(actor,0x34,q);const ex=(p.field0-q.field0)|0,ey=(p.field4-q.field4)|0;
     toyVirtual(ref.fieldc,0x288,ey===0&&ex===0?0:Math.atan2(ey,ex));toyVirtual(ref.fieldc,0x280,SPEED);toyVirtual(ref.fieldc,0x274,actor);toyVirtual(ref.fieldc,0x278,actor);}
    for(const ref of refs){ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(ref.field4!==ref)links.detach(ref);} //10001d50(0) -> 10001d20
    free(block);block=null;
   }catch(e){if(Number.isInteger(e?.nativeCode)){free(found.field0);free(block);}throw e;}});}
 // FloatCarpets 10001360: every sprite of the Area (Match(0), flags 0) that is a
 // CFloatCarpet gets that interface's +0. Blue/Green Carpet own the canonical
 // secondary interface at3c68; other recovered toy classes have no such base.
 function floatCarpets(actor){return frame(actor,0x1c,(h,raw,views)=>{for(const n of[0,0xc,0x10,0x14])views.pointers.add(n);
  const found=hostList(h,views,0,NATIVE_WORLD_OUTPUT_PREDICATE,0,()=>true);let ready=true;try{
   for(let i=0;i<found.field4;i++){const target=h.readPointer(found.field0,i*4),table=target.execution.field0;if(nativeFamilyRoomToyKind(table)!=='carpet')continue;if(target.execution.field3c68!==nativeCarpetFloatTable(table.module))throw Error('Native Genie Lamp requires canonical CFloatCarpet interface.');createNativeSpriteCarpet(world,virtual).floatCarpet(target);}
   ready=false;free(found.field0);
  }catch(e){if(ready&&Number.isInteger(e?.nativeCode))free(found.field0);throw e;}
 });}
 return{properties,runUpdate,runClicks,rub,magic,floatCarpets,wasClicked};
}
