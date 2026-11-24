import test from 'node:test';
import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {HUNTER,LAZY,WORLD,POINTER,catMouseWorld,isMouse} from './native-cat-mouse-fixture.js';
import {createNativeCatMouseFood} from '../../web/petz/native-cat-mouse-food.js';
import {createNativePetStatePouncing} from '../../web/petz/native-pet-state-pouncing.js';
import {createNativePlanStalkAttackSprite} from '../../web/petz/native-plan-stalk-attack-sprite.js';
import {createNativePettingContact} from '../../web/petz/native-petting-contact.js';
import {createNativeMouseTarget} from '../../web/petz/native-mouse-target.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeRuntimeMemoryFor} from '../../web/shared/native-runtime-memory.js';
import {createNativePetBiorhythmUpdate} from '../../web/petz/native-pet-biorhythm-update.js';

// Cats eat mice (port addition, off by default) in a whole world: the Family
// Room with its two Lairs and the start-up Mice on the game's 1024 by 768
// screen, the pointer resting on the floor, and one cat the test adopts
// (native-cat-mouse-fixture.js). Each cat is set to Fullness 5 and knows the
// two Mice; the option is on.
//  - The cat above the threshold (a male Maine Coon set to Liveliness 95) must
//    take the eat goal (23) toward a Mouse and run the eat goal's own plan for
//    a cat, Plan 92: State 31 (stalk) and State 32 (pounce).
//  - The cat below it (a female Persian set to Liveliness 85) must be asked
//    about a Mouse and never take the eat goal toward one.
// In these Node worlds a natural catch is rare and was lost again (docs petz/pets/cats-eat-mice.md, Cats
// eat mice: a pounce is mostly replaced before its catch cue, and a catch whose
// pounce is replaced is dropped at the cat's next walk), so the catch is
// CONSTRUCTED and says so: with the eat goal on a Mouse that is out, the test makes the
// first call of State 32's catch cue (4f729e AttachSprite on ball 20) at each
// update where IsSafeToAttachSprite 4f7274 agrees with only its landing
// distance opened up, until AttachSprite's own rules let the cat take the
// Mouse (it refuses while only one of the two is on the shelf side); then the
// cue's second call (4f72ad SetUsed) and the jump Plan 92 makes after a catch
// under the eat goal (56ae86, phase 24). From there the game runs by itself:
// the cat may first chase the other Mouse with the caught one in its mouth;
// GoalEat::Execute then finds the Mouse held and eats it (Plan 23, State 24,
// State 36), and EventIngested 501f50 reaches the port's rule, which sends the
// Mouse home instead of deleting it. The chase can also cost the catch: the eat
// goal toward the other Mouse takes over and the walk after it drops the held
// one uneaten (StateLocomote 524b80 keeps only what is on ball 2 or 3). Social
// awareness (576cd0) reports a Mouse out of its hole every fifth update (event
// 20; it skips a sprite in state 1), and each report of the other Mouse puts a
// fresh eat goal of priority 99 toward it on top (AddGoal 51b7c0), 3 to 8
// updates into State 24. So the catch is made only while the other Mouse is in
// its hole. As in check_browser_cats_eat_mice.py, it is made again when the cat
// lets the Mouse go uneaten, at most four catches, all within the same 1,500
// updates of the game by itself.
// Every assert here compares numbers, strings or booleans. An actor or record
// handed to assert as an operand is inspected with its getters, 1000 levels
// deep, when the assert fails: that walks the whole world and never ends.
const NATURAL=Number(process.env.PETZ_CAT_MOUSE_HUNT_UPDATES??450);
function watch(owners,cat,counts){
 const {world,actor}=owners,food=createNativeCatMouseFood(world);
 world.isNativeCatMouseFood=(pet,sprite)=>{const answer=food.isMouseFoodFor(pet,sprite);if(pet===actor&&cat.mice.includes(sprite)){counts.asked++;if(answer)counts.yes++;}return answer;};
 world.takeNativeEatenMouseHome=sprite=>{const home=food.eaten(sprite);if(home)counts.meals.push(sprite);return home;};
 return ()=>{const state=actor.stateMachine.field4;for(const goal of cat.goals())if(goal.mouse){if(goal.goal===23){counts.eatMouse++;if(goal.plan===92)counts.eatPlan92++;}if(goal.plan===92)counts.stalkMouse++;}
  const top=cat.goals()[0];if(top?.mouse&&top.goal===23&&!counts.states.includes(state))counts.states.push(state);
  if(state===32&&counts.last!==32)counts.pounces++;counts.last=state;if(isMouse(cat.held())&&!counts.caught)counts.caught=true;};
}
const fresh=()=>({asked:0,yes:0,meals:[],eatMouse:0,eatPlan92:0,stalkMouse:0,states:[],pounces:0,last:0,caught:false});

test('a hungry cat at Liveliness 95 hunts the Mouse for food; from the catch on (constructed) it eats it and the Mouse goes home',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,step,actor,s}=owners,cat=catMouseWorld(owners),counts=fresh();
 cat.prepare({liveliness:95});world.nativeCatsEatMice=true;const sample=watch(owners,cat,counts);
 let update=0;const run=(n,until=()=>false)=>{for(let i=0;i<n&&!until();i++,update++){step(`u${update}`,POINTER,false);sample();}};
 run(NATURAL,()=>counts.meals.length>0);
 context.diagnostic('natural run: '+JSON.stringify({updates:update,asked:counts.asked,yes:counts.yes,eatGoalWithMouse:counts.eatMouse,underPlan92:counts.eatPlan92,statesUnderEatGoal:counts.states,pounces:counts.pounces,caught:counts.caught,meals:counts.meals.length}));
 assert.ok(counts.asked>0&&counts.yes===counts.asked,'the food gates accept the Mouse for this cat every time they are asked');
 assert.ok(counts.eatMouse>0,'the eat goal holds a Mouse');assert.ok(counts.eatPlan92>0,'under Plan 92, the eat goal\'s plan for a cat');
 assert.ok(counts.states.includes(31),'State 31, stalking');assert.ok(counts.states.includes(32)&&counts.pounces>0,'State 32, the pounce');
 // CONSTRUCTED CATCH. The eat goal on top with Plan 92 toward a Mouse that IsSafeToAttachSprite accepts at any distance; AttachSprite decides.
 const pouncing=createNativePetStatePouncing(world),ball=()=>createNativePettingContact(actor,world).getModelBall(20);
 const inHole=m=>m.execution.field3d00.field4===1; // GlobalMouseStateMachine::GetCurState, as social awareness reads it
 const ready=()=>{const top=cat.goals()[0];return top?.goal===23&&top.plan===92&&top.mouse&&top.phase<16&&!cat.held()&&cat.mice.every(m=>m===top.target||inHole(m))&&Number(pouncing.invoke(actor,s.field0,0x38c,top.target,ball(),100000))!==0;};
 let constructed=0,tries=0;const attempt=()=>{
  if(!ready())return false;const top=s.field3d50.field14.find(g=>g.field4>0),mouse=top.field8.fieldc,plan=top.field40,table=s.field0;tries++;
  pouncing.invoke(actor,table,0x394,mouse,ball(),0,-1,0,1,0);if(cat.held()!==mouse)return false; // 4f729e; refused: try again at a later update
  pouncing.invoke(mouse,mouse.execution.field0,0x274,actor); // 4f72ad
  const manager=s.field3d50;createNativePlanStalkAttackSprite(world).managerVirtual(actor,manager,manager.field0,0x68,plan,24); // 56ae86: +68(plan, 0x18)
  constructed++;return true;};
 // The game by itself, to the meal; a run stops early when the cat holds no Mouse, and the next round constructs
 // the catch again. Fullness rises in State 36's eat cue, one update before EventIngested: the lowest of the last
 // four updates is the value before it.
 const seen=[],recent=[];let left=1500;
 for(let round=0;round<4&&counts.meals.length===0&&left>0;round++){
  if(!isMouse(cat.held())){const before=constructed;run(600,attempt);context.diagnostic(`constructed catch at update ${update}: ${constructed>before}, AttachSprite asked ${tries} times, the Mice in states ${cat.mice.map(m=>m.execution.field3d00.field4).join(' and ')}`);
   assert.ok(constructed>before&&isMouse(cat.held()),"the catch: the Mouse is on the cat's ball 20");}
  const from=update;run(left,()=>{if(counts.meals.length>0||!isMouse(cat.held()))return true;const top=cat.goals()[0],key=top?`${top.goal}/${top.plan}:${top.phase}/${actor.stateMachine.field4}`:'none';if(seen.at(-1)!==key)seen.push(key);recent.push(cat.fullness());if(recent.length>4)recent.shift();return false;});left-=update-from;
 }
 context.diagnostic(`the game by itself ended at update ${update} with ${counts.meals.length} meal(s) after ${constructed} constructed catches; goal/plan:phase/state before it: `+seen.slice(-12).join(' '));
 assert.equal(counts.meals.length,1,'the Mouse is eaten');
 const mouse=counts.meals[0],m=mouse.execution,fullness=Math.min(...recent);
 assert.ok(seen.some(k=>k.startsWith('23/23:')&&k.endsWith('/24')),'Plan 23 takes what is held to the mouth (State 24)');assert.ok(seen.some(k=>k.startsWith('23/23:')&&k.endsWith('/36')),'State 36, eating');
 assert.ok(cat.fullness()>=fullness+3&&cat.fullness()<=fullness+6,`Fullness rose by 3 to 6 (PetJustAteSomething 4fe890): ${fullness} to ${cat.fullness()}`);
 // The Mouse went home: not deleted, still one of five, in state 1 inside its home Lair's Host, held by nobody.
 assert.equal(cat.scene().filter(isMouse).length,5,'five MouseSprites still');assert.equal(Number(m.flag1c8)&255,0,'not marked for deletion');
 assert.equal(m.field3d48.field4,1,'outer state 1, in its hole');assert.ok(!cat.held()&&!s.field32fc,'the cat holds nothing');assert.ok((m.field3c38??null)===null,'nothing holds the Mouse');
 const hosts=createNativeMouseTarget(world).hosts();assert.equal(hosts.field4,2,'the Family Room has its two Lairs');assert.ok(m.field3d60>=0&&m.field3d60<2,'its home Lair is one of them');
 const lair=nativeRuntimeMemoryFor(hosts.field0).pointerWords(hosts.field0)[m.field3d60],home=()=>m.field3b64===lair.execution.field3430;
 assert.ok(home(),"inside its home Lair's Host");
 // The Mouse's own biorhythm 1 (+3d4c, 44 bytes each), read through its +c as the Mouse's states read it.
 const fear=()=>{const views=createNativeHeapRecordViews(heap,heap.readPointer(mouse,0x3d4c));views.pointers.add(44);const trait=views.record(44,44);return createNativePetBiorhythmUpdate(world).traitVirtual(trait,trait.field0,0xc);};
 context.diagnostic(`fear after the meal: ${fear()}`);assert.ok(fear()>=50,'its fear keeps it in (4caeb0: 50 or more)');
 // The game goes on: the cat's goals about the eaten Mouse end, the other Mouse still reads its partner (+45c), and the eaten one stays in its hole.
 const before=update;run(300);assert.equal(update-before,300);assert.equal(m.field3d04,1,'embedded state 1, waiting in its hole');assert.ok(home(),"still inside its home Lair's Host");
 assert.equal(counts.meals.length,1);assert.equal(cat.scene().filter(isMouse).length,5);assert.ok(!cat.held(),'the cat holds nothing at the end');
 context.diagnostic(JSON.stringify({constructed,fullness:[fullness,cat.fullness()],fear:fear(),updates:update}));
},{...WORLD,primaryPet:HUNTER}));

test('a hungry cat at Liveliness 85 is asked and never takes the eat goal toward the Mouse',context=>observePlayerInteraction(context,async owners=>{
 const {world,step}=owners,cat=catMouseWorld(owners),counts=fresh();
 cat.prepare({liveliness:85});world.nativeCatsEatMice=true;const sample=watch(owners,cat,counts);
 for(let update=0;update<NATURAL;update++){step(`u${update}`,POINTER,false);sample();}
 context.diagnostic(JSON.stringify({asked:counts.asked,yes:counts.yes,eatGoalWithMouse:counts.eatMouse,plan92TowardMouse:counts.stalkMouse,pounces:counts.pounces,fullness:cat.fullness()}));
 assert.ok(counts.asked>0,'the food gates were asked about a Mouse');assert.equal(counts.yes,0,'and refused it every time');
 assert.equal(counts.eatMouse,0,'the eat goal never holds a Mouse');assert.equal(counts.meals.length,0);assert.equal(cat.scene().filter(isMouse).length,5);
},{...WORLD,primaryPet:LAZY}));
