import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFramePresenter} from '../web/browser-frame-presenter.js';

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
