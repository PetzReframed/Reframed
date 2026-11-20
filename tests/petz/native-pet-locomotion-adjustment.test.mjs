import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetLocomotionAdjustment} from '../../web/petz/native-pet-locomotion-adjustment.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,world={getNativePetLocomotionAdjustmentStackBytes:()=>new Uint8Array(0x54).fill(0xa5),getShlGlobals:()=>({field2ac:0,field2b0:0,field2b4:100,field2b8:100})};s.field0={address:0x5b7e28};s.field3e20=1;s.field3d84=2;s.field3ac8=1;return{heap,actor,s,world,api:createNativePetLocomotionAdjustment(world)};}
test('actual zero-count and state gates need no scratch or child services',()=>{const f=fixture();delete f.world.getNativePetLocomotionAdjustmentStackBytes;f.s.field3e20=0;assert.equal(f.api.adjust(f.actor),false);f.s.field3e20=1;f.s.field3d84=1;assert.equal(f.api.adjust(f.actor),false);});
test('two passes retain first table and pending coordinates with separate transform/start outputs',()=>{
 const f=fixture(),first=f.s.field0,second={address:12},calls=[],transforms=[];let intersections=0,targetCalls=0;
 f.world.invokeNativePetLocomotionAdjustmentVirtual=(actor,table,slot,...a)=>{calls.push([table,slot]);if(slot===0x18c)return 1;if(slot===0x97c){assert.equal(a.length,3);if(targetCalls++===0)f.s.field0=second;a[0].field0=30;a[0].field4=40;return a[0];}if(slot===0x3dc){transforms.push(a[0]);assert.equal(table,transforms.length===1?first:second);assert.deepEqual(a.slice(1),[transforms.length===1?10:7,30,40,30,40]);assert.equal(f.heap.bytes(a[0]).byteOffset-f.heap.owner(a[0]).byteOffset,transforms.length===1?36:68);a[0].field0=30;a[0].field4=40;return a[0];}if(slot===0x560){assert.notEqual(a[0],transforms.at(-1));assert.equal(f.heap.bytes(a[0]).byteOffset-f.heap.bytes(transforms.at(-1)).byteOffset,8);a[0].field0=10;a[0].field4=20;return a[0];}if(slot===0x558){assert.deepEqual(a.slice(0,4),[10,20,30,40]);assert.equal(a[6],intersections===0?0:5);a[4].field0=++intersections===1?5:9;a[5].field0=60;a[5].field4=70;return 1;}if(slot===0x554){assert.equal(a[0],5);return 7;}throw Error('unknown');};
 assert.equal(f.api.adjust(f.actor),true);assert.deepEqual([f.s.field3cc4,f.s.field3cc8,f.s.field3d8c],[60,70,9]);assert.equal(intersections,2);assert.equal(calls[1][0],first);assert.equal(calls[2][0],second);
});
test('viewport upper edge rejects after start point call and retains actor state',()=>{const f=fixture();f.s.field3cc4=77;const calls=[];f.world.invokeNativePetLocomotionAdjustmentVirtual=(_a,_t,slot,...args)=>{calls.push(slot);if(slot===0x18c)return 1;if([0x97c,0x3dc,0x560].includes(slot)){args[0].field0=100;args[0].field4=30;return args[0];}throw Error('intersection must not run');};assert.equal(f.api.adjust(f.actor),false);assert.equal(calls.at(-1),0x560);assert.equal(f.s.field3cc4,77);});

// 529800 GetMyLocomoteFuturePt, 529150 GetNumFramesInJumpOrSkid and 5291c0 ComputeCatchToyStuff:
// the dog-only custom-locomotion slots +560, +554 and +558 run without a host binding.
function catchFixture({angle=0,facing=0,age=30,live=9,mapped=9,rolls=[],dist=[0,0,0,0]}={}){
 const f=fixture(),calls=[],out={field0:-1},point={field0:-1,field4:-1},draws=[...rolls];
 f.s.field302c=live;Object.assign(f.s,{field3d90:5,field3d94:7,field3d98:2,field3d9c:11});
 f.world.nextRandom=()=>{assert.ok(draws.length,'unexpected draw');return draws.shift();};f.world.getShlGlobals=()=>({field30:1});
 const loco={0x318:(o)=>{o.field0=dist[0];o.field4=dist[1];return o;},0x37c:()=>angle,0x72c:()=>age,0x8b4:i=>{calls.push(['map',i]);return mapped;},0x374:()=>facing,0x410:(...a)=>{calls.push(['trait',...a]);return 50;},0x554:()=>15,0x2b8:p=>{calls.push(['chance',p]);return Number(((draws.shift()>>2)%100)<p);}};
 return{...f,calls,out,point,draws,loco};
}
test('+560 projects the locomotion future point and +554 counts jump or skid frames',()=>{
 const f=fixture();assert.throws(()=>f.api.invoke(f.actor,{address:1},0x560,{},1),/invokeUnknownNativePetLocomotionVirtual/);Object.assign(f.s,{field3d90:5,field3d94:7,field3d98:2,field3d9c:11});const r={};assert.equal(f.api.invoke(f.actor,f.s.field0,0x560,r,4),r);assert.deepEqual([r.field0,r.field4],[(5-2)*4+5,(7-11)*4+7]);
 for(const [action,frames]of[[0x31,15],[0x32,10],[0x33,9],[0x3b,7],[0x3c,9],[0x3d,8],[0x3e,10],[0,10]])assert.equal(f.api.invoke(f.actor,f.s.field0,0x554,action),frames,String(action));
});
test('+558 ComputeCatchToyStuff: a leap needs a 97+ angle, a higher target, under 400 away and the mapped run action',()=>{
 const f=catchFixture({angle:97,age:30,rolls:[0,0]});f.world.invokeNativePetLocomotionAdjustmentVirtual=(a,t,slot,...args)=>f.loco[slot](...args);
 const ok=f.api.catchToy(f.actor,0,100,30,40,f.out,f.point,0);
 assert.equal(ok,true);assert.deepEqual([f.point.field0,f.point.field4],[30,40]);assert.equal(f.out.field0,0x33);assert.deepEqual(f.calls,[['map',9],['trait',5,0,100],['chance',50]]);
 const g=catchFixture({angle:97,age:30});g.world.invokeNativePetLocomotionAdjustmentVirtual=(a,t,slot,...args)=>g.loco[slot](...args);assert.equal(g.api.catchToy(g.actor,0,100,30,40,g.out,g.point,0x3d),true);assert.equal(g.out.field0,0x3d);
 const h=catchFixture({angle:96,facing:96,age:30});h.world.invokeNativePetLocomotionAdjustmentVirtual=(a,t,slot,...args)=>h.loco[slot](...args);assert.equal(h.api.catchToy(h.actor,0,100,30,40,h.out,h.point,0),true);assert.equal(h.out.field0,0x31);
 const far=catchFixture({angle:96,facing:96,age:30});far.world.invokeNativePetLocomotionAdjustmentVirtual=(a,t,slot,...args)=>far.loco[slot](...args);assert.equal(far.api.catchToy(far.actor,0,1000,150,40,far.out,far.point,0),false);assert.equal(far.out.field0,-1);
 const turned=catchFixture({angle:0,facing:32});turned.world.invokeNativePetLocomotionAdjustmentVirtual=(a,t,slot,...args)=>turned.loco[slot](...args);assert.equal(turned.api.catchToy(turned.actor,0,100,30,40,turned.out,turned.point,0),false);assert.deepEqual(turned.calls,[]);
});
