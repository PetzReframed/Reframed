import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFramePresenter} from '../../web/petz/browser-frame-presenter.js';
import {composeBrowserFrameMotion,composeBrowserFramePoses} from '../../web/petz/browser-frame-motion.js';

// Poses of the pose drawing worker reach the presenter one by one, in any order with their header and their frame.
function fixture(){
 const frames=[],imageInputs=[];let next=1,now=0;
 class ImageData{constructor(data,width,height){imageInputs.push(data);this.data=data;this.width=width;this.height=height;}}
 const view={ImageData,performance:{now:()=>now},requestAnimationFrame:callback=>{frames.push({id:next,callback});return next++;},cancelAnimationFrame:id=>{const i=frames.findIndex(f=>f.id===id);if(i>=0)frames.splice(i,1);}};
 const canvas=(width,height)=>{const puts=[],context={globalCompositeOperation:'source-over',drawImage(){},putImageData:(image,x,y)=>puts.push({bytes:Buffer.from(image.data).toString('hex'),width:image.width,height:image.height,x,y})};return{width,height,puts,getContext:()=>context};};
 const run=time=>{now=time;const pending=frames.splice(0);for(const f of pending)f.callback(time);return pending.length;};
 return{view,canvas,run,imageInputs};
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

for(const fps of [40,60])test(`a sliding toy and interpolated pet share the visible frame at ${fps} FPS`,()=>{
 const {view,run}=fixture(),presenter=createBrowserFramePresenter(view);
 const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255]));
 const native=rgba([9,9,9,50,77,9,9,90]),screen=new Uint8ClampedArray(native.length);
 const context={drawImage(source){screen.set(source.pixels);},putImageData(image,x,y){
  assert.equal(y,0);assert.equal(image.height,1);screen.set(image.data,x*4);
 }};
 const visible={width:8,height:1,getContext:()=>context},source={width:8,height:1,pixels:native};
 const toy={base:native.slice(0,16),patch:{x:0,y:0,width:4,height:1,owner:Uint16Array.of(0,0,0,1),
  layers:[{z:1,left:3,top:0,width:1,height:1,dx:-3,dy:0,moving:true,mask:Uint8Array.of(1),color:Uint8Array.of(50,50,50),under:Uint8Array.of(9,9,9)}]}};
 const phases=fps===40?[0.5]:[1/3,2/3];
 const pet={key:'1:7',dx:5,dy:0,erase:{x:7,y:0,width:1,height:1,native:Uint8Array.of(90,90,90),under:Uint8Array.of(9,9,9)},poses:[]};
 try{
  presenter.setFrameRate(fps);presenter.submit(visible,source,toy,5);
  presenter.submitPoses(visible,{frame:5,x:5,y:0,width:3,height:1,base:native.slice(20),pets:[pet]});
  phases.forEach((t,i)=>presenter.submitPose({pet:1,sequence:7,t,left:i,top:0,width:1,height:1,mask:Uint8Array.of(1),pixels:Uint8Array.of(80+i,80+i,80+i)}));
  run(0);
  assert.deepEqual(screen,rgba(fps===40?[9,9,50,9,77,80,9,9]:[9,50,9,9,77,80,9,9]));
  if(fps===60){run(18);assert.deepEqual(screen,rgba([9,9,50,9,77,9,81,9]));}
  run(36);assert.deepEqual(screen,rgba([9,9,9,50,77,9,9,90]));
 }finally{presenter.dispose();}
});

test('CPU pose-only publication paints its waiting base once until a matching pose changes the rectangle',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30);
 const {header,pose,whole}=sample(5,'1:7');
 try{
  presenter.submit(visible,canvas(40,30),null,5);presenter.submitPoses(visible,header);
  run(0);run(18);run(36);
  assert.deepEqual(visible.puts.map(p=>p.bytes),[hex(header.base)]);
  assert.equal(presenter.frames(),3);
  // A later native publication can recycle the same base storage.
  header.base[0]=88;
  presenter.submit(visible,canvas(40,30),null,6);presenter.submitPoses(visible,{...header,frame:6});
  run(36);
  const reply=pose(1/3);
  presenter.submitPose(reply);run(37);run(53);run(72);
  assert.deepEqual(visible.puts.slice(1).map(p=>p.bytes),[
   hex(header.base),hex(composeBrowserFramePoses(whole([reply]),1/3)),hex(header.base),
  ]);
 }finally{presenter.dispose();}
});

test('CPU waiting pet stays resident as a toy touches its edge through three presentation phases',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30);
 const {header}=sample(5,'1:7'),motion=motionSample(Uint8ClampedArray.of(10,20,30,255,40,50,60,255));
 motion.patch.x=header.x-motion.patch.width;motion.patch.y=header.y;
 try{
  presenter.submit(visible,canvas(40,30),motion,5);presenter.submitPoses(visible,header);
  run(0);run(18);run(36);
  const toys=visible.puts.filter(p=>p.x===motion.patch.x),pets=visible.puts.filter(p=>p.x===header.x);
  assert.deepEqual(toys.map(p=>p.bytes),[1/3,2/3,1].map(t=>hex(composeBrowserFrameMotion(motion.patch,motion.base,t))));
  assert.deepEqual([pets[0].bytes,pets[0].y],[hex(header.base),header.y]);
  assert.equal(pets.length,1,'the adjacent motion writes no pet pixels');
 }finally{presenter.dispose();}
});

test('CPU restores the pet pixel shared by fractional toy and pose bounds at the canvas edge',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30);
 const {header}=sample(5,'1:7'),motion=motionSample(Uint8ClampedArray.of(10,20,30,255,40,50,60,255));
 header.x=0.5;header.y+=0.75;motion.patch.x=-1.75;motion.patch.y=20.5;
 const context=visible.getContext(),put=context.putImageData,repairs=[];
 context.putImageData=(image,x,y,...dirty)=>{put(image,x,y);if(image.width===header.width)repairs.push(dirty);};
 // Canvas truncates both destinations. The toy covers columns -1 and 0, and the pet starts in column 0.
 try{
  presenter.submit(visible,canvas(40,30),motion,5);presenter.submitPoses(visible,header);
  run(0);run(18);
  assert.deepEqual(visible.puts.map(p=>p.width),[motion.patch.width,header.width,motion.patch.width,header.width]);
  assert.deepEqual(repairs,[[],[0,0,1,1]]);
  assert.equal(visible.puts.at(-1).bytes,hex(header.base));
 }finally{presenter.dispose();}
});

test('waiting pet repairs only toy overlap inside the visible canvas',()=>{
 for(const [px,tx,expectedRepairs] of [[-2,-2,[]],[-2,-1,[[2,0,1,1]]],[6,8,[]],[6,7,[[1,0,1,1]]]]){
  const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(8,4);
  const screen=new Uint8ClampedArray(8*4*4),repairs=[];
  const {header}=sample(5,'1:7'),motion=motionSample(Uint8ClampedArray.of(10,20,30,255,40,50,60,255));
  header.x=px;header.y=0;motion.patch.x=tx;motion.patch.y=0;
  visible.getContext().putImageData=(image,x,y,...dirty)=>{
   if(image.width===header.width)repairs.push(dirty);
   const [l=0,t=0,w=image.width,h=image.height]=dirty;
   for(let row=t;row<t+h;row++)for(let col=l;col<l+w;col++){
    if(x+col<0||x+col>=8)continue;
    const from=(row*image.width+col)*4;
    screen.set(image.data.subarray(from,from+4),((row+y)*8+x+col)*4);
   }
  };
  try{
   presenter.submit(visible,canvas(8,4),motion,5);presenter.submitPoses(visible,header);
   run(0);const initial=screen.slice();repairs.length=0;
   run(18);assert.deepEqual(repairs,expectedRepairs);assert.deepEqual(screen,initial);
  }finally{presenter.dispose();}
 }
});

test('CPU waiting pose base repairs its pixels after overlapping toy motion on each phase',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30);
 const screen=new Uint8ClampedArray(40*30*4),expected=screen.slice(),writes=[];
 function blit(out,image,x,y,left=0,top=0,width=image.width,height=image.height){
  for(let row=top;row<top+height;row++){
   const from=(row*image.width+left)*4,to=((Math.trunc(y)+row)*40+Math.trunc(x)+left)*4;
   out.set(image.data.subarray(from,from+width*4),to);
  }
 }
 const context=visible.getContext();
 context.drawImage=()=>screen.fill(0);
 context.putImageData=(image,x,y,...dirty)=>{
  writes.push([image.width,...dirty]);blit(screen,image,x,y,...dirty);
 };
 try{
  // Include fractional destinations on both axes and a shared corner pixel.
  const cases=[[9,20,[0,0,1,1]],[15,23,[5,3,1,1]],[9.5,20.5,[0,0,1,1]],[9,21,[0,1,6,1]],[15.9,23.1,[5,3,1,1]]];
  for(const [i,[x,y,dirty]] of cases.entries()){
   const {header}=sample(5+i,'1:7'),motion=motionSample(Uint8ClampedArray.of(10,20,30,255,40,50,60,255));
   motion.patch.x=x;motion.patch.y=y;
   if(i===2||i===4){header.x+=0.75;header.y+=0.75;}
   if(i===3){
    // Two toys cover opposite ends of a single uploaded patch. Its base
    // overwrites the pixels between them too, even where neither mask is set.
    motion.base=new Uint8ClampedArray(8*4).fill(173);
    motion.patch.width=8;motion.patch.owner=Uint16Array.of(1,1,0,0,0,0,2,2);
    motion.patch.layers.push({...motion.patch.layers[0],z:2,left:6,dx:-1});
   }
   expected.fill(0);
   presenter.submit(visible,canvas(40,30),motion,5+i);presenter.submitPoses(visible,header);
   for(const [phaseIndex,time] of [0,18,36].entries()){
    const phase=[1/3,2/3,1][phaseIndex];
    writes.length=0;run(i*36+time);
    blit(expected,{data:composeBrowserFrameMotion(motion.patch,motion.base,phase),width:motion.patch.width,height:1},x,y);
    blit(expected,{data:header.base,width:6,height:4},header.x,header.y);
    assert.deepEqual(screen,expected);
    assert.deepEqual(writes,[[motion.patch.width],[6,...(phaseIndex?dirty:[])]]);
   }
  }
 }finally{presenter.dispose();}
});

test('CPU presentation borrows the base for a missing pose phase and redraws a late match',()=>{
 const {view,canvas,run,imageInputs}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30);
 const {header,pose,whole}=sample(5,'1:7'),first=pose(1/3),second=pose(2/3),original=hex(header.base);
 try{
  presenter.submit(visible,canvas(40,30),null,5);presenter.submitPoses(visible,header);
  presenter.submitPose(second);run(0);
  assert.equal(imageInputs[0],header.base);assert.equal(visible.puts[0].bytes,original);
  presenter.submitPose(first);run(1);
  assert.notEqual(imageInputs[1],header.base);assert.equal(visible.puts[1].bytes,hex(composeBrowserFramePoses(whole([second,first]),1/3)));
  assert.equal(hex(header.base),original);assert.deepEqual(presenter.stats().poses,{joined:2,dropped:0,phases:1});
 }finally{presenter.dispose();}
});

function unavailableGpu(view){
 view.document={createElement:()=>({addEventListener(){},removeEventListener(){},getContext:()=>null})};
 return createBrowserFramePresenter(view,{gpuDrawing:{enabled:true,subscribe:()=>()=>{}}});
}

test('unavailable WebGL leaves a waiting pet rectangle resident until a real reply',()=>{
 const {view,canvas,run}=fixture(),presenter=unavailableGpu(view),visible=canvas(80,60);
 const width=64,height=48,base=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<base.length;i+=4){base[i]=i&255;base[i+3]=255;}
 const {header,pose}=sample(9,'1:7');Object.assign(header,{base,width,height});
 const target=new Uint8ClampedArray(base.length);let touched=0;
 visible.getContext().putImageData=image=>{target.set(image.data);touched+=image.width*image.height;};
 try{
  presenter.submit(visible,canvas(80,60),null,9);presenter.submitPoses(visible,header);
  run(0);run(18);assert.deepEqual(target,base);
  assert.equal(touched,width*height,'the second waiting phase has no pixels to restore');
  const reply=pose(2/3);presenter.submitPose(reply);run(19);
  const rendered={...header,pets:[{...header.pets[0],poses:[{...reply,x:11,y:21}]}]};
  const expected=composeBrowserFramePoses(rendered,2/3);
  assert.notDeepEqual(expected,base);assert.deepEqual(target,expected);
  run(36);assert.deepEqual(target,base);assert.equal(touched,3*width*height);
 }finally{presenter.dispose();}
});

for(const [mode,makePresenter] of [['CPU',createBrowserFramePresenter],['GPU fallback',unavailableGpu]]){
 test(`waiting pose redraws a replaced RGBA plane and its changed placement (${mode})`,()=>{
  const {view,canvas,run}=fixture(),presenter=makePresenter(view),visible=canvas(40,30);
  const {header}=sample(5,'1:7'),original=hex(header.base);
  const replacement=header.base.slice();replacement[0]=217;
  const ctx=visible.getContext(),put=ctx.putImageData;
  ctx.putImageData=(image,x,y)=>{
   put(image,x,y);
   // The caller still owns this header. A change after the upload must
   // never mark the new coordinates as already painted.
   if(image.data===replacement&&x===10){header.x=3;header.y=2;header.width=8;header.height=3;}
  };
  try{
   presenter.submit(visible,canvas(40,30),null,5);presenter.submitPoses(visible,header);
   run(0);header.base=replacement;run(18);run(36);
   assert.deepEqual(visible.puts,[
    {bytes:original,width:6,height:4,x:10,y:20},
    {bytes:hex(replacement),width:6,height:4,x:10,y:20},
    {bytes:hex(replacement),width:8,height:3,x:3,y:2}
   ]);
  }finally{presenter.dispose();}
 });

 test(`a late worker reply preserves the waiting pet base beneath an overlapping toy (${mode})`,()=>{
  const {view,canvas,run}=fixture(),presenter=makePresenter(view),visible=canvas(40,30);
  const {header,pose}=sample(5,'1:7'),motion=motionSample(Uint8ClampedArray.of(10,20,30,255,40,50,60,255));
  motion.patch.x=header.x-1;motion.patch.y=header.y;
  const screen=new Uint8ClampedArray(40*30*4),petWrites=[];
  visible.getContext().putImageData=(image,x,y,left=0,top=0,width=image.width,height=image.height)=>{
   if(image.width===header.width)petWrites.push(width*height);
   for(let row=top;row<top+height;row++){
    const start=(row*image.width+left)*4;
    screen.set(image.data.subarray(start,start+width*4),((y+row)*40+x+left)*4);
   }
  };
  try{
   presenter.submit(visible,canvas(40,30),motion,5);presenter.submitPoses(visible,header,true);
   run(0);run(18);
   presenter.submitPose(pose(1/3));run(22);run(36);
   assert.deepEqual(petWrites,[24,1,1]);
   for(let row=0;row<header.height;row++){
    const start=((header.y+row)*40+header.x)*4,length=header.width*4;
    assert.deepEqual(screen.subarray(start,start+length),header.base.subarray(row*length,(row+1)*length));
   }
  }finally{presenter.dispose();}
 });

 test(`waiting pet pixels are repainted after a canvas resize or context restoration (${mode})`,()=>{
  const {view,canvas,run}=fixture(),presenter=makePresenter(view),visible=canvas(40,30);
  const {header}=sample(5,'1:7'),listeners=new Map(),screen=new Uint8ClampedArray(header.base.length);
  let paints=0;
  visible.addEventListener=(type,fn)=>listeners.set(type,fn);
  visible.removeEventListener=(type,fn)=>{assert.equal(listeners.get(type),fn);listeners.delete(type);};
  visible.getContext().putImageData=(image,x,y)=>{
   assert.deepEqual([x,y],[header.x,header.y]);screen.set(image.data);paints++;
  };
  try{
   presenter.submit(visible,canvas(40,30),null,5);presenter.submitPoses(visible,header);
   run(0);assert.deepEqual(screen,header.base);
   visible.width++;screen.fill(0);run(2);assert.deepEqual(screen,header.base);
   screen.fill(0);listeners.get('contextrestored')({currentTarget:visible});
   run(4);assert.deepEqual(screen,header.base);
   run(18);run(36);assert.equal(paints,3);
  }finally{presenter.dispose();}
  assert.equal(listeners.size,0);
 });

 test(`60 FPS preserves the visible two-thirds pose when a one-third reply arrives late (${mode})`,()=>{
  const {view,canvas,run}=fixture(),presenter=makePresenter(view),visible=canvas(40,30);
  const {header,pose,whole}=sample(5,'1:7'),second=pose(2/3);
  const expected=hex(composeBrowserFramePoses(whole([second]),2/3));
  try{
   presenter.setFrameRate(60);presenter.submit(visible,canvas(40,30),null,5);
   presenter.submitPoses(visible,header);presenter.submitPose(second);
   run(0);run(18);assert.equal(visible.puts.at(-1).bytes,expected);
   presenter.submitPose(pose(1/3));run(27);
   assert.deepEqual([presenter.frames(),visible.puts.length],[2,2]);
   assert.equal(visible.puts.at(-1).bytes,expected);
   assert.deepEqual(presenter.stats().poses,{joined:2,dropped:0,phases:1});
   run(36);assert.equal(visible.puts.at(-1).bytes,hex(header.base));
   assert.deepEqual([presenter.frames(),visible.puts.length],[3,3]);
  }finally{presenter.dispose();}
 });
}

for(const [mode,makePresenter] of [['CPU',createBrowserFramePresenter],['GPU fallback',unavailableGpu]]){
 test(`40 FPS on 60 Hz counts the endpoint once after a late midpoint reply (${mode})`,()=>{
  const {view,canvas,run}=fixture(),presenter=makePresenter(view),visible=canvas(40,30);
  const {header,pose}=sample(5,'1:7');
  try{
   presenter.setFrameRate(40);
   presenter.submit(visible,canvas(40,30),null,5);presenter.submitPoses(visible,header);
   run(0);run(1000/60);run(2000/60);
   const waitingUploads=1;
   assert.deepEqual([presenter.frames(),visible.puts.length],[2,waitingUploads]);
   assert.equal(visible.puts.at(-1).bytes,hex(header.base));
   presenter.submitPose(pose(0.5));let waited=false;
   presenter.afterPresent(()=>{waited=true;});run(50);
   assert.deepEqual([presenter.frames(),visible.puts.length],[2,waitingUploads]);
   assert.equal(waited,true);assert.deepEqual(presenter.stats().poses,{joined:1,dropped:0,phases:0});

   presenter.submit(visible,canvas(40,30),null,6);
   const next=sample(6,'1:8');presenter.submitPoses(visible,next.header);
   run(50);run(4000/60);run(5000/60);
   const changed={...next.header,base:next.header.base.slice()};changed.base[0]=217;
   presenter.submitPoses(visible,changed);presenter.submitPose(next.pose(0.5));run(100);
   assert.equal(visible.puts.at(-1).bytes,hex(changed.base));
   assert.deepEqual([presenter.frames(),visible.puts.length],[5,2*waitingUploads+1]);
  }finally{presenter.dispose();}
 });
}

test('unavailable GPU fallback borrows unmatched pose pixels and composes matching phases',()=>{
 const {view,canvas,run,imageInputs}=fixture(),presenter=unavailableGpu(view),visible=canvas(40,30);
 const {header,pose,whole}=sample(5,'1:7'),second=pose(2/3);
 try{
  assert.equal(presenter.drawing().reason,'unavailable');
  presenter.submit(visible,canvas(40,30),null,5);presenter.submitPoses(visible,whole([second]));
  run(0);assert.equal(imageInputs[0],header.base);assert.equal(visible.puts[0].bytes,hex(header.base));
  run(20);assert.notEqual(imageInputs[1],header.base);assert.equal(visible.puts[1].bytes,hex(composeBrowserFramePoses(whole([second]),2/3)));
 }finally{presenter.dispose();}
});

test('unavailable GPU fallback observes a matching pose supplied during the bounds read',()=>{
 const {view,canvas,run,imageInputs}=fixture(),presenter=unavailableGpu(view),visible=canvas(40,30);
 const {header,pose,whole}=sample(5,'1:7'),expected=whole([pose(1/3)]);
 Object.defineProperty(header,'x',{get(){
  if(!header.pets[0].poses.length)header.pets[0].poses.push(expected.pets[0].poses[0]);
  return 10;
 }});
 try{
  presenter.submit(visible,canvas(40,30),null,5);presenter.submitPoses(visible,header);run(0);
  assert.notEqual(imageInputs[0],header.base);assert.equal(visible.puts[0].bytes,hex(composeBrowserFramePoses(expected,1/3)));
 }finally{presenter.dispose();}
});

test('CPU presentation copies a shared base even when an intermediate phase has no pose',()=>{
 const {view,canvas,run,imageInputs}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30);
 const {header}=sample(5,'1:7'),base=new Uint8ClampedArray(new SharedArrayBuffer(header.base.length));base.set(header.base);
 try{
  presenter.submit(visible,canvas(40,30),null,5);presenter.submitPoses(visible,{...header,base});run(0);
  assert.notEqual(imageInputs[0],base);assert.ok(imageInputs[0].buffer instanceof ArrayBuffer);assert.equal(visible.puts[0].bytes,hex(base));
 }finally{presenter.dispose();}
});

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

test('a live pose reply checks each preceding pet key once and keeps all matching placements',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30);
 const {header,pose}=sample(8,'2:3'),original=header.pets[0],reads=[0,0];
 header.pets=[
  ...reads.map((_,i)=>({...original,get key(){reads[i]++;return 'other:'+i;}})),
  original,{...original,dx:original.dx+2}
 ];
 try{
  presenter.submit(visible,canvas(40,30),null,8);presenter.submitPoses(visible,header);
  const reply=pose(1/3);let keyReads=0;
  Object.defineProperty(reply,'key',{get(){keyReads++;return '2:3';}});
  presenter.submitPose(reply);
  assert.deepEqual(reads,[1,1]);assert.equal(keyReads,1);
  const expected={...header,pets:header.pets.map((p,i)=>i<2?p:{...p,poses:[{
   t:reply.t,x:reply.left+p.dx,y:reply.top+p.dy,width:reply.width,height:reply.height,pixels:reply.pixels,mask:reply.mask
  }]})};
  run(0);assert.equal(visible.puts[0].bytes,hex(composeBrowserFramePoses(expected,1/3)));
  assert.ok(header.pets.every(p=>p.poses.length===0));assert.equal(presenter.stats().poses.joined,1);
 }finally{presenter.dispose();}
});

test('an off-phase reply keeps a second pet’s pending visible pose eligible',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30);
 const a=sample(5,'1:7'),b=sample(5,'2:8'),first=a.pose(2/3),second=b.pose(2/3);
 second.left=3;second.pixels.fill(117);
 const header={...a.header,pets:[a.header.pets[0],b.header.pets[0]]};
 try{
  presenter.submit(visible,canvas(40,30),null,5);presenter.submitPoses(visible,header);
  presenter.submitPose(first);run(18);
  const before=visible.puts.at(-1).bytes;
  presenter.submitPose(second);presenter.submitPose(a.pose(1/3));run(27);
  const complete={...header,pets:[a.whole([first]).pets[0],b.whole([second]).pets[0]]};
  assert.notEqual(visible.puts.at(-1).bytes,before);
  assert.equal(visible.puts.at(-1).bytes,hex(composeBrowserFramePoses(complete,2/3)));
  assert.deepEqual([presenter.frames(),visible.puts.length],[2,2]);
 }finally{presenter.dispose();}
});

test('a pose header arriving before any worker phase skips the waiting-list scan',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(1,1);
 const {header}=sample(8,'2:3');
 let scans=0;
 header.pets[Symbol.iterator]=function(){scans++;return Array.prototype[Symbol.iterator].call(this);};
 try{
  presenter.submit(visible,canvas(40,30),null,8);presenter.submitPoses(visible,header);
  assert.equal(scans,0);run(0);assert.equal(visible.puts[0].bytes,hex(header.base));
 }finally{presenter.dispose();}
});

test('two queued phases for one pet allocate one pet list and show both original pixel phases',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(1,1);
 const {header,pose,whole}=sample(8,'2:3'),first=pose(1/3),second=pose(2/3);
 second.pixels.fill(81);
 let lists=0;
 class PetList extends Array{constructor(...items){super(...items);lists++;}}
 header.pets=PetList.of(header.pets[0]);
 try{
  presenter.submitPose(second);presenter.submitPose(first);presenter.submitPoses(visible,header);
  lists=0;
  presenter.submit(visible,canvas(40,30),null,8);
  assert.equal(lists,1);assert.deepEqual(header.pets[0].poses,[]);
  const expected=whole([second,first]);
  run(0);run(20);run(60);
  assert.deepEqual(visible.puts.map(p=>p.bytes),[1/3,2/3,1].map(t=>hex(composeBrowserFramePoses(expected,t))));
  assert.deepEqual(presenter.stats().poses,{joined:2,dropped:0,phases:2});
 }finally{presenter.dispose();}
});

test('queued replies for several pets share one list copy and preserve duplicate placements',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30);
 const a=sample(8,'2:3'),b=sample(8,'3:1'),future=sample(9,'5:4');
 const first=a.pose(1/3),second=b.pose(1/3),later=future.pose(1/3);
 second.pixels.fill(82);
 let copies=0;
 class PetList extends Array{constructor(...args){super(...args);copies++;}}
 const left=a.header.pets[0],right={...b.header.pets[0],dx:12},repeat={...left,dy:21};
 a.header.pets=PetList.of(left,right,repeat);
 try{
  for(const reply of [second,later,first])presenter.submitPose(reply);
  presenter.submitPoses(visible,a.header);copies=0;
  presenter.submit(visible,canvas(40,30),null,8);
  assert.equal(copies,1);assert.equal(presenter.stats().poses.joined,2);
  assert.ok([left,right,repeat].every(pet=>!pet.poses.length));
  const expected=[left,right,repeat].map((pet,i)=>{
   const p=i===1?second:first;
   return {...pet,poses:[{...p,x:p.left+pet.dx,y:p.top+pet.dy}]};
  });
  run(0);assert.equal(visible.puts.at(-1).bytes,hex(composeBrowserFramePoses({...a.header,pets:expected},1/3)));
  presenter.submit(visible,canvas(40,30),null,9);presenter.submitPoses(visible,future.header);run(1);
  assert.equal(presenter.stats().poses.joined,3);
  assert.equal(visible.puts.at(-1).bytes,hex(composeBrowserFramePoses(future.whole([later]),1/3)));
 }finally{presenter.dispose();}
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

test('an older bitmap and late header leave the newest pending pose intact',()=>{
 const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(1,1);
 const older=sample(8,'2:3'),newer=sample(9,'2:4'),pose=newer.pose(1/3);
 try{
  presenter.submitPose(pose);
  presenter.submitPoses(visible,newer.header);
  presenter.submitPoses(visible,older.header);
  presenter.submit(visible,canvas(40,30),null,8);
  run(0);
  presenter.submit(visible,canvas(40,30),null,9);
  run(0);
  assert.equal(visible.puts.at(-1)?.bytes,hex(composeBrowserFramePoses(newer.whole([pose]),1/3)));
  assert.equal(presenter.stats().poses.joined,1);
 }finally{presenter.dispose();}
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
 Map.prototype.set=function(key,value){if(key===visible&&value?.poses===retired.header)held=this;return originalSet.call(this,key,value);};
 try{
  presenter.bind(backing,visible);presenter.bind(otherBacking,otherVisible);run(0);
  presenter.submitPoses(visible,retired.header);presenter.submitPoses(otherVisible,live.header);
  assert.ok(held,'header arrives before its bitmap');assert.equal(held.get(visible).poses,retired.header);assert.equal(held.get(otherVisible).poses,live.header);
  presenter.unbind(backing);presenter.unbind(backing);
  assert.equal(held.has(visible),false,'retired visible no longer owns its header and pixel arrays');assert.equal(held.get(otherVisible).poses,live.header,'another window keeps its own early header');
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

function motionSample(base){
 return {base,patch:{x:3,y:4,width:2,height:1,owner:Uint16Array.of(1,1),layers:[{z:1,left:0,top:0,width:2,height:1,mask:Uint8Array.of(1,1),color:Uint8Array.of(30,20,10,60,50,40),under:new Uint8Array(6).fill(9),dx:1,dy:0,moving:true}]}};
}
test('a late CPU pose that repaints the same rectangle needs no second toy upload at the displayed phase',()=>{
 for(const fps of [40,60])for(const overlap of [false,true]){
  const phase=fps===40?1/2:1/3;
  const {view,canvas,run}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30);
  const motion=motionSample(Uint8ClampedArray.of(10,20,30,255,40,50,60,255));
  const {header,pose,whole}=sample(5,'1:7'),reply=pose(phase);
  // One case touches edges, the other leaves one toy pixel under the old pose.
  motion.patch.x=header.x-motion.patch.width+Number(overlap);motion.patch.y=header.y;
  const toy=()=>visible.puts.filter(put=>put.width===motion.patch.width).map(put=>put.bytes);
  try{
   presenter.setFrameRate(fps);presenter.submit(visible,canvas(40,30),motion,5);
   presenter.submitPoses(visible,header);run(0);
   const first=hex(composeBrowserFrameMotion(motion.patch,motion.base,phase));
   assert.deepEqual(toy(),[first]);
   presenter.submitPose(reply);run(1);
   assert.equal(visible.puts.at(-1).bytes,hex(composeBrowserFramePoses(whole([reply]),phase)));
   assert.deepEqual(toy(),[first],'the new pose covers everything the old pose overwrote');
   presenter.submitPoses(visible,{...header,x:header.x+header.width,pets:[]});run(2);
   assert.deepEqual(toy(),overlap?[first,first]:[first],'moving the header exposes the old intersection');
   if(fps===60){run(18);assert.equal(toy().at(-1),hex(composeBrowserFrameMotion(motion.patch,motion.base,2/3)));}
   run(36);assert.equal(toy().at(-1),hex(motion.base));
  }finally{presenter.dispose();}
 }
});
for(const kind of ['motion','pose'])test(`final phase reuses the immutable ${kind} base without another RGBA copy`,()=>{
 const {view,canvas,run,imageInputs}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30),initial=kind==='pose'?sample(5,'1:7'):null;
 const bytes=kind==='pose'?initial.header.base:Uint8ClampedArray.of(10,20,30,255,40,50,60,255),storage=new Uint8ClampedArray(bytes.length+16).fill(77);storage.set(bytes,8);
 const base=storage.subarray(8,8+bytes.length),before=storage.slice(),motion=kind==='motion'?motionSample(base):null;
 const header=initial?{...initial.whole([initial.pose(1/3),initial.pose(2/3)]),base}:null;
 const expected=phase=>kind==='motion'?composeBrowserFrameMotion(motion.patch,base,phase):composeBrowserFramePoses(header,phase);
 try{
  presenter.submit(visible,canvas(40,30),motion,5);if(header)presenter.submitPoses(visible,header);
  for(const [time,phase] of [[0,1/3],[20,2/3]]){
   run(time);assert.notEqual(imageInputs.at(-1),base,'intermediate composition retains independent storage');assert.equal(visible.puts.at(-1).bytes,hex(expected(phase)));
  }
  run(34);assert.equal(imageInputs.length,3);assert.equal(imageInputs.at(-1),base,'final phase passes the existing RGBA view directly to ImageData');
  assert.equal(visible.puts.at(-1).bytes,hex(base));assert.deepEqual(storage,before,'base and byte-offset sentinels are unchanged');
  const painted=visible.puts.at(-1).bytes;run(60);assert.equal(imageInputs.length,3,'the same final phase is not repainted');
  const nextBase=new Uint8ClampedArray(base.length).fill(18),nextMotion=motion?motionSample(nextBase):null,nextHeader=header?{...header,frame:6,base:nextBase}:null;
  presenter.submit(visible,canvas(40,30),nextMotion,6);if(nextHeader)presenter.submitPoses(visible,nextHeader);run(120);
  assert.equal(imageInputs.at(-1),nextBase);assert.equal(visible.puts.at(-1).bytes,hex(nextBase));assert.equal(visible.puts[2].bytes,painted,'putImageData consumed the prior frame synchronously');
  assert.deepEqual(storage,before,'a later publication never writes the prior base');
 }finally{presenter.dispose();}
});

for(const kind of ['motion','pose'])test(`final phase preserves ${kind} conversion for a non-clamped base`,()=>{
 const {view,canvas,run,imageInputs}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30),base=[300,-7,22,255,40,50,60,255];
 const motion=kind==='motion'?motionSample(base):null,header={frame:5,x:3,y:4,width:2,height:1,base,pets:[]};
 try{
  presenter.submit(visible,canvas(40,30),motion,5);if(!motion)presenter.submitPoses(visible,header);run(60);
  assert.ok(imageInputs.at(-1) instanceof Uint8ClampedArray);assert.notEqual(imageInputs.at(-1),base);assert.equal(visible.puts.at(-1).bytes,hex(new Uint8ClampedArray(base)));assert.deepEqual(base,[300,-7,22,255,40,50,60,255]);
 }finally{presenter.dispose();}
});

test('public final-phase compositors still return independent arrays',()=>{
 const base=Uint8ClampedArray.of(10,20,30,255,40,50,60,255),motion=motionSample(base),header={x:3,y:4,width:2,height:1,base,pets:[]};
 for(const out of [composeBrowserFrameMotion(motion.patch,base,1),composeBrowserFramePoses(header,1)]){assert.notEqual(out,base);assert.deepEqual(out,base);out.fill(0);assert.deepEqual([...base],[10,20,30,255,40,50,60,255]);}
});

for(const kind of ['motion','pose'])test(`final phase copies a shared-backed ${kind} base before ImageData`,()=>{
 const {view,canvas,run,imageInputs}=fixture(),presenter=createBrowserFramePresenter(view),visible=canvas(40,30),base=new Uint8ClampedArray(new SharedArrayBuffer(8));
 base.set([10,20,30,255,40,50,60,255]);const before=[...base],motion=kind==='motion'?motionSample(base):null,header={frame:5,x:3,y:4,width:2,height:1,base,pets:[]};
 try{
  presenter.submit(visible,canvas(40,30),motion,5);if(!motion)presenter.submitPoses(visible,header);run(60);
  assert.notEqual(imageInputs.at(-1),base,'the ImageData input retains ordinary copied storage');assert.ok(imageInputs.at(-1).buffer instanceof ArrayBuffer);assert.equal(visible.puts.at(-1).bytes,hex(base));assert.deepEqual([...base],before);
 }finally{presenter.dispose();}
});
