import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetStateAction} from '../../web/petz/native-pet-state-action.js';
import {createNativePetStateDispatch} from '../../web/petz/native-pet-state-dispatch.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {normalizePetzAngle as normalizeAngle} from '../../web/petz/motion.js';

// State12 descriptor5bf120, execute527cd0: the State1 body with its own frame and event branches.
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,events=[];s.field0={address:0x5b88c0};
 world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{events.push([a,slot,...args]);if(slot===0x4a0){args[0].field0=0;return 0;}return 0;};
 return{heap,world,actor,s,events,api:createNativePetStateAction(world)};}
test('descriptor5bf120 dispatches the State12 body with its0x74 frame and +4a0 out at0x10',()=>{
 const f=fixture();let frame=null;f.world.getNativeActionRegistry=()=>({field0:Array.from({length:13},(_,i)=>({field0:{address:i===12?0x5bf120:0}}))});
 f.world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{f.events.push([a,slot]);if(slot===0x4a0){const owner=f.heap.owner(args[0]);frame=[f.heap.bytes(owner).length,f.heap.bytes(args[0]).byteOffset-f.heap.bytes(owner).byteOffset];args[0].field0=0;}return 0;};
 createNativePetStateDispatch(f.world).dispatch(f.actor,{field4:12},0,0);
 assert.deepEqual(f.events.map(x=>x[1]),[0x4e8,0x4a0]);assert.deepEqual(frame,[0x74,0x10]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('event6 always runs the target +274(pet) and event13 sets +4b89 without the +47c gate',()=>{
 const f=fixture(),target={execution:{field0:{address:0x42}}};f.s.field4b1c=target;f.s.field3068=(1<<6)|(1<<13);f.s.flag4b8a=0;
 f.api.execute12(f.actor,0,0);
 assert.deepEqual(f.events.map(([a,slot,...args])=>[a===target?'target':'pet',slot,...args.map(x=>x===f.actor?'pet':x)]),[['pet',0x4e8],['pet',0x4a0,f.events[1][2]],['target',0x274,'pet']]);
 assert.equal(f.s.flag4b89,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('event18 resets a peer pet whose global machine is in State1: +84(2,5), +bc, +8b8(0x1fe)',()=>{
 for(const [isPet,current,expected] of [[1,1,[0x10,0x84,0xbc,0x8b8]],[1,4,[0x10]],[0,1,[0x10]]]){
  const f=fixture(),peer={execution:{field0:{address:0x5b88c0},field3d48:{field0:{address:0x5b87d4},field4:current}}},calls=[];f.s.field4b2c=peer;f.s.field3068=1<<18;
  const base=f.world.invokeNativePetActionStateVirtual;f.world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{if(a!==peer)return base(a,t,slot,...args);calls.push([slot,...args]);return slot===0x10?isPet:0;};
  f.api.execute12(f.actor,0,0);assert.deepEqual(calls.map(x=>x[0]),expected);
  if(expected.length>1)assert.deepEqual(calls.slice(1),[[0x84,2,5],[0xbc],[0x8b8,0x1fe]]);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('event18 asks a non-pet target its native +10 and leaves it alone',()=>{
 const f=fixture();delete f.world.invokeNativePetActionStateVirtual;f.world.getShell=()=>({field2ac:{left:0,top:0,right:640,bottom:480}});
 f.world.invokeNativePetActionViewportVirtual=(_a,_t,_slot,out)=>Object.assign(out,{field0:100,field4:100,field8:150,fieldc:150});
 f.world.invokeUnknownNativePetStateVirtual=(_a,_t,slot,out)=>{assert.equal(slot,0x4a0);out.field0=0;return 0;};f.s.field0={address:0x1234};f.world.nextRandom=()=>0;
 f.s.field4b2c=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));f.s.field3068=1<<18;
 f.api.execute12(f.actor,0,0);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('events10/11 on a hole run the shared dig: dirt from area +104, 49c130 dig/fill and the two throws',()=>{
 const f=fixture(),hole={execution:{field0:{address:0x77},field3c24:{field114:{words:[],field90:0,field98:0,field94:64,field84:-1,savedPositions:[],field8c:0}}}},dirt=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x3c6c),'alpo'),area={field0:{address:0x99}},depth={value:50},dirtCalls=[];
 f.s.field4b2c=hole;f.s.field3068=(1<<10)|(1<<11);f.world.global66a820=area;f.world.nextRandom=()=>0;
 dirt.execution.field0={address:0x88};dirt.field130={field4:0};constructNativeSpriteReference(f.s.field4ac0);const heads=new Map();f.world.resolveReferenceLinkHead=t=>{if(!heads.has(t)){const h={};h.field4=h;h.field8=h;heads.set(t,h);}return heads.get(t);};
 const base=f.world.invokeNativePetActionStateVirtual;
 f.world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{if(a===hole&&slot===0x18c)return 16;if(slot===0x34)return{x:5,y:6};if(slot===0x350)return 0;if(slot===0x374)return 10;if(slot===0xe8)return args[0];if(slot===0xf8){args[0].field0=args[1];args[0].field4=-args[1];return args[0];}return base(a,t,slot,...args);};
 f.world.invokeNativeActionDirtAreaVirtual=(receiver,_t,slot,point)=>{assert.equal(receiver,area);assert.equal(slot,0x104);assert.deepEqual([point.field0,point.field4],[5,6]);return dirt;};
 f.world.invokeNativeHoleVirtual=(_a,_t,slot,...args)=>{if(slot===0x18c)return depth.value;if(slot===0x190){depth.value=args[1];return;}throw Error('hole slot '+slot);};
 f.world.invokeNativeDirtSpriteVirtual=(_a,_t,slot,...args)=>{dirtCalls.push([slot,...args.filter(x=>typeof x!=='object')]);return 0;};
 f.api.execute12(f.actor,0,0);
 assert.equal(f.s.field4acc,dirt);assert.equal(depth.value,47);
 assert.deepEqual(dirtCalls,[[0x98],[0x38,0x14,-0x14],[0xac,0,-1,0],[0x84,2,5],[0x38,0x1b,-0x1b],[0xac,1,-1,0]]);
 assert.equal(dirt.fudgers['0x1e0'].field10|0,normalizeAngle(10-5));assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('the Hair Ball spawn (action411, event3) reaches the native toy loader',()=>{
 // Full branch coverage lives in native-toy-spawn.test.mjs.
 const f=fixture();f.s.field4b30=411;f.s.field3068=1<<3;f.world.global66a820={field114:0};
 f.world.loadNativeHostToyDownload=(type,path)=>{throw Error(`load ${type} ${path}`);};
 assert.throws(()=>f.api.execute12(f.actor,0,0),/load 2 \\Resource\\Toyz\\Hair Ball\.toy/);
});

test('the Hair Ball count query asks each live area candidate +68/+18c through the shared candidate dispatcher',()=>{
 // 4ca170 calls the candidate's XSprite::GetShouldIBeDeleted (+68) and AlpoSprite::GetAdjValue (+18c); the browser world has no global hook.
 const f=fixture();f.s.field4b30=411;f.s.field3068=1<<3;const toy=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x3c6c)),rows=f.world.allocateNativePetConstruction(4);toy.execution.field0={address:0x5b88c0};toy.execution.flag1c8=0;toy.execution.field3ae0=17;f.heap.writePointer(rows,0,toy);f.world.global66a820={field110:rows,field114:1};
 f.world.loadNativeHostToyDownload=(type,path)=>{throw Error(`load ${type} ${path}`);};
 assert.throws(()=>f.api.execute12(f.actor,0,0),/load 2 \\Resource\\Toyz\\Hair Ball\.toy/);
});
