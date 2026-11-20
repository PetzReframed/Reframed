import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetEmotionBehavior} from '../../web/petz/native-pet-emotion-behavior.js';
import {createNativePetEmotions,createNativeEmotionToken} from '../../web/petz/native-pet-emotions.js';
function fixture(lifetime){const owner={execution:{field0:{address:0x5b88c0},field3d50:{field0:{address:123}},field3ecc:0},stateMachine:{field4:3}},token=createNativeEmotionToken(),events=[];token.field4=5;token.field2c=lifetime;token.field8.fieldc={first:true};token.field18.fieldc={second:true};const world={getPetEmotionTime:()=>100,invokeNativeEmotionBehaviorManagerVirtual:(o,m,t,s,...a)=>{events.push([m,s,...a]);return null;}};return{owner,token,world,events,api:createNativePetEmotionBehavior(world)};}
test('emotion5 uses strict lifetime thresholds for removal and request before decrement',()=>{
 for(const lifetime of [85,86,90,91]){const f=fixture(lifetime);f.api.execute5(f.owner,f.token);assert.equal(f.token.field28,1);assert.equal(f.token.field2c,lifetime-1);assert.deepEqual(f.events.map(x=>x[1]),lifetime===85?[]:lifetime===91?[0x30,0x30,8,8,0x3c]:[8,8,0x3c]);if(lifetime>85)assert.deepEqual(f.events.at(-1).slice(2),[0,20,f.token.field8.fieldc,f.token.field18.fieldc,0]);}
});
test('each existing target query independently prevents a duplicate request',()=>{
 for(const which of [1,2]){const f=fixture(90);let queries=0;f.world.invokeNativeEmotionBehaviorManagerVirtual=(o,m,t,s,...a)=>{f.events.push([s,...a]);return ++queries===which?{}:null;};f.api.execute5(f.owner,f.token);assert.equal(queries,which);assert.equal(f.events.some(x=>x[0]===0x3c),false);assert.equal(f.token.field2c,89);}
});
test('removal callbacks observe started and reload manager, target and lifetime',()=>{
 const f=fixture(91),replacement={field0:{}},target={changed:true};f.world.invokeNativeEmotionBehaviorManagerVirtual=(o,m,t,s,...args)=>{assert.equal(f.token.field28,1);f.events.push([m,s,...args]);f.owner.execution.field3d50=replacement;f.token.field18.fieldc=target;f.token.field2c=40;};
 f.api.execute5(f.owner,f.token);assert.equal(f.events.length,2);assert.equal(f.events[1][0],replacement);assert.equal(f.events[1][2],target);assert.equal(f.token.field2c,39);
});
test('failed child retains started publication without decrementing lifetime',()=>{
 const f=fixture(91),error={nativeCode:7};f.world.invokeNativeEmotionBehaviorManagerVirtual=()=>{throw error;};assert.throws(()=>f.api.execute5(f.owner,f.token),e=>e===error);assert.equal(f.token.field28,1);assert.equal(f.token.field2c,91);
});
test('canonical EmotionManager dispatch uses actual goal query without host behavior override',()=>{
 const f=fixture(90),first=f.token.field8.fieldc;delete f.world.invokeNativeEmotionBehaviorManagerVirtual;f.world.global66acf8=null;f.owner.execution.field3d50={field0:{address:0x5bf1ec},field14:Array.from({length:10},()=>({field4:3,field8:{fieldc:first},field18:{fieldc:null},field38:1}))};
 createNativePetEmotions(f.owner,f.world).dispatchEmotions(f.owner,f.token);assert.equal(f.token.field2c,89);assert.equal(f.token.field28,1);
});

test('Emotion5 request suspends before live lifetime decrement and never repeats queries',()=>{for(const fail of[false,true]){const f=fixture(90);let queries=0,requests=0;f.world.invokeNativeEmotionBehaviorManagerVirtual=(_o,_m,_t,slot)=>{if(slot===8){queries++;return null;}assert.equal(slot,0x3c);requests++;return(function*(){yield 'durable-save';f.token.field2c=66;if(fail)throw {nativeCode:19};})();};const task=createNativePetEmotions(f.owner,f.world).dispatchEmotionsTask(f.owner,f.token);assert.equal(task.next().value,'durable-save');assert.equal(f.token.field28,1);assert.equal(f.token.field2c,90);assert.equal(queries,2);if(fail)assert.throws(()=>task.next(),e=>e.nativeCode===19);else assert.equal(task.next().done,true);assert.equal(f.token.field2c,fail?66:65);assert.equal(queries,2);assert.equal(requests,1);}});

// EmotionJealous (Pet +788, 535f60): removal above 75 once; only the fresh token queries
// goal 24 at the first target, and only without one asks +760(first, out, 0).
test('emotion8 removes above 75 once, queries only at 100 and asks the relationship before its goal',()=>{
 for(const [lifetime,existing,slots] of [[76,null,[0x30,0x30]],[75,null,[]],[99,null,[0x30,0x30]],[100,{},[0x30,0x30,8]],[100,null,[0x30,0x30,8,0x760]]]){
  const f=fixture(lifetime),error={nativeCode:5};f.token.field4=8;let relation=null;
  f.world.invokeNativeEmotionBehaviorManagerVirtual=(o,m,t,s,...a)=>{f.events.push(s);if(s===8)assert.deepEqual(a,[24,f.token.field8.fieldc,null,0]);return s===8?existing:null;};
  f.world.invokeNativeEmotionBehaviorVirtual=(o,t,s,...a)=>{f.events.push(s);assert.equal(s,0x760);relation=a;throw error;};
  if(slots.includes(0x760)){assert.throws(()=>createNativePetEmotions(f.owner,f.world).dispatchEmotions(f.owner,f.token),e=>e===error);assert.equal(relation[0],f.token.field8.fieldc);assert.equal(relation[2],0);assert.equal(f.token.field2c,100);}
  else{createNativePetEmotions(f.owner,f.world).dispatchEmotions(f.owner,f.token);assert.equal(f.token.field2c,lifetime-1);}
  assert.equal(f.token.field28,1);assert.deepEqual(f.events,slots);
  const again=f.events.length;f.token.field2c=100;f.world.invokeNativeEmotionBehaviorManagerVirtual=(o,m,t,s)=>{f.events.push(s);return {};};createNativePetEmotions(f.owner,f.world).dispatchEmotions(f.owner,f.token);assert.deepEqual(f.events.slice(again),[8],'started tokens never remove again');
 }
});
