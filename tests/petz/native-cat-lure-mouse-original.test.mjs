import test from 'node:test';import assert from 'node:assert/strict';
import {observePlayerInteraction} from './native-player-interaction-fixture.js';
import {installOriginalScene} from './native-scene-travel-fixture.js';
import {createNativeHostToyInitialization} from '../../web/petz/native-host-toy-initialization.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {getNativeGoalRegistry} from '../../web/petz/native-behavior-registry.js';
import {isNativeLairTable} from '../../web/petz/native-family-room-lair.js';
import {createNativePetLureMouse} from '../../web/petz/native-pet-lure-mouse.js';

// A cat is given the lureMouse goal in the Back Yard. GoalLureMouse (5be614, execute 542b10) starts with Plan 49
// (lureMouse, 55ef50), whose phase 0 asks Pet +934 (57fb30) for a place for its bait: a random Lair of the room's
// list, Area +d0. Back Yard.env's table 6a20 holds an import thunk to Area::GetLairList 4ad550 (the vector at
// +680) in that slot, as every Area module does. The Back Yard's two Lairs (RealInitArea 100029e0) lie off the
// screen, at (-50,700) and (1100,275): +934 refuses a Lair whose floor point is outside the view, the plan fails
// and the goal ends. Before the room's +d0 was routed, the first update of the goal stopped the game here.
// Synthetic: the Cheese is placed by name (Host toy initialization), as a Case row would place it, and only the
// goal (with the Cheese as its first target, as its filter 5425c0 chooses it) is inserted into the cat's manager.
// The window is enlarged to 1024x768 first (Shell +2ac..+2b8).
const ansiName=value=>Uint8Array.from([...value].map(c=>c.charCodeAt(0)).concat(0));
test('Back Yard: a cat given the lureMouse goal asks the room for its Lairs; both lie off the screen and the goal ends',context=>observePlayerInteraction(context,async owners=>{
 const {world,heap,actor,step,shell}=owners,s=actor.execution;
 shell.flag3f0=1; // No Host Characters in Scene, as the other Back Yard observations set it
 const scene=await installOriginalScene(owners,'backYard',{toys:['Watering Can','Flowers','Stick','Cheese']});
 scene.travel();for(let n=0;n<10&&world.global66a810.field4.fieldc!==scene.room;n++)step(`go${n}`,{x:100,y:100},false);
 assert.equal(world.global66a810.field4.fieldc,scene.room,'Go To enters the Back Yard');assert.equal(s.field3b64,scene.room,'the cat comes along');
 Object.assign(shell.field2ac,{left:0,top:0,right:1024,bottom:768});shell.flag3ef=0;step('enlarge',{x:900,y:100},false);
 const lairs=heap.pointerWords(scene.room.field680).slice(0,scene.room.field684),rect=a=>[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c];
 assert.ok(lairs.every(l=>isNativeLairTable(l.execution.field0)));assert.deepEqual(lairs.map(rect),[[-50,700,-49,701],[1100,275,1101,276]],'the Back Yard has two Lairs, off the screen');
 const cheese=createNativeHostToyInitialization(world).initialize(scene.room,ansiName('Cheese'),0,{field0:500,field4:600});
 assert.equal(cheese.execution.field0.module.container,'Toyz/Cheese.toy');
 // Pet +934 by itself: it reads the room's list (no stop), draws one random number for the Lair and answers false.
 const random=world.nextRandom;let draws=0;world.nextRandom=(...args)=>{draws++;return random.apply(world,args);};
 const bait=rect(s.field4aec);assert.equal(createNativePetLureMouse(world).chooseLair(actor),0,'no Lair of the Back Yard is in view');assert.equal(draws,1);assert.deepEqual(rect(s.field4aec),bait,'the bait is not moved');world.nextRandom=random;
 const registry=getNativeGoalRegistry(world),lure=Array.from({length:registry.field4},(_,i)=>i).find(i=>registry.field0[i]?.field0?.address===0x5be614);assert.ok(lure!==undefined,'GoalLureMouse is registered');
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0);
 createNativeGoalTokens(actor,world).constructGoal(goal);goal.field4=lure;goal.field38=100;goal.field28=0;goal.field2c=0;goal.field30=-1;links.assign(goal.field8,cheese);links.assign(goal.field18,world.global66acf8);
 createNativeGoalInsertion(actor,world).addGoal(s.field3d50,goal);notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);
 const journal=[];let last='';
 for(let i=0;i<Number(process.env.LURE_UPDATES??30);i++){
  step(`lure${i}`,{x:900,y:100},false);
  const row=s.field3d50.field14.filter(g=>g.field4>0).map(g=>[g.field4,g.field40?.field4??null,g.field40?.field38??null]),key=JSON.stringify(row);
  if(key!==last){journal.push({i,goals:row,state:s.field3d04});last=key;}
 }
 context.diagnostic(JSON.stringify({lure,journal}));
 assert.ok(!s.field3d50.field14.some(g=>g.field4===lure),'the plan failed at its first phase and the goal ended');assert.deepEqual(rect(s.field4aec),bait,'the bait was never moved');
 assert.equal(cheese.execution.field3b64,scene.room,'the Cheese is still in the Back Yard');
}));
