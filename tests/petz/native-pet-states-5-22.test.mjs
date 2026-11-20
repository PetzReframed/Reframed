import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetState5} from '../../web/petz/native-pet-state5.js';
import {createNativePetState22} from '../../web/petz/native-pet-state22.js';

// Hooked owners for State5 527150..52775d and State22 4fc4d0..4fc719.
const manager={field0:{address:0x5bf1ec},field14:[{}]};
function pets(extra={}){
 const target={name:'T',execution:{field0:{address:0x5b92d8},field4b8c:0}},actor={name:'A',execution:{field0:{address:0x5b88c0},field3d50:manager,field3dd4:target,field4b1c:target,field4b2c:target,field3e20:0,field4b94:0,field3dc0:0,field3068:0,...extra}};
 return{actor,target,s:actor.execution};
}
function hooks(f,{points={},balls={},near=false,pop=0,mask=0,heading=0,directions=[],draws=[]}={}){
 const events=[];
 const world={nextRandom:()=>{const v=draws.shift();assert.notEqual(v,undefined,'unexpected RNG draw');return v;},
  callNativePetManagerVirtual:(m,slot,phase)=>events.push(['end',slot,phase])};
 const name=a=>a===f.actor?'A':a===f.target?'T':'?';
 const virtual=(a,t,slot,...args)=>{
  const arg=args.map(x=>x===f.actor?'A':x===f.target?'T':x&&typeof x==='object'&&!Array.isArray(x)?'out':x);events.push([name(a),slot,...arg]);
  if(slot===0xe8)return balls[args[0]]??args[0];
  if(slot===0xf8||slot===0x318){const p=points[`${name(a)}:${slot===0x318?'self':args[1]}`]??{field0:0,field4:0};args[0].field0=p.field0;args[0].field4=p.field4;return args[0];}
  if(slot===0x37c)return directions.shift();
  if(slot===0x374)return heading;
  if(slot===0x3d8)return Number(near);
  if(slot===0x4a0){args[0].field0=mask;return pop;}
  if(slot===0x328)return Object.assign(args[0],{field0:10,field4:20,field8:30,fieldc:40});
  if(slot===0x350||slot===0x354)return 0;
 };
 world.invokeNativeState5Virtual=virtual;world.invokeNativeState22Virtual=virtual;
 return{world,events};
}
const slots=(events,who='A')=>events.filter(e=>e[0]===who).map(e=>e[1]);

test('state22 entry anchors on target ball2 and queues primary 04 at the point less20 with action69',()=>{
 const f=pets(),h=hooks(f,{points:{'T:2':{field0:100,field4:200}},balls:{3:3}});
 createNativePetState22(h.world).execute(f.actor,1,1);
 assert.deepEqual([f.s.field3ca8,f.s.field3cac,f.s.field4b70,f.s.field4b74,f.s.field4b30],[100,200,100,180,0x45]);
 assert.deepEqual(h.events.find(e=>e[1]===0x90),['A',0x90,[0x40000004,3,100,180,0x40000063]]);
 assert.deepEqual(h.events.at(-1),['A',0x8b8,0x45]);
});
test('state22 entry across a Case shelf boundary only requests action1',()=>{
 const f=pets(),h=hooks(f);const base=h.world.invokeNativeState22Virtual;
 h.world.invokeNativeState22Virtual=(a,t,slot,...args)=>slot===0x350?1:slot===0x354?(args[0]===f.target?1:0):base(a,t,slot,...args);
 createNativePetState22(h.world).execute(f.actor,1,1);
 assert.equal(f.s.field4b30,1);assert.equal(h.events.some(e=>e[1]===0x90),false);assert.deepEqual(h.events.at(-1),['A',0x8b8,1]);
});
test('state22 update ends with4 once the target drifts 15 away, otherwise follows with its draw rect and completes 3/4',()=>{
 const drift=pets({field3ca8:1,field3cac:2}),h1=hooks(drift,{near:true});createNativePetState22(h1.world).execute(drift.actor,0,0);
 assert.deepEqual(h1.events.at(-1),['end',0x5c,4]);
 for(const [mode,phase] of[[0x45,3],[1,4]]){
  const f=pets({field3068:1,field4b70:50,field4b74:60,field4b30:mode}),h=hooks(f,{points:{'A:3':{field0:45,field4:58}},balls:{3:3},mask:1});
  let rect;const base=h.world.invokeNativeState22Virtual;h.world.invokeNativeState22Virtual=(a,t,slot,...args)=>{if(slot===0x2c){rect=args[0];return;}return base(a,t,slot,...args);};
  createNativePetState22(h.world).execute(f.actor,0,0);
  assert.deepEqual(rect,{field0:15,field4:22,field8:35,fieldc:42});assert.deepEqual(h.events.at(-1),['end',0x5c,phase]);
 }
});
test('state5 entry narrows the ball 6/8 window by 20 (or widens it for a -5 partner) and turns past it',()=>{
 const f=pets(),h=hooks(f,{balls:{0x10:16,6:6,8:8},directions:[0x10,0x60],heading:0xd0});
 createNativePetState5(h.world).execute(f.actor,1,1);
 assert.deepEqual([f.s.field4b8c,f.s.field4b90,f.s.field3dc0,f.s.field4b94],[-92,-52,0x22,-2]);
 assert.deepEqual(slots(h.events).filter(s=>[0x37c,0x374,0x3d8,0x8b8,0xd8].includes(s)),[0x37c,0x37c,0x374,0x3d8,0x8b8,0xd8]);
 const g=pets(),k=hooks(g,{balls:{0x10:16,6:6,8:8},directions:[0x40,0x50],heading:-100});g.target.execution.field4b8c=-5;
 createNativePetState5(k.world).execute(g.actor,1,1);
 assert.deepEqual([g.s.field4b8c,g.s.field4b90,g.s.field3dc0,g.s.field4b94],[-84,-28,0x21,2]);
});
test('state5 entry inside the window steps 3 away from the target ball and draws a random turn',()=>{
 const f=pets(),h=hooks(f,{balls:{0x10:16,6:6,8:8},directions:[0x10,0x60],heading:-70,near:true,draws:[0],
  points:{'T:16':{field0:20,field4:30},'A:self':{field0:10,field4:50}}});
 createNativePetState5(h.world).execute(f.actor,1,1);
 assert.deepEqual(h.events.find(e=>e[1]===0x38),['A',0x38,'out',13,47]);
 assert.deepEqual(h.events.find(e=>e[1]===0x3d8),['A',0x3d8,10,50,20,40,5]);
 assert.equal(f.s.field3dc0,0x21);assert.equal(f.s.field4b94,0);
});
test('state5 exit clears +3368 through +d8; a completed script with +4b8a set ends with3',()=>{
 const f=pets(),h=hooks(f);createNativePetState5(h.world).execute(f.actor,0,1);assert.deepEqual(h.events,[['A',0xd8,0]]);
 const g=pets({flag4b8a:1}),k=hooks(g,{mask:1});createNativePetState5(k.world).execute(g.actor,0,0);assert.deepEqual(k.events.at(-1),['end',0x5c,3]);
});
test('state5 update aims the head fudger by +4b94 every fourth update, clears it inside the window and counts +3e20',()=>{
 const f=pets({field4b94:2,field4b8c:-20,field4b90:20}),h=hooks(f,{heading:0,draws:[0],balls:{0x10:16}});
 f.actor.fudgers={'0x1e0':{field0:0,field4:0,field8:0,field10:0,field20:0}};
 createNativePetState5(h.world).execute(f.actor,0,0);
 assert.deepEqual([f.actor.fudgers['0x1e0'].field10,f.actor.fudgers['0x1e0'].field20],[2,2]);assert.deepEqual([f.s.field4b94,f.s.flag4b8a,f.s.field3e20],[0,1,1]);
});
