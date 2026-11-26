import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanSharpenClaws} from '../../web/petz/native-plan-sharpen-claws.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativePetStateAction} from '../../web/petz/native-pet-state-action.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativePetEventInsertion,nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativePetUtilitySprites} from '../../web/petz/native-pet-utility-sprites.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;actor.field130={field4:0};s.field0={address:0x5b88c0};s.field3e04=20;constructNativeSpriteReference(s.field3dd8);constructNativeSpriteReference(s.field3b7c);s.field4aec=actor;s.field3d50={field0:{address:0x5bf1ec}};const events=[],plan={field4:78,field34:1,field38:0,field14:actor,field24:null},head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;const spriteHead={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};spriteHead.field4=spriteHead;spriteHead.field8=spriteHead;const target={field130:{field4:0},head:spriteHead,execution:{field0:{address:123},field3678:head}},world={...heap.hostServices,global66ab54:null,global66acf8:null,nextRandom:()=>196,resolveReferenceLinkHead:t=>t===actor?spriteHead:t.head,invokeNativeSharpenClawsManagerVirtual:(_a,_m,_t,slot,...args)=>{events.push(['manager',slot,...args]);if(slot===0xc)return{field14:target};},invokeNativeSharpenClawsOwnerVirtual:(a,t,slot,...args)=>{events.push([slot,...args]);if(slot===0x34){args[0].field0=40;args[0].field4=50;return args[0];}if(slot===0x328){Object.assign(args[0],{field0:10,field4:100,field8:90,fieldc:300});return args[0];}if(slot===0x74c){assert.deepEqual(args.slice(0,2),[8,0]);args[2].field0=111;args[2].field4=222;args[3].field0=31;args[4].field0=32;return 6;}if(slot===0x318){args[0].field0=30;args[0].field4=40;return args[0];}if(slot===0x18c)return 23;if(slot===0xe8)return args[0]+100;if(slot===0x8bc){assert.deepEqual(args,[75]);return 179;}if(slot===0x8f8){assert.deepEqual(args.slice(1),[104,179,-1,-64,20,120,106]);args[0].field0=21;args[0].field4=110;}if(slot===0x358)return 0;return;}};return{heap,actor,s,events,plan,head,target,world,run:()=>createNativePlanSharpenClaws(world).execute(actor,plan)};}
test('phase0 utility target writes native angles and shifted point before locomotion',()=>{const f=fixture();f.plan.field34=0;f.plan.field58=9;f.run();assert.equal(f.plan.field34,1);assert.equal(f.plan.field58,0);assert.deepEqual([f.s.field3d60,f.s.field3d64,f.s.flag3d70],[100,-100,1]);assert.deepEqual(f.events.at(-1),[0x6b4,40,100]);assert.equal(f.s.field3de4,f.actor);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('phase0 keeps weak ledge reference through approach query and retires before locomotion',()=>{const f=fixture();f.plan.field14=f.target;f.run();assert.equal(f.plan.fieldbc,6);assert.deepEqual([f.plan.fielda0,f.plan.fielda4,f.plan.fielda8,f.plan.fieldac],[10,100,90,300]);assert.deepEqual(f.events.at(-1),[0x6b4,-10,300]);assert.deepEqual([f.s.field3d60,f.s.field3d64],[31,32]);assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);});
test('phase0 absent ledge interrupts and skips action/RNG, preserving initialized status',()=>{const f=fixture();f.plan.field34=0;f.plan.field14=f.target;f.target.execution.field3678=null;f.world.nextRandom=()=>assert.fail('early return');f.run();assert.deepEqual(f.events.at(-1),['manager',0x58]);assert.equal(f.plan.field34,1);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('phase4 preserves pending eight-argument prediction ABI and clamps target above floor',()=>{const f=fixture();f.plan.field38=4;f.plan.field14=f.target;f.plan.fieldbc=6;f.run();assert.equal(f.s.field3b88,f.target);assert.equal(f.s.field3b8c,3);assert.deepEqual([f.s.field3cb0,f.s.field3c80],[104,-64]);const placement=f.events.find(e=>e[0]===0x38);assert.deepEqual(placement.slice(2),[21,280]);assert.deepEqual(f.events.at(-1),[0x654,f.actor,-1]);});
test('retry counts and final action/completion phases preserve native arguments',()=>{for(const count of[0,1,2]){const f=fixture();f.plan.field38=7;f.plan.field58=count;f.run();assert.equal(f.plan.field58,count+1);assert.deepEqual(f.events,[['manager',0x68,f.plan,count===2?12:4]]);}const f=fixture();f.plan.field38=8;f.run();assert.deepEqual(f.events,[[0x6e0,419,1,f.actor,null,1]]);const g=fixture();g.plan.field38=12;g.plan.field14=g.target;g.run();assert.deepEqual(g.events[0],[0x790,21,g.target,null]);assert.deepEqual(g.events.at(-1),['manager',0x54]);});
test('phase1 rectangle changes reset stack then restart; native failure retires temporary ledge',()=>{const f=fixture();f.plan.field38=1;f.plan.field14=f.target;f.plan.fielda0=-1;f.run();assert.deepEqual(f.events.at(-2),[0x84,0,5]);assert.deepEqual(f.events.at(-1),['manager',0x68,f.plan,0]);const g=fixture();g.plan.field14=g.target;const original=g.world.invokeNativeSharpenClawsOwnerVirtual;g.world.invokeNativeSharpenClawsOwnerVirtual=(a,t,slot,...args)=>{if(slot===0x74c)throw{nativeCode:19};return original(a,t,slot,...args);};assert.throws(()=>g.run(),e=>e.nativeCode===19);assert.equal(g.head.field4,g.head);assert.equal(g.heap.stackDiagnostics().frames,0);});

test('authored Wool scratch completion retires Goal 83 and queues event 21',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),allocate=heap.hostServices.allocateNativePetConstruction;
 const world={...heap.hostServices,nextUnixTime:()=>123,
  resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`]};
 const actor=createNativeActorStorage(heap,allocate(0x4be4),'pet'),s=actor.execution;
 const wool=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(module=>module.container==='Toyz/Wool Scratching Post.toy');
 const post=createNativeFamilyRoomToyConstruction(world).construct(allocate(0x3c74),wool);
 const empty=createNativePetUtilitySprites(actor,world).construct(allocate(0x3c6c),1);
 world.global66acf8=empty;
 const needs=allocate(9*44),traits=nativePetzInfoTraits(needs);
 for(const [index,value] of [[0,73],[1,65],[3,28]])traits[index].field4=value;
 const beforeNeeds=needs.slice();
 Object.assign(s,{field0:{address:0x5b88c0},field3b64:{field0:NATIVE_AREA_TABLES.root},field4aec:empty,
  field4b1c:post,field4b30:419,field4b64:{field9b0:{field0:needs}},field3b8c:3});
 const events=s.field4b48;
 Object.assign(events,{field0:allocate(1),field4:0,field8:0});
 const links=createNativeReferenceLink(world);
 constructNativeSpriteReference(s.field3b7c);constructNativeSpriteReference(s.field3ef8);
 links.assign(s.field3b7c,post);

 const managers=createNativePetManagers(actor,world),manager=managers.constructGoalManager(allocate(0x174));
 managers.initGoalManager(manager);
 s.field3d50=manager;
 manager.flag20=1;
 const [goal,following]=manager.field14;
 Object.assign(goal,{field4:83,field34:1,field38:75});
 links.assign(goal.field8,post);links.assign(goal.field40.field8,post);
 Object.assign(goal.field40,{field4:78,field34:1,field38:9});
 Object.assign(following,{field4:16,field34:1,field38:20});

 const goals={field0:[],field4:84},plans={field0:[],field4:79};
 goals.field0[83]={field0:{address:0x5be858}};
 plans.field0[78]={field0:{address:0x5bef28}};
 const dispatcher=createNativePetGoalDispatch(world),phases=[],completed=[];
 let scriptDone=false,draws=0;
 Object.assign(world,{
  getNativeGoalRegistry:()=>goals,getNativePlanRegistry:()=>plans,
  nextRandom:()=>{draws++;return 0;}, // The native optional learning roll returns early.
  invokeNativePetActionStateVirtual(owner,_table,slot,out){
   assert.equal(owner,actor);
   if(slot===0x4e8)return;
   assert.equal(slot,0x4a0);
   out.field0=Number(scriptDone);
   return 0;
  },
  *dispatchPettingPlanTask(owner,plan){
   if(plan.field4===78)phases.push([plan.field38,plan.field34]);
   yield* dispatcher.dispatchPlanTask(owner,plan);
  },
  *dispatchPettingGoalTask(owner,id,token){
   const status=token.field34;
   yield* dispatcher.dispatchGoalTask(owner,id,token);
   completed.push([id,status,token.field34]);
  },
  maybeAddPettingPauseGoal:(owner,id)=>{assert.equal(owner,actor);assert.equal(id,83);},
 });
 const state=createNativePetStateAction(world);
 state.execute(actor,0,0);
 assert.equal(goal.field4,83);assert.equal(goal.field40.field38,9);assert.equal(events.field4,0);
 scriptDone=true;
 state.execute(actor,0,0);
 assert.deepEqual(phases,[[10,3],[12,1]]);
 assert.deepEqual(completed,[[83,3,5]]);
 assert.equal(draws,1);
 assert.equal(manager.field14[0].field4,16);
 assert.equal(s.field3b7c.fieldc,null);assert.equal(s.field3b8c,-1);
 assert.equal(events.field4,1);
 const event=nativePetEventRow(events.field0,0);
 assert.deepEqual([event.field4,event.field8.fieldc,event.field18.fieldc],[21,post,empty]);
 assert.deepEqual(heap.bytes(needs),beforeNeeds);
 createNativePetEventInsertion(world).destroy(event);
 const head=post.execution.field3c68;
 assert.equal(head.field4,head);assert.equal(head.field8,head);
 assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
