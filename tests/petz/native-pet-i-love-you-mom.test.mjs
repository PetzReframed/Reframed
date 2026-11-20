import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetILoveYouMom} from '../../web/petz/native-pet-i-love-you-mom.js';

// 581870..581895: no registry pet whose WORD +3694 equals the newborn's +4902
// leaves esi 0, and the original's next read is [0+3d50].
test('ILoveYouMom without the mother in 66a85c faults at the original null read',()=>{
 const other={execution:{field3694:0x10bb9,field3d50:null}},newborn={execution:{field4902:0xbb8}};
 const world={global66a860:1,global66a85c:[other]};
 assert.throws(()=>createNativePetILoveYouMom(world).executeTask(newborn,0x22).next(),error=>error.nativeCode===0xc0000005&&/mother access violation/.test(error.message));
 assert.equal(other.execution.field3d50,null);
});
test('ILoveYouMom requires the live pet registry count',()=>{
 assert.throws(()=>createNativePetILoveYouMom({global66a85c:[]}).executeTask({execution:{field4902:1}},0x22).next(),/pet registry count66a860/);
});
