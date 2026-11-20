import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetPickupApproach} from '../../web/petz/native-pet-pickup-approach.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,calls=[];
 s.field0={address:0x5b88c0};s.field3d84=1;s.field302c=0;s.field3c64=10000;s.field3c68=10000;s.field3dd4=actor;
 const world={getNativePetPickupApproachStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>({field2ac:{left:0,top:0,right:640,bottom:480}})},api=createNativePetPickupApproach(world);
 const controls={self:[50,50],target:[60,50],ball:[60,50],angle:0,rotation:0,snapshot:{},pops:[0,0,1]};
 const write=(p,xy)=>{p.field0=xy[0];p.field4=xy[1];return p;};
 world.invokeNativePetPickupApproachVirtual=(a,table,slot,...args)=>{
  calls.push([slot,...args]);assert.equal(a,actor);
  if(slot===0x8b4)return args[0]+100;
  if(slot===0x97c)return write(args[0],controls.target);
  if(slot===0x3dc)return api.project(...args);
  if(slot===0x318){write(args[0],controls.self);return{field0:-999,field4:-999};}
  if(slot===0x37c)return controls.angle;
  if(slot===0x374)return controls.rotation;
  if(slot===0x7c)return controls.snapshot;
  if(slot===0x84)return;
  if(slot===0x80)return;
  if(slot===0xf8){write(args[0],controls.ball);return{field0:-999,field4:-999};}
  throw Error(`unexpected ${slot.toString(16)}`);
 };
 world.pushNativePickupApproachTransition=(a,action)=>{assert.equal(a,actor);calls.push(['transition',action]);};
 world.popNativePickupApproachScript=()=>{calls.push(['pop']);assert.ok(controls.pops.length);return controls.pops.shift();};
 world.releaseFrameRequestState=(a,p,flags)=>{assert.equal(a,actor);calls.push(['release',p,flags]);};
 return{heap,actor,s,world,api,calls,controls,write};
}
test('invalid modes set stop and excluded current actions return before target reads',()=>{
 for(const mode of [-1,0,3]){const f=fixture();f.s.field3d84=mode;assert.equal(f.api.approach(f.actor),false);assert.equal(f.s.flag3da0,1);assert.equal(f.calls.length,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}
 for(const [action,count]of[[109,1],[110,2],[101,3]]){const f=fixture();f.s.field302c=action;assert.equal(f.api.approach(f.actor),false);assert.equal(f.s.flag3da0,0);assert.equal(f.calls.length,count);}
});
test('prediction preserves captured transform table, two prior coordinates and exact stack aliases',()=>{
 const f=fixture(),first=f.s.field0,second={address:7},original=f.world.invokeNativePetPickupApproachVirtual;let history=0;
 f.s.field302c=105;
 f.world.invokeNativePetPickupApproachVirtual=(a,table,slot,...args)=>{
  if(slot===0x97c){assert.equal(args.length,3);assert.equal(table,history===0?first:second);assert.equal(args[2],history===0?1:0);if(history++===0){f.s.field0=second;return f.write(args[0],[58,49]);}return f.write(args[0],[60,50]);}
  if(slot===0x3dc){assert.equal(table,first);assert.deepEqual(args.slice(1),[4,60,50,58,49]);const raw=f.heap.bytes(args[0]);assert.equal(raw.byteOffset-f.heap.owner(args[0]).byteOffset,4);}
  return original(a,table,slot,...args);
 };
 f.controls.ball=[68,54];assert.equal(f.api.approach(f.actor),true);assert.deepEqual([f.s.field3cc4,f.s.field3cc8,f.s.flag3d88],[68,54,1]);assert.equal(f.calls.filter(x=>x[0]==='pop').length,3);assert.equal(f.s.field32ec,null);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('ordinary approach projects fifteen frames and uses written self and ball outputs',()=>{const f=fixture();assert.equal(f.api.approach(f.actor),true);assert.equal(f.calls.find(x=>x[0]===0x3dc)[2],15);assert.deepEqual([f.s.field3c64,f.s.flag3c60,f.s.flag4b6c],[10,1,1]);assert.deepEqual(f.calls.find(x=>x[0]===0x84).slice(1),[1,5]);assert.deepEqual(f.calls.find(x=>x[0]==='transition'),['transition',101]);});
test('near-distance regression stops only after earlier progress flag, before shell access',()=>{const f=fixture();f.s.field3c64=9;f.s.flag3c60=1;f.world.getShlGlobals=()=>{throw Error('late shell read');};assert.equal(f.api.approach(f.actor),false);assert.equal(f.s.flag3da0,1);assert.equal(f.calls.some(x=>x[0]===0x7c),false);});
test('viewport bounds, heading limit and distance limit prevent prediction and preserve stop history',()=>{
 for(const [target,angle,stop]of[[[640,50],0,0],[[0,50],32,0],[[125,50],0,0],[[-1,50],0,1]]){const f=fixture();f.controls.target=target;f.controls.angle=angle;f.s.flag4b6c=stop;assert.equal(f.api.approach(f.actor),false);assert.equal(f.s.flag3da0,stop);assert.equal(f.calls.some(x=>x[0]===0x7c),false);}
});
test('heading sentinel becomes zero and wrapped negative squared distance rounds to zero',()=>{const f=fixture();f.controls.angle=32767;f.controls.self=[46341+60,50];assert.equal(f.api.approach(f.actor),true);assert.equal(f.s.field3c64,0);});
test('thirty-pixel prediction boundary updates remaining distance; worsening stops',()=>{
 for(const [prior,expectedStop]of[[100,0],[30,0],[29,1]]){const f=fixture();f.s.field3c68=prior;f.controls.ball=[90,50];assert.equal(f.api.approach(f.actor),false);assert.equal(f.s.flag3da0,expectedStop);assert.equal(f.s.field3c68,expectedStop?prior:30);assert.equal(f.s.flag3d88,0);assert.equal(f.s.field32ec,null);}
});
test('snapshot restore releases the live replacement and respects null replacement',()=>{
 for(const replacement of [{},null]){const f=fixture(),prior={},original=f.world.invokeNativePetPickupApproachVirtual;f.s.field32ec=prior;f.world.invokeNativePetPickupApproachVirtual=(a,t,slot,...args)=>{if(slot===0x80){assert.equal(args[0],prior);f.s.field32ec=replacement;return;}return original(a,t,slot,...args);};f.api.save(f.actor,0);assert.equal(f.calls.length,0);f.api.restore(f.actor);assert.equal(f.s.field32ec,null);assert.deepEqual(f.calls,replacement?[['release',replacement,1]]:[]);}
});
test('snapshot deletion dispatches the live replacement table and clears ownership only after successful destruction',()=>{
 const f=fixture(),prior={},replacement={execution:{field0:{address:0x123456}}};delete f.world.releaseFrameRequestState;f.s.field32ec=prior;
 f.world.invokeNativePetPickupApproachVirtual=(_a,_t,slot,snapshot)=>{assert.equal(slot,0x80);assert.equal(snapshot,f.s.field32ec);f.s.field32ec=replacement;};
 assert.throws(()=>f.api.restore(f.actor),/invokeUnknownNativePickupSnapshotDestructor/);assert.equal(f.s.field32ec,replacement);
 let called=0;f.world.invokeUnknownNativePickupSnapshotDestructor=(value,table,slot,flags)=>{called++;assert.equal(value,replacement);assert.equal(table,replacement.execution.field0);assert.equal(slot,0);assert.equal(flags,1);};
 f.api.restore(f.actor);assert.equal(called,1);assert.equal(f.s.field32ec,null);
});
test('native prediction failure retires automatic storage but preserves owned snapshot and writes',()=>{const f=fixture();f.world.pushNativePickupApproachTransition=()=>{throw{nativeCode:4};};assert.throws(()=>f.api.approach(f.actor),e=>e.nativeCode===4);assert.equal(f.s.field32ec,f.controls.snapshot);assert.equal(f.s.flag4b6c,1);assert.equal(f.calls.some(x=>x[0]==='release'),false);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});});
test('history midpoint reads original rectangle row with wrapped arithmetic and zero fallback',()=>{
 const f=fixture(),rows=f.heap.hostServices.allocateNativePetConstruction(32),d=new DataView(rows.buffer,rows.byteOffset,32);f.s.field3ba0=rows;f.s.field3ba4=2;
 for(const [i,v]of[-5,-9,0,0,0x7fffffff,2,1,4].entries())d.setInt32(i*4,v,true);
 let out={};assert.equal(f.api.history(out,f.actor,0),out);assert.deepEqual(out,{field0:-2,field4:-4});
 f.api.history(out,f.actor,1);assert.deepEqual(out,{field0:-1073741824,field4:3});
 f.s.field140=10;f.s.field144=20;f.s.field148=20;f.s.field14c=40;f.api.history(out,f.actor,2);assert.deepEqual(out,{field0:15,field4:30});
});
test('projection retains signed DWORD wrap and captures both results before writing aliased output',()=>{const f=fixture();let x,y;const out={set field0(v){x=v;},set field4(v){y=v;}};assert.equal(f.api.project(out,15,0x7fffffff,10,-2,13),out);assert.deepEqual([x,y],[14,-35]);});
test('production snapshot uses its native allocator and unknown captured tables are rejected',()=>{const f=fixture();delete f.world.invokeNativePetPickupApproachVirtual;assert.throws(()=>f.api.save(f.actor,0),/allocateNativePetConstruction/);assert.throws(()=>f.api.invoke(f.actor,{address:12},0x97c,{},f.actor,0),/invokeUnknownNativePetPickupApproachVirtual/);});
