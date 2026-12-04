import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanPainted} from '../../web/petz/native-plan-painted.js';
import {createNativePlanSniffSprite} from '../../web/petz/native-plan-sniff-sprite.js';
import {createNativePlanSunYourself} from '../../web/petz/native-plan-sun-yourself.js';
import {createNativePlanClimbWall} from '../../web/petz/native-plan-climb-wall.js';
import {createNativePlanRunAround} from '../../web/petz/native-plan-run-around.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
// Plans63/85/95/18/74 with owner/manager hooks: phase handlers, signed tails and
// saved-ID guards. Draws are CRT rand values; plans consume rand>>2.
function fixture(create,name,{phase=0,status=1,draws=[],owner=()=>0}={}){
 const actor={execution:{field0:{address:0x5b88c0},field3d50:{field0:{address:0x5bf1ec}},field3e04:20}},helper={execution:{field0:{address:0x5b9d00}},tag:'helper'},target={tag:'target'},second={tag:'second'},empty={tag:'empty'},goal={field14:target},events=[];actor.execution.field4aec=helper;
 const plan={field4:7,field34:status,field38:phase,field14:target,field24:second,field28:0,field3c:0,field40:0};
 const label=x=>x===actor?'actor':x===helper?'helper':x===target?'target':x===second?'second':x===empty?'empty':x===plan?'plan':x;
 const world={global66acf8:empty,nextRandom:()=>(draws.length?draws.shift():0)<<2,getShell:()=>({field2ac:0,field2b0:0,field2b4:640,field2b8:480}),
  [`invokeNative${name}PlanVirtual`]:(a,t,slot,...args)=>{events.push([label(a),slot,...args.map(label)]);return owner(a,slot,args,plan);},
  [`invokeNative${name}PlanManagerVirtual`]:(m,t,slot,...args)=>{events.push(['m',slot,...args.map(label)]);return slot===0xc?goal:0;}};
 return{actor,helper,target,second,empty,plan,events,world,run:()=>create(world).execute(actor,plan)};
}
const tail=(create,name,phase)=>{const f=fixture(create,name,{phase});f.run();return[f.plan.field34,f.events];};
test('Plan63 painted turns to rand2(+/-50..70), retries close headings and finishes signed tails',()=>{
 let f=fixture(createNativePlanPainted,'Painted',{owner:(a,slot)=>slot===0x374?30:0});f.run();assert.deepEqual(f.events,[['actor',0x374,'actor'],['m',0x68,'plan',4]]);
 f=fixture(createNativePlanPainted,'Painted',{draws:[3],owner:(a,slot)=>slot===0x374?10:0});f.run();assert.deepEqual(f.events,[['actor',0x374,'actor'],['actor',0x65c,53],['actor',0x6c0,'target']]);
 f=fixture(createNativePlanPainted,'Painted',{owner:(a,slot)=>slot===0x374?-10:0});f.run();assert.deepEqual(f.events.slice(1),[['actor',0x65c,-70],['actor',0x6c0,'target']]);
 f=fixture(createNativePlanPainted,'Painted',{owner:(a,slot,args,plan)=>{if(slot===0x374)return 10;if(slot===0x65c)plan.field4=8;return 0;}});f.run();assert.equal(f.events.at(-1)[1],0x65c);
 for(const [count,expected] of[[11,[['m',0x58]]],[10,[['m',0x68,'plan',0]]]]){f=fixture(createNativePlanPainted,'Painted',{phase:3});f.plan.field40=count;f.run();assert.deepEqual(f.events,expected);}
 f=fixture(createNativePlanPainted,'Painted',{phase:4});f.run();assert.deepEqual(f.events,[['actor',0x644,'target']]);
 f=fixture(createNativePlanPainted,'Painted',{phase:8});f.run();assert.deepEqual(f.events,[['m',0xc],['actor',0x8a8,'target','empty',1,0],['m',0x54]]);
 assert.deepEqual(tail(createNativePlanPainted,'Painted',6),[5,[['m',0x50,'plan']]]);assert.deepEqual(tail(createNativePlanPainted,'Painted',7),[1,[['m',0x58]]]);assert.deepEqual(tail(createNativePlanPainted,'Painted',-1),[1,[]]);
 f=fixture(createNativePlanPainted,'Painted',{status:0,phase:1});f.run();assert.equal(f.plan.field34,1);assert.deepEqual(f.events,[]);
});
test('Plan85 sniffSprite approaches, sniffs action418, rolls 80/20 and checks the holder on phase%4==1',()=>{
 let f=fixture(createNativePlanSniffSprite,'SniffSprite');f.plan.field14=f.empty;f.run();assert.deepEqual(f.events,[['m',0x58]]);
 f=fixture(createNativePlanSniffSprite,'SniffSprite');f.run();assert.deepEqual(f.events,[['actor',0x740],['actor',0x6b8,'target']]);const s=f.actor.execution;assert.deepEqual([s.field3d5c,s.field3d68,s.field3d84,s.flag3d71,s.field3d6c],[50,32,5,0,2]);
 f=fixture(createNativePlanSniffSprite,'SniffSprite',{phase:4});f.run();assert.deepEqual(f.events,[['actor',0x6e0,418,0,'target','second',1]]);
 f=fixture(createNativePlanSniffSprite,'SniffSprite',{phase:6,draws:[79]});f.run();assert.deepEqual(f.events,[['m',0x68,'plan',12]]);
 f=fixture(createNativePlanSniffSprite,'SniffSprite',{phase:6,draws:[80]});f.run();assert.deepEqual(f.events,[['m',0x50,'plan']]);
 for(const empty of[false,true]){f=fixture(createNativePlanSniffSprite,'SniffSprite',{phase:8});if(empty)f.plan.field14=f.empty;f.run();assert.deepEqual(f.events,[['actor',0x740],['actor',0x3ac],['actor',0x6b8,empty?'helper':'target']]);assert.deepEqual([f.actor.execution.field3d84,f.actor.execution.field3d78,f.actor.execution.flag3d74,f.plan.field4c],[4,-1,1,0]);}
 f=fixture(createNativePlanSniffSprite,'SniffSprite',{phase:10});f.plan.field3c=14;f.run();assert.deepEqual(f.events,[['m',0x68,'plan',8]]);
 for(const [draw,expected] of[[19,[['m',0x68,'plan',8]]],[20,[['m',0x50,'plan']]]]){f=fixture(createNativePlanSniffSprite,'SniffSprite',{phase:10,draws:[draw]});f.plan.field3c=15;f.run();assert.deepEqual(f.events,expected);}
 for(const [holder,shy,fail] of[[0,0,false],['actor',0,false],['other',0,true],[0,1,true]]){f=fixture(createNativePlanSniffSprite,'SniffSprite',{phase:1,owner:(a,slot)=>slot===0x33c?(holder==='actor'?f.actor:holder==='other'?{}:0):slot===0x358?shy:0});f.run();assert.equal(f.events.some(e=>e[0]==='m'&&e[1]===0x58),fail);}
});
test('Plan95 sunYourself walks to a random point of Area+b0(7) and plays actions1/424',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),rects=heap.hostServices.allocateNativePetConstruction(32),d=new DataView(heap.bytes(rects).buffer,heap.bytes(rects).byteOffset,32);[[10,20,30,40],[100,200,300,400]].flat().forEach((v,i)=>d.setInt32(i*4,v,true));
 let f=fixture(createNativePlanSunYourself,'SunYourself',{draws:[1,5,7]});f.world.invokeNativeSunYourselfWorldVirtual=(a,t,slot,index)=>{assert.equal(index,7);return{field0:rects,field4:2,field2c:null};};f.world.global66a820={field0:{}};f.run();
 const s=f.actor.execution;assert.deepEqual([s.field4b78,s.field4b7c,s.field4b80,s.field4b84],[100,200,300,400]);assert.deepEqual([f.plan.field70,f.plan.field74],[105,207]);assert.deepEqual(f.events,[['actor',0x740],['actor',0x6b4,105,207]]);assert.deepEqual([s.field3d60,s.field3d64],[-64,64]);
 f=fixture(createNativePlanSunYourself,'SunYourself');f.world.invokeNativeSunYourselfWorldVirtual=()=>({field0:rects,field4:0,field2c:null});f.world.global66a820={field0:{}};f.run();assert.deepEqual(f.events,[['m',0x58]]);
 for(const [phase,action] of[[4,1],[8,424]]){f=fixture(createNativePlanSunYourself,'SunYourself',{phase});f.plan.field4c=9;f.run();assert.equal(f.plan.field4c,0);assert.deepEqual(f.events,[['actor',0x6e0,action,0,'target','second',1]]);}
 f=fixture(createNativePlanSunYourself,'SunYourself',{phase:12});f.run();assert.deepEqual(f.events,[['m',0xc],['actor',0x8a8,'target','empty',1,0],['m',0x54]]);
});
test('Plan18 climbWall snapshots the view, picks mode 490a30(2,1,5), queries Pet+74c and enters the wall',()=>{
 let f=fixture(createNativePlanClimbWall,'ClimbWall',{status:0,phase:2,draws:[1]});f.run();assert.deepEqual([f.plan.field90,f.plan.field94,f.plan.field98,f.plan.field9c,f.plan.fieldbc],[0,0,640,480,1]);
 f=fixture(createNativePlanClimbWall,'ClimbWall',{status:0});f.plan.field28=1;f.run();assert.deepEqual(f.events,[['m',0x68,'plan',4]]);
 f=fixture(createNativePlanClimbWall,'ClimbWall',{draws:[0],owner:(a,slot,args)=>{if(slot===0x74c){assert.equal(args[0],5);assert.equal(args[1],1);assert.equal(args[5].fieldc,null);args[2].field0=11;args[2].field4=22;args[3].field0=-128;args[4].field0=0;return 1;}return 0;}});f.plan.fieldbc=5;f.run();
 assert.equal(f.plan.fieldbc,1);assert.deepEqual(f.events.slice(1),[['actor',0x740],['actor',0x6b4,11,22]]);assert.deepEqual([f.actor.execution.field3d60,f.actor.execution.field3d64,f.actor.execution.flag3d70],[-128,0,1]);
 f=fixture(createNativePlanClimbWall,'ClimbWall');f.plan.fieldbc=2;f.run();assert.deepEqual(f.events.at(-1),['m',0x58]);
 for(const [mode,expected] of[[1,['actor',0x6a0]],[0,['actor',0x6a4,2,0]]]){f=fixture(createNativePlanClimbWall,'ClimbWall',{phase:4});f.plan.field28=mode;f.plan.fieldbc=2;f.run();assert.deepEqual(f.events,[expected]);}
 f=fixture(createNativePlanClimbWall,'ClimbWall',{phase:1});Object.assign(f.plan,{field90:0,field94:0,field98:640,field9c:480});f.run();assert.deepEqual(f.events,[]);
 f=fixture(createNativePlanClimbWall,'ClimbWall',{phase:1});Object.assign(f.plan,{field90:0,field94:0,field98:600,field9c:480});f.run();assert.deepEqual(f.events,[['m',0x58]]);
});
test('Pet+6a0 picks the 524570 wall mode at a view edge and stores it before state43',()=>{
 const stop={nativeCode:1},f=fixture(createNativePlanClimbWall,'ClimbWall',{draws:[10]}),calls=[];delete f.world.invokeNativeClimbWallPlanVirtual;
 f.world.invokeNativeFollowPlanOwnerVirtual=(a,t,slot,...args)=>{calls.push(slot);if(slot===0x318)return{field0:30,field4:200};if(slot===0x374)return 70;if(slot===0x84)throw stop;return 0;};
 f.world.invokeUnknownNativeStateTargetVirtual=(a,slot,...args)=>{calls.push(['helper',slot,args[1],args[2]]);};
 assert.throws(()=>createNativePlanClimbWall(f.world).ownerVirtual(f.actor,f.actor.execution.field0,0x6a0),e=>e===stop);
 assert.deepEqual(calls,[0x318,0x374,['helper',0x38,0,40],0x84]);assert.deepEqual([f.actor.execution.field4958,f.actor.execution.flag4b88],[1,1]);
});
test('Plan74 runAround uses the view (+28==36) or Area+b0(4), alternates sides and plays action125',()=>{
 let f=fixture(createNativePlanRunAround,'RunAround',{draws:[1]});f.plan.field28=36;f.run();const s=f.actor.execution;
 assert.deepEqual(f.events,[['helper',0x38,{},320,1480],['m',0x68,'plan',4]]);assert.deepEqual([s.field4b78,s.field4b7c,s.field4b80,s.field4b84,f.plan.field70],[50,430,590,455,590]);
 f=fixture(createNativePlanRunAround,'RunAround');f.world.invokeNativeRunAroundWorldVirtual=(a,t,slot,index)=>{assert.equal(index,4);return{field4:0,field2c:null};};f.world.global66a820={field0:{}};f.run();assert.deepEqual(f.events,[['m',0x58]]);
 f=fixture(createNativePlanRunAround,'RunAround',{phase:4,draws:[0]});Object.assign(f.actor.execution,{field4b78:5,field4b80:9,field4b7c:1,field4b84:3});f.plan.field70=5;f.run();assert.deepEqual([f.plan.field70,f.plan.field74,f.actor.execution.field3d5c,f.actor.execution.flag3d72],[9,1,40,1]);assert.deepEqual(f.events,[['actor',0x740],['actor',0x6b4,9,1]]);
 f=fixture(createNativePlanRunAround,'RunAround',{phase:5});f.plan.field28=36;f.run();assert.deepEqual(f.events,[['actor',0x6c0,'helper']]);
 f=fixture(createNativePlanRunAround,'RunAround',{phase:6,draws:[0]});f.plan.field28=36;f.plan.field3c=3;f.run();assert.deepEqual(f.events,[['m',0x68,'plan',4]]);
 f=fixture(createNativePlanRunAround,'RunAround',{phase:6,draws:[0,49],owner:(a,slot)=>slot===0x18c?1:0});f.plan.field28=36;f.plan.field3c=9;f.run();assert.deepEqual(f.events,[['actor',0x18c,1],['m',0x68,'plan',12]]);
 f=fixture(createNativePlanRunAround,'RunAround',{phase:6,draws:[50]});f.plan.field3c=15;f.run();assert.deepEqual(f.events,[['m',0x50,'plan']]);
 f=fixture(createNativePlanRunAround,'RunAround',{phase:12});f.run();assert.deepEqual(f.events,[['actor',0x6d8,125,1,'target','second']]);
 f=fixture(createNativePlanRunAround,'RunAround',{phase:14});f.run();assert.deepEqual(f.events,[['m',0x68,'plan',8]]);
});
test('Pet+6d8 4f4dc0 stores the flag before +84(0,5)',()=>{
 const stop={nativeCode:1},f=fixture(createNativePlanRunAround,'RunAround');delete f.world.invokeNativeRunAroundPlanVirtual;
 f.world.invokeNativeFollowPlanOwnerVirtual=(a,t,slot,...args)=>{if(slot===0x84){assert.deepEqual(args,[0,5]);assert.equal(f.actor.execution.flag4b88,1);throw stop;}return 0;};
 assert.throws(()=>createNativePlanRunAround(f.world).ownerVirtual(f.actor,f.actor.execution.field0,0x6d8,125,0x101,f.target,f.second),e=>e===stop);
});

test('the run-around plan issues locomotion targets in both side wings of the native room',()=>{
 const f=fixture(createNativePlanRunAround,'RunAround');
 f.world.getShell=()=>({field2ac:{left:-171,top:0,right:1195,bottom:768}});
 f.plan.field28=36;f.run();f.plan.field38=4;
 f.run();f.run();
 const targets=f.events.filter(e=>e[1]===0x6b4).map(e=>e[2]).sort((a,b)=>a-b);
 assert.deepEqual(targets,[-121,1145]);
});
