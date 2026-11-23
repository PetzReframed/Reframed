// Behavior Options (port addition), the second test: a goal the game starts itself that the player cleared is
// refused in GoalManager::AddGoal 51b7c0, beside the original's own "priority 0" return. No original file is read.
// The manager, its ten slots and the tokens are the real ones; the pet is a stand-in of a base class (CatSprite
// 5b88c0, DogSprite 5b92d8); the registry is the EXE's registration order with each goal's class id.
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import {createNativeGoalTokens,createNativeInteractionTokens} from '../../web/petz/native-petting-cleanup.js';
import {NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {NATIVE_BEHAVIOR_GOALS,NATIVE_BEHAVIOR_SPECIES,nativeBehaviorGoals,nativeBehaviorVeto,nativeGoalStartVetoed} from '../../web/petz/native-behavior-options.js';
import {NATIVE_DEFAULT_GOAL_CODES,NATIVE_DEFAULT_GOAL_LIBRARY_ID} from '../../web/petz/native-goals.js';

const CAT=0x5b88c0,DOG=0x5b92d8;
// Registry indices (the goal number a GoalToken carries) of the goals used here.
const index=classId=>NATIVE_DEFAULT_GOAL_CODES.indexOf(classId);
const PAINTED=index(20069),CLOTHED=index(20019),ACT_NEGLECTED=index(20001),SPRAYED=index(20094),MATE=index(20058),SS_IDLE=index(20097);
function reference(){const ref={field0:NATIVE_SPRITE_REFERENCE_LINK_VTABLE,fieldc:null};ref.field4=ref;ref.field8=ref;return ref;}
function fixture(table=CAT,{extra=[]}={}){
 const events=[],actor={execution:{field0:{address:table},field3ce4:0,field3b7c:reference(),field3b8c:77,field3ef8:reference(),field3ef4:null}};
 const registry=[...NATIVE_DEFAULT_GOAL_CODES,...extra].map(code=>({field24:NATIVE_DEFAULT_GOAL_LIBRARY_ID,field28:code,flag16:0}));
 const world={allocateNativePetConstruction(bytes){return bytes===0||bytes===0xc80?[]:{};},nextUnixTime(){events.push('time');return 123;},resolveReferenceLinkHead(target){return target.head;},printPettingGoals(){events.push('print');},
  global66b0c0:registry,global66b0c4:registry.length};
 const managers=createNativePetManagers(actor,world),gm={};managers.constructGoalManager(gm);managers.initGoalManager(gm);actor.execution.field3d50=gm;events.length=0;
 const tokens=createNativeGoalTokens(actor,world),interaction=createNativeInteractionTokens(world);
 const make=(id,priority=99)=>{const token=tokens.constructGoal({});token.field4=id;token.field38=priority;token.field28=3;token.field2c=4;token.field30=5;interaction.links.assign(token.field8,null);interaction.links.assign(token.field18,null);return token;};
 const add=input=>createNativeGoalInsertion(actor,world).addGoal(gm,input);
 const state=()=>({slots:Array.from({length:10},(_,i)=>[gm.field14[i].field4,gm.field14[i].field38,gm.field14[i].field28]),events:[...events],interrupted:actor.execution.field3b8c});
 return{actor,world,gm,make,add,state,events};
}

test('the game-started goals offered are five, on every tab, in a group of their own, and each is a goal no search chooses',()=>{
 const started=NATIVE_BEHAVIOR_GOALS.filter(goal=>goal.group==='started');
 assert.deepEqual(started.map(goal=>[goal.id,goal.label,goal.locked]),[[20001,'Act Neglected',false],[20009,'Bring Toy In Shame',false],[20019,'Clothed',false],[20049,'Investigate Sprite',false],[20069,'Painted',false]]);
 for(const goal of started){assert.deepEqual(goal.species,NATIVE_BEHAVIOR_SPECIES,goal.name);assert.ok(index(goal.id)>=0,goal.name);}
 for(const species of NATIVE_BEHAVIOR_SPECIES)assert.deepEqual(nativeBehaviorGoals(species).filter(goal=>goal.group==='started').map(goal=>goal.id),[20001,20009,20019,20049,20069],species);
 // A game-started goal that is not offered cannot be cleared: sprayed, carryPet, enterPetDoor, pause, metascript.
 for(const id of [20094,20011,20027,20070,20059])assert.equal(nativeBehaviorVeto(Object.fromEntries(NATIVE_BEHAVIOR_SPECIES.map(species=>[species,[id]]))),null,String(id));
});
test('no veto, a null veto, an empty one and a veto of another kind give the same AddGoal: same slots, same calls',()=>{
 const run=prepare=>{const f=fixture();prepare(f.world);f.add(f.make(SS_IDLE,50));f.add(f.make(PAINTED,99));f.add(f.make(CLOTHED,98));return f.state();};
 const plain=run(w=>{assert.equal('nativeBehaviorVeto' in w,false);});
 assert.deepEqual(plain.slots.slice(0,4).map(s=>s[0]),[PAINTED,CLOTHED,SS_IDLE,-1]);
 assert.deepEqual(run(w=>{w.nativeBehaviorVeto=null;}),plain,'null');
 assert.deepEqual(run(w=>{w.nativeBehaviorVeto=nativeBehaviorVeto({dogz:[],catz:[],pigz:[],bunnyz:[]});}),plain,'empty');
 assert.deepEqual(run(w=>{w.nativeBehaviorVeto=nativeBehaviorVeto({dogz:[20069,20019],pigz:[20069],bunnyz:[20019]});assert.notEqual(w.nativeBehaviorVeto,null);}),plain,'the same goals cleared for the other kinds: a cat is not touched');
 // With nothing cleared the test is one read of the world property an accepted AddGoal, and the registry is not read.
 const f=fixture();let reads=0;Object.defineProperty(f.world,'nativeBehaviorVeto',{get(){reads++;return null;}});
 Object.defineProperty(f.world,'global66b0c0',{get(){assert.fail('the registry is not read while nothing is cleared');}});
 f.add(f.make(PAINTED,99));assert.equal(reads,1);assert.equal(f.gm.field14[0].field4,PAINTED);
});
test('a cleared game-started goal is refused as a priority-0 one is: no slot, no interruption, and the pet takes the next goal as before',()=>{
 const untouched=fixture().state(),f=fixture();f.world.nativeBehaviorVeto=nativeBehaviorVeto({catz:[20069]});
 assert.equal(f.add(f.make(PAINTED,99)),undefined);assert.deepEqual(f.state(),untouched,'nothing was written or called');
 assert.equal(f.actor.execution.field3b8c,77,'the pet\'s current doing is not interrupted');
 // The pet carries on: another goal goes in as it always did, and a later Painted is still refused behind it.
 f.add(f.make(CLOTHED,98));assert.equal(f.gm.field14[0].field4,CLOTHED);f.add(f.make(PAINTED,100));assert.deepEqual(f.state().slots.slice(0,2).map(s=>s[0]),[CLOTHED,-1]);
 // Ticked again (the veto gone): it is started as before.
 f.world.nativeBehaviorVeto=null;f.add(f.make(PAINTED,99));assert.equal(f.gm.field14[0].field4,PAINTED);
 // The original's own refusals come first and do not ask: a priority-0 goal returns before the property is read.
 const g=fixture();let reads=0;Object.defineProperty(g.world,'nativeBehaviorVeto',{get(){reads++;return nativeBehaviorVeto({catz:[20069]});}});
 const zero=g.make(PAINTED,0);g.add(zero);assert.equal(reads,0);assert.equal(g.gm.field14[0].field4,-1);
});
test('the veto is by the kind of the pet whose goal it is: a dog beside a cat keeps its reaction',()=>{
 const veto=nativeBehaviorVeto({catz:[20001,20019]});
 const cat=fixture(CAT),dog=fixture(DOG);cat.world.nativeBehaviorVeto=veto;dog.world.nativeBehaviorVeto=veto;
 for(const id of [ACT_NEGLECTED,CLOTHED]){cat.add(cat.make(id,99));dog.add(dog.make(id,99));}
 assert.deepEqual(cat.state().slots.map(s=>s[0]),Array(10).fill(-1));
 assert.deepEqual(dog.state().slots.slice(0,3).map(s=>s[0]),[CLOTHED,ACT_NEGLECTED,-1]);
 // A cat's other reactions are its own boxes.
 cat.add(cat.make(PAINTED,99));assert.equal(cat.gm.field14[0].field4,PAINTED);
});
test('AddGoal never refuses a goal a search can choose, a goal of a toy or room, or a game-started goal that is not offered',()=>{
 // mate cleared for cats: no cat starts it by itself (the search), but a partner's half handed to AddGoal arrives.
 const f=fixture(CAT,{extra:[20114]}),room=NATIVE_DEFAULT_GOAL_CODES.length;f.world.nativeBehaviorVeto=nativeBehaviorVeto({catz:[20058,20114,20047,20006]});assert.notEqual(f.world.nativeBehaviorVeto,null);
 f.add(f.make(MATE,90));assert.equal(f.gm.field14[0].field4,MATE,'the partner half of a paired goal');
 f.add(f.make(room,91));assert.equal(f.gm.field14[0].field4,room,'a room\'s goal handed over directly');
 // inBasket 45 and beOnLedge 5 from the dropped states (priority 100): a pet the player put there still gets them.
 f.add(f.make(45,100));assert.equal(f.gm.field14[0].field4,45);f.add(f.make(5,100));assert.equal(f.gm.field14[0].field4,5);
 f.add(f.make(SPRAYED,100));assert.equal(f.gm.field14[0].field4,SPRAYED,'sprayed is not offered, so it is always started');
 // A goal number outside the registry is not looked up and is not refused here (the original goes on with it).
 const g=fixture();g.world.nativeBehaviorVeto=nativeBehaviorVeto({catz:[20069]});g.add(g.make(500,99));assert.equal(g.gm.field14[0].field4,500);
 assert.equal(nativeGoalStartVetoed(g.world.nativeBehaviorVeto,g.world,g.actor,-1),false);assert.equal(nativeGoalStartVetoed(g.world.nativeBehaviorVeto,g.world,g.actor,PAINTED),true);
 // A sprite that is no cat or dog kind (the base PetSprite 5b7e28) has no tab and is never refused.
 const base=fixture(0x5b7e28);base.world.nativeBehaviorVeto=nativeBehaviorVeto({catz:[20069],dogz:[20069],pigz:[20069],bunnyz:[20069]});base.add(base.make(PAINTED,99));assert.equal(base.gm.field14[0].field4,PAINTED);
});
