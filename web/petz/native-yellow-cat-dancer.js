import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews,nativePlainHeapRecord} from './native-actor-storage.js';
import {createNativeFamilyRoomToyInitialization} from './native-family-room-toy-initialization.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {nativeToyDispenserPath} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeWorldFrameActorDrawing} from './native-world-frame-actor-drawing.js';
import {createNativePetStartupWorldReferences,castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativeScriptAttachmentCore} from './native-script-attachment-core.js';
import {createNativeToyUpdateVirtuals,setNativeAlpoVelocity} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from './native-family-room-toy-construction.js';

// Yellow Cat Dancer.toy (GetSprite 10001540): selector 0 Sprite_Danc_Y1 (0x3cc4,
// head 3cb8, tables 38a8/3874/3864/3854 over EXE Sprite_Danc 4990d0..499dce,
// 5aeb0c/5aead8/5aeac8/5aeab8) and selector 1 the Pom-Pom on its wire,
// Sprite_PPom_Y1 (0x3c7c, head 3c70, 354c/3518/3508/34f8 over Sprite_PPom
// 498e90..4990c9, 5ae7b0/5ae77c/5ae76c/5ae75c). Module bodies: Dancer +2e4 10001380,
// +2a8 100014a0, +2f0 100016e0; Pom-Pom +2e0 10001110, +2e4 100011f0, +2a8 10001320.
// Every other slot is the EXE class's. The wand Hosts its Pom-Pom (InitHost type 3)
// and moves it on a sprung wire each update; Draw adds the wire (XDrawCurveHack 469270).
export const NATIVE_YELLOW_CAT_DANCER_CONTAINER='Toyz/Yellow Cat Dancer.toy';
export const NATIVE_YELLOW_CAT_DANCER_SHA256='d64a1caab0a99d1b8f209ec84c6eb620bb6cae2d96b6a01955e5307ac0b328be';
// Dancer root slots with Sprite_Danc or module bodies (+2e4/+2e8/+74 and Host +8 route elsewhere).
export const NATIVE_YELLOW_CAT_DANCER_SLOTS=Object.freeze([0x6c,0x198,0x19c,0x1fc,0x200,0x2a8,0x2ec,0x2f0]);
// Pom-Pom root slots with Sprite_PPom or module bodies (+2e0/+2e4 and Host +8 route elsewhere).
export const NATIVE_POM_POM_SLOTS=Object.freeze([0x274,0x2a8,0x2ec,0x2f0]);
const RESOURCES=Object.freeze({film:'\\Art\\Sprites\\Toyz\\Danc_Y1\\PPom_Y1.spr',sounds:'\\Art\\Sprites\\Toyz\\Danc_Y1\\Sounds_Danc_Y1.txt',banner:'\\Art\\Sprites\\Toyz\\Danc_Y1\\BEvent_PPom_Y1.txt'}); //10005130/10005100/100050d0
const PI=3.141592653589793,TWO_PI=6.283185307179586; //669a00/669a10 from 5ae738/5ae748 (initializers 498db0/498df0)
const PTR_SURFACE=Object.freeze([0,0x94]);
const films=new WeakMap();
// Pom-Pom +2e0 builds its Petz5Filmstrip with the module's own tables 34e0/34bc.
export function nativePomPomFilmstripTables(module){nativeFamilyRoomToyTables(module,true);if(module.container!==NATIVE_YELLOW_CAT_DANCER_CONTAINER)throw Error('Native Pom-Pom film requires original Yellow Cat Dancer module.');if(!films.has(module))films.set(module,Object.freeze({root:Object.freeze({module,rva:0x34e0}),member:Object.freeze({module,rva:0x34bc})}));return films.get(module);}
export const isNativePomPomFilmstripTable=table=>!!table?.module&&films.get(table.module)?.root===table;
const nil=value=>value===null||value===0||value===undefined;
const eq=value=>value===0||Number.isNaN(value); //x87 C3 after FCOM: equal or unordered
const half=value=>{value|=0;return (value-(value>>31))>>1;}; //cdq; sub; sar 1
const ftol=value=>!Number.isFinite(value)||value<-(2**63)||value>=2**63?0:Math.trunc(value)|0; //594300, low EAX

export function createNativeYellowCatDancer(world,invokeVirtual){
 const fail=name=>{throw Error(`Native Yellow Cat Dancer requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const random=()=>{const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');return value>>2;};
 const data=actor=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(b.buffer,b.byteOffset,b.byteLength);};
 const get=(actor,offset)=>data(actor).getFloat64(offset,true),set=(actor,offset,value)=>data(actor).setFloat64(offset,value,true);
 const byte=(actor,offset,value)=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor);if(value!==undefined)b[offset]=value;return b[offset];};
 const notify=(...args)=>use('notifyNativeYellowCatDancerEvent',(...a)=>createNativeAlpoDestruction(world).notify(...a),...args); //PushEventToAllPetz 4cefd0
 const kind=(actor,expected)=>{if(nativeFamilyRoomToyKind(actor.execution.field0)!==expected||actor.execution.field0.module?.container!==NATIVE_YELLOW_CAT_DANCER_CONTAINER)fail(`canonical ${expected} table`);};
 function frame(actor,size,body){const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(size)),views=createNativeHeapRecordViews(heap,raw);try{const result=body(views,raw,heap);heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function allocate(size,label,parameter=String(size)){const raw=call('allocateNativePetConstruction',size);if(nil(raw)){const state=call('getRawMemoryErrorState');state.code=1;state.parameter=parameter;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error(`Native ${label} allocation failure.`),{nativeCode:state.code});}nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}
 // Constructor tails Sprite_Danc 49916d..499222 and Sprite_PPom 498f32..498f39.
 function construct(actor){
  const s=actor.execution;for(const o of[0x365c,0x365d,0x365e,0x3660])byte(actor,o,1);s.field366c=5;s.field3c68=null;
  for(const o of[0x3c70,0x3c74,0x3c78,0x3c7c])data(actor).setUint32(o,0,true);set(actor,0x3c80,PI*-0.5);
  data(actor).setUint32(0x3c88,0,true);data(actor).setUint32(0x3c8c,0,true);data(actor).setUint32(0x3c90,0xcccccccd,true);data(actor).setUint32(0x3c94,0x3feccccc,true); //0.9
  for(const o of[0x3c98,0x3c9c,0x3ca0,0x3ca4])data(actor).setUint32(o,0,true);
  set(actor,0x3ca8,random()%20);data(actor).setInt32(0x3cb0,0,true);data(actor).setInt32(0x3cb4,0,true);return actor;
 }
 function constructPom(actor){byte(actor,0x3665,0);byte(actor,0x3c68,1);return actor;}
 // Module +2e4: adjectives on a first fill (each SetAdjValue +190 through the root
 // read before its rand draw), then InitToyExtraCode 499310 (+138 = 1).
 const DANCER=[[2,11],[6,4],[7,8],[8,55,11],[9,45,11],[10,27,5],[19,35,11],[26,15,11],[27,90,11]]; //10001380
 const POM=[[2,12],[4,100],[6,5],[7,10],[8,5,11],[9,5,11],[10,29,5],[19,35,11],[23,55,11],[26,75,11],[27,90,11]]; //100011f0
 function write(actor,rows,first){if(!(Number(first)&255))return;for(const row of rows){const table=actor.execution.field0;dispatch(actor,table,0x190,row[0],row.length===2?row[1]:(row[1]+random()%row[2])|0);}}
 function properties(actor,first){kind(actor,'danc');write(actor,DANCER,first);const d=data(actor);d.setInt32(0x3cb0,-1,true);d.setInt32(0x3cb4,-15,true);actor.execution.field138=1;}
 function pomProperties(actor,first){kind(actor,'ppom');write(actor,POM,first);actor.execution.field138=1;}
 // Pom-Pom +2e0 10001110: one module-table filmstrip, the Dancer's sound list and the Pom-Pom banner.
 function pomResources(actor){
  kind(actor,'ppom');const s=actor.execution,strips=createNativeFilmstripLoading(world),raw=allocate(0x150,'Pom-Pom Filmstrip');
  try{use('constructNativePetz5Filmstrip',(r,library)=>strips.construct(r,library),raw,s.field4);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
  const tables=nativePomPomFilmstripTables(s.field0.module);raw.field0=tables.root;raw.field8=tables.member;s.field3c24=raw;
  use('loadNativePetz5Filmstrip',(strip,path)=>strips.load(strip,path),s.field3c24,RESOURCES.film);s.field3c24.field112=0;
  use('loadNativePomPomSounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,RESOURCES.sounds);
  const member=s.field364c,views=nativeActorRecordViews(nativeRuntimeMemoryFor(actor),actor);
  use('loadNativePomPomBanner',(a,m,t,p,v)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,v),actor,member,member.field0,RESOURCES.banner,views.record(0x3650,12));
 }
 // +2a8: event 1 plays sounds 3..5 after the surface sound (Dancer 100014a0) or 0..2
 // (Pom-Pom 10001320); other events are AlpoSprite::PlayFoleySound 4a8ce0. PlaySoundIndex
 // +2a4 goes through the root read before the rand draw.
 function sound(actor,event,flavor,dancer){
  if(event!==1)return use('playNativeYellowCatDancerBaseFoley',(a,e,f)=>createNativeAlpoEventSound(world,dispatch).handle(a,e,f),actor,event,flavor);
  return frame(actor,20,views=>{if(dancer)virtual(actor,0x2ac);const table=actor.execution.field0,index=(random()%3+(dancer?3:0))|0;return dispatch(actor,table,0x2a4,views.record(0,20),index,0,100,0,0);});
 }
 const foley=(actor,event,flavor)=>sound(actor,event,flavor,true),pomFoley=(actor,event,flavor)=>sound(actor,event,flavor,false);
 // Dancer +2f0 100016e0: DLLNew(2, own path, 1) cast from XDownload to ToySprite.
 function dispense(actor){
  const path=nativeToyDispenserPath(actor),heap=nativeRuntimeMemoryFor(actor);
  const value=use('loadNativeHostToyDownload',(type,p,selector)=>createNativeDownloadLoading(world,heap).load(type,p,selector),2,path,1);
  if(nil(value))return null;if(world.castNativeHostToyDownload===undefined&&nativeFamilyRoomToyKind(value?.execution?.field0??value?.field0))return value;
  return call('castNativeHostToyDownload',value,'XDownload','ToySprite');
 }
 // InitToyHostStuff 499320: InitHost(3,false,0), the +2f0 Pom-Pom, its InitToy(true,null),
 // then Host +14 MoveAlpoInside 4c1c60 (Oberon::MoveAlpoToHost(pom, host, -1)).
 function hostStuff(actor){
  kind(actor,'danc');const s=actor.execution;createNativeHostInitialization(actor,world).init(s.field3430,3,0,0);
  const pom=virtual(actor,0x2f0);s.field3c68=pom;if(nil(pom))return;
  createNativeFamilyRoomToyInitialization(world).invoke(pom,pom.execution.field0,0x2d8,1,0);
  use('moveNativePomPomInside',(m,a,h,i)=>createNativeSceneMembership(world).moveToArea(m,a,h,i),world.global66a810,s.field3c68,s.field3430,-1);
 }
 // SetShouldIBeDeleted 499cc0: the Pom-Pom's +6c first (result ignored), then the wand's.
 function setDeleted(actor,flag){const pom=actor.execution.field3c68,removal=createNativeActorRemoval(world);if(!nil(pom))removal.removeAlpo(pom,flag);return removal.removeAlpo(actor,flag);}
 // RunClicksGrabbed 4999d0 / RunClicksDropped 499a00: ToySprite's, then the Pom-Pom event
 // (2 grabbed; 3 below speed 30, else 5) with the holder +3c38 or dropper +3c48.
 function grabbed(actor,name){createNativeToyPickup(world,dispatch).pickup(actor,name);const s=actor.execution;notify(2,s.field3c68,s.field3c38,0);}
 function dropped(actor,first,second){createNativeToyPickup(world,dispatch).release(actor,first,second);const s=actor.execution,speed=get(actor,0x3bd0);notify(speed<30||Number.isNaN(speed)?3:5,s.field3c68,s.field3c48,0);}
 // Get_g_Case 4e0950 temporary: the host is compared before the smart pointer unlinks.
 function inCase(host){const ref=use('getNativeYellowCatDancerCaseReference',()=>createNativePetStartupWorldReferences(world).caseReference());const target=ref.fieldc,match=host===(nil(target)?null:target.execution.field3430),next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}return match;}
 // The wand's own Host +10c: posting 0x85d(0x84a50000) to the application window on a change.
 function open(actor,value){const s=actor.execution,host=s.field3430;if(!host.flag8)return;const app=call('getNativeApplicationGlobals');if(!nil(app.field24)&&host.field10c!==value)call('postMessageA',call('getNativeApplicationGlobals').field24,0x85d,0x84a50000,0);host.field10c=value;}
 // AddInHostExtraCode 499a70: ToySprite's 4ebdb0; a dropped wand put into the Case raises
 // event 1 for its Pom-Pom; the wand's Host opens (3) only inside an open (3) parent.
 function added(actor,host){
  createNativeToySceneMembership(world).added(actor,host);const s=actor.execution;
  if(!nil(s.field3c48)&&inCase(host))notify(1,s.field3c68,s.field3c48,0);
  const parent=s.field3b64,type=nil(parent)?0:parent.field10c;open(actor,type===3?3:0);
 }
 // RemInHostExtraCode 499b60: ToySprite's 4ebe10; leaving an AlpoSprite's Host raises event 0
 // for a held wand taken from the Case and, unless that Host is open (3), puts the Pom-Pom 90
 // pixels above the wand's draw point. The wand's Host then opens.
 function removed(actor,host,first,second){
  createNativeToySceneMembership(world).removed(actor,host,first,second);const s=actor.execution;
  if(!nil(host)&&use('isNativeYellowCatDancerAlpoHost',h=>castNativeStartupArea(h,world)===null,host)){ //__RTDynamicCast Host->AlpoSprite
   if(!nil(s.field3c38)&&inCase(host))notify(0,s.field3c68,s.field3c38,0);
   if(host.field10c!==3&&!nil(s.field3c68))frame(actor,0x10,views=>{const point=virtual(actor,0x34,views.record(0,8)),x=point.field0,y=(point.field4-90)|0;set(actor,0x3c70,x);set(actor,0x3c78,y);const pom=s.field3c68;dispatch(pom,pom.execution.field0,0x38,views.record(8,8),ftol(get(actor,0x3c70)),ftol(get(actor,0x3c78)));});
  }
  open(actor,3);
 }
 // Host RunUpdate 499370: the PetzNew(0) temporary (463ff0 allocates 1) spans the update.
 function runUpdate(actor,base){
  kind(actor,'danc');const s=actor.execution,temporary=allocate(1,'Yellow Cat Dancer temporary','0');
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x70)),views=createNativeHeapRecordViews(heap,raw);
  const release=()=>{call('freeNativePetConstruction',temporary);heap.releaseStackStorage(raw);};
  try{base(actor);if(!nil(s.field3c68))swing(actor,views);virtual(actor,0x1f8);release();}catch(error){if(Number.isInteger(error?.nativeCode))release();throw error;}
 }
 function swing(actor,views){
  const s=actor.execution,pv=(slot,...args)=>{const pom=s.field3c68;return dispatch(pom,pom.execution.field0,slot,...args);},point=views.record(0x3c,8),out=views.record(0x14,16),rect=views.record(0x60,16);
  // The phase only advances while the Pom-Pom is held: both draw-point reads always agree.
  const a=virtual(actor,0x34,point),ax=a.field0,ay=a.field4,b=virtual(actor,0x34,point);
  if(ax!==b.field0||ay!==b.field4||!nil(pv(0x21c))){let n=get(actor,0x3ca8)+0.21;set(actor,0x3ca8,n);if(n>PI)do{n=get(actor,0x3ca8)-TWO_PI;set(actor,0x3ca8,n);}while(n>PI);}
  // The spring target: 60 cos(phase), 10 sin(phase) about the point 90 pixels above the wand.
  const d=virtual(actor,0x34,point);d.field4=(d.field4-90)|0;const X=d.field0,Y=d.field4,phase=get(actor,0x3ca8);
  set(actor,0x3c98,Math.cos(phase)*60+X);set(actor,0x3ca0,Math.sin(phase)*10+Y);
  if(!nil(pv(0x21c))){set(actor,0x3c70,pv(0x34,point).field0);set(actor,0x3c78,pv(0x34,point).field4);set(actor,0x3c88,0);set(actor,0x3c80,0);}
  if(Number(pv(0x1d4))&255){const pom=s.field3c68;set(actor,0x3c88,get(pom,0x3bd0));set(actor,0x3c80,get(pom,0x3bd8));} //+27c 420b50, +284 420b70
  let angle=get(actor,0x3c80),speed=get(actor,0x3c88);set(actor,0x3c70,Math.cos(angle)*speed+get(actor,0x3c70));set(actor,0x3c78,Math.sin(angle)*speed+get(actor,0x3c78));
  // The wire's reach is an ellipse (120 across, 40 up and down) about that point.
  const theta=eq(get(actor,0x3c78)-Y)&&eq(get(actor,0x3c70)-X)?0:Math.atan2(get(actor,0x3c78)-Y,get(actor,0x3c70)-X),c=Math.cos(theta),n=Math.sin(theta),cx=c*120,sy=n*40,reach=Math.sqrt(sy*sy+cx*cx);
  const distance=()=>{const dx=get(actor,0x3c70)-X,dy=get(actor,0x3c78)-Y;return Math.sqrt(dy*dy+dx*dx);};
  if(distance()>reach){
   let x=X,y=Y;
   if(!nil(pv(0x21c))){ // A held Pom-Pom drags the wand by the excess.
    const add=distance()-reach,own=get(actor,0x3bd8),ownSpeed=get(actor,0x3bd0); //+29c AddVelocity 4a8c10, then +294 4a8a80
    setNativeAlpoVelocity(actor,out,Math.cos(theta)*add+Math.cos(own)*ownSpeed,Math.sin(theta)*add+Math.sin(own)*ownSpeed);
    const excess=distance()-reach;x=excess*c+X;y=excess*n+Y;virtual(actor,0x38,views.record(0x14,8),ftol(x),(ftol(y)+90)|0);
    const control=s.field3320;
    if(!nil(control)){const table=control.execution.field0;if(Number(createNativeGoalTargetTypes(world).invoke(control,table,0xc))&255)createNativeScriptSpriteAttachment(world).invoke(control,control.execution.field0,0x3a0,-1,666);else use('endNativeYellowCatDancerControl',sprite=>createNativeScriptAttachmentCore(world).clear(sprite),control);} //GetIsChrz, DetachSprites / EndControlSprite 47f3a0
   }
   set(actor,0x3c88,get(actor,0x3c88)*0.75);x=c*reach+x;set(actor,0x3c70,x);y=n*reach+y;set(actor,0x3c78,y);
  }
  // Pulled a third of the way to the target, then damped by +3c90 (0.9).
  angle=get(actor,0x3c80);speed=get(actor,0x3c88);const vx=Math.cos(angle)*speed,vy=Math.sin(angle)*speed,tdy=get(actor,0x3ca0)-get(actor,0x3c78),tdx=get(actor,0x3c98)-get(actor,0x3c70);
  const toward=eq(tdy)&&eq(tdx)?0:Math.atan2(tdy,tdx),pull=Math.sqrt(Math.fround(tdy*tdy+tdx*tdx))*Math.fround(1/3);
  const nvx=Math.cos(toward)*pull+vx,nvy=Math.sin(toward)*pull+vy;
  set(actor,0x3c88,Math.sqrt(nvy*nvy+nvx*nvx)*get(actor,0x3c90));set(actor,0x3c80,eq(nvx)&&eq(nvy)?0:Math.atan2(Math.fround(nvy),Math.fround(nvx)));
  const now=get(actor,0x3c88);
  if(now<0.25||Number.isNaN(now)){data(actor).setUint32(0x3c88,0,true);data(actor).setUint32(0x3c8c,0,true);}
  else{const x=ftol(get(actor,0x3c70)),y=ftol(get(actor,0x3c78));pv(0x38,point,x,y);pv(0x274,null);virtual(actor,0x4c,1);}
  const r1=pv(0x28),r2=virtual(actor,0x28);
  rect.field0=r2.field0<r1.field0?r2.field0:r1.field0;rect.field4=r2.field4<r1.field4?r2.field4:r1.field4;rect.field8=r2.field8>r1.field8?r2.field8:r1.field8;rect.fieldc=r2.fieldc>r1.fieldc?r2.fieldc:r1.fieldc;
  virtual(actor,0x48,rect,0);
 }
 // Sprite_PPom Host RunUpdate 499010: a finished film with the used byte pushes UsedA and,
 // one time in five, the event-1 sound; +3666 is cleared every update.
 function pomUpdate(actor,base){
  kind(actor,'ppom');base(actor);const s=actor.execution,film=s.field3c24,stack=film.field114;
  if((stack.field90|0)<=(stack.field98|0)&&byte(actor,0x3c68)){use('selectNativePomPomGroup',(f,n)=>createNativeFilmstripPlayback(world).selectNamed(f,n),film,'UsedA');if(random()%5===0)virtual(actor,0x2a8,1,-1);byte(actor,0x3c68,0);}
  byte(actor,0x3666,0);return virtual(actor,0x1f8);
 }
 const pomGrabbed=actor=>virtual(actor,0x2a8,0,-1),pomDropped=actor=>virtual(actor,0x2a8,1,-1); //4990a0, 4990b0
 const pomUsed=actor=>{byte(actor,0x3c68,1);}; //SetUsed 4990c0
 // Draw 499cf0: AlpoSprite::Draw 4ac7e0, the wire from the wand point (bounds centre plus
 // +3cb0/+3cb4) to the Pom-Pom, lower point first, then the Pom-Pom's DrawStacked (+70).
 function draw(actor,clip,bounds,port,flags){
  use('drawNativeYellowCatDancerBase',(...a)=>createNativeToyDrawing(world).drawAlpo(...a),actor,clip,bounds,port,flags);
  const s=actor.execution;if(nil(s.field3c68))return;
  const start={field0:(s.field3cb0+half(bounds.field8+bounds.field0))|0,field4:(s.field3cb4+half(bounds.fieldc+bounds.field4))|0},end={field0:ftol(get(actor,0x3c70)),field4:ftol(get(actor,0x3c78))};
  if(start.field4===end.field4)start.field4=(start.field4+1)|0;
  if(start.field4<end.field4)curve(port,end,start,0xf4);else{curve(port,start,end,0xf4);if(start.field4<=end.field4)curve(port,end,start,0xf4);}
  use('drawNativePomPomStacked',(p,d,f)=>createNativeWorldFrameActorDrawing(world).drawChild(p,d,f),s.field3c68,port,0);
 }
 // XDrawPort::XDrawCurveHack 469270: a dotted (every fourth step) 2x2 midpoint quarter ellipse
 // centred at (second.x, first.y) from the second point to the first, into the 24-bit bits.
 // Each dot tests only its first byte against (height-1)*stride-1; bytes past the end of the
 // bits are dropped here (the original writes up to four of them).
 function port(surface,slot,out){
  const heap=nativeRuntimeMemoryFor(surface);if(!heap)fail('shared XDrawPort');const owner=heap.owner(surface),at=heap.bytes(surface).byteOffset-heap.bytes(owner).byteOffset,s=nativePlainHeapRecord(heap,owner,at,0xa0,PTR_SURFACE),table=s.field0;
  if(world.invokeNativeYellowCatDancerPortVirtual===undefined&&table?.address===0x5aa34c){if(slot===4)return s.field94;if(slot===0xc){out.field0=0;out.field4=0;out.field8=s.field14;out.fieldc=s.field18;return out;}if(slot===0x10)return s.field1c;if(slot===8)return;}
  return call('invokeNativeYellowCatDancerPortVirtual',surface,table,slot,out);
 }
 function curve(surface,first,second,color){
  color|=0;const map=world.global663388===undefined?call('getNativeBitmapColorMap'):world.global663388,mapped=bytes(map)[color===255?244:color===0?245:color===8?7:color===9?248:color];
  const pixels=bytes(port(surface,4)),bounds=port(surface,0xc,{}),height=(bounds.fieldc-bounds.field4)|0,stride=port(surface,0x10)|0,limit=(Math.imul((height-1)|0,stride)-1)|0;
  const palette=bytes(world.global662cd8===undefined?call('getNativeBitmapDibPalette'):world.global662cd8),c0=palette[mapped*4],c1=palette[mapped*4+1],c2=palette[mapped*4+2];
  const heap=nativeRuntimeMemoryFor(surface),owner=heap.owner(surface),at=heap.bytes(surface).byteOffset-heap.bytes(owner).byteOffset,s=nativePlainHeapRecord(heap,owner,at,0x20);
  const x2=second.field0,y1=first.field4,left=first.field0<x2,a=left?(x2-first.field0)|0:(first.field0-x2)|0,A2=Math.imul(a,a),b=(y1-second.field4)|0,B2=Math.imul(b,b);
  const put=p=>{if(p<pixels.length){pixels[p]=c0;}if(p+1<pixels.length)pixels[p+1]=c1;if(p+2<pixels.length)pixels[p+2]=c2;};
  const plot=(x,row)=>{const offset=(Math.imul((row-s.field10-y1+height)|0,stride)+Math.imul((s.fieldc+x)|0,3))|0;if(offset<0||offset>=limit)return;for(const p of[offset,offset+3,offset+stride,offset+stride+3])put(p);};
  let yc=b,i=0,k=0;
  if((b-0.5)*A2>B2){
   let d=(((A2+((A2>>31)&3))>>2)-Math.imul(A2,b)+B2)|0,step=Math.imul((2-((b+b)|0))|0,A2),across=B2,dx=Math.imul(B2,3),xl=x2;
   do{
    if(d<0||Number.isNaN(d))d+=dx;else{d+=(step+dx)|0;yc=(yc-1)|0;step=(step+((A2+A2)|0))|0;}
    i=(i+1)|0;across=(across+B2)|0;dx=(dx+((B2+B2)|0))|0;xl=(xl-1)|0;k=(k+1)|0;
    if(k%4===0)plot(left?xl:(x2+k)|0,yc);
   }while(across<(yc-0.5)*A2);
  }
  let d=(B2*(i+0.5))*(i+0.5)+Math.imul(Math.imul((yc-1)|0,(yc-1)|0),A2)-Math.imul(B2,A2);
  if(yc>0){
   let right=(i+x2)|0,xl=(x2-i)|0,dx=Math.imul((i+1)|0,B2)<<1,dy=Math.imul((3-((yc+yc)|0))|0,A2);const twoB2=(B2+B2)|0,twoA2=(A2+A2)|0;
   do{
    if(d<0||Number.isNaN(d)){d+=(dx+dy)|0;dx=(dx+twoB2)|0;xl=(xl-1)|0;right=(right+1)|0;}else d+=dy;
    yc=(yc-1)|0;dy=(dy+twoA2)|0;k=(k+1)|0;
    if(k%4===0)plot(left?xl:right,yc);
   }while(yc>0);
  }
  port(surface,8);
 }
 const bytes=pointer=>{const b=nativeRuntimeMemoryFor(pointer)?.bytes(pointer)??pointer;if(!(b instanceof Uint8Array))fail('byte storage');return b;};
 function invoke(actor,table,slot,...args){
  const k=nativeFamilyRoomToyKind(table);
  if(k==='danc'){if(slot===0x6c)return setDeleted(actor,...args);if(slot===0x198)return grabbed(actor,...args);if(slot===0x19c)return dropped(actor,...args);if(slot===0x1fc)return added(actor,...args);if(slot===0x200)return removed(actor,...args);if(slot===0x2a8)return foley(actor,...args);if(slot===0x2ec)return actor.execution.field3c68;if(slot===0x2f0)return dispense(actor);}
  if(k==='ppom'){if(slot===0x274)return pomUsed(actor,...args);if(slot===0x2a8)return pomFoley(actor,...args);if(slot===0x2ec)return pomGrabbed(actor);if(slot===0x2f0)return pomDropped(actor);}
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{construct,constructPom,properties,pomProperties,pomResources,foley,pomFoley,dispense,hostStuff,setDeleted,grabbed,dropped,added,removed,runUpdate,swing,pomUpdate,pomGrabbed,pomDropped,pomUsed,draw,curve,invoke};
}
