import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeCatMouseFood,NATIVE_CAT_MOUSE_LIVELINESS} from '../../web/petz/native-cat-mouse-food.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeGoalEatFilter} from '../../web/petz/native-goal-eat-filter.js';
import {createNativePetFoodPreference} from '../../web/petz/native-pet-food-preference.js';
import {createNativePetEventDispatch} from '../../web/petz/native-pet-event-dispatch.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {runNativeSynchronousTask} from '../../web/petz/native-runtime-continuation.js';

// Cats eat mice (port addition, off by default): the rule (isMouseFoodFor) and
// its two food gates, B1 in GoalEat::Filter 53c040 (adjective 12 at most 50,
// 53c1ad) and B2 in MeetFoodFinickinessRequirement 4fea20 (+4dc), each with the
// option on and off. Component tests with constructed owners; the cats and the
// Mouse of a whole world are in native-cat-mouse-hunt-original.test.mjs.
const CAT={address:0x5b88c0},DOG={address:0x5b92d8},ABSENT='absent'; // option: ABSENT leaves world.nativeCatsEatMice undefined
// The cat's virtuals the rule asks: +18c(1) species, +14 IsCat, +47c newborn, +480 infant, +414(cat, 0) Liveliness.
function owners({table=CAT,species=0,isCat=1,newborn=0,infant=0,attached=0xffff,liveliness=95,cockroach=0,holder=null,option=true}={}){
 const asked=[],cursor={execution:{field0:{address:0x5b64c8}}};
 const cat={execution:{field0:table,field4900:attached}},mouse={execution:{field0:NATIVE_MOUSE_SPRITE_TABLES.root,flag3d5c:cockroach,field3c38:holder==='cursor'?cursor:holder}};
 const world={global66a338:cursor,invokeNativeGoalCandidateOwnerVirtual(a,_t,slot,...args){assert.equal(a,cat);asked.push(slot);if(slot===0x18c){assert.deepEqual(args,[1]);return species;}if(slot===0x14)return isCat;if(slot===0x47c)return newborn;if(slot===0x480)return infant;if(slot===0x414){assert.deepEqual(args,[cat,0]);return liveliness;}throw Error('slot '+slot.toString(16));}};
 if(option!==ABSENT)world.nativeCatsEatMice=option;
 return{world,cat,mouse,cursor,asked};
}

test('the threshold is Liveliness 90',()=>assert.equal(NATIVE_CAT_MOUSE_LIVELINESS,90));

test('a Mouse is food only for a lively grown cat while the option is on',()=>{
 const rule=o=>{const f=owners(o);return createNativeCatMouseFood(f.world).isMouseFoodFor(f.cat,f.mouse);};
 assert.equal(rule(),true,'a cat at Liveliness 95');
 for(const [name,options,expected] of [
  ['Liveliness 90',{liveliness:90},true],['Liveliness 100',{liveliness:100},true],['Liveliness 89',{liveliness:89},false],['Liveliness 50',{liveliness:50},false],
  ['a dog',{table:DOG,species:1,isCat:0},false],['the Bunny (cat species, IsCat false)',{isCat:0},false],
  ['a Cockroach',{cockroach:1},false],['a Mouse the cursor holds',{holder:'cursor'},false],['a Mouse another pet holds',{holder:{execution:{field0:CAT}}},true],
  ['a newborn',{newborn:1},false],['an infant',{infant:1},false],['a cat paired with a newborn or its mother',{attached:7},false],
  ['the option off',{option:false},false],['the option absent',{option:ABSENT},false],['the option a truthy non-boolean',{option:1},false]])
  assert.equal(rule(options),expected,name);
 const f=owners(),food=createNativeCatMouseFood(f.world);
 assert.equal(food.isMouseFoodFor(f.cat,{execution:{field0:CAT}}),false,'another pet is not a Mouse');assert.equal(food.isMouseFoodFor(f.cat,null),false);
 assert.deepEqual(f.asked,[],'a sprite that is not a Mouse asks the cat nothing');
});

test('off or absent, the rule reads the one flag and nothing else',()=>{
 for(const option of [false,ABSENT]){
  const reads=[],untouchable=name=>new Proxy({},{get(_t,key){throw Error(`${name}.${String(key)} was read`);},has(){throw Error(`${name} was probed`);}});
  const world=new Proxy(option===ABSENT?{}:{nativeCatsEatMice:option},{get(target,key){reads.push(key);return target[key];},has(_t,key){reads.push('in '+String(key));return false;},set(){throw Error('the rule writes nothing');}});
  assert.equal(createNativeCatMouseFood(world).isMouseFoodFor(untouchable('cat'),untouchable('sprite')),false);
  assert.deepEqual(reads,['nativeCatsEatMice']);
 }
});

// GoalEat::Filter with a supplied target, as an event supplies the Mouse. The eat filter's own fixture
// (native-goal-eat-filter.test.mjs), with a MouseSprite as the food: its adjective 12 is the constructor's -1.
function eatFilter({option=true,liveliness=95,hunger=15,energy=50,prepare=null}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,heads=new Map(),asked=[];
 const make=table=>{const a=createNativeActorStorage(heap,alloc(0x4be4),'pet');a.execution.field0=table;a.execution.field4900=-1;a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);return a;};
 const owner=make(CAT),mouse=make(NATIVE_MOUSE_SPRITE_TABLES.root),cursor=make({address:0x5b64c8});
 const ref=()=>{const v=createNativeHeapRecordViews(heap,alloc(16));for(const n of[0,4,8,12])v.pointers.add(n);return constructNativeSpriteReference(v.record(0,16));};
 const first=ref(),second=ref();
 const world={getShell:()=>({field30:1}),global66acf8:null,global66a338:cursor,getNativeGoalEatFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:a=>heads.get(a),
  invokeNativeGoalCandidateOwnerVirtual(a,_t,s,...args){asked.push(s);
   if(a===mouse){if(s===0x18c)return args[0]===0?0:-1;if(s===0x260)return 0;throw Error('Mouse slot '+s.toString(16));}
   if(s===0x47c||s===0x480||s===0x35c||s===0x7f4||s===0x798)return 0;if(s===0x7f0||s===0x14)return 1;if(s===0x72c)return args[1]===1?hunger:energy;if(s===0x33c)return null;if(s===0x18c)return 0;if(s===0x414)return liveliness;if(s===0x2ec)return owner;throw Error('slot '+s.toString(16));},
  evaluateNativeSocialGoalRelationship530b00:()=>0};
 if(option!==ABSENT)world.nativeCatsEatMice=option;
 prepare?.(world);createNativeReferenceLink(world).assign(first,mouse);
 const out={field0:-7},weight=createNativeGoalEatFilter(world).filter({flag19:1,flag1a:0,flag1b:1},owner,0,20,out,first,second,{field0:0},{},{});
 assert.equal(heap.stackDiagnostics().frames,0);return{weight,priority:out.field0,asked,world,owner,mouse};
}

test('B1: the eat goal accepts a Mouse for a lively cat by its own hunger tiers',()=>{
 for(const [hunger,energy,priority,weight] of [[25,50,-7,0],[20,50,-7,0],[19,50,75,50],[15,50,75,50],[10,50,75,50],[9,50,99,500],[5,50,99,500],[5,10,75,50]]){
  const f=eatFilter({hunger,energy});assert.deepEqual([f.priority,f.weight],[priority,weight],`Fullness ${hunger}, Energy ${energy}`);
 }
});

test('B1: off, absent or a cat below the threshold, the filter refuses the Mouse at the food test',()=>{
 for(const options of [{option:false,hunger:5},{option:ABSENT,hunger:5},{liveliness:89,hunger:5}]){
  const f=eatFilter(options);assert.deepEqual([f.priority,f.weight],[-7,0]);
  assert.equal(f.asked.includes(0x7f0),false,'refused before IFeelOKAbout, where the original refuses');
  if(options.option!==true&&'option' in options)assert.equal(f.asked.includes(0x414),false,'the cat is not asked its Liveliness');
 }
 // The seam the off-equals-original test uses: the answer is supplied and the flag is never read.
 let calls=0;const eatFilterWith=prepare=>eatFilter({hunger:5,option:ABSENT,prepare});
 assert.equal(calls,0);
 const stub=(()=>{const g=eatFilterWith(world=>{world.isNativeCatMouseFood=()=>{calls++;return false;};Object.defineProperty(world,'nativeCatsEatMice',{get(){throw Error('the flag was read');}});});return g;})();
 assert.deepEqual([stub.priority,stub.weight,calls],[-7,0,1]);
});

// +4dc on a pet: the food preference's own fixture, with a Mouse as the target.
function preference({option=true,liveliness=95}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),a=()=>createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),actor=a(),target=a(),original=[];
 actor.execution.field0=CAT;actor.execution.field4900=-1;target.execution.field0=NATIVE_MOUSE_SPRITE_TABLES.root;
 const world={getNativePetFoodPreferenceStackBytes:n=>new Uint8Array(n).fill(0xa5),global66a338:{},
  invokeNativeGoalCandidateOwnerVirtual(_a,_t,s,...args){if(s===0x18c)return args[0]===1?0:args[0]===7?3:10;if(s===0x14)return 1;if(s===0x47c||s===0x480)return 0;if(s===0x414)return args[1]===0?liveliness:0;if(s===0x2ec)return actor;if(s===0x72c)return 100;throw Error('slot '+s.toString(16));},
  // The learned rows of the original body: state bit 1 refuses the food.
  readNativeFoodPreferenceAttitude(_p,index,out){original.push(index);out.field4=index===7?0:index===40?50:2;out.field14=0;}};
 if(option!==ABSENT)world.nativeCatsEatMice=option;
 return{world,actor,target,original,heap,api:createNativePetFoodPreference(world)};
}

test('B2: a lively cat meets the finickiness requirement for a Mouse; otherwise the original body answers',()=>{
 const on=preference();assert.equal(on.api.invoke(on.actor,CAT,0x4dc,on.target),true);assert.deepEqual(on.original,[],'the original body is not run');
 for(const options of [{option:false},{option:ABSENT},{liveliness:89}]){
  const f=preference(options);assert.equal(f.api.invoke(f.actor,CAT,0x4dc,f.target),false,'the original body refuses (learned state 1)');assert.deepEqual(f.original,[7,40,39]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 const other=preference();other.target.execution.field0=CAT;assert.equal(other.api.invoke(other.actor,CAT,0x4dc,other.target),false,'food that is not a Mouse keeps the original answer');assert.deepEqual(other.original,[7,40,39]);
});

test('B3: only a MouseSprite is taken home; any other eaten sprite keeps the original deletion',()=>{
 const untouched=new Proxy({},{get(_t,key){throw Error(`world.${String(key)} was read`);}});
 const food=createNativeCatMouseFood(untouched);
 assert.equal(food.eaten({execution:{field0:CAT}}),false);assert.equal(food.eaten({execution:{field0:{address:0x5b0ac0}}}),false);assert.equal(food.eaten(null),false);
 // EventIngested 501f50 through the dispatcher's own body: +3a0(-1, 666) on the pet, then the eaten sprite's +6c(1)
 // unless it was a Mouse. The pet's +3a0 and an unknown class's +6c are answered by their modules' own seams.
 const run=(sprite,extra={})=>{const calls=[],reads=[],actor={execution:{field0:CAT}};
  const world=new Proxy({invokeNativeScriptSpriteAttachmentVirtual:(a,_t,s,...args)=>{assert.equal(a,actor);calls.push(['pet',s,...args]);},invokeUnknownNativeActorRemovalVirtual:(a,_t,s,...args)=>{calls.push(['deleted',a,s,...args]);return 1;},...extra(calls)},{get(target,key){reads.push(key);return target[key];}});
  const task=createNativePetEventDispatch(world).childTask(actor,CAT,0x7b8,{field8:{fieldc:sprite}});runNativeSynchronousTask(task);return{calls,reads};};
 const none=()=>({}),treat={execution:{field0:{address:0x123456}}},mouse={execution:{field0:NATIVE_MOUSE_SPRITE_TABLES.root}};
 const ordinary=run(treat,none);assert.deepEqual(ordinary.calls,[['pet',0x3a0,-1,0x29a],['deleted',treat,0x6c,1]]);assert.equal(ordinary.reads.includes('nativeCatsEatMice'),false,'the flag is not part of this test');
 const home=run(mouse,calls=>({takeNativeEatenMouseHome:sprite=>{calls.push(['home',sprite]);return true;}}));assert.deepEqual(home.calls,[['pet',0x3a0,-1,0x29a],['home',mouse]],'a Mouse taken home is not deleted');
 const stub=run(mouse,calls=>({takeNativeEatenMouseHome:()=>false}));assert.deepEqual(stub.calls,[['pet',0x3a0,-1,0x29a],['deleted',mouse,0x6c,1]],'answered false, the original deletion follows');
});
