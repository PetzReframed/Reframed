import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeAdoptionStarterToyConstruction} from '../web/native-adoption-starter-toy-construction.js';
import {createNativeEdibleToyClicks} from '../web/native-edible-toy-clicks.js';

// EdibleSprite held update 4ec930, drinking-pet branch 4ec970: with the cursor
// holding the toy and a pet stored at 3ca0, the aim targets come from 3c84,
// 3c90 and 3c78 first. Without byte 3c70 (Bone, Stick) the toy's +300(pet),
// +2f8(pet) and +208 follow through the dispatcher.
test('held Bone with a stored drinking pet sets its three aim targets, then +300, +2f8 and +208',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),cursor={cursor:true},pet={pet:true};
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null,global66a338:cursor};
 const bone=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),'bone'),s=bone.execution;
 assert.equal(heap.bytes(bone)[0x3c70],0);
 s.field3ca0=pet;s.field3c84=11;s.field3c90=22;s.field3c78=33;
 const calls=[],dispatch=(actor,table,slot,...args)=>{if(slot===0x21c)return cursor;calls.push([slot,...args.map(x=>x===pet?'pet':x)]);};
 createNativeEdibleToyClicks(world,dispatch).heldUpdate(bone);
 assert.deepEqual(calls,[[0x300,'pet'],[0x2f8,'pet'],[0x208]]);
 assert.deepEqual([s.field1df8,s.field1eb0,s.field1f68],[11,22,33]);
});
