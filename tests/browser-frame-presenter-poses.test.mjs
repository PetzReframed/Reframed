import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFramePresenter} from '../web/browser-frame-presenter.js';
import {composeBrowserFramePoses} from '../web/browser-frame-motion.js';

// Poses of the pose drawing worker reach the presenter one by one, in any order with their header and their frame.
function fixture(){
 const frames=[];let next=1,now=0;
 class ImageData{constructor(data,width,height){this.data=data;this.width=width;this.height=height;}}
 const view={ImageData,performance:{now:()=>now},requestAnimationFrame:callback=>{frames.push({id:next,callback});return next++;},cancelAnimationFrame:id=>{const i=frames.findIndex(f=>f.id===id);if(i>=0)frames.splice(i,1);}};
 const canvas=(width,height)=>{const puts=[],context={globalCompositeOperation:'source-over',drawImage(){},putImageData:(image,x,y)=>puts.push({bytes:Buffer.from(image.data).toString('hex'),width:image.width,height:image.height,x,y})};return{width,height,puts,getContext:()=>context};};
 const run=time=>{now=time;const pending=frames.splice(0);for(const f of pending)f.callback(time);return pending.length;};
 return{view,canvas,run};
}
// A 6 by 4 region at (10, 20): the pet's published pixels in a 2 by 2 erase rectangle, and one pose a pixel left of it.
function sample(frame,key){
 const width=6,height=4,base=new Uint8ClampedArray(width*height*4);for(let i=0;i<width*height;i++)base.set([i,2*i,3*i,255],i*4);
 const native=new Uint8Array(12),under=new Uint8Array(12).fill(9);
 for(let y=0;y<2;y++)for(let x=0;x<2;x++){const i=((1+y)*width+2+x)*4,j=(y*2+x)*3;native[j]=base[i+2];native[j+1]=base[i+1];native[j+2]=base[i];}
 const header={frame,x:10,y:20,width,height,base,pets:[{key,dx:10,dy:20,erase:{x:12,y:21,width:2,height:2,under,native},poses:[]}]};
 const pose=t=>({k:'pose',pet:Number(key.split(':')[0]),sequence:Number(key.split(':')[1]),t,left:1,top:1,width:2,height:2,pixels:new Uint8Array(12).fill(200),mask:Uint8Array.of(1,0,1,1)});
 const whole=poses=>({...header,pets:[{...header.pets[0],poses:poses.map(p=>({t:p.t,x:p.left+10,y:p.top+20,width:p.width,height:p.height,pixels:p.pixels,mask:p.mask}))}]});
 return {header,pose,whole};
}
const hex=bytes=>Buffer.from(bytes).toString('hex');

test('a pose that follows its header is shown from the next animation frame, for its phase',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(1,1),{header,pose,whole}=sample(5,'1:7');
 presenter.submit(visible,canvas(40,30),null,5);presenter.submitPoses(visible,header);
 run(0);assert.deepEqual(visible.puts.map(p=>p.bytes),[hex(composeBrowserFramePoses(header,1/3))],'the header alone shows the published pixels');
 const first=pose(1/3);presenter.submitPose(first);
 run(5);assert.equal(visible.puts.at(-1).bytes,hex(composeBrowserFramePoses(whole([first]),1/3)));assert.deepEqual([visible.puts.at(-1).x,visible.puts.at(-1).y],[10,20]);
 assert.notEqual(visible.puts.at(-1).bytes,visible.puts[0].bytes,'the pose changes the picture');
 const second=pose(2/3);presenter.submitPose(second);
 run(20);assert.equal(visible.puts.at(-1).bytes,hex(composeBrowserFramePoses(whole([first,second]),2/3)));
 run(60);assert.equal(visible.puts.at(-1).bytes,hex(header.base),'the interval ends on the published frame');
 assert.deepEqual(presenter.stats().poses,{joined:2,dropped:0,phases:2});
});

test('poses, header and frame may come in any order',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(1,1),{header,pose,whole}=sample(8,'2:3');
 const first=pose(1/3);
 presenter.submitPose(first);presenter.submitPoses(visible,header);
 assert.equal(run(0),0,'nothing shows before the frame itself');
 presenter.submit(visible,canvas(40,30),null,8);
 run(0);assert.deepEqual(visible.puts.map(p=>p.bytes),[hex(composeBrowserFramePoses(whole([first]),1/3))]);
 assert.deepEqual(presenter.stats().poses,{joined:1,dropped:0,phases:1});
});

test('a pose whose frame has been replaced is not shown',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(1,1),old=sample(5,'1:7'),next=sample(6,'1:8');
 presenter.submit(visible,canvas(40,30),null,5);presenter.submitPoses(visible,old.header);run(0);
 presenter.submit(visible,canvas(40,30),null,6);presenter.submitPoses(visible,next.header);run(50);
 const shown=visible.puts.length;presenter.submitPose(old.pose(1/3));
 run(55);assert.equal(visible.puts.length,shown,'nothing is composed again for the old frame');
 // It waits for a header that never comes and is counted when it is let go.
 for(let i=0;i<40;i++)presenter.submitPose({...old.pose(1/3),pet:100+i});
 assert.equal(presenter.stats().poses.joined,0);assert.ok(presenter.stats().poses.dropped>=1);
});

test('poses without keys keep today\'s rule: they follow their frame or are left out',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(1,1),{header,pose}=sample(5,'1:7');
 const p=pose(1/3),plain={...header,pets:[{erase:header.pets[0].erase,poses:[{t:p.t,x:11,y:21,width:2,height:2,pixels:p.pixels,mask:p.mask}]}]};
 presenter.submitPoses(visible,plain);presenter.submit(visible,canvas(40,30),null,5);
 run(0);assert.equal(visible.puts.length,0,'poses sent before their frame are not kept');
 presenter.submitPoses(visible,plain);run(5);assert.equal(visible.puts.at(-1).bytes,hex(composeBrowserFramePoses(plain,1/3)));
 assert.equal(presenter.stats().poses,undefined);
});

test('unbinding a window releases its early pixel header while retaining another window header',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),backing=canvas(40,30),visible=canvas(40,30),otherBacking=canvas(40,30),otherVisible=canvas(40,30),retired=sample(5,'1:7'),live=sample(6,'2:8');
 const originalSet=Map.prototype.set;let held;
 // Observe only the real presenter's early-header owner; all writes delegate unchanged.
 Map.prototype.set=function(key,value){if(key===visible&&value===retired.header)held=this;return originalSet.call(this,key,value);};
 try{
  presenter.bind(backing,visible);presenter.bind(otherBacking,otherVisible);run(0);
  presenter.submitPoses(visible,retired.header);presenter.submitPoses(otherVisible,live.header);
  assert.ok(held,'header arrives before its bitmap');assert.equal(held.get(visible),retired.header);assert.equal(held.get(otherVisible),live.header);
  presenter.unbind(backing);presenter.unbind(backing);
  assert.equal(held.has(visible),false,'retired visible no longer owns its header and pixel arrays');assert.equal(held.get(otherVisible),live.header,'another window keeps its own early header');
  presenter.submit(otherVisible,canvas(40,30),null,6);run(0);
  assert.deepEqual(otherVisible.puts.map(p=>p.bytes),[hex(composeBrowserFramePoses(live.header,1/3))]);assert.equal(visible.puts.length,0);assert.equal(held.size,0);
 }finally{Map.prototype.set=originalSet;presenter.dispose();}
});

test('unbinding closes a real producer bitmap that resolves after its window retired',async()=>{
 const {view,canvas,run}=fixture();let resolveBitmap,closed=0;
 view.createImageBitmap=()=>new Promise(resolve=>{resolveBitmap=resolve;});
 const presenter=createBrowserFramePresenter(view),backing=canvas(40,30),visible=canvas(40,30);
 try{
  presenter.bind(backing,visible);run(0);presenter.motion({});presenter.invalidate(backing);
  await Promise.resolve();assert.equal(typeof resolveBitmap,'function');assert.ok(presenter.pending()>0);
  presenter.submitPoses(visible,sample(1,'1:7').header);presenter.unbind(backing);
  resolveBitmap({close(){closed++;}});await Promise.resolve();await Promise.resolve();
  assert.equal(closed,1);assert.equal(presenter.pending(),0);assert.equal(run(0),0);assert.equal(visible.puts.length,0);
 }finally{presenter.dispose();}
});

test('MAIN unbinding releases the directly presented backing timing entry and preserves another window', {concurrency:false},()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),backing=canvas(40,30),visible=canvas(40,30),otherBacking=canvas(40,30),otherVisible=canvas(40,30);
 const originalSet=Map.prototype.set;let shownAt;
 // present() calls shown(backing,time) for direct copies, while worker submit
 // calls shown(visible,time). Observe the actual direct-path owner unchanged.
 Map.prototype.set=function(key,value){if(key===backing&&value===123)shownAt=this;return originalSet.call(this,key,value);};
 try{
  presenter.bind(backing,visible);presenter.bind(otherBacking,otherVisible);assert.equal(run(123),1);
  assert.ok(shownAt,'direct presentation recorded its backing');assert.equal(shownAt.get(backing),123);assert.equal(shownAt.get(otherBacking),123);assert.equal(shownAt.has(visible),false);
  presenter.unbind(backing);presenter.unbind(backing);
  assert.equal(shownAt.has(backing),false,'retired backing is not retained for interval accounting');assert.equal(shownAt.get(otherBacking),123,'another window retains its own timing state');
  presenter.bind(backing,visible);assert.equal(run(223),1);assert.equal(shownAt.get(backing),223);assert.equal(shownAt.get(otherBacking),123);assert.deepEqual(presenter.stats().intervals,[],'a rebound backing starts a new presentation lifetime');
  presenter.unbind(otherBacking);assert.equal(shownAt.has(otherBacking),false);assert.equal(shownAt.get(backing),223);presenter.unbind(backing);assert.equal(shownAt.size,0);
 }finally{Map.prototype.set=originalSet;presenter.dispose();}
});
