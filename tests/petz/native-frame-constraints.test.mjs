import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeFamilyRoomLair,NATIVE_LAIR_TABLES} from '../../web/petz/native-family-room-lair.js';
import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeFrameConstraints} from '../../web/petz/native-frame-constraints.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NATIVE_SPECIAL_AREA_TABLES} from '../../web/petz/native-special-area-construction.js';
import {createNativeRawFrameStorage} from '../../web/petz/native-raw-frame-storage.js';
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
test('actual Mouse inside a Lair skips Area-only frame clipping with strict canonical parent RTTI',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},mouse=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),lair=createNativeFamilyRoomLair(world).construct(world.allocateNativePetConstruction(0x3c6c));mouse.execution.field3b64=lair.execution.field3430;const context={drawRect:{left:-100,right:200,top:-300,bottom:400}},before=structuredClone(context);assert.equal(castNativeStartupArea(lair.execution.field3430,world),null);createNativeFrameConstraints(world).constrainFrameUpdateRect(mouse,context);assert.deepEqual(context,before);assert.throws(()=>castNativeStartupArea({field0:{...NATIVE_LAIR_TABLES.host}},world),/unknown Host RTTI/);assert.equal(heap.stackDiagnostics().frames,0);});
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
test('Desktop constrains the pet to a zero horizon and accepts silent footstep cues', () => {
 const f = fixture();
 const desktop = {field0: NATIVE_SPECIAL_AREA_TABLES.transitory};
 f.world.global66a820 = desktop;
 f.s.field3b64 = desktop;
 f.shell.flag2b = 0;
 const context = {drawRect: {left: 10, right: 30, top: -50, bottom: 50}};

 f.api.constrainFrameUpdateRect(f.actor, context);
 assert.deepEqual(context.drawRect, {left: 10, right: 30, top: -20, bottom: 80});

 f.events.length = 0;
 f.s.field3068 = 1 << 19;
 f.api.contactFrameUpdate(f.actor, 0);
 assert.deepEqual(f.events, [6]);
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

test('actual Mouse ground constraint uses Mouse states and target proximity rather than Pet state exclusions',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={flag2b:0},world={...heap.hostServices,getShlGlobals:()=>shell,getScriptCallbackGlobals:()=>shell},api=createNativeFrameConstraints(world);
 const actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),target=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),s=actor.execution;
 const ground=()=>api.invoke(actor,s.field0,0x5c);
 s.field3d04=1;assert.equal(ground(),1);s.field3d04=2;assert.equal(ground(),0);
 s.field3d04=7;s.flag3d64=0;assert.equal(ground(),0);s.flag3d64=1;assert.equal(ground(),1);
 shell.flag2b=1;assert.equal(ground(),0);shell.flag2b=0;
 const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xaf4),'area');area.field0=NATIVE_AREA_TABLES.root;area.field680=world.allocateNativePetConstruction(4);area.field684=1;heap.writePointer(area.field680,0,target);world.global66a820=area;s.field3dc4=target;s.field3d60=0;s.field3d04=3;
 const bounds=(a,x,y)=>Object.assign(a.execution,{field140:x,field148:x,field144:y,field14c:y});bounds(target,100,100);
 for(const [x,y,want]of [[100,51,0],[50,51,1],[150,51,1],[100,50,1]]){bounds(actor,x,y);assert.equal(ground(),want);}
 for(const slot of [0x18,0x60,0x64,0xe8])assert.equal(api.invoke(actor,s.field0,slot,999),0);
});
test('the Editor Area height (+bc) is the imported DownloadArea::GetHorizonAt (4afd20), as for the scene areas',async()=>{
 const {nativeEditorAreaTables}=await import('../../web/petz/native-editor-area-construction.js'),table=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}).root;
 const f=fixture();f.shell.flag2b=0;f.shell.field2ac={left:-1000,top:-1000,right:1000,bottom:1000};f.raw.fieldc=8;const editor={field0:table},calls=[];f.world.global66a820=editor;
 f.world.invokeUnknownNativeFrameConstraintVirtual=()=>assert.fail('Editor +bc is routed');f.world.invokeNativeDownloadAreaFootstepVirtual=(area,t,slot,point)=>{calls.push([area===editor,t===table,slot,point.field0,point.field4]);return 0;};
 const context={drawRect:{left:0,right:30,top:-50,bottom:50}};f.api.constrainFrameUpdateRect(f.actor,context);
 assert.deepEqual(context.drawRect,{left:0,right:30,top:-20,bottom:80});assert.deepEqual(calls.map(c=>c.slice(0,3)),Array(4).fill([true,true,0xbc]));assert.deepEqual(calls[0].slice(3),[15,0]);
});

test('foot mapping reads the current species or custom model on each contact',()=>{
 const {world,api,actor,s}=fixture();
 delete world.getModelBall;
 let reads=0;
 world.getAdjValue=(owner,key)=>{assert.equal(owner,actor);assert.equal(key,1);return reads++%2;};
 const foot=()=>api.invoke(actor,s.field0,0xe8,6);
 assert.equal(foot(),22);assert.equal(foot(),13);
 world.getModelBall=(owner,key)=>{assert.equal(owner,actor);assert.equal(key,6);return 31;};
 assert.equal(foot(),31);assert.equal(reads,2);
 delete world.getModelBall;
 assert.equal(foot(),22);assert.equal(reads,3);
});
