import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanSprayed} from '../../web/petz/native-plan-sprayed.js';
import {createNativePlanWatchClouds} from '../../web/petz/native-plan-watch-clouds.js';
import {createNativePlanSuckleSprite} from '../../web/petz/native-plan-suckle-sprite.js';
import {createNativePlanRollOnGround} from '../../web/petz/native-plan-roll-on-ground.js';
import {createNativePlanFierceInfant} from '../../web/petz/native-plan-fierce-infant.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
// Plans88/108/94/73/28 with hooked owner/manager virtuals: phase order, tail
// completion and the retained native quirks of each body.
function fixture(kind,{plan:fields={},returns={},heap=false}={}){
 const events=[],empty={execution:{field0:{address:0x5bbe20}}},target={execution:{field0:{address:0x5b92d8}}},peer={execution:{field0:{address:0x5b92d8},flag3e0c:0,field3d50:{field0:{address:0x5bf1ec}}}};
 let actor;if(heap){const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});actor=createNativeActorStorage(h,h.hostServices.allocateNativePetConstruction(0x4be4),'pet');actor.heap=h;}else actor={execution:{}};
 const s=actor.execution;s.field0={address:0x5b88c0};s.field3d50={field0:{address:0x5bf1ec}};s.field3e04=10;s.field4aec={execution:{field0:{address:0x5b9d00}}};
 const plan={field4:kind.id,field14:target,field24:peer,field28:0,field2c:0,field34:1,field38:0,field40:0,...fields};
 const label=x=>x===target?'T':x===peer?'P':x===empty?'E':x===actor?'A':x===plan?'plan':typeof x==='object'&&x!==null?'out':x;
 const world={global66acf8:empty,nextRandom:()=>returns.random??0,
  [`invokeNative${kind.name}PlanVirtual`]:(a,t,slot,...args)=>{events.push([a===actor?'own':label(a),slot,...args.map(label)]);if(returns[slot]!==undefined)return typeof returns[slot]==='function'?returns[slot](...args):returns[slot];if(slot===0x318||slot===0xf8){args[0].field0=11;args[0].field4=22;return args[0];}return 0;},
  [`invokeNative${kind.name}PlanManagerVirtual`]:(m,t,slot,...args)=>{events.push(['m',slot,...args.map(label)]);if(slot===0xc)return returns.goal??{field14:target,field38:5,field44:kind.id,field78:0};}};
 return{actor,s,plan,target,peer,empty,events,world,run:()=>kind.create(world).execute(actor,plan)};
}
const kinds={sprayed:{id:88,name:'Sprayed',create:createNativePlanSprayed},clouds:{id:108,name:'WatchClouds',create:createNativePlanWatchClouds},suckle:{id:94,name:'SuckleSprite',create:createNativePlanSuckleSprite},roll:{id:73,name:'RollOnGround',create:createNativePlanRollOnGround},fierce:{id:28,name:'FierceInfant',create:createNativePlanFierceInfant}};

test('sprayed entry sets +3e35 only for attitude37 state2, phase0 enters +648 and tail2 finishes',()=>{
 for(const [bits,flag]of[[4,1],[2,0],[-1,0]]){const f=fixture(kinds.sprayed,{plan:{field34:0,field38:2,field28:7,field2c:3}});f.world.readNativeSprayedAttitude5303e0=(p,index,value)=>{assert.equal(index,37);value.field4=bits;};f.run();assert.equal(f.s.flag3e35,flag);assert.equal(f.plan.field34,5);assert.deepEqual(f.events.map(e=>e[1]),[0x2ec,0x50]);}
 const f=fixture(kinds.sprayed,{plan:{field38:0,field28:7,field2c:3}});f.run();assert.deepEqual(f.events,[['own',0x648,'T',7,1]]);
 const g=fixture(kinds.sprayed,{plan:{field38:4}});g.run();assert.deepEqual(g.events,[['m',0xc],['own',0x8a8,'T','E',1,0],['m',0x54]]);
});
test('watchClouds fails without Area permission6 and otherwise walks to the jittered view centre at floor+30',()=>{
 const scene={field0:{address:0x5b590c}},shell={field2ac:{left:100,top:0,right:500,bottom:480}};
 const none=fixture(kinds.clouds);none.world.global66a820=scene;none.world.invokeNativeWatchCloudsPlanWorldVirtual=(a,t,slot,...args)=>slot===0xb0?{field2c:null,field4:0}:0;none.run();assert.deepEqual(none.events,[['m',0x58]]);
 const f=fixture(kinds.clouds,{returns:{random:0}});f.world.global66a820=scene;f.world.getShell=()=>shell;f.world.invokeNativeWatchCloudsPlanWorldVirtual=(a,t,slot,...args)=>{if(slot===0xb0){assert.equal(args[0],6);return{field2c:null,field4:2};}if(slot===0xbc){assert.equal(args[0].field0,f.plan.field70);return 200;}};
 f.run();assert.equal(f.plan.field70,100);assert.equal(f.plan.field74,230);assert.deepEqual(f.events,[['own',0x740],['own',0x6b4,100,230]]);assert.deepEqual([f.s.field3d60,f.s.field3d64],[100,-100]);
 const g=fixture(kinds.clouds,{plan:{field38:4}});g.run();assert.deepEqual(g.events,[['own',0x3ac],['own',0x6e0,425,0,'T','P',1]]);
});
test('suckleSprite infants jump to20; phase5 takes the +304 buffer-address tail and phase6/22 jump',()=>{
 const infant=fixture(kinds.suckle,{plan:{field34:0},returns:{0x47c:1},heap:true});infant.run();assert.deepEqual(infant.events,[['own',0x47c],['m',0x68,'plan',20]]);assert.equal(infant.actor.heap.stackDiagnostics().frames,0);
 const f=fixture(kinds.suckle,{plan:{field38:5},returns:{0x330:1,0x540:1,0x304:0x66b488},heap:true});f.run();assert.deepEqual(f.events.map(e=>e[1]),[0x330,0x540,0x304,0x358]);assert.deepEqual(f.events[2],['T',0x304,'A']);
 const g=fixture(kinds.suckle,{plan:{field38:5},returns:{0x330:1,0x540:1,0x304:3,0x424:1,0x728:7},heap:true});g.run();assert.deepEqual(g.events.slice(-2),[['own',0x728,null],['m',0x68,'plan',8]]);
 for(const [phase,next]of[[6,4],[22,20]]){const h=fixture(kinds.suckle,{plan:{field38:phase},heap:true});h.run();assert.deepEqual(h.events,[['m',0x68,'plan',next]]);}
 const k=fixture(kinds.suckle,{plan:{field38:10},returns:{0x72c:95,0x47c:0},heap:true});k.run();assert.deepEqual(k.events,[['own',0x72c,'A',1],['own',0x47c],['m',0x50,'plan']]);assert.equal(k.plan.field34,5);
});
test('rollOnGround copies a random permission8 rectangle into +4b78..+4b84 before rand2 walking',()=>{
 const rects=[{field0:10,field4:20,field8:10,fieldc:20},{field0:50,field4:60,field8:50,fieldc:60}];
 const f=fixture(kinds.roll,{returns:{random:4}});f.world.global66a820={field0:{address:0x5b590c}};f.world.invokeNativeRollOnGroundPlanWorldVirtual=(a,t,slot,index)=>{assert.equal(index,8);return{field0:rects,field2c:null,field4:2};};
 f.run();assert.deepEqual([f.s.field4b78,f.s.field4b7c,f.s.field4b80,f.s.field4b84],[50,60,50,60]);assert.deepEqual(f.events,[['own',0x740],['own',0x6b4,50,60]]);
 const g=fixture(kinds.roll,{plan:{field38:4}});g.run();assert.deepEqual(g.events,[['own',0x6e0,426,0,'T','P',1]]);
});
test('fierceInfant non-initiators jump to52; phase57 joins the partner at36; tail1 checks the partner goal',()=>{
 const f=fixture(kinds.fierce,{plan:{field34:0,field28:0},heap:true});f.run();assert.deepEqual(f.events,[['m',0x68,'plan',52]]);assert.equal(f.actor.heap.stackDiagnostics().frames,0);
 const g=fixture(kinds.fierce,{plan:{field38:57},returns:{goal:{field14:null,field44:28,field78:36}},heap:true});g.run();assert.deepEqual(g.events.slice(-2),[['own',0x84,0,5],['m',0x68,'plan',36]]);
 const h=fixture(kinds.fierce,{plan:{field38:1},returns:{goal:{field14:null,field44:27,field78:0}},heap:true});h.run();assert.deepEqual(h.events.map(e=>e[1]),[0xc,0x358,0x330,0xc,0x58]);
 const k=fixture(kinds.fierce,{plan:{field38:36},heap:true});k.run();assert.deepEqual(k.events[0],['own',0x6e4,351,352,0,'P']);
 const j=fixture(kinds.fierce,{plan:{field38:32},returns:{0xe8:9,0x374:1},heap:true});j.run();assert.deepEqual(j.events.filter(e=>[0xe8,0xf8,0x38].includes(e[1])),[['P',0xe8,16],['P',0xf8,'out',9],['out',0x38,'out',26,22]]);assert.equal(j.s.field3c80,40);
});
test('fierceInfant initiators insert Goal27 with two self references and the current priority into the partner',()=>{
 const f=fixture(kinds.fierce,{plan:{field34:0,field28:1,field38:2},returns:{goal:{field14:null,field38:61,field44:28,field78:0}},heap:true}),heads=new Map(),inserted=[];
 f.actor.field130={field4:0};f.world.resolveReferenceLinkHead=a=>{if(!heads.has(a)){const h={};h.field4=h;h.field8=h;heads.set(a,h);}return heads.get(a);};
 const base=f.world.invokeNativeFierceInfantPlanManagerVirtual;f.world.invokeNativeFierceInfantPlanManagerVirtual=(m,t,slot,...args)=>{if(slot===0x10){const token=args[0];inserted.push([m===f.peer.execution.field3d50,token.field4,token.field38,token.field14===f.actor,token.field24===f.actor]);}return base(m,t,slot,...args);};
 f.run();
 assert.deepEqual(inserted,[[true,27,61,true,true]]);assert.deepEqual(f.events.slice(-1),[['m',0x68,'plan',0]]);assert.equal(f.actor.heap.stackDiagnostics().frames,0);
 const head=heads.get(f.actor);assert.equal(head.field4,head);
});
test('suckleSprite default Pet+304 (56dd20) yields the numeric 66b488 buffer address the >=20 test compares',()=>{
 const target={execution:{field0:{address:0x5b88c0}}},api=createNativePlanSuckleSprite({});
 const value=(api.ownerVirtual??api.owner)(target,target.execution.field0,0x304,{});assert.equal(value,0x66b488);assert.ok(value>=20);
});
