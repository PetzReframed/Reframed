import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePlanSnubSprite} from '../../web/petz/native-plan-snub-sprite.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// Plan86 snubSprite569520..5698ab with hooked owner and manager virtuals.
function fixture({phase=0,status=1,owner={},randoms=[],goalId=23}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],heads=new Map();
 const make=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};const h={};h.field4=h;h.field8=h;heads.set(a,h);return a;};
 const actor=make(),target=make(),empty={name:'empty'};actor.execution.field3d50={field0:{address:0x5bf1ec}};actor.execution.field3e04=41;constructNativeSpriteReference(actor.execution.field3dd8);
 const plan={field4:86,field34:status,field38:phase,field14:target,field24:{name:'second'},field70:0,field74:0},goal={field4:goalId,field14:{name:'goal target'}};
 const name=x=>x===actor?'A':x===target?'T':x===empty?'E':x===plan?'P':x===goal.field14?'G':x;
 const world={...heap.hostServices,global66acf8:empty,resolveReferenceLinkHead:t=>heads.get(t),nextRandom:()=>randoms.length?randoms.shift():0,
  invokeNativeSnubSpritePlanVirtual:(a,t,slot,...args)=>{events.push([name(a),slot,...args.map(x=>typeof x==='object'&&x!==null&&!name(x)?.length?x:name(x))]);const value=owner[slot];return typeof value==='function'?value(...args):value??0;},
  invokeNativeSnubSpritePlanManagerVirtual:(m,t,slot,...args)=>{events.push(['m',slot,...args.map(name)]);return slot===0xc?goal:undefined;}};
 return{heap,world,actor,target,plan,goal,events,heads,api:createNativePlanSnubSprite(world)};
}
const run=f=>f.api.execute(f.actor,f.plan);
const slots=f=>f.events.map(e=>e.slice(0,2));
test('status0 becomes1; phase0 aims, resets locomotion, halves width and approaches the target',()=>{
 for(const [width,half] of [[41,20],[-41,-20]]){const f=fixture({status:0});f.actor.execution.field3e04=width;run(f);
  assert.equal(f.plan.field34,1);assert.deepEqual(f.events,[['A',0x3c8],['A',0x740],['A',0x6b8,'T']]);
  assert.deepEqual([f.actor.execution.field3d68,f.actor.execution.field3d5c],[32,half]);}
});
test('phases4 and8 request actions304/306 then gaze at the target',()=>{
 for(const [phase,action] of [[4,0x130],[8,0x132]]){const f=fixture({phase});run(f);
  assert.deepEqual(f.events,[['A',0x6e0,action,0,'T',f.plan.field24,1],['A',0xdc,1,'T',1,2500,0]]);}
});
test('phases6/10/14 jump to20 only when Goal23 is current and +4dc accepts the target',()=>{
 for(const phase of [6,10,14]){const f=fixture({phase,owner:{0x4dc:1}});run(f);assert.deepEqual(f.events,[['m',0xc],['A',0x4dc,'T'],['m',0x68,'P',20]]);}
 const other=fixture({phase:6,goalId:22,owner:{0x4dc:1}});run(other);assert.deepEqual(slots(other),[['m',0xc],['m',0x50]]);assert.equal(other.plan.field34,5);
 const refused=fixture({phase:6,owner:{0x4dc:0}});run(refused);assert.deepEqual(slots(refused),[['m',0xc],['A',0x4dc],['m',0x50]]);
});
test('phase10 otherwise jumps to16 on a (rand>>2)%100<50 roll',()=>{
 const yes=fixture({phase:10,goalId:22,randoms:[49*4+3]});run(yes);assert.deepEqual(yes.events,[['m',0xc],['m',0x68,'P',16]]);
 const no=fixture({phase:10,goalId:22,randoms:[50*4]});run(no);assert.deepEqual(no.events,[['m',0xc],['m',0x50,'P']]);assert.equal(no.plan.field34,5);
});
test('phase12 stores the opposite corner, retargets +3dd8 and moves there; phase14 jumps to12 when it changes',()=>{
 const corner=out=>{out.field0=600;out.field4=70;return out;};
 const f=fixture({phase:12,owner:{0x548:(t,out)=>corner(out)}});run(f);
 assert.deepEqual(slots(f),[['A',0x740],['A',0x548],['A',0x6b4]]);assert.deepEqual(f.events.at(-1),['A',0x6b4,600,70]);
 assert.deepEqual([f.plan.field70,f.plan.field74,f.actor.execution.flag3d72,f.actor.execution.field3d80],[600,70,1,7]);
 assert.equal(f.actor.execution.field3dd8.fieldc,f.target);assert.equal(f.heads.get(f.target).field4,f.actor.execution.field3dd8);
 const same=fixture({phase:14,goalId:22,owner:{0x548:(t,out)=>corner(out)}});same.plan.field70=600;same.plan.field74=70;run(same);assert.deepEqual(slots(same),[['m',0xc],['A',0x548],['m',0x50]]);
 for(const [x,y] of [[601,70],[600,71]]){const moved=fixture({phase:14,goalId:22,owner:{0x548:(t,out)=>corner(out)}});moved.plan.field70=x;moved.plan.field74=y;run(moved);assert.deepEqual(moved.events.at(-1),['m',0x68,'P',12]);}
});
test('phase20 posts event21 then shares phase16 goal-target release and +54 completion',()=>{
 const f=fixture({phase:20});run(f);assert.deepEqual(f.events,[['A',0x790,0x15,'T','E'],['m',0xc],['A',0x8a8,'G','E',1,0],['m',0x54]]);
 const g=fixture({phase:16});run(g);assert.deepEqual(g.events,[['m',0xc],['A',0x8a8,'G','E',1,0],['m',0x54]]);
});
test('tail: changed plan ID stops; remainder1 fails only for a +358 target whose +260 is false; 2 finishes, 3 fails',()=>{
 const f=fixture({phase:4,owner:{0x6e0:()=>{f.plan.field4=99;}}});run(f);assert.deepEqual(slots(f),[['A',0x6e0],['A',0xdc]]);
 const fails=fixture({phase:1,owner:{0x358:1,0x260:0}});run(fails);assert.deepEqual(fails.events,[['A',0x358,'T'],['T',0x260],['m',0x58]]);
 const keeps=fixture({phase:1,owner:{0x358:1,0x260:1}});run(keeps);assert.deepEqual(slots(keeps),[['A',0x358],['T',0x260]]);
 const absent=fixture({phase:5,owner:{0x358:0}});run(absent);assert.deepEqual(slots(absent),[['A',0x358]]);
 const two=fixture({phase:2});run(two);assert.deepEqual(two.events,[['m',0x50,'P']]);assert.equal(two.plan.field34,5);
 for(const phase of [3,23]){const three=fixture({phase});run(three);assert.deepEqual(three.events,[['m',0x58]],`phase ${phase}`);}
 // Signed remainders: negative phases never reach the 1/2/3 tails.
 for(const phase of [-1,-2,-3,-4]){const quiet=fixture({phase});run(quiet);assert.deepEqual(quiet.events,[],`phase ${phase}`);}
 const unsigned=fixture({phase:21});run(unsigned);assert.deepEqual(unsigned.events,[['A',0x358,'T']]);
});
