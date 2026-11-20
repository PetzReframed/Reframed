import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,getNativeNullSprite:()=>null};return{heap,world,api:createNativeAdoptionStarterToyConstruction(world)};}
for(const kind of ['milk','bone'])test(`${kind} constructs actual Alpo/Edible storage and preserves unwritten tail padding`,()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(0x3cb4),actor=f.api.construct(raw,kind),s=actor.execution;
 assert.equal(s.field0.address,kind==='milk'?0x5b0e28:0x5ac3e8);assert.equal(s.field3ca8.field4,s.field3ca8);assert.equal(s.field3ca8.field8,s.field3ca8);
 assert.equal(s.field3c60,null);assert.equal(s.field3c68,kind==='milk'?3:2);assert.equal(s.field3c6c,kind==='milk'?1:4);
 assert.equal(raw[0x3c70],kind==='milk'?1:0);assert.equal(s.field3c74,1000);assert.equal(s.field3c78,12);assert.equal(s.field3c8c,-64);assert.equal(s.field3c90,64);assert.equal(s.field3ca4,1);
 assert.deepEqual([...raw.subarray(0x3c64,0x3c68)],[165,165,165,165]);assert.deepEqual([...raw.subarray(0x3c71,0x3c74)],[165,165,165]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('original toy tables remain module-owned opaque pointers and reuse one canonical owner',()=>{
 const f=fixture(),module={container:'Toyz/Bone.toy',sha256:'559076922e909179faf98434b84f7654dc2540aff2dbbb007fe006ba614d4c53'};
 const make=m=>f.api.construct(f.world.allocateNativePetConstruction(0x3cb4),'bone',m).execution;
 const a=make(module),b=make(module),c=make({...module});assert.equal(a.field0,b.field0);assert.notEqual(a.field0,c.field0);assert.equal(a.field0.address,undefined);assert.equal(a.field0.rva,0x24cc);assert.equal(a.field130.rva,0x2808);assert.equal(a.field3ca8.field0.rva,0x2478);
});
