import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from '../../web/petz/native-adoption-ball-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as family} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {NATIVE_TOY_RESOURCE_INVENTORY as balls} from '../../web/petz/native-toy-resource-inventory.js';

// Original red/blue Pillow and Feather modules pin adjective6=2/5. Original
// SPR artwork and the erroneous initializer values are pinned separately.
for(const [name,color,count,pillow] of [['Blue Tasselled Pillow',5,6,true],['Red And Yellow Circus Ball',2,9,false],['Striped Circus Ball',5,9,false]]){
 test(`${name}: first fill matches original artwork while saved adjectives remain intact`,()=>{
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});let draws=0;
  const world={...heap.hostServices,nextRandom:()=>{draws++;return 0;},nextUnixTime:()=>123,getNativeNullSprite:()=>null};
  const module=(pillow?family:balls).find(row=>row.container===`Toyz/${name}.toy`);assert.ok(module);
  const actor=pillow?createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module):createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c7c),'star',module),s=actor.execution;
  const fill=first=>pillow?createNativeFamilyRoomToyInitialization(world).invoke(actor,s.field0,0x2e4,first,null):createNativeAdoptionBallInitialization(world).properties(actor,s.field0,first,null);
  draws=0;fill(1);assert.equal(s.field3adc,color);assert.equal(draws,count,'unchanged shared RNG draw count');
  const expected=pillow?[[2,22],[6,color],[7,10],[8,100],[9,35],[10,30],[19,75],[23,90],[24,15],[26,15]]:[[2,1],[6,color],[7,8],[8,35],[9,15],[10,4],[11,25],[12,15],[23,35],[25,75],[26,15],[35,50]];
  for(const [index,value] of expected)assert.equal(s[`field${(0x3ac4+index*4).toString(16)}`],value,`adjective ${index}`);
  for(const savedColor of [2,5,9]){
   s.field3adc=savedColor;const saved=Array.from({length:37},(_,i)=>s[`field${(0x3ac4+i*4).toString(16)}`]);draws=0;fill(0);
   assert.deepEqual(Array.from({length:37},(_,i)=>s[`field${(0x3ac4+i*4).toString(16)}`]),saved);assert.equal(draws,0);
  }
 });
}
