import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState10} from '../web/native-pet-state10.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage} from '../web/native-actor-storage.js';
import {constructNativeSpriteReference} from '../web/native-reference-link.js';
import {NATIVE_LEDGE_REFERENCE_TABLE} from '../web/native-alpo-physics-area.js';

// StateDropped (State 10, 508f30..50a638) with every Pet, manager and Area
// virtual hooked, so the chosen outcome and its call order are observable.
function fixture({returns={},draws=[],shell:shellFields={}}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map();
 const actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,events=[],queue=[...draws];
 actor.execution.field0={address:0x5b7e28};actor.kind='pet';actor.id=1;actor.guidHex='0'.repeat(32);actor.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(actor,head);
 for(const offset of[0x3358,0x4b10,0x3f08])constructNativeSpriteReference(s['field'+offset.toString(16)]);
 const ledgeRef=s.field495c;ledgeRef.field4=ledgeRef;ledgeRef.field8=ledgeRef;ledgeRef.fieldc=null;ledgeRef.field0=NATIVE_LEDGE_REFERENCE_TABLE;
 Object.assign(s,{field31fc:0,field3200:0,field4900:-1,field3e04:40,field3e08:30,field3e80:0,field3068:0,field3d50:{field0:{address:0x5bf1ec},field14:[{field4:returns.goal??3}]}});
 const shell={field30:1,field2f8:300,field2fc:200,field300:300,field304:200,field2ac:0,field2b0:0,field2b4:640,field2b8:480,...shellFields};
 const states=[];
 const world={...heap.hostServices,resolveReferenceLinkHead:a=>heads.get(a),getShell:()=>shell,global66acf8:{id:'Empty'},global66a820:{field0:{id:'area'},field32a:'Family Room\0'},
  nextRandom:()=>{const value=queue.length?queue.shift():0;return value<<2;},
  petStateMachineNewState:(_a,state)=>states.push(state),
  invokeNativeState10ManagerVirtual:(a,m,t,slot,...args)=>{events.push(['manager',slot,...args.map(x=>typeof x==='object'&&x!==null?'o':x)]);return slot===0xc?m.field14[0]:undefined;},
  invokeNativeState10AreaVirtual:()=>returns.floor??500,
  invokeNativeState10Virtual:(a,t,slot,...args)=>{events.push([slot,...args.map(x=>x===actor?'A':typeof x==='object'&&x!==null?'o':x)]);
   if(slot===0x95c){const out=args[0];out.field0=NATIVE_LEDGE_REFERENCE_TABLE;out.field4=out;out.field8=out;out.fieldc=null;return out;}
   if(slot===0x4a0){args[0].field0=returns.status??0;return 0;}
   if(slot===0xf8||slot===0x318){const out=args[0];out.field0=200;out.field4=returns.y??300;return out;}
   if(slot===0x34){args[0].field0=200;args[0].field4=returns.centre??400;return args[0];}
   if(slot===0x28)return{field0:180,field4:returns.top??350,field8:220,fieldc:returns.bottom??450};
   if(slot===0x18c)return returns.species??0;
   if(slot===0x37c)return returns.heading??0;
   if(slot===0x27c)return returns.speed??0;
   if(slot===0x414)return returns.trait??50;
   if(slot===0x72c)return 50;
   if(slot===0x3e4)return returns.door??0;
   return returns[slot]??0;}};
 return{actor,s,world,events,states,api:createNativePetState10(world)};
}

test('a pet dropped by the Door goes out through it (State 13)',()=>{
 const f=fixture({returns:{door:1}});
 f.api.execute(f.actor,1,0);
 assert.deepEqual(f.states,[13]);
 assert.equal(f.s.flag214,1);assert.equal(f.s.flag3ea0,1);assert.equal(f.s.flag4915,1);
 assert.ok(f.events.some(e=>e[0]===0x4a0),'the Door path reads the script status before State 13');
 assert.ok(!f.events.some(e=>e[0]===0x3f8),'the Door path precedes the basket query');
});

test('a pet dropped high above the floor falls (0x84), then lands (0x85) when the script completes near the floor',()=>{
 const f=fixture({returns:{centre:100,floor:500}});
 f.api.execute(f.actor,1,0);
 assert.equal(f.s.field4b30,0x84);assert.ok(f.events.some(e=>e[0]===0x8b8&&e[1]===0x84));
 assert.deepEqual(f.states,[]);
 // Next completed script within a third of the height above the floor and slow: the landing.
 const g=fixture({returns:{centre:480,floor:500,status:1,speed:5}});g.s.field4b30=0x84;
 g.api.execute(g.actor,0,0);
 assert.equal(g.s.field4b30,0x85);assert.ok(g.events.some(e=>e[0]===0x8b8&&e[1]===0x85));
});

test('a pet dropped near the floor lands with 0x7d, and a completed landing enters State 11 unless goal 74 runs',()=>{
 const f=fixture({returns:{centre:480,floor:500,trait:50}});
 f.api.execute(f.actor,1,0);
 assert.ok(f.events.some(e=>e[0]===0x8b8&&e[1]===0x7d));assert.notEqual(f.s.field4b30,0x84);
 const g=fixture({returns:{status:1,goal:3}});g.s.field4b30=0x85;g.api.execute(g.actor,0,0);assert.deepEqual(g.states,[11]);
 const h=fixture({returns:{status:1,goal:0x4a}});h.s.field4b30=0x85;h.api.execute(h.actor,0,0);assert.deepEqual(h.states,[]);assert.ok(h.events.some(e=>e[0]===0x4ec&&e[1]===1));
});

test('exit restores the drop fields',()=>{
 const f=fixture();f.s.field3e80=100;f.s.flag4915=1;
 f.api.execute(f.actor,0,1);
 assert.equal(f.s.field3e80,0);assert.equal(f.s.flag4915,0);assert.equal(f.s.field3b6c,0x32);assert.ok(f.events.some(e=>e[0]===0x600));
});
