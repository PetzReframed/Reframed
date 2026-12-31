import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameDisplay} from '../../web/petz/browser-frame-display.js';
import {createBrowserFrameProducer} from '../../web/petz/browser-frame-producer.js';
import {shadeWeatherRgba} from '../../web/petz/native-rare-weather-drawing.js';

const bgr=values=>Uint8Array.from(values.flatMap(value=>[value,value,value]));
const rgba=values=>Uint8ClampedArray.from(values.flatMap(value=>[value,value,value,255]));
function fixture(){
 let now=0,next=0;const callbacks=new Map(),screen=new Uint8ClampedArray(16);
 const view={performance:{now:()=>now},requestAnimationFrame(fn){callbacks.set(++next,fn);return next;},cancelAnimationFrame(id){callbacks.delete(id);},
  ImageData:class{constructor(data,width,height){Object.assign(this,{data,width,height});}}};
 const context={drawImage(source){screen.set(source.pixels);},putImageData(image,x,y){assert.equal(y,0);screen.set(image.data,x*4);}};
 const visible={width:4,height:1,getContext:()=>context};
 const run=time=>{now=time;const pending=[...callbacks.values()];callbacks.clear();for(const fn of pending)fn(time);};
 return{view,visible,screen,run};
}

for(const fps of [40,60])test(`water and a late pet pose share the selected ${fps} FPS presentation phase`,()=>{
 const f=fixture(),display=createBrowserFrameDisplay(f.view),base=rgba([30,80,30,70]);
 const motion={base,patch:{x:0,y:0,width:4,height:1,owner:Uint16Array.of(0,1,0,2),layers:[],
  background:{left:0,top:0,width:4,height:1,previous:bgr([10,10,10,10]),current:bgr([30,30,30,30])}}};
 const pet={key:'fixture',dx:0,dy:0,erase:{x:1,y:0,width:1,height:1,native:bgr([80]),under:bgr([30]),
  underBackground:{x:1,y:0,width:1,height:1,mask:Uint8Array.of(1)}},poses:[]};
 const phase=fps===40?0.5:1/3,shade=Math.round(10+20*phase);
 try{
  display.setFrameRate(fps);display.submit(f.visible,{width:4,height:1,pixels:base},motion,1,null,true);
  f.run(0);assert.deepEqual(f.screen,rgba([shade,80,shade,70]));
  display.submitPoses(f.visible,{frame:1,x:0,y:0,width:4,height:1,base,pets:[pet]});
  f.run(1);assert.deepEqual(f.screen,rgba([shade,80,shade,70]),'a delayed header must not restore the native water endpoint');
  display.submitPose({key:'fixture',t:phase,left:2,top:0,width:1,height:1,pixels:bgr([60]),mask:Uint8Array.of(1)});
  f.run(2);assert.deepEqual(f.screen,rgba([shade,shade,60,70]));
  f.run(40);assert.deepEqual(f.screen,base,'the last phase is exactly the native publication');
  const next=rgba([50,90,50,75]);display.submit(f.visible,{width:4,height:1,pixels:next},null,2,null,false);
  display.submitPoses(f.visible,{frame:1,x:0,y:0,width:4,height:1,base,pets:[pet]});
  f.run(50);assert.deepEqual(f.screen,next,'a retired wave publication cannot affect its replacement');
 }finally{display.dispose();}
});

test('the producer publishes background-only motion at 40 FPS and requests no snapshots at 20 FPS',async()=>{
 const bitmap={},backing={},visible={},pixels=bgr([30,30,30,30]),sent=[];
 const canvas={width:4,height:1,getContext:()=>({getImageData:()=>({data:rgba([30,30,30,30])})})};
 const producer=createBrowserFrameProducer({now:()=>0,publishOnBind:false,canvasFor:()=>canvas,
  snapshot:(_backing,_visible,motion)=>sent.push(motion),sendPoses(){}});
 const capture=producer.motion({bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),bitmapPixels:()=>pixels,
  describeBitmap:()=>({width:4,height:1,stride:12,bitsPerPixel:24,topDown:true})});
 try{
  producer.bind(backing,visible);producer.setFrameRate(40);
  capture.background(bitmap,{field0:0,field4:0,field8:4,fieldc:1},bgr([10,10,10,10]),pixels.slice());
  producer.invalidate(backing,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});await Promise.resolve();
  assert.equal(sent.length,1);assert.equal(sent[0].patch.layers.length,0);assert.ok(sent[0].patch.background);
  producer.setFrameRate(20);assert.equal(capture.background,null);
  producer.invalidate(backing,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});await Promise.resolve();
  assert.equal(sent.length,2);assert.equal(sent[1],null);
 }finally{producer.unbind(backing);}
});

test('front-layer fog shades intermediate motion, delayed pose headers and endpoint phases in the frame display',()=>{
 const f=fixture(),display=createBrowserFrameDisplay(f.view);
 const weather={mode:'fog',night:false,light:0,wind:15,dx:0,dy:0,minX:0,minY:0,maxX:4,maxY:1};
 const unshadedBase=rgba([30,80,30,70]);
 const shadedBase=shadeWeatherRgba(new Uint8ClampedArray(unshadedBase),0,0,4,1,weather);
 const fogged=values=>shadeWeatherRgba(rgba(values),0,0,4,1,weather);
 const motion={base:unshadedBase,patch:{x:0,y:0,width:4,height:1,owner:Uint16Array.of(0,1,0,2),layers:[],weather,
  background:{left:0,top:0,width:4,height:1,previous:bgr([10,10,10,10]),current:bgr([30,30,30,30])}}};
 const pet={key:'fog-pet',dx:0,dy:0,erase:{x:1,y:0,width:1,height:1,native:bgr([80]),under:bgr([30]),
  underBackground:{x:1,y:0,width:1,height:1,mask:Uint8Array.of(1)}},poses:[]};
 const phase=1/3,waterMid=Math.round(10+20*phase);
 try{
  display.setFrameRate(60);
  display.submit(f.visible,{width:4,height:1,pixels:shadedBase},motion,1,null,true);
  f.run(0);assert.deepEqual(f.screen,fogged([waterMid,80,waterMid,70]));
  display.submitPoses(f.visible,{frame:1,x:0,y:0,width:4,height:1,base:unshadedBase,weather,pets:[pet]});
  f.run(1);assert.deepEqual(f.screen,fogged([waterMid,80,waterMid,70]));
  display.submitPose({key:'fog-pet',t:phase,left:2,top:0,width:1,height:1,pixels:bgr([60]),mask:Uint8Array.of(1)});
  f.run(2);assert.deepEqual(f.screen,fogged([waterMid,waterMid,60,70]));
  f.run(40);assert.deepEqual(f.screen,shadedBase);
 }finally{display.dispose();}
});
