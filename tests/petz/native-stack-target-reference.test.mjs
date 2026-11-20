import {createNativeSecondaryPlayback} from '../../web/petz/native-secondary-playback.js';
import {createNativeLayeredActions} from '../../web/petz/native-layered-actions.js';
import {nativeScriptActionRecords} from '../../web/petz/native-script-action-storage.js';
import {createNativePrimaryActionCommands} from '../../web/petz/native-primary-action-commands.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {nativeStackStorage,nativeStackWords} from '../../web/petz/native-stack-storage.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeStackCommandStep} from '../../web/petz/native-stack-playback.js';
import {createNativeReferenceLink,constructNativeSpriteReference,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
function fixture(words){const reference=constructNativeSpriteReference({}),stack={words,field90:words.length,field98:0},actor={execution:{field0:{address:0x5b7e28},field3368:reference,field2d64:0,flag2d60:0,field305c:77,field3060:88,field3064:99},stackReset:{activeStack:'main',stacks:{main:stack}}},world={resolveReferenceLinkHead:a=>a.head};Object.defineProperty(actor.execution,'field3374',{get:()=>reference.fieldc});const api=createNativeStackCommandStep(actor,world);return{reference,stack,actor,world,api};}
function target(){const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;return{field130:{field4:0},head};}
test('zero target detaches real linked owner before three ignored operands, including live RAND execution',()=>{const f=fixture([0x40000061,0,0x4000002f,5,6,7,20]),owner=target();createNativeReferenceLink(f.world).assign(f.reference,owner);f.world.resolveStackRand=(_a,s)=>{assert.equal(owner.head.field4,owner.head);assert.equal(f.reference.fieldc,null);s.field98+=2;return 123;};assert.equal(f.api.stepCommands().frame,20);assert.equal(f.stack.field98,7);assert.deepEqual([f.actor.execution.field305c,f.actor.execution.field3060,f.actor.execution.field3064],[77,88,99]);});
test('nonzero target selector publishes reference before operand callbacks and updates fields in order',()=>{const f=fixture([0x40000061,2,11,0x4000002f,22,33,20]),owner=target();f.world.resolveStackPlaybackSprite=(a,id)=>{assert.equal(id,2);assert.equal(f.stack.field98,2);return owner;};f.world.resolveStackRand=(_a,s)=>{assert.equal(f.reference.fieldc,owner);assert.equal(f.actor.execution.field305c,11);s.field98+=2;return 22;};assert.equal(f.api.stepCommands().frame,20);assert.deepEqual([f.actor.execution.field305c,f.actor.execution.field3060,f.actor.execution.field3064],[11,22,33]);assert.equal(owner.head.field4,f.reference);});
test('missing later operand retains completed target and scalar writes',()=>{const f=fixture([0x40000061,2,11]),owner=target();f.world.resolveStackPlaybackSprite=()=>owner;assert.throws(()=>f.api.stepCommands(),/backing word index/);assert.equal(f.reference.fieldc,owner);assert.equal(f.actor.execution.field305c,11);assert.equal(f.actor.execution.field3060,88);assert.equal(f.stack.field98,3);});


test('selector RAND and ignored RAND operands reload the active native stack after each callback',()=>{
 const f=fixture([0x40000061,0x4000002f]),owner=target();createNativeReferenceLink(f.world).assign(f.reference,owner);
 const second={words:[0x4000002f],field90:1,field98:0},third={words:[7,8,0x40000063,42],field90:4,field98:0};
 f.actor.stackReset.stacks.second=second;f.actor.stackReset.stacks.third=third;let draws=0;
 f.world.resolveStackRand=(_a,s)=>{s.field98++;if(draws++===0){assert.equal(s,f.stack);f.actor.stackReset.activeStack='second';return 0;}assert.equal(s,second);assert.equal(f.reference.fieldc,null);f.actor.stackReset.activeStack='third';return 9;};
 assert.equal(f.api.stepCommands().frame,42);assert.equal(draws,2);assert.equal(f.stack.field98,2);assert.equal(second.field98,1);assert.equal(third.field98,4);
 assert.deepEqual([f.actor.execution.field305c,f.actor.execution.field3060,f.actor.execution.field3064],[77,88,99]);
});

test('nonzero selector resolving null unlinks the old target but still consumes and stores all three parameters',()=>{
 const f=fixture([0x40000061,999,1,2,3,20]),owner=target();createNativeReferenceLink(f.world).assign(f.reference,owner);f.world.resolveStackPlaybackSprite=()=>null;
 assert.equal(f.api.stepCommands().frame,20);assert.equal(f.reference.fieldc,null);assert.equal(owner.head.field4,owner.head);assert.deepEqual([f.actor.execution.field305c,f.actor.execution.field3060,f.actor.execution.field3064],[1,2,3]);
});


test('ordinary event-bit opcode consumes RAND before live OR and preserves x86 shift masking',()=>{
 const f=fixture([0x40000009,0x4000002f,0x40000009,33,20]);f.actor.execution.field3068=4;
 f.world.resolveStackRand=(_a,s)=>{s.field98++;f.actor.execution.field3068=8;return -1;};
 assert.equal(f.api.stepCommands().frame,20);assert.equal(f.actor.execution.field3068,(0x80000000|8|2));assert.equal(f.stack.field98,5);
});

test('shared actor playback dispatches canonical controller0f and selects actual embedded Fudger pointers without opt-in',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=world.allocateNativePetConstruction;
 const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),stack=nativeStackStorage(alloc(0xa4)),words=alloc(12);nativeStackWords(words).splice(0,3,0x4000000f,0,7);stack.words=words;stack.field90=3;stack.field98=0;actor.stackReset.activeStack=stack;actor.fudgers['0x1e0'].field34=1;actor.fudgers['0x298'].field34=1;
 assert.equal(createNativeStackCommandStep(actor,world).stepCommands().frame,7);assert.equal(actor.fudgers['0x1e0'].field34,0);assert.equal(actor.fudgers['0x298'].field34,1);assert.equal(actor.stackReset.requestedFudgers[0],actor.fudgers['0x1e0']);assert.equal(actor.stackReset.requestedFudgers[1],null);
});

test('primary nested-action default pushes actual stack slots before transition callback',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=world.allocateNativePetConstruction,actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),first=nativeStackStorage(alloc(0xa4)),second=nativeStackStorage(alloc(0xa4));
 actor.stackReset.activeStack=first;actor.stackReset.stackSlots[0]=first;actor.stackReset.stackSlots[1]=second;actor.execution.field3028=13;actor.execution.field3030=20;actor.execution.field302c=17;second.field90=99;second.field98=8;
 world.pushTransitionToAction=(owner,action)=>{assert.equal(owner,actor);assert.equal(action,505);assert.equal(actor.execution.field2d64,1);assert.equal(actor.stackReset.activeStack,second);assert.equal(first.field88,13);assert.equal(first.field8c,20);assert.equal(second.field90,0);assert.equal(second.field98,0);assert.equal(actor.execution.field3028,17);};
 assert.equal(createNativePrimaryActionCommands(actor,world).execute(0x4000002e,()=>505,null),true);
 const words=alloc(4);nativeStackWords(words)[0]=7;first.words=words;first.field90=1;first.field98=0;assert.equal(createNativeStackCommandStep(actor,world).stepCommands().frame,7);assert.equal(actor.execution.field2d64,0);assert.equal(actor.stackReset.activeStack,first);assert.equal(actor.execution.field3028,13);assert.equal(actor.execution.field3030,20);
});

test('shared actor block55 executes the original counted loop against actual cursor and aliased block DWORDs',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=world.allocateNativePetConstruction,actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),stack=nativeStackStorage(alloc(0xa4)),words=alloc(20);
 nativeStackWords(words).splice(0,5,0x40000055,2,7,0x40000011,9);stack.words=words;stack.field90=5;stack.field98=0;stack.field84=-1;actor.stackReset.activeStack=stack;
 const api=createNativeStackCommandStep(actor,world);assert.equal(api.stepCommands().frame,7);assert.equal(actor.execution.field2fc0,1);assert.equal(api.stepCommands().frame,7);assert.equal(api.stepCommands().frame,9);assert.equal(actor.execution.field2fc0,0);assert.equal(stack.field98,5);
});

test('layered action reads live shared DWORD source and actual32-byte action descriptors',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=world.allocateNativePetConstruction,actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),stack=nativeStackStorage(alloc(0xa4)),primary=nativeStackStorage(alloc(0xa4)),source=alloc(8),descriptors=alloc(32);
 nativeStackWords(source).splice(0,2,2,0x40000063);Object.assign(nativeScriptActionRecords(descriptors)[0],{field4:1,field1a:0,field1c:0});actor.execution.field33a4=1;actor.execution.field33c4=source;actor.stackReset.normalActions=descriptors;actor.stackReset.activeStack=primary;actor.stackReset.secondaryStacks[0]=stack;stack.words=alloc(32);stack.field90=0;let checked=false;
 world.pushLayeredScript=(owner,words,offset,zero,selected)=>{assert.equal(owner,actor);assert.equal(selected,stack);assert.equal(offset,1);assert.deepEqual(Array.from(stack.words).slice(0,3),[0x4000003e,-1,0]);nativeStackWords(source)[1]=17;assert.equal(words[1],17);checked=true;};
 createNativeLayeredActions(actor,world).pushLayeredAction(0,0,2,0,-1);assert.equal(checked,true);assert.equal(actor.stackReset.activeStack,primary);assert.equal(actor.execution.field2d90,2);assert.equal(actor.execution.field2d7c,0);
});

test('secondary shared playback uses real sound FX handler and retains later audio boundary',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=world.allocateNativePetConstruction,actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),stack=nativeStackStorage(alloc(0xa4)),words=alloc(28);
 nativeStackWords(words).splice(0,7,0x40000045,72,0x40000044,-1,0x40000046,21,8);stack.words=words;stack.field90=7;stack.field98=0;actor.stackReset.secondaryStacks[0]=stack;actor.execution.field2d54=1;actor.execution.field2d68=3;actor.execution.flag18=1;let draws=0;world.nextRandom=()=>{draws++;return 0;};
 assert.throws(()=>createNativeSecondaryPlayback(actor,world).stepCommands(),/requires getSoundShlGlobals/);assert.equal(stack.field98,6);assert.equal(actor.execution.fieldc,72);assert.equal(actor.execution.flag14,1);assert.equal(world.field668b38,1);assert.equal(draws,1);
});

test('shared sound playback uses live shell gate and disabled native sound needs no backend',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=world.allocateNativePetConstruction,actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),stack=nativeStackStorage(alloc(0xa4)),words=alloc(12);
 nativeStackWords(words).splice(0,3,0x40000046,21,8);stack.words=words;stack.field90=3;stack.field98=0;actor.stackReset.secondaryStacks[0]=stack;actor.execution.field2d54=1;actor.execution.field2d68=3;world.nextRandom=()=>0;
 createNativeSecondaryPlayback(actor,world).stepCommands();assert.equal(actor.execution.field3280,8);assert.equal(world.field668b38,0);
 stack.field98=0;actor.execution.flag18=1;let reads=0;world.getShlGlobals=()=>{reads++;return {flag2b:0,flag2e:0,flag3ec:0};};createNativeSecondaryPlayback(actor,world).stepCommands();assert.equal(reads,6);assert.equal(actor.execution.field3280,8);
});
