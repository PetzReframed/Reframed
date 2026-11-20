import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeMilkUpdate} from '../../web/petz/native-milk-update.js';
function fixture(kind='milk'){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null},actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),kind),log=[];world.runNativeEdibleAlpoUpdate=()=>log.push('base');world.popNativeEdibleScriptOnHoldPoint=()=>log.push('hold');return{heap,world,actor,log,api:createNativeMilkUpdate(world)};}
test('unheld Milk completes original outer with actual speed/property/Fudger storage and low-speed branch',()=>{const f=fixture(),s=f.actor.execution;s.field3aec=3;s.flag384=1;s.flag214=1;s.flag2cc=1;f.api.run(f.actor);assert.deepEqual(f.log,['base','hold']);assert.equal(s.field3aec,40);assert.equal(s.flag384,0);assert.equal(s.flag214,0);assert.equal(s.flag2cc,0);for(const o of [0x1f58,0x1de8,0x1ea0])assert.equal(f.actor.fudgers[`0x${o.toString(16)}`].field68,0);});
test('high-speed branch captures one RNG function for two draws and stores signed drift',()=>{const f=fixture();new DataView(f.heap.bytes(f.actor).buffer,f.heap.bytes(f.actor).byteOffset).setFloat64(0x3bd0,31,true);f.actor.execution.flag3b9c=1;let n=0;f.world.nextRandom=()=>{f.world.nextRandom=()=>{throw Error('replacement must not run');};return n++===0?4:60;};f.api.run(f.actor);assert.equal(n,2);assert.equal(f.actor.execution.field3aec,3);assert.equal(f.actor.fudgers['0x298'].field8,3);assert.equal(f.actor.fudgers['0x298'].field74,31);});
test('rotation110 retains table captured before three live rotation getters and tail reloads',()=>{const f=fixture(),first={},second={},third={},calls=[];f.actor.execution.field0=first;f.world.invokeNativeMilkUpdateVirtual=(a,t,slot,...args)=>{calls.push([t,slot,...args]);if(slot===0x27c)return NaN;if(slot===0x18c)return 3;if(slot===0x330){a.execution.field0=second;return 64;}if(slot===0x32c){a.execution.field0=third;return 2;}if(slot===0x328)return 1;};f.api.run(f.actor);assert.deepEqual(calls.find(x=>x[1]===0x110),[first,0x110,1,2,64,0]);assert.deepEqual(calls.at(-1),[third,0x2ec]);assert.equal(calls.find(x=>x[1]===0x32c)[0],second);assert.equal(calls.find(x=>x[1]===0x328)[0],third);});
// 4ec930 with a non-cursor holder (a pet's mouth) and no drinking pet (3ca0):
// adjective 10 = 40, rotation +110 from +330/+32c/+328 with the flag set, zero aims, then +208.
test('Milk held by a pet runs the EdibleSprite held update pet-holder branch',()=>{const f=fixture(),s=f.actor.execution;f.world.global66a338={};s.field3c38=f.world.allocateNativePetConstruction(4);s.field3aec=3;
 f.api.run(f.actor);assert.deepEqual(f.log,['base','hold']);assert.equal(s.field3aec,40);for(const o of [0x1f58,0x1de8,0x1ea0])assert.equal(f.actor.fudgers[`0x${o.toString(16)}`].field68,0);});

test('Bone inherited Edible update consumes its five original rotation draws without Milk held follow-up',()=>{
 const f=fixture('bone'),samples=[64,4,0,0,64];let draws=0;
 f.world.nextRandom=()=>{assert.ok(draws<samples.length);return samples[draws++];};
 f.actor.execution.field3aec=3;f.actor.execution.field3c38=f.world.allocateNativePetConstruction(4);
 f.api.runEdible(f.actor);
 assert.equal(draws,5);assert.equal(f.actor.execution.field3aec,40);
 assert.deepEqual(['0x350','0x1e0','0x298'].map(key=>f.actor.fudgers[key].field10),[-120,-8,8]);
 assert.deepEqual(f.log,['base','hold']);
});
