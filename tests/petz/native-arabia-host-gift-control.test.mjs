import test from 'node:test';import assert from 'node:assert/strict';
const fresh=()=>import('./native-arabia-host-gift-control.mjs?'+Math.random());
function setup(){const owner={},area={fieldc6c:{fieldc:{}}},world={},heap={owner:()=>owner};return{R:{owners:{world,heap}},world,area};}
test('unarmed paths forward once and preserve return and exact throw',async()=>{const c=await fresh(),f=setup();let n=0;assert.equal(c.observe(f.world,f.area,()=>{n++;return 9}),9);assert.equal(n,1);assert.equal(c.gate(f.world,'goal',50,false),false);assert.equal(c.choice(f.world,5,5),5);const e=Error('native');assert.throws(()=>c.observe(f.world,f.area,()=>{throw e}),x=>x===e);});
test('selected gates retain actual draws, one attempt completes only after body and removes owned hook',async()=>{const c=await fresh(),f=setup();c.arm(f.R,'ScarabA');let n=0;assert.equal(c.observe(f.world,f.area,()=>{n++;assert.equal(c.gate(f.world,'goal',91,false),true);assert.equal(c.gate(f.world,'gift',72,false),true);assert.equal(c.choice(f.world,11,5),4);assert.equal(c.read().attempt.completed,false);return 7}),7);assert.equal(n,1);const r=c.read();assert.deepEqual(r.attempt.rolls.map(x=>x.roll),[91,72]);assert.deepEqual(r.attempt.choice,{draw:11,rolled:5,selected:4});assert.equal(r.attempt.completed,true);assert.equal(r.removed,true);assert.equal('acceptNativeHostCharacterRolls'in f.world,false);c.observe(f.world,f.area,()=>{n++});assert.equal(c.read().attempt.rolls.length,2);assert.equal(n,2);assert.throws(()=>c.arm(f.R,'ScarabA'),/one attempt/i);});
test('native fault preserves identity and removes owned hook; changed external ownership faults without deletion',async()=>{const c=await fresh(),f=setup(),e=Error('native');c.arm(f.R,'ScarabA');assert.throws(()=>c.observe(f.world,f.area,()=>{throw e}),x=>x===e);assert.equal(c.read().attempt.completed,false);assert.equal(c.read().removed,true);const d=await fresh(),g=setup();d.arm(g.R,'ScarabA');g.world.acceptNativeHostCharacterRolls=false;d.release();assert.equal(g.world.acceptNativeHostCharacterRolls,false);assert.match(d.read().fault,/changed/);});
test('preexisting host hook rejected and tail access never performed',async()=>{const c=await fresh(),f=setup();f.world.acceptNativeHostCharacterRolls=false;assert.throws(()=>c.arm(f.R,'ScarabA'),/Preexisting/);const a={},rows=new Proxy([a,null,null],{get(t,k){if(k==='1'||k==='2')throw Error('unused tail');return Reflect.get(t,k);}});assert.deepEqual(c.activeActors({actorCount:1,actors:rows}),[a]);assert.deepEqual(c.activeActors({actorCount:0,actors:rows}),[]);assert.throws(()=>c.activeActors({actorCount:4,actors:rows}),/count/);});

test('metadata failure before original makeHost still forwards and preserves native throw',async()=>{const c=await fresh(),f=setup(),e=Error('native body');c.arm(f.R,'ScarabA');f.R.owners.heap.owner=()=>{throw Error('metadata')};let n=0;assert.throws(()=>c.observe(f.world,f.area,()=>{n++;throw e}),x=>x===e);assert.equal(n,1);assert.match(c.read().fault,/metadata/);assert.equal(c.read().removed,true);});

test('real allocation lifetime distinguishes pending removal from freed owner without reading freed actor',async()=>{
 const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),c=await fresh();
 const make=s=>{const raw=h.hostServices.allocateNativePetConstruction(64),a={execution:s};h.bindView(a,raw);return a;};
 const area=make({}),host=make({}),gift=make({});area.fieldc6c={fieldc:host};const m={actors:[host,gift],actorCount:2},w={global66a810:m,global66a820:area},R={owners:{world:w,heap:h,manager:m}};
 const refs=h.hostServices.allocateNativePetConstruction(16);h.writePointer(refs,12,gift);
 host.execution={field329c:{field0:refs,field4:1},field32fc:gift,field3300:{fieldc:gift},field3310:0,field3430:{}};
 gift.execution={field0:{module:{container:'Toyz/ScarabA.toy'}},field3314:{fieldc:host},field3300:{fieldc:null},field3310:-1,field3b64:host.execution.field3430,flag366a:1,field39a8:0,field3c38:host};
 c.arm(R,'ScarabA');c.observe(w,area,()=>c.attachment(w,host,gift,0));assert.equal(c.read().fault,null);
 c.exit(w,area,()=>{area.fieldc6c.fieldc=null;gift.execution.field3314.fieldc=null;gift.execution.field3c38=null;gift.execution.field3b64=area;});
 assert.deepEqual(c.retirement(R),{registered:true,freed:false});m.actors=[gift];m.actorCount=1;assert.deepEqual(c.retirement(R),{registered:false,freed:false});
 h.hostServices.freeNativePetConstruction(h.owner(host));Object.defineProperty(host,'execution',{get(){throw Error('freed host dereference');}});assert.deepEqual(c.retirement(R),{registered:false,freed:true});
 assert.equal(c.read().exit.sameHostOwner,true);assert.equal(c.read().exit.sameAreaOwner,true);assert.equal(c.read().exit.detached,true);assert.equal(c.read().fault,null);
});

test('all original gift indices retain the consumed draw and reject unknown selections before arming',async()=>{
 const gifts=['Ruby','Diamond','Emerald','Sapphire','ScarabA','ScarabB'];
 for(const [index,name] of gifts.entries()){
  const c=await fresh(),f=setup();c.arm(f.R,name);
  c.observe(f.world,f.area,()=>assert.equal(c.choice(f.world,17,5),index));
  assert.deepEqual(c.read().attempt.choice,{draw:17,rolled:5,selected:index});
  assert.equal(c.read().name,name);assert.equal(c.read().removed,true);
  assert.equal(c.choice(f.world,13,1),1);
 }
 const c=await fresh(),f=setup();assert.throws(()=>c.arm(f.R,'Unknown'),/gift/i);
 assert.equal(c.read(),null);assert.equal('acceptNativeHostCharacterRolls' in f.world,false);
});
