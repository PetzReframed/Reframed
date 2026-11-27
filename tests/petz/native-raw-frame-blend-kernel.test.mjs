// Actual canonical Ballz/raw-frame path, tiny in-memory bytes only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeRawFrameStorage,nativeRawFrameStorageData} from '../../web/petz/native-raw-frame-storage.js';
import {createNativeRawFrameComposition} from '../../web/petz/native-raw-frame-composition.js';

const BALLS=3,END=14+10*BALLS;
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const node=prepareNativeBallzStorage(heap,alloc(0xb220)),scratch=alloc(END+10);
 const make=seed=>{const frame=createNativeRawFrameStorage(alloc(END+10),BALLS);frame.bytes.forEach((_,i)=>frame.bytes[i]=(seed+17*i)&255);return frame;};
 const base=make(19),from=make(71),to=make(133),released=[];
 for(const [i,p] of [[32767,-32768,32767],[-101,101,-1],[0,32767,-32768]].entries())from.points[i]=p;
 for(const [i,p] of [[32767,123,32767],[-32768,-99,32767],[17,-32768,-29]].entries())to.points[i]=p;
 node.field150=BALLS;node.field7b34=scratch;scratch.fill(0xa5);
 const state={field0:1,field8c:2,field90:25,field94:4,field98:-7,field9c:2};
 const f={node,scratch,base,from,to,state,released,angle:32};
 const world={getRawFrameNode:()=>node,acquireRawFrame:(_a,_n,i)=>i===1?f.from:f.to,
  getRawFrameAlignment:()=>f.angle,releaseRawFrame:(_a,_n,i)=>released.push(i)};
 f.run=(create=createNativeRawFrameComposition)=>create({},world).generateBlendFrame('node',base,state);return f;
}
const signed=(bits,v)=>Number(BigInt.asIntN(bits,BigInt(v)));
// Fixed rounded native trig entries, independent of production tables/functions.
const trig=new Map([[0,[256,0]],[32,[181,181]],[64,[0,256]],[-64,[0,-256]],[128,[-256,0]],[-128,[-256,0]]]);
function expected(f,first=f.from.bytes,second=f.to.bytes){
 const bytes=f.scratch.slice();bytes.set(f.base.bytes.subarray(0,END));
 const out=new DataView(bytes.buffer),a=new DataView(first.buffer,first.byteOffset,first.length),b=new DataView(second.buffer,second.byteOffset,second.length);
 const [c,s]=trig.get(f.angle),weight=BigInt(f.state.field90),other=BigInt(signed(32,100n-weight));
 for(let i=0;i<BALLS;i++){
  const at=14+10*i,p=[b.getInt16(at,true),b.getInt16(at+2,true),b.getInt16(at+4,true)];
  if(f.angle!==0){const [x,,z]=p;p[0]=signed(16,(BigInt(s)*BigInt(z)+BigInt(c)*BigInt(x))>>8n);p[2]=signed(16,(BigInt(c)*BigInt(z)-BigInt(s)*BigInt(x))>>8n);}
  for(let axis=0;axis<3;axis++){
   const offset=[f.state.field94,f.state.field98,f.state.field9c][axis];
   const sum=BigInt.asIntN(32,BigInt(signed(32,p[axis]+offset))*other+BigInt(a.getInt16(at+axis*2,true))*weight);
   out.setInt16(at+axis*2,Number(BigInt.asIntN(16,sum/100n)),true);
  }
 }
 out.setInt16(END,0,true);return bytes;
}
function countTrig(run){
 const cos=Math.cos,sin=Math.sin,counts={cos:0,sin:0};
 try{Math.cos=x=>{counts.cos++;return cos(x);};Math.sin=x=>{counts.sin++;return sin(x);};run();return counts;}
 finally{Math.cos=cos;Math.sin=sin;}
}

test('canonical raw blend reuses existing trig entries instead of evaluating each ball',{concurrency:false},()=>{
 const f=fixture(),bytes=expected(f),counts=countTrig(()=>f.run());
 assert.deepEqual(f.scratch,bytes);assert.deepEqual(counts,{cos:0,sin:0});assert.deepEqual(f.released,[1,2]);
});

test('private raw blend pairs XY transfers and preserves the complete packed frame',async()=>{
 const f=fixture(),wanted=expected(f),reads=[],writes=[];
 const read=DataView.prototype.getInt32,write=DataView.prototype.setInt32;
 let create;
 try{
  DataView.prototype.getInt32=function(at,little){
   if(this.buffer===f.from.bytes.buffer||this.buffer===f.to.bytes.buffer)reads.push(at);
   return read.call(this,at,little);
  };
  DataView.prototype.setInt32=function(at,value,little){
   if(this.buffer===f.scratch.buffer)writes.push(at);
   return write.call(this,at,value,little);
  };
  ({createNativeRawFrameComposition:create}=await import('../../web/petz/native-raw-frame-composition.js?count-blend-dwords'));
 }finally{DataView.prototype.getInt32=read;DataView.prototype.setInt32=write;}
 f.run(create);
 assert.deepEqual(reads,[14,14,24,24,34,34]);assert.deepEqual(writes,[14,24,34]);
 assert.deepEqual(f.scratch,wanted);
});

test('raw scalar blend preserves packed bytes for angle limits, unclamped weights and DWORD overflow',()=>{
 const f=fixture();
 for(const [angle,weight,offset] of [[0,25,4],[32,0,0],[64,125,4],[-64,-25,-7],[128,100,0],[-128,0,0],[32,0x7fffffff,0x7fffffff]]){
  f.angle=angle;f.state.field90=weight;f.state.field94=offset;f.scratch.fill(0xa5);
  const bytes=expected(f),from=f.from.bytes.slice(),to=f.to.bytes.slice(),base=f.base.bytes.slice();
  assert.equal(f.run().bytes,f.scratch);assert.deepEqual(f.scratch,bytes,`angle ${angle}, weight ${weight}`);
  assert.deepEqual(f.from.bytes,from);assert.deepEqual(f.to.bytes,to);assert.deepEqual(f.base.bytes,base);
 }
});

test('raw blend captures target xyz then source xyz before ordered scratch writes',{concurrency:false},()=>{
 const f=fixture(),read=DataView.prototype.getInt16,write=DataView.prototype.setInt16,events=[];
 const source=nativeRawFrameStorageData(f.from).data,target=nativeRawFrameStorageData(f.to).data;
 try{
  DataView.prototype.getInt16=function(at,little){if(this===source||this===target)events.push([this===target?'to':'from',at]);return read.call(this,at,little);};
  DataView.prototype.setInt16=function(at,value,little){if(this.buffer===f.scratch.buffer&&this.byteOffset===f.scratch.byteOffset&&at<END)events.push(['out',at]);return write.call(this,at,value,little);};
  f.run();
 }finally{DataView.prototype.getInt16=read;DataView.prototype.setInt16=write;}
 assert.deepEqual(events,Array.from({length:BALLS},(_,i)=>['to','from','out'].flatMap(label=>[0,2,4].map(axis=>[label,14+i*10+axis]))).flat());
});

test('scratch/source alias keeps checked capture and trig behavior',{concurrency:false},()=>{
 const f=fixture();f.from=createNativeRawFrameStorage(f.scratch,BALLS);
 // The base copy precedes source capture, so aliased source points see base bytes.
 const bytes=expected(f,f.base.bytes),counts=countTrig(()=>f.run());
 assert.deepEqual(f.scratch,bytes);assert.deepEqual(counts,{cos:BALLS,sin:BALLS});
});

test('customized native node keeps checked fallback and output',{concurrency:false},()=>{
 const f=fixture(),descriptor=Object.getOwnPropertyDescriptor(f.node,'field150');let reads=0;
 Object.defineProperty(f.node,'field150',{...descriptor,get(){reads++;return descriptor.get.call(this);}});
 const bytes=expected(f),counts=countTrig(()=>f.run());
 assert.deepEqual(f.scratch,bytes);assert.deepEqual(counts,{cos:BALLS,sin:BALLS});assert.ok(reads>BALLS);
});
