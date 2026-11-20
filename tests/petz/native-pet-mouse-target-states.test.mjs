import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeGoalTargetTypes} from '../../web/petz/native-goal-target-types.js';
import {createNativePetStateAction} from '../../web/petz/native-pet-state-action.js';
import {createNativePetStatePickup} from '../../web/petz/native-pet-state-pickup.js';
import {createNativePetStatePickupSprite} from '../../web/petz/native-pet-state-pickup-sprite.js';
import {createNativePetStateToss} from '../../web/petz/native-pet-state-toss.js';
import {createNativePetState20} from '../../web/petz/native-pet-state20.js';
import {createNativePetStateLeanOnLedge} from '../../web/petz/native-pet-state-lean-on-ledge.js';
import {createNativePetState26} from '../../web/petz/native-pet-state26.js';
import {createNativePetState57} from '../../web/petz/native-pet-state57.js';
import {createNativePetState59} from '../../web/petz/native-pet-state59.js';
import {createNativePetTugEndStates} from '../../web/petz/native-pet-state-tug-ends.js';
import {createNativePlanDefendToy} from '../../web/petz/native-plan-defend-toy.js';
import {createNativeBannerSpriteConstruction} from '../../web/petz/native-banner-sprite-construction.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {normalizePetzAngle} from '../../web/petz/motion.js';

// A pet's states call virtuals on their target (+4b1c) as on any sprite. For a
// MouseSprite (EXE 5b7124) the slots they use hold: +c GetIsChrz 4cfdb0 (true),
// +10 4b2670 (not a pet), +18c GetAdjValue 4206c0, +38 SetDrawPoint 4a80a0,
// +220 SetGrabbing 4a86e0, +274 AlpoSprite::SetUsed 4a88f0, +280 SetSpeed 420b60,
// +288 SetAngle 420b80 and +2a8 519180, the pets' PlayFoleySound (RET 8). A
// constructed Mouse has no filmstrip (+3c24 0), so SetUsed clears its holder with
// the pet pending (+3c4c) and plays +2a8(1,-1) only at speed 30 or more.
function world(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...heap.hostServices};
 const make=()=>createNativeMouseSpriteConstruction(w).construct(w.allocateNativePetConstruction(0x3dd4));
 const pet=createNativeActorStorage(heap,w.allocateNativePetConstruction(0x4be4),'pet'),head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;pet.field130={field4:0};
 w.resolveReferenceLinkHead=(a,o)=>a===pet?head:(a.execution??a)['field'+o.toString(16)];
 w.global66a088=constructNativeSpriteReference({});w.global66a338=make();w.nextRandom=()=>{throw Error('no RNG');};
 const mouse=make();
 return {heap,w,pet,s:pet.execution,mouse,m:mouse.execution};
}
const float=(heap,a,at)=>{const b=heap.bytes(a,at,8);return new DataView(b.buffer,b.byteOffset,8);};

// The action state (State 1, StateMetascript 504250, and State 12, StateSleepWalk
// 527cd0) with the pet's playback isolated, as in native-pet-state-action.test.mjs.
function action(){
 const f=world();f.s.field0={address:0x1234};
 f.w.getShell=()=>({field2ac:{left:0,top:0,right:640,bottom:480}});
 f.w.invokeNativePetActionViewportVirtual=(_a,_t,slot,out)=>{assert.equal(slot,0x328);Object.assign(out,{field0:100,field4:100,field8:150,fieldc:150});};
 f.w.invokeUnknownNativePetStateVirtual=(a,_t,slot,out)=>{assert.equal(a,f.pet);assert.equal(slot,0x4a0);out.field0=0;return 0;};
 return {...f,api:createNativePetStateAction(f.w)};
}
// 5045c7..504616: event 8 is +2a8(2,-1), then +274(pet) unless adjective 7 is 12; event 9 is +2a8(8,-1).
test('State 1 events 8 and 9 on a Mouse: PlayFoleySound 519180 is RET 8, then SetUsed 4a88f0 leaves the pet pending',()=>{
 const f=action();f.s.field4b1c=f.mouse;f.s.field3068=(1<<8)|(1<<9);
 f.api.execute(f.pet,0,0);
 assert.equal(f.m.field3c2c.fieldc,null);assert.equal(f.m.field3c4c.fieldc,f.pet);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('State 1 event 8 on a Mouse whose adjective 7 is 12 skips SetUsed; at speed 30 SetUsed plays the RET 8 +2a8 again',()=>{
 const f=action();f.s.field4b1c=f.mouse;f.s.field3068=1<<8;f.m.field3ae0=12;
 f.api.execute(f.pet,0,0);assert.equal(f.m.field3c4c.fieldc,null);
 f.m.field3ae0=7;float(f.heap,f.mouse,0x3bd0).setFloat64(0,30,true);
 f.api.execute(f.pet,0,0);assert.equal(f.m.field3c4c.fieldc,f.pet);assert.equal(f.heap.stackDiagnostics().frames,0);
});
// 5043fb..5045b4: a target that is not a pet (+4b2c +10 false) is batted: SetSpeed(rand2(5,20)),
// SetAngle of the mirrored heading, then +274(pet).
test('State 1 event 6 bats a Mouse: SetSpeed 420b60 and SetAngle 420b80 store +3bd0/+3bd8, then SetUsed',()=>{
 const f=action();f.s.field4b1c=f.mouse;f.s.field4b2c=f.mouse;f.s.field3068=1<<6;f.s.flag4b8a=1;f.w.nextRandom=()=>4*7;
 f.w.invokeUnknownNativePetLocomotionVirtual=(a,_t,slot,target)=>{assert.equal(a,f.pet);assert.equal(slot,0x374);assert.equal(target,f.pet);return -30;};
 f.api.execute(f.pet,0,0);
 assert.equal(float(f.heap,f.mouse,0x3bd0).getFloat64(0,true),12);assert.equal(float(f.heap,f.mouse,0x3bd8).getFloat64(0,true),normalizePetzAngle(98));
 assert.equal(f.m.field3c4c.fieldc,f.pet);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('State 12 event 6 on a Mouse calls its SetUsed with the pet',()=>{
 const f=action();f.s.field4b1c=f.mouse;f.s.field3068=1<<6;
 f.api.execute12(f.pet,0,0);assert.equal(f.m.field3c4c.fieldc,f.pet);assert.equal(f.heap.stackDiagnostics().frames,0);
});

// The pickup states run with the pet's own slots answered by `answer`; every call
// whose receiver is the Mouse reaches the module's own dispatch, unhooked.
function hooked(f,create,hook,answer){const real=create(f.w),w=Object.create(f.w),calls=[];
 w[hook]=(a,t,slot,...args)=>{if(a===f.mouse){calls.push(['mouse+'+slot.toString(16)]);return real.invoke(a,t,slot,...args);}calls.push([slot,...args]);return answer(slot,...args);};
 w.callNativePetManagerVirtual=(_m,slot,phase)=>{calls.push(['goal',slot,phase]);return {field44:0};};
 w.getNativePickupStateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 Object.assign(f.s,{field0:{address:0x5b88c0},field3d50:{field0:{address:7}},field3068:4,field330c:null,field3ef4:null,field3cb0:3,field3cc0:3,field3cbc:-1,field4b1c:f.mouse,field4b2c:null});
 return {calls,api:create(w)};
}
const status=(slot,out)=>{if(slot===0x4a0){out.field0=1;return 0;}};
// StateBlendDock 4fb880 (State 18) at 4fba0b: a target that is not a pet (+26c) is attached, then used.
test('State 18 takes a Mouse into the mouth and calls its SetUsed 4a88f0',()=>{
 const f=world(),{calls,api}=hooked(f,createNativePetStatePickup,'invokeNativePickupStateVirtual',(slot,...args)=>status(slot,...args)??(slot===0x38c?1:slot===0x26c?createNativeGoalTargetTypes(f.w).invoke(f.pet,f.s.field0,slot,...args):undefined));
 f.s.flag3c74=1;api.execute(f.pet,0,0);
 assert.deepEqual(calls.map(c=>c[0]),[0x4a0,0x38c,0x26c,0x394,'mouse+274','goal']);assert.deepEqual(calls.at(-1),['goal',0x5c,4]);
 assert.equal(f.m.field3c4c.fieldc,f.pet);assert.equal(f.heap.stackDiagnostics().frames,0);
});
// StatePickUpSprite 4fcc20 (State 24): +18c(8) when the pet's +138 is set, +c for the ingest flag, then +274.
test('State 24 asks a Mouse adjective 8 and uses it, or (GetIsChrz true) clears the ingest flag and takes it',()=>{
 for(const dependent of [0,1]){
  const f=world(),{calls,api}=hooked(f,createNativePetStatePickupSprite,'invokeNativePickupSpriteStateVirtual',(slot,...args)=>status(slot,...args)??(slot===0x138?dependent:slot===0x38c?1:slot===0x26c?createNativeGoalTargetTypes(f.w).invoke(f.pet,f.s.field0,slot,...args):undefined));
  f.m.field3ae4=45;f.s.flag4b88=1;api.execute(f.pet,0,0);
  if(dependent)assert.deepEqual(calls.map(c=>c[0]),[0x4a0,0x138,'mouse+18c','mouse+274','goal']);
  else{assert.deepEqual(calls.map(c=>c[0]),[0x4a0,0x138,0x38c,0x26c,'mouse+c',0x394,'mouse+274','goal']);assert.equal(f.s.flag4b88,0);assert.deepEqual(calls.find(c=>c[0]===0x394).slice(1),[f.mouse,3,-1,-1,0,1,0]);}
  assert.equal(f.m.field3c4c.fieldc,f.pet);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
// State 81 (catch, 4fb5d0) takes the tossed sprite on its second update and hands it +274(pet).
test('State 81 catches a tossed Mouse and calls its SetUsed 4a88f0',()=>{
 const f=world(),partner={execution:{field0:{address:0x5b88c0}}},{calls,api}=hooked(f,createNativePetStateToss,'invokeNativeTossStateVirtual',slot=>slot===0xe8?20:slot===0x4a0?0:undefined);
 f.s.field4b68=1;f.s.field4b2c=partner;api.execute(f.pet,0,0,81);
 assert.deepEqual(calls.map(c=>c[0]),[0x3ac,0x3a0,0xe8,0x394,'mouse+274',0x4a0]);
 assert.equal(f.m.field3c4c.fieldc,f.pet);
});
// State 20 (playFetch catch, 4fc7c0) and State 29 (LeanOnLedge, 4fdaa0) hand their caught target +274(pet).
test('States 20 and 29 route a caught Mouse +274 to SetUsed 4a88f0',()=>{
 for(const create of [createNativePetState20,createNativePetStateLeanOnLedge]){
  const f=world();create(f.w).invoke(f.mouse,f.m.field0,0x274,f.pet);
  assert.equal(f.m.field3c2c.fieldc,null);assert.equal(f.m.field3c4c.fieldc,f.pet);
 }
});
// State 26 (playFetch drop, 4fd1d0) tosses what the mouth holds through its +298: AlpoSprite::SetVelocity 4a89e0.
test('State 26 tosses a carried Mouse through SetVelocity 4a89e0',()=>{
 const f=world();createNativePetState26(f.w).invoke(f.mouse,f.m.field0,0x298,{},30,40);
 assert.equal(float(f.heap,f.mouse,0x3bd0).getFloat64(0,true),50);assert.equal(float(f.heap,f.mouse,0x3bd8).getFloat64(0,true),Math.atan2(Math.fround(40),30));
});

// The tug path. GoalStealToy::Filter 54dcb0 lets a dog take what another pet holds (+340) while that pet
// chews (goal 15) or tugs (goal 103); State 57 (57c6f0) attaches it, calls its +274(thief) and posts event
// 42 to the victim. GoalDefendToy::Filter 53b870 answers event 42 for a dog; Plan 20 (557e20) reads the
// stolen sprite's +18c(5) in TugOfWarWithSprite1 4f57b0 and enters State 59. A dog holding a sprite on
// its mouth ball also enters State 59 when the player presses on it (51e910), with the cursor as +4b1c.
// None of these tests the sprite's class; only adjective 0 (4 or 5) is refused, and a Mouse's is 0.
const pet=f=>{const a=createNativeActorStorage(f.heap,f.w.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};return a;};
const newState=(f,record)=>{Object.assign(f.pet,{kind:'pet',id:1,guidHex:'0'.repeat(32)});f.w.petStateMachineNewState=(_a,id)=>record(id);};
test('State 57 steals a Mouse another pet holds: SetUsed 4a88f0 with the thief, event 42, State 58',()=>{
 const f=world(),victim=pet(f),{calls,api}=hooked(f,createNativePetState57,'invokeNativeState57Virtual',(slot,...args)=>status(slot,...args)??(slot===0x390?1:slot===0xe8?3:undefined));
 victim.execution.field330c=f.mouse;f.s.field4b1c=victim;constructNativeSpriteReference(f.s.field4ab0);createNativeReferenceLink(f.w).assign(f.s.field4ab0,f.mouse);
 newState(f,id=>calls.push(['state',id]));
 api.execute(f.pet,0,0);
 assert.deepEqual(calls.map(c=>c[0]),[0x4a0,0xe8,0x390,0x3a0,0xe8,0x394,'mouse+274',0x790,'state']);assert.deepEqual(calls.find(c=>c[0]===0x790).slice(1),[0x2a,f.mouse,f.pet]);assert.deepEqual(calls.at(-1),['state',58]);
 assert.equal(f.m.field3c4c.fieldc,f.pet);
});
test('Plan 20 reads a stolen Mouse adjective 5 (GetAdjValue 4206c0) before the victim enters State 59',()=>{
 const f=world(),thief=pet(f);thief.execution.field330c=f.mouse;f.s.field0={address:0x5b88c0};f.s.field4b1c=thief;const states=[];
 newState(f,id=>states.push(id));f.w.resetStack=()=>{};
 createNativePlanDefendToy(f.w).ownerVirtual(f.pet,f.s.field0,0x718,thief);
 assert.deepEqual(states,[59]);assert.equal(f.s.field4b10.fieldc,thief);
});
test('State 59: the player presses on a Mouse a dog holds; AttachedToGrabbing 4a88b0 hands it to the cursor and its adjective 5 is read',()=>{
 const f=world(),{calls,api}=hooked(f,createNativePetState59,'invokeNativeState59Virtual',(slot,...args)=>slot===0x4a0?(args[0].field0=0,0):slot===0x318?{field0:100,field4:100}:slot===0x37c?0:slot===0x39c||slot===0x410?1:undefined);
 const cursor=f.w.global66a338,links=createNativeReferenceLink(f.w);for(const r of [f.s.field4aa0,f.s.field4b10])constructNativeSpriteReference(r);links.assign(f.s.field4b10,cursor);links.assign(f.s.field4aa0,f.mouse);Object.assign(f.s,{field4978:0,field497c:0,field4980:0});
 f.w.getShlGlobals=()=>({flag2da:1,flag2db:1,field2f8:200,field2fc:300});f.w.nextRandom=()=>400;newState(f,id=>calls.push(['state',id]));
 api.execute(f.pet,0,0);
 assert.deepEqual(calls.map(c=>c[0]),[0x820,0x4a0,0x318,0x37c,0x3a0,'mouse+224',0x39c,0x410,'mouse+18c','state']);assert.deepEqual(calls.at(-1),['state',0x38]);
 assert.equal(f.m.field3c38,cursor,'the cursor holds the Mouse');
});
test('State 59 and the tug-end states route a Mouse +18c and +38 SetDrawPoint 4a80a0',()=>{
 const f=world();f.m.field3ad8=7;
 assert.equal(createNativePetTugEndStates(f.w).invoke(f.mouse,f.m.field0,0x18c,5),7);
 createNativePetState59(f.w).invoke(f.mouse,f.m.field0,0x38,{},200,300);assert.deepEqual([f.m.field140,f.m.field144],[200,300]);
});
// CursorSprite, the Banner, the adoption Door, footprints, the Heart and the Lair keep Sprite_Util's +2a8
// PlayFoleySound 4a8ce0, +274 SetUsed 4a88f0, +280/+288 and the +18c/+2ac those call.
test('State 1 events 8 and 9 on the Banner reach PlayFoleySound 4a8ce0 and SetUsed 4a88f0',()=>{
 const f=action(),w=f.w,sounds=[];w.nextRandom=()=>0;
 Object.assign(w,{getShlGlobals:()=>({flag2d:1}),global647d28:new Uint8Array(576),global66a094:null,global66a810:{field4c:null,field50:0},global66a820:{field0:{address:0x7100}},registerNativeExitHandler:()=>0,invokeNativeAlpoEventSoundAreaVirtual:()=>0,playNativeAlpoGlobalSound:(_a,_r,id)=>sounds.push(id),getNativeAlpoEventSoundStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)});
 createNativeAlpoEventSound(w).initialize(w.allocateNativePetConstruction(0x194));w.global66a0c0=1;
 const banner=createNativeBannerSpriteConstruction(w).construct(w.allocateNativePetConstruction(0x3ec4),1);
 f.s.field4b1c=banner;f.s.field3068=(1<<8)|(1<<9);f.api.execute(f.pet,0,0);
 assert.equal(banner.execution.field3c4c.fieldc,f.pet);assert.equal(f.heap.stackDiagnostics().frames,0);
});
