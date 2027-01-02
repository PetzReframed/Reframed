import {createNativeSnowSprite,NATIVE_SNOW_SPRITE_TABLES} from './native-snow-sprite.js';
import {createNativeAreaWorldBoundary} from './native-area-world-boundary.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeDownloadedScripts} from './native-downloaded-scripts.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeSnowSceneAreaTable,nativeSnowSceneTables} from './native-snow-scene-construction.js';
import {createNativeSnowSceneProps} from './native-snow-scene-props.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {isNativeCarrotSeedTable} from './native-carrot-seed.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativeRoomHostList} from './native-room-host-list.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativePetMating} from './native-pet-mating.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';

const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export const NATIVE_SNOW_SCENE_THEMED_TOY='Carrot Seeds'; //InitTemp: InitFillToyz selector 1, +3c68 cleared, "RestingB"
export const NATIVE_SNOW_SCENE_HOST_ARGUMENTS=Object.freeze(['\\Art\\Sprites\\Area\\SnowScene\\',0x3f9,'sd-snowhost.lnz','BEvent_Dog_Sd_snowhost.txt','Snow DogHostInfo Key',0,0x3ef,'rd-snowhost.lnz','BEvent_Cat_Rd_snowhost.txt','Snow CatHostInfo Key',1]);
// Snow Scene.env: RunUpdate2500, InitTemp3700, KillTemp39f0, FillOnce3a50,
// MakeHost3d80, SetHostInfo4020, KillHost40b0 and RealExit24e0.
export function createNativeSnowSceneLifecycle(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Snow Scene lifecycle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Snow Scene lifecycle requires synchronous ${n}.`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const props=createNativeSnowSceneProps(world),links=createNativeReferenceLink(world),rand=()=>call('nextRandom')>>2;
 const rand2=(lo,hi)=>hi<=lo?lo:(lo+rand()%((hi-lo+1)|0))|0;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Snow Scene allocation failed.'),{nativeCode:e.code});}
 function automatic(area,n){const h=nativeRuntimeMemoryFor(area),b=call('getNativeSnowSceneLifecycleStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Snow Scene lifecycle requires exact automatic bytes.');const raw=h.registerStackStorage(b);return{h,raw,v:createNativeHeapRecordViews(h,raw)};}
 function frame(area,n,body){const f=automatic(area,n);try{const r=body(f.h,f.raw,f.v);f.h.releaseStackStorage(f.raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function box(area,point){const shell=call('getShlGlobals'),r=shell.field2ac,left=typeof r==='object'?(r.field0??r.left):r,right=shell.field2b4??r.field8??r.right,top=shell.field2b0??r.field4??r.top,bottom=shell.field2b8??r.fieldc??r.bottom;
  point.field0=Math.trunc(((left+right)|0)/2);point.field4=Math.trunc(((top+bottom)|0)/2);const horizon=invoke(area,area.field0,0xbc,point);return[(left+50)|0,(Math.max((bottom-250)|0,horizon)+50)|0,(right-50)|0,(bottom-50)|0];}
 function placement(point,bounds,random){const x=random(),y=random(),width=(bounds[2]-bounds[0])|0,height=(bounds[3]-bounds[1])|0;if(width===0||height===0)throw Object.assign(Error('Native Snow placement IDIV by zero.'),{nativeCode:0xc0000094});point.field4=((y%height)+bounds[1])|0;point.field0=((x%width)+bounds[0])|0;return point;}
 function fillOnce(area,mode,explicit){return frame(area,0x24,(_h,_raw,v)=>{if(world.restoredRoomSet?.['Snow Scene']&&(Number(explicit)&255))return;if(world.restoredRoomSet?.['Snow Scene']){const point=v.record(12,8);
   for(const [name,x,y] of [["Coal Bag",280,300],["Sled",580,440]]){point.field0=x;point.field4=y;invoke(area,area.field0,0x20,cstring(name),0,point);}return;}const bounds=box(area,v.record(4,8));if(Number(explicit)&255)return;const random=world.nextRandom;if(typeof random!=='function')throw Error('Native Snow Scene requires nextRandom.');const draw=()=>random.call(world)>>2;
  for(const name of['Coal Bag','Sled']){const point=placement(v.record(12,8),bounds,draw);invoke(area,area.field0,0x20,cstring(name),0,point);}});}
 function actorVirtual(actor,table,slot,...args){if(world.invokeNativeSnowSceneTemporaryVirtual!==undefined)return call('invokeNativeSnowSceneTemporaryVirtual',actor,table,slot,...args);
  if(table?.module?.container==='Area/Snow Scene.env')return props.invoke(actor,table,slot,...args);
  if(table===NATIVE_SNOW_SPRITE_TABLES.root)return createNativeSnowSprite(world).invoke(actor,table,slot,...args);
  if(slot===0)return createNativeActorDeletion(world).invoke(actor,table,slot,...args);
  return call('invokeNativeSnowSpriteVirtual',actor,table,slot,...args);
 }
 function initTemp(area){return frame(area,0x28,(h,_raw,v)=>{const module=area.field0.module;
  function make(kind){const p=allocate(kind==='tree'?0x3c6c:0x3c74);try{return kind==='snow'?use('constructNativeSnowSprite',(r,f)=>createNativeSnowSprite(world).construct(r,f),p,1):props.construct(kind,p,module,1);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}}
  area.fieldae4=make('snow');const id=world.mapNativeLoadInfoId;if(typeof id!=='function')throw Error('Native Snow Scene requires mapNativeLoadInfoId.');let captured=area.fieldae4.execution.field0,next=id.call(world,4000);actorVirtual(area.fieldae4,captured,0x2d8,next);
  use('moveNativeSnowSceneTemporaryHere',a=>createNativeSceneMembership(world).addToCurrent(world.global66a810,a,-1),area.fieldae4);
  if(world.restoredRoomSet?.['Snow Scene']){
   area.restoredSnowActors=[];area.restoredGooseTick=null;
   for(const kind of ['tree','tree','tree','tree','geeseNS','geeseEW']){
    const index=area.restoredSnowActors.length,actor=make(kind);area.restoredSnowActors.push(actor);
    actorVirtual(actor,actor.execution.field0,0x2d8,id.call(world,4000),area.fieldaec,index);
   }
  }
  if(rand()%2===0){area.fieldce0=make('smoke');const library=area.fieldaec;captured=area.fieldce0.execution.field0;next=id.call(world,4000);actorVirtual(area.fieldce0,captured,0x2d8,next,library);}
  if(!world.restoredRoomSet?.['Snow Scene']){
   area.fieldce4=make('lights');const library=area.fieldaec;captured=area.fieldce4.execution.field0;next=id.call(world,4000);actorVirtual(area.fieldce4,captured,0x2d8,next,library);
  }
  carrotSeeds(area,v);
 });}
 // The nose is an ordinary room child, including when pinned to the snowman.
 // Saved children and toys carried across a room-set switch are present before InitTemp.
 function roomCarrot(area){
  const heap=nativeRuntimeMemoryFor(area),carrots=[];
  function isCarrot(actor){
   const s=actor?.execution;
   return s&&isNativeCarrotSeedTable(s.field0)&&!s.flag1c8&&!s.flag3c68&&!s.flag3c70;
  }
  for(let i=0;i<area.field114;i++){
   const pointer=heap.readPointer(area.field110,i*4);
   if(!pointer)continue;
   const actor=pointer.execution?pointer:createNativeActorStorage(heap,pointer);
   if(isCarrot(actor))carrots.push(actor);
  }
  const held=world.global66a094===undefined?world.global66a088?.fieldc:world.global66a094;
  const keeper=(isCarrot(held)&&held)||carrots.find(actor=>actor.execution.field3c38)||
   carrots.find(actor=>actor.execution.flag366a&&!actor.execution.flag3669)||carrots[0];
  for(const actor of carrots){
   if(actor===keeper)continue;
   // An old duplicate may itself be a saved decoration. Retire its saved state
   // as well, so closing the game cannot write its decoration record back.
   actor.execution.flag366a=0;
   createNativeActorRemoval(world).removeAlpo(actor,1);
  }
  return keeper;
 }
 function carrotSeeds(area,v){
  const existing=roomCarrot(area);
  if(existing)return existing;
  const bounds=box(area,v.record(8,8)),point=placement(v.record(16,8),bounds,rand),toy=invoke(area,area.field0,0x20,cstring(NATIVE_SNOW_SCENE_THEMED_TOY),1,point);
  const seed=world.castNativeSnowSceneCarrotSeed===undefined?(isNativeCarrotSeedTable(toy?.execution?.field0)?toy:null):call('castNativeSnowSceneCarrotSeed',toy);
  if(!nil(seed))seed.execution.flag3c68=0;
  // Original39c5 guards only the flag store, then39ce dereferences even a failed cast.
  if(nil(seed))throw Object.assign(Error('Native Snow Scene39ce null Sprite_Seed cast dereference.'),{nativeCode:0xc0000005});
  createNativeFilmstripPlayback(world).selectNamed(seed.execution.field3c24,'RestingB');return seed;}
 function makeCarrotSeeds(area){return frame(area,0x28,(h,_raw,v)=>carrotSeeds(area,v));}
 function killTemp(area){if(area.restoredSnowActors){for(const actor of area.restoredSnowActors)actorVirtual(actor,actor.execution.field0,0,1);area.restoredSnowActors=null;area.restoredGooseTick=null;}for(const key of['fieldae4','fieldce0','fieldce4']){const actor=area[key];if(!nil(actor)){actorVirtual(actor,actor.execution.field0,0,1);area[key]=null;}}}
 const empty=()=>world.getEmptySprite!==undefined?call('getEmptySprite'):'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 function event(area,key){const target=empty(),actor=area[key];return use('notifyNativeSnowSceneEvent',(n,a,b,c)=>createNativeAlpoDestruction(world).notify(n,a,b,c),13,actor,target,0);}
 function* runUpdateTask(area,updateScenePhase){const f=automatic(area,0x18),{h,raw,v}=f;try{
  let getShell=world.getShlGlobals;if(typeof getShell!=='function')throw Error('Native Snow Scene requires getShlGlobals.');const sh=getShell.call(world);if(!world.restoredRoomSet?.['Snow Scene'])nativeRuntimeMemoryFor(sh).bytes(sh,1,1)[0]=1;
  if(world.runNativeSnowSceneBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeSnowSceneBaseAreaUpdateTask',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
  if(area.restoredGooseTick!=null&&(sh.field368|0)>=area.restoredGooseTick){props.startFlight(area.restoredSnowActors[rand()%2?4:5]);area.restoredGooseTick=null;}
  const smoke=area.fieldce0;if(!world.restoredRoomSet?.['Snow Scene']&&!nil(smoke))smoke.execution.flag3c60=area.field690.flag14;
  const lights=area.fieldce4,random=world.nextRandom;if(typeof random!=='function')throw Error('Native Snow Scene requires nextRandom.');const draw=()=>random.call(world)>>2;
  if(!nil(lights)){if(area.field690.flag14){if(draw()%100<2){const current=area.fieldce4;current.execution.flag3c60=Number(!current.execution.flag3c60);}}else lights.execution.flag3c60=0;}
  if((getShell.call(world).field368|0)%20===0){const quiet=world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)===true;let range=world.rand2??rand2;const out=v.record(4,20),sound=(table,id,pan,slot=0x130)=>{if(quiet)return out;const res=invoke(area,table,slot,out,id,0,100,pan,0);world.nativeSceneOptions?.noteOutdoorSound?.(area,out);return res;};
   if(area.flagc90){if(draw()%100<30){const value=draw(),table=area.field0,pan=range.call(world,-100,100);sound(table,0xf2+value%6,pan);getShell=world.getShlGlobals;}
    else if(draw()%100<30){const value=draw(),table=area.field0,pan=range.call(world,-100,100);sound(table,0xf8+value%3,pan);range=world.rand2??rand2;getShell=world.getShlGlobals;}area.flagc90=Number(draw()%100<50);
   }else area.flagc90=Number(draw()%100<2);
   if(draw()%100<3)event(area,'fieldcb8');if(draw()%100<1&&draw()%100<20)event(area,'fieldcb4');
   if(createNativeRoomHostList(world).vacancy(area,area.fieldc6c)&&getShell.call(world).field368>50)invoke(area,area.field0,0x138);
   if(area.flagc91){if(area.fieldc94<getShell.call(world).field368){area.fieldc94=(getShell.call(world).field368+160)|0;const keep=draw()%100<10,pan=area.fieldc98,table=area.field0;area.flagc91=Number(keep);sound(table,0xfb,pan);}}
   else area.flagc91=Number(draw()%100<1&&draw()%100<20);
   if(area.flagc9c){if(area.fieldca0<getShell.call(world).field368){area.fieldca0=(getShell.call(world).field368+200)|0;area.flagc9c=Number(draw()%100<10);const value=draw(),pan=area.fieldca4,table=area.field0;sound(table,0x101+value%3,pan);}}
   else area.flagc9c=Number(draw()%100<1&&draw()%100<10);
   if(draw()%100<20){if(draw()%100<6){const table=area.field0,value=draw();sound(table,0xfd+value%4,0);if(draw()%100<20)event(area,'fieldcb4');}
    else if(draw()%100<1&&draw()%100<7){const value=draw(),table=area.field0,pan=range.call(world,-100,100);if(!world.restoredRoomSet?.['Snow Scene'])sound(table,0xf0+value%2,pan);
     else if(area.restoredSnowActors&&!area.restoredSnowActors.slice(4).some(a=>a.execution.flag3c60)&&area.restoredGooseTick==null){sound(table,0xf0+value%2,pan,0x12c);area.restoredGooseTick=(getShell.call(world).field368+40)|0;}}
    else if(draw()%100<1&&draw()%100<7){const table=area.field0,pan=range.call(world,-100,100);sound(table,0xfc,pan);}}
  }h.releaseStackStorage(raw);
 }catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function assign(link,target){if(target===link.fieldc)return;if(link.field4!==link)links.detach(link);link.fieldc=target;if(!nil(target)){const s=target.execution;links.link(link,s['field'+(s.field130.field4+0x130).toString(16)]);}}
 function clear(link){if(nil(link.fieldc))return;if(link.field4!==link)links.detach(link);link.fieldc=null;}
 function makeHost(area){return frame(area,0x148,(h,raw,v)=>{const random=world.nextRandom,draw=()=>random.call(world)>>2;if(area.flagc7c&&draw()%100<80)return;
  assign(area.fieldc6c,invoke(area,area.field0,0x134,...NATIVE_SNOW_SCENE_HOST_ARGUMENTS));const host=area.fieldc78;if(nil(host))return;area.flagc7c=1;if(draw()%100>=40)return;
  const manager=host.execution.field3d50;createNativePetAreaExit(world).invoke(host,manager,manager.field0,0x34,-1,0);
  const notifications=createNativePetGoalNotification(world),token=notifications.projectGoal(v,8),getEmpty=world.getEmptySprite??world.getNativeNullSprite??(()=>world.global66acf8);let argsRaw=null,args=[],active=null;
  try{argsRaw=h.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(h,argsRaw);for(let o=0;o<32;o+=4)av.pointers.add(o);
   const second=constructNativeSpriteReference(av.record(0,16));links.assign(second,getEmpty.call(world));args.push(second);const first=constructNativeSpriteReference(av.record(16,16));links.assign(first,getEmpty.call(world));args.push(first);
   args=[];createNativeGoalTokens(host,world).constructParameterizedGoal(token,42,99,first,second,-1,-1,-1);h.releaseStackStorage(argsRaw);argsRaw=null;active=token;
   use('addNativeSnowSceneHostGoal',(a,g)=>createNativeGoalInsertion(a,world).addGoal(a.execution.field3d50,g),host,token);active=null;notifications.destroyGoal(token);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(active)notifications.destroyGoal(active);for(const ref of args.reverse())links.destroy(ref,0);if(argsRaw)h.releaseStackStorage(argsRaw);}throw e;}
 });}
 function setHostInfo(area,pet){return frame(area,0x204,(h,raw)=>{const dog=Number(createNativePetMating(world).child(pet,pet.execution.field0,0x18))&255,key=h.bytes(raw,dog?4:0x104,256),value=h.bytes(raw,0,4);value.set(h.bytes(pet,0x4b64,4));key.set(cstring(NATIVE_SNOW_SCENE_HOST_ARGUMENTS[dog?4:9]));createNativeOptionWriting(world).write(world.global6658d0,key,value,4,3);});}
 function killHost(area){const host=area.fieldc78;if(nil(host))return;invoke(area,area.field0,0xf8,host);const retiring=area.fieldc78;use('removeNativeSnowSceneHost',a=>createNativeActorRemoval(world).invoke(a,a.execution.field0,0x6c,1),retiring);clear(area.fieldc6c);area.flagc7c=0;
  const get=world.getNativeApplicationGlobals;if(typeof get!=='function')throw Error('Native Snow Scene requires getNativeApplicationGlobals.');if(!nil(get.call(world).field24))call('postMessageA',get.call(world).field24,0x85d,0x84a50000,0);}
 // PatchDownloadedScripts3bb0..3d7e: PetzMatch, last matching index clamped to0..7,
 // four pet gates, unsigned timeGetTime/17 cooldown stored before the real loader.
 function patch(area,pet,script,withFrames){return frame(area,0x1c,(h,raw,v)=>{v.pointers.add(0);for(const o of[12,16,20])v.pointers.add(o);const vector=v.record(0,12),predicate=v.record(12,16),frames=createNativeWorldFrameOutput(world);let vectorLive=false,predicateLive=false;
  const release=()=>{vectorLive=false;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
  try{vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=allocate(0);vectorLive=true;frames.constructPredicate(predicate,0);predicate.field0={address:0x5a76e0};predicateLive=true;
   const scene=world.global66a810.field4.fieldc;use('queryNativeSnowScenePets',(a,o,p)=>createNativeSceneCandidateQuery(world).query(a,o,p,0),scene,vector,predicate);
   predicateLive=false;frames.destroyPredicate(predicate);let index=0;const count=vector.field4,backing=vector.field0;for(let i=0;i<count;i++)if(h.readPointer(backing,i*4)===pet)index=i;if(index<0||index>=(world.restoredRoomSet?.['Snow Scene']?4:8))index=0;
   const state=pet.execution;if(state.field338c>0){release();return 0;}const pending=use('invokeNativeSnowScenePetVirtual',(a,t,slot)=>{if(slot===0x134)return a.execution.flag3389;throw Error('Native Snow pet virtual requires recovered body.');},pet,state.field0,0x134);
   if((Number(pending)&255)||state.flag3e0c||!state.field3d50.flag20){release();return 0;}
   const clock=world.timeGetTime;if(typeof clock!=='function')throw Error('Native Snow Scene requires timeGetTime.');const tick=()=>Math.floor((clock.call(world)>>>0)/17)>>>0,key='field'+(0xcc0+index*4).toString(16);
   const now=tick();if(((area[key]+180)>>>0)>=now){release();return 0;}area[key]=tick()|0;
   const loaded=use('loadNativeDownloadedScripts47d2f0',(a,s,f,l)=>createNativeDownloadedScripts(world).load(a,s,f,l),pet,script,withFrames,area.fieldaec);
   if(!(Number(loaded)&255)){release();return 0;}area.fieldcb0=pet;area.fieldcbc=index;release();return 1;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(predicateLive)frames.destroyPredicate(predicate);if(vectorLive)release();}throw e;}
 });}
 function invoke(area,table,slot,...args){if(world.invokeNativeSnowSceneLifecycleVirtual!==undefined)return call('invokeNativeSnowSceneLifecycleVirtual',area,table,slot,...args);
  if(isNativeSnowSceneAreaTable(table)){
   if(slot===0xf0)return createNativeAreaWorldBoundary(world).invoke(area,table,...args); //2cb0: Area4aeab0, then top -=1000.
   if(slot===0x8c)return initTemp(area);if(slot===0x90)return killTemp(area);if(slot===0x1c)return fillOnce(area,...args);
   if(slot===0x11c)return patch(area,...args);if(slot===0x138)return makeHost(area);if(slot===0x13c)return createNativeRoomHostList(world).killAll(area,area.fieldc6c,()=>killHost(area));if(slot===0xf8)return setHostInfo(area,...args);
   if(slot===0x78)return createNativeFamilyRoomLifecycle(world).enter(area);if(slot===0x7c){invoke(area,area.field0,0x13c);return createNativeFamilyRoomLifecycle(world).exit(area);}
   if(slot===0x70)return invoke(area,area.field0,0x78);if(slot===0x74)return invoke(area,area.field0,0x7c);
   if([0xcc,0xe4,0xe8].includes(slot))return 0;if(slot===0x134)return createNativeHostCharacter(world).create(area,...args);if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x54)return 2;if(slot===0x3c||slot===0x40)return 1;if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);
   if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args);if(slot===0x130||slot===0x12c)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
  }return call('invokeUnknownNativeSnowSceneLifecycleVirtual',area,table,slot,...args);
 }
 return{patch,initTemp,makeCarrotSeeds,killTemp,fillOnce,makeHost,setHostInfo,killHost,invoke,runUpdateTask,runUpdate:(...args)=>runNativeSynchronousTask(runUpdateTask(...args))};
}
