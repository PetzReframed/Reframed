import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState10} from '../../web/petz/native-pet-state10.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {NATIVE_LEDGE_REFERENCE_TABLE} from '../../web/petz/native-alpo-physics-area.js';

// StateDropped (State 10, 508f30..50a638) with every Pet, manager and Area
// virtual hooked, so the chosen outcome and its call order are observable.
function fixture({returns={},draws=[],shell:shellFields={}}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map();
 const actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,events=[],queue=[...draws];
 actor.execution.field0={address:0x5b7e28};actor.kind='pet';actor.id=1;actor.guidHex='0'.repeat(32);actor.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(actor,head);
 for(const offset of[0x3358,0x4b10,0x3f08])constructNativeSpriteReference(s['field'+offset.toString(16)]);
 const ledgeRef=s.field495c;ledgeRef.field4=ledgeRef;ledgeRef.field8=ledgeRef;ledgeRef.fieldc=null;ledgeRef.field0=NATIVE_LEDGE_REFERENCE_TABLE;
 Object.assign(s,{field31fc:0,field3200:0,field4900:-1,field3e04:40,field3e08:30,field3e80:0,field3068:0,field3d50:{field0:{address:0x5bf1ec},field14:[{field4:returns.goal??3}]}});
 const shell={field30:1,field2f8:300,field2fc:200,field300:300,field304:200,field2ac:0,field2b0:0,field2b4:640,field2b8:480,...shellFields};
 const states=[];
 const world={...heap.hostServices,resolveReferenceLinkHead:a=>heads.get(a),getShell:()=>shell,global66acf8:{id:'Empty'},global66a820:{field0:{id:'area'},field32a:'Family Room\0'},
  nextRandom:()=>{const value=queue.length?queue.shift():0;return value<<2;},
  petStateMachineNewState:(_a,state)=>states.push(state),
  invokeNativeState10ManagerVirtual:(a,m,t,slot,...args)=>{events.push(['manager',slot,...args.map(x=>typeof x==='object'&&x!==null?'o':x)]);return slot===0xc?m.field14[0]:undefined;},
  invokeNativeState10AreaVirtual:()=>returns.floor??500,
  invokeNativeState10Virtual:(a,t,slot,...args)=>{events.push([slot,...args.map(x=>x===actor?'A':typeof x==='object'&&x!==null?'o':x)]);
   if(slot===0x95c){const out=args[0];out.field0=NATIVE_LEDGE_REFERENCE_TABLE;out.field4=out;out.field8=out;out.fieldc=null;return out;}
   if(slot===0x4a0){args[0].field0=returns.status??0;return 0;}
   if(slot===0xf8||slot===0x318){const out=args[0];out.field0=200;out.field4=returns.y??300;return out;}
   if(slot===0x34){args[0].field0=200;args[0].field4=returns.centre??400;return args[0];}
   if(slot===0x28)return{field0:180,field4:returns.top??350,field8:220,fieldc:returns.bottom??450};
   if(slot===0x18c)return returns.species??0;
   if(slot===0x37c)return returns.heading??0;
   if(slot===0x27c)return returns.speed??0;
   if(slot===0x414)return returns.trait??50;
   if(slot===0x72c)return 50;
   if(slot===0x3e4)return returns.door??0;
   return returns[slot]??0;}};
 return{actor,s,world,events,states,heap,api:createNativePetState10(world)};
}

test('a pet dropped by the Door goes out through it (State 13)',()=>{
 const f=fixture({returns:{door:1}});
 f.api.execute(f.actor,1,0);
 assert.deepEqual(f.states,[13]);
 assert.equal(f.s.flag214,1);assert.equal(f.s.flag3ea0,1);assert.equal(f.s.flag4915,1);
 assert.ok(f.events.some(e=>e[0]===0x4a0),'the Door path reads the script status before State 13');
 assert.ok(!f.events.some(e=>e[0]===0x3f8),'the Door path precedes the basket query');
});

test('a pet dropped high above the floor falls (0x84), then lands (0x85) when the script completes near the floor',()=>{
 const f=fixture({returns:{centre:100,floor:500}});
 f.api.execute(f.actor,1,0);
 assert.equal(f.s.field4b30,0x84);assert.ok(f.events.some(e=>e[0]===0x8b8&&e[1]===0x84));
 assert.deepEqual(f.states,[]);
 // Next completed script within a third of the height above the floor and slow: the landing.
 const g=fixture({returns:{centre:480,floor:500,status:1,speed:5}});g.s.field4b30=0x84;
 g.api.execute(g.actor,0,0);
 assert.equal(g.s.field4b30,0x85);assert.ok(g.events.some(e=>e[0]===0x8b8&&e[1]===0x85));
});

test('a pet dropped near the floor lands with 0x7d, and a completed landing enters State 11 unless goal 74 runs',()=>{
 const f=fixture({returns:{centre:480,floor:500,trait:50}});
 f.api.execute(f.actor,1,0);
 assert.ok(f.events.some(e=>e[0]===0x8b8&&e[1]===0x7d));assert.notEqual(f.s.field4b30,0x84);
 const g=fixture({returns:{status:1,goal:3}});g.s.field4b30=0x85;g.api.execute(g.actor,0,0);assert.deepEqual(g.states,[11]);
 const h=fixture({returns:{status:1,goal:0x4a}});h.s.field4b30=0x85;h.api.execute(h.actor,0,0);assert.deepEqual(h.states,[]);assert.ok(h.events.some(e=>e[0]===0x4ec&&e[1]===1));
});

test('exit restores the drop fields',()=>{
 const f=fixture();f.s.field3e80=100;f.s.flag4915=1;
 f.api.execute(f.actor,0,1);
 assert.equal(f.s.field3e80,0);assert.equal(f.s.flag4915,0);assert.equal(f.s.field3b6c,0x32);assert.ok(f.events.some(e=>e[0]===0x600));
});

// 509108: a mother (+4900 GetDependentID) outside the Nursery finds her newborn
// in the shared pet list 66a85c/66a860 (4d32b0); the list is native pointer storage.
test('a mother dropped away from her newborn outside the Nursery looks it up in the native pet list and goes to it (goal 34)',()=>{
 const f=fixture();
 const newborn=createNativeActorStorage(f.heap,f.heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');newborn.execution.field0={address:0x5b7e28};newborn.execution.field3694=55;newborn.field130={field4:0};
 const empty=createNativeActorStorage(f.heap,f.heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');empty.field130={field4:0};f.world.global66acf8=empty;
 const owned=new Map([newborn,empty].map(a=>{const h={};h.field4=h;h.field8=h;return[a,h];})),heads=f.world.resolveReferenceLinkHead;f.world.resolveReferenceLinkHead=(a,...rest)=>owned.get(a)??heads(a,...rest);
 const registry=f.heap.hostServices.allocateNativePetConstruction(8);f.heap.writePointer(registry,0,newborn);f.heap.writePointer(registry,4,f.actor);
 f.world.global66a85c=registry;f.world.global66a860=2;f.s.field4900=55;f.s.field3ef4=null;
 const added=[];f.world.invokeNativeState10ManagerVirtual=(a,m,t,slot,...args)=>{if(slot===0x10)added.push([a===f.actor?'mother':'other',args[0].field4,args[0].field38,args[0].field8.fieldc===empty?'Empty':'other',args[0].field18.fieldc===newborn?'newborn':'other']);return slot===0xc?m.field14[0]:undefined;};
 let calls=0;const base=f.world.invokeNativeState10Virtual;f.world.invokeNativeState10Virtual=(a,t,slot,...args)=>{if(slot===0x318){calls++;const out=args[0];out.field0=args[1]===newborn?600:200;out.field4=300;return out;}return base(a,t,slot,...args);};
 f.api.execute(f.actor,1,0);
 assert.ok(calls>=2,'the distance compares the newborn and the mother');
 // GoalToken 51a460 takes (first, second): 509537..509560 builds the newborn's reference first,
 // which is the second target, then EmptySprite as the first.
 assert.deepEqual(added,[['mother',34,99,'Empty','newborn']]);
});

// 509346: by the Door, the mother looks at the player (Pet +3b0, CharacterSprite::LookAtUser 4b7420)
// before her goals 25 and 10; StateDropped's default dispatch reaches the ported body.
test('StateDropped routes Pet +3b0 to LookAtUser (4b7420)',()=>{
 const f=fixture();delete f.world.invokeNativeState10Virtual;const looks=[];
 f.world.invokeNativePetStateVirtual=undefined;
 const s=f.s;s.field31f8=7;s.field3240=0;s.field3230=5;
 f.world.invokeUnknownNativeBounceDockVirtual=(a,t,slot)=>{throw Error(`unrouted 0x${slot.toString(16)}`);};
 try{f.api.invoke(f.actor,s.field0,0x3b0);}catch(error){looks.push(error.message);}
 assert.deepEqual(looks.filter(m=>m.startsWith('unrouted')),[],'+3b0 has a default body');
 assert.equal(s.field3240,2);assert.equal(s.field3230,0);
});

// A dropped newborn's update (50a2b9) asks Pet +364 (CharacterSprite::IsSpriteAboveHorizon1 4b5e80)
// about itself; a null sprite answers false at once.
test('StateDropped routes Pet +364 to IsSpriteAboveHorizon1 (4b5e80)',()=>{
 const f=fixture();delete f.world.invokeNativeState10Virtual;
 f.world.invokeUnknownNativeBounceDockVirtual=(a,t,slot)=>{throw Error(`unrouted 0x${slot.toString(16)}`);};
 assert.equal(f.api.invoke(f.actor,f.s.field0,0x364,null),0);
});

// A tall viewport puts valid Kitchen floor above the original screen-bottom
// heuristic (718 - 4*70 = 438). Trait 5 == 0 otherwise forces long feet-first.
test('actual floor prevents long feet-first landings for cats/bunnies and dogs/pigs without suppressing airborne landings',()=>{
 for(const species of [0,1])for(const [centre,onShelf,expected] of [[434,0,0x7d],[352,0,0x7d],[302,0,0x7e],[200,0,0x84],[434,1,0x84]]){
  const f=fixture({returns:{species,centre,y:centre,floor:352,top:centre-89,bottom:centre+90,trait:0,[0x354]:onShelf},shell:{field2b8:718}});
  f.s.field3e04=130;f.s.field3e08=70;
  let floors=0,randoms=0;const area=f.world.invokeNativeState10AreaVirtual;
  f.world.invokeNativeState10AreaVirtual=(...args)=>{floors++;return area(...args);};
  f.world.nextRandom=()=>{randoms++;return 0;};
  f.api.execute(f.actor,1,0);
  assert.deepEqual(f.events.filter(e=>e[0]===0x8b8).map(e=>e[1]),[expected],`species ${species}, centre ${centre}, shelf ${onShelf}`);
  assert.equal(floors,1);assert.equal(randoms,0);
  assert.equal(f.s.field4b30,expected===0x84?0x84:0);
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});

// 50a061..50a0c4: a failed trait-2 chance falls through to the cat roll.
test('landing chance fallthrough preserves exact cat/dog RNG and short-circuit trait order',()=>{
 const cases=[
  {name:'cat final succeeds',species:0,draws:[30,24],traits:[19,81,19],action:0x7e,tail:[['species',0],['roll',24],['trait',0],['trait',1],['trait',2]]},
  {name:'cat final roll fails at25',species:0,draws:[30,25],traits:[19,81,19],action:0x7d,tail:[['species',0],['roll',25]]},
  {name:'cat first trait fails at20',species:0,draws:[30,0],traits:[20,81,19],action:0x7d,tail:[['species',0],['roll',0],['trait',0]]},
  {name:'cat second trait fails at80',species:0,draws:[30,0],traits:[19,80,19],action:0x7d,tail:[['species',0],['roll',0],['trait',0],['trait',1]]},
  {name:'cat third trait fails at20',species:0,draws:[30,0],traits:[19,81,20],action:0x7d,tail:[['species',0],['roll',0],['trait',0],['trait',1],['trait',2]]},
  {name:'dog has no final roll',species:1,draws:[30],traits:[],action:0x7d,tail:[['species',1]]},
  {name:'cat first chance succeeds',species:0,draws:[29],traits:[],action:0x7e,tail:[]},
  {name:'dog first chance succeeds',species:1,draws:[29],traits:[],action:0x7e,tail:[]},
 ];
 for(const c of cases){
  const f=fixture({returns:{species:c.species,centre:470,floor:500,y:300}}),base=f.world.invokeNativeState10Virtual,trace=[],draws=[...c.draws];let recording=false;
  f.world.nextRandom=()=>{assert.ok(draws.length,`${c.name}: unexpected RNG`);const n=draws.shift();trace.push(['roll',n]);return n<<2;};
  f.world.invokeNativeState10Virtual=(a,t,slot,...args)=>{
   if(slot===0x72c){recording=true;trace.push(['metric',args[1]]);return args[1]===2?76:0;}
   if(slot===0x40c){trace.push(['chance',...args]);return 30;}
   if(slot===0x18c&&recording){trace.push(['species',c.species]);return c.species;}
   if(slot===0x414&&recording){trace.push(['trait',args[1]]);return c.traits[args[1]];}
   if(slot===0x8b8&&recording){trace.push(['action',args[0]]);recording=false;}
   return base(a,t,slot,...args);
  };
  f.api.execute(f.actor,1,0);
  assert.deepEqual(trace,[['metric',1],['metric',2],['chance',2,0,10],['roll',c.draws[0]],...c.tail,['action',c.action]],c.name);
  assert.equal(draws.length,0,c.name);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
