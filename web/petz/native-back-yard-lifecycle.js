import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBackYardAreaTable} from './native-back-yard-construction.js';
import {createNativeBackYardProps} from './native-back-yard-props.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativeRoomHostList} from './native-room-host-list.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetMating} from './native-pet-mating.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeDownloadedScripts} from './native-downloaded-scripts.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeFamilyRoomToyInitialization} from './native-family-room-toy-initialization.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Back Yard.env Area_BackYard: RunUpdate +8 10001b00..1000270e, RealFillOnce +1c
// 10002f90, RealExitArea +7c 10002710, InitTempAlpo +8c 100030f0, KillTempAlpo
// +90 100034a0, +cc 10001a50 (false), +e8 10001a60 (true), GetWorldBoundary +f0
// 100029c0, SetHostCharacterInfo +f8 10003af0, PatchDownloadedScripts +11c
// 100037a0, MakeHostCharacter +138 10003970 and KillHostCharacter +13c
// 10003a60. Inherited slots keep the DownloadArea/Area bodies the Kitchen also
// inherits (+0 Host::RunClicks, +78 Area::RealGoToArea 4aefd0, +e4 4b2670 false,
// +134 CreateHostCharacter 4b0e20). 10003510 (RunLeaves) is referenced by nothing.
const FOLDER='\\Art\\Sprites\\Area\\BackYard\\';
// MakeHostCharacter passes the Fantasy Castle's pig and bunny with the Back Yard's folder.
const HOST=[FOLDER,0x3fc,'pg-FantCasthost.lnz','BEvent_Dog_pg_fantcasthost.txt','FantasyCastle DogHostInfo Key',0,0x3fd,'bn-FantCasthost.lnz','BEvent_Cat_bn_fantcasthost.txt','FantasyCastle CatHostInfo Key',0];
const LEAVES=['BackYard_Leaf_A.spr','BackYard_Leaf_B.spr','BackYard_Leaf_C.spr'];
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export const NATIVE_BACK_YARD_HOST_ARGUMENTS=Object.freeze(HOST);
export function createNativeBackYardLifecycle(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Back Yard lifecycle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Back Yard lifecycle requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const shell=()=>call('getShlGlobals'),rand=()=>call('nextRandom')>>2,links=createNativeReferenceLink(world),props=createNativeBackYardProps(world);
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:(lo+rand()%((span+1)|0))|0;}; //rand2 490bc0
 const odd=x=>x%2; //the signed "and 0x80000001" remainder; x is never negative here
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){nativeRuntimeMemoryFor(p).bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Back Yard allocation failed.'),{nativeCode:e.code});}
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeBackYardLifecycleStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Back Yard lifecycle requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function construct(n,body){const p=allocate(n);try{return body(p);}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}}
 // InitTempAlpo 100030f0: the blinds (Sprite_Prop) and three leaves (Sprite_BackyardProp).
 function initTemp(area){const module=area.field0.module;
  area.fieldc6c=construct(0x3cb4,p=>props.constructProp(p,module));
  props.invoke(area.fieldc6c,area.fieldc6c.execution.field0,0x2d8,call('mapNativeLoadInfoId',1000),area.fieldaec,cstring(FOLDER+'BackYard_Blinds.spr'),2,1,200,600,0);
  for(let i=0;i<3;i++){const key='field'+(0xc70+i*4).toString(16);if(world.restoredRoomSet?.['Back Yard']){area[key]=construct(0x3cb4,p=>props.constructProp(p,module));props.initProp(area[key],call('mapNativeLoadInfoId',1000),area.fieldaec,cstring(FOLDER+LEAVES[i]),2,0,0,0,0);continue;}area[key]=construct(0x3c6c,p=>props.constructLeaf(p,module));props.initArt(area[key],area.fieldaec,cstring(FOLDER+LEAVES[i]),'PropAd',-50000);}
 }
 // KillTempAlpo 100034a0: the blinds and leaves, each by slot 0.
 function killTemp(area){for(let o=0xc6c;o<=0xc78;o+=4){const key='field'+o.toString(16);if(!nil(area[key])){props.deleteActor(area[key],1);area[key]=null;}}}
 // RealFillOnce 10002f90(mode, explicit): the Watering Can on the first fill, the Stick for dogs.
 function fillOnce(area,mode,explicit){return frame(area,16,(h,raw,v)=>{if(world.restoredRoomSet?.['Back Yard']){
   const point=v.record(8,8),place=(name,x,y)=>{point.field0=x;point.field4=y;return world.initializeNativeHostToy===undefined?createNativeHostToyInitialization(world).initialize(area,cstring(name),0,point):call('initializeNativeHostToy',area,cstring(name),0,point);};
   if(!(Number(explicit)&255))place('Watering Can',90,420);if(mode===1||mode===2)place('Stick',580,330);return;}
  const s=shell();let left=typeof s.field2ac==="object"?s.field2ac.field0??s.field2ac.left:s.field2ac,top=s.field2b0,right=s.field2b4,bottom=s.field2b8;
  const point=v.record(0,8);point.field0=Math.trunc((right+left)/2);point.field4=Math.trunc((top+bottom)/2);
  const horizon=invoke(area,area.field0,0xbc,point);top=Math.max((bottom-250)|0,horizon);left=(left+50)|0;top=(top+50)|0;right=(right-50)|0;bottom=(bottom-50)|0;
  const place=name=>{const height=(bottom-top)|0,x=rand(),width=(right-left)|0,y=rand();if(height===0||width===0)throw Error('Native Back Yard integer divide by zero.');const out=v.record(8,8);out.field4=((y%height)+top)|0;out.field0=((x%width)+left)|0;world.initializeNativeHostToy===undefined?createNativeHostToyInitialization(world).initialize(area,cstring(name),0,out):call('initializeNativeHostToy',area,cstring(name),0,out);};
  if((Number(explicit)&255)===0)place('Watering Can');
  if(mode===1||mode===2)place('Stick');});}
 const quiet=area=>world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)===true;
 const sound=(area,out,id,loop,pan)=>{if(quiet(area))return out;const res=createNativeDownloadAreaSound(world).invoke(area,area.field0,0x130,out,id,loop,100,pan,0);world.nativeSceneOptions?.noteOutdoorSound?.(area,out);return res;};
 // A looping-style group (10001c26..10001e1f): while on, every timer expiry draws 90% to stay on
 // and plays its sound; while off, two 2% draws turn it on.
 function timed(area,out,flag,timer,period,id,pan){if(area[flag]&255){if(area[timer]<shell().field368){area[timer]=(shell().field368+period)|0;const on=rand()%100<90;area[flag]=Number(on);sound(area,out,id,0,area[pan]);}}
  else area[flag]=Number(rand()%100<2&&rand()%100<2);}
 // The every-twentieth-tick block of RunUpdate 10001b4a..100026c2.
 function ambience(area){frame(area,0x60,(h,raw,v)=>{const out=v.record(0,20);
  if(area.flagc7c&255){if(rand()%100<30){const x=rand(),pan=rand2(-100,100);sound(area,out,0xf0+x%13,0,pan);}else if(rand()%100<10){const x=rand(),pan=rand2(-100,100);sound(area,out,0xfd+x%5,0,pan);}area.flagc7c=Number(rand()%100<90);}
  else area.flagc7c=Number(rand()%100<3);
  timed(area,out,'flagc94','fieldc98',0xa0,0x113,'fieldc9c');
  timed(area,out,'flagc88','fieldc8c',0xdc,0x111,'fieldc90');
  timed(area,out,'flagc7d','fieldc80',0xa0,0x10d,'fieldc84');
  if(area.flagca0&255){if(rand()%100<20){area.flagca0=Number(rand()%100<95);const x=rand();sound(area,out,0x10e+x%3,0,-90);}}else area.flagca0=Number(rand()%100<2&&rand()%100<2);
  if(area.flagca1&255){if(rand()%100<20){area.flagca1=Number(rand()%100<95);const x=rand();sound(area,out,0x102+x%6,0,area.fieldca4);
    if(rand()%100<50&&!quiet(area)){const empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');createNativeAlpoDestruction(world).notify(13,area.fieldcb0,empty,0);}}} //PushEventToAllPetz 4cefd0
  else area.flagca1=Number(rand()%100<2&&rand()%100<2);
  if(rand()%100<25){
   if(rand()%100<1){const x=rand();sound(area,out,0x10b+odd(x),0,0);for(const o of[0xc70,0xc74,0xc78])(world.restoredRoomSet?.['Back Yard']?props.start:props.playGroup)(area['field'+o.toString(16)],4+rand()%3);}
   else if(rand()%100<1){const x=rand(),pan=rand2(-100,100);sound(area,out,0x109+odd(x),0,pan);}
   else if(rand()%100<1){const pan=rand2(-100,100);sound(area,out,0x108,0,pan);}
   else if(rand()%100<2&&rand()%100<2){const pan=rand2(-100,100);sound(area,out,0x112,0,pan);}
   if(rand()%100<25)props.invoke(area.fieldc6c,area.fieldc6c.execution.field0,0x2dc,1); //the blinds: Sprite_Prop::Start(1)
   else for(const o of[0xc70,0xc74,0xc78])if(rand()%100<25){(world.restoredRoomSet?.['Back Yard']?props.start:props.playGroup)(area['field'+o.toString(16)],2+rand()%3);break;}
  }
  if(area.fieldca8<shell().field368){area.fieldca8=(shell().field368+Math.imul(rand2(30,200),20))|0;if(rand()%100<5)flowers(area,h,raw);}
 });}
 // 1000248a..100026bc: with fewer than rand2(2,3) toys of adjective 2 == 3 (butterflies) in the
 // scene, a butterfly (Flowers.toy selector 1, Sprite_BFly_X1) arrives just outside one edge of
 // the screen. It is given no flower (+2ec), so it finds its own targets.
 function flowers(area,h,raw){
  const count=butterflies(h,raw);
  if(!(count<rand2(2,3)))return;
  // DLLNew(2, Flowers.toy, 1) (100025c8..100025dd) cast to ToySprite.
  const loaded=world.loadNativeBackYardToy===undefined?createNativeDownloadLoading(world,h).load(2,cstring('\\Resource\\Toyz\\Flowers.toy'),1):call('loadNativeBackYardToy',2,cstring('\\Resource\\Toyz\\Flowers.toy'),1);
  if(nil(loaded))return;
  const captured=loaded?.execution?.field0??loaded?.field0,toy=world.castNativeHostToyDownload===undefined&&nativeFamilyRoomToyKind(captured)?loaded:call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');if(nil(toy))return; //a known toy class (the butterfly) casts to itself
  const s=shell();let x,y;
  if(odd(rand())!==0){x=odd(rand())!==0?(shell().field2b4+10)|0:-10;y=rand()%s.field2b8;}
  else{x=rand()%s.field2b4;y=odd(rand())!==0?(shell().field2b8+10)|0:-10;}
  const toyVirtual=(slot,...a)=>world.invokeNativeBackYardToyVirtual!==undefined?call('invokeNativeBackYardToyVirtual',toy,toy.execution.field0,slot,...a):slot===0x2d8?createNativeFamilyRoomToyInitialization(world).invoke(toy,toy.execution.field0,slot,...a):createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,slot,...a);
  toyVirtual(0x2d8,1,0);toyVirtual(0x38,createNativeHeapRecordViews(h,raw).record(0x54,8),x,y); //InitToy 4eb890, SetDrawPoint
  createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1); //Oberon::MoveAlpoToHere
  return toy;
 }
 // The butterflies in the scene (adjective 2 == 3), counted in the frame of the every-twentieth-tick block.
 // Scene > Room Items (browser-cheat-room-items.js) runs flowers() now (makeButterfly) while fewer than two
 // are here (butterflyCount), so that either limit its draw gives lets one come.
 function butterflies(h,raw){
  const predicates=createNativeAdjectivePredicate(world),predicate=predicates.construct(h.bytes(raw,0x20,0x34),0);let count;
  try{predicates.append(predicate,2,0,3); //AdjMatch::Append 49dea0
   const proxy=Object.create(world);proxy.invokeNativeSceneCandidatePredicate=(p,t,s,...a)=>createNativeAdjectivePredicate(proxy).invoke(p,t,s,...a);proxy.invokeNativeAdjectivePredicateActorVirtual=(a,t,s,...args)=>createNativePetSocialObjects(world).actorVirtual(a,t,s,...args); //AdjMatch asks every scene sprite +68 (XSprite::GetShouldIBeDeleted) and +18c
   count=createNativeSceneCandidateQuery(proxy).count(world.global66a820,predicate,0);} //Host::GetHostSize 4c13d0
  finally{predicates.destroy(predicate);}
  return count;}
 const butterflyCount=area=>frame(area,0x60,(h,raw)=>butterflies(h,raw));
 const makeButterfly=area=>frame(area,0x60,(h,raw)=>flowers(area,h,raw));
 function* runUpdateTask(area,updateScenePhase){if(!world.restoredRoomSet?.['Back Yard'])nativeRuntimeMemoryFor(area).bytes(shell(),1,1)[0]=0; //Shell +1 = 0
  if(world.runNativeBackYardBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeBackYardBaseAreaUpdateTask',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
  if((shell().field368%20)===0)ambience(area);
  if((shell().field368%20)===0&&createNativeRoomHostList(world).vacancy(area,area.fieldcb8)&&shell().field368>50)invoke(area,area.field0,0x138);
 }
 // XTSmartPtr<...>::operator= (inline): unlink, store, link to the target's head.
 function assign(link,target){if(target===link.fieldc)return;if(link.field4!==link)links.detach(link);link.fieldc=target;if(!nil(target)){const s=target.execution,head=s['field'+((s.field130.field4+0x130)|0).toString(16)];links.link(link,head);}}
 // MakeHostCharacter 10003970.
 function makeHost(area){if((area.flagcc8&255)&&rand()%100<80)return;
  const pet=invoke(area,area.field0,0x134,...HOST);assign(area.fieldcb8,nil(pet)?null:pet);const host=area.fieldcb8.fieldc;if(nil(host))return;area.flagcc8=1;
  if(rand()%100<50){const manager=host.execution.field3d50;createNativePetAreaExit(world).invoke(host,manager,manager.field0,0x34,-1,0);}} //GoalManager +34 DeleteAllGoalsBeyondIndex
 // KillHostCharacter 10003a60: DetachSprites(5,0x29a), delete (+6c), clear the link and visit flag, post 0x85d.
 function killHost(area){const host=area.fieldcb8.fieldc;if(nil(host))return;createNativeScriptSpriteAttachment(world).invoke(host,host.execution.field0,0x3a0,5,0x29a);
  createNativeActorRemoval(world).invoke(area.fieldcb8.fieldc,area.fieldcb8.fieldc.execution.field0,0x6c,1);if(!nil(area.fieldcb8.fieldc)){links.detach(area.fieldcb8);area.fieldcb8.fieldc=null;}area.flagcc8=0;
  const app=call('getNativeApplicationGlobals');if(!nil(app.field24))call('postMessageA',call('getNativeApplicationGlobals').field24,0x85d,0x84a50000,0);}
 // SetHostCharacterInfo 10003af0: the pet's +4b64 DWORD under the Fantasy Castle key of its species.
 function setHostInfo(area,pet){const dog=Number(createNativePetMating(world).child(pet,pet.execution.field0,0x18))&255;return frame(area,0x208,(h,raw)=>{const key=h.bytes(raw,dog?8:0x108,0x100),value=h.bytes(raw,4,4);
  key.set(cstring(dog?HOST[4]:HOST[9]));value.set(h.bytes(pet,0x4b64,4));
  createNativeOptionWriting(world).write(world.global6658d0,key,value,4,3);});} //CDataFile::SetInstData 477ab0
 // PatchDownloadedScripts 100037a0(pet, script, withFrames): the pet's last slot among the current
 // Area's pets (slot 0 when absent or past 7), four pet gates, a timeGetTime/17 stamp 180 ticks
 // apart stored before ScriptSprite::LoadDownloadedScripts 47d2f0 runs with the Area's library.
 function patch(area,pet,script,withFrames){
  const list=frame(area,12,(h,raw,v)=>{const vector=v.record(0,12),frames=createNativeWorldFrameOutput(world);vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',0);const predicate=frames.constructPredicate({},0);predicate.field0={address:0x5a76e0};
   try{createNativeSceneCandidateQuery(world).query(world.global66a820,vector,predicate,0);}finally{frames.destroyPredicate(predicate);}
   const out=[];for(let i=0;i<vector.field4;i++)out.push(h.readPointer(vector.field0,i*4));if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);return out;});
  let slot=0;if(list.length>0){for(let i=0;i<list.length;i++)if(list[i]===pet)slot=i;if(slot<0||slot>=(world.restoredRoomSet?.['Back Yard']?4:8))slot=0;}
  const p=pet.execution;
  if(p.field338c>0)return 0;
  if(Number(world.invokeNativeBackYardPetVirtual===undefined?p.flag3389:call('invokeNativeBackYardPetVirtual',pet,p.field0,0x134))&255)return 0; //GetHasRemoveDownloadActionReqest 420d20
  if(Number(p.flag3e0c)&255)return 0;
  if(!(Number(p.field3d50.flag20)&255))return 0;
  const stamp='field'+(0xcd4+slot*4).toString(16),tick=()=>Math.floor((call('timeGetTime')>>>0)/17)>>>0;
  if(((area[stamp]+180)>>>0)>=tick())return 0;
  area[stamp]=tick()|0;
  const loaded=world.loadNativeDownloadedScripts47d2f0===undefined?createNativeDownloadedScripts(world).load(pet,script,withFrames,area.fieldaec):call('loadNativeDownloadedScripts47d2f0',pet,script,withFrames,area.fieldaec);
  if(!(Number(loaded)&255))return 0;
  area.fieldcac=pet;area.fieldcb4=slot;return 1;
 }
 function invoke(area,table,slot,...args){
  if(world.invokeNativeBackYardLifecycleVirtual!==undefined)return call('invokeNativeBackYardLifecycleVirtual',area,table,slot,...args);
  if(isNativeBackYardAreaTable(table)){
   if(slot===0x8c)return initTemp(area);
   if(slot===0x90)return killTemp(area);
   if(slot===0x1c)return fillOnce(area,...args);
   if(slot===0x70)return invoke(area,area.field0,0x78);
   if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(slot===0x78)return createNativeFamilyRoomLifecycle(world).enter(area); //Area::RealGoToArea 4aefd0
   if(slot===0x7c){invoke(area,area.field0,0x13c);return createNativeFamilyRoomLifecycle(world).exit(area);} //10002710: KillHostCharacter, DownloadArea 4b0d50
   if(slot===0xcc)return 0;
   if(slot===0xe4)return 0; //inherited 4b2670
   if(slot===0xe8)return 1;
   if(slot===0x11c)return patch(area,...args);
   if(slot===0x134)return createNativeHostCharacter(world).create(area,...args);
   if(slot===0x138)return makeHost(area);
   if(slot===0x13c)return createNativeRoomHostList(world).killAll(area,area.fieldcb8,()=>killHost(area));
   if(slot===0xf8)return setHostInfo(area,...args);
   if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x54)return 2;
   if(slot===0x3c||slot===0x40)return 1;
   if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);
   if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args); //DownloadArea::GetHorizonAt 4afd20
   if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
  }
  return call('invokeUnknownNativeBackYardLifecycleVirtual',area,table,slot,...args);
 }
 return{initTemp,killTemp,fillOnce,makeHost,killHost,setHostInfo,patch,invoke,runUpdateTask,ambience,butterflyCount,makeButterfly,
  runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a))};
}
