import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {sendNativeVisitorHome,nativeVisitorGoingHome} from '../../web/petz/native-adoption-rehome.js';
import {createNativePetEndFloorPlay} from '../../web/petz/native-pet-end-floor-play.js';
import {createNativePetSleepAfterPetting} from '../../web/petz/native-pet-sleep-after-petting.js';
import {createNativePettingCleanup} from '../../web/petz/native-petting-cleanup.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';

// The automatic (stack) buffers production gives every native body (browser-native-application.js).
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));

// The end of a rehoming visit (a port addition, native-adoption-rehome.js) gives the visitor Goal 25
// EnterPetDoor at priority 99 once, as the original's emotion behaviour gives it to a pet leaving on its
// own. The original then loses it in ordinary play, and the port's own goal code here does the same:
// AddGoal (51b7c0) takes no goal under priority 100 from a sleeping pet (AreWeAsleep 57e4c0: GoalSleep 86
// on top with +28 = 1, as a long stroke leaves it, CanGoToSleepAfterPetting 4d6330); and once started the
// door goal is temporary (GoalEnterPetDoor::Execute 53cc30, +138), so putting the pet down after it was
// picked up, which turns goal processing on again (GoalManager +2c, SetGoalProcessing 51bf10), deletes it.
// Sent once, the goal is gone for good and the visitor stays; the visit's rule sends it again while the
// visitor has no Goal 25. A real pet of the saved Family Room world stands in for the visitor (the Case's
// Door is this room's); the rule's once-a-second check runs in the visit's own update (tick).
test('a visitor whose Goal 25 the original drops (asleep) or removes (put down) is sent again until it has it',context=>runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,afterLiveTicks:async({world,actor})=>{
 for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 const gm=actor.execution.field3d50,ids=()=>gm.field14.map(t=>t.field4),floor=createNativePetEndFloorPlay(world);
 assert.equal(nativeVisitorGoingHome(actor),false);
 // Goal processing on (GoalManager +2c, 51bf10), as for a visitor walking about; this world's pet starts with it off.
 floor.enable(gm,1,actor);assert.equal(gm.flag20,1);
 // A long stroke sends the visitor to sleep before its time is up: GoalSleep (86, +28 = 1) on top.
 runNativeSynchronousTask(createNativePetSleepAfterPetting(world).executeTask(actor,function*(){}));
 assert.equal(gm.field14[0].field4,86);assert.equal(gm.field14[0].field28,1);
 // The visit's send while it sleeps is dropped, and so is every later one until it wakes.
 const asleep=JSON.stringify(ids());
 for(let i=0;i<3;i++){sendNativeVisitorHome(world,actor);assert.equal(JSON.stringify(ids()),asleep,'asleep, AddGoal takes nothing under priority 100');assert.equal(nativeVisitorGoingHome(actor),false);}
 // It wakes up (GoalSleep ends: DeleteGoal 0); the next send is taken: Goal 25 on top, started at once
 // (AddGoal runs UpdateGoals for a new top goal), so temporary.
 createNativePettingCleanup(actor,world).deleteGoal(gm,0,false);actor.execution.flag4a74=0;
 sendNativeVisitorHome(world,actor);
 assert.equal(gm.field14[0].field4,25);assert.equal(gm.field14[0].field38,99);assert.equal(gm.field14[0].flag138,1,'the started door goal is temporary');
 assert.equal(nativeVisitorGoingHome(actor),true);
 // Picked up (State 9 turns goal processing off) and put down (on again): the temporary goal is deleted.
 floor.enable(gm,0,actor);floor.enable(gm,1,actor);
 assert.ok(!ids().includes(25),'put down, the visitor no longer has Goal 25');assert.equal(nativeVisitorGoingHome(actor),false);
 // The rule's next send gives it again.
 sendNativeVisitorHome(world,actor);assert.equal(gm.field14[0].field4,25);assert.equal(nativeVisitorGoingHome(actor),true);
 context.diagnostic(`goals after the last send: ${JSON.stringify(ids())}`);
}}));
