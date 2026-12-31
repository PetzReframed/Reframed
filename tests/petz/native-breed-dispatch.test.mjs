import { adoptionVariants, withAdoptionVariant } from '../../web/petz/native-adoption-variants.js';
import { createNativeGenomeStartup, nativeGenomeValues } from '../../web/petz/native-genome-startup.js';
import { nativePetzInfoTraits } from "../../web/petz/native-petz-info-storage.js";
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNativeBreedStartupDispatch, NATIVE_BREED_STARTUP_SLOTS } from '../../web/petz/native-breed-dispatch.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { createNativePetConstruction } from '../../web/petz/native-pet-construction.js';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativePetTrickSelection } from '../../web/petz/native-pet-trick-selection.js';
import { createNativePetUtilitySprites } from '../../web/petz/native-pet-utility-sprites.js';
import { createNativeAdoptionStarterToyConstruction } from '../../web/petz/native-adoption-starter-toy-construction.js';
import { createNativeAdoptionBallConstruction } from '../../web/petz/native-adoption-ball-construction.js';
import { NATIVE_TOY_RESOURCE_INVENTORY } from '../../web/petz/native-toy-resource-inventory.js';
import { nativeScriptActionRecords } from '../../web/petz/native-script-action-storage.js';
import { nativeStackStorage, nativeStackWords } from '../../web/petz/native-stack-storage.js';
const original = { skip: !process.env.PETZ_GAME_DIR };
async function fixture(name = 'Alley Cat.cat') {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  let draws = 0;
  const shell = { field274: 0, flag2b: 0 }, registry = { count: 0, entries: [] };
  const world = { ...heap.hostServices, nextUnixTime: () => 123,
    nextRandom: () => { draws++; return 0; }, getNativeNullSprite: () => null,
    resolveReferenceLinkHead: (actor, offset) => actor.execution[`field${offset.toString(16)}`],
    getScriptCallbackGlobals: () => shell, getReservedAlpoInitializationIds: () => registry };
  const actor = createNativeActorStorage(heap, world.allocateNativePetConstruction(0x4be4), 'pet');
  createNativePetConstruction(actor, world).construct(1);
  const bytes = readFileSync(join(process.env.PETZ_GAME_DIR, 'Resource', name.endsWith('.cat') ? 'Catz' : 'Dogz', name));
  const dispatch = await createNativeBreedStartupDispatch({}, bytes, world);
  // Explicit concrete root publication, matching GetSprite's verified store.
  // Secondary interfaces retain their construction identities in this test.
  actor.execution.field0 = dispatch.vtable;
  Object.assign(world, dispatch.hostServices);
  return { heap, world, actor, dispatch, shell, registry, draws: () => draws };
}
test('primary actions read the chosen variant without expanding the command pool', original, async () => {
  const {world,actor}=await fixture(), allocate=world.allocateNativePetConstruction;
  const s=actor.execution, stack=nativeStackStorage(allocate(0xa4));
  stack.words=allocate(128); stack.field90=0; stack.field98=0; stack.field84=-1; stack.field94=32;
  actor.stackReset.activeStack=stack;
  s.field33a0=allocate(32); s.field33a4=1;
  Object.assign(nativeScriptActionRecords(s.field33a0)[0], {field4:2,field8:0,fieldc:0,field1a:0,field1c:0});
  const count=257, source=allocate(count*4), raw=new DataView(source.buffer,source.byteOffset);
  s.field33c4=source;
  raw.setInt32(0,count-3,true); raw.setInt32((count-1)*4,0x40000063,true);
  world.pushTransitionToNeutralPos=()=>{
    s.field33c4=null;
    raw.setInt32((count-2)*4,-77,true);
  };
  const define=Object.defineProperty;
  let cells=0;
  try {
    Object.defineProperty=(value,index,descriptor)=>{
      if(Array.isArray(value)&&value.length===count&&typeof index==='number')cells++;
      return define(value,index,descriptor);
    };
    assert.equal(world.pushStoredAction(actor,0,1,0),1);
  } finally {Object.defineProperty=define;}
  assert.deepEqual(stack.words.slice(0,stack.field90),[0x40000002,0,-77,0x40000003,0x40000001]);
  assert.equal(cells,0);
  const publicWords=world.getPrimaryActionWords(actor,source);
  assert.equal(publicWords,nativeStackWords(source));
  assert.equal(publicWords[count-2],-77);
  publicWords[1]=-42;
  assert.equal(raw.getInt32(4,true),-42);

  // A transition can expose and extend a pending pool before the body reads it.
  const short=allocate(8);
  s.field33c4=short;
  world.pushTransitionToNeutralPos=()=>{
    const words=nativeStackWords(short);
    words[1]=45;
    words.push(0x40000063);
  };
  stack.field90=0;
  assert.equal(world.pushStoredAction(actor,0,0,0),0);
  assert.equal(stack.words[2],45);

  // Freeing an unexposed source still faults at the first body read.
  const freed=allocate(12);
  s.field33c4=freed;
  world.pushTransitionToNeutralPos=()=>world.freeNativePetConstruction(freed);
  stack.field90=0;
  assert.throws(()=>world.pushStoredAction(actor,0,0,0),/freed/);
  assert.equal(stack.field90,2);
});

test('gaze rectangles stay distinct and live across actors using one breed', original, async () => {
  const {world,actor,dispatch}=await fixture();
  const other={execution:{field0:dispatch.vtable,field140:16}};
  const first=world.getGazeDrawRect(actor),second=world.getGazeDrawRect(other);
  const again=world.getGazeDrawRect(actor);
  assert.notEqual(first,again);
  first.left=-3;
  assert.equal(again.left,-3);
  assert.equal(second.left,16);
  other.execution.field140=40;
  assert.equal(second.left,40);
  assert.equal(actor.execution.field140,-3);
});

test('stock Pig goal and plan calls share late handlers across a suspended plan', original, async () => {
  const {world,actor,dispatch}=await fixture('Pig.dog');
  const second={execution:{field0:dispatch.vtable}};
  const goals={field0:[{field0:{address:0x5be664}}]};
  world.getNativeGoalRegistry=()=>goals;
  const planDescriptor={field0:{address:0x123456}};
  world.getNativePlanRegistry=()=>({field4:1,field0:[planDescriptor]});
  const OriginalMap=Map;
  let tables=0;
  globalThis.Map=class extends OriginalMap {
    constructor(entries){super(entries);if(this.has(0x5be2cc))tables++;}
  };
  try{
    const plan={field4:0},nested={field34:3},first={field34:1};
    world.executeNativePlanVirtualTask=function*(descriptor,owner,packet){
      assert.equal(descriptor,planDescriptor);assert.equal(owner,actor);assert.equal(packet,plan);
      yield 'waiting';
      world.dispatchPettingGoal(second,0,nested);
      packet.finished=true;
    };
    const pending=world.dispatchPettingPlanTask(actor,plan);
    assert.deepEqual(pending.next(),{value:'waiting',done:false});
    assert.equal(tables,0);
    assert.equal(world.dispatchPettingGoalTask(actor,0,first).next().done,true);
    assert.deepEqual(first,{field34:1,flag139:0});
    goals.field0[0]={field0:{address:0x5be2cc}};
    assert.equal(pending.next().done,true);
    assert.deepEqual(nested,{field34:5,flag139:1});assert.equal(plan.finished,true);
    world.executeNativePlanVirtualTask=(_descriptor,owner,packet)=>{packet.owner=owner;};
    const another={field4:0};world.dispatchPettingPlan(second,another);assert.equal(another.owner,second);
    assert.equal(tables,1);
  }finally{globalThis.Map=OriginalMap;}
});

test('verified Alley root invokes actual new-info, concrete breed and120 native trick rows', original, async () => {
  const f = await fixture(), s = f.actor.execution, info = s.field4b64;
  f.world.setAdjValue(f.actor, 1, 1); info.flag5bbb2 = 1;
  const before = f.draws();
  f.world.initializePetStartupPetzInfo(f.actor, 50);
  assert.equal(f.draws() - before, 126);
  assert.equal(info.field1c, 60); assert.equal(info.field28, 101);
  assert.equal(info.field30, 123); assert.equal(info.flag5bbb0, 1);
  assert.equal(info.field5bbcc, 100000); assert.equal(info.field5bb7c.field0.address, 0x5bf454);
  const rows = new DataView(info.field50.buffer, info.field50.byteOffset, info.field50.byteLength);
  const expected = [[99,560,-1,-1],[102,531,-1,-1],[102,546,-1,-1],[101,553,-1,0],[101,552,-1,0]];
  for (let row=0; row<120; row++) assert.deepEqual(Array.from({length:5},(_,c)=>rows.getInt32(row*20+c*4,true)), [...expected[Math.floor(row/3)%5],10]);
  assert.equal(s.field0, f.dispatch.vtable); assert.equal(s.field0.address, undefined);
});
test('concrete getters use live native fields and real registry lookup instead of EXE table aliases', original, async () => {
  const f = await fixture(), s = f.actor.execution;
  assert.equal(f.world.isAlpoInitializationPet(f.actor), true);
  s.field3692 = -2; assert.equal(f.world.getAlpoInitializationId(f.actor), -2);
  assert.equal(f.world.setAdjValue(f.actor, 1, 7), 7); assert.equal(f.world.getPetStartupTrickSpecies(f.actor, 1), 7);
  s.flag3e14 = 255; assert.equal(f.world.getPetLnzFlag3e14(f.actor), 255);
  s.field3694 = 41; s.field3e16 = 52;
  f.registry.entries = [{field0:52}, {field0:41}]; f.registry.count = 2;
  assert.equal(f.world.getPetLnzBreedIndex(f.actor, 0), 1);
  f.shell.flag2b = 1; assert.equal(f.world.getPetLnzBreedIndex(f.actor, 1), 0);
  f.registry.count = 0; assert.equal(f.world.getPetLnzBreedIndex(f.actor, 0), -1);
  const before = f.draws(); assert.equal(f.world.percentChance(f.actor, 100), true); assert.equal(f.draws(), before+1);
});

test('breed dispatch preserves the native utility sprite initialization virtuals', original, async () => {
  const f = await fixture();
  const utility = createNativePetUtilitySprites(f.actor, f.world).construct(f.world.allocateNativePetConstruction(0x3c6c), 1);
  assert.equal(f.world.isAlpoInitializationPet(utility), false);
  assert.equal(f.world.getAlpoInitializationId(utility), 211);
  assert.equal(f.world.setAdjValue(utility, 0, -1), -1);
  assert.equal(utility.execution.field3ac4, -1);
  assert.throws(() => f.world.isAlpoInitializationPet({ execution: { field0: { address: 0x5bbe20 } } }), /module-owned/);
});

test('shared breed dispatch recognizes actual toy owners and reads each live signed-WORD class ID', original, async () => {
  const f = await fixture();
  for (const [index,kind,size] of [[0,'milk',0x3cb4],[1,'yarn',0x3cdc],[2,'bone',0x3cb4],[3,'star',0x3c7c]]) {
    const constructor = kind==='milk'||kind==='bone' ? createNativeAdoptionStarterToyConstruction(f.world) : createNativeAdoptionBallConstruction(f.world);
    const toy = constructor.construct(f.world.allocateNativePetConstruction(size),kind,NATIVE_TOY_RESOURCE_INVENTORY[index]);
    toy.execution.field3692 = 0x1234fffe;
    assert.equal(f.world.isAlpoInitializationPet(toy),false);
    assert.equal(f.world.getAlpoInitializationId(toy),-2);
    toy.execution.field3692 = 47;assert.equal(f.world.getAlpoInitializationId(toy),47);
    assert.equal(f.world.setAdjValue(toy,3,-19),-19);assert.equal(toy.execution.field3ad0,-19);
    toy.execution.field3040=37;toy.execution.field2fc0=19;
    f.world.resetScriptInitialization(toy);
    assert.equal(toy.execution.field2fc0,0);assert.equal(toy.execution.field303c,37);
    assert.equal(toy.execution.field3240,1);assert.equal(toy.execution.field304c,-2);
    const rectangle=f.world.getFrameUpdateDrawRect(toy); rectangle.left=-23; assert.equal(toy.execution.field140,-23);
    assert.throws(()=>f.world.queueFrameUpdateAlignment(toy,f.actor,0x40000003,0x40000063),/same queued/);
    const actual = toy.execution.field0;toy.execution.field0 = {...actual};
    assert.throws(()=>f.world.getAlpoInitializationId(toy),/module-owned/);
    assert.throws(()=>f.world.resetScriptInitialization(toy),/module-owned/);
    assert.throws(()=>f.world.setAction(toy,2,5),/module-owned/);
    assert.throws(()=>f.world.getFrameUpdateDrawRect(toy),/module-owned/);
  }
});

// Each pet destructor stores its class's root table first (native-pet-destruction.js), so a pet in its destructor holds
// PetSprite's, CatSprite's or DogSprite's. The shared bodies are those classes' own and run for it; a breed body does not.
test('a pet in its destructor runs the shared bodies but no breed body', original, async () => {
  const f = await fixture();
  f.world.stackCommands = [{ argument_count: 1 }];
  for (const address of [0x5b7e28, 0x5b88c0, 0x5b92d8]) {
    const destroyed = { execution: { field0: { address } } };
    assert.equal(f.world.getStackVerbOperandCount(destroyed, 0x40000000), 1);
    assert.throws(() => f.world.getPetLnzFlag3e14(destroyed), /module-owned/);
  }
  assert.throws(() => f.world.getStackVerbOperandCount({ execution: { field0: { address: 0x5b5510 } } }, 0x40000000), /module-owned/);
});

test('startup stack services share live command descriptors and consume randomness only when evaluated', original, async () => {
  const f = await fixture(), stack = { words: [0x4000002f, -4, 12, 99], field98: 0 };
  f.world.stackCommands = [{ argument_count: 1 }];
  const before = f.draws();
  f.world.skipStackOperands(f.actor, stack, f.world.getStackVerbOperandCount(f.actor, 0x40000000));
  assert.equal(stack.field98, 3);
  assert.equal(f.draws(), before);
  stack.field98 = 0;
  assert.equal(f.world.resolveStackRand(f.actor, stack), -4);
  assert.equal(stack.field98, 3);
  assert.equal(f.draws(), before + 1);
  f.world.stackCommands = [{ argument_count: 2 }];
  stack.field98 = 0;
  f.world.skipStackOperands(f.actor, stack, f.world.getStackVerbOperandCount(f.actor, 0x40000000));
  assert.equal(stack.field98, 4);
  delete f.world.stackCommands;
  assert.throws(() => f.world.getStackVerbOperandCount(f.actor, 0x40000000), /world.stackCommands/);
});

test('Pet script tick guard reads the live shell and preserves an unwritten output', original, async () => {
  const f = await fixture(), output = { field0: 91 };
  f.shell.field368 = 77; f.actor.execution.field3e18 = 77;
  assert.equal(f.world.invokeNativePetStateVirtual(f.actor, f.dispatch.vtable, 0x4a0, output), true);
  assert.equal(output.field0, 91);
  f.world.getScriptCallbackGlobals = () => ({ field368: -2147483648 });
  assert.equal(f.world.getPetFrameUpdateTick(f.actor), -2147483648);
  f.world.getScriptCallbackGlobals = async () => ({ field368: 1 });
  assert.throws(() => f.world.getPetFrameUpdateTick(f.actor), /synchronous/);
});
test('concrete root reaches actual age and trait-map dependencies without bypassing missing owners', original, async () => {
  const f = await fixture(), s = f.actor.execution;
  f.world.setAdjValue(f.actor, 1, 1);
  f.shell.field274 = 1; s.flag3e14 = 0;
  nativePetzInfoTraits(s.field4b64.field9b0.field0)[8].field4 = 30;
  assert.equal(f.world.getPetStartupYoungAge(f.actor), 1);
  // No invented personality/trait owner is installed by the dispatch adapter.
  assert.throws(() => createNativePetTrickSelection(f.actor, f.world).select(0), /trait|record|Personality|owner/i);
  assert.equal(Object.keys(NATIVE_BREED_STARTUP_SLOTS).length, 29);
  assert.throws(() => f.world.getPetLnzFlag3e14({ execution: { field0: { address: 0x5b7e28 } } }), /module-owned/);
  assert.equal(f.dispatch.hostServices.castNativeHost, undefined);
});


test('verified species slots distinguish Bunny/Pig from Cat/Dog and keep module450 identity', original, async()=>{
  for(const [name,cat,dog] of [['Alley Cat.cat',true,false],['Bulldog.dog',false,true],['Bunny.cat',false,false],['Pig.dog',false,false]]) {
    const f=await fixture(name);assert.equal(f.world.isPetStartupGenomeCat(f.actor),cat);assert.equal(f.world.isPetStartupGenomeDog(f.actor),dog);
    assert.equal(f.dispatch.slots[0x450].module,f.dispatch.vtable.module);assert.equal(Object.keys(f.dispatch.slots).length,32);
    // Genome consumes a signed breed ID; virtual188 returns the raw AX word.
    f.actor.execution.field3692=-31;assert.equal(f.world.getPetStartupGenomeBreed(f.actor),-31);assert.equal(f.world.getPersonalityRelationshipId(f.actor),0xffe1);
    assert.equal(f.world.isPersonalityRelationshipPet(f.actor,f.actor),true);assert.equal(f.world.isPersonalityRelationshipPet(f.actor,null),false);
  }
});
test('verified Alley Cat dispatch applies High only to the chosen preview', original, async()=>{
  const f=await fixture(),api=createNativeGenomeStartup(f.actor,f.world);
  f.world.isPetStartupGenomeDog=()=>false;f.world.isPetStartupGenomeCat=()=>false;
  f.world.getPetStartupSpecies=()=>0;f.world.percentChance=()=>false;
  const variant=adoptionVariants.find(v=>v.command===0xef02);
  for(const choice of [null,variant,null]){
    const genome=api.construct(f.world.allocateNativePetConstruction(24));
    withAdoptionVariant(f.actor,choice,()=>f.world.invokePetStartupCreateGenome(f.actor,genome));
    for(const half of [genome.field0,genome.fieldc]){
      const values=f.heap.pointerWords(half)[1].field4;
      assert.equal(nativeGenomeValues(values)[11].field4,choice?80:100);
    }
  }
});

test('actual Tabby root captures imported970 across a chance callback changing the actor vtable', original, async()=>{
  const f=await fixture('Tabby.cat'),api=createNativeGenomeStartup(f.actor,f.world),genome=api.construct(f.world.allocateNativePetConstruction(24));
  let tail=false;const replacement={address:0x123456};
  f.world.isPetStartupGenomeDog=()=>false;f.world.isPetStartupGenomeCat=()=>{tail=true;return false;};
  f.world.getPetStartupSpecies=()=>0;
  f.world.percentChance=()=>{if(tail)f.actor.execution.field0=replacement;return false;};
  f.world.invokePetStartupCreateGenome(f.actor,genome);
  assert.equal(f.actor.execution.field0,replacement);
  for(const half of [genome.field0,genome.fieldc])assert.equal(nativeGenomeValues(f.heap.pointerWords(half)[1].field4)[16].field4,0);
});

import {createNativeNurseryPropConstruction,nativeNurseryPropTables} from '../../web/petz/native-nursery-prop-construction.js';
import {NATIVE_NURSERY_MODULE_SHA256} from '../../web/petz/native-nursery-construction.js';
test('installed breed services admit constructor-owned Nursery props as shared class209', original, async()=>{
 const f=await fixture(),module={container:'Area/Nursery.env',sha256:NATIVE_NURSERY_MODULE_SHA256};
 for(const kind of ['window','mobile']){
  const actor=createNativeNurseryPropConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c74),module,kind);
  assert.equal(f.world.isAlpoInitializationPet(actor),false);
  assert.equal(f.world.getAlpoInitializationId(actor),209);
  f.world.setAdjValue(actor,0,17);assert.equal(actor.execution.field3ac4,17);
  assert.throws(()=>f.world.getAlpoInitializationId({execution:{field0:{...nativeNurseryPropTables(module)[kind].root}}}),/module-owned/);
 }
 assert.equal(f.world.isAlpoInitializationPet(f.actor),true);
});
