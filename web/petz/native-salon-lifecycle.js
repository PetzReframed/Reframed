import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeSalonAreaTable} from './native-salon-construction.js';
import {createNativeSalonProps} from './native-salon-props.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeArabiaLifecycle} from './native-arabia-lifecycle.js';
import {createNativeAreaUpdate} from './native-area-update.js';
import {createNativeAreaRestoredPets} from './native-area-restored-pets.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeDownloadAreaSound} from './native-download-area-sound.js';
import {createNativeHostToyInitialization} from './native-host-toy-initialization.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// Salon.env Area_Salon: RunUpdate +8 10004e30, RealFillOnce +1c 10004d40, RealGoToArea +78
// 10004ca0 (Sprite_Shower into +c90), RealExitArea +7c 100050e0, InitTempAlpo +8c 10004740 (the
// two windows, Snow and Rain, the Sponge and Towel, the cloud), KillTempAlpo +90 10004b70,
// GetIsIndoor +cc 100043e0 (true). +0 stays Host::RunClicks 4c0b50, +f0 Area::GetWorldBoundary
// 4aeab0 (the module's GetWorldBoundry 10004c80 is referenced by nothing) and +f8 4ad580. The
// root table ends at +134: no host, no mini-game.
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
const TEMP=[0xc74,0xc78,0xc7c,0xc80,0xc84,0xc88,0xc6c,0xc70,0xc8c]; //KillTempAlpo deletion order
export function createNativeSalonLifecycle(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Salon lifecycle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Salon lifecycle requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const shell=()=>call('getShlGlobals'),rand=()=>call('nextRandom')>>2,props=createNativeSalonProps(world),playback=createNativeFilmstripPlayback(world);
 const key=o=>'field'+o.toString(16),byte=(p,o)=>nativeRuntimeMemoryFor(p).bytes(p,o,1)[0];
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeSalonLifecycleStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native Salon lifecycle requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const id=n=>call('mapNativeLoadInfoId',n); //GetNewSessionID 4ac930
 // The fill rectangle of InitTempAlpo and RealFillOnce: Shell +2ac, its top raised to
 // max(bottom-250, horizon at the centre), deflated by 50 (100053d0).
 function fillRect(area,v){const r=shell(),left=typeof r.field2ac==='object'?r.field2ac.field0??r.field2ac.left:r.field2ac,top=r.field2b0,right=r.field2b4,bottom=r.field2b8,centre=v.record(0,8);
  centre.field4=Math.trunc((bottom+top)/2);centre.field0=Math.trunc((right+left)/2);const horizon=invoke(area,area.field0,0xbc,centre);
  return [(left+50)|0,(Math.max((bottom-250)|0,horizon)+50)|0,(right-50)|0,(bottom-50)|0];}
 const point=(box,v)=>{const x=rand(),y=rand(),w=(box[2]-box[0])|0,h=(box[3]-box[1])|0;if(w===0||h===0)throw Error('Native Salon integer divide by zero.');const p=v.record(8,8);p.field0=((x%w)+box[0])|0;p.field4=((y%h)+box[1])|0;return p;};
 const day=area=>Number(byte(area.field690,0x14)===0);
 // InitTempAlpo 10004740.
 function initTemp(area){const module=area.field0.module;return frame(area,0x20,(h,raw,v)=>{const box=fillRect(area,v);
  for(const [offset,path] of [[0xc7c,'Salon\\SalonLeftWindow.spr'],[0xc80,'Salon\\SalonRightWindow.spr']]){const win=props.construct(props.allocate(0x3c74),module,'salondoor');area[key(offset)]=win;
   props.invoke(win,win.execution.field0,0x2d8,id(1000),area.fieldaec,cstring(path));createNativeSceneMembership(world).addToCurrent(world.global66a810,win,-1);}
  for(const [offset,name] of [[0xc84,'Snow'],[0xc88,'Rain']]){const w=props.construct(props.allocate(0x3c94),module,'salonweather');area[key(offset)]=w;props.invoke(w,w.execution.field0,0x2d8,id(4000),cstring(name),day(area),area.fieldaec);}
  for(const [offset,name] of [[0xc6c,'Sponge'],[0xc70,'Towel']])area[key(offset)]=invoke(area,area.field0,0x20,cstring(name),0,point(box,v)); //Host +20 InitFillToyz 4c0a80
  const cloud=props.construct(props.allocate(0x3c6c),module,'saloncloudy');area.fieldc8c=cloud;props.invoke(cloud,cloud.execution.field0,0x2d8,id(4000),area.fieldaec);});}
 // KillTempAlpo 10004b70: each slot deleted through slot 0 wherever it is (a carried Sponge too).
 function killTemp(area){for(const o of TEMP){const target=area[key(o)];if(nil(target))continue;createNativeActorDeletion(world).invoke(target,(target.execution??target).field0,0,1);area[key(o)]=null;}}
 // RealGoToArea 10004ca0: Area 4aefd0, then the Sprite_Shower with its five parts; the session
 // IDs are drawn in push order (tub 1000, handle 4000, bubbles 1000, suds 4000, head 1000).
 function goTo(area){const result=createNativeFamilyRoomLifecycle(world).enter(area),shower=props.makeShower(area.field0.module);area.fieldc90=shower;
  const tub=id(1000),handle=id(4000),bubbles=id(1000),suds=id(4000),head=id(1000);props.initShower(shower,area.field0.module,[head,suds,bubbles,handle,tub],area.fieldaec);return result;}
 // RealExitArea 100050e0: the shower's parts and the shower, then DownloadArea 4b0d50.
 function exit(area){const shower=area.fieldc90;if(!nil(shower)){props.destroyShower(shower);call('freeNativePetConstruction',nativeRuntimeMemoryFor(shower).owner(shower));area.fieldc90=null;}return createNativeFamilyRoomLifecycle(world).exit(area);}
 // RealFillOnce 10004d40(mode, explicit): with mode 0 or 2 the Wood Cat Brush at a random point;
 // the second argument is not read.
 function fillOnce(area,mode){return frame(area,0x20,(h,raw,v)=>{const box=fillRect(area,v);if(mode!==0&&mode!==2)return;invoke(area,area.field0,0x20,cstring('Wood Cat Brush'),0,point(box,v));});}
 // The dead pet scan after the shower update: a PetzMatch over the current Area into a vector
 // nothing reads (10004f7f..10005090, 100054c0 -> Host::GetHostList 4c0c90).
 function deadScan(area){frame(area,0x1c,(h,raw,v)=>{for(const o of[0,0xc,0x10,0x14])v.pointers.add(o);const vector=v.record(0,12),p=v.record(0xc,16),links=createNativeReferenceLink(world);
  vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',1);nativeRuntimeMemoryFor(vector.field0).bytes(vector.field0).fill(0);
  p.field0=NATIVE_PET_SCENE_PREDICATE;p.field4=p;p.field8=p;p.fieldc=0;
  try{createNativeSceneCandidateQuery(world).query(world.global66a820,vector,p,0);}finally{p.field0={address:0x5a76d0};while(p.field4!==p)links.unlink(p.field4);p.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(p);call('freeNativePetConstruction',vector.field0);}});}
 // RunUpdate 10004e30: Shell +1 = 1 (every other scene clears it), Area::RunUpdate, the weather
 // sprites follow day and night and the cloud transition +9c0 (the Family Room's logic with the
 // Salon's sprites), then the shower update and the dead scan.
 function* runUpdateTask(area,updateScenePhase){nativeRuntimeMemoryFor(area).bytes(shell(),1,1)[0]=1;
  if(world.runNativeSalonBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeSalonBaseAreaUpdateTask',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
  const reset=film=>playback.reset(film,0),state=a=>a.execution;
  for(const o of[0xc88,0xc84]){const w=area[key(o)],s=state(w);if(day(area)!==(s.flag3c81&255)){s.flag3c81=day(area);reset(s.field3c24);}}
  const mode=area.field9c0>>>0,cloud=state(area.fieldc8c).field3c24;
  if(mode===1){playback.selectNamed(cloud,'DayToCloudyanim');area.field9c0=3;}
  else if(mode===2){playback.selectReverse(cloud,'DayToCloudyanim');area.field9c0=3;for(const o of[0xc88,0xc84]){const s=state(area[key(o)]);if(s.flag3c60&255){s.flag3c60=0;reset(s.field3c24);}}}
  else if(mode===3){const stack=cloud.field114;if((stack.field90|0)<=(stack.field98|0))area.field9c0=4;}
  else if(mode===0||mode===4){for(const [o,flag] of[[0xc88,0xc],[0xc84,0xd]]){const s=state(area[key(o)]),on=Number(byte(area.field9b8,flag)!==0);if((s.flag3c60&255)!==on){s.flag3c60=on;reset(s.field3c24);}}}
  if(!nil(area.fieldc90)){props.updateShower(area.fieldc90);deadScan(area);}}
 function invoke(area,table,slot,...args){
  if(world.invokeNativeSalonLifecycleVirtual!==undefined)return call('invokeNativeSalonLifecycleVirtual',area,table,slot,...args);
  if(isNativeSalonAreaTable(table)){
   if(slot===0x8c)return initTemp(area);
   if(slot===0x90)return killTemp(area);
   if(slot===0x1c)return fillOnce(area,...args);
   if(slot===0x78)return goTo(area);
   if(slot===0x7c)return exit(area);
   if(slot===0x70)return invoke(area,area.field0,0x78);
   if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(slot===0xcc)return 1;
   if(slot===0xe4||slot===0xe8)return 0; //4b2670
   if(slot===0xf8)return; //SetHostCharacterInfo 4ad580: ret 4
   if(slot===0x120)return createNativeArabiaLifecycle(world).checkMiniGame(area,...args); //Area::CheckForMiniGameStart 4adb70
   if(slot===0x134)return createNativeHostCharacter(world).create(area,...args);
   if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x54)return 2;
   if(slot===0x3c||slot===0x40)return 1;
   if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);
   if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args); //DownloadArea::GetHorizonAt 4afd20
   if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
  }
  return call('invokeUnknownNativeSalonLifecycleVirtual',area,table,slot,...args);
 }
 return{initTemp,killTemp,goTo,exit,fillOnce,invoke,runUpdateTask,runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a))};
}
