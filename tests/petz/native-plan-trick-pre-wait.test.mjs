import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanTrickPreWait} from '../../web/petz/native-plan-trick-pre-wait.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

// Plan103 trickPreWait 56f330 with hooked owner/manager virtuals and real plan references.
const sample=n=>n<<2;
function fixture({returns={},random=[],phase=0,status=1}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[],draws=[...random];
 const sprite=()=>{const head={};head.field4=head;head.field8=head;const value={field130:{field4:0},head,execution:{field0:{address:0x5b9d00}}};heads.set(value,head);return value;};
 const actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field3e04=40;actor.execution.field3d50={field0:{address:0x5bf1ec}};
 const target=sprite(),second=sprite(),empty=sprite(),trick=sprite(),goal={field14:target};
 const records=heap.hostServices.allocateNativePetConstruction(576*6),buffer=heap.hostServices.allocateNativePetConstruction(576);for(let i=0;i<6;i++)heap.bytes(records,i*576,576).fill(i+1);
 const cursor={execution:{field3cc0:7,field3cc4:trick}};
 const world={...heap.hostServices,global66acf8:empty,global66a338:cursor,global66a240:{execution:{field3650:records}},global647d28:buffer,resolveReferenceLinkHead:t=>heads.get(t),nextRandom:()=>{events.push(['rand']);return draws.length?draws.shift():0;}};
 const raw=world.allocateNativePetConstruction(320),token=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);
 createNativeGoalTokens(actor,world).constructGoal(token);const plan=token.field40;links.assign(plan.field8,target);links.assign(plan.field18,second);
 plan.field4=103;plan.field34=status;plan.field38=phase;plan.field28=0;
 world.invokeNativeTrickPreWaitPlanVirtual=(a,t,slot,...args)=>{events.push([slot,...args.map(x=>x===target?'T':x===second?'S':x===empty?'E':x===actor?'A':x===cursor?'C':x===trick?'K':typeof x==='object'&&x!==null?'out':x)]);const r=returns[slot];return typeof r==='function'?r(...args):r??0;};
 world.invokeNativeTrickPreWaitPlanManagerVirtual=(m,t,slot,...args)=>{events.push(['m',slot,...args.map(x=>x===plan?'P':x)]);if(slot===0xc)return goal;};
 return{heap,world,actor,s:actor.execution,target,second,trick,cursor,goal,token,plan,events,banner:()=>heap.bytes(buffer,0,576)[0],run:()=>createNativePlanTrickPreWait(world).execute(actor,plan)};
}
test('entry picks banner 490ab0(1..5), clears the trick reference and approaches the partner',()=>{
 const f=fixture({status:0,random:[sample(3)]});f.run();
 assert.deepEqual([f.plan.field34,f.plan.field58,f.banner(),f.plan.fielde0,f.s.field3d5c],[1,0,5,-1,40]);
 assert.deepEqual(f.events.slice(1),[[0x3a0,-1,0x29a],[0x740],[0x6b8,'S'],[0x8b8,0x5e]]);
});
test('phase2 draws a facing offset and jumps to 8 only when within 40; phase4 turns then looks',()=>{
 const near=fixture({phase:2,random:[sample(30)],returns:{0x374:-39}});near.run();assert.equal(near.plan.field50,10);assert.deepEqual(near.events.at(-1),['m',0x68,'P',8]);
 const far=fixture({phase:2,returns:{0x374:-40}});far.run();assert.deepEqual(far.events.slice(-2),[[0x374,'A'],['m',0x50,'P']]);assert.equal(far.plan.field34,5);
 const turn=fixture({phase:4});turn.plan.field50=12;turn.run();assert.deepEqual(turn.events,[[0x65c,12],[0x6c0,'T']]);
});
test('phase8 performs action 0x210 or 0x212 by +28',()=>{
 for(const [flag,action] of [[0,0x210],[1,0x212]]){const f=fixture({phase:8});f.plan.field28=flag;f.run();assert.deepEqual(f.events,[[0x6c0,'T'],[0x6e0,action,0,'T','S',1]]);}
});
test('phase9 needs a cursor holder, stays near it and captures the selected trick',()=>{
 const point={0xf8:(out)=>Object.assign(out,{field0:100,field4:50}),0xe8:3};
 const none=fixture({phase:9,returns:{...point,0x340:0}});none.run();assert.deepEqual(none.events.at(-1),['m',0x58]);
 const close=fixture({phase:9,returns:{...point,0x340:7,0x320:9}});close.run();assert.deepEqual(close.events.at(-1),['m',0x68,'P',40]);
 const away=fixture({phase:9,returns:{...point,0x340:7,0x320:10,0x314:121}});away.run();assert.deepEqual(away.events.at(-1),['m',0x68,'P',0]);
 const unset=fixture({phase:9,returns:{...point,0x340:7,0x320:10,0x314:120}});unset.cursor.execution.field3cc0=-1;unset.run();assert.deepEqual(unset.events.at(-1),[0x358,'T']);
 const take=fixture({phase:9,returns:{...point,0x340:7,0x320:10,0x314:120}});take.plan.field28=1;take.run();
 assert.deepEqual(take.events.slice(-3),[[0x89c,0],[0x84,1,5],['m',0x68,'P',12]]);assert.deepEqual([take.plan.fielde0,take.plan.fielde4.fieldc],[7,take.trick]);
});
test('phase10 waits three times, then forgets the trick and jumps to 16',()=>{
 const wait=fixture({phase:10});wait.plan.field58=2;wait.run();assert.deepEqual([wait.plan.field58,wait.events.at(-1)],[3,['m',0x68,'P',8]]);
 const give=fixture({phase:10});give.plan.field58=3;give.plan.field28=2;give.plan.fielde0=7;createNativeReferenceLink(give.world).assign(give.plan.fielde4,give.trick);give.run();
 assert.deepEqual(give.events,[[0x89c,0],['m',0x68,'P',16]]);assert.deepEqual([give.plan.fielde0,give.plan.fielde4.fieldc],[0,null]);
});
test('phase16 publishes the +894 trick plan into the goal and completes; phase44 rewards when +3e2c is set',()=>{
 const f=fixture({phase:16,returns:{0x894:(target,id,sprite,plan,first,second)=>{plan.field0=101;first.field0=5;second.field0=6;}}});f.plan.fielde0=7;createNativeReferenceLink(f.world).assign(f.plan.fielde4,f.trick);f.run();
 assert.deepEqual(f.events[0],[0x894,'T',7,'K','out','out','out']);assert.deepEqual([f.goal.field28,f.goal.field2c,f.goal.field30],[5,6,101]);assert.deepEqual(f.events.slice(-3),[['m',0xc],[0x8a8,'T','E',1,0],['m',0x54]]);
 const reward=fixture({phase:44});reward.s.field3e2c=2;reward.run();assert.deepEqual(reward.events[0],[0x89c,1]);
 const plain=fixture({phase:44});plain.s.field3e2c=-1;plain.run();assert.equal(plain.events.some(e=>e[0]===0x89c),false);
});
test('phase43 restarts, phase12 requests 0x211, the signed tail fails or finishes',()=>{
 const restart=fixture({phase:43});restart.run();assert.deepEqual(restart.events,[['m',0x68,'P',0]]);
 const act=fixture({phase:12});act.run();assert.deepEqual(act.events,[[0x720,'T',0x211,0]]);
 const fail=fixture({phase:13,returns:{0x358:1}});fail.run();assert.deepEqual(fail.events,[[0x358,'T'],['m',0x58]]);
 const done=fixture({phase:14});done.run();assert.deepEqual([done.plan.field34,done.events.at(-1)],[5,['m',0x50,'P']]);
 const quit=fixture({phase:15});quit.run();assert.deepEqual(quit.events,[['m',0x58]]);
 const negative=fixture({phase:-3});negative.run();assert.deepEqual(negative.events,[]);
});
test('Pet+320 is the rounded distance from a point to the sprite +318 point',()=>{
 const f=fixture();delete f.world.invokeNativeTrickPreWaitPlanVirtual;
 f.world.invokeNativeFollowPlanOwnerVirtual=(a,t,slot,out,sprite)=>{assert.equal(slot,0x318);assert.equal(sprite,f.target);out.field0=13;out.field4=4;return out;};
 assert.equal(createNativePlanTrickPreWait(f.world).ownerVirtual(f.actor,f.actor.execution.field0,0x320,1,-1,f.target),13);
});
