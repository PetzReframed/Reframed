import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetState28} from '../../web/petz/native-pet-state28.js';
import {createNativePetState45} from '../../web/petz/native-pet-state45.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';

// State28 ride 4fd5d0..4fd9fd and State45 wall 521af0..522010 with hooked owners.
function fixture({table=0x5b88c0,trait=40}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map();
 const make=address=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);return a;};
 const actor=make(table),target=make(0x5b92d8),s=actor.execution,events=[],draws=[];
 constructNativeSpriteReference(s.field3b7c);s.field3d50={field0:{address:0x5bf1ec},field14:[{}]};
 const raw=heap.hostServices.allocateNativePetConstruction(9*0x2c),traits=nativePetzInfoTraits(raw);for(const t of traits){t.field0={address:0x5a95bc};t.field4=trait;}
 s.field4b64={field9b0:{field0:raw}};
 const world={...heap.hostServices,resolveReferenceLinkHead:a=>heads.get(a),
  nextRandom:()=>{const v=draws.shift();assert.notEqual(v,undefined,'unexpected RNG draw');return v*4;},
  callNativePetManagerVirtual:(m,slot,phase)=>events.push(['end',slot,phase])};
 return{heap,heads,actor,target,s,events,draws,world};
}
function hook(f,api,answers={}){
 f.world[`invokeNative${api}Virtual`]=(a,t,slot,...args)=>{
  const who=a===f.actor?'A':a===f.target?'T':'?';f.events.push([who,slot,...args.map(x=>x===f.actor?'A':x===f.target?'T':Array.isArray(x)?x:x&&typeof x==='object'?'out':x)]);
  const answer=answers[`${who}:${slot}`]??answers[slot];
  if(typeof answer==='function')return answer(...args);
  if(answer&&typeof answer==='object'&&args[0]&&typeof args[0]==='object'){Object.assign(args[0],answer);return args[0];}
  return answer??0;
 };
}
const drift=f=>[f.actor.fudgers['0x1e0'].field8,f.actor.fudgers['0x1e0'].field74];

test('State28 entry attaches +3b7c to the target, queues primary04 to +3cc4/+3cc8 with ball20 and requests 0x53',()=>{
 const f=fixture();f.s.field4b1c=f.target;f.s.field3cc4=70;f.s.field3cc8=80;f.draws.push(50);hook(f,'State28',{232:21,0x4a0:1});
 createNativePetState28(f.world).execute(f.actor,1,0);
 assert.equal(f.s.field3b7c.fieldc,f.target);assert.equal(f.s.field3b8c,3);assert.deepEqual(drift(f),[3,0]);
 assert.deepEqual(f.events.slice(0,3),[['A',0xe8,0x14],['A',0x90,[0x40000004,21,70,80,0x40000063]],['A',0x8b8,0x53]]);
 f.events.length=0;createNativePetState28(f.world).execute(f.actor,0,1);
 assert.equal(f.s.field3b7c.fieldc,null);assert.equal(f.s.field3b8c,-1);assert.equal(f.s.flag214,1);assert.deepEqual(f.events,[]);
 assert.equal(f.heads.get(f.target).field4,f.heads.get(f.target));
});
test('State28 bit0 ends with4 beyond rounded distance25; inside it follows the target ball offset',()=>{
 for(const [tx,ty,ends] of[[15,21,true],[15,20,false]]){
  const f=fixture();f.s.field4b1c=f.target;f.s.field3cc4=0;f.s.field3cc8=0;f.s.field3068=1;f.draws.push(50);
  hook(f,'State28',{0x318:{field0:tx,field4:ty},0x34:{field0:5,field4:6},0xf8:{field0:2,field4:3},0x4a0:0});
  createNativePetState28(f.world).execute(f.actor,0,0);
  if(ends)assert.deepEqual(f.events.at(-1),['end',0x5c,4]);
  else{assert.equal(f.s.flag4b6c,1);assert.deepEqual(f.events.filter(e=>e[1]===0x38),[['A',0x38,'out',tx-2+5,ty-3+6]]);}
 }
});
test('State28 slow target dismounts with0x55 when trait5 exceeds50 and the roll stays under75, then sways +1e0',()=>{
 const f=fixture();f.s.field4b1c=f.target;f.draws.push(50,10,50,50,5,50);
 hook(f,'State28',{0x4a0:a=>{a.field0=1;return 0;},'T:636':2.5,0x414:60});
 createNativePetState28(f.world).execute(f.actor,0,0);
 assert.equal(f.s.flag4b88,1);assert.equal(f.s.field4b68,1);assert.deepEqual(drift(f),[3,1]);
 assert.deepEqual(f.events.filter(e=>[0x8b8,0x3a8,0x3b0].includes(e[1])),[['A',0x8b8,0x55]]);
 const g=fixture();g.s.field4b1c=g.target;g.draws.push(50);hook(g,'State28',{0x4a0:a=>{a.field0=1;return 0;},'T:636':2.5,0x414:50});
 createNativePetState28(g.world).execute(g.actor,0,0);assert.deepEqual(g.events.at(-1),['end',0x5c,3]);
});
test('State45 entry picks the cat wall action by trait0 and the dog default; exit only calls +600',()=>{
 for(const [species,roll,action] of[[0,40,0x12f],[0,39,0x1d0],[1,null,0xc3]]){
  const f=fixture({trait:40});if(roll!==null)f.draws.push(roll);hook(f,'State45',{0x18c:species});
  createNativePetState45(f.world).execute(f.actor,1,1);
  assert.equal(f.s.field4954,action);assert.equal(f.s.flag3ea0,1);assert.deepEqual(f.events.slice(-2),[['A',0x8dc,2,1],['A',0x600]]);
 }
});
test('State45 falling cats enter state46; dogs repeat +8c4 and leave on a coin flip',()=>{
 const f=fixture();f.s.field3e08=10;f.s.field4958=0;f.world.getShlGlobals=()=>({field2ac:0,field2b0:5,field2b4:640,field2b8:480});
 const states=[];f.world.newNativePetStateTask=undefined;
 hook(f,'State45',{0x18c:0,0x4a0:a=>{a.field0=1;return 0;},0x318:{field0:0,field4:30}});
 const api=createNativePetState45(f.world);
 assert.throws(()=>api.execute(f.actor,0,0),/state|registry|requires/i);assert.deepEqual(f.events.filter(e=>e[1]===0x318),[['A',0x318,'out','A']]);assert.equal(f.events.some(e=>[0x2ec,0x3ac,0x8c0,0x538].includes(e[1])),false);
 const d=fixture();d.s.field4954=0xc3;d.draws.push(49);hook(d,'State45',{0x18c:1,0x4a0:a=>{a.field0=1;return 0;}});
 createNativePetState45(d.world).execute(d.actor,0,0);assert.equal(d.s.flag4b6c,1);assert.deepEqual(d.events.filter(e=>e[1]===0x8c4),[['A',0x8c4,0xc3]]);
});
test('State45 climbing cat rotates wall actions by room and the stored action',()=>{
 const f=fixture();f.s.field3e08=100;f.s.field4958=5;f.s.field4954=0x34d;f.s.field4b68=0;f.s.field4b90=0;
 f.world.getShlGlobals=()=>({field2ac:0,field2b0:0,field2b4:640,field2b8:480});f.world.evaluateNativeSocialGoalTrait530a80=(p,data,index)=>{assert.equal(index,5);assert.equal(data.field4,100);assert.equal(data.field8,1);return 7;};
 f.draws.push(30,2);
 hook(f,'State45',{0x18c:0,0x4a0:a=>{a.field0=1;return 0;},0x318:{field0:0,field4:0},0x538:0,0x2ec:'P'});
 createNativePetState45(f.world).execute(f.actor,0,0);
 assert.equal(f.s.field4b90,1);assert.equal(f.s.field4954,0x34e);assert.equal(f.s.field4b68,2+(30%7)-1);
 assert.deepEqual(f.events.filter(e=>e[1]===0x8c0),[['A',0x8c0,0x1ea],['A',0x8c0,0x34e]]);
});
test('Pet+538 room test compares each live edge with half +3e04 (truncated) against the Shell view',()=>{
 const f=fixture();f.s.field3e04=21;f.world.getShlGlobals=()=>({field2ac:0,field2b0:0,field2b4:100,field2b8:100});
 Object.assign(f.s,{field140:11,field144:11,field148:89,field14c:89});
 const room=a=>createNativePetState45(f.world).room(f.actor,f.s.field0,a);
 assert.deepEqual([0x1d0,0x34d,0x34e,0x34f,-1].map(room),[1,1,1,1,0]);
 Object.assign(f.s,{field140:10,field144:10,field148:90,field14c:90});
 assert.deepEqual([0x1d0,0x34d,0x34e,0x34f].map(room),[0,0,0,0]);
});
