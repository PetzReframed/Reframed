import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeBehaviorRegistration} from './native-behavior-registration.js';
import {NATIVE_AFFINITY_GOALS} from './native-behavior-options.js';
import {NATIVE_DEFAULT_GOAL_LIBRARY_ID} from './native-goals.js';
// Behavior Options > Affinity Goals (port addition, petz/pets/affinity.md): the port's goals for two buddies, one for
// each kind of pet (its row of NATIVE_AFFINITY_GOALS in native-behavior-options.js). Two pets are buddies when the
// pair each one has in force for the other is type 2 at level 0, the range Bond With Buddy's Filter 537950 asks.
// Each goal's descriptor is registered right after the game's own 107 (native-application-world-initialization.js, in
// the step of 50bc70), in the default library with a class id of the port's own, so the goal manager searches, scores,
// inserts and vetoes it like any other goal. A goal registered later (a toy's, a room's, the Pig module's) therefore
// has a registry index higher by the number of these goals than without them; no saved data holds a registry index.
// A goal is one entry below: its descriptor bytes 14..1b (those of the game's goal it is modelled on, with newborns and
// infants refused), the partner its Filter asks for (native-goal-candidate-filters.js, through the social wrapper and
// Pet+810 with the buddy range and the model's adult rule: 1 lets a pet of 50 or older and one of 30 or younger pass
// whatever they are to each other, 0 refuses such a pair), the priority it gives (null: Pet+810's 98), and its Execute
// (native-pet-goal-dispatch.js). A goal for another kind is one more entry here, a row in that catalog, and its Execute
// branch.
export const NATIVE_AFFINITY_GOAL_DEFINITIONS=Object.freeze({
 // Catz: two buddy cats groom each other through Groom Other's Execute 53fe00 (Pet+804 with the paired actions
 // 341/342), which the game keeps for courting cats (levels 2 to 3). The bytes are groomOther's; its priority is the
 // social filter's 98, which the partner's half needs to join.
 groomBuddy:Object.freeze({flags:Object.freeze([1,1,1,0,0,1,0,0]),partner:'cat',adultRule:1,rooting:false,priority:null}),
 // Pigz: a pig goes over to a pig buddy that is rooting (the Pig module's GoalRooting, or this goal) and roots beside
 // it (executeNativeRootTogetherTask below), at GoalRooting's usual priority 75.
 rootTogether:Object.freeze({flags:Object.freeze([0,0,1,0,0,0,0,0]),partner:'pig',adultRule:1,rooting:true,priority:75}),
 // Dogz: Play Chase With Buddy, Run Away Flirt's Execute 549120 and its Plan 75, with this goal's own registry index
 // where that Execute compares the buddy's goal with Run Away Flirt's (80). In role 1 the dog first gives its buddy
 // Chase Flirt (goal 13) through AddGoal 51b7c0, which asks no Filter, so Chase Flirt's courting range never refuses
 // it; then it runs off, and the buddy's Plan 14 chases it as it chases a runner of Run Away Flirt
 // (isNativeAffinityChaseRunner below). The bytes and the adult rule 0 are runawayFlirt's. Both pets are dogs by IsDog
 // (+18), which the Pig answers 0.
 playChaseWithBuddy:Object.freeze({flags:Object.freeze([1,0,1,0,0,0,0,0]),partner:'dog',adultRule:0,rooting:false,priority:null}),
 // Bunnyz: Nap With Buddy, Sleep Together's Execute 54bab0 and its Plan 81. The bunny that chose it settles somewhere
 // and sends its buddy event 37; the buddy's search answers it with this goal in role 0, because Pet+810 lets an event
 // of 24 to 37 choose the goal the sender is running (its own index), through this goal's Filter and the buddy range.
 // The bytes are sleepTogether's, with its adult rule 1. Both pets are the Bunny (its breed module).
 napWithBuddy:Object.freeze({flags:Object.freeze([0,0,1,0,0,0,0,0]),partner:'bunny',adultRule:1,rooting:false,priority:null}),
 // Horsez: Groom Withers With Buddy, Groom Other's Execute 53fe00 (paired actions 341/342), adult rule 1.
 groomWithersWithBuddy:Object.freeze({flags:Object.freeze([1,1,1,0,0,1,0,0]),partner:'horse',adultRule:1,rooting:false,priority:null}),
});
const BASE=Object.freeze({address:0x5b9cc0}),tables=new Map(),names=new Map(),labels=new Map();
for(const goal of NATIVE_AFFINITY_GOALS){const table=Object.freeze({affinityGoal:goal.name});tables.set(goal.name,table);names.set(table,goal.name);labels.set(goal.name,Object.freeze({text:goal.name}));}
export const isNativeAffinityGoalTable=table=>names.has(table);
export const nativeAffinityGoalName=table=>names.get(table)??null;
// Whether goal registry index id is Play Chase With Buddy: Plan 14 (native-plan-chase-flirt.js) treats its runner as a
// runner of Run Away Flirt (80). A read of the registry, nothing else.
export function isNativeAffinityChaseRunner(world,id){
 const descriptor=Number.isInteger(id)&&id>=0&&id<world.global66b0c4?world.global66b0c0?.[id]:null;
 return descriptor!==null&&descriptor!==undefined&&nativeAffinityGoalName(descriptor.field0)==='playChaseWithBuddy';
}
// The descriptor the registration copies (slot 8): the fields the game's goal constructor 51ae60 writes.
function source(goal){
 const definition=NATIVE_AFFINITY_GOAL_DEFINITIONS[goal.name],d={field0:tables.get(goal.name),field4:null,field8:-1,fieldc:-1,field10:-1,field1c:labels.get(goal.name),field20:-1,field24:NATIVE_DEFAULT_GOAL_LIBRARY_ID,field28:goal.id};
 definition.flags.forEach((value,i)=>{d['flag'+(0x14+i).toString(16)]=value;});return d;
}
function clone(world,from){
 const raw=world.allocateNativePetConstruction(44);if(raw===null||raw===0)return null;
 const memory=nativeRuntimeMemoryFor(raw);if(!memory)throw Error('Native Affinity goals require shared heap storage.');memory.bytes(raw).fill(0);
 const views=createNativeHeapRecordViews(memory,raw);for(const at of[0,4,0x1c])views.pointers.add(at);
 const d=views.record(0,44,{bytes:[0x14,0x15,0x16,0x17,0x18,0x19,0x1a,0x1b],words:[0x28]});
 d.field4=null;for(const at of[8,0xc,0x10,0x1c,0x20,0x24,0x28])d['field'+at.toString(16)]=from['field'+at.toString(16)];
 for(let at=0x14;at<0x1c;at++)d['flag'+at.toString(16)]=from['flag'+at.toString(16)];
 d.field0=from.field0;return d;
}
// Slot 0, also the registry's teardown (native-behavior-registry.js): the descriptor base, its library released, freed
// when the flag asks.
export function destroyNativeAffinityGoalDescriptor(world,d,flags){
 if(!names.has(d?.field0))throw Error('Native Affinity goal descriptor requires its table.');
 d.field0=BASE;const library=d.field4;if(library!==null&&library!==0){world.deleteRawMemoryLibrary(library,1);d.field4=null;}
 if(flags&1)world.freeNativePetConstruction(d);return d;
}
function invoke(world,d,slot,...args){
 if(!names.has(d?.field0))throw Error('Native Affinity goal descriptor requires its table.');
 if(slot===8)return clone(world,d);
 if(slot===0)return destroyNativeAffinityGoalDescriptor(world,d,args[0]);
 throw Error(`Native Affinity goal descriptor virtual ${slot} has no body.`);
}
// The goals' registry indices, in the catalog's order.
export function registerNativeAffinityGoals(world){
 if(typeof world.allocateNativePetConstruction!=='function')throw Error('Native Affinity goals require allocateNativePetConstruction.');
 const registration=createNativeBehaviorRegistration(world,(d,slot,...args)=>invoke(world,d,slot,...args));
 return NATIVE_AFFINITY_GOALS.map(goal=>registration.registerGoal(source(goal),null));
}
// Root Together's Execute. Phase 0: Plan 34 goToSprite to the buddy (the goal's second target) at the pig's own width
// (+3e04). Phase 1: the Pig module's rooting plan (its registry index, +4bdc of the pig) in mode 1, as GoalRooting
// 10004080 starts it in seven of ten choices: +3a0(5, 666), then the plan with argument 1, which roots where the pig
// stands once Pet+544 finds it on screen. Its second target is the Empty sprite, as GoalRooting's targets are. Status 3
// goes from phase 0 to phase 1, and after phase 1 ends the goal; status 4 ends it.
// services: the dispatcher's ownerVirtual(owner, table, slot, ...), managerVirtualTask(owner, slot, ...),
// assign(reference, target) and empty().
export function* executeNativeRootTogetherTask(pig,token,{ownerVirtual,managerVirtualTask,assign,empty}){
 const s=pig.execution,status=token.field34;
 if(status===4){token.field34=5;return;}
 if(status===3){if(token.field3c!==0){token.field34=5;return;}token.field3c=1;token.field34=0;yield* managerVirtualTask(pig,0x14);return;}
 if(status!==0)return;
 token.flag138=1;
 if(token.field3c===0){token.field44=34;token.field68=0;token.field6c=s.field3e04;token.field70=-1;return;}
 ownerVirtual(pig,s.field0,0x3a0,5,0x29a);token.field44=s.field4bdc;token.field68=1;token.field6c=0;token.field70=0;assign(token.field40.field18,empty());
}
