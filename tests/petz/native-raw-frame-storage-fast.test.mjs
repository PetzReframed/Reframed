import test from 'node:test';
import assert from 'node:assert/strict';
import {createCachedRawFrameStorage,createNativeRawFrameStorage,nativeRawFrameStorageData} from '../../web/petz/native-raw-frame-storage.js';
import {createNativeRawFrameStorage as referenceStorage,nativeRawFrameStorageData as referenceData} from './native-raw-frame-storage-reference.js';

// Raw frame storage with shared element accessors (state in private fields)
// against the former per-element closures (reference copy). Seeded reads,
// writes, row replacements, invalid values and reflection run on two copies
// of the same bytes; results, errors and bytes must match after every step.
function random(seed){return()=>{seed|=0;seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const HEADERS=['field0','field2','field4','field6','field8','fielda','fieldc','sizeChangeCount'];
const shape=value=>{
 if(value===null||typeof value!=='object')return value;
 const own=Reflect.ownKeys(value).filter(k=>typeof k==='string').map(k=>{const d=Object.getOwnPropertyDescriptor(value,k);return[k,'get'in d?`accessor ${d.enumerable} ${d.configurable} ${typeof d.get} ${typeof d.set}`:`data ${d.enumerable} ${d.configurable} ${d.writable}`];});
 return{array:Array.isArray(value),frozen:Object.isFrozen(value),proto:Object.getPrototypeOf(value)===Array.prototype?'Array':Object.getPrototypeOf(value)===Object.prototype?'Object':'other',own};
};
function runCase(seed,create,data){
 const rand=random(seed),int=n=>Math.floor(rand()*n),out=[];
 const balls=rand()<.1?256:1+int(24),capacity=int(6),extra=int(3),length=16+balls*10+capacity*4+extra;
 const backing=new Uint8Array(length*2+8);for(let i=0;i<backing.length;i++)backing[i]=int(256);
 // Two frames over one buffer: the second overlaps the first's tail when rand says so.
 const second=rand()<.5?length:Math.max(0,length-int(40));
 const frames=[create(backing.subarray(0,length),balls),create(backing.subarray(second,second+length),balls)];
 const value=()=>{const r=rand();return r<.6?int(65536)-32768:r<.7?int(1<<30)*4:r<.75?-0:r<.8?1.5:r<.85?NaN:r<.9?'7':r<.95?2**53:-(2**31);};
 const step=f=>{try{out.push(['ok',f()]);}catch(e){out.push(['error',`${e.constructor.name}: ${e.message}`]);}out.push(['bytes',backing.join(',')]);};
 const pickFrame=()=>frames[int(2)];
 out.push(['shape',shape(frames[0]),shape(frames[0].points),shape(frames[0].points[0]),shape(frames[0].rotations[balls-1]),shape(frames[0].trailingBytes),shape(frames[0].sizeChanges)]);
 if(capacity)out.push(['change shape',shape(frames[0].sizeChanges[0])]);
 const d=data(frames[1]);out.push(['data',d.bytes===frames[1].bytes,d.ballCount,d.data.byteOffset,d.data.byteLength,data(frames[0].points),data(Object.create(frames[0])),data({}),data(null),data(7)]);
 for(let i=0;i<60;i++){
  const f=pickFrame(),ball=int(balls+1),axis=int(4),k=int(9);
  switch(int(14)){
   case 0:step(()=>f[HEADERS[int(8)]]);break;
   case 1:{const v=value();step(()=>{f[HEADERS[int(8)]]=v;});break;}
   case 2:step(()=>f.points[ball]?.[axis]);break;
   case 3:{const v=value();step(()=>{f.points[ball][axis]=v;});break;}
   case 4:step(()=>f.rotations[ball]?.[axis]);break;
   case 5:{const v=value();step(()=>{f.rotations[ball][axis]=v;});break;}
   case 6:step(()=>f.trailingBytes[ball]);break;
   case 7:{const v=value();step(()=>{f.trailingBytes[ball]=v;});break;}
   case 8:{const r=[value(),value(),value()],kind=int(5);step(()=>{f[k<5?'points':'rotations'][ball]=kind===0?r:kind===1?Int16Array.from(r.map(x=>Number.isSafeInteger(x)?x:0)):kind===2?r.slice(0,2):kind===3?{0:1,1:2,2:3}:null;});break;}
   case 9:step(()=>capacity?[f.sizeChanges[int(capacity+1)]?.ball,f.sizeChanges[int(capacity)].delta]:f.sizeChanges.length);break;
   case 10:{const v=value(),w=value(),kind=int(4);step(()=>{f.sizeChanges[int(capacity+1)]=kind===0?{ball:v,delta:w}:kind===1?[v,w]:kind===2?{ball:v}:null;});break;}
   case 11:{const v=value();step(()=>{f.sizeChanges[int(capacity+1)][k<5?'ball':'delta']=v;});break;}
   case 12:step(()=>[f.points[ball]===f.points[ball],[...(f.points[ball]??[])],f.rotations.map(r=>[...r]).flat().join(),JSON.stringify(f)]);break;
   case 13:step(()=>[Object.keys(f),Object.keys(f.points).length,Object.entries(f.points[0]),f.points.length,f.trailingBytes.slice(0,3)]);break;
  }
 }
 return out;
}

test('seeded frame operations match the former per-element closures',()=>{
 const seen=new Set();
 for(let seed=1;seed<=400;seed++){
  const reference=runCase(seed,referenceStorage,referenceData),current=runCase(seed,createNativeRawFrameStorage,nativeRawFrameStorageData);
  assert.deepEqual(current,reference,`seed ${seed}`);
  for(const [kind,v]of reference)if(kind==='error')seen.add(v.split(':')[0]+':'+v.split(':')[1].slice(0,30));
 }
 // Invalid values, replacement shapes, frozen arrays and missing rows all fail somewhere.
 for(const message of ['TypeError: Native raw frame field requir','TypeError: Native raw frame replacement ','TypeError: Cannot add property','TypeError: Cannot set properties of unde'])
  assert.ok([...seen].some(s=>s.startsWith(message)),`cases reach ${message}`);
});

test('cached frames defer the three tables but preserve all row operations and aliases',()=>{
 for(let seed=1;seed<=80;seed++){
  const expected=runCase(seed,createNativeRawFrameStorage,nativeRawFrameStorageData);
  for(const descriptor of expected[0][1].own){
   if(['points','rotations','trailingBytes'].includes(descriptor[0]))descriptor[1]='accessor true false function undefined';
  }
  assert.deepEqual(runCase(seed,createCachedRawFrameStorage,nativeRawFrameStorageData),expected,`seed ${seed}`);
 }
});

test('element accessors are shared and frames carry their data privately',()=>{
 const a=createNativeRawFrameStorage(new Uint8Array(16+30+8),3),b=createNativeRawFrameStorage(new Uint8Array(16+30+8),3);
 const get=(v,i)=>Object.getOwnPropertyDescriptor(v,i).get;
 assert.equal(get(a.points,1),get(b.points,1),'one table accessor per index');
 assert.equal(get(a.points[1],2),get(b.rotations[0],2),'one element accessor per index');
 assert.deepEqual(Reflect.ownKeys(a.points[0]),['0','1','2','length'],'no visible state on rows');
 assert.deepEqual(Reflect.ownKeys(a).filter(k=>typeof k!=='string'),[]);
 a.points[1][2]=-2;assert.equal(a.points[1][2],-2);assert.equal(b.points[1][2],0);
 assert.equal(nativeRawFrameStorageData(a).ballCount,3);assert.equal(nativeRawFrameStorageData(a.points),null);
});

test('packed-only frames allocate the three public ball tables and create each private alias array only on demand',()=>{
 const balls=17,bytes=new Uint8Array(16+10*balls),originalArray=Array;
 let tables=0;
 try {
  globalThis.Array=new Proxy(originalArray,{construct(target,args,newTarget){
   if(args.length===1&&args[0]===balls)tables++;
   return Reflect.construct(target,args,newTarget);
  }});
  const frame=createNativeRawFrameStorage(bytes,balls);
  assert.equal(tables,3);
  nativeRawFrameStorageData(frame).data.setInt16(14+10*9,-13,true);
  const point=frame.points[9];
  assert.equal(point[0],-13);assert.equal(tables,4);
  frame.points[9]=[1,2,3];
  assert.equal(frame.points[9],point);
  assert.equal(point[2],3);assert.equal(tables,4);
  frame.rotations[2]=[-2,4,6];
  assert.equal(frame.rotations[2][1],4);assert.equal(tables,5);
  structuredClone(bytes.buffer,{transfer:[bytes.buffer]});
  assert.equal(frame.points[9],point);
  assert.throws(()=>point[0],TypeError);
  assert.throws(()=>{frame.rotations[2][1]=9;},TypeError);
 } finally {globalThis.Array=originalArray;}
});
