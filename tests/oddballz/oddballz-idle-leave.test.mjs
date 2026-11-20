//10c0:0000 captures last published bounds before10e8:0000 global5 leave.
// Actual state machine and76 controllers; no public pointer dispatch or assets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createOddballzCat,setOddballzGlobal,ODDBALLZ_GLOBAL as G} from '../../web/oddballz/states.js';
import {createOddballzScriptSprite} from '../../web/oddballz/script.js';
import {createOddballzScriptFudgers} from '../../web/oddballz/fudger.js';
function fixture(){
 let calls=0;const sprite=createOddballzScriptSprite({next(){calls++;return 7;}});sprite.fudgers=createOddballzScriptFudgers();
 const state=new Int16Array(0x5cc),cat=createOddballzCat();cat.gs.state=G.idling;
 cat.being={sprite,body:{state},scriptBounds:{left:32760,top:-12,right:-32760,bottom:18}};
 sprite.fudgers[0].setDrift(3);sprite.fudgers[13].setDrift(4);sprite.fudgers[40].setDrift(9);sprite.fudgers[50].setDrift(8);
 sprite.acuteness=9;sprite.targetSprite={type:5};state[0x2f]=3;state[0x20]=8;
 calls=0;return{w:{cat},cat,sprite,state,banks:sprite.fudgers,calls:()=>calls};
}
test('leaving global5 captures published signed-word size before the exact native reset and entering the successor',()=>{
 const f=fixture(),events=[];let snapshot=f.cat.being.scriptBounds;
 Object.defineProperty(f.cat.being,'scriptBounds',{get(){events.push(['bounds',f.cat.gs.state]);return snapshot;}});
 const drift=f.banks[0].setDrift;f.banks[0].setDrift=function(value){events.push(['pan',f.cat.gs.state,{...f.cat.baseSize}]);snapshot={left:0,top:0,right:900,bottom:800};return drift.call(this,value);};
 setOddballzGlobal(f.w,G.lazy);
 assert.deepEqual(events,[['bounds',5],['pan',5,{width:16,height:30}]]);assert.deepEqual(f.cat.baseSize,{width:16,height:30});
 assert.equal(f.cat.gs.state,9);assert.equal(f.cat.sm.state,0x15);assert.deepEqual([f.banks[0].drift,f.banks[13].drift],[0,0]);
 assert.deepEqual([6,7,8,9].map(i=>f.banks[i].target),[20,20,0,0]);assert.equal(f.banks[40].mode,1);assert.equal(f.banks[50].drift,8);
 assert.deepEqual([f.sprite.acuteness,f.sprite.targetSprite.type,f.sprite.lookSprite,f.state[0x2f],f.state[0x20]],[4,5,0,1,0]);assert.equal(f.sprite.updates,0);assert.equal(f.calls(),0);
});
test('same-state global5 transition still invokes native leave but does not recapture size',()=>{
 const f=fixture();f.cat.baseSize={width:33,height:44};delete f.cat.being.scriptBounds;setOddballzGlobal(f.w,G.idling);
 assert.deepEqual(f.cat.baseSize,{width:33,height:44});assert.equal(f.banks[0].drift,0);assert.equal(f.banks[13].drift,0);assert.equal(f.cat.gs.state,5);
});
test('leaving another stand-in global does not execute the global5 reset',()=>{
 const f=fixture();f.cat.gs.state=G.lazy;setOddballzGlobal(f.w,G.idling);
 assert.equal(f.banks[0].drift,3);assert.equal(f.banks[13].drift,4);assert.equal(f.sprite.acuteness,9);assert.deepEqual(f.cat.baseSize,{width:16,height:30});
});
test('legacy loaded creatures without supplied banks retain the documented stand-in transition',()=>{
 const f=fixture();delete f.sprite.fudgers;setOddballzGlobal(f.w,G.lazy);
 assert.deepEqual(f.cat.baseSize,{width:16,height:30});assert.equal(f.cat.gs.state,9);assert.equal(f.sprite.acuteness,9);assert.equal(f.sprite.updates,0);assert.equal(f.calls(),0);
});
test('a partially supplied bank fails after bounds capture and before replacing the old global state',()=>{
 const f=fixture();delete f.banks[13];assert.throws(()=>setOddballzGlobal(f.w,G.lazy),/Cat fudger 13 is not ported/);
 assert.deepEqual(f.cat.baseSize,{width:16,height:30});assert.equal(f.cat.gs.state,5);assert.equal(f.cat.gs.leaving,1);assert.equal(f.cat.sm.state,0);assert.equal(f.banks[0].drift,0);
});
