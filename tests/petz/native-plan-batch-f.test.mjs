import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanNewbornCrawl} from '../../web/petz/native-plan-newborn-crawl.js';
import {createNativePlanNipAtPet} from '../../web/petz/native-plan-nip-at-pet.js';
import {createNativePlanSpraySprite} from '../../web/petz/native-plan-spray-sprite.js';
import {createNativePlanSwitchSprite} from '../../web/petz/native-plan-switch-sprite.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {normalizePetzAngle} from '../../web/petz/motion.js';
// Plans59/60/89/97 with hooked owner/manager virtuals (phase order, tails and
// retained native quirks), plus the newly recovered Pet+6cc/+980 and the
// switchSprite descriptor+c run point driven through their real bodies.
function fixture(kind,{plan:fields={},returns={},heap=false}={}){
 const events=[],empty={execution:{field0:{address:0x5bbe20}}},target={execution:{field0:{address:0x5b92d8}}},peer={execution:{field0:{address:0x5b92d8},flag3e0c:0,field3d50:{field0:{address:0x5bf1ec}}}};
 let actor;if(heap){const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});actor=createNativeActorStorage(h,h.hostServices.allocateNativePetConstruction(0x4be4),'pet');actor.heap=h;}else actor={execution:{}};
 const s=actor.execution;s.field0={address:0x5b88c0};s.field3d50={field0:{address:0x5bf1ec}};s.field3e04=10;s.field3e08=8;s.field4aec={execution:{field0:{address:0x5b9d00}}};
 const plan={field4:kind.id,field14:target,field24:peer,field28:0,field2c:0,field34:1,field38:0,field40:0,field58:0,...fields};
 const label=x=>x===target?'T':x===peer?'P':x===empty?'E':x===actor?'A':x===plan?'plan':typeof x==='object'&&x!==null?'out':x;
 const world={global66acf8:empty,nextRandom:()=>returns.random??0,getShell:()=>({field2ac:{left:0,top:0,right:640,bottom:480}}),
  [`invokeNative${kind.name}PlanVirtual`]:(a,t,slot,...args)=>{events.push([a===actor?'own':label(a),slot,...args.map(label)]);if(returns[slot]!==undefined)return typeof returns[slot]==='function'?returns[slot](...args):returns[slot];if(slot===0x318||slot===0xf8){args[0].field0=11;args[0].field4=22;return args[0];}return 0;},
  [`invokeNative${kind.name}PlanManagerVirtual`]:(m,t,slot,...args)=>{events.push(['m',slot,...args.map(label)]);if(slot===0xc)return returns.goal??{field14:target};}};
 return{actor,s,plan,target,peer,empty,events,world,run:(...extra)=>kind.create(world).execute(actor,plan,...extra)};
}
const kinds={crawl:{id:59,name:'NewbornCrawl',create:createNativePlanNewbornCrawl},nip:{id:60,name:'NipAtPet',create:createNativePlanNipAtPet},spray:{id:89,name:'SpraySprite',create:createNativePlanSpraySprite},swap:{id:97,name:'SwitchSprite',create:createNativePlanSwitchSprite}};

test('nipAtPet status0 sets +498c and jumps to40 without +28; phases0/40 nip through +6cc with flags1/0',()=>{
 const f=fixture(kinds.nip,{plan:{field34:0}});f.run();assert.equal(f.s.flag498c,1);assert.deepEqual(f.events,[['m',0x68,'plan',40]]);
 const g=fixture(kinds.nip,{plan:{field34:0,field28:1}});g.run();assert.deepEqual(g.events,[['own',0x6cc,'P',1]]);assert.equal(g.plan.field4c,0);
 const h=fixture(kinds.nip,{plan:{field38:40}});h.s.flag498c=1;h.run();assert.deepEqual(h.events,[['own',0x6cc,'P',0]]);assert.equal(h.plan.field4c,0x28);
 const i=fixture(kinds.nip,{plan:{field38:0}});i.s.flag498c=0;i.run();assert.deepEqual(i.events,[['m',0x68,'plan',4]]);
 const j=fixture(kinds.nip,{plan:{field38:44}});j.run();assert.deepEqual(j.events,[['m',0xc],['own',0x8a8,'T','E',1,0],['m',0x54]]);
});
test('nipAtPet tail: remainder1 fails on +358/+330/+3e0c of plan+24, remainder2 finishes5, remainder3 fails',()=>{
 for(const [slot,expect]of[[0x358,true],[0x330,true],[null,false]]){const f=fixture(kinds.nip,{plan:{field38:1},returns:slot?{[slot]:1}:{}});f.run();assert.equal(f.events.at(-1)[1]===0x58,expect);}
 const flag=fixture(kinds.nip,{plan:{field38:1}});flag.peer.execution.flag3e0c=1;flag.run();assert.deepEqual(flag.events.at(-1),['m',0x58]);
 const two=fixture(kinds.nip,{plan:{field38:2}});two.run();assert.equal(two.plan.field34,5);assert.deepEqual(two.events,[['m',0x50,'plan']]);
 const three=fixture(kinds.nip,{plan:{field38:3}});three.run();assert.deepEqual(three.events,[['m',0x58]]);
});
test('nipAtPet Pet+6cc (4f4b90) retargets +4b10 and clears +4b6c before +84(0,5)',()=>{
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),stop={nativeCode:1},make=()=>{const a=createNativeActorStorage(h,h.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);return a;},actor=make(),peer=make(),s=actor.execution;
 constructNativeSpriteReference(s.field4b10);s.flag4b6c=1;let seen;
 const world={...h.hostServices,resolveReferenceLinkHead:a=>heads.get(a),invokeNativeFollowPlanOwnerVirtual:(a,t,slot,...args)=>{seen=[slot,...args,s.field4b10.fieldc===peer,s.flag4b6c];throw stop;}};
 assert.throws(()=>createNativePlanNipAtPet(world).ownerVirtual(actor,s.field0,0x6cc,peer,1),e=>e===stop);assert.deepEqual(seen,[0x84,0,5,true,0]);
});
test('spraySprite phase0 approaches plan+24; phase4 parks the utility sprite beside the target and faces it',()=>{
 const f=fixture(kinds.spray,{plan:{field34:0}});f.run();assert.equal(f.plan.field34,1);assert.equal(f.s.field3d68,0x40);assert.deepEqual(f.events,[['own',0x740],['own',0x6b8,'P']]);
 const g=fixture(kinds.spray,{plan:{field38:4},returns:{0xe8:7,random:4*5}});g.run();
 assert.deepEqual(g.events.slice(0,5),[['own',0x318,'out','P'],['out',0x38,'out',21,22],['own',0x744],['own',0xe8,10],['own',0x654,'out',-1]]);
 assert.deepEqual([g.plan.field4c,g.s.field3cb0,g.s.field3c80,g.s.field3c70],[0,7,0x20+5,0x14]);
});
test('spraySprite phase7 retries up to ten, phase8 runs +678(0x4e,0), tail1 below8 needs +36c',()=>{
 const f=fixture(kinds.spray,{plan:{field38:7,field40:11}});f.run();assert.deepEqual(f.events,[['m',0x58]]);
 const g=fixture(kinds.spray,{plan:{field38:7,field40:10}});g.run();assert.deepEqual(g.events,[['m',0x68,'plan',4]]);
 const h=fixture(kinds.spray,{plan:{field38:8}});h.run();assert.deepEqual(h.events,[['own',0x678,0x4e,0]]);
 const i=fixture(kinds.spray,{plan:{field38:5}});i.run();assert.deepEqual(i.events,[['own',0x36c,'T'],['m',0x58]]);
 const j=fixture(kinds.spray,{plan:{field38:9}});j.run();assert.deepEqual(j.events,[]);
});
test('newbornCrawl status0 resets the +1e0 aim, aims +4b8c at the mother and rolls phase8/4 or dispatches',()=>{
 for(const [random,expect]of[[0,['m',0x68,'plan',8]],[4*45,['m',0x68,'plan',4]]]){
  const f=fixture(kinds.crawl,{plan:{field34:0},returns:{random,0x31c:-60},heap:true});const mother={execution:{field3694:0x1234}};f.s.field4902=0x1234;f.world.global66a85c=[{execution:{field3694:7}},mother];f.world.global66a860=2;f.s.flag214=1;
  f.run();assert.deepEqual(f.events[0],['own',0x31c,'A','out']);assert.equal(f.s.field4b8c,normalizePetzAngle(-60));assert.equal(f.s.flag214,0);assert.equal(f.actor.fudgers['0x1e0'].field48,0x47ae147b);assert.deepEqual(f.events.at(-1),expect);assert.deepEqual([f.plan.field34,f.plan.field58],[1,0]);}
 const orphan=fixture(kinds.crawl,{plan:{field34:0},returns:{random:4*60,0x374:10},heap:true});orphan.s.field4902=9;orphan.world.global66a85c=[];orphan.world.global66a860=0;orphan.run();
 assert.deepEqual(orphan.events.slice(0,4),[['own',0x31c,'A',null],['own',0x374,'A'],['own',0x374,'A'],['own',0x6e0,0x22,0,'T','P',1]]);assert.equal(orphan.actor.fudgers['0x1e0'].field10,12);assert.equal(orphan.plan.field58,1);
});
test('newbornCrawl phase8 crawls only with room ahead by heading; phase16/20 release the +1e0 drift',()=>{
 for(const [angle,y,expect]of[[0,22,0x6e0],[0,465,'stop'],[64,22,0x6e0],[-64,22,0x6e0]]){
  const f=fixture(kinds.crawl,{plan:{field38:8},returns:{0x374:angle,0x318:out=>{out.field0=angle===64?640:angle===-64?0:300;out.field4=y;return out;}}});f.run();
  if(expect==='stop')assert.deepEqual(f.events.at(-1),['m',0x68,'plan',20]);else assert.equal(f.events.at(-1)[1],0x6e0);
 }
 const g=fixture(kinds.crawl,{plan:{field38:16},heap:true});g.s.flag214=0;g.run();assert.equal(g.s.flag214,1);assert.equal(g.actor.fudgers['0x1e0'].field8,3);assert.deepEqual(g.events,[['m',0xc],['own',0x8a8,'T','E',1,0],['m',0x54]]);
 const h=fixture(kinds.crawl,{plan:{field38:18}});h.run();assert.equal(h.plan.field34,5);assert.deepEqual(h.events,[['m',0x50,'plan']]);
});
test('switchSprite status0 snapshots the Shell view and jumps to36; phase36 approaches the descriptor run point',()=>{
 const f=fixture(kinds.swap,{plan:{field34:0}});f.run();assert.deepEqual([f.plan.field90,f.plan.field94,f.plan.field98,f.plan.field9c],[0,0,640,480]);assert.deepEqual(f.events,[['m',0x68,'plan',36]]);
 const g=fixture(kinds.swap,{plan:{field38:36}});g.world.invokeNativeSwitchSpriteDescriptorVirtual=(d,slot,input,out)=>{assert.equal(slot,0xc);out.field0=50;out.field4=60;return 1;};g.run({});
 assert.deepEqual(g.events,[['own',0x740],['own',0x6b4,50,60]]);assert.equal(g.s.flag3d71,0);
 const h=fixture(kinds.swap,{plan:{field38:36}});h.world.invokeNativeSwitchSpriteDescriptorVirtual=()=>0;h.run({});assert.deepEqual(h.events,[['m',0x58]]);
});
test('switchSprite phase45 counts offscreen updates past28; phase48 without a new toy jumps to64; phase52 drops',()=>{
 const off=fixture(kinds.swap,{plan:{field38:45,field58:29},returns:{0x28:{field0:700,field4:0,field8:800,fieldc:10}}});off.run();assert.equal(off.plan.field58,30);assert.deepEqual(off.events.at(-1),['m',0x68,'plan',48]);
 const returns={0x28:{field0:10,field4:10,field8:20,fieldc:20}},on=fixture(kinds.swap,{plan:{field38:45,field58:29,field90:0,field94:0,field98:640,field9c:480},returns});returns[0x33c]=()=>on.actor;on.run();assert.equal(on.plan.field58,29);assert.deepEqual(on.events.map(e=>e[1]),[0x28,0x33c]);
 const none=fixture(kinds.swap,{plan:{field38:48}});none.s.field330c=null;none.world.invokeNativeSwitchSpriteDescriptorVirtual=(d,slot)=>{assert.equal(slot,0x10);return null;};none.run({});assert.deepEqual(none.events,[['own',0x3a0,-1,0x29a],['m',0x68,'plan',64]]);
 const drop=fixture(kinds.swap,{plan:{field38:52}});drop.run();assert.deepEqual(drop.events,[['own',0x6d8,0x5c2,0,'T','P'],['own',0x3b0]]);
});
test('switchSprite tail1 fails once the Shell view changes from the status0 snapshot',()=>{
 const returns={},f=fixture(kinds.swap,{plan:{field38:41,field90:0,field94:0,field98:640,field9c:480},returns});returns[0x33c]=()=>f.actor;f.run();assert.deepEqual(f.events.map(e=>e[1]),[0x33c]);
 f.events.length=0;f.plan.field98=600;f.run();assert.deepEqual(f.events.at(-1),['m',0x58]);
});
test('switchSprite Pet+980 (5816f0) and descriptor+c (56c7a0) choose off-view and run points from the live Shell view',()=>{
 const actor={execution:{field0:{address:0x5b88c0},field3e04:10,field3e08:8}},calls=[];let point={field0:100,field4:200},heading=0x40;
 const world={getShell:()=>({field2ac:{left:0,top:0,right:640,bottom:480}}),invokeNativeFollowPlanOwnerVirtual:(a,t,slot,...args)=>{calls.push(slot);if(slot===0x318){Object.assign(args[0],point);return args[0];}if(slot===0x374)return heading;throw Error('slot'+slot);}},api=createNativePlanSwitchSprite(world);
 const out={};api.ownerVirtual(actor,actor.execution.field0,0x980,actor,out);assert.deepEqual(out,{field4:200,field0:-20});
 point={field0:500,field4:200};api.ownerVirtual(actor,actor.execution.field0,0x980,actor,out);assert.equal(out.field0,660);
 const run={};heading=0x40;assert.equal(api.descriptorVirtual({},0xc,actor,run),1);assert.deepEqual(run,{field0:2,field4:200});
 heading=0xc0;assert.equal(api.descriptorVirtual({},0xc,actor,run),1);assert.deepEqual(run,{field0:638,field4:200});
 point={field0:600,field4:2};heading=0x50;assert.equal(api.descriptorVirtual({},0xc,actor,run),1);assert.deepEqual(run,{field0:2,field4:8});
 const tight=createNativePlanSwitchSprite({...world,getShell:()=>({field2ac:{left:0,top:0,right:40,bottom:480}})});point={field0:20,field4:200};heading=0;assert.equal(tight.descriptorVirtual({},0xc,actor,run),0);
 const narrow={...world,getShell:()=>({field2ac:{left:0,top:0,right:20,bottom:480}})};assert.equal(createNativePlanSwitchSprite(narrow).descriptorVirtual({},0xc,actor,{}),0);
 assert.deepEqual([api.minDiffAngle(10,0x40),api.minDiffAngle(200,0x40),api.minDiffAngle(0,200)],[54,120,-56]);
});
