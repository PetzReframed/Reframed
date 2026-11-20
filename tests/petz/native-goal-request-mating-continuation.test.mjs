import {createNativePetEmotions,createNativeEmotionManager} from '../../web/petz/native-pet-emotions.js';
import {createNativeGoalEmotionalExecution} from '../../web/petz/native-goal-emotional-execution.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {composedFixture} from './native-mating-continuation-fixture.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeGoalManagerRequest} from '../../web/petz/native-goal-manager-request.js';
import {createNativeGoalManagerCandidates,nativeGoalRequestRow} from '../../web/petz/native-goal-manager-candidates.js';
import {createNativePetBiorhythmGoals} from '../../web/petz/native-pet-biorhythm-goals.js';
for(const entry of ['request','biorhythm','emotion'])for(const fail of[false,true])test(entry+' actual selection/insertion retains caller across queued Mate '+(fail?'failure':'success'),()=>{
 const f=composedFixture(),w=f.world,a=f.mother,s=a.execution,make=()=>createNativePetManagers(a,w).constructGoalManager(w.allocateNativePetConstruction(0x174)),gm=make();gm.field10=a;gm.flag20=1;s.field3d50=gm;s.field338c=0;s.field3ce4=0;
 const head=constructNativeSpriteReference({});Object.defineProperty(f.father,'field130',{value:{field4:0},configurable:true});w.resolveReferenceLinkHead=()=>head;
 Object.assign(gm.field14[0],{field4:56,field34:2,field38:90});Object.assign(gm.field14[0].field40,{field4:52,field34:2,field38:44,field4c:-1,field28:1});createNativeReferenceLink(w).assign(gm.field14[0].field40.field18,f.father);
 let gates=0;w.invokeNativeNestingGoalVirtual=(_a,_t,slot)=>{assert.equal(slot,0x35c);gates++;return 1;};w.getPettingGoalTime=()=>1;w.maybeAddPettingPauseGoal=()=>false;const dispatch=createNativePetGoalDispatch(w);w.dispatchPettingGoalTask=(actor,id,g)=>dispatch.dispatchGoalTask(actor,id,g);w.dispatchPettingPlanTask=(actor,p)=>dispatch.dispatchPlanTask(actor,p);

 w.getNativeGoalManagerSelectionStackBytes=n=>new Uint8Array(n);w.getNativeGoalManagerRequestStackBytes=n=>new Uint8Array(n);w.getNativePetBiorhythmGoalsStackBytes=n=>new Uint8Array(n);
 let enumerations=0,draws=0;w.invokeNativeGoalRequestOwnerVirtual=()=>null;w.nextRandom=()=>{draws++;return 0;};w.enumerateNativeGoalManagerCandidates=(m)=>{enumerations++;const rows=w.allocateNativePetConstruction(60);createNativeGoalManagerCandidates(w).constructRows(rows,0,1);m.field4=rows;m.field8=1;m.fieldc=1;Object.assign(nativeGoalRequestRow(rows,0),{field4:62,field34:1,field38:100,field28:-1,field2c:-1,field30:-1});};
 if(fail)w.saveNativeMatingPet=function*(){yield {kind:'durable-save'};throw {nativeCode:5};};
 w.global66acf8=null;w.getShell=()=>({flag2b:0,field274:1});s.field4900=65535;s.field4b64.field1c=100;w.invokeNativeBiorhythmVirtual=(_a,_t,slot)=>slot===0x908?null:0;
 let emotions,emotionManager,emotionToken;if(entry==='emotion'){Object.defineProperty(a,'field130',{value:{field4:0},configurable:true});emotions=createNativePetEmotions(a,w);emotionManager=createNativeEmotionManager();emotions.initEmotions(emotionManager);emotionManager.field10=1;emotionToken=emotionManager.field4[0];Object.assign(emotionToken,{field4:5,field2c:90});emotionToken.field8.fieldc=a;emotionToken.field18.fieldc=a;s.field3ecc=0;w.getPetEmotionTime=()=>100;w.checkNativeGoalRequestRelationship5300d0=()=>true;}
 const op=entry==='emotion'?emotions.updateEmotionsTask(emotionManager):entry==='request'?createNativeGoalManagerRequest(w).requestTask(gm,3,-1,null,null,0):createNativePetBiorhythmGoals(w).updateTask(a);
 assert.equal(op.next().value.kind,'durable-save');assert.equal(gates,1);assert.equal(gm.field14[0].field4,56);assert.equal(enumerations,1);assert.ok(draws>0);const drawsAtSave=draws;assert.equal(f.h.stackDiagnostics().frames,entry==='biorhythm'||entry==='emotion'?5:4);if(emotionToken)assert.equal(emotionToken.field2c,90);
 if(fail)assert.throws(()=>op.next(),e=>e.nativeCode===19);else assert.equal(op.next().done,true);
 assert.equal(gates,1);assert.equal(enumerations,1);if(fail)assert.equal(draws,drawsAtSave);else assert.ok(draws>=drawsAtSave);assert.equal(f.h.stackDiagnostics().frames,0);assert.equal(f.events.filter(x=>x[0]==='hart').length,fail?0:1);if(emotionToken)assert.equal(emotionToken.field2c,fail?90:89);
});

for(const fail of[false,true])test('Emotional followup default insertion resumes queued Mate '+(fail?'failure':'success'),()=>{
 const f=composedFixture(),w=f.world,a=f.mother,s=a.execution,make=()=>createNativePetManagers(a,w).constructGoalManager(w.allocateNativePetConstruction(0x174)),gm=make(),input=make().field14[0];gm.field10=a;gm.flag20=1;s.field3d50=gm;s.field338c=0;s.field3ce4=0;
 const head=constructNativeSpriteReference({});Object.defineProperty(f.father,'field130',{value:{field4:0},configurable:true});w.resolveReferenceLinkHead=()=>head;
 Object.assign(gm.field14[0],{field4:56,field34:2,field38:90});Object.assign(gm.field14[0].field40,{field4:52,field34:2,field38:44,field4c:-1,field28:1});createNativeReferenceLink(w).assign(gm.field14[0].field40.field18,f.father);
 Object.assign(input,{field4:62,field38:100});let gates=0;w.invokeNativeNestingGoalVirtual=(_a,_t,slot)=>{assert.equal(slot,0x35c);gates++;return 1;};w.getPettingGoalTime=()=>1;w.maybeAddPettingPauseGoal=()=>false;const dispatch=createNativePetGoalDispatch(w);w.dispatchPettingGoalTask=(actor,id,g)=>dispatch.dispatchGoalTask(actor,id,g);w.dispatchPettingPlanTask=(actor,p)=>dispatch.dispatchPlanTask(actor,p);

 Object.assign(input,{field34:3,field28:62,field38:100});w.global66acf8=null;w.getNativeEmotionalGoalStackBytes=n=>new Uint8Array(n);w.invokeNativeEmotionalGoalVirtual=()=>0;
 if(fail)w.saveNativeMatingPet=function*(){yield {kind:'durable-save'};throw {nativeCode:5};};const task=createNativeGoalEmotionalExecution(w).executeTask(a,input);assert.equal(task.next().value.kind,'durable-save');assert.equal(input.field34,5);assert.equal(gates,1);assert.equal(gm.field14[0].field4,56);assert.equal(f.h.stackDiagnostics().frames,4);if(fail)assert.throws(()=>task.next(),e=>e.nativeCode===19);else assert.equal(task.next().done,true);assert.equal(gates,1);assert.equal(f.h.stackDiagnostics().frames,0);
});
