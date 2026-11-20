import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeEdibleToySceneMembership} from '../../web/petz/native-edible-toy-scene-membership.js';

test('Edible removal retires Case reference before rotation, retains root110 and reloads later getters',()=>{
 // 4edbe0 compares the Host with g_Case +0xc then +3430: the Case sprite's embedded Host (execution.field3430).
 const scene={},actor={execution:{field0:{name:'captured'}}},captured=actor.execution.field0,replacement={name:'later'},head={},ref={fieldc:{execution:{field3430:scene}},field4:head,field8:head};head.field4=ref;head.field8=ref;
 const events=[],world={getPetStartupCaseReference:()=>ref,
 invokeNativeEdibleSceneVirtual(a,t,slot,...args){assert.equal(a,actor);assert.equal(head.field4,head);assert.equal(head.field8,head);events.push([t,slot,...args]);if(slot===0x324){actor.execution.field0=replacement;return 64;}if(slot===0x320)return 3;if(slot===0x31c)return -2;},
 popNativeEdibleScriptOnHoldPoint:a=>{assert.equal(a,actor);events.push('frame');},removeNativeEdibleToyBase:(...args)=>{events.push(args);return 17;}};
 assert.equal(createNativeEdibleToySceneMembership(world).removed(actor,scene,7,9),17);
 assert.deepEqual(events,[[captured,0x324],[replacement,0x320],[replacement,0x31c],[captured,0x110,-2,3,64,1],'frame',[replacement,0x1ac,0],[actor,scene,7,9]]);
 assert.equal(ref.field4,head);assert.equal(ref.field8,head);
});

test('unrelated scene takes only native base; alternate global host matches and missing global stays explicit',()=>{
 const scene={},actor={execution:{field0:{}}},ref={fieldc:null};ref.field4=ref;ref.field8=ref;
 let base=0;const world={global66ab54:null,global66ab98:null,removeNativeEdibleToyBase:()=>++base};
 createNativeEdibleToySceneMembership(world).removed(actor,scene,0,1);assert.equal(base,1);
 delete world.global66ab98;assert.throws(()=>createNativeEdibleToySceneMembership(world).removed(actor,scene,0,1),/global66ab98/);
 let turned=0;world.global66ab98={execution:{field3430:scene}};world.invokeNativeEdibleSceneVirtual=()=>0;world.popNativeEdibleScriptOnHoldPoint=()=>{turned++;};
 createNativeEdibleToySceneMembership(world).removed(actor,scene,0,1);assert.equal(base,2);assert.equal(turned,1,'the Clothes Closet Host (g_CClo +3430) matches');
});

// The port's Case and closet sprites are actor records: neither has a `host` property, so a comparison with
// one (the port before 2026-11-16) never matched and the branch never ran.
test('a Host that is only the sprite record itself, or another sprite\'s Host, takes only the native base',()=>{
 const scene={},caseActor={execution:{field3430:{}}},closet={execution:{field3430:{}}},actor={execution:{field0:{}}},ref={fieldc:caseActor};ref.field4=ref;ref.field8=ref;
 let base=0,turned=0;const world={getPetStartupCaseReference:()=>ref,global66ab98:closet,invokeNativeEdibleSceneVirtual:()=>0,popNativeEdibleScriptOnHoldPoint:()=>{turned++;},removeNativeEdibleToyBase:()=>++base};
 caseActor.host=scene;closet.host=scene;
 createNativeEdibleToySceneMembership(world).removed(actor,scene,0,1);assert.deepEqual([base,turned],[1,0]);
 createNativeEdibleToySceneMembership(world).removed(actor,caseActor,0,1);assert.deepEqual([base,turned],[2,0]);
 createNativeEdibleToySceneMembership(world).removed(actor,caseActor.execution.field3430,0,1);assert.deepEqual([base,turned],[3,1]);
 world.global66ab98=null;createNativeEdibleToySceneMembership(world).removed(actor,closet.execution.field3430,0,1);assert.deepEqual([base,turned],[4,1],'no closet in this room');
});
