import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
// Only the initial goal request is selected. Native manager ownership and
// ordinary world updates control every subsequent phase and interruption.
// This is not a natural goal-selection or numeric relationship-change test.
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
test('original male cat owned Goal52 progresses through ordinary world updates',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 world.getNativeLookAtLoverPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);
 world.getNativeRunawayFlirtPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeChaseFlirtPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativePetOppositeCornerStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativePetViewportReturnStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 world.getNativeWrestlingStateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeWrestleTransitionStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeCursorAffectionPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeAmbushPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeState21StackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 world.getNativePetTargetReactionStackBytes=n=>new Uint8Array(n).fill(0xa5);
 world.getNativeInvestigatePlanStackBytes=n=>new Uint8Array(n).fill(0xa5);
 world.getNativeCatFightInitiatorStateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeCatFightResponseStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeCatFightEndStateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 const update=createNativeWorldUpdate(world.getShlGlobals(),world);let readiness=0;while(readiness<100&&!castNativeStartupArea(actor.execution.field3b64,world)){update.update();readiness++;}assert.ok(castNativeStartupArea(actor.execution.field3b64,world));
 const registry=world.global66a810,peer=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a&&a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.ok(peer);
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),baseline=heap.stackDiagnostics();createNativeGoalTokens(actor,world).constructGoal(goal);
 goal.field4=52;goal.field38=100;goal.field28=1;goal.field2c=-1;goal.field30=-1;links.assign(goal.field8,world.global66acf8);links.assign(goal.field18,peer);createNativeGoalInsertion(actor,world).addGoal(actor.execution.field3d50,goal);notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);
 const owned=actor.execution.field3d50.field14[0];assert.equal(owned.field4,52);assert.equal(owned.field24,peer);assert.equal(owned.field28,1);assert.notEqual(owned,goal);
 const snapshot=a=>{const s=a.execution,g=s.field3d50.field14[0],p=g.field40;return{state:s.field3d04,action:s.field4b30,frame:s.field302c,event:s.field3068,goal:g.field4,status:g.field34,goalPhase:g.field3c,initiator:g.field28,plan:p.field4,phase:p.field38,planStatus:p.field34};},start=[actor.execution.field3e1c,peer.execution.field3e1c],journal=[];let frames=0,last='',reciprocalOwned=false;
 for(;frames<200;frames++){try{update.update();}catch(error){context.diagnostic(`owned look at lover failed after ${frames} complete world updates; readiness=${readiness}; journal=${JSON.stringify(journal)}`);throw error;}const row={actor:snapshot(actor),peer:snapshot(peer)},key=JSON.stringify(row);if(row.peer.goal===52){const counterpart=peer.execution.field3d50.field14[0];assert.equal(counterpart.field14,actor);assert.equal(counterpart.field24,actor);assert.deepEqual([counterpart.field28,counterpart.field2c,counterpart.field30],[0,0,0]);reciprocalOwned=true;}if(key!==last){journal.push({world:frames+1,...row});last=key;}assert.deepEqual(heap.stackDiagnostics(),baseline);}
 assert.equal(reciprocalOwned,true,'actual peer manager owns the native reciprocal goal');
 const advances=[actor.execution.field3e1c-start[0],peer.execution.field3e1c-start[1]];assert.ok(advances.every(n=>n>0));context.diagnostic(`owned look at lover ${frames} world updates, pet updates ${JSON.stringify(advances)}, readiness=${readiness}; journal=${JSON.stringify(journal)}`);
 assert.deepEqual(advances,[200,200]);assert.ok(journal.some(({actor:a})=>a.goal===52&&a.status===1&&a.plan===48&&a.planStatus===1),'manager-owned Goal52 activates actual Plan48');assert.ok(journal.some(({actor:a})=>a.goal===52&&a.event!==0),'original animation events progress under owned Goal52');
 assert.ok(journal.some(({actor:a,peer:p})=>a.goal===52&&a.plan===48&&a.initiator===1&&p.goal===52&&p.plan===48&&p.initiator===0&&p.planStatus===1),'native Plan48 creates active reciprocal Goal52/Plan48');
 const sync=journal.findIndex(({actor:a,peer:p})=>a.goal===52&&a.plan===48&&a.phase===9&&[1,27].includes(a.action)&&p.goal===52&&p.plan===48&&p.phase===1&&p.action===470);assert.ok(sync>=0,'native initiator executes shared-RNG synchronization action');assert.ok(journal.slice(sync+1).some(({actor:a,peer:p})=>a.goal===52&&a.plan===48&&a.phase===1&&a.action===470&&p.goal===52&&p.plan===48&&p.phase===1&&p.action===470),'native phase9 synchronization advances initiator to paired action470');
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('selected real manager-owned Goal52; ordinary paired looking decisions, independent save/reload and outer teardown; no natural selection or numeric-change claim');
}}));
