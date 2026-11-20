import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
// Twenty small original goal executes (see test_native_goal_batch_small.py for
// the pinned bodies). Owner/manager virtuals are recorded through the hooks.
function fixture(table,{owner47c=0}={}){
 const calls=[],current={field34:7,field38:40},token={field34:0,field28:11,field2c:22,field30:33,field134:0,field44:-1,field68:-9,field6c:-9,field70:-9,flag138:9,flag139:9};
 const owner={execution:{field0:{address:0x5b88c0},field3d50:{field0:{address:0x5bf1ec},field14:[current]}}};
 const world={getNativeGoalRegistry:()=>({field0:Array.from({length:8},(_,i)=>i===7?{field0:{address:table}}:null),field4:8}),
  callNativePetGoalOwnerVirtual:(a,slot,...args)=>{calls.push(['owner',slot,...args]);return slot===0x47c?owner47c:0;},
  callNativePetManagerVirtual:(m,slot,...args)=>{calls.push(['manager',slot,...args]);return slot===0xc?current:undefined;}};
 const api=createNativePetGoalDispatch(world);
 return{token,current,calls,run:status=>{token.field34=status;return api.dispatchGoal(owner,7,token);}};
}
const plain={0x5be290:[1,9,21,[0,-9,-9]],0x5be2a4:[1,1,20,[-9,-9,-9]],0x5be7f4:[1,1,73,[-9,-9,-9]],0x5be808:[1,1,74,[-9,-9,-9]],
 0x5be984:[1,1,95,[-9,-9,-9]],0x5be9fc:[1,1,108,[-9,-9,-9]],0x5be1dc:[1,9,33,[11,22,-9]],0x5be844:[1,1,77,[11,-9,-9]],
 0x5be22c:[0,1,28,[11,11,11]],0x5be90c:[0,1,88,[11,22,-9]],0x5be8e4:[1,9,85,[-9,-9,-9]],0x5be9ac:[0,9,94,[-9,-9,-9]],0x5be380:[0,9,10,[11,22,0]],
 0x5be650:[1,9,53,[11,22,33]]};
test('status0 publishes each small goal plan, +138 and +68..+70 exactly as the original bodies',()=>{
 for(const [table,[f139,f138,plan,values]]of Object.entries(plain)){const f=fixture(Number(table));f.run(0);
  assert.deepEqual([f.token.flag139,f.token.flag138,f.token.field44,f.token.field68,f.token.field6c,f.token.field70,f.token.field34],[f139,f138,plan,...values,0],`table 0x${Number(table).toString(16)}`);}
});
test('status3/4 finish with5 and other statuses keep the token; metascript marks the manager current goal',()=>{
 for(const table of Object.keys(plain).map(Number))for(const status of[-1,1,2,3,4,5]){const f=fixture(table);f.run(status);
  if(table===0x5be650){assert.equal(f.token.field34,status);assert.equal(f.current.field34,status===3||status===4?5:7);}
  else assert.equal(f.token.field34,status===3||status===4?5:status);
  assert.equal(f.token.field44,-1);}
});
test('exploreOceanWaves and postMating share the RET8 body 559cd0 and touch nothing',()=>{
 for(const table of[0x5be240,0x5be768])for(const status of[0,3]){const f=fixture(table);f.run(status);assert.deepEqual([f.token.field34,f.token.flag139,f.token.field44],[status,9,-1]);assert.deepEqual(f.calls,[]);}
});
test('painted finishes for an infant (Pet+47c), otherwise publishes Plan63 with +138',()=>{
 const paused=fixture(0x5be718,{owner47c:1});paused.run(0);assert.deepEqual([paused.token.field34,paused.token.field44,paused.token.flag139],[5,-1,0]);
 const free=fixture(0x5be718);free.run(0);assert.deepEqual([free.token.field34,free.token.field44,free.token.flag138,free.token.flag139],[0,63,1,0]);assert.deepEqual(free.calls,[['owner',0x47c]]);
});
test('greetNewSpecies calls +3a0(-1,666) before Plan53 action399',()=>{
 const f=fixture(0x5be484);f.run(0);assert.deepEqual(f.calls,[['owner',0x3a0,-1,666]]);
 assert.deepEqual([f.token.flag139,f.token.flag138,f.token.field44,f.token.field68,f.token.field6c,f.token.field70],[1,1,53,399,1,0]);
});
test('nurse raises the current goal +38 to100 and stores +68 = !Pet+47c',()=>{
 for(const [paused,expected] of[[0,1],[1,0]]){const f=fixture(0x5be704,{owner47c:paused});f.run(0);
  assert.deepEqual([f.current.field38,f.token.flag138,f.token.flag139,f.token.field44,f.token.field68],[100,0,0,62,expected]);}
 const high=fixture(0x5be704);high.current.field38=150;high.run(0);assert.equal(high.current.field38,150);
});
test('climbWall status4 retries through the manager at most three times while +28 is zero',()=>{
 const f=fixture(0x5be2f4);f.run(0);assert.deepEqual([f.token.field44,f.token.field68,f.token.flag139],[18,11,0]);
 const set=fixture(0x5be2f4);set.run(4);assert.equal(set.token.field34,5);assert.equal(set.token.field134,0);
 const retry=fixture(0x5be2f4);retry.token.field28=0;retry.run(4);assert.deepEqual([retry.token.field34,retry.token.field134,retry.current.field34],[4,1,0]);assert.deepEqual(retry.calls,[['manager',0xc],['manager',0x14]]);
 const done=fixture(0x5be2f4);done.token.field28=0;done.token.field134=3;done.run(4);assert.deepEqual([done.token.field34,done.token.field134],[5,4]);
 const three=fixture(0x5be2f4);three.run(3);assert.equal(three.token.field34,5);
});
test('default Pet+47c route reads the age trait (infant below6) without an owner hook',()=>{
 for(const [age,status,plan] of[[3,5,-1],[6,0,63]]){
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),raw=heap.hostServices.allocateNativePetConstruction(9*0x2c);for(const t of nativePetzInfoTraits(raw)){t.field0={address:0x5a95bc};t.field4=20;}nativePetzInfoTraits(raw)[8].field4=age;
  const token={field34:0,field44:-1},owner={execution:{field0:{address:0x5b88c0},field4b64:{field9b0:{field0:raw}}}};
  createNativePetGoalDispatch({getNativeGoalRegistry:()=>({field0:[{field0:{address:0x5be718}}],field4:1})}).dispatchGoal(owner,0,token);
  assert.deepEqual([token.field34,token.field44],[status,plan]);
 }
});
