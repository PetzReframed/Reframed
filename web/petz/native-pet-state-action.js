import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeSpriteDirt} from './native-sprite-dirt.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeGarmentSprite,isNativeGarmentSlot,nativeGarmentKind} from './native-garment-sprite.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeSpriteHole} from './native-sprite-hole.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeUtilitySpriteTable} from './native-utility-sprite-tables.js';
import {createNativeToyUse} from './native-toy-use.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetActionViewport} from './native-pet-action-viewport.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeCasePhases} from './native-case-phases.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativeToySpawn} from './native-toy-spawn.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeAdjectivePredicate,NATIVE_ADJECTIVE_PREDICATE_TABLE} from './native-adjective-predicate.js';
import {translateNativePoint490880} from './native-pet-locomotion-case.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetVocalizationSelection} from './native-pet-vocalization-selection.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
//State1 descriptor5be0f8,504250..504d6a. Recovered entry/exit, ordinary
//playback and common completion; nontrivial event branches remain explicit.
//State12 descriptor5bf120,527cd0..5285a0 is the same body with a smaller frame
//(0x74, +4a0 out at0x10, Case temporary at0), event6 always +274(pet), the
//event18 peer-pet reset, an unconditional event13 and the Hair Ball event3.
//Sprite_Util 5bbe20 and the EXE classes with its +18c/+2ac/+274/+2a8/+220/+280/+288 bodies: CursorSprite 5b64c8,
//the Banner 5b60a0, the adoption Door 5bad18, footprints 5bb078, the Heart 5bb3d8 and the Lair 5b0ac0.
const ALPO_UTIL_BODIES=[0x5bbe20,0x5b64c8,0x5b60a0,0x5bad18,0x5bb078,0x5bb3d8,0x5b0ac0];
export function createNativePetStateAction(world){
 const fail=n=>{throw Error(`Native Pet action state requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const v=world[n](...a);if(v?.then)fail(`synchronous ${n}`);return v;};
 const low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 function* executeTask(actor,enter,exit,state=1){
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor');const twelve=state===12,s=actor.execution,raw=heap.registerStackStorage(new Uint8Array(twelve?0x74:0x1b8)),views=createNativeHeapRecordViews(heap,raw),result=views.record(twelve?0x10:0x5c,4),caseAt=twelve?0:0x10;
  const invoke=(owner,table,slot,...args)=>{if(world.invokeNativePetActionStateVirtual!==undefined)return call('invokeNativePetActionStateVirtual',owner,table,slot,...args);
   if(owner!==actor){
    if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(owner,table,slot,...args);
    if(isNativeGarmentSlot(table,slot))return createNativeGarmentSprite(world).invoke(owner,table,slot,...args); //a held garment's own +2a8 (Sprite_Clot_Flat/More module)
    if(slot===0x274&&nativeGarmentKind(table))return createNativeToyUse(world,(a,t,s,...rest)=>s===0x220?setNativeAlpoHolder(a,world,...rest):call('invokeUnknownNativePetActionStateVirtual',a,t,s,...rest)).use(owner,...args); //every garment's +274 is AlpoSprite::SetUsed 4a88f0 (Petz 4 ordinal 6290 at +278, Petz 3 SetUsed at +270)
    if([0x2a8,0x274].includes(slot)&&(nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)))return createNativeFamilyRoomToyPhases(world).virtual(owner,table,slot,...args);
    if([0x2a8,0x274].includes(slot)&&isNativeCaseTable(table))return createNativeCasePhases(world).root(owner,table,slot,...args);
    if(slot===0x2a8&&(isNativeUtilitySpriteTable(table)||ALPO_UTIL_BODIES.includes(table?.address))){ //Sprite_Util keeps PlayFoleySound 4a8ce0 (with GetAdjValue 4206c0 and 4a9320)
     const util=(a,t,o,...r)=>o===0x18c?a.execution['field'+(0x3ac4+Math.imul(r[0],4)).toString(16)]:o===0x2ac?createNativeAlpoEventSound(world,util).surface(a):call('invokeUnknownNativePetActionStateVirtual',a,t,o,...r);
     return createNativeAlpoEventSound(world,util).handle(owner,...args);}
    if([0x280,0x288,0x274].includes(slot)&&(isNativeUtilitySpriteTable(table)||ALPO_UTIL_BODIES.includes(table?.address))){ //Sprite_Util (the Back Yard's DistantDog) keeps AlpoSprite SetSpeed 420b60, SetAngle 420b80 and SetUsed 4a88f0
     if(slot===0x274)return createNativeToyUse(world,(a,t,s,...rest)=>s===0x220?setNativeAlpoHolder(a,world,...rest):call('invokeUnknownNativePetActionStateVirtual',a,t,s,...rest)).use(owner,...args);
     const b=nativeRuntimeMemoryFor(owner).bytes(owner);new DataView(b.buffer,b.byteOffset,b.byteLength).setFloat64(slot===0x280?0x3bd0:0x3bd8,args[0],true);return args[0];}
    if([0x280,0x288].includes(slot)&&(table===NATIVE_MOUSE_SPRITE_TABLES.root||nativeFamilyRoomToyKind(table)||nativeAdoptionBallKind(table)||['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(table))))return createNativePetPickupAttachment(world).invoke(owner,table,slot,...args); //AlpoSprite::SetSpeed 420b60 / SetAngle 420b80 (MouseSprite 5b7124 keeps both)
    // State 1 event 6 bats a nosed toy away with these two (504549, 5045a3). The Enchanted and Haunted Box roots (65a8, 696c: thunks to
    // exports 6259/6047), the five Sprite_Pict modules, Sprite_Dirt 5aeec0 and Sprite_Clot_More 5adcac (every More garment) keep them too,
    // as does every breed table (all 32 shipped: thunks to 6259/6047; an admitted player file is its shipped breed's), for whatever +4b1c
    // a pet holds when another state has left +4b8a set.
    if([0x280,0x288].includes(slot)&&(isNativeEnchantedBoxTable(table)||isNativePictureFrameTable(table)||isNativeBreedVtable(table)||['dirt','clotmore'].includes(nativeStarterToyKind(table)))){const b=nativeRuntimeMemoryFor(owner).bytes(owner);new DataView(b.buffer,b.byteOffset,b.byteLength).setFloat64(slot===0x280?0x3bd0:0x3bd8,args[0],true);return args[0];} //fst qword [ecx+3bd0] / [ecx+3bd8]
    if([0x2a8,0x274].includes(slot)&&table===NATIVE_MOUSE_SPRITE_TABLES.root)return slot===0x2a8?undefined:createNativeToyUse(world,(a,t,s,...rest)=>s===0x220?setNativeAlpoHolder(a,world,...rest):s===0x2a8&&t===table?undefined:call('invokeUnknownNativePetActionStateVirtual',a,t,s,...rest)).use(owner,...args); //MouseSprite 5b7124: +2a8 is the pets' PlayFoleySound 519180 (RET 8), +274 AlpoSprite::SetUsed 4a88f0 (+220 SetGrabbing 4a86e0)
    if([0x2a8,0x274].includes(slot)&&(nativeAdoptionBallKind(table)||['milk','bone','stick','tug','autoroll','dirt'].includes(nativeStarterToyKind(table))))return createNativeToyUpdateVirtuals(world)(owner,table,slot,...args); //each module's +2a8 (or PlayFoleySound 4a8ce0) and +274 (SetUsed 4a88f0, Sprite_Chew 495aa0 or the Plush body); Sprite_Dirt keeps PlayFoleySound 4a8ce0 and SetUsed 4a88f0
    if([0x2a8,0x274].includes(slot)&&isNativeEnchantedBoxTable(table))return createNativeToyUpdateVirtuals(world)(owner,table,slot,...args); //both boxes import PlayFoleySound 4a8ce0; their own +274 (10002300, 10002860) is RET 4
    if(slot===0x10)return createNativeGoalTargetTypes(world).invoke(owner,table,slot,...args);
    if(slot===0x6c&&nativeStarterToyKind(table)==='dirt')return createNativeActorRemoval(world).invoke(owner,table,slot,...args); //exit 5042df: the dug Sprite_Dirt (+4acc); its table 5aeec0 holds AlpoSprite::SetShouldIBeDeleted 4a85e0
    if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)){
     if(slot===0x84)return world.resetStack===undefined?createNativeStackReset(owner,world).resetStack(...args):call('resetStack',owner,...args);
     if(slot===0xbc)return createNativeStoredActions(owner,world).suppressNextAutoTransition();
     if(slot===0x8b8)return createNativePetActionMapping(world).invoke(owner,table,slot,...args);
     if(slot===0x47c)return createNativePetGoalPause(world).child(owner,table,slot,...args); //GetIsNewborn 4cfdf0
     if(slot===0x2a8)return; //PetSprite::PlayFoleySound 519180 (export 5668) is RET 8
     if(slot===0x274)return createNativeToyUse(world,(a,t,s,...rest)=>s===0x220?setNativeAlpoHolder(a,world,...rest):s===0x2a8&&t===table?undefined:call('invokeUnknownNativePetActionStateVirtual',a,t,s,...rest)).use(owner,...args); //AlpoSprite::SetUsed 4a88f0 (export 6290): +220 SetGrabbing 4a86e0, +2a8 PlayFoleySound 519180
    }
    if(world.invokeUnknownNativePetActionStateVirtual===undefined)fail(`invokeUnknownNativePetActionStateVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)})`);
    return call('invokeUnknownNativePetActionStateVirtual',owner,table,slot,...args);
   }
   if(slot===0x26c)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
   if(slot===0x820)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
   if(slot===0x34)return createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x350)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x374)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0x47c)return createNativePetGoalPause(world).child(actor,table,slot,...args);
   if(slot===0x924)return createNativePetVocalizationSelection(world).child(actor,table,slot,...args); //AmIAChildToYou 57f9f0
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x4e8)return createNativePetActionViewport(world).adjust(actor);
   if(slot===0x414)return createNativeTraitMapping(actor,world).value(args[1],args[0]); //4b8ca0
   if(slot===0x600)return createNativePetAreaExit(world).invoke(actor,actor,table,slot,...args);
   if([0x4a0,0x3b0,0xdc,0x410].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   return call('invokeUnknownNativePetActionStateVirtual',actor,table,slot,...args);
  };
  const v=(owner,slot,...args)=>invoke(owner,owner.execution.field0,slot,...args);
  const rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:(((randomSample(()=>call('nextRandom'))>>2)%((span+1)|0))+lo)|0;}; //490bc0
  //Area +104: base Area/Crib 4a5b50 return null; DownloadArea-derived areas run GetDirtHere4b0810.
  function dirtHere(area,centre){const table=area.field0;if([0x5b590c,0x5b7c54].includes(table?.address)||isNativePlaypenAreaTable(table))return null;
   if(table===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(table)||isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table))||isNativeEditorAreaTable(table))return createNativeSpriteDirt(world).getDirtHere(area,centre); //Editor.env +104: thunk 1001a7d4 to 4b0810
   return call('invokeUnknownNativeActionDirtAreaVirtual',area,table,0x104,centre);}
  //49a0c0 (arc0) / 49a110 (arc1): dirt +98 busy check (arc0 only) or +84(2,5), +38 draw point, +1e0 angle, +ac(arc,-1,0).
  const dirtVirtual=(dirt,slot,...args)=>createNativeSpriteDirt(world).virtual(dirt,slot,...args);
  function dirtThrow(dirt,x,y,angle,arc){if(arc===0){if(dirtVirtual(dirt,0x98)!==0)return;}else dirtVirtual(dirt,0x84,2,5);dirtVirtual(dirt,0x38,{},x,y);createNativeFudgerControls(dirt,world).setFudgerNow(0x1e0,angle);dirtVirtual(dirt,0xac,arc,-1,0);}
  const event=bit=>((s.field3068&(1<<bit))!==0); //47e620: live bit test.
  //5048fe/528186: 41b990 counts area sprites whose adjective7 is 17 (Hair Balls). Below three,
  //\Resource\Toyz\Hair Ball.toy is spawned (State1: Fish Bone when Pet+414(11) is 100 and a
  //captured-rand 50% roll passes, both sampled before the count test), InitToy(1,0), placed at
  //mouth ball 3 and tossed 10 along the heading (490880, +298); only State1 adds it to the
  //current area (4cdec0). The goal's plan target (+48) then follows the toy, or the cursor when
  //none spawned, and +3ed5 = Pet+414(11) > 0 and a live-rand 50% roll.
  function hairBall(captured){
   const area=world.global66a820,stack=heap.registerStackStorage(new Uint8Array(0x40)),local=createNativeHeapRecordViews(heap,stack);local.pointers.add(0);
   const scoped=new Proxy(world,{get(w,key){if(key==='invokeNativeSceneCandidatePredicate')return (p,t,slot,...args)=>t===NATIVE_ADJECTIVE_PREDICATE_TABLE?predicates.invoke(p,t,slot,...args):call(key,p,t,slot,...args);if(key==='invokeNativeAdjectivePredicateActorVirtual'&&w[key]===undefined)return (a,t,slot,...args)=>createNativePetSocialObjects(world).actorVirtual(a,t,slot,...args);return Reflect.get(w,key);}}),predicates=createNativeAdjectivePredicate(scoped);
   const vector=local.record(0,12);vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',0);
   let predicate=null;
   const cleanup=()=>{if(predicate){const p=predicate;predicate=null;predicates.destroy(p);}if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(stack);};
   try{
    predicate=predicates.construct(heap.bytes(stack,12,0x34),0);predicates.append(predicate,7,0,17);
    const count=createNativeSceneCandidateQuery(scoped).query(area,vector,predicate,0);
    const fish=!twelve&&v(actor,0x414,actor,11)===100&&(captured()>>2)%100<50;
    // A draft can enter the Test Pen with this action already in progress.
    // Follow the existing no-toy path so the plan still gets a valid target.
    const canSpawn=count<3&&(fish||!world.nativeAssetTrial);
    const spawner=createNativeToySpawn(world,heap),toy=canSpawn?spawner.spawn(fish?'\\Resource\\Toyz\\Fish Bone.toy':'\\Resource\\Toyz\\Hair Ball.toy'):null;
    if(!nil(toy)){
     const t=(slot,...args)=>world.invokeNativePetActionStateVirtual!==undefined?invoke(toy,toy.execution.field0,slot,...args):spawner.toyVirtual(toy,toy.execution.field0,slot,...args);
     t(0x2d8,1,0);
     if(!twelve)world.addNativeSpawnedToyToCurrent4cdec0===undefined?createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1):call('addNativeSpawnedToyToCurrent4cdec0',world.global66a810,toy,-1);
     const table=s.field0,mouth=invoke(actor,table,0xf8,{},invoke(actor,table,0xe8,3));t(0x38,{},mouth.field0,mouth.field4);
     const toss={field0:0,field4:0};translateNativePoint490880(toss,v(actor,0x374,actor),10,(address,index)=>call('readNativeLocomotionTrigOutsideTable',address,index));t(0x298,{},toss.field0,toss.field4);
    }
    const target=!nil(toy)?toy:('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
    const manager=s.field3d50,goal=manager.field0?.address===0x5bf1ec?manager.field14[0]:call('callNativePetManagerVirtual',manager,0xc);
    createNativeReferenceLink(world).assign(goal.field40.field8,nil(target)?null:target);
    s.flag3ed5=v(actor,0x414,actor,11)>0&&(randomSample(()=>call('nextRandom'))>>2)%100<50?1:0;
   }catch(error){if(Number.isInteger(error?.nativeCode))cleanup();throw error;}
   cleanup();
  }
  //504d40: this pet's goal manager +5c(3).
  function* completeTask(){const manager=s.field3d50;
   if(world.callNativePetManagerVirtual===undefined&&manager.field0?.address===0x5bf1ec){manager.field14[0].field74=3;if(manager.field0?.address===0x5bf1ec)yield* createNativePettingCleanup(actor,world).updateGoalsTask(manager);else yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x14));}
   else yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x5c,3));
  }
  //50445b..504526: GoalToken 51a460(65, 100, Empty, this pet, -1,-1,-1) at frame 0x78 goes to the peer's
  //goal manager +10 (+4b2c reloaded), then the token is destroyed (500900, 51aaf0).
  function* nudgePeerTask(){
   const links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
   const argsRaw=heap.registerStackStorage(new Uint8Array(32)),args=createNativeHeapRecordViews(heap,argsRaw);for(let n=0;n<32;n+=4)args.pointers.add(n);
   const second=constructNativeSpriteReference(args.record(16,16)),first=constructNativeSpriteReference(args.record(0,16));
   let argsLive=true,goal=null;
   try{
    links.assign(second,actor);
    const empty='global66acf8' in world?world.global66acf8:call('getNativeNullSprite'); //Get_EmptySprite 4eace0
    links.assign(first,nil(empty)?null:empty);
    const token=notifications.projectGoal(views,0x78);
    createNativeGoalTokens(actor,world).constructParameterizedGoal(token,65,100,first,second,-1,-1,-1);argsLive=false;goal=token;heap.releaseStackStorage(argsRaw);
    const peer=s.field4b2c,manager=peer.execution.field3d50;
    if(world.invokeNativePetActionStateManagerVirtual===undefined&&manager.field0?.address===0x5bf1ec)yield* createNativeGoalInsertion(peer,world).addGoalTask(manager,token);
    else yield* resolveNativeTaskResultTask(call('invokeNativePetActionStateManagerVirtual',peer,manager,manager.field0,0x10,token));
    notifications.destroyGoal(token);goal=null;
   }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argsLive){links.destroy(first,0);links.destroy(second,0);heap.releaseStackStorage(argsRaw);}}throw error;}
  }
  try{
   if(low(enter)){const action=s.field4b30,flag=s.flag4b88;s.flag4b6c=0;s.flag3ea0=flag;s.flag4b89=0;if(action!==0)v(actor,0x8b8,action);}
   if(low(exit)){
    const target=s.field4acc;if(!nil(target)){v(target,0x6c,1);
     if(!nil(s.field4acc)){createNativeReferenceLink(world).detach(s.field4ac0);s.field4ac0.fieldc=null;}
    }
    v(actor,0x600);createNativeFudgerControls(actor,world).setDriftTarget(0x1e0,0);heap.releaseStackStorage(raw);return;
   }
   v(actor,0x4e8);if(low(v(actor,0x4a0,result))){heap.releaseStackStorage(raw);return;}
   if(event(5)){const target=s.field4b2c;if(target===world.global66a338)v(actor,0x3b0);else v(actor,0xdc,1,target,0,2500,0);}
   if(event(4)&&s.field330c!==s.field4b1c){const target=s.field4b1c;if(target===world.global66a338)v(actor,0x3b0);else v(actor,0xdc,1,target,0,2500,0);}
   if(twelve&&event(6))v(s.field4b1c,0x274,actor);
   //5043e8..5045b4: a pet target (+4b2c +10) takes the peer branch. A newborn peer (+47c GetIsNewborn)
   //is reset (+84(2,5), +bc) and pushes user action 0x20, and the events continue. Otherwise, unless
   //this pet is a child to the peer (+924 AmIAChildToYou), the peer's goal manager gets
   //GoalToken(65 nudged, 100, Empty, this pet, -1,-1,-1) (51a460, frame 0x78; the second target is
   //built first), and either way 504d40 ends the action through this pet's manager +5c(3).
   //Any other target, the object +4b1c is batted away: SetSpeed(rand2(5,20)), then SetAngle(
   //NormalizeAngle(a<0 ? a+128 : 128-a)) with a = the pet's own +374 read twice, then +274(pet).
   //Each step reloads +4b1c and +4b2c.
   if(!twelve&&event(6)&&s.flag4b8a!==0){
    if(low(v(s.field4b2c,0x10))){
     if(low(v(s.field4b2c,0x47c))){v(s.field4b2c,0x84,2,5);v(s.field4b2c,0xbc);v(s.field4b2c,0x8b8,0x20);}
     else{
      if(!low(v(actor,0x924,s.field4b2c)))yield* nudgePeerTask();
      yield* completeTask();heap.releaseStackStorage(raw);return;
     }
    }else{
     v(s.field4b1c,0x280,rand2(5,20));
     const turned=v(actor,0x374,actor)<0?(v(actor,0x374,actor)+0x80)|0:(0x80-v(actor,0x374,actor))|0;
     v(s.field4b1c,0x288,normalizePetzAngle(turned));v(s.field4b1c,0x274,actor);
    }
   }
   if(event(8)){v(s.field4b1c,0x2a8,2,-1);if(v(s.field4b1c,0x18c,7)!==12)v(s.field4b1c,0x274,actor);}
   if(event(9))v(s.field4b1c,0x2a8,8,-1);
   if(twelve&&event(18)&&low(v(s.field4b2c,0x10))){
    //527ec7: a peer pet whose global machine (+3d48, +28 45b580 = current state) is in State1.
    const machine=s.field4b2c.execution.field3d48,current=machine.field0?.address===0x5b87d4?machine.field4:call('invokeUnknownNativePetActionStateVirtual',machine,machine.field0,0x28);
    if(current===1){v(s.field4b2c,0x84,2,5);v(s.field4b2c,0xbc);v(s.field4b2c,0x8b8,0x1fe);}
   }
   // 504629 reads the peer's local state at +3d04. State12 checks its global machine above.
   if(!twelve&&event(18)&&low(v(actor,0x26c,s.field4b2c))&&s.field4b2c.stateMachine.field4===1){
    v(s.field4b2c,0x84,2,5);v(s.field4b2c,0xbc);v(s.field4b2c,0x8b8,0x1fe);
   }
   if((event(10)||event(11))&&v(s.field4b2c,0x18c,2)===16){
    //504698..5048b4: a hole target (adjective2 16) gets a dirt sprite from the area's +104 at
    //the pet's centre, boarded on the Case when the pet is on the shelf; events10/11 dig deeper
    //or fill through the hole's 49c130, then throw dirt from ball 0x14/0x1b (49a0c0/49a110).
    if(nil(s.field4acc)){
     const area=world.global66a820,c=v(actor,0x34),centre={field0:c.x,field4:c.y},dirt=world.invokeNativeActionDirtAreaVirtual!==undefined?call('invokeNativeActionDirtAreaVirtual',area,area.field0,0x104,centre):dirtHere(area,centre);
     createNativeReferenceLink(world).assign(s.field4ac0,nil(dirt)?null:dirt);
     if(!nil(s.field4acc)&&low(v(actor,0x350))){
      for(const n of[0,4,8,12])views.pointers.add(caseAt+n);const temporary=createNativePetStartupWorldReferences(world).caseReference(views.record(caseAt,16)),caseActor=temporary.fieldc,carried=s.field4acc;
      createNativeReferenceLink(world).assign(carried.execution.field3b7c,nil(caseActor)?null:caseActor);carried.execution.field3b8c=nil(caseActor)?-1:0;createNativeReferenceLink(world).detach(temporary);
     }
    }
    const hole=createNativeSpriteHole(world),throwDirt=(ball,spread,arc)=>{const angle=normalizePetzAngle((v(actor,0x374,actor)+rand2(-spread,spread))|0),point=v(actor,0xf8,{},v(actor,0xe8,ball));dirtThrow(s.field4acc,point.field0,point.field4,angle,arc);};
    if(event(10)){hole.dig(s.field4b2c,1);throwDirt(0x14,15,0);}
    if(event(11)){hole.dig(s.field4b2c,0);throwDirt(0x1b,5,1);}
   }
   if(event(13)&&(twelve||!low(v(actor,0x47c))))s.flag4b89=1;
   const action=s.field4b30,rng=world.nextRandom; //5048d6/5048dc: captured before the action411 branch.
   const draw=()=>randomSample(()=>{if(typeof rng!=='function')fail('nextRandom');return rng.call(world);});
   if(action===411&&event(3))hairBall(draw);
   if(s.flag4b89!==0){
    if(event(14)&&(draw()>>2)%100<50){
     const info=s.field4b64,table=s.field0,trait=nativePetzInfoTraits(info.field9b0.field0)[0],traitTable=trait.field0;
     heap.writePointer(raw,0,traitTable); //504cc3: local0 is reloaded after virtual410.
     const amount=invoke(actor,table,0x410,0,1,3);
     createNativePetBiorhythmUpdate(world).traitVirtual(trait,heap.readPointer(raw,0),0x14,amount);
     if((draw()>>2)%100<20)v(actor,0x820,19);
    }
    if(event(15)&&(draw()>>2)%100<10)v(actor,0x820,20);
    if(event(16))v(actor,0x820,8);
   }
   if(result.field0&1)yield* completeTask();
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 const execute12Task=(actor,enter,exit)=>executeTask(actor,enter,exit,12),execute12=(...args)=>runNativeSynchronousTask(execute12Task(...args));
 return{execute,executeTask,execute12,execute12Task};
}
