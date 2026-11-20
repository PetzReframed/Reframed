import test from 'node:test';
import assert from 'node:assert/strict';
import {browserBallzPoseWorkerAllowed,createBrowserBallzPoseWorker,createBrowserBallzPoseLink} from '../../web/petz/browser-ballz-pose-link.js';

const page=(cores,search='',Worker=function(){})=>({Worker,navigator:{hardwareConcurrency:cores},location:{search}});
// A port as the link uses it: listeners by type, and what was posted.
function port(){
 const listeners={},posted=[];
 return {posted,started:false,addEventListener:(type,fn)=>{(listeners[type]??=[]).push(fn);},start(){this.started=true;},postMessage(message,transfer){posted.push({message,transfer});},
  emit:(type,data)=>{for(const fn of listeners[type]??[])fn({data});}};
}

test('the worker is used with four logical processors or more, a module worker and no ?poseWorker=off',()=>{
 assert.equal(browserBallzPoseWorkerAllowed(page(4)),true);assert.equal(browserBallzPoseWorkerAllowed(page(12,'?runtime=main')),true);
 assert.equal(browserBallzPoseWorkerAllowed(page(3)),false,'a small machine or a phone');assert.equal(browserBallzPoseWorkerAllowed(page(2)),false);
 assert.equal(browserBallzPoseWorkerAllowed({Worker(){},navigator:{},location:{search:''}}),false,'an unknown number of processors');
 assert.equal(browserBallzPoseWorkerAllowed(page(8,'?poseWorker=off')),false);assert.equal(browserBallzPoseWorkerAllowed(page(8,'?runtime=main&poseWorker=off')),false);
 assert.equal(browserBallzPoseWorkerAllowed({navigator:{hardwareConcurrency:8},location:{search:''}}),false,'no workers');
 assert.equal(browserBallzPoseWorkerAllowed(null),false);
});

test('the worker is a named module worker beside this module, or null',()=>{
 const made=[],Worker=function(url,options){made.push({url:String(url),options});};
 assert.ok(createBrowserBallzPoseWorker(page(8,'',Worker)));
 assert.equal(made.length,1);assert.ok(made[0].url.endsWith('/petz/browser-ballz-pose-worker.js'));assert.deepEqual(made[0].options,{type:'module',name:'petz-poses'});
 assert.equal(createBrowserBallzPoseWorker(page(2,'',Worker)),null);assert.equal(made.length,1);
 assert.equal(createBrowserBallzPoseWorker(page(8,'',function(){throw Error('refused');})),null,'a worker that cannot be started');
});

test('the link asks for the worker once, is live from ready until a failure, and posts only while live',()=>{
 const asked=[],link=createBrowserBallzPoseLink({request:value=>asked.push(value)}),p=port(),heard=[];
 link.listen(message=>heard.push(message.k));
 link.post({k:'job'});assert.equal(link.live(),false);
 link.want();link.want();assert.deepEqual(asked,[link],'one request');
 link.attach(p);assert.equal(p.started,true);assert.equal(link.live(),false,'not before the worker is ready');
 link.post({k:'job'});assert.equal(p.posted.length,0);
 p.emit('message',{k:'ready'});assert.equal(link.live(),true);assert.deepEqual(heard,[],'ready is the link\'s own');
 const buffer=new ArrayBuffer(8);link.post({k:'job'},[buffer]);assert.deepEqual(p.posted,[{message:{k:'job'},transfer:[buffer]}]);
 p.emit('message',{k:'need',pet:1});p.emit('message',{k:'pose',pet:1});p.emit('message',null);p.emit('message',{pet:1});
 assert.deepEqual(heard,['need'],'poses are the page\'s, and other data is ignored');
 p.emit('message',{k:'failed',reason:'x'});assert.equal(link.live(),false);
 link.post({k:'job'});assert.equal(p.posted.length,1);p.emit('message',{k:'need',pet:1});assert.deepEqual(heard,['need']);
});

test('only a copying pose transport confirms that job coordinates stay private',async()=>{
 const fake=port(),unsafe=createBrowserBallzPoseLink();
 unsafe.attach(fake);fake.emit('message',{k:'ready',endpointReuse:true});
 assert.equal(unsafe.endpointReuse,false);
 assert.equal(unsafe.post({k:'job'}),false);
 const {port1,port2}=new MessageChannel(),link=createBrowserBallzPoseLink();
 try{
  link.attach(port1);
  const ready=new Promise(resolve=>port1.addEventListener('message',resolve,{once:true}));
  port2.postMessage({k:'ready'});await ready;
  assert.equal(link.endpointReuse,false);
  const negotiated=new Promise(resolve=>port1.addEventListener('message',resolve,{once:true}));
  port2.postMessage({k:'ready',endpointReuse:true});await negotiated;
  assert.equal(link.endpointReuse,true);
  const delivered=new Promise(resolve=>{port2.onmessage=event=>resolve(event.data);});
  const points=new Uint8Array([21]);
  assert.equal(link.post({k:'job',points}),true);
  points[0]=42;assert.deepEqual((await delivered).points,Uint8Array.of(21));
 }finally{link.fail();port1.close();port2.close();}
});

test('an error event, a message that cannot be sent, a request that throws or fail() end the link',()=>{
 for(const end of [(link,p)=>p.emit('error'),(link,p)=>p.emit('messageerror'),link=>link.fail(),(link,p)=>{p.postMessage=()=>{throw Error('closed');};link.post({k:'job'});}]){
  const link=createBrowserBallzPoseLink(),p=port();link.attach(p);p.emit('message',{k:'ready'});assert.equal(link.live(),true);
  end(link,p);assert.equal(link.live(),false);
 }
 const link=createBrowserBallzPoseLink({request(){throw Error('no worker');}});link.want();
 const p=port();link.attach(p);p.emit('message',{k:'ready'});assert.equal(link.live(),false,'a link whose request failed stays down');
 const second=createBrowserBallzPoseLink(),a=port(),b=port();second.attach(a);second.attach(b);assert.equal(b.started,false,'one port only');
});

test('terminal subscriptions detach independently and notify remaining owners once',()=>{
 const link=createBrowserBallzPoseLink(),p=port(),heard=[],ended=[];link.attach(p);p.emit('message',{k:'ready'});
 const remove=link.listen(message=>heard.push(['first',message.k]),()=>ended.push('first'));
 link.listen(message=>heard.push(['second',message.k]),()=>ended.push('second'));
 remove?.();remove?.();p.emit('message',{k:'need'});assert.deepEqual(heard,[['second','need']]);
 link.fail();link.fail();p.emit('message',{k:'failed'});assert.deepEqual(ended,['second']);
 const late=link.listen(()=>assert.fail('late listener received data'),()=>ended.push('late'));late?.();late?.();
 assert.deepEqual(ended,['second','late']);p.emit('message',{k:'need'});assert.deepEqual(heard,[['second','need']]);
});

test('a failed worker request terminates registered owners even before attachment',()=>{
 const ended=[],link=createBrowserBallzPoseLink({request(){throw Error('no worker');}});
 link.listen(()=>assert.fail('no transport'),()=>ended.push('before'));link.want();link.want();
 link.listen(()=>assert.fail('no late transport'),()=>ended.push('after'));assert.deepEqual(ended,['before','after']);assert.equal(link.live(),false);
});

test('terminal notification detaches event handlers without closing a borrowed transport',()=>{
 const handlers=new Map();let closes=0,ends=0;
 const p={addEventListener(type,fn){handlers.set(type,fn);},removeEventListener(type,fn){if(handlers.get(type)===fn)handlers.delete(type);},start(){},close(){closes++;},terminate(){closes++;},postMessage(){}};
 const link=createBrowserBallzPoseLink();link.attach(p);link.listen(()=>{},()=>{ends++;});handlers.get('message')({data:{k:'ready'}});assert.equal(link.live(),true);
 handlers.get('error')({});assert.equal(ends,1);assert.equal(handlers.size,0);assert.equal(closes,0);link.fail();assert.equal(ends,1);
});
