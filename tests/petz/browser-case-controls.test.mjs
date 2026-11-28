import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserCaseControls} from '../../web/petz/browser-case-controls.js';
import {createBrowserCaseMenuToggle} from '../../web/petz/browser-case-search.js';
import {createBrowserFrameProducer} from '../../web/petz/browser-frame-producer.js';
import {createBrowserFramePresenter} from '../../web/petz/browser-frame-presenter.js';

// The port's controls on the Case (browser-case-controls.js): the magnifier's and the gear's pictures are drawn into
// the Case's picture, and each control's page element takes the pointer only where the frame shows the Case's pixels.
const CASE=[0,200,240],SPRITE=[0,0,255],GROUND=[50,50,50],PICTURE=[1,2,3];
const rect=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});
// A 24-bit screen surface in client pixels with its rows bottom-up, as the game's, served to the texture views.
function screen(width,height){
 const pixels=new Uint8Array(width*height*3),at=(x,y)=>((height-1-y)*width+x)*3;
 const world={getNativeTextureOrigin:(_s,o)=>Object.assign(o,{field0:0,field4:0}),getNativeTextureRectangle:(_s,o)=>Object.assign(o,{field0:0,field4:0,field8:width,fieldc:height}),
  getNativeTextureStride:()=>width*3,getNativeTextureBitDepth:()=>24,lockNativeTexturePixels:()=>pixels,unlockNativeTexturePixels:()=>{}};
 return{world,pixels,destination:{},
  fill(l,t,r,b,bgr){for(let y=t;y<b;y++)for(let x=l;x<r;x++)pixels.set(bgr,at(x,y));},
  get:(x,y)=>[...pixels.subarray(at(x,y),at(x,y)+3)],
  // The surface as the game's display canvas shows it: RGBA, rows top-down.
  rgba(left,top,w,h){const out=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const s=at(left+x,top+y),d=(y*w+x)*4;out[d]=pixels[s+2];out[d+1]=pixels[s+1];out[d+2]=pixels[s];out[d+3]=255;}return out;}};
}
// One control, 20 x 23 at (10, 5), on a Case over the whole 40 x 30 surface, with a one-colour picture or none (the
// camera zone, over the Case's own drawing). frame() is one frame publication: the sprites drawn before the Case, the
// Case drawn within clip (its own pixels, then the end of its drawing), the sprites drawn after it.
function single(picture=true){
 const f=screen(40,30),controls=createBrowserCaseControls(f.world),paths=[],actor={execution:{field140:0,field144:0,field148:40,field14c:30}};
 controls.add({area:a=>a===actor?[10,5,30,28]:null,picture:picture?Uint8Array.from({length:20*23*3},(_,i)=>PICTURE[i%3]):null,covered:path=>paths.push(path)});
 function frame({clip=rect(0,0,40,30),before=()=>{},after=()=>{}}={}){
  controls.composing(f.destination);before();
  f.fill(clip.field0,clip.field4,clip.field8,clip.fieldc,CASE);controls.painted(actor,f.destination,clip);
  after();controls.composed(f.destination);
 }
 return{...f,controls,paths,actor,frame};
}
// The toy at (24..33, 20..29) covers the control's rows 15..22 from its column 14 on.
const COVERED="path('M0 0H20V15H0ZM0 15H14V23H0Z')";

test('a sprite drawn after the Case over a control hides that part of it, and the control takes the pointer only where it shows',()=>{
 const f=single();
 f.frame({after:()=>f.fill(24,20,34,30,SPRITE)});
 assert.deepEqual([f.get(12,7),f.get(29,19)],[PICTURE,PICTURE],'the control is drawn in the Case\'s picture');
 assert.deepEqual(f.get(25,22),SPRITE,'and the sprite drawn after the Case covers it');
 assert.deepEqual(f.paths,[COVERED]);
});

test('a sprite drawn before the Case stays behind a control, which keeps the whole pointer',()=>{
 const f=single();
 f.frame({before:()=>f.fill(24,20,34,30,SPRITE)});
 assert.deepEqual(f.get(25,22),PICTURE);
 assert.deepEqual(f.paths,[],'all of it shows, as with nothing there: no clip-path');
});

test('with nothing over it a control stays as it is, and a covered part takes the pointer again when the sprite has gone',()=>{
 const f=single();
 f.frame();f.frame();assert.deepEqual(f.paths,[]);
 f.frame({after:()=>f.fill(24,20,34,30,SPRITE)});
 // The sprite leaves: its old rectangle is the dirty clip that the Case is drawn into again.
 f.frame({clip:rect(24,20,34,30)});
 assert.deepEqual(f.get(25,22),PICTURE);
 assert.deepEqual(f.paths,[COVERED,'']);
});

test('only what a frame draws again changes a control\'s part: outside the clip the last frame stays',()=>{
 const f=single();
 f.frame({after:()=>f.fill(24,20,34,30,SPRITE)});
 // The Case is drawn again at the control's top-left only. It paints its controls whole, as it paints its own
 // buttons, but outside its clip the frame does not draw the sprite again and shows what the last frame showed.
 f.frame({clip:rect(10,5,14,9)});
 assert.deepEqual(f.get(25,22),PICTURE);
 assert.deepEqual(f.paths,[COVERED]);
});

test('a Case drawing outside a frame publication (a photo of the room) draws a control and leaves its pointer part alone',()=>{
 const f=single();
 f.frame({after:()=>f.fill(24,20,34,30,SPRITE)});
 f.fill(0,0,40,30,CASE);f.controls.painted(f.actor,f.destination,rect(0,0,40,30));f.controls.composed(f.destination);
 assert.deepEqual(f.get(25,22),PICTURE);
 assert.deepEqual(f.paths,[COVERED]);
});

test('the camera zone has no picture and takes the pointer where the frame shows the Case\'s own drawing',()=>{
 const f=single(false);
 // A sprite over the zone's columns 0..1 in rows 0..4.
 f.frame({after:()=>f.fill(0,0,12,10,SPRITE)});
 assert.deepEqual(f.get(15,10),CASE,'nothing is drawn for it');
 assert.deepEqual(f.paths,["path('M2 0H20V5H2ZM0 5H20V23H0Z')"]);
 f.frame({after:()=>f.fill(0,0,40,30,SPRITE)});
 assert.equal(f.paths.at(-1),'inset(50%)','a covered zone takes no pointer');
});

test('a control that is not on the Case drawn is neither drawn nor kept',()=>{
 const f=single(),other={execution:{field140:0,field144:0,field148:40,field14c:30}};
 f.controls.composing(f.destination);f.fill(0,0,40,30,CASE);f.controls.painted(other,f.destination,rect(0,0,40,30));
 f.fill(24,20,34,30,SPRITE);f.controls.composed(f.destination);
 assert.deepEqual([f.get(12,7),f.paths],[CASE,[]]);
});

test('in-between frames slide the gear drawn in the Case with the Case and keep a toy drawn after the Case in front, while the gear\'s button moves with them, clipped as its frame',async()=>{
 const W=60,H=40,f=screen(W,H),bitmap={},sent=[];
 const element=()=>({style:{},dataset:{},hidden:false,children:[],appendChild(child){this.children.push(child);}});
 const host={...element(),ownerDocument:{createElement:element}},gear=element();
 // The game's side: the frame producer and its motion capture over the screen surface.
 const backing={width:W,height:H,getContext:()=>({getImageData:(x,y,w,h)=>({data:f.rgba(x,y,w,h)})})};
 const producer=createBrowserFrameProducer({canvasFor:b=>b,now:()=>0,publishOnBind:false,snapshot:(_backing,_visible,motion,id,overlays)=>sent.push({motion,id,overlays})});
 const capture=producer.motion({bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),describeBitmap:()=>({width:W,height:H,stride:W*3,bitsPerPixel:24,topDown:false}),bitmapPixels:()=>f.pixels});
 producer.bind(backing,{});
 const toggle=createBrowserCaseMenuToggle(f.world,{client:()=>host,button:()=>gear,overlay:record=>producer.overlay(backing,record)});
 const controls=f.world.nativeCaseControls,box={execution:{field3c24:{},field3c60:0}},toy={};
 // One update: the medium Case, 40 x 36 at (left, 2), with the gear 23 pixels from its right and 32 from its bottom,
 // then an 8 x 8 toy at (toyLeft, 20) drawn after it; each actor's paint lies between its capture's before and after.
 async function update(left,toyLeft){
  const bounds=rect(left,2,left+40,38),t=rect(toyLeft,20,toyLeft+8,28);
  Object.assign(box.execution,{field140:left,field144:2,field148:left+40,field14c:38});
  f.fill(0,0,W,H,GROUND);toggle.input();controls.composing(f.destination);
  capture.before(box,f.destination,bounds);toggle.drawn(box);f.fill(left,2,left+40,38,CASE);controls.painted(box,f.destination,bounds);capture.after(box,f.destination,bounds,bounds);
  capture.before(toy,f.destination,t);f.fill(toyLeft,20,toyLeft+8,28,SPRITE);capture.after(toy,f.destination,t,t);
  controls.composed(f.destination);toggle.endUpdate();
  producer.invalidate(backing,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});await Promise.resolve();
  return sent.at(-1);
 }
 const styles=o=>o.styles.map(([e,k,v])=>[e===gear,k,v]);
 try{
  // The gear at (27, 6); the toy covers its columns 0..2 in rows 14..21.
  const first=await update(10,22);
  assert.deepEqual(first.overlays.map(o=>[o.x,o.y,o.dx,styles(o)]),[[27,6,0,[]],[27,6,0,[[true,'clipPath',"path('M0 0H20V14H0ZM3 14H20V22H3ZM0 22H20V23H0Z')"]]]]);
  // The Case moves 6 pixels left and the toy 3 right: the gear at (21, 6), the toy over its columns 4..11.
  const second=await update(4,25),path="path('M0 0H20V14H0ZM0 14H4V22H0ZM12 14H20V22H12ZM0 22H20V23H0Z')";
  assert.ok(second.motion,'the Case and the toy move');
  assert.deepEqual(second.overlays.map(o=>[o.x,o.y,o.dx,o.dy,o.actor===box]),[[21,6,6,0,true],[21,6,6,0,true]],'both records slide as the Case\'s layer does');
  assert.deepEqual(styles(second.overlays[1]),[[true,'clipPath',path]]);
  // The page presents the frame at 60 FPS: the in-between phase 1/3, then the frame itself.
  class Image{constructor(data,width,height){Object.assign(this,{data,width,height});}}
  const frames=[],puts=[],context={globalCompositeOperation:'source-over',drawImage(){},putImageData:(image,x,y)=>puts.push({image,x,y})};
  const view={performance:{now:()=>1000},ImageData:Image,requestAnimationFrame:callback=>frames.push(callback),cancelAnimationFrame(){}};
  const presenter=createBrowserFramePresenter(view),visible={width:W,height:H,getContext:()=>context},root=host.children[0];
  const rgb=(put,x,y)=>{const i=((y-put.y)*put.image.width+x-put.x)*4;return[...put.image.data.subarray(i,i+3)];},colour=bgr=>bgr.slice().reverse();
  try{
   presenter.setFrameRate(60);presenter.submit(visible,{width:W,height:H,close(){}},second.motion,second.id,second.overlays);
   frames.shift()(1000);
   // At 1/3 the Case's layer is 4 pixels right of its place in the frame and the toy's 2 pixels left of its own.
   const between=puts.at(-1);
   assert.deepEqual(rgb(between,25,6),[0x58,0xc2,0xf3],'the gear\'s top-left pixel moves with the Case');
   assert.deepEqual(rgb(between,35,25),[0x0b,0x60,0x9e],'a part of the gear that the toy covers in the frame shows where the toy has not come yet');
   assert.deepEqual(rgb(between,26,25),colour(SPRITE),'the toy drawn after the Case stays in front of the gear');
   assert.deepEqual([root.style.left,root.style.top,gear.style.clipPath],['25px','6px',path],'the gear\'s button is where the gear is drawn, with its frame\'s clip-path');
   frames.shift()(1050);
   const end=puts.at(-1);
   assert.deepEqual([rgb(end,21,6),rgb(end,31,25),root.style.left],[[0x58,0xc2,0xf3],colour(SPRITE),'21px']);
  }finally{presenter.dispose();}
 }finally{producer.unbind(backing);}
});
