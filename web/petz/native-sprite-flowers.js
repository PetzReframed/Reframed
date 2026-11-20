import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeToyCasePlacement} from './native-toy-case-placement.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFamilyRoomToyInitialization} from './native-family-room-toy-initialization.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput,NATIVE_WORLD_OUTPUT_PREDICATE} from './native-world-frame-output.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeLightFrameHost} from './native-light-frame-host.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeReferenceLink,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {createNativeToyClassOverrides} from './native-toy-class-overrides.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativePetEventDispatch} from './native-pet-event-dispatch.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativePersonalityStartup} from './native-personality-startup.js';
import {createNativePersonalityReinforcement} from './native-personality-reinforcement.js';
import {createNativeSpriteTreatBox} from './native-sprite-treat-box.js';
import {createNativeSpriteBowl} from './native-sprite-bowl.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeSceneAreaVirtuals,nativeSceneAreaOverrides} from './native-scene-area-virtuals.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyModuleSpeed} from './native-family-room-toy-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';

// Flowers.toy (module addresses 1000xxxx): GetSprite 10002d60 builds Sprite_Bowl_F1
// (selector 0, 0x3c9c bytes, head 3c90; EXE Sprite_Bowl 4947f0, then the module
// tables 5980/594c/593c/592c) and Sprite_BFly_X1 (selector 1, 0x3cbc bytes, head
// 3cb0; ToySprite 4eb7d0, tables 5580/554c/553c/552c).
// The flower is a Sprite_Bowl ('bowl' kind) with its own +258, +2a8 (plain Alpo
// foley 4a8ce0), +2cc, +2e4 and Host +4/+8. Fields beyond the bowl's: 3c88 the
// butterfly timer. Frames 3c70: 0 GrowA, 1 GrowB, 2.. UsedC.. (it starts at 2).
// The butterfly's fields: 3c68/3c70 doubles (own drift speed and angle), 3c78
// colour, 3c7c lifetime, 3c80 phase timer, 3c84 XTSmartPtr (table 587c, target
// at 3c90), 3c98 double approach speed, byte3ca0 landed, 3ca4 resting group,
// 3ca8/3cac the target's last hold point.
export const NATIVE_FLOWERS_SLOTS=Object.freeze([0x258,0x2a8,0x2e4]);
export const NATIVE_BUTTERFLY_SLOTS=Object.freeze([0x264,0x274,0x27c,0x2a8,0x2ec,0x2f0,0x2f4]);
export const isNativeFlowersTable=table=>table?.module?.container==='Toyz/Flowers.toy'&&nativeFamilyRoomToyKind(table)==='bowl';
const GRABBED=['GrabbedA','GrabbedB','GrabbedC','GrabbedD','GrabbedE','GrabbedF']; //1000716c
const GROW=['GrowA','GrowB','UsedC','UsedD','UsedE','UsedF']; //10007184
const AWAY=['AwayB','AwayC','AwayA','AwayD','AwayE','AwayF']; //10007154
const FLY=['FlyA','FlyB'],REST=['RestingA','RestingB']; //1000714c, 10007144
const BUTTERFLY_FILMS=['\\Art\\Sprites\\Toyz\\Bowl_F1\\BFly_O1.spr','\\Art\\Sprites\\Toyz\\Bowl_F1\\BFly_Y1.spr']; //10007718, 10007740
const PI=3.141592653589793,TAU=6.283185307179586; //100054f0/10005500, copied to 10007838/10007848 at load
const TOYZ_MATCH=Object.freeze({address:0x5b696c}),PETZ_MATCH=Object.freeze({address:0x5a76e0});
const smartTables=new WeakMap();
export const nativeButterflySmartPointerTable=module=>{if(!smartTables.has(module))smartTables.set(module,registerNativeModuleReleasingReferenceTable(Object.freeze({module,rva:0x587c})));return smartTables.get(module);};
// The drift every butterfly shares: module globals 10007860 (last tick), 10007868 speed, 10007870 angle.
const shared=new WeakMap();
const nil=value=>value===null||value===0||value===undefined;
const overlap=(a,b)=>a.field0<b.field8&&a.field4<b.fieldc&&a.field8>b.field0&&a.fieldc>b.field4;
const wrap=angle=>{while(angle>PI)angle-=TAU;while(angle<-PI)angle+=TAU;return angle;};
const clamp=speed=>{speed=speed<3?speed:3;return speed>0.5?speed:0.5;};
export function createNativeSpriteFlowers(world,invokeVirtual){
 const fail=name=>{throw Error(`Native Flowers requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const random=()=>{const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');return value>>2;};
 const shell=()=>call('getShlGlobals'),links=createNativeReferenceLink(world),playback=createNativeFilmstripPlayback(world);
 const ready=film=>{const stack=film.field114;return (stack.field90|0)<=(stack.field98|0);};
 const push=(film,name)=>playback.selectNamed(film,name); //PushGroup 4351a0
 const data=actor=>{const bytes=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(bytes.buffer,bytes.byteOffset,bytes.length);};
 const f64=(actor,offset,value)=>{const d=data(actor);if(value!==undefined)d.setFloat64(offset,value,true);return d.getFloat64(offset,true);};
 const drawRect=actor=>{const heap=nativeRuntimeMemoryFor(actor);return createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x140,16);}; //+28 420c10
 // +18c of a pet or the cursor (a butterfly can pick the cursor): AlpoSprite::GetAdjValue 4206c0.
 const adjective=(sprite,index)=>{const table=sprite.execution.field0;return isNativeBreedVtable(table)||table===NATIVE_CURSOR_TABLES.root?createNativePetSocialObjects(world).actorVirtual(sprite,table,0x18c,index):dispatch(sprite,table,0x18c,index);};
 const cursor=()=>'global66a338' in world?world.global66a338:call('getCursorSprite');
 const isToy=t=>Boolean(nativeFamilyRoomToyKind(t)||nativeStarterToyKind(t)||nativeAdoptionBallKind(t));
 function frame(actor,size,body){const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(size));try{const r=body(heap,raw,createNativeHeapRecordViews(heap,raw));heap.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 // The inline Host::GetHostList copies (100036e0, 10003550) on the current Area.
 function hostList(actor,matcher,flags){
  const out=[];frame(actor,28,(heap,raw,views)=>{for(const n of[0,12,16,20])views.pointers.add(n);const vector=views.record(0,12),p=views.record(12,16),output=createNativeWorldFrameOutput(world);
   vector.field0=call('allocateNativePetConstruction',1);vector.field4=0;vector.field8=0;output.constructPredicate(p,0);p.field0=matcher;
   const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return(filter,table,slot,a)=>{const toyz=table?.address===TOYZ_MATCH.address,any=table?.address===NATIVE_WORLD_OUTPUT_PREDICATE.address;
    if(!toyz&&!any)return call('invokeNativeSceneCandidatePredicate',filter,table,slot,a);if(nil(a)||(Number(a.execution.flag1c8)&255))return null;return any||isToy(a.execution.field0)?a:null;};const x=Reflect.get(o,k);return typeof x==='function'?x.bind(world):x;}}); //ToyzMatch asks +20
   try{createNativeSceneCandidateQuery(adapter).query(world.global66a810.field4.fieldc,vector,p,flags);for(let i=0;i<(vector.field4|0);i++)out.push(heap.readPointer(vector.field0,i*4));}
   finally{output.destroyPredicate(p);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);}});
  return out;
 }
 // XTSmartPtr<AlpoSprite*> assignment (100012d0 and its inline copies).
 function assign(link,target){if(target===link.fieldc)return;if(link.field4!==link)links.detach(link);link.fieldc=target;if(!nil(target)){const s=target.execution,head=s['field'+((s.field130.field4+0x130)|0).toString(16)];links.link(link,head);}}
 function clear(link){if(nil(link.fieldc))return;if(link.field4!==link)links.detach(link);link.fieldc=null;}

 // ---- Sprite_Bowl_F1 ----
 // Constructor 10002450 after Sprite_Bowl 4947f0 (its one draw): two more draws.
 function constructFlower(actor){const s=actor.execution;s.field3c68=5;s.field3c70=2;s.field3c6c=60;s.flag3c74=1;const a=random();s.field3c80=10;s.field3c7c=(a%1280)+320;s.field3c88=(random()%70)+70;return actor;}
 // +2e4 10002670: only on the first call; it never writes the portions.
 function flowerAdjectives(actor,first){if(!(Number(first)&255))return;const set=(i,v)=>{actor.execution[`field${(0x3ac4+i*4).toString(16)}`]=v|0;};
  set(2,5);set(6,3);set(7,12);set(8,75+random()%11);set(9,55+random()%11);set(10,30+random()%5);set(12,0);set(28,100);}
 // +258 10002c70 GetEatOffset(out, angle): mouth x from the facing, y from the top of the flower.
 function eatOffset(actor,out,angle){
  return frame(actor,8,(h,raw,views)=>{const p=virtual(actor,0x34,views.record(0,8)),r=virtual(actor,0x28);let a=angle|0;
   if(!(Math.abs(a)<=64))a=((a>64?128:-128)-a)|0;out.field0=-Math.trunc(a/4)|0;out.field4=(r.field4-p.field4+5)|0;return out;});
 }
 // +2cc 10002cf0 MoveAwayFrameTo(a, rect, point): the Away group of the current frame.
 function awayFrame(actor,offset,rect,point){const s=actor.execution,name=AWAY[s.field3c70];if(name===undefined)fail(`reached Away row ${s.field3c70}`);
  return createNativeToyCasePlacement(world).place(actor,(createNativeFilmstripFrames(world).find(s.field3c60,name)+offset)<<16>>16,rect,point);} //435010, then +2d0 4ebc20
 // RunAlways 10002730 after AlpoSprite::RunAlways: inside the Case a non-refilling bowl
 // would refill and a type-6 one clears adjective 17; then one stage regrows per timer.
 function flowerAfterHistory(actor){
  const s=actor.execution;if(!nil(virtual(actor,0x21c)))return;
  const inCase=frame(actor,16,(h,raw,views)=>{const owner=createNativeSpriteBowl(world).castHost(actor,s.field3b64),temporary=createNativePetStartupWorldReferences(world).caseReference(views.record(0,16)),match=owner===temporary.fieldc;links.detach(temporary);return match;}); //RTDynamicCast Host->AlpoSprite against Get_g_Case +c
  if(inCase){if(!(s.flag3c74&255)){s.field3c6c=100;s.field3c70=0;}if(adjective(actor,7)===6)virtual(actor,0x190,17,0);}
  s.field3c7c=Math.max((s.field3c7c-1)|0,0);
  if(s.field3c68===0||s.field3c70===0||!(s.flag3c74&255)||s.field3c7c!==0)return;
  s.field3c70=Math.max((s.field3c70-1)|0,0);s.field3c6c=Math.trunc(Math.imul((s.field3c68-s.field3c70)|0,100)/s.field3c68)|0;
  s.field3c7c=s.field3c78!==0?(random()%80)+160:(random()%320)+1280;s.field3c78=Math.max((s.field3c78-1)|0,0);
  if(!nil(s.field3b64)&&s.field3b64.field10c===3)push(s.field3c24,GROW[s.field3c70]);
  virtual(actor,0x4c,1);
 }
 // Area +cc (GetIsIndoor): the scene modules answer false; the Family Room and the
 // Area/DownloadArea bodies keep 4cfdb0 (true). The Editor Area's own +cc is 1000b410 (xor al,al): out of doors.
 function indoor(area){const table=area.field0;if(nativeSceneAreaOverrides(table,0xcc))return Number(createNativeSceneAreaVirtuals(world).invoke(area,table,0xcc))&255;if(isNativeFamilyRoomAreaTable(table))return 1;if(world.invokeNativeFlowersAreaVirtual===undefined){if(isNativeEditorAreaTable(table)||isNativeAdoptionAreaTable(table))return 0;if(isNativeSceneAreaTable(table)||isNativeNurseryAreaTable(table))return 1;}/*Kitchen.env keeps 4cfdb0; Adoption Center 10002700 false; Nursery 10002a40 true*/return Number(call('invokeNativeFlowersAreaVirtual',area,table,0xcc))&255;}
 // RunUpdate 10002940 (Host +8). Held by the cursor (or a script, +3320): the Grabbed
 // group of its frame. Otherwise a full-grown flower (frames 0 and 1) out of doors
 // counts 3c88 down; when it runs out it draws 420..1259 more and, with fewer than
 // five butterflies (adjective 2 = 3) in the Area, loads one (DLLNew(2, Flowers, 1))
 // just off a screen edge and sends it to itself (+2ec).
 function flowerUpdate(actor,base){
  const s=actor.execution;base(actor);
  const holder=virtual(actor,0x21c);
  if(!nil(holder)&&(holder===cursor()||!nil(s.field3320))){if(ready(s.field3c24))push(s.field3c24,GRABBED[s.field3c70]);return virtual(actor,0x1f8);}
  if(s.field3c70>=2)return virtual(actor,0x1f8);
  if(s.field3c88!==0){s.field3c88=(s.field3c88-1)|0;return virtual(actor,0x1f8);}
  s.field3c88=(random()%840)+420;
  const area=world.global66a810.field4.fieldc;
  if(indoor(area))return virtual(actor,0x1f8);
  if(butterflies(actor,area)<5)spawn(actor);
  return virtual(actor,0x1f8);
 }
 function butterflies(actor,area){
  return frame(actor,0x34,(h,raw)=>{const predicates=createNativeAdjectivePredicate(world),predicate=predicates.construct(h.bytes(raw,0,0x34),0);
   try{predicates.append(predicate,2,0,3);const proxy=Object.create(world);proxy.invokeNativeSceneCandidatePredicate=(p,t,s,...a)=>createNativeAdjectivePredicate(proxy).invoke(p,t,s,...a);proxy.invokeNativeAdjectivePredicateActorVirtual=(a,t,s,...args)=>createNativePetSocialObjects(world).actorVirtual(a,t,s,...args); //AdjMatch asks every scene sprite +68 (XSprite::GetShouldIBeDeleted) and +18c
    return createNativeSceneCandidateQuery(proxy).count(area,predicate,0);}finally{predicates.destroy(predicate);}}); //Host::GetHostSize 4c13d0
 }
 function spawn(flower){
  const heap=nativeRuntimeMemoryFor(flower),path=Uint8Array.from('\\Resource\\Toyz\\Flowers.toy\0',c=>c.charCodeAt(0));
  const loaded=use('loadNativeHostToyDownload',(type,p,selector)=>createNativeDownloadLoading(world,heap).load(type,p,selector),2,path,1);if(nil(loaded))return;
  const captured=loaded?.execution?.field0??loaded?.field0,bfly=world.castNativeHostToyDownload===undefined&&nativeFamilyRoomToyKind(captured)?loaded:call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');if(nil(bfly))return; //a known toy class casts to itself (__RTDynamicCast XDownload -> ToySprite), as the rooms' own butterflies are admitted
  createNativeFamilyRoomToyInitialization(world).invoke(bfly,bfly.execution.field0,0x2d8,1,0);
  const s=shell();let x,y;
  if(random()%2!==0){x=random()%2!==0?(shell().field2b4+10)|0:-10;y=random()%s.field2b8;}
  else{x=random()%s.field2b4;y=random()%2!==0?(shell().field2b8+10)|0:-10;}
  frame(flower,8,(h,raw,views)=>virtual(bfly,0x38,views.record(0,8),x,y));
  virtual(bfly,0x2ec,flower);
  createNativeSceneMembership(world).addToCurrent(world.global66a810,bfly,-1); //Oberon::MoveAlpoToHere 4cdec0
 }

 // ---- Sprite_BFly_X1 ----
 // Constructor 10001110 after ToySprite 4eb7d0: three draws.
 function constructButterfly(actor){
  const s=actor.execution,link=s.field3c84;link.field8=link;link.field4=link;link.fieldc=null;link.field0=nativeButterflySmartPointerTable(s.field0.module);
  f64(actor,0x3c68,0);f64(actor,0x3c70,0);s.flag3665=0;s.flag3667=0;s.flag3669=0;s.flag366a=0;
  s.field3c78=random()%2;s.field3c7c=(random()%840)+1680;s.field3c80=(random()%210)+210;
  f64(actor,0x3c98,0);s.flag3ca0=0;s.field3ca4=0;s.field3ca8=0;s.field3cac=0;return actor;
 }
 // +2e0 10001440: one filmstrip (module tables 58d0/58ac), orange or yellow, flying.
 function butterflyResources(actor){const s=actor.execution;createNativeSpriteTreatBox(world).filmstrip(actor,'field3c24',BUTTERFLY_FILMS[s.field3c78]);push(s.field3c24,FLY[random()%2]);}
 // +2e4 10001530: sort depth 20000; first-time adjectives; then every pet in the Area
 // learns about and is reinforced toward the sprite its token names - the pet itself,
 // since the loop reuses the pet as the token's target.
 function butterflyAdjectives(actor,first){
  const s=actor.execution;s.field3b6c=20000;s.flag3b78=1;
  if(Number(first)&255){const set=(i,v)=>virtual(actor,0x190,i,v);set(2,3);if(s.field3c78===0)set(6,8);else if(s.field3c78===1)set(6,4);set(7,10);set(8,10+random()%11);set(9,10+random()%11);set(10,0);set(28,100);set(34,10);}
  for(const pet of hostList(actor,PETZ_MATCH,0))frame(actor,0x180,(h,raw,views)=>{
   const notifications=createNativePetGoalNotification(world),token=notifications.projectGoal(views,0);createNativeGoalTokens(pet,world).constructGoal(token);
   try{links.assign(token.field8,pet);const personality=pet.execution.field3d44; //+2ec 4cfde0
    createNativePersonalityStartup(world).learn(personality,token.field8); //LearnAboutSprite 530170
    createNativePersonalityReinforcement(world).reinforce(personality,token,1,0);} //ReinforceAssociation 530560
   finally{notifications.destroyGoal(token);}});
 }
 // Flutter 10002220: the butterfly's own drift, then the shared drift.
 function flutter(actor){
  f64(actor,0x3c68,f64(actor,0x3c68)+(random()%2!==0?0.2:-0.2));f64(actor,0x3c70,f64(actor,0x3c70)+(random()%2!==0?0.2:-0.2));
  f64(actor,0x3c68,clamp(f64(actor,0x3c68)));f64(actor,0x3c70,wrap(f64(actor,0x3c70)));
  const smooth=createNativeToyClassOverrides(world).smoothPolarOffset;smooth(actor,f64(actor,0x3c68),f64(actor,0x3c70));
  const d=drift(actor.execution.field0.module);smooth(actor,d.speed,d.angle);
 }
 // LiftOff 100023a0.
 function liftOff(actor){const s=actor.execution;s.field3b6c=20000;s.field3c80=(random()%70)+70;f64(actor,0x3c98,0);s.flag3ca0=0;playback.reset(s.field3c24,0);push(s.field3c24,FLY[random()%2]);}
 const drift=module=>{if(!shared.has(module))shared.set(module,{tick:0,speed:0,angle:0});return shared.get(module);};
 // AlpoSprite::GetHoldPoint 4a8180 for every class; the host answers x/y, which 10001a8e reads as the POINT's two DWORDs.
 const holdPoint=(target,out)=>{const p=createNativeLightFrameHost(world).invoke(target,target.execution.field0,0x3c,out);out.field0=p.x;out.field4=p.y;return out;};
 const speedOf=t=>nativeFamilyRoomToyModuleSpeed(t.execution.field0)??f64(t,0x3bd0); //+27c: 420b50, or the module constant of a butterfly 100012b0, bubble 10001230 or Red Toy Car 100012a0
 // Host RunUpdate 10001860.
 function butterflyUpdate(actor,base){
  const s=actor.execution;base(actor);
  const owner=s.field3320;
  if(!nil(owner)&&isNativeBreedVtable(owner.execution?.field0)){createNativeScriptSpriteAttachment(world).invoke(owner,owner.execution.field0,0x3a0,-1,0x29a);createNativePetEventDispatch(world).child(owner,owner.execution.field0,0x508,actor,s.field3694&65535);}
  const d=drift(s.field0.module),tick=shell().field368|0;
  if(tick!==d.tick){d.speed+=random()%2!==0?0.1:-0.1;d.angle+=random()%2!==0?0.1:-0.1;d.speed=clamp(d.speed);d.angle=wrap(d.angle);d.tick=tick;}
  const link=s.field3c84;
  if(s.field3c7c!==0){
   s.field3c7c=(s.field3c7c-1)|0;
   if(!nil(link.fieldc))frame(actor,16,(h,raw,views)=>{
    const target=link.fieldc,held=holdPoint(target,views.record(0,8)),hx=held.field0|0,hy=held.field4|0,r=drawRect(target);
    const cx=(r.field0+Math.trunc(((r.field8-r.field0)|0)/2))|0,cy=(r.field4+Math.trunc(((r.fieldc-r.field4)|0)/4))|0,same=hx===s.field3ca8&&hy===s.field3cac;
    if(s.flag3ca0&255){if(s.field3c80!==0){s.field3c80=(s.field3c80-1)|0;if(!same)virtual(actor,0x2f4);}else{clear(link);virtual(actor,0x2f4);}}
    else if(s.field3c80===0){s.field3c80=(random()%70)+70;clear(link);f64(actor,0x3c98,0);}
    else{
     s.field3c80=(s.field3c80-1)|0;let landed=false;
     if(same){const p=virtual(actor,0x34,views.record(8,8)),dx=(cx-p.field0)|0,dy=(cy-p.field4)|0;if(!(Math.sqrt(dx*dx+dy*dy)>15)){s.field3b6c=0;s.field3c80=(random()%140)+140;s.flag3ca0=1;s.field3ca4=random()%2;landed=true;}}
     if(!landed){virtual(actor,0x2f0);if(f64(actor,0x3c98)<4)f64(actor,0x3c98,f64(actor,0x3c98)+0.1);
      const p=virtual(actor,0x34,views.record(8,8)),dy=(cy-p.field4)|0,dx=(cx-p.field0)|0,angle=dy===0&&dx===0?0:Math.atan2(dy,dx);
      createNativeToyClassOverrides(world).smoothPolarOffset(actor,f64(actor,0x3c98),angle);}
    }
    s.field3ca8=hx;s.field3cac=hy;});
   else if(s.field3c80!==0){s.field3c80=(s.field3c80-1)|0;virtual(actor,0x2f0);}
   else{
    const weighted=[];
    for(const t of hostList(actor,NATIVE_WORLD_OUTPUT_PREDICATE,0)){
     if(t===actor||speedOf(t)!==0)continue;
     const types=createNativeGoalTargetTypes(world);
     if(t!==cursor()&&!(Number(types.invoke(t,t.execution.field0,0x10))&255)&&!(Number(types.invoke(t,t.execution.field0,0x20))&255))continue;
     weighted.push(t);
     const a2=adjective(t,2);if(a2!==5&&a2!==31)continue;const a7=adjective(t,7);if(a7!==6&&a7!==12)continue;
     weighted.push(t,t);
    }
    if(weighted.length){s.field3c80=(random()%350)+350;assign(link,weighted[random()%weighted.length]);}
    else s.field3c80=(random()%70)+70;
   }
  }else{
   clear(link);if(s.flag3ca0&255)virtual(actor,0x2f4);
   const screen=shell(),r=drawRect(actor),a=screen.field2ac,sr={field0:a.field0??a.left??a,field4:a.field4??a.top??screen.field2b0,field8:a.field8??a.right??screen.field2b4,fieldc:a.fieldc??a.bottom??screen.field2b8}; //g_Shl +2ac RECT (named left..bottom in the Shell record)
   if(overlap(r,sr))virtual(actor,0x2f0);else createNativeActorRemoval(world).removeAlpo(actor,1); //+6c 4a85e0
  }
  for(const t of hostList(actor,TOYZ_MATCH,0x10))if(adjective(t,2)===28&&overlap(drawRect(t),drawRect(actor)))virtual(actor,0x2f4); //a spray mist scares it off
  if(ready(s.field3c24))push(s.field3c24,(s.flag3ca0&255)?REST[s.field3ca4]:FLY[random()%2]);
  return virtual(actor,0x1f8);
 }
 // +2a8 10002420: pickups, drops and slides are silent.
 function butterflyFoley(actor,event,flavor){if(event===0||event===1||event===4)return;return createNativeAlpoEventSound(world,dispatch).handle(actor,event,flavor);}
 function invoke(actor,table,slot,...args){
  if(isNativeFlowersTable(table)){
   if(slot===0x258)return eatOffset(actor,...args);
   if(slot===0x2a8)return createNativeAlpoEventSound(world,dispatch).handle(actor,...args);
   if(slot===0x2cc)return awayFrame(actor,...args);
   if(slot===0x2e4)return flowerAdjectives(actor,...args);
  }
  if(nativeFamilyRoomToyKind(table)==='bfly'){
   if(slot===0x264)return 1; //GetNonGrabbableFlyingSprite 10001330
   if(slot===0x274)return; //SetUsed 100012c0
   if(slot===0x27c)return 1; //GetSpeed 100012b0
   if(slot===0x2a8)return butterflyFoley(actor,...args);
   if(slot===0x2e0)return butterflyResources(actor);
   if(slot===0x2e4)return butterflyAdjectives(actor,...args);
   if(slot===0x2ec)return assign(actor.execution.field3c84,args[0]); //SetFind 100012d0
   if(slot===0x2f0)return flutter(actor);
   if(slot===0x2f4)return liftOff(actor);
  }
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{constructFlower,flowerAdjectives,eatOffset,awayFrame,flowerAfterHistory,flowerUpdate,butterflies,spawn,constructButterfly,butterflyResources,butterflyAdjectives,flutter,liftOff,butterflyUpdate,butterflyFoley,invoke,drift};
}
