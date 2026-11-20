import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {createNativePlanMountSprite} from '../../web/petz/native-plan-mount-sprite.js';
// Plan55 mountSprite 560af0..5613d7: owner and manager virtuals are hooked so the
// original call order, plan stores and signed phase tails are observable.
function fixture(phase,options={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,events=[],heads=new Map();
 const sprite=(name,extra={})=>{const x={name,field130:{field4:0},execution:{field0:{address:options.targetTable??0x5b92d8},flag3e0c:0,flag4b6c:0,...extra}},h={};h.field4=h;h.field8=h;heads.set(x,h);return x;};
 const target=sprite('target'),empty=sprite('empty'),helper=sprite('helper'),goalTarget=sprite('goal'),caseSprite=options.caseIsTarget?target:sprite('case');
 s.field0={address:0x5b88c0};s.field3d50={field0:{address:1}};s.field4aec=helper;s.field3e04=40;
 const plan={field4:55,field34:1,field38:phase,field14:target,field24:{second:true},field28:1,field3c:options.counter??0,field40:options.attempts??0,field50:0,field58:options.tries??0};
 const owner=options.owner??(()=>0);
 const world={global66acf8:empty,global66ab54:caseSprite,resolveReferenceLinkHead:x=>heads.get(x),nextRandom:()=>options.random??0,
  invokeNativeMountSpritePlanVirtual(a,t,slot,...args){const who=a===actor?'own':a===target?'target':a===helper?'helper':'other';events.push([who,slot,...args]);return owner(who,slot,...args);},
  invokeNativeMountSpritePlanManagerVirtual(m,t,slot,...args){events.push(['m',slot,...args]);if(slot===0xc)return options.goal??{field14:goalTarget,field44:0};}};
 return{heap,actor,s,events,plan,target,empty,helper,goalTarget,heads,world,api:createNativePlanMountSprite(world),run(){this.api.execute(actor,plan);}};
}
const without=(events,...slots)=>events.filter(e=>!slots.includes(e[1]));
test('status0: non-pet targets need +18c(8)>=100 for phase20, pets without +28 go to40',()=>{
 for(const [value,expected] of[[99,['m',0x58]],[100,['m',0x68,'plan',20]]]){
  const f=fixture(0,{owner:(who,slot)=>who==='target'&&slot===0x18c?value:0});f.plan.field34=0;f.run();
  assert.equal(f.plan.field34,1);assert.deepEqual(f.events.map(e=>e.map(x=>x===f.plan?'plan':x)),[['own',0x26c,f.target],['target',0x18c,8],expected]);
 }
 const g=fixture(0,{owner:(who,slot)=>slot===0x26c?1:0});g.plan.field34=0;g.plan.field28=0;g.run();assert.deepEqual(g.events.at(-1),['m',0x68,g.plan,40]);
});
test('phase0 posts event25 to the target, rolls +3d70 only for a zero counter, then approaches',()=>{
 for(const [counter,random,flag] of[[0,0,1],[0,200,0],[3,0,0]]){
  const f=fixture(0,{counter,random});f.run();
  assert.deepEqual(f.events,[['target',0x790,25,f.empty,f.actor],['own',0x740],['own',0x6b8,f.target]]);
  assert.deepEqual([f.s.flag3d70,f.s.field3dac,f.s.field3d68,f.plan.field50,f.plan.field58],[flag,-40,32,counter,0]);
 }
});
test('phase5 jumps to8 on target state71, fails on state69 or after three tries',()=>{
 const state=v=>(who,slot)=>slot===0x728?v:0;
 const a=fixture(5,{owner:state(0x47)});a.run();assert.deepEqual(a.events.at(-1),['m',0x68,a.plan,8]);
 const b=fixture(5,{owner:state(0x45)});b.run();assert.deepEqual(b.events.at(-1),['m',0x58]);
 const c=fixture(5,{owner:state(1),tries:4});c.run();assert.deepEqual(c.events.at(-1),['m',0x58]);
 const d=fixture(5,{owner:(who,slot)=>slot===0x728?1:slot===0x26c?1:0,tries:3});d.run();assert.deepEqual(without(d.events,0x26c,0x358,0x330),[['own',0x728,d.target],['own',0x728,d.target]]);
});
test('phase20 snapshots the target rectangle inflated by15 and parks the utility sprite below it',()=>{
 const rect={field0:100,field4:50,field8:400,fieldc:90},point={field0:200,field4:70};
 for(const [shelf,caseIsTarget,offset] of[[0,false,-10],[1,true,-100-10],[1,false,-10]]){
  const f=fixture(20,{caseIsTarget,owner:(who,slot,...args)=>{if(slot===0x328)return Object.assign(args[0],rect);if(slot===0x318)return Object.assign(args[0],point);if(slot===0x350)return shelf;return 0;}});constructNativeSpriteReference(f.s.field3dd8);f.run();
  assert.deepEqual([f.plan.fielda0,f.plan.fielda4,f.plan.fielda8,f.plan.fieldac],[85,35,415,105]);
  assert.deepEqual(f.events.find(e=>e[0]==='helper').slice(1).map(x=>typeof x==='object'?'out':x),[0x38,'out',200+offset,90]);
  assert.deepEqual(f.events.at(-1),['own',0x6b8,f.helper]);assert.deepEqual([f.s.field3d60,f.s.field3d64,f.s.field3d68,f.s.flag3d70],[64,-64,64,1]);
  assert.equal(f.s.field3dd8.fieldc,f.target);
 }
});
test('phase24 jumps to32 when the selected pet already runs this plan, otherwise boards the target',()=>{
 const peer={execution:{field3d50:{field0:{address:1}}}};
 const same=fixture(24,{goal:{field44:55},owner:(who,slot,...args)=>{if(slot===0x424){args[0].fieldc=peer;return 1;}return 0;}});same.run();
 assert.deepEqual(same.events.slice(-2),[['m',0xc],['m',0x68,same.plan,32]]);assert.equal(same.heap.stackDiagnostics().frames,0);
 const board=fixture(24,{goal:{field44:9},owner:(who,slot,...args)=>{if(slot===0x424){args[0].fieldc=peer;return 1;}return slot===0xe8?77:0;}});
 constructNativeSpriteReference(board.s.field3b7c);board.run();
 assert.equal(board.s.field3b7c.fieldc,board.target);assert.deepEqual([board.s.field3b8c,board.s.field3cb0,board.s.field3c80,board.s.field3c70],[3,77,0x80,10]);
 assert.deepEqual(without(board.events,0x424).filter(e=>e[0]==='own').map(e=>e[1]),[0x744,0xe8,0x654]);assert.equal(board.heap.stackDiagnostics().frames,0);
});
test('phase40 hands off through Pet+63c and phase44 picks action374/375 by the +410 trait chance',()=>{
 const f=fixture(40);f.run();assert.deepEqual(f.events,[['own',0x63c,f.target,0x37,0x175,1]]);
 for(const [chance,kind,action] of[[50,1,0x177],[50,0,0x176],[0,1,0x176]]){
  const g=fixture(44,{owner:(who,slot)=>slot===0x410?chance:slot===0x18c?kind:0});g.run();
  assert.deepEqual(g.events.find(e=>e[1]===0x6e0),['own',0x6e0,action,0,g.target,g.plan.field24,1]);assert.deepEqual(g.events.at(-1),['own',0x6c0,g.target]);
 }
});
test('remainder-1 tail: pets fail when held/in Case/+3e0c; non-pet targets fail once they leave the snapshot',()=>{
 const pet=fixture(1,{owner:(who,slot)=>slot===0x26c?1:slot===0x358?1:0});pet.run();assert.deepEqual(pet.events.at(-1),['m',0x58]);
 const inside=fixture(1,{owner:(who,slot,...args)=>slot===0x328?Object.assign(args[0],{field0:90,field4:40,field8:410,fieldc:100}):0});Object.assign(inside.plan,{fielda0:85,fielda4:35,fielda8:415,fieldac:105});inside.run();
 assert.ok(!inside.events.some(e=>e[0]==='m'));
 const outside=fixture(1,{owner:(who,slot,...args)=>slot===0x328?Object.assign(args[0],{field0:90,field4:40,field8:420,fieldc:100}):0});Object.assign(outside.plan,{fielda0:85,fielda4:35,fielda8:415,fieldac:105});outside.run();
 assert.deepEqual(outside.events.slice(-2),[['own',0x84,0,5],['m',0x58]]);
 const two=fixture(2);two.run();assert.equal(two.plan.field34,5);assert.deepEqual(two.events,[['m',0x50,two.plan]]);
 const neg=fixture(-3);neg.run();assert.deepEqual(neg.events,[]);
});
test('default Pet+650 and +6c8 retarget +4b10, reset with +84(0,5) and enter states21 and69',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;s.field0={address:0x5b88c0};
 const heads=new Map(),target={field130:{field4:0}},h={};h.field4=h;h.field8=h;heads.set(target,h);constructNativeSpriteReference(s.field4b10);
 const states=[],world={resolveReferenceLinkHead:x=>heads.get(x),invokeNativeFollowPlanOwnerVirtual:(a,t,slot,...args)=>{states.push(['owner',slot,...args]);return 0;}};
 const api=createNativePlanMountSprite(world);
 assert.throws(()=>api.ownerVirtual(actor,s.field0,0x650,target,321),/./);assert.equal(s.field4b10.fieldc,target);assert.equal(s.field4b30,321);assert.deepEqual(states[0],['owner',0x84,0,5]);
 s.field4b30=5;assert.throws(()=>api.ownerVirtual(actor,s.field0,0x6c8,target),/./);assert.equal(s.field4b30,5);assert.deepEqual(states[1],['owner',0x84,0,5]);
});
