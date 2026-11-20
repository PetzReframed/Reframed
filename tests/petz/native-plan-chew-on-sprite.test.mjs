import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePlanChewOnSprite} from '../../web/petz/native-plan-chew-on-sprite.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';

// Plan16 chewOnSprite556850..556e70 with hooked owner and manager virtuals.
function fixture({phase=0,status=1,owner={},randoms=[],shell30=1}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[];
 const make=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};return a;};
 const actor=make(),target=make(),empty={name:'empty'};actor.execution.field3d50={field0:{address:0x5bf1ec}};actor.execution.field3310=7;
 const plan={field4:16,field34:status,field38:phase,field14:target,field24:{name:'second'},field3c:0,field40:0,fieldb0:0,fieldb4:0,field5c:0,field50:0},goal={field14:{name:'goal target'}};
 const name=x=>x===actor?'A':x===target?'T':x===empty?'E':x===plan?'P':x===goal.field14?'G':x===plan.field24?'S':x;
 const world={...heap.hostServices,global66acf8:empty,nextRandom:()=>randoms.length?randoms.shift():0,getShell:()=>({field2ac:0,field2b0:0,field2b4:640,field2b8:480,field30:shell30}),
  invokeNativeChewOnSpritePlanVirtual:(a,t,slot,...args)=>{events.push([name(a),slot,...args.map(name)]);const value=owner[slot];return typeof value==='function'?value(...args):value??0;},
  invokeNativeChewOnSpritePlanManagerVirtual:(m,t,slot,...args)=>{events.push(['m',slot,...args.map(name)]);return slot===0xc?goal:undefined;}};
 return{world,actor,target,plan,events,api:createNativePlanChewOnSprite(world)};
}
const run=f=>f.api.execute(f.actor,f.plan),r=n=>n*4;
test('status0 starts at1; phase0 rolls +3d70 then rand2 y before x inside the Shell view',()=>{
 const f=fixture({status:0,randoms:[r(24),r(100),r(200)]});f.plan.fieldb4=9;f.plan.field58=9;run(f);
 assert.deepEqual([f.plan.field34,f.plan.fieldb4,f.plan.field58,f.actor.execution.flag3d70],[1,0,0,1]);
 assert.deepEqual(f.events,[['A',0x740],['A',0x6b4,200,100]]);
 const g=fixture({randoms:[r(25),0,0]});run(g);assert.equal(g.actor.execution.flag3d70,0);
});
test('phase2 chooses the quadrant heading and jumps to8 within32, otherwise rand2 around it',()=>{
 for(const [x,y,heading] of[[100,100,-32],[320,240,-32],[400,100,32],[100,400,-64],[400,400,64]]){
  const f=fixture({phase:2,owner:{0x318:()=>({field0:x,field4:y}),0x374:heading+31}});run(f);
  assert.equal(f.plan.field50,heading);assert.equal(f.plan.field3c,0);assert.deepEqual(f.events.at(-1),['m',0x68,'P',8]);
 }
 const f=fixture({phase:2,owner:{0x318:()=>({field0:100,field4:100}),0x374:0}});f.world.nextRandom=()=>r(64);run(f);
 assert.equal(f.plan.field50,0);assert.deepEqual(f.events.at(-1),['m',0x50,'P']);assert.equal(f.plan.field34,5);
});
test('phase4 and phase7 dispatch the turn and the retry limit',()=>{
 const f=fixture({phase:4});f.plan.field50=-64;run(f);assert.deepEqual(f.events,[['A',0x3ac],['A',0x65c,-64]]);
 for(const [age,last] of[[11,['m',0x58]],[10,['m',0x68,'P',4]]]){const g=fixture({phase:7});g.plan.field40=age;run(g);assert.deepEqual(g.events,[last]);}
});
test('phase8 chooses chew actions from the trait chance, the toy kind and the held sprite',()=>{
 const repeat=fixture({phase:8,randoms:[r(10)]});repeat.plan.fieldb4=1;run(repeat);assert.deepEqual(repeat.events,[['m',0x68,'P',16]]);
 const trait=fixture({phase:8,randoms:[r(49)],owner:{0x18c:k=>k===1?1:0,0x410:50,0xe8:3}});run(trait);
 assert.deepEqual([trait.plan.fieldb4,trait.plan.field5c,trait.plan.fieldb0],[0xa0,3,0x5a]);assert.deepEqual(trait.events.slice(0,3),[['A',0x18c,1],['A',0x410,0,10,50],['A',0xe8,3]]);
 const held=fixture({phase:8,randoms:[r(0)],owner:{0x18c:1,0x410:50,0xe8:7}});run(held);assert.deepEqual(held.events.at(-1),['m',0x68,'P',16]);
 const idle=fixture({phase:8,shell30:0,owner:{0xe8:20}});run(idle);assert.deepEqual([idle.plan.fieldb4,idle.plan.field5c,idle.plan.fieldb0],[0x25c,20,0x5c]);assert.deepEqual(idle.events,[['A',0xe8,20]]);
 for(const [kind,roll,action] of[[12,89,0xa2],[12,90,0xa1],[3,49,0xa2],[3,50,0xa1]]){
  const f=fixture({phase:8,randoms:[r(roll)],owner:{0x18c:k=>k===7?kind:0,0xe8:20}});run(f);
  assert.equal(f.plan.fieldb4,action);assert.deepEqual(f.events.slice(0,2),[['A',0x18c,1],['T',0x18c,7]]);
 }
});
test('phases12/16/20 perform the selected chew actions',()=>{
 const f=fixture({phase:12});f.plan.field5c=20;f.plan.fieldb0=0x5c;f.plan.field4c=9;run(f);
 assert.equal(f.plan.field4c,0);assert.equal(f.actor.execution.field3cc0,20);assert.deepEqual(f.events,[['A',0x748],['A',0x6d0,'T',0x5c,0,0]]);
 const g=fixture({phase:16});g.plan.fieldb4=0xa1;run(g);assert.deepEqual(g.events,[['A',0x6e0,0xa1,0,'T','S',0]]);
 const h=fixture({phase:20,owner:{0xe8:3}});run(h);assert.equal(h.actor.execution.field3cc0,3);assert.deepEqual(h.events,[['A',0x748],['A',0xe8,3],['A',0x6d0,'T',0x5a,0,0]]);
});
test('phase18 retries before45 or on the trait chance, then releases a held mouth sprite',()=>{
 const young=fixture({phase:18});young.plan.field3c=44;run(young);assert.deepEqual(young.events,[['m',0x68,'P',8]]);
 const chance=fixture({phase:18,randoms:[r(24)],owner:{0x410:25}});chance.plan.field3c=45;run(chance);assert.deepEqual(chance.events,[['A',0x410,0,75,25],['m',0x68,'P',8]]);
 const other=fixture({phase:18,randoms:[r(25)],owner:{0x410:25,0xe8:3}});other.plan.field3c=45;run(other);assert.deepEqual(other.events.at(-1),['m',0x50,'P']);
 const held=fixture({phase:18,randoms:[r(25)],owner:{0x410:25,0xe8:7}});held.plan.field3c=45;run(held);
 assert.deepEqual(held.events.slice(-3),[['m',0xc],['A',0x8a8,'G','E',1,0],['m',0x54]]);
 const done=fixture({phase:22});run(done);assert.deepEqual(done.events,[['m',0xc],['A',0x8a8,'G','E',1,0],['m',0x54]]);
});
test('tail keeps the saved plan ID and signed phase remainders',()=>{
 const fail=fixture({phase:1,owner:{0x358:1}});run(fail);assert.deepEqual(fail.events,[['A',0x358,'T'],['m',0x58]]);
 const lost=fixture({phase:5,owner:{0x36c:0}});run(lost);assert.deepEqual(lost.events,[['A',0x358,'T'],['A',0x36c,'T'],['m',0x58]]);
 const ok=fixture({phase:9,owner:{0x36c:1}});run(ok);assert.deepEqual(ok.events,[['A',0x358,'T'],['A',0x36c,'T']]);
 const end=fixture({phase:3});run(end);assert.deepEqual(end.events,[['m',0x58]]);
 const negative=fixture({phase:-3});run(negative);assert.deepEqual(negative.events,[]);
 const g=fixture({phase:4});g.world.invokeNativeChewOnSpritePlanVirtual=(a,t,slot)=>{if(slot===0x65c)g.plan.field4=99;};run(g);assert.equal(g.plan.field34,1);
});
