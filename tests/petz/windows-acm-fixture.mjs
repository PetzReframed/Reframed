import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSoundWavePlayback} from '../../web/petz/native-sound-wave-playback.js';
import {createBrowserAcmPlatform} from '../../web/petz/browser-acm-platform.js';

export function acmResult(script,args=[],input){
 const output=execFileSync(process.env.PETZ_TEST_PYTHON||'python',[script,...args],{
  cwd:import.meta.dirname,input,encoding:'utf8',timeout:30000,windowsHide:true,maxBuffer:4*1024*1024,
 });
 return JSON.parse(output);
}

function verifySizes(host,handle,oracle,name){
 for(const [n,[code,size]]of Object.entries(oracle.sizeCases)){
  const count={field0:0};
  assert.equal(host.acmStreamSize(handle,Number(n),count,0),code,`${name} size ${n}`);
  assert.equal(count.field0,size,`${name} capacity ${n}`);
 }
}

export function verifyImaWave(oracle,name,length,duration){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
 const world={...heap.hostServices,...createBrowserAcmPlatform(heap).hostServices,getNativeWaveConversionStackBytes:n=>new Uint8Array(n).fill(0xa5)};
 const api=createNativeSoundWavePlayback(world),original=Buffer.from(oracle.original,'base64');
 const input=world.allocateNativePetConstruction(original.length);
 input.set(original);
 const wave=api.construct(world.allocateNativePetConstruction(0x128));
 const convert=world.acmStreamConvert;
 let observed;
 world.acmStreamConvert=(h,header,flags)=>{
  const result=convert(h,header,flags);
  observed=[header.field14,header.field24,header.field4];
  return result;
 };
 assert.equal(api.load(wave,name,input,input.length),1);
 assert.deepEqual(Buffer.from(heap.bytes(wave.field118)),Buffer.from(oracle.pcm,'base64'));
 assert.equal(wave.field11c,length);
 assert.deepEqual(observed,[oracle.srcused,oracle.dstused,oracle.status]);
 assert.equal(wave.field120,duration);
 assert.ok(oracle.dstused<length);
 assert.equal(heap.bytes(wave.field118).subarray(oracle.dstused).every(x=>x===0),true);
 assert.deepEqual(Buffer.from(heap.bytes(wave.field0).subarray(0,16)),Buffer.from(oracle.dstfmt,'hex').subarray(0,16));
 const srcFormat=world.allocateNativePetConstruction(20),dstFormat=world.allocateNativePetConstruction(20);
 srcFormat.set(Buffer.from(oracle.fmt,'hex'));
 dstFormat.set(Buffer.from(oracle.dstfmt,'hex'));
 const handle={};
 assert.equal(world.acmStreamOpen(handle,null,srcFormat,dstFormat,null,0,0,0),0);
 verifySizes(world,handle.field0,oracle,name);
 assert.equal(world.acmStreamClose(handle.field0,0),0);
 api.destroy(wave);
 assert.equal(heap.stackDiagnostics().frames,0);
}

export function verifyStream(bits,oracle,name){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const host=createBrowserAcmPlatform(heap).hostServices;
 const alloc=data=>{const p=heap.hostServices.allocateNativePetConstruction(data.length);p.set(data);return p;};
 const src=alloc(Buffer.from(oracle.fmt,'hex')),dst=heap.hostServices.allocateNativePetConstruction(50);
 const v=new DataView(dst.buffer,dst.byteOffset,dst.length);
 v.setUint16(0,1,true);
 v.setUint16(2,1,true);
 v.setUint32(4,22050,true);
 v.setUint16(14,bits,true);
 assert.equal(host.acmFormatSuggest(null,src,dst,50,0xf0000),0);
 assert.deepEqual(Buffer.from(dst.subarray(0,18)),Buffer.from(oracle.dstfmt,'hex'));
 const out={};
 assert.equal(host.acmStreamOpen(out,null,src,dst,null,0,0,0),0);
 verifySizes(host,out.field0,oracle,name);
 const source=alloc(Buffer.from(oracle.data,'base64')),count={};
 assert.equal(host.acmStreamSize(out.field0,source.length,count,0),0);
 const result=heap.hostServices.allocateNativePetConstruction(count.field0);
 const header={field0:84,field4:0,fieldc:source,field10:source.length,field1c:result,field20:result.length};
 assert.equal(host.acmStreamPrepareHeader(out.field0,header,0),0);
 assert.equal(header.field4,oracle.prepared);
 assert.equal(host.acmStreamConvert(out.field0,header,0),0);
 const expected=Buffer.from(oracle.pcm,'base64');
 assert.equal(result.length,expected.length);
 const difference=result.findIndex((n,i)=>n!==expected[i]);
 assert.equal(difference,-1,`${name} PCM${bits}: first ${difference}, ours ${Array.from(result.subarray(difference,difference+12))}, Windows ${Array.from(expected.subarray(difference,difference+12))}, used ${header.field24}/${oracle.dstused}, src ${source.length}`);
 assert.deepEqual([header.field14,header.field24,header.field4],[oracle.srcused,oracle.dstused,oracle.status]);
 assert.equal(host.acmStreamUnprepareHeader(out.field0,header,0),0);
 assert.equal(host.acmStreamClose(out.field0,0),0);
}
