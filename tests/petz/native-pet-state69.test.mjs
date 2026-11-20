import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState69} from '../../web/petz/native-pet-state69.js';

// State69 4fa960 (mount): entry/exit order, the attach on counter1, the +318
// snapshot on counter2, the +3d8 return-within-15 end and completion phases.
function fixture({pop=0,mask=0,kind=0,near=0,counter=0,bit=0}={}){
 const events=[],target={execution:{field0:{address:0x5b92d8}}},manager={field0:{address:0x5bf1ec}};
 const actor={execution:{field0:{address:0x5b88c0},field3d50:manager,field4b1c:target,field4b68:counter,flag4b6c:0,field3068:bit,field49a4:0,field49a8:0}};
 let snapshot=0;
 const api=createNativePetState69({callNativePetManagerVirtual:(m,slot,...args)=>events.push(['m',slot,...args]),invokeNativeState69Virtual:(a,t,slot,...args)=>{
  const who=a===target?'T':'A';events.push([who,slot,...args.map(x=>x===target?'target':typeof x==='object'?'obj':x)]);
  if(slot===0x4a0){args[0].field0=mask;return pop;}
  if(slot===0x18c)return kind;
  if(slot===0xe8)return 77;
  if(slot===0x318){snapshot++;args[0].field0=10*snapshot;args[0].field4=20*snapshot;return args[0];}
  if(slot===0x3d8)return near;
 }});
 return{events,actor,s:actor.execution,target,api};
}
test('state69 entry clears the counter and flag before action372; exit clears +49a0, pauses and calls +600',()=>{
 const f=fixture({pop:1,counter:5});f.s.flag4b6c=1;f.api.execute(f.actor,1,0);
 assert.deepEqual(f.events.slice(0,2),[['A',0x8b8,372],['A',0x4a0,'obj']]);assert.deepEqual([f.s.field4b68,f.s.flag4b6c],[0,0]);
 const g=fixture();g.s.flag49a0=1;g.api.execute(g.actor,0,1);assert.deepEqual(g.events,[['A',0x3a0,-1,666],['A',0x600]]);assert.equal(g.s.flag49a0,0);
});
test('counter1 attaches the target at ball20 to ball3 for a zero +18c(1) and ball49 otherwise',()=>{
 for(const [kind,ball] of[[0,3],[2,49]]){const f=fixture({counter:1,kind});f.api.execute(f.actor,0,0);
  assert.deepEqual(f.events.slice(1,4),[['T',0x18c,1],['A',0xe8,20],['A',0x394,'target',77,0,ball,0,1,0]]);assert.equal(f.s.field4b68,2);}
});
test('counter2 snapshots +318 then +3d8 within15 stands up and ends with4; otherwise counts and copies bit0 of +3068',()=>{
 const f=fixture({counter:2,near:1});f.api.execute(f.actor,0,0);
 assert.deepEqual([f.s.field49a4,f.s.field49a8],[10,20]);assert.deepEqual(f.events.slice(-3),[['A',0x3d8,20,40,10,20,15],['A',0x84,1,5],['m',0x5c,4]]);assert.equal(f.s.field4b68,2);
 const g=fixture({counter:3,bit:1});g.api.execute(g.actor,0,0);assert.deepEqual([g.s.field4b68,g.s.flag4b6c],[4,1]);
 const h=fixture({counter:0,mask:1});h.api.execute(h.actor,0,0);assert.deepEqual(h.events.slice(-2),[['A',0x3a0,-1,666],['m',0x5c,3]]);assert.equal(h.s.field4b68,1);
});
