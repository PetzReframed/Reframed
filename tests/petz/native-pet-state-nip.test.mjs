import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetStateNip} from '../../web/petz/native-pet-state-nip.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';

// Nip States 76/77 (52e940/52edc0) with Pet+5b0/+5b4/+5b8 hooked or direct.
function fixture({own=0x30,peer=0x4d,returns={},draws=[]}={}){
 const events=[],states=[],manager=[];
 const target={execution:{field0:{address:0x5b92d8},field3d00:{field0:{address:0x5b87d4},field4:peer,field8:0},flag4b8a:0,field4b30:0}};
 const actor={execution:{field0:{address:0x5b88c0},field3d00:{field0:{address:0x5b87d4},field4:own,field8:own},field4b1c:target,field4b30:0,field4b68:0,field4b8c:0,flag4b8a:0,flag4b89:0,flag498c:1,field330c:null,field3d50:{field0:{address:0x5bf1ec}},field3b7c:null,flag3b78:0}};const idle={fieldc:null};idle.field4=idle;idle.field8=idle;actor.execution.field3b7c=idle;
 const queue=[...draws];
 const world={nextRandom:()=>queue.length?queue.shift():0,newNativeNipState:(a,n)=>{states.push(n);},callNativePetManagerVirtual:(m,slot,...args)=>manager.push([slot,...args]),
  invokeNativeNipStateVirtual:(a,t,slot,...args)=>{const who=a===actor?'own':a===target?'peer':'other';events.push([who,slot,...args.filter(x=>typeof x!=='object')]);
   if(slot===0x4a0){args[0].field0=returns.status??1;return returns.pending??0;}
   if(slot===0x760){args[1].field8=returns.lean??0;return;}
   if(slot in returns)return typeof returns[slot]==='function'?returns[slot](...args):returns[slot];return 0;}};
 return{actor,target,s:actor.execution,events,states,manager,world,api:createNativePetStateNip(world)};
}
const slots=f=>f.events.map(e=>e[1]);
test('state76 entry looks at the peer, chooses through +5b0 and leans 0x61 when +760 reports no lead',()=>{
 const f=fixture({returns:{0x374:10,0x5b0:0x100,pending:1}});f.s.field4b68=7;f.s.field4b8c=4;f.api.execute(f.actor,1,0,76);
 assert.deepEqual(slots(f).slice(0,7),[0x3ac,0x68c,0x374,0x5b0,0x760,0x8b8,0x8b8]);assert.deepEqual(f.events[5],['own',0x8b8,0x61]);assert.deepEqual(f.events[6],['own',0x8b8,0x100]);
 assert.deepEqual([f.s.field4b30,f.s.flag4b6c,f.s.flag4b8a,f.s.field4b8c,f.s.field4b68],[0x100,1,0,0,0]);
});
test('state76 update: a standing peer in 0x4c moves the initiator to 0x4d; any other peer state ends the nip',()=>{
 const f=fixture({peer:0x4c});f.api.execute(f.actor,0,0,76);assert.deepEqual(slots(f),[0x84,0xbc]);assert.deepEqual(f.states,[0x4d]);
 const g=fixture({peer:0x30});g.api.execute(g.actor,0,0,76);assert.deepEqual(g.events,[['own',0x5b4,1]]);
});
test('state76 reads a peer built in the runtime\'s memory through its embedded state machine',()=>{
 // Such a pet owns its state machine at +3d00 as actor.stateMachine; the execution record's +3d00 is the pointer
 // slot of the machine's first word (its table). Read there, the nip found no table and stopped the game.
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),built=state=>{
  const pet=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');
  pet.execution.field0={address:0x5b92d8};pet.stateMachine.field0={address:0x5b9270};pet.stateMachine.field4=state;return pet;};
 const f=fixture();f.s.field4b1c=built(0x4c);f.api.execute(f.actor,0,0,76);assert.deepEqual(f.states,[0x4d]);
 const g=fixture();g.s.field4b1c=built(0x30);g.api.execute(g.actor,0,0,76);assert.deepEqual(g.events,[['own',0x5b4,1]]);
});
test('state76 marks completion by action and switches to 0x4e on an unpaired 25% roll',()=>{
 const f=fixture({peer:0x4d,returns:{0x5b0:0x102},draws:[200,200,40]});f.s.field4b30=0xfe;f.s.field4b8c=1;f.s.field4b68=2;f.api.execute(f.actor,0,0,76);
 assert.equal(f.s.flag4b8a,1);assert.deepEqual(slots(f),[0x4a0,0x5b0,0x920,0x924]);assert.deepEqual(f.states,[0x4e]);assert.equal(f.s.flag4b89,1);assert.equal(f.s.field4b30,0x102);
});
test('state76 low rolls end the nip in the native counter windows',()=>{
 const f=fixture({peer:0x4d,draws:[16]});f.s.field4b68=3;f.api.execute(f.actor,0,0,76);assert.deepEqual(f.events.at(-1),['own',0x5b4,1]);
 const g=fixture({peer:0x4d,draws:[200,36]});g.s.field4b68=5;g.api.execute(g.actor,0,0,76);assert.deepEqual(g.events.at(-1),['own',0x5b4,1]);
 const h=fixture({peer:0x4d,returns:{0x5b0:0x100},draws:[200,200,200]});h.s.field4b68=1;h.api.execute(h.actor,0,0,76);assert.deepEqual(slots(h).slice(-2),[0x8b8,0x4a0]);assert.equal(h.s.field4b68,2);
});
test('exit ends the nip unless the pet is already in its partner state',()=>{
 for(const [id,own,ends] of[[76,0x30,true],[76,0x4d,false],[76,0x4e,false],[77,0x4c,false],[77,0x4d,true]]){const f=fixture({own});f.api.execute(f.actor,0,1,id);assert.deepEqual(f.events,ends?[['own',0x5b4,0]]:[]);assert.equal(f.s.field3b8c,-1);}
});
test('state77 answers a completed peer action and follows a peer already in 0x4e',()=>{
 const f=fixture({peer:0x4e});f.s.field4b30=1;f.target.execution.flag4b8a=1;f.api.execute(f.actor,0,0,77);assert.deepEqual(slots(f),[0x84,0xbc]);assert.deepEqual(f.states,[0x4e]);assert.equal(f.s.flag4b89,0);
 const g=fixture({peer:0x4c,returns:{0x5b8:0x101},draws:[200,200,200]});g.s.field4b30=1;g.target.execution.flag4b8a=1;g.api.execute(g.actor,0,0,77);
 assert.deepEqual(slots(g).slice(0,5),[0x84,0xbc,0x5b8,0x8b8,0x760]);assert.equal(g.target.execution.flag4b8a,0);
});
test('state77 pauses the peer and moves to 0x4c on an unpaired 25% roll with a response action',()=>{
 const f=fixture({peer:0x4c,returns:{0x5b8:0x103},draws:[200,200,40]});f.s.field4b30=0x102;f.s.field4b68=1;f.api.execute(f.actor,0,0,77);
 assert.deepEqual(f.events.slice(-2),[['own',0x924],['peer',0x3a0,-1,0x29a]]);assert.deepEqual(f.states,[0x4c]);
});
test('Pet+5b0 52f540 rolls a nip when facing away and otherwise queues a mate-point approach returning71',()=>{
 const near=fixture({returns:{0x374:(t)=>t===undefined?0:128},draws:[60]});near.s.field4b30=0;
 let n=0;near.world.invokeNativeNipStateVirtual=(a,t,slot)=>{if(slot===0x374)return n++===0?0:128;return 0;};assert.equal(near.api.choice(near.actor),0x102);
 const far=fixture({draws:[0,40]}),words=[];let calls=0;
 far.world.invokeNativeNipStateVirtual=(a,t,slot,...args)=>{if(slot===0x374)return calls++===1?0:10;if(slot===0x8f4)return Object.assign(args[0],{field0:5,field4:6});if(slot===0x3e0){assert.deepEqual(args.slice(1),[5,6,10,0,25,0]);return Object.assign(args[0],{field0:70,field4:80});}if(slot===0xe8){assert.equal(args[0],10);return 33;}if(slot===0x90)words.push(...args[0]);return 0;};
 assert.equal(far.api.choice(far.actor),0x47);assert.deepEqual([far.s.field3cc4,far.s.field3cc8],[70,80]);
 assert.deepEqual(words,[0x40000039,0,0x7d0,0x4000003a,0,-116,0x40000004,33,70,80,0x40000063]);
});
test('Pet+5b8 52f6d0 maps the peer action once marked complete',()=>{
 const f=fixture();const peer=f.target;assert.equal(f.api.response(peer),1);peer.execution.flag4b8a=1;
 for(const [a,b] of[[0xfe,0xff],[0x100,0x101],[0x102,0x103],[0x104,0x105],[0x106,0x107],[0x108,0x109],[0x50,0]]){peer.execution.field4b30=a;assert.equal(f.api.response(peer),b);}
 peer.execution.field4b30=0x47;f.world.nextRandom=()=>0;assert.equal(f.api.response(peer),1);f.world.nextRandom=()=>4;assert.equal(f.api.response(peer),0xff);
});
test('Pet+5b4 52f4e0 runs once per nip and ends the goal with3 only when asked',()=>{
 const f=fixture();f.api.end(f.actor,1);assert.deepEqual(f.events,[['own',0x84,0,5]]);assert.deepEqual(f.manager,[[0x5c,3]]);assert.equal(f.s.flag498c,0);
 f.api.end(f.actor,1);assert.equal(f.events.length,1);
 const g=fixture();g.s.field330c={execution:{field0:{address:0x5b88c0}}};g.world.invokeNativeNipStateVirtual=(a,t,slot,...args)=>{g.events.push([slot,...args]);return slot===0x10?1:0;};g.api.end(g.actor,0);assert.deepEqual(g.events,[[0x10],[0x3a0,-1,0x29a]]);assert.deepEqual(g.manager,[]);
});
test('facing away moves the peer off its +3b7c link and links the nipping pet with code2',async()=>{
 const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js'),{createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js'),{constructNativeSpriteReference}=await import('../../web/petz/native-reference-link.js');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),make=address=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);constructNativeSpriteReference(a.execution.field3b7c);return a;};
 // Each pet's state is in its embedded state machine (+3d00, actor.stateMachine), as a built pet has it.
 const actor=make(0x5b88c0),peer=make(0x5b92d8),s=actor.execution;s.field4b1c=peer;
 Object.assign(actor.stateMachine,{field0:{address:0x5b8858},field4:0x30,field8:0x30});Object.assign(peer.stateMachine,{field0:{address:0x5b9270},field4:0x4d,field8:0});
 const world={...heap.hostServices,nextRandom:()=>0,resolveReferenceLinkHead:a=>heads.get(a),invokeNativeNipStateVirtual:(a,t,slot,...args)=>{if(slot===0x374)return 100;if(slot===0x4a0)return 1;return 0;}};
 createNativePetStateNip(world).execute(actor,1,0,76);
 assert.equal(s.field3b7c.fieldc,peer);assert.equal(s.field3b8c,2);assert.equal(s.flag3b78,1);assert.equal(peer.execution.field3b8c,-1);assert.equal(peer.execution.field3b7c.fieldc,null);
 assert.equal(heads.get(peer).field4,s.field3b7c);assert.equal(heap.stackDiagnostics().frames,0);
});
