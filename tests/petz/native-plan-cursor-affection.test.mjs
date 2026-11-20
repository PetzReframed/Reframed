import {NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanCursorAffection} from '../../web/petz/native-plan-cursor-affection.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[],world={...heap.hostServices,getNativeCursorAffectionPlanStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:a=>heads.get(a),nextRandom:()=>0},make=()=>{const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(actor,head);return actor;};
 const actor=make(),target=make(),empty=make(),cursor=make();world.getShlGlobals=()=>({field30:1});world.global66acf8=empty;world.global66a338=cursor;actor.execution.field4ba0.field8=actor.execution.field4ba0;actor.execution.field4ba0.field4=actor.execution.field4ba0;actor.execution.field4ba0.fieldc=null;actor.execution.field4ba0.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;cursor.execution.field3cbc=20;actor.execution.field3d50={field0:{address:0x5bf1ec}};actor.execution.field3e04=31;
 const views=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(320)),goal=createNativePetGoalNotification(world).projectGoal(views,0);createNativeGoalTokens(actor,world).constructGoal(goal);const plan=goal.field40;plan.field4=2;plan.field34=1;plan.field38=0;plan.field40=0;plan.field70=10;plan.field74=20;
 const links=createNativeReferenceLink(world);links.assign(plan.field8,target);links.assign(goal.field8,target);
 world.invokeNativeCursorAffectionPlanOwnerVirtual=(a,t,slot,...args)=>{events.push([slot,...args]);if(slot===0x318){args[0].field0=10;args[0].field4=20;return args[0];}if(slot===0x374)return -100;if(slot===0xe8)return 10;if(slot===0x424){links.assign(args[0],target);return 1;}};
 world.invokeNativeCursorAffectionPlanManagerVirtual=(a,m,t,slot,...args)=>{events.push(['manager',slot,...args]);if(slot===0xc)return goal;};
 return{heap,heads,events,world,actor,target,empty,cursor,goal,plan,links,run:()=>createNativePlanCursorAffection(world).execute(actor,plan)};
}
const commands=f=>f.events.filter(e=>e[0]==='manager').map(e=>[e[1],e.length>3?e[3]:null]);
test('all23 native phase entries, defaults and signed completion',()=>{
 const expected={2:[[0x50,null]],3:[[0x58,null]],6:[[0x50,null]],7:[[0x68,4]],10:[[0x68,8]],11:[[0x58,null]],14:[[0x50,null]],15:[[0x58,null]],16:[[0xc,null],[0x54,null]],18:[[0x50,null]],19:[[0x58,null]],22:[[0x68,16]],23:[[0x58,null]],26:[[0x50,null]],27:[[0x58,null]]};
 for(const phase of [...Array(28).keys(),-1,-2]){const f=fixture();f.plan.field38=phase;f.run();assert.deepEqual(commands(f),expected[phase]??[],String(phase));assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});}
});
test('initial cursor reference, navigation and repeat counter retain native ownership',()=>{const f=fixture();f.plan.field34=0;f.plan.field58=77;f.run();assert.equal(f.plan.field24,f.cursor);assert.equal(f.plan.field58,0);assert.equal(f.actor.execution.field3d68,64);assert.deepEqual(f.events.filter(e=>typeof e[0]==='number').map(e=>e[0]),[0x740,0x6b8]);});
test('returned point can differ from out storage, and movement resets only phase9',()=>{
 for(const phase of [2,5,9]){const f=fixture(),base=f.world.invokeNativeCursorAffectionPlanOwnerVirtual;f.plan.field38=phase;f.world.invokeNativeCursorAffectionPlanOwnerVirtual=(a,t,slot,...args)=>slot===0x318?{field0:11,field4:21}:base(a,t,slot,...args);f.run();if(phase===2)assert.deepEqual([f.plan.field70,f.plan.field74],[11,21]);else{assert.deepEqual(commands(f),[[0x68,20]]);assert.equal(f.events.some(e=>e[0]===0x84),phase===9);}}
});
test('angle clamp, action identities, repeat limit and signed overflow',()=>{
 for(const angle of [-65,-64,0,64,65]){const f=fixture(),base=f.world.invokeNativeCursorAffectionPlanOwnerVirtual;f.plan.field38=4;f.world.invokeNativeCursorAffectionPlanOwnerVirtual=(a,t,slot,...args)=>slot===0x374?angle:base(a,t,slot,...args);f.run();assert.equal(f.actor.execution.field3c80,Math.max(-64,Math.min(64,angle)));assert.equal(f.actor.execution.field3cb0,10);}
 for(const [phase,action]of [[8,384],[12,479],[20,385]]){const f=fixture();f.plan.field38=phase;f.run();assert.ok(f.events.some(e=>e[0]===0x6e0&&e[1]===action&&e[2]===0&&e[5]===1));}
 for(const [count,jump]of [[1,false],[2,true],[2147483647,false]]){const f=fixture();f.plan.field38=8;f.plan.field58=count;f.run();assert.equal(f.plan.field58,(count+1)|0);assert.deepEqual(commands(f),jump?[[0x68,12]]:[]);}
});
test('time, random and global gates preserve strict original boundaries',()=>{
 for(const [time,random,jump]of [[9,null,true],[10,199,true],[10,200,false]]){const f=fixture();f.plan.field38=10;f.plan.field40=time;f.world.nextRandom=()=>{assert.notEqual(random,null);return random;};f.run();assert.deepEqual(commands(f),jump?[[0x68,8]]:[[0x50,null]]);}
 for(const phase of [12,20]){const f=fixture();f.plan.field38=phase;f.world.getShlGlobals=()=>({field30:0});f.run();assert.deepEqual(commands(f),[[0x68,16]]);}
 for(const time of [10,11]){const f=fixture();f.plan.field38=7;f.plan.field40=time;f.run();assert.deepEqual(commands(f),time===10?[[0x68,4]]:[[0x58,null]]);}
 for(const time of [30,31]){const f=fixture();f.plan.field38=1;f.plan.field3c=time;f.run();assert.deepEqual(commands(f),time===30?[]:[[0x58,null]]);}
});
test('live identity blocks common completion and final notification captures target and table',()=>{
 const f=fixture(),base=f.world.invokeNativeCursorAffectionPlanOwnerVirtual;f.plan.field38=2;f.world.invokeNativeCursorAffectionPlanOwnerVirtual=(...args)=>{f.plan.field4=99;return base(...args);};f.run();assert.deepEqual(commands(f),[]);
 const g=fixture(),table=g.actor.execution.field0;g.plan.field38=16;delete g.world.global66acf8;g.world.getNativeNullSprite=()=>{g.actor.execution.field0={address:1};g.links.assign(g.goal.field8,g.cursor);return g.empty;};g.world.invokeNativeCursorAffectionPlanOwnerVirtual=(a,t,slot,...args)=>{assert.equal(t,table);assert.equal(slot,0x8a8);assert.deepEqual(args,[g.target,g.empty,1,0]);};g.run();
});
test('native unwind releases frame while host faults retain diagnostic frame',()=>{for(const native of [true,false]){const f=fixture(),error=Object.assign(Error('child'),native?{nativeCode:6}:{});f.world.invokeNativeCursorAffectionPlanOwnerVirtual=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}});
