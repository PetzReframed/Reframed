import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativePlanCursorAffection} from '../../web/petz/native-plan-cursor-affection.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';

test('original writable male cat cursor-affection plan executes actual native children',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,actor,descriptor,info})=>{
 world.getNativeCursorAffectionPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);
 assert.equal(world.invokeNativeCursorAffectionPlanOwnerVirtual,undefined);assert.equal(world.invokeNativeCursorAffectionPlanManagerVirtual,undefined);
 const raw=world.allocateNativePetConstruction(320),notifications=createNativePetGoalNotification(world),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);
 createNativeGoalTokens(actor,world).constructGoal(goal);goal.field4=3;goal.field38=75;links.assign(goal.field8,world.global66acf8);links.assign(goal.field18,world.global66acf8);
 createNativeGoalInsertion(actor,world).addGoal(actor.execution.field3d50,goal);notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);
 const live=actor.execution.field3d50.field14.find(g=>g.field4===3);assert.ok(live);createNativePetGoalDispatch(world).dispatchGoal(actor,3,live);const plan=live.field40;assert.equal(plan.field4,2);
 const before=heap.stackDiagnostics(),owner=actor.execution.field3b64;createNativePlanCursorAffection(world).execute(actor,plan);assert.deepEqual(heap.stackDiagnostics(),before);for(const phase of [0,2,4,5,8,9,10,12,20,22,16]){plan.field38=phase;createNativePlanCursorAffection(world).execute(actor,plan);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(`actual cursor-affection phase ${phase} completed`);}assert.equal(plan.field24,world.global66a338);assert.equal(actor.execution.field3b64,owner);context.diagnostic(JSON.stringify({goal:live.field4,plan:plan.field4,status:plan.field34,phase:plan.field38,selectedPeer:actor.execution.field4bac?.nativeKind??null}));
 // The callback executes explicit phases; it does not claim naturally selected interaction.
 // Persist the resulting live owner, then deserialize and retire independent native owners.
 createNativePetSaveSynchronization(world).synchronize(actor,1);
 const framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const baseline=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);
 assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 for(const [method,offset]of [['writeRelationships',0x5bb7c],['writeGenome',0x5bb88],['writeAncestry',0x5bbb4]]){const first=heap.readPointer(info,offset),second=heap.readPointer(loaded,offset);assert.notEqual(first,second);const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](first,a);createNativePetSaveWriting(world)[method](second,b);assert.deepEqual(a.copyBytes(),b.copyBytes(),method);}
 createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),baseline);assert.deepEqual(heap.stackDiagnostics(),before);
 context.diagnostic(`post-plan save/read/retire ${framed.bytes.length} bytes; native actor teardown and allocation-failure/retry follow in shared fixture`);
}}));
