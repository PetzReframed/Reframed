import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetTugEndStates} from '../../web/petz/native-pet-state-tug-ends.js';
import {createNativePetState46} from '../../web/petz/native-pet-state46.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// States 56/58/60 after a tug and State46 after a wall drop, with hooked owner
// virtuals; reference links, state requests and stack frames are real.
function fixture({draws=[396],hook='invokeNativeTugEndStateVirtual'}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[],states=[];
 const make=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};Object.assign(a,{kind:'pet',id:heads.size+1,guidHex:'0'.repeat(32)});const head={};head.field4=head;head.field8=head;heads.set(a,head);for(const o of[0x3b7c,0x4b10])constructNativeSpriteReference(a.execution['field'+o.toString(16)]);return a;};
 const actor=make(),peer=make(),toy=make(),s=actor.execution;s.field4b1c=peer;s.field3d50={field0:{address:0x1234}};
 const shell={field2ac:0,field2b0:10,field2b4:640,field2b8:480};
 const world={...heap.hostServices,resolveReferenceLinkHead:a=>heads.get(a),getShell:()=>shell,nextRandom:()=>draws.length>1?draws.shift():draws[0],
  callNativePetManagerVirtual:(m,slot,...args)=>events.push(['manager',slot,...args]),petStateMachineNewState:(a,id)=>states.push(id),
  [hook]:(a,t,slot,...args)=>{const who=a===actor?'own':a===toy?'toy':a===peer?'peer':'other';events.push([who,slot,...args.map(x=>x===actor?'self':x===peer?'peer':typeof x==='object'&&x&&!Array.isArray(x)?'obj':x)]);
   if(slot===0x4a0){args[0].field0=world.mask??0;return world.pending??0;}if(slot===0x374)return world.angle??0;if(slot===0x18c)return world.toyKind??0;
   if(slot===0x318){args[0].field0=world.x??100;args[0].field4=50;return args[0];}if(slot===0xe8)return 7;if(slot===0x8b4)return 99;return 0;}};
 return{heap,actor,peer,toy,s,world,events,states};
}
const own=(f,slot)=>f.events.filter(e=>e[0]==='own'&&e[1]===slot);
test('state56 keep-toy entry, exit unless snag-hanging next, and completion into state34',()=>{
 const f=fixture();const api=createNativePetTugEndStates(f.world);api.execute56(f.actor,1,0);
 assert.deepEqual(f.events.slice(0,3),[['own',0x84,2,5],['own',0xbc],['own',0x8b8,0xcc]]);assert.deepEqual(f.events.at(-1),['own',0x4a4]);
 for(const next of[0x22,4]){const g=fixture();g.s.field3d08=next;createNativePetTugEndStates(g.world).execute56(g.actor,0,1);assert.deepEqual(own(g,0x620),next===0x22?[]:[['own',0x620,0]]);}
 const h=fixture();h.world.mask=1;createNativePetTugEndStates(h.world).execute56(h.actor,0,0);assert.deepEqual(h.states,[0x22]);assert.deepEqual(own(h,0x4a4),[]);assert.equal(h.heap.stackDiagnostics().frames,0);
});
test('state58 hand-over entry disables goals, takes the facing-away link and requests 0x61/0xcd with alert 0x26',()=>{
 const f=fixture();f.world.angle=-70;f.peer.execution.field3b7c.fieldc=null;
 createNativePetTugEndStates(f.world).execute58(f.actor,1,0);
 assert.deepEqual(f.events[0],['manager',0x2c,0]);assert.deepEqual([f.s.flag3ea0,f.s.flag496c,f.s.flag3b78,f.s.field3b8c,f.peer.execution.field3b8c],[0,1,1,2,-1]);
 assert.equal(f.s.field3b7c.fieldc,f.peer);assert.deepEqual(own(f,0x8b8).slice(0,2),[['own',0x8b8,0x61],['own',0x8b8,0xcd]]);assert.deepEqual(own(f,0x820)[0],['own',0x820,0x26]);
 const near=fixture();near.world.angle=64;createNativePetTugEndStates(near.world).execute58(near.actor,1,0);assert.equal(near.s.field3b7c.fieldc,null);assert.equal(near.s.flag3b78??0,0);
});
test('state58 exit releases the link and calls +620(0) unless the next state is 59 or 60',()=>{
 for(const next of[0x3b,0x3c,4]){const f=fixture();f.s.field3d08=next;createNativePetTugEndStates(f.world).execute58(f.actor,0,1);assert.equal(f.s.field3b8c,-1);assert.deepEqual(own(f,0x620),next===4?[['own',0x620,0]]:[]);}
});
test('state58 follows the partner: its state58 sends this pet to state59 with 0xcf, other states to state60',()=>{
 const f=fixture();f.peer.execution.field3d04=0x3a;createNativePetTugEndStates(f.world).execute58(f.actor,0,0);assert.deepEqual(f.states,[0x3b]);assert.equal(f.s.field4b30,0xcf);
 for(const [draw,action] of[[396,1],[200*4,0xd5]]){const g=fixture({draws:[0,draw]});g.peer.execution.field3d04=4;createNativePetTugEndStates(g.world).execute58(g.actor,0,0);assert.deepEqual(g.states,[0x3c]);assert.equal(g.s.field4b30,action);}
});
test('state58 rotates a held toy of kind100 through the toy +110 with pre-pushed 666/1 arguments',()=>{
 const f=fixture({hook:'invokeNativeTugEndStateVirtual'});f.s.field330c=f.toy;f.world.toyKind=100;f.world.angle=100;f.s.field3cb8=20;f.s.field320c=10;f.peer.execution.field3d04=0x3b;
 createNativePetTugEndStates(f.world).execute58(f.actor,0,0);
 assert.deepEqual(f.events.find(e=>e[0]==='toy'&&e[1]===0x110),['toy',0x110,0x29a,-126,0x29a,1]);
});
test('state58 mirrors the partner pull action 0xdb/0xdc as 0xd9/0xda on completed scripts',()=>{
 for(const [pull,mine] of[[0xdb,0xd9],[0xdc,0xda]]){const f=fixture();f.world.mask=1;f.peer.execution.field3d04=0x3b;f.peer.execution.field4b30=pull;createNativePetTugEndStates(f.world).execute58(f.actor,0,0);
  assert.equal(f.s.field4b30,mine);assert.deepEqual(own(f,0x84),[['own',0x84,2,5]]);assert.deepEqual(own(f,0x8b8).at(-1),['own',0x8b8,mine]);assert.equal(own(f,0x4a0).length,2);}
});
test('state60 pull entry stops nothing without a mixer, completes into +620(1) and exit releases unless latched',()=>{
 const f=fixture();f.s.field4b30=0xd5;const api=createNativePetTugEndStates(f.world);api.execute60(f.actor,1,0);
 assert.deepEqual(f.events.slice(0,4),[['own',0x84,2,5],['own',0xbc],['own',0xb4,0],['own',0x8b8,0xd5]]);
 f.world.mask=1;api.execute60(f.actor,0,0);assert.equal(f.s.flag4b6c,1);assert.deepEqual(own(f,0x620),[['own',0x620,1]]);
 api.execute60(f.actor,0,1);assert.deepEqual(own(f,0x620),[['own',0x620,1]]);
 const g=fixture();createNativePetTugEndStates(g.world).execute60(g.actor,0,1);assert.deepEqual(own(g,0x620),[['own',0x620,0]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('state46 entry queues a primary04 approach 1.5x +3e04 inside the nearer view side at the view top',()=>{
 for(const [x,target] of[[400,628],[100,12]]){const f=fixture({hook:'invokeNativeState46Virtual'});f.s.field3e04=8;f.world.x=x;createNativePetState46(f.world).execute(f.actor,1,0);
  assert.deepEqual(f.events.find(e=>e[1]===0x90),['own',0x90,[0x40000004,7,target,10,0x40000063]]);assert.deepEqual(f.events.find(e=>e[1]===0x8dc),['own',0x8dc,2,1]);assert.deepEqual([f.s.field4b68,f.s.flag3ea0,f.s.flag4b6c],[0,1,0]);}
 const odd=fixture({hook:'invokeNativeState46Virtual'});odd.s.field3e04=5;odd.world.x=100;createNativePetState46(odd.world).execute(odd.actor,1,0);
 assert.equal(odd.events.find(e=>e[1]===0x90)[2][2],8); //7.5 rounds half away from zero
});
test('state46 completed scripts repeat ceiling actions, leave at view edges and end with3 once leaving',()=>{
 const stay=fixture({hook:'invokeNativeState46Virtual',draws:[0,4*90,0]});stay.world.mask=1;stay.world.x=300;createNativePetState46(stay.world).execute(stay.actor,0,0);
 assert.deepEqual(stay.events.filter(e=>e[1]===0x8c0),[['own',0x8c0,0x18a],['own',0x8c0,0x1d3]]);assert.equal(stay.s.field4b68,1);
 // A view-edge leave latches +4b6c and transitions to +8b4(1) through 480330, whose
 // action table this fixture does not provide.
 const edge=fixture({hook:'invokeNativeState46Virtual',draws:[4*90,4*10]});edge.world.mask=1;edge.world.x=0;
 assert.throws(()=>createNativePetState46(edge.world).execute(edge.actor,0,0),/action table/);
 assert.equal(edge.s.flag4b6c,1);assert.deepEqual(edge.events.filter(e=>e[1]===0x8b4),[['own',0x8b4,1]]);assert.deepEqual(edge.events.filter(e=>e[1]===0x8c0),[]);assert.deepEqual(edge.events.filter(e=>e[1]===0x3ac),[['own',0x3ac]]);
 const latched=fixture({hook:'invokeNativeState46Virtual'});latched.world.mask=1;latched.s.flag4b6c=1;createNativePetState46(latched.world).execute(latched.actor,0,0);assert.deepEqual(latched.events.at(-1),['manager',0x5c,3]);
 const exit=fixture({hook:'invokeNativeState46Virtual'});createNativePetState46(exit.world).execute(exit.actor,0,1);assert.deepEqual(exit.events,[['own',0x600]]);
});
