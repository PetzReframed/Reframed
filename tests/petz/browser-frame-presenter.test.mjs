import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserFramePresenter} from '../../web/petz/browser-frame-presenter.js';
import {createBrowserFrameDisplay} from '../../web/petz/browser-frame-display.js';
import {createBrowserFrameProducer} from '../../web/petz/browser-frame-producer.js';
import {composeBrowserFrameMotion,composeBrowserFramePoses} from '../../web/petz/browser-frame-motion.js';
import {createBrowserBallzPoseLink} from '../../web/petz/browser-ballz-pose-link.js';

test('a lazily created main-thread producer inherits the current page visibility',()=>{
 const {view}=fixture(),states=[];
 const display=createBrowserFrameDisplay(view,{},()=>({
  setPaused(){},setPageHidden:hidden=>states.push(hidden),setFrameRate(){},setGameSpeed(){},motion(){}
 }));
 try{
  display.setPageHidden(true);assert.deepEqual(states,[]);
  display.motion({});display.setPageHidden(false);assert.deepEqual(states,[true,false]);
 }finally{display.dispose();}
});

function fixture(){
 const frames=[];let next=1;
 const view={requestAnimationFrame:callback=>{frames.push({id:next,callback});return next++;},cancelAnimationFrame:id=>{const i=frames.findIndex(f=>f.id===id);if(i>=0)frames.splice(i,1);}};
 const canvas=(width,height)=>{const draws=[],context={globalCompositeOperation:'source-over',drawImage:(source,x,y)=>draws.push({source,x,y,operation:context.globalCompositeOperation})};return{width,height,draws,getContext:kind=>{assert.equal(kind,'2d');return context;}};};
 const run=()=>{const pending=frames.splice(0);for(const f of pending)f.callback(0);return pending.length;};
 return{view,canvas,frames,run};
}

test('a hidden Test Pen can read the newest worker frame without consuming it',()=>{
 const {view,canvas,run}=fixture(),display=createBrowserFrameDisplay(view);
 view.performance={now:()=>0};
 const visible=canvas(2,2),old=canvas(2,2),latest=canvas(2,2);
 let closed=0;
 latest.close=()=>closed++;
 try{
  display.setPageHidden(true);
  display.submit(visible,old);
  display.submit(visible,latest);
  assert.equal(display.frameSource(visible),latest);
  assert.equal(closed,0);
  assert.equal(visible.draws.length,0);
  display.setPageHidden(false);
  run();
  assert.equal(visible.draws[0].source,latest);
  assert.equal(closed,1);
  assert.equal(display.frameSource(visible),visible);
 }finally{display.dispose();}
});

async function nativeCanvasFixture(t,variant){
 const images=[],writes=[];
 class Image{
  constructor(data,width,height){Object.assign(this,{data,width,height});images.push(this);}
 }
 class Context{
  drawImage(){}
  putImageData(image){writes.push([...image.data]);}
 }
 for(const [key,value] of Object.entries({ImageData:Image,CanvasRenderingContext2D:Context})){
  const prior=Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{value,configurable:true});
  t.after(()=>{if(prior)Object.defineProperty(globalThis,key,prior);else delete globalThis[key];});
 }
 const {createBrowserFrameDisplay}=await import('../../web/petz/browser-frame-display.js?phase-image='+variant);
 const f=fixture(),ctx=new Context(),visible={width:3,height:1,getContext:()=>ctx};
 const view={...f.view,ImageData:Image,performance:{now:()=>0}},display=createBrowserFrameDisplay(view);
 t.after(()=>display.dispose());
 return {images,writes,display,ctx,visible,paint:time=>f.frames.shift().callback(time)};
}

test('a preinstalled Canvas adapter retains independent images across owned publications',async t=>{
 const {display,visible,images,paint}=await nativeCanvasFixture(t,'cross-publication');
 display.setFrameRate(40);
 assert.equal(display.stats().phaseScratch,undefined);
 const before=display.stats(true).phaseScratch;assert.equal(before.intermediate,0);
 const width=140,height=140,patch={x:0,y:0,width,height,owner:new Uint16Array(width*height),layers:[]};
 for(const n of [1,2]){
  const base=new Uint8ClampedArray(width*height*4).fill(n);
  display.submit(visible,{width,height},{patch,base},n,null,false,true);
  paint(0);paint(34);
 }
 assert.notEqual(images[0].data.buffer,images[2].data.buffer);
 assert.equal(images[0].data[0],1);assert.equal(images[2].data[0],2);
 assert.deepEqual(display.stats(true).phaseScratch,{intermediate:2,cpuIntermediate:2,pooled:0,allocations:0,allocatedBytes:0});
 assert.equal(before.intermediate,0);assert.equal(display.stats().phaseScratch,undefined);
});

test('CPU motion reuses only a synchronously copied intermediate image within its frame',async t=>{
 const {images,writes,display,ctx,visible,paint}=await nativeCanvasFixture(t,'motion');
 const base=Uint8ClampedArray.of(90,0,0,255,0,0,0,255,0,0,0,255);
 const layer={z:1,moving:true,left:0,top:0,width:1,height:1,dx:3,dy:0,
  mask:Uint8Array.of(1),under:Uint8Array.of(0,0,0),color:Uint8Array.of(0,0,90)};
 const patch={x:0,y:0,width:3,height:1,owner:Uint16Array.of(1,0,0),layers:[layer]};
 const expected=[1/3,2/3,1].map(phase=>[...composeBrowserFrameMotion(patch,base,phase)]);
 const submit=id=>display.submit(visible,{width:3,height:1},{patch,base},id);
 submit(1);paint(0);paint(17);
 assert.equal(images.length,1,'both intermediate phases use one ImageData and its backing plane');
 assert.notEqual(images[0].data.buffer,base.buffer);
 paint(34);
 assert.deepEqual(writes,expected);
 assert.equal(images.at(-1).data,base);
 // The next publication starts with its own bytes. A writer installed between
 // phases may retain the image it receives even after later publications.
 submit(2);paint(0);
 assert.notEqual(images.at(-1).data,images[0].data);
 const retained=[];
 ctx.putImageData=image=>retained.push(image);
 paint(6);paint(12);
 assert.equal(retained.length,2);
 assert.deepEqual([...retained[0].data],expected[1]);
 submit(3);paint(0);paint(6);
 assert.notEqual(retained[0].data,retained.at(-1).data);
 assert.deepEqual([...retained[0].data],expected[1]);
 assert.deepEqual([...base],expected[2]);
});

test('CPU pose phases reuse one private upload and release it to a writer replaced during composition',async t=>{
 const {images,writes,display,ctx,visible,paint}=await nativeCanvasFixture(t,'poses');
 const base=Uint8ClampedArray.of(90,0,0,255,0,0,0,255,0,0,0,255);
 const pose=(t,x,red)=>({t,x,y:0,width:1,height:1,pixels:Uint8Array.of(0,0,red),mask:Uint8Array.of(1)});
 const first=pose(1/3,2,60),second=pose(2/3,1,80);
 const pet={erase:{x:0,y:0,width:1,height:1,native:Uint8Array.of(0,0,90),under:Uint8Array.of(0,0,0)},poses:[first,second]};
 const header={frame:1,x:0,y:0,width:3,height:1,base,pets:[pet]};
 const expected=[1/3,2/3,1].map(t=>[...composeBrowserFramePoses(header,t)]);
 function submit(frame){
  display.submit(visible,{width:3,height:1},null,frame,null,true);
  display.submitPoses(visible,{...header,frame});
 }
 submit(1);paint(0);paint(17);
 assert.equal(images.length,1);
 assert.notEqual(images[0].data.buffer,base.buffer);
 paint(34);assert.deepEqual(writes,expected);
 const retained=[],ink=second.pixels;
 Object.defineProperty(second,'pixels',{get(){ctx.putImageData=image=>retained.push(image);return ink;}});
 submit(2);paint(0);paint(6);paint(12);
 assert.deepEqual([...retained[0].data],expected[1]);
 submit(3);paint(0);paint(6);
 assert.notEqual(retained[0].data,retained.at(-1).data);
 assert.deepEqual([...retained[0].data],expected[1]);
 assert.deepEqual([...base],expected[2]);
});

test('presentation copies each written backing once at the next animation frame',()=>{
 const {view,canvas,frames,run}=fixture(),presenter=createBrowserFramePresenter(view),backing=canvas(371,250),visible=canvas(1,1);
 presenter.bind(backing,visible);assert.equal(frames.length,1);
 presenter.invalidate(backing);presenter.invalidate(backing);assert.equal(frames.length,1,'one frame request per presentation');
 let shown=null;
 presenter.afterRoomFrame(backing,()=>{shown=[visible.width,visible.height,visible.draws.length];});
 assert.equal(shown,null);
 assert.equal(run(),1);assert.deepEqual(shown,[371,250,1]);assert.deepEqual([visible.width,visible.height],[371,250]);
 assert.deepEqual(visible.draws,[{source:backing,x:0,y:0,operation:'copy'}]);
 assert.equal(run(),0,'no presentation without a new write');
 backing.width=200;presenter.invalidate(backing);run();assert.equal(visible.width,200);assert.equal(visible.draws.length,2);
});

test('unbound and unknown backings are never presented',()=>{
 const {view,canvas,frames,run}=fixture(),presenter=createBrowserFramePresenter(view),backing=canvas(4,4),visible=canvas(4,4);
 presenter.invalidate(canvas(1,1));assert.equal(frames.length,0);
 presenter.bind(backing,visible);presenter.unbind(backing);assert.equal(frames.length,0,'pending frame cancelled');
 presenter.invalidate(backing);assert.equal(run(),0);assert.equal(visible.draws.length,0);
 assert.throws(()=>{presenter.bind(backing,visible);presenter.bind(backing,visible);},/already bound/);
 assert.throws(()=>createBrowserFramePresenter({}),/requestAnimationFrame/);
});

test('a backing dirtied during the visible draw is presented on the following animation frame',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),source=canvas(3,2),visible=canvas(3,2);
 let draws=0;
 visible.getContext('2d').drawImage=()=>{if(++draws===1)presenter.invalidate(source);};
 presenter.bind(source,visible);
 try{
  run();assert.equal(draws,1);assert.equal(presenter.unshown(),true);
  run();assert.equal(draws,2);assert.equal(presenter.unshown(),false);
 }finally{presenter.dispose();}
});

test('submitting a replacement while drawing a bitmap preserves it and closes each source once',()=>{
 const {view,canvas,run}=fixture();view.performance={now:()=>0};
 const presenter=createBrowserFramePresenter(view),visible=canvas(3,2),draws=[],closed=[];
 const first={width:3,height:2,close:()=>closed.push(1)},second={width:3,height:2,close:()=>closed.push(2)};
 visible.getContext('2d').drawImage=source=>{draws.push(source);if(source===first)presenter.submit(visible,second);};
 try{
  presenter.submit(visible,first);run();assert.deepEqual(draws,[first]);assert.deepEqual(closed,[1]);
  run();assert.deepEqual(draws,[first,second]);assert.deepEqual(closed,[1,2]);
 }finally{presenter.dispose();}
});

test('retiring another queued canvas during a draw closes its bitmap and defers a new canvas',()=>{
 const {view,canvas,run}=fixture();view.performance={now:()=>0};
 const presenter=createBrowserFramePresenter(view),first=canvas(2,2),retired=canvas(2,2),added=canvas(2,2);
 const drawn=[],closed=[],source=id=>({width:2,height:2,close:()=>closed.push(id)});
 first.getContext('2d').drawImage=()=>{
  drawn.push(1);
  presenter.retire(retired);presenter.submit(added,source(3));
 };
 retired.getContext('2d').drawImage=()=>drawn.push(2);
 added.getContext('2d').drawImage=()=>drawn.push(3);
 try{
  presenter.submit(first,source(1));presenter.submit(retired,source(2));
  run();assert.deepEqual(drawn,[1]);assert.deepEqual(closed,[2,1]);
  run();assert.deepEqual(drawn,[1,3]);assert.deepEqual(closed,[2,1,3]);
 }finally{presenter.dispose();}
});

test('two visible canvases reuse and empty the draw-key array after each presentation',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view);
 const first=canvas(2,2),second=canvas(2,2),buffers=new Set();
 presenter.bind(first,canvas(2,2));presenter.bind(second,canvas(2,2));
 const push=Array.prototype.push;
 try{
  Array.prototype.push=function(...items){
   if(items.length===1&&(items[0]===first||items[0]===second))buffers.add(this);
   return Reflect.apply(push,this,items);
  };
  run();presenter.invalidate(first);presenter.invalidate(second);run();
 }finally{Array.prototype.push=push;presenter.dispose();}
 assert.equal(buffers.size,1);
 assert.equal([...buffers][0].length,0);
});
test('a direct redraw preserves a replacement bitmap submitted while releasing the previous bitmap',()=>{
 const {view,canvas,run}=fixture();view.performance={now:()=>0};
 const presenter=createBrowserFramePresenter(view),visible=canvas(2,2),backing=canvas(2,2),closed=[];
 const next={width:2,height:2,close:()=>closed.push('next')};
 const prior={width:2,height:2,close(){
  closed.push('prior');
  if(closed.length===1)presenter.submit(visible,next,null,2);
 }};
 try{
  presenter.bind(backing,visible);run();visible.draws.length=0;
  presenter.submit(visible,prior,null,1);presenter.invalidate(backing);run();
  assert.deepEqual(visible.draws.map(draw=>draw.source),[backing,next]);
  assert.deepEqual(closed,['prior','next']);
 }finally{presenter.dispose();}
});

test('queued motion is applied only after its matching bitmap reaches the screen',()=>{
 const {view,canvas,run}=fixture();view.performance={now:()=>0};
 view.ImageData=class{constructor(data){this.data=data;}};
 const presenter=createBrowserFramePresenter(view),visible=canvas(2,2),context=visible.getContext('2d'),seen=[];
 presenter.setFrameRate(20);
 const first=canvas(2,2),second=canvas(2,2);
 const motion={patch:{x:0,y:0,width:1,height:1},base:Uint8ClampedArray.of(33,44,55,255)};
 context.drawImage=source=>{
  if(source===first){seen.push('first');presenter.submit(visible,second,motion,2);}
  else seen.push('second');
 };
 context.putImageData=image=>{assert.equal(image.data,motion.base);seen.push('patch');};
 try{
  presenter.submit(visible,first,null,1);run();assert.deepEqual(seen,['first']);
  run();assert.deepEqual(seen,['first','second','patch']);
 }finally{presenter.dispose();}
});

for(const action of ['replace','retire'])test(`a bitmap submitted by a close callback survives ${action}`,()=>{
 const {view,canvas,run}=fixture();view.performance={now:()=>0};
 const presenter=createBrowserFramePresenter(view),visible=canvas(2,2),closed=[];
 const source=id=>({width:2,height:2,id,close(){closed.push(id);}});
 const first=source(1),second=source(2),last=source(3);
 first.close=()=>{
  closed.push(1);
  if(closed.length===1)presenter.submit(visible,last,null,3);
 };
 try{
  presenter.submit(visible,first,null,1);
  if(action==='replace')presenter.submit(visible,second,null,2);
  else presenter.retire(visible);
  run();
  assert.deepEqual(visible.draws.map(draw=>draw.source.id),[3]);
  assert.deepEqual(closed,action==='replace'?[1,2,3]:[1,3]);
 }finally{presenter.dispose();}
});

test('frame accounting counts one frame per task, presented or skipped, and present intervals',async()=>{
 const frames=[];let next=1;
 const view={performance:{now:()=>0},requestAnimationFrame:callback=>{frames.push({id:next,callback});return next++;},cancelAnimationFrame:id=>{const i=frames.findIndex(f=>f.id===id);if(i>=0)frames.splice(i,1);}};
 const canvas=()=>{const context={drawImage(){},globalCompositeOperation:'source-over'};return{width:4,height:4,getContext:()=>context};};
 const run=time=>{for(const f of frames.splice(0))f.callback(time);};
 const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
 const presenter=createBrowserFramePresenter(view),backing=canvas(),visible=canvas();
 presenter.bind(backing,visible);await tick();run(0);                       // frame 1 shown at 0
 presenter.invalidate(backing);presenter.invalidate(backing);await tick();   // frame 2: two blits, one task
 assert.equal(presenter.unshown(),true);run(50);assert.equal(presenter.unshown(),false);
 presenter.invalidate(backing);await tick();presenter.invalidate(backing);await tick(); // frames 3 and 4 before one animation frame
 let after=0;presenter.afterPresent(()=>after++);assert.equal(after,0);run(100);assert.equal(after,1);
 const submittedTo=canvas();presenter.submit(submittedTo,{close(){}});await tick();presenter.submit(submittedTo,{close(){}});await tick();run(150);
 assert.deepEqual(presenter.stats(),{published:6,presented:4,skipped:2,intervals:[50,50]});
});

test('frame interval history wraps in chronological order and returns independent snapshots',()=>{
 const {view,canvas,frames}=fixture(),presenter=createBrowserFramePresenter(view),backing=canvas(1,1);
 presenter.bind(backing,canvas(1,1));frames.pop().callback(0);
 let time=0;
 const samples=Array.from({length:8197},(_,i)=>i+1);
 for(const interval of samples){
  time+=interval;
  presenter.invalidate(backing);frames.pop().callback(time);
  if(interval===4096||interval===8192||interval===8197){
   const history=presenter.stats().intervals;
   assert.deepEqual(history,samples.slice(interval-4096,interval));
   history.fill(-1);
  }
 }
 assert.deepEqual(presenter.stats().intervals,samples.slice(-4096));
});

test('frames() counts animation frames that show a published frame or a new in-between phase',()=>{
 const frames=[];let next=1,now=0;
 const view={performance:{now:()=>now},requestAnimationFrame:callback=>{frames.push({id:next,callback});return next++;},cancelAnimationFrame:id=>{const i=frames.findIndex(f=>f.id===id);if(i>=0)frames.splice(i,1);}};
 const canvas=()=>{const context={drawImage(){},globalCompositeOperation:'source-over'};return{width:4,height:4,getContext:()=>context};};
 const run=time=>{for(const f of frames.splice(0))f.callback(time);};
 const presenter=createBrowserFramePresenter(view),one=canvas(),two=canvas(),visibleOne=canvas(),visibleTwo=canvas();
 presenter.bind(one,visibleOne);presenter.bind(two,visibleTwo);run(0);assert.equal(presenter.frames(),1,'two canvases in one animation frame are one frame');
 presenter.afterPresent(()=>{});run(10);assert.equal(presenter.frames(),1,'an animation frame with nothing new is not counted');
 for(const [fps,expected] of [[20,1],[40,2],[60,3]]){
  presenter.setFrameRate(fps);const before=presenter.frames(),visible=canvas();now=1000*fps;presenter.submit(visible,{close(){}});
  for(let time=now;frames.length;time+=17)run(time);
  assert.equal(presenter.frames()-before,expected,`${fps} FPS shows ${expected} frames per update`);
 }
});

test('confirmed bitmap-only submissions need one animation callback at effective native rate',()=>{
 for(const [fps,speed,expectedCallbacks,expectedPhases] of [[20,1,1,1],[60,3,1,1],[40,1,4,2],[60,1,4,3]]){
  const {view,canvas,frames}=fixture();view.performance={now:()=>0};
  const presenter=createBrowserFramePresenter(view),visible=canvas(4,4);
  let closes=0,callbacks=0;
  presenter.setFrameRate(fps);presenter.setGameSpeed(speed);
  presenter.submit(visible,{width:4,height:4,close(){closes++;}},null,7,null,false);
  for(const time of [0,17,34,51])for(const f of frames.splice(0)){callbacks++;f.callback(time);}
  assert.deepEqual([visible.draws.length,closes,presenter.frames(),presenter.pending(),frames.length],[1,1,expectedPhases,0,0]);
  assert.equal(callbacks,expectedCallbacks,`callbacks at ${fps} FPS and speed ${speed}`);
 }
});

test('a native-rate motion patch or overlay keeps its presentation when no poses are planned',()=>{
 for(const kind of ['motion','overlay']){
  const {view,canvas,frames}=fixture();view.performance={now:()=>0};
  view.ImageData=class{constructor(data){this.data=data;}};
  const visible=canvas(4,4),context=visible.getContext('2d'),puts=[],element={style:{},hidden:true};
  context.putImageData=(image,x,y)=>puts.push([image.data,x,y]);
  const base=new Uint8ClampedArray([11,22,33,255]);
  const motion=kind==='motion'?{patch:{x:1,y:2,width:1,height:1},base}:null;
  const overlays=kind==='overlay'?[{seq:1,element,styles:[],x:3,y:2,hidden:false}]:null;
  const presenter=createBrowserFramePresenter(view);presenter.setFrameRate(20);
  presenter.submit(visible,{width:4,height:4},motion,7,overlays,false);
  let callbacks=0;
  for(const time of [0,17,34,51])for(const f of frames.splice(0)){callbacks++;f.callback(time);}
  if(motion)assert.deepEqual(puts,[[base,1,2]]);
  else assert.deepEqual([element.style,element.hidden],[{left:'3px',top:'2px'},false]);
  assert.equal(visible.draws.length,1);assert.equal(callbacks,4);
 }
});

test('expected and unspecified native-rate pose headers can arrive after the bitmap is presented',()=>{
 for(const expectsPoses of [true,undefined]){
  const {view,canvas,frames}=fixture();view.performance={now:()=>0};
  view.ImageData=class{constructor(data){this.data=data;}};
  const visible=canvas(4,4),context=visible.getContext('2d'),puts=[];
  context.putImageData=(image,x,y)=>puts.push([image.data,x,y]);
  const presenter=createBrowserFramePresenter(view);presenter.setFrameRate(20);
  const base=new Uint8ClampedArray([9,17,33,255]);
  presenter.submit(visible,{width:4,height:4},null,9,null,expectsPoses);
  frames.shift().callback(0);
  presenter.submitPoses(visible,{frame:9,x:2,y:1,width:1,height:1,base,pets:[]});
  for(const time of [17,34,51])for(const f of frames.splice(0))f.callback(time);
  assert.deepEqual(puts,[[base,2,1]]);assert.equal(visible.draws.length,1);
  assert.equal(presenter.pending(),0);assert.equal(frames.length,0);
 }
});

// Overlays (the Case search, browser-case-search.js): placed in the animation frame that shows their frame.
test('overlay-only presentation acquires the canvas context once for the bitmap across four animation frames',()=>{
 const {view,canvas,frames}=fixture();view.performance={now:()=>1000};
 const presenter=createBrowserFramePresenter(view),visible=canvas(4,4),element={style:{}};
 const context=visible.getContext('2d');let reads=0;
 visible.getContext=kind=>{assert.equal(kind,'2d');reads++;return context;};
 presenter.submit(visible,{width:4,height:4},null,1,[{seq:1,element,styles:[],x:10,y:3,dx:-6,dy:0,hidden:false}]);
 const left=[];
 for(const time of [1000,1017,1034,1051]){frames.shift().callback(time);left.push(element.style.left);}
 assert.deepEqual(left,['6px','8px','10px','10px']);
 assert.equal(visible.draws.length,1);assert.equal(reads,1);
});

test('an overlay record is shown at the next animation frame, with the frame drawn then',()=>{
 const {view,canvas,frames,run}=fixture(),presenter=createBrowserFramePresenter(view),backing=canvas(4,4),visible=canvas(4,4),element={style:{},hidden:true},field={style:{}};
 presenter.bind(backing,visible);run();
 presenter.invalidate(backing);presenter.overlay(backing,{seq:1,element,x:10,y:20,hidden:false,actor:null,styles:[[field,'width','5px']]});
 assert.deepEqual([element.style,element.hidden,field.style],[{},true,{}],'nothing changes before the animation frame');
 assert.equal(frames.length,1);run();
 assert.deepEqual([element.style,element.hidden,field.style,visible.draws.length],[{left:'10px',top:'20px'},false,{width:'5px'},2]);
 presenter.overlay(backing,{seq:3,element,x:1,y:2,hidden:true,actor:null,styles:[]});presenter.overlay(backing,{seq:2,element,x:5,y:5,hidden:false,actor:null,styles:[]});run();
 assert.deepEqual([element.style,element.hidden],[{left:'1px',top:'2px'},true],'an older record is skipped');
});

test('a submitted frame moves its overlays with its in-between phases and passes them on, at rest, to the next frame',()=>{
 const frames=[];let next=1,now=1000;
 const view={performance:{now:()=>now},requestAnimationFrame:callback=>{frames.push({id:next,callback});return next++;},cancelAnimationFrame:id=>{const i=frames.findIndex(f=>f.id===id);if(i>=0)frames.splice(i,1);}};
 const canvas=()=>{const context={drawImage(){},globalCompositeOperation:'source-over'};return{width:4,height:4,getContext:()=>context};};
 const run=time=>{for(const f of frames.splice(0))f.callback(time);};
 const presenter=createBrowserFramePresenter(view),visible=canvas(),element={style:{},hidden:true},field={style:{}};presenter.setFrameRate(60);
 // dx, dy: the frame's slide of the Case layer (previous anchor - current), as composeBrowserFrameMotion uses it.
 presenter.submit(visible,{close(){}},null,1,[{seq:1,element,x:10,y:20,hidden:false,dx:-6,dy:3,styles:[[field,'top','-30px']]}]);
 const seen=[];for(const time of [1000,1017,1034,1051]){run(time);seen.push([element.style.left,element.style.top]);}
 assert.deepEqual(seen,[['6px','22px'],['8px','21px'],['10px','20px'],['10px','20px']],'phases 1/3, 2/3, then the frame itself');
 assert.deepEqual([element.hidden,field.style],[false,{top:'-30px'}]);
 now=2000;presenter.submit(visible,{close(){}},null,2,[{seq:2,element,x:40,y:20,hidden:false,dx:0,dy:0,styles:[[field,'width','9px']]}]);
 presenter.submit(visible,{close(){}},null,3,[{seq:3,element,x:50,y:20,hidden:false,dx:0,dy:0,styles:[]}]);run(2000);
 assert.deepEqual([element.style.left,field.style],['50px',{top:'-30px',width:'9px'}],'the styles of the replaced frame still apply');
 // A frame without a record of its own (the Case was not drawn again) shows the last record at rest, not sliding.
 now=3000;presenter.submit(visible,{close(){}},null,4,[{seq:4,element,x:60,y:20,hidden:false,dx:-9,dy:0,styles:[]}]);run(3000);assert.equal(element.style.left,'54px');
 now=3010;presenter.submit(visible,{close(){}},null,5,null);run(3010);assert.equal(element.style.left,'60px','the next frame shows the end of the slide');
});

test('a Case control submitted during the last phase keeps its replacement placement',()=>{
 const {view,canvas,frames}=fixture();
 let now=0;view.performance={now:()=>now};
 const presenter=createBrowserFramePresenter(view),visible=canvas(4,4);
 const element={style:{},hidden:true},trigger={style:{}};
 const next={seq:2,element,styles:[],x:30,y:20,hidden:false};
 Object.defineProperty(trigger.style,'width',{set(){
  presenter.submit(visible,canvas(4,4),null,2,[next]);
 }});
 try{
  presenter.submit(visible,canvas(4,4),null,1,[{seq:1,element,x:5,y:8,hidden:false,styles:[[trigger,'width','1px']]}]);
  now=100;frames.shift().callback(now);
  frames.shift().callback(now+16);
  assert.equal(element.style.left,'30px');
  assert.equal(element.style.top,'20px');
 }finally{presenter.dispose();}
});

for(const fps of [40,60])test(`two moving Case controls stay aligned and remain visible across replacement at ${fps} FPS`,()=>{
 const {view,canvas,frames}=fixture();let now=1000;view.performance={now:()=>now};
 const presenter=createBrowserFramePresenter(view),visible=canvas(40,40);
 const search={style:{},hidden:true},camera={style:{},hidden:true};presenter.setFrameRate(fps);
 const positions=()=>[search.style.left,search.style.top,camera.style.left,camera.style.top];
 const paint=time=>frames.shift().callback(time);
 const record=(element,x,y)=>({element,seq:1,styles:[],x,y,dx:-12,dy:6,hidden:false});
 const submit=(frame,records)=>presenter.submit(visible,{width:40,height:40,close(){}},null,frame,records);
 submit(1,[record(search,18,20),record(camera,20,21)]);
 paint(now);
 assert.deepEqual(positions(),fps===40?['12px','23px','14px','24px']:['10px','24px','12px','25px']);
 assert.deepEqual([search.hidden,camera.hidden],[false,false]);
 if(fps===60){paint(now+17);assert.deepEqual(positions(),['14px','22px','16px','23px']);}
 // Neither actor has published its final coordinates yet. The next native bitmap
 // has no overlay changes, so both controls must immediately settle and remain.
 now+=30;submit(2,null);paint(now);
 assert.deepEqual(positions(),['18px','20px','20px','21px']);
 now+=30;submit(3,[{...record(camera,21,22),seq:2,dx:0,dy:0,hidden:true}]);paint(now);
 assert.deepEqual(positions(),['18px','20px','21px','22px']);
 assert.deepEqual([search.hidden,camera.hidden],[false,true]);
 presenter.dispose();
});

test('dispose releases queued presentation and GPU ownership once, without closing borrowed canvases',()=>{
 const {view,canvas,frames,run}=fixture();view.performance={now:()=>0};
 const subscribers=new Set(),gpuListeners=new Set();let unsubscribeCalls=0,gpuCanvases=0;
 view.document={createElement(){gpuCanvases++;return{addEventListener:(_name,fn)=>gpuListeners.add(fn),removeEventListener:(_name,fn)=>gpuListeners.delete(fn),getContext:()=>null};}};
 const gpuDrawing={enabled:true,subscribe(fn){subscribers.add(fn);return()=>{unsubscribeCalls++;subscribers.delete(fn);};}};
 const presenter=createBrowserFramePresenter(view,{gpuDrawing}),backing=canvas(4,4),visible=canvas(4,4),element={style:{},hidden:true};
 backing.close=visible.close=()=>assert.fail('canvases belong to their caller');
 let shownClosed=0,queuedClosed=0,lateClosed=0,after=0;
 presenter.bind(backing,visible);run();
 presenter.submit(visible,{close(){shownClosed++;}});run();assert.equal(shownClosed,1);
 presenter.submit(visible,{close(){queuedClosed++;}},null,2);
 presenter.submitPoses(canvas(4,4),{frame:3,pets:[{key:'future',poses:[]}],base:new Uint8Array(4)});
 presenter.submitPose({key:'waiting',pixels:new Uint8Array(4)});
 presenter.overlay(backing,{seq:1,element,x:1,y:2,hidden:false,styles:[]});
 presenter.afterPresent(()=>after++);
 const oldFrame=frames[0].callback,oldGpuListener=[...subscribers][0],draws=visible.draws.length;
 assert.equal(gpuListeners.size,2);presenter.dispose();presenter.dispose();
 assert.equal(unsubscribeCalls,1);assert.equal(subscribers.size,0);assert.equal(gpuListeners.size,0);
 assert.equal(queuedClosed,1);assert.equal(shownClosed,1);assert.equal(presenter.pending(),0);assert.equal(presenter.unshown(),false);assert.equal(presenter.drawing(),null);assert.equal(frames.length,0);
 oldFrame(200);oldGpuListener(true);
 presenter.submit(visible,{close(){lateClosed++;}});
 presenter.submitPoses(visible,{get pets(){assert.fail('late pose header read');}});presenter.submitPose({get key(){assert.fail('late pose read');}});
 presenter.bind(backing,visible);presenter.invalidate(backing);presenter.overlay(backing,{});presenter.afterPresent(()=>after++);
 assert.equal(presenter.motion({}),undefined);assert.equal(presenter.poses({}),undefined);presenter.setFrameRate(60);presenter.setGameSpeed(2);
 assert.equal(lateClosed,1);assert.equal(run(),0);assert.equal(gpuCanvases,1);assert.equal(visible.draws.length,draws);assert.equal(after,0);assert.deepEqual(element,{style:{},hidden:true});
});

test('main-thread bitmap failures follow the current window and publication',async()=>{
 const {view,canvas}=fixture(),rejects=[],snapshots=[];
 view.performance={now:()=>0};
 view.createImageBitmap=()=>new Promise((_resolve,reject)=>rejects.push(reject));
 const presenter=createBrowserFrameDisplay(view,{},options=>createBrowserFrameProducer({...options,
  snapshot(...args){const task=options.snapshot(...args);snapshots.push(task);return task;},
 }));
 const backing=canvas(4,4),visible=canvas(4,4),failure=new Error('could not read bitmap');
 try{
  presenter.bind(backing,visible);presenter.motion({});presenter.invalidate(backing);await Promise.resolve();
  presenter.invalidate(backing);await Promise.resolve();
  rejects[0](failure);await snapshots[0];
  rejects[1](failure);await assert.rejects(snapshots[1],error=>error===failure);
  assert.equal(presenter.unshown(),false,'the failed publication has released its slot');
  presenter.invalidate(backing);await Promise.resolve();
  presenter.dispose();rejects[2](failure);await snapshots[2];
  assert.equal(presenter.pending(),0);
 }finally{presenter.dispose();}
});

test('dispose invalidates a real producer snapshot and closes its bitmap when it eventually resolves',async()=>{
 const {view,canvas,frames}=fixture();view.performance={now:()=>0};
 let resolveBitmap,closed=0;view.createImageBitmap=()=>new Promise(resolve=>{resolveBitmap=resolve;});
 const presenter=createBrowserFramePresenter(view),backing=canvas(4,4),visible=canvas(4,4);
 presenter.bind(backing,visible);presenter.motion({});presenter.invalidate(backing);
 await Promise.resolve();assert.equal(typeof resolveBitmap,'function');assert.ok(presenter.pending()>0);
 presenter.dispose();assert.equal(frames.length,0);assert.equal(presenter.pending(),0);
 resolveBitmap({close(){closed++;}});await Promise.resolve();await Promise.resolve();
 assert.equal(closed,1);assert.equal(presenter.pending(),0);assert.equal(frames.length,0);assert.equal(visible.draws.length,0);
});

test('dispose unbinds the lazy producer and stops only its own requested pose worker',()=>{
 // Exercise the actual presenter and pose-link lifecycle with a tiny producer:
 // native pose capture and worker scheduling thresholds are tested separately.
 const source=readFileSync(new URL('../../web/petz/browser-frame-display.js',import.meta.url),'utf8');
 const body=source.slice(source.indexOf('export function createBrowserFrameDisplay')).replace('export function','function');
 for(const request of [false,true]){
  const {view,canvas}=fixture();view.performance={now:()=>0};let options,starts=0,stops=0;const bound=new Map(),unbound=[],listeners=new Map();
  const worker={addEventListener(name,fn){const list=listeners.get(name)??[];list.push(fn);listeners.set(name,list);},terminate(){stops++;}};
  const create=new Function('createBrowserFrameProducer','browserBallzPoseWorkerAllowed','createBrowserBallzPoseLink','createBrowserBallzPoseWorker','browserFramePhases','browserFramePhaseRate',body+';return (view,options)=>createBrowserFrameDisplay(view,options,createBrowserFrameProducer);')(
   value=>{options=value;return{setPaused(value){assert.equal(value,false);},setFrameRate(){},setGameSpeed(){},bind:(backing,visible)=>bound.set(backing,visible),unbind(backing){unbound.push(backing);bound.delete(backing);},motion(){return{};}};},
   ()=>true,createBrowserBallzPoseLink,()=>{starts++;return worker;},()=>[],value=>value);
  const presenter=create(view),backing=canvas(4,4),visible=canvas(4,4);presenter.bind(backing,visible);presenter.motion({});
  assert.equal(bound.size,1);if(request){options.poseWorker.want();for(const fn of listeners.get('message'))fn({data:{k:'ready'}});assert.equal(options.poseWorker.live(),true);}
  presenter.dispose();presenter.dispose();assert.deepEqual(unbound,[backing]);assert.equal(bound.size,0);assert.equal(starts,Number(request));assert.equal(stops,Number(request));assert.equal(options.poseWorker.live(),false);
  options.poseWorker.want();assert.equal(starts,Number(request),'disposal prevents a previously unrequested worker from starting');
  for(const fn of listeners.get('message')??[])fn({data:{k:'pose',get key(){assert.fail('late worker pose read');}}});
  options.snapshot(backing,visible,null,1,null,()=>true);assert.equal(presenter.pending(),0);
 }
});

test('on the main-thread runtime the pose drawing worker\'s own report of an exception while drawing reaches onRecoveredError',()=>{
 const source=readFileSync(new URL('../../web/petz/browser-frame-display.js',import.meta.url),'utf8');
 const body=source.slice(source.indexOf('export function createBrowserFrameDisplay')).replace('export function','function');
 const {view,canvas}=fixture();view.performance={now:()=>0};let options;const listeners=new Map(),reported=[];
 const worker={addEventListener(name,fn){const list=listeners.get(name)??[];list.push(fn);listeners.set(name,list);},terminate(){}};
 const create=new Function('createBrowserFrameProducer','browserBallzPoseWorkerAllowed','createBrowserBallzPoseLink','createBrowserBallzPoseWorker','browserFramePhases','browserFramePhaseRate',body+';return (view,options)=>createBrowserFrameDisplay(view,options,createBrowserFrameProducer);')(
  value=>{options=value;return{setPaused(){},setFrameRate(){},setGameSpeed(){},bind(){},unbind(){},motion(){return{};}};},
  ()=>true,createBrowserBallzPoseLink,()=>worker,()=>[],value=>value);
 const presenter=create(view,{onRecoveredError:(error,where)=>reported.push([error.name,error.message,where])});presenter.bind(canvas(4,4),canvas(4,4));presenter.motion({});
 options.poseWorker.want();for(const fn of listeners.get('message'))fn({data:{k:'ready'}});assert.equal(options.poseWorker.live(),true);
 for(const fn of listeners.get('message'))fn({data:{k:'failed',e:{m:'no such pose',n:'RangeError',s:''}}});
 assert.equal(options.poseWorker.live(),false,'the game draws the in-between poses itself');assert.deepEqual(reported,[['RangeError','no such pose','pose drawing worker']]);
 presenter.dispose();
});

test('mixed toy and pet phases reuse both native uploads under one pixel budget',async t=>{
 const {images,writes,display,visible,paint}=await nativeCanvasFixture(t,'mixed');
 const width=160,height=120,base=new Uint8ClampedArray(width*height*4);
 visible.width=width;visible.height=height;
 const toy={patch:{x:0,y:0,width:1,height:1,owner:Uint16Array.of(0),layers:[]},base:Uint8ClampedArray.of(4,3,2,255)};
 const poses=[1/3,2/3].map((phase,index)=>({t:phase,x:index+2,y:0,width:1,height:1,mask:Uint8Array.of(1),pixels:Uint8Array.of(1,2,index+3)}));
 const header={frame:1,x:0,y:0,width,height,base,pets:[{erase:{x:0,y:0,width:1,height:1,native:Uint8Array.of(0,0,0),under:Uint8Array.of(0,0,0)},poses}]};
 display.submit(visible,{width,height},toy,1,null,true);display.submitPoses(visible,header);
 paint(0);paint(17);
 assert.deepEqual(images.map(image=>image.data.byteLength),[4,76800]);
 for(const [i,phase] of [1/3,2/3].entries()){
  assert.deepEqual(writes[2*i],[...toy.base]);
  assert.deepEqual(writes[2*i+1],[...composeBrowserFramePoses(header,phase)]);
 }
});
