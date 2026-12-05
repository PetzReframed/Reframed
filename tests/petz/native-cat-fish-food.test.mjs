import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_GOLDFISH_MODULE,nativeGoldfishInterface,invokeNativeGoldfishInterface} from '../../web/petz/native-goldfish-interface.js';
import {createNativeCatFishFood,isNativeCatFishHidden,nativeCatFishBowl,nativeCatFishAvailable,NATIVE_CAT_FISH_RETURN_TICKS} from '../../web/petz/native-cat-fish-food.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeGoalTargetTypes} from '../../web/petz/native-goal-target-types.js';
import {createNativeGoalEatFilter} from '../../web/petz/native-goal-eat-filter.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeGoalBatch3} from '../../web/petz/native-goal-batch-3.js';
import {createNativePlanEatDrinkFromBowl} from '../../web/petz/native-plan-eat-drink-from-bowl.js';
import {createNativePetState37} from '../../web/petz/native-pet-state37.js';
import {createNativeGoldfish} from '../../web/petz/native-goldfish.js';
import {createNativeGoldfishBowl} from '../../web/petz/native-goldfish-bowl.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';

const CAT={address:0x5b88c0},DOG={address:0x5b92d8};

// Construct the actual Bowl and child fish, keeping native ownership and table
// identities. Only the cat's traits and animation callbacks are controlled.
function fixture(options={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),owned=new Set(),heads=new Map(),asked=[];
 const world={...heap.hostServices,nativeCatsEatFish:true,nextUnixTime:()=>123,nextRandom:()=>4,
  getNativeGoldfishBowlStackBytes:(_a,n)=>new Uint8Array(n),getNativeGoldfishStackBytes:(_a,n)=>new Uint8Array(n)};
 const allocate=world.allocateNativePetConstruction,free=world.freeNativePetConstruction;
 world.allocateNativePetConstruction=n=>{const raw=allocate(n);owned.add(raw);return raw;};
 world.freeNativePetConstruction=raw=>{const owner=heap.owner(raw);free(raw);owned.delete(owner);};
 const construction=createNativeFamilyRoomToyConstruction(world),module={...NATIVE_GOLDFISH_MODULE};
 const bowl=construction.construct(world.allocateNativePetConstruction(0x3c8c),module),fish=construction.construct(world.allocateNativePetConstruction(0x3db4),module,true);
 bowl.execution.field3c7c=fish;fish.execution.field3b64=bowl.execution.field3430;
 const cat=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');
 cat.execution.field0=options.table??CAT;cat.execution.field4900=options.attached??0xffff;
 const traits={species:0,isCat:1,newborn:0,infant:0,liveliness:95,hunger:15,energy:50,...options};
 const cursor={execution:{field0:{address:0x5b64c8}}};world.global66a338=cursor;world.global66acf8=null;
 if('option'in options)world.nativeCatsEatFish=options.option;
 const virtual=createNativeToyUpdateVirtuals(world),property=index=>virtual(bowl,bowl.execution.field0,0x18c,index);
 virtual(bowl,bowl.execution.field0,0x2e4,1);
 world.invokeNativeGoalCandidateOwnerVirtual=(actor,table,slot,...args)=>{
  asked.push(slot);
  if(actor!==cat){if(slot===0x260)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);return virtual(actor,table,slot,...args);}
  if(slot===0x18c){assert.equal(args[0],1);return traits.species;}
  if(slot===0x14)return traits.isCat;
  if(slot===0x47c)return traits.newborn;
  if(slot===0x480)return traits.infant;
  if(slot===0x414){assert.ok(args[0]===cat);assert.equal(args[1],0);return traits.liveliness;}
  if(slot===0x72c)return args[1]===1?traits.hunger:traits.energy;
  if(slot===0x35c)return 1;
  if(slot===0x7f0)return 1;
  if(slot===0x7f4||slot===0x798)return 0;
  if(slot===0x33c)return args[0]===bowl?traits.bowlHolder??null:null;
  if(slot===0x2ec)return cat;
  assert.fail('unexpected cat food virtual '+slot.toString(16));
 };
 const food=createNativeCatFishFood(world);
 return{heap,world,bowl,fish,cat,cursor,traits,asked,food,virtual,property,
  ref(target){const raw=world.allocateNativePetConstruction(16),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])views.pointers.add(n);const reference=constructNativeSpriteReference(views.record(0,16));createNativeReferenceLink(world).assign(reference,target);return reference;},
  prepareReferences(){world.resolveReferenceLinkHead=actor=>{if(!heads.has(actor)){const head={};head.field4=head;head.field8=head;heads.set(actor,head);}return heads.get(actor);};},
  cleanup(){for(const raw of [...owned].reverse())world.freeNativePetConstruction(raw);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);}};
}

test('fish hunting accepts only an eligible cat and an available fish in its own unheld Bowl',()=>{
 for(const [label,options,expected]of [
  ['lively grown cat',{},true],['threshold',{liveliness:90},true],['below threshold',{liveliness:89},false],
  ['dog',{table:DOG,species:1,isCat:0},false],['Bunny',{isCat:0},false],['newborn',{newborn:1},false],
  ['infant',{infant:1},false],['paired cat',{attached:7},false],['off',{option:false},false],['absent',{option:undefined},false],['nonboolean option',{option:1},false]]){
  const f=fixture(options);try{
   assert.equal(f.food.isFishFoodFor(f.cat,f.fish),expected,label);
   assert.equal(f.food.isFishFoodFor(f.cat,f.bowl),false,label+' water Bowl remains distinct from its edible fish');
   assert.ok(f.food.targetFor(f.cat,f.bowl)===(expected?f.fish:null),label+' Bowl target');
   assert.ok(f.food.targetFor(f.cat,f.fish)===(expected?f.fish:null),label+' fish target');
  }finally{f.cleanup();}
 }
 const f=fixture();try{
  f.bowl.execution.field3c38=f.cursor;
  assert.equal(f.food.isFishFoodFor(f.cat,f.fish),false,'holding the parent Bowl excludes the nested fish');
  f.bowl.execution.field3c38=f.cat;
  assert.equal(f.food.targetFor(f.cat,f.bowl),null,'a Bowl held by a pet is also unavailable');
  f.bowl.execution.field3c38=null;f.traits.bowlHolder=f.cat;
  assert.equal(f.food.targetFor(f.cat,f.bowl),null,'the parent holder query also excludes a Bowl held by a pet');
  assert.equal(f.food.targetFor(f.cat,null),null);
  assert.equal(f.food.targetFor(f.cat,f.cat),null);
 }finally{f.cleanup();}
});

test('off and absent, fish eligibility does not inspect actors or consume random draws',()=>{
 for(const option of [false,undefined,1]){
  const untouched=new Proxy({},{get(_target,key){throw Error('unexpected actor read '+String(key));}}),reads=[];
  const world=new Proxy({nativeCatsEatFish:option},{get(target,key){reads.push(key);return target[key];}});
  assert.equal(createNativeCatFishFood(world).isFishFoodFor(untouched,untouched),false);
  assert.deepEqual(reads,['nativeCatsEatFish']);
 }
});

test('fish ownership requires the canonical Bowl host and its actual child pointer',()=>{
 const f=fixture();try{
  assert.ok(nativeCatFishBowl(f.fish)===f.bowl);assert.ok(f.food.bowl(f.fish)===f.bowl);
  f.bowl.execution.field3c7c=null;
  assert.equal(nativeCatFishBowl(f.fish),null);assert.equal(f.food.targetFor(f.cat,f.bowl),null);
  f.bowl.execution.field3c7c=f.fish;f.fish.execution.field3b64=f.cat.execution.field3430;
  assert.equal(nativeCatFishBowl(f.fish),null);assert.equal(f.food.isFishFoodFor(f.cat,f.fish),false);
  f.fish.execution.field3b64=null;
  assert.equal(nativeCatFishBowl(f.fish),null);
 }finally{f.cleanup();}
});

test('a fish meal hides the same child, leaves replenishing water intact, and returns after the option is disabled',()=>{
 const f=fixture();try{
  const fishBytes=Uint8Array.from(f.heap.bytes(f.fish)),bowlTail=Uint8Array.from(f.heap.bytes(f.bowl,0x3c68,0x24));
  assert.equal(f.food.amount(f.fish),100);assert.equal(nativeCatFishAvailable(f.fish),true);
  assert.equal(f.food.begin(f.cat,f.fish),true);
  f.food.consume(f.fish);
  assert.equal(f.food.amount(f.fish),0);assert.equal(isNativeCatFishHidden(f.fish),true);assert.equal(nativeCatFishAvailable(f.fish),false);
  assert.equal(f.food.begin(f.cat,f.fish),false);assert.equal(f.food.targetFor(f.cat,f.bowl),null);
  assert.deepEqual([2,7,12,14].map(f.property),[52,14,80,95],'fish consumption does not consume the Bowl or its water');
  assert.ok(f.bowl.execution.field3c7c===f.fish);assert.ok(f.fish.execution.field3b64===f.bowl.execution.field3430);
  assert.equal(f.fish.execution.flag3667,0,'the real fish remains nongrabbable');
  assert.deepEqual(Uint8Array.from(f.heap.bytes(f.fish)),fishBytes,'meal state does not overwrite native fish animation or motion fields');
  assert.deepEqual(Uint8Array.from(f.heap.bytes(f.bowl,0x3c68,0x24)),bowlTail,'the FishInterface and borrowed child pointer are preserved');
  f.world.nativeCatsEatFish=false;
  for(let tick=1;tick<NATIVE_CAT_FISH_RETURN_TICKS;tick++){f.food.tick(f.fish);assert.equal(isNativeCatFishHidden(f.fish),true);}
  f.food.tick(f.fish);
  assert.equal(isNativeCatFishHidden(f.fish),false);assert.equal(f.food.amount(f.fish),100);assert.equal(nativeCatFishAvailable(f.fish),true);
  assert.ok(f.bowl.execution.field3c7c===f.fish,'return uses the original allocated fish');
  assert.equal(f.food.isFishFoodFor(f.cat,f.fish),false,'turning off prevents another hunt after return');
  const member=nativeGoldfishInterface(f.bowl);invokeNativeGoldfishInterface(member,member.field0,0,1);
  assert.equal(f.heap.bytes(f.fish,0x3d9c,1)[0],1,'Fish Food still reaches the returning child');
 }finally{f.cleanup();}
});

test('short movement holds expire when a fish meal is interrupted',()=>{
 const f=fixture();try{
  assert.equal(f.food.tick(f.fish),false);
  assert.equal(f.food.begin(f.cat,f.fish),true);
  assert.equal(f.food.tick(f.fish),true);
  f.food.hold(f.fish);
  assert.equal(f.food.tick(f.fish),true);assert.equal(f.food.tick(f.fish),true);assert.equal(f.food.tick(f.fish),false);
  assert.equal(f.food.amount(f.fish),100);assert.equal(isNativeCatFishHidden(f.fish),false);
 }finally{f.cleanup();}
});

test('Goldfish updates pause motion and animation during a hold or hidden return interval, then resume',()=>{
 const f=fixture();try{
  let baseUpdates=0,randomDraws=0,refreshes=0;
  f.world.nextRandom=()=>{randomDraws++;return 4;};
  f.fish.execution.field3c24={field114:{field90:5,field98:2}};
  const api=createNativeGoldfish(f.world,(_actor,_table,slot,...args)=>{
   if(slot===0x34||slot===0x3c)return Object.assign(args[0],{field0:0,field4:0});
   if(slot===0x38)return Object.assign(args[0],{field0:args[1],field4:args[2]});
   if(slot===0x1f8){refreshes++;return;}
   assert.fail('unexpected resumed Goldfish virtual '+slot.toString(16));
  });
  api.setPlayArea(f.fish,{field0:0,field4:0,field8:100,fieldc:100});
  const update=()=>runNativeSynchronousTask(api.runUpdateTask(f.fish,()=>{baseUpdates++;}));
  f.food.hold(f.fish);
  const heldBytes=Uint8Array.from(f.heap.bytes(f.fish));
  update();update();
  assert.deepEqual([baseUpdates,randomDraws,refreshes],[0,0,0]);
  assert.deepEqual(Uint8Array.from(f.heap.bytes(f.fish)),heldBytes);
  update();assert.deepEqual([baseUpdates,randomDraws,refreshes],[1,3,1],'expired holds resume the native motion path');
  f.food.consume(f.fish);f.world.nativeCatsEatFish=false;
  const hiddenBytes=Uint8Array.from(f.heap.bytes(f.fish));
  for(let tick=0;tick<NATIVE_CAT_FISH_RETURN_TICKS;tick++)update();
  assert.deepEqual([baseUpdates,randomDraws,refreshes],[1,3,1],'hidden updates do not run animation, physics, drift or sequence selection');
  assert.deepEqual(Uint8Array.from(f.heap.bytes(f.fish)),hiddenBytes);
  assert.equal(isNativeCatFishHidden(f.fish),false);
  update();assert.equal(baseUpdates,2);assert.equal(refreshes,2);
 }finally{f.cleanup();}
});

test('Bowl drawing keeps its water visible while omitting only the eaten fish until it returns',()=>{
 const f=fixture();try{
  const calls=[];
  f.world.enumerateNativeGoldfishChildren=(host,out)=>{
   assert.ok(host===f.bowl.execution.field3430);
   f.world.freeNativePetConstruction(out.field0);out.field0=f.world.allocateNativePetConstruction(4);
   out.field4=out.field8=1;f.heap.writePointer(out.field0,0,f.fish);
  };
  f.world.drawNativeGoldfishBase=()=>calls.push('bowl');
  f.world.drawNativeGoldfishChild=(child,_port,flags)=>{assert.ok(child===f.fish);assert.equal(flags,0);calls.push('fish');};
  const api=createNativeGoldfishBowl(f.world),draw=()=>api.draw(f.bowl,{}, {},{},0);
  draw();assert.deepEqual(calls,['bowl','fish']);
  calls.length=0;f.food.consume(f.fish);draw();assert.deepEqual(calls,['bowl']);
  assert.ok(f.bowl.execution.field3c7c===f.fish);
  for(let tick=0;tick<NATIVE_CAT_FISH_RETURN_TICKS;tick++)f.food.tick(f.fish);
  calls.length=0;draw();assert.deepEqual(calls,['bowl','fish']);
 }finally{f.cleanup();}
});

test('GoalEat retargets a supplied Bowl to its actual fish and keeps native hunger priorities',()=>{
 for(const [hunger,weight,priority]of [[9,500,99],[15,50,75],[20,0,-7]]){
  const f=fixture({hunger});try{
   f.prepareReferences();f.world.getShell=()=>({field30:1});f.world.getNativeGoalEatFilterStackBytes=n=>new Uint8Array(n);
   f.world.evaluateNativeSocialGoalRelationship530b00=(_personality,_value,reference)=>{assert.ok(reference.fieldc===f.fish);return 0;};
   const first=f.ref(f.bowl),second=f.ref(null),out={field0:-7};
   const actual=createNativeGoalEatFilter(f.world).filter({flag19:1,flag1a:0,flag1b:1},f.cat,0,20,out,first,second,{}, {}, {});
   assert.equal(actual,weight);assert.equal(out.field0,priority);
   assert.ok(first.fieldc===(hunger<20?f.fish:f.bowl),'only a hungry cat retargets the water Bowl to its fish');
   createNativeReferenceLink(f.world).destroy(first,0);createNativeReferenceLink(f.world).destroy(second,0);
  }finally{f.cleanup();}
 }
});

test('GoalEat chooses the Bowl approach for a real fish without permitting pickup',()=>{
 const f=fixture();try{
  const token={field34:0,field134:0,field14:f.fish},dispatch=createNativePetGoalDispatch(f.world);
  const ownerVirtual=(actor,table,slot,...args)=>{
   if(slot===0x900)return runNativeSynchronousTask(dispatch.ownerVirtualTask(actor,table,slot,...args));
   if(slot===0x260)return createNativeGoalTargetTypes(f.world).invoke(actor,table,slot,...args);
   if(slot===0x4dc)return f.food.isFishFoodFor(actor,args[0]);
   if(slot===0x35c||slot===0x358)return 1;
   assert.fail('unexpected fish goal virtual '+slot.toString(16));
  };
  createNativeGoalBatch3(f.world,{cast:x=>x,ownerVirtual,managerVirtual:()=>assert.fail('unexpected goal manager'),call:name=>{assert.equal(name,'getNativeCurrentPet');return null;}}).eat(f.cat,token);
  assert.deepEqual([token.field3c,token.field44],[3,24]);
  assert.equal(createNativeGoalTargetTypes(f.world).invoke(f.fish,f.fish.execution.field0,0x214),0);
  assert.ok(f.fish.execution.field3b64===f.bowl.execution.field3430);
 }finally{f.cleanup();}
});

test('fish docking follows the Bowl position and remains bounded at extreme headings',()=>{
 const f=fixture();try{
  Object.assign(f.bowl.execution,{field140:100,field144:100,field148:180,field14c:180});
  Object.assign(f.fish.execution,{field140:130,field144:135,field148:150,field14c:145});
  const plan=createNativePlanEatDrinkFromBowl(f.world),table=f.fish.execution.field0;
  for(const [angle,x]of [[-999,12],[-50,12],[0,0],[50,-12],[999,-12]]){
   const point={};assert.ok(plan.ownerVirtual(f.fish,table,0x258,point,angle)===point);
   assert.deepEqual(point,{field0:x,field4:-32});
  }
  const before={};f.food.eatOffset(f.fish,before,0);
  f.bowl.execution.field140+=30;f.bowl.execution.field148+=30;
  const after={};f.food.eatOffset(f.fish,after,0);assert.equal(after.field0-before.field0,30);
 }finally{f.cleanup();}
});

test('Plan24 orders a docked fish eater against its Bowl and clears that order before re-approaching the fish',()=>{
 const f=fixture();try{
  f.prepareReferences();
  const s=f.cat.execution,ordered=constructNativeSpriteReference(s.field3b7c),events=[];
  s.field3d50={field0:{address:0x5bf1ec}};s.field4b64={field5bb78:'history'};
  const plan={field4:24,field14:f.fish,field34:1,field38:8,flag6c:0};
  f.world.recordNativePetInteractionHistory4ee5a0=(_history,code,value,interval)=>{
   assert.deepEqual([code,value,interval],[0x42464544,33,60]);events.push('history');
  };
  f.world.invokeNativeEatDrinkFromBowlPlanVirtual=(actor,table,slot,...args)=>{
   if(actor!==f.cat){assert.equal(slot,0x18c);return f.virtual(actor,table,slot,...args);}
   if(slot===0x680){assert.ok(args[0]===f.fish,'the eating state still receives the actual fish');events.push('eat');return;}
   if(slot===0x72c)return 33;
   if(slot===0x36c){assert.ok(args[0]===f.fish);return 0;}
   if(slot===0x740)return;
   if(slot===0x6b8){assert.ok(args[0]===f.fish,'the re-approach retains the actual fish target');events.push('approach');return;}
   assert.fail('unexpected fish ordering virtual '+slot.toString(16));
  };
  const api=createNativePlanEatDrinkFromBowl(f.world);
  api.execute(f.cat,plan);
  assert.ok(ordered.fieldc===f.bowl,'the scene can resolve the Bowl as the ordering peer');
  assert.equal(s.field3b8c,1);assert.ok(plan.field14===f.fish);assert.deepEqual(events,['eat','history']);
  plan.field38=0;events.length=0;
  api.execute(f.cat,plan);
  assert.equal(ordered.fieldc,null);assert.equal(s.field3b8c,-1);assert.equal(s.flag3b78,1);
  assert.ok(plan.field14===f.fish);assert.deepEqual(events,['approach']);
  assert.ok(f.fish.execution.field3b64===f.bowl.execution.field3430,'ordering does not extract or reparent the fish');
  createNativeReferenceLink(f.world).destroy(ordered,0);
 }finally{f.cleanup();}
});

test('State37 eats the actual fish once and another pending eater gets no nutrition from an empty Bowl',()=>{
 const f=fixture();try{
  Object.assign(f.cat.execution,{field4b1c:f.fish,field3068:0,field4b30:0,field4b68:0,field4b70:10,field4b74:20,field3d50:{field0:{address:0x5bf1ec}}});
  const native=createNativePetState37(f.world),events=[];let mealDraws=0;
  const controlled={...f.world,nextRandom:()=>{mealDraws++;return 396;},invokeNativeEndFloorPlayManagerVirtual(_manager,_table,slot,phase){assert.equal(slot,0x5c);events.push(['end',phase]);},
   invokeNativeState37Virtual(actor,table,slot,...args){
    if(actor!==f.cat)return native.invoke(actor,table,slot,...args);
    if(slot===0x374)return 100;
    if(slot===0x318)return Object.assign(args[0],{field0:10,field4:20});
    if(slot===0x4a0){args[0].field0=0;return 0;}
    if(slot===0xf8)return Object.assign(args[0],{field0:0,field4:0});
    if(slot===0x328){assert.ok(args[1]===f.bowl,'mouth clearance uses the Bowl rim instead of the small fish');return Object.assign(args[0],{fieldc:args[1]===f.bowl?100:-1});}
    if(slot===0x8b8||slot===0xe8)return 0;
    if(slot===0x4d8){assert.ok(args[0]===f.fish);events.push(['food']);return;}
    if(slot===0x84){events.push(['reset']);return;}
    assert.fail('unexpected fish eating virtual '+slot.toString(16));
   }};
  const state=createNativePetState37(controlled);
  state.execute(f.cat,1,0);assert.equal(f.cat.execution.field4b30,0x19c,'fish uses the eating animation');
  f.cat.execution.field3068=1<<17;state.execute(f.cat,0,0);
  assert.equal(events.filter(([event])=>event==='food').length,1,'the single fish bite grants nutrition even on the original 99-percentile miss');assert.equal(f.food.amount(f.fish),0);
  assert.equal(mealDraws,1,'fish nutrition retains the original eating-cue random draw');
  state.execute(f.cat,0,0);
  assert.equal(events.filter(([event])=>event==='food').length,1,'an already queued meal cannot award a second bite');
  assert.equal(mealDraws,1,'an already eaten fish exits before another cue draw');
  const second=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');
  Object.assign(second.execution,{field0:CAT,field4b1c:f.fish,field3d50:f.cat.execution.field3d50});
  state.execute(second,0,0);
  assert.equal(events.filter(([event])=>event==='food').length,1,'another cat with the same pending target receives no duplicate nutrition');
  assert.equal(mealDraws,1);
  assert.ok(events.some(([event])=>event==='end'),'the empty fish target ends the eating state');
  assert.ok(f.bowl.execution.field3c7c===f.fish);assert.ok(f.fish.execution.field3b64===f.bowl.execution.field3430);
  assert.deepEqual([7,12,14].map(f.property),[14,80,95]);
 }finally{f.cleanup();}
});
