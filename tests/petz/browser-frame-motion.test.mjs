import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameMotionCapture,composeBrowserFrameMotion,composeBrowserFramePoses,browserFramePhase,browserFramePhases} from '../../web/petz/browser-frame-motion.js';

test('horizontally clipped pet rectangles skip row setup while crossing poses keep their visible pixels',()=>{
 const height=48,area=2*height,base=new Uint8ClampedArray(area*4).fill(255);
 const plane=(shade)=>new Uint8Array(height*3).fill(shade);
 const pet=(x,to,ink)=>({
  erase:{x,y:0,width:1,height,native:plane(255),under:plane(30)},
  poses:[{t:0.5,x:to,y:0,width:1,height,pixels:plane(ink),mask:new Uint8Array(height).fill(1)}]
 });
 const arriving=pet(-1,0,61),leaving=pet(1,2,81);
 const expected=new Uint8ClampedArray(base);
 for(let i=0;i<expected.length;i+=8)expected.set([61,61,61,255,30,30,30,255],i);
 let widthReads=0;
 const data={x:0,y:0,get width(){widthReads++;return 2;},height,base,pets:[arriving,leaving]};
 assert.deepEqual(composeBrowserFramePoses(data,0.5),expected);
 const crossingReads=widthReads;
 // Move just the clipped rectangles above the image. Nothing in either can touch a pixel.
 arriving.erase.y=-height;leaving.poses[0].y=-height;widthReads=0;
 assert.deepEqual(composeBrowserFramePoses(data,0.5),expected);
 assert.equal(crossingReads,widthReads,'horizontal clipping should do the same row setup as vertical clipping');
});

test('CPU pose overlap reuses row offsets for visible ink and static occlusion',()=>{
 const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255])),bgr=values=>Uint8Array.from(values.flatMap(v=>[v,v,v]));
 const pose={t:0.5,x:4,y:3,width:4,height:1,pixels:bgr([60,70,80,90]),mask:new Uint8Array(4)};
 const erase={x:4,y:3,width:4,height:1,native:bgr([10,11,12,13]),under:bgr([20,21,22,23])};
 let reads=0;
 const data={x:4,y:3,get width(){reads++;return 4;},height:1,base:rgba([10,21,99,13]),pets:[{erase,poses:[pose]}]};
 assert.deepEqual(composeBrowserFramePoses(data,0.5),rgba([20,21,99,23]));
 const setupReads=reads;reads=0;pose.mask.set([1,1,1,0]);
 assert.deepEqual(composeBrowserFramePoses(data,0.5),rgba([60,70,99,23]));
 assert.equal(reads,setupReads,'three painted pixels use the same row geometry as an empty mask');
});

test('all pets in a software pose phase share its phase comparison',()=>{
 const comparisons=[],pets=[];
 for(let i=0;i<4;i++){
  const poses=[];
  poses.find=function(predicate){
   comparisons.push(predicate);
   return Array.prototype.find.call(this,predicate);
  };
  pets.push({poses});
 }
 const base=Uint8ClampedArray.of(1,2,3,255),data={x:0,y:0,width:1,height:1,base,pets};
 for(const phase of [1/3,2/3]){
  comparisons.length=0;
  assert.deepEqual(composeBrowserFramePoses(data,phase),base);
  assert.equal(comparisons.length,pets.length);
  assert.equal(new Set(comparisons).size,1);
  assert.equal(comparisons[0]({t:phase}),true);
  assert.equal(comparisons[0]({t:1-phase}),false);
 }
});

test('partial pose publications size their phase lookup through the foremost available pose',()=>{
 const erase={x:0,y:0,width:1,height:1,native:Uint8Array.of(4,4,4),under:Uint8Array.of(4,4,4)};
 const pet=ink=>({erase,poses:[{t:0.5,x:0,y:0,width:1,height:1,pixels:Uint8Array.of(ink,ink,ink),mask:Uint8Array.of(1)}]});
 const pets=[pet(31),{erase,poses:[]},pet(73)];
 for(let i=0;i<12;i++)pets.push({erase,poses:[]});
 const data={x:0,y:0,width:1,height:1,base:Uint8ClampedArray.of(4,4,4,255),pets};
 const NativeArray=globalThis.Array,sizes=[];
 let result;
 try{
  globalThis.Array=new Proxy(NativeArray,{construct(target,args){sizes.push(args[0]);return Reflect.construct(target,args);}});
  result=composeBrowserFramePoses(data,0.5);
 }finally{globalThis.Array=NativeArray;}
 assert.deepEqual(result,Uint8ClampedArray.of(73,73,73,255));
 assert.deepEqual(sizes,[3]);
});

test('late poses leave the lower unanswered lookup slots untouched',()=>{
 const erase={x:0,y:0,width:1,height:1,native:Uint8Array.of(4,4,4),under:Uint8Array.of(4,4,4)};
 const pets=Array.from({length:14},()=>({erase,poses:[]}));
 for(const i of [10,12]){
  pets[i].poses.push({t:0.5,x:0,y:0,width:1,height:1,pixels:Uint8Array.of(i,i,i),mask:Uint8Array.of(1)});
 }
 const data={x:0,y:0,width:1,height:1,base:Uint8ClampedArray.of(4,4,4,255),pets};
 let reads=0,writes=0,result;
 const NativeArray=globalThis.Array;
 try{
  globalThis.Array=new Proxy(NativeArray,{construct(target,args){
   return new Proxy(Reflect.construct(target,args),{
    get(array,key){if(typeof key==='string'&&/^[0-9]$/.test(key))reads++;return Reflect.get(array,key);},
    set(array,key,value){if(typeof key==='string'&&/^[0-9]$/.test(key))writes++;return Reflect.set(array,key,value);},
   });
  }});
  result=composeBrowserFramePoses(data,0.5);
 }finally{globalThis.Array=NativeArray;}
 assert.deepEqual(result,Uint8ClampedArray.of(12,12,12,255));
 assert.deepEqual({reads,writes},{reads:0,writes:0});
});

test('CPU overlapping pet ink visits the higher pets without opening an iterator per pixel',()=>{
 const width=8,height=3,area=width*height;
 const pet=(native,under,ink,mask)=>({
  erase:{x:0,y:0,width,height,native:new Uint8Array(area*3).fill(native),under:new Uint8Array(area*3).fill(under)},
  poses:[{t:0.5,x:0,y:0,width,height,pixels:new Uint8Array(area*3).fill(ink),mask:new Uint8Array(area).fill(mask)}],
 });
 const base=new Uint8ClampedArray(area*4).fill(90);
 const expected=new Uint8ClampedArray(area*4).fill(55);
 for(let i=3;i<base.length;i+=4)base[i]=expected[i]=255;
 const pets=[pet(30,10,55,1),pet(70,30,75,0),pet(90,70,95,0)];
 // A foreground pixel outside all three native silhouettes remains visible.
 base.set([123,124,125],4);expected.set([123,124,125],4);
 const iterate=Array.prototype[Symbol.iterator];let iterators=0,rgba;
 Array.prototype[Symbol.iterator]=function(){
  if(this.length===2&&this[0]===2&&this[1]===1)iterators++;
  return iterate.call(this);
 };
 try{rgba=composeBrowserFramePoses({x:0,y:0,width,height,base,pets},0.5);}
 finally{Array.prototype[Symbol.iterator]=iterate;}
 assert.deepEqual(rgba,expected);
 assert.equal(iterators,0);
});

// One 24-bit top-down back surface and its display (offset 100,50).
function fixture(width=20,height=8){
 const handle={},pixels=new Uint8Array(width*height*3),info={width,height,bitsPerPixel:24,stride:width*3,topDown:true};
 const surface={bitmapForSurface:()=>handle,bitmapOriginForSurface:()=>({x:0,y:0}),describeBitmap:()=>info,bitmapPixels:()=>pixels};
 const capture=createBrowserFrameMotionCapture({surface}),canvas={},destination={};
 const fill=(x,y,w,h,v)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)pixels.set([v,v,v],(j*width+i)*3);};
 const rect=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});
 function actor(key,bounds,paint){capture.before(key,destination,bounds);paint();capture.after(key,destination,bounds,bounds);}
 function frame(paints,exclude){for(const p of paints)actor(...p);capture.display(canvas,{source:handle,x:100,y:50,sourceX:0,sourceY:0,width,height});return capture.take(canvas,exclude);}
 return {pixels,fill,rect,frame,width,capture};
}
const at=(rgba,width,x,y)=>rgba[(y*width+x)*4];

test('motion capture preserves previously published ink across partial and full pose exclusion',()=>{
 const {capture,rect,fill,frame}=fixture(),background={},pet={},ball={};
 const scene=x=>[[background,rect(0,0,20,8),()=>fill(0,0,20,8,0)],
  [pet,rect(x,2,x+2,4),()=>fill(x,2,2,2,40)],[ball,rect(x+8,2,x+10,4),()=>fill(x+8,2,2,2,80)]];
 frame(scene(2));
 const selected=frame(scene(3),[{x:102,y:50,width:4,height:8}]);
 const petSlide=capture.slide(pet),ballSlide=capture.slide(ball);
 const excluded=frame(scene(4),[{x:100,y:50,width:20,height:8}]);
 assert.equal(selected.layers.length,1);assert.equal(selected.layers[0].color[0],80);
 assert.equal(petSlide,null);assert.deepEqual(ballSlide,{dx:-1,dy:0});
 assert.equal(excluded,null);
 assert.equal(capture.slide(ball),null);assert.equal(selected.layers[0].color[0],80);
});

test('a moving actor crossing a display corner samples its mask only inside the motion patch',()=>{
 for(const direction of [-1,1]){
  const width=12,height=8,{fill,rect,frame}=fixture(width,height),background={},actor={};
  const scene=(x,y)=>[
   [background,rect(0,0,width,height),()=>fill(0,0,width,height,10)],
   [actor,rect(x,y,x+width,y+height),()=>fill(Math.max(0,x),Math.max(0,y),width-Math.abs(x),height-Math.abs(y),80)]
  ];
  frame(scene(direction*4,direction*2));const patch=frame(scene(0,0));
  const layer=patch.layers[0];let reads=0;
  layer.mask=new Proxy(layer.mask,{get(bytes,key){if(Number.isInteger(Number(key)))reads++;return bytes[key];}});
  const base=Uint8ClampedArray.from({length:width*height*4},(_,i)=>i%4===3?255:80);
  for(const phase of [0,0.5]){
   const ox=direction*4*(1-phase),oy=direction*2*(1-phase);
   reads=0;
   const pixels=composeBrowserFrameMotion(patch,base,phase);
   for(let y=0;y<height;y++)for(let x=0;x<width;x++)
    assert.equal(at(pixels,width,x,y),x>=ox&&x<width+ox&&y>=oy&&y<height+oy?80:10);
   assert.equal(reads,width*height+(width-Math.abs(ox))*(height-Math.abs(oy)));
  }
 }
});

test('a moving actor slides from its previous anchor and ends exactly on frame N',()=>{
 const {fill,rect,frame}=fixture(),background={},pet={};
 const scene=x=>[[background,rect(0,0,20,8),()=>fill(0,0,20,8,10)],[pet,rect(x,2,x+3,5),()=>fill(x,2,3,3,200)]];
 assert.equal(frame(scene(5)),null,'no previous anchor: snap');
 const patch=frame(scene(8));
 assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[105,52,6,3],'patch covers both positions, display coordinates');
 const moving=patch.layers.filter(l=>l.moving);assert.equal(moving.length,1);assert.equal(moving[0].dx,-3);
 // Frame-N pixels of the patch: background, with the pet at x=8..10.
 const base=new Uint8ClampedArray(6*3*4);for(let y=0;y<3;y++)for(let x=0;x<6;x++){const v=x>=3?200:10;base.set([v,v,v,255],(y*6+x)*4);}
 const start=composeBrowserFrameMotion(patch,base,0);
 assert.equal(at(start,6,0,0),200,'at t=0 the pet is at its previous position');assert.equal(at(start,6,4,1),10,'and its current position shows the underlay');
 const middle=composeBrowserFrameMotion(patch,base,0.5);assert.equal(at(middle,6,2,1),200,'Math.round(-1.5) leaves the pet one pixel from its target');assert.equal(at(middle,6,1,1),10);
 assert.deepEqual(composeBrowserFrameMotion(patch,base,1),base,'the interval ends on the published frame');
});

test('software sprite motion reuses foreground ownership across adjacent occluded pixels',()=>{
 const width=16,height=4,rgba=shade=>[shade,shade,shade,255];
 const layer=(z,left,w,dx,shade,under)=>({z,left,top:0,width:w,height,dx,dy:0,moving:true,
  mask:new Uint8Array(w*height).fill(1),color:new Uint8Array(3*w*height).fill(shade),under:new Uint8Array(3*w*height).fill(under)});
 const NativeSet=globalThis.Set;let lookups=0;
 for(const [phase,rear,movingFront,staticFront] of [[1/3,31,2,9],[2/3,62,9,2]]){
  // A third moving sprite behind the crop exercises the multi-owner lookup.
  const layers=[layer(1,0,12,3,rear,0),layer(movingFront,4,4,-3,90,rear),layer(12,20,1,1,100,0)];
  const owner=new Uint16Array(width*height),base=new Uint8ClampedArray(width*height*4),expected=base.slice();
  const rearLeft=Math.round(3*(1-phase)),frontLeft=4+Math.round(-3*(1-phase));
  for(let p=0;p<owner.length;p++){
   const x=p%width;
   owner[p]=x<4?1:x<8?movingFront:x<12?staticFront:0;
   base.set(rgba(x<4?rear:x<8?90:x<12?170:0),4*p);
   const shade=x>=8&&x<12?170:x>=frontLeft&&x<frontLeft+4?90:x>=rearLeft&&x<rearLeft+12?rear:0;
   expected.set(rgba(shade),4*p);
  }
  let actual;
  try{
   globalThis.Set=class extends NativeSet{has(value){lookups++;return super.has(value);}};
   actual=composeBrowserFrameMotion({width,height,owner,layers},base,phase);
  }finally{globalThis.Set=NativeSet;}
  assert.deepEqual(actual,expected);
 }
 assert.equal(lookups,16,'one membership lookup for the moving and static foreground run in each row');
});

test('CPU motion looks up moving depths only when a second layer can uncover a pixel',()=>{
 const layer=(z,left,dx,v)=>({z,left,top:0,dx,dy:0,moving:true,width:1,height:1,mask:Uint8Array.of(1),
  under:Uint8Array.of(0,0,0),color:Uint8Array.of(v,v,v)});
 const run=(layers,depths,row)=>{
  const owner=Uint16Array.from(depths),base=Uint8ClampedArray.from(row.flatMap(v=>[v,v,v,255]));
  const original=globalThis.Set;let lookups=0;
  globalThis.Set=class extends original{constructor(...args){super(...args);lookups++;}};
  let rgba;
  try{rgba=composeBrowserFrameMotion({width:4,height:1,owner,layers},base,0);}finally{globalThis.Set=original;}
  return {row:[rgba[0],rgba[4],rgba[8],rgba[12]],lookups};
 };
 const rear=layer(1,0,1,11),front=layer(2,2,1,22);
 assert.deepEqual(run([rear],[1,9,0,0],[11,99,0,0]),{row:[0,99,0,0],lookups:0});
 assert.deepEqual(run([rear,front],[1,0,2,0],[11,0,22,0]),{row:[0,11,0,22],lookups:0});
 assert.deepEqual(run([{...rear,dx:2},front],[1,0,2,0],[11,0,22,0]),{row:[0,0,11,22],lookups:0});
 const layers=[{...rear,dx:2},front];
 layers[Symbol.iterator]=function*(){yield* Array.prototype.values.call(this);yield {moving:true,z:9};};
 assert.deepEqual(run(layers,[1,0,9,0],[11,0,99,0]),{row:[0,0,11,22],lookups:1},
  'a supplied iterator can publish another moving depth even for two indexed layers');
});

test('static foreground stays in front of a sliding actor; jumps and still frames snap',()=>{
 const {fill,rect,frame}=fixture(80),background={},pet={},post={};
 const scene=x=>[[background,rect(0,0,80,8),()=>fill(0,0,80,8,10)],[pet,rect(x,2,x+3,5),()=>fill(x,2,3,3,200)],[post,rect(5,0,6,8),()=>fill(5,0,1,8,90)]];
 frame(scene(4));const patch=frame(scene(7)),base=new Uint8ClampedArray(patch.width*patch.height*4).fill(77);
 const start=composeBrowserFrameMotion(patch,base,0),postX=5+100-patch.x;
 assert.equal(at(start,patch.width,postX,1),77,'the static post keeps its frame-N pixel');
 assert.equal(frame(scene(7)),null,'no motion when nothing moved');
 assert.equal(frame(scene(70)),null,'a jump beyond the step limit snaps');
});

test('pose phases show 1/3, 2/3, then the published frame; later actors stay in front',()=>{
 // A 4x1 region: the pet (value 200) is at x=1, a later actor (90) covers x=3.
 const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255])),bgr=values=>Uint8Array.from(values.flatMap(v=>[v,v,v]));
 const data={frame:1,x:0,y:0,width:4,height:1,base:rgba([10,200,10,90]),pets:[{
  erase:{x:1,y:0,width:1,height:1,under:bgr([10]),native:bgr([200])},
  poses:[{t:1/3,x:2,y:0,width:2,height:1,pixels:bgr([150,150]),mask:Uint8Array.of(1,1)},{t:2/3,x:1,y:0,width:3,height:1,pixels:bgr([170,170,170]),mask:Uint8Array.of(0,1,1)}]}]};
 const row=out=>[...out].filter((_,i)=>i%4===0);
 assert.deepEqual(row(composeBrowserFramePoses(data,1/3)),[10,10,150,150],'phase 1/3: pet erased, pose drawn');
 assert.deepEqual(row(composeBrowserFramePoses(data,2/3)),[10,10,170,170],'phase 2/3');
 assert.deepEqual(row(composeBrowserFramePoses(data,1)),[10,200,10,90],'the update ends on the published frame');
 data.pets[0].erase={x:1,y:0,width:3,height:1,under:bgr([10,10,10]),native:bgr([200,10,10])};
 assert.deepEqual(row(composeBrowserFramePoses(data,1/3)),[10,10,150,90],'a later actor over the pet area stays in front');
});

test('transparent front pose preserves rear ink inside the front erase rectangle',()=>{
 const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255]));
 const bgr=values=>Uint8Array.from(values.flatMap(v=>[v,v,v]));
 const rear={erase:{x:0,y:0,width:1,height:1,under:bgr([10]),native:bgr([40])},
  poses:[{t:1/2,x:1,y:0,width:1,height:1,pixels:bgr([40]),mask:Uint8Array.of(1)}]};
 const front={erase:{x:1,y:0,width:2,height:1,under:bgr([10,10]),native:bgr([10,80])},
  poses:[{t:1/2,x:1,y:0,width:2,height:1,pixels:bgr([10,85]),mask:Uint8Array.of(0,1)}]};
 const frame={x:0,y:0,width:3,height:1,base:rgba([40,10,80]),pets:[rear,front]};
 assert.deepEqual(composeBrowserFramePoses(frame,1/2),rgba([10,40,85]));
 assert.deepEqual(composeBrowserFramePoses(frame,1),rgba([40,10,80]));
});

test('separating pets reveal the original background beneath both native silhouettes',()=>{
 const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255]));
 const bgr=v=>Uint8Array.of(v,v,v);
 // Both native pets paint x=1. Each records the colour present just before
 // its own draw. Their intermediate poses have moved to either side.
 const pet=(under,ink,x)=>({erase:{x:1,y:0,width:1,height:1,under:bgr(under),native:bgr(ink)},
  poses:[{x,y:0,width:1,height:1,t:1/2,pixels:bgr(ink),mask:Uint8Array.of(1)}]});
 const rear=pet(10,40,0),front=pet(40,80,2);
 const phase=(visible,pets,t=1/2)=>composeBrowserFramePoses({x:0,y:0,width:3,height:1,base:rgba([10,visible,10]),pets},t);
 assert.deepEqual(phase(80,[rear,front]),rgba([40,10,80]),'both pets moved away');
 assert.deepEqual(phase(99,[rear,front]),rgba([40,99,80]),'a static foreground drawn last still covers the centre');
 assert.deepEqual(phase(80,[rear,{...front,poses:[]}]),rgba([40,80,10]),'the front pet awaits its pose');
 assert.deepEqual(phase(80,[{...rear,poses:[]},front]),rgba([10,40,80]),'moving only the front reveals the native rear pet');
 assert.deepEqual(phase(80,[rear,front],1),rgba([10,80,10]),'terminal phase keeps the native frame');
 const staying={...rear,poses:[{...rear.poses[0],x:1,pixels:bgr(45)}]};
 const moving={...front,poses:[{...front.poses[0],pixels:bgr(85)}]};
 assert.deepEqual(phase(80,[staying,moving]),rgba([10,45,85]),'moving the front pet exposes the new rear pose at its native pixel');
 assert.deepEqual(phase(99,[staying,moving]),rgba([10,99,85]),'a static foreground still blocks the new rear pose');
});

test('software pet pose restoration skips unchanged opaque background pixels inside the capture',()=>{
 const width=8,height=8,rgba=Uint8ClampedArray,base=new rgba(width*height*4);
 const native=new Uint8Array(width*height*3),under=new Uint8Array(native.length);
 for(let i=0;i<width*height;i++){
  base.set([33,22,11,255],i*4);native.set([11,22,33],i*3);under.set([11,22,33],i*3);
 }
 // One real pet pixel, an unchanged RGB pixel needing alpha restored, and
 // an intervening foreground pixel that differs from the native snapshot.
 under.set([9,8,7],12*3);base[20*4+3]=0;base[24*4]=211;
 const poses=[1/3,2/3].map((t,i)=>({t,x:4+i,y:4,width:1,height:1,mask:Uint8Array.of(1),pixels:Uint8Array.of(90,80,70)}));
 const data={x:0,y:0,width,height,base,pets:[{erase:{x:0,y:0,width,height,native,under},poses}]};
 let stores=0;
 for(const pose of poses){
  const expected=base.slice();expected.set([7,8,9,255],12*4);expected[20*4+3]=255;expected.set([70,80,90,255],(pose.y*width+pose.x)*4);
  let output;
  globalThis.Uint8ClampedArray=new Proxy(rgba,{construct(target,args){
   output=Reflect.construct(target,args);
   return new Proxy(output,{set(bytes,key,value){stores++;bytes[key]=value;return true;}});
  }});
  try{composeBrowserFramePoses(data,pose.t);}finally{globalThis.Uint8ClampedArray=rgba;}
  assert.deepEqual(output,expected);
 }
 assert.ok(stores<=24,`two restored pixels and one pose pixel per phase need at most 24 channel writes, observed ${stores}`);
});

test('software pet pose restoration preserves delegated channel conversion order',()=>{
 const events=[];
 const under={get 2(){events.push('red');return {valueOf(){events.push('convert');under[1]=73;return 45;}};},
  1:12,get 0(){events.push('blue');return 99;}};
 const bounds={x:0,y:0,width:1,height:1},ink=Uint8Array.of(11,22,33);
 const erase={...bounds,native:ink,under};
 const pose={...bounds,t:0.5,pixels:ink,mask:Uint8Array.of(0)};
 const frame={...bounds,base:Uint8ClampedArray.of(33,22,11,0),pets:[{erase,poses:[pose]}]};
 assert.deepEqual([...composeBrowserFramePoses(frame,0.5)],[45,73,99,255]);
 assert.deepEqual(events,['red','convert','blue']);
});

test('software poses skip occlusion lists when all visible ink has moved outside native silhouettes',()=>{
 const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255]));
 const bgr=v=>Uint8Array.of(v,v,v);
 let eraseReads=0;
 const pets=Array.from({length:4},(_,i)=>{
  const ink=40+10*i,erase={x:0,y:0,width:1,height:1,under:bgr(i?ink-10:10),native:bgr(ink)};
  const width=i+2,pixels=new Uint8Array(width*3),mask=new Uint8Array(width);
  pixels.set(bgr(ink+2),3*(width-1));mask[width-1]=1;
  return {get erase(){eraseReads++;return erase;},poses:[{x:0,y:0,width,height:1,t:0.5,pixels,mask}]};
 });
 const data={x:0,y:0,width:5,height:1,base:rgba([70,10,10,10,10]),pets};
 assert.deepEqual(composeBrowserFramePoses(data,0.5),rgba([10,42,52,62,72]));
 assert.equal(eraseReads,2*pets.length,'one erase rectangle per pet in each rendering pass');
});

test('a single ready software pose skips the other pets’ native rectangles',()=>{
 const rgb=n=>Uint8Array.of(n,n,n);
 const erase={x:0,y:0,width:1,height:1,native:rgb(45),under:rgb(22)};
 const pose={x:0,y:0,width:1,height:1,t:1/3,pixels:rgb(80),mask:Uint8Array.of(1)};
 let inactiveReads=0;
 const waiting={poses:[{...pose,t:2/3}],get erase(){inactiveReads++;return erase;}};
 const data={x:0,y:0,width:1,height:1,base:Uint8ClampedArray.of(45,45,45,255),
  pets:[{erase,poses:[pose]},waiting,waiting]};
 const output=composeBrowserFramePoses(data,1/3);
 assert.deepEqual([...output],[80,80,80,255]);assert.notEqual(output.buffer,data.base.buffer);
 assert.equal(inactiveReads,0);
});

test('software pose frames allocate a phase table only when two pets have matching ink',()=>{
 const rgb=n=>Uint8Array.of(n,n,n),rgba=n=>Uint8ClampedArray.of(n,n,n,255);
 const pet=(native,under,ink,t)=>({erase:{x:0,y:0,width:1,height:1,native:rgb(native),under:rgb(under)},
  poses:[{t,x:0,y:0,width:1,height:1,pixels:rgb(ink),mask:Uint8Array.of(1)}]});
 const rear=pet(30,10,35,1/3),front=pet(50,30,55,2/3);
 const data={x:0,y:0,width:1,height:1,base:rgba(50),pets:[rear,front]};
 function check(t,visible,tables){
  const Original=globalThis.Array;let allocations=0,output;
  try{
   globalThis.Array=new Proxy(Original,{construct(type,args,ctor){
    if(args.length===1&&args[0]===data.pets.length)allocations++;
    return Reflect.construct(type,args,ctor);
   }});
   output=composeBrowserFramePoses(data,t);
  }finally{globalThis.Array=Original;}
  assert.deepEqual(output,rgba(visible));assert.notEqual(output.buffer,data.base.buffer);
  assert.equal(allocations,tables);
 }
 check(0.5,50,0);
 check(1/3,50,0); // The pet awaiting its pose still hides the rear pet.
 check(2/3,55,0);
 front.poses[0].t=1/3;
 check(1/3,55,1);
 assert.deepEqual(data.base,rgba(50));
});

test('software pose painting revisits only the available pet on a partial frame',()=>{
 const base=Uint8ClampedArray.of(20,20,20,255),ink=Uint8Array.of(20,20,20);
 const one={erase:{x:0,y:0,width:1,height:1,native:ink,under:ink},
  poses:[{t:0.5,x:0,y:0,width:1,height:1,pixels:Uint8Array.of(30,30,30),mask:Uint8Array.of(1)}]};
 const entries=Array.from({length:8},(_,i)=>i===3?one:{poses:[]});
 const reads=Array(entries.length).fill(0);
 const pets=entries.map((_,i)=>i);
 for(let i=0;i<pets.length;i++)Object.defineProperty(pets,i,{get(){reads[i]++;return entries[i];}});
 const frame={x:0,y:0,width:1,height:1,base,pets};
 assert.deepEqual([...composeBrowserFramePoses(frame,0.5)],[30,30,30,255]);
 assert.deepEqual(reads,[1,1,1,2,1,1,1,1]);
 reads.fill(0);
 assert.deepEqual(composeBrowserFramePoses(frame,1/3),base);
 assert.deepEqual(reads,Array(8).fill(1));
});

test('overlapping software poses look up each pet’s phase once per presentation',()=>{
 const bgr=v=>Uint8Array.of(v,v,v);
 let reads=0;
 const pets=Array.from({length:5},(_,i)=>{
  const ink=30+i*10,under=i?ink-10:10;
  const pose={x:0,y:0,width:1,height:1,pixels:bgr(ink+3),mask:Uint8Array.of(i!==3),
   get t(){reads++;return i===4?2/3:1/3;}};
  return {erase:{x:0,y:0,width:1,height:1,native:bgr(ink),under:bgr(under)},poses:[pose]};
 });
 const data={x:0,y:0,width:1,height:1,base:Uint8ClampedArray.of(70,70,70,255),pets};
 for(const [t,expected] of [[1/3,70],[2/3,73],[0.5,70]]){
  reads=0;
  assert.deepEqual([...composeBrowserFramePoses(data,t)],[expected,expected,expected,255]);
  assert.equal(reads,pets.length,'each phase is selected once even when rectangles overlap');
 }
 pets[4].poses=[];
 data.base.fill(60,0,3);reads=0;
 assert.deepEqual([...composeBrowserFramePoses(data,1/3)],[53,53,53,255]);
 assert.equal(reads,4);
});

test('CPU pose compositing only visits mask pixels within the displayed patch',()=>{
 const reads=[];
 const rgba=v=>[v,v,v,255],rgb=v=>[v,v,v];
 const mask=new Proxy(new Array(16).fill(1),{get(target,key){
  if(typeof key==='string'&&/^\d+$/.test(key))reads.push(Number(key));
  return target[key];
 }});
 const pose={t:0.5,x:6,y:3,width:4,height:4,mask,pixels:Uint8Array.from(Array.from({length:16},(_,i)=>rgb(10+i)).flat())};
 const erase={x:6,y:3,width:4,height:4,native:new Uint8Array(48).fill(1),under:new Uint8Array(48).fill(2)};
 const data={x:7,y:4,width:2,height:2,base:Uint8ClampedArray.from([1,1,5,1].flatMap(rgba)),pets:[{poses:[pose],erase}]};
 assert.deepEqual([...composeBrowserFramePoses(data,0.5)],[15,16,5,20].flatMap(rgba));
 assert.deepEqual(reads,[5,6,9,10]);
 reads.length=0;pose.x=11;
 assert.deepEqual([...composeBrowserFramePoses(data,0.5)],[2,2,5,2].flatMap(rgba));
 assert.deepEqual(reads,[]);
});

test('software motion uses captured paint order directly and preserves overlapping layers',()=>{
 const layer=(z,left,value)=>({z,left,top:0,width:1,height:1,dx:-left,dy:0,moving:true,
  mask:Uint8Array.of(1),color:Uint8Array.of(value,value,value),under:Uint8Array.of(10,10,10)});
 const layers=[layer(1,1,40),layer(2,2,80)];
 let traversals=0;
 Object.defineProperty(layers,Symbol.iterator,{value(){traversals++;return Array.prototype.values.call(this);}});
 const base=Uint8ClampedArray.from([10,40,80].flatMap(value=>[value,value,value,255]));
 const patch={width:3,height:1,owner:Uint16Array.of(0,1,2),layers};
 const expected=Uint8ClampedArray.from([80,10,10].flatMap(value=>[value,value,value,255]));
 assert.deepEqual(composeBrowserFrameMotion(patch,base,0),expected);
 assert.equal(traversals,0,'a captured patch can draw both passes by index without spreading the layers');
 const reversed=[layers[1],layers[0]];
 assert.deepEqual(composeBrowserFrameMotion({...patch,layers:reversed},base,0),expected);
 assert.deepEqual(reversed,[layers[1],layers[0]],'sorting an external patch preserves its input order');
});

test('software motion skips overwritten erases when a slow actor stays on its native pixel',()=>{
 const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255])),bgr=values=>Uint8Array.from(values.flatMap(v=>[v,v,v]));
 const base=rgba([21,99,42,10,10]);
 function phase(dx,t,shared=false){
  const mask=shared?new Uint8Array(new SharedArrayBuffer(3)):new Uint8Array(3);
  const layers=[{z:1,moving:true,left:0,top:0,width:3,height:1,dx,dy:0,mask:mask.fill(1),color:bgr([21,22,23]),under:bgr([10,10,10])},
   {z:2,moving:true,left:2,top:0,width:1,height:1,dx:3,dy:0,mask:Uint8Array.of(1),color:bgr([42]),under:bgr([23])}];
  const patch={width:5,height:1,owner:Uint16Array.of(1,3,2,0,0),layers};
  // Count channel stores on the compositor's private result. Its inputs retain
  // the same typed-array layout as the native room capture.
  const Bytes=Uint8ClampedArray;let stores=0,output;
  globalThis.Uint8ClampedArray=new Proxy(Bytes,{construct(target,args){
   output=Reflect.construct(target,args);
   return new Proxy(output,{set(raw,key,value){stores++;raw[key]=value;return true;}});
  }});
  try{composeBrowserFrameMotion(patch,base,t);}finally{globalThis.Uint8ClampedArray=Bytes;}
  return {output,stores};
 }
 for(const dx of [-1,1]){
  const {output,stores}=phase(dx,2/3);
  assert.deepEqual(output,rgba([21,99,23,42,10]));
  assert.equal(stores,16,'only the moving front erase and three visible ink pixels write RGBA');
 }
 // At exactly half a pixel JavaScript rounds -0.5 to zero, +0.5 to one.
 assert.deepEqual(phase(-1,0.5),{output:rgba([21,99,23,10,42]),stores:16});
 assert.deepEqual(phase(1,0.5),{output:rgba([10,99,22,23,42]),stores:20});
 if(typeof SharedArrayBuffer==='function')assert.equal(phase(-1,0.5,true).stores,20);
});

test('frame rates select their phases by elapsed time',()=>{
 assert.deepEqual(browserFramePhases(20),[]);assert.deepEqual(browserFramePhases(40),[1/2]);assert.deepEqual(browserFramePhases(60),[1/3,2/3]);
 assert.throws(()=>browserFramePhases(30),/20, 40 or 60/);
 const at=(fps,times)=>times.map(t=>browserFramePhase(t,fps));
 assert.deepEqual(at(20,[0,0.4,0.99,1.2]),[1,1,1,1],'20 shows each published frame as is');
 assert.deepEqual(at(40,[0,0.49,0.5,0.99,1]),[1/2,1/2,1,1,1],'40: one in-between frame, then the published frame');
 assert.deepEqual(at(60,[0,0.3,1/3,0.6,2/3,0.99,1.5]),[1/3,1/3,2/3,2/3,1,1,1],'60: two in-between frames');
 // At any display rate the shown phases depend only on time: 144 Hz samples of one 50 ms update.
 const samples=Array.from({length:8},(_,i)=>browserFramePhase(i*(1000/144)/50,60));
 assert.deepEqual([...new Set(samples)],[1/3,2/3,1]);
});

// Overlays (the Case search) slide with their actor: slide() is the actor's layer offset in the motion just taken.
test('slide gives an actor layer offset only while that layer slides in the motion just taken',()=>{
 const {fill,rect,frame,capture}=fixture(80),background={},pet={};
 const scene=x=>[[background,rect(0,0,80,8),()=>fill(0,0,80,8,10)],[pet,rect(x,2,x+3,5),()=>fill(x,2,3,3,200)]];
 assert.equal(frame(scene(5)),null);assert.equal(capture.slide(pet),null,'first anchor: no slide');
 assert.ok(frame(scene(8)));assert.deepEqual(capture.slide(pet),{dx:-3,dy:0});assert.equal(capture.slide(background),null,'a still layer does not slide');
 assert.equal(frame(scene(8)),null);assert.equal(capture.slide(pet),null,'no motion: no slide');
 assert.equal(frame(scene(70)),null);assert.equal(capture.slide(pet),null,'a jump snaps');
 assert.equal(capture.slide({}),null,'an actor never drawn');
});

test('60 FPS Desktop phases erase native BGR to alpha and paint a pet across transparent canvas pixels', () => {
  const key = [3,254,1], ink = [38,24,15];
  const base = Uint8ClampedArray.of(15,24,38,255, 0,0,0,0);
  const layer = {z:1,left:0,top:0,width:1,height:1,dx:2,dy:0,moving:true,
    mask:Uint8Array.of(1),color:Uint8Array.from(ink),under:Uint8Array.from(key)};
  const patch = {width:2,height:1,owner:Uint16Array.of(1,0),layers:[layer]};
  for (const t of [1/3,2/3]) {
    const expected = Uint8ClampedArray.of(0,0,0,0, 15,24,38,255);
    assert.deepEqual(composeBrowserFrameMotion(patch,base,t,null,true),expected);
    const erase = {x:0,y:0,width:2,height:1,native:Uint8Array.from([...ink,...key]),under:Uint8Array.from([...key,...key])};
    const pose = {x:1,y:0,width:1,height:1,t,pixels:Uint8Array.from(ink),mask:Uint8Array.of(1)};
    const header = {x:0,y:0,width:2,height:1,base,pets:[{erase,poses:[pose]}]};
    assert.deepEqual(composeBrowserFramePoses(header,t,null,true),expected);
  }
});
