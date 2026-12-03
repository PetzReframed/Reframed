import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetCasePosition} from '../../web/petz/native-pet-case-position.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
function fixture(rect={left:10,top:10,right:30,bottom:30}){
 const owner={execution:{field0:{address:0x5b7e28}}},area={field0:NATIVE_AREA_TABLES.root},head={};head.field4=head;head.field8=head;
 const shelf={field130:{field4:0},execution:{field0:{address:1},field3b64:area}},target={execution:{field0:{address:2}}};
 const bounds={left:0,top:20,right:100,bottom:80},calls=[];
 const world={global66ab54:shelf,global66a820:area,resolveReferenceLinkHead:()=>head,
 invokeUnknownNativeFramePointVirtual(a,table,slot){calls.push([a,slot]);if(slot===0x28)return a===shelf?bounds:rect;return {x:20,y:50};}};
 return {owner,target,shelf,head,rect,bounds,calls,world,api:createNativePetCasePosition(world)};
}
test('missing target or absent shelf returns before any geometry consumer',()=>{
 const f=fixture();assert.equal(f.api.test(f.owner,null,0),false);f.world.global66ab54=null;
 assert.equal(f.api.test(f.owner,f.target,0),false);assert.equal(f.calls.length,0);
});
test('inclusive horizontal edge and strict vertical bottom preserve native flag low-byte behavior',()=>{
 const f=fixture({left:-20,top:10,right:0,bottom:30});assert.equal(f.api.test(f.owner,f.target,1),true);
 f.rect.bottom=80;assert.equal(f.api.test(f.owner,f.target,1),false);
 assert.equal(f.api.test(f.owner,f.target,256),false); // second midpoint50 equals case midpoint50.
 assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);
});
test('mandatory unused midpoint and fallback midpoint are separate live calls after rectangle capture',()=>{
 const f=fixture({left:200,top:10,right:220,bottom:30}),base=f.world.invokeUnknownNativeFramePointVirtual;let points=0;
 f.world.invokeUnknownNativeFramePointVirtual=(a,t,slot)=>{if(slot===0x34){points++;f.bounds.top=1000;f.bounds.bottom=2000;return {x:0,y:points===1?-100:51};}return base(a,t,slot);};
 assert.equal(f.api.test(f.owner,f.target,0),true);assert.equal(points,2);
});
test('case rectangle native exception destroys retained temporary',()=>{
 const f=fixture(),base=f.world.invokeUnknownNativeFramePointVirtual;let retained;
 f.world.invokeUnknownNativeFramePointVirtual=(a,t,slot)=>{if(a===f.shelf){retained=f.head.field4;throw Object.assign(new Error('native'),{nativeCode:7});}return base(a,t,slot);};
 assert.throws(()=>f.api.test(f.owner,f.target,0),e=>e.nativeCode===7);
 assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);assert.equal(retained.field4,retained);
});
test('nested Case position queries share a dispatcher and reload the current virtual callback',()=>{
 const f=fixture(),original=f.world.invokeUnknownNativeFramePointVirtual;
 const inner={execution:{field0:{address:3}}},order=[];
 f.world.invokeUnknownNativeFramePointVirtual=function(actor,table,slot){
  assert.equal(this,f.world);
  assert.equal(actor,f.target);assert.equal(slot,0x28);
  f.world.invokeUnknownNativeFramePointVirtual=function(a,t,s){
   assert.equal(this,f.world);order.push([a,s]);return original(a,t,s);
  };
  assert.equal(f.api.test(f.owner,inner,1),true);
  return f.rect;
 };
 assert.equal(f.api.test(f.owner,f.target,1),true);
 assert.deepEqual(order,[[inner,0x28],[f.shelf,0x28],[inner,0x34],[f.shelf,0x28],[f.target,0x34]]);
 assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);
});
