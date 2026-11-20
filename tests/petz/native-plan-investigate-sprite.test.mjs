import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanInvestigateSprite} from '../../web/petz/native-plan-investigate-sprite.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[],world={...heap.hostServices,getNativeInvestigatePlanStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:a=>heads.get(a),nextRandom:()=>0},make=()=>{const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(actor,head);return actor;};
 const actor=make(),target=make(),empty=make(),cursor=make();world.global66acf8=empty;world.global66a338=cursor;actor.execution.field3d50={field0:{address:0x5bf1ec}};actor.execution.field3e04=31;
 const views=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(320)),goal=createNativePetGoalNotification(world).projectGoal(views,0);createNativeGoalTokens(actor,world).constructGoal(goal);const plan=goal.field40;plan.field4=42;plan.field34=1;plan.field38=0;plan.field40=0;plan.field70=10;plan.field74=20;
 const links=createNativeReferenceLink(world);links.assign(plan.field8,target);links.assign(goal.field8,target);
 world.invokeNativeInvestigatePlanOwnerVirtual=(a,t,slot,...args)=>{events.push([slot,...args]);if(slot===0x318){args[0].field0=10;args[0].field4=20;return args[0];}if(slot===0x18c||slot===0x260||slot===0x270||slot===0x358)return 0;if(slot===0x33c)return null;if([0x398,0x540,0x36c].includes(slot))return 1;if(slot===0x410)return args[1];if(slot===0xe8)return 7;if(slot===0x374)return -100;if(slot===0x2ec)return {personality:true};};
 world.invokeNativeInvestigatePlanManagerVirtual=(a,m,t,slot,...args)=>{events.push(['manager',slot,...args]);if(slot===0xc)return goal;};world.learnNativeInvestigatedSprite530170=(personality,ref)=>{assert.equal(personality.personality,true);assert.equal(ref.fieldc,target);events.push(['learn']);};
 return{heap,heads,events,world,actor,target,empty,cursor,goal,plan,links,run:()=>createNativePlanInvestigateSprite(world).execute(actor,plan)};
}
const managerEvents=f=>f.events.filter(e=>e[0]==='manager').map(e=>[e[1],e.length>3?e[3]:null]);
function ring(head){let n=0;for(let r=head.field4;r!==head;r=r.field4){assert.equal(r.field4.field8,r);assert.ok(++n<20);}return n;}

test('all35 investigate phases preserve the original dispatch and signed completion tail',()=>{
 const commands={2:[[0x50,null]],3:[[0x58,null]],6:[[0x68,20]],7:[[0x58,null]],10:[[0x50,null]],11:[[0x58,null]],14:[[0x50,null]],15:[[0x68,8]],18:[[0x50,null]],19:[[0x58,null]],20:[[0xc,null],[0x54,null]],22:[[0x50,null]],23:[[0x58,null]],26:[[0x50,null]],27:[[0x58,null]],30:[[0x50,null]],31:[[0x68,28]],34:[[0x68,32]]};
 for(let phase=0;phase<35;phase++){const f=fixture();f.plan.field38=phase;f.run();assert.deepEqual(managerEvents(f),commands[phase]??[],String(phase));assert.equal(f.heap.stackDiagnostics().frames,0,String(phase));assert.equal(ring(f.heads.get(f.target)),phase===24?1:2,String(phase));}
});

test('initial target type gates precede counter clearing and phase0 publishes actual locomotion bytes',()=>{
 for(const type of[18,35,11,0]){const f=fixture(),base=f.world.invokeNativeInvestigatePlanOwnerVirtual;f.plan.field34=0;f.plan.field58=77;f.world.invokeNativeInvestigatePlanOwnerVirtual=(a,t,slot,...args)=>slot===0x18c?type:base(a,t,slot,...args);f.run();assert.equal(f.plan.field34,1);assert.equal(f.plan.field58,type?77:0);if(type)assert.deepEqual(managerEvents(f),[[0x68,20]]);else assert.deepEqual([f.actor.execution.field3d68,f.actor.execution.field3d5c,f.actor.execution.flag3d70,f.actor.execution.flag3d7d],[32,62,1,1]);}
 const f=fixture();f.plan.field34=0;f.links.assign(f.plan.field8,null);f.run();assert.deepEqual(managerEvents(f),[[0x58,null]]);assert.equal(f.plan.field34,1);
});

test('phase4 captures random function and owner/target before its second draw',()=>{
 const f=fixture(),base=f.world.invokeNativeInvestigatePlanOwnerVirtual,table=f.actor.execution.field0;f.plan.field38=4;let draws=0;
 f.world.nextRandom=()=>{draws++;if(draws===1)f.world.nextRandom=()=>assert.fail('must retain import');else{f.actor.execution.field0={address:123};f.links.assign(f.plan.field8,f.cursor);}return 0;};
 f.world.invokeNativeInvestigatePlanOwnerVirtual=(a,t,slot,...args)=>{if(slot===0x720){assert.equal(t,table);assert.deepEqual(args,[f.target,478,1]);return;}return base(a,t,slot,...args);};
 f.run();assert.equal(draws,2);assert.equal(f.plan.field14,f.cursor);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('learning retains real target through callback, retires it before event and notification, and unwinds native failures',()=>{
 const f=fixture(),base=f.world.invokeNativeInvestigatePlanOwnerVirtual;f.plan.field38=20;
 f.world.learnNativeInvestigatedSprite530170=(_p,ref)=>{assert.equal(ref.fieldc,f.target);assert.equal(ring(f.heads.get(f.target)),3);};
 f.world.invokeNativeInvestigatePlanOwnerVirtual=(a,t,slot,...args)=>{if(slot===0x790||slot===0x8a8)assert.equal(ring(f.heads.get(f.target)),2);return base(a,t,slot,...args);};f.run();assert.equal(ring(f.heads.get(f.target)),2);assert.equal(f.heap.stackDiagnostics().frames,0);
 for(const native of[true,false]){const g=fixture(),error=Object.assign(Error('learn'),native?{nativeCode:5}:{});g.plan.field38=20;g.world.learnNativeInvestigatedSprite530170=()=>{throw error;};assert.throws(g.run,e=>e===error);assert.equal(ring(g.heads.get(g.target)),native?2:3);assert.equal(g.heap.stackDiagnostics().frames,native?0:1);}
});

test('cursor approach binds real reference, preserves coordinate snapshots and clamps docking angle',()=>{
 const f=fixture();f.plan.field38=24;f.run();assert.equal(f.plan.field14,f.cursor);assert.equal(ring(f.heads.get(f.cursor)),1);assert.equal(f.actor.execution.field3d68,64);
 f.plan.field38=26;f.run();assert.deepEqual([f.plan.field70,f.plan.field74],[10,20]);f.plan.field38=28;f.run();assert.deepEqual([f.plan.field4c,f.actor.execution.field3cb0,f.actor.execution.field3c80],[24,7,-64]);
 const base=f.world.invokeNativeInvestigatePlanOwnerVirtual;f.world.invokeNativeInvestigatePlanOwnerVirtual=(a,t,s,...args)=>{const result=base(a,t,s,...args);if(s===0x318)args[0].field4++;return result;};f.events.length=0;f.plan.field38=33;f.run();assert.equal(f.events.some(e=>e[0]===0x84),true);assert.deepEqual(managerEvents(f),[[0x68,24]]);
});

test('live plan identity suppresses tail, exact AL1 gates reset, and negative phases do not use unsigned remainder',()=>{
 const f=fixture(),base=f.world.invokeNativeInvestigatePlanOwnerVirtual;f.plan.field38=5;f.world.invokeNativeInvestigatePlanOwnerVirtual=(a,t,s,...args)=>s===0x540?2:base(a,t,s,...args);f.run();assert.deepEqual(managerEvents(f),[[0x68,0]]);
 const g=fixture();g.plan.field38=4;g.world.invokeNativeInvestigatePlanOwnerVirtual=(a,t,s,...args)=>{if(s===0x410)return 0;if(s===0x720){g.plan.field4=99;g.plan.field38=6;}};g.run();assert.deepEqual(managerEvents(g),[]);
 for(const phase of[-1,-2,-3]){const h=fixture();h.plan.field38=phase;h.run();assert.deepEqual(managerEvents(h),[]);assert.equal(h.heap.stackDiagnostics().frames,0);}
});


test('common-tail timeout compares one captured phase against both native constants',()=>{
 const f=fixture();f.plan.field3c=30;let reads=0;const values=[1,1,5,24];
 Object.defineProperty(f.plan,'field38',{configurable:true,get:()=>{assert.ok(reads<values.length);return values[reads++];}});
 f.run();assert.equal(reads,4);assert.deepEqual(managerEvents(f),[]);assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('learning argument captures target before clearing its original stack words',()=>{
 const f=fixture();let scratch,reads=0;f.plan.field38=20;f.world.getNativeInvestigatePlanStackBytes=n=>scratch=new Uint8Array(n).fill(0xa5);
 Object.defineProperty(f.plan,'field14',{configurable:true,get(){if(reads++===0){const d=new DataView(scratch.buffer);assert.equal(d.getUint32(28,true),0xa5a5a5a5);assert.equal(d.getUint32(40,true),0xa5a5a5a5);assert.notEqual(d.getUint32(32,true),0xa5a5a5a5);}return f.target;}});
 f.run();assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(ring(f.heads.get(f.target)),2);
});

test('learning cleanup captures next link before publishing the base table',()=>{
 const f=fixture(),next={},previous={},replacement={};f.plan.field38=20;let tableWrites=0;
 f.world.learnNativeInvestigatedSprite530170=(_p,ref)=>{let table=ref.field0;ref.field4=next;ref.field8=previous;Object.defineProperty(ref,'field0',{configurable:true,get:()=>table,set(value){tableWrites++;table=value;ref.field4=replacement;}});};
 f.run();assert.equal(tableWrites,1);assert.equal(next.field8,previous);assert.equal(previous.field4,replacement);assert.equal(replacement.field8,undefined);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('look-at target helper reloads owner table then forwards exact native gaze arguments',()=>{
 const f=fixture(),api=createNativePlanInvestigateSprite(f.world),captured={address:0x5b7e28},live=f.actor.execution.field0;let reads=0,calls=0;
 Object.defineProperty(f.world,'invokeNativeInvestigatePlanOwnerVirtual',{configurable:true,get(){if(reads++===0)return undefined;return(a,t,slot,...args)=>{calls++;assert.equal(a,f.actor);assert.equal(t,live);assert.equal(slot,0xdc);assert.deepEqual(args,[1,f.target,0,2500,1]);};}});
 api.ownerVirtual(f.actor,captured,0x68c,f.target);assert.equal(calls,1);
});
