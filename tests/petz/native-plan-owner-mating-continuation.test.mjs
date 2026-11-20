import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativePlanGoToSprite} from '../../web/petz/native-plan-go-to-sprite.js';
import {createNativePlanEnterPetDoor} from '../../web/petz/native-plan-enter-pet-door.js';
import {createNativePlanStalkAttackSprite} from '../../web/petz/native-plan-stalk-attack-sprite.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import {composedFixture} from './native-mating-continuation-fixture.js';
import {createNativePetMating} from '../../web/petz/native-pet-mating.js';
import {createNativePlanCatMoment} from '../../web/petz/native-plan-cat-moment.js';
import {createNativePlanAmbushPet} from '../../web/petz/native-plan-ambush-pet.js';
import {createNativePlanBringSpriteToSprite} from '../../web/petz/native-plan-bring-sprite-to-sprite.js';
import {createNativePlanSocialApproach} from '../../web/petz/native-plan-social-approach.js';
import {createNativePlanSwatSprite} from '../../web/petz/native-plan-swat-sprite.js';
import {createNativePlanMarkTerritory} from '../../web/petz/native-plan-mark-territory.js';
const cases=[['CatMoment',createNativePlanCatMoment,'invokeNativeCatMomentPlanOwnerVirtual',0,0x668,0],['Ambush',createNativePlanAmbushPet,'invokeNativeAmbushPlanVirtual',12,0x6e0,1],['BringSprite',createNativePlanBringSpriteToSprite,'invokeNativeBringSpritePlanVirtual',12,0x720,0],['SocialApproach',createNativePlanSocialApproach,'invokeNativeSocialApproachVirtual',4,0x720,1],['Swat',createNativePlanSwatSprite,'invokeNativeSwatPlanOwnerVirtual',4,0x70c,1],['MarkTerritory',createNativePlanMarkTerritory,'invokeNativeMarkTerritoryOwnerVirtual',8,0x6e0,1]];
for(const[name,factory,hook,phase,slot,frames]of cases)for(const fail of[false,true])test(name+' action callback retains caller across actual Mate '+(fail?'native failure':'save'),()=>{
 const f=composedFixture(),w=f.world,a=f.mother,p=name==='MarkTerritory'?createNativePetManagers(a,w).constructGoalManager(w.allocateNativePetConstruction(0x174)).field14[0].field40:f.plan;Object.assign(p,{field34:1,field38:phase});let actions=0;const captured=a.execution.field0;
 for(const service of['getNativeAmbushPlanStackBytes','getNativeSocialApproachStackBytes','getNativeSwatPlanStackBytes'])w[service]=n=>new Uint8Array(n);
 w[hook]=(actor,table,s,...args)=>{if(s===0x318){args[0].field0=1;args[0].field4=2;return args[0];}if(s!==slot)return 0;assert.equal(actor,a);assert.equal(table,captured);actions++;return createNativePetMating(w).mate(a,f.father);};
 if(fail)w.saveNativeMatingPet=function*(){yield {kind:'durable-save'};throw {nativeCode:5};};
 const task=factory(w).executeTask(a,p);assert.equal(task.next().value.kind,'durable-save');assert.equal(actions,1);assert.equal(f.h.stackDiagnostics().frames,frames+1);if(fail)assert.throws(()=>task.next(),e=>e.nativeCode===19);else assert.equal(task.next().done,true);assert.equal(actions,1);assert.equal(f.h.stackDiagnostics().frames,0);
});

for(const[name,factory,slot,next,args]of[['CatMoment',createNativePlanCatMoment,0x668,51,[]],['Ambush',createNativePlanAmbushPet,0x650,21,[null,224]],['Swat',createNativePlanSwatSprite,0x70c,62,[null]],['CentralMove',createNativePetGoalDispatch,0x6b4,3,[11,22]],['CentralLook',createNativePetGoalDispatch,0x690,11,[]],['CentralScript',createNativePetGoalDispatch,0x6bc,35,[1]],['GoTo',createNativePlanGoToSprite,0x65c,23,[32]],['EnterDoor',createNativePlanEnterPetDoor,0x688,13,[]],['Stalk',createNativePlanStalkAttackSprite,0x66c,31,[null]],['Attack',createNativePlanStalkAttackSprite,0x6ec,30,[null]]])for(const fail of[false,true])test(name+' default state entry retains actual transition through pending old-state exit '+(fail?'failure':'success'),()=>{
 const f=composedFixture(),w=f.world,a=f.mother,events=[];w.dispatchPetStateTask=function*(actor,id,enter,exit){events.push([id.field4,enter,exit]);if(exit)yield* createNativePetMating(w).mate(a,f.father);};if(fail)w.saveNativeMatingPet=function*(){yield {kind:'durable-save'};throw {nativeCode:5};};
 const op=factory(w).ownerVirtualTask(a,a.execution.field0,slot,...args);assert.equal(op.next().value.kind,'durable-save');assert.equal(events.length,1);assert.equal(events[0][0],72);assert.equal(events[0][2],1);if(fail)assert.throws(()=>op.next(),e=>e.nativeCode===19);else{assert.equal(op.next().done,true);assert.equal(events.length,2);assert.deepEqual(events[1],[next,1,0]);}assert.equal(f.h.stackDiagnostics().frames,0);
});

test('forwarded owner arguments are evaluated before the live table getter',()=>{const f=composedFixture(),a=f.mother,p=f.plan,replacement={address:0x123456};p.field34=1;p.field38=4;Object.defineProperty(p,'field14',{get(){a.execution.field0=replacement;return f.father;}});f.world.getNativeSwatPlanStackBytes=n=>new Uint8Array(n);let calls=0;f.world.invokeNativeSwatPlanOwnerVirtual=(_a,table,slot,...args)=>{if(slot===0x70c){calls++;assert.equal(table,replacement);assert.equal(args[0],f.father);}return 0;};assert.equal(createNativePlanSwatSprite(f.world).executeTask(a,p).next().done,true);assert.equal(calls,1);assert.equal(f.h.stackDiagnostics().frames,0);});
