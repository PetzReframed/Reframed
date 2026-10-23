import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeFrameConstraints} from '../web/native-frame-constraints.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage} from '../web/native-actor-storage.js';
import {NATIVE_AREA_TABLES} from '../web/native-area-construction.js';
import {createNativeRawFrameStorage} from '../web/native-raw-frame-storage.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 s.field0={address:0x5b88c0};s.field3b64={field0:NATIVE_AREA_TABLES.root};s.field3d04=3;
 s.field140=10;s.field144=20;s.field148=30;s.field14c=40;s.field31b8=7;
 const ballz={};s.field3080=ballz;
 const shell={flag2b:1,field2ac:{left:0,top:0,right:100,bottom:100}},events=[];
 const raw=createNativeRawFrameStorage(new Uint8Array(26),1);
 const world={global66a820:{field0:NATIVE_AREA_TABLES.root},getScriptCallbackGlobals:()=>shell,
  getModelBall:(_,key)=>key,
  acquireRawFrame:(_,receiver,frame)=>{assert.equal(receiver,ballz);assert.equal(frame,7);events.push('acquire');return raw;},
  releaseRawFrame:(_,receiver,frame)=>{assert.equal(receiver,ballz);assert.equal(frame,7);events.push('release');},
  getGazeBallOffset:(_,receiver,base,rect,ball)=>{assert.equal(receiver,ballz);assert.equal(base,0x31b8);assert.equal(rect.left,10);events.push(ball);return {x:ball,y:-10*(ball-6)};},
 };
 return {heap,actor,s,shell,world,raw,events,api:createNativeFrameConstraints(world)};
}
test('active-shell constraint clips mutable working rectangle with live shell calls, leaves actual actor bounds intact',()=>{
 const f=fixture(),context={drawRect:{left:-30,right:-10,top:120,bottom:140}};
 f.api.constrainFrameUpdateRect(f.actor,context);
 assert.deepEqual(context.drawRect,{left:-20,right:0,top:100,bottom:120});
 assert.deepEqual([f.s.field140,f.s.field144,f.s.field148,f.s.field14c],[10,20,30,40]);
 assert.deepEqual(f.events,[]);
});
test('eligible feet query raw masks independently and use actual pose then maximum ground correction',()=>{
 const f=fixture();f.shell.flag2b=0;f.shell.field2ac={left:-1000,top:-1000,right:1000,bottom:1000};f.raw.fieldc=8;
 const context={drawRect:{left:0,right:30,top:-50,bottom:50}};
 f.api.constrainFrameUpdateRect(f.actor,context);
 assert.deepEqual(context.drawRect,{left:0,right:30,top:-20,bottom:80});
 assert.deepEqual(f.events,['acquire','release','acquire','release',7,'acquire','release',8,'acquire','release',9]);
});
test('frame flag load captures raw WORD before release mutates it',()=>{
 const f=fixture();f.raw.fieldc=0x8008;
 f.world.releaseRawFrame=()=>{f.raw.fieldc=0;};
 assert.equal(f.api.invoke(f.actor,f.s.field0,0xec,8),1);assert.equal(f.raw.fieldc,0);
});
test('contact reads live actor cue mask, emits actual foot and bottom points, preserves scene capture and common flag',()=>{
 const f=fixture(),scene={field0:{address:123}},emissions=[];f.world.global66a820=scene;
 f.s.field3068=1<<19;
 f.world.invokeUnknownNativeFrameConstraintVirtual=(receiver,table,slot,point,dog,kind,flag)=>{
  assert.equal(receiver,scene);assert.equal(table,scene.field0);assert.equal(slot,0x10c);
  emissions.push({point:{...point},dog,kind,flag});
  if(emissions.length===1)f.s.field3068=(1<<24)|(1<<27);
 };
 f.api.contactFrameUpdate(f.actor,0);
 assert.deepEqual(emissions,[{point:{x:6,y:0},dog:0,kind:0,flag:1},{point:{x:7,y:-10},dog:0,kind:1,flag:1},{point:{x:20,y:40},dog:0,kind:2,flag:1}]);
});
test('no area attachment returns before shell reads; known Area contact is actual native RET16',()=>{
 const f=fixture();f.s.field3b64=null;
 f.world.getScriptCallbackGlobals=()=>{throw Error('unreached');};
 const r={left:0,top:0,right:1,bottom:1};f.api.constrainFrameUpdateRect(f.actor,{drawRect:r});
 f.world.getScriptCallbackGlobals=()=>f.shell;f.s.field3068=1<<19;
 assert.doesNotThrow(()=>f.api.contactFrameUpdate(f.actor,0));
});
test('unknown scene height failure preserves acquired/released foot prefix without invented correction',()=>{
 const f=fixture();f.shell.flag2b=0;f.shell.field2ac={left:-1000,top:-1000,right:1000,bottom:1000};
 f.world.global66a820={field0:{address:123}};let calls=0;
 f.world.invokeUnknownNativeFrameConstraintVirtual=()=>{if(++calls===1)return 0;throw Error('scene height');};
 const r={left:0,right:30,top:-50,bottom:50};
 assert.throws(()=>f.api.constrainFrameUpdateRect(f.actor,{drawRect:r}),/scene height/);
 assert.deepEqual(r,{left:0,right:30,top:-50,bottom:50});assert.deepEqual(f.events,['acquire','release',6]);
});

test('contact captures scene table before species dispatch mutates it',()=>{
 const f=fixture(),ownerTable={address:111},oldSceneTable={address:222},newSceneTable={address:333};
 f.s.field0=ownerTable;f.s.field3068=1<<19;
 const scene={field0:oldSceneTable};f.world.global66a820=scene;let emitted=false;
 f.world.invokeUnknownNativeFrameConstraintVirtual=(receiver,table,slot,...args)=>{
  if(receiver===f.actor){
   assert.equal(table,ownerTable);
   if(slot===0x64)return 0;if(slot===0xe8)return 6;if(slot===0xf8)return {x:1,y:2};
   if(slot===0x18){scene.field0=newSceneTable;return 1;}
  }
  assert.equal(receiver,scene);assert.equal(slot,0x10c);assert.equal(table,oldSceneTable);
  assert.deepEqual(args,[{x:1,y:2},1,0,1]);emitted=true;
 };
 f.api.contactFrameUpdate(f.actor,0);assert.equal(emitted,true);
});
test('screen-ball wrapper retains Ballz before live draw-rectangle virtual',()=>{
 const f=fixture(),table=f.s.field0,ballz=f.s.field3080;
 f.s.field0={address:111};
 f.world.invokeUnknownNativeFramePointVirtual=(_actor,_table,slot)=>{assert.equal(slot,0x28);f.s.field3080={changed:true};return {left:9,top:8,right:7,bottom:6};};
 f.world.getGazeBallOffset=(_actor,resource,base,rect,ball)=>{assert.equal(resource,ballz);assert.equal(base,0x31b8);assert.equal(rect.left,9);assert.equal(ball,3);return {x:4,y:5};};
 assert.deepEqual(f.api.invoke(f.actor,table,0xf8,3),{x:4,y:5});
});
