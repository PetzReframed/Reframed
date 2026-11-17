import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserFramePresenter} from '../web/browser-frame-presenter.js';
import {createBrowserBallzPoseLink} from '../web/browser-ballz-pose-link.js';

function fixture(){
 const frames=[];let next=1;
 const view={requestAnimationFrame:callback=>{frames.push({id:next,callback});return next++;},cancelAnimationFrame:id=>{const i=frames.findIndex(f=>f.id===id);if(i>=0)frames.splice(i,1);}};
 const canvas=(width,height)=>{const draws=[],context={globalCompositeOperation:'source-over',drawImage:(source,x,y)=>draws.push({source,x,y,operation:context.globalCompositeOperation})};return{width,height,draws,getContext:kind=>{assert.equal(kind,'2d');return context;}};};
 const run=()=>{const pending=frames.splice(0);for(const f of pending)f.callback(0);return pending.length;};
 return{view,canvas,frames,run};
}

test('presentation copies each written backing once at the next animation frame',()=>{
 const {view,canvas,frames,run}=fixture(),presenter=createBrowserFramePresenter(view),backing=canvas(371,250),visible=canvas(1,1);
 presenter.bind(backing,visible);assert.equal(frames.length,1);
 presenter.invalidate(backing);presenter.invalidate(backing);assert.equal(frames.length,1,'one frame request per presentation');
 assert.equal(run(),1);assert.deepEqual([visible.width,visible.height],[371,250]);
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

// Overlays (the Case search, browser-case-search.js): placed in the animation frame that shows their frame.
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
 const source=readFileSync(new URL('../web/browser-frame-presenter.js',import.meta.url),'utf8');
 const body=source.slice(source.indexOf('export function createBrowserFramePresenter')).replace('export function','function');
 for(const request of [false,true]){
  const {view,canvas}=fixture();view.performance={now:()=>0};let options,starts=0,stops=0;const bound=new Map(),unbound=[],listeners=new Map();
  const worker={addEventListener(name,fn){const list=listeners.get(name)??[];list.push(fn);listeners.set(name,list);},terminate(){stops++;}};
  const create=new Function('createBrowserFrameProducer','browserBallzPoseWorkerAllowed','createBrowserBallzPoseLink','createBrowserBallzPoseWorker','browserFramePhases','browserFramePhaseRate',body+';return createBrowserFramePresenter;')(
   value=>{options=value;return{setFrameRate(){},setGameSpeed(){},bind:(backing,visible)=>bound.set(backing,visible),unbind(backing){unbound.push(backing);bound.delete(backing);},motion(){return{};}};},
   ()=>true,createBrowserBallzPoseLink,()=>{starts++;return worker;},()=>[],value=>value);
  const presenter=create(view),backing=canvas(4,4),visible=canvas(4,4);presenter.bind(backing,visible);presenter.motion({});
  assert.equal(bound.size,1);if(request){options.poseWorker.want();for(const fn of listeners.get('message'))fn({data:{k:'ready'}});assert.equal(options.poseWorker.live(),true);}
  presenter.dispose();presenter.dispose();assert.deepEqual(unbound,[backing]);assert.equal(bound.size,0);assert.equal(starts,Number(request));assert.equal(stops,Number(request));assert.equal(options.poseWorker.live(),false);
  options.poseWorker.want();assert.equal(starts,Number(request),'disposal prevents a previously unrequested worker from starting');
  for(const fn of listeners.get('message')??[])fn({data:{k:'pose',get key(){assert.fail('late worker pose read');}}});
  options.snapshot(backing,visible,null,1,null,()=>true);assert.equal(presenter.pending(),0);
 }
});
