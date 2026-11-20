import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeBehaviorRegistration} from './native-behavior-registration.js';
import {createNativeEnchantedBoxBehaviorRegistration} from './native-enchanted-box-behavior-registration.js';
import {createNativeEnchantedBoxGoalFilter} from './native-enchanted-box-goal-filter.js';
import {createNativeEnchantedBoxWillingness} from './native-enchanted-box-willingness.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePersonalityAffinity} from './native-personality-affinity.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetStateDropSprite} from './native-pet-state-drop-sprite.js';
import {createNativePetBasketHelpers} from './native-pet-basket-helpers.js';
import {createNativePetStateEnterDoor} from './native-pet-state-enter-door.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';

// GoalCatPlushToy/PlanCatPlushToy/StateCatPlushToyDropSprite and the Dogz and Parrot
// Plush goal and plan. The toy's +2e4 registers them with SBehaviorRegistry
// (50be90/50bf60/50c030); the registry hands their module tables to the goal,
// plan and action dispatchers like any EXE descriptor. Bodies (Catz/Dogz/Parrot):
// Filter 1c90/1b50/1b70 (the Music Box filter with adjective 38/39/71, a 0x4b
// non-cursor priority and a 60 s history window), Execute 20e0/1fa0/1fc0,
// IsWilling 2200/20c0/20e0 (the Music Box bytes), Respond 22d0/2190/21b0,
// plan Execute 2b10/29d0/29f0, Catz plan +c 2e20 and Catz state 2f00.
const MODULES=Object.freeze({
 'Toyz/Catz Plush.toy':Object.freeze({goal:[0x5868,0x4e8f,'catPlushToy_behavior'],plan:[0x5894,0x6e,'catPlushToy_plan'],state:[0x5884,0x61fe],adjective:38,rtti:[0x100076e8,0x10007708],stem:'c1',last:100000,frame:[0x50,0xc,0x24]}),
 'Toyz/Dogz Plush.toy':Object.freeze({goal:[0x4848,0x4e90,'dogPlushToy_behavior'],plan:[0x4864,0x6f,'DogPlushToy_plan'],state:null,adjective:39,rtti:[0x100066a8,0x100066c8],stem:'d1',last:100000,frame:[0x54,0x10,0x28]}),
 'Toyz/Parrot Plush.toy':Object.freeze({goal:[0x4848,0x4e95,'parrotPlushToy_behavior'],plan:[0x4864,0x72,'parrotPlushToy_plan'],state:null,adjective:71,rtti:[0x10006720,0x10006740],stem:'p1',last:100002,frame:[0x54,0x10,0x28]})
});
export const NATIVE_PLUSH_BEHAVIOR_MODULES=Object.freeze(Object.keys(MODULES));
export const nativePlushScript=(container,dog)=>{const stem=MODULES[container].stem,kind=dog?'dog':'cat';return `\\ptzfiles\\${kind}\\_${kind}_chew_${stem}\\_${kind}_chew_${stem}.scp`;};
const owners=new WeakMap(),definitions=new WeakMap(),sizes={goal:0x2c,plan:0x18,state:0x14},base=Object.freeze({address:0x5b9cc0});
export function nativePlushBehaviorTables(module){
 const data=MODULES[module?.container];if(!data)throw Error('Native plush behavior requires a verified Plush module.');
 if(!owners.has(module)){const tables={};for(const kind of['goal','plan','state'])if(data[kind]){const t=Object.freeze({module,rva:data[kind][0]});definitions.set(t,{kind,data});tables[kind]=t;}owners.set(module,{tables:Object.freeze(tables),heaps:new WeakMap()});}
 return owners.get(module).tables;
}
export const isNativePlushBehaviorTable=table=>definitions.has(table);
const nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);

export function createNativePlushBehavior(world){
 const fail=n=>{throw Error(`Native plush behavior requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const shared=createNativeEnchantedBoxBehaviorRegistration(world),links=createNativeReferenceLink(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 const adjective=(sprite,index)=>createNativePetSocialObjects(world).actorVirtual(sprite,sprite.execution.field0,0x18c,index);
 const module=descriptor=>{const found=definitions.get(descriptor?.field0);if(!found)fail('a Plush module descriptor');return found;};
 // Static module strings, one per module and heap (pointer identity is the registry key).
 function names(table,heap){
  const entry=owners.get(table.module);if(!entry.heaps.has(heap)){const text=s=>heap.registerStaticStorage(Uint8Array.from(s+'\0',c=>c.charCodeAt(0))),data=MODULES[table.module.container];entry.heaps.set(heap,{goal:text(data.goal[2]),plan:text(data.plan[2])});}
  return entry.heaps.get(heap);
 }
 // Module clones (Goal 1540/14e0, Plan 15d0/1570, State 1680): PetzNew, base copy, module table.
 function clone(source,kind){
  const h=nativeRuntimeMemoryFor(source),frame=h.registerStackStorage(new Uint8Array(4));let armed=false;
  try{
   const allocation=call('allocateNativePetConstruction',sizes[kind]);
   if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter=String(sizes[kind]);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native descriptor allocation failed.'),{nativeCode:e.code});}
   h.bytes(allocation).fill(0);h.writePointer(frame,0,allocation);armed=true;
   const target=shared.project(allocation,kind),library=source.field4,table=source.field0;target.field4=nil(library)?null:call('getRawMemoryLibrary',library);target.field0=base;
   for(const n of kind==='goal'?[8,12,16,20,21,22,23,24,25,26,27,28,32,36,40]:kind==='plan'?[8,12,16,20]:[8,12,16])target['field'+n.toString(16)]=source['field'+n.toString(16)];
   target.field0={goal:{address:0x5bf1c0},plan:{address:0x5bf1d4},state:{address:0x5bf354}}[kind];target.field0=table;
   // Registry slots hold the allocation itself; expose the projected fields on it (as the Music Box clone does).
   if(allocation instanceof Uint8Array)for(const n of kind==='goal'?[0,4,8,12,16,20,21,22,23,24,25,26,27,28,32,36,40]:kind==='plan'?[0,4,8,12,16,20]:[0,4,8,12,16])for(const field of n>=20&&n<28&&kind==='goal'?['field'+n.toString(16),'flag'+n.toString(16)]:['field'+n.toString(16)])if(!Object.getOwnPropertyDescriptor(allocation,field))Object.defineProperty(allocation,field,{get:()=>target[field],set:value=>{target[field]=value;}});
   h.releaseStackStorage(frame);return target;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(armed)call('freeNativePetConstruction',h.readPointer(frame,0));h.releaseStackStorage(frame);}throw e;}
 }
 // Registry-facing descriptor virtuals: deleting destructor, Clone and IsWilling.
 function invoke(descriptor,slot,...args){
  const found=definitions.get(descriptor?.field0);if(!found)return call('callNativeBehaviorDescriptorVirtual',descriptor,slot,...args);
  if(slot===0){shared.destroy(descriptor,found.kind);if(Number(args[0])&1)call('freeNativePetConstruction',descriptor);return descriptor;}
  if(slot===8)return clone(descriptor,found.kind);
  if(found.kind==='goal'&&slot===0x10)return createNativeEnchantedBoxWillingness(world).evaluate(args[0]);
  return call('callNativeBehaviorDescriptorVirtual',descriptor,slot,...args);
 }
 // +2e4 tail (Catz 1403..1515): Plan, then the Catz State, then the Goal.
 // Temporaries live in the toy's frame: Catz 0x50 bytes with Plan/State at +c and Goal at +24;
 // Dogz and Parrot also save EBX (12b0 pushes four registers), so 0x54 with Plan at +10, Goal at +28.
 function register(toy){
  const s=toy.execution,h=nativeRuntimeMemoryFor(toy),tables=nativePlushBehaviorTables(s.field0.module),data=MODULES[s.field0.module.container],text=names(tables.goal,h);
  const [size,low,high]=data.frame,raw=h.registerStackStorage(new Uint8Array(size)),registration=createNativeBehaviorRegistration(world,invoke),ids={};let stage=null,target;
  try{
   target=shared.project(h.bytes(raw,low,24),'plan');shared.construct(target,'plan',data.plan[1],text.plan,0x44454620);target.field0=tables.plan;stage='plan';
   ids.plan=registration.registerPlan(target,s.field4);stage=null;target.field0=tables.plan;shared.destroy(target,'plan');
   if(data.state){
    target=shared.project(h.bytes(raw,low,20),'state');shared.construct(target,'state',data.state[1],0x44454620);target.field0=tables.state;stage='state';
    ids.state=registration.registerState(target,s.field4);stage=null;const library=target.field4;target.field0=base;if(!nil(library))call('deleteRawMemoryLibrary',library,1);
   }
   target=shared.project(h.bytes(raw,high,44),'goal');shared.construct(target,'goal',data.goal[1],text.goal,1,0x44454620);target.field18=1;target.field0=tables.goal;stage='goal';
   ids.goal=registration.registerGoal(target,s.field4);stage=null;target.field0=tables.goal;shared.destroy(target,'goal');
   h.releaseStackStorage(raw);return ids;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage){target.field0=tables[stage];shared.destroy(target,stage);}h.releaseStackStorage(raw);}throw error;}
 }
 // Filter: the Music Box filter (2610) with the module's adjective-2 type, priority
 // 0x62 only when the second target is the cursor (else 0x4b), and ftol(seconds/60) < 1.
 function filter(descriptor,...args){
  const data=module(descriptor).data;
  return createNativeEnchantedBoxGoalFilter(world,{adjective:data.adjective,rtti:data.rtti,cursorPriority:0x4b,recent:seconds=>(Math.trunc(seconds*(1/60))|0)<1}).filter(descriptor,...args);
 }
 const cast=(input,data)=>known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,data.rtti[0],data.rtti[1],1);
 // Respond 22d0 (pet, target copy, priority): one follow-up GoalToken through manager+10.
 function respond(pet,target,priority,{ownerVirtual,managerVirtual}){
  const v=(slot,...args)=>ownerVirtual(pet,pet.execution.field0,slot,...args),percent=()=>draw()%100;
  const bold=v(0x414,pet,2)>=50&&percent()<90;
  if(v(0x414,pet,3)<50&&percent()<90)return insert(pet,0x51,priority,target,empty(),[0,-1,-1],managerVirtual);
  if(bold){
   if(v(0x18c,1)===0)return insert(pet,percent()<50?0x5b:0x60,priority,target,empty(),[-1,-1,-1],managerVirtual);
   return insert(pet,percent()<20?9:0xe,priority,target,empty(),[-1,-1,-1],managerVirtual);
  }
  const food=v(0x834);
  if(!nil(food)&&percent()<50)return insert(pet,7,priority,food,target,[0,-1,-1],managerVirtual);
  return insert(pet,0x46,priority,target,empty(),[-1,-1,-1],managerVirtual);
 }
 // GoalToken 51a460 in Respond's 0x14c-byte frame (token at +c); the second reference is built first.
 function insert(pet,id,priority,first,second,values,managerVirtual){
  const heap=nativeRuntimeMemoryFor(pet),notifications=createNativePetGoalNotification(world),argsRaw=heap.registerStackStorage(new Uint8Array(32)),av=createNativeHeapRecordViews(heap,argsRaw);for(let i=0;i<32;i+=4)av.pointers.add(i);
  let frame=null,goal=null,argsLive=true;
  try{
   const b=constructNativeSpriteReference(av.record(16,16)),a=constructNativeSpriteReference(av.record(0,16));
   links.assign(b,nil(second)?null:second);links.assign(a,nil(first)?null:first);
   frame=heap.registerStackStorage(new Uint8Array(0x14c));goal=notifications.projectGoal(createNativeHeapRecordViews(heap,frame),0xc);
   createNativeGoalTokens(pet,world).constructParameterizedGoal(goal,id,priority,a,b,...values);
   heap.releaseStackStorage(argsRaw);argsLive=false;
   managerVirtual(pet,0x10,goal);
  }finally{if(argsLive)heap.releaseStackStorage(argsRaw);if(goal)notifications.destroyGoal(goal);if(frame)heap.releaseStackStorage(frame);}
 }
 // Execute 20e0: half the cursor-priority runs become a follow-up goal when the pet is
 // willing; otherwise the toy's +1ec loads the module SCP and the registered plan runs.
 function executeGoal(descriptor,owner,token,routes){
  const data=module(descriptor).data,pet=cast(owner,data),status=token.field34;
  if(status!==0){if(status>2&&status<=4)token.field34=5;return;}
  if(draw()%100<50&&low(invoke(descriptor,0x10,pet))&&token.field38===0x62){
   token.flag138=1;const heap=nativeRuntimeMemoryFor(pet),raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8,12])views.pointers.add(n);
   const copy=constructNativeSpriteReference(views.record(0,16));links.assign(copy,nil(token.field8.fieldc)?null:token.field8.fieldc);
   try{respond(pet,copy.fieldc,0x62,routes);}finally{links.detach(copy);heap.releaseStackStorage(raw);}
   token.field34=5;return;
  }
  if(pet.execution.field338c>0){token.field34=5;return;}
  const script=nativePlushScript(descriptor.field0.module.container,adjective(pet,1)===1),target=token.field14;
  if(!low(routes.toyVirtual(target,target.execution.field0,0x1ec,pet,script,0))){token.field34=5;return;}
  pet.execution.field3ce0=routes.managerVirtual(pet,0xc).field4;token.flag138=1;
  if(adjective(token.field14,2)!==data.adjective){token.field34=5;return;}
  token.field44=token.field14.execution.field3c68;
 }
 // Plan Execute 2b10: walk to the plush, act at it, then the module's downloaded actions.
 function* executePlanTask(descriptor,owner,plan){
  const {data,kind}=module(descriptor);if(kind!=='plan')fail('a Plush plan descriptor');
  const pet=cast(owner,data),s=pet.execution,saved=plan.field4,follow=createNativePlanFollowSprite(world),pickup=createNativePlanPickUpSprite(world);
  const v=function*(slot,...args){if(slot===0x3c8&&world.invokeNativePlushPlanVirtual===undefined&&known(s.field0)){const c=createNativeFudgerControls(pet,world);for(const [offset,rate] of [[0x6e8,30],[0x630,30],[0x858,-40],[0x7a0,-40]])c.setAimTarget(offset,rate);return;} //EyesMean 4b7590, imported by every breed
   return world.invokeNativePlushPlanVirtual===undefined?yield* follow.ownerVirtualTask(pet,s.field0,slot,...args):yield* resolveNativeTaskResultTask(call('invokeNativePlushPlanVirtual',pet,s.field0,slot,...args));};
  const m=function*(slot,...args){const manager=s.field3d50;return world.invokeNativePlushPlanManagerVirtual===undefined?yield* pickup.managerVirtualTask(pet,manager,manager.field0,slot,...args):yield* resolveNativeTaskResultTask(call('invokeNativePlushPlanManagerVirtual',manager,manager.field0,slot,...args));};
  function* release(){const goal=yield* m(0xc);yield* v(0x8a8,goal.field14,empty(),1,0);yield* m(0x54);}
  const act=function*(id,third,fourth){const dog=(yield* v(0x18c,1))===1;yield* v(dog?0x6d8:0x6d4,id,0,third,fourth);};
  if(plan.field34===0){plan.field34=1;if((yield* v(0x33c,plan.field14))!==pet){yield* m(0x68,plan,4);return;}}
  switch(plan.field38){
   case 0:if(data.state)yield* dropTask(pet,plan.field14,0x4e,0);else yield* v(0x678,0x4e,0);break;
   case 4:{yield* v(0x740);s.field3d5c=s.field3e04;s.flag3d71=0;s.field3d68=40;yield* v(0x6b8,plan.field14);const personality=yield* v(0x2ec);
    const attitude=world.getNativeAttitudeTowardsSprite52fb70===undefined?createNativePersonalityAffinity(world).affinity(personality,plan.field8):call('getNativeAttitudeTowardsSprite52fb70',personality,plan.field8);
    if(attitude<=50)yield* v(0x3c8);break;} //Allele::cMidDataValueValue 5b684c
   case 6:if(draw()%100<90){yield* m(0x68,plan,12);return;}break;
   case 8:{const dog=(yield* v(0x18c,1))===1;yield* v(dog?0x6d8:0x6d4,dog?0x461:0x47d,0,plan.field14,plan.field24);break;}
   case 12:{const id=(yield* v(0x414,pet,2))>=50&&draw()%100<90?100001:data.last;yield* act(id,plan.field14,plan.field14);break;}
   case 16:yield* release();return;
  }
  if(saved!==plan.field4)return;
  const phase=plan.field38%4;
  if(phase===1){const holder=yield* v(0x33c,plan.field14);if(!nil(holder)&&holder!==pet){yield* v(0x84,0,5);yield* release();}return;}
  if(phase===2){plan.field34=5;yield* m(0x50,plan);return;}
  if(phase===3)yield* m(0x58);
 }
 // Catz plan +c 2e20: DropSprite2 (4f4120) entering the toy's registered state (or 25).
 function* dropTask(pet,toy,action,sprite){
  const s=pet.execution;
  if(world.invokeNativePlushPlanVirtual===undefined)yield* createNativePlanFollowSprite(world).ownerVirtualTask(pet,s.field0,0x84,0,5);else yield* resolveNativeTaskResultTask(call('invokeNativePlushPlanVirtual',pet,s.field0,0x84,0,5));
  s.field4b30=action;if(sprite!==s.field4b2c)links.assign(s.field4b20,nil(sprite)?null:sprite);
  yield* createNativePetState(pet,world).newStateTask(nil(toy)?25:toy.execution.field3c6c);
 }
 // StateCatPlushToyDropSprite 2f00: StateDropSprite 4fcfa0 without its drop sound; the
 // result lands in the reused incoming argument slot.
 function* executeStateTask(descriptor,owner,enter,exit){
  const pet=cast(owner,module(descriptor).data),s=pet.execution,heap=nativeRuntimeMemoryFor(pet),raw=heap.registerStackStorage(new Uint8Array(4)),result=createNativeHeapRecordViews(heap,raw).record(0,4),base=createNativePetStateDropSprite(world);
  const v=(slot,...args)=>base.invoke(pet,s.field0,slot,...args);
  try{
   if(low(enter)){
    const id=(s.field4900<<16)>>16;
    if(id!==-1){const count=world.global66a860;let peer=null;if(!Number.isInteger(count))fail('global66a860');
     if(count>0){const storage=world.global66a85c,memory=nativeRuntimeMemoryFor(storage);for(let i=0;i<count;i++){const candidate=memory.readPointer(storage,i*4);if(((candidate.execution.field3694<<16)>>16)===id){peer=candidate;break;}}}
     if(v(0x73c)===peer)s.field4b30=79;}
    v(0x8b8,s.field4b30);
   }
   if(!low(exit)&&!low(v(0x4a0,result))){
    if(s.field3068&(1<<3)){ //IsCued(3) 47e620
     const held=v(0x100);if(!nil(s.field3ef4))v(0x738,0);v(0x3a0,-1,666);
     const target=s.field4b2c;if(!nil(target)&&!nil(held)){const host=target.execution.field3430,table=host.field0;if(world.invokeNativeDropSpriteHostVirtual!==undefined)call('invokeNativeDropSpriteHostVirtual',host,table,0x14,held,0);else createNativePetBasketHelpers(world).host(host,table,0x14,held,0);}
    }
    if(result.flag0&1){const manager=s.field3d50;if(world.invokeNativeDropSpriteManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeDropSpriteManagerVirtual',manager,manager.field0,0x5c,3));else yield* createNativePetStateEnterDoor(world).managerVirtualTask(manager,0x5c,3);}
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{register,invoke,filter,respond,executeGoal,executePlanTask,executePlan:(...a)=>runNativeSynchronousTask(executePlanTask(...a)),dropTask,executeStateTask,executeState:(...a)=>runNativeSynchronousTask(executeStateTask(...a))};
}
