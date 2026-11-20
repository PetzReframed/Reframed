import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeEdibleToyClicks} from '../../web/petz/native-edible-toy-clicks.js';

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

// +2f8 4ed1c0 and +300 4ed340 on a constructed Bone. The "pet" is a second
// edible whose +e8 answers the drink ball; poses put ball (x, y) at origin + (x, y).
function bodies({yaw=0,mouse={x:300,y:180},dispatch=false}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),build=world=>createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),'bone');
 const world={...heap.hostServices,nextUnixTime:()=>1,nextRandom:()=>0,getNativeNullSprite:()=>null,global66a338:{},getShlGlobals:()=>({field2f8:mouse.x,field2fc:mouse.y}),getNativeRegionAddStackBytes:n=>new Uint8Array(n)};
 const bone=build(world),pet=build(world),b=bone.execution,p=pet.execution,calls=[];b.field3080={};p.field3080={};
 [b.field140,b.field144,b.field148,b.field14c]=[100,50,140,90];[p.field140,p.field144,p.field148,p.field14c]=[300,200,340,260];b.field31f8=yaw;
 world.getFrameGeometryPose=()=>({points:{2:[4,6,0],4:[4,26,0],7:[10,20,0]},bounds:{left:0,top:0}});
 world.invokeUnknownNativeLightFrameVirtual=(actor,_table,slot,...args)=>{calls.push([slot,...args]);assert.equal(actor,pet);assert.equal(slot,0xe8);return 7;};
 const dispatched=[],api=createNativeEdibleToyClicks(world,(a,t,slot,...args)=>{dispatched.push([slot,...args.map(x=>x===pet?'pet':x)]);if(slot===0x18c)return 0;if(slot===0x4c||slot===0x208)return;if(dispatch&&(slot===0x2f8||slot===0x110))return;throw Error('slot '+slot.toString(16));});
 return{bone,pet,b,calls,dispatched,api,rect:()=>[b.field140,b.field144,b.field148,b.field14c]};
}
test('PutToyInMouth +2f8 moves the toy so its 3c68 ball sits on the pet ball for +314 (3 unless adjective 2 is 18)',()=>{
 const f=bodies();f.api.putInMouth(f.bone,f.pet);
 assert.deepEqual(f.calls,[[0xe8,3]]);
 // Bone ball 2 at (104,56) moves onto the pet ball (310,220).
 assert.deepEqual(f.rect(),[306,214,346,254]);
});
test('+300 aims 298/350 from the mouse to the pet ball with the cosine-scaled yaw, then follows the mouse',()=>{
 const f=bodies();f.api.turnToHand(f.bone,f.pet);
 // dx 10, dy 40, across trunc(256/5) = 51, length trunc(sqrt(51*51+40*40)) = 64:
 // round(atan2(64,10)*256/2pi) = 58 -> 298 aim 58-64 = -6; round(atan2(51,40)*256/2pi) = 37.
 assert.deepEqual([f.b.field2a0,f.b.field2a8,f.b.field358,f.b.field360],[2,-6,2,37]);
 // +2fc: ball 4 (104,76) under the mouse (300,180).
 assert.deepEqual(f.rect(),[296,154,336,194]);
});
test('+300 leaves the aims alone when the cosine term and the vertical offset are both zero',()=>{
 const f=bodies({yaw:64,mouse:{x:300,y:220}});f.api.turnToHand(f.bone,f.pet);
 assert.deepEqual([f.b.field2a0,f.b.field358],[0,0]);assert.deepEqual(f.rect(),[296,194,336,234]);
});
// +2f0 4ecc30 AlignToPet, called by the pet update for a carried edible (adjective 0 = 6, 5 = 100).
test('AlignToPet mode 3 (suckling) aims 1f58 = 12 and 1ea0 = 64, turns from ball 20 to the drink ball and puts the toy in the mouth',()=>{
 const f=bodies({dispatch:true});f.b.field3ca4=3;f.api.alignToPet(f.bone,f.pet,1,0,0);
 // The stub pet answers ball 7 for 20 and for the drink ball: dx = dy = 0, across 51 -> atan2(51,0) = 64 for both.
 assert.deepEqual([f.b.field1f68,f.b.field1eb0,f.b.field2a8,f.b.field360],[12,64,0,64]);
 assert.deepEqual(f.calls.map(c=>c[0]),[0xe8,0xe8]);assert.deepEqual(f.dispatched.filter(c=>c[0]!==0x18c&&c[0]!==0x4c&&c[0]!==0x208),[[0x2f8,'pet']]);
});
test('AlignToPet in other modes copies the pet angles plus the mouth offsets through +110 and aims from the mode rows',()=>{
 const f=bodies({dispatch:true}),p=f.pet.execution;f.b.field3ca4=1;
 [p.field31fc,p.field31f8,p.field3200,p.field3210,p.field320c,p.field3214]=[100,-20,5,60,30,-2];[f.b.field3c8c,f.b.field3c98,f.b.field3c80]=[7,8,9];
 f.api.alignToPet(f.bone,f.pet,1,1,0);
 // 100+60 normalizes to -96; the still flag would give 666 for the second angle.
 assert.deepEqual(f.dispatched.find(c=>c[0]===0x110),[0x110,-96,10,3,1]);assert.deepEqual([f.b.field1df8,f.b.field1eb0,f.b.field1f68],[7,8,9]);
 const g=bodies({dispatch:true});g.b.field3ca4=0;g.api.alignToPet(g.bone,g.pet,0,0,1);assert.deepEqual(g.dispatched.find(c=>c[0]===0x110),[0x110,0,0x29a,0,0]);
});
