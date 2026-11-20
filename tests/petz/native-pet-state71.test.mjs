import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetState71} from '../../web/petz/native-pet-state71.js';

// State71 4fadf0..4fb1a9: virtual order and completion phases with hooked owners.
function fixture({rect={field0:10,field4:10,field8:20,fieldc:20},mode=0,expected=33,targetState=33,plan=55,pop=0,mask=0,mine={field0:0,field4:0},theirs={field0:100,field4:0},frames=0}={}){
 const events=[],helper={execution:{field0:{address:0x5b9d00}}},target={execution:{field0:{address:0x5b88c0},field3d04:targetState,field3d50:{field0:{address:0x5bf1ec}}}};
 const actor={execution:{field0:{address:0x5b88c0},field4b1c:target,field4adc:helper,field4b30:468,field3c8c:expected,flag3c90:mode,field31f8:7,field3c94:7,flag4b6c:0,field4b68:0,field3d50:{field0:{address:0x5bf1ec}}}};
 const world={getShell:()=>({field2ac:0,field2b0:0,field2b4:640,field2b8:480}),
  invokeNativeState71ManagerVirtual:(m,t,slot)=>{events.push(['goal',slot]);return{field44:plan};},
  callNativePetManagerVirtual:(m,slot,phase)=>events.push(['end',slot,phase]),
  invokeNativeState71Virtual:(a,t,slot,...args)=>{const who=a===actor?'own':a===target?'target':'helper';events.push([who,slot,...args.map(x=>x===target?'T':x===helper?'H':x===actor?'A':typeof x==='object'?'out':x)]);
   if(slot===0x328)Object.assign(args[0],rect);
   if(slot===0x4a0){args[0].field0=mask;return pop;}
   if(slot===0xe8)return a===actor?'ballA':'ballT';
   if(slot===0xf8)return Object.assign(args[0],a===actor?mine:theirs);
   if(slot===0x94)return frames;}};
 return{actor,target,helper,events,s:actor.execution,api:createNativePetState71(world)};
}
const own=(f,slot)=>f.events.filter(e=>e[0]==='own'&&e[1]===slot);
test('entry resets latches, snapshots +31f8, gazes at +4b1c and requests +4b30; exit only calls +600',()=>{
 const f=fixture();f.s.flag4b6c=1;f.s.field4b68=9;f.s.flag3ea0=1;f.s.field3c94=0;f.api.execute(f.actor,1,1);
 assert.deepEqual(f.events,[['own',0xdc,1,'T',1,2500,0],['own',0x8b8,468],['own',0x600]]);
 assert.deepEqual([f.s.flag3ea0,f.s.flag4b6c,f.s.field4b68,f.s.field3c94],[0,0,0,7]);
});
test('offscreen rectangle or changed +31f8 ends the goal with4 before reading the target',()=>{
 for(const rect of[{field0:640,field4:10,field8:700,fieldc:20},{field0:10,field4:480,field8:20,fieldc:500},{field0:-20,field4:10,field8:0,fieldc:20},{field0:10,field4:-20,field8:20,fieldc:0}]){const f=fixture({rect});f.api.execute(f.actor,0,0);assert.deepEqual(f.events,[['own',0x328,'out','A'],['end',0x5c,4]]);}
 const f=fixture();f.s.field31f8=8;f.api.execute(f.actor,0,0);assert.deepEqual(f.events.at(-1),['end',0x5c,4]);
});
test('mode0 latches the expected target state, then ends with4 on mismatch or target state71',()=>{
 const f=fixture({targetState:33});f.api.execute(f.actor,0,0);assert.equal(f.s.flag4b6c,1);assert.deepEqual(f.events.at(-1),['own',0x4a0,'out']);
 f.target.execution.field3d04=34;f.events.length=0;f.api.execute(f.actor,0,0);assert.deepEqual(f.events.at(-1),['end',0x5c,4]);
 const g=fixture({targetState:12});g.api.execute(g.actor,0,0);assert.equal(g.s.flag4b6c,0);assert.deepEqual(g.events.at(-1),['own',0x4a0,'out']);
 const h=fixture({targetState:71,expected:5});h.api.execute(h.actor,0,0);assert.deepEqual(h.events.at(-1),['end',0x5c,4]);
});
test('mode1 compares goal+44: latched non-55 plans end with3, plan55 continues',()=>{
 const f=fixture({mode:1,expected:40,plan:40});f.api.execute(f.actor,0,0);assert.equal(f.s.flag4b6c,1);assert.deepEqual(f.events.slice(-2),[['goal',0xc],['end',0x5c,3]]);
 const g=fixture({mode:1,expected:55,plan:55});g.api.execute(g.actor,0,0);assert.deepEqual(g.events.at(-1),['own',0x4a0,'out']);
 const h=fixture({mode:1,expected:40,plan:41});h.s.flag4b6c=1;h.api.execute(h.actor,0,0);assert.deepEqual(h.events.at(-1),['end',0x5c,4]);
 const i=fixture({mode:1,expected:40,plan:39,targetState:71});i.api.execute(i.actor,0,0);assert.deepEqual(i.events.at(-1),['end',0x5c,4]);
});
test('pending pet script returns before the expected-70 approach',()=>{
 const f=fixture({expected:70,targetState:70,pop:1});f.api.execute(f.actor,0,0);assert.deepEqual(f.events.at(-1),['own',0x4a0,'out']);assert.equal(own(f,0xe8).length,0);
});
test('expected70 rounds ball distance: under30 moves the utility target and may queue action522',()=>{
 for(const frames of[0,3]){const f=fixture({expected:70,targetState:70,mine:{field0:0,field4:0},theirs:{field0:18,field4:23},frames});f.api.execute(f.actor,0,0);
  assert.deepEqual(f.events.filter(e=>[0xe8,0xf8,0x38,0xdc,0x94,0x8c8].includes(e[1])),[['target',0xe8,18],['target',0xf8,'out','ballT'],['own',0xe8,10],['own',0xf8,'out','ballA'],['helper',0x38,'out',18,23],['own',0xdc,1,'H',1,2500,0],['own',0x94,2],...(frames===0?[['own',0x8c8,522,2,2]]:[])]);assert.equal(f.s.field303c,4);}
 const far=fixture({expected:70,targetState:70,mine:{field0:0,field4:0},theirs:{field0:18,field4:24}});far.api.execute(far.actor,0,0);
 assert.deepEqual(far.events.filter(e=>[0x38,0xdc,0x94].includes(e[1])),[['own',0xdc,1,'T',1,2500,0]]);assert.equal(far.s.field303c,4);
});
test('expected76 sets +303c; completed scripts repeat +4b30 up to ten times then end with4',()=>{
 const f=fixture({expected:76,targetState:76});f.api.execute(f.actor,0,0);assert.equal(f.s.field303c,4);
 const g=fixture({mask:1});g.api.execute(g.actor,0,0);assert.equal(g.s.field4b68,1);assert.deepEqual(g.events.slice(-2),[['own',0x8b8,468],['own',0x4a0,'out']]);
 g.s.field4b68=10;g.events.length=0;g.api.execute(g.actor,0,0);assert.equal(g.s.field4b68,11);assert.deepEqual(g.events.at(-1),['end',0x5c,4]);
});
