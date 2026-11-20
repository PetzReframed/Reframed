import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanTrickSprite,NATIVE_TRICK_SPRITE_PLAN_TABLES} from '../../web/petz/native-plan-trick-sprite.js';
import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import {createNativePetTricks} from '../../web/petz/native-pet-tricks.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

// Plans99/100/104/105 (56e850/56ec40/56f900/56fdd0) with hooked owner/manager virtuals and real plan references.
function fixture(id,{returns={},phase=0,status=1,field30=1}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[];
 const sprite=(extra={})=>{const head={};head.field4=head;head.field8=head;const value={field130:{field4:0},head,execution:{field0:{address:0x5b9d00},...extra}};heads.set(value,head);return value;};
 const actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field3e04=40;actor.execution.field3d50={field0:{address:0x5bf1ec}};
 const target=sprite({field3ae4:0}),second=sprite(),empty=sprite(),found=sprite(),helper=sprite(),goal={field14:target};
 actor.execution.field4aec=helper;constructNativeSpriteReference(actor.execution.field4b10);
 const view=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));Object.assign(view.field2ac,{left:0,top:0,right:640,bottom:480});
 const world={...heap.hostServices,global66acf8:empty,global66a85c:[],global66a860:0,resolveReferenceLinkHead:t=>heads.get(t),getShlGlobals:()=>view};
 const raw=world.allocateNativePetConstruction(320),token=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);
 createNativeGoalTokens(actor,world).constructGoal(token);const plan=token.field40;links.assign(plan.field8,target);links.assign(plan.field18,second);
 plan.field4=id;plan.field34=status;plan.field38=phase;plan.field28=0;plan.field2c=-1;plan.field30=field30;
 const name=x=>x===target?'T':x===second?'S':x===empty?'E':x===actor?'A':x===found?'F':x===helper?'H':typeof x==='object'&&x!==null?'out':x;
 world.invokeNativeTrickSpritePlanVirtual=(a,t,slot,...args)=>{events.push([slot,...args.map(name)]);const r=returns[slot];return typeof r==='function'?r(...args):r;};
 world.invokeNativeTrickSpritePlanManagerVirtual=(m,t,slot,...args)=>{events.push(['m',slot,...args.map(x=>x===plan?'P':x)]);if(slot===0xc)return goal;};
 return{heap,world,actor,s:actor.execution,target,found,helper,view,goal,plan,events,run:()=>createNativePlanTrickSprite(world,id).execute(actor,plan)};
}
const finish=[['m',0xc],[0x8a8,'T','E',1,0],['m',0x54]];
test('the four sprite trick plans are keyed by their descriptor tables',()=>{
 assert.deepEqual(NATIVE_TRICK_SPRITE_PLAN_TABLES,{99:0x5bf0b0,100:0x5bf0c0,104:0x5bf100,105:0x5bf110});
 assert.throws(()=>createNativePlanTrickSprite({},101),/not recovered/);
});
test('entry jumps to 4 when +30 is 3; phase0 picks the finder target and stores +30',()=>{
 const enter=fixture(99,{status:0,field30:3});enter.run();assert.deepEqual([enter.plan.field34,enter.events],[1,[['m',0x68,'P',4]]]);
 for(const [id,slot,returns,expected] of [[99,0x82c,{0x358:0},3],[99,0x82c,{0x358:1},1],[100,0x830,{0x358:0,0x36c:1},3],[100,0x830,{0x358:0,0x36c:0},2],[105,0x82c,{0x358:1},1]]){
  const g=fixture(id,{returns:{...returns,[slot]:()=>g.found}});g.run();
  assert.equal(g.plan.field30,expected);assert.equal(g.s.field4b10.fieldc,g.found);assert.deepEqual(g.events[0],[slot]);assert.deepEqual(g.events.slice(-3),finish);
 }
 const none=fixture(100,{returns:{0x830:0}});none.run();assert.deepEqual(none.events,[[0x830],['m',0x58]]);
});
test('phase0 with an explicit pet ID searches the pet list by WORD +3694',()=>{
 const f=fixture(99,{returns:{0x358:0}}),other={execution:{field3694:0x10007}},pet=f.found;pet.execution.field3694=0x20005;
 f.world.global66a85c=[other,pet];f.world.global66a860=2;f.plan.field2c=5;f.run();
 assert.equal(f.s.field4b10.fieldc,pet);assert.equal(f.events.some(e=>e[0]===0x82c),false);
});
test('Plan99 approaches, catches with action 0x52 and repeats until adjective 8 reaches 100',()=>{
 const approach=fixture(99,{phase:4});approach.run();assert.deepEqual(approach.events,[[0x740],[0x6b8,'T']]);assert.deepEqual([approach.s.field3da4,approach.s.flag3d70,approach.s.flag3d71],[1,1,0]);
 const catchIt=fixture(99,{phase:8,returns:{0xe8:9,0x318:out=>Object.assign(out,{field0:11,field4:12})}});catchIt.run();
 assert.deepEqual(catchIt.events,[[0x744],[0xe8,0x14],[0x318,'out','T'],[0x6fc,'T',0x52]]);assert.deepEqual([catchIt.s.field3cb0,catchIt.s.field3cc4,catchIt.s.field3cc8],[9,11,12]);
 for(const [value,next] of [[100,16],[99,4]]){const f=fixture(99,{phase:11});f.target.execution.field0={address:0x5b88c0};f.target.execution.field3ae4=value;f.run();assert.deepEqual(f.events,[['m',0x68,'P',next]]);}
 const done=fixture(99,{phase:16});done.run();assert.deepEqual(done.events,[[0x3a0,-1,0x29a],...finish]);
});
test('Plan100 approaches +24, carries when the target is held and finishes at 12',()=>{
 const approach=fixture(100,{phase:4});approach.run();assert.deepEqual(approach.events,[[0x740],[0x6b8,'S'],[0x8b8,0x5d]]);assert.deepEqual([approach.s.field3d5c,approach.s.field3d68,approach.s.flag3d74],[40,0x40,1]);
 const skip=fixture(100,{phase:8,returns:{0x36c:0}});skip.run();assert.deepEqual(skip.events.at(-1),['m',0x68,'P',12]);
 const carry=fixture(100,{phase:8,returns:{0x36c:1}});carry.run();assert.deepEqual(carry.events,[[0x36c,'T'],[0x678,0x4e,0]]);
 const done=fixture(100,{phase:12});done.run();assert.deepEqual(done.events,finish);
});
test('Plan105 balances the target on body part 0x14 and performs +28',()=>{
 const f=fixture(105,{phase:4,returns:{0xe8:6}});f.plan.field28=0x30;f.plan.field24=3;f.run();
 assert.deepEqual(f.events,[[0x3a0,-1,0x29a],[0xe8,0x14],[0x394,'T',6,0,-1,0,1,0],[0x6e0,0x30,0,'T',3,1]]);
 const done=fixture(105,{phase:8});done.run();assert.deepEqual(done.events,[[0x3a0,-1,0x29a],...finish]);
});
test('the shared tail pauses and fails on a lost target, finishes with 5 or fails',()=>{
 const lost=fixture(99,{phase:5,returns:{0x358:0,0x330:1}});lost.run();assert.deepEqual(lost.events,[[0x358,'T'],[0x330,'T'],[0x3a0,-1,0x29a],['m',0x58]]);
 const kept=fixture(100,{phase:1,returns:{}});kept.run();assert.deepEqual(kept.events,[[0x358,'T'],[0x330,'T'],[0x32c,'T']]);
 const done=fixture(105,{phase:6});done.run();assert.deepEqual([done.plan.field34,done.events],[5,[['m',0x50,'P']]]);
 const quit=fixture(99,{phase:7});quit.run();assert.deepEqual(quit.events,[[0x3a0,-1,0x29a],['m',0x58]]);
});
test('Plan104 with +30 0 finishes at once; mode 1 jumps by heading',()=>{
 const idle=fixture(104,{status:0,field30:0});idle.run();assert.deepEqual([idle.plan.field30,idle.s.field4b10.fieldc,idle.events],[3,idle.target,finish]);
 for(const [heading,next] of [[49,8],[50,4]]){const f=fixture(104,{status:0,returns:{0x374:heading,0x318:out=>Object.assign(out,{field0:300,field4:200})}});f.plan.field28=1;f.run();
  assert.deepEqual([f.plan.fieldbc,f.plan.field90,f.plan.field98,f.events.at(-1)],[5,0,640,['m',0x68,'P',next]]);}
});
test('Plan104 modes 3 and 4 slide at a near wall or walk to the wall point',()=>{
 const near=fixture(104,{status:0,returns:{0x374:0x40,0x318:out=>Object.assign(out,{field0:70,field4:200})}});near.plan.field28=3;near.run();
 assert.deepEqual([near.plan.fieldbc,near.events.at(-1)],[1,['m',0x68,'P',8]]);
 const far=fixture(104,{status:0,returns:{0x374:0,0x318:out=>Object.assign(out,{field0:300,field4:200})}});far.plan.field28=4;
 Object.assign(far.helper.execution,{field140:0,field144:0,field148:0,field14c:0});far.world.dispatchNativeAlpoDrawPoint=(a,t,slot)=>{far.events.push(['draw',slot]);};far.run();
 assert.equal(far.plan.fieldbc,2);assert.deepEqual([far.helper.execution.field140,far.helper.execution.field144],[560,200]);
 assert.deepEqual(far.events.slice(-4),[['draw',0x4c],['draw',0x208],[0x740],[0x6b8,'H']]);
});
test('Plan104 other modes pick the wall the pet faces when close to it',()=>{
 const left=fixture(104,{status:0,returns:{0x374:0x40,0x318:out=>Object.assign(out,{field0:10,field4:5})}});left.plan.field28=2;left.run();assert.deepEqual([left.plan.fieldbc,left.events.at(-1)],[1,['m',0x68,'P',8]]);
 const right=fixture(104,{status:0,returns:{0x374:-0x40,0x318:out=>Object.assign(out,{field0:630,field4:5})}});right.plan.field28=2;right.run();assert.deepEqual([right.plan.fieldbc,right.events.at(-1)],[2,['m',0x68,'P',8]]);
 const open=fixture(104,{status:0,returns:{0x374:0x40,0x318:out=>Object.assign(out,{field0:300,field4:5})}});open.plan.field28=2;open.run();assert.deepEqual([open.plan.fieldbc,open.events.at(-1)],[5,['m',0x68,'P',4]]);
});
test('Plan104 phases face, turn, slide and fail when the view changes',()=>{
 const face=fixture(104,{phase:2,returns:{0x374:0x40}});face.plan.fieldbc=1;face.run();assert.deepEqual(face.events.at(-1),['m',0x68,'P',8]);
 const turn=fixture(104,{phase:4});turn.run();assert.deepEqual(turn.events,[[0x65c,0]]);
 const slide=fixture(104,{phase:8});slide.plan.fieldbc=2;slide.run();assert.deepEqual(slide.events,[[0x6a4,2,1]]);
 const moved=fixture(104,{phase:1});Object.assign(moved.plan,{field90:0,field94:0,field98:640,field9c:480});moved.run();assert.deepEqual(moved.events,[]);
 moved.view.field2b4=800;moved.run();assert.deepEqual(moved.events,[['m',0x58]]);
 const done=fixture(104,{phase:12});done.run();assert.deepEqual(done.events,finish);
});
// +82c 5713f0 and +830 5715a0 through the caller's dispatch; Case finds use a
// temporary Case reference (here with no Case, so the parent is null).
function finder(returns){
 const events=[],world={global66ab54:null},actor={execution:{field0:{address:0x5b88c0}}};
 const tricks=createNativePetTricks(world,(r,slot,...args)=>{events.push([slot,...args.map(x=>x===actor?'A':x)]);const value=returns[slot];return typeof value==='function'?value(...args):value;});
 return{events,actor,tricks};
}
test('Pet+82c tries bounce, ball and kind-6 searches, then shelf Case finds',()=>{
 const first=finder({0x380:(a,r,p,...t)=>t[0]===0x19?'ball':0});assert.equal(first.tricks.invoke(first.actor,0x82c),'ball');
 assert.deepEqual(first.events,[[0x380,'A',0,0,0x19,0,0x64,0x1a,0,0x64,-1]]);
 const off=finder({0x380:0,0x350:0});assert.equal(off.tricks.invoke(off.actor,0x82c),0);
 assert.deepEqual(off.events.map(e=>e.slice(4)),[[0x19,0,0x64,0x1a,0,0x64,-1],[0x1a,0,0x64,-1],[0,0,6,-1],[]]);
 const rejected=finder({0x380:(a,r,p,...t)=>p===null&&t[0]===0?'toy':0,0x350:1,0x35c:1});
 let calls=0;rejected.tricks.invoke(rejected.actor,0x82c);for(const e of rejected.events)if(e[0]===0x380)calls++;assert.equal(calls,5);
 assert.deepEqual(rejected.events.at(-1),[0x35c,'toy']);
 const shelf=finder({0x380:(a,r,p,...t)=>p===null&&t[0]===0x19&&shelf.events.filter(e=>e[0]===0x380).length===4?'cased':0,0x350:1,0x35c:0});
 assert.equal(shelf.tricks.invoke(shelf.actor,0x82c),'cased');
});
test('Pet+830 prefers +768 only when its host is an Area, else searches and falls back to it',()=>{
 const hosted={execution:{field3b64:{area:true}}};
 const a=finder({0x768:hosted,0x380:'x'});a.tricks=createNativePetTricks({global66ab54:null,castNativeHost:(actor,host,kind)=>{assert.equal(kind,'Area');return host.area?host:null;}},(r,slot,...args)=>{a.events.push([slot]);return slot===0x768?hosted:'x';});
 assert.equal(a.tricks.invoke(a.actor,0x830),hosted);assert.deepEqual(a.events,[[0x768]]);
 const loose={execution:{field3b64:null}},b=finder({0x768:loose,0x380:0});assert.equal(b.tricks.invoke(b.actor,0x830),loose);
 assert.deepEqual(b.events.map(e=>e[0]===0x380?e.slice(4):e[0]),[0x768,[0x19,0,0x64,0x1a,0,0x64,-1],[0x13,1,1,-1],[0,0,6,-1]]);
 const none=finder({0x768:null,0x380:0,0x350:1,0x35c:1});assert.equal(none.tricks.invoke(none.actor,0x830),0);assert.deepEqual(none.events.at(-1),[0x35c,0]);
});

for(const left of [-120,150])test(`canonical Shell and native Plan104 retain numeric viewport at left ${left}`,()=>{
 const f=fixture(104,{status:0,returns:{0x374:0,0x318:out=>Object.assign(out,{field0:left+300,field4:200})}});Object.assign(f.view.field2ac,{left,right:left+640});f.plan.field28=1;f.run();
 assert.equal(f.plan.field90,left);f.events.length=0;f.plan.field38=1;f.run();assert.deepEqual(f.events,[],'unchanged viewport must not abort the native plan');
 f.view.field2ac.left=left+1;f.run();assert.deepEqual(f.events,[['m',0x58]],'real left movement aborts');
});
for(const left of [-120,150])test(`canonical left wall distance and helper destination ${left}`,()=>{
 const f=fixture(104,{status:0,returns:{0x374:0,0x318:out=>Object.assign(out,{field0:left+300,field4:200})}});Object.assign(f.view.field2ac,{left,right:left+640});f.plan.field28=3;
 Object.assign(f.helper.execution,{field140:0,field144:0,field148:0,field14c:0});f.world.dispatchNativeAlpoDrawPoint=(a,t,slot)=>{f.events.push(['draw',slot]);};f.run();
 assert.equal(f.plan.fieldbc,1);assert.deepEqual([f.helper.execution.field140,f.helper.execution.field144],[left+80,200]);assert.deepEqual(f.events.slice(-4),[['draw',0x4c],['draw',0x208],[0x740],[0x6b8,'H']]);
});
