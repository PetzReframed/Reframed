// node tests/petz/benchmark-browser-remote-audio-codec.mjs <baseline-revision>
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import * as working from '../../web/petz/browser-remote-objects.js';

const path='web/petz/browser-remote-objects.js',root=new URL('../../',import.meta.url);
const revision=isMainThread?(process.argv[2]??'HEAD'):workerData.revision;
const source=execFileSync('git',['show',revision+':'+path],{cwd:fileURLToPath(root),encoding:'utf8'})
 .replace(/from (['"])(\.[^'"]+)\1/g,(_,q,relative)=>'from '+q+new URL(relative,new URL(path,root)).href+q);
const baseline=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const implementations=[baseline,working],sizes=[96,1024,16384,131072,1048576];
function samples(bytes){
 // Offset view with sentinel words either side. Compare bits, including NaN payloads and signed zero.
 const buffer=new ArrayBuffer(bytes+8),words=new Uint32Array(buffer,4,bytes/4);
 new Uint32Array(buffer).fill(0xfeedbeef);
 let state=0x62017;
 for(let i=0;i<words.length;i++){state=(Math.imul(state,1664525)+1013904223)>>>0;words[i]=state;}
 words.set([0x80000000,0x7fc01234,0x7f800000,0x3f800000]);
 return new Float32Array(buffer,4,words.length);
}
if(!isMainThread){
 const encoders=implementations.map(m=>m.createBrowserRemoteWorkerObjects({}));
 const blocks=new Map(sizes.map(size=>[size,samples(size)]));
 parentPort.on('message',({lane,size})=>{
  const input=blocks.get(size),encoder=encoders[lane],start=performance.now();
  const wire=encoder.encode(input),encodeMs=performance.now()-start;
  parentPort.postMessage({wire,encodeMs});
 });
 parentPort.postMessage('ready');
}else{
 const decoders=implementations.map(m=>m.createBrowserRemotePageObjects({}));
 const worker=new Worker(new URL(import.meta.url),{workerData:{revision}});
 const median=values=>{
  const sorted=[...values].sort((a,b)=>a-b),mid=sorted.length/2;
  return (sorted[mid-1]+sorted[mid])/2;
 };
 try{
  assert.equal((await once(worker,'message'))[0],'ready');
  console.log(JSON.stringify({revision,node:process.version,pairedTrials:10,warmupPairs:2,
   nativeEncode:typeof Uint8Array.prototype.toBase64==='function',nativeDecode:typeof Uint8Array.fromBase64==='function',
   scope:'Codec is worker encode + page decode. End-to-end includes worker dispatch and structured-cloning the wire message.'}));
  for(const size of sizes){
   const block=samples(size),expected=Buffer.from(block.buffer,block.byteOffset,block.byteLength);
   const base64=expected.toString('base64'),times=[[],[]];
   for(let round=-2;round<10;round++){
    for(const lane of (round%2?[1,0]:[0,1])){
     const decoder=decoders[lane],reply=once(worker,'message'),start=performance.now();
     worker.postMessage({lane,size});
     const [{wire,encodeMs}]=await reply,decodeStart=performance.now();
     const decoded=decoder.decode(wire),end=performance.now();
     assert.equal(wire.c,'Float32Array');assert.equal(wire.d,base64);
     assert.ok(decoded instanceof Float32Array);
     assert.ok(expected.equals(Buffer.from(decoded.buffer,decoded.byteOffset,decoded.byteLength)),'PCM bytes differ');
     if(round>=0)times[lane].push({codecMs:encodeMs+end-decodeStart,endToEndMs:end-start});
    }
   }
   const result={sizeBytes:size};
   for(const metric of ['codecMs','endToEndMs']){
    const [a,b]=times.map(rows=>rows.map(pair=>pair[metric]));
    result[metric]={baselineMedian:median(a),workingMedian:median(b),pairedMedianDelta:median(b.map((v,i)=>v-a[i]))};
   }
   console.log(JSON.stringify(result));
  }
 }finally{await worker.terminate();}
}
