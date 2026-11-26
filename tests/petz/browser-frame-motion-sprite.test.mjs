import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameMotionCapture} from '../../web/petz/browser-frame-motion.js';
const rect=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});
function film(l,t,r,b){const bytes=new Uint8Array(24),d=new DataView(bytes.buffer);d.setInt16(0,l,true);d.setInt16(2,t,true);d.setUint16(8,b-t,true);d.setUint16(10,r-l,true);return{fieldc:1,field112:0,field148:{field88:1,field84:[{field14:0,field1c:1,field18:bytes}]}};}
function fixture(){
 const width=60,height=12,pixels=new Uint8Array(width*height*3),bitmap={},destination={},canvas={},actor={};
 const capture=createBrowserFrameMotionCapture({wasm:null,surface:{bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),describeBitmap:()=>({width,height,stride:width*3,bitsPerPixel:24,topDown:true}),bitmapPixels:()=>pixels}});
 function frame(bounds,paint){pixels.fill(10);capture.before(actor,destination,bounds);paint();for(let y=bounds.field4;y<bounds.fieldc;y++)for(let x=bounds.field0;x<bounds.field8;x++)pixels.fill(100,(y*width+x)*3,(y*width+x)*3+3);capture.after(actor,destination,bounds,bounds);capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});return capture.take(canvas);}
 const sprite=(source,bounds,a=actor,d=destination)=>capture.sprite?.(a,d,source,bounds);
 return{frame,sprite,capture,actor,destination};
}
test('an unscaled sprite changing only animation crop has no translation',()=>{
 const f=fixture();f.frame(rect(7,3,10,6),()=>f.sprite(film(2,1,5,4),rect(7,3,10,6)));
 assert.equal(f.frame(rect(7,2,11,6),()=>f.sprite(film(2,0,6,4),rect(7,2,11,6))),null);
});
test('real movement retains its exact delta while animation crop changes',()=>{
 const f=fixture();f.frame(rect(7,3,10,6),()=>f.sprite(film(2,1,5,4),rect(7,3,10,6)));
 const patch=f.frame(rect(10,2,14,6),()=>f.sprite(film(2,0,6,4),rect(10,2,14,6)));
 assert.ok(patch);assert.deepEqual(f.capture.slide(f.actor),{dx:-3,dy:0});
});
test('switching between sprite-origin and scaled or bitmap bounds snaps once',()=>{
 for(const fallback of [film(2,1,5,4),{fieldc:2}]){
  const f=fixture();f.frame(rect(7,3,10,6),()=>f.sprite(film(2,1,5,4),rect(7,3,10,6)));
  assert.equal(f.frame(rect(7,3,13,9),()=>f.sprite(fallback,rect(7,3,13,9))),null);
  const patch=f.frame(rect(10,3,16,9),()=>f.sprite(fallback,rect(10,3,16,9)));assert.ok(patch);assert.deepEqual(f.capture.slide(f.actor),{dx:-3,dy:0});
 }
});
test('conflicting sprite origins in one paint cannot choose the last origin as actor motion',()=>{
 const f=fixture(),bounds=rect(7,3,10,6);f.frame(bounds,()=>f.sprite(film(2,1,5,4),bounds));
 assert.equal(f.frame(bounds,()=>{f.sprite(film(2,1,5,4),bounds);f.sprite(film(1,1,4,4),bounds);}),null);
 assert.equal(f.frame(bounds,()=>f.sprite(film(2,1,5,4),bounds)),null);
});
test('nested actors and other destinations cannot replace the captured actor origin',()=>{
 const f=fixture();f.frame(rect(7,3,10,6),()=>f.sprite(film(2,1,5,4),rect(7,3,10,6)));
 const bounds=rect(7,2,11,6);assert.equal(f.frame(bounds,()=>{f.sprite(film(2,0,6,4),bounds);f.sprite(film(0,0,4,4),bounds,{});f.sprite(film(0,0,4,4),bounds,f.actor,{});}),null);
});
test('inactive and unpaired capture never read sprite data',()=>{
 const f=fixture(),bad={get fieldc(){assert.fail('inactive sprite read');}};f.sprite(bad,{});f.capture.setActive(false);assert.equal(f.frame(rect(1,1,4,4),()=>f.sprite(bad,{})),null);
});

test('a later custom paint invalidates a previously observed sprite origin without reading its film',()=>{
 const f=fixture(),bounds=rect(7,3,10,6);f.frame(bounds,()=>f.sprite(film(2,1,5,4),bounds));
 assert.equal(f.frame(bounds,()=>{f.sprite(film(2,1,5,4),bounds);f.capture.sprite(f.actor,f.destination,{get fieldc(){assert.fail('custom film read');}},bounds,false);}),null);
 assert.equal(f.frame(bounds,()=>f.sprite(film(2,1,5,4),bounds)),null);
});

test('stationary sprite and bounds paints reuse their anchor until the origin changes',t=>{
 const f=fixture(),bounds=rect(7,3,10,6),source=film(2,1,5,4);
 const set=WeakMap.prototype.set,anchors=[];
 t.mock.method(WeakMap.prototype,'set',function(key,value){
  if(key===f.actor&&(value?.kind==='bounds'||value?.kind==='sprite'))anchors.push(value);
  return set.call(this,key,value);
 });
 const sprite=()=>{f.sprite(source,bounds);f.sprite(source,bounds);};
 f.frame(bounds,sprite);f.frame(bounds,sprite);
 f.frame(bounds,()=>{});f.frame(bounds,()=>{});
 f.frame(rect(8,3,11,6),()=>{});
 assert.equal(anchors.length,5);
 assert.equal(anchors[0],anchors[1]);
 assert.equal(anchors[2],anchors[3]);
 assert.notEqual(anchors[1],anchors[2]);
 assert.notEqual(anchors[3],anchors[4]);
});

test('nested sprite observation during a bounds read preserves the outer crop',()=>{
 const f=fixture(),bounds=rect(7,3,10,6),outerFilm=film(2,1,5,4);
 let nested=0;
 const observed={...bounds,get field8(){
  nested++;
  f.sprite(film(4,2,7,5),rect(9,4,12,7));
  return bounds.field8;
 }};
 f.frame(bounds,()=>f.sprite(outerFilm,observed));
 assert.equal(nested,1);
 const moved=rect(10,3,13,6);
 const patch=f.frame(moved,()=>f.sprite(outerFilm,moved));
 assert.equal(patch.layers.find(layer=>layer.moving).dx,-3);
});
