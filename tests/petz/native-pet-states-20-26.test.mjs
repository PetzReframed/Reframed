import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetState20} from '../../web/petz/native-pet-state20.js';
import {createNativePetState26} from '../../web/petz/native-pet-state26.js';
import {translateNativePoint490880} from '../../web/petz/native-pet-locomotion-case.js';

// Hooked owners for State20 4fc7c0..4fc9c5 and State26 4fd1d0..4fd2d5.
const manager={field0:{address:0x5bf1ec},field14:[{}]};
function pets(extra={}){
 const target={name:'T',execution:{field0:{address:0x5b92d8}}},held={name:'H',execution:{field0:{address:0x123456}}};
 const actor={name:'A',execution:{field0:{address:0x5b88c0},field3d50:manager,field4b1c:target,field3cb0:9,field3cc4:110,field3cc8:120,field4b30:0x39,flag4b88:0,field3068:0,field330c:held,...extra}};
 return{actor,target,held,s:actor.execution};
}
function hooks(f,{trait=10,level=5,chance=0,reach=0,big=0,pop=0,mask=0,draws=[]}={}){
 const events=[];
 const world={nextRandom:()=>{const v=draws.shift();assert.notEqual(v,undefined,'unexpected RNG draw');return v;},
  callNativePetManagerVirtual:(m,slot,phase)=>events.push(['end',slot,phase])};
 const name=a=>a===f.actor?'A':a===f.target?'T':a===f.held?'H':'?';
 const virtual=(a,t,slot,...args)=>{
  events.push([name(a),slot,...args.map(x=>x===f.actor?'A':x===f.target?'T':x===f.held?'H':Array.isArray(x)?x:x&&typeof x==='object'?'out':x)]);
  if(slot===0x414)return trait;
  if(slot===0x72c)return level;
  if(slot===0x410)return chance;
  if(slot===0x38c)return reach;
  if(slot===0x270)return big;
  if(slot===0x4a0){args[0].field0=mask;return pop;}
 };
 world.invokeNativeState20Virtual=virtual;world.invokeNativeState26Virtual=virtual;
 return{world,events};
}
const roll=r=>r*4; // (sample>>2)%100 === r
test('state20 entry queues primary 04, requests +4b30 and, for action0x39 with an eager pet, flags the catch and spends rand2(1,3) on RET12 +418',()=>{
 const f=pets(),h=hooks(f,{trait:10,level:5,draws:[roll(50),roll(95),8]});createNativePetState20(h.world).execute(f.actor,1,1);
 assert.deepEqual(h.events,[['A',0x90,[0x40000004,9,110,120,0x40000063]],['A',0x8b8,0x39],['A',0x414,'A',5],['A',0x72c,'A',8],['A',0x8b8,0x3a],['A',0x418,'A',5,3]]);
 assert.equal(f.s.flag4b88,1);
});
test('state20 catch flag: a 10% roll always catches, other actions never roll, and trait>25 re-rolls against +410(5,100,0)',()=>{
 const lucky=pets(),a=hooks(lucky,{trait:50,level:99,chance:0,draws:[roll(9),roll(0)]});createNativePetState20(a.world).execute(lucky.actor,1,1);assert.equal(lucky.s.flag4b88,0);assert.ok(a.events.some(e=>e[1]===0x410));
 const other=pets({field4b30:0x40}),b=hooks(other);createNativePetState20(b.world).execute(other.actor,1,1);assert.equal(other.s.flag4b88,0);assert.equal(b.events.filter(e=>e[1]===0x8b8).length,1);
 const kept=pets(),c=hooks(kept,{trait:30,level:5,chance:40,draws:[roll(50),roll(39),0]});createNativePetState20(c.world).execute(kept.actor,1,1);assert.equal(kept.s.flag4b88,1);assert.deepEqual(c.events.find(e=>e[1]===0x410),['A',0x410,5,100,0]);assert.deepEqual(c.events.at(-1),['A',0x418,'A',5,1]);
 const shy=pets(),d=hooks(shy,{trait:20,level:40,draws:[roll(50)]});createNativePetState20(d.world).execute(shy.actor,1,1);assert.equal(shy.s.flag4b88,0);
});
test('state20 update catches on +3068 bit2 when in reach and not flagged; otherwise a finished script ends with4',()=>{
 const f=pets({field3068:4}),h=hooks(f,{reach:1});createNativePetState20(h.world).execute(f.actor,0,0);
 assert.deepEqual(h.events.slice(1),[['A',0x38c,'T',9,50],['A',0x394,'T',9,0,-1,0,1,0],['T',0x274,'A'],['end',0x5c,3]]);
 const flagged=pets({field3068:4,flag4b88:1}),g=hooks(flagged,{reach:1,mask:1});createNativePetState20(g.world).execute(flagged.actor,0,0);assert.deepEqual(g.events.at(-1),['end',0x5c,4]);
 const pending=pets({field3068:4}),p=hooks(pending,{pop:1,reach:1});createNativePetState20(p.world).execute(pending.actor,0,0);assert.deepEqual(p.events.map(e=>e[1]),[0x4a0]);
});
test('state26 tosses the held sprite on bit3 with length80/50, angle rand2(0x60,0x80)*either(1,-1) and the 490880 point',()=>{
 for(const [big,length] of[[1,80],[0,50]]){
  const f=pets({field3068:8,field4b30:0x50}),h=hooks(f,{big,mask:1,draws:[33*4,4]});createNativePetState26(h.world).execute(f.actor,1,0);
  const p={field0:0,field4:0};translateNativePoint490880(p,-0x60,length,()=>assert.fail());
  assert.deepEqual(h.events,[['A',0x8b8,0x50],['A',0x4a0,'out'],['A',0x3a0,-1,666],['A',0x270,'H'],['H',0x298,'out',p.field0,p.field4],['end',0x5c,3]]);
 }
 const empty=pets({field3068:8,field330c:null}),e=hooks(empty);createNativePetState26(e.world).execute(empty.actor,0,0);assert.deepEqual(e.events.map(x=>x[1]),[0x4a0,0x3a0]);
 const exit=pets({field3068:8}),x=hooks(exit);createNativePetState26(x.world).execute(exit.actor,0,1);assert.deepEqual(x.events,[]);
});
