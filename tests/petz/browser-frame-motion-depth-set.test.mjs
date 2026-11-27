import test from 'node:test';
import assert from 'node:assert/strict';
import {composeBrowserFrameMotion} from '../../web/petz/browser-frame-motion.js';

// Observe only an authored layer array's actual filter result. Every operation
// delegates to the native Array method; no global prototype or runtime seam.
function observeDepthArray(layers,onFiltered=()=>{}){
 const observation={mapped:[],inDepth:false};
 Object.defineProperty(layers,'filter',{value(...args){
  const filtered=Array.prototype.filter.apply(this,args);onFiltered(filtered,observation);
  for(const method of ['map','reduce'])Object.defineProperty(filtered,method,{value(...args){
   observation.inDepth=true;
   try{const result=Array.prototype[method].apply(this,args);if(method==='map')observation.mapped.push(result.length);return result;}
   finally{observation.inDepth=false;}
  }});
  return filtered;
 }});
 return observation;
}
function sample(){
 const layer=(z,left,dx,color,moving=true)=>({z,left,top:0,width:1,height:1,dx,dy:0,moving,mask:Uint8Array.of(1),color:Uint8Array.from(color),under:Uint8Array.of(10,10,10)});
 // Two equal-depth moving layers, with a static foreground pixel at x0.
 const layers=[layer(1,2,-2,[0,0,200]),layer(2,0,0,[220,0,0],false),layer(1,3,-2,[0,180,0])];
 return{patch:{width:4,height:1,owner:Uint16Array.of(2,0,1,1),layers},base:Uint8ClampedArray.of(0,0,220,255,10,10,10,255,200,0,0,255,0,180,0,255)};
}
const pixels=(...rgb)=>rgb.flatMap(value=>[...value,255]);

test('CPU motion samples a delegated displacement once when drawing the ink',()=>{
 for(const axis of ['dx','dy']){
  const width=axis==='dx'?3:1,height=axis==='dy'?3:1;
  const layer={left:0,top:0,width:1,height:1,z:1,dx:0,dy:0,moving:true,
   mask:Uint8Array.of(1),under:Uint8Array.of(3,2,1),color:Uint8Array.of(7,6,5)};
  let reads=0;
  Object.defineProperty(layer,axis,{get(){return ++reads===1?2:0;}});
  const base=Uint8ClampedArray.from(pixels([5,6,7],[1,2,3],[1,2,3]));
  const patch={width,height,owner:Uint16Array.of(1,0,0),layers:[layer]};
  assert.deepEqual([...composeBrowserFrameMotion(patch,base,0)],pixels([1,2,3],[1,2,3],[5,6,7]),axis);
  assert.equal(reads,1,axis);
 }
});

test('CPU motion avoids a mapped depth array on every intermediate phase',()=>{
 const {patch,base}=sample(),observation=observeDepthArray(patch.layers);
 for(const t of [0,1/3,2/3])assert.equal(composeBrowserFrameMotion(patch,base,t).length,16);
 assert.deepEqual(observation.mapped,[],'no temporary array of the two moving depths per phase');
});

test('CPU motion avoids the empty mapped depth array when every layer is static',()=>{
 const {patch,base}=sample();for(const layer of patch.layers)layer.moving=false;
 const observation=observeDepthArray(patch.layers),output=composeBrowserFrameMotion(patch,base,0.5);
 assert.deepEqual(output,base);assert.notEqual(output,base);
 assert.deepEqual(observation.mapped,[],'no empty intermediate depth array');
});

test('depth membership preserves static occlusion, duplicate depths, exact pixels and independent output ownership',()=>{
 const {patch,base}=sample(),before=structuredClone({patch,base});
 const start=composeBrowserFrameMotion(patch,base,0),middle=composeBrowserFrameMotion(patch,base,0.5),end=composeBrowserFrameMotion(patch,base,1);
 assert.deepEqual([...start],pixels([0,0,220],[0,180,0],[10,10,10],[10,10,10]));
 assert.deepEqual([...middle],pixels([0,0,220],[200,0,0],[0,180,0],[10,10,10]));
 assert.deepEqual(end,base);assert.notEqual(end,base);assert.notEqual(start.buffer,middle.buffer);
 start[0]=99;assert.equal(middle[0],0);assert.deepEqual({patch,base},before);
});

test('all moving predicates precede depth reads and depth iteration captures length while skipping deleted entries',()=>{
 const {patch,base}=sample(),events=[];let filtered,observation,changed=false;
 for(let i=0;i<patch.layers.length;i++){
  const layer=patch.layers[i],moving=layer.moving,z=layer.z;
  Object.defineProperty(layer,'moving',{get(){events.push(['moving',i]);return moving;}});
  Object.defineProperty(layer,'z',{get(){
   if(observation?.inDepth){
    events.push(['depth',i]);
    if(!changed){changed=true;delete filtered[1];filtered.push({get z(){assert.fail('appended depth must not be visited');}});}
   }
   return z;
  }});
 }
 observation=observeDepthArray(patch.layers,result=>{filtered=result;events.push(['filtered',result.length]);});
 composeBrowserFrameMotion(patch,base,0.5);
 assert.deepEqual(events.slice(0,5),[['moving',0],['moving',1],['moving',2],['filtered',2],['depth',0]]);
 assert.deepEqual(events.filter(event=>event[0]==='depth'),[['depth',0]]);
 assert.equal(filtered.length,3);assert.equal(1 in filtered,false);
});

test('a throwing moving-depth getter propagates before any pixel-layer reads',()=>{
 const {patch,base}=sample(),failure=Error('depth unavailable'),before=base.slice();
 Object.defineProperty(patch.layers[0],'z',{get(){throw failure;}});
 for(const layer of patch.layers)Object.defineProperty(layer,'mask',{get(){assert.fail('depth failure precedes raster reads');}});
 assert.throws(()=>composeBrowserFrameMotion(patch,base,0.5),error=>error===failure);
 assert.deepEqual(base,before);
});

test('the final phase returns an independent base copy without inspecting depth or moving fields',()=>{
 const base=Uint8ClampedArray.of(7,8,9,255),layers=[];
 Object.defineProperty(layers,'filter',{get(){assert.fail('final phase must not build depth membership');}});
 const output=composeBrowserFrameMotion({width:1,height:1,owner:new Uint16Array(1),layers},base,1);
 assert.deepEqual(output,base);assert.notEqual(output.buffer,base.buffer);output[0]=0;assert.equal(base[0],7);
});
