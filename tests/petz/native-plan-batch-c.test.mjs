import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePlanGoToOpenFullscreenArea} from '../../web/petz/native-plan-go-to-open-fullscreen-area.js';
import {createNativePlanDefendToy} from '../../web/petz/native-plan-defend-toy.js';
import {createNativePlanScarePet} from '../../web/petz/native-plan-scare-pet.js';
// Plans 33 goToOpenFullscreenArea (55baf0) and 20 defendToy (557e20): owner and
// manager virtuals are hooked to observe original call order and phase tails.
function fixture(create,prefix,phase,options={}){
 const events=[],empty={},goalTarget={},actor={execution:{field0:{address:0x5b88c0},field3d50:{field0:{address:0x5bf1ec}}}},plan={field4:7,field34:1,field38:phase,field14:{},field24:{execution:{field330c:options.held??null}},field28:11,field2c:22};
 const world={global66acf8:empty,global66a338:{cursor:true},nextRandom:()=>options.random??0,
  [`invokeNative${prefix}PlanVirtual`]:(a,t,slot,...args)=>{events.push([slot,...args]);return options.owner?.(slot,...args)??0;},
  [`invokeNative${prefix}PlanManagerVirtual`]:(m,t,slot,...args)=>{if(options.peerGoal&&m===plan.field24.execution?.field3d50&&slot===0xc)return options.peerGoal();events.push(['m',slot,...args]);if(slot===0xc)return{field14:goalTarget};}};
 return{events,plan,actor,empty,goalTarget,api:create(world),run(){this.api.execute(actor,plan);}};
}
test('plan33 status0 becomes1 and phase0 locomotes to the stored point',()=>{
 const f=fixture(createNativePlanGoToOpenFullscreenArea,'GoToOpenFullscreenArea',0);f.plan.field34=0;f.run();
 assert.equal(f.plan.field34,1);assert.deepEqual(f.events,[[0x740],[0x6b4,11,22]]);assert.deepEqual([f.actor.execution.field3d60,f.actor.execution.field3d64,f.actor.execution.flag3d72],[-64,64,1]);
});
test('plan33 phase4 stretches only for emotion6<=50, emotion1>=50 and a 25% roll; otherwise faces the cursor',()=>{
 for(const [e6,e1,random,stretch] of[[50,50,99,true],[51,50,99,false],[50,49,99,false],[50,50,100,false]]){
  const f=fixture(createNativePlanGoToOpenFullscreenArea,'GoToOpenFullscreenArea',4,{random,owner:(slot,arg)=>slot===0x2e8?(arg===6?e6:e1):0});f.run();
  const calls=f.events.filter(e=>e[0]!==0x2e8);
  if(stretch)assert.deepEqual(calls,[[0x6e0,505,0,f.plan.field14,f.plan.field24,1],[0x3b0],[0x3b8]]);else assert.deepEqual(calls,[[0x720,{cursor:true},1,0]]);
 }
});
test('plan33 phase8 releases the goal target and completes; signed remainders2/3 finish or fail',()=>{
 const f=fixture(createNativePlanGoToOpenFullscreenArea,'GoToOpenFullscreenArea',8);f.run();assert.deepEqual(f.events,[['m',0xc],[0x8a8,f.goalTarget,f.empty,1,0],['m',0x54]]);
 const g=fixture(createNativePlanGoToOpenFullscreenArea,'GoToOpenFullscreenArea',6);g.run();assert.deepEqual(g.events,[['m',0x50,g.plan]]);assert.equal(g.plan.field34,5);
 const h=fixture(createNativePlanGoToOpenFullscreenArea,'GoToOpenFullscreenArea',3);h.run();assert.deepEqual(h.events,[['m',0x58]]);
 const n=fixture(createNativePlanGoToOpenFullscreenArea,'GoToOpenFullscreenArea',-1);n.run();assert.deepEqual(n.events,[]);
});
test('plan20 phase0 jumps to4 without a held sprite, otherwise defends through Pet+718; phase4 releases',()=>{
 const f=fixture(createNativePlanDefendToy,'DefendToy',0);f.run();assert.deepEqual(f.events,[['m',0x68,f.plan,4]]);
 const held={},g=fixture(createNativePlanDefendToy,'DefendToy',0,{held});g.run();assert.deepEqual(g.events,[[0x718,g.plan.field24]]);
 const h=fixture(createNativePlanDefendToy,'DefendToy',4);h.run();assert.deepEqual(h.events,[['m',0xc],[0x8a8,h.goalTarget,h.empty,1,0],['m',0x54]]);
});

function scare(phase,options={}){
 const peerGoal={field78:options.goal78??0,field44:options.goal44??7},f=fixture(createNativePlanScarePet,'ScarePet',phase,{...options,peerGoal:()=>peerGoal});
 Object.assign(f.plan.field24.execution,{field0:{address:0x5b92d8},field3d50:{field0:{address:0x5bf1ec},field14:[peerGoal]},flag3e0c:options.peerFlag??0});
 f.actor.execution.field3e04=40;f.world=undefined;return Object.assign(f,{peerGoal});
}
test('plan77 status0: no +28 jumps to40; otherwise the peer receives event30 before the phase runs',()=>{
 const f=scare(4);f.plan.field34=0;f.plan.field28=0;f.run();assert.deepEqual(f.events,[['m',0x68,f.plan,40]]);
 const g=scare(4);g.plan.field34=0;g.run();assert.deepEqual(g.events.slice(0,2),[[0x790,30,g.empty,g.actor],[0x720,g.plan.field24,1,0]]);
});
test('plan77 phase6 needs peer goal+78>=48 and a 50% roll to stand and jump to8, else4; phase50 splits at20',()=>{
 for(const [goal78,random,expected,stand] of[[48,0,8,true],[47,0,4,false],[48,200,4,false]]){const f=scare(6,{goal78,random});f.run();assert.deepEqual(f.events,[...(stand?[[0x84,0,5]]:[]),['m',0x68,f.plan,expected]]);}
 for(const [goal78,expected] of[[20,52],[19,48]]){const f=scare(50,{goal78});f.run();assert.deepEqual(f.events,[['m',0x68,f.plan,expected]]);}
});
test('plan77 phase8 fails beyond a50 relative angle, otherwise approaches with mode6',()=>{
 const f=scare(8,{owner:slot=>slot===0x374?-51:0});f.run();assert.deepEqual(f.events,[[0x374,f.plan.field24],['m',0x58]]);
 const g=scare(8,{owner:slot=>slot===0x374?-50:0});g.run();assert.deepEqual(g.events,[[0x374,g.plan.field24],[0x740],[0x6b8,g.plan.field24]]);assert.deepEqual([g.actor.execution.field3d5c,g.actor.execution.field3d68,g.actor.execution.field3d84,g.actor.execution.flag3d71],[40,32,6,0]);
});
test('plan77 phase13 overlap stands and jumps to16; otherwise below-target y fails',()=>{
 const rect=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});
 const f=scare(13,{owner:(slot,out,who)=>{if(slot===0x328)return Object.assign(out,who===f.plan.field24?rect(0,0,10,10):rect(5,5,15,15));return 0;}});f.run();assert.deepEqual(f.events.filter(e=>e[0]!==0x328),[[0x84,0,5],['m',0x68,f.plan,16]]);
 const g=scare(13,{owner:(slot,out,who)=>{if(slot===0x328)return Object.assign(out,who===g.plan.field24?rect(0,0,10,10):rect(10,5,15,15));if(slot===0x318)return Object.assign(out,{field0:0,field4:who===g.plan.field24?5:6});return 0;}});g.run();assert.deepEqual(g.events.at(-1),['m',0x58]);
});
test('plan77 tail phase%4==1 fails on the target state or a goal mismatch, and phase47 retries to44 until10',()=>{
 const f=scare(5,{peerFlag:1});f.run();assert.deepEqual(f.events.at(-1),['m',0x58]);
 const g=scare(5,{goal44:6});g.run();assert.deepEqual(g.events.at(-1),['m',0x58]);
 const h=scare(5);h.run();assert.notDeepEqual(h.events.at(-1),['m',0x58]);
 const r=scare(47);r.plan.field40=10;r.run();assert.deepEqual(r.events,[['m',0x68,r.plan,44]]);const q=scare(47);q.plan.field40=11;q.run();assert.deepEqual(q.events,[['m',0x58]]);
});
