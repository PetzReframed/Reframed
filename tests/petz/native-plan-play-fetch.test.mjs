import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePlanPlayFetch} from '../../web/petz/native-plan-play-fetch.js';
// Plan65 playFetch 563500..564653: owner and manager virtuals are hooked so the
// original call order, plan stores, rolls and signed phase tails are observable.
function fixture(phase,options={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution,events=[],heads=new Map();
 const sprite=(name,table=0x5b92d8)=>{const x={name,field130:{field4:0},execution:{field0:{address:table}}},h={};h.field4=h;h.field8=h;heads.set(x,h);return x;};
 const target=sprite('target'),partner=options.cursorPartner?sprite('cursor',0x5b9e98):sprite('partner'),empty=sprite('empty'),goalTarget=sprite('goal');
 s.field0={address:0x5b88c0};s.field3d50={field0:{address:1}};s.field3e04=40;s.field3d8c=options.lead??-1;s.field302c=options.current??0;
 const plan={field4:65,field34:1,field38:phase,field14:target,field24:partner,field3c:options.counter??0,field58:options.tries??0,flag6d:options.flag6d??0,field70:0,field74:0,field80:1,field84:2,field88:3,field8c:4};
 const owner=options.owner??(()=>0),randoms=[...(options.randoms??[])];
 const world={global66acf8:empty,global66a338:options.cursorPartner?partner:sprite('cursorSprite',0x5b9e98),resolveReferenceLinkHead:x=>heads.get(x),
  getShell:()=>({field30:options.shell30??0,field2ac:options.left??0,field2b0:0,field2b4:options.right??640,field2b8:480}),
  nextRandom:()=>randoms.length?randoms.shift():options.random??0,
  invokeNativePlayFetchPlanVirtual(a,t,slot,...args){const who=a===actor?'own':a===target?'target':a===partner?'partner':'other';events.push([who,slot,...args]);return owner(who,slot,...args);},
  invokeNativePlayFetchPlanManagerVirtual(m,t,slot,...args){events.push(['m',slot,...args]);if(slot===0xc)return{field14:goalTarget};}};
 return{heap,actor,s,events,plan,target,partner,empty,goalTarget,world,api:createNativePlanPlayFetch(world),run(){this.api.execute(actor,plan);}};
}
const last=f=>f.events.at(-1),slots=f=>f.events.map(e=>e[1]);
const point=(x,y)=>(who,slot,...args)=>{if(slot===0x318){args[0].field0=x;args[0].field4=y;return args[0];}return 0;};
test('status0 fails without a target or on a full +18c(8); otherwise rolls +6d, looks, and jumps to12 when +334 rejects',()=>{
 const a=fixture(0);a.plan.field34=0;a.plan.field14=null;a.run();assert.deepEqual(a.events,[['m',0x58]]);assert.equal(a.plan.field34,1);
 const b=fixture(0,{owner:(who,slot)=>who==='target'&&slot===0x18c?100:0});b.plan.field34=0;b.run();assert.deepEqual(b.events,[['target',0x18c,8],['m',0x58]]);
 for(const [random,cat,flag] of[[0,1,1],[0,0,0],[396,1,0]]){
  const f=fixture(0,{random,owner:(who,slot)=>who==='own'&&slot===0x18c?cat:0});f.plan.field34=0;f.run();
  assert.equal(f.plan.flag6d,flag);assert.deepEqual(f.events.slice(-2),[['own',0x334,f.target,f.partner],['m',0x68,f.plan,12]]);
  assert.equal(f.events.filter(e=>e[0]==='own'&&e[1]===0x18c).length,random<396?1:0);
 }
});
test('phase0 jumps to20 for a held target, otherwise doubles +3e04 into +3d5c and approaches with action93',()=>{
 const a=fixture(0,{owner:(who,slot)=>slot===0x36c?1:0});a.run();assert.deepEqual(last(a),['m',0x68,a.plan,20]);
 const f=fixture(0);f.run();assert.deepEqual(f.events,[['own',0x36c,f.target],['own',0x740],['own',0x6b8,f.target],['own',0x8b8,0x5d]]);assert.equal(f.s.field3d5c,80);
});
test('phase4 throw action is 0x25a without shell+30, else 0x1d2/0x1d3 by Pet+488',()=>{
 for(const [shell30,young,action] of[[0,1,0x25a],[1,1,0x1d2],[1,0,0x1d3]]){
  const f=fixture(4,{shell30,owner:(who,slot)=>slot===0x488?young:0});f.plan.field4c=9;f.run();
  assert.equal(f.plan.field4c,0);assert.deepEqual(f.events.find(e=>e[1]===0x6e0),['own',0x6e0,action,1,f.target,f.partner,1]);
 }
});
test('phase5 compares +540 as a byte, re-asks +334 and stands for phase8 only above100',()=>{
 const a=fixture(5,{owner:(who,slot)=>slot===0x540?0x100:0});a.run();assert.deepEqual(last(a),['m',0x68,a.plan,0]);
 const byte=fixture(5,{owner:(who,slot)=>slot===0x540?0x101:0});byte.run();assert.deepEqual(byte.events.slice(-2),[['own',0x84,1,5],['m',0x68,byte.plan,12]]);
 const b=fixture(5,{owner:(who,slot)=>slot===0x540?1:0});b.run();assert.deepEqual(b.events.slice(-2),[['own',0x84,1,5],['m',0x68,b.plan,12]]);
 const c=fixture(5,{owner:(who,slot)=>slot===0x540||slot===0x334||slot===0x18c?1:slot===0x324?101:0});c.run();
 assert.deepEqual(slots(c),[0x540,0x334,0x334,0x18c,0x324,0x84,0x68]);
});
test('phase13 follows a lead to16, stands to20 on +32c, and resets locomotion below +324 5',()=>{
 const a=fixture(13,{lead:83});a.run();assert.deepEqual(a.events,[['m',0x68,a.plan,16]]);
 const b=fixture(13,{owner:(who,slot)=>slot===0x32c?1:0});b.run();assert.deepEqual(b.events.slice(-2),[['own',0x84,1,5],['m',0x68,b.plan,20]]);
 const c=fixture(13,{owner:(who,slot)=>slot===0x324?4:0});c.run();assert.deepEqual([c.s.field3d84,c.s.field3d78],[0,5]);assert.deepEqual(last(c),['own',0x358,c.target]);
});
test('phase14 picks 0x30 or 0x4c by +398; phase16 hands off through +6fc with the lead',()=>{
 for(const [can,next] of[[1,0x30],[0,0x4c]]){const f=fixture(14,{owner:(who,slot)=>slot===0x398?can:0});f.run();assert.deepEqual(last(f),['m',0x68,f.plan,next]);}
 const g=fixture(16,{lead:7});g.run();assert.deepEqual(g.events,[['own',0x744],['own',0x6fc,g.target,7]]);
});
test('phase26 releases after the +410 chance once the counter passes15, else snapshots both points for +6d',()=>{
 const a=fixture(26,{counter:16,owner:(who,slot)=>slot===0x410?50:0});a.run();assert.deepEqual(a.events.slice(-3),[['m',0xc],['own',0x8a8,a.goalTarget,a.empty,1,0],['m',0x54]]);
 const b=fixture(26,{flag6d:1,owner:point(10,20)});b.run();assert.deepEqual([b.plan.field80,b.plan.field84,b.plan.field88,b.plan.field8c],[10,20,10,20]);assert.deepEqual(last(b),['m',0x68,b.plan,32]);
 const c=fixture(26,{tries:5});c.run();assert.equal(c.plan.field58,0);
});
test('phase29 checks the moved target, its holder and the holder current plan via +378',()=>{
 const moved=(holder,plan44,accept=1)=>(who,slot,...args)=>{if(slot===0x318){args[0].field0=100;args[0].field4=0;return args[0];}if(slot===0x33c)return holder;if(slot===0x26c)return accept;if(slot===0x378){args[2].field0=plan44;return;}return 0;};
 const a=fixture(29,{owner:moved(null,0)});a.run();assert.deepEqual(last(a),['m',0x68,a.plan,12]);
 const holder={execution:{field0:{address:0x5b92d8}}};
 const b=fixture(29,{owner:moved(holder,0x41)});b.run();assert.deepEqual(last(b),['own',0x358,b.target]);
 const c=fixture(29,{owner:moved(holder,0x40)});c.run();assert.deepEqual(last(c),['m',0x58]);
 const d=fixture(29,{owner:moved(holder,0x41,0)});d.run();assert.deepEqual(last(d),['m',0x58]);
 const e=fixture(29,{owner:point(10,0)});e.run();assert.deepEqual(last(e),['own',0x358,e.target]);
});
test('phase30 posts event24 to a pet partner, retries to28 below two, then uses the +410(2,25,75) chance',()=>{
 const a=fixture(30,{owner:(who,slot)=>slot===0x26c?1:0});a.run();assert.deepEqual(a.events.slice(0,2),[['own',0x26c,a.partner],['partner',0x790,0x18,a.empty,a.actor]]);assert.deepEqual(last(a),['m',0x68,a.plan,28]);
 const b=fixture(30,{tries:1,owner:(who,slot)=>slot===0x410?50:0});b.run();assert.deepEqual(last(b),['m',0x68,b.plan,0x48]);
 const c=fixture(30,{tries:1,random:396,owner:(who,slot)=>slot===0x410?50:0});c.run();assert.deepEqual(last(c),['m',0x68,c.plan,28]);
});
test('phase33 restarts on a moved target, settles on the partner snapshot, otherwise picks36 or40',()=>{
 const a=fixture(33,{owner:point(9,9)});a.run();assert.deepEqual(a.events.slice(-2),[['own',0x84,1,5],['m',0x68,a.plan,0]]);
 const settled=fixture(33,{owner:(who,slot,...args)=>{if(slot===0x318){const p=args[1]===undefined?null:args[1];const [x,y]=args[1]?.name==='partner'?[3,4]:[1,2];args[0].field0=x;args[0].field4=y;return args[0];}return 0;}});settled.run();assert.deepEqual(last(settled),['m',0x68,settled.plan,0x48]);
 const far=fixture(33,{owner:(who,slot,...args)=>{if(slot===0x318){const [x,y]=args[1]?.name==='partner'?[5,5]:[1,2];args[0].field0=x;args[0].field4=y;return args[0];}if(slot===0x314)return 10;return 0;}});far.run();assert.deepEqual(far.events.slice(-2),[['own',0x84,1,5],['m',0x68,far.plan,0x24]]);
 const held=fixture(33,{owner:(who,slot,...args)=>{if(slot===0x36c)return 1;if(slot===0x318){args[0].field0=5;args[0].field4=5;return args[0];}if(slot===0x314)return 10;return 0;}});held.run();assert.deepEqual(last(held),['m',0x68,held.plan,0x28]);
});
test('phase56 walks to rand2 inside the inset view, or its centre when the inset inverts, then looks',()=>{
 const a=fixture(56,{owner:point(0,100),randoms:[4*5]});a.run();assert.deepEqual(a.events.find(e=>e[1]===0x6b4),['own',0x6b4,85,140]);assert.deepEqual(last(a).slice(0,2),['own',0x6c0]);assert.deepEqual([a.s.flag3d72,a.s.flag3d71],[1,0]);
 const b=fixture(56,{left:100,right:150,owner:point(0,0)});b.run();assert.deepEqual(b.events.find(e=>e[1]===0x6b4),['own',0x6b4,125,40]);
});
test('phase61 stands to64 when the matching action plays, else jumps to56 outside the vertical band',()=>{
 const pts=(own,tgt)=>(who,slot,...args)=>{if(slot===0x324)return 1;if(slot===0x318){const [x,y]=args[1]?.name==='target'?tgt:own;args[0].field0=x;args[0].field4=y;return args[0];}if(slot===0x18c)return 1;if(slot===0x8b4)return 7;return 0;};
 const a=fixture(61,{current:7,owner:pts([0,50],[10,0])});a.run();assert.deepEqual(a.events.slice(-2),[['own',0x84,1,5],['m',0x68,a.plan,0x40]]);
 const b=fixture(61,{current:5,owner:pts([0,10],[10,0])});b.run();assert.deepEqual(last(b),['m',0x68,b.plan,0x38]);
 const c=fixture(61,{owner:(who,slot)=>slot===0x324?0:0});c.run();assert.deepEqual(c.events.slice(-2),[['own',0x84,1,5],['m',0x68,c.plan,12]]);
});
test('phase64 reads two +97c history points and leads through seven-argument +3dc before +6fc(0x39)',()=>{
 const f=fixture(64,{owner:(who,slot,...args)=>{if(slot===0x97c){args[0].field0=args[2]?10:20;args[0].field4=args[2]?11:21;return args[0];}if(slot===0x3dc){args[0].field0=99;args[0].field4=98;return args[0];}return 0;}});f.run();
 assert.deepEqual(f.events.map(e=>e[1]),[0x744,0x97c,0x97c,0x3dc,0x6fc]);assert.deepEqual(f.events[3].slice(3),[7,20,21,10,11]);assert.deepEqual([f.s.field3cc4,f.s.field3cc8],[99,98]);assert.deepEqual(last(f),['own',0x6fc,f.target,0x39]);
});
test('jump-only phases, release phase72 and the signed tail',()=>{
 for(const [phase,next] of[[10,0],[19,0],[39,0],[55,0],[46,20],[54,20],[62,60],[67,68],[70,56]]){const f=fixture(phase);f.run();assert.deepEqual(last(f),['m',0x68,f.plan,next]);}
 const r=fixture(72);r.run();assert.deepEqual(r.events,[['m',0xc],['own',0x8a8,r.goalTarget,r.empty,1,0],['m',0x54]]);
 const two=fixture(66,{counter:16,random:396,owner:(who,slot)=>slot===0x410?50:0});two.run();assert.deepEqual(last(two),['m',0x68,two.plan,20]);
 const tail2=fixture(18);tail2.run();assert.deepEqual(tail2.events,[['m',0x50,tail2.plan]]);assert.equal(tail2.plan.field34,5);
 const negative=fixture(-1);negative.run();assert.deepEqual(negative.events,[]);
 const tail3=fixture(3);tail3.run();assert.deepEqual(tail3.events,[['m',0x58]]);
 const unknown=fixture(0x55);unknown.run();assert.deepEqual(unknown.events,[['own',0x358,unknown.target]]);
 const moved=fixture(44,{owner:(who,slot)=>{if(slot===0x720)moved.plan.field4=1;return 0;}});moved.run();assert.deepEqual(slots(moved),[0x720]);
});
test('Pet+378 copies the holder current goal fields through four out pointers',()=>{
 const holder={execution:{field0:{address:0x5b92d8},field3d50:{field0:{address:2}}}};
 const world={invokeNativePlayFetchPlanManagerVirtual:(m,t,slot)=>{assert.equal(m,holder.execution.field3d50);assert.equal(slot,0xc);return{field4:3,field44:0x41,field54:5,field64:6};}};
 const outs=[{},{},{},{}],actor={execution:{field0:{address:0x5b88c0}}};createNativePlanPlayFetch(world).ownerVirtual(actor,actor.execution.field0,0x378,holder,...outs);
 assert.deepEqual(outs.map(o=>o.field0),[3,0x41,5,6]);
});
