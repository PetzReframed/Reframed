import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeGoalChaseFilter} from '../../web/petz/native-goal-chase-filter.js';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';

// Toys a pet first pounces on, carries, tugs or draws in the toy soak: every ball, chew,
// disc, doll and 3D toy reaches the same imported EXE bodies as the Plush and Family Room toys.
const NAMES={star:'Rubber Star Ball',yarn:'Yarn Ball',beach:'Beach Ball',chew:'Chewy Sneaker',toss:'Green Flying Disk',ragdoll:'Unicorn',milk:'Milk Bottle',bone:'Bone',stick:'Stick',tug:'Tug Toy',autoroll:'Auto-Rolling Ball'};
const SIZES={star:0x3c7c,yarn:0x3cdc,beach:0x3c84,chew:0x3c74,toss:0x3ccc,ragdoll:0x3c74,milk:0x3cb4,bone:0x3cb4,stick:0x3cb4,tug:0x3cb4,autoroll:0x3d1c};
function toy(kind){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),world={...heap.hostServices,nextRandom:()=>12345,getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0}};
 const source=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===`Toyz/${NAMES[kind]}.toy`),raw=world.allocateNativePetConstruction(SIZES[kind]);
 const actor=['milk','bone','stick','tug','autoroll'].includes(kind)?createNativeAdoptionStarterToyConstruction(world).construct(raw,kind,source):createNativeAdoptionBallConstruction(world).construct(raw,kind,source);
 const unknown=[];for(const name of['invokeUnknownNativeGoalCandidateOwnerVirtual','invokeUnknownNativePickupAttachmentVirtual'])world[name]=(_a,_t,slot)=>{unknown.push(slot);throw Error(`${name} 0x${slot.toString(16)}`);};
 return{world,actor,heap,unknown};
}
test('chase filter +240 is ShouldBeChasedOrBitten 4b2670 (false) for every ball, chew, disc, doll and 3D toy',()=>{
 for(const kind of Object.keys(NAMES)){const f=toy(kind);assert.equal(createNativeGoalChaseFilter(f.world).child(f.actor,f.actor.execution.field0,0x240),0,kind);assert.deepEqual(f.unknown,[]);}
});
test('pickup attachment +214 and +2b0 reach the class bodies: GetFreeBallToAttachTo for the 3D toys, the module body for the Auto-Rolling Ball, RET16 otherwise',()=>{
 const expected={bone:[[1,4,2,64],[1,0,4,-64],[0,4,3,0]],milk:[[1,2,1,64],[1,0,2,-64],[3,2,0,0]],stick:[[1,6,0,64],[1,0,6,-64],[2,6,3,0]],tug:[[1,0,4,128],[1,5,0,0],[0,0,3,64]],autoroll:[[1,0,0,0],[0,9,0,0]],star:[[1,4,7,7]],chew:[[1,4,7,7]],toss:[[1,4,7,7]],ragdoll:[[1,4,7,7]]};
 for(const[kind,rows]of Object.entries(expected))for(const[attach,ball,a,b]of rows){
  const f=toy(kind),api=createNativePetPickupAttachment(f.world),first={field0:7},second={field0:7};
  assert.equal(typeof api.invoke(f.actor,f.actor.execution.field0,0x214),'number',kind);
  api.invoke(f.actor,f.actor.execution.field0,0x2b0,attach,ball,first,second);assert.deepEqual([first.field0,second.field0],[a,b],`${kind} ${attach}/${ball}`);assert.deepEqual(f.unknown,[]);
 }
});
