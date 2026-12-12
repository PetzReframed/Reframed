import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import v8 from 'node:v8';
import vm from 'node:vm';
import {createBrowserFramePresenter} from '../../web/petz/browser-frame-presenter.js';
import {composeBrowserFramePoses} from '../../web/petz/browser-frame-motion.js';
import {createBrowserWorkerCanvases} from '../../web/petz/browser-worker-canvas.js';
import {createBrowserCaseSearch,createBrowserCaseMenuToggle} from '../../web/petz/browser-case-search.js';
import {createBrowserRemotePageObjects,createBrowserRemoteWorkerObjects} from '../../web/petz/browser-remote-objects.js';
const read=name=>readFileSync(new URL('../../web/petz/'+name,import.meta.url),'utf8');
v8.setFlagsFromString('--expose-gc');
const gc=vm.runInNewContext('gc');
const collect=async()=>{for(let i=0;i<6;i++){gc();await new Promise(resolve=>setImmediate(resolve));}};
const hostSource=read('browser-native-application-host.js'),connectBody=hostSource.slice(hostSource.indexOf('export function connectBrowserPageWorker'),hostSource.indexOf('export async function createBrowserNativeApplicationWorker')).replace('export function','function');

// Actual page presenter/object table and connector, with an inert transport.
// drainNext models a remote handle release being served before a queued event.
function pageFixture(makePresenter=createBrowserFramePresenter){
 const frames=new Map(),forwarded=[],lookups=[];let next=1,objects,drainNext=null;
 const view={performance:{now:()=>0},requestAnimationFrame:fn=>{const id=next++;frames.set(id,fn);return id;},cancelAnimationFrame:id=>frames.delete(id)};
 const canvas=()=>{const draws=[],context={drawImage:image=>draws.push(image)};return{width:1,height:1,draws,getContext:()=>context};};
 const worker={postMessage(){}};
 const names=['createBrowserRemoteChannelBuffer','createBrowserFrameDisplay','createBrowserBallzPoseWorker','createBrowserRemotePageObjects','createBrowserRemotePageChannel','createBrowserPageSound','mirrorBrowserAudioState','createBrowserRemoteSharedWord'];
 const connect=new Function(...names,connectBody+';return connectBrowserPageWorker;')(
  ()=>({}),makePresenter,()=>assert.fail('no pose worker in fixture'),options=>{objects=createBrowserRemotePageObjects(options);return{...objects,object(id){lookups.push(id);return objects.object(id);}};},
  ()=>({drain(){const work=drainNext;drainNext=null;work?.();}}),()=>assert.fail('no audio'),()=>assert.fail('no audio'),()=>assert.fail('no audio'));
 const bridge=connect({view,worker,roots:{},onMessage:message=>forwarded.push(message)});
 const send=data=>worker.onmessage({data}),register=visible=>objects.register(visible);
 const release=id=>objects.handle({o:[{d:id,n:0}]},true);
 return{bridge,canvas,send,register,release,frames,forwarded,lookups,objects:()=>objects,drainNext:fn=>{drainNext=fn;},run(){const work=[...frames.values()];frames.clear();for(const fn of work)fn(0);}};
}
const header=frame=>({frame,x:0,y:0,width:1,height:1,base:Uint8ClampedArray.of(4,5,6,255),pets:[{key:'pet:'+frame,dx:0,dy:0,erase:{x:0,y:0,width:1,height:1,under:new Uint8Array(3),native:new Uint8Array(3)},poses:[]}]});
const bitmap=()=>({width:1,height:1,closed:0,close(){this.closed++;}});

test('moving the Case search sends position-only overlays through both worker bridges',()=>{
 const styleLists=[];
 const page=pageFixture((...options)=>{
  const presenter=createBrowserFramePresenter(...options);
  return {...presenter,submit(...args){styleLists.push(args[4][0].styles);presenter.submit(...args);}};
 });
 const visible=page.canvas(),handles=new Map(),messages=[];
 const handleOf=element=>{if(!handles.has(element))handles.set(element,page.register(element));return handles.get(element);};
 const source=read('browser-worker-bridge.js'),body=source.slice(source.indexOf('export function connectBrowserWorkerPage')).replace('export function','function');
 let send;
 const connect=new Function('createBrowserRemoteWorkerChannel','createBrowserWorkerCanvases','createBrowserRemoteWorkerObjects','browserFrameTransfers',body+';return connectBrowserWorkerPage;')(
  ()=>({}),options=>{send=options.send;return{};},()=>({handleOf}),()=>[]);
 connect({buffer:{},roots:{},post:message=>messages.push(structuredClone(message))});
 const element=()=>({style:{},dataset:{},setAttribute(){},appendChild(){},addEventListener(){},focus(){}});
 const host={...element(),ownerDocument:{createElement:element}},records=[];
 const search=createBrowserCaseSearch({},{uiConfiguration:{},client:()=>host,overlay:r=>records.push(r)});
 const state={field3c60:1,field3de8:100,field3dec:200,field3df0:300,field144:150,field14c:400},actor={execution:state};
 const publish=frame=>{
  const record=records.at(-1);Object.freeze(record.styles);Object.freeze(record);
  send(visible,{width:1,height:1},null,frame,[record],false);
  page.send(messages.at(-1));page.run();
 };
 try{
  page.bridge.presenter.setFrameRate(20);search.input(actor,()=>{});search.drawn(actor);publish(1);
  const first=records[0],field=first.styles[0][0];
  assert.equal(field.style.width,'199px');assert.equal(first.element.style.left,'98px');
  for(const frame of [2,3]){
   state.field3de8+=10;state.field3df0+=10;search.drawn(actor);
   assert.deepEqual(records.at(-1).styles,[]);publish(frame);
   assert.equal(first.element.style.left,`${state.field3de8-2}px`);assert.equal(field.style.width,'199px');
  }
  // Older workers included an explicit empty list on a position-only publication.
  const legacy=structuredClone(messages.at(-1));Object.assign(legacy.o[0],{styles:[],seq:4,x:140});legacy.f=4;
  page.send(legacy);page.run();assert.equal(first.element.style.left,'140px');
  assert.deepEqual(messages.map(m=>Object.hasOwn(m.o[0],'styles')),[true,false,false]);
  assert.equal(styleLists[1],styleLists[2]);assert.equal(styleLists[1],styleLists[3]);
  assert.ok(Object.isFrozen(styleLists[1]));
 }finally{page.bridge.dispose();}
});

// Port addition (browser-case-controls.js): the part of the Case's gear that a frame shows reaches the page from
// the worker as a clip-path of that frame's records.
test('the Case gear\'s clip-path crosses both worker bridges and clips its button with its frame',()=>{
 const page=pageFixture(),visible=page.canvas(),handles=new Map(),messages=[];
 const handleOf=element=>{if(!handles.has(element))handles.set(element,page.register(element));return handles.get(element);};
 const source=read('browser-worker-bridge.js'),body=source.slice(source.indexOf('export function connectBrowserWorkerPage')).replace('export function','function');
 let send;
 const connect=new Function('createBrowserRemoteWorkerChannel','createBrowserWorkerCanvases','createBrowserRemoteWorkerObjects','browserFrameTransfers',body+';return connectBrowserWorkerPage;')(
  ()=>({}),options=>{send=options.send;return{};},()=>({handleOf}),()=>[]);
 connect({buffer:{},roots:{},post:message=>messages.push(structuredClone(message))});
 // The worker's side: a 60 x 50 screen surface (rows bottom-up) with a medium Case at (10, 5)..(50, 45); its gear is at
 // (26, 13), and a toy drawn after the Case covers the menu button's last four columns.
 const W=60,H=50,pixels=new Uint8Array(W*H*3),destination={},fill=(l,t,r,b,v)=>{for(let y=t;y<b;y++)for(let x=l;x<r;x++)pixels.fill(v,((H-1-y)*W+x)*3,((H-1-y)*W+x)*3+3);};
 const world={getNativeTextureOrigin:(_s,o)=>Object.assign(o,{field0:0,field4:0}),getNativeTextureRectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:W,fieldc:H}),getNativeTextureStride:()=>W*3,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels:()=>{}};
 const element=()=>({style:{},dataset:{},hidden:false,children:[],appendChild(child){this.children.push(child);}});
 const host={...element(),ownerDocument:{createElement:element}},gear=element(),records=[];
 const toggle=createBrowserCaseMenuToggle(world,{client:()=>host,button:()=>gear,overlay:r=>records.push(r)});
 const box={execution:{field3c24:{},field3c60:0,field140:10,field144:5,field148:50,field14c:45}},clip={field0:10,field4:5,field8:50,fieldc:45};
 toggle.input();world.nativeCaseControls.composing(destination);toggle.drawn(box);fill(10,5,50,45,200);world.nativeCaseControls.painted(box,destination,clip);
 fill(44,0,60,50,7);world.nativeCaseControls.composed(destination);toggle.endUpdate();
 try{
  page.bridge.presenter.setFrameRate(20);
  send(visible,{width:1,height:1},null,1,records,false);page.send(messages.at(-1));page.run();
  assert.deepEqual(messages.at(-1).o.map(o=>o.styles?.map(([,k,v])=>[k,v])??[]),[[],[['clipPath',"path('M0 0H18V24H0Z')"]]]);
  assert.deepEqual([host.children[0].style.left,host.children[0].style.top,host.children[0].hidden,gear.style.clipPath],['26px','13px',false,"path('M0 0H18V24H0Z')"]);
 }finally{page.bridge.dispose();}
});

test('page bridge ends a native worker bitmap at its first paint when no poses follow',()=>{
 const f=pageFixture(),visible=f.canvas(),id=f.register(visible),image=bitmap();
 try{
  f.bridge.presenter.setFrameRate(20);
  f.send({k:'frame',i:id,b:image,f:1,expectsPoses:false});
  f.run();assert.deepEqual(visible.draws,[image]);assert.equal(image.closed,1);assert.equal(f.frames.size,0);
 }finally{f.bridge.dispose();}
});

test('worker retirement releases an early header after remote handle release without resolving the retired handle',{concurrency:false},()=>{
 const f=pageFixture(),visible=f.canvas(),other=f.canvas(),id=f.register(visible),otherId=f.register(other),old=header(1),live=header(2),set=Map.prototype.set;let early;
 Map.prototype.set=function(key,value){if(key===visible&&value?.poses===old)early=this;return set.call(this,key,value);};
 try{
  f.send({k:'poses',i:id,p:old});f.send({k:'poses',i:otherId,p:live});assert.equal(early.get(visible).poses,old);assert.equal(early.get(visible).owned,true);
  assert.equal(early.get(other).poses,live);assert.equal(early.get(other).owned,true);
  f.drainNext(()=>f.release(id));const reads=f.lookups.length;f.send({k:'frameRetired',i:id});
  assert.throws(()=>f.objects().object(id),/Released or unknown/);assert.equal(f.lookups.length,reads,'retirement uses the received-publication owner');
  assert.equal(early.has(visible),false,'retirement releases the early header and its pixel arrays');assert.equal(early.get(other).poses,live,'unrelated early header remains');
  f.send({k:'frameRetired',i:id});f.send({k:'frameRetired',i:99999});assert.equal(f.lookups.length,reads);assert.deepEqual(f.forwarded,[],'retirement events are consumed by the bridge');
 }finally{Map.prototype.set=set;f.bridge.dispose();}
});

test('worker retirement closes only its queued bitmap and permits a new publication using the same live handle',()=>{
 const f=pageFixture(),visible=f.canvas(),other=f.canvas(),id=f.register(visible),otherId=f.register(other),old=bitmap(),live=bitmap(),next=bitmap();
 try{
  f.send({k:'frame',i:id,b:old,f:1});f.send({k:'frame',i:otherId,b:live,f:2});f.send({k:'frameRetired',i:id});
  assert.equal(old.closed,1);assert.equal(live.closed,0);assert.equal(f.frames.size,1,'other visible keeps its presentation request');
  f.run();assert.deepEqual(visible.draws,[]);assert.deepEqual(other.draws,[live]);assert.equal(live.closed,1);
  f.send({k:'frame',i:id,b:next,f:3});f.send({k:'frameRetired',i:id});f.send({k:'frameRetired',i:id});assert.equal(next.closed,1);assert.deepEqual(visible.draws,[]);
 }finally{f.bridge.dispose();}
});

test('normal publications keep strict unknown-handle errors and page handles are not recycled',()=>{
 const f=pageFixture(),visible=f.canvas(),id=f.register(visible);
 try{
  f.release(id);const newId=f.register(visible);assert.ok(newId>id);assert.equal(f.objects().object(newId),visible);
  assert.throws(()=>f.send({k:'poses',i:id,p:header(1)}),/Released or unknown/);
  const image=bitmap();try{assert.throws(()=>f.send({k:'frame',i:id,b:image,f:1}),/Released or unknown/);}finally{image.close();}
 }finally{f.bridge.dispose();}
});

// A worker canvas dropped right after its last frame, as a window's canvas is when the window closes. The page serves
// the shared slot as soon as the worker writes it (Atomics.waitAsync), ahead of the messages still queued for it; a
// release sent through the slot freed the canvas before the page took its frame, and the frame stopped the page with
// "Released or unknown page object handle." The bridge (browser-worker-bridge.js) with the actual worker objects; its
// slot is served at once here, its posted messages wait in order.
test('a released canvas handle reaches the page after the last frame that named it',{concurrency:false},async()=>{
 const f=pageFixture(),made=[],holder={make(){const canvas=f.canvas();made.push(canvas);return canvas;}},holderId=f.register(holder),queue=[];
 const clone=value=>value===undefined?undefined:JSON.parse(JSON.stringify(value));
 const source=read('browser-worker-bridge.js'),body=source.slice(source.indexOf('export function connectBrowserWorkerPage')).replace('export function','function');
 let send;
 const connect=new Function('createBrowserRemoteWorkerChannel','createBrowserWorkerCanvases','createBrowserRemoteWorkerObjects','browserFrameTransfers',body+';return connectBrowserWorkerPage;')(
  ()=>({call:message=>clone(f.objects().handle(clone(message))),post:message=>{f.objects().handle(clone(message),true);}}),
  options=>{send=options.send;return{};},createBrowserRemoteWorkerObjects,()=>[]);
 const worker=connect({buffer:{},roots:{},post:message=>queue.push(message)});
 try{
  f.bridge.presenter.setFrameRate(20);const image=bitmap();
  (()=>{send(worker.objects.proxy(holderId).make(),image,null,1,null,false);})();
  await collect();
  const [frame,...later]=queue.splice(0);assert.equal(frame.k,'frame');
  f.send(frame);f.run();assert.deepEqual(made[0].draws,[image],'the frame is shown on its canvas');
  assert.ok(later.length&&later.every(m=>m.k==='release'),'releases follow the frame on the worker\'s message path');
  assert.ok(later.some(m=>m.o.some(op=>op.d===frame.i)),'the collected canvas proxy is released');
  for(const data of later)f.send(data);
  assert.throws(()=>f.objects().object(frame.i),/Released or unknown/,'the release frees the canvas after its frame');
 }finally{f.bridge.dispose();}
});

test('worker canvas retirement follows sent frames once and invalidates old pending bitmaps across rebind',{concurrency:false},async()=>{
 const originalCanvas=globalThis.OffscreenCanvas,originalBitmap=globalThis.createImageBitmap,pending=[],events=[];let producer,backing;
 globalThis.OffscreenCanvas=class{constructor(w,h){this.width=w;this.height=h;}getContext(){return{};}};
 globalThis.createImageBitmap=()=>new Promise(resolve=>{const image=bitmap();pending.push({image,resolve:()=>resolve(image)});});
 try{
  const canvases=createBrowserWorkerCanvases({send:(visible,image,_motion,frame)=>events.push({kind:'frame',visible,image,frame}),sendRetire:visible=>events.push({kind:'retire',visible})});
  backing=canvases.wrap({});const visible=canvases.wrap({});producer=canvases.presenter();producer.setFrameRate(20);
  producer.bind(backing,visible);await Promise.resolve();pending[0].resolve();await Promise.resolve();assert.equal(events[0].kind,'frame');
  producer.invalidate(backing);await Promise.resolve();assert.equal(pending.length,2);producer.unbind(backing);producer.unbind(backing);
  assert.deepEqual(events.map(e=>e.kind),['frame','retire']);assert.equal(events[1].visible,visible);
  producer.bind(backing,visible);await Promise.resolve();pending[1].resolve();pending[2].resolve();await Promise.resolve();
  assert.equal(pending[1].image.closed,1);assert.deepEqual(events.map(e=>e.kind),['frame','retire','frame']);assert.equal(events[2].visible,visible);assert.ok(events[2].frame>events[0].frame);
  producer.unbind(backing);assert.deepEqual(events.map(e=>e.kind),['frame','retire','frame','retire']);
 }finally{producer?.unbind(backing);for(const item of pending)item.resolve();await Promise.resolve();globalThis.OffscreenCanvas=originalCanvas;globalThis.createImageBitmap=originalBitmap;for(const event of events)if(event.kind==='frame')event.image.close();}
});

test('worker bridge serializes frame retirement on the same post path with the original canvas handle',()=>{
 const source=read('browser-worker-bridge.js'),body=source.slice(source.indexOf('export function connectBrowserWorkerPage')).replace('export function','function');
 let callbacks;const messages=[],canvas={},ids=new WeakMap([[canvas,17]]);
 const create=new Function('createBrowserRemoteWorkerChannel','createBrowserWorkerCanvases','createBrowserRemoteWorkerObjects','browserFrameTransfers',body+';return connectBrowserWorkerPage;')(
  ()=>({}),options=>{callbacks=options;return{wrap:value=>value,presenter:()=>({})};},()=>({handleOf:value=>ids.get(value)}),()=>[]);
 create({buffer:{},roots:{},post:message=>messages.push(message)});
 assert.equal(typeof callbacks.sendRetire,'function');
 const image=bitmap();callbacks.send(canvas,image,null,1,null,true);callbacks.sendPoses(canvas,header(2));callbacks.sendRetire(canvas);callbacks.send(canvas,image,null,3,null,false);
 assert.deepEqual(messages.filter(m=>m.k==='frame').map(m=>m.expectsPoses),[true,false]);
 assert.deepEqual(messages.map(m=>m.k),['frame','poses','frameRetired','frame']);assert.deepEqual(messages.map(m=>m.i),[17,17,17,17]);
});

test('worker pose headers transfer only their owned readback and preserve replay planes through clone failures',()=>{
 const source=read('browser-worker-bridge.js'),body=source.slice(source.indexOf('export function connectBrowserWorkerPage')).replace('export function','function');
 let callbacks;const messages=[],lists=[],canvas={};
 const create=new Function('createBrowserRemoteWorkerChannel','createBrowserWorkerCanvases','createBrowserRemoteWorkerObjects','browserFrameTransfers',body+';return connectBrowserWorkerPage;')(
  ()=>({}),options=>{callbacks=options;return{};},()=>({handleOf:()=>17}),()=>[]);
 create({buffer:{},roots:{},post:(message,transfer=[])=>{lists.push(transfer);messages.push(structuredClone(message,{transfer}));}});
 const first=header(1),retained=first.pets[0].erase,second={...header(2),pets:first.pets};
 first.bad=()=>{};
 assert.throws(()=>callbacks.sendPoses(canvas,first,first.base.buffer),{name:'DataCloneError'});
 assert.equal(first.base.byteLength,4);delete first.bad;
 for(const h of [first,second]){
  const owner=h.base.buffer;callbacks.sendPoses(canvas,h,owner);
  assert.deepEqual(lists.at(-1),[owner]);assert.equal(h.base.byteLength,0);
  assert.deepEqual([...messages.at(-1).p.base],[4,5,6,255]);assert.equal(messages.at(-1).i,17);
  assert.equal(retained.native.byteLength,3);assert.equal(retained.under.byteLength,3);
 }
 const retainedBase=Uint8ClampedArray.of(5,6,7,255),sub=new Uint8ClampedArray(8).subarray(2,6);
 const unchanged=[[retainedBase,undefined],[retainedBase,undefined],[sub,sub.buffer]];
 if(typeof SharedArrayBuffer==='function'){const shared=new Uint8ClampedArray(new SharedArrayBuffer(4));unchanged.push([shared,shared.buffer]);}
 for(const [base,marker] of unchanged){
  callbacks.sendPoses(canvas,{...header(3),base},marker);
  assert.deepEqual(lists.at(-1),[]);assert.equal(base.byteLength,4);
 }
 // A game-worker render can finish both phases together or deliver one at a
 // time while another pet is drawn remotely. Only the completed output moves.
 const rendered=t=>({t,x:0,y:0,width:1,height:1,pixels:Uint8Array.of(31,32,33),mask:Uint8Array.of(1)});
 const phases=[rendered(1/3),rendered(2/3)],packet=header(4);
 packet.pets[0].poses=phases;
 const planes=phases.flatMap(p=>[p.pixels.buffer,p.mask.buffer]),baseOwner=packet.base.buffer;
 packet.invalid=()=>{};
 assert.throws(()=>callbacks.sendPoses(canvas,packet,baseOwner,planes),{name:'DataCloneError'});
 assert.deepEqual(planes.map(b=>b.byteLength),[3,1,3,1]);delete packet.invalid;
 callbacks.sendPoses(canvas,packet,baseOwner,planes);
 assert.deepEqual(planes.map(b=>b.byteLength),[0,0,0,0],'completed packed phase planes transfer with the header');
 assert.equal(packet.pets[0].erase.under.byteLength,3);assert.equal(packet.pets[0].erase.native.byteLength,3);
 for(const phase of messages.at(-1).p.pets[0].poses){assert.deepEqual([...phase.pixels],[31,32,33]);assert.deepEqual([...phase.mask],[1]);}
 const single=rendered(1/2);
 callbacks.sendPose(canvas,single,[single.pixels.buffer,single.mask.buffer]);
 assert.equal(single.pixels.byteLength+single.mask.byteLength,0);
 assert.deepEqual([...messages.at(-1).p.pixels],[31,32,33]);assert.deepEqual([...messages.at(-1).p.mask],[1]);
 const retainedPose=rendered(1/2);callbacks.sendPose(canvas,retainedPose);
 assert.equal(retainedPose.pixels.byteLength+retainedPose.mask.byteLength,4,'unstated ownership remains with the sender');
});

test('worker pose headers omit disjoint erase bytes while preserving crossing and partially visible poses',()=>{
 const source=read('browser-worker-bridge.js'),body=source.slice(source.indexOf('export function connectBrowserWorkerPage')).replace('export function','function');
 let callbacks,received;
 const connect=new Function('createBrowserRemoteWorkerChannel','createBrowserWorkerCanvases','createBrowserRemoteWorkerObjects',body+';return connectBrowserWorkerPage;')(
  ()=>({}),options=>{callbacks=options;return{};},()=>({handleOf:()=>17}));
 connect({buffer:{},roots:{},post:(message,transfer)=>{received=structuredClone(message,{transfer}).p;}});
 const erase=(x,y,width,height)=>({x,y,width,height,native:new Uint8Array(width*height*3).fill(30),under:new Uint8Array(width*height*3).fill(10)});
 const pose=(x,shade)=>({t:1/2,x,y:20,width:1,height:1,pixels:new Uint8Array(3).fill(shade),mask:Uint8Array.of(1)});
 // The right edge of the distant erase touches the header's left edge.
 const distant=erase(-118,20,128,128),partial=erase(9,20,2,1);
 const pets=[{key:'crossing',dx:2,dy:3,erase:distant,poses:[pose(10,80)]},{key:'partial',dx:0,dy:0,erase:partial,poses:[pose(11,40)]}];
 const packet={frame:5,x:10,y:20,width:2,height:1,base:Uint8ClampedArray.of(30,30,30,255,20,20,20,255),pets};
 const expected=composeBrowserFramePoses(packet,1/2);
 assert.deepEqual([...expected],[80,80,80,255,40,40,40,255]);
 callbacks.sendPoses({},packet);
 const [crossing,remaining]=received.pets;
 assert.deepEqual(composeBrowserFramePoses(received,1/2),expected);
 assert.deepEqual(received.base,packet.base);
 assert.deepEqual(received.pets.map(({erase,...fields})=>fields),pets.map(({erase,...fields})=>fields));
 assert.deepEqual(remaining.erase,partial);
 assert.equal(crossing.erase.native.byteLength,crossing.erase.width*crossing.erase.height*3);
 assert.equal(crossing.erase.under.byteLength,crossing.erase.native.byteLength);
 assert.equal(crossing.erase.native.buffer,crossing.erase.under.buffer);
 assert.equal(crossing.erase.native.buffer.byteLength,3,'the structured clone has one BGR pixel for both offscreen planes');
 assert.equal(packet.pets[0].erase,distant);
 assert.equal(distant.native.byteLength+distant.under.byteLength,98304);
 assert.equal(distant.native.at(-1),30);assert.equal(distant.under.at(-1),10);
 for(const original of [{...distant,x:1.5},{...distant,native:new Uint8Array(2)},{...distant,x:16777219},{...distant,x:2147483640},{...distant,x:-2147483648}]){
  callbacks.sendPoses({},{...packet,pets:[{...pets[0],erase:original}]});
  assert.deepEqual(received.pets[0].erase,original);
 }
 const lastColumn={...distant,x:-117};
 callbacks.sendPoses({},{...packet,pets:[pets[0],{...pets[1],erase:lastColumn}]});
 assert.equal(received.pets[0].erase.native.byteLength,3);
 assert.deepEqual(received.pets[1].erase,lastColumn,'one visible source column retains both full shared planes');
 assert.equal(lastColumn.native,distant.native);assert.equal(lastColumn.under,distant.under);
 for(const diagnostic of [{...packet,pets:undefined},{...packet,pets:[null,,pets[1]]}]){
  callbacks.sendPoses({},diagnostic);
  assert.deepEqual(received,diagnostic,'malformed diagnostic slots still pass through the clone boundary');
 }
 const bad={...packet,invalid:()=>{}},originalBase=bad.base.buffer;
 assert.throws(()=>callbacks.sendPoses({},bad,originalBase),{name:'DataCloneError'});
 assert.equal(bad.base.byteLength,8);assert.equal(bad.pets,pets);
 assert.equal(distant.native.byteLength+distant.under.byteLength,98304);
});

test('worker pose headers transfer only visible whole rows of large clipped erase planes',()=>{
 const source=read('browser-worker-bridge.js'),body=source.slice(source.indexOf('export function connectBrowserWorkerPage')).replace('export function','function');
 let callbacks,received,transferred;
 const connect=new Function('createBrowserRemoteWorkerChannel','createBrowserWorkerCanvases','createBrowserRemoteWorkerObjects',body+';return connectBrowserWorkerPage;')(
  ()=>({}),options=>{callbacks=options;return{};},()=>({handleOf:()=>17}));
 connect({buffer:{},roots:{},post:(message,transfer)=>{
  transferred=transfer.reduce((bytes,b)=>bytes+b.byteLength,0);received=structuredClone(message,{transfer}).p;
 }});
 const width=16,height=64,rows=3,bytes=width*height*3;
 for(const top of [rows-height,0]){
  // A foreground pet extends past the top or bottom of the actual display.
  const native=Uint8Array.from({length:bytes},(_,i)=>31+i%193),under=Uint8Array.from({length:bytes},(_,i)=>1+i%29);
  const erase={x:1,y:top,width,height,native,under};
  const base=new Uint8ClampedArray((width+2)*rows*4).fill(255);
  for(let y=0;y<rows;y++)for(let x=0;x<width;x++){
   const i=(y*(width+2)+x+1)*4,j=((y-top)*width+x)*3;
   base.set([native[j+2],native[j+1],native[j]],i);
  }
  const pose={t:0.5,x:0,y:1,width:3,height:1,mask:Uint8Array.of(1,0,1),pixels:new Uint8Array(9).fill(98)};
  const packet={frame:7,x:0,y:0,width:width+2,height:rows,base,pets:[{key:'a',dx:0,dy:0,erase,poses:[]}]};
  const transfers=[];
  assert.throws(()=>callbacks.sendPoses({},{...packet,invalid:()=>{}},base.buffer,transfers),{name:'DataCloneError'});
  assert.equal(base.byteLength,(width+2)*rows*4);assert.deepEqual(transfers,[]);
  callbacks.sendPoses({},packet,undefined,transfers);
  assert.deepEqual(transfers,[]);
  const wire=received.pets[0].erase;
  assert.deepEqual(received.base,base);assert.equal(received.pets[0].key,'a');
  received.pets[0].poses.push(pose);
  const expected={...packet,pets:[{...packet.pets[0],poses:[pose]}]};
  assert.deepEqual(composeBrowserFramePoses(received,0.5),composeBrowserFramePoses(expected,0.5));
  assert.equal(native.byteLength+under.byteLength,6144);
  assert.equal(packet.pets[0].erase,erase);assert.equal(packet.pets[0].poses.length,0);
  const backingBytes=[...new Set([wire.native.buffer,wire.under.buffer])].reduce((n,b)=>n+b.byteLength,0);
  assert.equal(backingBytes,288,'only three visible rows from each plane should cross the worker boundary');
  assert.equal(transferred,288,'capture retains the originals and transfers the cropped storage');
  assert.deepEqual([wire.x,wire.y,wire.width,wire.height],[1,0,width,rows]);
  const start=-top*width*3;
  assert.deepEqual(wire.native,native.subarray(start,start+144));assert.deepEqual(wire.under,under.subarray(start,start+144));
  const borrowed=[native.subarray(0,bytes-1),new Uint8Array(bytes+1).subarray(1),under];
  if(typeof SharedArrayBuffer==='function')borrowed.push(new Uint8Array(new SharedArrayBuffer(bytes)));
  for(const plane of borrowed){
   callbacks.sendPoses({},{...packet,pets:[{...packet.pets[0],erase:{...erase,native:plane}}]});
   assert.equal(transferred,0);assert.equal(received.pets[0].erase.height,height);
  }
 }
});

test('a single pet clipped at a side sends only its visible BGR columns and rows',()=>{
 const source=read('browser-worker-bridge.js'),body=source.slice(source.indexOf('export function connectBrowserWorkerPage')).replace('export function','function');
 let callbacks,received,transferred;
 const connect=new Function('createBrowserRemoteWorkerChannel','createBrowserWorkerCanvases','createBrowserRemoteWorkerObjects',body+';return connectBrowserWorkerPage;')(
  ()=>({}),options=>{callbacks=options;return{};},()=>({handleOf:()=>17}));
 connect({buffer:{},roots:{},post:(message,transfer)=>{
  transferred=transfer.reduce((sum,b)=>sum+b.byteLength,0);
  received=structuredClone(message,{transfer}).p;
 }});
 const w=128,h=64,length=w*h*3;
 const native=Uint8Array.from({length},(_,i)=>30+i%191),under=Uint8Array.from({length},(_,i)=>i%29);
 for(const [x,y] of [[-125,-61],[5,2],[-120,-61]]){
  const erase={x,y,width:w,height:h,native,under},base=new Uint8ClampedArray(8*6*4).fill(255);
  const left=Math.max(0,x),top=Math.max(0,y),width=Math.min(8,x+w)-left,height=Math.min(6,y+h)-top;
  const wantedNative=[],wantedUnder=[];
  for(let row=top;row<top+height;row++)for(let col=left;col<left+width;col++){
   const src=((row-y)*w+col-x)*3,dst=(row*8+col)*4;
   base.set([native[src+2],native[src+1],native[src],255],dst);
   wantedNative.push(...native.subarray(src,src+3));wantedUnder.push(...under.subarray(src,src+3));
  }
  const pet={key:'pet',dx:0,dy:0,erase,poses:[]};
  const packet={frame:3,x:0,y:0,width:8,height:6,base,pets:[pet]};
  callbacks.sendPoses({},packet);
  const wire=received.pets[0].erase;
  assert.deepEqual([wire.x,wire.y,wire.width,wire.height],[left,top,width,height]);
  assert.deepEqual([...wire.native],wantedNative);assert.deepEqual([...wire.under],wantedUnder);
  assert.equal(wire.native.buffer,wire.under.buffer);
  assert.equal(transferred,width*height*6);
  assert.equal(wire.native.buffer.byteLength,transferred);
  assert.equal(native.byteLength+under.byteLength,49152);
  assert.equal(packet.pets[0].erase,erase);
  const poses=[1/3,2/3].map((t,i)=>({t,x:left+i,y:top,width:1,height:1,pixels:Uint8Array.of(5,10,15),mask:Uint8Array.of(1)}));
  received.pets[0].poses=poses;
  for(const t of [1/3,2/3,1]){
   assert.deepEqual(composeBrowserFramePoses(received,t),composeBrowserFramePoses({...packet,pets:[{...pet,poses}]},t));
  }
 }
});
