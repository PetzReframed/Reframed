import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeSouthSeasAreaTable,nativeSouthSeasTables} from './native-south-seas-construction.js';
import {createNativeSouthSeasProps} from './native-south-seas-props.js';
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
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {createNativeSpriteHole} from './native-sprite-hole.js';
import {createNativeHostCharacter} from './native-host-character.js';
import {createNativeRoomHostList} from './native-room-host-list.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetMating} from './native-pet-mating.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeBeachProps} from './native-beach-props.js';
import {createWideSouthSeasWaveContact} from './native-wide-south-seas-wave-contact.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
// South Seas.env Area_SouthSeas: RunUpdate +8 100018d0 (with the ambient sounds 10001720),
// RealFillOnce +1c 100021b0 (RET 8), RealInitArea +30 10001a90, RealGoToArea +78 100021a0 (a
// jump to Area::RealGoToArea 4aefd0), RealExitArea +7c 10001ae0, InitTempAlpo +8c 10001b00
// (then MaybeMakeHole 10001d60), KillTempAlpo +90 100020d0, +cc 10001650 (false), +e8 10001660
// (true), GetWorldBoundary +f0 10001a70 (Area 4aeab0, then the top raised by 1000),
// SetAdjRegion +f4 100019c0, SetHostCharacterInfo +f8 100025c0, MakeHostCharacter +138
// 100021c0 and KillHostCharacter +13c 10002650. The table ends at +13c; +e4 is the inherited
// 4b2670 (false) and +134 CreateHostCharacter 4b0e20.
const TOYZ='\\Resource\\Toyz\\';
const TOYS=['Purple Feather','Red Feather','Blue Feather','DoubloonA','DoubloonB','DoubloonC','Coconut','Pirate Flag','Pirate Skull','Parrot Plush',
 'Treasure Chest','Mosquito','Beetle','Blue Butterfly','Red Butterfly','Green Message Bottle','Clear Message Bottle','Brown Message Bottle'].map(n=>TOYZ+n+'.toy'); //10006150
const HOLE_TOYS=['DoubloonA.toy','DoubloonB.toy','DoubloonC.toy','Coconut.toy','Pirate Skull'].map(n=>TOYZ+n); //10006198: the fifth path lacks .toy
const GIFTS=['Ruby','Diamond','Emerald','Sapphire','DoubloonA','DoubloonB','DoubloonC'].map(n=>TOYZ+n+'.toy'); //100061ac
const FOLDER='\\Art\\Sprites\\Area\\SouthSeas\\';
const HOST=[FOLDER,0x3f2,'bd-southhost.lnz','BEvent_Dog_bd_southhost.txt','SouthSeas DogHostInfo Key',0,0x3ee,'ta-southhost.lnz','BEvent_Cat_Ta_southhost.txt','SouthSeas CatHostInfo Key',0];
const cstring=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export const NATIVE_SOUTH_SEAS_THEMED_TOYS=Object.freeze(TOYS);
// Port addition: Scene > Disable Mosquito (world.nativeGameplay.disableMosquito). While it is on the room makes no
// Mosquito: a visit whose draw is the Mosquito has no themed toy, and the room's Mosquito that is out is taken away at
// the room's next update, as it goes on leaving. The entry's draw is made as before.
const MOSQUITO=TOYZ+'Mosquito.toy';
export const NATIVE_SOUTH_SEAS_HOLE_TOYS=Object.freeze(HOLE_TOYS);
export const NATIVE_SOUTH_SEAS_HOST_GIFTS=Object.freeze(GIFTS);
export const NATIVE_SOUTH_SEAS_HOST_ARGUMENTS=Object.freeze(HOST);
// Test hook (documented in petz/testing/rooms-general.md, "Scene module travel"): world.forceNativeSouthSeasThemedToy
// (a toy name) makes InitTempAlpo load that toy; its CRT draw is still made.
export function createNativeSouthSeasLifecycle(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native South Seas lifecycle requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native South Seas lifecycle requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const shell=()=>call('getShlGlobals'),rand=()=>call('nextRandom')>>2,links=createNativeReferenceLink(world),props=createNativeSouthSeasProps(world);
 const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:(lo+rand()%((span+1)|0))|0;}; //rand2 490bc0
 const tick=()=>shell().field368|0;
 function frame(area,n,body){const h=nativeRuntimeMemoryFor(area),b=call('getNativeSouthSeasLifecycleStackBytes',area,n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native South Seas lifecycle requires exact automatic bytes.');const raw=h.registerStackStorage(b);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const ship=(sprite,slot,...a)=>props.invoke(sprite,sprite.execution.field0,slot,...a);
 // The themed toy's and the hole toys' virtuals: InitToy +2d8, SetDrawPoint +38, +18c, delete +6c.
 const toyVirtual=(toy,slot,...a)=>world.invokeNativeSouthSeasToyVirtual!==undefined?call('invokeNativeSouthSeasToyVirtual',toy,toy.execution.field0,slot,...a):createNativeBeachProps(world).toyVirtual(toy,slot,...a);
 // XTSmartPtr<...>::operator= (10001c4f..10001c7d inline): unlink, store, link to the target's head.
 function assign(link,target){if(target===link.fieldc)return;if(link.field4!==link)links.detach(link);link.fieldc=target;if(!nil(target)){const s=target.execution,head=s['field'+((s.field130.field4+0x130)|0).toString(16)];links.link(link,head);}}
 function clear(link){if(nil(link.fieldc))return;if(link.field4!==link)links.detach(link);link.fieldc=null;}
 function loadToy(h,path){const loaded=world.loadNativeSouthSeasToy===undefined?createNativeDownloadLoading(world,h).load(2,cstring(path),0):call('loadNativeSouthSeasToy',2,cstring(path),0);if(nil(loaded))return null;
  const captured=loaded?.execution?.field0??loaded?.field0;if(world.castNativeHostToyDownload===undefined&&(nativeFamilyRoomToyKind(captured)||nativeAdoptionBallKind(captured)||nativeStarterToyKind(captured)))return loaded; //a known toy class casts to itself, as in Host::InitFillToyz 4c0a80
  return call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');} //DLLNew 463600, __RTDynamicCast XDownload -> ToySprite
 // The fill rectangle: the shell rectangle with its top at max(bottom-250, horizon at the
 // centre), deflated by 50 (10002df0).
 function fillBox(area,v){const r=shell().field2ac,left=r.field0??r.left,top=r.field4??r.top,right=r.field8??r.right,bottom=r.fieldc??r.bottom,centre=v.record(0,8);
  centre.field0=Math.trunc((right+left)/2);centre.field4=Math.trunc((top+bottom)/2);const horizon=invoke(area,area.field0,0xbc,centre);
  return[(left+50)|0,(Math.max((bottom-250)|0,horizon)+50)|0,(right-50)|0,(bottom-50)|0];}
 const here=sprite=>createNativeSceneMembership(world).addToCurrent(world.global66a810,sprite,-1); //Oberon::MoveAlpoToHere 4cdec0
 // InitTempAlpo 10001b00: the ship into +c8c (Init with GetNewSessionID(1000) and the Area
 // library), one of the 18 themed toys ((rand>>2)%18 unsigned) into the toy link +c90 with
 // InitToy(1, 0); a toy of adjective 2 == 0x42 is put at (left + r%100, bottom - top - 50) of
 // the fill rectangle (a height, not a coordinate), any other at a random point of it (x drawn
 // first); MoveAlpoToHere; last MaybeMakeHole.
 function initTemp(area){const module=area.field0.module;frame(area,0x20,(h,raw,v)=>{
  area.fieldc8c=null;area.fieldc8c=props.make(module);ship(area.fieldc8c,0x2d8,call('mapNativeLoadInfoId',1000),area.fieldaec); //GetNewSessionID(1000) 4ac930
  const box=fillBox(area,v),restored=world.restoredRoomSet?.['South Seas Island'];
  if(restored)rand(); // The earlier module rolls a 100% chance before selecting a toy.
  const toys=restored?TOYS.filter(path=>!path.endsWith('Pirate Flag.toy')&&!path.endsWith('Parrot Plush.toy')):TOYS,drawn=toys[(rand()>>>0)%toys.length],forced=world.forceNativeSouthSeasThemedToy;
  const path=forced===undefined?drawn:TOYZ+forced+'.toy';
  if(path!==MOSQUITO||world.nativeGameplay?.disableMosquito!==true)themedToy(area,h,v,box,path);});
  maybeMakeHole(area);}
 // InitTempAlpo's themed-toy steps for the drawn path, or for a chosen path of the table when Scene > Room Items
 // (browser-cheat-room-items.js) asks for one now (makeThemedToy). Null when the toy cannot be loaded.
 function themedToy(area,h,v,box,path){assign(area.fieldc90,loadToy(h,path));const toy=area.fieldc90.fieldc;if(nil(toy))return null;
  toyVirtual(toy,0x2d8,1,0);
  if((toyVirtual(toy,0x18c,2)|0)===0x42){const r=rand()%100;toyVirtual(toy,0x38,v.record(8,8),(r+box[0])|0,(box[3]-box[1]-50)|0);}
  else{const height=(box[3]-box[1])|0,x=rand(),width=(box[2]-box[0])|0,y=rand();if(height===0||width===0)throw Error('Native South Seas integer divide by zero.');
   toyVirtual(toy,0x38,v.record(8,8),((x%width)+box[0])|0,((y%height)+box[1])|0);}
  here(toy);return toy;}
 function makeThemedToy(area,path){return frame(area,0x20,(h,raw,v)=>themedToy(area,h,v,fillBox(area,v),path));}
 // MaybeMakeHole 10001d60: an AdjMatch of adjective 2 == 0x10 (the holes) over the sprites the
 // current Area hosts directly (Host::GetHostList 4c0c90, flags 0, through the module's
 // XTSmartPtr list builder 10002f50); then three draws: a 25% chance, x = r%1023 and y =
 // 300 + r%403. With fewer than two holes and the chance, a point inside region 0 (its
 // predicate +4, or the bounds +1c..+28 and one of its rectangles) gets a hole (Area +100
 // MakeHoleHere 4b0740) and one of five toys ((rand>>2)%5 unsigned) buried in it: InitToy(1, 0),
 // the hole's Host +14 MoveAlpoInside(toy, 0), SetDrawPoint(x, y). South Seas never appends
 // region 0, so no hole is ever made (petz/world/bugs/original/south-seas-never-buries-its-treasure.md, "South Seas never buries its treasure").
 function maybeMakeHole(area){return frame(area,0x40,(h,raw,v)=>{
  const predicates=createNativeAdjectivePredicate(world),match=predicates.construct(h.bytes(raw,0,0x34),0);let count;
  try{predicates.append(match,2,0,0x10);v.pointers.add(0x34);const vector=v.record(0x34,12);vector.field0=call('allocateNativePetConstruction',0);vector.field4=0;vector.field8=0;
   const sight=Object.create(world);sight.invokeNativeAdjectivePredicateActorVirtual=(a,t,slot,...x)=>{if(slot===0x18c)return a.execution['field'+(0x3ac4+Math.imul(x[0],4)).toString(16)]|0;if(slot===0x68)return a.execution.flag1c8&255;throw Error(`Native South Seas AdjMatch requires slot 0x${slot.toString(16)}.`);};
   const query=createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return(p,t,slot,...a)=>createNativeAdjectivePredicate(sight).invoke(p,t,slot,...a);const x=o[k];return typeof x==='function'?x.bind(world):x;}}));
   try{query.enumerate(world.global66a820,vector,match,0);count=vector.field4|0;}finally{call('freeNativePetConstruction',vector.field0);vector.field0=null;}}
  finally{predicates.destroy(match);}
  const chance=rand()%100<25,rx=rand(),y=(rand()%403+300)|0,x=rx%1023;
  if(count>=2||!chance)return;
  const region=createNativeAreaPermissions(world).invoke(area,area.field0,0xb0,0),point=v.record(0x8,8);point.field0=x;point.field4=y;
  let inside;
  if(!nil(region.field2c))inside=Number(call('invokeNativeSouthSeasRegionPredicate',region.field2c,4,region.field30,point))&255;
  else{inside=0;if(x>=(region.field1c|0)&&x<(region.field24|0)&&y>=(region.field20|0)&&y<(region.field28|0)){const n=region.field4|0,rects=region.field0;
   for(let i=0;i<n&&!inside;i++){const b=h.bytes(rects,i*16,16),d=new DataView(b.buffer,b.byteOffset,16);inside=Number(x>=d.getInt32(0,true)&&x<d.getInt32(8,true)&&y>=d.getInt32(4,true)&&y<d.getInt32(12,true));}}} //10002850
  if(!inside)return;
  const hole=world.makeNativeSouthSeasHole===undefined?createNativeSpriteHole(world).makeHoleHere(area,point):call('makeNativeSouthSeasHole',area,point);if(nil(hole))return;
  const toy=loadToy(h,HOLE_TOYS[(rand()>>>0)%5]);if(nil(toy))return;
  toyVirtual(toy,0x2d8,1,0);createNativeSceneMembership(world).add(hole.execution.field3430,toy,0); //the hole's Host +14 49bdd0 (centre and clip, then Host::AddChild 4c1c60)
  toyVirtual(toy,0x38,v.record(0x10,8),x,y);});}
 // KillTempAlpo 100020d0: the ship through slot 0; then the toy link's toy, only while the
 // South Seas itself hosts it (its Host casts to this Area and not to an AlpoSprite).
 function killTemp(area){
  createWideSouthSeasWaveContact(world).retire(area);
  if(!nil(area.fieldc8c)){ship(area.fieldc8c,0,1);area.fieldc8c=null;}
  killThemedToy(area);}
 // KillTempAlpo's themed-toy step. Scene > Room Items (browser-cheat-room-items.js) asks for it too,
 // before it makes another themed toy: the earlier one goes as it goes on leaving.
 function killThemedToy(area){
  const link=area.fieldc90,toy=link.fieldc;if(nil(toy))return;const host=toy.execution.field3b64;
  if(nil(host)||castNativeStartupArea(host,world)!==area)return;
  if(!nil(call('castNativeHost',toy,host,'AlpoSprite')))return;
  toyVirtual(toy,0x6c,1);clear(link);}
 const quiet=area=>world.nativeSceneOptions?.outdoorNoisesDisabled?.(area)===true;
 const sound=(area,out,id,pan,{wave=false}={})=>{if(!wave&&quiet(area))return out;const res=createNativeDownloadAreaSound(world).invoke(area,area.field0,0x130,out,id,0,100,pan,0);if(!wave)world.nativeSceneOptions?.noteOutdoorSound?.(area,out);return res;}; //PlaySoundIndexMaybe +130
 // 10001720: on every twentieth tick a 25% chance of one ambient sound: 20% one of 0xf2..0xf9;
 // otherwise rungs of two draws (6% and 10%, 6% and 7%, 6% and 5%) for 0xf0+r%2, then
 // 0xfc+r%2 and 0xfa+r%2, the last two with a rand2(-100,100) pan drawn after the index.
 function ambience(area){if(tick()%20!==0)return;if(rand()%100>=25)return;frame(area,0x14,(h,raw,v)=>{const out=v.record(0,20);
  if(rand()%100<20){sound(area,out,0xf2+rand()%8,0);return;}
  if(rand()%100<6&&rand()%100<10){sound(area,out,0xf0+rand()%2,0);return;}
  if(rand()%100<6&&rand()%100<7){const n=rand()%2;sound(area,out,0xfc+n,rand2(-100,100));return;}
  if(rand()%100<6&&rand()%100<5){const n=rand()%2;sound(area,out,0xfa+n,rand2(-100,100));}});}
 // RunUpdate 100018d0: Shell +1 cleared, Area::RunUpdate; while the countdown +c88 (only ever 0)
 // runs, it counts down; otherwise a 100% draw ((rand>>2)%100 < 100) starts the ship (+2dc,
 // nothing while it is in the scene) and plays 0xf0+r%2, so both happen on every tick. On
 // every twentieth tick past 50 with no host, MakeHostCharacter; last the ambient sounds.
 function* runUpdateTask(area,updateScenePhase){if(!world.restoredRoomSet?.['South Seas Island'])nativeRuntimeMemoryFor(area).bytes(shell(),1,1)[0]=0;
  if(world.runNativeSouthSeasBaseAreaUpdateTask!==undefined)yield*resolveNativeTaskResultTask(call('runNativeSouthSeasBaseAreaUpdateTask',area));else yield*createNativeAreaUpdate(world,updateScenePhase).runUpdateTask(area);
  if(world.updateWideSouthSeasWaveTiming?.(area))frame(area,0x14,(h,raw,v)=>sound(area,v.record(0,20),0xf0+rand()%2,0,{wave:true}));
  createWideSouthSeasWaveContact(world).update(area);
  if(world.nativeGameplay?.disableMosquito===true&&area.fieldc90.fieldc?.execution.field0.module?.container==='Toyz/Mosquito.toy')killThemedToy(area); //port addition: Scene > Disable Mosquito
  if((area.fieldc88|0)!==0)area.fieldc88=Math.max((area.fieldc88-1)|0,0);
  // The restored room reuses the ship without adding the later room's
  // per-tick ocean playback to its existing ambient sound schedule.
  else if(world.restoredRoomSet?.['South Seas Island'])ship(area.fieldc8c,0x2dc);
  else if(rand()%100<100){ship(area.fieldc8c,0x2dc);frame(area,0x14,(h,raw,v)=>sound(area,v.record(0,20),0xf0+rand()%2,0));}
  if(tick()%20===0&&createNativeRoomHostList(world).vacancy(area,area.fieldc6c)&&tick()>50)invoke(area,area.field0,0x138);
  ambience(area);}
 // MakeHostCharacter 100021c0: after a host this visit, 80% nothing; CreateHostCharacter with the
 // Bulldog (0x3f2) and Tabby (0x3ee) arguments (both mix 0) into the host link. With a host,
 // +c84 set and a 50% draw: 10% a gift (one of seven, (rand>>2)%7 unsigned: Ruby, Diamond,
 // Emerald, Sapphire, DoubloonA..C) held by the host; the host's goals cleared
 // (+34(-1, 0)) and goal 0x2a at priority 99 (GoalToken 51a460) with the gift or EmptySprite
 // and the cursor.
 function makeHost(area){if((area.flagc84&255)&&rand()%100<80)return;
  const pet=invoke(area,area.field0,0x134,...HOST);assign(area.fieldc6c,nil(pet)?null:pet);const host=area.fieldc6c.fieldc;if(nil(host))return;area.flagc84=1;
  world.nativeHostGiftCall?.(GIFTS); //Scene > Room Items (browser-cheat-room-items.js): a called host's three gift draws come next
  if(rand()%100>=50)return;let toy=null;
  if(rand()%100<10)toy=giveGift(host,GIFTS[(rand()>>>0)%7]);
  const s=host.execution,manager=s.field3d50;createNativePetAreaExit(world).invoke(host,manager,manager.field0,0x34,-1,0); //GoalManager +34 DeleteAllGoalsBeyondIndex
  const empty='global66acf8' in world?world.global66acf8:call('getNativeNullSprite'),table=nativeSouthSeasTables(area.field0.module).hostLink;
  const temporary=target=>{const ref={field0:table,fieldc:null};ref.field4=ref;ref.field8=ref;if(!nil(target)){const t=target.execution,head=t['field'+((t.field130.field4+0x130)|0).toString(16)];ref.fieldc=target;links.link(ref,head);}return ref;};
  const first=temporary(nil(toy)?empty:toy),second=temporary(world.global66a338),goal={};
  createNativeGoalTokens(host,world).constructParameterizedGoal(goal,0x2a,99,first,second,-1,-1,-1); //GoalToken 51a460
  createNativeGoalInsertion(host,world).addGoal(manager,goal); //GoalManager +10
  // GoalToken51a460 already retires its by-value first/second arguments.
  const plan=goal.field40;for(const ref of[plan.fielde4,plan.fieldd0,plan.fieldc0,plan.field18,plan.field8,goal.field18,goal.field8])if(ref.field4!==ref){ref.field4.field8=ref.field8;ref.field8.field4=ref.field4;}}
 // 100022c5..10002348: DLLNew(2, gift, 0) cast to ToySprite, +2d8(1,0), MoveAlpoToHere, the
 // host holds it (+394: toy, +e8(3) ball, 0, -1, 0, 1, 0) and the gift's SetUsed(host).
 function giveGift(host,path){const toy=loadToy(nativeRuntimeMemoryFor(host),path);if(nil(toy))return null;
  toyVirtual(toy,0x2d8,1,0);here(toy);
  const table=host.execution.field0,ball=createNativeFrameConstraints(world).invoke(host,table,0xe8,3);createNativePetPickupAttachment(world).invoke(host,table,0x394,toy,ball,0,-1,0,1,0);
  createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,0x274,host);return toy;}
 // KillHostCharacter 10002650: DetachSprites(5,0x29a), delete (+6c), clear the link and +c84, post 0x85d.
 function killHost(area){const host=area.fieldc6c.fieldc;if(nil(host))return;createNativeScriptSpriteAttachment(world).invoke(host,host.execution.field0,0x3a0,5,0x29a);
  createNativeActorRemoval(world).invoke(area.fieldc6c.fieldc,area.fieldc6c.fieldc.execution.field0,0x6c,1);clear(area.fieldc6c);area.flagc84=0;
  const app=call('getNativeApplicationGlobals');if(!nil(app.field24))call('postMessageA',call('getNativeApplicationGlobals').field24,0x85d,0x84a50000,0);}
 // SetHostCharacterInfo 100025c0: the pet's +4b64 DWORD under the species' key (sprintf into
 // the dog buffer at +4 or the cat buffer at +104 of its 0x204-byte frame), CDataFile::SetInstData(key, &value, 4, 3).
 function setHostInfo(area,pet){const dog=Number(createNativePetMating(world).child(pet,pet.execution.field0,0x18))&255;return frame(area,0x204,(h,raw)=>{const key=h.bytes(raw,dog?4:0x104,0x100),value=h.bytes(raw,0,4);
  key.set(cstring(dog?HOST[4]:HOST[9]));value.set(h.bytes(pet,0x4b64,4));
  createNativeOptionWriting(world).write(world.global6658d0,key,value,4,3);});} //CDataFile::SetInstData 477ab0
 function fillOnce(area,mode,explicit){
  if(!world.restoredRoomSet?.['South Seas Island']||(Number(explicit)&255))return;
  return frame(area,8,(h,raw,v)=>{const point=v.record(0,8);
   for(const [name,x,y] of [["Coconut",280,300],["Red Butterfly",980,440],["Parrot Plush",700,200],["Pirate Flag",200,500]]){point.field0=x;point.field4=y;invoke(area,area.field0,0x20,cstring(name),0,point);}
  });
 }
 function invoke(area,table,slot,...args){
  if(world.invokeNativeSouthSeasLifecycleVirtual!==undefined)return call('invokeNativeSouthSeasLifecycleVirtual',area,table,slot,...args);
  if(isNativeSouthSeasAreaTable(table)){
   if(slot===0x8c)return initTemp(area);
   if(slot===0x90)return killTemp(area);
   if(slot===0x1c)return fillOnce(area,...args);
   if(slot===0x78)return createNativeFamilyRoomLifecycle(world).enter(area); //100021a0: jmp Area::RealGoToArea 4aefd0
   if(slot===0x7c){createWideSouthSeasWaveContact(world).retire(area);invoke(area,area.field0,0x13c);return createNativeFamilyRoomLifecycle(world).exit(area);} //10001ae0: KillHostCharacter, DownloadArea::RealExitArea 4b0d50
   if(slot===0x70)return invoke(area,area.field0,0x78);
   if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(slot===0xcc)return 0; //10001650
   if(slot===0xe4)return 0; //inherited 4b2670
   if(slot===0xe8)return 1; //10001660
   if(slot===0x134)return createNativeHostCharacter(world).create(area,...args);
   if(slot===0x138)return makeHost(area);
   if(slot===0x13c)return createNativeRoomHostList(world).killAll(area,area.fieldc6c,()=>killHost(area));
   if(slot===0xf8)return setHostInfo(area,...args);
   if(slot===0x84)return createNativeAreaRestoredPets(world).restore(area);
   if(slot===0x54)return 2;
   if(slot===0x3c||slot===0x40)return 1;
   if(slot===0x20)return createNativeHostToyInitialization(world).initialize(area,...args);
   if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args); //DownloadArea::GetHorizonAt 4afd20
   if(slot===0x130)return createNativeDownloadAreaSound(world).invoke(area,table,slot,...args);
  }
  return call('invokeUnknownNativeSouthSeasLifecycleVirtual',area,table,slot,...args);
 }
 return{fillOnce,initTemp,makeThemedToy,killThemedToy,maybeMakeHole,killTemp,makeHost,killHost,setHostInfo,invoke,runUpdateTask,ambience,runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a))};
}
