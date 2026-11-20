import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState36} from '../../web/petz/native-pet-state36.js';
import {createNativePetState57} from '../../web/petz/native-pet-state57.js';
import {createNativePetState50} from '../../web/petz/native-pet-state50.js';
import {createNativePetEatFood} from '../../web/petz/native-pet-eat-food.js';

// States36 4fde60 (eat captured), 57 57c6f0 (steal held toy), 50 575890
// (jump to ceiling) and the Pet+4d4/+4d8 eat bodies 4fe750/4fe890.
const manager={field0:{address:0x5bf1ec}};
function rig(create,hook,{pop=0,mask=0,answers={},extra={}}={}){
 const events=[],target={execution:{field0:{address:0x5b92d8},field330c:0}},toy={execution:{field0:{address:0x5b92d8}}};
 const actor={execution:{field0:{address:0x5b88c0},field3d50:manager,field4b1c:target,field4b68:0,flag4b6c:0,field3068:0,field3310:0,field330c:0,field3e04:40,...extra}};
 const label=x=>x===target?'T':x===toy?'toy':x===actor?'A':typeof x==='object'&&x!==null?'obj':x;
 const world={callNativePetManagerVirtual:(m,slot,...args)=>events.push(['end',...args]),[hook]:(a,t,slot,...args)=>{
  events.push([label(a),slot,...args.map(label)]);
  if(slot===0x4a0){args[0].field0=mask;return pop;}
  const answer=answers[slot];return typeof answer==='function'?answer(a,...args):answer;
 }};
 return{events,actor,s:actor.execution,target,toy,world,api:create(world)};
}
test('state36 entry requests 0x9f; exit calls +600; a pending script returns early',()=>{
 const f=rig(createNativePetState36,'invokeNativeState36Virtual',{pop:1});f.s.flag4b6c=1;f.api.execute(f.actor,1,0);
 assert.deepEqual(f.events,[['A',0x8b8,0x9f],['A',0x4a0,'obj']]);assert.equal(f.s.flag4b6c,0);
 const g=rig(createNativePetState36,'invokeNativeState36Virtual');g.api.execute(g.actor,0,1);assert.deepEqual(g.events,[['A',0x600]]);
});
test('state36 bit2 attaches the target to ball3 unless the mouth already holds it, and an empty mouth ends with4',()=>{
 const f=rig(createNativePetState36,'invokeNativeState36Virtual',{answers:{0xe8:9}});f.s.field3068=4;f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events.slice(1),[['A',0xe8,3],['A',0xe8,3],['A',0x394,'T',9,0,-1,0,1,0],['end',4]]);
 const g=rig(createNativePetState36,'invokeNativeState36Virtual',{answers:{0xe8:9}});g.s.field3068=4;g.s.field3310=9;g.api.execute(g.actor,0,0);
 assert.deepEqual(g.events.slice(1),[['A',0xe8,3],['end',4]]);
});
test('state36 eats the captured sprite on bit0 and ends with3; otherwise a completed script ends with4',()=>{
 const f=rig(createNativePetState36,'invokeNativeState36Virtual');f.s.field330c=f.toy;f.s.field3068=1;f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events.slice(1),[['A',0x4d4,'toy'],['end',3]]);assert.deepEqual([f.s.flag4b6c,f.s.flag3ea0],[1,1]);
 const g=rig(createNativePetState36,'invokeNativeState36Virtual',{mask:1});g.s.flag4b6c=1;g.api.execute(g.actor,0,0);assert.deepEqual(g.events.at(-1),['end',4]);
 const h=rig(createNativePetState36,'invokeNativeState36Virtual');h.s.flag4b6c=1;h.api.execute(h.actor,0,0);assert.deepEqual(h.events,[['A',0x4a0,'obj']]);
});
test('state57 entry ends with4 when the peer holds nothing, otherwise gazes at the toy and requests 0xd6',()=>{
 const empty=rig(createNativePetState57,'invokeNativeState57Virtual',{extra:{field4ab0:{fieldc:null}}});empty.api.execute(empty.actor,1,0);assert.deepEqual(empty.events,[['end',4]]);
 const f=rig(createNativePetState57,'invokeNativeState57Virtual',{pop:1,extra:{field4ab0:{fieldc:null}}});f.target.execution.field330c=f.toy;f.s.field4ab0.fieldc=f.toy;
 f.api.execute(f.actor,1,0);assert.deepEqual(f.events,[['A',0xdc,1,'toy',1,2500,0],['A',0x8b8,0xd6],['A',0x4a0,'obj']]);assert.equal(f.s.field303c,4);
});
test('state57 grabs within30 of ball3 and hands over to state58, or ends with4',()=>{
 const states=[];
 const f=rig(createNativePetState57,'invokeNativeState57Virtual',{mask:1,answers:{0xe8:3,0x390:1},extra:{field4ab0:{fieldc:null}}});f.target.execution.field330c=f.toy;f.s.field4ab0.fieldc=f.toy;
 f.world.newNativePetState=(a,n)=>states.push(n);
 try{f.api.execute(f.actor,0,0);}catch{}
 assert.deepEqual(f.events.slice(1,7),[['A',0xe8,3],['A',0x390,'toy',3,30],['T',0x3a0,-1,666],['A',0xe8,3],['A',0x394,'toy',3,1,-1,'T',1,0],['toy',0x274,'A']]);
 assert.deepEqual(f.events[7],['T',0x790,0x2a,'toy','A']);
 const g=rig(createNativePetState57,'invokeNativeState57Virtual',{mask:1,answers:{0xe8:3,0x390:0},extra:{field4ab0:{fieldc:null}}});g.target.execution.field330c=g.toy;g.s.field4ab0.fieldc=g.toy;
 g.api.execute(g.actor,0,0);assert.deepEqual(g.events.at(-1),['end',4]);
 const h=rig(createNativePetState57,'invokeNativeState57Virtual',{extra:{field4ab0:{fieldc:{}}}});h.api.execute(h.actor,0,0);assert.deepEqual(h.events.at(-1),['end',4]);
});
test('state50 entry stands, gazes, queues the turn and the ceiling primary, then requests 0x96; exit clears +3048',()=>{
 const f=rig(createNativePetState50,'invokeNativeState50Virtual',{pop:1,answers:{0x374:-3,0xe8:6,0x318:(a,out)=>Object.assign(out,{field0:120,field4:80})}});
 f.world.getShell=()=>({field2b0:15});f.api.execute(f.actor,1,0);
 assert.deepEqual(f.events.slice(0,11),[['A',0x84,1,5],['A',0xdc,0,'T',0,2000,0],['A',0x3c4],['A',0x84,2,5],['A',0xbc],['A',0x318,'obj','A'],['A',0x374,'A'],['A',0x90,'obj'],['A',0xe8,6],['A',0x90,'obj'],['A',0x8b8,0x96]]);
 assert.deepEqual([f.s.field3ccc,f.s.flag3048],[-0x40,1]);
 const g=rig(createNativePetState50,'invokeNativeState50Virtual');g.s.flag3048=1;g.api.execute(g.actor,0,1);assert.deepEqual(g.events,[['A',0x3ac]]);assert.equal(g.s.flag3048,0);
});
test('state50 ends with4 once a latched target is nearer than +3e04; scripts lift, count, alert and pick 0x97/0x98',()=>{
 let n=0;const near=rig(createNativePetState50,'invokeNativeState50Virtual',{answers:{0x318:(a,out)=>Object.assign(out,++n%2?{field0:0,field4:0}:{field0:30,field4:0})}});
 near.s.flag4b6c=1;near.api.execute(near.actor,0,0);assert.deepEqual(near.events.at(-1),['end',4]);
 const draws=[0,0,0];const f=rig(createNativePetState50,'invokeNativeState50Virtual',{mask:1,answers:{0xe8:6,0xf8:(a,out)=>Object.assign(out,{field0:5,field4:25}),0x34:(a,out)=>Object.assign(out,{field0:50,field4:60}),0x374:0x40}});
 f.world.getShell=()=>({field2b0:15});f.world.nextRandom=()=>draws.shift()??396;f.api.execute(f.actor,0,0);
 const tail=f.events.slice(1).map(e=>e[1]);assert.deepEqual(tail,[0xe8,0xf8,0x34,0x38,0x820,0x374,0x8b8,0x4a0]);
 assert.deepEqual(f.events.find(e=>e[1]===0x38),['A',0x38,'obj',50,50]);assert.deepEqual(f.events.find(e=>e[1]===0x8b8),['A',0x8b8,0x97]);assert.deepEqual([f.s.field4b68,f.s.flag4b6c],[1,1]);
});
test('eat (+4d4) feeds, posts events14/10 and sets +3e35 when attitude37 matches the food kind',()=>{
 const events=[],food={execution:{field0:{address:0x5b92d8}}},actor={execution:{field0:{address:0x5b88c0},field3d44:{}}};
 const world={global66acf8:'empty',readNativeEatFoodAttitude5303e0:(p,id,value)=>{assert.equal(id,0x25);value.field4=1<<5;},invokeNativePetEatFoodVirtual:undefined};
 const api=createNativePetEatFood({...world,invokeUnknownNativePetEatFoodVirtual:()=>assert.fail('unrouted')});
 // Hook only the virtual layer by wrapping invoke through a world hook.
 const hooked=createNativePetEatFood({...world,invokeNativePetEatFoodVirtual:(a,t,slot,...args)=>{events.push([a===food?'F':'A',slot,...args.map(x=>x===food?'F':x)]);
  if(slot===0x4d8)return api.feed;if(slot===0x18c)return args[0]===0x10?100:args[0]===7?2:0;if(slot===0x2ec)return actor.execution.field3d44;}});
 hooked.eat(actor,food);
 assert.deepEqual(events.slice(0,4),[['A',0x4d8,'F'],['F',0x18c,0x10],['A',0x790,0xe,'F','empty'],['A',0x790,0xa,'F','empty']]);assert.equal(actor.execution.flag3e35,1);
});
