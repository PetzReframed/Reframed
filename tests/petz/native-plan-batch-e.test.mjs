import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanActNeglected} from '../../web/petz/native-plan-act-neglected.js';
import {createNativePlanBringToyInShame} from '../../web/petz/native-plan-bring-toy-in-shame.js';
import {createNativePlanComfortPet} from '../../web/petz/native-plan-comfort-pet.js';
import {createNativePlanJumpThroughHoop} from '../../web/petz/native-plan-jump-through-hoop.js';
import {createNativePlanMothering} from '../../web/petz/native-plan-mothering.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
// Plans0/7/19/43/54 with hooked owner/manager virtuals: phase order, argument
// staging, random branches and each body's tail.
const kinds={neglected:{id:0,name:'ActNeglected',create:createNativePlanActNeglected},shame:{id:7,name:'BringToyInShame',create:createNativePlanBringToyInShame},comfort:{id:19,name:'ComfortPet',create:createNativePlanComfortPet},hoop:{id:43,name:'JumpThroughHoop',create:createNativePlanJumpThroughHoop},mothering:{id:54,name:'Mothering',create:createNativePlanMothering}};
function fixture(kind,{plan:fields={},returns={},random=[]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[],samples=[...random];
 const make=address=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);return a;};
 const actor=make(0x5b88c0),target=make(0x5b92d8),peer=make(0x5b92d8),empty={execution:{field0:{address:0x5bbe20}}},helper={execution:{field0:{address:0x5b9d00}}},cursor={execution:{field0:{address:0x5b63a0}}};
 const s=actor.execution;s.field3d50={field0:{address:0x5bf1ec}};s.field3e04=10;s.field4aec=helper;s.field4b64={field1c:40};
 peer.execution.field3d50={field0:{address:0x5bf1ec}};peer.execution.flag3e0c=0;
 constructNativeSpriteReference(s.field3b7c);constructNativeSpriteReference(s.field3dd8);
 const plan={field4:kind.id,field14:target,field24:peer,field28:0,field2c:0,field34:1,field38:0,field3c:0,field40:0,field58:0,...fields};
 const label=x=>x===target?'T':x===peer?'P':x===empty?'E':x===actor?'A':x===helper?'H':x===cursor?'C':x===plan?'plan':typeof x==='object'&&x!==null?'out':x;
 const world={...heap.hostServices,global66acf8:empty,global66a338:cursor,resolveReferenceLinkHead:a=>heads.get(a),nextRandom:()=>samples.length?samples.shift():0,
  [`invokeNative${kind.name}PlanVirtual`]:(a,t,slot,...args)=>{events.push([label(a),slot,...args.map(label)]);const r=returns[slot];if(r!==undefined)return typeof r==='function'?r(a,...args):r;if(slot===0x318||slot===0xf8||slot===0x8f4||slot===0x3e0){args[0].field0=11;args[0].field4=22;return args[0];}return 0;},
  [`invokeNative${kind.name}PlanManagerVirtual`]:(m,t,slot,...args)=>{events.push([m===s.field3d50?'m':'pm',slot,...args.map(label)]);if(slot===0xc)return returns.goal??{field14:target,field44:kind.id};}};
 return{heap,heads,actor,s,plan,target,peer,empty,helper,events,world,run:()=>kind.create(world).execute(actor,plan)};
}

test('bringToyInShame approaches the cursor, stages +678/action500, completes and fails the remainder-1 tail on +358',()=>{
 const f=fixture(kinds.shame,{plan:{field34:0}});f.run();
 assert.equal(f.plan.field34,1);assert.deepEqual(f.events,[['A',0x740],['A',0x6b8,'C'],['A',0x3c4]]);assert.deepEqual([f.s.flag3d70,f.s.field3d5c,f.s.field3d80,f.s.field3db8],[1,10,0x16,0x70]);
 const g=fixture(kinds.shame,{plan:{field38:4}});g.run();assert.equal(g.plan.field4c,8);assert.deepEqual(g.events,[['A',0x678,0x4e,0]]);
 const h=fixture(kinds.shame,{plan:{field38:8}});h.run();assert.deepEqual(h.events,[['A',0x6e0,500,0,'T','T',1]]);
 const c=fixture(kinds.shame,{plan:{field38:12}});c.run();assert.deepEqual(c.events,[['m',0xc],['A',0x8a8,'T','E',1,0],['m',0x54]]);
 const t=fixture(kinds.shame,{plan:{field38:1},returns:{0x358:1}});t.run();assert.deepEqual(t.events,[['A',0x358,'T'],['m',0x58]]);
 const d=fixture(kinds.shame,{plan:{field38:2}});d.run();assert.equal(d.plan.field34,5);assert.deepEqual(d.events,[['m',0x50,'plan']]);
});

test('actNeglected phase0 retries near-facing pets and otherwise picks action66/67 by the 50% roll',()=>{
 const near=fixture(kinds.neglected,{returns:{0x374:-95}});near.run();assert.deepEqual(near.events,[['A',0x3c4],['A',0x374,'A'],['m',0x68,'plan',4]]);
 for(const [sample,action]of[[0,0x42],[200,0x43]]){const f=fixture(kinds.neglected,{returns:{0x374:-96},random:[sample]});f.run();assert.deepEqual(f.events.at(-1),['A',0x6e0,action,0,'T','T',1]);}
});

test('actNeglected phase4 copies cursor banner16/17 into 647d28 before action501; remainder1 completes below PetzInfo+1c',()=>{
 for(const [sample,index]of[[0,16],[4,17]]){
  const f=fixture(kinds.neglected,{plan:{field38:4},random:[sample]}),storage=f.heap.hostServices.allocateNativePetConstruction(576*18),banner=f.heap.hostServices.allocateNativePetConstruction(576);
  f.heap.bytes(storage,index*576,576).fill(index);f.world.global66a240={execution:{field3650:storage}};f.world.global647d28=banner;f.run();
  assert.ok(f.heap.bytes(banner,0,576).every(b=>b===index));assert.deepEqual(f.events,[['A',0x6e0,0x1f5,0,'T','T',1]]);
 }
 const low=fixture(kinds.neglected,{plan:{field38:5},returns:{0x72c:39}});low.run();assert.deepEqual(low.events,[['A',0x72c,'A',7],['A',0x84,0,5],['m',0xc],['A',0x8a8,'T','E',1,0],['m',0x54]]);
 const high=fixture(kinds.neglected,{plan:{field38:5,field4:99},returns:{0x72c:40}});high.run();assert.deepEqual(high.events,[['A',0x72c,'A',7]]);
});

test('comfortPet role0 posts event31 to the peer and jumps to40; peer-goal tail fails outside phases37..43',()=>{
 const f=fixture(kinds.comfort,{plan:{field34:0,field28:0}});f.run();assert.deepEqual(f.events,[['P',0x790,0x1f,'E','A'],['m',0x68,'plan',0x28]]);assert.equal(f.plan.field34,1);
 const g=fixture(kinds.comfort,{plan:{field38:40}});g.run();assert.deepEqual(g.events,[['A',0x6e0,1,0,'T','P',1],['A',0x3c4]]);
 const near=fixture(kinds.comfort,{plan:{field38:45},returns:{0x314:9}});near.run();assert.deepEqual(near.events,[['A',0x314,'P'],['A',0x84,0,5],['m',0x68,'plan',0x30]]);
 const tail=fixture(kinds.comfort,{plan:{field38:1},returns:{goal:{field44:3}}});tail.run();assert.deepEqual(tail.events,[['A',0x358,'P'],['A',0x330,'P'],['pm',0xc],['m',0x58]]);
 const quiet=fixture(kinds.comfort,{plan:{field38:41},returns:{goal:{field44:3}}});quiet.run();assert.deepEqual(quiet.events,[['A',0x358,'P'],['A',0x330,'P']]);
});

test('jumpThroughHoop phase4 turns away by +374 sign and phase8/9 attach +3b7c with mirrored codes',()=>{
 for(const [angle,turn,ball]of[[5,0x40,0xa],[0,-0x40,0x16]]){const f=fixture(kinds.hoop,{plan:{field38:4},returns:{0x374:angle,0xe8:77},random:[40]});f.run();
  assert.equal(f.s.field3c80,turn);assert.equal(f.s.field3cb0,77);assert.deepEqual(f.events.find(e=>e[1]===0xe8),['A',0xe8,ball]);assert.deepEqual(f.events.find(e=>e[0]==='H'),['H',0x38,'out',11,47]);assert.deepEqual(f.events.at(-1),['A',0x654,'H',-1]);assert.equal(f.actor.fudgers['0x20c8'].field10,100);}
 for(const [phase,turn,code]of[[8,0x40,2],[8,0,1],[9,0x40,1],[9,0,2]]){const f=fixture(kinds.hoop,{plan:{field38:phase,field58:phase===9?2:0}});f.s.field3c80=turn;f.run();assert.equal(f.s.field3b7c.fieldc,f.target);assert.equal(f.s.field3b8c,code);assert.equal(f.s.flag3b78,1);}
 const early=fixture(kinds.hoop,{plan:{field38:9,field58:0}});early.run();assert.equal(early.s.field3b7c.fieldc,null);assert.equal(early.plan.field58,1);
 const retry=fixture(kinds.hoop,{plan:{field38:5,field70:1},random:[280]});retry.run();assert.equal(retry.plan.field58,1);assert.deepEqual(retry.events.at(-1),['m',0x68,'plan',0]);
 const stop=fixture(kinds.hoop,{plan:{field38:5,field70:1},random:[0]});stop.run();assert.deepEqual(stop.events.at(-1),['m',0x68,'plan',0x10]);
});

test('mothering phase4 stages +3e0 with (0, role or10, 0) and phase8 role-2 attaches code3 beside the peer ball',()=>{
 for(const [role,forward]of[[-2,10],[7,7]]){const f=fixture(kinds.mothering,{plan:{field38:4,field28:role},returns:{0x374:33}});f.run();
  assert.deepEqual(f.events.slice(0,5),[['A',0x3a0,-1,0x29a],['P',0x8f4,'out'],['A',0x374,'P'],['A',0x3e0,'out',11,22,33,0,forward,0],['H',0x38,'out',11,22]]);assert.deepEqual([f.s.field3d68,f.s.field3d80,f.s.field303c],[0x20,5,4]);}
 for(const [angle,side,x]of[[1,0x28,26],[0,-40,-4]]){const f=fixture(kinds.mothering,{plan:{field38:8,field28:-2},returns:{0x374:angle,0xe8:(a,n)=>a===undefined?0:n}});f.run();
  assert.equal(f.s.field3c80,side);assert.deepEqual(f.events.find(e=>e[0]==='H'),['H',0x38,'out',x,22]);assert.equal(f.s.field3b7c.fieldc,f.peer);assert.equal(f.s.field3b8c,3);assert.equal(f.s.field3c70,0x14);assert.deepEqual(f.events.at(-1),['A',0x654,'P',0x1d]);}
 const done=fixture(kinds.mothering,{plan:{field38:1,field3c:11}});done.run();assert.deepEqual(done.events,[['m',0xc],['A',0x8a8,'T','E',1,0],['m',0x54]]);
});
