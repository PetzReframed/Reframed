// Tiny draw-list ownership cases; no GL context, frame sweep or original assets.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {browserFrameGpuMotionDraws as draws} from '../../web/petz/browser-frame-gpu.js';

// Retained pre-change algorithm, including the independent sort inputs.
function reference(patch,phase){
 const progress=Math.min(1,Math.max(0,phase)),out=[];if(progress>=1)return out;
 const moving=patch.layers.map((l,i)=>[l,i]).filter(([l])=>l.moving);
 for(const [l,i] of [...moving].sort((a,b)=>b[0].z-a[0].z))out.push([i,0,l.left,l.top]);
 for(const [l,i] of [...moving].sort((a,b)=>a[0].z-b[0].z))out.push([i,1,l.left+Math.round(l.dx*(1-progress)),l.top+Math.round(l.dy*(1-progress))]);
 return out;
}
const layer=(z,moving=true)=>({z,moving,left:3,top:-2,dx:-3,dy:5});

function observePrivateStorage(patch,phase){
 const source=readFileSync(new URL('../../web/petz/browser-frame-gpu.js',import.meta.url),'utf8');
 const start=source.indexOf('export function browserFrameGpuMotionDraws('),end=source.indexOf('// The pets a poses phase draws:',start);
 assert.ok(start>=0&&end>start);
 const declaration='const moving=patch.layers.map((l,i)=>[l,i]).filter(([l])=>l.moving);';
 const body=source.slice(start,end).replace('export function','function');assert.equal(body.split(declaration).length,2);
 let copies=0,ownedSorts=0;
 const observe=moving=>{
  const iterator=moving[Symbol.iterator],sort=moving.sort;let sorted=false;
  // Only this invocation's private list is observed; no global prototypes change.
  moving[Symbol.iterator]=function(){if(!sorted)copies++;return iterator.call(this);};
  moving.sort=function(compare){ownedSorts++;sorted=true;return sort.call(this,compare);};
 };
 const run=new Function('observe',`${body.replace(declaration,declaration+'observe(moving);')}return browserFrameGpuMotionDraws;`)(observe);
 return {out:run(patch,phase),copies,ownedSorts};
}

test('motion phases reuse the private second-sort list without a second reference copy',()=>{
 for(const layers of [[layer(2),layer(9,false),layer(1)],[]]){
  const patch={layers},result=observePrivateStorage(patch,0.5);
  assert.deepEqual(result.out,reference(patch,0.5));
  assert.deepEqual({copies:result.copies,ownedSorts:result.ownedSorts},{copies:1,ownedSorts:1});
 }
});

test('motion draw order retains stable ties, static exclusion, unusual depths and rounding',()=>{
 for(const depths of [[3,1,3,2],[NaN,2,0,NaN],[Infinity,-Infinity,0]])for(const phase of [-1,0,1/3,0.5,0.999,NaN]){
  const patch={layers:depths.map((z,i)=>({...layer(z,i!==1),left:i-2,top:i,dx:i%2?-5:3,dy:-i}))},before=structuredClone(patch);
  assert.deepEqual(draws(patch,phase),reference(patch,phase));assert.deepEqual(patch,before);
 }
});

test('static layers need no depth or coordinate descriptors in an ordered GPU motion patch',()=>{
 const inspected=[];
 const still=new Proxy(layer(2,false),{getOwnPropertyDescriptor(target,key){
  inspected.push(key);return Reflect.getOwnPropertyDescriptor(target,key);
 }});
 const patch={layers:[layer(1),still,layer(3)]};
 assert.deepEqual(draws(patch,0.5),reference(patch,0.5));
 assert.deepEqual(inspected,['moving']);
});

test('both sorts and output reads preserve live getter order',()=>{
 const fixture=()=>{
  const events=[];let reads=0;
  const layers=[0,1,2,3].map(i=>({
   get moving(){events.push(['moving',i]);return i!==2;},
   get z(){events.push(['z',i]);return (i+(reads++%3))%4;},
   get left(){events.push(['left',i]);return i;},get top(){events.push(['top',i]);return -i;},
   get dx(){events.push(['dx',i]);return 3;},get dy(){events.push(['dy',i]);return -5;},
  }));return {patch:{layers},events};
 };
 const a=fixture(),b=fixture();assert.deepEqual(draws(a.patch,0.25),reference(b.patch,0.25));assert.deepEqual(a.events,b.events);
});

test('a lone moving GPU layer needs no property descriptor probes and retains its selected coordinates',()=>{
 const fixture=()=>{
  const events=[],probes=[],layers=[];let left=2;
  layers.push(new Proxy({
   get moving(){events.push('moving');return true;},
   get z(){assert.fail('a lone layer cannot trigger a depth comparison');},
   get left(){events.push('left');layers[0]=layer(9,false);return left++;},
   get top(){events.push('top');return -1;},
   get dx(){events.push('dx');return -4;},
   get dy(){events.push('dy');return 2;}
  },{getOwnPropertyDescriptor(target,key){probes.push(key);return Reflect.getOwnPropertyDescriptor(target,key);}}));
  return {patch:{layers},events,probes};
 };
 const actual=fixture(),oracle=fixture();
 assert.deepEqual(draws(actual.patch,.5),reference(oracle.patch,.5));
 assert.deepEqual(actual.events,['moving','left','top','left','dx','top','dy']);
 assert.deepEqual(actual.probes,[]);
 const numeric=layer(1),probes=[];
 assert.deepEqual(draws({layers:[new Proxy(numeric,{getOwnPropertyDescriptor(target,key){
  probes.push(key);return Reflect.getOwnPropertyDescriptor(target,key);
 }})]},.5),reference({layers:[numeric]},.5));
 assert.deepEqual(probes,[]);
});

test('second-sort and output failures retain the original error and read prefix',()=>{
 for(const failure of ['second-sort','output']){
  const error=Error(failure),fixture=()=>{
   const events=[];let zReads=0,leftReads=0;
   const layers=[0,1,2].map(i=>({moving:true,
    get z(){events.push(['z',i]);if(failure==='second-sort'&&leftReads===3)throw error;zReads++;return i;},
    get left(){events.push(['left',i]);if(failure==='output'&&++leftReads===4)throw error;if(failure!=='output')leftReads++;return i;},
    get top(){events.push(['top',i]);return i;},dx:1,dy:1,
   }));return {patch:{layers},events,get zReads(){return zReads;}};
  };
  const a=fixture(),b=fixture();assert.throws(()=>draws(a.patch,0.5),e=>e===error);assert.throws(()=>reference(b.patch,0.5),e=>e===error);
  assert.deepEqual(a.events,b.events);assert.ok(a.zReads>0);
 }
});

test('final phases avoid layer reads and separate calls own their output tuples',()=>{
 const guarded={get layers(){assert.fail('final phase must not read layers');}};
 for(const phase of [1,2,Infinity])assert.deepEqual(draws(guarded,phase),[]);
 const patch={layers:[layer(2),layer(1)]},before=structuredClone(patch),a=draws(patch,0.5),b=draws(patch,0.5);
 assert.notEqual(a,b);assert.notEqual(a[0],a[1]);assert.notEqual(a[0],b[0]);a[0][0]=99;a.push([5,6,7,8]);
 assert.deepEqual(b,reference(patch,0.5));assert.deepEqual(patch,before);
});

test('sparse layers retain source indices and original map-then-filter reads',()=>{
 const fixture=()=>{
  const events=[],layers=new Array(5);
  layers[1]={...layer(4),get moving(){events.push(1);return true;}};
  Object.defineProperty(layers,3,{enumerable:true,get(){events.push('index3');layers[4]=layer(2);return {...layer(1),get moving(){events.push(3);return true;}};}});
  return {patch:{layers},events};
 };
 const a=fixture(),b=fixture();assert.deepEqual(draws(a.patch,0.5),reference(b.patch,0.5));assert.deepEqual(a.events,b.events);
});
