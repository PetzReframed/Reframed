import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeBrowserFrameMotion,composeBrowserFramePoses,browserFramePhase,browserFramePhases} from '../../web/petz/browser-frame-motion.js';
import {createBrowserFrameProducer,carryBrowserFrameOverlays} from '../../web/petz/browser-frame-producer.js';
import {createBrowserNameTagFrames} from '../../web/petz/browser-name-tag-frames.js';
import {createBrowserFrameGpu} from '../../web/petz/browser-frame-gpu.js';
import {browserFramePhaseRate} from '../../web/shared/browser-game-speed.js';
import {browserBallzPoseWorkerAllowed,createBrowserBallzPoseWorker,createBrowserBallzPoseLink} from '../../web/petz/browser-ballz-pose-link.js';

// Run the complete factory with its real dependencies and observe its private
// queues and transfer result without replacing presentation or scheduling.
const source=readFileSync(new URL('../../web/petz/browser-frame-display.js',import.meta.url),'utf8');
const moduleBody=source.replace(/^import .+;$/gm,'');

const marker='return api;';
assert.equal(source.split(marker).length,2);
const body=moduleBody.replace('export function','function').replace(marker,'observeQueues(waiters,()=>overlays,takeDirectRecords);'+marker);
const dependencies={createBrowserNameTagFrames,composeBrowserFrameMotion,composeBrowserFramePoses,browserFramePhase,browserFramePhases,createBrowserFrameProducer,carryBrowserFrameOverlays,createBrowserFrameGpu,browserFramePhaseRate,browserBallzPoseWorkerAllowed,createBrowserBallzPoseWorker,createBrowserBallzPoseLink};
const factory=new Function(...Object.keys(dependencies),'queueMicrotask','observeQueues',body+';return (view,options)=>createBrowserFrameDisplay(view,options,createBrowserFrameProducer);');

function fixture(scheduleMicrotask=queueMicrotask){
 const drains={waiters:[],overlays:[]},frames=new Map();let id=0,now=0,takeDirectRecords,directQueue;
 const create=factory(...Object.values(dependencies),scheduleMicrotask,(waiters,getOverlays,take)=>{
  takeDirectRecords=take;
  directQueue=getOverlays;const overlays=getOverlays();
  for(const [name,queue] of Object.entries({waiters,overlays}))Object.defineProperty(queue,'splice',{value(...args){const result=Array.prototype.splice.apply(this,args);drains[name].push(result.length);return result;}});
 });
 const view={performance:{now:()=>now},requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id),ImageData:class{constructor(data,width,height){Object.assign(this,{data,width,height});}}};
 const presenter=create(view);
 const canvas=()=>{const draws=[],pixels=[],context={drawImage(source,x,y){draws.push([source,x,y,this.globalCompositeOperation]);},putImageData(image,x,y){pixels.push({bytes:[...image.data],x,y,width:image.width,height:image.height});}};return{width:1,height:1,draws,pixels,getContext:()=>context};};
 const run=time=>{now=time;const pending=[...frames.values()];frames.clear();for(const fn of pending)fn(time);return pending.length;};
 return{presenter,canvas,run,drains,frames,takeDirectRecords,get directQueue(){return directQueue();}};
}
const record=(element,seq=1,styles=[])=>({element,seq,x:seq,y:2,hidden:false,styles});

test('20 FPS publications reuse one mark-clearing microtask callback per presenter',()=>{
 const tasks=[],peerTasks=[];
 const f=fixture(fn=>tasks.push(fn)),peer=fixture(fn=>peerTasks.push(fn));
 const a=f.canvas(),b=f.canvas(),other=peer.canvas();
 try{
  f.presenter.setFrameRate(20);peer.presenter.setFrameRate(20);
  f.presenter.bind(a,f.canvas());f.presenter.bind(b,f.canvas());
  peer.presenter.bind(other,peer.canvas());
  for(let i=0;i<3;i++){
   f.presenter.invalidate(a);f.presenter.invalidate(a);f.presenter.invalidate(b);
   assert.equal(tasks.length,i+1);
   tasks[i]();
   f.run(i*50);
  }
  peer.presenter.invalidate(other);
  assert.equal(peerTasks.length,1,'the other presenter still marks this as the original publication');
  peerTasks[0]();peer.run(0);
  assert.deepEqual(f.presenter.stats(),{published:6,presented:6,skipped:0,intervals:[50,50,50,50]});
  assert.equal(peer.presenter.stats().published,1);
  assert.notEqual(tasks[0],peerTasks[0]);
  assert.equal(new Set(tasks).size,1);
 }finally{f.presenter.dispose();peer.presenter.dispose();}
});

for(const remaining of ['waiter','other overlay','nothing'])
test('retiring a canvas preserves pending presentation work: '+remaining,()=>{
 const f=fixture(),backing=f.canvas(),other=f.canvas(),element={style:{}};
 let calls=0;
 try{
  f.presenter.bind(other,f.canvas());f.presenter.bind(backing,f.canvas());f.run(0);
  f.presenter.invalidate(backing);
  if(remaining==='waiter')f.presenter.afterPresent(()=>calls++);
  if(remaining==='other overlay')f.presenter.overlay(other,record(element,7));
  f.presenter.unbind(backing);
  assert.equal(f.run(16),remaining==='nothing'?0:1);
  assert.equal(calls,remaining==='waiter'?1:0);
  assert.equal(element.style.left,remaining==='other overlay'?'7px':undefined);
  assert.equal(f.run(32),0);
 }finally{f.presenter.dispose();}
});

test('direct overlay transfers allocate a record list only for matching backings',()=>{
 const f=fixture(),a=f.canvas(),b=f.canvas(),events=[];
 const styled=label=>record({style:{}},1,[[{style:{set color(value){events.push(value);}}},'color',label]]);
 try{
  f.presenter.bind(a,f.canvas());f.presenter.bind(b,f.canvas());
  assert.equal(f.takeDirectRecords(a),null);
  f.presenter.overlay(a,styled('a1'));
  assert.equal(f.takeDirectRecords(b),null);
  f.presenter.overlay(b,styled('b'));f.presenter.overlay(a,styled('a2'));
  f.presenter.invalidate(a);f.run(0);
  assert.deepEqual(events,['b','a1','a2']);
  assert.equal(f.takeDirectRecords(a),null);
 }finally{f.presenter.dispose();}
});

test('20 Hz repaints retain already ordered direct controls through repeated canvas invalidation',()=>{
 const f=fixture(),backing=f.canvas(),visible=f.canvas(),events=[];
 const first={style:{}},second={style:{}},label={style:{set color(value){events.push(value);}}};
 try{
  f.presenter.setFrameRate(20);f.presenter.bind(backing,visible);f.run(0);
  f.presenter.overlay(backing,record(first,4,[[label,'color','first']]));
  f.presenter.overlay(backing,record(second,9,[[label,'color','second']]));
  const original=f.directQueue.slice();let replacements=0;
  for(let i=0;i<3;i++){
   f.presenter.invalidate(backing);
   for(let j=0;j<original.length;j++)if(f.directQueue[j]!==original[j])replacements++;
  }
  f.run(50);
  assert.deepEqual(visible.draws,[[backing,0,0,'copy'],[backing,0,0,'copy']]);
  assert.deepEqual(events,['first','second']);assert.deepEqual([first.style.left,second.style.left],['4px','9px']);
  assert.equal(replacements,0);
 }finally{f.presenter.dispose();}
});

test('empty presenter queues allocate no splice result arrays for backing publications',()=>{
 const f=fixture(),backing=f.canvas(),visible=f.canvas();
 try{
  f.presenter.bind(backing,visible);assert.equal(f.run(0),1);
  f.presenter.invalidate(backing);assert.equal(f.run(50),1);
  assert.deepEqual(visible.draws,[[backing,0,0,'copy'],[backing,0,0,'copy']]);
  assert.equal(f.presenter.frames(),2);assert.equal(f.run(100),0);
  assert.deepEqual(f.drains,{waiters:[],overlays:[]},'no empty result arrays at either presentation');
 }finally{f.presenter.dispose();}
});

test('replacing a submitted bitmap preserves overlays queued by its close callback before direct controls',()=>{
 const f=fixture(),backing=f.canvas(),visible=f.canvas(),events=[];
 const item=label=>record({style:{}},1,[[{style:{set color(value){events.push(value);}}},'color',label]]);
 try{
  f.presenter.bind(backing,visible);f.run(0);
  f.presenter.submit(visible,{close(){f.presenter.overlay(backing,item('during close'));}});
  f.presenter.overlay(backing,item('queued'));f.presenter.invalidate(backing);f.run(50);
  assert.deepEqual(events,['during close','queued']);
  assert.equal(visible.draws.at(-1)[0],backing);
 }finally{f.presenter.dispose();}
});

test('matching overlay transfer preserves both orders without a splice result per match',()=>{
 const f=fixture(),a=f.canvas(),b=f.canvas(),c=f.canvas(),events=[];
 const style={set color(label){events.push(label);}};
 try{
  for(const backing of [a,b,c])f.presenter.bind(backing,f.canvas());
  for(const [backing,label] of [[c,'c1'],[a,'a1'],[b,'b1'],[a,'a2'],[c,'c2'],[b,'b2'],[a,'a3']]){
   f.presenter.overlay(backing,record({style:{}},1,[[{style},'color',label]]));
  }
  f.presenter.invalidate(a);
  f.presenter.unbind(b);
  assert.deepEqual(f.drains.overlays,[],'invalidate and unbind retain no per-match splice results');
  f.run(0);
  assert.deepEqual(events,['c1','c2','a1','a2','a3']);
  assert.deepEqual(f.drains.overlays,[],'presentation detaches the batch before invoking style setters');
 }finally{f.presenter.dispose();}
});

test('native-rate control batches paint once in submission order without copying queued entries',()=>{
 const f=fixture(),backing=f.canvas(),visible=f.canvas(),events=[];
 const elements=Array.from({length:4},()=>({style:{}})),queues=[];
 const label={style:{set color(value){events.push(value);}}};
 try{
  f.presenter.setFrameRate(20);f.presenter.bind(backing,visible);
  for(let tick=0;tick<3;tick++){
   queues.push(f.directQueue);
   for(let i=0;i<elements.length;i++){
    const seq=tick*elements.length+i;
    f.presenter.overlay(backing,record(elements[i],seq,[[label,'color',seq]]));
   }
   f.presenter.invalidate(backing);f.run(tick*50);
  }
  assert.deepEqual(events,Array.from({length:12},(_,i)=>i));
  assert.deepEqual(elements.map(e=>e.style.left),['8px','9px','10px','11px']);
  assert.deepEqual(visible.draws,Array.from({length:3},()=>[backing,0,0,'copy']));
  assert.deepEqual(f.drains.overlays,[],'no splice copies of the three batches');
  assert.notEqual(queues[0],queues[1]);assert.equal(queues[0],queues[2],'the first detached queue is empty and reusable');
  assert.ok(queues.every(q=>q.length===0));
 }finally{f.presenter.dispose();}
});

test('empty presenter queues allocate no splice result arrays across exact pixel phases',()=>{
 const f=fixture(),visible=f.canvas(),base=Uint8ClampedArray.of(7,11,19,255);let closes=0;
 const bitmap={width:1,height:1,close(){closes++;}};
 try{
  f.presenter.submit(visible,bitmap,null,1);
  const poses=[31,63].map((value,i)=>({t:(i+1)/3,x:0,y:0,width:1,height:1,
   pixels:Uint8Array.of(value,value,value),mask:Uint8Array.of(1)}));
  const erase={x:0,y:0,width:1,height:1,native:Uint8Array.of(19,11,7),under:Uint8Array.of(0,0,0)};
  f.presenter.submitPoses(visible,{frame:1,x:0,y:0,width:1,height:1,base,pets:[{erase,poses}]});
  for(const time of [0,20,50])assert.equal(f.run(time),1);
  assert.deepEqual(visible.pixels,[[31,31,31,255],[63,63,63,255],[7,11,19,255]].map(bytes=>({bytes,x:0,y:0,width:1,height:1})));
  assert.equal(closes,1);assert.equal(f.presenter.frames(),3);assert.equal(f.frames.size,0);
  assert.deepEqual(f.drains,{waiters:[],overlays:[]},'two empty arrays avoided per phase');
 }finally{f.presenter.dispose();}
});

test('a throwing overlay setter releases its batch and keeps reentrant control placements',()=>{
 const f=fixture(),backing=f.canvas(),events=[],failure=Error('style rejected');
 const item=value=>record({style:{}},1,[[{style:{set color(label){events.push(label);}}},'color',value]]);
 try{
  const batch=f.directQueue;
  const setter={style:{set color(_value){
   f.presenter.overlay(backing,item('nested 1'));f.presenter.overlay(backing,item('nested 2'));
   f.run(1);
   f.presenter.overlay(backing,item('next frame'));throw failure;
  }}};
  f.presenter.overlay(backing,record({style:{}},1,[[setter,'color','trigger']]));
  f.presenter.overlay(backing,item('never reached'));
  assert.throws(()=>f.run(0),e=>e===failure);
  assert.equal(batch.length,0);assert.deepEqual(events,['nested 1','nested 2']);
  f.run(2);assert.deepEqual(events,['nested 1','nested 2','next frame']);
 }finally{f.presenter.dispose();}
});

test('direct overlay ownership: a rebind during presentation discards the retired window placements',()=>{
 const f=fixture(),backing=f.canvas(),oldVisible=f.canvas(),newVisible=f.canvas(),other=f.canvas();
 const element={style:{},hidden:true},independent={style:{},hidden:true},events=[];
 const label={style:{set color(value){events.push(value);}}};
 const setter={style:{set color(value){
  events.push(value);
  f.presenter.unbind(backing);
  f.presenter.bind(backing,newVisible);
  f.presenter.overlay(backing,record(element,2,[[label,'color','replacement']]));
 }}};
 try{
  f.presenter.bind(backing,oldVisible);f.presenter.bind(other,f.canvas());f.run(0);
  f.presenter.overlay(backing,record({style:{}},1,[[setter,'color','rebind']]));
  // A higher stale sequence would also mask the replacement on this element.
  f.presenter.overlay(backing,record(element,9,[[label,'color','retired']]));
  f.presenter.overlay(other,record(independent,3,[[label,'color','independent']]));
  f.run(16);
  assert.deepEqual(events,['rebind','independent']);
  assert.deepEqual(element,{style:{},hidden:true});
  assert.equal(independent.style.left,'3px');
  assert.equal(newVisible.draws.length,0);
  f.run(32);
  assert.deepEqual(events,['rebind','independent','replacement']);
  assert.deepEqual(element,{style:{left:'2px',top:'2px'},hidden:false});
  assert.deepEqual(newVisible.draws,[[backing,0,0,'copy']]);
  assert.equal(f.frames.size,0);
 }finally{f.presenter.dispose();}
});

test('direct overlay ownership: a placement queued before its canvas first binds still applies',()=>{
 const f=fixture(),backing=f.canvas(),visible=f.canvas(),element={style:{},hidden:true};
 const setter={style:{set color(_value){f.presenter.bind(backing,visible);}}};
 try{
  f.presenter.overlay(f.canvas(),record({style:{}},1,[[setter,'color','bind']]));
  f.presenter.overlay(backing,record(element,4));
  f.run(0);
  assert.deepEqual(element,{style:{left:'4px',top:'2px'},hidden:false});
  assert.equal(visible.draws.length,0);
  f.run(16);
  assert.deepEqual(visible.draws,[[backing,0,0,'copy']]);
 }finally{f.presenter.dispose();}
});

test('single presentation callbacks follow each visible paint without allocating removal arrays',()=>{
 const f=fixture(),backing=f.canvas(),visible=f.canvas(),observed=[];
 try{
  f.presenter.bind(backing,visible);
  function afterPaint(){
   observed.push(visible.draws.length);
   if(observed.length<4){
    f.presenter.invalidate(backing);
    f.presenter.afterPresent(afterPaint);
   }
  }
  f.presenter.afterPresent(afterPaint);
  for(let i=1;i<=4;i++){
   assert.equal(f.run(i*50),1);
   assert.equal(observed.length,i);
  }
  assert.deepEqual(observed,[1,2,3,4]);assert.equal(f.frames.size,0);
  assert.deepEqual(f.drains.waiters,[]);
 }finally{f.presenter.dispose();}
});

test('nonempty presenter drains retain snapshot order and defer reentrant entries',()=>{
 const f=fixture(),backing=f.canvas(),first={style:{},hidden:true},second={style:{},hidden:true},events=[];
 const styled={style:{set color(value){events.push(value);f.presenter.overlay(backing,record(second,2));}}};
 try{
  f.presenter.overlay(backing,record(first,1,[[styled,'color','overlay1']]));
  f.presenter.afterPresent(()=>{events.push('callback1');f.presenter.afterPresent(()=>events.push('callback2'));});
  f.run(0);assert.deepEqual(events,['overlay1','callback1']);
  assert.equal(first.style.left,'1px');assert.equal(second.style.left,undefined);
  assert.deepEqual(f.drains,{waiters:[],overlays:[]});
  f.run(16);assert.deepEqual(events,['overlay1','callback1','callback2']);
  assert.equal(second.style.left,'2px');assert.equal(second.hidden,false);
  assert.deepEqual(f.drains,{waiters:[],overlays:[]});assert.equal(f.frames.size,0);
 }finally{f.presenter.dispose();}
});

test('an overlay setter may enqueue a completion callback for the same presentation',()=>{
 const f=fixture(),events=[],element={style:{},hidden:true};
 const styled={style:{set color(value){events.push(value);f.presenter.afterPresent(()=>events.push('callback'));}}};
 try{
  f.presenter.overlay(f.canvas(),record(element,1,[[styled,'color','overlay']]));
  f.run(0);assert.deepEqual(events,['overlay','callback']);assert.equal(element.style.top,'2px');
  assert.deepEqual(f.drains,{waiters:[],overlays:[]});
  // The existing reentrant request is retained even though its callback ran.
  assert.equal(f.run(16),1);assert.deepEqual(events,['overlay','callback']);
 }finally{f.presenter.dispose();}
});

test('a caught bitmap close error during overlay disposal suppresses the singleton waiter',()=>{
 const f=fixture(),visible=f.canvas(),error=Error('bitmap close failed');
 let caught,closes=0,callbacks=0;
 const styled={style:{set color(value){
  f.presenter.submit(visible,{close(){closes++;throw error;}});
  try{f.presenter.dispose();}catch(reason){caught=reason;}
 }}};
 f.presenter.overlay(f.canvas(),record({style:{}},1,[[styled,'color','red']]));
 f.presenter.afterPresent(()=>callbacks++);
 assert.equal(f.run(0),1);
 assert.equal(caught,error);assert.equal(closes,1);assert.equal(callbacks,0);
 assert.deepEqual(f.drains.waiters,[]);assert.equal(f.run(16),0);
});

test('disposal during a drained callback suppresses remaining snapshot callbacks',()=>{
 const f=fixture(),events=[];
 try{
  f.presenter.afterPresent(()=>{events.push('first');f.presenter.afterPresent(()=>events.push('later'));f.presenter.dispose();});
  f.presenter.afterPresent(()=>events.push('second'));
  assert.equal(f.run(0),1);assert.deepEqual(events,['first']);assert.deepEqual(f.drains.waiters,[2]);
  assert.equal(f.frames.size,0);assert.equal(f.run(16),0);
 }finally{f.presenter.dispose();}
});

test('two distinct overlay placements reuse the incoming batch and retain older styles or newer positions',()=>{
 const first={},second={};
 const placement=(element,seq)=>({element,seq,styles:[],dx:4,dy:0});
 const previous=[placement(first,2),placement(second,3)];
 const next=[placement(first,4),placement(second,5)];
 const resting={...next[0],dx:0};
 const carrying=[resting,next[1]];
 const settled=carryBrowserFrameOverlays(carrying,null);
 assert.equal(settled[0],resting);
 assert.deepEqual(settled[1],{...next[1],dx:0});
 assert.equal(carrying[1].dx,4);
 assert.equal(carryBrowserFrameOverlays(settled,[]),settled);
 assert.equal(carryBrowserFrameOverlays(null,next),next);
 assert.equal(carryBrowserFrameOverlays(previous,next),next);
 const stale=[placement(first,1),next[1]];
 assert.deepEqual(carryBrowserFrameOverlays(previous,stale),[{...previous[0],dx:0},next[1]]);
 previous[1].styles=[[second,'color','red']];
 assert.deepEqual(carryBrowserFrameOverlays(previous,next),[{...previous[1],dx:0},...next]);
 assert.deepEqual(carryBrowserFrameOverlays(null,[next[0],next[0]]),[next[0]]);
});
