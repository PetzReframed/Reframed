import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {browserForegroundWindowIndex} from '../../web/petz/browser-native-application-host.js';
import assert from 'node:assert/strict';
import {createBrowserRemoteWorkerObjects,createBrowserRemotePageObjects} from '../../web/petz/browser-remote-objects.js';
import {createBrowserApplicationInputPlatform} from '../../web/petz/browser-application-input-platform.js';

// The two halves joined in one thread: worker calls reach the page handler
// directly; page calls into worker functions are nested while serving.
function pair({serving=true,view,canvasFactory}={}){
 let worker,page,depth=0,requests=0;const posted=[],awaited=[];
 page=createBrowserRemotePageObjects({view,nested:message=>worker.invoke(message),isServing:()=>serving&&depth>0,post:message=>posted.push(message),awaitEvent:(sequence,timeout)=>{awaited.push([sequence,timeout]);return true;}});
 worker=createBrowserRemoteWorkerObjects({canvasFactory,call:message=>{depth++;requests++;try{return JSON.parse(JSON.stringify(page.handle(JSON.parse(JSON.stringify(message)))));}finally{depth--;}}});
 return {worker,page,posted,awaited,requests:()=>requests,remote:value=>worker.proxy(page.register(value),{f:typeof value==='function'?1:undefined})};
}

test('copied records preserve special own keys without changing the prototype in either direction',()=>{
 const {worker,page}=pair();
 const input=JSON.parse('{"nested":{"__proto__":{"flag":true},"constructor":"value"}}');
 const encoded=worker.encode(input);
 assert.equal(Object.hasOwn(encoded.v.nested.v,'__proto__'),true);
 for(const decode of [worker.decode,page.decode]){
  const copy=decode(JSON.parse(JSON.stringify(encoded)));
  assert.deepEqual(copy,input);
  assert.equal(Object.getPrototypeOf(copy.nested),Object.prototype);
  assert.equal(copy.nested.flag,undefined);
 }
});

test('reads, method calls and constructors act on the live page object',()=>{
 const {remote}=pair();
 class Box{constructor(v){this.v=v;}}
 const target={n:4,s:'x',nested:{a:1},items:[1,2],Box,add(a,b){return a+b+this.n;},nan:NaN,missing:undefined};
 const r=remote(target);
 assert.equal(r.n,4);assert.equal(r.s,'x');assert.equal(r.add(1,2),7);assert.ok(Number.isNaN(r.nan));assert.equal(r.missing,undefined);
 assert.equal(r.nested.a,1,'objects cross by handle');assert.equal(r.nested,r.nested,'one proxy per page object');
 const box=new r.Box(9);assert.equal(box.v,9);
 assert.deepEqual([...remote([5,6])],[5,6]);assert.ok('add' in r);assert.ok(!('nope' in r));
});

test('an embedded game uses its own canvas, geometry and event constructors and both windows’ typed arrays',()=>{
 const view=runInNewContext(`({
  HTMLCanvasElement:class {},
  DOMRectReadOnly:class {},
  Event:class {constructor(type){this.type=type;this.cancelable=true;}preventDefault(){this.defaultPrevented=true;}},
  Uint8ClampedArray
 })`);
 const canvas={},bridge=pair({view,serving:false,canvasFactory:()=>canvas});
 const bounds={x:1,y:2,width:3,height:4,top:2,right:4,bottom:6,left:1};
 const pageObject=bridge.remote({
  canvas:new view.HTMLCanvasElement(),bounds:Object.assign(new view.DOMRectReadOnly(),bounds),
  pixels:view.Uint8ClampedArray.of(24,63,12,255),samples:Uint8ClampedArray.of(1,2)
 });
 assert.equal(pageObject.canvas,canvas);
 assert.deepEqual(pageObject.bounds,bounds);
 assert.deepEqual(pageObject.pixels,Uint8ClampedArray.of(24,63,12,255));
 assert.deepEqual(pageObject.samples,Uint8ClampedArray.of(1,2));
 const listener=bridge.page.decode({$:'w',i:1}),wheel=new view.Event('wheel');
 listener.call(view,wheel);
 assert.equal(wheel.defaultPrevented,true);
 assert.equal(bridge.awaited.length,0);
 listener.call(view,new view.Event('pointerdown'));
 assert.equal(bridge.awaited.length,1);
});

test('a foreground query flushes pending writes and samples current page focus in one call',()=>{
 const {remote,requests}=pair(),doc={activeElement:null},leaf={},calls=[];
 const first={contains(active){calls.push('first');return active===leaf;}};
 const second={contains(active){calls.push('second');return active===leaf;}};
 const query=remote(elements=>browserForegroundWindowIndex({ownerDocument:doc},elements));
 const windows=[remote(first),remote(second)],documentProxy=remote(doc);
 documentProxy.activeElement=remote(leaf);
 const start=requests();
 assert.equal(query(windows),0);
 assert.deepEqual(calls,['first']);
 doc.activeElement=second;
 assert.equal(query(windows),1);
 assert.deepEqual(calls,['first','first']);
 doc.activeElement=null;
 assert.equal(query(windows),-1);
 assert.equal(requests()-start,3);
});

test('remote audio and other typed views keep their exact wire bytes in both browser codecs',()=>{
 const {page,worker}=pair();
 const encode=Object.getOwnPropertyDescriptor(Uint8Array.prototype,'toBase64');
 const decode=Object.getOwnPropertyDescriptor(Uint8Array,'fromBase64');
 const data=Uint8Array.from({length:131088},(_,i)=>(i*73+11)&255);
 function check(){
  for(const type of [Uint8Array,Uint8ClampedArray,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array]){
   const view=new type(data.buffer,8,131064/type.BYTES_PER_ELEMENT);
   const wire={ $:'t',c:type.name,d:Buffer.from(data.buffer,view.byteOffset,view.byteLength).toString('base64') };
   for(const [sender,receiver] of [[worker,page],[page,worker]]){
    assert.deepEqual(sender.encode(view),wire);
    const received=receiver.decode(wire);
    assert.equal(received.constructor,type);
    assert.deepEqual(new Uint8Array(received.buffer),data.subarray(8,8+view.byteLength));
   }
  }
  assert.deepEqual(worker.decode({$:'t',c:'Uint8Array',d:' YQ\n'}),Uint8Array.of(97));
  assert.throws(()=>page.decode({$:'t',c:'Uint8Array',d:'a?'}),{name:'InvalidCharacterError'});
 }
 check();
 try{
  if(encode)Object.defineProperty(Uint8Array.prototype,'toBase64',{...encode,value:undefined});
  if(decode)Object.defineProperty(Uint8Array,'fromBase64',{...decode,value:undefined});
  check();
 }finally{
  if(encode)Object.defineProperty(Uint8Array.prototype,'toBase64',encode);
  if(decode)Object.defineProperty(Uint8Array,'fromBase64',decode);
 }
});

test('both endpoints accept only registered typed array names',()=>{
 const {worker,page}=pair();
 for(const endpoint of [worker,page]){
  assert.deepEqual(endpoint.decode(endpoint.encode(new Uint16Array([512]))),new Uint16Array([512]));
  for(const name of ['constructor','toString','UnknownArray']){
   assert.throws(()=>endpoint.decode({$:'t',c:name,d:''}),/Unsupported remote typed array/);
  }
 }
});

test('writes are ordered and delivered before the next synchronous read',()=>{
 const {remote,worker}=pair(),log=[];
 const target={set a(v){log.push(['a',v]);},get a(){return log.length;},b:0};
 const r=remote(target);
 r.a=1;r.b=2;r.a=3;assert.equal(log.length,0,'writes wait for a flush or read');assert.equal(worker.pending,3);
 assert.equal(r.a,2);assert.deepEqual(log,[['a',1],['a',3]]);assert.equal(target.b,2);
 Object.assign(r,{b:7});worker.flush();assert.equal(target.b,7);
});

test('worker functions keep identity and run nested while the page serves',()=>{
 const {remote}=pair(),listeners=new Map(),target={on(type,fn){listeners.set(type,fn);},off(type,fn){if(listeners.get(type)===fn)listeners.delete(type);},fire(type,v){return listeners.get(type)(v);}};
 const r=remote(target),seen=[];const fn=v=>{seen.push(v);return v*2;};
 r.on('x',fn);assert.equal(r.fire('x',21),42,'nested call returns the worker result');assert.deepEqual(seen,[21]);
 r.off('x',fn);assert.equal(listeners.size,0,'the same worker function maps to the same page function');
});

test('page invocations outside a worker call are posted; cancelable events wait',()=>{
 const {page,posted,awaited}=pair({serving:false});
 const fn=page.decode({$:'w',i:1});
 assert.equal(fn('plain'),undefined);assert.equal(posted.length,1);assert.equal(awaited.length,0,'callbacks are asynchronous');
 if(typeof Event==='function'){
  fn(new Event('keydown',{cancelable:true}));assert.equal(awaited.length,1,'cancelable events wait for the listener');
  fn(new Event('pointermove',{cancelable:true}));fn(new Event('ended'));assert.equal(awaited.length,1,'pointer movement and non-cancelable events do not wait');
 }
});

test('worker raw input receives queued pagehide from the page Window and removes its listener on disposal',()=>{
 const {remote,worker,posted,awaited}=pair({serving:false});
 const view=new EventTarget(),doc=Object.assign(new EventTarget(),{defaultView:view});
 const container=remote({ownerDocument:doc,getBoundingClientRect:()=>({left:0,top:0})});
 const input=createBrowserApplicationInputPlatform({container}),get=input.hostServices.getAsyncKeyState;
 doc.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:'Control',keyCode:17}));
 assert.equal(posted.length,1);worker.invoke(posted.shift());assert.equal(get(17),-32767);
 const waits=awaited.length;
 view.dispatchEvent(new Event('pagehide'));
 assert.equal(awaited.length,waits);assert.equal(posted.length,1);
 assert.equal(get(17),-32768,'the page can finish dispatch while the worker callback is still queued');
 worker.invoke(posted.shift());assert.equal(get(17),0);
 input.dispose();view.dispatchEvent(new Event('pagehide'));assert.equal(posted.length,0);
});

test('camera dialog shortcuts cancel on the page before a worker timeout without stealing other keys',()=>{
 const posted=[],awaited=[],page=createBrowserRemotePageObjects({nested:()=>null,isServing:()=>false,post:message=>posted.push(message),awaitEvent:sequence=>{awaited.push(sequence);return false;}});
 const fn=page.decode({$:'w',i:1});
 function send({type='keydown',code='Space',binding='Space',inputType=null,text=false,inert=false,scoped=true,...init}={}){
  const target=new EventTarget(),scope={dataset:{photoShortcut:binding}};
  target.closest=selector=>selector==='[data-photo-shortcut]'?(scoped?scope:null):selector==='[inert]'?(inert?{}:null):selector==='input'?(inputType?{type:inputType}:null):text?{}:null;
  target.addEventListener(type,fn);
  const event=Object.assign(new Event(type,{cancelable:true}),{code,...init});target.dispatchEvent(event);return event.defaultPrevented;
 }
 for(const inputType of [null,'checkbox','radio','button','submit','reset'])for(const type of ['keydown','keyup'])assert.equal(send({inputType,type}),true,`${type} on ${inputType??'dialog'} cancels before the late answer`);
 assert.equal(send({code:'KeyP',binding:'KeyP'}),true,'remapped camera shortcut');
 assert.equal(send({repeat:true}),true,'held shortcut cannot activate a focused control');
 for(const options of [{scoped:false},{binding:''},{code:'KeyP'},{inputType:'text'},{inputType:'number'},{text:true},{inert:true},{ctrlKey:true},{altKey:true},{metaKey:true},{isComposing:true},{type:'click'}])assert.equal(send(options),false,JSON.stringify(options));
 assert.equal(posted.length,awaited.length,'every cancelable event still reaches the worker and waits');
});

test('unsupported values fail explicitly',()=>{
 const {remote}=pair(),r=remote({take(){}});
 assert.throws(()=>r.take(new Map()),/cannot cross/);
 assert.throws(()=>{r[Symbol('x')]=1;},/Symbol/);
});

test('a known method is called again without re-reading the property',()=>{
 const {remote}=pair();let reads=0;
 const r=remote(new Proxy({f(){return 7;}},{get(t,k){if(k==='f')reads++;return t[k];}}));
 assert.equal(r.f(),7);assert.equal(reads,2,'first use: property read plus call');
 assert.equal(r.f(),7);assert.equal(reads,3,'later uses: the call only');
});

test('a late release keeps a page object the page sent again before the release arrived',()=>{
 const page=createBrowserRemotePageObjects({nested:()=>null,isServing:()=>false,post:()=>{},awaitEvent:()=>true}),target={id:'canvas'};
 const first=page.encode(target),again=page.encode(target);assert.equal(first.i,again.i,'one handle per page object');
 // The worker released its proxy after receiving the first copy; the second was still in flight.
 page.handle({o:[{d:first.i,n:1}]});assert.equal(page.object(first.i),target,'the in-flight copy keeps the object');
 page.handle({o:[{d:first.i,n:1}]});assert.throws(()=>page.object(first.i),/Released or unknown page object handle/,'the last release frees it');
 const fresh=page.encode(target);assert.notEqual(fresh.i,first.i,'a freed object gets a new handle');
});
// The game client's wheel listener (WM_MOUSEWHEEL, a port addition) always cancels: the page cancels the wheel and posts it in order without waiting.
test('a wheel reaching a worker listener is cancelled on the page and posted without waiting',()=>{
 const {page,posted,awaited}=pair({serving:false});const fn=page.decode({$:'w',i:1});
 if(typeof Event!=='function')return;
 const wheel=new Event('wheel',{cancelable:true});fn(wheel);assert.equal(wheel.defaultPrevented,true);assert.equal(awaited.length,0);assert.equal(posted.length,1);
 const key=new Event('keydown',{cancelable:true});fn(key);assert.equal(key.defaultPrevented,false);assert.equal(awaited.length,1);assert.equal(posted.length,2);
});
// A subclassed edit's WM_CHAR procedure inserts typed text in the worker: the page cancels the browser's insertion itself
// (still waiting, bounded), so a worker that answers after the bound inserts the text once, not a second time.
test('typed text into a subclassed edit is cancelled on the page even when the worker answers late',()=>{
 if(typeof EventTarget!=='function'||typeof Event!=='function')return;
 const posted=[],awaited=[],page=createBrowserRemotePageObjects({nested:()=>null,isServing:()=>false,post:message=>posted.push(message),awaitEvent:sequence=>{awaited.push(sequence);return false;}});
 const fn=page.decode({$:'w',i:1}),input=(type,init)=>Object.assign(new Event(type,{cancelable:true}),init);
 const edit=dataset=>{const target=new EventTarget();target.dataset=dataset;target.addEventListener('beforeinput',fn);return target;};
 const filtered=edit({nativeSubclassed:'true'}),plain=edit({});
 const typed=input('beforeinput',{inputType:'insertText',data:'C'});filtered.dispatchEvent(typed);
 assert.equal(typed.defaultPrevented,true,'the browser does not insert it');assert.equal(awaited.length,1,'the page still waits for the worker');assert.equal(posted.length,1,'the worker still receives it');
 for(const init of [{inputType:'deleteContentBackward',data:null},{inputType:'insertFromPaste',data:'xy'}]){const other=input('beforeinput',init);filtered.dispatchEvent(other);assert.equal(other.defaultPrevented,false,`${init.inputType} stays the edit control's own`);}
 const unfiltered=input('beforeinput',{inputType:'insertText',data:'C'});plain.dispatchEvent(unfiltered);assert.equal(unfiltered.defaultPrevented,false,'an edit without a WM_CHAR procedure inserts natively');
 assert.equal(posted.length,4);assert.equal(awaited.length,4);
});
// While the worker owes typed text to a subclassed edit (it did not insert it within the bound), later events on that edit
// wait for the worker up to the hold bound, so Backspace, paste, caret keys and presses apply after the text, in the order made.
test('events on an edit the worker owes typed text to are held until the worker has caught up',()=>{
 if(typeof EventTarget!=='function'||typeof Event!=='function')return;
 const waits=[],answers=[],page=createBrowserRemotePageObjects({nested:()=>null,isServing:()=>false,post(){},awaitEvent:(sequence,timeout)=>{waits.push(timeout);return answers.shift();},eventTimeoutMilliseconds:250,eventHoldMilliseconds:5000});
 const fn=page.decode({$:'w',i:1}),input=(type,init)=>Object.assign(new Event(type,{cancelable:true}),init);
 const edit=()=>{const target=new EventTarget();target.dataset={nativeSubclassed:'true'};for(const type of ['beforeinput','keydown','pointerdown'])target.addEventListener(type,fn);return target;};
 const name=edit(),other=edit(),send=(target,type,init,answer)=>{answers.push(answer);const event=input(type,init);target.dispatchEvent(event);return [waits.at(-1),event.defaultPrevented];};
 const letter={inputType:'insertText',data:'c'},back={inputType:'deleteContentBackward',data:null},paste={inputType:'insertFromPaste',data:'xy'};
 assert.deepEqual(send(name,'beforeinput',letter,true),[250,true],'the worker answers: the usual bound');
 assert.deepEqual(send(name,'beforeinput',back,true),[250,false],'nothing owed: no hold');
 assert.deepEqual(send(name,'beforeinput',letter,false),[250,true],'typed text the worker has not inserted yet');
 assert.deepEqual(send(other,'keydown',{key:'a'},false),[250,false],'another target is not held');
 assert.deepEqual(send(name,'beforeinput',back,true),[5000,false],'Backspace waits for the owed text, then is still the browser action');
 assert.deepEqual(send(name,'keydown',{key:'ArrowLeft'},true),[250,false],'the worker caught up: no more hold');
 assert.deepEqual(send(name,'beforeinput',letter,false),[250,true]);assert.deepEqual(send(name,'beforeinput',paste,true),[5000,false],'paste is held too');
 assert.deepEqual(send(name,'beforeinput',letter,false),[250,true]);assert.deepEqual(send(name,'pointerdown',{},true),[5000,false],'and a press that would move the caret');
 // A worker that does not answer within the hold is not waited for like that again until it answers.
 assert.deepEqual(send(name,'beforeinput',letter,false),[250,true]);assert.deepEqual(send(name,'keydown',{key:'Backspace'},false),[5000,false],'held in vain');
 assert.deepEqual(send(name,'beforeinput',letter,false),[250,true]);assert.deepEqual(send(name,'keydown',{key:'Backspace'},false),[250,false],'no second long wait');
 assert.deepEqual(send(name,'keydown',{key:'a'},true),[250,false]);assert.deepEqual(send(name,'beforeinput',letter,false),[250,true]);assert.deepEqual(send(name,'beforeinput',back,true),[5000,false],'answering again: held again');
});
