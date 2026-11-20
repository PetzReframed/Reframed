import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
// AlpoSprite::GetHoldPoint 4a8180 (P4 4a3ae0): the draw point plus the toy's own
// GetHoldMagic (P5 +204, P4 +208) minus the centre of the current frame's
// rectangle. Each module below overrides GetHoldMagic (pinned by
// tests/petz/test_native_toy_hold_magic.py); the held toy must use that override,
// not AlpoSprite's (128,90).
const MODULES=[['Toyz/Snow Globe.toy',14003,[300,300]],['Toyz/Feeder.toy',10189,[300,300]],['Toyz/Vacuum.toy',14004,[300,300]],['Toyz/Dogbed.toy',14000,[300,300]],['Toyz/Easter Basket.toy',10193,[300,300]],['Toyz/Easter Egg.toy',10192,[300,300]],
 ['Toyz/Blue Balloon.toy',null,[64,164]],['Toyz/Red Balloon.toy',null,[128,172]],['Toyz/Green Balloon.toy',null,[128,172]],['Toyz/Confetti Ball.toy',null,[154,90]],['Toyz/Blue Carpet.toy',null,[151,93]],['Toyz/Skateboard.toy',14002,[128,90]]];
function film(left,top,width,height){const bytes=new Uint8Array(24),d=new DataView(bytes.buffer);d.setInt16(0,left,true);d.setInt16(2,top,true);d.setUint16(8,height,true);d.setUint16(10,width,true);return{fieldc:1,field112:0,field148:{field88:1,field84:[{field10:'A',field14:0,field1c:1,field18:bytes}]}};}
for(const[container,id,magic]of MODULES)test(`${container} is held at its own GetHoldMagic ${magic}`,()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
 const base={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1,field2ac:{field0:10,field8:1034}}),rand2:(lo,hi)=>hi,nextRandom:()=>4};
 const world=new Proxy(base,{get(o,k){if(k in o)return o[k];if(typeof k==='string'&&/^getNative.*StackBytes$/.test(k))return(_a,n)=>new Uint8Array(n).fill(0xa5);return undefined;}});
 const module=inventory.find(x=>x.container===container);assert.ok(module,container);
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);if(id!==null)info.field0=id;
 const actor=createNativeFamilyRoomToyFactory(world,heap).getSprite(module,info,null),s=actor.execution,dispatch=createNativeToyUpdateVirtuals(world);
 for(let i=0;i<37;i++)s['field'+(0x3ac4+i*4).toString(16)]=0;s.field3320=null;
 Object.assign(s,{field140:400,field144:500,field148:440,field14c:560});s.field3c24=film(250,260,100,80); //draw point (420,530); frame centre (300,300)
 const p=dispatch(actor,s.field0,0x3c,{});assert.deepEqual([p.field0,p.field4],[420+magic[0]-300,530+magic[1]-300]);
 s.field3c24=null;createNativeActorDeletion(world).invoke(actor,s.field0,0,1);world.freeNativePetConstruction(info);
});
