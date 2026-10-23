import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeEdibleToySceneMembership} from '../web/native-edible-toy-scene-membership.js';

test('Edible removal retires Case reference before rotation, retains root110 and reloads later getters',()=>{
 const scene={},actor={execution:{field0:{name:'captured'}}},captured=actor.execution.field0,replacement={name:'later'},head={},ref={fieldc:{host:scene},field4:head,field8:head};head.field4=ref;head.field8=ref;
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
 world.global66ab98={host:scene};world.invokeNativeEdibleSceneVirtual=()=>0;world.popNativeEdibleScriptOnHoldPoint=()=>{};
 createNativeEdibleToySceneMembership(world).removed(actor,scene,0,1);assert.equal(base,2);
});
