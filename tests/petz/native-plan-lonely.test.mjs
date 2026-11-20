import {NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanLonely} from '../../web/petz/native-plan-lonely.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[],world={...heap.hostServices,getNativeLonelyPlanStackBytes:n=>new Uint8Array(n).fill(0xa5),resolveReferenceLinkHead:a=>heads.get(a),nextRandom:()=>0},make=()=>{const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(actor,head);return actor;};
 const actor=make(),target=make(),empty=make(),cursor=make();world.global66acf8=empty;world.global66a338=cursor;actor.execution.field4ba0.field8=actor.execution.field4ba0;actor.execution.field4ba0.field4=actor.execution.field4ba0;actor.execution.field4ba0.fieldc=null;actor.execution.field4ba0.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;cursor.execution.field3cbc=20;actor.execution.field3d50={field0:{address:0x5bf1ec}};actor.execution.field3e04=31;
 const views=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(320)),goal=createNativePetGoalNotification(world).projectGoal(views,0);createNativeGoalTokens(actor,world).constructGoal(goal);const plan=goal.field40;plan.field4=46;plan.field34=1;plan.field38=0;plan.field40=0;plan.field70=10;plan.field74=20;
 const links=createNativeReferenceLink(world);links.assign(plan.field8,target);links.assign(goal.field8,target);
 world.invokeNativeLonelyPlanOwnerVirtual=(a,t,slot,...args)=>{events.push([slot,...args]);if(slot===0x374)return -100;if(slot===0x424){links.assign(args[0],target);return 1;}};
 world.invokeNativeLonelyPlanManagerVirtual=(a,m,t,slot,...args)=>{events.push(['manager',slot,...args]);if(slot===0xc)return goal;};
 return{heap,heads,events,world,actor,target,empty,cursor,goal,plan,links,run:()=>createNativePlanLonely(world).execute(actor,plan)};
}
const managerEvents=f=>f.events.filter(e=>e[0]==='manager').map(e=>[e[1],e.length>3?e[3]:null]);
function ring(head){let n=0;for(let r=head.field4;r!==head;r=r.field4){assert.equal(r.field4.field8,r);assert.ok(++n<20);}return n;}

test('all13 lonely phases retain original jumps, completion and selected target ownership',()=>{
 const commands={2:[[0x50,null]],3:[[0x68,0]],5:[[0x68,8]],6:[[0x68,4]],7:[[0x58,null]],10:[[0x50,null]],11:[[0x58,null]],12:[[0xc,null],[0xc,null],[0x54,null]]};
 for(let phase=0;phase<13;phase++){const f=fixture();f.plan.field38=phase;f.run();assert.deepEqual(managerEvents(f),commands[phase]??[],String(phase));assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(ring(f.heads.get(f.target)),2);}
});

test('lonely initialization selects actual retained peer and disarms temporary reference before phase0',()=>{
 for(const found of [true,false]){const f=fixture(),base=f.world.invokeNativeLonelyPlanOwnerVirtual;f.plan.field34=0;f.plan.field58=11;f.links.assign(f.actor.execution.field4ba0,f.empty);f.world.invokeNativeLonelyPlanOwnerVirtual=(a,t,slot,...args)=>{if(slot===0x424){assert.equal(args[0].field0.address,0x5b63b4);assert.deepEqual(args.slice(1),[-1]);if(!found)return 0;}return base(a,t,slot,...args);};f.run();assert.equal(f.plan.field34,1);assert.equal(f.plan.field58,0);assert.equal(f.actor.execution.field4bac,found?f.target:null);assert.equal(ring(f.heads.get(f.target)),found?3:2);assert.equal(ring(f.heads.get(f.empty)),0);assert.equal(f.heap.stackDiagnostics().frames,0);}
});

test('lonely angle threshold and repeated action use original shifted random boundaries',()=>{
 for(const [angle,jump]of [[14,true],[15,false],[-34,true],[-35,false]]){const f=fixture(),base=f.world.invokeNativeLonelyPlanOwnerVirtual;f.world.invokeNativeLonelyPlanOwnerVirtual=(a,t,slot,...args)=>slot===0x374?angle:base(a,t,slot,...args);f.run();assert.deepEqual(managerEvents(f),jump?[[0x68,4]]:[]);}
 for(const [count,random,slot]of [[1,()=>assert.fail('early repeat RNG'),0x68],[2,()=>299,0x68],[2,()=>300,0x58]]){const f=fixture();f.plan.field38=6;f.plan.field58=count;f.world.nextRandom=random;f.run();assert.equal(f.plan.field58,count+1);assert.deepEqual(managerEvents(f),[[slot,slot===0x68?4:null]]);}
});

test('lonely active cursor takes precedence over peer selection and links plan before reset/jump',()=>{
 const f=fixture(),base=f.world.invokeNativeLonelyPlanOwnerVirtual;f.plan.field38=5;f.cursor.execution.field3cbc=9;
 f.world.invokeNativeLonelyPlanOwnerVirtual=(a,t,slot,...args)=>{assert.notEqual(slot,0x424);if(slot===0x84){assert.deepEqual(args,[1,5]);assert.equal(f.plan.field14,f.cursor);}return base(a,t,slot,...args);};f.run();assert.equal(ring(f.heads.get(f.cursor)),1);assert.equal(ring(f.heads.get(f.target)),1);assert.deepEqual(managerEvents(f),[[0x68,8]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('lonely peer selection failure unwinds temporary but preserves persistent reference mutation',()=>{
 for(const native of [true,false]){const f=fixture(),error=Object.assign(Error('reset'),native?{nativeCode:6}:{}),base=f.world.invokeNativeLonelyPlanOwnerVirtual;f.plan.field38=5;f.links.assign(f.plan.field8,f.empty);f.world.invokeNativeLonelyPlanOwnerVirtual=(a,t,slot,...args)=>{if(slot===0x84)throw error;return base(a,t,slot,...args);};assert.throws(f.run,e=>e===error);assert.equal(f.plan.field14,f.target);assert.equal(ring(f.heads.get(f.target)),native?2:3);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);}
});

test('lonely phase8 uses captured target across cursor getter and checks identity before peer alert',()=>{
 const f=fixture(),base=f.world.invokeNativeLonelyPlanOwnerVirtual;f.plan.field38=8;delete f.world.global66a338;f.world.getNativeCursorSprite=()=>{f.links.assign(f.plan.field8,f.empty);return f.cursor;};f.run();assert.ok(f.events.some(e=>e[0]===0x6c0&&e[1]===f.target));
 const g=fixture(),old=g.world.invokeNativeLonelyPlanOwnerVirtual;g.plan.field38=8;g.world.invokeNativeLonelyPlanOwnerVirtual=(a,t,slot,...args)=>{if(slot===0x6e0)g.plan.field4=91;assert.notEqual(slot,0x6c0);return old(a,t,slot,...args);};g.run();assert.deepEqual(managerEvents(g),[]);
});

test('lonely final notification uses reloaded current goal with retained target and captured table',()=>{
 const f=fixture(),table=f.actor.execution.field0,base=f.world.invokeNativeLonelyPlanOwnerVirtual;f.plan.field38=12;delete f.world.global66acf8;
 f.world.getNativeNullSprite=()=>{f.actor.execution.field0={address:123};f.links.assign(f.goal.field8,f.cursor);return f.empty;};
 f.world.invokeNativeLonelyPlanOwnerVirtual=(a,t,slot,...args)=>{if(slot===0x8a8){assert.equal(t,table);assert.deepEqual(args,[f.target,f.empty,1,0]);}return base(a,t,slot,...args);};f.run();assert.deepEqual(managerEvents(f),[[0xc,null],[0xc,null],[0x54,null]]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('lonely common tail guards replacement and preserves signed negative remainder',()=>{
 for(const phase of [-1,-2,14,15]){const f=fixture();f.plan.field38=phase;f.run();assert.deepEqual(managerEvents(f),phase===14?[[0x50,null]]:phase===15?[[0x58,null]]:[]);}
 const f=fixture(),base=f.world.invokeNativeLonelyPlanOwnerVirtual;f.plan.field38=4;f.world.invokeNativeLonelyPlanOwnerVirtual=(a,t,slot,...args)=>{if(slot===0x3c4){f.plan.field4=77;f.plan.field38=2;}return base(a,t,slot,...args);};f.run();assert.deepEqual(managerEvents(f),[]);
});


test('lonely phase12 captures plan target before reading the current goal reference',()=>{
 const f=fixture(),base=f.world.invokeNativeLonelyPlanManagerVirtual;f.plan.field38=12;f.links.assign(f.goal.field8,f.empty);let queries=0;
 f.world.invokeNativeLonelyPlanManagerVirtual=(a,m,t,slot,...args)=>{if(slot===0xc&&queries++===0)return{get field8(){f.links.assign(f.plan.field8,f.cursor);return f.goal.field8;}};return base(a,m,t,slot,...args);};
 f.run();assert.equal(f.goal.field14,f.target);assert.equal(f.plan.field14,f.cursor);assert.equal(f.heap.stackDiagnostics().frames,0);
});


test('lonely normal reference retirement captures its condition but base detach reloads next after table store',()=>{
 for(const linked of [false,true]){const f=fixture(),base=f.world.invokeNativeLonelyPlanOwnerVirtual;f.plan.field34=0;let oldWrites=0,newWrites=0;
 f.world.invokeNativeLonelyPlanOwnerVirtual=(a,t,slot,...args)=>{if(slot!==0x424)return base(a,t,slot,...args);const ref=args[0],old={set field8(v){oldWrites++;}},replacement={set field8(v){newWrites++;}};ref.field4=linked?old:ref;let table=ref.field0;Object.defineProperty(ref,'field0',{get:()=>table,set:value=>{table=value;if(value.address===0x5a76ac)ref.field4=replacement;}});return 0;};
 f.run();assert.equal(oldWrites,0);assert.equal(newWrites,linked?1:0);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
