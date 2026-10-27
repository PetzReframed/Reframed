import {nativePetzInfoTraits} from '../web/native-petz-info-storage.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetStateAction} from '../web/native-pet-state-action.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage} from '../web/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../web/native-reference-link.js';
import {createNativeFamilyRoomToyConstruction} from '../web/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../web/native-family-room-toy-resource-inventory.js';
import {createNativeFamilyRoomToyPhases} from '../web/native-family-room-toy-phases.js';
import {createNativeCaseConstruction} from '../web/native-case-construction.js';
import {normalizePetzAngle as normalizeAngle} from '../web/motion.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;const events=[];s.field0={address:0x5b88c0};world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{events.push([a,slot,...args]);if(slot===0x4a0){args[0].field0=0;return 0;}return 0;};return{heap,world,actor,s,events,api:createNativePetStateAction(world)};}
test('entry captures request action and flag before state stores, then viewport and actual script callback',()=>{const f=fixture();f.s.field4b30=505;f.s.flag4b88=2;f.s.flag4b89=1;f.s.flag4b6c=1;f.api.execute(f.actor,1,0);assert.deepEqual(f.events.map(x=>x[1]),[0x8b8,0x4e8,0x4a0]);assert.equal(f.events[0][2],505);assert.equal(f.s.flag3ea0,2);assert.equal(f.s.flag4b89,0);assert.equal(f.s.flag4b6c,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('playback nonzero low byte returns before event consumers and retains original flags',()=>{const f=fixture();f.s.field3068=-1;f.s.flag4b89=1;f.world.invokeNativePetActionStateVirtual=(a,t,slot)=>slot===0x4a0?257:0;f.api.execute(f.actor,0,0);assert.equal(f.s.flag4b89,1);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('exit retires current owned effect then restores first Fudger drift mode, without playback',()=>{const f=fixture(),head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;const target={execution:{field0:{}},head,field130:{field4:0}};f.world.resolveReferenceLinkHead=a=>a.head;constructNativeSpriteReference(f.s.field4ac0);createNativeReferenceLink(f.world).assign(f.s.field4ac0,target);f.api.execute(f.actor,0,1);assert.deepEqual(f.events.map(x=>x[1]),[0x6c,0x600]);assert.equal(f.s.field4acc,null);assert.equal(head.field4,head);assert.equal(f.actor.fudgers['0x1e0'].field8,3);assert.equal(f.actor.fudgers['0x1e0'].field74,0);});
test('live event mask reload sees first gaze callback suppress second event and unsupported interaction remains explicit',()=>{const f=fixture();f.world.global66a338={};f.s.field4b2c=f.world.global66a338;f.s.field3068=(1<<5)|(1<<4);const base=f.world.invokeNativePetActionStateVirtual;f.world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{if(slot===0x3b0)f.s.field3068=0;return base(a,t,slot,...args);};f.api.execute(f.actor,0,0);assert.deepEqual(f.events.map(x=>x[1]),[0x4e8,0x4a0,0x3b0]);f.s.field3068=1<<6;f.s.flag4b8a=1;assert.throws(()=>f.api.execute(f.actor,0,0),/5043e8/);});

function targetFixture(){
 const f=fixture();delete f.world.invokeNativePetActionStateVirtual;
 // Isolate playback and viewport geometry; target event dispatch remains native.
 f.s.field0={address:0x1234};f.world.getShell=()=>({field2ac:{left:0,top:0,right:640,bottom:480}});
 f.world.invokeNativePetActionViewportVirtual=(_a,_t,slot,out)=>{assert.equal(slot,0x328);Object.assign(out,{field0:100,field4:100,field8:150,fieldc:150});};
 f.world.invokeUnknownNativePetStateVirtual=(a,_t,slot,out)=>{assert.equal(a,f.actor);assert.equal(slot,0x4a0);out.field0=0;return 0;};
 return f;
}
test('action event9 reaches the original post selector, captures its table before RNG and retires both automatic frames',()=>{
 const f=targetFixture(),post=createNativeFamilyRoomToyConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c74),inventory[3]),table=post.execution.field0,foreign={};
 f.s.field4b1c=post;f.s.field3068=1<<9;let scratch,calls=0;
 f.world.getNativeFamilyRoomToySoundStackBytes=(a,size)=>{assert.equal(a,post);assert.equal(size,20);scratch=new Uint8Array(size).fill(0xa5);return scratch;};
 f.world.nextRandom=()=>{post.execution.field0=foreign;return 32767;};
 f.world.invokeNativeFamilyRoomToyUpdateVirtual=(a,t,slot,...args)=>{
  if(slot===0x2a8){assert.equal(t,table);assert.deepEqual(args,[8,-1]);return createNativeFamilyRoomToyPhases(f.world).soundEvent(a,'post',...args);}
  assert.equal(slot,0x2a4);
  calls++;assert.equal(a,post);assert.equal(t,table);assert.deepEqual(args.slice(1),[7,0,100,0,0]);assert.equal(f.heap.bytes(args[0]).byteOffset,scratch.byteOffset);
 };
 f.api.execute(f.actor,0,0);assert.equal(calls,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('action target dispatch rejects an unknown table instead of applying a toy sound implementation',()=>{
 const f=targetFixture(),target=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x3c74),'alpo');target.execution.field0={address:0x123456};f.s.field4b1c=target;f.s.field3068=1<<9;
 assert.throws(()=>f.api.execute(f.actor,0,0),/slot0x2a8, EXE:0x123456/);
});
test('action event9 uses the Case inherited event handler, whose event8 performs no playback after material lookup',()=>{
 const f=targetFixture();f.world.nextRandom=()=>0;const target=createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc));
 f.s.field4b1c=target;f.s.field3068=1<<9;f.world.global66a0c0=1;let calls=0;
 f.world.getNativeAlpoEventSoundStackBytes=(a,size)=>{assert.equal(a,target);assert.equal(size,640);calls++;return new Uint8Array(size).fill(0xa5);};
 f.world.nextRandom=()=>{throw Error('event8 must not consume RNG');};f.world.playNativeAlpoGlobalSound=()=>{throw Error('event8 must not play inherited sound');};
 for(const material of [8,9,10,11,15,23,0]){target.execution.field3ae0=material;f.api.execute(f.actor,0,0);assert.equal(f.heap.stackDiagnostics().frames,0);}
 assert.equal(calls,7);
});
test('action event8 reloads its target after sound before the material gate and Case use callback',()=>{
 for(const material of [12,0]){const f=targetFixture();f.world.nextRandom=()=>0;const make=()=>createNativeCaseConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x43bc)),first=make(),second=make(),calls=[];
  f.s.field4b1c=first;f.s.field3068=1<<8;second.execution.field3ae0=material;
  f.world.invokeNativeCasePhaseVirtual=(a,_t,slot,...args)=>{calls.push([a,slot]);if(slot===0x2a8){assert.equal(a,first);assert.deepEqual(args,[2,-1]);f.s.field4b1c=second;}else{assert.equal(a,second);assert.equal(slot,0x274);assert.deepEqual(args,[f.actor]);}};
  f.api.execute(f.actor,0,0);assert.deepEqual(calls,material===12?[[first,0x2a8]]:[[first,0x2a8],[second,0x274]]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});


test('event13 dispatches the real infant predicate: ages0..5 skip licking; signed out-of-range ages enable licking',()=>{
 for(const age of [-1,0,5,6]){const f=targetFixture(),raw=f.world.allocateNativePetConstruction(9*0x2c),traits=nativePetzInfoTraits(raw);
  f.s.field4b64={field9b0:{field0:raw}};traits[8].field0={address:0x5a95bc};traits[8].field4=age;f.s.field3068=1<<13;
  f.world.invokeUnknownNativePetStateVirtual=(_a,_t,slot,out)=>{assert.equal(slot,0x4a0);out.field0=0;f.s.field0={address:0x5b88c0};return 0;};
  if(age>=0&&age<6){f.api.execute(f.actor,0,0);assert.equal(f.s.flag4b89,0);assert.equal(f.heap.stackDiagnostics().frames,0);}
  else{f.api.execute(f.actor,0,0);assert.equal(f.s.flag4b89,1);assert.equal(f.heap.stackDiagnostics().frames,0);}
 }
});


test('licking events preserve captured RNG, update actual trait, then read live event mask',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(9*0x2c),traits=nativePetzInfoTraits(raw);
 f.s.field4b64={field9b0:{field0:raw}};traits[0].field0={address:0x5a95bc};traits[0].field4=10;traits[0].field8=0;
 f.s.flag4b89=1;f.s.field3068=(1<<14)|(1<<15)|(1<<16);const draws=[196,76,36],alerts=[];
 f.world.nextRandom=function(){assert.equal(this,f.world);return draws.shift();};
 f.world.invokeNativePetActionStateVirtual=(_a,_t,slot,...args)=>{
  if(slot===0x4a0){args[0].field0=0;return 0;}if(slot===0x4e8)return;
  if(slot===0x410){assert.deepEqual(args,[0,1,3]);f.world.nextRandom=()=>{throw Error('must retain RNG');};return 2;}
  assert.equal(slot,0x820);alerts.push(args[0]);if(args[0]===20)f.s.field3068=0;
 };
 f.api.execute(f.actor,0,0);assert.equal(traits[0].field4,12);assert.deepEqual(alerts,[19,20]);assert.deepEqual(draws,[]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('licking strict thresholds skip optional work and event16 still alerts without RNG',()=>{
 const f=fixture();f.s.flag4b89=1;f.s.field3068=(1<<14)|(1<<15)|(1<<16);const draws=[200,40];f.world.nextRandom=()=>draws.shift();
 f.api.execute(f.actor,0,0);assert.deepEqual(f.events.map(x=>x[1]),[0x4e8,0x4a0,0x820]);assert.equal(f.events[2][2],8);assert.deepEqual(draws,[]);
});


test('licking retains trait receiver/table across mapping callback before both successful probability branches',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(9*0x2c),traits=nativePetzInfoTraits(raw),captured={address:0x1234},replacement={address:0x5678};
 f.s.field4b64={field9b0:{field0:raw}};traits[0].field0=captured;f.s.flag4b89=1;f.s.field3068=1<<14;let updates=0,draws=0;
 f.world.nextRandom=()=>{draws++;return 0;};
 f.world.invokeNativePetActionStateVirtual=(_a,_t,slot,...args)=>{if(slot===0x4a0){args[0].field0=0;return 0;}if(slot===0x4e8)return;if(slot===0x410){traits[0].field0=replacement;return 3;}assert.equal(slot,0x820);assert.deepEqual(args,[19]);};
 f.world.invokeNativeBiorhythmTraitVirtual=(trait,table,slot,amount)=>{assert.equal(trait,traits[0]);assert.equal(table,captured);assert.equal(slot,0x14);assert.equal(amount,3);updates++;};
 f.api.execute(f.actor,0,0);assert.equal(updates,1);assert.equal(draws,2);assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('licking reloads automatic local0 after mapping mutates the retained playback frame alias',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(9*0x2c),traits=nativePetzInfoTraits(raw),original={address:0x1234},replacement={address:0x5678};let frame,updates=0;
 f.s.field4b64={field9b0:{field0:raw}};traits[0].field0=original;f.s.flag4b89=1;f.s.field3068=1<<14;const draws=[0,80];f.world.nextRandom=()=>draws.shift();
 f.world.invokeNativePetActionStateVirtual=(_a,_t,slot,...args)=>{if(slot===0x4a0){frame=f.heap.owner(args[0]);args[0].field0=0;return 0;}if(slot===0x4e8)return;assert.equal(slot,0x410);assert.equal(f.heap.readPointer(frame,0),original);f.heap.writePointer(frame,0,replacement);return 2;};
 f.world.invokeNativeBiorhythmTraitVirtual=(trait,table,slot,value)=>{assert.equal(trait,traits[0]);assert.equal(table,replacement);assert.equal(slot,0x14);assert.equal(value,2);updates++;};
 f.api.execute(f.actor,0,0);assert.equal(updates,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('events10/11 on a hole target take the dirt sprite, dig through 49c130 and throw dirt from balls 0x14/0x1b',()=>{
 const f=fixture(),hole={execution:{field0:{address:0x77},field3c24:{field114:{words:[],field90:0,field98:0,field94:64,field84:-1,savedPositions:[],field8c:0}}}},dirt=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x3c6c),'alpo'),area={field0:{address:0x99}},depth={value:50},dirtCalls=[];
 f.s.field4b2c=hole;f.s.field3068=(1<<10)|(1<<11);f.world.global66a820=area;f.world.nextRandom=()=>0;
 dirt.execution.field0={address:0x88};dirt.field130={field4:0};constructNativeSpriteReference(f.s.field4ac0);const heads=new Map();f.world.resolveReferenceLinkHead=t=>{if(!heads.has(t)){const h={};h.field4=h;h.field8=h;heads.set(t,h);}return heads.get(t);};
 const base=f.world.invokeNativePetActionStateVirtual;
 f.world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{if(a===hole&&slot===0x18c)return 16;if(slot===0x34)return{field0:5,field4:6};if(slot===0x350)return 0;if(slot===0x374)return 10;if(slot===0xe8)return args[0];if(slot===0xf8){args[0].field0=args[1];args[0].field4=-args[1];return args[0];}return base(a,t,slot,...args);};
 f.world.invokeNativeActionDirtAreaVirtual=(receiver,table,slot,point)=>{assert.equal(receiver,area);assert.equal(slot,0x104);assert.deepEqual([point.field0,point.field4],[5,6]);return dirt;};
 f.world.invokeNativeHoleVirtual=(a,t,slot,...args)=>{if(slot===0x18c)return depth.value;if(slot===0x190){depth.value=args[1];return;}throw Error('hole slot '+slot);};
 f.world.invokeNativeDirtSpriteVirtual=(a,t,slot,...args)=>{dirtCalls.push([slot,...args.filter(x=>typeof x!=='object')]);return 0;};
 f.api.execute(f.actor,0,0);
 assert.equal(f.s.field4acc,dirt);assert.equal(depth.value,47); //+3 deeper, then -6 fill
 assert.deepEqual(dirtCalls,[[0x98],[0x38,0x14,-0x14],[0xac,0,-1,0],[0x84,2,5],[0x38,0x1b,-0x1b],[0xac,1,-1,0]]);
 assert.equal(dirt.fudgers['0x1e0'].field10|0,normalizeAngle(10-5));assert.equal(f.heap.stackDiagnostics().frames,0);
});
