import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetActionViewport} from '../../web/petz/native-pet-action-viewport.js';
function fixture(bounds=[110,20,130,40]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 s.field0={address:0x5b7e28};s.flag4b6c=0;s.field3e04=20;s.field3e08=30;
 const events=[],world={...heap.hostServices,getShell:()=>({field2ac:{left:0,top:0,right:100,bottom:100}})};
 let rect;
 world.invokeNativePetActionViewportVirtual=(owner,table,slot,...args)=>{
  assert.equal(owner,actor);events.push({table,slot,args});
  if(slot===0x328){rect=args[0];[rect.field0,rect.field4,rect.field8,rect.fieldc]=bounds;return {};}
  if(slot===0x318){args[0].field0=120;args[0].field4=30;return {};}
  if(slot===0x37c)return 32767;
  if(slot===0x84||slot===0xbc||slot===0x8b8)return;
  if(slot===0x18c)return 0;
  if(slot===0x488)return 0;
  assert.fail(`Unexpected virtual ${slot.toString(16)}`);
 };
 return {heap,actor,s,world,events,api:createNativePetActionViewport(world),rect:()=>rect};
}
test('inset overlap exits before latch and action calls; exact edge remains outside',()=>{
 const f=fixture([0,0,40,40]);assert.equal(f.api.adjust(f.actor),false);assert.equal(f.s.flag4b6c,0);assert.deepEqual(f.events.map(e=>e.slot),[0x328]);assert.equal(f.heap.stackDiagnostics().frames,0);
 const edge=fixture([100,0,120,20]);assert.equal(edge.api.adjust(edge.actor),true);assert.equal(edge.s.flag4b6c,1);assert.equal(edge.s.field31f8,0);
 assert.deepEqual(edge.events.find(e=>e.slot===0x84).args,[2,5]);
});
test('shell callbacks precede each live rectangle comparison and captured488 table survives mutation',()=>{
 const f=fixture([-50,20,-30,40]),base=f.world.invokeNativePetActionViewportVirtual,old=f.s.field0,next={address:0x5b88c0};let calls=0,target;
 f.world.getShell=()=>{if(++calls===2){f.rect().field0=110;f.rect().field8=10;}return {field2ac:{left:0,top:0,right:100,bottom:100}};};
 f.world.invokeNativePetActionViewportVirtual=(owner,table,slot,...args)=>{
  if(slot===0x37c)target=[args[1].field0,args[1].field4];
  if(slot===0x488){f.s.field0=next;return 0x100;}
  if(slot===0x8b8){assert.equal(table,old);assert.deepEqual(args,[20]);}
  return base(owner,table,slot,...args);
 };
 assert.equal(f.api.adjust(f.actor),true);assert.deepEqual(target,[80,30]);assert.equal(calls,6);
});
test('held path retains native diagonal half-width/height adjustments and AC table capture',()=>{
 const f=fixture([110,110,130,130]),base=f.world.invokeNativePetActionViewportVirtual,old=f.s.field0,next={address:0x5b88c0};f.s.field3e04=5;f.s.field3e08=7;
 f.world.invokeNativePetActionViewportVirtual=(owner,table,slot,...args)=>{
  if(slot===0x18c)return 1;if(slot===0x310)return 1;
  if(slot===0x34){args[0].field0=100;args[0].field4=200;return;}
  if(slot===0x3bc)return;
  if(slot===0x38){assert.deepEqual(args.slice(1),[105,205]);return {field0:4,get field4(){f.s.field0=next;return 8;}};}
  if(slot===0xac){assert.equal(table,old);assert.deepEqual(args,[188,-1,0]);return;}
  return base(owner,table,slot,...args);
 };
 assert.equal(f.api.adjust(f.actor),true);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('already latched offscreen path performs only rectangle query',()=>{
 const f=fixture();f.s.flag4b6c=1;assert.equal(f.api.adjust(f.actor),false);assert.deepEqual(f.events.map(e=>e.slot),[0x328]);
});
test('native exception unwinds automatic frame; ordinary unsupported child preserves reached latch',()=>{
 for(const native of [false,true]){const f=fixture(),base=f.world.invokeNativePetActionViewportVirtual;
  f.world.invokeNativePetActionViewportVirtual=(owner,table,slot,...args)=>{if(slot===0x318)throw Object.assign(Error('point'),native?{nativeCode:8}:{});return base(owner,table,slot,...args);};
  assert.throws(()=>f.api.adjust(f.actor),/point/);assert.equal(f.s.flag4b6c,1);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);
 }
});


test('canonical default midpoint and held Fudger targets use actual actor storage',()=>{
 const f=fixture();delete f.world.invokeNativePetActionViewportVirtual;
 Object.assign(f.s,{field140:-6,field144:7,field148:1,field14c:10});
 const point={};assert.equal(f.api.invoke(f.actor,f.s.field0,0x34,point),point);assert.deepEqual(point,{field0:-2,field4:8});
 f.api.invoke(f.actor,f.s.field0,0x3bc);
 assert.equal(f.actor.fudgers['0x6e8'].field10,100);assert.equal(f.actor.fudgers['0x630'].field10,100);
 assert.throws(()=>f.api.invoke(f.actor,{module:{},rva:0},0x3bc),/invokeUnknownNativePetLocomotionVirtual/);
});
