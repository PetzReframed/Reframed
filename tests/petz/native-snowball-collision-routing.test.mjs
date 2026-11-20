import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSnowball} from '../../web/petz/native-snowball.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSnowSprite} from '../../web/petz/native-snow-sprite.js';
import {createNativeSnowSceneProps} from '../../web/petz/native-snow-scene-props.js';
import {createNativeFamilyRoomLair} from '../../web/petz/native-family-room-lair.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {NATIVE_SNOW_SCENE_MODULE_SHA256} from '../../web/petz/native-snow-scene-construction.js';

// Real constructors and canonical tables; only the borrowed candidate query is
// supplied as a component boundary. Selected geometry/velocity is explicit test
// input, not evidence of naturally generated gameplay contacts.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0,getNativeSnowballStackBytes:(_a,n)=>new Uint8Array(n),global66a810:{field4:{fieldc:{}}}};
 const module={container:'Area/Snow Scene.env',sha256:NATIVE_SNOW_SCENE_MODULE_SHA256},allocate=n=>world.allocateNativePetConstruction(n);
 const snowModule=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Snowballz.toy');
 const ball=createNativeAdoptionBallConstruction(world).construct(allocate(0x3cac),'snwb',snowModule);
 const ground=createNativeSnowSprite(world).construct(allocate(0x3c74)),props=createNativeSnowSceneProps(world);
 const lights=props.construct('lights',allocate(0x3c74),module),smoke=props.construct('smoke',allocate(0x3c74),module);
 const lair=createNativeFamilyRoomLair(world).construct(allocate(0x3c6c),module),suitcase=createNativeCaseConstruction(world).construct(allocate(0x43bc));
 const family=createNativeFamilyRoomToyConstruction(world),bag=family.construct(allocate(0x3c84),NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Coal Bag.toy'));
 const rect=(a,r)=>{[a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c]=r;};
 const motion=(a,speed,direction)=>{const b=heap.bytes(a),d=new DataView(b.buffer,b.byteOffset,b.length);d.setFloat64(0x3bd0,speed,true);d.setFloat64(0x3bd8,direction,true);};
 for(const a of [ball,ground,lights,smoke,lair,suitcase,bag]){rect(a,[0,0,20,20]);motion(a,0,0);}
 motion(ball,20,0);
 let candidates=[];
 world.queryNativeSnowballCandidates=(_scene,out)=>{world.freeNativePetConstruction(out.field0);out.field0=allocate(candidates.length*4);candidates.forEach((a,i)=>heap.writePointer(out.field0,i*4,a));out.field4=out.field8=candidates.length;};
 return{heap,world,ball,ground,lights,smoke,lair,suitcase,bag,rect,motion,setCandidates:a=>{candidates=a;},api:createNativeSnowball(world)};
}

test('actual Snow ground, lights, smoke and Lair are classified before a Case collision without toy-only dispatch',()=>{
 const f=fixture(),before=f.heap.diagnostics();f.setCandidates([f.ground,f.lights,f.smoke,f.lair,f.bag,f.ball,f.suitcase]);
 assert.equal(f.api.collision(f.ball),f.suitcase);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('canonical Coal Bag physical/adjective gates and relative motion use live native getters',()=>{
 const f=fixture(),s=f.bag.execution;s.flag3669=1;s.field3b28=69;s.field3ae4=41;f.setCandidates([f.bag]);
 assert.equal(f.api.collision(f.ball),f.bag);
 s.flag3669=0;assert.equal(f.api.collision(f.ball),null);s.flag3669=1;
 s.field3b28=70;assert.equal(f.api.collision(f.ball),null);s.field3b28=69;
 f.motion(f.bag,10,0);assert.equal(f.api.collision(f.ball),null,'same-direction relative speed10 is below threshold16');
 f.motion(f.bag,10,Math.PI);assert.equal(f.api.collision(f.ball),f.bag,'opposing direction produces relative speed30');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('unknown lookalike target tables retain explicit rejection instead of inheriting canonical routes',()=>{
 const f=fixture();f.setCandidates([f.ground]);const clone={...f.ground.execution.field0};Object.defineProperty(f.ground.execution,'field0',{get:()=>clone});
 assert.throws(()=>f.api.collision(f.ball),/invokeUnknownNativeToyUpdateVirtual.*slot0x188/);
});

test('actual Flowers butterfly keeps constant speed1 while reading its inherited live direction',()=>{
 const f=fixture(),module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Flowers.toy');
 const butterfly=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3cbc),module,true),s=butterfly.execution;
 f.rect(butterfly,[0,0,20,20]);s.flag3669=1;s.field3b28=69;s.field3ae4=41;
 f.motion(f.ball,16,0);f.motion(butterfly,100,0);f.setCandidates([butterfly]);
 assert.equal(f.api.collision(f.ball),null,'actual speed1 yields relative15; raw100 would falsely collide');
 f.motion(butterfly,100,Math.PI);assert.equal(f.api.collision(f.ball),butterfly,'inherited angle yields relative17');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('actual Red Toy Car target answers its module GetSpeed10 (100012a0) to Collision 10001c16, not its stored speed',()=>{
 const f=fixture(),module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Red Toy Car.toy');f.world.getNativeRedToyCarStackBytes=(_a,n)=>new Uint8Array(n);
 const car=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3cbc),module),s=car.execution;
 f.rect(car,[0,0,20,20]);s.flag3669=1;s.field3b28=69;s.field3ae4=41;
 f.motion(f.ball,16,0);f.motion(car,100,0);f.setCandidates([car]);
 assert.equal(f.api.collision(f.ball),null,'actual speed10 yields relative6; raw100 would falsely collide');
 f.motion(car,100,Math.PI);assert.equal(f.api.collision(f.ball),car,'inherited angle yields relative26');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
