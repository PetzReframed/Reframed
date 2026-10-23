import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativeAdoptionBallConstruction} from '../web/native-adoption-ball-construction.js';
import {createNativeAdoptionBallUpdate} from '../web/native-adoption-ball-update.js';
import {createNativeSharedWorldRouting} from '../web/native-shared-world-routing.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../web/native-toy-resource-inventory.js';
import {NATIVE_AREA_TABLES} from '../web/native-area-construction.js';
import {createNativeAdoptionStarterToyConstruction} from '../web/native-adoption-starter-toy-construction.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Yarn Ball.toy');
 const actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3cdc),'yarn',module),s=actor.execution,events=[];
 const api=createNativeAdoptionBallUpdate(world,(host,slot)=>{assert.equal(host,s.field3430);events.push(['children',slot]);});
 return{heap,world,actor,s,events,api};
}
const rect=(left,top,right,bottom)=>({field0:left,field4:top,field8:right,fieldc:bottom});

test('Yarn input uses native Alpo references and live canonical hover virtuals',()=>{
 const f=fixture(),{s,world,api,actor}=f;s.flag3667=1;
 world.global66a088={fieldc:null};world.global66a098={fieldc:null};world.global66a338={};
 world.getShlGlobals=()=>({field2f8:999,field2fc:999});
 api.invoke(actor,s.field3430.field0,0);
 assert.deepEqual(f.events,[['children',0]]);assert.equal(f.heap.stackDiagnostics().frames,0);
 assert.equal(s.field3c3c.fieldc,null);
});

test('Yarn shifts all nine old samples after the Ball base and publishes the alternating string bounds',()=>{
 const f=fixture(),{s,world,api,actor,heap}=f,host=s.field3430.field0,foreign={changed:true};
 world.runNativeBallUpdate=owner=>{assert.equal(owner,actor);s.field0=foreign;s.field3c74=8;s.field3c78=0;};
 s.field3ba4=1;s.field3ba0=world.allocateNativePetConstruction(16);Object.assign(createNativeHeapRecordViews(heap,s.field3ba0).record(0,16),rect(18,-2,22,2));
 const observed=[];world.invokeUnknownNativeToyUpdateVirtual=(owner,table,slot,out,value)=>{
  assert.equal(owner,actor);assert.equal(table,foreign);
  if(slot===0x34)return Object.assign(out,{field0:0,field4:0});
  if(slot===0x28)return rect(-2,-2,2,2);
  if(slot===0x48){observed.push([slot,[out.field0,out.field4,out.field8,out.fieldc],value]);return;}
  if(slot===0x4c){observed.push([slot,out]);return;}
  assert.fail(`Unexpected virtual ${slot.toString(16)}`);
 };
 api.invoke(actor,host,8);
 assert.equal(s.field3c74,20);assert.equal(s.field3c7c,8);assert.equal(s.field3ccc,1);
 assert.deepEqual(observed,[[0x48,[-16,-19,42,16],0],[0x4c,1]]);
 assert.equal(heap.stackDiagnostics().frames,0);
});

test('Yarn threshold excludes the reaching segment, uses truncation for negative centers and captures live final bounds',()=>{
 const f=fixture(),{s,world,api,actor}=f,host=s.field3430.field0,foreign={};s.field3cc8=5;s.field3c74=-5;s.field3c78=0;
 world.runNativeBallUpdate=()=>{s.field0=foreign;};let reads=0,published;
 world.invokeUnknownNativeToyUpdateVirtual=(_owner,_table,slot,out,value)=>{
  if(slot===0x28){reads++;return reads===3?rect(-20,-20,-10,-10):rect(-5,-5,-2,-2);}
  if(slot===0x48){published=[out.field0,out.field4,out.field8,out.fieldc];assert.equal(value,0);return;}
  if(slot===0x4c){assert.equal(out,1);f.events.push('dirty');return;}
  assert.fail(`Unexpected ${slot}`);
 };
 api.invoke(actor,host,8);assert.deepEqual(published,[-19,-19,12,12]);assert.equal(reads,3);assert.deepEqual(f.events,['dirty']);
});

test('Ball update executes children and handles remaining animation without inventing direction effects',()=>{
 const f=fixture(),{actor,s,world,api}=f,stack={field90:2,field98:0};s.field3c24={field114:stack};world.getCursorSprite=()=>({});
 const raw=f.heap.bytes(actor),data=new DataView(raw.buffer,raw.byteOffset,raw.length);data.setUint8(0x3c68,0);
 world.resetNativeToyFilmstrip435b00=(film,value)=>{assert.equal(film,s.field3c24);assert.equal(value,0);f.events.push('reset');s.field0={changed:true};};
 world.invokeUnknownNativeToyUpdateVirtual=(_owner,_table,slot)=>{assert.equal(slot,0x1f8);f.events.push('refresh');};
 api.runBall(actor);assert.deepEqual(f.events,[['children',8],'reset','refresh']);
});

test('Ball held path retains animation and refreshes after native children',()=>{
 const f=fixture(),{actor,s,world,api}=f;s.field3c38={};world.getCursorSprite=()=>({});
 s.field0={};world.invokeUnknownNativeToyUpdateVirtual=(_owner,_table,slot)=>{f.events.push(slot);if(slot===0x21c)return s.field3c38;if(slot===0x1f8)return;assert.fail();};
 api.runBall(actor);assert.deepEqual(f.events,[['children',8],0x21c,0x1f8]);
});

test('Ball selects all eight native directional sequences and consumes live values between selections',()=>{
 for(const [speed,direction,expected] of [[5,6,'UsedA'],[6,6,'UsedB'],[5,5,'UsedC'],[6,5,'UsedD'],[5,0,'UsedE'],[6,0,'UsedF'],[5,-5,'UsedG'],[6,-5,'UsedH']]){
  const f=fixture(),{s,actor,world,api}=f,bytes=f.heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  data.setFloat64(0x3bd0,speed,true);data.setFloat64(0x3bd8,direction,true);s.flag3669=0;s.field3b64={field0:NATIVE_AREA_TABLES.root};s.field3c24={field114:{field90:0,field98:0}};
  world.getCursorSprite=()=>({});world.global669760=10;
  world.selectNativeToyFilmstrip4351a0=(_film,name)=>f.events.push(name);
  world.invokeUnknownNativeToyUpdateVirtual=(_owner,_table,slot,...args)=>{assert.equal(slot,0x2a8);assert.deepEqual(args,[5,-1]);s.field0={};world.invokeUnknownNativeToyUpdateVirtual=(_a,_t,next)=>{assert.equal(next,0x1f8);};};
  api.runBall(actor);assert.deepEqual(f.events,[['children',8],expected]);
 }
 const f=fixture(),{s,world,actor}=f,bytes=f.heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 data.setFloat64(0x3bd0,6,true);data.setFloat64(0x3bd8,6,true);s.flag3669=0;s.field3b64={field0:NATIVE_AREA_TABLES.root};s.field3c24={field114:{field90:0,field98:0}};world.getCursorSprite=()=>({});world.global669760=10;
 world.selectNativeToyFilmstrip4351a0=(_film,name)=>{f.events.push(name);data.setFloat64(0x3bd8,-6,true);};
 world.invokeUnknownNativeToyUpdateVirtual=(_owner,_table,slot)=>{assert.equal(slot,0x2a8);s.field0={};world.invokeUnknownNativeToyUpdateVirtual=()=>{};};
 f.api.runBall(actor);assert.deepEqual(f.events,[['children',8],'UsedB','UsedH']);
});

test('shared router requires canonical captured Yarn Host and actual physical owner',()=>{
 const f=fixture(),{actor,s,world,heap}=f;createNativeSharedWorldRouting(world,heap).install();const host=s.field3430,captured=host.field0;
 s.flag3667=0;s.field0={changed:true};host.field0={changed:true};world.dispatchWorldSpriteUpdate(actor,host,0,captured);
 assert.equal(heap.stackDiagnostics().frames,0);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,0,{...captured}),/native update owner/);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,12,captured),/phase0\/4\/8/);
 const other=fixture().actor;assert.throws(()=>world.dispatchWorldSpriteUpdate(other,host,0,captured),/this world heap/);
});

test('Yarn unknown base failure preserves stack and does not shift history',()=>{
 const f=fixture(),failure=Object.assign(Error('native failure'),{nativeCode:7});f.s.field3c74=12;f.world.runNativeBallUpdate=()=>{throw failure;};
 assert.throws(()=>f.api.runYarn(f.actor),value=>value===failure);assert.equal(f.s.field3c7c,0);assert.equal(f.heap.stackDiagnostics().frames,1);
});

test('Milk captured Host input uses inherited Alpo bodies while live root and unrelated phase remain explicit',()=>{
 const {heap,world}=fixture();createNativeSharedWorldRouting(world,heap).install();
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Milk Bottle.toy'),actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),'milk',module),s=actor.execution,host=s.field3430,captured=host.field0;
 s.flag3667=1;world.global66a088={fieldc:null};world.global66a098={fieldc:null};world.global66a338={};world.getShlGlobals=()=>({field2f8:999,field2fc:999});
 world.dispatchWorldSpriteUpdate(actor,host,0,captured);assert.equal(heap.stackDiagnostics().frames,0);
 s.flag3667=0;s.field0={};host.field0={};world.dispatchWorldSpriteUpdate(actor,host,0,captured);assert.equal(heap.stackDiagnostics().frames,0);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,0,{...captured}),/native update owner/);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,12,captured),/native update owner/);
});
