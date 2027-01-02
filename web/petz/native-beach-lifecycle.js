import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBeachAreaTable} from './native-beach-construction.js';
import {createNativeBeachProps} from './native-beach-props.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAdjectivePredicate} from './native-adjective-predicate.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeAdoptionToyDestruction} from './native-adoption-toy-destruction.js';
// Beach.env Area_Beach: RunUpdate +8 10002810, RealFillOnce +1c 10002d60, RealGoToArea +78
// 10002cd0, InitTempAlpo +8c 10002da0, KillTempAlpo +90 100035c0, +cc 10002780 (false),
// GetWorldBoundary +f0 10002cb0 (Area 4aeab0, then the top raised by 1000) and SetAdjRegion +f4
// 10002ba0. Everything else imports the DownloadArea/Area/Host bodies (+0 Host::RunClicks,
// +30 DownloadArea::RealInitArea 4b0060, +7c DownloadArea::RealExitArea 4b0d50, +e4/+e8
// false); the table ends at +134, so the Beach never makes a host.
const TOYS=['\\Resource\\Toyz\\Beach Ball.toy','\\Resource\\Toyz\\Fish Bone.toy','\\Resource\\Toyz\\Stick.toy']; //10009164
const SHELLS=['Green Shell','Purple Shell','Red Shell','White Shell']; //10009154
const CRAB='\\Resource\\Toyz\\Hermit Crab.toy'; //100098b4
const GULL_WAIT=[180,180,260,180,260,120]; //10002b84: sounds 0xf0..0xf5
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export const NATIVE_BEACH_THEMED_TOYS=Object.freeze(TOYS);
export const NATIVE_BEACH_SHELLS=Object.freeze(SHELLS);
export const NATIVE_BEACH_CRAB=CRAB;
// Test hook (documented in petz/testing/rooms-general.md, "Scene module travel"): world.forceNativeBeachThemedToy (a
// toy name) makes InitTempAlpo's always-made third toy that one; its draw is still made.
// world.acceptNativeBeachCrabDraw (true) accepts the 30% Hermit Crab draw, which is still made.
export function createNativeBeachLifecycle(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Beach lifecycle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Beach lifecycle requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const shell=()=>call('getShlGlobals'),rand=()=>call('nextRandom')>>2,links=createNativeReferenceLink(world),props=createNativeBeachProps(world);
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:(lo+rand()%((span+1)|0))|0;}; //rand2 490bc0
 const tick=()=>shell().field368|0;
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeBeachLifecycleStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Beach lifecycle requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const prop=(sprite,slot,...a)=>props.invoke(sprite,sprite.execution.field0,slot,...a);
 const id=()=>call('mapNativeLoadInfoId',1000); //GetNewSessionID(1000) 4ac930
 // XTSmartPtr<ToySprite>::operator= (100033344..10003381 inline): unlink, store, link to the target's head.
 function assign(link,target){if(target===link.fieldc)return;if(link.field4!==link)links.detach(link);link.fieldc=target;if(!nil(target)){const s=target.execution,head=s['field'+((s.field130.field4+0x130)|0).toString(16)];links.link(link,head);}}
 function clear(link){if(nil(link.fieldc))return;if(link.field4!==link)links.detach(link);link.fieldc=null;}
 function loadToy(h,path){const loaded=world.loadNativeBeachToy===undefined?createNativeDownloadLoading(world,h).load(2,cstring(path),0):call('loadNativeBeachToy',2,cstring(path),0);if(nil(loaded))return null;
  const captured=loaded?.execution?.field0??loaded?.field0;if(world.castNativeHostToyDownload===undefined&&(nativeFamilyRoomToyKind(captured)||nativeAdoptionBallKind(captured)||nativeStarterToyKind(captured)))return loaded; //a known toy class casts to itself, as in Host::InitFillToyz 4c0a80
  return call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');} //DLLNew 463600, __RTDynamicCast XDownload -> ToySprite
 // The fill rectangle: the shell rectangle with its top at max(bottom-250, horizon at the centre), deflated by 50 (10003d20).
 function fillBox(area,v){const r=shell().field2ac,left=r.field0??r.left,top=r.field4??r.top,right=r.field8??r.right,bottom=r.fieldc??r.bottom,centre=v.record(0,8);
  centre.field0=Math.trunc((right+left)/2);centre.field4=Math.trunc((top+bottom)/2);const horizon=invoke(area,area.field0,0xbc,centre);
  return[(left+50)|0,(Math.max((bottom-250)|0,horizon)+50)|0,(right-50)|0,(bottom-50)|0];}
 function place(toy,box,v){const height=(box[3]-box[1])|0,x=rand(),width=(box[2]-box[0])|0,y=rand();if(height===0||width===0)throw Error('Native Beach integer divide by zero.');
  props.toyVirtual(toy,0x38,v.record(8,8),((x%width)+box[0])|0,((y%height)+box[1])|0);createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1);} //SetDrawPoint, Oberon::MoveAlpoToHere
 // InitTempAlpo 10002da0: the two clouds (+c94, +c98), the plane (+c9c) and the Ocean Wave (+ca0,
 // adjective 2 = 0x24, Sprite_Prop::InitProp(id, library, BeachWaves.spr, 1, 0, 0, 0, 0)), each
 // with GetNewSessionID(1000); then 30% the Hermit Crab (+ca4), 30% one of the four shells (kept
 // nowhere), and always one of Beach Ball, Fish Bone and Stick ((rand>>2)%3 unsigned) in the toy
 // link +c6c, each InitToy(1, 0) and placed at a random point of the fill rectangle, x drawn first.
 function initTemp(area){const module=area.field0.module;return frame(area,0x140,(h,raw,v)=>{
  const box=fillBox(area,v);
  for(const o of[0xc94,0xc98]){const key='field'+o.toString(16);area[key]=null;area[key]=props.make(module,'bhcloud');prop(area[key],0x2d8,id(),area.fieldaec);}
  if(world.restoredRoomSet?.Beach){area.restoredThirdCloud=props.make(module,'bhcloud');prop(area.restoredThirdCloud,0x2d8,id(),area.fieldaec);}
  area.fieldc9c=null;area.fieldc9c=props.make(module,'bhplane');prop(area.fieldc9c,0x2d8,id(),area.fieldaec);
  area.fieldca0=props.make(module,'bhwave');const wave=area.fieldca0;nativeRuntimeMemoryFor(wave).bytes(wave,0x3696,11).set(cstring('Ocean Wave'));
  prop(wave,0x190,2,0x24);prop(wave,0x2d8,id(),area.fieldaec,cstring('\\Art\\Sprites\\Area\\Beach\\'+(world.restoredRoomSet?.Beach?'Beach_Waves.spr':'BeachWaves.spr')),1,0,0,0,0);
  if(rand()%100<30||world.acceptNativeBeachCrabDraw===true)crabToy(area,h,v,box);
  if(rand()%100<30)shellToy(h,v,box,SHELLS[rand()%4]);
  if(world.restoredRoomSet?.Beach)return;
  const again=fillBox(area,v),drawn=TOYS[(rand()>>>0)%3],forced=world.forceNativeBeachThemedToy;
  themedToy(area,h,v,again,forced===undefined?drawn:'\\Resource\\Toyz\\'+forced+'.toy');});}
 // InitTempAlpo's three toy branches: for its own draws, or for Scene > Room Items
 // (browser-cheat-room-items.js), which asks for one of them now (makeToy; null when it cannot be loaded).
 function crabToy(area,h,v,box){area.fieldca4=loadToy(h,CRAB);const crab=area.fieldca4;if(!nil(crab)){props.toyVirtual(crab,0x2d8,1,0);place(crab,box,v);}return crab;}
 function shellToy(h,v,box,name){const toy=loadToy(h,'\\Resource\\Toyz\\'+name+'.toy');if(!nil(toy)){props.toyVirtual(toy,0x2d8,1,0);place(toy,box,v);}return toy;}
 function themedToy(area,h,v,box,path){assign(area.fieldc6c,loadToy(h,path));const toy=area.fieldc6c.fieldc;
  if(!nil(toy)){props.toyVirtual(toy,0x2d8,1,0);place(toy,box,v);}return toy;}
 function makeToy(area,path){return frame(area,0x140,(h,raw,v)=>{const box=fillBox(area,v),shellName=SHELLS.find(name=>path.endsWith('\\'+name+'.toy'));
  return path===CRAB?crabToy(area,h,v,box):shellName?shellToy(h,v,box,shellName):TOYS.includes(path)?themedToy(area,h,v,box,path):null;});}
 // KillTempAlpo 100035c0: the clouds, plane, wave and Hermit Crab (even while carried) through slot
 // 0; then every sprite the Area hosts directly (Host::GetHostList, Match(0), flags 0) with
 // adjective 2 == 0x1a (the shells, and a Diamond) gets +6c(1); last the toy link's toy, only
 // while the Beach itself hosts it (its Host casts to this Area and not to an AlpoSprite).
 function killTemp(area){
  if(area.restoredThirdCloud){prop(area.restoredThirdCloud,0,1);area.restoredThirdCloud=null;}
  for(const o of[0xc94,0xc98,0xc9c,0xca0]){const key='field'+o.toString(16),sprite=area[key];if(!nil(sprite)){prop(sprite,0,1);area[key]=null;}}
  if(!nil(area.fieldca4)){createNativeAdoptionToyDestruction(world).deleteActor(area.fieldca4,1);area.fieldca4=null;} //the crab's slot 0, module 10001380
  frame(area,0x30,(h,raw,v)=>{v.pointers.add(0);const vector=v.record(0,12);vector.field0=call('allocateNativePetConstruction',0);vector.field4=0;vector.field8=0;
   const any=Object.freeze({address:0x5a79b8}),base=createNativeSceneCandidateQuery(world),match={field0:any,fieldc:0};
   const query=createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return(f,t,slot,a)=>{if(t!==any)return call('invokeNativeSceneCandidatePredicate',f,t,slot,a);if(slot===0x14)return 1;if(nil(a)||(Number(base.invokeActor(a,0x68))&255))return null;return a;};const x=o[k];return typeof x==='function'?x.bind(world):x;}}));
   try{query.enumerate(area,vector,match,0);const list=[];for(let i=0;i<(vector.field4|0);i++)list.push(h.readPointer(vector.field0,i*4));
    for(const sprite of list)if(props.adjective(sprite,2)===0x1a)props.toyVirtual(sprite,0x6c,1);}
   finally{call('freeNativePetConstruction',vector.field0);}});
  killThemedToy(area);}
 // KillTempAlpo's last step, the themed toy. Scene > Room Items (browser-cheat-room-items.js) asks for
 // it too, before it makes another themed toy: the earlier one goes as it goes on leaving.
 function killThemedToy(area){
  const link=area.fieldc6c,toy=link.fieldc;if(nil(toy))return;const host=toy.execution.field3b64;
  if(nil(host)||castNativeStartupArea(host,world)!==area)return;
  if(!nil(call('castNativeHost',toy,host,'AlpoSprite')))return;
  props.toyVirtual(toy,0x6c,1);clear(link);}
 // RealFillOnce 10002d60(mode, explicit): with mode 1 or 2, the Green Flying Disk at (140, 350)
 // through Host +20 InitFillToyz; explicit is not read.
 function fillOnce(area,mode,explicit){if(world.restoredRoomSet?.Beach&&!(Number(explicit)&255))frame(area,8,(h,raw,v)=>{const point=v.record(0,8);point.field0=580;point.field4=440;return world.initializeNativeHostToy===undefined?createNativeHostToyInitialization(world).initialize(area,cstring('Beach Ball'),0,point):call('initializeNativeHostToy',area,cstring('Beach Ball'),0,point);});if(mode!==1&&mode!==2)return;return frame(area,8,(h,raw,v)=>{const p=v.record(0,8);p.field0=0x8c;p.field4=0x15e;
  return world.initializeNativeHostToy===undefined?createNativeHostToyInitialization(world).initialize(area,cstring('Green Flying Disk'),0,p):call('initializeNativeHostToy',area,cstring('Green Flying Disk'),0,p);});}
 // RealGoToArea 10002cd0: the wave's first start (+c84 = tick + 20*(5 + r%10)), the clouds'
 // direction (+c88, an odd draw), the cloud timer (+c8c = 200 + r%200), the plane timer
 // (+c90 = 600 + r%600); then Area::RealGoToArea 4aefd0.
 function goTo(area){const a=rand();area.fieldc84=(tick()+Math.imul(5+a%10,20))|0;area.flagc88=Number(rand()%2===1);area.fieldc8c=(200+rand()%200)|0;area.fieldc90=(600+rand()%600)|0;
  return createNativeFamilyRoomLifecycle(world).enter(area);}
 const quiet=area=>world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)===true;
 const sound=(area,out,id,pan,{wave=false}={})=>{if(!wave&&quiet(area))return out;const res=createNativeDownloadAreaSound(world).invoke(area,area.field0,0x130,out,id,0,100,pan,0);if(!wave)world.nativeSceneOptions?.noteOutdoorSound?.(area,out);return res;}; //PlaySoundIndexMaybe +130
 // RunUpdate 10002810 after Area::RunUpdate: a cloud starts when +c8c runs out (then 200..399
 // ticks), the plane when +c90 runs out (1980..3959 ticks, and a 25% draw; a slow plane plays
 // 0x105). On every twentieth tick: the wave starts when +c84 has passed (sound 0x106+r%5, next in
 // 20*(10 or 20 + r%20) ticks), a gull or surf sound 0xf0+r%6 when +c80 has passed (its own wait),
 // seagulls 0xf6+r%14 while +c7c (40%, staying on at 90%, coming on at 5%) and a ship's horn
 // 0x104 behind a 10% and a 5% draw. Three of these draw a CRT number they never use.
 function ambience(area){frame(area,0x20,(h,raw,v)=>{const out=v.record(0,20);
  if(area.fieldc8c!==0)area.fieldc8c=Math.max((area.fieldc8c-1)|0,0);
  else{area.fieldc8c=(200+rand()%200)|0;const i=rand()%(world.restoredRoomSet?.Beach?3:2);prop(i===2?area.restoredThirdCloud:area['field'+(0xc94+i*4).toString(16)],0x2dc,area.flagc88&255);}
  if(area.fieldc90!==0)area.fieldc90=Math.max((area.fieldc90-1)|0,0);
  else{area.fieldc90=(1980+rand()%1980)|0;if(rand()%100<25){const fast=Number(rand()%100<50),right=world.restoredRoomSet?.Beach?Number(!(area.flagc88&255)):Number(rand()%100<50);prop(area.fieldc9c,0x2dc,fast,right);if(!fast){rand();sound(area,out,0x105,rand2(-100,100));}}}
  if(tick()%20!==0)return;
  if(tick()>(area.fieldc84|0)){if(!world.nativeSceneOptions?.wavesDisabled?.(area)){prop(area.fieldca0,0x2dc,1);sound(area,out,0x106+rand()%5,0,{wave:true});}const long=rand()%100<25,r=rand();area.fieldc84=(tick()+Math.imul((long?10:20)+r%20,20))|0;}
  if(tick()>(area.fieldc80|0)){const n=rand()%6;sound(area,out,0xf0+n,0);area.fieldc80=(tick()+GULL_WAIT[n])|0;}
  if(area.flagc7c&255){if(rand()%100<40){const n=rand()%14;sound(area,out,0xf6+n,rand2(-100,100));}area.flagc7c=Number(rand()%100<90);}else area.flagc7c=Number(rand()%100<5);
  if(rand()%100<10&&rand()%100<5){rand();sound(area,out,0x104,rand2(-100,100));}});}
 function* runUpdateTask(area,updateScenePhase){if(!world.restoredRoomSet?.Beach)nativeRuntimeMemoryFor(area).bytes(shell(),1,1)[0]=0; //Shell +1 = 0
  if(world.runNativeBeachBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeBeachBaseAreaUpdateTask',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
  ambience(area);}
 function invoke(area,table,slot,...args){
  if(world.invokeNativeBeachLifecycleVirtual!==undefined)return call('invokeNativeBeachLifecycleVirtual',area,table,slot,...args);
  if(isNativeBeachAreaTable(table)){
   if(slot===0x8c)return initTemp(area);
   if(slot===0x90)return killTemp(area);
   if(slot===0x1c)return fillOnce(area,...args);
   if(slot===0x78)return goTo(area);
   if(slot===0x7c)return createNativeFamilyRoomLifecycle(world).exit(area); //DownloadArea::RealExitArea 4b0d50
   if(slot===0x70)return invoke(area,area.field0,0x78);
   if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(slot===0xcc)return 0; //10002780
   if(slot===0xe4||slot===0xe8)return 0; //inherited 4b2670
   if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x54)return 2;
   if(slot===0x3c||slot===0x40)return 1;
   if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);
   if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args); //DownloadArea::GetHorizonAt 4afd20
   if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
  }
  return call('invokeUnknownNativeBeachLifecycleVirtual',area,table,slot,...args);
 }
 return{initTemp,makeToy,killThemedToy,killTemp,fillOnce,goTo,invoke,runUpdateTask,ambience,runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a))};
}
