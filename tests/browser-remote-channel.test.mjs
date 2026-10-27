import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {createBrowserRemoteChannelBuffer,createBrowserRemotePageChannel} from '../web/browser-remote-channel.js';

const channelUrl=new URL('../web/browser-remote-channel.js',import.meta.url).href;
// Worker: makes 200 synchronous calls; call n=7 asks the page to call back into
// the worker (nested) before answering. Then it completes posted event 1.
const source=`
const {parentPort,workerData}=require('node:worker_threads');
import(${JSON.stringify(channelUrl)}).then(({createBrowserRemoteWorkerChannel})=>{
 const channel=createBrowserRemoteWorkerChannel(workerData,{poke:()=>parentPort.postMessage('poke'),handle:request=>request.double*2});
 const results=[];for(let n=0;n<200;n++)results.push(channel.call({n}));
 let error=null;try{channel.call({fail:true});}catch(e){error=e.message;}
 parentPort.once('message',sequence=>{channel.completeEvent(sequence);parentPort.postMessage({results,error});});
 parentPort.postMessage('ready');
});`;

test('worker calls are answered in order, including nested page-to-worker calls',async()=>{
 const buffer=createBrowserRemoteChannelBuffer();let page;
 page=createBrowserRemotePageChannel(buffer,{handle:request=>{if(request.fail)throw Error('page refused');return request.n===7?page.nested({double:21}):request.n+1;}});
 const worker=new Worker(source,{eval:true,workerData:buffer});
 try{
  const result=await new Promise((resolve,reject)=>{
   worker.on('error',reject);
   worker.on('message',message=>{
    if(message==='poke')page.serve();
    else if(message==='ready'){worker.postMessage(1);assert.equal(page.awaitEvent(1,10000),true,'posted event completes');}
    else resolve(message);
   });
  });
  assert.equal(result.results.length,200);
  result.results.forEach((value,n)=>assert.equal(value,n===7?42:n+1));
  assert.equal(result.error,'page refused');
  assert.throws(()=>page.nested({}),/active worker call/);
 }finally{await worker.terminate();}
});
