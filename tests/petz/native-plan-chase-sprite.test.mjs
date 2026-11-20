import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePlanChaseSprite} from '../../web/petz/native-plan-chase-sprite.js';

// Plan15 chaseSprite556550..5567d3 through its owner/manager hooks.
function fixture(phase,{status=1,type=1,role=1,peerGoal=81,distance=10,accepts=0,attempts=0,changeId=false}={}){
 const events=[],empty={tag:'empty'},manager={tag:'manager'},peerManager={tag:'peerManager'},target={execution:{field0:{address:0x5b92d8},field3d50:peerManager}},second={tag:'second'};
 const actor={execution:{field0:{address:0x5b88c0},field3d50:manager}},plan={field4:15,field14:target,field24:second,field28:role,field34:status,field38:phase,field40:attempts};
 const name=x=>x===actor?'A':x===target?'T':x===empty?'E':x===second?'S':x===plan?'P':x;
 const world={global66acf8:empty,
  invokeNativeChaseSpritePlanVirtual:(a,t,slot,...args)=>{events.push([name(a),slot,...args.map(name)]);if(slot===0x26c)return type;if(slot===0x6e0&&changeId)plan.field4=99;if(slot===0x314)return distance;if(slot===0x358)return accepts;},
  invokeNativeChaseSpritePlanManagerVirtual:(receiver,t,slot,...args)=>{if(receiver===peerManager)return{field4:peerGoal};events.push(['m',slot,...args.map(name)]);if(slot===0xc)return{field14:target};}};
 return{events,plan,actor,run:()=>createNativePlanChaseSprite(world).execute(actor,plan)};
}
test('status0 becomes1 and jumps to phase0 only for a typed target with role1, otherwise phase4',()=>{
 for(const [type,role,next] of[[1,1,0],[0,1,4],[1,2,4]]){const f=fixture(9,{status:0,type,role});f.run();assert.equal(f.plan.field34,1);assert.deepEqual(f.events,[['A',0x26c,'T'],['m',0x68,'P',next]]);}
});
test('phase0 posts event34 to the target, looks at it and requests action463',()=>{
 const f=fixture(0);f.run();assert.deepEqual(f.events,[['T',0x790,0x22,'E','A'],['A',0x6c0,'T'],['A',0x6e0,463,0,'T','S',1]]);
});
test('phase1 stands up and jumps to phase4 only while the target pursues goal81',()=>{
 const f=fixture(1);f.run();assert.deepEqual(f.events,[['A',0x84,1,5],['m',0x68,'P',4]]);
 const g=fixture(1,{peerGoal:80});g.run();assert.deepEqual(g.events,[['A',0x358,'T']]);
});
test('phase2 retries phase0 up to five attempts, then fails',()=>{
 const f=fixture(2,{attempts:5});f.run();assert.deepEqual(f.events,[['m',0x68,'P',0]]);
 const g=fixture(2,{attempts:6});g.run();assert.deepEqual(g.events,[['m',0x58]]);
});
test('phase4 sets locomotion fields, approaches the target and requests action97',()=>{
 const f=fixture(4);f.run();assert.deepEqual(f.events,[['A',0x740],['A',0x6b8,'T'],['A',0x8b8,97]]);
 const s=f.actor.execution;assert.deepEqual([s.field3d68,s.flag3d72,s.flag3d74,s.field3d80],[32,1,1,25]);
});
test('phase8 looks again only while the saved plan ID still matches',()=>{
 const f=fixture(8);f.run();assert.deepEqual(f.events,[['A',0x6e0,463,0,'T','S',1],['A',0x6c0,'T']]);
});
test('phase8 skips the second look and the tail when +6e0 replaces the plan',()=>{
 const f=fixture(8,{changeId:true});f.run();assert.deepEqual(f.events,[['A',0x6e0,463,0,'T','S',1]]);
});
test('phase9 fails when the target is closer than +28; phase12 releases the goal target and completes',()=>{
 const f=fixture(9,{distance:0});f.run();assert.deepEqual(f.events,[['A',0x314,'T'],['m',0x58]]);
 const g=fixture(12);g.run();assert.deepEqual(g.events,[['m',0xc],['A',0x8a8,'T','E',1,0],['m',0x54]]);
});
test('signed tail: phase%4==1 fails on +358, 2 finishes with5, 3 fails; negative remainders do nothing',()=>{
 const f=fixture(5,{accepts:1});f.run();assert.deepEqual(f.events,[['A',0x358,'T'],['m',0x58]]);
 const g=fixture(6);g.run();assert.equal(g.plan.field34,5);assert.deepEqual(g.events,[['m',0x50,'P']]);
 const h=fixture(7);h.run();assert.deepEqual(h.events,[['m',0x58]]);
 const n=fixture(-3);n.run();assert.deepEqual(n.events,[]);
});
