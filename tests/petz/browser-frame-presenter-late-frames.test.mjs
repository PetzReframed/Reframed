import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFramePresenter} from '../../web/petz/browser-frame-presenter.js';
import {browserFrameSteps} from '../../web/petz/browser-frame-motion.js';

// A busy game publishes its frames further apart than its update interval. The presenter then shows a frame in as
// many phases as the selected frame rate has display frames in that time, unless pet poses drawn for the usual
// phases belong to the frame. An overlay's slide (x + round(dx * (1 - phase))) shows the phase of each display frame.
function fixture(rate){
 const frames=[];let next=1;const clock={now:0};
 const view={performance:{now:()=>clock.now},requestAnimationFrame:callback=>{frames.push({id:next,callback});return next++;},cancelAnimationFrame:id=>{const i=frames.findIndex(f=>f.id===id);if(i>=0)frames.splice(i,1);}};
 const context={drawImage(){},globalCompositeOperation:'source-over'},visible={width:4,height:4,getContext:()=>context};
 const presenter=createBrowserFramePresenter(view),element={style:{},hidden:true};presenter.setFrameRate(rate);
 let seq=0;
 // Publishes a frame at a time and returns the overlay's left edge at each of the given display frame times.
 function publish(at,expectsPoses,times){
  clock.now=at;seq++;presenter.submit(visible,{close(){}},null,seq,[{seq,element,x:20,y:0,hidden:false,dx:-12,dy:0,styles:[]}],expectsPoses);
  return times.map(time=>{for(const f of frames.splice(0))f.callback(time);return element.style.left;});
 }
 return {publish};
}
const every=(start,count)=>Array.from({length:count},(_,i)=>start+i*17);

test('the phases of a frame follow the time it is expected to stay',()=>{
 assert.equal(browserFrameSteps(3,50,60),3,'an update on time keeps its usual phases');
 assert.equal(browserFrameSteps(3,54,60),3,'a little late is not another phase');
 assert.equal(browserFrameSteps(3,100,60),6);assert.equal(browserFrameSteps(3,250,60),15);
 assert.equal(browserFrameSteps(2,100,40),4);
 assert.equal(browserFrameSteps(3,20,60),3,'never fewer than the usual phases');
 assert.equal(browserFrameSteps(1,100,20),1,'a selection without in-between phases has none');
 assert.equal(browserFrameSteps(6,100,60),6,'half game speed already has six');
});

test('a frame that comes 100 ms after the last, without poses, is shown in six phases at 60 FPS',()=>{
 const {publish}=fixture(60);
 assert.deepEqual(publish(1000,false,every(1000,4)),['12px','16px','20px','20px'],'the first frame is expected to stay 50 ms');
 assert.deepEqual(publish(1100,false,every(1100,7)),['10px','12px','14px','16px','18px','20px','20px']);
 assert.deepEqual(publish(1150,false,every(1150,4)),['12px','16px','20px','20px'],'on time again: three phases');
});

test('a late frame whose poses may come keeps the phases those poses are drawn for',()=>{
 for(const expectsPoses of [true,undefined]){
  const {publish}=fixture(60);publish(1000,expectsPoses,[1000]);
  assert.deepEqual(publish(1100,expectsPoses,every(1100,7)),['12px','12px','16px','16px','20px','20px','20px']);
 }
});

test('at 20 FPS a late frame still has no in-between phase',()=>{
 const {publish}=fixture(20);publish(1000,false,[1000]);
 assert.deepEqual(publish(1100,false,every(1100,3)),['20px','20px','20px']);
});
