import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeGoalFollowFilter} from '../../web/petz/native-goal-follow-filter.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,heads=new Map(),events=[];
 const make=()=>{const a=createNativeActorStorage(heap,alloc(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.execution.field4900=-1;a.field130={field4:0};const h={};h.field4=h;h.field8=h;heads.set(a,h);return a;},owner=make(),cursor=make();
 const descriptor=createNativeHeapRecordViews(heap,alloc(44)).record(0,44);descriptor.flag19=0;descriptor.flag1a=1;descriptor.flag1b=1;
 const world={global66acf8:null,global66a338:cursor,getNativeGoalFollowFilterStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>{events.push('shell');return{field30:owner,flag2b:0};},resolveReferenceLinkHead:a=>heads.get(a),invokeNativeGoalCandidateOwnerVirtual:(a,t,s,...args)=>{events.push(s);if(s===0x47c||s===0x480||s===0x7f4)return 0;if(s===0x18c)return 0;if(s===0x324)return 10;if(s===0x26c||s===0x260||s===0x35c)return 0;if(s===0x7e8||s===0x7f0)return 1;if(s===0x2ec)return owner;throw Error('unknown');},evaluateNativeSocialGoalTrait530a80:(p,data,index)=>{events.push(['trait',index,data.field4,data.field8]);return 51;}};
 world.nextRandom=()=>0;world.readNativeFollowAttitude5303e0=(p,index,out)=>{assert.equal(index,28);out.field4=0;};world.evaluateNativeSocialGoalRelationship530b00=(_p,d,r)=>{assert.equal(r.fieldc,cursor);return -8;};
 const first=constructNativeSpriteReference({}),second=constructNativeSpriteReference({}),out={field0:-1},a={field0:-1},b={field0:-1},c={field0:-1};owner.execution.field3e04=17;const api=createNativeGoalFollowFilter(world);return{alloc,make,heap,owner,cursor,descriptor,world,heads,events,first,second,out,a,b,c,run:(mode=0,priority=9)=>api.filter(descriptor,owner,mode,priority,out,first,second,a,b,c)};}



test('mode1 rejects after age gates without target changes or scratch leaks',()=>{const f=fixture();assert.equal(f.run(1),0);assert.deepEqual(f.events,[0x47c,0x480]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('cursor fallback scores all four traits, resets secondary and publishes three values',()=>{const f=fixture();assert.equal(f.run(),33);assert.equal(f.first.fieldc,f.cursor);assert.equal(f.second.fieldc,null);assert.deepEqual([f.out.field0,f.a.field0,f.b.field0,f.c.field0],[25,17,1,0]);assert.deepEqual(f.events.filter(Array.isArray),[['trait',3,100,100],['trait',1,100,50],['trait',2,50,50],['trait',10,100,50]]);assert.equal(f.heads.get(f.cursor).field4,f.first);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('near cat target triples score and doubles value28; by-value config preserves untouched scratch',()=>{const f=fixture(),base=f.world.invokeNativeGoalCandidateOwnerVirtual;f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,s,...args)=>{if(s===0x18c&&args[0]===34)return 50;if(s===0x26c)return 1;if(s===0x814){assert.equal(args[0],f.first);assert.deepEqual(args.slice(1),[-1515870811,-1515870811,1,0,-1515870811,-1515870811,2,1,1,1]);return 1;}return base(a,t,s,...args);};assert.equal(f.run(3),198);assert.equal(f.a.field0,34);assert.equal(f.out.field0,75);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native relationship exception releases temporary rings but keeps selected reference',()=>{const f=fixture();f.world.evaluateNativeSocialGoalRelationship530b00=()=>{throw Object.assign(Error('native relationship'),{nativeCode:1});};assert.throws(()=>f.run(),/native relationship/);assert.equal(f.first.fieldc,f.cursor);assert.equal(f.heads.get(f.cursor).field4,f.first);assert.equal(f.heap.stackDiagnostics().frames,0);});

import {nativeGenomeValues} from '../../web/petz/native-genome-startup.js';
import {nativeGoalHistoryArray} from '../../web/petz/native-goal-history.js';
import {bindNativePetManagerStorage} from '../../web/petz/native-pet-manager-storage.js';
test('full filter composes actual learned attitude and GoalManager history without descriptor/history overrides',()=>{
 const f=fixture(),personality=f.alloc(24),attitudes=f.alloc(16),raw=f.alloc(41*32),values=nativeGenomeValues(raw,32),manager=bindNativePetManagerStorage(f.alloc(0x174),'goal'),historyRaw=f.alloc(12),history=nativeGoalHistoryArray(historyRaw);
 f.heap.writePointer(personality,20,f.owner);f.owner.execution.field4b64={field5bb80:attitudes};f.heap.writePointer(attitudes,4,raw);Object.assign(values[28],{field0:0x5b68a0,field4:75,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0});
 f.owner.execution.field3d50=manager;manager.field168=historyRaw;manager.field16c=1;f.descriptor.field20=26;history[0].field4=26;history[0].field8=100;
 delete f.world.readNativeFollowAttitude5303e0;let times=0;f.world.nextUnixTime=()=>{times++;return 159;};f.world.nextMilliseconds=()=>0;const original=f.world.invokeNativeGoalCandidateOwnerVirtual;
 f.world.invokeNativeGoalCandidateOwnerVirtual=(a,t,slot,...args)=>{if(slot===0x2ec)return personality;if(slot===0x260)return 1;if(slot===0x18c&&(args[0]===34||args[0]===28))return 10;return original(a,t,slot,...args);};
 assert.equal(f.run(),0);assert.equal(times,2);assert.equal(f.out.field0,-1);assert.equal(f.first.fieldc,f.cursor);assert.equal(f.heap.stackDiagnostics().frames,0);
 history[0].field8=99;assert.equal(f.run(),198);assert.equal(times,4);assert.equal(f.a.field0,34);assert.equal(f.heap.stackDiagnostics().frames,0);
});
