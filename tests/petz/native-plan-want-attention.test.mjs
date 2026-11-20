import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanWantAttention} from '../../web/petz/native-plan-want-attention.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[],world={...heap.hostServices,resolveReferenceLinkHead:a=>heads.get(a),nextRandom:()=>0},make=()=>{const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(actor,head);return actor;};
 const actor=make(),target=make(),empty=make(),cursor=make();world.global66acf8=empty;world.global66a338=cursor;const r=actor.execution.field4ba0;r.field8=r;r.field4=r;r.fieldc=null;r.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;actor.execution.field3d50={field0:{address:0x5bf1ec}};actor.execution.field3e04=31;
 const views=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(320)),goal=createNativePetGoalNotification(world).projectGoal(views,0);createNativeGoalTokens(actor,world).constructGoal(goal);const plan=goal.field40;plan.field4=107;plan.field34=1;plan.field38=0;plan.field40=0;
 const links=createNativeReferenceLink(world);links.assign(plan.field8,target);links.assign(goal.field8,target);let distance=0,angle=0;
 world.invokeNativeWantAttentionPlanOwnerVirtual=(a,t,slot,...args)=>{events.push([slot,...args]);if(slot===0x374)return angle;if(slot===0xe8)return 17;if(slot===0x314)return distance;};
 world.invokeNativeWantAttentionPlanManagerVirtual=(a,m,t,slot,...args)=>{events.push(['manager',slot,...args]);if(slot===0xc)return goal;};
 return{heap,events,world,actor,target,empty,cursor,goal,plan,links,setDistance:d=>{distance=d;},setAngle:a=>{angle=a;},run:()=>createNativePlanWantAttention(world).execute(actor,plan)};
}
const commands=f=>f.events.filter(e=>e[0]==='manager').map(e=>[e[1],e.length>3?e[3]:null]);
const slots=f=>f.events.filter(e=>typeof e[0]==='number');
test('every jump-table entry and the signed common tail match 56d4f0',()=>{
 const expected={2:[[0x50,null]],3:[[0x58,null]],6:[[0x50,null]],7:[[0x68,8]],10:[[0x68,8]],11:[[0x58,null]],12:[[0xc,null],[0x54,null]],14:[[0x50,null]],15:[[0x58,null]],18:[[0x50,null]],19:[[0x58,null]],22:[[0x50,null]],23:[[0x58,null]]};
 for(const phase of [...Array(24).keys(),-1,-2,-3]){const f=fixture();f.plan.field38=phase;f.run();assert.deepEqual(commands(f),expected[phase]??[],String(phase));}
});
test('phase 0 targets the cursor and phase 4 picks the side from the turn angle',()=>{
 const f=fixture();f.plan.field34=0;f.plan.field58=9;f.run();assert.equal(f.plan.field14,f.cursor);assert.equal(f.plan.field34,1);assert.equal(f.plan.field58,0);assert.equal(f.actor.execution.field3d68,64);assert.deepEqual(slots(f).map(e=>e[0]),[0x740,0x6b8]);assert.equal(slots(f)[1][1],f.cursor);
 for(const [angle,side]of [[-129,64],[-128,-64],[0,-64],[1,64]]){const g=fixture();g.plan.field38=4;g.plan.field4c=7;g.setAngle(angle);g.run();assert.equal(g.actor.execution.field3c80,side,String(angle));assert.equal(g.actor.execution.field3cb0,17);assert.equal(g.plan.field4c,0);assert.deepEqual(slots(g).map(e=>e[0]),[0x3b0,0x744,0xe8,0x374,0x654]);assert.deepEqual(slots(g)[2].slice(1),[0x11]);assert.deepEqual(slots(g)[4].slice(1),[g.target,-1]);}
});
test('bark repeats, the distance check and the random wait keep original bounds',()=>{
 for(const [count,jump]of [[1,false],[2,true]]){const f=fixture();f.plan.field38=8;f.plan.field58=count;f.run();assert.deepEqual(commands(f),jump?[[0x68,12]]:[]);if(!jump)assert.deepEqual(slots(f),[[0x3ac],[0x6e0,0xc9,0,f.target,f.target,1]]);}
 for(const [distance,away]of [[31,false],[32,true]]){const f=fixture();f.plan.field38=9;f.setDistance(distance);f.run();assert.deepEqual(commands(f),away?[[0x68,0]]:[]);assert.equal(slots(f).some(e=>e[0]===0x84&&e[1]===0&&e[2]===5),away);}
 for(const [time,random,jump]of [[9,null,true],[10,199,true],[10,200,false]]){const f=fixture();f.plan.field38=10;f.plan.field40=time;f.world.nextRandom=()=>{assert.notEqual(random,null);return random;};f.run();assert.deepEqual(commands(f),jump?[[0x68,8]]:[[0x50,null]]);}
 const f=fixture();f.plan.field38=12;f.run();assert.deepEqual(slots(f),[[0x8a8,f.target,f.empty,1,0]]);
});
