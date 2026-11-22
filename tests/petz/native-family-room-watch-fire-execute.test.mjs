import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {nativeFamilyRoomBehaviorTable} from '../../web/petz/native-family-room-behavior-registration.js';
import {NATIVE_FAMILY_ROOM_MODULE_SHA256} from '../../web/petz/native-family-room-construction.js';
import {NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';

// Family Room.env GoalWatchFire::Execute 100027d0..10002941, reached through the
// pet goal dispatcher at the registry index the room's goal gets (107, the first
// module goal). Crash report RF-9D2652CC: this index had no Execute.
function fixture(randoms=[]){
 const events=[],module={container:'Area/Family Room.env',sha256:NATIVE_FAMILY_ROOM_MODULE_SHA256};
 const goals={field0:[],field4:108};goals.field0[107]={field0:nativeFamilyRoomBehaviorTable(module)};
 const link={field0:NATIVE_SPRITE_REFERENCE_LINK_VTABLE,fieldc:null};link.field4=link;link.field8=link;
 const head={};head.field4=head;head.field8=head;
 const fire={field130:{field4:0}};
 const token={field34:0,field3c:0,field28:0,field14:fire,field40:{field8:link},flag138:0,flag139:7,field44:-1,field68:-1,field6c:-1,field70:-1};
 const manager={field0:{address:0x5bf1ec},field14:[{field34:9}]};
 const owner={execution:{field0:{address:0x5b7e28},field3e04:30,field3d50:manager}};
 const world={getNativeGoalRegistry:()=>goals,
  nextRandom:()=>{events.push('random');return randoms.shift();},
  resolveReferenceLinkHead:(resource,adjusted)=>{assert.equal(resource,fire);assert.equal(adjusted,0x130);return head;},
  resetStack:(actor,...args)=>{assert.equal(actor,owner);events.push(['stack',...args]);},
  callNativePetManagerVirtual:(target,...args)=>{assert.equal(target,manager);events.push(['manager',...args]);}};
 return{events,token,link,head,fire,manager,owner,dispatch:()=>createNativePetGoalDispatch(world).dispatchGoal(owner,107,token)};
}

test('a goal table without an Execute is named in the error: a module table as container:rva, an executable one by address',()=>{
 const goals={field0:[],field4:109};goals.field0[107]={field0:Object.freeze({module:{container:'Toyz/Unknown.toy'},rva:0x6d04})};goals.field0[108]={field0:{address:0x5b0000}};
 const owner={execution:{field0:{address:0x5b7e28},field3d50:{}}},dispatch=createNativePetGoalDispatch({getNativeGoalRegistry:()=>goals});
 assert.throws(()=>dispatch.dispatchGoal(owner,107,{field34:0}),/requires executeNativeGoalVirtual \(id107, table Toyz\/Unknown\.toy:6d04\)\./);
 assert.throws(()=>dispatch.dispatchGoal(owner,108,{field34:0}),/requires executeNativeGoalVirtual \(id108, table0x5b0000\)\./);
});

test('watchFire Execute: a lit fire sends the pet to the Fire, then to its watching action',()=>{
 const f=fixture([4]);
 f.dispatch();
 assert.deepEqual([f.token.flag138,f.token.field44,f.token.field68,f.token.field6c,f.token.field70],[1,34,-4,30,1]);
 assert.equal(f.link.fieldc,f.fire);assert.equal(f.head.field4,f.link);assert.equal(f.token.field3c,0);
 assert.equal(f.token.flag139,7,'Execute never writes +139');
 f.token.field34=3;f.dispatch();
 assert.equal(f.token.field3c,1);assert.equal(f.manager.field14[0].field34,0);assert.deepEqual(f.events,[['manager',0x14]]);
 f.token.field34=0;f.dispatch();
 assert.deepEqual([f.token.field44,f.token.field68,f.token.field6c,f.token.field70],[53,456,1,0]);
 assert.deepEqual(f.events,[['manager',0x14],'random'],'one draw when the first is 1 or more');
 f.token.field34=3;f.dispatch();
 assert.equal(f.token.field34,5);assert.equal(f.events.length,2);
});

test('watchFire Execute: the rare watching action needs both draws',()=>{
 for(const [randoms,action,draws] of [[[0,0],457,2],[[0,76],457,2],[[0,80],456,2],[[396],456,1]]){
  const f=fixture([...randoms]);f.token.field3c=1;f.dispatch();
  assert.equal(f.token.field68,action);assert.equal(f.events.length,draws);
 }
});

test('watchFire Execute: a fire put out resets the stack and plays the reaction',()=>{
 const f=fixture();f.token.field28=1;
 f.dispatch();
 assert.deepEqual(f.events,[['stack',1,5]]);
 assert.deepEqual([f.token.flag138,f.token.field3c,f.token.field44,f.token.field68,f.token.field6c,f.token.field70],[1,2,53,489,1,0]);
 assert.equal(f.link.fieldc,null);
 f.token.field34=3;f.dispatch();assert.equal(f.token.field34,5);
});

test('watchFire Execute: status 4 finishes, other statuses and an unknown phase follow the original',()=>{
 const done=fixture();done.token.field34=4;done.dispatch();assert.equal(done.token.field34,5);
 for(const status of [1,2,5]){const f=fixture();f.token.field34=status;f.dispatch();assert.equal(f.token.field34,status);assert.equal(f.token.field44,-1);assert.equal(f.token.flag138,0);}
 const odd=fixture();odd.token.field3c=3;odd.dispatch();
 assert.equal(odd.token.field34,5);assert.equal(odd.token.flag138,1);assert.equal(odd.token.field44,-1);
});
