import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetStateLocomotion} from '../../web/petz/native-pet-state-locomotion.js';
import {createNativeFamilyRoomBackground} from '../../web/petz/native-family-room-background.js';
import {NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
function fixture(kind='background',size=0x3c9c){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,mapNativeLoadInfoId:n=>n},module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256};
 const target=createNativeFamilyRoomBackground(world).construct(world.allocateNativePetConstruction(size),module,kind);
 return{heap,world,target,api:createNativePetStateLocomotion(world)};
}
for(const[kind,size]of[['background',0x3c9c],['foreground',0x3c74],['weather',0x3c94],['fire',0x3c6c]])test(`canonical Family Room ${kind} locomotion GetSpeed reads the live native double`,()=>{
 const f=fixture(kind,size),b=f.heap.bytes(f.target),d=new DataView(b.buffer,b.byteOffset,b.byteLength);
 for(const value of[0,-0,-2.5,13.75,Infinity,-Infinity,NaN]){d.setFloat64(0x3bd0,value,true);assert.equal(f.api.invoke(f.target,f.target.execution.field0,0x27c),value);}
 assert.throws(()=>f.api.invoke(f.target,{...f.target.execution.field0},0x27c),/invokeUnknownNativePetLocomotionVirtual/);
 assert.throws(()=>f.api.invoke(f.target,f.target.execution.field0,0x950),/invokeUnknownNativePetLocomotionVirtual/);
});
test('actual locomotion continuation reads fireplace target speed then takes its normal early completion',()=>{
 const f=fixture(),pet=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),s=pet.execution,calls=[];
 Object.assign(s,{field0:{address:0x5b88c0},field3dd4:f.target,field3d50:{field0:{address:0x5bf1ec},field14:[{field44:91,field78:1}]},field3d90:10,field3d94:20,flag3d71:1,field3db0:-1});
 f.world.getShell=()=>({flag2b:1,field2ac:{left:0,top:0,right:100,bottom:100}});f.world.nextRandom=()=>396;f.world.getNativePetLocomotionStackBytes=n=>new Uint8Array(n);
 f.world.invokeNativePetLocomotionStateVirtual=(a,t,slot,...args)=>{calls.push(slot);
  if(slot===0x27c){assert.equal(a,f.target);return f.api.invoke(a,t,slot,...args);}
  if(slot===0x318)return Object.assign(args[0],{field0:30,field4:40});
  if(slot===0x4a0){args[0].field0=1;return 0;}
  if(slot===0x328)return Object.assign(args[0],{field0:20,field4:20,field8:50,fieldc:50});
  if(slot===0x550)return 1;
  return 0;
 };
 f.api.execute(pet,1,0);assert.equal(calls.filter(s=>s===0x27c).length,1);assert.equal(calls.at(-1),0x550);assert.equal(s.field3dd4,f.target);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
