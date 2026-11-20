import test from 'node:test';import assert from 'node:assert/strict';
import {composedFixture} from './native-mating-continuation-fixture.js';
import {createNativePetStateDispatch} from '../../web/petz/native-pet-state-dispatch.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
// Selected control composition: genuine cleanup/manager/Plan52/State72/Mate;
// frame gate and cursor/fuzz services are isolated fixture boundaries.
for(const failure of[false,true])test('AfterPetting cleanup resumes real queued Mate '+(failure?'with native unwind':'through durable commit'),()=>{
 const f=composedFixture(),prefix=[];Object.assign(f.plan,{field38:45,field4c:-1,field44:0,field48:0,field3c:0,field40:0});
 const goal={field4:56,field34:1,field38:10,flag138:0,field40:f.plan},gm=f.s.field3d50;Object.assign(gm,{field10:f.mother,field14:[goal,...Array.from({length:9},()=>({field4:-1}))],flag20:1});
 Object.assign(f.s,{flag496c:0,flag4a74:0,flag4a7c:0,field338c:0});f.mother.stateMachine.field4=54;
 let pops=0,saves=0;Object.assign(f.world,{getPettingCursorManager:()=>({field128:0}),clearPettingFuzz:()=>prefix.push('clear'),getIsNewborn:()=>0,resetEyelids:()=>prefix.push('eyes'),lookForward:()=>prefix.push('forward'),popPetScript:(a,out)=>{pops++;out.value=1;return false;},dispatchPettingPlanTask:(a,p)=>createNativePetGoalDispatch(f.world).dispatchPlanTask(a,p),saveNativeMatingPet:function*(){saves++;yield{kind:'durable-save'};if(failure)throw{nativeCode:5};return 1;}});
 const task=createNativePetStateDispatch(f.world).dispatchTask(f.mother,f.mother.stateMachine,0,0);assert.equal(task.next().value.kind,'durable-save');assert.equal(f.plan.field38,44);assert.equal(f.h.stackDiagnostics().frames,3);assert.equal(pops,1);const before=prefix.slice();
 if(failure)assert.throws(()=>task.next(),e=>e.nativeCode===19);else assert.equal(task.next().done,true);assert.equal(saves,1);assert.equal(pops,1);assert.deepEqual(prefix,before);assert.equal(f.h.stackDiagnostics().frames,0);assert.equal(f.events.filter(e=>e[0]==='hart').length,failure?0:1);
});
