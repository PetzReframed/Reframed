import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from '../../web/petz/native-pet-construction.js';
import {registerNativeItemAlias} from '../../web/petz/native-breed-load-info.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteSeed,NATIVE_SPRITE_SEED_GROUPS} from '../../web/petz/native-sprite-seed.js';
import {createNativeSpriteWateringCan} from '../../web/petz/native-sprite-watering-can.js';
import {createNativeSpriteSpray,NATIVE_SPRITE_SPRAY_MODULES} from '../../web/petz/native-sprite-spray.js';
import {createNativeSpriteFlowers,isNativeFlowersTable} from '../../web/petz/native-sprite-flowers.js';
import {createNativeSpriteTreatBox,NATIVE_SPRITE_SEED_BOX_MODULES,NATIVE_SPRITE_TREAT_BOX_MODULES} from '../../web/petz/native-sprite-treat-box.js';
import {createNativeSpriteBowl} from '../../web/petz/native-sprite-bowl.js';
import {createNativePetDiscipline} from '../../web/petz/native-pet-discipline.js';

// The garden toys with hooked rand and Filmstrip PushGroup. Expected values are
// written out from the original bodies (see tests/petz/test_native_garden_toys.py).
const row=container=>inventory.find(r=>r.container===container);
function fixture(draws=[0]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),pushes=[],rolls=[...draws],used=[];
 const world={...heap.hostServices,getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1,field368:0}),global66a094:null,global66a810:{field4c:null,field50:0},global66a338:{cursor:true},global66a820:{field0:{address:1}},
  nextRandom:()=>{const value=rolls.length>1?rolls.shift():rolls[0];used.push(value);return value;},selectNativeToyFilmstrip4351a0:(_film,name)=>pushes.push(name)};
 const construct=(container,second=false,size)=>{const r=row(container),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(size),{container:r.container,sha256:r.sha256},second);actor.execution.field3c24={field114:{field90:0,field98:0},field112:0};return actor;};
 return{heap,world,pushes,used,rolls,construct};
}
const r=n=>n*4; //(rand>>2) yields n
test('Daisy and Tulip Seeds build Sprite_SBox boxes (the treat-box slot layout) and Sprite_Seed seeds',()=>{
 assert.deepEqual(NATIVE_SPRITE_SEED_BOX_MODULES,['Toyz/Carrot Seeds.toy','Toyz/Carnation Seeds.toy','Toyz/Rose Seeds.toy','Toyz/Violet Seeds.toy','Toyz/Daisy Seeds.toy','Toyz/Tulip Seeds.toy']);
 assert.ok(!NATIVE_SPRITE_TREAT_BOX_MODULES.some(m=>m.includes('Seeds')));
 for(const container of ['Toyz/Daisy Seeds.toy','Toyz/Tulip Seeds.toy']){
  const f=fixture([r(2),r(1500)]),box=f.construct(container,false,0x3c84);
  assert.equal(nativeFamilyRoomToyKind(box.execution.field0),'tbox');assert.equal(box.execution.field0.rva,0x38c0);assert.equal(box.execution.field3c78.field0.rva,0x386c);
  const seed=f.construct(container,true,0x3c9c),s=seed.execution;
  assert.equal(nativeFamilyRoomToyKind(s.field0),'seed');assert.equal(s.field0.rva,0x355c);assert.equal(s.field3c90.field0.rva,0x3508);
  // Constructor 4a1cd0: variety (rand>>2)%3, rooting timer (rand>>2)%1280+160, bite 10.
  assert.deepEqual([s.flag3c68,s.flag3c70,s.field3c6c,s.field3c74,s.field3c78,s.field3c7c,s.field3c80,s.field3c84,s.field3c88],[1,0,2,5,5,1,0,(1500%1280)+160,10]);
  assert.deepEqual([s.flag365e,s.flag3661,s.flag3662,s.flag366a,s.field366c],[1,1,1,0,4]);
 }
});
test('seed adjectives, rooting in region 2 only, rushed growth, eating and picking',()=>{
 const f=fixture([0]),seed=f.construct('Toyz/Daisy Seeds.toy',true,0x3c9c),s=seed.execution,api=createNativeSpriteSeed(f.world,(a,t,slot,...args)=>{if(slot===0x190){s[`field${(0x3ac4+args[0]*4).toString(16)}`]=args[1];return;}if(slot===0x21c)return s.field3c38;if(slot===0x2f0)return api.setLive(a);if(slot===0x2f4)return api.setDead(a);if(slot===0x34){args[0].field0=100;args[0].field4=100;return args[0];}if(slot===0x2a8)return f.pushes.push('foley'+args[0]);});
 f.rolls.splice(0,f.rolls.length,r(3),r(4),r(5),r(6),r(7));api.adjectives(seed,1,null);
 const adj=i=>s[`field${(0x3ac4+i*4).toString(16)}`];
 assert.deepEqual([adj(2),adj(6),adj(7),adj(8),adj(9),adj(10),adj(11),adj(12),adj(26),adj(28)],[31,3,27,13,14,33,31,1,22,100]);
 // A restored seed (first = 0) comes back live at stage 1.
 const g=fixture([r(7)]),restored=g.construct('Toyz/Daisy Seeds.toy',true,0x3c9c),rs=restored.execution,rapi=createNativeSpriteSeed(g.world,(a,t,slot)=>slot===0x2f0?rapi.setLive(a):undefined);
 rs.field3c6c=1;g.pushes.length=0;rapi.adjectives(restored,0,null);
 assert.deepEqual([rs.flag3c68,rs.flag3c70,rs.field3c78,rs.field3c7c,rs.field3c84],[0,1,1,80,1287]);assert.deepEqual(g.pushes,['UsedBB']);
 // Growth: a live plant drops a stage when its timer runs out; rushed timers are 320+rand%80.
 s.flag3c68=0;s.flag3c70=1;s.field3c6c=0;s.field3c78=5;s.field3c7c=0;s.field3c80=2;s.field3c84=1;s.field3c38=null;s.field3b64=null;f.pushes.length=0;f.rolls.splice(0,f.rolls.length,r(10));
 api.afterHistory(seed);assert.deepEqual([s.field3c78,s.field3c7c,s.field3c80,s.field3c84,s.flag3667,s.field3b6c],[4,20,1,330,0,-10000]);assert.deepEqual(f.pushes,['UsedAE']);
 // SetRush(3) keeps the shorter timer and never rushes beyond the stages left.
 s.field3c84=2000;assert.equal(api.invoke(seed,s.field0,0x2f8,3),3);assert.equal(s.field3c84,330);s.field3c78=2;assert.equal(api.setRush(seed,3),2);
 // Full bloom (stage 0) is grabbable; Eat takes 10 and shrinks a stage per 20 percent.
 s.field3c78=1;s.field3c84=1;s.field3c80=0;f.rolls.splice(0,f.rolls.length,r(0));api.afterHistory(seed);assert.deepEqual([s.field3c78,s.field3c7c,s.flag3667],[0,100,1]);assert.equal(f.pushes.at(-1),'BloomAA');
 // At full bloom SetRush(3) is 0 (4a23f0: the lesser of the count and the stages left): the can cannot rush it, and only a shorter growth timer is taken.
 s.field3c84=5000;f.rolls.splice(0,f.rolls.length,r(9));assert.equal(api.setRush(seed,3),0);assert.deepEqual([s.field3c78,s.field3c80,s.field3c84],[0,0,1289]);
 assert.equal(api.eat(seed),0);assert.deepEqual([s.field3c7c,s.field3c78],[90,0]);
 s.field3c7c=10;assert.equal(api.eat(seed),1);assert.deepEqual([s.field3c7c,s.field3c78],[0,5]);
 // Correct the original variety-A stage4/5 names to groups present in every seed film.
 for(const [stage,suffix]of [[4,'AE'],[5,'AF']]){s.field3c78=stage;f.pushes.length=0;api.setUsed(seed);assert.deepEqual(f.pushes,['Used'+suffix,'Planted'+suffix]);}
 assert.deepEqual(NATIVE_SPRITE_SEED_GROUPS.planted.slice(0,6),['PlantedAA','PlantedAB','PlantedAC','PlantedAD','PlantedAE','PlantedAF']);
});
test('the Watering Can: adjectives, foley sounds and the pour on toys, mice and pets',()=>{
 const f=fixture([r(4),r(2),r(8)]),can=f.construct('Toyz/Watering Can.toy',false,0x3c8c),s=can.execution;
 assert.equal(nativeFamilyRoomToyKind(s.field0),'wcan');assert.equal(s.field3c80.field0.rva,0x2448);assert.deepEqual([s.flag3c68,s.flag365d],[0,1]);
 const api=createNativeSpriteWateringCan(f.world);api.adjectives(can,1);
 const adj=i=>s[`field${(0x3ac4+i*4).toString(16)}`];
 assert.deepEqual([adj(2),adj(6),adj(7),adj(8),adj(9),adj(10),adj(26)],[37,10,13,100,94,30,23]);
 // Foley: pickup 3..5, event 6 the pour's end (7), event 7 the looping pour (6) kept in 3c6c.
 const played=[];f.world.playNativeWateringCanSound=(a,out,id,loop)=>{played.push([id,loop]);return out;};f.rolls.splice(0,f.rolls.length,r(1));
 api.foley(can,0,-1);api.foley(can,6,-1);api.foley(can,7,-1);api.foley(can,5,-1);
 assert.deepEqual(played,[[4,0],[7,0],[6,1],[1,0]]);
});
test('all native bottle mists contact ants only on their actual frame 2 after the base update',()=>{
 for(const container of NATIVE_SPRITE_SPRAY_MODULES){
  const f=fixture(),mist=f.construct(container,true,0x3c84),s=mist.execution,contacts=[];
  Object.assign(f.world.global66a820,{field114:0,field110:null});s.field3b64=f.world.global66a820;
  s.field3c24.field114.field90=1;
  f.world.nativeBackyardAnts={spray(source,contact){contacts.push({source,contact:{...contact}});}};
  const slots=[],api=createNativeSpriteSpray(f.world,(_a,_t,slot)=>slots.push(slot));
  let updates=0;
  const update=frame=>api.mistUpdate(mist,actor=>{
   assert.ok(actor===mist);updates++;s.field3c24.field112=frame;
   Object.assign(s,{field140:10,field144:20,field148:110,field14c:80});
  });
  for(const frame of [0,1,3])update(frame);
  assert.equal(contacts.length,0,container);
  update(2);assert.equal(contacts.length,1,container);assert.ok(contacts[0].source===mist);
  assert.deepEqual(contacts[0].contact,{field0:10,field4:20,field8:80,fieldc:80});
  assert.equal(updates,4);assert.deepEqual(slots,[0x1f8,0x1f8,0x1f8,0x1f8]);
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
test('a finished mist is moved to Crib before its final contact callback sees its owner',()=>{
 const f=fixture(),mist=f.construct('Toyz/Water Spray Bottle.toy',true,0x3c84),s=mist.execution,crib={},seen=[];
 Object.assign(f.world.global66a820,{field114:0,field110:null});s.field3b64=f.world.global66a820;
 s.field3c24.field112=2;
 f.world.findNativeArea4ced30=(_manager,name)=>{assert.equal(name,'Crib');return crib;};
 f.world.moveNativeMistToArea4cdf00=(_manager,actor,area,index)=>{assert.ok(actor===mist);assert.equal(index,-1);s.field3b64=area;};
 f.world.nativeBackyardAnts={spray(source){seen.push(source.execution.field3b64);}};
 createNativeSpriteSpray(f.world,()=>{}).mistUpdate(mist,()=>{});
 assert.deepEqual(seen,[crib]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
function rayFixture(effect){
 const {world,heap,construct}=fixture(),path='Toyz/Water Spray Bottle.toy';
 const bottle=construct(path,false,0x3c7c),mist=construct(path,true,0x3c84),module={};
 registerNativeItemAlias(module,bottle.execution.field0.module,14998,'Ray',effect);
 bottle.execution.field4={field10:module};bottle.execution.field3c68=mist;
 const film=mist.execution.field3c24;
 film.field114.words=Array(7);
 film.field148={field88:1,field84:[{field10:'UsedA',field14:0,field1c:7}]};
 film.fieldc=2;film.field11c={field4:30,field0:20};
 const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4).fill(0),'pet');
 Object.assign(pet.execution,{field0:NATIVE_PET_CONSTRUCTION_VTABLES.root,field3694:3001,field4900:-1,
  field3b64:world.global66a820,field3d50:{flag20:1},field140:29,field144:10,field148:80,field14c:70});
 Object.assign(world,{global66a85c:world.allocateNativePetConstruction(4),global66a860:1,global66ab54:null,global66acf8:null,
  notifyNativeToyPickup(){},dispatchNativeAlpoDrawPoint(){},
  invokeNativePetLocomotionCaseVirtual:()=>0,nativeBackyardAnts:{spray:()=>assert.fail('ray watered the ants')}});
 heap.writePointer(world.global66a85c,0,pet);
 const spray=()=>createNativeSpriteSpray(world,(_a,_t,slot,point)=>slot===0x34?point:undefined);
 spray().adjectives(bottle,1);
 assert.equal(bottle.execution.field3b0c,0);
 let fired=false;
 world.addNativeMistToCurrent4cdec0=()=>{fired=true;};
 const fire=holder=>{fired=false;bottle.execution.field3c48=holder;spray().dropped(bottle,0,0);return fired;};
 const frame=index=>spray().mistUpdate(mist,()=>{film.field112=index;});
 return {world,heap,pet,fire,frame};
}

test('the player phaser ignores pet releases while the pet phaser can hit its own shooter',()=>{
 for(const effect of ['playerCase','petCase']){
  const {world,heap,pet,fire,frame}=rayFixture(effect),s=pet.execution;
  assert.equal(fire(null),false);
  const fired=fire(pet);
  assert.equal(fired,effect==='petCase');
  if(fired)frame(2);
  assert.equal(s.flag1c8,Number(effect==='petCase'));
  s.flag1c8=0;
  fire(world.global66a338);frame(2);assert.equal(s.flag1c8,1);
  s.flag1c8=0;frame(3);assert.equal(s.flag1c8,0);
  fire(world.global66a338);frame(3);assert.equal(s.flag1c8,1);
  assert.equal(heap.stackDiagnostics().frames,0);
 }
});

test('the Sleep Ray adds ordinary sleep once per shot and leaves sleep and sleepwalking alone',()=>{
 const {world,heap,pet,fire,frame}=rayFixture('sleep'),goals=[],current={field4:7,field28:0};
 world.invokeNativePetUpdateGoalManagerVirtual=(_actor,_manager,_table,slot,goal)=>{
  if(slot===0xc)return current;
  assert.equal(slot,0x10);
  goals.push([goal.field4,goal.field38,goal.field14,goal.field24,goal.field28,goal.field2c,goal.field30]);
 };
 fire(world.global66a338);frame(2);frame(2);frame(3);
 assert.deepEqual(goals,[[86,100,null,null,1,1,0]]);
 assert.deepEqual(current,{field4:7,field28:0});
 assert.equal(pet.execution.flag1c8,0);
 for(const id of [86,87,88]){
  current.field4=id;current.field28=1;
  fire(pet);frame(2);
 }
 assert.equal(goals.length,1);
 current.field4=7;fire(pet);frame(4);
 assert.equal(goals.length,2);
 assert.equal(heap.stackDiagnostics().frames,0);
});

test('Flowers: the flower regrows on its own timers and the butterfly lands on what it finds',()=>{
 const f=fixture([r(100),r(700),r(10)]),flower=f.construct('Toyz/Flowers.toy',false,0x3c9c),s=flower.execution;
 assert.ok(isNativeFlowersTable(s.field0));assert.equal(nativeFamilyRoomToyKind(s.field0),'bowl');assert.equal(s.field3c90.field0.rva,0x592c);
 // Sprite_Bowl's draw (1280+rand%160), then 3c7c = rand%1280+320 and 3c88 = rand%70+70.
 assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.flag3c74,s.field3c80,s.field3c7c,s.field3c88],[5,60,2,1,10,1020,80]);
 const api=createNativeSpriteFlowers(f.world,(a,t,slot,...args)=>{if(slot===0x21c)return null;if(slot===0x4c)return;if(slot===0x18c)return 0;});
 f.rolls.splice(0,f.rolls.length,r(1),r(2),r(3),r(4),r(5));api.flowerAdjectives(flower,1);
 const adj=i=>s[`field${(0x3ac4+i*4).toString(16)}`];
 assert.deepEqual([adj(2),adj(6),adj(7),adj(8),adj(9),adj(10),adj(12),adj(28)],[5,3,12,76,57,33,0,100]);
 // The Watering Can rushes it (adjective 2 = 5, 7 = 12): Sprite_Bowl::SetRush with the self-refill byte set.
 f.rolls.splice(0,f.rolls.length,r(5));assert.equal(createNativeSpriteBowl(f.world).setRush(flower,3),2);assert.equal(s.field3c7c,325);
 // The butterfly: three constructor draws, colour, lifetime and phase timer.
 const g=fixture([r(1),r(900),r(300)]),bfly=g.construct('Toyz/Flowers.toy',true,0x3cbc),b=bfly.execution;
 assert.equal(nativeFamilyRoomToyKind(b.field0),'bfly');assert.equal(b.field3cb0.field0.rva,0x552c);
 assert.deepEqual([b.field3c78,b.field3c7c,b.field3c80,b.flag3ca0,b.flag3667,b.flag366a],[1,(900%840)+1680,(300%210)+210,0,0,0]);
 assert.equal(b.field3c84.field4,b.field3c84);assert.equal(b.field3c84.fieldc,null);assert.equal(b.field3c84.field0.rva,0x587c);
});
test('Pet +7dc EventWateringCan: the trait draw comes first; a watered cat is punished, drops what it holds and checks the ledge',()=>{
 const calls=[],goals=[];
 const world={nextRandom:()=>0,invokeNativePetDisciplineVirtual:(a,t,slot,...args)=>{calls.push(slot);if(slot===0x414)return 80;if(slot===0x18c)return 0;if(slot===0x79c)return 0;},
  invokeNativePetUpdateGoalManagerVirtual:(a,m,t,slot,...args)=>{if(slot===0xc)return{field4:7,field38:50};goals.push(args[0]);}};
 const actor={execution:{field0:{address:0x5b7e28},field3d50:{field0:{address:0}}}},api=createNativePetDiscipline(world);
 const event={field4:13,field8:{fieldc:'can'},field18:{fieldc:'cursor'}};
 for(const _ of api.eventWateringCanTask(actor,event,100));
 assert.deepEqual(calls,[0x414]);
 // Event 14 on a cat (adjective 1 = 0): +8ac(can, cursor, 0), +730(6, 0), +3a0(50, 666), then +79c;
 // a handled ledge event stops before goal 92 (the page check sees the goal itself).
 calls.length=0;const args=[];world.invokeNativePetDisciplineVirtual=(a,t,slot,...rest)=>{calls.push(slot);args.push(rest);if(slot===0x414)return 80;if(slot===0x18c)return 0;if(slot===0x79c)return 1;};
 event.field4=14;for(const _ of api.eventWateringCanTask(actor,event,100));
 assert.deepEqual(calls,[0x414,0x18c,0x8ac,0x730,0x3a0,0x79c]);assert.deepEqual(args.slice(2,5),[['can','cursor',0],[actor,6,0],[0x32,0x29a]]);
});
test('Pet +7c8 EventOverDisciplined stops when the ledge takes the event; emotion 4 has its own body',async()=>{
 const calls=[],world={invokeNativePetDisciplineVirtual:(a,t,slot)=>{calls.push(slot);return slot===0x79c?1:undefined;}};
 const actor={execution:{field0:{address:0x5b7e28}}},api=createNativePetDiscipline(world);
 for(const _ of api.eventOverDisciplinedTask(actor,{field4:23},100));
 assert.deepEqual(calls,[0x79c]);
 const {createNativePetEmotionBehavior}=await import('../../web/petz/native-pet-emotion-behavior.js');
 const queries=[],removed=[],emotion=createNativePetEmotionBehavior({invokeNativeEmotionBehaviorManagerVirtual:(o,m,t,slot,...args)=>{if(slot===0x30)removed.push(args[0]);if(slot===8){queries.push(args);return 1;}}});
 const token={field28:0,field2c:95,field8:{fieldc:'first'},field18:{fieldc:'second'}},pet={execution:{field0:{address:0x5b7e28},field3d50:{field0:{address:0x5bf1ec}}}};
 emotion.execute4(pet,token);
 assert.deepEqual(removed,['first','second']);assert.deepEqual(queries,[[24,'first',null,0]]);assert.deepEqual([token.field28,token.field2c],[1,94]);
});
// Butterfly RunUpdate 10001860, end of its lifetime: it flutters while its draw
// rectangle still overlaps the screen (g_Shl +2ac..+2b8), and is removed (+6c) only
// once fully off it. Production's Shell record names +2ac's left/top/right/bottom.
test('Flowers: a butterfly at the end of its lifetime flutters off while still on screen',()=>{
 for(const [rect,expected] of [[[100,100,150,150],'flutter'],[[1100,100,1150,150],'remove']]){
  const g=fixture([r(1),r(900),r(300)]),bfly=g.construct('Toyz/Flowers.toy',true,0x3cbc),b=bfly.execution,calls=[];
  [b.field140,b.field144,b.field148,b.field14c]=rect;b.field3c7c=0;b.field3320=null;b.field3c24.field114={field90:1,field98:0};
  const shell={flag2c:0,flag2d:1,field30:1,field368:5,field2ac:{left:0,top:0,right:1024,bottom:768},field2b0:0,field2b4:1024,field2b8:768};g.world.getShlGlobals=()=>shell;
  g.world.global66a810={field4:{fieldc:{field110:null,field114:0,flag109:0}},field4c:null,field50:0};
  const api=createNativeSpriteFlowers(g.world,(a,t,slot)=>{if(slot===0x2f0)calls.push('flutter');});
  try{api.butterflyUpdate(bfly,()=>{});}catch(error){calls.push(error.message);}
  if(b.flag1c8&255)calls.push('remove');
  assert.deepEqual(calls,[expected],'Alpo +6c (4a85e0) marks it for deletion only off screen');
 }
});
// Butterfly RunUpdate 10001dcf: a landing candidate must answer +27c (call [eax+27c]) as 0.
// The Red Toy Car's module GetSpeed 100012a0 answers 10.0 whatever its stored +3bd0 speed is.
test('Flowers: a butterfly skips a resting Red Toy Car because its module GetSpeed is 10, but lands on a resting toy',()=>{
 for(const [container,size,expected] of [['Toyz/Red Toy Car.toy',0x3cbc,null],['Toyz/White Pillow.toy',0x3c74,'target']]){
  const g=fixture([r(1),r(900),r(300)]),bfly=g.construct('Toyz/Flowers.toy',true,0x3cbc),b=bfly.execution;b.field3320=null;b.field3c80=0;b.field3c24.field114={field90:1,field98:0};
  g.world.getNativeRedToyCarStackBytes=(_a,n)=>new Uint8Array(n);const target=g.construct(container,false,size);
  const bytes=g.heap.bytes(target,0x3bd0,8);new DataView(bytes.buffer,bytes.byteOffset,8).setFloat64(0,0,true);
  g.world.global66a810={field4:{fieldc:{field110:[target],field114:1,flag109:0}},field4c:null,field50:0};
  const api=createNativeSpriteFlowers(g.world,(a,t,slot,index)=>{if(slot===0x18c)return 0;if(slot===0x2f0)return;});
  api.butterflyUpdate(bfly,()=>{});
  assert.equal(b.field3c84.fieldc===target?'target':b.field3c84.fieldc,expected,container);
 }
});
// Butterfly RunUpdate 10001860 picks among the still (+27c 0.0) sprites of the Area that are the
// cursor (call [100053e0]) or answer +10 GetIsPetz or +20 GetIsToyz, and asks each +18c(2) and
// +18c(7) (10001e35..10001e7b) for the double weight. Once it has a target it asks its +3c hold
// point and +28 draw rect every update (10001a8b..10001adc). CursorSprite 5b64c8, Sprite_Hole
// 5b0040 and the Enchanted and Haunted Boxes hold the shared AlpoSprite bodies there: +27c 420b50,
// +18c 4206c0, +3c 4a8180, +28 420c10 (tests/petz/test_native_garden_toys.py).
test('Flowers: a butterfly can choose the cursor, a dug hole or an Enchanted Box, lands on it while it is still and lifts off when it moves',async()=>{
 const {constructNativeCursor}=await import('../../web/petz/native-cursor-construction.js');
 const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
 const {createNativeSpriteHole}=await import('../../web/petz/native-sprite-hole.js');
 const {createNativeEnchantedBoxConstruction}=await import('../../web/petz/native-enchanted-box-construction.js');
 const {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY:boxes}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 const targets={cursor:g=>g.world.global66a338,hole:g=>createNativeSpriteHole(g.world).construct(g.world.allocateNativePetConstruction(0x3c8c)),
  ...Object.fromEntries(boxes.map(row=>[row.container,g=>{g.world.getNativeEnchantedBoxConstructionStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);return createNativeEnchantedBoxConstruction(g.world).construct(g.world.allocateNativePetConstruction(row.container.includes('Haunted')?0x3cec:0x3cfc),row);}])),
  'White Pillow':g=>g.construct('Toyz/White Pillow.toy',false,0x3c74)};
 for(const [name,make] of Object.entries(targets)){
  const g=fixture([r(1),r(900),r(300)]),bfly=g.construct('Toyz/Flowers.toy',true,0x3cbc),b=bfly.execution;b.field3320=null;b.field3c80=0;b.field3c24.field114={field90:1,field98:0};
  g.world.global66a338=constructNativeCursor(g.heap,g.world.allocateNativePetConstruction(0x3cdc),g.world);
  const target=make(g),t=target.execution,speed=g.heap.bytes(target,0x3bd0,8);new DataView(speed.buffer,speed.byteOffset,8).setFloat64(0,0,true);
  // Before its filmstrip is loaded, 4a8180 answers ScriptSprite's draw-rect midpoint.
  t.field3c24=null;t.field3310=-1;[t.field140,t.field144,t.field148,t.field14c]=[400,300,432,340];
  g.world.global66a810={field4:{fieldc:{field110:[target],field114:1,flag109:0}},field4c:null,field50:0};
  // The butterfly's own slots are stubbed; every other sprite's go through the toy dispatch Flowers uses.
  const calls=[],own=(slot,args)=>{calls.push(slot);if(slot===0x34){args[0].field0=416;args[0].field4=312;return args[0];}},real=createNativeToyUpdateVirtuals(g.world);
  const api=createNativeSpriteFlowers(g.world,(a,t,slot,...args)=>a===bfly?own(slot,args):real(a,t,slot,...args));
  g.rolls.splice(0,g.rolls.length,r(20),r(0));api.butterflyUpdate(bfly,()=>{});
  assert.equal(b.field3c84.fieldc,target,`the still ${name} is the one candidate`);assert.equal(b.field3c80,370);
  // Its hold point is unchanged since the last update and the butterfly is within 15 of the
  // top quarter of its draw rect: it lands.
  b.field3ca8=416;b.field3cac=320;calls.length=0;g.rolls.splice(0,g.rolls.length,r(5),r(1));api.butterflyUpdate(bfly,()=>{});
  assert.deepEqual([b.flag3ca0,b.field3b6c,b.field3c80,b.field3ca4,b.field3ca8,b.field3cac],[1,0,145,1,416,320],name);assert.deepEqual(calls,[0x34,0x1f8],name);
  // The target moves: its hold point changes and the resting butterfly lifts off (+2f4).
  t.field140+=30;t.field148+=30;calls.length=0;api.butterflyUpdate(bfly,()=>{});
  assert.deepEqual(calls,[0x2f4,0x1f8],name);assert.deepEqual([b.field3c80,b.field3ca8,b.field3cac],[144,446,320],name);
 }
});
