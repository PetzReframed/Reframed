import {createNativePlanFollowSprite} from '../../web/petz/native-plan-follow-sprite.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativePetEventDispatch} from '../../web/petz/native-pet-event-dispatch.js';
import {nativePetEventRow,createNativePetEventInsertion} from '../../web/petz/native-pet-event-insertion.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

test('original writable male cat cursor reactions execute connected native children and goal insertion',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,actor})=>{
 world.getNativePetCursorReactionStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeEmotionalGoalStackBytes=n=>new Uint8Array(n).fill(0xa5);
 assert.equal(world.executeNativePetCursorReaction501460,undefined);
 assert.equal(world.invokeNativePetEventDispatchVirtual,undefined);
 assert.equal(world.invokeNativePetUpdateGoalManagerVirtual,undefined);
 const cursor=world.global66a338;assert.ok(cursor?.execution);
 const raw=world.allocateNativePetConstruction(40),event=nativePetEventRow(raw),links=createNativeReferenceLink(world),api=createNativePetEventDispatch(world),before=heap.stackDiagnostics();
 constructNativeSpriteReference(event.field8);constructNativeSpriteReference(event.field18);links.assign(event.field8,cursor);links.assign(event.field18,cursor);
 const goals=()=>actor.execution.field3d50.field14.map(g=>({id:g.field4,status:g.field34,priority:g.field38,plan:g.field40.field4}));const prior=goals();event.field4=47;api.cursorReaction(actor,event,100);assert.deepEqual(heap.stackDiagnostics(),before);const after47=goals();context.diagnostic(JSON.stringify({prior,after47}));assert.ok(after47.some(g=>g.id===5||g.id===28),'real cursor reaction must publish Goal5 or28');
 event.field4=49;api.cursorReaction(actor,event,100);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(JSON.stringify({after49:goals(),cursorIdle:cursor.execution.field3cbc}));assert.deepEqual(goals(),after47);const follow=actor.execution.field3d50.field14.find(g=>g.field4===28);assert.ok(follow);createNativePetGoalDispatch(world).dispatchGoal(actor,28,follow);assert.equal(follow.field40.field4,29);assert.equal(follow.field40.field14,cursor);assert.equal(follow.field14,cursor);assert.equal(follow.flag139,1);assert.deepEqual(heap.stackDiagnostics(),before);const plan=follow.field40;createNativePlanFollowSprite(world).execute(actor,plan);assert.equal(plan.field34,1);plan.field38=0;createNativePlanFollowSprite(world).execute(actor,plan);assert.deepEqual(heap.stackDiagnostics(),before);for(const phase of [4,5,6]){plan.field38=phase;createNativePlanFollowSprite(world).execute(actor,plan);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(`actual cursor FollowSprite phase ${phase} completed`);}context.diagnostic('actual cursor FollowSprite initialization and locomotion phase completed');
 event.field4=50;api.cursorReaction(actor,event,100);const emotional=actor.execution.field3d50.field14.find(g=>g.field4===24);assert.ok(emotional);createNativePetGoalDispatch(world).dispatchGoal(actor,24,emotional);assert.equal(emotional.field40.field4,25);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic('actual cursor Event50 published Goal24 and Plan25');const emotionPlan=emotional.field40;createNativePetGoalDispatch(world).dispatchPlan(actor,emotionPlan);for(const phase of [0,4,8]){emotionPlan.field38=phase;createNativePetGoalDispatch(world).dispatchPlan(actor,emotionPlan);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(`actual emotional Plan25 phase ${phase} completed`);}
 createNativePetEventInsertion(world).destroy(event);world.freeNativePetConstruction(raw);
}}));
