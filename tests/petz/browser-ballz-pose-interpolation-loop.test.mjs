//Actual interpolation helper, isolated from renderer construction. The oracle
//below is its retained pre-change source, including full clear/copy ordering.
//No native assets, GPU, global intrinsic patch or timing claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../web/petz/browser-ballz-pose-frames.js',import.meta.url),'utf8');
const start=source.indexOf('export function interpolateBallzPose('),end=source.indexOf('\nexport function createBrowserBallzPoseFrames(',start);
assert.ok(start>=0&&end>start);
const current=source.slice(start,end).replace(/^export /,'');
const original=`function interpolateBallzPose(a,b,t,target){
 const lerp=ballzPoseLerp,{frame,frameBytes,points,state}=target;
 frameBytes.set(b.frame);state.set(b.state);points.fill(0);points.set(b.points);
 const fa=new DataView(a.frame.buffer,a.frame.byteOffset,a.frame.byteLength),fb=new DataView(b.frame.buffer,b.frame.byteOffset,b.frame.byteLength),out=new DataView(frameBytes.buffer,frameBytes.byteOffset,FRAME_BYTES);
 for(let o=0;o<12;o+=2)out.setInt16(o,lerp(fa.getInt16(o,true),fb.getInt16(o,true),t),true);
 for(let i=0;i<b.count;i++)out.setInt16(0x144+i*2,lerp(fa.getInt16(0x144+i*2,true),fb.getInt16(0x144+i*2,true),t),true);
 const pa=new DataView(a.points.buffer,a.points.byteOffset,a.points.byteLength),pb=new DataView(b.points.buffer,b.points.byteOffset,b.points.byteLength),po=new DataView(points.buffer,points.byteOffset,points.byteLength);
 for(let i=0;i<b.count;i++)for(const o of [0,2,4])po.setInt16(i*10+o,lerp(pa.getInt16(i*10+o,true),pb.getInt16(i*10+o,true),t),true);
 return frame;
}`;
const compile=(body,View=DataView,observeOffsets=value=>value)=>new Function('DataView','observeOffsets',
 `const FRAME_BYTES=0x550,ballzPoseLerp=(a,b,t)=>Math.round(a+(b-a)*t);${body.replaceAll('[0,2,4]','observeOffsets([0,2,4])')}return interpolateBallzPose;`)(View,observeOffsets);
function bytes(length,offset,seed){
 const owner=new Uint8Array(length+offset+5).fill(237),view=new Uint8Array(owner.buffer,offset,length);
 for(let i=0;i<length;i++)view[i]=(i*37+seed)&255;return view;
}
function fixture(count){
 const pose=seed=>({frame:bytes(0x550,3,seed),state:bytes(0x134,5,seed+1),points:bytes(count*10,7,seed+2),count});
 return{a:pose(19),b:pose(173),target:{frame:{identity:'presentation'},frameBytes:bytes(0x550,9,71),state:bytes(0x134,11,73),points:bytes(5120,13,79)}};
}
const snapshot=f=>Object.fromEntries(['a','b','target'].map(name=>[name,Object.fromEntries(
 (name==='target'?['frameBytes','state','points']:['frame','state','points']).map(key=>[key,new Uint8Array(f[name][key].buffer).slice()]))]));

test('an owned native verification endpoint copies the published pose without rewriting interpolated words',()=>{
 const expected=fixture(96),actual=fixture(96);
 compile(original)(expected.b,expected.b,1,expected.target,true);
 let writes=0;
 class CountWrites extends DataView{setInt16(...args){writes++;return super.setInt16(...args);}}
 assert.equal(compile(current,CountWrites)(actual.b,actual.b,1,actual.target,true),actual.target.frame);
 assert.deepEqual(snapshot(actual),snapshot(expected));
 assert.equal(writes,0);
});

test('owned pose phases reuse six word views while observing changed bytes and point ranges',()=>{
 const expected=fixture(67),actual=fixture(67);
 let views=0;
 class CountViews extends DataView{constructor(...args){super(...args);views++;}}
 const reference=compile(original),interpolate=compile(current,CountViews);
 for(const [pass,phase] of [1/3,2/3,1/2].entries()){
  for(const f of [expected,actual]){
   if(pass===2){
    const points=f.b.points;
    f.b.points=new Uint8Array(points.buffer,points.byteOffset+1,points.byteLength);
   }
   f.a.frame[2]^=0x42;f.b.points[3]^=0x85;
  }
  reference(expected.a,expected.b,phase,expected.target);
  interpolate(actual.a,actual.b,phase,actual.target,true);
  assert.deepEqual(snapshot(actual),snapshot(expected));
  assert.equal(views,[6,6,7][pass]);
 }
});

test('owned interpolation writes only Cartesian coordinates that differ from the copied endpoint',()=>{
 for(const moved of [false,true]){
  const reference=fixture(67),actual=fixture(67),stores=[];
  for(const f of [reference,actual]){
   f.a.points.set(f.b.points);
   if(moved){
    const first=new DataView(f.a.points.buffer,f.a.points.byteOffset);
    const last=new DataView(f.b.points.buffer,f.b.points.byteOffset);
    first.setInt16(10,-32768,true);last.setInt16(10,32767,true);
    first.setInt16(12,32767,true);last.setInt16(12,-32768,true);
    first.setInt16(664,15,true);last.setInt16(664,-33,true);
   }
  }
  class Count extends DataView{
   setInt16(at,...args){if(this.buffer===actual.target.points.buffer)stores.push([at,2]);return super.setInt16(at,...args);}
   setUint32(at,...args){if(this.buffer===actual.target.points.buffer)stores.push([at,4]);return super.setUint32(at,...args);}
  }
  compile(original)(reference.a,reference.b,0.5,reference.target);
  compile(current,Count)(actual.a,actual.b,0.5,actual.target,true);
  assert.deepEqual(snapshot(actual),snapshot(reference));
  assert.deepEqual(stores,moved?[[10,4],[664,2]]:[]);
 }
});

test('verification endpoints keep word writes and partial failures for aliased, delegated, shared or short storage',()=>{
 for(const kind of ['alias','last two destinations alias','delegated','shared','short','unowned']){
  const run=body=>{
   const f=fixture(4),{b,target}=f;
   if(kind==='alias')target.points=new Uint8Array(b.frame.buffer,b.frame.byteOffset,40);
   if(kind==='last two destinations alias')target.state=target.points.subarray(0,b.state.length);
   if(kind==='delegated')target.frameBytes.set=()=>{};
   if(kind==='short')b.points=b.points.subarray(0,20);
   if(kind==='shared'){const shared=new Uint8Array(new SharedArrayBuffer(b.points.length));shared.set(b.points);b.points=shared;}
   let writes=0,error;
   class Count extends DataView{setInt16(...args){writes++;return super.setInt16(...args);}}
   try{compile(body,Count)(b,b,1,target,kind!=='unowned');}catch(e){error=e.constructor.name;}
   return {buffers:snapshot(f),writes,error};
  };
  const reference=run(original);
  assert.ok(reference.writes>0);assert.equal(reference.error,kind==='short'?'RangeError':undefined);
  assert.deepEqual(run(current),reference,kind);
 }
});

test('owned point buffer skips the copied prefix and clears its tail on long-to-short reuse',()=>{
 const inputs=[fixture(512),fixture(7)],expected=fixture(512).target,actual=fixture(512).target;
 const reference=compile(original),interpolate=compile(current),starts=[],fill=Uint8Array.prototype.fill;
 try{
  Uint8Array.prototype.fill=function(value,start,...rest){
   if(this===actual.points)starts.push(start??0);
   return fill.call(this,value,start,...rest);
  };
  for(const {a,b} of inputs){
   reference(a,b,1/3,expected);interpolate(a,b,1/3,actual,true);
   for(const field of ['frameBytes','state','points'])assert.deepEqual(actual[field],expected[field]);
  }
 }finally{Uint8Array.prototype.fill=fill;}
 assert.deepEqual(starts,[5120,70]);assert.ok(actual.points.subarray(70).every(byte=>byte===0));
});

test('owned point buffer keeps full clear order for aliases, shared buffers and an oversized copy',()=>{
 for(const kind of ['alias','sharedSource','sharedTarget','oversized']){
  const run=code=>{
   const {a,b,target}=fixture(2);
   if(kind==='alias')b.points=target.points.subarray(2,22);
   if(kind==='sharedSource'||kind==='sharedTarget'){
    const owner=kind==='sharedSource'?b:target,shared=new Uint8Array(new SharedArrayBuffer(owner.points.length));
    shared.set(owner.points);owner.points=shared;
   }
   if(kind==='oversized')target.points=target.points.subarray(0,19);
   const starts=[],fill=Uint8Array.prototype.fill;let error;
   try{
    Uint8Array.prototype.fill=function(value,start,...rest){if(this===target.points)starts.push(start??0);return fill.call(this,value,start,...rest);};
    compile(code)(a,b,.5,target,true);
   }catch(e){error=e.constructor.name;}finally{Uint8Array.prototype.fill=fill;}
   return {starts,error,bytes:new Uint8Array(target.points)};
  };
  const expected=run(original);assert.deepEqual(expected.starts,[0]);assert.equal(expected.error,kind==='oversized'?'RangeError':undefined);
  assert.deepEqual(run(current),expected);
 }
});

test('an unrelated point array cannot size the clear of a shorter copied pose',()=>{
 const {a,b,target}=fixture(2),other=new Uint8Array(target.points.length);
 target.points.fill(0xff);
 compile(current)(a,b,.5,target,other);
 assert.ok(target.points.subarray(b.points.length).every(value=>value===0));
});

for(const count of [1,512])test(`interpolation of ${count} balls creates no per-ball coordinate array`,()=>{
 let arrays=0,baselineArrays=0;const a=fixture(count),b=fixture(count);
 const observe=value=>{assert.deepEqual(value,[0,2,4]);arrays++;return value;};
 compile(original,DataView,value=>{baselineArrays++;return value;})(a.a,a.b,1/3,a.target);
 compile(current,DataView,observe)(b.a,b.b,1/3,b.target);
 assert.equal(baselineArrays,count,'observer sees original literal arrays, not a guessed count');
 assert.deepEqual(snapshot(b),snapshot(a));assert.equal(arrays,0);
});

test('full frame/state/point bytes and offset sentinels match retained source at zero, one and512 balls',()=>{
 for(const count of [0,1,512])for(const phase of [-.25,0,1/3,.5,1,1.25,NaN]){
  const a=fixture(count),b=fixture(count),before=snapshot(b);
  const result=compile(current)(b.a,b.b,phase,b.target);compile(original)(a.a,a.b,phase,a.target);
  assert.equal(result,b.target.frame);assert.deepEqual(snapshot(b),snapshot(a),`${count} balls, phase ${phase}`);
  assert.deepEqual(snapshot(b).a,before.a);assert.deepEqual(snapshot(b).b,before.b);
  assert.ok(b.target.points.subarray(count*10).every(value=>value===0),'unused point tail remains cleared');
 }
});

function traced(body,options={}){
 const f=fixture(2),events=[],failure=Error('point write failed');let views=0,countReads=0;
 if(options.alias){f.a.points=f.target.points.subarray(0,20);f.b.points=f.target.points.subarray(3,23);}
 if(options.short)f.a.points=f.a.points.subarray(0,10);
 const pointSource=f.b.points;
 Object.defineProperty(f.b,'points',{get(){events.push('b.points');return pointSource;}});
 Object.defineProperty(f.b,'count',{get(){events.push('count');return options.shrink&&++countReads>=5?1:2;}});
 const fill=f.target.points.fill,set=f.target.points.set;
 f.target.points.fill=function(...args){events.push(['fill',...args]);return fill.apply(this,args);};
 f.target.points.set=function(...args){events.push('copy points');return set.apply(this,args);};
 class View{
  constructor(...args){
   const id=views++,view=new DataView(...args);events.push(['view',id,args[1],args[2]]);
   for(const name of ['getInt16','setInt16']){const method=view[name];Object.defineProperty(view,name,{get(){
    events.push(['method',id,name]);return function(...values){events.push([id,name,...values]);
     if(options.throwWrite&&id===5&&name==='setInt16'&&values[0]===2)throw failure;
     return method.apply(this,values);
    };
   }});}
   return view;
  }
 }
 let error=null,result;try{result=compile(body,View)(f.a,f.b,.5,f.target);}catch(caught){error=caught;}
 //Capture after dropping getter tracing; byte inspection must not enter oracle.
 const trace=events.slice(),buffers=snapshot(f);
 return{f,error,result,trace,buffers,failure};
}

test('coordinate lvalue/read/write order and live outer-count reads match the retained source',()=>{
 for(const options of [{},{shrink:true}]){
  const a=traced(original,options),b=traced(current,options);assert.equal(b.error,null);
  assert.deepEqual(b.trace,a.trace);assert.deepEqual(b.buffers,a.buffers);assert.equal(b.result,b.f.target.frame);
  assert.ok(b.trace.indexOf('b.points')>b.trace.findIndex(e=>Array.isArray(e)&&e[0]==='fill'));
 }
});

test('overlapping point snapshots retain original full-clear then copy alias semantics',()=>{
 const a=traced(original,{alias:true}),b=traced(current,{alias:true});assert.equal(b.error,null);
 assert.deepEqual(b.trace,a.trace);assert.deepEqual(b.buffers,a.buffers);assert.ok(b.f.target.points.every(value=>value===0));
});

test('short sources and throwing target writes preserve the original error and mutation prefix',()=>{
 for(const options of [{short:true},{throwWrite:true}]){
  const a=traced(original,options),b=traced(current,options);assert.ok(a.error&&b.error);
  assert.equal(b.error.constructor,a.error.constructor);assert.equal(b.error.message,a.error.message);
  if(options.throwWrite)assert.equal(b.error,b.failure);
  assert.deepEqual(b.trace,a.trace);assert.deepEqual(b.buffers,a.buffers);
 }
});
