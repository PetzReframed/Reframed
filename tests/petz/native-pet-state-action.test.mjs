import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetStateAction} from '../../web/petz/native-pet-state-action.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {normalizePetzAngle as normalizeAngle} from '../../web/petz/motion.js';
import {createNativeAdoptionStarterToyConstruction} from '../../web/petz/native-adoption-starter-toy-construction.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeAlpoEventSound} from '../../web/petz/native-alpo-event-sound.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;const events=[];s.field0={address:0x5b88c0};world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{events.push([a,slot,...args]);if(slot===0x4a0){args[0].field0=0;return 0;}return 0;};return{heap,world,actor,s,events,api:createNativePetStateAction(world)};}
test('entry captures request action and flag before state stores, then viewport and actual script callback',()=>{const f=fixture();f.s.field4b30=505;f.s.flag4b88=2;f.s.flag4b89=1;f.s.flag4b6c=1;f.api.execute(f.actor,1,0);assert.deepEqual(f.events.map(x=>x[1]),[0x8b8,0x4e8,0x4a0]);assert.equal(f.events[0][2],505);assert.equal(f.s.flag3ea0,2);assert.equal(f.s.flag4b89,0);assert.equal(f.s.flag4b6c,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('playback nonzero low byte returns before event consumers and retains original flags',()=>{const f=fixture();f.s.field3068=-1;f.s.flag4b89=1;f.world.invokeNativePetActionStateVirtual=(a,t,slot)=>slot===0x4a0?257:0;f.api.execute(f.actor,0,0);assert.equal(f.s.flag4b89,1);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('exit retires current owned effect then restores first Fudger drift mode, without playback',()=>{const f=fixture(),head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;const target={execution:{field0:{}},head,field130:{field4:0}};f.world.resolveReferenceLinkHead=a=>a.head;constructNativeSpriteReference(f.s.field4ac0);createNativeReferenceLink(f.world).assign(f.s.field4ac0,target);f.api.execute(f.actor,0,1);assert.deepEqual(f.events.map(x=>x[1]),[0x6c,0x600]);assert.equal(f.s.field4acc,null);assert.equal(head.field4,head);assert.equal(f.actor.fudgers['0x1e0'].field8,3);assert.equal(f.actor.fudgers['0x1e0'].field74,0);});
test('live event mask reload sees first gaze callback suppress second event',()=>{const f=fixture();f.world.global66a338={};f.s.field4b2c=f.world.global66a338;f.s.field3068=(1<<5)|(1<<4);const base=f.world.invokeNativePetActionStateVirtual;f.world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{if(slot===0x3b0)f.s.field3068=0;return base(a,t,slot,...args);};f.api.execute(f.actor,0,0);assert.deepEqual(f.events.map(x=>x[1]),[0x4e8,0x4a0,0x3b0]);});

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
test('action event8 on a pet target calls PetSprite::PlayFoleySound (519180, RET 8) as a no-op before the adjective-7 gate',()=>{
 for(const table of [{address:0x5b7e28},{address:0x5b88c0},{address:0x5b92d8}]){const f=targetFixture(),target=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');target.execution.field0=table;target.execution.field3ae0=12;
  f.s.field4b1c=target;f.s.field3068=1<<8;f.world.nextRandom=()=>{throw Error('PlayFoleySound consumes no RNG');};
  f.api.execute(f.actor,0,0);assert.equal(f.s.field4b1c,target);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('action event8 on a pet whose adjective 7 is not 12 uses AlpoSprite::SetUsed: SetGrabbing(0, actor) and no Foley sound',()=>{
 const f=targetFixture(),target=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),t=target.execution,head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;
 t.field0={address:0x5b88c0};t.field3ae0=16;t.field3c24=0;t.field3b70=7;t.field3b6c=3;for(const at of [0x3c2c,0x3c4c])constructNativeSpriteReference(t['field'+at.toString(16)]);
 f.actor.field130={field4:0};f.world.global66a338={};f.world.global66a088={fieldc:null};f.world.resolveReferenceLinkHead=(resource,offset)=>{assert.deepEqual([resource,offset],[f.actor,0x130]);return head;};
 f.s.field4b1c=target;f.s.field3068=1<<8;f.world.nextRandom=()=>{throw Error('no RNG');};
 f.api.execute(f.actor,0,0);assert.equal(t.field3c2c.fieldc,null);assert.equal(t.field3c4c.fieldc,f.actor);assert.equal(t.field3b6c,7);assert.equal(f.heap.stackDiagnostics().frames,0);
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
 f.world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{if(a===hole&&slot===0x18c)return 16;if(slot===0x34)return{x:5,y:6};if(slot===0x350)return 0;if(slot===0x374)return 10;if(slot===0xe8)return args[0];if(slot===0xf8){args[0].field0=args[1];args[0].field4=-args[1];return args[0];}return base(a,t,slot,...args);};
 f.world.invokeNativeActionDirtAreaVirtual=(receiver,table,slot,point)=>{assert.equal(receiver,area);assert.equal(slot,0x104);assert.deepEqual([point.field0,point.field4],[5,6]);return dirt;};
 f.world.invokeNativeHoleVirtual=(a,t,slot,...args)=>{if(slot===0x18c)return depth.value;if(slot===0x190){depth.value=args[1];return;}throw Error('hole slot '+slot);};
 f.world.invokeNativeDirtSpriteVirtual=(a,t,slot,...args)=>{dirtCalls.push([slot,...args.filter(x=>typeof x!=='object')]);return 0;};
 f.api.execute(f.actor,0,0);
 assert.equal(f.s.field4acc,dirt);assert.equal(depth.value,47); //+3 deeper, then -6 fill
 assert.deepEqual(dirtCalls,[[0x98],[0x38,0x14,-0x14],[0xac,0,-1,0],[0x84,2,5],[0x38,0x1b,-0x1b],[0xac,1,-1,0]]);
 assert.equal(dirt.fudgers['0x1e0'].field10|0,normalizeAngle(10-5));assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('State1 event6 bats a non-pet object: rand2(5,20) speed, mirrored heading from two +374 reads, then +274',()=>{
 for(const[heading,angle]of[[-30,98],[40,88],[0,128]]){
  const f=fixture(),toy={execution:{field0:{}}},peer={execution:{field0:{}}},calls=[];f.s.field4b1c=toy;f.s.field4b2c=peer;f.s.field3068=1<<6;f.s.flag4b8a=1;f.world.nextRandom=()=>4*7;
  f.world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=0;return 0;}calls.push([a===f.actor?'pet':a===toy?'toy':'peer',slot,...args]);return slot===0x374?heading:0;};
  f.api.execute(f.actor,0,0);
  assert.deepEqual(calls.filter(c=>c[1]!==0x4e8),[['peer',0x10],['toy',0x280,12],['pet',0x374,f.actor],['pet',0x374,f.actor],['toy',0x288,normalizeAngle(angle)],['toy',0x274,f.actor]]);
 }
});

// 5043fb..504526: the batting cue (event 6) when the target +4b2c is another pet.
function peerFixture(answers){
 const f=fixture(),peer=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet'),toy={execution:{field0:{}}},calls=[];
 f.s.field4b1c=toy;f.s.field4b2c=peer;f.s.field3068=(1<<6)|(1<<8);f.s.flag4b8a=1;
 const who=a=>a===f.actor?'pet':a===peer?'peer':a===toy?'toy':'other';
 f.world.invokeNativePetActionStateVirtual=(a,t,slot,...args)=>{if(slot===0x4a0){args[0].field0=0;return 0;}if(slot!==0x4e8)calls.push([who(a),slot,...args.map(x=>x===f.actor?'pet':x===peer?'peer':x)]);return answers[slot]??0;};
 f.world.callNativePetManagerVirtual=(manager,slot,...args)=>{calls.push(['own manager',slot,...args]);};
 return{...f,peer,toy,calls};
}
test('State1 event18 only resets a pet target in State1 and queues action 0x1fe',()=>{
 for(const [pet,state,reset] of [[1,1,true],[256,1,false],[1,2,false]]){
  const f=peerFixture({0x26c:pet});f.s.field3068=1<<18;f.peer.stateMachine.field4=state;
  f.api.execute(f.actor,0,0);
  const expected=[['pet',0x26c,'peer']];
  if(reset)expected.push(['peer',0x84,2,5],['peer',0xbc],['peer',0x8b8,0x1fe]);
  assert.deepEqual(f.calls,expected);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('State1 event18 routes the live target through pet detection, stack reset and action mapping',()=>{
 const f=peerFixture({}),calls=[];
 f.peer.execution.field0={address:0x5b92d8};f.peer.stateMachine.field4=1;
 // Supply only viewport and playback. The frame event uses the actual action dispatcher.
 f.world.invokeNativePetActionStateVirtual=(_actor,_table,slot,out)=>{
  if(slot===0x4e8)return;
  assert.equal(slot,0x4a0);delete f.world.invokeNativePetActionStateVirtual;
  f.s.field3068=1<<18;out.field0=0;return 0;
 };
 f.world.resetStack=(target,...args)=>{assert.equal(target,f.peer);calls.push(['reset',...args]);};
 f.world.invokeNativePetActionMappingVirtual=(target,_table,slot,...args)=>{
  assert.equal(target,f.peer);assert.equal(target.execution.flag3015,1);
  calls.push([slot,...args]);return 123;
 };
 f.api.execute(f.actor,0,0);
 assert.deepEqual(calls,[['reset',2,5],[0x8bc,0x1fe],[0xac,123,-1,0]]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('State1 event6 on a newborn peer resets it and pushes user action 0x20, then later events still run',()=>{
 const f=peerFixture({0x10:1,0x47c:1,0x18c:12});
 f.api.execute(f.actor,0,0);
 assert.deepEqual(f.calls,[['peer',0x10],['peer',0x47c],['peer',0x84,2,5],['peer',0xbc],['peer',0x8b8,0x20],['toy',0x2a8,2,-1],['toy',0x18c,7]]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('State1 event6 on a peer this pet is a child to adds no goal and ends the action through manager +5c(3)',()=>{
 const f=peerFixture({0x10:1,0x47c:0,0x924:1});
 f.world.invokeNativePetActionStateManagerVirtual=()=>assert.fail('no goal for a peer this pet is a child to');
 f.api.execute(f.actor,0,0);
 assert.deepEqual(f.calls,[['peer',0x10],['peer',0x47c],['pet',0x924,'peer'],['own manager',0x5c,3]],'event 8 is skipped');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('State1 event6 nudges any other peer: GoalToken(65, 100, Empty, this pet, -1,-1,-1) on its manager, then +5c(3)',()=>{
 const f=peerFixture({0x10:1,0x47c:0,0x924:0}),empty=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x3c74),'alpo');
 f.world.global66acf8=empty;f.peer.execution.field3d50={field0:{address:0x5bf1ec}};
 const heads=new Map([f.actor,empty].map(a=>{const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;a.field130??={field4:0};return[a,head];}));f.world.resolveReferenceLinkHead=a=>heads.get(a);
 f.world.invokeNativePetActionStateManagerVirtual=(pet,manager,table,slot,token)=>{
  assert.equal(pet,f.peer);assert.equal(manager,f.peer.execution.field3d50);assert.equal(table,manager.field0);
  f.calls.push(['peer manager',slot,token.field4,token.field38,token.field8.fieldc===empty?'empty':token.field8.fieldc,token.field18.fieldc===f.actor?'pet':token.field18.fieldc,token.field28,token.field2c,token.field30]);
 };
 f.api.execute(f.actor,0,0);
 assert.deepEqual(f.calls,[['peer',0x10],['peer',0x47c],['pet',0x924,'peer'],['peer manager',0x10,65,100,'empty','pet',-1,-1,-1],['own manager',0x5c,3]]);
 for(const head of heads.values())assert.equal(head.field4,head,'the token and its arguments release every link');
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

// 5045c7..504616: events 8 and 9 call the held toy's +2a8 and +274. Each built ball, chew, disc,
// doll and 3D toy reaches its module's own +2a8 (the automatic frame identifies the body: 640 is
// PlayFoleySound 4a8ce0, which Yarn Ball and the Auto-Rolling Ball publish) and its class +274:
// AlpoSprite::SetUsed 4a88f0 releases the toy with the pet pending; Sprite_Chew 495aa0 waits for
// the running sequence. The shared foley plays through the global sound actor (669f40); a toy's own
// +2a4 is silent here because a freshly constructed toy has sound disabled (+18).
test('State1 events 8 and 9 reach each held toy kind\'s own +2a8 and +274 bodies',()=>{
 const NAMES={star:'Rubber Star Ball',yarn:'Yarn Ball',chew:'Chewy Sneaker',toss:'Green Flying Disk',ragdoll:'Unicorn',bone:'Bone',autoroll:'Auto-Rolling Ball'};
 const SIZES={star:0x3c7c,yarn:0x3cdc,chew:0x3c74,toss:0x3ccc,ragdoll:0x3c74,bone:0x3cb4,autoroll:0x3d1c};
 const expected={star:[20,640,20,640],yarn:[640,640],chew:[40,640,40,640],toss:[68,640,68,640],ragdoll:[40,40,640],bone:[20,20,640],autoroll:[640,640]};
 for(const kind of Object.keys(NAMES)){
  const f=targetFixture(),w=f.world,frames=[],sounds=[];
  Object.assign(w,{nextRandom:()=>0,getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0},global66a820:{field0:{address:0x7100}},global66a338:{execution:{}},global66a088:constructNativeSpriteReference({}),
   registerNativeExitHandler:()=>0,invokeNativeAlpoEventSoundAreaVirtual:()=>0,playNativeAlpoGlobalSound:(_a,_r,id)=>sounds.push(id),
   getNativeAlpoEventSoundStackBytes:(_a,size)=>{frames.push(size);return new Uint8Array(size).fill(0xa5);},getNativeFamilyRoomPhaseStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)});
  createNativeAlpoEventSound(w).initialize(w.allocateNativePetConstruction(0x194));w.global66a0c0=1;
  const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;f.actor.field130={field4:0};w.resolveReferenceLinkHead=a=>{assert.equal(a,f.actor);return head;};
  const source=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container===`Toyz/${NAMES[kind]}.toy`),raw=w.allocateNativePetConstruction(SIZES[kind]);
  const toy=['bone','autoroll'].includes(kind)?createNativeAdoptionStarterToyConstruction(w).construct(raw,kind,source):createNativeAdoptionBallConstruction(w).construct(raw,kind,source);
  const chew=['chew','ragdoll'].includes(kind);if(chew)toy.execution.field3c24={field114:{field90:2,field98:1}};
  f.s.field4b1c=toy;f.s.field3068=(1<<8)|(1<<9);
  f.api.execute(f.actor,0,0);
  assert.deepEqual(frames,expected[kind],kind);assert.deepEqual(sounds,['ragdoll','bone'].includes(kind)?[]:[26],kind);
  assert.equal(toy.execution.field3c4c.fieldc,chew?null:f.actor,`${kind} +274`);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

// A pet's held garment (a dropped Flat or More garment, stock or earlier-game) gets the same event 8/9
// calls: the garment module's +2a8 (foley through the shared event sound) and its class +18c/+274.
// Garments are toys (+20 ToySprite 4cfdb0 in Sprite_Clot_Flat 5ad948 and Sprite_Clot_More 5adcac);
// one dropped off a pet falls as a toy (RunClicksDropped 496ef0/4972c0 call the ToySprite body),
// so a pet can pick it up. More: +2a8 496f80, +274 4a88f0 (the modules import both by ordinal).
test('State1 events 8 and 9 reach a held garment\'s own +2a8, stock and earlier-game',async()=>{
 const {createNativeGarmentFactory,NATIVE_GARMENT_MODULES,NATIVE_LEGACY_GARMENT_MODULES}=await import('../../web/petz/native-garment-factory.js');
 const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
 const rows=[NATIVE_GARMENT_MODULES.find(r=>r.kind==='flat'),NATIVE_GARMENT_MODULES.find(r=>r.kind==='more'),NATIVE_LEGACY_GARMENT_MODULES.find(r=>r.container==='Clothes/Elf Hat.clo')];
 for(const row of rows){
  const f=targetFixture(),w=f.world,sounds=[];
  Object.assign(w,{nextRandom:()=>0,nextUnixTime:()=>123,getNativeNullSprite:()=>null,getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0},global66a820:{field0:{address:0x7100}},global66a338:{execution:{}},global66a088:constructNativeSpriteReference({}),
   registerNativeExitHandler:()=>0,invokeNativeAlpoEventSoundAreaVirtual:()=>0,playNativeAlpoGlobalSound:(_a,_r,id)=>sounds.push(id),
   getNativeAlpoEventSoundStackBytes:(_a,size)=>new Uint8Array(size).fill(0xa5),getNativeFamilyRoomPhaseStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)});
  createNativeAlpoEventSound(w).initialize(w.allocateNativePetConstruction(0x194));w.global66a0c0=1;
  const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;f.actor.field130={field4:0};w.resolveReferenceLinkHead=()=>head;
  const info=nativeLoadInfoStorage(w.allocateNativePetConstruction(0x430));info.field308=0;info.field0=15001;
  const api=createNativeGarmentFactory(w,f.heap),m={container:row.container,sha256:row.sha256},garment=api.invokeExport(m,api.getProcAddress(m,'GetSprite'),info,null);
  f.s.field4b1c=garment;f.s.field3068=(1<<8)|(1<<9);
  assert.doesNotThrow(()=>f.api.execute(f.actor,0,0),row.container);
  assert.equal(garment.execution.field3c4c.fieldc,f.actor,`${row.container} +274`); //every garment's +274 is AlpoSprite::SetUsed 4a88f0: released with the pet pending
  assert.equal(f.heap.stackDiagnostics().frames,0,row.container);
 }
});
