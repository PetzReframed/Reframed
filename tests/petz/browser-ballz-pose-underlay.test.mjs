import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeBallFrameStorage} from '../../web/petz/native-ball-frame-construction.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';
import {reframedDrawBounds} from '../../web/petz/native-reframed-ballz.js';
import {resolveReframedHex} from '../../web/petz/reframed-hex.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';

// Exercise the real public capture/render lifecycle, replacing only the native
// drawing body. No original assets or complete pet are needed for row copies.
const source=readFileSync(new URL('../../web/petz/browser-ballz-pose-frames.js',import.meta.url),'utf8');
// Both modules must see the fixture's Uint8Array constructor.
const interpolation=readFileSync(new URL('../../web/petz/browser-ballz-pose-interpolation.js',import.meta.url),'utf8').replace(/^export /gm,'');
const factory=new Function('createNativeBallzDrawing','createNativeBallFrameStorage','NativeRandom','Uint8Array','observeRollback','reframedDrawBounds',
 source.replace(/^import \{([^}]+)\} from '\.\/browser-ballz-pose-interpolation\.js';/m,
  (_,names)=>`const {${names}}=(()=>{${interpolation}\nreturn {${names}};})();`)
 .replace(/^import .*;\r?$/gm,'').replace(/^export \{.*;\r?$/gm,'').replace(/^export /gm,'')
 .replace('write(m,outer,pixelsSaved);','observeRollback?.(ballzSaved,pixelsSaved,textures,surfaceSaved);write(m,outer,pixelsSaved);')+'\nreturn createBrowserBallzPoseFrames;');
const bounds=([left,top,right,bottom])=>({field0:left,field4:top,field8:right,fieldc:bottom});

function fixture(topDown,byteArray=Uint8Array,count=1,observeRollback,describe=info=>info,nativeSurface){
 const height=6,width=nativeSurface?9:8,stride=28;
 const bitmap=nativeSurface?.hostServices.createBitmap(width,height,1,24,null)??{};
 const pixels=nativeSurface?nativeSurface.bitmapPixels(bitmap):new Uint8Array(stride*height);
 for(let i=0;i<pixels.length;i++)pixels[i]=i%181+1;
 const background=pixels.slice(),raw=n=>new Uint8Array(n),actor={execution:{field302c:1}};
 const model={raw:raw(16)},ballz={raw:raw(64),field150:count,field10c0:0,field184:model};
 const destination={raw:raw(32)},state={raw:raw(0x134)},frame={bytes:raw(0x550),field544:raw(count*10)};
 const surfaceData=new DataView(destination.raw.buffer);surfaceData.setInt32(0xc,1,true);surfaceData.setInt32(0x10,1,true);
 let sharedCalls=0,drawingServices=0,draw=()=>{};
 const world={nextRandom:()=>{sharedCalls++;return 123;},getNativeBallzDrawingCartesian:()=>frame};
 const heap={bytes:v=>v.raw??v,owner:v=>v.raw??v,readPointer:()=>null,resolvePointer(){throw Error('no pointers');},registerStaticStorage:v=>v,bindView(){}};
 const bitmapInfo=nativeSurface?.describeBitmap(bitmap)??{bitsPerPixel:24,width,height,stride,topDown};
 const surface={bitmapForSurface:()=>bitmap,describeBitmap:()=>describe(bitmapInfo),bitmapPixels:()=>pixels};
 const create=factory(()=>{drawingServices++;return {draw:(...args)=>draw(...args)};},createNativeBallFrameStorage,NativeRandom,byteArray,observeRollback,reframedDrawBounds);
 const poses=create({world,heap,surface}),row=(x,y)=>(topDown?y+1:height-2-y)*stride+(x+1)*3;
 function each(rect,fn){
  for(let y=Math.max(-1,rect[1]);y<Math.min(height-1,rect[3]);y++)
   for(let x=Math.max(-1,rect[0]);x<Math.min(width-1,rect[2]);x++)fn(row(x,y));
 }
 function capture(rect){
  pixels.set(background);poses.observe(actor,ballz,frame,bounds(rect),state,destination);
  each(rect,at=>pixels.fill(222,at,at+3));world.nextRandom();poses.drawn(actor);
 }
 const live=()=>({pixels:pixels.slice(),ballz:ballz.raw.slice(),model:model.raw.slice(),destination:destination.raw.slice(),state:state.raw.slice(),random:world.nextRandom,cartesian:Object.getOwnPropertyDescriptor(world,'getNativeBallzDrawingCartesian'),calls:sharedCalls});
 function restored(before){
  assert.deepEqual(pixels,before.pixels,'whole destination, including row padding');
  for(const [name,value] of [['ballz',ballz],['model',model],['destination',destination],['state',state]])assert.deepEqual(value.raw,before[name],name+' bytes restored');
  assert.equal(world.nextRandom,before.random);assert.deepEqual(Object.getOwnPropertyDescriptor(world,'getNativeBallzDrawingCartesian'),before.cartesian);assert.equal(sharedCalls,before.calls,'no shared RNG consumption');
 }
 return {poses,actor,pixels,background,ballz,model,destination,frame,world,bitmapInfo,row,each,capture,live,restored,get drawingServices(){return drawingServices;},setDraw:fn=>{draw=fn;}};
}

test('native pose capture reads changed pixels through the underlay row views in either bitmap orientation',()=>{
 const proto=Object.getPrototypeOf(Uint8Array.prototype),subarray=proto.subarray;
 let bitmap,views;
 try{
  proto.subarray=function(...args){
   if(this===bitmap)views++;
   return subarray.apply(this,args);
  };
  for(const topDown of [true,false]){
   const f=fixture(topDown,Uint8Array,1,undefined,Object.freeze);
   views=0;bitmap=f.pixels;f.capture([1,-1,4,5]);bitmap=null;
   assert.equal(views,6);
   const c=f.poses.current(f.actor);
   assert.deepEqual([...c.native],Array(54).fill(222));
   const expected=[];
   for(let y=-1;y<5;y++)expected.push(...f.background.subarray(f.row(1,y),f.row(1,y)+9));
   assert.deepEqual([...c.under],expected);
   f.pixels.fill(0);assert.deepEqual([...c.native],Array(54).fill(222));
  }
 }finally{proto.subarray=subarray;}
});

test('Reframed effects replay over the live underlay and retire stale poses when settings change',()=>{
 const f=fixture(false),{world,poses,actor}=f,rect=[0,0,2,2];
 let posted=false;
 poses.setRemote({
  wants(){posted=false;return true;},recordLocks(){},capture(){return {};},drawn(){posted=true;},
 });
 f.capture(rect);f.capture(rect);
 assert.equal(posted,true);
 let effects=resolveReframedHex({ballOpacity:50});
 world.nativeHexForPet=pet=>pet===actor?{reframed:effects}:undefined;
 f.capture(rect);
 assert.equal(posted,false);
 assert.equal(poses.current(actor).local,true);
 assert.equal(poses.continuous(actor),false);
 f.capture(rect);
 assert.equal(posted,false);
 const before=f.live(),at=f.row(0,0);
 f.setDraw(()=>{
  assert.equal(f.pixels[at],f.background[at]);
  f.pixels[at]=98;
 });
 assert.equal(poses.render(actor,0.5).pixels[0],98);
 f.restored(before);
 effects=resolveReframedHex({ballOpacity:75});
 assert.equal(poses.render(actor,0.5),null);
 f.capture(rect);
 assert.equal(poses.continuous(actor),false);
 effects=undefined;
 f.capture(rect);f.capture(rect);
 assert.equal(posted,true);
 assert.equal(poses.current(actor).local,false);
});

test('local pose replay creates a private generator only after exhausting the recorded draws',()=>{
 const f=fixture(true),rect=[0,0,2,2];
 f.capture(rect);f.capture(rect);
 const oracle=new NativeRandom(0x5eed1234),overflow=[oracle.next(),oracle.next()];
 const reseed=NativeRandom.prototype.reseed,seeds=[];
 try{
  NativeRandom.prototype.reseed=function(seed){seeds.push(seed);return reseed.call(this,seed);};
  const live=f.live();
  f.setDraw(()=>assert.equal(f.world.nextRandom(),123));
  for(const phase of [1/3,2/3])assert.ok(f.poses.render(f.actor,phase));
  assert.deepEqual(seeds,[]);
  f.setDraw(()=>assert.deepEqual([f.world.nextRandom(),f.world.nextRandom(),f.world.nextRandom()],[123,...overflow]));
  for(const phase of [1/3,2/3])assert.ok(f.poses.render(f.actor,phase));
  assert.deepEqual(seeds,[0x5eed1234,0x5eed1234]);f.restored(live);
 }finally{NativeRandom.prototype.reseed=reseed;}
});

test('large Hex copies retire stale poses before allocating an oversized pair of background buffers',()=>{
 let large=false;
 const limited=new Proxy(Uint8Array,{construct(target,args){
  if(typeof args[0]==='number'&&args[0]>65536)assert.fail('oversized pose allocation');
  return Reflect.construct(target,args);
 }});
 const f=fixture(true,limited,1,undefined,info=>large?{...info,width:720,height:720,stride:2160}:info);
 f.world.nativeHexOptions={reframed:resolveReframedHex({heads:4,headScale:200})};
 f.capture([1,1,3,3]);assert.ok(f.poses.current(f.actor));
 large=true;
 f.capture([50,50,600,620]);
 assert.ok(f.poses.current(f.actor)===null);
 assert.equal(f.poses.stats().appearanceBudget,1);
});

test('pose capture includes extra heads without shifting the frame origin',()=>{
 const f=fixture(true),rect=[1,1,3,3];
 f.world.nativeHexOptions={reframed:resolveReframedHex({heads:2})};
 f.capture(rect);f.capture(rect);
 const area=f.poses.current(f.actor),step=f.poses.stepArea(f.actor);
 assert.ok(area.width>2&&step.width>=area.width);
 const x=area.left<1?area.left:area.left+area.width-1,at=f.row(x,1);
 const live=f.live();
 f.setDraw((actor,ballz,destination,drawBounds)=>{
  assert.deepEqual(drawBounds,bounds(rect));
  f.pixels[at]=203;
 });
 const pose=f.poses.render(f.actor,0.5);
 assert.equal(pose.width,area.width);
 assert.equal(pose.mask[(1-pose.top)*pose.width+x-pose.left],1);
 f.restored(live);
});

test('delayed local rendering rejects a replaced actor capture even before a new backing publication',()=>{
 const f=fixture(true);
 f.capture([0,0,2,2]);f.capture([1,0,3,2]);
 const planned=f.poses.current(f.actor);
 f.capture([2,0,4,2]);const current=f.poses.current(f.actor),planes=[],before=f.live();
 assert.notEqual(planned.native,current.native);
 assert.equal(f.poses.render(f.actor,1/2,planes,planned.native),null);
 assert.deepEqual(planes,[]);f.restored(before);
 assert.ok(f.poses.render(f.actor,1/2,planes,current.native));
});

test('native pose capture rereads a rectangle edited during the draw',()=>{
 const f=fixture(true,Uint8Array,1,undefined,Object.freeze);
 f.poses.observe(f.actor,f.ballz,f.frame,bounds([1,-1,4,5]),new Uint8Array(0x134),f.destination);
 const snapshot=f.poses.snapshots(f.actor).current;
 snapshot.area={left:4,top:1,width:2,height:2};
 f.pixels.set([9,8,7,6,5,4],f.row(4,1));f.pixels.set([3,2,1,0,1,2],f.row(4,2));
 f.poses.drawn(f.actor);
 assert.deepEqual([...snapshot.native],[9,8,7,6,5,4,3,2,1,0,1,2]);
});

test('replacing a diagnostic snapshot preserves full clear before its points getter',()=>{
 const f=fixture(true);f.capture([0,0,2,2]);
 const entry=f.poses.snapshots(f.actor),original=entry.current,events=[];
 entry.current={...original,get points(){events.push('points');return original.points;}};
 const fill=Uint8Array.prototype.fill;
 try{
  Uint8Array.prototype.fill=function(...args){
   if(this.length===5120)events.push(['clear',...args]);
   return fill.apply(this,args);
  };
  assert.ok(f.poses.render(f.actor,1));
 }finally{Uint8Array.prototype.fill=fill;}
 assert.deepEqual(events.slice(0,2),[['clear',0],'points']);
});

const steps=[
 ['right/down',[0,0,2,2],[2,1,4,3]],
 ['left/up',[2,1,4,3],[0,0,2,2]],
 ['wider union',[0,0,5,3],[1,0,3,2]],
 ['clipped disjoint',[-3,-2,1,1],[4,3,10,8]],
];
for(const topDown of [true,false])for(const [name,previous,current] of steps)for(const t of [0.5,1]){
 test(`pose underlay ${name}, ${topDown?'top-down':'bottom-up'}, t=${t}`,()=>{
  const f=fixture(topDown);f.capture(previous);f.capture(current);assert.equal(f.poses.continuous(f.actor),true);
  const before=f.live(),changedX=Math.max(-1,current[0]),changedY=Math.max(-1,current[1]);let draws=0;
  f.setDraw(()=>{
   draws++;assert.deepEqual(f.pixels,f.background,'the current underlay uses its own origin and packed row stride');
   const at=f.row(changedX,changedY);f.pixels.set([251,252,253],at);f.ballz.raw[0]=83;f.model.raw[0]=84;f.destination.raw[0]=85;
   assert.equal(f.world.nextRandom(),123,'recorded native random value');
  });
  let result;
  try{result=f.poses.render(f.actor,t);}finally{f.restored(before);}
  assert.equal(draws,1);assert.ok(result);assert.equal(result.mask.reduce((sum,value)=>sum+value,0),1);
  const left=Math.max(-1,t<1?Math.min(previous[0],current[0]):current[0]),top=Math.max(-1,t<1?Math.min(previous[1],current[1]):current[1]);
  const right=Math.min(7,t<1?Math.max(previous[2],current[2]):current[2]),bottom=Math.min(5,t<1?Math.max(previous[3],current[3]):current[3]);
  assert.deepEqual([result.left,result.top,result.width,result.height],[left,top,right-left,bottom-top]);
  for(let y=0;y<result.height;y++)for(let x=0;x<result.width;x++){
   const at=(y*result.width+x)*3,worldX=left+x,worldY=top+y,expected=worldX===changedX&&worldY===changedY?[251,252,253]:f.background.subarray(f.row(worldX,worldY),f.row(worldX,worldY)+3);
   assert.deepEqual([...result.pixels.subarray(at,at+3)],[...expected]);
  }
 });
}

test('two local subframes scan private ball continuity once and honor later diagnostic edits',()=>{
 const count=64,f=fixture(true,Uint8Array,count),rect=[1,1,3,2];
 f.capture(rect);f.capture(rect);
 const before=f.live(),at=f.row(2,1);
 f.setDraw(()=>f.pixels.set([251,252,253],at));
 const original=DataView.prototype.getInt16;
 let loads=0;
 try{
  DataView.prototype.getInt16=function(...args){
   if(this.byteLength===count*10)loads++;
   return original.apply(this,args);
  };
  assert.equal(f.poses.continuous(f.actor),true);
  for(const phase of [1/3,2/3]){
   const result=f.poses.render(f.actor,phase);
   assert.deepEqual([...result.mask],[0,1]);
   assert.deepEqual([...result.pixels],[...f.background.subarray(at-3,at),251,252,253]);
   f.restored(before);
  }
 }finally{DataView.prototype.getInt16=original;}
 // Four coordinate reads per ball to check continuity. Each independent
 // interpolation still reads both XYZ positions, six reads per ball.
 assert.equal(loads,count*(4+6+6));
 const previous=f.poses.snapshots(f.actor).previous;
 new DataView(previous.points.buffer).setInt16(0,25,true);
 assert.equal(f.poses.continuous(f.actor),false);
 assert.equal(f.poses.render(f.actor,1/3),null);
 new DataView(previous.points.buffer).setInt16(0,0,true);
 assert.equal(f.poses.continuous(f.actor),true);
});

test('successive local continuity checks reuse the shared endpoint views and detect the next position jump',()=>{
 const f=fixture(true,Uint8Array,67),rect=[0,0,2,2],View=DataView,counts=[];
 let views=0;
 f.capture(rect);
 try{
  globalThis.DataView=new Proxy(View,{construct(type,args){
   const view=Reflect.construct(type,args);
   if(view.byteLength===670||view.byteLength===0x134)views++;
   return view;
  }});
  for(const x of [0,3,28]){
   new View(f.frame.field544.buffer).setInt16(0,x,true);
   f.capture(rect);
   assert.equal(f.poses.continuous(f.actor),x!==28);counts.push(views);
  }
  const last=f.poses.snapshots(f.actor).current;
  new View(last.points.buffer).setInt16(0,3,true);
  assert.equal(f.poses.continuous(f.actor),true);
 }finally{globalThis.DataView=View;}
 assert.deepEqual(counts,[4,6,8]);
});

test('local continuity rereads a retained point copy from a custom capture source',()=>{
 const f=fixture(true),retained=new Uint8Array(10);
 f.frame.field544.slice=function(){delete this.slice;return retained;};
 f.capture([0,0,2,2]);
 f.capture([1,0,3,2]);assert.equal(f.poses.continuous(f.actor),true);
 retained[0]=25;
 assert.equal(f.poses.render(f.actor,1/3),null);
 retained[0]=0;assert.ok(f.poses.render(f.actor,2/3));
});

test('pose render reads the matching underlay only once during capture',()=>{
 for(const [previous,t] of [[[1,1,4,3],0.5],[[0,0,2,2],1]]){
  const f=fixture(false),current=[1,1,4,3];f.capture(previous);f.capture(current);
  const before=f.live(),rowReads=[],subarray=f.pixels.subarray;
  f.pixels.subarray=function(start,end){rowReads.push([start,end]);return subarray.call(this,start,end);};
  f.setDraw(()=>f.pixels.fill(252,f.row(2,1),f.row(2,1)+3));
  let result;
  try{result=f.poses.render(f.actor,t);}finally{delete f.pixels.subarray;f.restored(before);}
  for(const y of [1,2]){
   const at=f.row(1,y);
   assert.deepEqual(rowReads.filter(([start,end])=>start===at&&end===at+9),[[at,at+9]],'only the post-draw RGB row is read');
  }
  assert.deepEqual([...result.mask],[0,1,0,0,0,0]);
 }
});

test('moving pose extraction skips already identical packed rows',{concurrency:false},()=>{
 const width=4,height=3,rowBytes=width*3,set=Uint8Array.prototype.set;
 let afterDraw=false,counts=new WeakMap();
 Uint8Array.prototype.set=function(source,...args){
  const result=Reflect.apply(set,this,[source,...args]);
  if(afterDraw&&this.length===rowBytes*height&&source.length===rowBytes)
   counts.set(this,(counts.get(this)??0)+source.length);
  return result;
 };
 try{
  for(const topDown of [true,false]){
   const f=fixture(topDown);f.capture([0,0,2,2]);f.capture([2,1,4,3]);
   const before=f.live(),observed=[],previous=[];
   for(const inkRows of [[1],[],[0,1,2]]){
    afterDraw=false;counts=new WeakMap();
    const expected=new Uint8Array(rowBytes*height),mask=new Uint8Array(width*height);
    f.setDraw(()=>{
     for(const y of inkRows){const x=2;f.pixels.set([251,252,253],f.row(x,y));mask[y*width+x]=1;}
     for(let y=0;y<height;y++){
      const at=f.row(0,y);expected.set(f.pixels.subarray(at,at+rowBytes),y*rowBytes);
     }
     afterDraw=true;
    });
    const out=f.poses.render(f.actor,0.5);afterDraw=false;
    assert.deepEqual(out.pixels,expected);assert.deepEqual(out.mask,mask);f.restored(before);
    for(const [earlier,copy] of previous)assert.deepEqual(earlier,copy);
    previous.push([out.pixels,out.pixels.slice()]);observed.push(counts.get(out.pixels)??0);
   }
   assert.deepEqual(observed,[12,0,36],'post-draw copies into the published BGR union match its changed rows');
  }
 }finally{Uint8Array.prototype.set=set;}
});

test('moving local pose copies isolated changed pixels without creating bitmap row views',{concurrency:false},()=>{
 const subarray=Uint8Array.prototype.subarray;
 let source=null,views=0;
 Uint8Array.prototype.subarray=function(...args){
  if(this===source)views++;
  return Reflect.apply(subarray,this,args);
 };
 try{
  for(const topDown of [true,false]){
   const f=fixture(topDown,Uint8Array,1,undefined,Object.freeze);
   f.capture([0,0,2,2]);f.capture([2,1,4,3]);const live=f.live();
   for(const rows of [[],[1],[0,1,2]]){
    const pixels=new Uint8Array(36),mask=new Uint8Array(12);
    f.setDraw(()=>{
     for(const y of rows){f.pixels.set([201,202,203],f.row(1,y));mask[y*4+1]=1;}
     for(let y=0;y<3;y++)pixels.set(f.pixels.subarray(f.row(0,y),f.row(0,y)+12),y*12);
     views=0;source=f.pixels;
    });
    const pose=f.poses.render(f.actor,0.5);source=null;
    assert.deepEqual(pose.pixels,pixels);assert.deepEqual(pose.mask,mask);f.restored(live);
    assert.equal(views,0,'one changed BGR pixel per row needs no temporary view');
   }
  }
 }finally{Uint8Array.prototype.subarray=subarray;}
});

test('moving local pose copies only the changed horizontal BGR spans on a private bitmap',{concurrency:false},()=>{
 const native=Uint8Array.prototype.set;
 let recording=false;const writes=new WeakMap();
 Uint8Array.prototype.set=function(input,offset){
  if(recording){
   const calls=writes.get(this)??[];calls.push([offset,input.length]);writes.set(this,calls);
  }
  return native.call(this,input,offset);
 };
 try{
  for(const topDown of [true,false]){
   const f=fixture(topDown,Uint8Array,1,undefined,Object.freeze);
   f.capture([0,0,3,2]);f.capture([3,1,6,3]);const before=f.live();
   const expected=new Uint8Array(54),mask=new Uint8Array(18);
   f.setDraw(()=>{
    for(const [x,y] of [[5,0],[1,2],[3,2]]){
     f.pixels.set([253,252,251],f.row(x,y));mask[y*6+x]=1;
    }
    for(let y=0;y<3;y++)expected.set(f.pixels.subarray(f.row(0,y),f.row(0,y)+18),y*18);
    recording=true;
   });
   const pose=f.poses.render(f.actor,0.5);recording=false;
   assert.deepEqual(pose.pixels,expected);assert.deepEqual(pose.mask,mask);f.restored(before);
   assert.deepEqual(writes.get(pose.pixels),[[39,9]],'only the wider changed span takes a bulk copy');
  }
 }finally{recording=false;Uint8Array.prototype.set=native;}
});

test('published poses on the browser allocated padded bitmap match full-row replay at both intermediate phases',()=>{
 const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const surface=createBrowserSurfacePlatform(memory,{wasm:null});
 const render=describe=>{
  const f=fixture(false,Uint8Array,1,undefined,describe,surface);
  assert.ok(Object.isFrozen(f.bitmapInfo));assert.equal(f.bitmapInfo.stride,28);
  f.capture([0,0,3,2]);f.capture([3,1,6,3]);const live=f.live();
  return [1/3,2/3].map((phase,n)=>{
   f.setDraw(()=>{for(const [x,y] of [[n,0],[4,0],[5-n,2]])f.pixels.set([211,222,233],f.row(x,y));});
   const result=f.poses.render(f.actor,phase);f.restored(live);
   assert.equal(result.mask.reduce((a,b)=>a+b,0),3);
   return result;
  });
 };
 assert.deepEqual(render(info=>info),render(info=>({...info})));
});

test('an unchanged moving pose still invokes a replaced output row writer',()=>{
 const lengths=[];
 let afterDraw=false;
 const counted=new Proxy(Uint8Array,{construct(Type,args){
  const bytes=new Type(...args);
  if(args[0]===36)Object.defineProperty(bytes,'set',{value(source,offset){
   if(afterDraw)lengths.push(source.length);
   return Uint8Array.prototype.set.call(this,source,offset);
  }});
  return bytes;
 }});
 const f=fixture(false,counted);
 f.capture([0,0,2,2]);f.capture([2,1,4,3]);const before=f.live();
 f.setDraw(()=>{afterDraw=true;});
 const result=f.poses.render(f.actor,0.5);
 assert.deepEqual(lengths,[12,12,12]);assert.ok(result.mask.every(bit=>bit===0));f.restored(before);
});

test('moving pose subframes each return one independently owned packed union',()=>{
 const allocations=[];
 const counted=new Proxy(Uint8Array,{construct(Type,args){
  const bytes=new Type(...args);
  if(args[0]===4*3*3)allocations.push(bytes);
  return bytes;
 }});
 const f=fixture(false,counted);f.capture([0,0,2,2]);f.capture([2,1,4,3]);
 allocations.length=0;
 const before=f.live();
 f.setDraw(()=>f.pixels.set([201,202,203],f.row(1,1)));
 const owned=[],first=f.poses.render(f.actor,1/3,owned),savedPixels=first.pixels.slice(),savedMask=first.mask.slice();
 assert.equal(owned.length,2);assert.equal(owned[0]===first.pixels.buffer&&owned[1]===first.mask.buffer,true);
 f.restored(before);
 f.setDraw(()=>f.pixels.set([231,232,233],f.row(2,1)));
 const second=f.poses.render(f.actor,2/3);
 f.restored(before);
 assert.deepEqual([...first.pixels.subarray(15,18)],[201,202,203]);
 assert.deepEqual([...second.pixels.subarray(18,21)],[231,232,233]);
 assert.deepEqual([...second.mask],[0,0,0,0,0,0,1,0,0,0,0,0]);
 assert.deepEqual(first.pixels,savedPixels);assert.deepEqual(first.mask,savedMask);
 assert.equal(allocations.length,2,'one packed union allocation per subframe');
 assert.equal(first.pixels===allocations[0]&&second.pixels===allocations[1],true);
});

test('local presentation shares a drawing service across subframes within each game',()=>{
 const first=fixture(true),second=fixture(false);
 for(const f of [first,second]){
  f.capture([0,0,2,2]);f.capture([2,1,4,3]);
  assert.equal(f.drawingServices,0);
  const before=f.live();
  for(const t of [1/3,2/3,1]){
   f.setDraw(()=>f.pixels.set([200,201,202],f.row(2,1)));
   const result=f.poses.render(f.actor,t);
   assert.equal(result.mask.reduce((sum,bit)=>sum+bit,0),1);
   f.restored(before);
  }
  assert.equal(f.drawingServices,1);
 }
});

test('local pose phases reuse a full Ballz rollback allocation while restoring each new live state',()=>{
 const saved=[],f=fixture(false,Uint8Array,1,b=>saved.push(b));
 f.ballz.raw=new Uint8Array(0xb220);f.capture([0,0,2,2]);f.capture([1,0,3,2]);
 const seen=[];
 f.setDraw(()=>{assert.equal(f.ballz.raw[0],0);f.ballz.raw.fill(21);f.pixels.set([251,252,253],f.row(1,0));});
 for(const [phase,live] of [[1/3,51],[2/3,87]]){
  f.ballz.raw.fill(live);const before=f.live(),result=f.poses.render(f.actor,phase);
  f.restored(before);seen.push(result.pixels);
  assert.deepEqual([...result.pixels.subarray(3,6)],[251,252,253]);
 }
 assert.notEqual(seen[0],seen[1]);assert.equal(saved.length,2);
 assert.equal(saved.every(b=>b.byteLength===0xb220),true);
 assert.equal(new Set(saved).size,1,'one private 45,600-byte rollback allocation for two phases');
 f.poses.setCapturing(false);f.poses.setCapturing(true);
 f.capture([0,0,2,2]);f.capture([1,0,3,2]);f.setDraw(()=>{});
 f.poses.render(f.actor,1/3);assert.notEqual(saved[2],saved[1],'disable releases retained scratch');
});

test('local pose phases reuse the native surface rollback and release a delegated restore',()=>{
 const saved=[],f=fixture(false,Uint8Array,1,(_b,_p,_t,surface)=>saved.push(surface));
 const raw=new Uint8Array(0xac);raw.set(f.destination.raw);f.destination.raw=raw;
 f.capture([0,0,2,2]);f.capture([1,0,3,2]);
 let retained;
 for(const [phase,value] of [[1/3,51],[2/3,87],[1/3,29]]){
  raw[0xab]=value;
  f.setDraw(()=>{
   assert.equal(raw[0xab],0);raw[0xab]=3;
   if(value===87)raw.set=function(bytes){retained=bytes;Uint8Array.prototype.set.call(this,bytes);};
  });
  assert.ok(f.poses.render(f.actor,phase));delete raw.set;
  assert.equal(raw[0xab],value);
 }
 assert.equal(saved[0],saved[1]);assert.equal(saved[1].length,172);
 assert.equal(retained,saved[1]);assert.notEqual(saved[2],retained);assert.equal(retained[0xab],87);
});

test('local pose phases reuse private texture rollback bytes and release a delegated restore',()=>{
 const rows=[],f=fixture(false,Uint8Array,1,(_ballz,_pixels,textures)=>rows.push(textures));
 const texture=new Uint8Array(32768),table=new Uint8Array(8192);
 f.ballz.extra={raw:texture};f.world.global663488=table;
 f.capture([0,0,2,2]);f.capture([1,0,3,2]);
 const copy=(n,owner)=>rows[n].find(([bytes])=>bytes===owner)[1];
 let retained;
 for(const [phase,value] of [[1/3,51],[2/3,87],[1/3,29]]){
  texture.fill(value);table.fill(value+1);
  f.setDraw(()=>{
   assert.equal(texture[0],0);assert.equal(table[0],0);texture.fill(3);table.fill(4);
   if(value===87)texture.set=function(bytes){retained=bytes;Uint8Array.prototype.set.call(this,bytes);};
  });
  f.poses.render(f.actor,phase);delete texture.set;
  assert.equal(texture.every(b=>b===value),true);assert.equal(table.every(b=>b===value+1),true);
 }
 for(const owner of [texture,table]){assert.equal(copy(0,owner),copy(1,owner));assert.notEqual(copy(1,owner),copy(2,owner));}
 assert.equal(retained,copy(1,texture));assert.equal(retained.every(b=>b===87),true);
 f.poses.setCapturing(false);f.poses.setCapturing(true);
 f.capture([0,0,2,2]);f.capture([1,0,3,2]);f.setDraw(()=>{});f.poses.render(f.actor,1/3);
 assert.notEqual(copy(2,texture),copy(3,texture));
});
test('oversize texture rollback sets retain no copies between local pose phases',()=>{
 const saved=[],f=fixture(false,Uint8Array,1,(_b,_p,textures)=>saved.push(textures));
 const table=new Uint8Array(1024*1024+1);f.world.global663488=table;
 f.capture([0,0,2,2]);f.capture([1,0,3,2]);f.poses.render(f.actor,1/3);f.poses.render(f.actor,2/3);
 const a=saved[0].find(([owner])=>owner===table),b=saved[1].find(([owner])=>owner===table);
 assert.notEqual(a[1],b[1]);
});

test('two admitted local pose phases reuse only the private padded-area pixel rollback',()=>{
 const saved=[],f=fixture(false,Uint8Array,1,(_,pixels)=>saved.push(pixels));
 Object.freeze(f.bitmapInfo); // Production describeBitmap returns the same frozen geometry.
 f.capture([0,0,2,2]);f.capture([1,0,3,2]);
 const results=[];
 f.setDraw(()=>f.pixels.set([250,251,252],f.row(1,0)));
 for(const [phase,live] of [[1/3,65],[2/3,74]]){
  f.pixels[f.row(6,4)]=live;
  const before=f.live(),result=f.poses.render(f.actor,phase);
  f.restored(before);results.push(result);
  assert.deepEqual([...result.pixels.subarray(3,6)],[250,251,252]);
 }
 assert.notEqual(results[0].pixels,results[1].pixels);
 assert.equal(saved.length,2);assert.equal(saved[0].byteLength,8*6*3);
 assert.equal(new Set(saved).size,1,'one padded-area allocation for the two interpolated phases');
 f.poses.setCapturing(false);f.poses.setCapturing(true);
 f.capture([0,0,2,2]);f.capture([1,0,3,2]);f.poses.render(f.actor,1/3);
 assert.notEqual(saved[2],saved[0]);
});

test('nested local draws retain separate in-flight Ballz rollback bytes on failure',()=>{
 const saved=[],pixels=[],models=[],f=fixture(true,Uint8Array,1,(b,p,rows)=>{
  saved.push(b);pixels.push(p);models.push(rows.find(([owner])=>owner===f.model.raw)[1]);
 });
 Object.freeze(f.bitmapInfo);
 f.ballz.raw=new Uint8Array(0xb220);f.capture([0,0,2,2]);f.capture([1,0,3,2]);
 f.poses.render(f.actor,1/3);f.ballz.raw.fill(17);
 const before=f.live(),error=Error('nested draw');
 f.setDraw(()=>{
  f.ballz.raw.fill(29);
  f.setDraw(()=>{f.ballz.raw.fill(99);throw error;});
  assert.throws(()=>f.poses.render(f.actor,2/3),e=>e===error);
  assert.equal(f.ballz.raw.every(byte=>byte===29),true);
 });
 f.poses.render(f.actor,2/3);f.restored(before);
 assert.equal(saved.length,3);assert.equal(saved[0],saved[2]);assert.notEqual(saved[1],saved[2]);
 assert.equal(pixels[0],pixels[2]);assert.notEqual(pixels[1],pixels[2]);
 assert.equal(models[0],models[2]);assert.notEqual(models[1],models[2]);
});

test('a replaced bitmap restore method retains its rollback rows across later poses',()=>{
 const saved=[],f=fixture(false,Uint8Array,1,(_,p)=>saved.push(p));
 Object.freeze(f.bitmapInfo);f.capture([0,0,2,2]);f.capture([1,0,3,2]);f.poses.render(f.actor,1/3);
 let retained;
 f.setDraw(()=>{f.pixels.set=function(bytes,offset){retained=bytes;return Uint8Array.prototype.set.call(this,bytes,offset);};});
 f.poses.render(f.actor,2/3);delete f.pixels.set;
 const copy=retained.slice();assert.equal(retained.buffer,saved[1].buffer);
 f.setDraw(()=>{});f.pixels.fill(17);f.poses.render(f.actor,1/3);
 assert.notEqual(saved[1],saved[2]);assert.deepEqual(retained,copy);
});

for(const kind of ['opaque','fractional'])test(`pixel rollback preserves fresh copies for ${kind} bitmap geometry`,()=>{
 const saved=[],description=info=>kind==='opaque'?new Proxy(info,{isExtensible(){throw Error('opaque geometry');}}):info;
 const f=fixture(false,Uint8Array,1,(_,p)=>saved.push(p),description);
 if(kind==='fractional')f.bitmapInfo.width=7.5;
 Object.freeze(f.bitmapInfo);f.capture([0,0,2,2]);f.capture([1,0,3,2]);
 for(const phase of [1/3,2/3])assert.ok(f.poses.render(f.actor,phase));
 assert.equal(saved.length,2);assert.notEqual(saved[0],saved[1]);
});

test('a replacement Ballz restore callback keeps its bytes across later local renders',()=>{
 const saved=[],f=fixture(true,Uint8Array,1,b=>saved.push(b));
 f.ballz.raw=new Uint8Array(0xb220);f.capture([0,0,2,2]);f.capture([1,0,3,2]);
 f.poses.render(f.actor,1/3);
 let retained;
 f.ballz.raw.fill(13);
 f.setDraw(()=>{f.ballz.raw.set=function(bytes){retained=bytes;return Uint8Array.prototype.set.call(this,bytes);};});
 f.poses.render(f.actor,2/3);
 assert.equal(retained,saved[1]);delete f.ballz.raw.set;
 f.setDraw(()=>{});f.ballz.raw.fill(23);f.poses.render(f.actor,1/3);
 assert.notEqual(retained,saved[2]);assert.equal(retained.every(byte=>byte===13),true);
 assert.equal(f.ballz.raw.every(byte=>byte===23),true);
});

test('a failing moving-pose draw restores pixels, state and RNG and permits another render',()=>{
 const f=fixture(false);f.capture([0,0,2,2]);f.capture([2,1,4,3]);const before=f.live(),failure=Error('native draw failed');
 f.setDraw(()=>{
  assert.deepEqual(f.pixels,f.background,'underlay before a throwing draw');
  f.each([0,0,4,3],at=>f.pixels.fill(98,at,at+3));f.ballz.raw.fill(99);f.model.raw.fill(100);f.destination.raw.fill(101);f.world.nextRandom();throw failure;
 });
 assert.throws(()=>f.poses.render(f.actor,0.5),error=>error===failure);f.restored(before);
 f.setDraw(()=>assert.deepEqual(f.pixels,f.background));assert.ok(f.poses.render(f.actor,0.5));f.restored(before);
});

test('a failed second post-draw union row restores the live surface and permits another subframe',()=>{
 const f=fixture(true),failure=Error('mapped row unavailable');
 f.capture([0,0,2,2]);f.capture([2,1,4,3]);const before=f.live();
 f.setDraw(()=>{
  f.each([0,0,4,3],at=>f.pixels.fill(226,at,at+3));f.ballz.raw.fill(113);f.world.nextRandom();
  const stride=f.bitmapInfo.stride;let reads=0;
  Object.defineProperty(f.bitmapInfo,'stride',{configurable:true,get(){
   if(++reads===2){
    Object.defineProperty(f.bitmapInfo,'stride',{configurable:true,writable:true,value:stride});
    throw failure;
   }
   return stride;
  }});
 });
 assert.throws(()=>f.poses.render(f.actor,1/3),error=>error===failure);
 f.restored(before);
 f.setDraw(()=>{});assert.ok(f.poses.render(f.actor,2/3));f.restored(before);
});
