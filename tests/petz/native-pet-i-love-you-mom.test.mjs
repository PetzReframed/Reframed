import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetILoveYouMom} from '../../web/petz/native-pet-i-love-you-mom.js';
import {createNativePetting} from '../../web/petz/native-petting.js';

// 581870..581895: no registry pet whose WORD +3694 equals the newborn's +4902
// leaves esi 0, where the original reads [0+3d50]; the port returns so an
// edited newborn-aged pet without a mother in the room can be petted.
test('ILoveYouMom without a matching mother in 66a85c returns without touching other pets',()=>{
 const other={execution:{field3694:0x10bb9,field3d50:null}};
 for(const [world,field4902] of [[{global66a860:1,global66a85c:[other]},0xbb8],[{global66a860:1,global66a85c:[other]},-1],[{global66a860:0,global66a85c:[]},-1]]){
  const step=createNativePetILoveYouMom(world).executeTask({execution:{field4902}},0x22).next();
  assert.deepEqual(step,{value:undefined,done:true});
 }
 assert.equal(other.execution.field3d50,null);
});

test('HandlePetting on a motherless newborn enters StatePetting without faulting',()=>{
 const resources={field150:3,field10c0:1,fieldc:{field184:{field8:3,fieldc:1}},field9a20:[0,1,2,3],field9cc:[1],field184:{field35cc:[0,0,0,0]}};
 const frame={field0:-10,field2:-20,field144:[5,5,5,5],field544:{points:[[0,0],[0,0],[0,0],[0,0]]}};
 const actor={execution:{field3080:resources,flag496c:0,field3d50:{flag20:1},flag4a74:0,flag4a7c:0,flag4916:0,
  field3b6c:0,field3b64:null,field3d44:{},field3310:3,field4902:-1,flag4a75:1,flag3e35:0},
  stateMachine:{field4:0},pettingModes:Array(40).fill(0)};
 const shell={field274:0,flag2da:1,field30:1},cursor={},empty={},calls=[];
 const world={
  global66a860:1,global66a85c:[{execution:{field3694:3000,field3d50:null}}],
  getScriptCallbackGlobals:()=>shell,getPettingHeldSprite:()=>null,isPettingSceneConstrained:()=>false,
  getCursorSprite:()=>cursor,getEmptySprite:()=>empty,getPettingDefaultArea:()=>empty,
  getPettingRelativeRect:()=>({left:100,top:200,right:120,bottom:240}),
  getPettingRelativePoint:()=>({x:110,y:220}),getPettingSpriteRect:()=>({left:0,top:0,right:1000,bottom:1000}),
  getPettingCartesianPose:()=>frame,getModelBall:(_,ball)=>ball===30?67:ball,
  queryPettingGoal:()=>0,rewardPetting:()=>calls.push('reward'),beginPettingInteraction:()=>calls.push('begin'),
  readPettingTraitDescriptor:(_a,_o,_t,out)=>{out.field4=4;},
  getPettingFuzzCursor:()=>({field3650:new Uint32Array(144)}),getPettingFuzzBackup:()=>new Uint32Array(144),
  getIsNewborn:()=>true,getAdjValue:()=>0,
  resetStack:(_a,...args)=>calls.push(['reset',...args]),
  newState:(_a,state)=>{calls.push(['state',state]);actor.stateMachine.field4=state;},
 };
 createNativePetting(actor,world).handlePetting();
 assert.equal(actor.stateMachine.field4,0x34);
 assert.deepEqual(calls,['reward','begin',['reset',1,5],['state',0x34]]);
});

test('ILoveYouMom requires the live pet registry count',()=>{
 assert.throws(()=>createNativePetILoveYouMom({global66a85c:[]}).executeTask({execution:{field4902:1}},0x22).next(),/pet registry count66a860/);
});
