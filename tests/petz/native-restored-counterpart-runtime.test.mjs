import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeKitchenLifecycle} from '../../web/petz/native-kitchen-lifecycle.js';
import {createNativeBackYardLifecycle} from '../../web/petz/native-back-yard-lifecycle.js';
import {createNativeBeachLifecycle} from '../../web/petz/native-beach-lifecycle.js';
import {createNativeSnowSceneLifecycle} from '../../web/petz/native-snow-scene-lifecycle.js';
import {createNativeArabiaLifecycle} from '../../web/petz/native-arabia-lifecycle.js';
import {createNativeSouthSeasLifecycle} from '../../web/petz/native-south-seas-lifecycle.js';

const rooms=[
 ['Kitchen',createNativeKitchenLifecycle,'Kitchen',[['Green Cat Food Bowl',575,380],['Brown Water Bowl',500,370],['Gray Dog Food Bowl',225,395],['White Water Bowl',285,375]]],
 ['Back Yard',createNativeBackYardLifecycle,'BackYard',[['Watering Can',90,420],['Stick',580,330]]],
 ['Beach',createNativeBeachLifecycle,'Beach',[['Beach Ball',580,440],['Green Flying Disk',140,350]]],
 ['Snow Scene',createNativeSnowSceneLifecycle,'SnowScene',[['Coal Bag',280,300],['Sled',580,440]]],
 ['Arabia',createNativeArabiaLifecycle,'Arabia',[['Olive Treat Dish',280,300],['Blue Tasselled Pillow',880,540],['Genie Lamp',900,900],['Snake Basket',1000,900]]],
 ['South Seas Island',createNativeSouthSeasLifecycle,'SouthSeas',[['Coconut',280,300],['Red Butterfly',980,440],['Parrot Plush',700,200],['Pirate Flag',200,500]]],
];
for(const [name,factory,prefix,expected] of rooms){
 test('restored '+name+' places its original first-fill toys',()=>{
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),calls=[];
  const world={...heap.hostServices,restoredRoomSet:{[name]:{}},
   ['getNative'+prefix+'LifecycleStackBytes']:(_,n)=>new Uint8Array(n),
   nextRandom:()=>assert.fail('a fixed placement consumed a random draw'),
   initializeNativeHostToy:(_area,filename,persist,point)=>{
    assert.equal(persist,0);calls.push([new TextDecoder().decode(filename.subarray(0,filename.indexOf(0))),point.field0,point.field4]);
   }
  };
  world['invokeNative'+prefix+'LifecycleVirtual']=(area,table,slot,...args)=>{
   assert.equal(slot,0x20);return world.initializeNativeHostToy(area,...args);
  };
  const area=world.allocateNativePetConstruction(16),api=factory(world);
  api.fillOnce(area,2,0);assert.deepEqual(calls,expected);
  calls.length=0;api.fillOnce(area,2,1);
  const explicit=name==='Kitchen'?expected:['Back Yard','Beach'].includes(name)?expected.slice(1):[];
  assert.deepEqual(calls,explicit);assert.equal(heap.stackDiagnostics().frames,0);
 });
}