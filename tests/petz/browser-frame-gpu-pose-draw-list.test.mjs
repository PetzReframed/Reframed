// Tiny pure draw-list cases; no GPU context, generated-frame sweep or assets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {browserFrameGpuPoseDraws} from '../../web/petz/browser-frame-gpu.js';

function observed(data,phase){
 const original=Array.prototype.map;let lists=0,discarded=0;
 Array.prototype.map=function(...args){const result=Reflect.apply(original,this,args);if(this===data.pets){lists++;for(const tuple of result)if(tuple&&tuple[1]<0)discarded++;}return result;};
 try{return{draws:browserFrameGpuPoseDraws(data,phase),counts:()=>({lists,discarded})};}finally{Array.prototype.map=original;}
}

test('empty remote pose headers allocate no intermediate mapped list or discarded tuple',{concurrency:false},()=>{
 for(const pets of [[{poses:[]},{poses:[]}],[]]){
  const result=observed({pets},1/3);assert.deepEqual(result.draws,[]);
  assert.deepEqual(result.counts(),{lists:0,discarded:0});
 }
});

test('mixed matched and missing phases produce only matched tuples in original pet order',{concurrency:false},()=>{
 const data={pets:[{poses:[{t:2/3},{t:1/3}]},{poses:[]},{poses:[{t:1/3}]},{poses:[{t:2/3}]}]};
 const before=structuredClone(data),result=observed(data,1/3);assert.deepEqual(result.draws,[[0,1],[2,0]]);assert.deepEqual(data,before);
 assert.deepEqual(result.counts(),{lists:0,discarded:0});
});

test('findIndex retains its receiver, pet invocation order, tolerance and first matching pose',()=>{
 const events=[],phase=0.25;
 const poses=(name,times)=>{
  const list=times.map((t,i)=>({get t(){events.push(`${name}:${i}`);return t;}})),find=list.findIndex;
  list.findIndex=function(predicate){assert.equal(this,list);events.push(name);return find.call(this,predicate);};return list;
 };
 const data={pets:[{poses:poses('a',[phase+2e-9,phase+0.5e-9,phase])},{poses:poses('b',[phase-2e-9])},{poses:poses('c',[phase,phase])}]};
 assert.deepEqual(browserFrameGpuPoseDraws(data,phase),[[0,1],[2,0]]);assert.deepEqual(events,['a','a:0','a:1','b','b:0','c','c:0']);
});

test('sparse pet rows keep original indices and snapshot the initial length',()=>{
 const pets=new Array(5),calls=[];
 pets[1]={poses:{findIndex(){calls.push(1);pets[4]={poses:{findIndex(){calls.push(4);return 2;}}};pets.push({poses:{findIndex(){assert.fail('appended row is outside captured length');}}});return 0;}}};
 pets[3]={poses:{findIndex(){calls.push(3);return -1;}}};
 assert.deepEqual(browserFrameGpuPoseDraws({pets},0.5),[[1,0],[4,2]]);assert.deepEqual(calls,[1,3,4]);assert.equal(pets.length,6);
});

test('published-phase short circuit does not access pets and every output owns independent tuples',()=>{
 const guarded={get pets(){assert.fail('final phase must not access pets');}};
 assert.deepEqual(browserFrameGpuPoseDraws(guarded,1),[]);assert.deepEqual(browserFrameGpuPoseDraws(guarded,Infinity),[]);
 const data={pets:[{poses:[{t:0.5}]},{poses:[{t:0.5}]}]},a=browserFrameGpuPoseDraws(data,0.5),b=browserFrameGpuPoseDraws(data,0.5);
 assert.notEqual(a,b);assert.notEqual(a[0],a[1]);assert.notEqual(a[0],b[0]);a[0][1]=99;a.push([4,5]);assert.deepEqual(b,[[0,0],[1,0]]);
 assert.deepEqual(browserFrameGpuPoseDraws(data,NaN),[]);assert.deepEqual(data.pets[0].poses,[{t:0.5}]);
});

test('findIndex failures preserve original error identity and prevent later pet reads',()=>{
 const error=Error('pose lookup failed'),calls=[],data={pets:[{poses:{findIndex(){calls.push(0);return 1;}}},{poses:{findIndex(){calls.push(1);throw error;}}},{get poses(){assert.fail('later pet must remain unread');}}]};
 assert.throws(()=>browserFrameGpuPoseDraws(data,0.5),caught=>caught===error);assert.deepEqual(calls,[0,1]);
 const hole={pets:[{poses:new Array(1)}]};assert.throws(()=>browserFrameGpuPoseDraws(hole,0.5),TypeError,'native findIndex still visits a sparse pose slot');
});

test('all pets in a presentation phase share one lookup predicate',()=>{
 const predicates=[];
 const poses={findIndex(predicate){predicates.push(predicate);return -1;}};
 const data={pets:[{poses},{poses},{poses}]};
 browserFrameGpuPoseDraws(data,1/3);
 browserFrameGpuPoseDraws(data,2/3);
 assert.equal(new Set(predicates.slice(0,3)).size,1);
 assert.equal(new Set(predicates.slice(3)).size,1);
 assert.equal(predicates[0]({t:1/3}),true);
 assert.equal(predicates[3]({t:1/3}),false);
});
