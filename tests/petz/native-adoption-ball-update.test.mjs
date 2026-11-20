import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallUpdate,createNativeBallStaticGlobals} from '../../web/petz/native-adoption-ball-update.js';
import {readFileSync} from 'node:fs';
import {createNativeSharedWorldRouting} from '../../web/petz/native-shared-world-routing.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';

function fixture(kind='yarn'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===(kind==='yarn'?'Toyz/Yarn Ball.toy':'Toyz/Rubber Star Ball.toy'));
 const actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(kind==='yarn'?0x3cdc:0x3c7c),kind,module),s=actor.execution,events=[];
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
  // Star's module +2a8 event 5 reaches the base Alpo event sound; its global sound load is the live callback.
  world.global66a0c0=0;world.global669f40=world.allocateNativePetConstruction(16);world.getNativeAlpoEventSoundStackBytes=(_actor,n)=>new Uint8Array(n);
  world.loadNativeAlpoGlobalSound=()=>{f.events.push('event5');s.field0={};world.invokeUnknownNativeToyUpdateVirtual=(_a,_t,next)=>{assert.equal(next,0x1f8);};return 0;};
  api.runBall(actor);assert.deepEqual(f.events,[['children',8],expected,'event5']);
 }
 const f=fixture(),{s,world,actor}=f,bytes=f.heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
 data.setFloat64(0x3bd0,6,true);data.setFloat64(0x3bd8,6,true);s.flag3669=0;s.field3b64={field0:NATIVE_AREA_TABLES.root};s.field3c24={field114:{field90:0,field98:0}};world.getCursorSprite=()=>({});world.global669760=10;
 world.selectNativeToyFilmstrip4351a0=(_film,name)=>{f.events.push(name);data.setFloat64(0x3bd8,-6,true);};
 world.global66a0c0=0;world.global669f40=world.allocateNativePetConstruction(16);world.getNativeAlpoEventSoundStackBytes=(_actor,n)=>new Uint8Array(n);
 world.loadNativeAlpoGlobalSound=()=>{s.field0={};world.invokeUnknownNativeToyUpdateVirtual=()=>{};return 0;};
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

test('Yarn native unwind drops automatic storage without shifting history; host failures preserve prefix',()=>{
 for(const native of [true,false]){const f=fixture(),failure=Error('failure');if(native)failure.nativeCode=7;f.s.field3c74=12;f.world.runNativeBallUpdate=()=>{throw failure;};
 assert.throws(()=>f.api.runYarn(f.actor),value=>value===failure);assert.equal(f.s.field3c7c,0);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});
test('Yarn captures top before bottom when a live returned rectangle changes during its midpoint read',()=>{
 const f=fixture();f.world.runNativeBallUpdate=()=>{f.s.field0={};};let reads=0,dirty=0;
 f.world.invokeUnknownNativeToyUpdateVirtual=(_actor,_table,slot)=>{
  if(slot===0x28){if(++reads===2){const r={field0:0,field8:0,fieldc:0};Object.defineProperty(r,'field4',{get(){r.fieldc=10;return 0;}});return r;}return rect(0,0,0,10);}
  if(slot===0x48)return;
  if(slot===0x4c){dirty++;return;}
  assert.fail(`Unexpected ${slot}`);
 };
 f.api.runYarn(f.actor);assert.equal(reads,3);assert.equal(dirty,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('Milk/Bone captured Host dispatch preserves live root changes and their distinct run phases',()=>{
 for(const kind of ['milk','bone']){
 const {heap,world}=fixture();createNativeSharedWorldRouting(world,heap).install();
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===(kind==='milk'?'Toyz/Milk Bottle.toy':'Toyz/Bone.toy')),actor=createNativeAdoptionStarterToyConstruction(world).construct(world.allocateNativePetConstruction(0x3cb4),kind,module),s=actor.execution,host=s.field3430,captured=host.field0;
 s.flag3667=1;world.global66a088={fieldc:null};world.global66a098={fieldc:null};world.global66a338={};world.getShlGlobals=()=>({field2f8:999,field2fc:999});
 world.dispatchWorldSpriteUpdate(actor,host,0,captured);assert.equal(heap.stackDiagnostics().frames,0);
 s.flag3667=0;s.field0={};host.field0={};world.dispatchWorldSpriteUpdate(actor,host,0,captured);assert.equal(heap.stackDiagnostics().frames,0);
 const events=[];world.runNativeEdibleAlpoUpdate=()=>events.push('base');world.popNativeEdibleScriptOnHoldPoint=()=>events.push('hold');
 world.invokeNativeMilkUpdateVirtual=(_actor,table,slot)=>{assert.equal(table,s.field0);events.push(slot);if(slot===0x27c)return 0;if(slot===0x18c)return 40;};
 world.dispatchWorldSpriteUpdate(actor,host,8,captured);assert.deepEqual(events,['base',0x27c,0x18c,'hold',0x1ac,...(kind==='milk'?[0x2ec]:[])]);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,0,{...captured}),/native update owner/);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,12,captured),/phase0\/4\/8/);
 }
});

test('Star uses inherited input/history/Ball update and preserves its smaller owning allocation',()=>{
 const f=fixture('star'),{s,world,api,actor,heap}=f,captured=s.field3430.field0;
 s.flag3667=1;world.global66a088={fieldc:null};world.global66a098={fieldc:null};world.global66a338={};world.getShlGlobals=()=>({field2f8:999,field2fc:999});
 api.invoke(actor,captured,0);
 Object.assign(s,{field140:1,field144:2,field148:3,field14c:4});
 api.invoke(actor,captured,4);
 assert.equal(s.field3ba4,1);assert.deepEqual([...new Int32Array(heap.bytes(s.field3ba0).buffer,heap.bytes(s.field3ba0).byteOffset,4)],[1,2,3,4]);
 const head=s.field3c70,ring=[head.field0,head.field4,head.field8];
 world.getCursorSprite=()=>({});
 s.field3c38={};s.field0={changed:true};world.invokeUnknownNativeToyUpdateVirtual=(_owner,table,slot)=>{assert.equal(table,s.field0);if(slot===0x21c)return s.field3c38;if(slot===0x1f8){f.events.push('refresh');return;}assert.fail(`Unexpected Star slot ${slot}`);};
 api.invoke(actor,captured,8);
 assert.deepEqual(f.events,[['children',0],['children',4],['children',8],'refresh']);
 assert.deepEqual([head.field0,head.field4,head.field8],ring);assert.equal(heap.bytes(actor).length,0x3c7c);assert.equal(heap.stackDiagnostics().frames,0);
});

test('Star shared routing honors captured tables and rejects copied or foreign owners',()=>{
 const f=fixture('star'),{actor,s,world,heap}=f;createNativeSharedWorldRouting(world,heap).install();const host=s.field3430,captured=host.field0;
 s.flag3667=0;s.field0={};host.field0={};world.dispatchWorldSpriteUpdate(actor,host,0,captured);
 assert.equal(heap.stackDiagnostics().frames,0);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,0,{...captured}),/native update owner/);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(actor,host,12,captured),/phase0\/4\/8/);
 assert.throws(()=>world.dispatchWorldSpriteUpdate(fixture('star').actor,host,0,captured),/this world heap/);
});
test('static initializer 492b30 gives the ball direction scale binary64 pi in production',()=>{
 assert.deepEqual(createNativeBallStaticGlobals(),{global669760:Math.PI});
 assert.match(readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8'),/Object\.assign\(world,createNativeBallStaticGlobals\(\)\);/);
});
